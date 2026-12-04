import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Globe, MapPin } from 'lucide-react';
import {
  fetchExpansionCoverage,
  fetchExpansionJurisdictions,
  fetchExpansionLanguages,
  getLocalizedApiError,
} from '../api/client';
import type {
  AllIndiaCoverageReport,
  MultilingualSupportReport,
  PaginatedJurisdictionsResponse,
  StateCoverageStatus,
  UILanguage,
} from '../types';
import {
  AlertBanner,
  Button,
  Card,
  ErrorState,
  FormField,
  Input,
  LoadingSkeleton,
  StatusBadge,
} from './ui';

interface Props {
  lang: UILanguage;
}

const COVERAGE_STATUS_UI: Record<
  StateCoverageStatus,
  { hi: string; en: string; tone: 'safe' | 'info' | 'warn' | 'neutral' }
> = {
  verified_for_specified_subjects: {
    hi: 'सत्यापित (निर्धारित विषय)',
    en: 'Verified for specified subjects',
    tone: 'safe',
  },
  partially_covered: {
    hi: 'आंशिक रूप से उपलब्ध',
    en: 'Partially supported',
    tone: 'info',
  },
  awaiting_verification: {
    hi: 'सत्यापन प्रतीक्षित',
    en: 'Awaiting verification',
    tone: 'warn',
  },
  sources_collected: {
    hi: 'स्रोत एकत्रित (जांच शेष)',
    en: 'Sources collected (unverified)',
    tone: 'warn',
  },
  processing: {
    hi: 'समीक्षा जारी',
    en: 'Processing',
    tone: 'info',
  },
  sources_identified: {
    hi: 'केवल आधिकारिक पोर्टल पहचाना गया',
    en: 'Official portal identified',
    tone: 'neutral',
  },
  periodic_review_required: {
    hi: 'नियमित समीक्षा आवश्यक',
    en: 'Periodic review required',
    tone: 'warn',
  },
  not_researched: {
    hi: 'असमर्थित / राज्य नियम अभी शोधित नहीं',
    en: 'Not yet researched',
    tone: 'neutral',
  },
};

