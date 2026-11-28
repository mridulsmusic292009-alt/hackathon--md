import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FileText,
  Search,
} from 'lucide-react';
import {
  fetchDomainsRegistry,
  fetchSources,
  getLocalizedApiError,
} from '../api/client';
import type { DomainInfo, LegalSourceDetail, UILanguage } from '../types';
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
  PageHeader,
  Select,
  SourceRefTag,
  StatusBadge,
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
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [docType, setDocType] = useState('');
  const [domain, setDomain] = useState('');
  const [includeUniversal, setIncludeUniversal] = useState(false);
  const [includeHistorical, setIncludeHistorical] = useState(false);
  const [domains, setDomains] = useState<DomainInfo[]>([]);
  const [sources, setSources] = useState<LegalSourceDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const hasDomainsRef = useRef(false);
  hasDomainsRef.current = domains.length > 0;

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
      .then(setSources)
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
            ? 'हक़ के सभी उत्तर नीचे दिए गए सत्यापित भारतीय कानूनों, सरकारी योजनाओं और पोर्टलों से जुड़े हैं। प्रत्येक स्रोत का आधिकारिक संदर्भ और सरल सारांश अलग-अलग दिखाया गया है।'
            : 'Every explanation in Haq links to these curated Indian statutes, government schemes, and official portals, separating official record metadata from plain-language summaries.'
        }
      />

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

          {sources.map((src) => {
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
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="text-base font-bold leading-snug text-[var(--haq-ink)]">
                        {src.title}
                      </h3>
                      <p className="text-xs font-medium text-[var(--haq-ink-muted)]">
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

                    <div className="flex flex-wrap gap-1.5">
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
                  <SourceRefTag
                    sourceId={src.id}
                    label={src.official_url}
                    href={src.official_url}
                    verified={!src.verification_warning}
                  />
                </div>
              </Card>
            );
          })}
        </section>
      )}
    </div>
  );
}
