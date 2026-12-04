import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ClipboardCheck,
  Copy,
  Download,
  Eye,
  FileWarning,
  Printer,
  RotateCcw,
  Save,
} from 'lucide-react';
import { getLocalizedApiError, requestDraft } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { saveDraftLocally } from '../storage/casesStore';
import type { DraftResponse, UILanguage } from '../types';
import {
  AlertBanner,
  Button,
  ConfirmDialog,
  FormField,
  InfoPanel,
  Input,
  LoadingSkeleton,
  Modal,
  SourceRefTag,
  StatusBadge,
  SuccessBanner,
  Textarea,
} from './ui';

interface Props {
  draftType: string;
  lang: UILanguage;
  initialSummary: string;
  caseId?: string | null;
  onClose: () => void;
}

const PLACEHOLDER_REGEX = /\[[^\]\r\n]{2,120}\]/g;

export function DraftModal({ draftType, lang, initialSummary, caseId, onClose }: Props) {
  const isHi = lang === 'hi';
  const { requireGoogleAuth } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftResponse | null>(null);
  const [editedText, setEditedText] = useState('');
  const [dirtyEdits, setDirtyEdits] = useState(false);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [downloadedNotice, setDownloadedNotice] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [printSafeView, setPrintSafeView] = useState(false);

  const [applicantName, setApplicantName] = useState('');
  const [address, setAddress] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [durationOrDate, setDurationOrDate] = useState('');
  const [amount, setAmount] = useState('');
  const [departmentOrSeller, setDepartmentOrSeller] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const downloadTimerRef = useRef<number | null>(null);

  const truncatedSummary = useMemo(() => initialSummary.slice(0, 1200), [initialSummary]);
  const safePortalUrl = useMemo(() => {
    const trimmed = draft?.official_portal_url?.trim();
    return trimmed && /^https?:\/\//i.test(trimmed) ? trimmed : undefined;
  }, [draft?.official_portal_url]);

  const loadDraft = useCallback(
    async (customDetails?: Record<string, string>) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);
      setConfirmOverwrite(false);
      setCopied(false);
      setCopyError(null);
      setDownloadedNotice(false);

      try {
        const res = await requestDraft(
          {
            draft_type: draftType,
            language: lang,
            details: customDetails || { problemDetails: truncatedSummary },
          },
          { signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        setDraft(res);
        setEditedText(res.content);
        setDirtyEdits(false);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setError(
          getLocalizedApiError(
            err,
            lang,
            'Could not load draft. Please try again.',
            'ड्राफ्ट लोड नहीं हो सका। कृपया पुनः प्रयास करें।'
          )
        );
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    [draftType, lang, truncatedSummary]
  );

  useEffect(() => {
    loadDraft();
  }, [loadDraft]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (downloadTimerRef.current !== null) {
        window.clearTimeout(downloadTimerRef.current);
      }
    };
  }, []);

  function getCustomPayload(): Record<string, string> {
    return {
      applicantName: applicantName.slice(0, 120),
      address: address.slice(0, 240),
      referenceNumber: referenceNumber.slice(0, 80),
      durationOrDate: durationOrDate.slice(0, 80),
      amount: amount.slice(0, 40),
      sellerName: departmentOrSeller.slice(0, 160),
      employerName: departmentOrSeller.slice(0, 160),
      departmentName: departmentOrSeller.slice(0, 160),
      problemDetails: truncatedSummary,
    };
  }

  const hasFilledFields = Boolean(
    applicantName.trim() ||
      address.trim() ||
      referenceNumber.trim() ||
      durationOrDate.trim() ||
      amount.trim() ||
      departmentOrSeller.trim()
  );

  function handleApplyFields(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    if (dirtyEdits && !confirmOverwrite) {
      setConfirmOverwrite(true);
      return;
    }
    loadDraft(getCustomPayload());
  }

  const remainingPlaceholders = useMemo(() => {
    const matches = editedText.match(PLACEHOLDER_REGEX) ?? [];
    return Array.from(new Set(matches));
  }, [editedText]);

  const validationError =
    !loading && !error && dirtyEdits && !editedText.trim()
      ? isHi
        ? 'ड्राफ्ट खाली नहीं हो सकता। कृपया सामग्री लिखें या ऊपर फॉर्म से दोबारा भरें।'
        : 'Draft text cannot be empty. Enter text or refill from the form above.'
      : undefined;

  async function handleCopy() {
    if (!editedText.trim()) return;
    setCopyError(null);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(editedText);
      } else {
        throw new Error('clipboard_unavailable');
      }
      setCopied(true);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 3000);
    } catch {
      const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const ta = document.createElement('textarea');
      try {
        ta.value = editedText;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        if (ok) {
          setCopied(true);
          copyTimerRef.current = window.setTimeout(() => setCopied(false), 3000);
          return;
        }
      } catch {
        // Ignore fallback failure
      } finally {
        if (ta.parentNode) ta.parentNode.removeChild(ta);
        if (prevFocus && document.contains(prevFocus)) prevFocus.focus();
      }
      setCopyError(
        isHi
          ? 'कॉपी नहीं हो सका — कृपया टेक्स्ट चुनकर कॉपी करें।'
          : 'Copy failed — please select and copy the text manually.'
      );
    }
  }

  function handleDownloadTxt() {
    if (!editedText.trim()) return;
    if (downloadTimerRef.current !== null) {
      window.clearTimeout(downloadTimerRef.current);
    }
    const today = new Date().toISOString().slice(0, 10);
    const safeType = draftType.replace(/[^a-z0-9_-]/gi, '_');
    const blob = new Blob(['\uFEFF' + editedText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `haq-${safeType}-${today}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    downloadTimerRef.current = window.setTimeout(() => {
      URL.revokeObjectURL(url);
      downloadTimerRef.current = null;
    }, 1000);
    setDownloadedNotice(true);
  }

  function handlePrintDraft() {
    if (!editedText.trim()) return;
    // Construct an unclipped print-safe DOM document without innerHTML
    const popup = window.open('', '_blank');
    if (popup?.document?.head && popup.document.body) {
      try {
        popup.opener = null;
      } catch {
        // Ignore read-only opener environments
      }
      const doc = popup.document;
      doc.title = draft?.title || (isHi ? 'आवेदन ड्राफ्ट' : 'Application Draft');

      const style = doc.createElement('style');
      style.textContent = [
        'body { font-family: "Plus Jakarta Sans", "Noto Sans Devanagari", system-ui, sans-serif; color: #000; background: #fff; margin: 18mm; line-height: 1.55; }',
        '.badge { display: inline-block; border: 1px solid #333; padding: 4px 8px; font-size: 11px; font-weight: 700; margin-bottom: 10px; }',
        'h1 { font-size: 18px; margin: 0 0 12px; }',
        'pre { white-space: pre-wrap; word-break: break-word; font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 11pt; line-height: 1.6; border-top: 1px solid #bbb; padding-top: 12px; }',
        '.meta { margin-top: 16px; border-top: 1px solid #bbb; padding-top: 8px; font-size: 11px; color: #333; word-break: break-all; }',
      ].join('\n');
      doc.head.appendChild(style);

      const badge = doc.createElement('div');
      badge.className = 'badge';
      badge.textContent = isHi
        ? 'समीक्षा ड्राफ्ट — अपने आप सबमिट नहीं होता'
        : 'REVIEWABLE DRAFT ONLY — NOT AUTO-SUBMITTED';

      const heading = doc.createElement('h1');
      heading.textContent = draft?.title || (isHi ? 'आवेदन ड्राफ्ट' : 'Application Draft');

      const pre = doc.createElement('pre');
      pre.textContent = editedText;

      doc.body.appendChild(badge);
      doc.body.appendChild(heading);
      doc.body.appendChild(pre);

      if (safePortalUrl || (draft?.source_ids && draft.source_ids.length > 0)) {
        const meta = doc.createElement('div');
        meta.className = 'meta';
        if (safePortalUrl) {
          const portalP = doc.createElement('p');
          portalP.textContent = `${isHi ? 'आधिकारिक पोर्टल:' : 'Official Portal:'} ${safePortalUrl}`;
          meta.appendChild(portalP);
        }
        if (draft?.source_ids && draft.source_ids.length > 0) {
          const srcP = doc.createElement('p');
          srcP.textContent = `${isHi ? 'स्रोत:' : 'Sources:'} ${draft.source_ids.join(', ')}`;
          meta.appendChild(srcP);
        }
        doc.body.appendChild(meta);
      }

      popup.focus();
      popup.print();
      return;
    }

    // Fallback when popups are blocked
    window.print();
  }

  function handleSaveToDrafts() {
    if (!editedText.trim()) return;
    const draftPayload = {
      case_id: caseId || null,
      draft_type: draftType,
      title: draft?.title || (isHi ? 'आवेदन ड्राफ्ट' : 'Application Draft'),
      content: editedText,
      language: lang,
      official_portal_url: draft?.official_portal_url || '',
      submission_instructions: draft?.submission_instructions || '',
      source_ids: draft?.source_ids || [],
    };
    requireGoogleAuth({
      lang,
      scenario: 'save_document',
      reasonEn: 'Sign in with Google to save drafts to storage.',
      reasonHi: 'ड्राफ्ट को स्टोरेज में सहेजने के लिए Google से लॉग इन करें।',
      pendingRedirectSave: { type: 'draft', draft: draftPayload },
      onAuthorized: () => {
        saveDraftLocally(draftPayload);
        setSavedNotice(true);
      },
    });
  }

  const actionDisabled = loading || Boolean(error) || !editedText.trim();

  const footerContent = (
    <div className="flex w-full flex-wrap items-center justify-end gap-2">
      <Button
        variant="accent"
        size="md"
        disabled={actionDisabled}
        leftIcon={<Save className="h-4 w-4" strokeWidth={1.85} />}
        onClick={handleSaveToDrafts}
      >
        {savedNotice
          ? isHi
            ? 'ड्राफ्ट सहेजा गया'
            : 'Saved in Drafts'
          : isHi
            ? 'ड्राफ्ट कार्यक्षेत्र में सहेजें'
            : 'Save to Drafts'}
      </Button>
      <Button
        variant="safe"
        size="md"
        disabled={actionDisabled}
        leftIcon={
          copied ? (
            <Check className="h-4 w-4" strokeWidth={1.85} />
          ) : (
            <Copy className="h-4 w-4" strokeWidth={1.85} />
          )
        }
        onClick={handleCopy}
      >
        {copied ? (isHi ? 'कॉपी हो गया' : 'Copied') : isHi ? 'कॉपी करें' : 'Copy Text'}
      </Button>

      <Button
        variant="secondary"
        size="md"
        disabled={actionDisabled}
        leftIcon={<Download className="h-4 w-4" strokeWidth={1.85} />}
        onClick={handleDownloadTxt}
      >
        {isHi ? '.txt डाउनलोड करें' : 'Download .txt'}
      </Button>

      <Button
        variant="secondary"
        size="md"
        disabled={actionDisabled}
        leftIcon={<Printer className="h-4 w-4" strokeWidth={1.85} />}
        onClick={handlePrintDraft}
      >
        {isHi ? 'प्रिंट / PDF' : 'Print / Save PDF'}
      </Button>
    </div>
  );

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={draft?.title || (isHi ? 'ड्राफ्ट तैयार हो रहा है...' : 'Preparing application draft...')}
      closeLabel={isHi ? 'बंद करें' : 'Close'}
      size="lg"
      footer={footerContent}
    >
      <div className="space-y-4">
        <div className="no-print space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusBadge
              tone="warn"
              size="md"
              icon={<FileWarning className="h-4 w-4" strokeWidth={1.85} />}
              label={
                isHi
                  ? 'समीक्षा ड्राफ्ट — अपने आप सबमिट नहीं होता'
                  : 'REVIEWABLE DRAFT ONLY — NOT AUTO-SUBMITTED'
              }
            />
            {!loading && !error && editedText.trim() ? (
              <Button
                variant="secondary"
                size="sm"
                aria-pressed={printSafeView}
                leftIcon={<Eye className="h-4 w-4" strokeWidth={1.85} />}
                onClick={() => setPrintSafeView((v) => !v)}
              >
                {printSafeView
                  ? isHi
                    ? 'संपादन मोड पर लौटें'
                    : 'Back to Edit View'
                  : isHi
                    ? 'प्रिंट-सुरक्षित दृश्य'
                    : 'Print-Safe View'}
              </Button>
            ) : null}
          </div>

          <AlertBanner tone="warn" urgent={false}>
            <div className="space-y-1">
              <p className="font-semibold">
                {isHi
                  ? 'यह आपकी समीक्षा के लिए तैयार किया गया ड्राफ्ट है। इसे किसी सरकारी विभाग या प्राधिकरण में जमा नहीं किया गया है।'
                  : 'This is a draft prepared for your review. It has not been submitted to any government department or authority.'}
              </p>
              {draft?.submission_instructions ? <p>{draft.submission_instructions}</p> : null}
            </div>
          </AlertBanner>

          {draft?.fields_to_confirm && draft.fields_to_confirm.length > 0 && (
            <InfoPanel
              tone="safe"
              headingLevel="h3"
              collapsible
              defaultOpen={false}
              title={
                isHi
                  ? 'सबमिट करने से पहले इन बिंदुओं की पुष्टि करें'
                  : 'Confirm these details before submitting'
              }
              icon={<ClipboardCheck className="h-5 w-5 text-[var(--haq-safe)]" strokeWidth={1.85} />}
            >
              <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--haq-ink)]">
                {draft.fields_to_confirm.map((field, idx) => (
                  <li key={idx}>{field}</li>
                ))}
              </ul>
            </InfoPanel>
          )}
        </div>

        {/* 6 Optional Pre-Fill Fields */}
        <form onSubmit={handleApplyFields} className="no-print space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField
              id="haq-draft-applicant-name"
              label={isHi ? 'आपका नाम' : 'Your Name'}
              optionalText={isHi ? 'वैकल्पिक' : 'Optional'}
              hint={isHi ? 'कृपया आधार, OTP या पिन न लिखें' : 'Do not enter Aadhaar, OTP, or PIN'}
            >
              {(a11yProps) => (
                <Input
                  {...a11yProps}
                  type="text"
                  maxLength={120}
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  placeholder={isHi ? 'जैसे: रमेश कुमार' : 'e.g., Ramesh Kumar'}
                />
              )}
            </FormField>

            <FormField
              id="haq-draft-address"
              label={isHi ? 'पता / जिला' : 'Address / District'}
              optionalText={isHi ? 'वैकल्पिक' : 'Optional'}
              hint={isHi ? 'शहर, ब्लॉक या जिला (जैसे लखनऊ)' : 'City, block, or district (e.g., Lucknow)'}
            >
              {(a11yProps) => (
                <Input
                  {...a11yProps}
                  type="text"
                  maxLength={240}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={isHi ? 'जैसे: गोमती नगर, लखनऊ' : 'e.g., Gomti Nagar, Lucknow'}
                />
              )}
            </FormField>

            <FormField
              id="haq-draft-department"
              label={isHi ? 'कंपनी / दुकान / विभाग / बैंक' : 'Employer / Shop / Dept / Bank'}
              optionalText={isHi ? 'वैकल्पिक' : 'Optional'}
              hint={
                isHi
                  ? 'संबंधित कार्यालय, कंपनी, दुकान या बैंक का नाम'
                  : 'Name of office, company, shop, or bank'
              }
            >
              {(a11yProps) => (
                <Input
                  {...a11yProps}
                  type="text"
                  maxLength={160}
                  value={departmentOrSeller}
                  onChange={(e) => setDepartmentOrSeller(e.target.value)}
                  placeholder={isHi ? 'जैसे: समाज कल्याण कार्यालय' : 'e.g., District Social Welfare Office'}
                />
              )}
            </FormField>

            <FormField
              id="haq-draft-reference"
              label={isHi ? 'पेंशन / बिल / UTR / आवेदन संख्या' : 'Pension / Bill / UTR / Ref No.'}
              optionalText={isHi ? 'वैकल्पिक' : 'Optional'}
              hint={
                isHi
                  ? 'केवल असली बिल, पेंशन, UTR या आवेदन संख्या लिखें'
                  : 'Enter only a real bill, pension, UTR, or docket ID'
              }
            >
              {(a11yProps) => (
                <Input
                  {...a11yProps}
                  type="text"
                  maxLength={80}
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder={isHi ? 'जैसे: APP-2026-104' : 'e.g., APP-2026-104'}
                />
              )}
            </FormField>

            <FormField
              id="haq-draft-duration"
              label={isHi ? 'अवधि / तारीख' : 'Duration / Date'}
              optionalText={isHi ? 'वैकल्पिक' : 'Optional'}
              hint={
                isHi
                  ? 'घटना की तारीख या देरी की अवधि (जैसे 3 महीने)'
                  : 'Incident date or delay duration (e.g., 3 months)'
              }
            >
              {(a11yProps) => (
                <Input
                  {...a11yProps}
                  type="text"
                  maxLength={80}
                  value={durationOrDate}
                  onChange={(e) => setDurationOrDate(e.target.value)}
                  placeholder={isHi ? 'जैसे: 6 महीने से' : 'e.g., 6 months'}
                />
              )}
            </FormField>

            <FormField
              id="haq-draft-amount"
              label={isHi ? 'राशि (₹)' : 'Amount (Rs.)'}
              optionalText={isHi ? 'वैकल्पिक' : 'Optional'}
              hint={isHi ? 'विवादित या बकाया राशि, यदि लागू हो' : 'Disputed or pending amount, if applicable'}
            >
              {(a11yProps) => (
                <Input
                  {...a11yProps}
                  type="text"
                  maxLength={40}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={isHi ? 'जैसे: 5000' : 'e.g., 5000'}
                />
              )}
            </FormField>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button type="submit" variant="primary" size="md" disabled={loading} loading={loading}>
              {isHi ? 'ड्राफ्ट में भरें' : 'Fill Draft'}
            </Button>
          </div>
        </form>

        {/* Visible urgent alert inside outer dialog when overwrite confirmation is active */}
        {confirmOverwrite && (
          <div className="no-print">
            <AlertBanner tone="warn" urgent={true}>
              {isHi
                ? 'ड्राफ्ट में मैन्युअल बदलाव मौजूद हैं। नीचे पुष्टि संवाद में चुनें कि बदलें या रद्द करें।'
                : 'Manual draft edits detected. Confirm below whether to overwrite or keep your edits.'}
            </AlertBanner>
          </div>
        )}

        {/* Live [PLACEHOLDER] Detector */}
        {!loading && !error && remainingPlaceholders.length > 0 && (
          <div className="no-print">
            <AlertBanner
              tone="warn"
              urgent={false}
              title={
                isHi
                  ? `${remainingPlaceholders.length} खाली स्थान [कोष्ठक] अभी भी भरने बाकी हैं`
                  : `${remainingPlaceholders.length} [PLACEHOLDER] field(s) still need your details`
              }
            >
              <p className="font-mono text-xs break-words">
                {remainingPlaceholders.slice(0, 4).join(', ')}
                {remainingPlaceholders.length > 4
                  ? isHi
                    ? ` (+${remainingPlaceholders.length - 4} और)`
                    : ` (+${remainingPlaceholders.length - 4} more)`
                  : ''}
              </p>
            </AlertBanner>
          </div>
        )}

        {loading ? (
          <LoadingSkeleton
            variant="card"
            lines={6}
            label={isHi ? 'आवेदन ड्राफ्ट तैयार हो रहा है...' : 'Loading draft template...'}
          />
        ) : error ? (
          <AlertBanner
            tone="danger"
            title={isHi ? 'ड्राफ्ट लोड नहीं हो सका' : 'Could not load draft'}
            actions={
              <Button
                variant="primary"
                size="md"
                leftIcon={<RotateCcw className="h-4 w-4" strokeWidth={1.85} />}
                onClick={() => loadDraft(hasFilledFields ? getCustomPayload() : undefined)}
              >
                {isHi ? 'पुनः प्रयास करें' : 'Retry'}
              </Button>
            }
          >
            {error}
          </AlertBanner>
        ) : printSafeView ? (
          <article className="space-y-3 rounded-[var(--haq-radius-md)] border border-[var(--haq-border-strong)] bg-[var(--haq-surface)] p-4 text-[var(--haq-ink)]">
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--haq-warn)]">
              {isHi
                ? 'समीक्षा ड्राफ्ट — अपने आप सबमिट नहीं होता'
                : 'REVIEWABLE DRAFT ONLY — NOT AUTO-SUBMITTED'}
            </p>
            <h3 className="text-base font-bold text-[var(--haq-ink)]">
              {draft?.title || (isHi ? 'आवेदन ड्राफ्ट' : 'Application Draft')}
            </h3>
            <pre className="whitespace-pre-wrap break-words border-t border-[var(--haq-border)] pt-3 font-mono text-sm leading-relaxed">
              {editedText}
            </pre>
          </article>
        ) : (
          <div className="no-print">
            <FormField
              id="haq-draft-editor"
              label={isHi ? 'संपादन योग्य आवेदन ड्राफ्ट' : 'Editable application draft'}
              required
              requiredText={isHi ? 'समीक्षा आवश्यक' : 'Required'}
              hint={
                isHi
                  ? 'कृपया [कोष्ठक] के स्थान पर अपनी वास्तविक जानकारी लिखें।'
                  : 'Replace bracketed [PLACEHOLDERS] with your actual details before copying or printing.'
              }
              error={validationError}
            >
              {(a11yProps) => (
                <Textarea
                  {...a11yProps}
                  rows={12}
                  hasError={Boolean(validationError)}
                  value={editedText}
                  onChange={(e) => {
                    setEditedText(e.target.value);
                    setDirtyEdits(true);
                    setCopied(false);
                    setDownloadedNotice(false);
                  }}
                  className="font-mono"
                />
              )}
            </FormField>
          </div>
        )}

        {/* Print-only unclipped sheet */}
        {!loading && !error && editedText.trim() && (
          <article className="hidden print:block space-y-3 text-black">
            <p className="text-xs font-bold uppercase">
              {isHi
                ? 'समीक्षा ड्राफ्ट — अपने आप सबमिट नहीं होता'
                : 'REVIEWABLE DRAFT ONLY — NOT AUTO-SUBMITTED'}
            </p>
            <h3 className="text-lg font-bold">
              {draft?.title || (isHi ? 'आवेदन ड्राफ्ट' : 'Application Draft')}
            </h3>
            <pre className="whitespace-pre-wrap break-words font-mono text-[11pt] leading-relaxed">
              {editedText}
            </pre>
            {safePortalUrl || (draft?.source_ids && draft.source_ids.length > 0) ? (
              <p className="text-xs">
                {safePortalUrl ? `${safePortalUrl} ` : ''}
                {draft?.source_ids?.length ? `(${draft.source_ids.join(', ')})` : ''}
              </p>
            ) : null}
          </article>
        )}

        {copied && (
          <div className="no-print">
            <SuccessBanner
              message={isHi ? 'ड्राफ्ट टेक्स्ट कॉपी हो गया।' : 'Draft text copied to clipboard.'}
              detail={
                remainingPlaceholders.length > 0
                  ? isHi
                    ? `ध्यान दें: अभी भी ${remainingPlaceholders.length} [कोष्ठक] स्थान भरने बाकी हैं।`
                    : `Note: ${remainingPlaceholders.length} [PLACEHOLDER] field(s) still remain — fill them before submitting.`
                  : undefined
              }
              onDismiss={() => setCopied(false)}
              dismissLabel={isHi ? 'सूचना बंद करें' : 'Dismiss'}
            />
          </div>
        )}

        {downloadedNotice && (
          <div className="no-print">
            <SuccessBanner
              message={isHi ? '.txt फ़ाइल डाउनलोड हो गई।' : 'Draft downloaded as .txt file.'}
              onDismiss={() => setDownloadedNotice(false)}
              dismissLabel={isHi ? 'सूचना बंद करें' : 'Dismiss'}
            />
          </div>
        )}

        {copyError && (
          <div className="no-print">
            <AlertBanner
              tone="danger"
              onDismiss={() => setCopyError(null)}
              dismissLabel={isHi ? 'सूचना बंद करें' : 'Dismiss'}
            >
              {copyError}
            </AlertBanner>
          </div>
        )}

        {/* Provenance: Source IDs & Official Portal URL */}
        {!loading &&
          !error &&
          draft &&
          ((draft.source_ids && draft.source_ids.length > 0) || Boolean(safePortalUrl)) && (
            <div className="no-print space-y-2 border-t border-[var(--haq-border)] pt-3">
              <p className="text-xs font-bold text-[var(--haq-ink-muted)]">
                {isHi ? 'सत्यापित स्रोत और आधिकारिक पोर्टल' : 'Verified Sources & Official Portal'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {draft.source_ids?.map((sid) => (
                  <SourceRefTag key={sid} sourceId={sid} verified />
                ))}
                {safePortalUrl && (
                  <SourceRefTag
                    sourceId={safePortalUrl}
                    href={safePortalUrl}
                    label={
                      isHi
                        ? `आधिकारिक पोर्टल: ${safePortalUrl}`
                        : `Official Portal: ${safePortalUrl}`
                    }
                    verified
                  />
                )}
              </div>
            </div>
          )}
      </div>

      {/* Nested ConfirmDialog for dirty edit overwrite protection */}
      <ConfirmDialog
        open={confirmOverwrite}
        onClose={() => setConfirmOverwrite(false)}
        onConfirm={() => loadDraft(getCustomPayload())}
        tone="warn"
        title={isHi ? 'मैन्युअल बदलाव बदलें?' : 'Overwrite manual draft edits?'}
        description={
          isHi
            ? 'आपने ड्राफ्ट टेक्स्ट में स्वयं बदलाव किए हैं। क्या फॉर्म के मानों से नया ड्राफ्ट भरकर उन बदलावों को हटाएं?'
            : 'You edited the draft text manually. Overwrite your manual edits with the form values above?'
        }
        confirmLabel={isHi ? 'हाँ, दोबारा भरें' : 'Yes, overwrite'}
        cancelLabel={isHi ? 'रद्द करें' : 'Cancel'}
      />
    </Modal>
  );
}
