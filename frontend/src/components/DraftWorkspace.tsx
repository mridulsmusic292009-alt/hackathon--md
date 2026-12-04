import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Save,
  Trash2,
} from 'lucide-react';
import { getLocalizedApiError, prepareActionCentreDraft } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import {
  deleteSavedDraft,
  getOrCreateCitizenToken,
  listSavedDrafts,
  saveDraftLocally,
} from '../storage/casesStore';
import type {
  CitizenCase,
  PreparedDraftResponse,
  SavedCitizenDraft,
  UILanguage,
} from '../types';
import {
  AlertBanner,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingSkeleton,
  Select,
  SourceRefTag,
  StatusBadge,
  SuccessBanner,
  Textarea,
} from './ui';

interface Props {
  lang: UILanguage;
  cases: CitizenCase[];
  initialCaseId?: string | null;
}

const DRAFT_TEMPLATE_OPTIONS: Array<{ value: string; hi: string; en: string }> = [
  { value: 'departmental_representation', hi: 'विभागीय आवेदन / शिकायत', en: 'Department Representation / Application' },
  { value: 'central_cpgrams_grievance', hi: 'CPGRAMS केंद्रीय शिकायत', en: 'CPGRAMS Central Grievance' },
  { value: 'central_rti_status', hi: 'केंद्रीय RTI स्थिति आवेदन', en: 'Central RTI Application' },
  { value: 'up_pension_grievance', hi: 'उत्तर प्रदेश पेंशन शिकायत', en: 'UP Pension Grievance' },
  { value: 'up_rti_status', hi: 'उत्तर प्रदेश RTI आवेदन', en: 'UP RTI Application' },
  { value: 'consumer_complaint_nch', hi: 'उपभोक्ता शिकायत (NCH)', en: 'Consumer Complaint (NCH)' },
  { value: 'labour_unpaid_wages_complaint', hi: 'वेतन बकाया / श्रम शिकायत', en: 'Labour Unpaid Wages Complaint' },
  { value: 'scholarship_delay_application', hi: 'छात्रवृत्ति देरी निवेदन', en: 'Scholarship Delay Representation' },
  { value: 'police_complaint_draft', hi: 'पुलिस सूचना / शिकायत ड्राफ्ट', en: 'Police Complaint Draft' },
  { value: 'bank_upi_fraud_dispute', hi: 'बैंक / UPI ठगी विवाद', en: 'Bank / UPI Fraud Dispute' },
];

const PLACEHOLDER_REGEX = /\[[^\]\r\n]{2,120}\]/g;

