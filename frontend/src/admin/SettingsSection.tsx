import { LogOut, ShieldCheck } from 'lucide-react';
import { AlertBanner, Button, Card, StatusBadge } from '../components/ui';
import type { HealthResponse } from '../types';
import type { CoverageMetadata } from './types';

interface Props {
  health: HealthResponse | null;
  coverage: CoverageMetadata | null;
  onSignOut: () => void;
}

export function SettingsSection({ health, coverage, onSignOut }: Props) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[var(--haq-ink)]">
          Administrative Settings & Security Controls
        </h2>
        <p className="text-sm text-[var(--haq-ink-muted)]">
          Session status, backend collection configuration, and transport security policies.
        </p>
      </div>

      <AlertBanner tone="info" title="Backend Token Authentication">
        Administrative access is protected by backend <code>requireAdminAuth</code> (bearer token validated against server <code>HAQ_ADMIN_TOKEN</code> using constant-time comparison). Tokens are held only in tab-scoped session memory and cleared on Sign Out or any HTTP 401 response.
      </AlertBanner>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[var(--haq-ink)]">Active Admin Session</h3>
            <StatusBadge
              tone="safe"
              label="Authenticated"
              icon={<ShieldCheck className="h-3.5 w-3.5" />}
            />
          </div>
          <p className="text-xs leading-relaxed text-[var(--haq-ink-muted)]">
            Multi-user RBAC and user profile endpoints are not part of the Part 2A backend contract; access uses the configured operator token and exposes no citizen PII.
          </p>
          <div className="pt-1">
            <Button
              variant="danger"
              size="md"
              leftIcon={<LogOut className="h-4 w-4" />}
              onClick={onSignOut}
            >
              Sign Out of Admin Console
            </Button>
          </div>
        </Card>

        <Card className="space-y-3">
          <h3 className="text-base font-bold text-[var(--haq-ink)]">Backend Runtime Health</h3>
          <dl className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-bg)] p-2.5">
              <dt className="text-[var(--haq-ink-muted)]">AI Mode</dt>
              <dd className="mt-0.5 font-bold">{health?.ai_mode || 'Unknown'}</dd>
            </div>
            <div className="rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-bg)] p-2.5">
              <dt className="text-[var(--haq-ink-muted)]">RAG Store</dt>
              <dd className="mt-0.5 font-bold">{health?.rag_store || 'local_json'}</dd>
            </div>
            <div className="rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-bg)] p-2.5">
              <dt className="text-[var(--haq-ink-muted)]">DB Sync Errors</dt>
              <dd className="mt-0.5 font-bold tabular-nums">
                {coverage ? coverage.db_errors_count : '—'}
              </dd>
            </div>
            <div className="rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-bg)] p-2.5">
              <dt className="text-[var(--haq-ink-muted)]">Public Citizen Storage</dt>
              <dd className="mt-0.5 font-bold">
                {health?.privacy_policy?.stores_citizen_conversations ? 'Stored' : 'Zero server chat'}
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      <Card className="space-y-2">
        <h3 className="text-base font-bold text-[var(--haq-ink)]">
          Enforced Backend Security Guardrails
        </h3>
        <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--haq-ink-muted)]">
          <li>HTTPS official Indian government domain allowlist and DNS/IP SSRF blocking on every source URL and redirect hop.</li>
          <li>Executable MIME types blocked and download payload size strictly capped by backend policy.</li>
          <li>Respects <code>robots.txt</code> directives before automated or manual collection fetches.</li>
          <li>Changed documents automatically archive previous versions into permanent immutable history and reset status to <code>awaiting_review</code>.</li>
          <li>API rate limit (60 requests/minute) shared with backend server protection; refresh manually after bulk operations.</li>
        </ul>
      </Card>
    </div>
  );
}
