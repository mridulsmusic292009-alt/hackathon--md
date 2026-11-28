import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Cpu,
  ExternalLink,
  FileText,
  Info,
  Languages,
  Layers,
  ListChecks,
  MessageCircle,
  MessageSquareQuote,
  Mic,
  MicOff,
  Pause,
  PhoneCall,
  Play,
  Scale,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { webSpeechAdapter } from '../speech/adapter';
import type { ActionIntent, GuidanceResponse, ReliabilityOutcome, ResponseMode, UILanguage } from '../types';
import { ResearchDetailsPanel } from './ResearchDetailsPanel';
import {
  SourceEvidenceList,
  evaluateSourceGroundStatus,
  getBindingTierLabel,
  safeHttpUrl,
} from './SourceEvidenceList';
import {
  AlertBanner,
  Button,
  Card,
  FormField,
  InfoPanel,
  Input,
  LoadingSkeleton,
  SourceRefTag,
  StatusBadge,
  SuccessBanner,
  Tabs,
  Tooltip,
} from './ui';

interface Props {
  data: GuidanceResponse;
  lang: UILanguage;
  loading: boolean;
  responseMode: ResponseMode;
  onChangeResponseMode: (mode: ResponseMode) => void;
  onOpenDraft: (draftType: string) => void;
  onFollowUp: (message: string, intent: ActionIntent) => void;
  onClarifyJurisdiction?: (nextLocationChoice: string, followUpMessage: string) => void;
  onSaveToCases?: () => void;
  savedCaseId?: string | null;
  onOpenChecklist?: () => void;
  completedSteps?: number[];
  onToggleStepComplete?: (stepNumber: number) => void;
}

const RELIABILITY_UI_LABELS: Record<
  ReliabilityOutcome,
  { hi: string; en: string; descHi: string; descEn: string; tone: 'safe' | 'warn' | 'info' }
> = {
  supported_by_official_information: {
    hi: 'आधिकारिक जानकारी द्वारा समर्थित',
    en: 'Supported by official information',
    descHi: 'मुख्य मार्गदर्शन लागू क्षेत्र के वर्तमान और सत्यापित आधिकारिक स्रोतों पर आधारित है।',
    descEn: 'Key points match current verified official sources for the applicable jurisdiction.',
    tone: 'safe',
  },
  partially_verified: {
    hi: 'आंशिक रूप से सत्यापित',
    en: 'Partially verified',
    descHi: 'सामान्य नियम सत्यापित हैं; राज्य या स्थानीय पोर्टल विवरण की पुष्टि आधिकारिक साइट पर करें।',
    descEn: 'Core rules are verified; confirm state or local office details on official portals.',
    tone: 'info',
  },
  more_information_required: {
    hi: 'अतिरिक्त जानकारी आवश्यक',
    en: 'More information required',
    descHi: 'सही पोर्टल और नियम तय करने के लिए राज्य या विभाग की जानकारी मददगार होगी।',
    descEn: 'Clarifying your state or authority type will pinpoint the exact office and rules.',
    tone: 'warn',
  },
  conflicting_information_found: {
    hi: 'स्रोतों में भिन्नता मिली',
    en: 'Conflicting information found',
    descHi: 'उपलब्ध दस्तावेज़ों में अंतर या पुराने संस्करण दिखे हैं; अंतिम पुष्टि आधिकारिक पोर्टल पर करें।',
    descEn: 'Official records differ across versions or dates; confirm directly on the official portal.',
    tone: 'warn',
  },
  no_sufficiently_reliable_source_found: {
    hi: 'पर्याप्त विश्वसनीय स्रोत नहीं मिला',
    en: 'No sufficiently reliable source found',
    descHi: 'सीधा सत्यापित दस्तावेज़ नहीं मिला; हक़ अनुमानित नियम नहीं बनाता।',
    descEn: 'No direct verified source matched; Haq avoids guessing or inventing citations.',
    tone: 'warn',
  },
};

const DRAFT_LABELS: Record<string, { hi: string; en: string }> = {
  up_pension_grievance: { hi: 'यूपी पेंशन शिकायत ड्राफ्ट', en: 'Draft UP Pension Grievance' },
  up_rti_status: { hi: 'यूपी RTI आवेदन ड्राफ्ट', en: 'Draft UP RTI Request' },
  central_cpgrams_grievance: { hi: 'CPGRAMS शिकायत ड्राफ्ट', en: 'Draft CPGRAMS Grievance' },
  central_rti_status: { hi: 'केंद्रीय RTI ड्राफ्ट', en: 'Draft Central RTI Request' },
  consumer_complaint_nch: { hi: 'उपभोक्ता शिकायत ड्राफ्ट', en: 'Draft Consumer Complaint' },
  police_complaint_draft: { hi: 'पुलिस सूचना / शिकायत ड्राफ्ट', en: 'Draft Police Report' },
  labour_unpaid_wages_complaint: {
    hi: 'बकाया वेतन व नौकरी सुरक्षा ड्राफ्ट',
    en: 'Draft Labour Wage Complaint',
  },
  scholarship_delay_application: {
    hi: 'छात्रवृत्ति देरी निवेदन ड्राफ्ट',
    en: 'Draft Scholarship Representation',
  },
  departmental_representation: {
    hi: 'विभागीय आवेदन / शिकायत ड्राफ्ट',
    en: 'Draft Department Application',
  },
  bank_upi_fraud_dispute: { hi: 'बैंक / UPI ठगी विवाद ड्राफ्ट', en: 'Draft Bank / UPI Dispute' },
};

const RESPONSE_MODES: Array<{ id: ResponseMode; hi: string; en: string }> = [
  { id: 'simple', hi: 'सरल भाषा', en: 'Simple Explanation' },
  { id: 'detailed', hi: 'विस्तृत मार्गदर्शन', en: 'Detailed Guidance' },
  { id: 'quick_action', hi: 'त्वरित कदम', en: 'Quick Action Plan' },
];

const FOLLOW_UP_MODE_LABELS: Record<string, { hi: string; en: string }> = {
  simpler: { hi: 'सरल किया गया उत्तर', en: 'Simplified view' },
  summarize: { hi: 'संक्षिप्त योजना', en: 'Summary view' },
  translate: { hi: 'अनुवादित उत्तर', en: 'Translated view' },
  explain_step: { hi: 'कदम का स्पष्टीकरण', en: 'Step explanation' },
  correct: { hi: 'संशोधित जानकारी', en: 'Updated details' },
  add_detail: { hi: 'जोड़ा गया विवरण', en: 'Detail added' },
};

