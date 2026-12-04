import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardList,
  FileCheck2,
  HelpCircle,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { getLocalizedApiError, requestChecklist } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type { CaseChecklistStateItem, ChecklistItem, CitizenCase, UILanguage } from '../types';
import {
  loadStandaloneChecklist,
  removeChecklistItem,
  saveStandaloneChecklist,
  toCaseChecklistItems,
  updateChecklistItem,
  upsertChecklistItem,
} from '../storage/casesStore';
import { readLocalJson, writeLocalJson } from '../storage/localStore';
import { DraftWorkspace } from './DraftWorkspace';
import {
  Button,
  Card,
  ChecklistRow,
  EmptyState,
  ErrorState,
  FormField,
  InfoPanel,
  Input,
  LoadingSkeleton,
  PageHeader,
  Select,
  StatusBadge,
  SuccessBanner,
  Tabs,
  Tooltip,
} from './ui';

interface Props {
  lang: UILanguage;
  cases: CitizenCase[];
  selectedCaseId: string | null;
  onSelectCaseId: (id: string | null) => void;
  onCasesChange: (next: CitizenCase[]) => void;
  initialSubTab?: 'checklist' | 'drafts';
}

const STANDALONE_META_KEY = 'checklist:standalone:meta:v1';

const TOPICS = [
  { id: 'pension_stopped', domain: 'schemes_benefits', hi: 'पेंशन रुकी हुई है', en: 'Stopped Pension' },
  { id: 'unpaid_salary', domain: 'employment_labour', hi: 'वेतन बकाया / नौकरी विवाद', en: 'Unpaid Salary / Job Dispute' },
  { id: 'cyber_upi_fraud', domain: 'consumer_finance', hi: 'UPI / बैंक ठगी', en: 'UPI / Cyber Fraud' },
  { id: 'consumer_product_service', domain: 'consumer_finance', hi: 'उपभोक्ता / खराब सामान रिफंड', en: 'Consumer / Defective Goods' },
  { id: 'domestic_violence', domain: 'family_safety', hi: 'घरेलू हिंसा / महिला सुरक्षा', en: 'Domestic Violence Safety' },
  { id: 'police_fir', domain: 'police_criminal', hi: 'पुलिस रिपोर्ट / FIR', en: 'Police Complaint / FIR' },
  { id: 'land_records_mutation', domain: 'land_property', hi: 'ज़मीन / दाखिल-खारिज (भूलेख)', en: 'Land Records / Mutation' },
  { id: 'ration_card_pds', domain: 'schemes_benefits', hi: 'राशन कार्ड (PDS)', en: 'Ration Card / PDS' },
  { id: 'general_other', domain: 'general_other', hi: 'कोई अन्य समस्या (सामान्य दस्तावेज़)', en: 'Any Other Problem (General Records)' },
];

function sameStringArray(a?: string[], b?: string[]): boolean {
  const left = a || [];
  const right = b || [];
  if (left.length !== right.length) return false;
  return left.every((val, idx) => val === right[idx]);
}

async function fetchChecklistDictionary(
  currentItems: CaseChecklistStateItem[],
  targetCase: CitizenCase | null,
  currentTopic: string,
  targetLang: UILanguage,
  signal: AbortSignal
): Promise<Map<string, ChecklistItem>> {
  const byId = new Map<string, ChecklistItem>();
  const nonCustomIds = currentItems
    .filter((x) => x.requirement_level !== 'custom')
    .map((x) => x.id);
  if (nonCustomIds.length === 0) return byId;

  const hasCaseContext =
    Boolean(targetCase) &&
    ((targetCase?.sub_issues.length ?? 0) > 0 || (targetCase?.domains.length ?? 0) > 0);
  const foundTopic = TOPICS.find((t) => t.id === currentTopic);

  const primaryPayload =
    hasCaseContext && targetCase
      ? { domains: targetCase.domains, sub_issues: targetCase.sub_issues, language: targetLang }
      : {
          domains: foundTopic ? [foundTopic.domain] : [],
          sub_issues: [currentTopic],
          language: targetLang,
        };

  const primary = await requestChecklist(primaryPayload, { signal });
  if (signal.aborted) return byId;
  for (const g of primary) {
    byId.set(g.id, g);
  }

  if (nonCustomIds.some((id) => !byId.has(id))) {
    const coveredTopics = new Set<string>(
      hasCaseContext && targetCase ? targetCase.sub_issues : [currentTopic]
    );
    const remainingSubIssues = TOPICS.filter((t) => !coveredTopics.has(t.id)).map((t) => t.id);
    const allDomains = [
      'family_safety',
      'police_criminal',
      'schemes_benefits',
      'employment_labour',
      'land_property',
      'education',
      'consumer_finance',
      'public_services',
      'health_welfare',
      'general_other',
    ];
    try {
      const fallbackItems = await requestChecklist(
        { domains: allDomains, sub_issues: remainingSubIssues, language: targetLang },
        { signal }
      );
      if (signal.aborted) return byId;
      for (const g of fallbackItems) {
        if (!byId.has(g.id)) {
          byId.set(g.id, g);
        }
      }
    } catch {
      // Preserve primary dictionary items if secondary lookup fails
    }
  }

  return byId;
}

