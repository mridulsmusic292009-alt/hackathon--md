import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BookOpen,
  Database,
  Eye,
  EyeOff,
  FileText,
  Globe,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import { fetchHealth } from '../api/client';
import {
  AlertBanner,
  Button,
  Card,
  ErrorState,
  FormField,
  IconButton,
  Input,
  LoadingSkeleton,
  StatusBadge,
} from '../components/ui';
import type { HealthResponse } from '../types';
import {
  AdminApiError,
  clearStoredAdminToken,
  fetchAdminCoverage,
  fetchAdminDocumentVersions,
  fetchAdminDocuments,
  fetchAdminJobs,
  fetchAdminSources,
  loadStoredAdminToken,
  retryAdminJob,
  runAdminMonitor,
  saveStoredAdminToken,
  triggerAdminIngest,
  upsertAdminSource,
  verifyAdminToken,
} from './api';
import { CoverageSection } from './CoverageSection';
import { DocumentsSection } from './DocumentsSection';
import { JobsSection } from './JobsSection';
import { OverviewSection } from './OverviewSection';
import { SettingsSection } from './SettingsSection';
import { SourcesSection } from './SourcesSection';
import type {
  AdminSection,
  CollectionDocument,
  CollectionSource,
  CollectionSourcePayload,
  CoverageMetadata,
  DocumentVersion,
  IngestOutcome,
  IngestionJob,
  MonitorRunSummary,
} from './types';