function formatDynamicLabel(raw: string): string {
  return raw
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

function inferFollowUpIntent(text: string): ActionIntent {
  const t = text.toLowerCase();
  if (/\b(simpler|simple words|easy language|asan bhasha|aasaan)\b|आसान भाषा|सरल शब्दों/i.test(t)) {
    return 'simpler';
  }
  if (/\b(summary|summarize|short version|in short|sankshipt)\b|संक्षेप|सारांश/i.test(t)) {
    return 'summarize';
  }
  if (/\b(step\s*\d+|explain step|what does step|kadam\s*\d+)\b|कदम\s*\d+/i.test(t)) {
    return 'explain_step';
  }
  if (/\b(actually|wrong|correction|not what i meant|instead)\b|गलत|सुधार/i.test(t)) {
    return 'correct';
  }
  return 'add_detail';
}

const LOCAL_TIER_LABELS: Record<string, { hi: string; en: string }> = {
  panchayat: { hi: 'ग्राम पंचायत / ब्लॉक स्तर', en: 'Gram Panchayat / Block Tier' },
  municipal: { hi: 'नगर निगम / स्थानीय निकाय', en: 'Municipal / Urban Local Body' },
  district: { hi: 'जिला / तहसील प्रशासन', en: 'District / Tehsil Administration' },
  court_tribunal: { hi: 'न्यायालय / अधिकरण', en: 'Court / Tribunal' },
  public_authority: { hi: 'सार्वजनिक प्राधिकरण', en: 'Public Authority' },
};

export function GuidanceView({
  data,
  lang,
  loading,
  responseMode,
  onChangeResponseMode,
  onOpenDraft,
  onFollowUp,
  onClarifyJurisdiction,
  onSaveToCases,
  savedCaseId,
  onOpenChecklist,
  completedSteps = [],
  onToggleStepComplete,
}: Props) {
  const isHi = lang === 'hi';
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [followUpText, setFollowUpText] = useState('');
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [clarifyAnswerText, setClarifyAnswerText] = useState('');
  const [clarifySkipped, setClarifySkipped] = useState(false);
  const [clarifyListening, setClarifyListening] = useState(false);
  const [clarifySpeechError, setClarifySpeechError] = useState<string | null>(null);
  const clarifyStopSpeechRef = useRef<(() => void) | null>(null);
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<{
    step: number;
    ok: boolean;
    message: string;
  } | null>(null);

  const saveClickedRef = useRef(false);
  const prevSavedCaseIdRef = useRef<string | null | undefined>(savedCaseId);
  const pendingFollowUpClearRef = useRef(false);
  const submittedDataRef = useRef<GuidanceResponse>(data);
  const prevDataRef = useRef<GuidanceResponse>(data);
  const wasLoadingRef = useRef(loading);
  const copyTimerRef = useRef<number | null>(null);
  const followUpInputRef = useRef<HTMLInputElement | null>(null);

  const sourceMap = useMemo(
    () => new Map(data.sources.map((src) => [src.id, src])),
    [data.sources]
  );

  const scopedStructuredEvidence = useMemo(() => {
    const sourceIdSet = new Set(data.sources.map((s) => s.id));
    const expectedStateCode = (data.jurisdiction.state_code || '').toUpperCase();
    const isUP =
      data.jurisdiction.state === 'uttar_pradesh' || expectedStateCode.startsWith('IN-UP');
    return (data.structured_evidence ?? []).filter((ev) => {
      if (sourceIdSet.has(ev.source_id)) return true;
      const evJur = (ev.jurisdiction || '').toUpperCase();
      if (evJur === 'IN-CENTRAL') return true;
      if (expectedStateCode && evJur.startsWith(expectedStateCode)) return true;
      if (isUP && evJur.startsWith('IN-UP')) return true;
      return false;
    });
  }, [data.structured_evidence, data.sources, data.jurisdiction.state, data.jurisdiction.state_code]);

  const evidenceBySourceId = useMemo(() => {
    const map = new Map<string, NonNullable<GuidanceResponse['structured_evidence']>[number]>();
    for (const ev of scopedStructuredEvidence) {
      if (ev.source_id && !map.has(ev.source_id)) {
        map.set(ev.source_id, ev);
      }
    }
    return map;
  }, [scopedStructuredEvidence]);

  const isUnverifiedOtherState =
    !data.jurisdiction.verified && data.jurisdiction.state !== 'uttar_pradesh';

  const sanitizedRightsAndOptions = useMemo(() => {
    if (!isUnverifiedOtherState) return data.rights_and_options;
    const cleanText = (txt: string) =>
      txt
        .replace(/\s*(?:or|या)\s*UP Jan Sunwai\s*\(1076\)\s*/gi, ' ')
        .replace(/\bUP Jan Sunwai\s*\(1076\)/gi, isHi ? 'राज्य जन-शिकायत पोर्टल' : 'State Grievance Portal')
        .replace(/\bfcs\.up\.gov\.in\b/gi, isHi ? 'राज्य खाद्य पोर्टल' : 'State PDS Portal')
        .replace(/\s{2,}/g, ' ')
        .trim();
    return data.rights_and_options.map((opt) => ({
      ...opt,
      title: cleanText(opt.title),
      plain_explanation: cleanText(opt.plain_explanation),
    }));
  }, [data.rights_and_options, isUnverifiedOtherState, isHi]);

  const combinedIssues = useMemo(() => {
    const sanitizeTitle = (title: string) =>
      isUnverifiedOtherState ? title.replace(/\s*\(UP[^)]*\)/gi, '').trim() : title;
    const sanitizeSummary = (summary: string) =>
      isUnverifiedOtherState &&
      /\b(up|jan sunwai|1076|sspy|fcs\.up|bhulekh|rccms|edistrict\.up|uplabour)\b|यूपी|जनसुनवाई/i.test(summary)
        ? isHi
          ? `${data.jurisdiction.state || 'आपके राज्य'} के राज्य-स्तरीय पोर्टल सत्यापित नहीं हैं; नीचे केवल सत्यापित केंद्रीय व DLSA (15100) विकल्प देखें।`
          : `State portals for ${data.jurisdiction.state || 'your state'} are unverified; see verified Central & DLSA (15100) options below.`
        : summary;

    const base = (data.detected_issues ?? []).map((issue) => ({
      ...issue,
      title: sanitizeTitle(issue.title),
      summary: sanitizeSummary(issue.summary),
    }));
    const seenKeys = new Set(
      base.map((i) => (i.sub_issue || i.domain || i.title).toLowerCase())
    );
    for (const ci of data.query_understanding?.connected_issues ?? []) {
      const key = (ci.sub_issue || ci.subject || (isHi ? ci.title_hi : ci.title_en)).toLowerCase();
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      base.push({
        domain: ci.domain_hint || ci.subject,
        sub_issue: ci.sub_issue || ci.subject,
        title: sanitizeTitle(isHi ? ci.title_hi : ci.title_en),
        summary: sanitizeSummary((isHi ? ci.summary_hi : ci.summary_en) || ''),
        recommended_route: '',
        source_ids: [],
      });
    }
    return base;
  }, [data.detected_issues, data.query_understanding?.connected_issues, data.jurisdiction.verified, data.jurisdiction.state, isHi]);

  const deduplicatedNotes = useMemo(() => {
    const seen = new Set<string>();
    const notes: string[] = [];
    const candidates = [
      ...(data.uncertainty_notes ?? []),
      ...(data.jurisdiction.note ? [data.jurisdiction.note] : []),
    ];
    for (const raw of candidates) {
      const cleaned = raw.trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        notes.push(cleaned);
      }
    }
    return notes;
  }, [data.uncertainty_notes, data.jurisdiction.note]);

  // Reset voice synthesis & clarification state on data change / unmount
  useEffect(() => {
    webSpeechAdapter.stopSpeaking();
    clarifyStopSpeechRef.current?.();
    clarifyStopSpeechRef.current = null;
    setClarifyListening(false);
    setClarifySpeechError(null);
    setSpeaking(false);
    setPaused(false);
    setCopyFeedback(null);

    if (prevDataRef.current !== data) {
      setClarifySkipped(false);
      setClarifyAnswerText('');
      if (pendingFollowUpClearRef.current) {
        pendingFollowUpClearRef.current = false;
        setFollowUpText('');
        setFollowUpError(null);
      }
      prevDataRef.current = data;
    }

    return () => {
      clarifyStopSpeechRef.current?.();
      webSpeechAdapter.stopSpeaking();
    };
  }, [data]);

  // Preserve typed follow-up text when a request fails and loading ends without data changing
  useEffect(() => {
    if (wasLoadingRef.current && !loading && pendingFollowUpClearRef.current) {
      if (submittedDataRef.current === data) {
        pendingFollowUpClearRef.current = false;
      }
    }
    wasLoadingRef.current = loading;
  }, [loading, data]);

  // Surface SuccessBanner when savedCaseId transitions after clicking Save
  useEffect(() => {
    if (
      saveClickedRef.current &&
      savedCaseId &&
      savedCaseId !== prevSavedCaseIdRef.current
    ) {
      setShowSaveSuccess(true);
      saveClickedRef.current = false;
    }
    if (!savedCaseId) {
      setShowSaveSuccess(false);
    }
    prevSavedCaseIdRef.current = savedCaseId;
  }, [savedCaseId]);

  // Cleanup clipboard feedback timeout on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  function handleStartOrStopSpeech() {
    if (speaking) {
      webSpeechAdapter.stopSpeaking();
      setSpeaking(false);
      setPaused(false);
      return;
    }

    const speechParts: string[] = [];
    if (data.safety_strip?.message) {
      speechParts.push(data.safety_strip.message);
    }
    if (data.safety_alert?.message) {
      speechParts.push(data.safety_alert.message);
    }
    if (data.contradiction_report?.has_contradictions) {
      speechParts.push(
        isHi
          ? 'ध्यान दें: उपलब्ध स्रोतों में कुछ असंगति पाई गई है, कृपया आधिकारिक पोर्टल पर पुष्टि करें।'
          : 'Note: Available sources show some inconsistencies; please confirm on the official portal.'
      );
    }
    speechParts.push(
      data.problem_summary,
      data.what_this_means,
      data.what_to_do_first,
      ...data.workflow_steps.map((s) => `${s.step}. ${s.title}. ${s.action}`)
    );

    const summaryText = speechParts.filter(Boolean).join('. ');
    setSpeaking(true);
    setPaused(false);
    webSpeechAdapter.speak(summaryText, data.language === 'en' ? 'en-IN' : 'hi-IN', () => {
      setSpeaking(false);
      setPaused(false);
    });
  }

  function handleTogglePause() {
    if (!speaking) return;
    if (paused) {
      webSpeechAdapter.resumeSpeaking();
      setPaused(false);
    } else {
      webSpeechAdapter.pauseSpeaking();
      setPaused(true);
    }
  }

  function handleSaveClick() {
    if (!onSaveToCases || savedCaseId) return;
    saveClickedRef.current = true;
    onSaveToCases();
  }

  function handleFollowUpSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = followUpText.trim();
    if (trimmed.length < 2) {
      setFollowUpError(
        isHi
          ? 'कृपया आगे का सवाल पूछने के लिए कम से कम 2 अक्षर लिखें।'
          : 'Please enter at least 2 characters for your follow-up question.'
      );
      return;
    }
    if (loading) return;
    setFollowUpError(null);
    submittedDataRef.current = data;
    pendingFollowUpClearRef.current = true;
    onFollowUp(trimmed, inferFollowUpIntent(trimmed));
  }

  async function handleCopyScript(stepNumber: number, scriptText: string) {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }

    let copied = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(scriptText);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied && typeof document !== 'undefined') {
      const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const ta = document.createElement('textarea');
      try {
        ta.value = scriptText;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      } finally {
        if (ta.parentNode) ta.parentNode.removeChild(ta);
        if (prevFocus && document.contains(prevFocus)) prevFocus.focus();
      }
    }

    setCopyFeedback({
      step: stepNumber,
      ok: copied,
      message: copied
        ? isHi
          ? 'कॉपी हो गया'
          : 'Copied'
        : isHi
          ? 'कॉपी नहीं हो सका — कृपया टेक्स्ट चुनकर कॉपी करें।'
          : 'Copy failed — select text manually.',
    });

    copyTimerRef.current = window.setTimeout(() => {
      setCopyFeedback(null);
      copyTimerRef.current = null;
    }, 4000);
  }

  function renderSourceTags(sourceIds: string[] | undefined) {
    const ids = (sourceIds ?? []).filter(Boolean);
    if (ids.length === 0) {
      return (
        <StatusBadge
          size="sm"
          tone="neutral"
          icon={<Info className="h-4 w-4" strokeWidth={1.85} />}
          label={isHi ? 'व्यावहारिक मार्गदर्शन' : 'Practical guidance'}
        />
      );
    }
    return ids.map((id) => {
      const src = sourceMap.get(id);
      const ev = evidenceBySourceId.get(id);
      const groundStatus = src ? evaluateSourceGroundStatus(src) : null;
      const baseTitle = src ? src.title : ev?.document_title || id;
      const citationTitle = ev?.page_number
        ? `${baseTitle} (${isHi ? 'पृष्ठ' : 'p.'} ${ev.page_number})`
        : baseTitle;
      return (
        <SourceRefTag
          key={id}
          sourceId={id}
          label={citationTitle}
          href={safeHttpUrl(src?.official_url || ev?.original_url)}
          verified={Boolean(groundStatus?.isVerified)}
        />
      );
    });
  }

  function handleToggleClarifySpeech() {
    if (clarifyListening) {
      clarifyStopSpeechRef.current?.();
      clarifyStopSpeechRef.current = null;
      setClarifyListening(false);
      return;
    }
    setClarifySpeechError(null);
    setClarifyListening(true);
    clarifyStopSpeechRef.current = webSpeechAdapter.startListening({
      lang: isHi ? 'hi-IN' : 'en-IN',
      onResult: (transcript) => {
        if (transcript) setClarifyAnswerText(transcript);
      },
      onError: () => {
        setClarifySpeechError(
          isHi
            ? 'आवाज़ स्पष्ट नहीं सुनी गई — कृपया नीचे लिखें।'
            : 'Could not hear clearly — please type your answer.'
        );
        setClarifyListening(false);
      },
      onEnd: () => {
        clarifyStopSpeechRef.current = null;
        setClarifyListening(false);
      },
    });
  }

  function handleQuickClarifyOption(opt: string) {
    if (!onClarifyJurisdiction) {
      onFollowUp(opt, 'add_detail');
      return;
    }
    if (/uttar pradesh|lucknow|उत्तर प्रदेश|लखनऊ/i.test(opt)) {
      onClarifyJurisdiction('uttar_pradesh', opt);
    } else if (/central|epfo|केंद्र/i.test(opt)) {
      onClarifyJurisdiction('central', opt);
    } else if (/other|another state|अन्य राज्य/i.test(opt)) {
      onClarifyJurisdiction('other_state', opt);
    } else {
      onFollowUp(opt, 'add_detail');
    }
  }

  const docCount = data.document_checklist?.length ?? 0;
  const synthesisSupported = webSpeechAdapter.isSynthesisSupported();
  const speechRecognitionSupported = webSpeechAdapter.isRecognitionSupported();
  const hasLangMismatch =
    (isHi && data.language === 'en') || (!isHi && data.language !== 'en');

  const completedStepSet = useMemo(() => new Set(completedSteps), [completedSteps]);

  const reliabilityUiMeta = data.reliability_assessment
    ? RELIABILITY_UI_LABELS[data.reliability_assessment.outcome]
    : null;

  const safeClarificationQuestions = useMemo(
    () =>
      (data.clarification_plan?.questions ?? [])
        .filter((q) => !q.requests_sensitive_credentials)
        .slice(0, 2),
    [data.clarification_plan]
  );

  const showTargetedClarification =
    Boolean(data.clarification_plan?.needs_clarification) &&
    safeClarificationQuestions.length > 0 &&
    !clarifySkipped;

  const situationRelationMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const ci of data.situation_analysis?.connected_issues ?? []) {
      if (ci.subject && ci.relationship_note) {
        map.set(ci.subject.toLowerCase(), ci.relationship_note);
      }
      if (ci.title && ci.relationship_note) {
        map.set(ci.title.toLowerCase(), ci.relationship_note);
      }
    }
    return map;
  }, [data.situation_analysis]);

  const rightsClaimTierMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of data.evidence_reasoning?.claim_evidence_map ?? []) {
      const m = c.claim_location.match(/^rights_and_options\[(\d+)\]$/);
      if (m) {
        const tierLabel = getBindingTierLabel(c.binding_tier, isHi);
        if (tierLabel) map.set(Number(m[1]), tierLabel);
      }
    }
    return map;
  }, [data.evidence_reasoning, isHi]);

  const requiredDocsSummary = useMemo(() => {
    if (data.document_checklist && data.document_checklist.length > 0) {
      return data.document_checklist.slice(0, 6).map((item) => ({
        label: item.label,
        requirement_level: item.requirement_level,
        where_to_get: item.where_to_get,
      }));
    }
    return (data.decision_plan?.required_documents_and_info ?? []).slice(0, 6);
  }, [data.document_checklist, data.decision_plan]);

  const combinedLimitations = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of [
      ...data.limitations,
      ...(data.decision_plan?.remaining_uncertainties ?? []),
    ]) {
      const cleaned = item.trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(cleaned);
      }
    }
    return out;
  }, [data.limitations, data.decision_plan]);

  const isUnknownJurisdiction = data.jurisdiction.level === 'unknown';
  const jurisdictionBadgeTone: 'safe' | 'warn' | 'info' = !data.jurisdiction.verified || isUnknownJurisdiction
    ? 'warn'
    : data.jurisdiction.state && data.jurisdiction.state !== 'uttar_pradesh'
      ? 'info'
      : 'safe';

  const jurisdictionLabel = isUnknownJurisdiction
    ? isHi
      ? 'क्षेत्र अनिर्दिष्ट — अखिल भारतीय / सामान्य मार्गदर्शन'
      : 'Jurisdiction Not Specified — All-India Guidance'
    : data.jurisdiction.verified
      ? data.jurisdiction.state === 'uttar_pradesh'
        ? isHi
          ? `सत्यापित क्षेत्र: उत्तर प्रदेश (${data.jurisdiction.district || 'लखनऊ'})`
          : `Verified: Uttar Pradesh (${data.jurisdiction.district || 'Lucknow'})`
        : data.jurisdiction.state
          ? isHi
            ? `केंद्रीय कानून लागू · ${data.jurisdiction.state} (स्थानीय दफ्तर जांचें)`
            : `Central Law Applies · ${data.jurisdiction.state} (Confirm local office)`
          : isHi
            ? 'सत्यापित क्षेत्र: केंद्र सरकार (अखिल भारतीय)'
            : 'Verified: Central / All-India'
      : isHi
        ? `असत्यापित राज्य: ${data.jurisdiction.state || 'अन्य'}`
        : `State Rules Unverified: ${data.jurisdiction.state || 'Other'}`;

  const localTierKey =
    data.jurisdiction.local_tier ||
    data.query_understanding?.applicable_jurisdiction?.local_tier ||
    null;
  const localTierLabel = localTierKey
    ? LOCAL_TIER_LABELS[localTierKey]?.[lang] ?? formatDynamicLabel(localTierKey)
    : null;
  const missingInfoList = data.query_understanding?.missing_information ?? [];
  const needsCurrentInfo = Boolean(
    data.query_understanding?.required_knowledge_and_evidence?.needs_current_information ||
      data.orchestration_decision?.action === 'request_external_research'
  );
  const retrievalErrors = data.orchestration_decision?.retrieval_errors ?? [];
  const supersededNotices = data.superseded_notices ?? [];
  const conflictWarnings = data.conflict_warnings ?? [];
  const discoveredSources = data.discovered_sources ?? [];

  const piiLabel =
    data.redacted_pii_types && data.redacted_pii_types.length > 0
      ? isHi
        ? `निजी विवरण हटाए गए: ${data.redacted_pii_types.join(', ')}`
        : `PII redacted: ${data.redacted_pii_types.join(', ')}`
      : isHi
        ? 'निजी नंबर सुरक्षित रूप से हटाए गए'
        : 'Sensitive IDs redacted for privacy';

  const followUpBadgeLabel =
    data.follow_up_mode && data.follow_up_mode !== 'new'
      ? FOLLOW_UP_MODE_LABELS[data.follow_up_mode]?.[lang] ?? data.follow_up_mode
      : null;

  return (
    <div className="space-y-5">
      {/* Safety Strip (Immediate Help for Domestic Violence / Threats) */}
      {data.safety_strip && (
        <AlertBanner
          tone="danger"
          urgent
          title={isHi ? 'तत्काल सुरक्षा सहायता' : 'Immediate Safety Support'}
          icon={<ShieldAlert className="h-5 w-5 shrink-0" strokeWidth={1.85} />}
          actions={
            <>
              {data.safety_strip.contacts
                .filter((c) => Boolean(c.phone_number || safeHttpUrl(c.official_source_url)))
                .map((c) => {
                  const safeUrl = safeHttpUrl(c.official_source_url);
                  return (
                    <a
                      key={c.id}
                      href={c.phone_number ? `tel:${c.phone_number}` : safeUrl}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-danger)] bg-[var(--haq-danger)] px-3.5 py-2 text-sm font-bold text-[var(--haq-danger-ink)] tabular-nums transition-colors hover:bg-[var(--haq-danger-hover)]"
                    >
                      <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                      <span>{c.phone_number || (isHi ? 'सहायता' : 'Help')}</span>
                    </a>
                  );
                })}
              {!data.safety_strip.contacts.some((c) => c.phone_number === '112') && (
                <a
                  href="tel:112"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-danger)] bg-[var(--haq-danger)] px-3.5 py-2 text-sm font-bold text-[var(--haq-danger-ink)] tabular-nums transition-colors hover:bg-[var(--haq-danger-hover)]"
                >
                  <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                  <span>112</span>
                </a>
              )}
            </>
          }
        >
          <p className="font-semibold">{data.safety_strip.message}</p>
        </AlertBanner>
      )}

      {/* Urgent Financial Fraud / Elder Support Alert Banner */}
      {data.safety_alert && (
        <AlertBanner
          tone="warn"
          urgent
          title={isHi ? 'त्वरित कार्रवाई चेतावनी' : 'Urgent Action Alert'}
          icon={<ShieldAlert className="h-5 w-5 shrink-0" strokeWidth={1.85} />}
          actions={data.safety_alert.contacts
            .filter((c) => Boolean(c.phone_number || safeHttpUrl(c.official_source_url)))
            .map((c) => {
              const safeUrl = safeHttpUrl(c.official_source_url);
              return (
                <a
                  key={c.id}
                  href={c.phone_number ? `tel:${c.phone_number}` : safeUrl}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-danger)] bg-[var(--haq-danger)] px-3.5 py-2 text-sm font-bold text-[var(--haq-danger-ink)] tabular-nums transition-colors hover:bg-[var(--haq-danger-hover)]"
                >
                  <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                  <span>{c.phone_number || (isHi ? 'सहायता' : 'Help')}</span>
                </a>
              );
            })}
        >
          <p className="font-semibold">{data.safety_alert.message}</p>
        </AlertBanner>
      )}

      {/* Top Status & Jurisdiction Notices */}
      {data.status === 'unverified_jurisdiction' && (
        <AlertBanner
          tone="warn"
          urgent={false}
          title={
            isHi
              ? `${data.jurisdiction.state || 'इस राज्य'} के राज्य पोर्टल सत्यापित नहीं हैं`
              : `State portals for ${data.jurisdiction.state || 'this state'} are not verified`
          }
          actions={
            <a
              href="tel:15100"
              className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-safe)] bg-[var(--haq-safe)] px-3.5 py-2 text-sm font-bold text-[var(--haq-safe-ink)] tabular-nums transition-colors hover:bg-[var(--haq-safe-hover)]"
            >
              <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
              <span>{isHi ? 'मुफ्त कानूनी सहायता 15100' : 'Free Legal Aid 15100'}</span>
            </a>
          }
        >
          <p>
            {isHi
              ? `हक़ के डेटाबेस में अभी केवल केंद्र सरकार और उत्तर प्रदेश के राज्य पोर्टल सत्यापित हैं। इसलिए ${data.jurisdiction.state || 'इस राज्य'} के राज्य-स्तरीय पोर्टल या ड्राफ्ट यहाँ नहीं दिखाए गए हैं — नीचे केवल सत्यापित केंद्रीय / अखिल भारतीय विकल्प और DLSA (15100) कानूनी सहायता दी गई है।`
              : `Haq currently verifies Central/All-India and Uttar Pradesh portals only. State-specific portals and state drafts for ${data.jurisdiction.state || 'your state'} are not verified here — only verified Central/All-India routes and DLSA (15100) legal aid are shown below.`}
          </p>
          {data.jurisdiction.note ? <p className="mt-1 font-semibold">{data.jurisdiction.note}</p> : null}
        </AlertBanner>
      )}

      {data.status === 'insufficient_sources' && (
        <AlertBanner
          tone="info"
          urgent={false}
          title={
            isHi
              ? 'इस विशिष्ट स्थिति के लिए सीमित सत्यापित स्रोत उपलब्ध हैं'
              : 'Limited Verified Local Sources for This Specific Query'
          }
          actions={
            <a
              href="tel:15100"
              className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-safe)] bg-[var(--haq-safe)] px-3.5 py-2 text-sm font-bold text-[var(--haq-safe-ink)] tabular-nums transition-colors hover:bg-[var(--haq-safe-hover)]"
            >
              <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
              <span>{isHi ? 'DLSA कानूनी सहायता 15100' : 'DLSA Legal Aid 15100'}</span>
            </a>
          }
        >
          <p>
            {isHi
              ? 'इस विशिष्ट प्रश्न के लिए सटीक स्थानीय नियम अभी हक़ के सत्यापित डेटाबेस में शामिल नहीं हैं, इसलिए हक़ कोई अनुमान नहीं लगाता। नीचे सत्यापित सामान्य जन-शिकायत (जनसुनवाई / CPGRAMS), RTI, मुफ्त कानूनी सहायता (DLSA 15100) और खोजे गए आधिकारिक लिंक दिए गए हैं।'
              : 'Haq’s verified source index does not yet cover specific local rules for this exact scenario, so Haq avoids guessing. Verified All-India grievance, RTI, Free Legal Aid (DLSA 15100) routes, and any unverified official portals are shown below.'}
          </p>
        </AlertBanner>
      )}

      {/* Main Summary, Mode Controls & Epistemic Card */}
      <Card as="article" padding="lg" className="space-y-4">
        {/* Metadata StatusBadge Row + TTS Controls */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              size="sm"
              tone={jurisdictionBadgeTone}
              icon={
                jurisdictionBadgeTone === 'safe' ? (
                  <ShieldCheck className="h-4 w-4" strokeWidth={1.85} />
                ) : jurisdictionBadgeTone === 'info' ? (
                  <Info className="h-4 w-4" strokeWidth={1.85} />
                ) : (
                  <AlertTriangle className="h-4 w-4" strokeWidth={1.85} />
                )
              }
              label={jurisdictionLabel}
            />
            {localTierLabel && (
              <StatusBadge
                size="sm"
                tone="info"
                label={localTierLabel}
              />
            )}
            <StatusBadge
              size="sm"
              tone="neutral"
              icon={<Cpu className="h-4 w-4" strokeWidth={1.85} />}
              label={
                data.mode === 'gemini_live'
                  ? isHi
                    ? 'Gemini AI + सत्यापित स्रोत'
                    : 'Gemini AI + Verified Sources'
                  : isHi
                    ? 'स्थानीय सत्यापित ज्ञान-कोष'
                    : 'Curated Local Verified Mode'
              }
            />
            {data.pii_redacted && (
              <StatusBadge
                size="sm"
                tone="info"
                icon={<Shield className="h-4 w-4" strokeWidth={1.85} />}
                label={piiLabel}
              />
            )}
            {followUpBadgeLabel && (
              <StatusBadge
                size="sm"
                tone="accent"
                icon={<MessageCircle className="h-4 w-4" strokeWidth={1.85} />}
                label={followUpBadgeLabel}
              />
            )}
            {reliabilityUiMeta && (
              <StatusBadge
                size="sm"
                tone={reliabilityUiMeta.tone}
                icon={
                  reliabilityUiMeta.tone === 'safe' ? (
                    <ShieldCheck className="h-4 w-4" strokeWidth={1.85} />
                  ) : reliabilityUiMeta.tone === 'info' ? (
                    <Info className="h-4 w-4" strokeWidth={1.85} />
                  ) : (
                    <AlertTriangle className="h-4 w-4" strokeWidth={1.85} />
                  )
                }
                label={isHi ? reliabilityUiMeta.hi : reliabilityUiMeta.en}
              />
            )}
          </div>

          {/* Voice Playback Controls */}
          {synthesisSupported ? (
            <div className="no-print flex flex-wrap items-center gap-2">
              <Button
                variant={speaking ? 'danger' : 'accent'}
                size="md"
                aria-pressed={speaking}
                onClick={handleStartOrStopSpeech}
                leftIcon={
                  speaking ? (
                    <VolumeX className="h-4 w-4" strokeWidth={1.85} />
                  ) : (
                    <Volume2 className="h-4 w-4" strokeWidth={1.85} />
                  )
                }
              >
                {speaking ? (isHi ? 'बंद करें' : 'Stop') : isHi ? 'सुनें' : 'Read Aloud'}
              </Button>
              {speaking && (
                <Button
                  variant="secondary"
                  size="md"
                  aria-pressed={paused}
                  onClick={handleTogglePause}
                  leftIcon={
                    paused ? (
                      <Play className="h-4 w-4" strokeWidth={1.85} />
                    ) : (
                      <Pause className="h-4 w-4" strokeWidth={1.85} />
                    )
                  }
                >
                  {paused ? (isHi ? 'फिर चलाएं' : 'Resume') : isHi ? 'रोकें' : 'Pause'}
                </Button>
              )}
            </div>
          ) : (
            <p
              role="status"
              className="no-print inline-flex items-center gap-2 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] px-3 py-2 text-xs font-medium text-[var(--haq-ink-muted)]"
            >
              <VolumeX className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
              <span>
                {isHi
                  ? 'इस ब्राउज़र में पढ़कर सुनाने की सुविधा उपलब्ध नहीं है।'
                  : 'Voice playback (Read Aloud) is not supported in this browser.'}
              </span>
            </p>
          )}
        </div>

        {/* Response Mode Tabs & Case / Checklist Workspace Actions */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-y border-[var(--haq-border)] py-3">
          <div
            aria-busy={loading || undefined}
            className={loading ? 'opacity-75 transition-opacity' : undefined}
          >
            <Tabs
              ariaLabel={isHi ? 'उत्तर शैली चुनें' : 'Switch explanation depth'}
              value={responseMode}
              onChange={(next) => {
                if (!loading && next !== responseMode) {
                  onChangeResponseMode(next);
                }
              }}
              items={RESPONSE_MODES.map((m) => ({
                id: m.id,
                label: isHi ? m.hi : m.en,
              }))}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onSaveToCases && (
              <Button
                variant={savedCaseId ? 'safe' : 'secondary'}
                size="md"
                disabled={Boolean(savedCaseId)}
                onClick={handleSaveClick}
                leftIcon={
                  savedCaseId ? (
                    <Check className="h-4 w-4" strokeWidth={1.85} />
                  ) : (
                    <BookmarkPlus className="h-4 w-4" strokeWidth={1.85} />
                  )
                }
              >
                {savedCaseId
                  ? isHi
                    ? 'मेरे मामलों में सहेजा गया'
                    : 'Saved in My Cases'
                  : isHi
                    ? 'मेरे मामलों में सहेजें'
                    : 'Save to My Cases'}
              </Button>
            )}
            {onOpenChecklist && (
              <Button
                variant="secondary"
                size="md"
                aria-label={isHi ? 'दस्तावेज़ सूची' : 'Checklist'}
                onClick={onOpenChecklist}
                leftIcon={<ClipboardList className="h-4 w-4" strokeWidth={1.85} />}
              >
                <span>{isHi ? 'दस्तावेज़ सूची' : 'Checklist'}</span>
                {docCount > 0 ? (
                  <span
                    className="rounded-full bg-[var(--haq-surface-muted)] px-1.5 py-0.5 text-xs font-bold tabular-nums text-[var(--haq-ink)]"
                    aria-hidden="true"
                  >
                    {docCount}
                  </span>
                ) : null}
              </Button>
            )}
          </div>
        </div>

        {showSaveSuccess && savedCaseId && (
          <div className="no-print">
            <SuccessBanner
              message={
                isHi
                  ? 'यह मार्गदर्शन आपके डिवाइस पर "मेरे मामले" में सहेजा गया है।'
                  : 'Guidance saved locally to My Cases on this device.'
              }
              action={
                onOpenChecklist ? (
                  <Button variant="secondary" size="sm" onClick={onOpenChecklist}>
                    {isHi ? 'दस्तावेज़ सूची खोलें' : 'Open Checklist'}
                  </Button>
                ) : undefined
              }
              onDismiss={() => setShowSaveSuccess(false)}
              dismissLabel={isHi ? 'सफलता सूचना बंद करें' : 'Dismiss save notice'}
            />
          </div>
        )}

        {/* 1. Understanding Your Problem */}
        <div className="space-y-2">
          <h2 className="text-xl font-bold leading-snug text-[var(--haq-ink)]">
            {isHi ? 'हक़ ने क्या समझा' : 'Understanding Your Problem'}
          </h2>
          <p className="max-w-[var(--haq-measure-prose)] text-base font-semibold leading-relaxed text-[var(--haq-ink)] sm:text-lg">
            {data.problem_summary}
          </p>
          {data.query_understanding &&
            (data.query_understanding.script_language === 'hinglish' ||
              data.query_understanding.people_and_institutions.length > 0 ||
              data.query_understanding.dates_and_circumstances.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {data.query_understanding.script_language === 'hinglish' && (
                  <StatusBadge
                    size="sm"
                    tone="info"
                    label={isHi ? 'Hinglish समझा गया' : 'Hinglish understood'}
                  />
                )}
                {data.query_understanding.people_and_institutions.slice(0, 4).map((inst) => (
                  <StatusBadge
                    key={inst}
                    size="sm"
                    tone="neutral"
                    label={formatDynamicLabel(inst)}
                  />
                ))}
                {data.query_understanding.dates_and_circumstances.slice(0, 3).map((dt) => (
                  <StatusBadge key={dt} size="sm" tone="neutral" label={dt} />
                ))}
              </div>
            )}
        </div>

        {/* Targeted Clarification Panel (Part 4B — optional, voice + typed + skip) */}
        {showTargetedClarification && (
          <InfoPanel
            tone="info"
            headingLevel="h3"
            icon={<Info className="h-5 w-5 text-[var(--haq-info)]" strokeWidth={1.85} />}
            title={
              missingInfoList.length > 0 || isUnknownJurisdiction
                ? isHi
                  ? 'कौन सी जानकारी अभी अधूरी है (जोड़ने पर सटीकता बढ़ेगी)'
                  : 'What Information Is Missing (Optional Details to Sharpen Guidance)'
                : isHi
                  ? 'अधिक सटीक जानकारी के लिए स्पष्ट करें (वैकल्पिक)'
                  : 'Quick Clarification to Sharpen Guidance (Optional)'
            }
          >
            <div className="space-y-4">
              {safeClarificationQuestions.map((q) => (
                <div key={q.id} className="space-y-2 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface)] p-3">
                  <p className="text-sm font-bold leading-snug text-[var(--haq-ink)]">
                    {q.question}
                  </p>
                  {q.why_needed && (
                    <p className="text-xs leading-relaxed text-[var(--haq-ink-muted)]">
                      <strong className="text-[var(--haq-ink)]">
                        {isHi ? 'यह क्यों मददगार है: ' : 'Why this matters: '}
                      </strong>
                      {q.why_needed}
                    </p>
                  )}
                  {q.quick_options.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      {q.quick_options.map((opt) => (
                        <Button
                          key={opt}
                          variant="secondary"
                          size="sm"
                          disabled={loading}
                          onClick={() => handleQuickClarifyOption(opt)}
                          className="min-h-[44px]"
                        >
                          {opt}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              <div className="no-print flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1">
                  <FormField
                    id="haq-plan-clarify-input"
                    label={isHi ? 'अपने शब्दों में उत्तर लिखें या बोलें' : 'Or share your detail in words'}
                  >
                    {(a11yProps) => (
                      <Input
                        {...a11yProps}
                        type="text"
                        maxLength={500}
                        value={clarifyAnswerText}
                        onChange={(e) => setClarifyAnswerText(e.target.value)}
                        placeholder={
                          isHi
                            ? 'जैसे: मेरा राज्य बिहार है और यह राज्य योजना है'
                            : 'e.g., My state is Maharashtra and it is a central scheme'
                        }
                      />
                    )}
                  </FormField>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {speechRecognitionSupported && (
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
                      className="min-h-[44px]"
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
                    type="button"
                    variant="primary"
                    size="md"
                    disabled={loading || clarifyAnswerText.trim().length < 2}
                    onClick={() => onFollowUp(clarifyAnswerText.trim(), 'add_detail')}
                    className="min-h-[44px]"
                  >
                    {isHi ? 'विवरण भेजें' : 'Apply Detail'}
                  </Button>
                  {data.clarification_plan?.can_proceed_with_partial_info !== false && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="md"
                      onClick={() => setClarifySkipped(true)}
                      className="min-h-[44px]"
                    >
                      {isHi ? 'अभी छोड़ें' : 'Skip for now'}
                    </Button>
                  )}
                </div>
              </div>
              {clarifySpeechError && (
                <p role="status" className="text-xs font-medium text-[var(--haq-warn)]">
                  {clarifySpeechError}
                </p>
              )}
            </div>
          </InfoPanel>
        )}

        {/* Missing Information & Jurisdiction Clarification Panel (when targeted clarification_plan is absent or skipped) */}
        {!showTargetedClarification && (missingInfoList.length > 0 || isUnknownJurisdiction) && (
          <InfoPanel
            tone="warn"
            headingLevel="h3"
            icon={<Info className="h-5 w-5 text-[var(--haq-warn)]" strokeWidth={1.85} />}
            title={
              isHi
                ? 'कौन सी जानकारी अभी अधूरी है (जोड़ने पर सटीकता बढ़ेगी)'
                : 'What Information Is Missing (Optional Details to Sharpen Guidance)'
            }
          >
            {missingInfoList.length > 0 ? (
              <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--haq-ink)]">
                {missingInfoList.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[var(--haq-ink)]">
                {isHi
                  ? 'यदि आप अपना राज्य या संबंधित सरकारी स्तर बताएं तो अधिक सटीक पोर्टल दिखाया जा सकता है।'
                  : 'Sharing your state or whether the office is Central or State helps narrow down the exact portal.'}
              </p>
            )}

            <div className="no-print flex flex-wrap gap-2 pt-1">
              {isUnknownJurisdiction && onClarifyJurisdiction && (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={loading}
                    onClick={() =>
                      onClarifyJurisdiction(
                        'uttar_pradesh',
                        isHi
                          ? 'मेरा मामला उत्तर प्रदेश (लखनऊ) से संबंधित है।'
                          : 'My issue is in Uttar Pradesh (Lucknow).'
                      )
                    }
                  >
                    {isHi ? 'उत्तर प्रदेश (लखनऊ)' : 'Uttar Pradesh (Lucknow)'}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={loading}
                    onClick={() =>
                      onClarifyJurisdiction(
                        'central',
                        isHi
                          ? 'यह केंद्र सरकार / अखिल भारतीय विभाग से संबंधित है।'
                          : 'This involves a Central Government / All-India office.'
                      )
                    }
                  >
                    {isHi ? 'केंद्र सरकार' : 'Central Government'}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={loading}
                    onClick={() =>
                      onClarifyJurisdiction(
                        'other_state',
                        isHi ? 'यह उत्तर प्रदेश से बाहर अन्य राज्य का मामला है।' : 'This is in another state outside Uttar Pradesh.'
                      )
                    }
                  >
                    {isHi ? 'अन्य राज्य (यूपी से बाहर)' : 'Another State (Outside UP)'}
                  </Button>
                </>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  followUpInputRef.current?.scrollIntoView({ block: 'center' });
                  followUpInputRef.current?.focus();
                }}
              >
                {isHi ? 'नीचे विवरण जोड़ें' : 'Add details below'}
              </Button>
            </div>
          </InfoPanel>
        )}

        {/* Current-Information & Retrieval Fallback Disclosures */}
        {needsCurrentInfo && (
          <AlertBanner
            tone="info"
            urgent={false}
            title={
              isHi
                ? 'वर्तमान / नवीनतम दरें और नियम आधिकारिक पोर्टल पर जांचें'
                : 'Confirm Current Rates, Fees & Recent Circulars on Official Portals'
            }
          >
            <p>
              {isHi
                ? 'आपके प्रश्न में वर्तमान दर, शुल्क या नवीनतम सरकारी नियम शामिल हैं। हक़ स्थिर या पुराने आंकड़ों का अनुमान नहीं लगाता — सटीक वर्तमान जानकारी नीचे दिए आधिकारिक पोर्टल पर अवश्य देखें।'
                : data.query_understanding?.required_knowledge_and_evidence?.current_info_reason ||
                  'Your question depends on current rates, deadlines, or updated circulars. Confirm exact latest figures directly on the official portal.'}
            </p>
          </AlertBanner>
        )}

        {retrievalErrors.length > 0 && (
          <AlertBanner
            tone="info"
            urgent={false}
            title={
              isHi
                ? 'कुछ ज्ञान-स्रोतों में अस्थायी बाधा आई'
                : 'Partial Knowledge-Source Notice'
            }
          >
            <p>
              {isHi
                ? 'एक स्रोत संग्रह अस्थायी रूप से उपलब्ध नहीं था; यह उत्तर अन्य सत्यापित स्रोतों से तैयार किया गया है।'
                : 'One knowledge collection returned a temporary error; guidance below is grounded in remaining verified sources.'}
            </p>
          </AlertBanner>
        )}

        {/* External Research Unavailable Disclosure */}
        {data.external_research_report &&
          (data.external_research_report.provider_status === 'provider_error' ||
            ((needsCurrentInfo || data.retrieval_plan?.requires_external_research) &&
              (data.external_research_report.provider_status === 'live_search_disabled' ||
                data.external_research_report.provider_status === 'provider_unavailable'))) && (
            <AlertBanner
              tone="info"
              urgent={false}
              title={
                isHi
                  ? 'बाहरी लाइव वेब खोज उपलब्ध नहीं — केवल सत्यापित स्रोत दिखाए गए'
                  : 'External Live Research Unavailable — Using Verified Indexed Sources Only'
              }
            >
              <p>
                {isHi
                  ? 'ताज़ा बाहरी सरकारी जानकारी इस समय प्राप्त नहीं हो सकी। हक़ ने कोई नकली परिणाम या अनपुष्ट लिंक नहीं जोड़ा है।'
                  : 'Current external information could not be retrieved right now. Haq has not fabricated external results; only verified indexed sources are shown.'}
              </p>
            </AlertBanner>
          )}

        {/* Superseded / Outdated / Transition Notices */}
        {(supersededNotices.length > 0 ||
          (data.evidence_reasoning?.superseded_or_outdated_warnings?.length ?? 0) > 0 ||
          data.contradiction_report?.has_outdated_documents ||
          (data.contradiction_report?.freshness_warnings ?? []).some((fw) =>
            data.sources.some((s) => s.id === fw.document_id)
          )) && (
          <AlertBanner
            tone="warn"
            urgent={false}
            title={
              isHi
                ? 'पुराने कानून / पोर्टल में बदलाव की सूचना (BNS / BNSS / BSA 2023)'
                : 'Updated Law / Portal Transition Notice'
            }
          >
            <ul className="list-disc space-y-1 pl-4">
              {supersededNotices.map((notice) => (
                <li key={notice.historical_source_id}>
                  {isHi ? notice.explanation_hi : notice.explanation_en}
                </li>
              ))}
              {(data.contradiction_report?.freshness_warnings ?? [])
                .filter((fw) => data.sources.some((s) => s.id === fw.document_id))
                .map((fw, idx) => (
                  <li key={`${fw.document_id}-${idx}`}>
                    {fw.message}
                    {(fw.publication_date || fw.effective_date || fw.last_checked_at) ? (
                      <span className="ml-1 text-xs font-semibold">
                        ({[
                          fw.publication_date ? `${isHi ? 'प्रकाशन' : 'Published'}: ${fw.publication_date}` : null,
                          fw.effective_date ? `${isHi ? 'प्रभावी' : 'Effective'}: ${fw.effective_date}` : null,
                          fw.last_checked_at ? `${isHi ? 'जांच' : 'Checked'}: ${fw.last_checked_at}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')})
                      </span>
                    ) : null}
                  </li>
                ))}
              {(data.evidence_reasoning?.superseded_or_outdated_warnings ?? [])
                .filter(
                  (ew) =>
                    !(data.contradiction_report?.freshness_warnings ?? []).some(
                      (fw) => fw.message === ew.description
                    )
                )
                .map((ew, idx) => (
                  <li key={`ev-sup-${idx}`}>{ew.description}</li>
                ))}
            </ul>
          </AlertBanner>
        )}

        {/* Conflicting Sources (Never Arbitrarily Choose One as Certain) */}
        {(conflictWarnings.length > 0 ||
          (data.evidence_reasoning?.conflicting_sources?.length ?? 0) > 0 ||
          data.reliability_assessment?.outcome === 'conflicting_information_found' ||
          data.contradiction_report?.has_contradictions ||
          (data.contradiction_report?.contradictions ?? []).some(
            (ci) =>
              ci.type === 'conflicting_documents' ||
              ci.severity === 'high' ||
              ci.requires_human_review === true
          )) && (
          <AlertBanner
            tone="warn"
            urgent={false}
            title={
              isHi
                ? 'उपलब्ध स्रोतों में असंगति दिखी — आधिकारिक पोर्टल से पुष्टि करें'
                : 'Sources Appear Inconsistent — Confirm Officially'
            }
          >
            <p className="mb-1.5 text-xs font-medium">
              {isHi
                ? 'संबंधित दस्तावेज़ों में भिन्न या अद्यतन जानकारी पाई गई है। हक़ बिना पुष्टि किसी एक को अंतिम नहीं मानता — नीचे दी गई तिथियां और मूल स्रोत स्वयं देखें।'
                : 'Retrieved official records show differences across versions, dates, or jurisdictions. Haq does not guess which controls without confirmation — compare dates and sources below.'}
            </p>
            <ul className="list-disc space-y-1 pl-4">
              {(data.contradiction_report?.contradictions ?? [])
                .filter(
                  (ci) =>
                    ci.type === 'conflicting_documents' ||
                    ci.severity === 'high' ||
                    ci.requires_human_review === true
                )
                .map((ci, idx) => (
                  <li key={`cr-${idx}`}>
                    {ci.description}
                    {ci.document_ids.length > 0 ? ` (${ci.document_ids.join(', ')})` : ''}
                  </li>
                ))}
              {conflictWarnings.map((cw, idx) => (
                <li key={cw.id || `cw-${idx}`}>
                  {(isHi ? cw.summary_hi : cw.summary_en) ||
                    cw.description ||
                    (isHi
                      ? 'संबंधित स्रोतों में भिन्न विवरण चिह्नित किया गया है — आधिकारिक पोर्टल से पुष्टि करें।'
                      : 'Potentially conflicting source details flagged — verify directly on the official portal.')}
                </li>
              ))}
              {(data.evidence_reasoning?.conflicting_sources ?? [])
                .filter(
                  (ec) =>
                    !(data.contradiction_report?.contradictions ?? []).some(
                      (ci) => ci.description === ec.description
                    )
                )
                .map((ec, idx) => (
                  <li key={`ev-conf-${idx}`}>{ec.description}</li>
                ))}
            </ul>
          </AlertBanner>
        )}

        {/* Transparent No-Reliable-Source Disclosure */}
        {(data.reliability_assessment?.outcome === 'no_sufficiently_reliable_source_found' ||
          (data.sources.length === 0 && (data.structured_evidence?.length ?? 0) === 0)) && (
          <AlertBanner
            tone="warn"
            urgent={false}
            title={
              isHi
                ? 'इस प्रश्न के लिए कोई विश्वसनीय आधिकारिक स्रोत नहीं मिला'
                : 'No Verified Official Source Matched Directly'
            }
          >
            <p>
              {isHi
                ? 'हक़ को इस स्थिति के लिए सीधे मेल खाने वाला सत्यापित दस्तावेज़ नहीं मिला, इसलिए कोई नकली लिंक या अनुमान नहीं दिया गया है। कृपया विवरण जोड़ें या DLSA (15100) से सलाह लें।'
                : 'Haq found no direct verified source for this exact detail and will not invent citations. Add missing jurisdiction/department details below or call DLSA (15100).'}
            </p>
          </AlertBanner>
        )}

        {/* Verification Summary Badges & Epistemic Hierarchy */}
        {data.verification_summary && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {data.verification_summary.badges.map((b) => (
                <StatusBadge
                  key={b.code}
                  size="sm"
                  tone={
                    b.tone === 'verified'
                      ? 'safe'
                      : b.tone === 'warning' || b.tone === 'attention'
                        ? 'warn'
                        : 'info'
                  }
                  icon={<ShieldCheck className="h-4 w-4" strokeWidth={1.85} />}
                  label={b.label}
                />
              ))}
            </div>

            <InfoPanel
              collapsible
              defaultOpen={data.status !== 'guidance_ready'}
              tone="info"
              headingLevel="h3"
              icon={<ShieldCheck className="h-5 w-5 text-[var(--haq-info)]" strokeWidth={1.85} />}
              title={
                isHi
                  ? 'क्या सत्यापित है और क्या स्थानीय स्तर पर जांचें'
                  : 'What is verified vs. check locally'
              }
            >
              <dl className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-[var(--haq-radius-md)] border border-[var(--haq-safe-border)] bg-[var(--haq-safe-surface)] p-3 text-[var(--haq-safe-surface-ink)]">
                  <dt className="text-xs font-bold uppercase tracking-wide">
                    {isHi ? 'आधिकारिक स्रोतों से सत्यापित' : 'Verified from official sources'}
                  </dt>
                  <dd className="mt-1 text-sm leading-relaxed">
                    {data.verification_summary.epistemic_breakdown.known}
                  </dd>
                </div>
                <div className="rounded-[var(--haq-radius-md)] border border-[var(--haq-info-border)] bg-[var(--haq-info-surface)] p-3 text-[var(--haq-info-surface-ink)]">
                  <dt className="text-xs font-bold uppercase tracking-wide">
                    {isHi ? 'आपके तथ्यों पर निर्भर' : 'Depends on your facts'}
                  </dt>
                  <dd className="mt-1 text-sm leading-relaxed">
                    {data.verification_summary.epistemic_breakdown.depends_on_facts}
                  </dd>
                </div>
                <div className="rounded-[var(--haq-radius-md)] border border-[var(--haq-warn-border)] bg-[var(--haq-warn-surface)] p-3 text-[var(--haq-warn-surface-ink)]">
                  <dt className="flex items-center justify-between gap-2 text-xs font-bold">
                    <span className="uppercase tracking-wide">
                      {isHi
                        ? 'स्थानीय / पोर्टल सत्यापन आवश्यक'
                        : 'Needs local / portal verification'}
                    </span>
                    <Tooltip
                      triggerLabel={
                        isHi ? 'स्थानीय सत्यापन का अर्थ' : 'Why local verification matters'
                      }
                      content={
                        isHi
                          ? 'कार्यालय का पता, विंडो नंबर, समय और ताज़ा ऑनलाइन फॉर्म लिंक कभी-कभी बदलते हैं — जाने से पहले आधिकारिक वेबसाइट या हेल्पलाइन पर पुष्टि करें।'
                          : 'Office counters, local timings, and online portal links can change; confirm directly on the official portal or helpline before submitting.'
                      }
                    />
                  </dt>
                  <dd className="mt-1 text-sm leading-relaxed">
                    {data.verification_summary.epistemic_breakdown.needs_verification}
                  </dd>
                </div>
                <div className="rounded-[var(--haq-radius-md)] border border-[var(--haq-neutral-border)] bg-[var(--haq-neutral-surface)] p-3 text-[var(--haq-neutral-surface-ink)]">
                  <dt className="text-xs font-bold uppercase tracking-wide">
                    {isHi ? 'व्यावहारिक सुझाव (हक़ मार्गदर्शन)' : 'Practical recommendations'}
                  </dt>
                  <dd className="mt-1 text-sm leading-relaxed">
                    {isHi
                      ? 'कदमों का क्रम, बोलने का स्क्रिप्ट और आवेदन ड्राफ्ट नागरिकों की सुविधा के लिए व्यावहारिक मार्गदर्शन हैं — यह कानूनी सलाह नहीं है।'
                      : 'Step sequencing, what-to-say scripts, and editable drafts are practical navigation guidance — not legal advice.'}
                  </dd>
                </div>
              </dl>
            </InfoPanel>
          </div>
        )}

        {/* Multi-Issue Breakdown Cards */}
        {combinedIssues.length > 1 && (
          <Card surface="muted" padding="md" className="space-y-3">
            <h3 className="flex items-center gap-2 text-base font-bold text-[var(--haq-ink)]">
              <Layers className="h-5 w-5 shrink-0 text-[var(--haq-accent)]" strokeWidth={1.85} aria-hidden="true" />
              <span>
                {isHi
                  ? `आपकी समस्या में ${combinedIssues.length} अलग पहलू पहचाने गए`
                  : `${combinedIssues.length} Connected Issues Identified`}
              </span>
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {combinedIssues.map((issue, i) => {
                const relNote =
                  situationRelationMap.get((issue.sub_issue || issue.domain || '').toLowerCase()) ||
                  situationRelationMap.get(issue.title.toLowerCase());
                return (
                  <Card key={`${issue.domain}-${issue.sub_issue || i}`} surface="default" padding="sm" className="min-w-0 space-y-2">
                    <p className="text-base font-bold leading-snug text-[var(--haq-ink)]">
                      {issue.title}
                    </p>
                    {issue.summary && (
                      <p className="text-sm leading-relaxed text-[var(--haq-ink-muted)]">
                        {issue.summary}
                      </p>
                    )}
                    {relNote && (
                      <p className="text-xs leading-relaxed text-[var(--haq-ink-muted)]">
                        {relNote}
                      </p>
                    )}
                    {issue.recommended_route && (
                      <div>
                        <StatusBadge size="sm" tone="accent" label={issue.recommended_route} />
                      </div>
                    )}
                    {issue.source_ids.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {renderSourceTags(issue.source_ids)}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          </Card>
        )}

        {/* What This May Mean & Recommended Route */}
        <Card surface="muted" padding="md" className="space-y-3">
          <h3 className="text-base font-bold text-[var(--haq-ink)]">
            {isHi ? 'इसका मतलब क्या हो सकता है' : 'What This May Mean'}
          </h3>
          <p className="max-w-[var(--haq-measure-prose)] text-base leading-relaxed text-[var(--haq-ink)]">
            {data.what_this_means}
          </p>
          {(data.sources.length > 1 || (data.structured_evidence?.length ?? 0) > 1) && (
            <div className="space-y-1.5 pt-1">
              <p className="text-xs font-semibold text-[var(--haq-ink-muted)]">
                {isHi
                  ? `यह जानकारी ${data.sources.length} आधिकारिक स्रोतों से मिलाकर तैयार की गई है (नीचे स्रोत देखें):`
                  : `Supported by ${data.sources.length} official sources (jump to evidence below):`}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {data.sources.map((src) => (
                  <a
                    key={src.id}
                    href={`#haq-source-${src.id}`}
                    className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--haq-info-border)] bg-[var(--haq-info-surface)] px-3 py-2 text-xs font-semibold text-[var(--haq-info-surface-ink)] hover:underline"
                  >
                    {src.title}
                  </a>
                ))}
              </div>
            </div>
          )}
          {(data.recommended_route.label || data.recommended_route.distinction_note) && (
            <div className="rounded-[var(--haq-radius-md)] border border-[var(--haq-accent-border)] bg-[var(--haq-accent-surface)] p-3.5 text-[var(--haq-accent-surface-ink)]">
              {data.recommended_route.label ? (
                <p className="text-sm font-bold leading-snug">
                  {isHi ? 'सुझाया गया रास्ता: ' : 'Recommended route: '}
                  {data.recommended_route.label}
                </p>
              ) : null}
              {data.recommended_route.distinction_note ? (
                <p className="mt-1 text-sm font-medium leading-relaxed">
                  {data.recommended_route.distinction_note}
                </p>
              ) : null}
            </div>
          )}
        </Card>

        {/* Uncertainty Notes & Deduplicated Jurisdiction Note */}
        {deduplicatedNotes.length > 0 && (
          <AlertBanner
            tone="warn"
            urgent={false}
            title={isHi ? 'सत्यापन नोट और सावधानियाँ' : 'Verification & Caveat Note'}
          >
            <ul className="list-disc space-y-1 pl-4">
              {deduplicatedNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          </AlertBanner>
        )}

        {/* What To Do First */}
        <InfoPanel
          tone="safe"
          headingLevel="h3"
          title={isHi ? 'सबसे पहले क्या करें' : 'What To Do First'}
          icon={<CheckCircle2 className="h-5 w-5 text-[var(--haq-safe)]" strokeWidth={1.85} />}
        >
          <p className="max-w-[var(--haq-measure-prose)] text-base font-medium leading-relaxed text-[var(--haq-ink)]">
            {data.what_to_do_first}
          </p>
        </InfoPanel>
      </Card>

      {/* Rights & Options */}
      {sanitizedRightsAndOptions.length > 0 && (
        <Card as="section" padding="lg" className="space-y-4">
          <h2 className="flex items-center gap-2 text-xl font-bold leading-snug text-[var(--haq-ink)]">
            <Scale className="h-5 w-5 shrink-0 text-[var(--haq-accent)]" strokeWidth={1.85} aria-hidden="true" />
            <span>{isHi ? 'संभावित अधिकार और विकल्प' : 'What Your Rights & Options May Be'}</span>
          </h2>
          <div className="space-y-3">
            {sanitizedRightsAndOptions.map((opt, idx) => {
              const tierLabel = rightsClaimTierMap.get(idx);
              return (
                <Card key={idx} surface="muted" padding="sm" className="space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="text-base font-bold leading-snug text-[var(--haq-ink)]">
                      {opt.title}
                    </h3>
                    {tierLabel && (
                      <StatusBadge size="sm" tone="info" label={tierLabel} />
                    )}
                  </div>
                  <p className="max-w-[var(--haq-measure-prose)] text-sm leading-relaxed text-[var(--haq-ink-muted)]">
                    {opt.plain_explanation}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {renderSourceTags(opt.source_ids)}
                  </div>
                </Card>
              );
            })}
          </div>
        </Card>
      )}

      {/* Numbered Action Workflow */}
      {data.workflow_steps.length > 0 && (
        <section className="space-y-3" aria-labelledby="haq-workflow-steps-heading">
          <div className="space-y-1 px-1">
            <h2
              id="haq-workflow-steps-heading"
              className="text-xl font-bold leading-snug text-[var(--haq-ink)]"
            >
              {isHi ? 'कदम-दर-कदम क्या करें' : 'Recommended Next Steps'}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--haq-ink-muted)]">
              {isHi
                ? 'हक़ आपकी ओर से कोई आवेदन जमा नहीं करता और न ही विभाग से संपर्क करता है — जैसे-जैसे आप कदम पूरा करें, स्वयं पूर्ण चिह्नित करें।'
                : 'Haq does not submit applications or contact authorities on your behalf — mark each action complete yourself as you carry it out.'}
            </p>
          </div>
          {data.workflow_steps.map((step) => {
            const isStepCopied = copyFeedback?.step === step.step && copyFeedback.ok;
            const isStepDone = completedStepSet.has(step.step);
            const firstOfficialUrl = (step.source_ids ?? [])
              .map((id) => safeHttpUrl(sourceMap.get(id)?.official_url || evidenceBySourceId.get(id)?.original_url))
              .find((u): u is string => Boolean(u));
            return (
              <Card
                key={step.step}
                as="article"
                padding="lg"
                className={isStepDone ? 'border-[var(--haq-safe-border)] bg-[var(--haq-safe-surface)]/30' : undefined}
              >
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className={[
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base font-bold tabular-nums',
                      isStepDone
                        ? 'bg-[var(--haq-safe)] text-[var(--haq-safe-ink)]'
                        : 'bg-[var(--haq-accent)] text-[var(--haq-accent-ink)]',
                    ].join(' ')}
                  >
                    {isStepDone ? <Check className="h-5 w-5" strokeWidth={2.2} /> : step.step}
                  </span>
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="text-base font-bold leading-snug text-[var(--haq-ink)] sm:text-lg">
                        <span className="sr-only">
                          {isHi ? `कदम ${step.step}: ` : `Step ${step.step}: `}
                        </span>
                        {step.title}
                      </h3>
                      {onToggleStepComplete && (
                        <Button
                          variant={isStepDone ? 'safe' : 'secondary'}
                          size="sm"
                          aria-pressed={isStepDone}
                          onClick={() => onToggleStepComplete(step.step)}
                          leftIcon={<CheckCircle2 className="h-4 w-4" strokeWidth={1.85} />}
                          className="no-print min-h-[44px]"
                        >
                          {isStepDone
                            ? isHi
                              ? 'मेरे द्वारा पूर्ण'
                              : 'Done (by me)'
                            : isHi
                              ? 'पूर्ण चिह्नित करें'
                              : 'Mark done'}
                        </Button>
                      )}
                    </div>
                    <p className="max-w-[var(--haq-measure-prose)] text-base leading-relaxed text-[var(--haq-ink)]">
                      {step.action}
                    </p>

                    <div className="grid gap-2.5 text-sm sm:grid-cols-2">
                      <Card surface="muted" padding="sm" className="min-w-0 space-y-1">
                        <span className="block text-xs font-bold uppercase tracking-wide text-[var(--haq-ink-muted)]">
                          {isHi ? 'कहाँ जाएं / संपर्क करें' : 'Where to go'}
                        </span>
                        <span className="block font-semibold text-[var(--haq-ink)]">
                          {step.where}
                        </span>
                      </Card>
                      <Card surface="muted" padding="sm" className="min-w-0 space-y-1">
                        <span className="block text-xs font-bold uppercase tracking-wide text-[var(--haq-ink-muted)]">
                          {isHi ? 'आगे क्या हो सकता है' : 'What happens next'}
                        </span>
                        <span className="block text-[var(--haq-ink)]">
                          {step.what_happens_next}
                        </span>
                      </Card>
                    </div>

                    {/* Copyable What-to-Say Citizen Script */}
                    <div className="space-y-2 rounded-[var(--haq-radius-md)] border border-[var(--haq-accent-border)] bg-[var(--haq-accent-surface)] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--haq-accent-surface-ink)]">
                          <MessageSquareQuote className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                          <span>{isHi ? 'क्या कहें या पूछें' : 'What to say'}</span>
                        </p>
                        <Button
                          variant="secondary"
                          size="sm"
                          className="no-print"
                          onClick={() => handleCopyScript(step.step, step.what_to_say)}
                          leftIcon={
                            isStepCopied ? (
                              <Check className="h-4 w-4" strokeWidth={1.85} />
                            ) : (
                              <Copy className="h-4 w-4" strokeWidth={1.85} />
                            )
                          }
                        >
                          {isStepCopied
                            ? isHi
                              ? 'कॉपी हो गया'
                              : 'Copied'
                            : isHi
                              ? 'स्क्रिप्ट कॉपी करें'
                              : 'Copy script'}
                        </Button>
                      </div>
                      <p className="text-sm font-medium leading-relaxed text-[var(--haq-ink)]">
                        {step.what_to_say}
                      </p>
                      {copyFeedback?.step === step.step && (
                        <p
                          role="status"
                          aria-live="polite"
                          className="text-xs font-semibold text-[var(--haq-accent-surface-ink)]"
                        >
                          {copyFeedback.message}
                        </p>
                      )}
                    </div>

                    {step.documents_or_info.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-xs font-bold uppercase tracking-wide text-[var(--haq-ink-muted)]">
                          {isHi ? 'क्या साथ ले जाएं / जानकारी (जो उपलब्ध हो)' : 'What to carry (as available)'}
                        </p>
                        <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-[var(--haq-ink)]">
                          {step.documents_or_info.map((doc, i) => (
                            <li key={i}>{doc}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {step.if_it_does_not_work && (
                      <p className="text-sm leading-relaxed text-[var(--haq-ink-muted)]">
                        <strong className="text-[var(--haq-ink)]">
                          {isHi ? 'यदि यह काम न करे: ' : 'If this does not work: '}
                        </strong>
                        {step.if_it_does_not_work}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {renderSourceTags(step.source_ids)}
                      {firstOfficialUrl && (
                        <a
                          href={firstOfficialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="no-print inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-border-strong)] bg-[var(--haq-surface)] px-3 py-2 text-xs font-bold text-[var(--haq-ink)] transition-colors hover:bg-[var(--haq-surface-muted)]"
                        >
                          <span>{isHi ? 'आधिकारिक पोर्टल' : 'Official link'}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </section>
      )}

      {/* What You May Need (Conditional Documents Summary) */}
      {requiredDocsSummary.length > 0 && (
        <Card as="section" padding="lg" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xl font-bold leading-snug text-[var(--haq-ink)]">
              <ClipboardList className="h-5 w-5 shrink-0 text-[var(--haq-accent)]" strokeWidth={1.85} aria-hidden="true" />
              <span>{isHi ? 'क्या आवश्यक हो सकता है (दस्तावेज़ व विवरण)' : 'What You May Need'}</span>
            </h2>
            {onOpenChecklist && (
              <Button variant="secondary" size="sm" onClick={onOpenChecklist} className="no-print min-h-[44px]">
                {isHi ? 'पूरी दस्तावेज़ सूची देखें' : 'Open full checklist'}
              </Button>
            )}
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {requiredDocsSummary.map((doc, idx) => (
              <li
                key={`${doc.label}-${idx}`}
                className="flex flex-col justify-between gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] p-3 text-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <span className="font-bold text-[var(--haq-ink)]">{doc.label}</span>
                  <StatusBadge
                    size="sm"
                    tone={doc.requirement_level === 'source_specified' ? 'info' : 'neutral'}
                    label={
                      doc.requirement_level === 'source_specified'
                        ? isHi
                          ? 'स्रोत में वर्णित'
                          : 'Source-cited'
                        : isHi
                          ? 'सामान्यतः उपयोगी'
                          : 'Commonly useful'
                    }
                  />
                </div>
                {doc.where_to_get && (
                  <p className="text-xs leading-relaxed text-[var(--haq-ink-muted)]">{doc.where_to_get}</p>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Conversational Follow-Up Bar */}
      <Card as="section" padding="md" className="no-print space-y-3">
        <h2 className="flex items-center gap-2 text-xl font-bold leading-snug text-[var(--haq-ink)]">
          <MessageCircle className="h-5 w-5 shrink-0 text-[var(--haq-accent)]" strokeWidth={1.85} aria-hidden="true" />
          <span>{isHi ? 'कुछ पूछना, सुधारना या आसान करना चाहते हैं?' : 'Follow up, clarify, or simplify'}</span>
        </h2>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="md"
            disabled={loading}
            onClick={() =>
              onFollowUp(
                isHi ? 'कृपया इसे और आसान भाषा में समझाएं' : 'Please explain this in simpler words',
                'simpler'
              )
            }
            leftIcon={<Sparkles className="h-4 w-4" strokeWidth={1.85} />}
          >
            {isHi ? 'और आसान भाषा में समझाएं' : 'Explain simpler'}
          </Button>
          <Button
            variant="secondary"
            size="md"
            disabled={loading}
            onClick={() =>
              onFollowUp(
                isHi ? 'इस योजना का छोटा संक्षेप दिखाएं' : 'Show a short summary of my action plan',
                'summarize'
              )
            }
            leftIcon={<ListChecks className="h-4 w-4" strokeWidth={1.85} />}
          >
            {isHi ? 'छोटा संक्षेप (Summary)' : 'Summarize plan'}
          </Button>
          {data.workflow_steps.length > 0 && (
            <Button
              variant="secondary"
              size="md"
              disabled={loading}
              onClick={() =>
                onFollowUp(
                  isHi ? 'कृपया कदम 1 विस्तार से समझाएं' : 'Please explain step 1 in more detail',
                  'explain_step'
                )
              }
              leftIcon={<MessageSquareQuote className="h-4 w-4" strokeWidth={1.85} />}
            >
              {isHi ? 'कदम 1 समझाएं' : 'Explain step 1'}
            </Button>
          )}
          <Button
            variant="secondary"
            size="md"
            disabled={loading}
            onClick={() => {
              followUpInputRef.current?.scrollIntoView({ block: 'center' });
              followUpInputRef.current?.focus();
            }}
            leftIcon={<MessageCircle className="h-4 w-4" strokeWidth={1.85} />}
          >
            {isHi ? 'विवरण / राज्य जोड़ें' : 'Add detail / location'}
          </Button>
          {hasLangMismatch && (
            <Button
              variant="secondary"
              size="md"
              disabled={loading}
              onClick={() =>
                onFollowUp(
                  isHi
                    ? 'कृपया इस मार्गदर्शन को सरल हिन्दी में अनुवाद करें'
                    : 'Please translate this guidance to English',
                  'translate'
                )
              }
              leftIcon={<Languages className="h-4 w-4" strokeWidth={1.85} />}
            >
              {isHi ? 'हिन्दी में अनुवाद करें' : 'Translate to English'}
            </Button>
          )}
        </div>

        <form onSubmit={handleFollowUpSubmit} noValidate className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <FormField
                id="haq-followup-input"
                label={isHi ? 'आगे का सवाल पूछें या विवरण जोड़ें' : 'Ask a follow-up question'}
                hint={
                  isHi
                    ? 'उदाहरण: कदम 1 समझाएं, या अपने जिले/विभाग का नाम जोड़ें (अधिकतम 1000 अक्षर)।'
                    : 'Example: Explain step 1, or add your district/department detail (max 1000 characters).'
                }
                error={followUpError ?? undefined}
              >
                {(a11yProps) => (
                  <Input
                    ref={followUpInputRef}
                    {...a11yProps}
                    type="text"
                    maxLength={1000}
                    hasError={Boolean(followUpError)}
                    value={followUpText}
                    onChange={(e) => {
                      const next = e.target.value;
                      setFollowUpText(next);
                      if (followUpError && next.trim().length >= 2) {
                        setFollowUpError(null);
                      }
                    }}
                    placeholder={
                      isHi
                        ? 'उदाहरण: कदम 1 समझाइए... या मेरा विभाग केंद्र का है, यूपी का नहीं...'
                        : 'Example: Explain step 1... or I am actually in Lucknow, add that detail...'
                    }
                  />
                )}
              </FormField>
            </div>
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={loading}
              leftIcon={<Send className="h-4 w-4" strokeWidth={1.85} />}
              className="sm:mt-[26px]"
            >
              {isHi ? 'पूछें' : 'Ask'}
            </Button>
          </div>
        </form>

        {loading && (
          <LoadingSkeleton
            variant="card"
            lines={2}
            label={
              isHi
                ? 'आपके नए सवाल के अनुसार मार्गदर्शन अपडेट हो रहा है...'
                : 'Updating your guidance with verified sources...'
            }
          />
        )}
      </Card>

      {/* Document Drafting Assistant */}
      {data.draft_capability.available && data.draft_capability.draft_types.length > 0 && (
        <Card as="section" tone="accent" padding="lg" className="no-print space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-bold leading-snug text-[var(--haq-ink)]">
            <FileText className="h-5 w-5 shrink-0 text-[var(--haq-accent)]" strokeWidth={1.85} aria-hidden="true" />
            <span>{isHi ? 'आवेदन या शिकायत का ड्राफ्ट तैयार करें' : 'Prepare a Reviewable Document Draft'}</span>
          </h2>
          <p className="max-w-[var(--haq-measure-prose)] text-sm leading-relaxed text-[var(--haq-accent-surface-ink)]">
            {isHi
              ? 'हक़ खाली जगहों [PLACEHOLDER] के साथ ड्राफ्ट बनाएगा ताकि आप जांचकर स्वयं जमा कर सकें। कोई भी अर्ज़ी अपने आप नहीं भेजी जाती।'
              : 'Haq creates an editable draft with clear [PLACEHOLDERS] for you to confirm and submit yourself. Nothing is ever auto-submitted.'}
          </p>
          <div className="flex flex-wrap gap-2.5">
            {data.draft_capability.draft_types.map((dt) => (
              <Button
                key={dt}
                variant="accent"
                size="lg"
                onClick={() => onOpenDraft(dt)}
                leftIcon={<FileText className="h-5 w-5" strokeWidth={1.85} />}
              >
                {DRAFT_LABELS[dt]?.[lang] || formatDynamicLabel(dt)}
              </Button>
            ))}
          </div>
        </Card>
      )}

      {/* Verified Official Contacts & Human Referral */}
      {(data.contacts.length > 0 || (data.decision_plan?.human_assistance?.verified_channels?.length ?? 0) > 0) && (
        <Card as="section" padding="lg" className="space-y-4">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 text-xl font-bold leading-snug text-[var(--haq-ink)]">
              <PhoneCall className="h-5 w-5 shrink-0 text-[var(--haq-safe)]" strokeWidth={1.85} aria-hidden="true" />
              <span>{isHi ? 'मानव सहायता और आधिकारिक संपर्क' : 'Get Human Assistance & Verified Contacts'}</span>
            </h2>
            {(data.human_referral.reason || data.decision_plan?.human_assistance?.reason) && (
              <p className="max-w-[var(--haq-measure-prose)] text-sm font-medium leading-relaxed text-[var(--haq-ink-muted)]">
                {data.human_referral.reason || data.decision_plan?.human_assistance?.reason}
              </p>
            )}
          </div>

          {data.contacts.length === 0 && (data.decision_plan?.human_assistance?.verified_channels?.length ?? 0) > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--haq-ink)]">
              {data.decision_plan?.human_assistance.verified_channels.map((ch) => (
                <li key={ch}>{ch}</li>
              ))}
            </ul>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {data.contacts.map((c) => {
              const isLegalAid = c.phone_number === '15100';
              return (
                <Card
                  key={c.id}
                  surface="muted"
                  tone={isLegalAid ? 'safe' : 'default'}
                  padding="sm"
                  className="flex min-w-0 flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="text-base font-bold leading-snug text-[var(--haq-ink)]">
                        {isHi ? c.service_name_hi : c.service_name_en}
                      </h3>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {c.is_emergency && (
                        <StatusBadge
                          size="sm"
                          tone="danger"
                          icon={<ShieldAlert className="h-4 w-4" strokeWidth={1.85} />}
                          label={isHi ? 'आपातकालीन' : 'Emergency'}
                        />
                      )}
                      {isLegalAid && (
                        <StatusBadge
                          size="sm"
                          tone="safe"
                          icon={<Scale className="h-4 w-4" strokeWidth={1.85} />}
                          label={isHi ? 'मुफ्त कानूनी सहायता' : 'Free Legal Aid'}
                        />
                      )}
                      {c.verification_status && (
                        <StatusBadge
                          size="sm"
                          tone={c.verification_status === 'verified' ? 'safe' : 'warn'}
                          icon={<ShieldCheck className="h-4 w-4" strokeWidth={1.85} />}
                          label={
                            c.verification_status === 'verified'
                              ? c.last_verified_at
                                ? isHi
                                  ? `सत्यापित: ${c.last_verified_at.slice(0, 10)}`
                                  : `Verified: ${c.last_verified_at.slice(0, 10)}`
                                : isHi
                                  ? 'आधिकारिक निर्देशिका'
                                  : 'Official directory'
                              : c.verification_status
                          }
                        />
                      )}
                    </div>
                    <p className="text-sm leading-relaxed text-[var(--haq-ink-muted)]">
                      {c.address_or_access}
                    </p>
                    {c.operating_hours && (
                      <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--haq-ink-muted)]">
                        <Clock className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                        <span>
                          {isHi ? `समय: ${c.operating_hours}` : `Hours: ${c.operating_hours}`}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {c.phone_number && (
                      <a
                        href={`tel:${c.phone_number}`}
                        className={[
                          'inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-[var(--haq-radius-md)] border px-3.5 py-2 text-sm font-bold tabular-nums transition-colors',
                          c.is_emergency
                            ? 'border-[var(--haq-danger)] bg-[var(--haq-danger)] text-[var(--haq-danger-ink)] hover:bg-[var(--haq-danger-hover)]'
                            : 'border-[var(--haq-safe)] bg-[var(--haq-safe)] text-[var(--haq-safe-ink)] hover:bg-[var(--haq-safe-hover)]',
                        ].join(' ')}
                      >
                        <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                        <span>{c.phone_number}</span>
                      </a>
                    )}
                    {(() => {
                      const safeUrl = safeHttpUrl(c.official_source_url);
                      return safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-border-strong)] bg-[var(--haq-surface)] px-3.5 py-2 text-xs font-bold text-[var(--haq-ink)] transition-colors hover:bg-[var(--haq-surface-muted)]"
                        >
                          <span>{isHi ? 'आधिकारिक वेबसाइट' : 'Official Site'}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                        </a>
                      ) : null;
                    })()}
                  </div>
                </Card>
              );
            })}
          </div>
        </Card>
      )}

      {/* Official Sources & Supporting Evidence Passages */}
      <SourceEvidenceList
        sources={data.sources}
        structuredEvidence={scopedStructuredEvidence}
        retrievedPassages={data.retrieved_passages}
        contradictionReport={data.contradiction_report}
        evidenceReasoning={data.evidence_reasoning}
        jurisdictionApplicability={data.jurisdiction_applicability}
        lang={lang}
      />

      {/* Expandable Research Transparency Section (Collapsed by Default) */}
      <ResearchDetailsPanel
        data={{ ...data, structured_evidence: scopedStructuredEvidence }}
        jurisdictionLabel={jurisdictionLabel}
        lang={lang}
      />

      {/* Unverified Newly Discovered Official-Domain Portals (Kept Strictly Separate from Verified Sources) */}
      {discoveredSources.length > 0 && (
        <Card as="section" padding="lg" className="space-y-3 border-[var(--haq-warn-border)]">
          <h2 className="flex items-center gap-2 text-xl font-bold leading-snug text-[var(--haq-ink)]">
            <AlertTriangle className="h-5 w-5 shrink-0 text-[var(--haq-warn)]" strokeWidth={1.85} aria-hidden="true" />
            <span>
              {isHi
                ? 'खोजे गए अतिरिक्त सरकारी पोर्टल (असत्यापित — स्वयं जांचें)'
                : 'Additional Official-Domain Portals (Unverified — Confirm Directly)'}
            </span>
          </h2>
          <p className="text-sm leading-relaxed text-[var(--haq-ink-muted)]">
            {isHi
              ? 'ये लिंक सरकारी डोमेन (.gov.in / .nic.in) से खोजे गए हैं, लेकिन अभी हक़ टीम द्वारा कानूनी रूप से सत्यापित नहीं हैं।'
              : 'These links point to official government domains (.gov.in / .nic.in) but are newly discovered and not yet verified by Haq.'}
          </p>
          <ul className="space-y-3">
            {discoveredSources.map((ds) => (
              <li
                key={ds.source_id}
                className="min-w-0 space-y-2 rounded-[var(--haq-radius-md)] border border-[var(--haq-warn-border)] bg-[var(--haq-warn-surface)] p-3.5 text-[var(--haq-warn-surface-ink)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="min-w-0 text-base font-bold leading-snug text-[var(--haq-ink)]">
                    {ds.title}
                  </h3>
                  <StatusBadge
                    size="sm"
                    tone="warn"
                    icon={<AlertTriangle className="h-4 w-4" strokeWidth={1.85} />}
                    label={
                      isHi ? 'असत्यापित (नया खोजा गया)' : 'Unverified (Newly Discovered)'
                    }
                  />
                </div>
                {ds.summary && (
                  <p className="text-xs leading-relaxed text-[var(--haq-ink)]">{ds.summary}</p>
                )}
                <p className="text-xs text-[var(--haq-ink-muted)]">
                  {ds.issuing_authority} · {ds.jurisdiction_code}
                </p>
                <div className="min-w-0">
                  <SourceRefTag
                    sourceId={ds.source_id}
                    label={ds.official_url}
                    href={safeHttpUrl(ds.official_url)}
                    verified={false}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Mandatory Limitation Box */}
      <InfoPanel
        tone="neutral"
        headingLevel="h2"
        title={isHi ? 'महत्वपूर्ण सीमाएं (Important Limitation)' : 'Important Limitation'}
        icon={<AlertCircle className="h-5 w-5 text-[var(--haq-accent)]" strokeWidth={1.85} />}
      >
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[var(--haq-ink-muted)]">
          {combinedLimitations.map((lim, i) => (
            <li key={i}>{lim}</li>
          ))}
        </ul>
      </InfoPanel>
    </div>
  );
}
