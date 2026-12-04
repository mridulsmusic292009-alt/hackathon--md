import { KeyRound, LogIn, LogOut, ShieldCheck } from 'lucide-react';
import { getGoogleAuthStartUrl } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type { UILanguage } from '../types';
import {
  AlertBanner,
  Button,
  Card,
  StatusBadge,
} from './ui';

interface Props {
  lang: UILanguage;
  onAccountDeleted?: () => void;
}

export function AccountAuthCard({ lang }: Props) {
  const isHi = lang === 'hi';
  const { cfAuth, isAuthenticated, logout } = useAuth();

  return (
    <Card as="section" padding="md" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-[var(--haq-safe)]" strokeWidth={1.85} aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-[var(--haq-ink)]">
              {isHi
                ? 'नागरिक खाता और क्लाउड सिंक (Google Auth)'
                : 'Citizen Account & Private Sync (Google Auth)'}
            </h2>
            <p className="text-xs text-[var(--haq-ink-muted)]">
              {isHi
                ? 'सामान्य खोज और मार्गदर्शन बिना लॉगिन के काम करते हैं। मामले, दस्तावेज़ या ड्राफ्ट सहेजने के लिए Google से साइन इन करें — बातचीत इतिहास कभी सर्वर पर सेव नहीं होता।'
                : 'Legal search and guidance work without signing in. Sign in with Google to save cases, documents, and drafts — chat history is never stored on servers.'}
            </p>
          </div>
        </div>

        <StatusBadge
          size="sm"
          tone={isAuthenticated ? 'safe' : 'neutral'}
          label={
            isAuthenticated
              ? isHi
                ? 'साइन इन सक्रिय'
                : 'Signed in'
              : isHi
                ? 'लोकल / अतिथि मोड'
                : 'Local Guest Mode'
          }
        />
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <StatusBadge
          size="sm"
          tone="safe"
          label={isHi ? 'Cloudflare D1 स्टोरेज' : 'Cloudflare D1 Storage'}
        />
        <StatusBadge
          size="sm"
          tone="safe"
          label={isHi ? 'चैट संग्रहण: बंद' : 'Chat Storage: Disabled'}
        />
      </div>

      {cfAuth?.authenticated && cfAuth.user ? (
        <div className="space-y-3 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5 text-sm">
              <p className="font-bold text-[var(--haq-ink)]">
                {cfAuth.user.name || cfAuth.user.email || (isHi ? 'पंजीकृत नागरिक' : 'Registered Citizen')}
              </p>
              {cfAuth.user.email && (
                <p className="text-xs text-[var(--haq-ink-muted)]">{cfAuth.user.email}</p>
              )}
            </div>
            <StatusBadge
              size="sm"
              tone="safe"
              icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
              label={isHi ? 'Google + Cloudflare D1 सक्रिय' : 'Google + Cloudflare D1 Active'}
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => logout()}
            leftIcon={<LogOut className="h-4 w-4" aria-hidden="true" />}
          >
            {isHi ? 'साइन आउट करें' : 'Sign Out'}
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <AlertBanner tone="info" urgent={false}>
            {isHi
              ? 'सामान्य खोज और मार्गदर्शन बिना लॉगिन के खुले हैं। अपने मामले और दस्तावेज़ क्लाउड (Cloudflare D1) में सहेजने के लिए Google से साइन इन करें।'
              : 'Normal legal search and guidance work without login. Sign in with Google to save and restore your cases and documents in Cloudflare D1 across devices.'}
          </AlertBanner>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              window.location.href = getGoogleAuthStartUrl({
                returnTo: window.location.pathname,
                mode: 'redirect',
              });
            }}
            leftIcon={<LogIn className="h-4 w-4" aria-hidden="true" />}
          >
            {isHi ? 'Google से जारी रखें' : 'Continue with Google'}
          </Button>
          {cfAuth && !cfAuth.googleConfigured && (
            <p className="text-xs text-[var(--haq-ink-subtle)]">
              {isHi
                ? 'नोट: Google OAuth सक्रिय करने के लिए Cloudflare Worker में GOOGLE_CLIENT_ID और GOOGLE_CLIENT_SECRET जोड़ें।'
                : 'Note: Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to Cloudflare Worker secrets to activate Google sign-in.'}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
