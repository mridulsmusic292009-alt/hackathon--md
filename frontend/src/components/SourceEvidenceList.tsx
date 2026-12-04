import { AlertTriangle, BookOpen, ShieldCheck } from 'lucide-react';
import type {
  ContradictionReport,
  EvidenceReasoning,
  JurisdictionApplicability,
  LegalSourceRef,
  RetrievedPassage,
  SourceBindingTier,
  StructuredEvidence,
  UILanguage,
} from '../types';
import { Card, SourceRefTag, StatusBadge } from './ui';

interface Props {
  sources: LegalSourceRef[];
  structuredEvidence?: StructuredEvidence[];
  retrievedPassages?: RetrievedPassage[];
  contradictionReport?: ContradictionReport;
  evidenceReasoning?: EvidenceReasoning;
  jurisdictionApplicability?: JurisdictionApplicability;
  lang: UILanguage;
}

export function getBindingTierLabel(tier: SourceBindingTier | string | undefined, isHi: boolean): string | null {
  switch (tier) {
    case 'binding_legislation_and_rules':
      return isHi ? 'आधिकारिक कानून / नियम' : 'Official legislation';
    case 'government_notification':
      return isHi ? 'सरकारी अधिसूचना' : 'Government notification';
    case 'official_procedural_guidance':
      return isHi ? 'आधिकारिक मार्गदर्शन' : 'Official guidance';
    case 'departmental_explanation':
      return isHi ? 'विभागीय मार्गदर्शन' : 'Official guidance';
    case 'institutional_guidance':
      return isHi ? 'संस्थागत मार्गदर्शन' : 'Institutional guidance';
    case 'secondary_commentary':
      return isHi ? 'द्वितीयक जानकारी' : 'Secondary information';
    default:
      return null;
  }
}

function getApplicabilityLabel(status: string | undefined, isHi: boolean): string | null {
  switch (status) {
    case 'central_applicable':
      return isHi ? 'केंद्रीय कानून लागू' : 'Central law applies';
    case 'directly_applicable':
      return isHi ? 'सत्यापित क्षेत्र पर लागू' : 'Applies to verified jurisdiction';
    case 'unverified_local':
      return isHi ? 'स्थानीय पोर्टल की पुष्टि करें' : 'Confirm on local state portal';
    case 'state_specific_inapplicable':
      return isHi ? 'अन्य राज्य का स्रोत (सीधे लागू नहीं)' : 'Other state source (not directly applicable)';
    default:
      return null;
  }
}

export function safeHttpUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  return /^(https?:)\/\//i.test(trimmed) ? trimmed : undefined;
}

function formatShortDate(value?: string | null): string | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : value.trim();
}

function formatVersionLabel(version?: string | null): string | null {
  if (!version) return null;
  const trimmed = version.trim();
  if (!trimmed) return null;
  return /^\d+(\.\d+)?$/.test(trimmed) ? `v${trimmed}` : trimmed;
}

export function evaluateSourceGroundStatus(src: {
  issuing_authority?: string;
  official_url?: string;
  last_verified_at?: string;
  amendment_status?: string;
}) {
  const hasUrl = Boolean(safeHttpUrl(src.official_url));
  const hasAuthority = Boolean(src.issuing_authority && src.issuing_authority.trim().length > 0);
  const parsedMs = src.last_verified_at ? Date.parse(src.last_verified_at) : Number.NaN;
  const daysSince = Number.isFinite(parsedMs)
    ? Math.floor((Date.now() - parsedMs) / (1000 * 60 * 60 * 24))
    : null;
  const isStale = daysSince === null || daysSince > 180;
  const isActive = src.amendment_status !== 'repealed' && src.amendment_status !== 'superseded';
  const isGrounded = hasUrl && hasAuthority && isActive;
  return {
    isGrounded,
    isStale,
    isVerified: isGrounded && !isStale,
    daysSince,
  };
}

