import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Search, Sparkles } from 'lucide-react';
import { assistSchemes, getLocalizedApiError } from '../api/client';
import { INDIA_JURISDICTIONS } from '../data/jurisdictions';
import type { SchemeAssistResponse, SchemeEligibilityStatus, UILanguage } from '../types';
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  LoadingSkeleton,
  Select,
  StatusBadge,
} from './ui';

interface Props {
  lang: UILanguage;
}

const ELIGIBILITY_LABELS: Record<
  SchemeEligibilityStatus,
  { hi: string; en: string; tone: 'safe' | 'warn' | 'info' | 'neutral' }
> = {
  potentially_eligible: {
    hi: 'संभावित रूप से पात्र (अंतिम पुष्टि विभाग द्वारा)',
    en: 'Potentially eligible (department confirms)',
    tone: 'safe',
  },
  additional_information_required: {
    hi: 'पात्रता जांचने हेतु अतिरिक्त जानकारी आवश्यक',
    en: 'Additional information required',
    tone: 'info',
  },
  not_enough_evidence_to_determine: {
    hi: 'निर्णय हेतु पर्याप्त सत्यापित नियम उपलब्ध नहीं',
    en: 'Not enough evidence to determine',
    tone: 'warn',
  },
  apparently_not_eligible: {
    hi: 'प्रदर्शित शर्तों के अनुसार संभवतः अपात्र',
    en: 'Apparently not eligible',
    tone: 'neutral',
  },
};

const CATEGORY_OPTIONS = [
  { value: '', hi: 'कोई भी श्रेणी / सुनिश्चित नहीं', en: 'Any / Not specified' },
  { value: 'senior_citizen', hi: 'वरिष्ठ नागरिक (60+)', en: 'Senior Citizen' },
  { value: 'widow', hi: 'विधवा / निराश्रित महिला', en: 'Widow' },
  { value: 'student', hi: 'छात्र / शिक्षा', en: 'Student / Scholarship' },
  { value: 'divyang', hi: 'दिव्यांगजन', en: 'Divyang / Person with Disability' },
  { value: 'bpl', hi: 'निम्न आय / BPL परिवार', en: 'Low Income / BPL' },
  { value: 'general', hi: 'सामान्य नागरिक', en: 'General' },
];