export function DraftWorkspace({ lang, cases, initialCaseId }: Props) {
  const isHi = lang === 'hi';
  const { requireGoogleAuth } = useAuth();
  const [draftType, setDraftType] = useState(DRAFT_TEMPLATE_OPTIONS[0].value);
  const [linkedCaseId, setLinkedCaseId] = useState(initialCaseId || '');
  const [applicantName, setApplicantName] = useState('');
  const [departmentName, setDepartmentName] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [problemDetails, setProblemDetails] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prepared, setPrepared] = useState<PreparedDraftResponse | null>(null);
  const [editedText, setEditedText] = useState('');
  const [activeSavedId, setActiveSavedId] = useState<string | undefined>(undefined);
  const [savedDrafts, setSavedDrafts] = useState<SavedCitizenDraft[]>(() => listSavedDrafts());
  const [feedback, setFeedback] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (initialCaseId) setLinkedCaseId(initialCaseId);
  }, [initialCaseId]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const linkedCase = cases.find((c) => c.id === linkedCaseId) || null;

  const remainingPlaceholders = useMemo(() => {
    const matches = editedText.match(PLACEHOLDER_REGEX) ?? [];
    return Array.from(new Set(matches));
  }, [editedText]);

  const safePortalUrl = useMemo(() => {
    const url = prepared?.official_portal_url?.trim();
    return url && /^https?:\/\//i.test(url) ? url : undefined;
  }, [prepared?.official_portal_url]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    setFeedback(null);

    try {
      const summary = problemDetails.trim() || linkedCase?.summary || '';
      const res = await prepareActionCentreDraft(
        {
          draft_type: draftType,
          language: lang,
          details: {
            applicantName: applicantName.trim(),
            departmentName: departmentName.trim(),
            employerName: departmentName.trim(),
            sellerName: departmentName.trim(),
            referenceNumber: referenceNumber.trim(),
            problemDetails: summary.slice(0, 1200),
          },
          case_id: linkedCase?.server_case_id || null,
        },
        { signal: controller.signal, citizenToken: getOrCreateCitizenToken() }
      );
      if (controller.signal.aborted) return;
      setPrepared(res);
      setEditedText(res.content);
      setActiveSavedId(undefined);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(
        getLocalizedApiError(
          err,
          lang,
          'Could not prepare draft. Check your connection and try again.',
          'ड्राफ्ट तैयार नहीं हो सका। कृपया पुनः प्रयास करें।'
        )
      );
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  }

  function handleSaveLocalDraft() {
    if (!editedText.trim()) return;
    const title =
      prepared?.title ||
      DRAFT_TEMPLATE_OPTIONS.find((d) => d.value === draftType)?.[isHi ? 'hi' : 'en'] ||
      'Citizen Draft';
    const draftPayload = {
      id: activeSavedId,
      case_id: linkedCaseId || null,
      draft_type: draftType,
      title,
      content: editedText,
      language: lang,
      official_portal_url: prepared?.official_portal_url || '',
      submission_instructions: prepared?.submission_instructions || '',
      source_ids: prepared?.source_ids || [],
    };
    requireGoogleAuth({
      lang,
      scenario: 'save_document',
      reasonEn: 'Sign in with Google to save drafts to storage.',
      reasonHi: 'ड्राफ्ट को स्टोरेज में सहेजने के लिए Google से लॉग इन करें।',
      pendingRedirectSave: { type: 'draft', draft: draftPayload },
      onAuthorized: () => {
        const { drafts, saved } = saveDraftLocally(draftPayload);
        setSavedDrafts(drafts);
        setActiveSavedId(saved.id);
        setFeedback(
          isHi
            ? 'ड्राफ्ट आपके खाते के लिए सहेजा गया। आप बाद में इसे खोलकर संपादित कर सकते हैं।'
            : 'Draft saved so you can return and edit it later.'
        );
      },
    });
  }

  function handleLoadSavedDraft(item: SavedCitizenDraft) {
    setActiveSavedId(item.id);
    setDraftType(item.draft_type);
    setLinkedCaseId(item.case_id || '');
    setEditedText(item.content);
    setPrepared({
      draft_type: item.draft_type,
      is_draft_only: true,
      title: item.title,
      content: item.content,
      official_portal_url: item.official_portal_url,
      submission_instructions: item.submission_instructions,
      source_ids: item.source_ids,
    });
    setFeedback(null);
  }

  async function handleCopyDraft() {
    if (!editedText.trim()) return;
    try {
      await navigator.clipboard?.writeText(editedText);
      setFeedback(isHi ? 'ड्राफ्ट कॉपी हो गया।' : 'Draft copied to clipboard.');
    } catch {
      setFeedback(
        isHi ? 'सीधे कॉपी नहीं हो सका — टेक्स्ट चुनकर कॉपी करें।' : 'Select and copy the text manually.'
      );
    }
  }

  function handleDownloadDraft() {
    if (!editedText.trim()) return;
    const blob = new Blob([editedText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `haq-draft-${draftType}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setFeedback(isHi ? 'ड्राफ्ट .txt फ़ाइल डाउनलोड हो गई।' : 'Draft downloaded as .txt.');
  }

  return (
    <div className="space-y-4">
      <AlertBanner
        tone="warn"
        urgent={false}
        title={isHi ? 'केवल समीक्षा के लिए ड्राफ्ट (स्वयं जमा करें)' : 'Reviewable Draft Notice'}
      >
        <p className="font-semibold">
          {isHi
            ? 'यह आपकी समीक्षा के लिए तैयार किया गया ड्राफ्ट है। इसे किसी सरकारी विभाग या प्राधिकरण में जमा नहीं किया गया है।'
            : 'This is a draft prepared for your review. It has not been submitted to any government department or authority.'}
        </p>
      </AlertBanner>

      {feedback && (
        <SuccessBanner
          message={feedback}
          onDismiss={() => setFeedback(null)}
          dismissLabel={isHi ? 'सूचना बंद करें' : 'Dismiss'}
        />
      )}

      {/* Generator Form */}
      <Card as="section" padding="md">
        <form onSubmit={handleGenerate} className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--haq-ink)]">
            <FileText className="h-5 w-5 shrink-0 text-[var(--haq-accent)]" strokeWidth={1.85} aria-hidden="true" />
            <span>{isHi ? 'नया आवेदन या शिकायत ड्राफ्ट बनाएं' : 'Generate a Citizen Application Draft'}</span>
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <FormField id="haq-ws-draft-type" label={isHi ? 'ड्राफ्ट प्रकार' : 'Draft template'}>
              {(a11y) => (
                <Select
                  {...a11y}
                  value={draftType}
                  onChange={(e) => setDraftType(e.target.value)}
                >
                  {DRAFT_TEMPLATE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {isHi ? opt.hi : opt.en}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>

            <FormField id="haq-ws-case-link" label={isHi ? 'मामले से जोड़ें (वैकल्पिक)' : 'Link to case (optional)'}>
              {(a11y) => (
                <Select
                  {...a11y}
                  value={linkedCaseId}
                  onChange={(e) => setLinkedCaseId(e.target.value)}
                >
                  <option value="">{isHi ? 'बिना मामले के बनाएं' : 'Standalone draft'}</option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>

            <FormField id="haq-ws-name" label={isHi ? 'आवेदक का नाम' : 'Applicant name'}>
              {(a11y) => (
                <Input
                  {...a11y}
                  type="text"
                  maxLength={120}
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  placeholder={isHi ? 'वैकल्पिक (खाली रहने पर प्लेसहोल्डर रहेगा)' : 'Optional (leaves placeholder if blank)'}
                />
              )}
            </FormField>

            <FormField id="haq-ws-dept" label={isHi ? 'विभाग / नियोक्ता / कंपनी' : 'Department / Employer / Seller'}>
              {(a11y) => (
                <Input
                  {...a11y}
                  type="text"
                  maxLength={160}
                  value={departmentName}
                  onChange={(e) => setDepartmentName(e.target.value)}
                />
              )}
            </FormField>

            <FormField id="haq-ws-ref" label={isHi ? 'संदर्भ / आवेदन संख्या' : 'Reference / Application No.'}>
              {(a11y) => (
                <Input
                  {...a11y}
                  type="text"
                  maxLength={80}
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                />
              )}
            </FormField>

            <FormField id="haq-ws-details" label={isHi ? 'संक्षिप्त समस्या विवरण' : 'Short issue summary'}>
              {(a11y) => (
                <Input
                  {...a11y}
                  type="text"
                  maxLength={1000}
                  value={problemDetails}
                  onChange={(e) => setProblemDetails(e.target.value)}
                  placeholder={linkedCase?.summary || (isHi ? 'मुख्य बात लिखें...' : 'Key facts...')}
                />
              )}
            </FormField>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={loading}
            className="min-h-[44px]"
          >
            {isHi ? 'ड्राफ्ट तैयार करें' : 'Generate Draft'}
          </Button>
        </form>
      </Card>

      {loading && <LoadingSkeleton variant="card" lines={4} label={isHi ? 'ड्राफ्ट तैयार हो रहा है...' : 'Preparing draft...'} />}
      {error && <ErrorState title={isHi ? 'ड्राफ्ट त्रुटि' : 'Draft Error'} message={error} />}

      {/* Editable Review Workspace */}
      {prepared && !loading && (
        <Card as="section" padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-[var(--haq-ink)]">{prepared.title}</h3>
              <p className="text-xs text-[var(--haq-ink-muted)]">
                {prepared.disclaimer ||
                  (isHi
                    ? 'यह केवल समीक्षा योग्य ड्राफ्ट है; हक़ कोई आवेदन स्वतः जमा नहीं करता।'
                    : 'Editable draft only — never auto-submitted by Haq.')}
              </p>
            </div>
            <StatusBadge
              size="sm"
              tone="warn"
              label={isHi ? 'जमा नहीं हुआ (ड्राफ्ट)' : 'Not submitted (Draft)'}
            />
          </div>

          {remainingPlaceholders.length > 0 && (
            <AlertBanner
              tone="info"
              urgent={false}
              title={
                isHi
                  ? `जमा करने से पहले ${remainingPlaceholders.length} खाली स्थान [PLACEHOLDERS] भरें`
                  : `Fill ${remainingPlaceholders.length} missing detail placeholder(s) before submitting`
              }
            >
              <p className="text-xs leading-relaxed">
                {remainingPlaceholders.join(', ')}
              </p>
            </AlertBanner>
          )}

          <FormField
            id="haq-ws-editor"
            label={isHi ? 'ड्राफ्ट संपादक' : 'Review & Edit Draft Text'}
          >
            {(a11y) => (
              <Textarea
                {...a11y}
                rows={12}
                value={editedText}
                onChange={(e) => setEditedText(e.target.value)}
              />
            )}
          </FormField>

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="md" onClick={handleCopyDraft} leftIcon={<Copy className="h-4 w-4" />} className="min-h-[44px]">
              {isHi ? 'कॉपी करें' : 'Copy Draft'}
            </Button>
            <Button variant="secondary" size="md" onClick={handleDownloadDraft} leftIcon={<Download className="h-4 w-4" />} className="min-h-[44px]">
              {isHi ? '.txt डाउनलोड' : 'Download .txt'}
            </Button>
            <Button variant="accent" size="md" onClick={handleSaveLocalDraft} leftIcon={<Save className="h-4 w-4" />} className="min-h-[44px]">
              {isHi ? 'ड्राफ्ट सहेजें' : 'Save Draft'}
            </Button>
          </div>

          {prepared.submission_instructions && (
            <div className="rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] p-3 text-sm space-y-2">
              <p className="font-bold text-[var(--haq-ink)]">
                {isHi ? 'आधिकारिक जमा करने के निर्देश' : 'Official Submission Instructions'}
              </p>
              <p className="text-[var(--haq-ink-muted)] leading-relaxed">{prepared.submission_instructions}</p>
              {safePortalUrl && (
                <a
                  href={safePortalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-info-border)] bg-[var(--haq-surface)] px-3 py-2 text-xs font-bold text-[var(--haq-info)] hover:underline"
                >
                  <span>{isHi ? 'आधिकारिक पोर्टल खोलें' : 'Open Official Portal'}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              )}
            </div>
          )}

          {prepared.sources && prepared.sources.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {prepared.sources.map((s) => (
                <SourceRefTag
                  key={s.id}
                  sourceId={s.id}
                  label={s.title}
                  href={s.official_url}
                  verified={false}
                />
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Locally Saved Drafts List */}
      <Card as="section" padding="md" className="space-y-3">
        <h2 className="text-lg font-bold text-[var(--haq-ink)]">
          {isHi ? `सहेजे गए ड्राफ्ट (${savedDrafts.length})` : `Saved Drafts (${savedDrafts.length})`}
        </h2>
        {savedDrafts.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-8 w-8 text-[var(--haq-ink-muted)]" />}
            title={isHi ? 'कोई ड्राफ्ट सहेजा नहीं गया' : 'No saved drafts yet'}
            description={
              isHi
                ? 'ड्राफ्ट तैयार करके "ड्राफ्ट सहेजें" दबाएं ताकि आप बाद में उसे दोबारा संपादित कर सकें।'
                : 'Generate a draft above and click Save Draft to reopen and edit it later on this device.'
            }
          />
        ) : (
          <ul className="space-y-2.5">
            {savedDrafts.map((sd) => {
              const linked = sd.case_id ? cases.find((c) => c.id === sd.case_id) : null;
              return (
                <li
                  key={sd.id}
                  className="flex flex-col gap-2 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="font-bold text-sm text-[var(--haq-ink)] break-words">{sd.title}</p>
                    <p className="text-xs text-[var(--haq-ink-muted)]">
                      {linked ? `${isHi ? 'मामला: ' : 'Case: '}${linked.title} · ` : ''}
                      {sd.updated_at.slice(0, 10)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleLoadSavedDraft(sd)}
                      className="min-h-[44px]"
                    >
                      {activeSavedId === sd.id ? <Check className="mr-1 h-4 w-4" /> : null}
                      {isHi ? 'खोलें / संपादित करें' : 'Open & Edit'}
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => setPendingDeleteId(sd.id)}
                      aria-label={isHi ? 'ड्राफ्ट हटाएं' : 'Delete draft'}
                      className="min-h-[44px] min-w-[44px]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(pendingDeleteId)}
        title={isHi ? 'सहेजा गया ड्राफ्ट हटाएं?' : 'Delete saved draft?'}
        description={
          isHi
            ? 'यह ड्राफ्ट आपके ब्राउज़र से स्थायी रूप से हट जाएगा।'
            : 'This draft will be permanently removed from local browser storage.'
        }
        confirmLabel={isHi ? 'हटाएं' : 'Delete'}
        cancelLabel={isHi ? 'रद्द करें' : 'Cancel'}
        tone="danger"
        onClose={() => setPendingDeleteId(null)}
        onConfirm={() => {
          requireGoogleAuth({
            lang,
            scenario: 'save_document',
            reasonEn: 'Sign in with Google to modify saved drafts.',
            reasonHi: 'सहेजे गए ड्राफ्ट बदलने के लिए Google से लॉग इन करें।',
            onAuthorized: () => {
              if (pendingDeleteId) {
                setSavedDrafts(deleteSavedDraft(pendingDeleteId));
                if (activeSavedId === pendingDeleteId) setActiveSavedId(undefined);
              }
              setPendingDeleteId(null);
            },
          });
        }}
      />
    </div>
  );
}