export function CoverageView({ lang }: Props) {
  const isHi = lang === 'hi';
  const [coverage, setCoverage] = useState<AllIndiaCoverageReport | null>(null);
  const [langsReport, setLangsReport] = useState<MultilingualSupportReport | null>(null);
  const [jurPageData, setJurPageData] = useState<PaginatedJurisdictionsResponse | null>(null);
  const [page, setPage] = useState(1);
  const [filterText, setFilterText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    Promise.all([
      fetchExpansionCoverage({ signal: controller.signal }),
      fetchExpansionLanguages({ signal: controller.signal }),
      fetchExpansionJurisdictions({ page, page_size: 10, compact: true }, { signal: controller.signal }),
    ])
      .then(([cov, lng, jPage]) => {
        if (controller.signal.aborted) return;
        setCoverage(cov);
        setLangsReport(lng);
        setJurPageData(jPage);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, nonce]);

  if (loading && !coverage) {
    return (
      <LoadingSkeleton
        variant="card"
        lines={5}
        label={isHi ? 'भारत-व्यापी कवरेज और भाषा डेटा लोड हो रहा है...' : 'Loading All-India coverage and language data...'}
      />
    );
  }

  if (error) {
    return (
      <ErrorState
        title={isHi ? 'कवरेज विवरण लोड नहीं हो सका' : 'Could not load coverage details'}
        message={getLocalizedApiError(error, lang)}
        retryLabel={isHi ? 'पुनः प्रयास करें' : 'Retry'}
        onRetry={() => setNonce((n) => n + 1)}
      />
    );
  }

  const trimmedQuery = filterText.trim().toLowerCase();
  const visibleJurisdictions = trimmedQuery
    ? (coverage?.jurisdictions ?? []).filter(
        (j) =>
          j.name_en.toLowerCase().includes(trimmedQuery) ||
          j.jurisdiction_code.toLowerCase().includes(trimmedQuery) ||
          j.supported_subjects.some((s) => s.toLowerCase().includes(trimmedQuery))
      )
    : (jurPageData?.items ?? []).map((item) => item.coverage || {
        jurisdiction_code: item.code,
        name_en: item.name_en,
        level: item.level,
        status: (item.state_verified ? 'verified_for_specified_subjects' : 'sources_identified') as StateCoverageStatus,
        state_verified: item.state_verified,
        verified_sources_count: 0,
        collected_unverified_count: 0,
        directory_contacts_count: 0,
        supported_subjects: [],
        official_portal_url: item.official_portal_url || null,
      });

  return (
    <div className="space-y-4">
      <AlertBanner
        tone="info"
        urgent={false}
        title={
          isHi
            ? 'ईमानदार भारत-व्यापी कवरेज स्थिति (अपूर्ण राज्य स्पष्ट चिह्नित)'
            : 'Honest Coverage Notice (Verified vs Incomplete Areas)'
        }
      >
        <p>
          {isHi
            ? `अभी ${coverage?.total_tracked_jurisdictions ?? 37} ट्रैक किए गए क्षेत्रों में से ${coverage?.verified_jurisdictions_count ?? 0} क्षेत्र (केंद्र सरकार एवं उत्तर प्रदेश) चुनिंदा विषयों के लिए सत्यापित हैं। अन्य राज्यों के राज्य-नियम अभी पूर्णतः सत्यापित नहीं हैं।`
            : `${coverage?.verified_jurisdictions_count ?? 0} of ${coverage?.total_tracked_jurisdictions ?? 37} tracked Indian jurisdictions (Central & Uttar Pradesh) are currently verified for specified subjects. Remaining states rely on verified Central laws and disclose unverified state portals honestly.`}
        </p>
        {coverage?.generated_at && (
          <p className="mt-1 text-xs text-[var(--haq-ink-muted)] tabular-nums">
            {isHi ? `अंतिम अपडेट: ${coverage.generated_at.slice(0, 10)}` : `Last updated: ${coverage.generated_at.slice(0, 10)}`}
          </p>
        )}
      </AlertBanner>

      {/* Geographical Coverage Table / Paginated Cards */}
      <Card as="section" padding="md" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--haq-ink)]">
              <MapPin className="h-5 w-5 shrink-0 text-[var(--haq-info)]" aria-hidden="true" />
              <span>{isHi ? 'राज्य व केंद्र क्षेत्र कवरेज' : 'Geographical Jurisdiction Coverage'}</span>
            </h2>
            <p className="text-xs text-[var(--haq-ink-muted)]">
              {isHi
                ? `सत्यापित: ${coverage?.status_breakdown?.verified_for_specified_subjects ?? 0} · आंशिक: ${coverage?.status_breakdown?.partially_covered ?? 0} · पोर्टल पहचाना गया / शोध शेष: ${(coverage?.status_breakdown?.sources_identified ?? 0) + (coverage?.status_breakdown?.not_researched ?? 0)}`
                : `Verified: ${coverage?.status_breakdown?.verified_for_specified_subjects ?? 0} · Partial: ${coverage?.status_breakdown?.partially_covered ?? 0} · Portal identified / Unresearched: ${(coverage?.status_breakdown?.sources_identified ?? 0) + (coverage?.status_breakdown?.not_researched ?? 0)}`}
            </p>
          </div>
          <div className="w-full sm:w-64">
            <FormField id="haq-cov-search" label={isHi ? 'राज्य या विषय खोजें' : 'Search state or subject'}>
              {(a11y) => (
                <Input
                  {...a11y}
                  type="search"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder={isHi ? 'जैसे: Bihar, Kerala, IN-UP...' : 'e.g., Bihar, Kerala, IN-UP...'}
                />
              )}
            </FormField>
          </div>
        </div>

        <ul className="grid gap-2.5 sm:grid-cols-2">
          {visibleJurisdictions.map((j) => {
            const stMeta = COVERAGE_STATUS_UI[j.status] || COVERAGE_STATUS_UI.not_researched;
            const safeUrl = /^https?:\/\//i.test(j.official_portal_url || '')
              ? j.official_portal_url || undefined
              : undefined;
            return (
              <li
                key={j.jurisdiction_code}
                className="flex flex-col justify-between gap-2 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] p-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-[var(--haq-ink)]">
                      {j.name_en} ({j.jurisdiction_code})
                    </h3>
                    <StatusBadge size="sm" tone={stMeta.tone} label={isHi ? stMeta.hi : stMeta.en} />
                  </div>
                  <p className="text-xs text-[var(--haq-ink-muted)] tabular-nums">
                    {isHi
                      ? `सत्यापित स्रोत: ${j.verified_sources_count} · संपर्क: ${j.directory_contacts_count}`
                      : `Verified sources: ${j.verified_sources_count} · Directory contacts: ${j.directory_contacts_count}`}
                  </p>
                  {j.supported_subjects.length > 0 && (
                    <p className="text-xs text-[var(--haq-ink)] break-words">
                      <strong className="font-semibold">{isHi ? 'सत्यापित विषय: ' : 'Verified subjects: '}</strong>
                      {j.supported_subjects.slice(0, 5).join(', ')}
                    </p>
                  )}
                </div>
                {safeUrl && (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1 self-start text-xs font-bold text-[var(--haq-info)] hover:underline"
                  >
                    <span>{isHi ? 'आधिकारिक पोर्टल' : 'Official Portal'}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                )}
              </li>
            );
          })}
        </ul>

        {!trimmedQuery && jurPageData && jurPageData.total_pages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--haq-border)] pt-3">
            <span className="text-xs font-semibold text-[var(--haq-ink-muted)] tabular-nums">
              {isHi
                ? `पृष्ठ ${jurPageData.page} / ${jurPageData.total_pages} (कुल ${jurPageData.total})`
                : `Page ${jurPageData.page} of ${jurPageData.total_pages} (${jurPageData.total} total)`}
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                leftIcon={<ChevronLeft className="h-4 w-4" />}
                className="min-h-[44px]"
              >
                {isHi ? 'पिछला' : 'Previous'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= jurPageData.total_pages}
                onClick={() => setPage((p) => p + 1)}
                rightIcon={<ChevronRight className="h-4 w-4" />}
                className="min-h-[44px]"
              >
                {isHi ? 'अगला' : 'Next'}
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Supported Languages Coverage */}
      {langsReport && (
        <Card as="section" padding="md" className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--haq-ink)]">
            <Globe className="h-5 w-5 shrink-0 text-[var(--haq-safe)]" aria-hidden="true" />
            <span>
              {isHi
                ? `भाषा समर्थन (${langsReport.full_verified_count} पूर्ण सत्यापित · ${langsReport.retrieval_assisted_count} क्वेरी-सहायता)`
                : `Language Coverage (${langsReport.full_verified_count} full verified · ${langsReport.retrieval_assisted_count} query-assisted)`}
            </span>
          </h2>
          <p className="text-xs leading-relaxed text-[var(--haq-ink-muted)]">{langsReport.honest_note}</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {langsReport.languages.map((lng) => (
              <li
                key={lng.code}
                className="flex items-center justify-between gap-2 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] px-3 py-2.5 text-xs"
              >
                <div>
                  <span className="font-bold text-[var(--haq-ink)]">{lng.name}</span>{' '}
                  <span className="text-[var(--haq-ink-muted)]">({lng.script})</span>
                </div>
                <StatusBadge
                  size="sm"
                  tone={lng.support_tier === 'full_verified' ? 'safe' : 'info'}
                  label={
                    lng.support_tier === 'full_verified'
                      ? isHi
                        ? 'पूर्ण सत्यापित UI'
                        : 'Full verified'
                      : isHi
                        ? 'क्वेरी-सहायता खोज'
                        : 'Query-assisted'
                  }
                />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
