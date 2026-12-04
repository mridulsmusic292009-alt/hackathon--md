import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { WifiOff, HelpCircle, PhoneCall, Languages, Mic, MicOff } from 'lucide-react';
import {
  fetchHealth,
  fetchServerCases,
  getLocalizedApiError,
  requestGuidance,
  syncCreateServerCase,
} from './api/client';
import { INDIA_JURISDICTIONS } from './data/jurisdictions';
import { webSpeechAdapter } from './speech/adapter';
import { AccessibilityBar } from './components/AccessibilityBar';
import { IntakeBar } from './components/IntakeBar';
import { HomeInfo } from './components/HomeInfo';
import { EmergencyBanner } from './components/EmergencyBanner';
import { GuidanceView } from './components/GuidanceView';
import {
  AlertBanner,
  Button,
  Card,
  ErrorState,
  FormField,
  Input,
  LoadingSkeleton,
} from './components/ui';

import { CasesView } from './components/CasesView';
import { useAuth } from './auth/AuthContext';
import { ChecklistView } from './components/ChecklistView';
import { DirectoryView } from './components/DirectoryView';
import { SourcesView } from './components/SourcesView';
import { SettingsView } from './components/SettingsView';
import { SignInPage } from './components/SignInPage';

const DraftModal = lazy(() =>
  import('./components/DraftModal').then((m) => ({ default: m.DraftModal }))
);
import { clearAllHaqLocalData } from './storage/localStore';
import {
  attachServerCaseId,
  createBlankCase,
  createCaseFromGuidance,
  getDueRemindersSummary,
  getOrCreateCitizenToken,
  listCases,
  loadStandaloneChecklist,
  mergeServerCases,
  saveDraftLocally,
  saveStandaloneChecklist,
  updateTimelineStep,
  upsertChecklistItem,
} from './storage/casesStore';
import { consumePendingAction } from './storage/pendingSave';
import { DEFAULT_UI_PREFS, loadUIPrefs, saveUIPrefs } from './storage/prefsStore';
import type {
  ActionIntent,
  CitizenCase,
  GuideApiResponse,
  GuidedIntakeContext,
  HealthResponse,
  JurisdictionRegistryItem,
  NavTab,
  ResponseMode,
  TextScale,
  UILanguage,
  UIPrefs,
} from './types';

interface SubmitGuidanceOptions {
  bypassEmergency?: boolean;
  extraHistory?: Array<{ role: 'user' | 'assistant'; text: string }>;
  actionIntent?: ActionIntent;
  targetLang?: UILanguage;
  responseModeOverride?: ResponseMode;
  intakeContext?: GuidedIntakeContext;
}

function getInitialTabFromPathname(): NavTab {
  if (typeof window === 'undefined') return 'home';
  const seg = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (
    seg === 'cases' ||
    seg === 'documents' ||
    seg === 'directory' ||
    seg === 'sources' ||
    seg === 'settings' ||
    seg === 'signin'
  ) {
    return seg;
  }
  return 'home';
}