function getPlainVerificationMeta({
  sourceId,
  documentId,
  amendmentStatus,
  verificationStatus,
  lastVerifiedAt,
  isGrounded,
  isVerified,
  conflictingDocIds,
  isHi,
}: {
  sourceId: string;
  documentId?: string;
  amendmentStatus?: string;
  verificationStatus?: string;
  lastVerifiedAt?: string | null;
  isGrounded: boolean;
  isVerified: boolean;
  conflictingDocIds: Set<string>;
  isHi: boolean;
}): {
  tone: 'safe' | 'warn';
  label: string;
  explanation: string;
  tagVerified: boolean;
} {
  if (
    conflictingDocIds.has(sourceId) ||
    (documentId && conflictingDocIds.has(documentId))
  ) {
    return {
      tone: 'warn',
      label: isHi ? 'स्रोतों में भिन्नता (जांचें)' : 'Sources disagree — confirm portal',
      explanation: isHi
        ? 'अन्य संबंधित दस्तावेज़ों से अलग विवरण मिला है — कृपया मूल सरकारी पोर्टल से पुष्टि करें।'
        : 'Details differ across retrieved records — compare dates and confirm directly on the official portal.',
      tagVerified: false,
    };
  }

  if (amendmentStatus === 'superseded' || amendmentStatus === 'repealed') {
    return {
      tone: 'warn',
      label: isHi ? 'पुराना / अधिक्रमित दस्तावेज़' : 'Historical / Superseded Document',
      explanation: isHi
        ? 'यह प्रावधान अब नए कानून या आदेश द्वारा बदल दिया गया है (केवल संदर्भ के लिए)।'
        : 'Replaced by a newer statute or portal; shown for historical reference only.',
      tagVerified: false,
    };
  }

  if (
    verificationStatus === 'awaiting_review' ||
    verificationStatus === 'ingested_unverified' ||
    verificationStatus === 'discovered_unverified'
  ) {
    return {
      tone: 'warn',
      label: isHi ? 'समीक्षा प्रतीक्षित · आधिकारिक डोमेन' : 'Awaiting review',
      explanation: isHi
        ? 'सरकारी दस्तावेज़ से जानकारी मिली, लेकिन वर्तमान लागू स्थिति की अंतिम समीक्षा शेष है।'
        : 'Retrieved from an official-domain document; current legal applicability requires confirmation.',
      tagVerified: false,
    };
  }

  if (isVerified && lastVerifiedAt) {
    return {
      tone: 'safe',
      label: isHi ? `सत्यापित: ${lastVerifiedAt}` : `Verified: ${lastVerifiedAt}`,
      explanation: isHi
        ? 'आधिकारिक स्रोत मिला और दी गई तिथि तक सत्यापित है।'
        : 'Official source found and verified with issuing authority metadata.',
      tagVerified: true,
    };
  }

  if (isGrounded && lastVerifiedAt) {
    return {
      tone: 'warn',
      label: isHi ? `पुनः जांचें: ${lastVerifiedAt}` : `Recheck Needed: ${lastVerifiedAt}`,
      explanation: isHi
        ? '180 दिनों से पुरानी जांच — वर्तमान लागू स्थिति आधिकारिक पोर्टल पर अवश्य देखें।'
        : 'Last checked over 180 days ago — current applicability not confirmed.',
      tagVerified: false,
    };
  }

  return {
    tone: 'warn',
    label: isHi ? 'अपूर्ण स्रोत विवरण' : 'Unverified Source Metadata',
    explanation: isHi
      ? 'इस दस्तावेज़ की सभी आधिकारिक मेटाडेटा प्रविष्टियाँ उपलब्ध नहीं हैं।'
      : 'Complete official verification metadata was not supplied.',
    tagVerified: false,
  };
}

