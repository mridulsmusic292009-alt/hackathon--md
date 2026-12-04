import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  FileText,
  Search,
} from 'lucide-react';
import {
  fetchDomainsRegistry,
  fetchSources,
  getLocalizedApiError,
  searchRetrievalEvidence,
} from '../api/client';
import type {
  DomainInfo,
  LegalSourceDetail,
  StructuredEvidence,
  UILanguage,
} from '../types';
import { CoverageView } from './CoverageView';
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  InfoPanel,
  Input,
  LoadingSkeleton,
  Modal,
  PageHeader,
  Select,
  SourceRefTag,
  StatusBadge,
  Tabs,
} from './ui';
import type { SemanticTone } from './ui';

interface Props {
  lang: UILanguage;
}

const DOC_CATEGORIES = [
  { id: '', hi: 'सभी प्रकार', en: 'All Types' },
  { id: 'legislation', hi: 'कानून / अधिनियम', en: 'Legislation / Acts' },
  { id: 'scheme', hi: 'सरकारी योजना', en: 'Schemes' },
  { id: 'portal', hi: 'आधिकारिक पोर्टल', en: 'Official Portals' },
  { id: 'notification', hi: 'आदेश / सूचना', en: 'Notifications' },
];

const SOURCE_CATEGORY_LABELS: Record<string, { hi: string; en: string }> = {
  legislation: { hi: 'कानून / अधिनियम', en: 'Legislation' },
  scheme: { hi: 'सरकारी योजना', en: 'Scheme' },
  portal: { hi: 'आधिकारिक पोर्टल', en: 'Official Portal' },
  notification: { hi: 'आदेश / सूचना', en: 'Notification' },
};

const AMENDMENT_STATUS_META: Record<
  string,
  { hi: string; en: string; tone: SemanticTone }
> = {
  in_force: { hi: 'प्रभावी (लागू)', en: 'In force', tone: 'safe' },
  amended: { hi: 'संशोधित', en: 'Amended', tone: 'warn' },
  repealed: { hi: 'निरस्त', en: 'Repealed', tone: 'danger' },
  superseded: { hi: 'अधिक्रमित', en: 'Superseded', tone: 'danger' },
};

function getJurisdictionLabel(code: string, isHi: boolean): string {
  if (code === 'IN-CENTRAL') {
    return isHi ? 'केंद्र सरकार (IN-CENTRAL)' : 'Central Government (IN-CENTRAL)';
  }
  if (code === 'IN-UP') {
    return isHi ? 'उत्तर प्रदेश (IN-UP)' : 'Uttar Pradesh (IN-UP)';
  }
  if (code === 'IN-UP-LKO') {
    return isHi ? 'लखनऊ, उत्तर प्रदेश (IN-UP-LKO)' : 'Lucknow, UP (IN-UP-LKO)';
  }
  return code.startsWith('IN-') ? `${isHi ? 'भारत क्षेत्र' : 'India'} (${code})` : code;
}

function computeDaysSince(dateIso?: string | null): number | null {
  if (!dateIso) return null;
  const parsed = Date.parse(dateIso);
  if (Number.isNaN(parsed)) return null;
  return Math.floor((Date.now() - parsed) / (1000 * 60 * 60 * 24));
}

function getWarningReasons(src: LegalSourceDetail, isHi: boolean): string[] {
  const reasons: string[] = [];
  const days =
    typeof src.days_since_verified === 'number'
      ? src.days_since_verified
      : computeDaysSince(src.last_verified_at);

  if (days !== null && days > 180) {
    reasons.push(
      isHi
        ? `इस स्रोत की अंतिम जांच ${days} दिन पहले (${src.last_verified_at}) हुई थी (180 दिन से अधिक पुरानी)।`
        : `Last verified ${days} days ago (${src.last_verified_at}) — older than 180 days.`
    );
  }

  if (src.amendment_status === 'repealed') {
    reasons.push(
      isHi
        ? 'यह प्रावधान निरस्त (repealed) के रूप में चिह्नित है — कृपया वर्तमान लागू कानून की पुष्टि करें।'
        : 'Marked as repealed — verify the current replacement statute before relying on this record.'
    );
  } else if (src.amendment_status === 'superseded') {
    reasons.push(
      isHi
        ? 'यह प्रावधान नए नियम/अधिनियम द्वारा अधिक्रमित (superseded) है।'
        : 'Marked as superseded by a newer law or notification.'
    );
  } else if (src.amendment_status === 'amended') {
    reasons.push(
      isHi
        ? 'यह अधिनियम या आदेश संशोधित (amended) है — आधिकारिक पोर्टल पर नवीनतम संशोधन देखें।'
        : 'This record is marked as amended — check the official portal for latest amendments.'
    );
  }

  if (src.review_status && src.review_status !== 'verified') {
    reasons.push(
      isHi
        ? `समीक्षा स्थिति "${src.review_status}" है — आधिकारिक गज़ट/पोर्टल से पुष्टि आवश्यक है।`
        : `Review status is "${src.review_status}" — confirm directly against the official portal.`
    );
  }

  if (src.verification_warning && reasons.length === 0) {
    reasons.push(
      isHi
        ? 'इस रिकॉर्ड के लिए पुनः सत्यापन की सलाह दी गई है — कृपया आधिकारिक पोर्टल पर नवीनतम स्थिति जांचें।'
        : 'Flagged for verification review — please confirm the latest text on the official portal.'
    );
  }

  return reasons;
}