export default function App() {
  const [prefs, setPrefs] = useState<UIPrefs>(() => loadUIPrefs());
  const prefsRef = useRef<UIPrefs>(prefs);
  prefsRef.current = prefs;
  const {
    lang,
    highContrast,
    textScale,
    locationChoice,
    districtChoice = '',
    localAuthorityTier = '',
    responseMode,
  } = prefs;

  const [activeTab, setActiveTab] = useState<NavTab>(getInitialTabFromPathname);

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [jurisdictions] = useState<JurisdictionRegistryItem[]>(INDIA_JURISDICTIONS);
  const [clarifyCustomText, setClarifyCustomText] = useState('');
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );
  const [loading, setLoading] = useState(false);
  const [lastError, setLastError] = useState<unknown>(null);
  const [lastUserMessage, setLastUserMessage] = useState('');
  const [lastIntakeContext, setLastIntakeContext] = useState<GuidedIntakeContext | undefined>(
    undefined
  );
  const [sessionContext, setSessionContext] = useState<
    Array<{ role: 'user' | 'assistant'; text: string }>
  >([]);
  const [response, setResponse] = useState<GuideApiResponse | null>(null);
  const [activeDraftType, setActiveDraftType] = useState<string | null>(null);
  const [langMismatchNotice, setLangMismatchNotice] = useState(false);
  const [resumeNoticeTitle, setResumeNoticeTitle] = useState<string | null>(null);
  const [intakeResetKey, setIntakeResetKey] = useState(0);

  const [cases, setCases] = useState<CitizenCase[]>(() => listCases());
  const [savedCaseId, setSavedCaseId] = useState<string | null>(null);
  const [checklistCaseId, setChecklistCaseId] = useState<string | null>(null);
  const [documentsSubTab, setDocumentsSubTab] = useState<'checklist' | 'drafts'>('checklist');
  const [pendingCreateCaseForm, setPendingCreateCaseForm] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [clarifyListening, setClarifyListening] = useState(false);
  const clarifyStopSpeechRef = useRef<(() => void) | null>(null);

  const activeRequestAbortRef = useRef<AbortController | null>(null);
  const lastAttemptRef = useRef<{ message: string; opts?: SubmitGuidanceOptions } | null>(null);
  const auth = useAuth();
  const isHi = lang === 'hi';

  function commitPrefs(patch: Partial<UIPrefs>): UIPrefs {
    const next: UIPrefs = { ...prefsRef.current, ...patch };
    prefsRef.current = next;
    setPrefs(next);
    saveUIPrefs(next);
    return next;
  }

  useEffect(() => {
    if (!auth.isAuthenticated) return;
    const pending = consumePendingAction();
    if (pending) {
      if (pending.type === 'guidance_case') {
        performSaveCurrentToCases(
          pending.guidance as Parameters<typeof createCaseFromGuidance>[0],
          pending.intakeContext,
          pending.lang,
          pending.completedSteps
        );
      } else if (pending.type === 'blank_case') {
        const created = createBlankCase({
          title: pending.title,
          summary: pending.summary,
          language: pending.lang,
        });
        setCases(listCases());
        syncCreateServerCase(
          { title: pending.title, problem_summary: pending.summary, client_case_id: created.id },
          getOrCreateCitizenToken()
        ).then((serverCaseId) => {
          if (serverCaseId) setCases(attachServerCaseId(created.id, serverCaseId));
        });
      } else if (pending.type === 'draft') {
        saveDraftLocally(pending.draft);
      } else if (pending.type === 'custom_checklist') {
        if (pending.caseId) {
          setCases(upsertChecklistItem(pending.caseId, pending.item));
        } else {
          saveStandaloneChecklist([...loadStandaloneChecklist(), pending.item]);
        }
      } else if (pending.type === 'open_create_case_form') {
        setActiveTab('cases');
        setPendingCreateCaseForm(true);
      }
    }

    if (typeof window !== 'undefined' && window.location.search.includes('auth=')) {
      window.history.replaceState(null, '', window.location.pathname);
    }

    if (auth.cfAuth?.authenticated) {
      fetchServerCases()
        .then((serverCases) => {
          if (serverCases.length > 0) setCases(mergeServerCases(serverCases));
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.isAuthenticated, auth.cfAuth?.authenticated]);

  useEffect(() => {
    const onNavigateSignIn = () => {
      setActiveTab('signin');
      if (typeof window !== 'undefined') {
        if (window.location.pathname !== '/signin') {
          window.history.pushState(null, '', '/signin');
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    };
    const onPopState = () => {
      setActiveTab(getInitialTabFromPathname());
    };
    window.addEventListener('haq:navigate-signin', onNavigateSignIn);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('haq:navigate-signin', onNavigateSignIn);
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchHealth(controller.signal).then(setHealth);

    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      controller.abort();
      activeRequestAbortRef.current?.abort();
      clarifyStopSpeechRef.current?.();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', highContrast);
  }, [highContrast]);

  useEffect(() => {
    document.documentElement.dataset.textScale = textScale;
  }, [textScale]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === 'hi'
        ? 'हक़ (Haq) — भारत का नागरिक अधिकार और सहायता मंच'
        : 'Haq (हक़) — Citizen Rights & Public-Service Navigation';
  }, [lang]);

  function getJurisdictionHint(
    choice = locationChoice,
    district = prefsRef.current.districtChoice || ''
  ) {
    const cleanDistrict = district.trim() || null;
    if (choice === 'uttar_pradesh') {
      return { state: 'uttar_pradesh', district: cleanDistrict || 'Lucknow' };
    }
    if (choice === 'central') {
      return { state: 'central', district: cleanDistrict };
    }
    if (choice === 'other_state') {
      return { state: 'Other State (Outside UP)', district: cleanDistrict };
    }
    if (choice === 'auto' || !choice.trim()) {
      return cleanDistrict ? { district: cleanDistrict } : {};
    }
    return { state: choice.trim(), district: cleanDistrict };
  }

  async function submitToHaq(message: string, opts?: SubmitGuidanceOptions) {
    activeRequestAbortRef.current?.abort();
    const controller = new AbortController();
    activeRequestAbortRef.current = controller;

    lastAttemptRef.current = { message, opts };

    setLoading(true);
    setLastError(null);
    setLangMismatchNotice(false);
    setResumeNoticeTitle(null);
    setClarifyCustomText('');
    clarifyStopSpeechRef.current?.();
    clarifyStopSpeechRef.current = null;
    setClarifyListening(false);
    if (opts?.actionIntent === 'new') {
      setSavedCaseId(null);
      setCompletedSteps([]);
    }
    webSpeechAdapter.stopSpeaking();

    const currentPrefs = prefsRef.current;
    const effectiveLang = opts?.targetLang ?? currentPrefs.lang;
    const effectiveMode = opts?.responseModeOverride ?? currentPrefs.responseMode;
    const effectiveIntake = opts?.intakeContext ?? lastIntakeContext;
    const historyToSend = opts?.extraHistory ?? sessionContext;
    const prevSummary =
      response && 'problem_summary' in response ? response.problem_summary : '';

    try {
      const data = await requestGuidance(
        {
          message,
          language: effectiveLang,
          jurisdiction_hint: getJurisdictionHint(currentPrefs.locationChoice),
          session_context: historyToSend,
          action_intent: opts?.actionIntent || 'new',
          response_mode: effectiveMode,
          previous_plan_summary: prevSummary,
          intake_context: effectiveIntake,
          bypass_emergency_card: opts?.bypassEmergency,
        },
        { signal: controller.signal }
      );

      if (opts?.intakeContext !== undefined) {
        setLastIntakeContext(opts.intakeContext);
      }
      if (opts?.actionIntent !== 'translate') {
        setLastUserMessage(message);
      }
      setResponse(data);

      if (data.status === 'needs_clarification') {
        setSessionContext([
          ...historyToSend,
          { role: 'user', text: message },
          { role: 'assistant', text: data.clarifying_question.question },
        ]);
      } else if ('problem_summary' in data && opts?.actionIntent !== 'translate') {
        const nextHistory = [
          ...historyToSend,
          { role: 'user' as const, text: message },
          { role: 'assistant' as const, text: data.problem_summary },
        ].slice(-6);
        setSessionContext(nextHistory);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setLastError(err);
    } finally {
      if (activeRequestAbortRef.current === controller) {
        setLoading(false);
      }
    }
  }

  function handleToggleLang() {
    const nextLang: UILanguage = prefsRef.current.lang === 'hi' ? 'en' : 'hi';
    commitPrefs({ lang: nextLang });
    if (
      response &&
      lastUserMessage &&
      !loading &&
      ('problem_summary' in response || response.status === 'emergency')
    ) {
      submitToHaq(lastUserMessage, {
        actionIntent: 'translate',
        targetLang: nextLang,
      });
    } else if (response && 'problem_summary' in response) {
      setLangMismatchNotice(true);
    }
  }

  function handleToggleContrast() {
    commitPrefs({ highContrast: !prefsRef.current.highContrast });
  }

  function handleCycleTextScale() {
    const prev = prefsRef.current.textScale;
    const next: TextScale = prev === 'normal' ? 'large' : prev === 'large' ? 'xlarge' : 'normal';
    commitPrefs({ textScale: next });
  }

  function handleSelectTextScale(next: TextScale) {
    commitPrefs({ textScale: next });
  }

  function handleChangeLocation(nextLocation: string) {
    commitPrefs({ locationChoice: nextLocation });
  }

  function handleChangeDistrict(nextDistrict: string) {
    commitPrefs({ districtChoice: nextDistrict });
  }

  function handleChangeLocalTier(nextTier: string) {
    commitPrefs({ localAuthorityTier: nextTier });
  }

  function handleResetSession() {
    activeRequestAbortRef.current?.abort();
    clarifyStopSpeechRef.current?.();
    clarifyStopSpeechRef.current = null;
    setClarifyListening(false);
    webSpeechAdapter.stopSpeaking();
    lastAttemptRef.current = null;
    setLoading(false);
    setResponse(null);
    setSessionContext([]);
    setLastUserMessage('');
    setLastIntakeContext(undefined);
    setLastError(null);
    setActiveDraftType(null);
    setLangMismatchNotice(false);
    setResumeNoticeTitle(null);
    setClarifyCustomText('');
    setSavedCaseId(null);
    setCompletedSteps([]);
    setIntakeResetKey((k) => k + 1);
  }

  function performSaveCurrentToCases(
    targetResp: Extract<GuideApiResponse, { workflow_steps: unknown }>,
    intakeCtx: GuidedIntakeContext | undefined,
    targetLang: UILanguage,
    stepsDone: number[]
  ) {
    const created = createCaseFromGuidance(targetResp, {
      intake_context: intakeCtx,
      language: targetLang,
      completed_steps: stepsDone,
    });
    setCases(listCases());
    setSavedCaseId(created.id);
    setChecklistCaseId(created.id);

    const token = getOrCreateCitizenToken();
    syncCreateServerCase(
      {
        title: created.title,
        problem_summary: created.summary,
        client_case_id: created.id,
        jurisdiction: {
          level: targetResp.jurisdiction.level,
          state: targetResp.jurisdiction.state,
          district: targetResp.jurisdiction.district,
          jurisdiction_code: targetResp.jurisdiction.state_code || 'IN-CENTRAL',
        },
      },
      token
    ).then((serverCaseId) => {
      if (serverCaseId) {
        setCases(attachServerCaseId(created.id, serverCaseId));
      }
    });
  }

  function handleSaveCurrentToCases() {
    if (!response || !('workflow_steps' in response)) return;
    auth.requireGoogleAuth({
      lang,
      scenario: 'create_case',
      reasonEn: 'Sign in with Google to save this action plan to My Cases.',
      reasonHi: 'इस कार्ययोजना को "मेरे मामले" में सहेजने के लिए Google से लॉग इन करें।',
      onAuthorized: () => performSaveCurrentToCases(response, lastIntakeContext, lang, completedSteps),
      pendingRedirectSave: {
        type: 'guidance_case',
        guidance: response,
        intakeContext: lastIntakeContext,
        lang,
        completedSteps,
      },
    });
  }

  function handleToggleStepComplete(stepNumber: number) {
    const isCurrentlyDone = completedSteps.includes(stepNumber);
    const nextDone = !isCurrentlyDone;
    setCompletedSteps((prev) =>
      nextDone ? Array.from(new Set([...prev, stepNumber])) : prev.filter((n) => n !== stepNumber)
    );
    if (savedCaseId) {
      const targetCase = cases.find((c) => c.id === savedCaseId);
      const targetEntry = targetCase?.timeline[stepNumber - 1];
      if (targetEntry) {
        const updatedCases = updateTimelineStep(savedCaseId, targetEntry.id, { completed: nextDone });
        setCases(updatedCases);
      }
    }
  }

  function handleToggleClarifySpeech() {
    if (clarifyListening) {
      clarifyStopSpeechRef.current?.();
      clarifyStopSpeechRef.current = null;
      setClarifyListening(false);
      return;
    }
    setClarifyListening(true);
    clarifyStopSpeechRef.current = webSpeechAdapter.startListening({
      lang: isHi ? 'hi-IN' : 'en-IN',
      onResult: (transcript) => {
        if (transcript) setClarifyCustomText(transcript);
      },
      onError: () => {
        setClarifyListening(false);
      },
      onEnd: () => {
        clarifyStopSpeechRef.current = null;
        setClarifyListening(false);
      },
    });
  }

  function handleDeleteAllLocalData() {
    clearAllHaqLocalData();
    prefsRef.current = { ...DEFAULT_UI_PREFS };
    setPrefs({ ...DEFAULT_UI_PREFS });
    setCases([]);
    setSavedCaseId(null);
    setChecklistCaseId(null);
  }

  function handleChangeResponseMode(nextMode: ResponseMode) {
    const updated = commitPrefs({ responseMode: nextMode });
    if (response && 'workflow_steps' in response && lastUserMessage) {
      submitToHaq(lastUserMessage, {
        actionIntent: 'translate',
        targetLang: updated.lang,
        responseModeOverride: nextMode,
      });
    }
  }

  const reminderSummary = getDueRemindersSummary(cases);

  const showHomeExtras = !response && !loading && lastError === null;

  return (
    <div className="min-h-screen">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:inline-flex focus:min-h-[44px] focus:items-center focus:rounded-[var(--haq-radius-md)] focus:bg-[var(--haq-primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[var(--haq-primary-ink)] focus:shadow-[var(--haq-shadow-md)]"
      >
        {isHi ? 'मुख्य सामग्री पर जाएं' : 'Skip to main content'}
      </a>

      <AccessibilityBar
        lang={lang}
        onToggleLang={handleToggleLang}
        highContrast={highContrast}
        onToggleContrast={handleToggleContrast}
        textScale={textScale}
        onCycleTextScale={handleCycleTextScale}
        onSelectTextScale={handleSelectTextScale}
        onResetSession={handleResetSession}
        hasActiveSession={Boolean(response)}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (tab === 'documents') setDocumentsSubTab('checklist');
          if (typeof window !== 'undefined' && window.location.pathname === '/signin') {
            window.history.pushState(null, '', '/');
          }
          setActiveTab(tab);
        }}
        dueReminderCount={reminderSummary.activeCount}
        casesCount={cases.filter((c) => c.status !== 'archived').length}
      />

      <main
        id="main-content"
        tabIndex={-1}
        className="pb-28 md:pb-12"
      >
        {/* Full-bleed india.gov.in-inspired Dark Navy Civic Hero Banner (Home view) */}
        {activeTab === 'home' && (
          <>
            <section
              style={{
                backgroundColor: 'var(--haq-navbar-bg)',
                backgroundImage: 'var(--haq-hero-bg)',
                color: 'var(--haq-hero-ink)',
              }}
              className={
                showHomeExtras
                  ? 'border-b border-white/15 px-3 pb-16 pt-7 sm:px-6 md:pb-20 md:pt-9'
                  : 'border-b border-white/15 px-3 py-5 sm:px-6'
              }
            >
              <div className="mx-auto max-w-5xl space-y-5">
                {/* Centered Emblem + Wordmark + Tricolour Underline (india.gov.in signature hero) */}
                <div className="flex flex-col items-center text-center">
                  {showHomeExtras && (
                    <svg
                      viewBox="0 0 56 56"
                      className="mb-2.5 h-14 w-14"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path
                        d="M28 3L9 10V27C9 39.2 17.1 48.6 28 52C38.9 48.6 47 39.2 47 27V10L28 3Z"
                        fill="rgba(255,255,255,0.12)"
                        stroke="#FF9933"
                        strokeWidth="2"
                      />
                      <line x1="28" y1="15" x2="28" y2="37" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
                      <line x1="17" y1="21" x2="39" y2="21" stroke="#FF9933" strokeWidth="2.2" strokeLinecap="round" />
                      <circle cx="28" cy="15" r="2.6" fill="#FF9933" />
                      <path d="M17 21L14.2 28.8H19.8L17 21Z" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeLinejoin="round" />
                      <path d="M39 21L36.2 28.8H41.8L39 21Z" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeLinejoin="round" />
                      <path d="M13.6 28.8C14.1 31.1 19.9 31.1 20.4 28.8Z" fill="#FFFFFF" />
                      <path d="M35.6 28.8C36.1 31.1 41.9 31.1 42.4 28.8Z" fill="#FFFFFF" />
                      <path d="M21.5 39H34.5" stroke="#4ADE80" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                  )}

                  <p className="mb-1.5 text-xs font-bold tracking-wide text-[#FFCC80]">
                    {isHi
                      ? 'हक़ (Haq) · नागरिक अधिकार और जन-सहायता मंच'
                      : 'Haq (हक़) · Citizen Rights & Public-Service Assistance'}
                  </p>
                  <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl md:text-[2.5rem]">
                    {isHi
                      ? 'अपनी समस्या बताएं — हम आपको आगे का रास्ता समझाएंगे।'
                      : "Tell us your problem. We'll help you understand what to do next."}
                  </h1>

                  {/* india.gov.in-style centered 3-segment tricolour bar directly under wordmark */}
                  <div className="mt-2.5 flex h-[4px] w-48 overflow-hidden rounded-full" aria-hidden="true">
                    <span className="flex-1 bg-[#FF9933]" />
                    <span className="flex-1 bg-[#FFFFFF]" />
                    <span className="flex-1 bg-[#138808]" />
                  </div>

                  <p className="mt-3 max-w-2xl text-sm font-medium leading-relaxed text-white/95 sm:text-base">
                    {isHi
                      ? 'हिन्दी, English या Hinglish में कोई भी समस्या लिखें या बोलें — कोई श्रेणी चुनने की ज़रूरत नहीं। लागू कानून, सही कार्यालय और अगले कदम तुरंत समझें।'
                      : 'Write or speak any everyday problem in English, Hindi, or Hinglish — no category required. Understand relevant rules, the right office, and practical next steps.'}
                  </p>
                </div>

                {/* Centered Elevated White Problem Entry Box inside Hero */}
                <div className="mx-auto max-w-4xl text-[var(--haq-ink)]">
                  <IntakeBar
                    lang={lang}
                    loading={loading}
                    locationChoice={locationChoice}
                    onChangeLocation={handleChangeLocation}
                    districtChoice={districtChoice}
                    onChangeDistrict={handleChangeDistrict}
                    localAuthorityTier={localAuthorityTier}
                    onChangeLocalTier={handleChangeLocalTier}
                    jurisdictions={jurisdictions}
                    resetKey={intakeResetKey}
                    onSubmitProblem={(msg, intakeCtx) => {
                      const tierNote = localAuthorityTier ? ` [Local tier: ${localAuthorityTier}]` : '';
                      const enrichedMsg = tierNote && !msg.includes('Local tier:') ? `${msg}${tierNote}` : msg;
                      submitToHaq(enrichedMsg, {
                        extraHistory: [],
                        actionIntent: 'new',
                        intakeContext: intakeCtx,
                      });
                    }}
                  />
                </div>

                {/* Optional quick examples across open-ended, multi-issue, and everyday problems */}
                {showHomeExtras && (
                  <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-2 pt-1 text-xs">
                    <span className="font-bold text-white/90">
                      {isHi ? 'उदाहरण (दबाकर पूछें) :' : 'Try an example (any issue) :'}
                    </span>
                    {[
                      {
                        labelHi: 'किराया / डिपॉजिट विवाद',
                        labelEn: 'Landlord Deposit',
                        promptHi: 'मेरे मकान मालिक ने घर खाली करने के बाद भी मेरा सिक्योरिटी डिपॉजिट वापस नहीं किया है।',
                        promptEn: 'My landlord is refusing to return my security deposit even after I vacated the flat.',
                      },
                      {
                        labelHi: 'रुका वेतन व नौकरी धमकी',
                        labelEn: 'Unpaid Salary + Threat',
                        promptHi: 'मेरे मालिक ने 3 महीने से वेतन नहीं दिया है और मांगने पर नौकरी से निकालने की धमकी दे रहा है।',
                        promptEn: 'My employer has not paid me for three months and threatened to fire me when I asked.',
                      },
                      {
                        labelHi: 'पेंशन रुकी है',
                        labelEn: 'Stopped Pension',
                        promptHi: 'मेरी बुढ़ापा पेंशन 6 महीने से नहीं आ रही है, लखनऊ दफ्तर वाले मदद नहीं कर रहे।',
                        promptEn: 'My old age pension has not arrived for 6 months in Lucknow and the office is not helping me.',
                      },
                      {
                        labelHi: 'पासपोर्ट / ई-चालान',
                        labelEn: 'Passport / e-Challan',
                        promptHi: 'मेरा पासपोर्ट पुलिस सत्यापन के बाद से कई हफ्ते से लंबित है, स्थिति कैसे जानें?',
                        promptEn: 'My passport application has been stuck after police verification for weeks. How do I escalate it?',
                      },
                      {
                        labelHi: 'UPI / साइबर ठगी',
                        labelEn: 'UPI / Cyber Fraud',
                        promptHi: 'मेरे खाते से UPI ठगी द्वारा 5000 रुपये कट गए और बैंक मदद नहीं कर रहा।',
                        promptEn: 'Money was deducted through a UPI fraud and my bank is not helping me resolve it.',
                      },
                    ].map((chip) => (
                      <button
                        key={chip.labelEn}
                        type="button"
                        disabled={loading}
                        onClick={() =>
                          submitToHaq(isHi ? chip.promptHi : chip.promptEn, {
                            extraHistory: [],
                            actionIntent: 'new',
                          })
                        }
                        className="min-h-[44px] min-w-[44px] cursor-pointer rounded-[var(--haq-radius-sm)] border border-white/40 bg-white/10 px-3 py-1.5 font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-55"
                      >
                        {isHi ? chip.labelHi : chip.labelEn}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* india.gov.in-style Floating White Metrics Strip overlapping bottom of hero */}
            {showHomeExtras && (
              <div className="relative z-10 mx-auto -mt-9 max-w-6xl px-3 sm:px-6">
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--haq-border)] bg-[var(--haq-surface)] px-4 py-4 shadow-[0_8px_24px_rgba(15,47,95,0.12)] sm:grid-cols-3 lg:grid-cols-6 lg:divide-x lg:divide-[var(--haq-border)] lg:gap-0">
                  {[
                    { value: String(health?.universal_knowledge?.total_registry_sources ?? health?.sources_count ?? 67), hi: 'आधिकारिक स्रोत', en: 'Official Sources', color: 'text-[var(--haq-primary)]' },
                    { value: String(health?.directory_count ?? 29), hi: 'हेल्पलाइन व पोर्टल', en: 'Helplines & Portals', color: 'text-[var(--haq-info)]' },
                    { value: '10', hi: 'आवेदन ड्राफ्ट', en: 'Draft Templates', color: 'text-[var(--haq-safe)]' },
                    { value: String(health?.universal_knowledge?.tracked_jurisdictions_count ?? 37), hi: 'राज्य व केंद्र क्षेत्र', en: 'States, UTs & Central', color: 'text-[var(--haq-info)]' },
                    { value: '112', hi: 'आपातकाल 24×7', en: 'Emergency 24×7', color: 'text-[var(--haq-danger)]' },
                    { value: '0', hi: 'सर्वर चैट स्टोरेज', en: 'Server Chat Stored', color: 'text-[var(--haq-safe)]' },
                  ].map((stat) => (
                    <div key={stat.en} className="flex flex-col items-center justify-center px-3 py-1 text-center">
                      <span className={`text-2xl font-extrabold tabular-nums ${stat.color}`}>
                        {stat.value}
                      </span>
                      <span className="mt-0.5 text-xs font-bold text-[var(--haq-ink-muted)]">
                        {isHi ? stat.hi : stat.en}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        <div className="mx-auto max-w-7xl space-y-6 px-3 py-6 sm:px-6">
        {/* Offline Banner */}
        {isOffline && (
          <div className="no-print">
            <AlertBanner
              tone="warn"
              urgent={false}
              icon={<WifiOff className="h-5 w-5 shrink-0" strokeWidth={1.85} />}
              actions={
                <a
                  href="tel:112"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-danger)] bg-[var(--haq-danger)] px-3.5 py-2 text-xs font-bold text-[var(--haq-danger-ink)] tabular-nums transition-colors hover:bg-[var(--haq-danger-hover)]"
                >
                  <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                  <span>{isHi ? 'आपातकाल 112 पर कॉल करें' : 'Call Emergency 112'}</span>
                </a>
              }
            >
              {isHi
                ? 'आप अभी ऑफलाइन हैं। आप सहेजे गए "मेरे मामले" व चेकलिस्ट देख सकते हैं, और आपातकाल में 112 पर कॉल सीधे कर सकते हैं।'
                : 'You are offline. Saved cases and checklists still work locally, and emergency 112 calling remains direct.'}
            </AlertBanner>
          </div>
        )}

        {/* HOME VIEW CONTENT BELOW HERO */}
        {activeTab === 'home' && (
          <>
            {resumeNoticeTitle && (
              <AlertBanner
                tone="info"
                urgent={false}
                onDismiss={() => setResumeNoticeTitle(null)}
                dismissLabel={isHi ? 'सूचना बंद करें' : 'Dismiss notice'}
              >
                {isHi
                  ? `"${resumeNoticeTitle}" मैन्युअल रूप से जोड़ा गया मामला है और इसमें पहले से सहेजा गया मार्गदर्शन स्नैपशॉट नहीं है। नया मार्गदर्शन पाने के लिए ऊपर समस्या लिखें या बोलें।`
                  : `"${resumeNoticeTitle}" is a manually created case with no saved guidance snapshot yet. Describe your issue above to generate fresh guidance.`}
              </AlertBanner>
            )}

            {showHomeExtras && <HomeInfo lang={lang} health={health} onQuickTopic={(prompt) => submitToHaq(prompt, { extraHistory: [], actionIntent: 'new' })} />}

            {/* Language switch re-translate prompt without losing context */}
            {langMismatchNotice && response && lastUserMessage && (
              <Card tone="accent" padding="sm" className="no-print">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-[var(--haq-accent-surface-ink)]">
                    {isHi
                      ? 'क्या वर्तमान उत्तर भी हिन्दी में देखें?'
                      : 'Translate the current action plan to English?'}
                  </span>
                  <Button
                    variant="accent"
                    size="lg"
                    disabled={loading}
                    leftIcon={<Languages className="h-4 w-4" strokeWidth={1.85} />}
                    onClick={() =>
                      submitToHaq(lastUserMessage, {
                        actionIntent: 'translate',
                        targetLang: lang,
                      })
                    }
                  >
                    {isHi ? 'हिन्दी में दिखाएं' : 'Show in English'}
                  </Button>
                </div>
              </Card>
            )}

            {/* Guidance Loading Skeleton */}
            {loading && (
              <LoadingSkeleton
                variant="guidance"
                label={
                  isHi
                    ? 'आपकी समस्या समझकर आधिकारिक स्रोत और प्रासंगिक दस्तावेज़ जांचे जा रहे हैं...'
                    : 'Understanding your problem and checking official sources...'
                }
              />
            )}

            {/* Offline / Error Safe Fallback */}
            {lastError !== null && (
              <ErrorState
                title={isHi ? 'जानकारी लोड करने में समस्या आई' : 'Could not load guidance'}
                message={getLocalizedApiError(lastError, lang)}
                retryLabel={isHi ? 'पुनः प्रयास करें' : 'Retry'}
                onRetry={
                  lastAttemptRef.current
                    ? () => {
                        const attempt = lastAttemptRef.current;
                        if (attempt) submitToHaq(attempt.message, attempt.opts);
                      }
                    : undefined
                }
                actions={
                  <>
                    <a
                      href="tel:112"
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-danger)] bg-[var(--haq-danger)] px-4 py-2 text-sm font-bold text-[var(--haq-danger-ink)] tabular-nums transition-colors hover:bg-[var(--haq-danger-hover)]"
                    >
                      <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                      <span>{isHi ? 'आपातकाल 112' : 'Emergency 112'}</span>
                    </a>
                    <a
                      href="tel:181"
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-danger)] bg-[var(--haq-danger)] px-4 py-2 text-sm font-bold text-[var(--haq-danger-ink)] tabular-nums transition-colors hover:bg-[var(--haq-danger-hover)]"
                    >
                      <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                      <span>{isHi ? 'महिला हेल्पलाइन 181' : 'Women Helpline 181'}</span>
                    </a>
                    <a
                      href="tel:1930"
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-danger)] bg-[var(--haq-danger)] px-4 py-2 text-sm font-bold text-[var(--haq-danger-ink)] tabular-nums transition-colors hover:bg-[var(--haq-danger-hover)]"
                    >
                      <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                      <span>{isHi ? 'साइबर ठगी 1930' : 'Cyber Fraud 1930'}</span>
                    </a>
                    <a
                      href="tel:15100"
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-safe)] bg-[var(--haq-safe)] px-4 py-2 text-sm font-bold text-[var(--haq-safe-ink)] tabular-nums transition-colors hover:bg-[var(--haq-safe-hover)]"
                    >
                      <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                      <span>{isHi ? 'मुफ्त कानूनी मदद 15100' : 'Free Legal Aid 15100'}</span>
                    </a>
                  </>
                }
              />
            )}

            {/* Emergency Short-Circuit Card */}
            {response?.status === 'emergency' && (
              <EmergencyBanner
                data={response}
                lang={lang}
                onContinueToLegalInfo={() => submitToHaq(lastUserMessage, { bypassEmergency: true })}
              />
            )}

            {/* Single Plain-Language Clarifying Question */}
            {response?.status === 'needs_clarification' && (
              <Card
                as="section"
                padding="lg"
                aria-live="polite"
                className="space-y-4 border-2 border-[var(--haq-accent-border)]"
              >
                <p className="text-sm font-semibold text-[var(--haq-ink-muted)]">
                  {response.problem_summary}
                </p>
                <div className="space-y-1.5">
                  <h2 className="flex items-start gap-2 text-lg font-bold leading-snug text-[var(--haq-ink)]">
                    <HelpCircle
                      className="mt-1 h-5 w-5 shrink-0 text-[var(--haq-accent)]"
                      strokeWidth={1.85}
                      aria-hidden="true"
                    />
                    <span>{response.clarifying_question.question}</span>
                  </h2>
                  <p className="text-xs leading-relaxed text-[var(--haq-ink-muted)]">
                    <strong className="text-[var(--haq-ink)]">
                      {isHi ? 'यह जानकारी क्यों ज़रूरी है: ' : 'Why this matters: '}
                    </strong>
                    {isHi
                      ? 'सही राज्य, विभाग या सरकारी स्तर पता चलने पर ही हक़ सटीक पोर्टल और नियम दिखा सकता है।'
                      : 'Rules, grievance portals, and authorities differ by jurisdiction and scheme level.'}
                  </p>
                </div>
                <div className="grid gap-2.5">
                  {response.clarifying_question.quick_options.map((opt) => (
                    <Button
                      key={opt}
                      variant="secondary"
                      size="lg"
                      fullWidth
                      disabled={loading}
                      onClick={() => submitToHaq(opt)}
                      className="min-h-[48px] justify-start text-left"
                    >
                      {opt}
                    </Button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = clarifyCustomText.trim();
                    if (trimmed.length < 2 || loading) return;
                    submitToHaq(trimmed);
                  }}
                  className="flex flex-col gap-2 border-t border-[var(--haq-border)] pt-3 sm:flex-row sm:items-end"
                >
                  <div className="min-w-0 flex-1">
                    <FormField
                      id="haq-clarify-custom-input"
                      label={
                        isHi ? 'या अपने शब्दों में उत्तर लिखें' : 'Or type your answer in your own words'
                      }
                    >
                      {(a11yProps) => (
                        <Input
                          {...a11yProps}
                          type="text"
                          maxLength={500}
                          value={clarifyCustomText}
                          onChange={(e) => setClarifyCustomText(e.target.value)}
                          placeholder={
                            isHi
                              ? 'जैसे: यह उत्तर प्रदेश सरकार की वृद्धावस्था पेंशन है'
                              : 'e.g., This is an Uttar Pradesh old-age pension'
                          }
                        />
                      )}
                    </FormField>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {webSpeechAdapter.isRecognitionSupported() && (
                      <Button
                        type="button"
                        variant={clarifyListening ? 'danger' : 'secondary'}
                        size="md"
                        aria-pressed={clarifyListening}
                        onClick={handleToggleClarifySpeech}
                        leftIcon={
                          clarifyListening ? (
                            <MicOff className="h-4 w-4" strokeWidth={1.85} />
                          ) : (
                            <Mic className="h-4 w-4" strokeWidth={1.85} />
                          )
                        }
                        className="min-h-[44px] shrink-0"
                      >
                        {clarifyListening
                          ? isHi
                            ? 'रोकें'
                            : 'Stop'
                          : isHi
                            ? 'बोलें'
                            : 'Speak'}
                      </Button>
                    )}
                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      disabled={loading || clarifyCustomText.trim().length < 2}
                      className="min-h-[44px] min-w-[44px] shrink-0"
                    >
                      {isHi ? 'उत्तर भेजें' : 'Submit Answer'}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      disabled={loading}
                      onClick={() =>
                        submitToHaq(
                          isHi
                            ? 'केंद्र सरकार या अखिल भारतीय सामान्य मार्गदर्शन दिखाएं'
                            : 'Skip clarification and show general All-India guidance'
                        )
                      }
                      className="min-h-[44px] shrink-0"
                    >
                      {isHi ? 'छोड़ें — सामान्य मदद देखें' : 'Skip — show general guidance'}
                    </Button>
                  </div>
                </form>
              </Card>
            )}

            {/* Structured Grounded Action Plan */}
            {response &&
              (response.status === 'guidance_ready' ||
                response.status === 'unverified_jurisdiction' ||
                response.status === 'insufficient_sources') && (
                <GuidanceView
                  data={response}
                  lang={lang}
                  loading={loading}
                  responseMode={responseMode}
                  onChangeResponseMode={handleChangeResponseMode}
                  onOpenDraft={(draftType) => setActiveDraftType(draftType)}
                  onFollowUp={(msg, intent) => submitToHaq(msg, { actionIntent: intent })}
                  onClarifyJurisdiction={(nextChoice, followUpMsg) => {
                    handleChangeLocation(nextChoice);
                    submitToHaq(followUpMsg, { actionIntent: 'correct' });
                  }}
                  onSaveToCases={handleSaveCurrentToCases}
                  savedCaseId={savedCaseId}
                  onOpenChecklist={() => {
                    setDocumentsSubTab('checklist');
                    setActiveTab('documents');
                  }}
                  completedSteps={completedSteps}
                  onToggleStepComplete={handleToggleStepComplete}
                />
              )}
          </>
        )}

        {/* MY CASES & ACTION TRACKER VIEW */}
        <Suspense
          fallback={
            activeTab !== 'home' ? (
              <LoadingSkeleton
                variant="card"
                lines={4}
                label={isHi ? 'व्यू लोड हो रहा है...' : 'Loading view...'}
              />
            ) : null
          }
        >
        {activeTab === 'cases' && (
          <CasesView
            lang={lang}
            cases={cases}
            onCasesChange={setCases}
            onDeleteAllLocalData={handleDeleteAllLocalData}
            initialShowNewForm={pendingCreateCaseForm}
            onConsumeInitialShowNewForm={() => setPendingCreateCaseForm(false)}
            onOpenChecklistForCase={(cid) => {
              setChecklistCaseId(cid);
              setDocumentsSubTab('checklist');
              setActiveTab('documents');
            }}
            onOpenDraftWorkspaceForCase={(cid) => {
              setChecklistCaseId(cid);
              setDocumentsSubTab('drafts');
              setActiveTab('documents');
            }}
            onResumeOnHome={(c) => {
              activeRequestAbortRef.current?.abort();
              setLoading(false);
              setLastError(null);
              setLangMismatchNotice(false);
              setSessionContext([]);
              if (c.guidance_snapshot) {
                setResponse(c.guidance_snapshot);
                setLastUserMessage(c.summary);
                setLastIntakeContext(c.intake_context);
                setSavedCaseId(c.id);
                setCompletedSteps(
                  c.timeline
                    .map((entry, idx) => (entry.completed ? idx + 1 : -1))
                    .filter((n) => n > 0)
                );
                setResumeNoticeTitle(null);
                const snapLang: UILanguage = c.guidance_snapshot.language === 'en' ? 'en' : 'hi';
                setLangMismatchNotice(snapLang !== lang);
              } else {
                setResponse(null);
                setSavedCaseId(null);
                setCompletedSteps([]);
                setLastUserMessage('');
                setLastIntakeContext(undefined);
                setResumeNoticeTitle(c.title);
              }
              setActiveTab('home');
            }}
          />
        )}

        {/* DOCUMENTS & EVIDENCE CHECKLIST VIEW */}
        {activeTab === 'documents' && (
          <ChecklistView
            lang={lang}
            cases={cases}
            selectedCaseId={checklistCaseId}
            onSelectCaseId={setChecklistCaseId}
            onCasesChange={setCases}
            initialSubTab={documentsSubTab}
          />
        )}

        {/* SMART SERVICE DIRECTORY VIEW */}
        {activeTab === 'directory' && <DirectoryView lang={lang} />}

        {/* OFFICIAL SOURCES & VERIFICATION EXPLORER VIEW */}
        {activeTab === 'sources' && <SourcesView lang={lang} />}

        {/* DEDICATED GOOGLE SIGN-IN VIEW */}
        {activeTab === 'signin' && (
          <SignInPage
            lang={lang}
            onReturnHome={() => {
              if (typeof window !== 'undefined' && window.location.pathname === '/signin') {
                window.history.pushState(null, '', '/');
              }
              setActiveTab('home');
            }}
            onGoToCases={() => {
              if (typeof window !== 'undefined' && window.location.pathname === '/signin') {
                window.history.pushState(null, '', '/cases');
              }
              setActiveTab('cases');
            }}
          />
        )}

        {/* SETTINGS & PRIVACY VIEW */}
        {activeTab === 'settings' && (
          <SettingsView
            lang={lang}
            onToggleLang={handleToggleLang}
            highContrast={highContrast}
            onToggleContrast={handleToggleContrast}
            textScale={textScale}
            onCycleTextScale={handleCycleTextScale}
            locationChoice={locationChoice}
            onChangeLocation={handleChangeLocation}
            jurisdictions={jurisdictions}
            responseMode={responseMode}
            onChangeResponseMode={handleChangeResponseMode}
            health={health}
            onDeleteAllLocalData={handleDeleteAllLocalData}
          />
        )}
        </Suspense>
        </div>
      </main>

      {/* Full-width Indian Institutional Footer (UMANG / myScheme / CPGRAMS pattern) */}
      <footer className="no-print bg-[var(--haq-info)] pb-24 text-[var(--haq-info-ink)] md:pb-0">
        <div className="flex h-[4px] w-full" aria-hidden="true">
          <span className="flex-1 bg-[#FF9933]" />
          <span className="flex-1 bg-[#FFFFFF]" />
          <span className="flex-1 bg-[#138808]" />
        </div>
        <div className="mx-auto grid max-w-7xl gap-8 px-6 py-8 md:grid-cols-3">
          <div className="space-y-2">
            <p className="text-base font-extrabold">
              {isHi ? 'हक़ (Haq) — स्वतंत्र नागरिक सहायता मंच' : 'Haq (हक़) — Independent Citizen Platform'}
            </p>
            <p className="text-xs leading-relaxed opacity-90">
              {isHi
                ? 'यह कोई सरकारी विभाग, न्यायालय, पुलिस या लॉ फ़र्म नहीं है। सभी मार्गदर्शन पहचाने गए सार्वजनिक कानूनों और सरकारी पोर्टलों पर आधारित हैं। आपकी चैट सर्वर डेटाबेस में सेव नहीं होती।'
                : 'Independent platform, not a government authority, court, police department, or law firm. Guidance is grounded in identified public laws and official portals. No chat history is saved on any server.'}
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-bold uppercase tracking-wide opacity-90">
              {isHi ? 'त्वरित लिंक' : 'Quick Links'}
            </p>
            <div className="grid grid-cols-2 gap-1.5 text-xs font-semibold">
              <button type="button" onClick={() => setActiveTab('home')} className="min-h-[44px] cursor-pointer text-left underline-offset-2 hover:underline">
                {isHi ? 'होम' : 'Home'}
              </button>
              <button type="button" onClick={() => setActiveTab('cases')} className="min-h-[44px] cursor-pointer text-left underline-offset-2 hover:underline">
                {isHi ? 'मेरे मामले' : 'My Cases'}
              </button>
              <button type="button" onClick={() => setActiveTab('documents')} className="min-h-[44px] cursor-pointer text-left underline-offset-2 hover:underline">
                {isHi ? 'दस्तावेज़' : 'Documents'}
              </button>
              <button type="button" onClick={() => setActiveTab('directory')} className="min-h-[44px] cursor-pointer text-left underline-offset-2 hover:underline">
                {isHi ? 'सेवाएं' : 'Services'}
              </button>
              <button type="button" onClick={() => setActiveTab('sources')} className="min-h-[44px] cursor-pointer text-left underline-offset-2 hover:underline">
                {isHi ? 'सहायता और स्रोत' : 'Help & Sources'}
              </button>
              <button type="button" onClick={() => setActiveTab('settings')} className="min-h-[44px] cursor-pointer text-left underline-offset-2 hover:underline">
                {isHi ? 'सेटिंग्स' : 'Settings'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-bold uppercase tracking-wide opacity-90">
              {isHi ? '24×7 राष्ट्रीय हेल्पलाइन' : '24×7 National Helplines'}
            </p>
            <ul className="space-y-1 text-xs font-semibold">
              <li>
                <a href="tel:112" className="underline-offset-2 hover:underline">
                  {isHi ? '112 — आपातकाल (पुलिस / एम्बुलेंस / फायर)' : '112 — Emergency (Police / Ambulance / Fire)'}
                </a>
              </li>
              <li>
                <a href="tel:181" className="underline-offset-2 hover:underline">
                  {isHi ? '181 — महिला हेल्पलाइन' : '181 — Women Helpline'}
                </a>
                {' · '}
                <a href="tel:1098" className="underline-offset-2 hover:underline">
                  {isHi ? '1098 — चाइल्डलाइन' : '1098 — Childline'}
                </a>
              </li>
              <li>
                <a href="tel:1930" className="underline-offset-2 hover:underline">
                  {isHi ? '1930 — साइबर ठगी' : '1930 — Cyber Fraud'}
                </a>
                {' · '}
                <a href="tel:14567" className="underline-offset-2 hover:underline">
                  {isHi ? '14567 — वरिष्ठ नागरिक' : '14567 — Senior Citizens'}
                </a>
              </li>
              <li>
                <a href="tel:15100" className="underline-offset-2 hover:underline">
                  {isHi ? '15100 — निःशुल्क कानूनी सहायता (NALSA / DLSA)' : '15100 — Free Legal Aid (NALSA / DLSA)'}
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/15 px-6 py-3 text-center text-xs opacity-85">
          {isHi
            ? 'सत्यापित कार्यक्षेत्र: केंद्र सरकार एवं उत्तर प्रदेश (लखनऊ) · स्थानीय डेटा केवल आपके ब्राउज़र में सहेजा जाता है।'
            : 'Verified Coverage: Central Government & Uttar Pradesh (Lucknow) · Local case data stays only in your browser.'}
        </div>
      </footer>

      {/* Reviewable Document Draft Sheet */}
      {activeDraftType && response && 'problem_summary' in response && (
        <Suspense fallback={null}>
          <DraftModal
            draftType={activeDraftType}
            lang={lang}
            initialSummary={lastUserMessage || response.problem_summary}
            caseId={savedCaseId}
            onClose={() => setActiveDraftType(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