export function SourceEvidenceList({
  sources,
  structuredEvidence = [],
  retrievedPassages = [],
  contradictionReport,
  evidenceReasoning,
  jurisdictionApplicability,
  lang,
}: Props) {
  const isHi = lang === 'hi';

  const sourceSummaryById = new Map(
    (evidenceReasoning?.applicable_sources_summary ?? []).map((s) => [s.source_id, s])
  );
  const applicabilityById = new Map(
    (jurisdictionApplicability?.document_applicability ?? []).map((d) => [d.source_id || d.document_id, d])
  );

  const evidenceBySourceId = new Map<string, StructuredEvidence>();
  const extraEvidence: StructuredEvidence[] = [];
  const sourceIdSet = new Set(sources.map((s) => s.id));

  for (const ev of structuredEvidence) {
    if (ev.source_id && !evidenceBySourceId.has(ev.source_id)) {
      evidenceBySourceId.set(ev.source_id, ev);
    }
    if (
      sources.length === 0 &&
      ev.source_id &&
      !sourceIdSet.has(ev.source_id) &&
      !extraEvidence.some((x) => x.source_id === ev.source_id)
    ) {
      extraEvidence.push(ev);
    }
  }

  const passageBySourceId = new Map<string, RetrievedPassage>();
  for (const p of retrievedPassages) {
    if (p.source_id && !passageBySourceId.has(p.source_id)) {
      passageBySourceId.set(p.source_id, p);
    }
  }

  const conflictingDocIds = new Set<string>();
  for (const c of contradictionReport?.contradictions ?? []) {
    if (c.type === 'conflicting_documents') {
      for (const id of c.document_ids || []) conflictingDocIds.add(id);
    }
  }

  if (sources.length === 0 && extraEvidence.length === 0) {
    return null;
  }

  return (
    <Card as="section" padding="lg" className="space-y-4">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 text-xl font-bold leading-snug text-[var(--haq-ink)]">
          <BookOpen className="h-5 w-5 shrink-0 text-[var(--haq-safe)]" strokeWidth={1.85} aria-hidden="true" />
          <span>{isHi ? 'आधिकारिक स्रोत और प्रमाण (Sources & Evidence)' : 'Official Sources'}</span>
        </h2>
        <p className="text-xs leading-relaxed text-[var(--haq-ink-muted)]">
          {isHi
            ? 'नीचे प्रत्येक दस्तावेज़ का मूल शीर्षक, प्राधिकारी, तिथि, संबंधित अंश और आधिकारिक लिंक दिया गया है।'
            : 'Original document titles, issuing authorities, dates, relevant excerpts, and direct official links retrieved for this guidance.'}
        </p>
      </div>

      <ul className="space-y-3">
        {sources.map((src) => {
          const ground = evaluateSourceGroundStatus(src);
          const ev = evidenceBySourceId.get(src.id);
          const matchedPassage = passageBySourceId.get(src.id);
          const excerptText =
            ev?.relevant_passage ||
            (matchedPassage
              ? isHi
                ? matchedPassage.excerpt_hi || matchedPassage.excerpt_en
                : matchedPassage.excerpt_en
              : '');
          const shortVerifiedDate = formatShortDate(src.last_verified_at || ev?.retrieval_date);
          const shortPubDate = formatShortDate(ev?.publication_date);
          const shortEffectiveDate = formatShortDate(ev?.effective_date || src.effective_date);
          const versionLabel = formatVersionLabel(ev?.document_version || sourceSummaryById.get(src.id)?.document_version);
          const summaryMeta = sourceSummaryById.get(src.id);
          const jurisMeta = applicabilityById.get(src.id);
          const tierLabel = getBindingTierLabel(summaryMeta?.binding_tier, isHi);
          const jurisApplyLabel = getApplicabilityLabel(jurisMeta?.applicability_status, isHi);
          const statusMeta = getPlainVerificationMeta({
            sourceId: src.id,
            documentId: ev?.document_id,
            amendmentStatus: src.amendment_status,
            verificationStatus: ev?.verification_status || summaryMeta?.verification_status,
            lastVerifiedAt: shortVerifiedDate,
            isGrounded: ground.isGrounded,
            isVerified: ground.isVerified,
            conflictingDocIds,
            isHi,
          });
          const safeUrl = safeHttpUrl(ev?.original_url || src.official_url);

          return (
            <li
              id={`haq-source-${src.id}`}
              key={src.id}
              className="min-w-0 space-y-2.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] p-3.5"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1 sm:flex-1">
                  <h3 className="text-base font-bold leading-snug text-[var(--haq-ink)] break-words">
                    {src.title}
                  </h3>
                  {(tierLabel || jurisApplyLabel) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {tierLabel && (
                        <StatusBadge
                          size="sm"
                          tone={summaryMeta?.binding_tier === 'secondary_commentary' ? 'neutral' : 'info'}
                          label={tierLabel}
                        />
                      )}
                      {jurisApplyLabel && (
                        <StatusBadge
                          size="sm"
                          tone={jurisMeta?.legally_applicable ? 'neutral' : 'warn'}
                          label={jurisApplyLabel}
                        />
                      )}
                    </div>
                  )}
                  <p className="text-xs text-[var(--haq-ink-muted)]">{statusMeta.explanation}</p>
                </div>
                <div className="shrink-0 self-start">
                  <StatusBadge
                    size="sm"
                    tone={statusMeta.tone}
                    icon={
                      statusMeta.tone === 'safe' ? (
                        <ShieldCheck className="h-4 w-4" strokeWidth={1.85} />
                      ) : (
                        <AlertTriangle className="h-4 w-4" strokeWidth={1.85} />
                      )
                    }
                    label={statusMeta.label}
                  />
                </div>
              </div>

              <div className="space-y-1 text-xs leading-relaxed text-[var(--haq-ink-muted)]">
                <p>
                  {ev?.section_or_heading || src.section_or_page}
                  {ev?.page_number ? (
                    <>
                      {' · '}
                      <strong className="text-[var(--haq-ink)]">
                        {isHi ? `पृष्ठ ${ev.page_number}` : `Page ${ev.page_number}`}
                      </strong>
                    </>
                  ) : null}
                  {' · '}
                  {ev?.jurisdiction || src.jurisdiction}
                  {shortPubDate ? (
                    <>
                      {' · '}
                      <strong className="text-[var(--haq-ink)]">
                        {isHi ? 'प्रकाशन: ' : 'Published: '}
                      </strong>
                      {shortPubDate}
                    </>
                  ) : null}
                  {shortEffectiveDate ? (
                    <>
                      {' · '}
                      <strong className="text-[var(--haq-ink)]">
                        {isHi ? 'प्रभावी तिथि: ' : 'Effective: '}
                      </strong>
                      {shortEffectiveDate}
                    </>
                  ) : null}
                </p>
                <p>
                  <strong className="text-[var(--haq-ink)]">
                    {isHi ? 'जारीकर्ता प्राधिकारी: ' : 'Issuing authority: '}
                  </strong>
                  {ev?.issuing_authority || src.issuing_authority}
                  {src.act_or_notification_no ? (
                    <>
                      {' · '}
                      <strong className="text-[var(--haq-ink)]">
                        {isHi ? 'अधिनियम / अधिसूचना: ' : 'Act / Notification No.: '}
                      </strong>
                      {src.act_or_notification_no}
                    </>
                  ) : null}
                  {versionLabel && /^v\d+/i.test(versionLabel) ? (
                    <>
                      {' · '}
                      <strong className="text-[var(--haq-ink)]">
                        {isHi ? 'संस्करण: ' : 'Version: '}
                      </strong>
                      {versionLabel}
                    </>
                  ) : null}
                  {' · '}
                  <strong className="text-[var(--haq-ink)]">
                    {isHi ? 'स्थिति: ' : 'Status: '}
                  </strong>
                  {src.amendment_status}
                </p>
              </div>

              {excerptText && (
                <blockquote className="rounded-[var(--haq-radius-sm)] border-l-2 border-[var(--haq-info)] bg-[var(--haq-surface)] px-3 py-2 text-xs leading-relaxed text-[var(--haq-ink)]">
                  {(ev?.section_or_heading || matchedPassage?.section) ? (
                    <span className="mb-0.5 block font-bold text-[var(--haq-info)]">
                      {ev?.section_or_heading || matchedPassage?.section}
                    </span>
                  ) : null}
                  {excerptText}
                  {(ev?.context_before || ev?.context_after) ? (
                    <details className="mt-1.5 text-[11px] text-[var(--haq-ink-muted)]">
                      <summary className="cursor-pointer font-semibold text-[var(--haq-admin-teal)]">
                        {isHi ? 'आस-पास का संदर्भ देखें' : 'Show surrounding context'}
                      </summary>
                      <div className="mt-1 space-y-1">
                        {ev.context_before ? <p>…{ev.context_before}</p> : null}
                        {ev.context_after ? <p>{ev.context_after}…</p> : null}
                      </div>
                    </details>
                  ) : null}
                </blockquote>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <SourceRefTag
                  sourceId={src.id}
                  label={ev?.original_url || src.official_url}
                  href={safeUrl}
                  verified={statusMeta.tagVerified}
                />
              </div>
            </li>
          );
        })}

        {extraEvidence.map((ev) => {
          const statusMeta = getPlainVerificationMeta({
            sourceId: ev.source_id,
            documentId: ev.document_id,
            verificationStatus: ev.verification_status,
            lastVerifiedAt: ev.retrieval_date,
            isGrounded: Boolean(safeHttpUrl(ev.original_url)),
            isVerified: ev.verification_status === 'official_source_confirmed',
            conflictingDocIds,
            isHi,
          });
          const safeUrl = safeHttpUrl(ev.original_url);

          return (
            <li
              id={`haq-source-${ev.source_id}`}
              key={ev.evidence_id}
              className="min-w-0 space-y-2.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] p-3.5"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-0.5 sm:flex-1">
                  <h3 className="break-words text-base font-bold leading-snug text-[var(--haq-ink)]">
                    {ev.document_title}
                  </h3>
                  <p className="break-words text-xs text-[var(--haq-ink-muted)]">{statusMeta.explanation}</p>
                </div>
                <div className="shrink-0 self-start">
                  <StatusBadge size="sm" tone={statusMeta.tone} label={statusMeta.label} />
                </div>
              </div>
              <p className="text-xs leading-relaxed text-[var(--haq-ink-muted)]">
                {[
                  ev.section_or_heading,
                  ev.page_number ? (isHi ? `पृष्ठ ${ev.page_number}` : `Page ${ev.page_number}`) : null,
                  ev.jurisdiction,
                  ev.publication_date ? `${isHi ? 'प्रकाशन: ' : 'Published: '}${ev.publication_date}` : null,
                  ev.effective_date ? `${isHi ? 'प्रभावी: ' : 'Effective: '}${ev.effective_date}` : null,
                  `${isHi ? 'प्राप्त: ' : 'Retrieved: '}${ev.retrieval_date}`,
                  `v${ev.document_version}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <p className="text-xs text-[var(--haq-ink-muted)]">
                <strong className="text-[var(--haq-ink)]">
                  {isHi ? 'जारीकर्ता प्राधिकारी: ' : 'Issuing authority: '}
                </strong>
                {ev.issuing_authority}
              </p>
              {ev.relevant_passage ? (
                <blockquote className="rounded-[var(--haq-radius-sm)] border-l-2 border-[var(--haq-info)] bg-[var(--haq-surface)] px-3 py-2 text-xs leading-relaxed text-[var(--haq-ink)]">
                  {ev.relevant_passage}
                </blockquote>
              ) : null}
              <SourceRefTag
                sourceId={ev.source_id}
                label={ev.original_url}
                href={safeUrl}
                verified={statusMeta.tagVerified}
              />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