const ADMIN_NAV_ITEMS: Array<{
  id: AdminSection;
  label: string;
  Icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { id: 'sources', label: 'Sources', Icon: Database },
  { id: 'documents', label: 'Documents', Icon: FileText },
  { id: 'jobs', label: 'Ingestion Jobs', Icon: Activity },
  { id: 'coverage', label: 'Coverage', Icon: Globe },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export default function AdminApp() {
  const [token, setToken] = useState<string>(() => loadStoredAdminToken());
  const [authenticated, setAuthenticated] = useState(false);
  const [authChecking, setAuthChecking] = useState(() => Boolean(loadStoredAdminToken()));
  const [tokenInput, setTokenInput] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [serverDisabled, setServerDisabled] = useState(false);

  const [section, setSection] = useState<AdminSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [coverage, setCoverage] = useState<CoverageMetadata | null>(null);
  const [sources, setSources] = useState<CollectionSource[]>([]);
  const [documents, setDocuments] = useState<CollectionDocument[]>([]);
  const [jobs, setJobs] = useState<IngestionJob[]>([]);
  const [health, setHealth] = useState<HealthResponse | null>(null);

  const handleSignOut = useCallback((reason?: string) => {
    clearStoredAdminToken();
    setToken('');
    setAuthenticated(false);
    setCoverage(null);
    setSources([]);
    setDocuments([]);
    setJobs([]);
    setLoadError(null);
    setAuthError(reason || null);
  }, []);

  const loadAllDashboardData = useCallback(
    async (activeToken: string) => {
      setLoadingData(true);
      setLoadError(null);
      try {
        const [cov, srcs, docs, jobList, hlth] = await Promise.all([
          fetchAdminCoverage(activeToken),
          fetchAdminSources(activeToken),
          fetchAdminDocuments(activeToken),
          fetchAdminJobs(activeToken),
          fetchHealth(),
        ]);
        setCoverage(cov);
        setSources(srcs);
        setDocuments(docs);
        setJobs(jobList);
        if (hlth) setHealth(hlth);
      } catch (err) {
        if (err instanceof AdminApiError && err.code === 'unauthorized') {
          handleSignOut(err.message);
          return;
        }
        if (err instanceof AdminApiError && err.code === 'disabled') {
          setServerDisabled(true);
          handleSignOut(err.message);
          return;
        }
        setLoadError(
          err instanceof Error ? err.message : 'Unable to load administrative dashboard data.'
        );
      } finally {
        setLoadingData(false);
      }
    },
    [handleSignOut]
  );

  // Restore session token if valid
  useEffect(() => {
    document.title = 'Haq Internal Admin — Knowledge Management Console';
    const stored = loadStoredAdminToken();
    if (!stored) {
      setAuthChecking(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        await verifyAdminToken(stored);
        if (cancelled) return;
        setToken(stored);
        setAuthenticated(true);
        await loadAllDashboardData(stored);
      } catch (err) {
        if (cancelled) return;
        clearStoredAdminToken();
        setToken('');
        setAuthenticated(false);
        if (err instanceof AdminApiError && err.code === 'disabled') {
          setServerDisabled(true);
        }
        setAuthError(
          err instanceof Error ? err.message : 'Saved administrator session is no longer valid.'
        );
      } finally {
        if (!cancelled) setAuthChecking(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loadAllDashboardData]);

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    const candidate = tokenInput.trim();
    if (!candidate) {
      setAuthError('Enter your administrator access token.');
      return;
    }
    setAuthChecking(true);
    setAuthError(null);
    setServerDisabled(false);

    try {
      await verifyAdminToken(candidate);
      saveStoredAdminToken(candidate);
      setToken(candidate);
      setTokenInput('');
      setAuthenticated(true);
      await loadAllDashboardData(candidate);
    } catch (err) {
      clearStoredAdminToken();
      if (err instanceof AdminApiError && err.code === 'disabled') {
        setServerDisabled(true);
      }
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthChecking(false);
    }
  }

  async function handleSaveSource(payload: CollectionSourcePayload): Promise<CollectionSource> {
    try {
      const saved = await upsertAdminSource(token, payload);
      await loadAllDashboardData(token);
      return saved;
    } catch (err) {
      if (err instanceof AdminApiError && err.code === 'unauthorized') {
        handleSignOut(err.message);
      }
      throw err;
    }
  }

  async function handleIngestSource(sourceId: string): Promise<IngestOutcome> {
    try {
      const outcome = await triggerAdminIngest(token, sourceId);
      await loadAllDashboardData(token);
      return outcome;
    } catch (err) {
      if (err instanceof AdminApiError && err.code === 'unauthorized') {
        handleSignOut(err.message);
      }
      throw err;
    }
  }

  async function handleRetryJob(jobId: string): Promise<IngestOutcome> {
    try {
      const outcome = await retryAdminJob(token, jobId);
      await loadAllDashboardData(token);
      return outcome;
    } catch (err) {
      if (err instanceof AdminApiError && err.code === 'unauthorized') {
        handleSignOut(err.message);
      }
      throw err;
    }
  }

  async function handleRunMonitor(): Promise<MonitorRunSummary> {
    try {
      const summary = await runAdminMonitor(token);
      await loadAllDashboardData(token);
      return summary;
    } catch (err) {
      if (err instanceof AdminApiError && err.code === 'unauthorized') {
        handleSignOut(err.message);
      }
      throw err;
    }
  }

  async function handleLoadDocumentVersions(documentId: string): Promise<DocumentVersion[]> {
    try {
      return await fetchAdminDocumentVersions(token, documentId);
    } catch (err) {
      if (err instanceof AdminApiError && err.code === 'unauthorized') {
        handleSignOut(err.message);
      }
      throw err;
    }
  }

  // Unauthenticated Auth Gate
  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[var(--haq-bg)] text-[var(--haq-ink)]">
        <header className="border-b-2 border-[var(--haq-admin-teal)] bg-[var(--haq-navbar-bg)] text-[var(--haq-navbar-ink)]">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--haq-radius-md)] bg-[var(--haq-admin-teal)] text-white">
                <BookOpen className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-teal-200">
                  Haq 2.0 · Restricted Operational Interface
                </p>
                <h1 className="text-lg font-bold text-white">
                  Knowledge Management Console
                </h1>
              </div>
            </div>
            <a
              href="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--haq-radius-md)] border border-white/25 px-3 py-2 text-xs font-bold text-white hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Public Citizen Portal
            </a>
          </div>
        </header>

        <main className="mx-auto max-w-md px-4 py-10">
          <Card padding="lg" className="space-y-5">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--haq-radius-md)] border border-[var(--haq-admin-teal-border)] bg-[var(--haq-admin-teal-surface)] text-[var(--haq-admin-teal-ink)]">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-[var(--haq-ink)]">
                  Authorised Administrator Sign In
                </h2>
                <p className="text-xs leading-relaxed text-[var(--haq-ink-muted)]">
                  Source registry, ingestion jobs, and coverage monitoring are restricted to authorised operators via backend token verification.
                </p>
              </div>
            </div>

            {serverDisabled ? (
              <AlertBanner
                tone="warn"
                title="Admin Console Disabled by Server Configuration"
                icon={<ShieldAlert className="h-4 w-4" />}
              >
                The backend returned HTTP 503 because <code>HAQ_ADMIN_TOKEN</code> is not configured in the server environment. Configure <code>HAQ_ADMIN_TOKEN</code> on the server to enable authorised access.
              </AlertBanner>
            ) : null}

            {authError && !serverDisabled ? (
              <AlertBanner tone="danger" title="Access Denied">
                {authError}
              </AlertBanner>
            ) : null}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <FormField
                id="admin-token-input"
                label="Administrator Token"
                required
                hint="Verified live against /api/v1/admin/collection/coverage. Held only in tab session memory."
              >
                {(props) => (
                  <div className="relative">
                    <Input
                      {...props}
                      type={showToken ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value)}
                      placeholder="Enter server HAQ_ADMIN_TOKEN"
                      className="pr-12"
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken((v) => !v)}
                      aria-label={showToken ? 'Hide token' : 'Show token'}
                      className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded text-[var(--haq-ink-muted)] hover:text-[var(--haq-ink)]"
                    >
                      {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                )}
              </FormField>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={authChecking}
              >
                Sign In to Admin Console
              </Button>
            </form>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--haq-bg)] text-[var(--haq-ink)]">
      <a
        href="#admin-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-[var(--haq-navbar-bg)] focus:px-3 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        Skip to admin workspace
      </a>

      <header className="sticky top-0 z-30 border-b-2 border-[var(--haq-admin-teal)] bg-[var(--haq-navbar-bg)] text-[var(--haq-navbar-ink)] shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--haq-radius-md)] bg-[var(--haq-admin-teal)] text-white">
              <Database className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h1 className="text-sm font-bold leading-tight text-white sm:text-lg">
                  Haq Knowledge Management
                </h1>
                <span className="rounded bg-[var(--haq-admin-teal)] px-2 py-0.5 text-[11px] font-bold text-white">
                  Internal Admin
                </span>
              </div>
              <p className="hidden text-xs text-slate-200 sm:block">
                Authorised Source Registry, Ingestion Monitor & Coverage Console
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="h-4 w-4" />}
              loading={loadingData}
              onClick={() => loadAllDashboardData(token)}
            >
              <span className="hidden sm:inline">Refresh</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<LogOut className="h-4 w-4" />}
              onClick={() => handleSignOut()}
              className="border border-white/25 text-white hover:bg-white/15 hover:text-white"
            >
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
            <div className="md:hidden">
              <IconButton
                ariaLabel={mobileNavOpen ? 'Close admin navigation' : 'Open admin navigation'}
                variant="secondary"
                icon={mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                onClick={() => setMobileNavOpen((v) => !v)}
              />
            </div>
          </div>
        </div>

        {/* Desktop Admin Section Navigation */}
        <nav
          aria-label="Administrative sections"
          className="hidden border-t border-white/15 bg-[#0A2247] md:block"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4">
            <div className="flex flex-wrap items-center gap-0.5 lg:gap-1">
              {ADMIN_NAV_ITEMS.map(({ id, label, Icon }) => {
                const active = section === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setSection(id)}
                    className={[
                      'inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 py-2 text-xs font-bold transition-colors lg:px-3.5 lg:text-sm',
                      active
                        ? 'border-[var(--haq-admin-teal)] bg-white/10 text-white'
                        : 'border-transparent text-slate-200 hover:bg-white/5 hover:text-white',
                    ].join(' ')}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
            <a
              href="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap px-2 text-xs font-semibold text-teal-200 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Public Citizen View
            </a>
          </div>
        </nav>

        {/* Mobile Admin Drawer */}
        {mobileNavOpen ? (
          <nav
            id="haq-admin-mobile-nav"
            aria-label="Mobile administrative navigation"
            className="border-t border-white/15 bg-[#0A2247] px-4 py-3 md:hidden"
          >
            <div className="grid grid-cols-2 gap-2">
              {ADMIN_NAV_ITEMS.map(({ id, label, Icon }) => {
                const active = section === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      setSection(id);
                      setMobileNavOpen(false);
                    }}
                    className={[
                      'inline-flex min-h-[44px] items-center gap-2 rounded-[var(--haq-radius-md)] border px-3 py-2 text-left text-sm font-bold',
                      active
                        ? 'border-[var(--haq-admin-teal)] bg-[var(--haq-admin-teal)] text-white'
                        : 'border-white/20 text-slate-100 hover:bg-white/10',
                    ].join(' ')}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-3 border-t border-white/15 pt-2">
              <a
                href="/"
                className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-teal-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Return to Public Citizen Portal
              </a>
            </div>
          </nav>
        ) : null}
      </header>

      <main id="admin-main-content" className="mx-auto max-w-7xl space-y-6 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--haq-ink-muted)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="shrink-0 whitespace-nowrap">
              <StatusBadge tone="info" label="Auth Verified" />
            </span>
            <span>Changes made here affect internal collection storage only.</span>
          </div>
          {coverage ? (
            <span className="font-semibold tabular-nums">
              {coverage.total_sources} Sources · {coverage.total_documents} Docs ·{' '}
              {coverage.total_jobs} Jobs
            </span>
          ) : null}
        </div>

        {loadError ? (
          <ErrorState
            title="Could not load collection data"
            message={loadError}
            onRetry={() => loadAllDashboardData(token)}
          />
        ) : loadingData && !coverage ? (
          <LoadingSkeleton label="Loading Part 2 administrative collection data..." variant="guidance" />
        ) : (
          <>
            {section === 'overview' ? (
              <OverviewSection
                coverage={coverage}
                sources={sources}
                documents={documents}
                onNavigate={setSection}
                onRunMonitor={handleRunMonitor}
              />
            ) : null}
            {section === 'sources' ? (
              <SourcesSection
                sources={sources}
                documents={documents}
                jobs={jobs}
                recentChanges={coverage?.recent_changes || []}
                onSaveSource={handleSaveSource}
                onIngestSource={handleIngestSource}
              />
            ) : null}
            {section === 'documents' ? (
              <DocumentsSection
                documents={documents}
                sources={sources}
                onLoadDocumentVersions={handleLoadDocumentVersions}
              />
            ) : null}
            {section === 'jobs' ? (
              <JobsSection
                jobs={jobs}
                sources={sources}
                onTriggerIngest={handleIngestSource}
                onRetryJob={handleRetryJob}
                onRunMonitor={handleRunMonitor}
              />
            ) : null}
            {section === 'coverage' ? (
              <CoverageSection
                coverage={coverage}
                sources={sources}
                documents={documents}
              />
            ) : null}
            {section === 'settings' ? (
              <SettingsSection
                health={health}
                coverage={coverage}
                onSignOut={() => handleSignOut()}
              />
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