export function SchemeDiscoveryView({ lang }: Props) {
  const isHi = lang === 'hi';
  const [query, setQuery] = useState('');
  const [stateName, setStateName] = useState('');
  const [citizenCategory, setCitizenCategory] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SchemeAssistResponse | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  async function runDiscovery(customQuery?: string) {
    const q = (customQuery ?? query).trim();
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const jur = INDIA_JURISDICTIONS.find(
        (j) => j.name_en === stateName || j.code === stateName
      );
      const codes = jur
        ? jur.code === 'IN-CENTRAL'
          ? ['IN-CENTRAL']
          : ['IN-CENTRAL', jur.code]
        : ['IN-CENTRAL', 'IN-UP'];

      const res = await assistSchemes(
        {
          query: q,
          jurisdiction_codes: codes,
          citizen_profile: {
            ...(stateName ? { state: stateName } : {}),
            ...(citizenCategory ? { citizen_category: citizenCategory } : {}),
          },
          language: lang,
          limit: 6,
        },
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;
      setResult(res);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(
        getLocalizedApiError(
          err,
          lang,
          'Could not check schemes right now. Please try again.',
          'सरकारी योजनाओं की जानकारी अभी लोड नहीं हो सकी। कृपया पुनः प्रयास करें।'
        )
      );
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    runDiscovery();
  }

  return (
    <div className="space-y-4">
      <AlertBanner
        tone="info"
        urgent={false}
        title={isHi ? 'योजना खोज और पात्रता सीमाएं' : 'Honest Eligibility Notice'}
      >
        <p>
          {isHi
            ? 'यह टूल केवल सत्यापित सरकारी स्रोतों के आधार पर संभावित योजनाएं दिखाता है — पात्रता या स्वीकृति की गारंटी नहीं देता।'
            : 'Haq shows potentially relevant official schemes based on available verified rules — it never guarantees eligibility or approval.'}
        </p>
      </AlertBanner>

      <Card as="section" padding="md">
        <form onSubmit={handleSubmit} className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--haq-ink)]">
            <Sparkles className="h-5 w-5 shrink-0 text-[var(--haq-accent)]" strokeWidth={1.85} aria-hidden="true" />
            <span>{isHi ? 'अपनी स्थिति बताकर योजनाएं खोजें' : 'Find Potentially Relevant Schemes'}</span>
          </h2>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <FormField
                id="haq-scheme-query"
                label={isHi ? 'आवश्यकता या स्थिति लिखें' : 'Describe your situation or need'}
                hint={
                  isHi
                    ? 'उदाहरण: वृद्धावस्था पेंशन, छात्रवृत्ति, स्वास्थ्य बीमा (आधार/खाता नंबर न लिखें)।'
                    : 'Example: old age pension, post-matric scholarship, health cover (never share Aadhaar or bank numbers).'
                }
              >
                {(a11y) => (
                  <Input
                    {...a11y}
                    type="text"
                    maxLength={500}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      isHi ? 'जैसे: विधवा पेंशन या छात्रवृत्ति सहायता' : 'e.g., pension support or student scholarship'
                    }
                  />
                )}
              </FormField>
            </div>

            <FormField id="haq-scheme-state" label={isHi ? 'राज्य / क्षेत्र (वैकल्पिक)' : 'State / Region (optional)'}>
              {(a11y) => (
                <Select {...a11y} value={stateName} onChange={(e) => setStateName(e.target.value)}>
                  <option value="">{isHi ? 'अनिर्दिष्ट / सभी' : 'Not specified'}</option>
                  {INDIA_JURISDICTIONS.map((j) => (
                    <option key={j.code} value={j.name_en}>
                      {isHi ? j.name_hi : j.name_en}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>

            <FormField id="haq-scheme-category" label={isHi ? 'नागरिक श्रेणी (वैकल्पिक)' : 'General category (optional)'}>
              {(a11y) => (
                <Select
                  {...a11y}
                  value={citizenCategory}
                  onChange={(e) => setCitizenCategory(e.target.value)}
                >
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {isHi ? c.hi : c.en}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>

            <div className="flex items-end">
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={loading}
                leftIcon={<Search className="h-4 w-4" />}
                className="min-h-[44px] w-full sm:w-auto"
              >
                {isHi ? 'योजनाएं खोजें' : 'Check Schemes'}
              </Button>
            </div>
          </div>
        </form>
      </Card>

      {loading && (
        <LoadingSkeleton
          variant="card"
          lines={4}
          label={isHi ? 'सत्यापित योजनाएं खोजी जा रही हैं...' : 'Checking verified scheme criteria...'}
        />
      )}

      {error && <ErrorState title={isHi ? 'योजना खोज त्रुटि' : 'Scheme Lookup Error'} message={error} />}

      {result && !loading && result.schemes.length === 0 && (
        <Card as="section" padding="md" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[var(--haq-ink)]">
              {isHi ? 'सीधे मेल खाने वाली योजना नहीं मिली' : 'No verified scheme matched directly'}
            </h3>
            <StatusBadge
              size="sm"
              tone="warn"
              label={
                isHi
                  ? ELIGIBILITY_LABELS.not_enough_evidence_to_determine.hi
                  : ELIGIBILITY_LABELS.not_enough_evidence_to_determine.en
              }
            />
          </div>
          <EmptyState
            icon={<Search className="h-8 w-8 text-[var(--haq-ink-muted)]" />}
            title={isHi ? 'पात्रता तय करने हेतु पर्याप्त डेटा नहीं' : 'Not enough verified data'}
            description={
              result.notice ||
              (isHi
                ? 'अन्य मुख्य शब्द आज़माएं या myscheme.gov.in पर आधिकारिक सूची देखें।'
                : 'Try broader terms or check myscheme.gov.in directly.')
            }
          />
        </Card>
      )}

      {result && !loading && result.schemes.length > 0 && (
        <div className="space-y-3">
          {result.schemes.map((s) => {
            const eligMeta =
              ELIGIBILITY_LABELS[s.eligibility_assessment.status] ||
              ELIGIBILITY_LABELS.not_enough_evidence_to_determine;
            const safeUrl = /^https?:\/\//i.test(s.official_application_url || '')
              ? s.official_application_url
              : undefined;

            return (
              <Card key={s.scheme_id} as="article" padding="lg" className="space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-base font-bold leading-snug text-[var(--haq-ink)] sm:text-lg">
                      {s.official_scheme_name}
                    </h3>
                    <p className="text-xs font-medium text-[var(--haq-ink-muted)]">
                      {s.issuing_department} · {s.jurisdiction}
                    </p>
                  </div>
                  <StatusBadge
                    size="sm"
                    tone={eligMeta.tone}
                    label={isHi ? eligMeta.hi : eligMeta.en}
                  />
                </div>

                <p className="text-sm font-medium leading-relaxed text-[var(--haq-ink)]">
                  {s.eligibility_assessment.reason}
                </p>

                {s.eligibility_assessment.missing_criteria.length > 0 && (
                  <p className="text-xs text-[var(--haq-warn)] font-semibold">
                    {isHi ? 'स्पष्ट करने योग्य विवरण: ' : 'Missing details to confirm: '}
                    {s.eligibility_assessment.missing_criteria.join(', ')}
                  </p>
                )}

                <p className="text-xs leading-relaxed text-[var(--haq-ink-muted)]">
                  {s.eligibility_criteria}
                </p>

                {s.required_documents.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs font-bold uppercase tracking-wide text-[var(--haq-ink-muted)]">
                      {isHi ? 'आवश्यक संभावित दस्तावेज़' : 'Documents typically required'}
                    </p>
                    <ul className="list-disc pl-5 text-xs leading-relaxed text-[var(--haq-ink)]">
                      {s.required_documents.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--haq-border)] pt-2.5 text-xs">
                  <span className="text-[var(--haq-ink-muted)]">{s.important_dates}</span>
                  {safeUrl && (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-info-border)] bg-[var(--haq-surface-muted)] px-3 py-2 font-bold text-[var(--haq-info)] hover:underline"
                    >
                      <span>{isHi ? 'आधिकारिक आवेदन लिंक' : 'Official Application Link'}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