export function SourcesView({ lang }: Props) {
  const isHi = lang === 'hi';
  const [subTab, setSubTab] = useState<'sources' | 'coverage'>('sources');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [docType, setDocType] = useState('');
  const [domain, setDomain] = useState('');
  const [includeUniversal, setIncludeUniversal] = useState(false);
  const [includeHistorical, setIncludeHistorical] = useState(false);
  const [domains, setDomains] = useState<DomainInfo[]>([]);
  const [sources, setSources] = useState<LegalSourceDetail[]>([]);
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [detailSource, setDetailSource] = useState<LegalSourceDetail | null>(null);
  const [detailPassages, setDetailPassages] = useState<StructuredEvidence[]>([]);
  const [passagesLoading, setPassagesLoading] = useState(false);
  const [passagesError, setPassagesError] = useState<unknown>(null);
  const hasDomainsRef = useRef(false);
  hasDomainsRef.current = domains.length > 0;

  async function handleInspectSource(src: LegalSourceDetail) {
    setDetailSource(src);
    setDetailPassages([]);
    setPassagesError(null);
    setPassagesLoading(true);
    try {
      const res = await searchRetrievalEvidence({
        query: `${src.title} ${src.section_ref || ''}`.trim().slice(0, 200),
        filters: {
          jurisdiction_codes: [src.jurisdiction_code],
          include_historical: true,
          include_unverified: true,
          strict_jurisdiction: false,
        },
        page_size: 4,
      });
      const matched = res.evidence.filter((e) => e.source_id === src.id);
      setDetailPassages(matched.length > 0 ? matched : res.evidence.slice(0, 3));
    } catch (err) {
      setPassagesError(err);
    } finally {
      setPassagesLoading(false);
    }
  }

  useEffect(() => {
    if (hasDomainsRef.current) return;
    const controller = new AbortController();
    fetchDomainsRegistry(controller.signal).then((list) => {
      if (!controller.signal.aborted && list.length > 0) {
        setDomains(list);
      }
    });
    return () => controller.abort();
  }, [reloadNonce]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  // Fetch filtered sources without refetching on UI language toggle
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetchSources(
      {
        q: debouncedQuery || undefined,
        jurisdiction: jurisdiction || undefined,
        doc_type: docType || undefined,
        domain: domain || undefined,
        include_universal: includeUniversal || undefined,
        include_historical: includeHistorical || undefined,
      },
      { signal: controller.signal }
    )
      .then((list) => {
        setSources(list);
        setPage(1);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [debouncedQuery, jurisdiction, docType, domain, includeUniversal, includeHistorical, reloadNonce]);

  function handleResetFilters() {
    setQuery('');
    setDebouncedQuery('');
    setJurisdiction('');
    setDocType('');
    setDomain('');
    setIncludeUniversal(false);
    setIncludeHistorical(false);
  }

  const PAGE_SIZE = 12;
  const orderedSources = includeHistorical
    ? [...sources].sort(
        (a, b) =>
          Number(b.amendment_status === 'superseded' || b.amendment_status === 'repealed') -
          Number(a.amendment_status === 'superseded' || a.amendment_status === 'repealed')
      )
    : sources;
  const totalPages = Math.max(1, Math.ceil(orderedSources.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleSources = showAll
    ? orderedSources
    : orderedSources.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <PageHeader
        title={
          isHi
            ? 'आधिकारिक स्रोत व सत्यापन रजिस्ट्री'
            : 'Official Sources & Verification Registry'
        }
        subtitle={
          isHi
            ? 'हक़ के सभी उत्तर नीचे दिए गए सत्यापित भारतीय कानूनों, सरकारी योजनाओं और पोर्टलों से जुड़े हैं। प्रत्येक स्रोत का आधिकारिक संदर्भ, भारत-व्यापी कवरेज और भाषा समर्थन अलग-अलग दिखाया गया है।'
            : 'Every explanation in Haq links to curated Indian statutes, government schemes, and official portals, plus transparent state and language coverage.'
        }
      />

      <Tabs<'sources' | 'coverage'>
        ariaLabel={isHi ? 'स्रोत और कवरेज' : 'Sources and coverage'}
        value={subTab}
        onChange={setSubTab}
        items={[
          { id: 'sources', label: isHi ? 'आधिकारिक स्रोत सूची' : 'Official Sources' },
          { id: 'coverage', label: isHi ? 'कवरेज और भाषाएं (Coverage)' : 'Coverage & Languages' },
        ]}
      />

      {subTab === 'coverage' ? (
        <CoverageView lang={lang} />
      ) : (
        <>

      {/* Search & Filter Card */}
      <Card as="section" padding="md" className="space-y-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-[var(--haq-ink)]">
          <BookOpen
            className="h-5 w-5 shrink-0 text-[var(--haq-safe)]"
            strokeWidth={1.85}
            aria-hidden="true"
          />
          <span>{isHi ? 'स्रोत खोजें और फ़िल्टर करें' : 'Search & Filter Official Sources'}</span>
        </h2>

        <FormField
          id="src-search"
          label={
            isHi
              ? 'कानून, धारा, योजना या पोर्टल खोजें'
              : 'Search statute, section, scheme, or portal'
          }
        >
          {(a11yProps) => (
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[var(--haq-ink-muted)]"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              <Input
                {...a11yProps}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  isHi
                    ? 'जैसे RTI, BNSS, PWDVA, पेंशन...'
                    : 'e.g., RTI, BNSS, PWDVA, Pension...'
                }
                className="pl-9"
              />
            </div>
          )}
        </FormField>

        <div className="grid gap-3 sm:grid-cols-3">
          <FormField id="src-doc-type" label={isHi ? 'स्रोत प्रकार' : 'Source type'}>
            {(a11yProps) => (
              <Select
                {...a11yProps}
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
              >
                {DOC_CATEGORIES.map((dc) => (
                  <option key={dc.id || 'all'} value={dc.id}>
                    {isHi ? dc.hi : dc.en}
                  </option>
                ))}
              </Select>
            )}
          </FormField>

          <FormField id="src-jurisdiction" label={isHi ? 'क्षेत्राधिकार' : 'Jurisdiction'}>
            {(a11yProps) => (
              <Select
                {...a11yProps}
                value={jurisdiction}
                onChange={(e) => setJurisdiction(e.target.value)}
              >
                <option value="">
                  {isHi ? 'सभी क्षेत्र (केंद्र + राज्य)' : 'All Jurisdictions'}
                </option>
                <option value="central">
                  {isHi ? 'केंद्र सरकार (IN-CENTRAL)' : 'Central Government (IN-CENTRAL)'}
                </option>
                <option value="uttar_pradesh">
                  {isHi ? 'उत्तर प्रदेश (IN-UP / लखनऊ)' : 'Uttar Pradesh (IN-UP / Lucknow)'}
                </option>
              </Select>
            )}
          </FormField>

          <FormField id="src-domain" label={isHi ? 'विषय क्षेत्र' : 'Domain'}>
            {(a11yProps) => (
              <Select
                {...a11yProps}
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
              >
                <option value="">{isHi ? 'सभी विषय' : 'All Domains'}</option>
                {domains.map((d) => (
                  <option key={d.id} value={d.id}>
                    {isHi ? d.label_hi : d.label_en}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label={isHi ? 'अतिरिक्त स्रोत संग्रह' : 'Extended source collections'}>
          <Button
            variant={includeUniversal ? 'primary' : 'secondary'}
            size="sm"
            aria-pressed={includeUniversal}
            className="min-h-[44px] min-w-[44px]"
            onClick={() => setIncludeUniversal((v) => !v)}
          >
            {isHi ? 'सभी विषय स्रोत शामिल करें (Universal)' : 'Include Universal Sources (All Subjects)'}
          </Button>
          <Button
            variant={includeHistorical ? 'primary' : 'secondary'}
            size="sm"
            aria-pressed={includeHistorical}
            className="min-h-[44px] min-w-[44px]"
            onClick={() => setIncludeHistorical((v) => !v)}
          >
            {isHi ? 'ऐतिहासिक कानून दिखाएं (IPC / CrPC / IEA)' : 'Include Historical Laws (IPC / CrPC / IEA)'}
          </Button>
        </div>
      </Card>

      {/* Results Area */}
      {error !== null ? (
        <ErrorState
          title={isHi ? 'आधिकारिक स्रोत लोड नहीं हो सके' : 'Could not load official sources'}
          message={getLocalizedApiError(error, lang)}
          retryLabel={isHi ? 'पुनः प्रयास करें' : 'Retry'}
          onRetry={() => setReloadNonce((n) => n + 1)}
        />
      ) : loading ? (
        <LoadingSkeleton
          variant="card"
          lines={4}
          label={isHi ? 'सत्यापित स्रोत लोड हो रहे हैं...' : 'Loading verified sources...'}
        />
      ) : sources.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" strokeWidth={1.85} aria-hidden="true" />}
          title={isHi ? 'कोई मेल खाने वाला स्रोत नहीं मिला (0)' : 'No matching sources found (0)'}
          description={
            isHi
              ? 'इस खोज या फ़िल्टर के लिए कोई आधिकारिक स्रोत नहीं मिला। कृपया फ़िल्टर हटाकर फिर से देखें।'
              : 'No curated official source matched your current search or filters. Reset filters to view all sources.'
          }
          action={
            <Button variant="primary" size="md" onClick={handleResetFilters}>
              {isHi ? 'फ़िल्टर हटाएं' : 'Reset Filters'}
            </Button>
          }
        />
      ) : (
        <section className="space-y-3" aria-label={isHi ? 'स्रोत सूची' : 'Official sources list'}>
          <h2 className="px-1 text-base font-bold text-[var(--haq-ink)] tabular-nums">
            {isHi ? `कुल ${sources.length} स्रोत मिले` : `${sources.length} curated source(s)`}
          </h2>

          {visibleSources.map((src) => {
            const categoryMeta = SOURCE_CATEGORY_LABELS[src.source_category] || {
              hi: src.source_category,
              en: src.source_category,
            };
            const amendKey = src.amendment_status || 'in_force';
            const amendMeta = AMENDMENT_STATUS_META[amendKey] || {
              hi: amendKey,
              en: amendKey,
              tone: 'neutral' as SemanticTone,
            };
            const warningReasons = getWarningReasons(src, isHi);

            return (
              <Card key={src.id} as="article" padding="md" className="min-w-0 space-y-3.5">
                {/* Official Record Header & Metadata */}
                <div className="space-y-2.5 border-b border-[var(--haq-border)] pb-3">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1 sm:flex-1">
                      <h3 className="break-words text-base font-bold leading-snug text-[var(--haq-ink)]">
                        {src.title}
                      </h3>
                      <p className="break-words text-xs font-medium text-[var(--haq-ink-muted)]">
                        {[
                          src.act_or_notification_no,
                          src.section_ref,
                          src.issuing_authority,
                          getJurisdictionLabel(src.jurisdiction_code, isHi),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5 sm:max-w-[45%] sm:shrink-0 sm:justify-end">
                      <StatusBadge
                        tone={src.verification_warning ? 'warn' : 'safe'}
                        icon={
                          src.verification_warning ? (
                            <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
                          )
                        }
                        label={
                          src.verification_warning
                            ? isHi
                              ? `समीक्षा आवश्यक: ${src.last_verified_at}`
                              : `Needs Review: ${src.last_verified_at}`
                            : isHi
                              ? `सत्यापित: ${src.last_verified_at}`
                              : `Verified: ${src.last_verified_at}`
                        }
                      />
                      <StatusBadge
                        tone="neutral"
                        label={isHi ? categoryMeta.hi : categoryMeta.en}
                      />
                      <StatusBadge
                        tone={amendMeta.tone}
                        label={isHi ? amendMeta.hi : amendMeta.en}
                      />
                    </div>
                  </div>

                  {warningReasons.length > 0 && (
                    <AlertBanner
                      tone="warn"
                      urgent={false}
                      title={
                        isHi
                          ? 'सत्यापन / संशोधन चेतावनी'
                          : 'Verification / Amendment Notice'
                      }
                    >
                      <ul className="list-disc space-y-1 pl-4 text-xs">
                        {warningReasons.map((reason) => (
                          <li key={reason}>{reason}</li>
                        ))}
                      </ul>
                    </AlertBanner>
                  )}
                </div>

                {/* Haq Plain-Language Summary (Distinct from Official Record Metadata) */}
                <InfoPanel
                  tone="neutral"
                  headingLevel="h3"
                  icon={<FileText className="h-4 w-4 text-[var(--haq-ink-muted)]" strokeWidth={1.85} aria-hidden="true" />}
                  title={
                    isHi
                      ? 'हक़ सरल भाषा सारांश (जन-सहायता व्याख्या)'
                      : 'Haq Plain-Language Summary'
                  }
                >
                  <p className="max-w-[var(--haq-measure-prose)] text-sm leading-relaxed text-[var(--haq-ink)]">
                    {isHi ? src.content_hi_plain : src.content_en}
                  </p>
                </InfoPanel>

                {/* Official Record Footer & Clickable Portal Citation */}
                <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
                  <p className="break-words text-xs font-medium text-[var(--haq-ink-subtle)] tabular-nums">
                    {isHi
                      ? `स्रोत आईडी: ${src.id} · प्रभावी तिथि: ${src.effective_date} · स्थिति: ${amendMeta.hi}`
                      : `Record ID: ${src.id} · Effective: ${src.effective_date} · Status: ${amendMeta.en}`}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Eye className="h-4 w-4" strokeWidth={1.85} />}
                      onClick={() => handleInspectSource(src)}
                    >
                      {isHi ? 'विवरण व अंश देखें' : 'Inspect Details'}
                    </Button>
                    <SourceRefTag
                      sourceId={src.id}
                      label={src.official_url}
                      href={src.official_url}
                      verified={!src.verification_warning}
                    />
                  </div>
                </div>
              </Card>
            );
          })}

          {sources.length > PAGE_SIZE && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface)] p-3">
              <span className="text-xs font-semibold text-[var(--haq-ink-muted)] tabular-nums">
                {showAll
                  ? isHi
                    ? `सभी ${sources.length} स्रोत दिख रहे हैं`
                    : `Showing all ${sources.length} sources`
                  : isHi
                    ? `पृष्ठ ${safePage} / ${totalPages}`
                    : `Page ${safePage} of ${totalPages}`}
              </span>
              <div className="flex flex-wrap gap-2">
                {!showAll && (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      leftIcon={<ChevronLeft className="h-4 w-4" />}
                      className="min-h-[44px]"
                    >
                      {isHi ? 'पिछला' : 'Previous'}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      rightIcon={<ChevronRight className="h-4 w-4" />}
                      className="min-h-[44px]"
                    >
                      {isHi ? 'अगला' : 'Next'}
                    </Button>
                  </>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowAll((v) => !v)}
                  className="min-h-[44px]"
                >
                  {showAll
                    ? isHi
                      ? 'पृष्ठानुसार देखें (12)'
                      : 'Paginate (12/page)'
                    : isHi
                      ? 'सभी एक साथ देखें'
                      : 'Show all'}
                </Button>
              </div>
            </div>
          )}
        </section>
      )}
        </>
      )}

      {/* Source & Passage Details Modal (Phase 7) */}
      <Modal
        open={Boolean(detailSource)}
        onClose={() => setDetailSource(null)}
        title={detailSource ? detailSource.title : isHi ? 'स्रोत विवरण' : 'Source Details'}
        subtitle={
          detailSource
            ? `${detailSource.id} · ${getJurisdictionLabel(detailSource.jurisdiction_code, isHi)}`
            : ''
        }
        closeLabel={isHi ? 'स्रोत विवरण बंद करें' : 'Close source details'}
        size="xl"
        footer={
          detailSource ? (
            <>
              <Button variant="secondary" onClick={() => setDetailSource(null)}>
                {isHi ? 'बंद करें' : 'Close'}
              </Button>
              <a
                href={detailSource.official_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-primary)] bg-[var(--haq-primary)] px-4 py-2 text-sm font-bold text-[var(--haq-primary-ink)] hover:bg-[var(--haq-primary-hover)]"
              >
                <span>{isHi ? 'मूल दस्तावेज़ खोलें' : 'Open Original Source'}</span>
                <ExternalLink className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
              </a>
            </>
          ) : null
        }
      >
        {detailSource ? (
          <div className="space-y-4">
            <dl className="grid gap-3 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-bg)] p-3.5 text-xs sm:grid-cols-2">
              <div>
                <dt className="font-bold text-[var(--haq-ink-muted)]">
                  {isHi ? 'जारीकर्ता प्राधिकारी' : 'Issuing Authority'}
                </dt>
                <dd className="mt-0.5 font-semibold text-[var(--haq-ink)]">
                  {detailSource.issuing_authority}
                </dd>
              </div>
              <div>
                <dt className="font-bold text-[var(--haq-ink-muted)]">
                  {isHi ? 'धारा / संदर्भ / क्रमांक' : 'Section / Reference / Act No.'}
                </dt>
                <dd className="mt-0.5 font-semibold text-[var(--haq-ink)]">
                  {[detailSource.act_or_notification_no, detailSource.section_ref]
                    .filter(Boolean)
                    .join(' · ') || '—'}
                </dd>
              </div>
              <div>
                <dt className="font-bold text-[var(--haq-ink-muted)]">
                  {isHi ? 'प्रभावी तिथि / अंतिम जांच' : 'Effective Date / Last Verified'}
                </dt>
                <dd className="mt-0.5 font-semibold text-[var(--haq-ink)]">
                  {detailSource.effective_date} / {detailSource.last_verified_at}
                </dd>
              </div>
              <div>
                <dt className="font-bold text-[var(--haq-ink-muted)]">
                  {isHi ? 'समीक्षा व संशोधन स्थिति' : 'Review & Amendment Status'}
                </dt>
                <dd className="mt-0.5 font-semibold text-[var(--haq-ink)]">
                  {detailSource.review_status} · {detailSource.amendment_status}
                </dd>
              </div>
            </dl>

            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-[var(--haq-ink)]">
                {isHi ? 'सरल भाषा व्याख्या' : 'Plain-Language Summary'}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--haq-ink)]">
                {isHi ? detailSource.content_hi_plain : detailSource.content_en}
              </p>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[var(--haq-ink)]">
                {isHi ? 'इंडेक्स किए गए प्रासंगिक अंश (Passages)' : 'Indexed Supporting Passages'}
              </h3>
              {passagesLoading ? (
                <LoadingSkeleton
                  lines={2}
                  label={isHi ? 'दस्तावेज़ अंश खोजे जा रहे हैं...' : 'Loading relevant document passages...'}
                />
              ) : passagesError !== null ? (
                <ErrorState
                  title={isHi ? 'अंश लोड नहीं हो सके' : 'Could not load document passages'}
                  message={getLocalizedApiError(passagesError, lang)}
                  onRetry={() => handleInspectSource(detailSource)}
                />
              ) : detailPassages.length === 0 ? (
                <p className="text-xs text-[var(--haq-ink-muted)]">
                  {isHi
                    ? 'इस स्रोत के लिए अलग इंडेक्स अंश उपलब्ध नहीं हैं — ऊपर मूल आधिकारिक लिंक देखें।'
                    : 'No separate excerpt passages indexed for this record — open the original official source link below.'}
                </p>
              ) : (
                <ul className="space-y-2">
                  {detailPassages.map((ev) => (
                    <li
                      key={ev.evidence_id}
                      className="space-y-1 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] p-3 text-xs"
                    >
                      <div className="font-bold text-[var(--haq-ink)]">
                        {ev.document_title}
                        {ev.section_or_heading ? ` — ${ev.section_or_heading}` : ''}
                        {ev.page_number ? ` (${isHi ? 'पृष्ठ' : 'Page'} ${ev.page_number})` : ''}
                      </div>
                      <p className="leading-relaxed text-[var(--haq-ink)]">{ev.relevant_passage}</p>
                      <div className="text-[11px] text-[var(--haq-ink-muted)]">
                        {[
                          ev.publication_date ? `${isHi ? 'प्रकाशन' : 'Published'}: ${ev.publication_date}` : null,
                          ev.effective_date ? `${isHi ? 'प्रभावी' : 'Effective'}: ${ev.effective_date}` : null,
                          `${isHi ? 'संस्करण' : 'Version'}: v${ev.document_version}`,
                          ev.verification_status,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
