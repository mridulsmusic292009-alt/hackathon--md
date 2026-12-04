import { useEffect, useRef, useState } from 'react';
import {
  Clock,
  ExternalLink,
  Filter,
  PhoneCall,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  fetchActionCentreAuthorities,
  fetchDirectory,
  fetchDomainsRegistry,
  getLocalizedApiError,
} from '../api/client';
import { getRecentDirectoryIds, recordRecentDirectoryId } from '../storage/casesStore';
import { loadUIPrefs } from '../storage/prefsStore';
import type { DirectoryContact, DomainInfo, UILanguage } from '../types';
import { SchemeDiscoveryView } from './SchemeDiscoveryView';
import {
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
  StatusBadge,
  Tabs,
} from './ui';

interface Props {
  lang: UILanguage;
}

type DirectoryScope = 'uttar_pradesh' | 'central';

const CATEGORIES = [
  { value: '', hi: 'सभी श्रेणियाँ', en: 'All Categories' },
  { value: 'emergency', hi: 'आपातकाल', en: 'Emergency' },
  { value: 'women_support', hi: 'महिला सुरक्षा', en: 'Women' },
  { value: 'child_support', hi: 'बाल सुरक्षा', en: 'Child' },
  { value: 'elder_support', hi: 'वरिष्ठ नागरिक', en: 'Elderly' },
  { value: 'cybercrime', hi: 'साइबर ठगी', en: 'Cyber' },
  { value: 'legal_aid', hi: 'कानूनी मदद', en: 'Legal Aid' },
  { value: 'grievance', hi: 'शिकायत / राशन', en: 'Grievance' },
  { value: 'pension', hi: 'पेंशन', en: 'Pension' },
  { value: 'consumer', hi: 'उपभोक्ता', en: 'Consumer' },
  { value: 'finance', hi: 'बैंक / बीमा', en: 'Finance' },
  { value: 'labour', hi: 'श्रम', en: 'Labour' },
  { value: 'certificates', hi: 'प्रमाण पत्र / आधार', en: 'Certificates' },
  { value: 'land', hi: 'ज़मीन', en: 'Land' },
  { value: 'education', hi: 'शिक्षा', en: 'Education' },
  { value: 'utilities', hi: 'बिजली (1912)', en: 'Electricity' },
  { value: 'health', hi: 'स्वास्थ्य', en: 'Health' },
];

const SERVICE_TYPE_LABELS: Record<string, { hi: string; en: string }> = {
  helpline: { hi: 'हेल्पलाइन', en: 'Helpline' },
  portal: { hi: 'आधिकारिक पोर्टल', en: 'Portal' },
  office: { hi: 'कार्यालय', en: 'Office' },
  info: { hi: 'सूचना सेवा', en: 'Info' },
};

const LEVEL_LABELS: Record<string, { hi: string; en: string }> = {
  national: { hi: 'केंद्रीय / राष्ट्रीय', en: 'Central' },
  state: { hi: 'राज्य (UP)', en: 'State (UP)' },
  district: { hi: 'जिला (लखनऊ)', en: 'District (Lucknow)' },
};

function getInitialScope(): DirectoryScope {
  const choice = loadUIPrefs().locationChoice;
  return choice === 'central' || choice === 'other_state' ? 'central' : 'uttar_pradesh';
}