export function ChecklistView({
  lang,
  cases,
  selectedCaseId,
  onSelectCaseId,
  onCasesChange,
  initialSubTab = 'checklist',
}: Props) {
  const isHi = lang === 'hi';
  const { isAuthenticated, requireGoogleAuth } = useAuth();
  const [subTab, setSubTab] = useState<'checklist' | 'drafts'>(initialSubTab);
  const [reqFilter, setReqFilter] = useState<'all' | 'required' | 'optional' | 'missing'>('all');
  const [topic, setTopic] = useState<string>(() => {
    const savedMeta = readLocalJson<{ topic?: string }>(STANDALONE_META_KEY, {});
    return savedMeta.topic && TOPICS.some((t) => t.id === savedMeta.topic)
      ? savedMeta.topic
      : TOPICS[0].id;
  });
  const [standaloneItems, setStandaloneItems] = useState<CaseChecklistStateItem[]>(() =>
    loadStandaloneChecklist()
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [customLabel, setCustomLabel] = useState('');
  const [customWhere, setCustomWhere] = useState('');
  const [customLabelError, setCustomLabelError] = useState<string | undefined>(undefined);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const topicAbortRef = useRef<AbortController | null>(null);
  const standaloneAttemptedRef = useRef(false);
  const activeCase = selectedCaseId ? cases.find((c) => c.id === selectedCaseId) || null : null;
  const activeCaseId = activeCase?.id || null;
  const items = activeCase ? activeCase.checklist : standaloneItems;

  function getCaseLabel(c: CitizenCase): string {
    return c.title?.trim() || (isHi ? 'नागरिक मार्गदर्शन मामला' : 'Citizen Guidance Case');
  }

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  // Auto-load standalone topic checklist on mount or when switching from a linked case to standalone
  useEffect(() => {
    setError(null);
    setLoading(false);
    if (activeCaseId) {
      standaloneAttemptedRef.current = false;
      return () => {
        topicAbortRef.current?.abort();
      };
    }
    if (standaloneItems.length === 0 && !standaloneAttemptedRef.current) {
      standaloneAttemptedRef.current = true;
      loadTopicChecklist(topic);
    }
    return () => {
      topicAbortRef.current?.abort();
      standaloneAttemptedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCaseId]);

  // Sync non-custom checklist labels when UI language changes (preserving status, notes & custom items)
  useEffect(() => {
    const controller = new AbortController();

    async function syncLabelsForLanguage() {
      const currentItems = activeCase ? activeCase.checklist : standaloneItems;
      // Never auto-populate blank cases or standalone mode with 0 items
      if (currentItems.length === 0) return;
      if (!currentItems.some((x) => x.requirement_level !== 'custom')) return;

      try {
        const byId = await fetchChecklistDictionary(
          currentItems,
          activeCase,
          topic,
          lang,
          controller.signal
        );
        if (controller.signal.aborted || byId.size === 0) return;

        if (!activeCase) {
          setStandaloneItems((prev) => {
            let changed = false;
            const next = prev.map((item) => {
              if (item.requirement_level === 'custom') return item;
              const fresh = byId.get(item.id);
              if (!fresh) return item;
              const nextSourceIds = fresh.source_ids || item.source_ids || [];
              if (
                item.label === fresh.label &&
                item.why_needed === fresh.why_needed &&
                item.where_to_get === fresh.where_to_get &&
                item.requirement_level === fresh.requirement_level &&
                sameStringArray(item.source_ids, nextSourceIds)
              ) {
                return item;
              }
              changed = true;
              return {
                ...item,
                label: fresh.label,
                why_needed: fresh.why_needed,
                requirement_level: fresh.requirement_level,
                where_to_get: fresh.where_to_get,
                source_ids: nextSourceIds,
              };
            });
            if (changed) {
              saveStandaloneChecklist(next);
              return next;
            }
            return prev;
          });
          return;
        }

        let updatedCases: CitizenCase[] | null = null;
        for (const existing of activeCase.checklist) {
          if (existing.requirement_level === 'custom') continue;
          const fresh = byId.get(existing.id);
          if (!fresh) continue;
          const nextSourceIds = fresh.source_ids || existing.source_ids || [];
          if (
            existing.label === fresh.label &&
            existing.why_needed === fresh.why_needed &&
            existing.where_to_get === fresh.where_to_get &&
            existing.requirement_level === fresh.requirement_level &&
            sameStringArray(existing.source_ids, nextSourceIds)
          ) {
            continue;
          }
          updatedCases = updateChecklistItem(activeCase.id, existing.id, {
            label: fresh.label,
            why_needed: fresh.why_needed,
            requirement_level: fresh.requirement_level,
            where_to_get: fresh.where_to_get,
            source_ids: nextSourceIds,
          });
        }
        if (updatedCases) {
          onCasesChange(updatedCases);
        }
      } catch {
        // Ignore offline/abort errors during background label sync
      }
    }

    syncLabelsForLanguage();
    return () => {
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, activeCaseId]);

  async function loadTopicChecklist(subIssue: string) {
    topicAbortRef.current?.abort();
    const controller = new AbortController();
    topicAbortRef.current = controller;

    const found = TOPICS.find((t) => t.id === subIssue);
    setTopic(subIssue);
    writeLocalJson(STANDALONE_META_KEY, { topic: subIssue });
    setLoading(true);
    setError(null);

    try {
      const generated = await requestChecklist(
        {
          domains: found ? [found.domain] : [],
          sub_issues: [subIssue],
          language: lang,
        },
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;

      const mapped = toCaseChecklistItems(generated);

      if (activeCase) {
        const existingById = new Map(activeCase.checklist.map((x) => [x.id, x]));
        const mergedIncoming: CaseChecklistStateItem[] = mapped.map((item) => {
          const prev = existingById.get(item.id);
          return prev
            ? {
                ...item,
                status: prev.status,
                obtained_from: prev.obtained_from || '',
              }
            : item;
        });
        let updatedCases = cases;
        for (const item of mergedIncoming) {
          updatedCases = upsertChecklistItem(activeCase.id, item);
        }
        onCasesChange(updatedCases);
      } else {
        setStandaloneItems((prevItems) => {
          const existingById = new Map(prevItems.map((x) => [x.id, x]));
          const mergedIncoming: CaseChecklistStateItem[] = mapped.map((item) => {
            const prev = existingById.get(item.id);
            return prev
              ? {
                  ...item,
                  status: prev.status,
                  obtained_from: prev.obtained_from || '',
                }
              : item;
          });
          const incomingIds = new Set(mergedIncoming.map((x) => x.id));
          const preservedExisting = prevItems.filter(
            (x) =>
              !incomingIds.has(x.id) &&
              (x.requirement_level === 'custom' ||
                x.status !== 'unavailable' ||
                Boolean(x.obtained_from?.trim()))
          );
          const nextStandalone = [...mergedIncoming, ...preservedExisting];
          saveStandaloneChecklist(nextStandalone);
          return nextStandalone;
        });
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(err);
    } finally {
      if (topicAbortRef.current === controller) {
        topicAbortRef.current = null;
        setLoading(false);
      }
    }
  }

  function handleStatusChange(
    itemId: string,
    status: 'available' | 'unavailable' | 'not_applicable'
  ) {
    requireGoogleAuth({
      lang,
      scenario: 'save_document',
      reasonEn: 'Sign in with Google to save document readiness status.',
      reasonHi: 'दस्तावेज़ की स्थिति सहेजने के लिए Google से लॉग इन करें।',
      onAuthorized: () => {
        if (activeCase) {
          onCasesChange(updateChecklistItem(activeCase.id, itemId, { status }));
        } else {
          setStandaloneItems((prev) => {
            const next = prev.map((x) => (x.id === itemId ? { ...x, status } : x));
            saveStandaloneChecklist(next);
            return next;
          });
        }
      },
    });
  }

  function handleObtainedFromChange(itemId: string, obtained_from: string) {
    requireGoogleAuth({
      lang,
      scenario: 'save_document',
      reasonEn: 'Sign in with Google to save document notes to storage.',
      reasonHi: 'दस्तावेज़ नोट्स सहेजने के लिए Google से लॉग इन करें।',
      onAuthorized: () => {
        if (activeCase) {
          onCasesChange(updateChecklistItem(activeCase.id, itemId, { obtained_from }));
        } else {
          setStandaloneItems((prev) => {
            const next = prev.map((x) => (x.id === itemId ? { ...x, obtained_from } : x));
            saveStandaloneChecklist(next);
            return next;
          });
        }
      },
    });
  }

  function handleAddCustomItem(e: React.FormEvent) {
    e.preventDefault();
    const trimmedLabel = customLabel.trim();
    if (!trimmedLabel) {
      setCustomLabelError(
        isHi ? 'कृपया दस्तावेज़ या सबूत का नाम लिखें।' : 'Please enter a document or record name.'
      );
      return;
    }

    const item: CaseChecklistStateItem = {
      id: `chk-custom-${Date.now()}`,
      label: trimmedLabel,
      why_needed: isHi
        ? 'आपकी स्थिति के लिए जोड़ा गया दस्तावेज़ / रिकॉर्ड'
        : 'Custom document or record added by you',
      requirement_level: 'custom',
      where_to_get: customWhere.trim() || (isHi ? 'स्वयं के पास उपलब्ध' : 'Your personal records'),
      source_ids: [],
      status: 'unavailable',
      obtained_from: '',
    };

    requireGoogleAuth({
      lang,
      scenario: 'save_document',
      reasonEn: 'Sign in with Google to save custom documents to your checklist.',
      reasonHi: 'कस्टम दस्तावेज़ सहेजने के लिए Google से लॉग इन करें।',
      pendingRedirectSave: {
        type: 'custom_checklist',
        caseId: activeCase?.id || null,
        item,
      },
      onAuthorized: () => {
        if (activeCase) {
          onCasesChange(upsertChecklistItem(activeCase.id, item));
        } else {
          setStandaloneItems((prev) => {
            const next = [...prev, item];
            saveStandaloneChecklist(next);
            return next;
          });
        }
        setCustomLabel('');
        setCustomWhere('');
        setCustomLabelError(undefined);
        setFeedbackMessage(
          isHi
            ? `"${trimmedLabel}" आपकी दस्तावेज़ सूची में जोड़ा गया।`
            : `Added "${trimmedLabel}" to your checklist.`
        );
      },
    });
  }

  function handleRemoveItem(itemId: string) {
    requireGoogleAuth({
      lang,
      scenario: 'save_document',
      reasonEn: 'Sign in with Google to update saved checklist items.',
      reasonHi: 'सहेजे गए दस्तावेज़ बदलने के लिए Google से लॉग इन करें।',
      onAuthorized: () => {
        if (activeCase) {
          onCasesChange(removeChecklistItem(activeCase.id, itemId));
        } else {
          setStandaloneItems((prev) => {
            const next = prev.filter((x) => x.id !== itemId);
            saveStandaloneChecklist(next);
            return next;
          });
        }
        setFeedbackMessage(isHi ? 'कस्टम दस्तावेज़ हटाया गया।' : 'Custom item removed.');
      },
    });
  }

  const readiness = useMemo(() => {
    const applicable = items.filter((x) => x.status !== 'not_applicable');
    const readyCount = applicable.filter((x) => x.status === 'available').length;
    const unavailableCount = applicable.filter((x) => x.status === 'unavailable').length;
    const requiredCount = items.filter((x) => x.requirement_level === 'source_specified').length;
    const optionalCount = items.filter((x) => x.requirement_level !== 'source_specified').length;
    const naCount = items.length - applicable.length;
    const totalApplicable = applicable.length;
    const pct = totalApplicable > 0 ? Math.round((readyCount / totalApplicable) * 100) : 0;
    return { readyCount, unavailableCount, requiredCount, optionalCount, naCount, totalApplicable, pct };
  }, [items]);

  const filteredItems = useMemo(() => {
    if (reqFilter === 'required') return items.filter((x) => x.requirement_level === 'source_specified');
    if (reqFilter === 'optional') return items.filter((x) => x.requirement_level !== 'source_specified');
    if (reqFilter === 'missing') return items.filter((x) => x.status === 'unavailable');
    return items;
  }, [items, reqFilter]);

  const statusLabels = {
    available: isHi ? 'तैयार है' : 'Available',
    unavailable: isHi ? 'अभी नहीं' : 'Unavailable',
    not_applicable: isHi ? 'लागू नहीं' : 'N/A',
  };

  function getRequirementLabel(level: CaseChecklistStateItem['requirement_level']): string {
    if (level === 'source_specified') {
      return isHi ? 'आधिकारिक स्रोत आधारित' : 'Specified in official source';
    }
    if (level === 'custom') {
      return isHi ? 'स्वयं जोड़ा गया' : 'Custom item';
    }
    return isHi ? 'आमतौर पर उपयोगी' : 'Commonly helpful';
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={isHi ? 'दस्तावेज़ व प्रमाण सूची' : 'Documents & Evidence Checklist'}
        subtitle={
          isHi
            ? 'बिना किसी फाइल अपलोड के अपने ब्राउज़र में ही जांचें कि कौन से कागज़ तैयार हैं, और आवेदन ड्राफ्ट तैयार करें।'
            : 'Track required and missing records locally without uploading files, and prepare reviewable drafts.'
        }
        badge={
          <StatusBadge
            tone="safe"
            icon={<ShieldCheck className="h-4 w-4" strokeWidth={1.85} />}
            label={isHi ? 'कोई अपलोड नहीं' : 'No Uploads'}
          />
        }
      />

      <Tabs<'checklist' | 'drafts'>
        ariaLabel={isHi ? 'दस्तावेज़ और ड्राफ्ट' : 'Documents and drafts'}
        value={subTab}
        onChange={setSubTab}
        items={[
          { id: 'checklist', label: isHi ? 'दस्तावेज़ सूची (Checklist)' : 'Document Checklist' },
          { id: 'drafts', label: isHi ? 'ड्राफ्ट कार्यक्षेत्र (Drafts)' : 'Draft Workspace' },
        ]}
      />

      {subTab === 'drafts' ? (
        <DraftWorkspace lang={lang} cases={cases} initialCaseId={selectedCaseId} />
      ) : (
        <>

      <InfoPanel
        tone="info"
        headingLevel="h2"
        title={isHi ? 'गोपनीयता व दस्तावेज़ स्तर जानकारी' : 'No-Upload Privacy & Document Guide'}
        icon={<ClipboardList className="h-5 w-5" strokeWidth={1.85} />}
      >
        <p className="leading-relaxed">
          {isHi
            ? 'हक़ कभी भी फोटो, PDF या पहचान पत्र अपलोड नहीं करवाता और न ही सर्वर पर आपके दस्तावेज़ सहेजता है। आपकी तैयारी स्थिति केवल इसी ब्राउज़र में रहती है।'
            : 'Haq never asks you to upload files or scans and never stores your personal documents on any server. Readiness notes stay locally in this browser.'}
        </p>
        <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--haq-ink-muted)]">
          <li>
            <strong className="text-[var(--haq-ink)]">
              {isHi ? 'आधिकारिक स्रोत आधारित:' : 'Specified in official source:'}
            </strong>{' '}
            {isHi
              ? 'संबंधित कानून, पोर्टल या योजना नियम में उल्लिखित मुख्य कागज़।'
              : 'Records explicitly mentioned in official rules, acts, or portal instructions.'}
          </li>
          <li>
            <strong className="text-[var(--haq-ink)]">
              {isHi ? 'आमतौर पर उपयोगी:' : 'Commonly helpful:'}
            </strong>{' '}
            {isHi
              ? 'व्यावहारिक सहायता के लिए उपयोगी — न होने पर भी आप शिकायत/मदद शुरू कर सकते हैं।'
              : 'Helpful supporting proof — you can still start your grievance if unavailable.'}
          </li>
          <li>
            <strong className="text-[var(--haq-ink)]">
              {isHi ? 'स्वयं जोड़ा गया:' : 'Custom item:'}
            </strong>{' '}
            {isHi
              ? 'आपके द्वारा जोड़ा गया अतिरिक्त रिकॉर्ड या रसीद।'
              : 'Personal records or receipts you add manually below.'}
          </li>
        </ul>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-semibold text-[var(--haq-ink-muted)]">
            {isHi ? 'प्रमुख दस्तावेज़ शब्द (PPO, UTR, खतौनी):' : 'Common record terms (PPO, UTR, Khatauni):'}
          </span>
          <Tooltip
            triggerLabel={
              isHi ? 'दस्तावेज़ शब्दों का अर्थ समझें' : 'Understand common record terms'
            }
            content={
              isHi
                ? 'PPO: पेंशन भुगतान आदेश, UTR: बैंक/UPI लेनदेन नंबर, खतौनी: ज़मीन का आधिकारिक रिकॉर्ड। कोई भी स्कैन अपलोड न करें।'
                : 'PPO: Pension Payment Order, UTR: Bank/UPI transaction reference, Khatauni: Official land record. Never upload scans here.'
            }
            icon={<HelpCircle className="h-4 w-4" strokeWidth={1.85} />}
          />
        </div>
      </InfoPanel>

      {feedbackMessage ? (
        <SuccessBanner
          message={feedbackMessage}
          dismissLabel={isHi ? 'बंद करें' : 'Dismiss'}
          onDismiss={() => setFeedbackMessage(null)}
        />
      ) : null}

      {/* Case Link & Topic Selection */}
      <Card as="section" padding="md" className="space-y-3">
        <h2 className="text-base font-bold text-[var(--haq-ink)]">
          {isHi ? 'मामला या विषय चुनें' : 'Select Case or Issue Topic'}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {cases.length > 0 ? (
            <FormField
              id="haq-checklist-case-select"
              label={isHi ? 'सहेजे गए मामले से जोड़ें' : 'Link to Saved Case'}
            >
              {(a11yProps) => (
                <Select
                  {...a11yProps}
                  value={selectedCaseId || ''}
                  onChange={(e) => onSelectCaseId(e.target.value || null)}
                >
                  <option value="">
                    {isHi ? '-- स्वतंत्र चेकलिस्ट --' : '-- Standalone Checklist --'}
                  </option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getCaseLabel(c)}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>
          ) : null}

          <FormField
            id="haq-checklist-topic-select"
            label={isHi ? 'विषय के अनुसार सूची लोड करें' : 'Load Checklist by Topic'}
            hint={
              isHi
                ? 'विषय बदलने पर आपकी मौजूदा स्थिति, नोट्स और कस्टम आइटम सुरक्षित रहेंगे।'
                : 'Switching topics preserves your saved readiness statuses, notes, and custom items.'
            }
          >
            {(a11yProps) => (
              <Select
                {...a11yProps}
                value={topic}
                onChange={(e) => loadTopicChecklist(e.target.value)}
              >
                {TOPICS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {isHi ? t.hi : t.en}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
        </div>
      </Card>

      {/* Readiness Progress Summary */}
      {!loading && !error && items.length > 0 ? (
        <Card as="section" surface="muted" padding="md" className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--haq-ink)]">
              {isHi ? 'दस्तावेज़ तैयारी प्रगति' : 'Document Readiness Progress'}
            </h2>
            <p className="text-sm font-bold tabular-nums text-[var(--haq-ink)]">
              {isHi
                ? `${readiness.totalApplicable} में से ${readiness.readyCount} तैयार`
                : `${readiness.readyCount} of ${readiness.totalApplicable} ready`}
            </p>
          </div>
          <div
            role="progressbar"
            aria-label={isHi ? 'दस्तावेज़ तैयारी प्रगति' : 'Document readiness progress'}
            aria-valuenow={readiness.readyCount}
            aria-valuemin={0}
            aria-valuemax={Math.max(readiness.totalApplicable, 1)}
            className="h-3 w-full overflow-hidden rounded-full border border-[var(--haq-border)] bg-[var(--haq-surface)]"
          >
            <div
              className="h-full rounded-full bg-[var(--haq-safe)] transition-[width] duration-200"
              style={{ width: `${readiness.pct}%` }}
            />
          </div>
          <p className="text-xs font-medium tabular-nums text-[var(--haq-ink-muted)]">
            {isHi
              ? `आवश्यक: ${readiness.requiredCount} · वैकल्पिक: ${readiness.optionalCount} · तैयार: ${readiness.readyCount} · बाकी (Missing): ${readiness.unavailableCount}`
              : `Required: ${readiness.requiredCount} · Optional: ${readiness.optionalCount} · Ready: ${readiness.readyCount} · Missing: ${readiness.unavailableCount}`}
          </p>
          <p className="text-xs text-[var(--haq-ink-muted)]">
            {isHi
              ? '"आवश्यक" का अर्थ नियम के अनुसार ज़रूरी दस्तावेज़ है; "तैयार है" केवल आपकी व्यक्तिगत स्थिति है (कोई फ़ाइल अपलोड या आधिकारिक सत्यापन नहीं होता)।'
              : '"Document required" reflects rules guidance; marking "Available" is your personal tracking note only (no file upload or official verification).'}
          </p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {(
              [
                { id: 'all', hi: 'सभी', en: `All (${items.length})` },
                { id: 'required', hi: `आवश्यक (${readiness.requiredCount})`, en: `Required (${readiness.requiredCount})` },
                { id: 'optional', hi: `वैकल्पिक (${readiness.optionalCount})`, en: `Optional (${readiness.optionalCount})` },
                { id: 'missing', hi: `बाकी (${readiness.unavailableCount})`, en: `Missing (${readiness.unavailableCount})` },
              ] as const
            ).map((f) => (
              <Button
                key={f.id}
                variant={reqFilter === f.id ? 'primary' : 'secondary'}
                size="sm"
                aria-pressed={reqFilter === f.id}
                onClick={() => setReqFilter(f.id)}
                className="min-h-[44px]"
              >
                {isHi ? f.hi : f.en}
              </Button>
            ))}
          </div>
        </Card>
      ) : null}

      {/* Checklist Content States */}
      {loading ? (
        <LoadingSkeleton
          variant="list"
          lines={4}
          label={isHi ? 'दस्तावेज़ सूची लोड हो रही है...' : 'Loading document checklist...'}
        />
      ) : error ? (
        <ErrorState
          title={isHi ? 'दस्तावेज़ सूची लोड नहीं हो सकी' : 'Could not load checklist'}
          message={getLocalizedApiError(error, lang)}
          retryLabel={isHi ? 'पुनः प्रयास करें' : 'Retry'}
          onRetry={() => loadTopicChecklist(topic)}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<FileCheck2 className="h-6 w-6" strokeWidth={1.85} />}
          title={
            isHi
              ? 'इस मामले में अभी कोई दस्तावेज़ सूची नहीं है'
              : 'No checklist items for this case yet'
          }
          description={
            isHi
              ? 'ऊपर दिए गए विषय मेनू से संबंधित दस्तावेज़ सूची लोड करें या नीचे अपना कस्टम रिकॉर्ड जोड़ें।'
              : 'Load a standard checklist for the selected issue topic above, or add a custom document below.'
          }
          action={
            <Button
              variant="primary"
              className="min-w-[44px]"
              onClick={() => loadTopicChecklist(topic)}
            >
              {isHi ? 'चयनित विषय से सूची लोड करें' : 'Load Selected Topic Checklist'}
            </Button>
          }
        />
      ) : (
        <section className="space-y-3" aria-label={isHi ? 'दस्तावेज़ सूची' : 'Checklist Items'}>
          <h2 className="text-lg font-bold text-[var(--haq-ink)]">
            {isHi ? 'आवश्यक और सहायक दस्तावेज़' : 'Required & Helpful Documents'}
          </h2>
          <div className="space-y-3">
            {filteredItems.map((item) => (
              <ChecklistRow
                key={item.id}
                id={item.id}
                label={item.label}
                whyNeeded={item.why_needed}
                whereToGet={
                  item.where_to_get
                    ? `${isHi ? 'कहाँ से मिलेगा: ' : 'Where to get: '}${item.where_to_get}`
                    : undefined
                }
                requirementLevel={item.requirement_level}
                requirementLabel={getRequirementLabel(item.requirement_level)}
                status={item.status}
                statusLabels={statusLabels}
                onStatusChange={(nextStatus) => handleStatusChange(item.id, nextStatus)}
                obtainedFrom={item.obtained_from || ''}
                obtainedFromLabel={
                  isHi ? 'नोट: कहां से बनवाया / प्राप्त किया' : 'Obtained from / note'
                }
                onObtainedFromChange={(val) => handleObtainedFromChange(item.id, val)}
                sourceIds={item.source_ids}
                onRemove={
                  item.requirement_level === 'custom'
                    ? () => handleRemoveItem(item.id)
                    : undefined
                }
                removeLabel={isHi ? 'आइटम हटाएं' : 'Remove item'}
              />
            ))}
          </div>
        </section>
      )}

      {/* Add Custom Checklist Item */}
      <Card as="section" padding="md" className="space-y-3">
        <h2 className="text-base font-bold text-[var(--haq-ink)]">
          {isHi ? 'अपना कस्टम दस्तावेज़ जोड़ें' : 'Add Custom Document or Evidence'}
        </h2>
        <form onSubmit={handleAddCustomItem} noValidate className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField
              id="haq-custom-doc-name"
              label={isHi ? 'दस्तावेज़ / सबूत का नाम' : 'Document / record name'}
              required
              requiredText={isHi ? 'आवश्यक' : 'Required'}
              error={customLabelError}
            >
              {(a11yProps) => (
                <Input
                  {...a11yProps}
                  type="text"
                  value={customLabel}
                  hasError={Boolean(customLabelError)}
                  onChange={(e) => {
                    setCustomLabel(e.target.value);
                    if (customLabelError) setCustomLabelError(undefined);
                  }}
                  placeholder={
                    isHi ? 'जैसे: शपथ पत्र की प्रति' : 'e.g., Affidavit Copy'
                  }
                />
              )}
            </FormField>

            <FormField
              id="haq-custom-doc-where"
              label={isHi ? 'कहाँ मिलेगा' : 'Where to obtain'}
              optionalText={isHi ? 'वैकल्पिक' : 'Optional'}
            >
              {(a11yProps) => (
                <Input
                  {...a11yProps}
                  type="text"
                  value={customWhere}
                  onChange={(e) => setCustomWhere(e.target.value)}
                  placeholder={
                    isHi ? 'जैसे: तहसील या नोटरी काउंटर' : 'e.g., Tehsil or Notary Counter'
                  }
                />
              )}
            </FormField>
          </div>

          <Button
            type="submit"
            variant="primary"
            className="min-w-[44px]"
            leftIcon={<Plus className="h-4 w-4" strokeWidth={1.85} />}
          >
            {isHi ? 'सूची में जोड़ें' : 'Add Item'}
          </Button>
        </form>
      </Card>

      <Card as="section" padding="md" className="space-y-3">
        <h2 className="text-base font-bold text-[var(--haq-ink)]">
          {isHi
            ? 'निजी केस फ़ाइल संग्रहण (Storage)'
            : 'Private Case Attachments (Storage)'}
        </h2>
        <p className="text-xs text-[var(--haq-ink-muted)]">
          {isHi
            ? 'केवल Google से लॉग इन किए गए खाते के लिए: आपकी दस्तावेज़ तैयारी सूची और कस्टम रिकॉर्ड आपके खाते से जुड़कर सहेजे जाते हैं।'
            : 'Signed-in Google accounts only: checklist records and attached case metadata save to your account.'}
        </p>

        {!isAuthenticated ? (
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-[44px]"
            onClick={() =>
              requireGoogleAuth({
                lang,
                scenario: 'save_document',
                reasonEn: 'Sign in with Google to attach and save private documents to storage.',
                reasonHi: 'निजी दस्तावेज़ स्टोरेज में सहेजने के लिए Google से लॉग इन करें।',
              })
            }
          >
            {isHi ? 'दस्तावेज़ स्टोरेज में जोड़ें' : 'Attach & Save Document'}
          </Button>
        ) : (
          <p className="text-xs text-[var(--haq-ink-muted)]">
            {selectedCaseId
              ? isHi
                ? 'आपका Google खाता सक्रिय है — इस मामले की दस्तावेज़ सूची और नोट्स सुरक्षित रूप से सहेजे जाते हैं (कच्चे पहचान स्कैन सर्वर पर अपलोड नहीं किए जाते)।'
                : 'Google account active — your case checklist statuses and custom document notes are saved for this case (raw ID scans are never uploaded).'
              : isHi
                ? 'मामले से जुड़े दस्तावेज़ सहेजने के लिए ऊपर एक सहेजा गया मामला चुनें।'
                : 'Select a saved case above to link document tracking to your case.'}
          </p>
        )}
      </Card>
        </>
      )}
    </div>
  );
}