function filterCachedDirectory(
  allContacts: DirectoryContact[],
  opts: {
    q: string;
    category: string;
    level: string;
    domain: string;
    state: DirectoryScope;
  }
): DirectoryContact[] {
  const allowed =
    opts.state === 'central'
      ? new Set(['IN-CENTRAL'])
      : new Set(['IN-CENTRAL', 'IN-UP', 'IN-UP-LKO']);
  const q = opts.q.trim().toLowerCase();

  return allContacts.filter((item) => {
    if (!allowed.has(item.jurisdiction_code)) return false;
    if (opts.level && item.level !== opts.level) return false;
    if (opts.category && item.category !== opts.category) return false;
    if (opts.domain && !(item.domains || []).includes(opts.domain)) return false;
    if (q) {
      const hay = [
        item.service_name_en,
        item.service_name_hi,
        item.description_en,
        item.description_hi,
        item.category,
        item.phone_number,
        item.address_or_access,
        item.official_source_url,
        item.source_name,
        item.jurisdiction_code,
        ...(item.domains || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function DirectoryView({ lang }: Props) {
  const isHi = lang === 'hi';
  const [subTab, setSubTab] = useState<'authorities' | 'schemes'>('authorities');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [category, setCategory] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [domainFilter, setDomainFilter] = useState('');
  const [stateScope, setStateScope] = useState<DirectoryScope>(() => getInitialScope());
  const [coverageNote, setCoverageNote] = useState<string | null>(null);
  const [domains, setDomains] = useState<DomainInfo[]>([]);
  const [contacts, setContacts] = useState<DirectoryContact[]>([]);
  const [allCache, setAllCache] = useState<DirectoryContact[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>(() => getRecentDirectoryIds());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const hasCacheRef = useRef(false);
  const hasDomainsRef = useRef(false);
  const forceLoadingRef = useRef(false);
  hasCacheRef.current = allCache.length > 0;
  hasDomainsRef.current = domains.length > 0;

  // Load domain registry & full verified cache for emergency/recent strips (and retry on reloadNonce)
  useEffect(() => {
    const controller = new AbortController();
    if (!hasDomainsRef.current) {
      fetchDomainsRegistry(controller.signal).then((list) => {
        if (!controller.signal.aborted && list.length > 0) {
          setDomains(list);
        }
      });
    }
    if (!hasCacheRef.current) {
      fetchDirectory({ state: 'uttar_pradesh' }, { signal: controller.signal })
        .then((list) => {
          if (controller.signal.aborted) return;
          hasCacheRef.current = list.length > 0;
          setAllCache(list);
        })
        .catch(() => {
          // Primary query handles connection/error reporting
        });
    }
    return () => controller.abort();
  }, [reloadNonce]);

  // Debounce server query by 250ms to prevent rapid-typing request aborts
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  // Apply immediate optimistic filtering from verified cache when already loaded
  useEffect(() => {
    if (allCache.length === 0) return;
    setContacts(
      filterCachedDirectory(allCache, {
        q: query,
        category,
        level: levelFilter,
        domain: domainFilter,
        state: stateScope,
      })
    );
  }, [allCache, query, category, levelFilter, domainFilter, stateScope]);

  // Fetch filtered directory from backend without refetching on UI language switch
  useEffect(() => {
    const controller = new AbortController();
    if (!hasCacheRef.current || forceLoadingRef.current) {
      setLoading(true);
      forceLoadingRef.current = false;
    }
    setError(null);
    fetchDirectory(
      {
        q: debouncedQuery,
        category,
        level: levelFilter || undefined,
        domain: domainFilter || undefined,
        state: stateScope,
      },
      { signal: controller.signal }
    )
      .then((list) => {
        setContacts(list);
        if (
          !hasCacheRef.current &&
          stateScope === 'uttar_pradesh' &&
          !debouncedQuery &&
          !category &&
          !levelFilter &&
          !domainFilter
        ) {
          setAllCache(list);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [debouncedQuery, category, levelFilter, domainFilter, stateScope, reloadNonce]);

  // Enrich coverage notice from Part 5A /action-centre/authorities metadata
  useEffect(() => {
    const controller = new AbortController();
    fetchActionCentreAuthorities({ state: stateScope, language: lang }, { signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted && res?.coverage_note) {
          setCoverageNote(res.coverage_note);
        }
      })
      .catch(() => {
        // Fallback copy handled cleanly in InfoPanel
      });
    return () => controller.abort();
  }, [stateScope, lang]);

  const keyHelplines = allCache.filter(
    (c) => c.is_emergency || c.phone_number === '14567' || c.phone_number === '15100'
  );
  const has112 = keyHelplines.some((c) => c.phone_number === '112');

  const recentContacts = recentIds
    .map((id) => allCache.find((c) => c.id === id))
    .filter((x): x is DirectoryContact => Boolean(x));

  function handleMarkViewed(id: string) {
    setRecentIds(recordRecentDirectoryId(id));
  }

  function handleResetFilters() {
    setQuery('');
    setDebouncedQuery('');
    setCategory('');
    setLevelFilter('');
    setDomainFilter('');
    setStateScope('uttar_pradesh');
  }

  function handleSelectRecent(rc: DirectoryContact) {
    const nextQ = isHi ? rc.service_name_hi : rc.service_name_en;
    setCategory('');
    setLevelFilter('');
    setDomainFilter('');
    setStateScope('uttar_pradesh');
    setQuery(nextQ);
    setDebouncedQuery(nextQ);
  }

  function getLevelLabel(c: DirectoryContact): string {
    if (c.level && LEVEL_LABELS[c.level]) {
      return isHi ? LEVEL_LABELS[c.level].hi : LEVEL_LABELS[c.level].en;
    }
    if (c.jurisdiction_code === 'IN-CENTRAL') {
      return isHi ? 'केंद्रीय / राष्ट्रीय' : 'Central';
    }
    if (c.jurisdiction_code === 'IN-UP-LKO') {
      return isHi ? 'जिला (लखनऊ)' : 'District (Lucknow)';
    }
    if (c.jurisdiction_code === 'IN-UP') {
      return isHi ? 'राज्य (UP)' : 'State (UP)';
    }
    return c.jurisdiction_code;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={isHi ? 'सत्यापित सरकारी सेवा डायरेक्टरी' : 'Verified Public Service Directory'}
        subtitle={
          isHi
            ? 'केंद्र सरकार और उत्तर प्रदेश (लखनऊ) के सत्यापित हेल्पलाइन नंबर, आधिकारिक पोर्टल, कार्यालय और सरकारी योजना खोज।'
            : 'Verified Central and Uttar Pradesh (Lucknow) helplines, official portals, authorities, and scheme discovery.'
        }
      />

      <Tabs<'authorities' | 'schemes'>
        ariaLabel={isHi ? 'सेवाएं और योजनाएं' : 'Services and scheme tools'}
        value={subTab}
        onChange={setSubTab}
        items={[
          { id: 'authorities', label: isHi ? 'सत्यापित प्राधिकरण व हेल्पलाइन' : 'Verified Authorities & Helplines' },
          { id: 'schemes', label: isHi ? 'सरकारी योजना खोज (Schemes)' : 'Scheme Discovery' },
        ]}
      />

      {subTab === 'schemes' ? (
        <SchemeDiscoveryView lang={lang} />
      ) : (
        <>

      {/* Emergency & Key Helplines Strip (always keeps 112 reachable) */}
      <Card
        as="section"
        tone="danger"
        padding="md"
        className="space-y-3"
      >
        <h2 className="flex items-center gap-2 text-base font-bold leading-snug text-[var(--haq-danger-surface-ink)]">
          <ShieldAlert className="h-5 w-5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
          <span>
            {isHi
              ? 'आपातकालीन और प्रमुख राष्ट्रीय हेल्पलाइन'
              : 'Emergency & Key National Helplines'}
          </span>
        </h2>
        <div className="flex flex-wrap gap-2">
          {!has112 && (
            <a
              href="tel:112"
              className="inline-flex min-h-[44px] min-w-[44px] max-w-full items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-danger)] bg-[var(--haq-danger)] px-3.5 py-2 text-xs font-bold text-[var(--haq-danger-ink)] tabular-nums transition-colors hover:bg-[var(--haq-danger-hover)]"
            >
              <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
              <span>
                {isHi
                  ? '112 — आपातकालीन सहायता (पुलिस / एम्बुलेंस / फायर)'
                  : '112 — Emergency Response (Police / Ambulance / Fire)'}
              </span>
            </a>
          )}
          {keyHelplines.map((ec) => {
            if (!ec.phone_number) return null;
            const isPrimary112 = ec.phone_number === '112';
            const isLegalAid = ec.phone_number === '15100';
            return (
              <a
                key={ec.id}
                href={`tel:${ec.phone_number}`}
                onClick={() => handleMarkViewed(ec.id)}
                className={[
                  'inline-flex min-h-[44px] min-w-[44px] max-w-full items-center gap-1.5 rounded-[var(--haq-radius-md)] border px-3.5 py-2 text-xs font-bold tabular-nums transition-colors',
                  isPrimary112
                    ? 'border-[var(--haq-danger)] bg-[var(--haq-danger)] text-[var(--haq-danger-ink)] hover:bg-[var(--haq-danger-hover)]'
                    : isLegalAid
                      ? 'border-[var(--haq-safe-border)] bg-[var(--haq-safe-surface)] text-[var(--haq-safe-surface-ink)] hover:bg-[var(--haq-safe)] hover:text-[var(--haq-safe-ink)]'
                      : 'border-[var(--haq-danger-border)] bg-[var(--haq-surface)] text-[var(--haq-danger-surface-ink)] hover:bg-[var(--haq-danger)] hover:text-[var(--haq-danger-ink)]',
                ].join(' ')}
              >
                <PhoneCall className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                <span>
                  {ec.phone_number} — {isHi ? ec.service_name_hi : ec.service_name_en}
                </span>
              </a>
            );
          })}
        </div>
      </Card>

      {/* Recently Viewed Services (Browser-local only) */}
      {recentContacts.length > 0 && (
        <Card as="section" padding="sm" className="space-y-2.5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--haq-ink-muted)]">
            <Clock className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
            <span>{isHi ? 'हाल ही में देखी गई सेवाएं' : 'Recently Viewed'}</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            {recentContacts.map((rc) => (
              <Button
                key={rc.id}
                variant="secondary"
                size="sm"
                className="min-h-[44px] min-w-[44px]"
                onClick={() => handleSelectRecent(rc)}
              >
                {isHi ? rc.service_name_hi : rc.service_name_en}
              </Button>
            ))}
          </div>
        </Card>
      )}

      {/* Search & Filters Card */}
      <Card as="section" padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--haq-ink)]">
            <Filter className="h-4 w-4 shrink-0 text-[var(--haq-accent)]" strokeWidth={1.85} aria-hidden="true" />
            <span>{isHi ? 'सेवा खोजें और फ़िल्टर करें' : 'Search & Filter Services'}</span>
          </h2>
          <Button
            variant={stateScope === 'central' ? 'primary' : 'secondary'}
            size="sm"
            aria-pressed={stateScope === 'central'}
            className="min-h-[44px] min-w-[44px]"
            onClick={() =>
              setStateScope((prev) => (prev === 'central' ? 'uttar_pradesh' : 'central'))
            }
          >
            {isHi ? 'केंद्र सरकार' : 'Central Only'}
          </Button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <FormField
              id="dir-search"
              label={
                isHi
                  ? 'नाम, विभाग या समस्या से खोजें'
                  : 'Search by service, department, or issue'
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
                        ? 'जैसे 1930, Reserve Bank, खतौनी, लखनऊ...'
                        : 'e.g., 1930, Reserve Bank, Bhulekh, Lucknow...'
                    }
                    className="pl-9"
                  />
                </div>
              )}
            </FormField>
          </div>

          <FormField
            id="dir-scope"
            label={isHi ? 'क्षेत्राधिकार स्तर (केंद्र / राज्य)' : 'Jurisdiction (Central / State)'}
          >
            {(a11yProps) => (
              <Select
                {...a11yProps}
                value={stateScope}
                onChange={(e) => setStateScope(e.target.value as DirectoryScope)}
              >
                <option value="uttar_pradesh">
                  {isHi
                    ? 'केंद्र + उत्तर प्रदेश (लखनऊ सत्यापित)'
                    : 'Central + Uttar Pradesh (Verified)'}
                </option>
                <option value="central">
                  {isHi ? 'केवल केंद्र सरकार (अखिल भारतीय)' : 'Central Govt Only (All India)'}
                </option>
              </Select>
            )}
          </FormField>

          <FormField
            id="dir-level"
            label={isHi ? 'कार्यालय स्तर' : 'Service Level'}
          >
            {(a11yProps) => (
              <Select
                {...a11yProps}
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
              >
                <option value="">
                  {isHi ? 'सभी स्तर (केंद्र / राज्य / जिला)' : 'All Levels (Central / State / District)'}
                </option>
                <option value="national">
                  {isHi ? 'राष्ट्रीय / केंद्र सरकार' : 'Central / National'}
                </option>
                <option value="state">{isHi ? 'राज्य स्तर (UP)' : 'State Level (UP)'}</option>
                <option value="district">
                  {isHi ? 'जिला स्तर (लखनऊ)' : 'District Level (Lucknow)'}
                </option>
              </Select>
            )}
          </FormField>

          <FormField
            id="dir-domain"
            label={isHi ? 'विषय क्षेत्र' : 'Issue Domain'}
          >
            {(a11yProps) => (
              <Select
                {...a11yProps}
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value)}
              >
                <option value="">{isHi ? 'सभी विषय क्षेत्र' : 'All Issue Domains'}</option>
                {domains.map((d) => (
                  <option key={d.id} value={d.id}>
                    {isHi ? d.label_hi : d.label_en}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
        </div>

        <div
          role="group"
          aria-label={isHi ? 'सेवा श्रेणियाँ' : 'Service Categories'}
          className="flex flex-wrap gap-2"
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat.value;
            return (
              <Button
                key={cat.value || 'all'}
                variant={active ? 'primary' : 'secondary'}
                size="sm"
                aria-pressed={active}
                className="min-h-[44px] min-w-[44px] rounded-full"
                onClick={() => setCategory(cat.value)}
              >
                {isHi ? cat.hi : cat.en}
              </Button>
            );
          })}
        </div>
      </Card>

      <InfoPanel
        tone="neutral"
        headingLevel="h2"
        title={isHi ? 'सत्यापित कार्यक्षेत्र सूचना' : 'Verified Coverage Scope'}
      >
        <p className="text-xs leading-relaxed text-[var(--haq-ink-muted)]">
          {coverageNote ||
            (isHi
              ? 'यह डायरेक्टरी केवल सत्यापित केंद्रीय और उत्तर प्रदेश (लखनऊ) के सरकारी नंबर व पोर्टल दिखाती है। अन्य राज्यों के लिए स्थानीय राज्य पोर्टल देखें।'
              : 'This directory lists verified Central Government and Uttar Pradesh (Lucknow) numbers and portals only. For other states, verify your local state portal.')}
        </p>
      </InfoPanel>

      {/* Results Area */}
      {error !== null ? (
        <ErrorState
          title={isHi ? 'डायरेक्टरी लोड नहीं हो सकी' : 'Could not load directory'}
          message={getLocalizedApiError(error, lang)}
          retryLabel={isHi ? 'दोबारा लोड करें' : 'Retry'}
          onRetry={() => {
            forceLoadingRef.current = true;
            setReloadNonce((n) => n + 1);
          }}
        />
      ) : loading ? (
        <LoadingSkeleton
          variant="list"
          lines={4}
          label={isHi ? 'सत्यापित डायरेक्टरी लोड हो रही है...' : 'Loading verified directory...'}
        />
      ) : contacts.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" strokeWidth={1.85} aria-hidden="true" />}
          title={isHi ? 'कोई संपर्क नहीं मिला (0 परिणाम)' : 'No matching contacts found (0)'}
          description={
            isHi
              ? 'इस खोज या फ़िल्टर से कोई सत्यापित सेवा मेल नहीं खाई। कृपया सभी फ़िल्टर हटाकर दोबारा देखें।'
              : 'No verified service matched your current search or filters. Reset filters to view all available contacts.'
          }
          action={
            <Button variant="primary" size="md" onClick={handleResetFilters}>
              {isHi ? 'फ़िल्टर हटाएं' : 'Reset Filters'}
            </Button>
          }
        />
      ) : (
        <section className="space-y-3" aria-label={isHi ? 'डायरेक्टरी परिणाम' : 'Directory results'}>
          <h2 className="px-1 text-base font-bold text-[var(--haq-ink)] tabular-nums">
            {isHi
              ? `कुल ${contacts.length} सत्यापित सेवाएं`
              : `${contacts.length} verified service(s)`}
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            {contacts.map((c) => {
              const typeBadge =
                SERVICE_TYPE_LABELS[c.service_type || 'info'] || SERVICE_TYPE_LABELS.info;
              return (
                <Card
                  key={c.id}
                  as="article"
                  padding="md"
                  className="flex min-w-0 flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <h3 className="min-w-0 break-words text-base font-bold leading-snug text-[var(--haq-ink)] sm:flex-1">
                        {isHi ? c.service_name_hi : c.service_name_en}
                      </h3>
                      <div className="flex max-w-full flex-wrap gap-1.5 sm:max-w-[48%] sm:shrink-0 sm:justify-end">
                        <StatusBadge
                          tone="info"
                          label={isHi ? typeBadge.hi : typeBadge.en}
                        />
                        <StatusBadge
                          tone={c.level === 'national' ? 'accent' : 'neutral'}
                          label={getLevelLabel(c)}
                        />
                        {c.last_verified_at && (
                          <StatusBadge
                            size="sm"
                            tone={c.verification_status === 'verified' ? 'safe' : 'warn'}
                            label={
                              isHi
                                ? `सत्यापित: ${c.last_verified_at.slice(0, 10)}`
                                : `Verified: ${c.last_verified_at.slice(0, 10)}`
                            }
                          />
                        )}
                      </div>
                    </div>

                    {(c.description_hi || c.description_en) && (
                      <p className="text-xs leading-relaxed text-[var(--haq-ink-muted)]">
                        {isHi
                          ? c.description_hi || c.description_en
                          : c.description_en || c.description_hi}
                      </p>
                    )}

                    <p className="break-words text-xs leading-relaxed text-[var(--haq-ink)]">
                      {c.address_or_access}
                    </p>

                    {c.operating_hours && (
                      <p className="text-xs text-[var(--haq-ink-muted)]">
                        {isHi ? `समय: ${c.operating_hours}` : `Hours: ${c.operating_hours}`}
                      </p>
                    )}

                    <p className="break-words text-xs text-[var(--haq-ink-subtle)] tabular-nums">
                      {isHi
                        ? `स्रोत: ${c.source_name || c.official_source_url} (${c.last_verified_at})`
                        : `Source: ${c.source_name || c.official_source_url} (${c.last_verified_at})`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {c.phone_number && (
                      <a
                        href={`tel:${c.phone_number}`}
                        onClick={() => handleMarkViewed(c.id)}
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

                    <a
                      href={c.official_source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleMarkViewed(c.id)}
                      className="inline-flex min-h-[44px] min-w-[44px] max-w-full items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-[var(--haq-border-strong)] bg-[var(--haq-surface)] px-3.5 py-2 text-xs font-bold text-[var(--haq-ink)] transition-colors hover:bg-[var(--haq-surface-muted)]"
                    >
                      <span>{isHi ? 'आधिकारिक पोर्टल' : 'Official Portal'}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                    </a>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      )}
        </>
      )}
    </div>
  );
}
