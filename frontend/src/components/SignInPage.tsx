import { ArrowLeft, CheckCircle2, Cloud, LogOut, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import type { UILanguage } from '../types';
import {
  CivicSkylineRibbon,
  GoogleMarkIcon,
  GoogleShieldHero,
  GoogleTrustBadge,
  HaqBrandLockup,
} from './GoogleLoginModal';
import { AlertBanner, Button } from './ui';

interface Props {
  lang: UILanguage;
  onReturnHome: () => void;
  onGoToCases: () => void;
}

export function SignInPage({ lang, onReturnHome, onGoToCases }: Props) {
  const isHi = lang === 'hi';
  const { cfAuth, isAuthenticated, refreshCloudflareAuth, startGoogleSignIn, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleStartSignIn() {
    setError(null);
    setBusy(true);
    try {
      const latest = cfAuth ?? (await refreshCloudflareAuth());
      if (!latest?.googleConfigured) {
        setError(
          isHi
            ? 'Google OAuth अभी सर्वर पर कॉन्फ़िगर नहीं है (Cloudflare Worker में GOOGLE_CLIENT_ID और GOOGLE_CLIENT_SECRET जोड़ें)।'
            : 'Google OAuth is not configured on this server yet (set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and AUTH_SESSION_SECRET).'
        );
        setBusy(false);
        return;
      }
      await startGoogleSignIn({ returnTo: '/cases', mode: 'redirect' });
    } catch {
      setError(
        isHi
          ? 'Google साइन-इन शुरू नहीं हो सका। कृपया पुनः प्रयास करें।'
          : 'Unable to start Google sign-in. Please try again.'
      );
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <section className="overflow-hidden rounded-[20px] border border-[#E5ECF6] bg-[var(--haq-surface)] text-[var(--haq-ink)] shadow-[0_24px_60px_-12px_rgba(15,47,95,0.2)]">
        <div className="flex flex-col items-center px-6 pt-7 text-center sm:px-9">
          <HaqBrandLockup lang={lang} />

          <div className="mt-3">
            <GoogleShieldHero />
          </div>

          <h1 className="haq-auth-ink mt-2 text-[28px] font-extrabold tracking-tight text-[#0F2F5F]">
            {isHi ? 'हक़ में साइन इन करें' : 'Sign in to Haq'}
          </h1>

          <p className="haq-auth-muted mt-2 max-w-md text-sm leading-relaxed text-[#334155]">
            {isHi
              ? 'Cloudflare D1 व्यक्तिगत क्लाउड स्टोरेज में अपने मामले, दस्तावेज़ चेकलिस्ट और ड्राफ्ट सुरक्षित रूप से सहेजने व पुनर्स्थापित करने के लिए Google से साइन इन करें।'
              : 'To securely save your personal cases, document checklists, and drafts in Cloudflare D1 and access them across devices, please sign in with your Google account.'}
          </p>

          {error ? (
            <div className="mt-4 w-full text-left">
              <AlertBanner tone="danger" urgent={false}>
                {error}
              </AlertBanner>
            </div>
          ) : null}

          {isAuthenticated && cfAuth?.user ? (
            <div className="mt-5 w-full space-y-4 rounded-xl border border-[var(--haq-safe-border)] bg-[var(--haq-safe-surface)] p-4 text-left">
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--haq-safe)]"
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <div className="space-y-0.5 text-sm">
                  <p className="font-bold text-[var(--haq-ink)]">
                    {isHi ? 'आप Google से साइन इन हैं' : 'Signed in with Google'}
                  </p>
                  <p className="text-[var(--haq-ink-muted)]">
                    {cfAuth.user.name || cfAuth.user.email || cfAuth.user.sub}
                    {cfAuth.user.email && cfAuth.user.name ? ` (${cfAuth.user.email})` : ''}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Button variant="primary" size="md" className="min-h-[44px]" onClick={onGoToCases}>
                  {isHi ? 'मेरे मामले खोलें' : 'Go to My Cases'}
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  className="min-h-[44px]"
                  leftIcon={<LogOut className="h-4 w-4" strokeWidth={1.85} />}
                  onClick={() => {
                    logout();
                  }}
                >
                  {isHi ? 'साइन आउट करें' : 'Sign out'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-5 w-full max-w-sm space-y-3">
              <button
                type="button"
                disabled={busy}
                onClick={handleStartSignIn}
                className="haq-google-pill-btn flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-[#1A73E8] px-5 py-2.5 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#1557B0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F2F5F] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white shadow-xs">
                  <GoogleMarkIcon className="h-4 w-4" />
                </span>
                <span>
                  {busy
                    ? isHi
                      ? 'Google साइन इन खुल रहा है...'
                      : 'Opening Google...'
                    : isHi
                      ? 'Google से जारी रखें'
                      : 'Continue with Google'}
                </span>
              </button>

              <div className="flex items-center gap-3 px-1 text-xs font-medium text-[#64748B]">
                <span className="h-px flex-1 bg-[#E2E8F0]" aria-hidden="true" />
                <span>{isHi ? 'या' : 'or'}</span>
                <span className="h-px flex-1 bg-[#E2E8F0]" aria-hidden="true" />
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={onReturnHome}
                className="haq-auth-secondary-btn flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#CBD5E1] bg-white px-5 py-2.5 text-[15px] font-bold text-[#0F2F5F] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F2F5F] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                <span>{isHi ? 'बिना साइन इन के हक़ पर वापस जाएं' : 'Return to Haq without signing in'}</span>
              </button>
            </div>
          )}

          <div className="mt-5 w-full">
            <GoogleTrustBadge lang={lang} />
          </div>

          <div className="mt-5 grid w-full gap-3 border-t border-[var(--haq-border)] pt-4 text-left sm:grid-cols-2">
            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] p-3">
              <Cloud
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--haq-primary)]"
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <div className="space-y-1 text-xs leading-relaxed">
                <p className="font-bold text-[var(--haq-ink)]">
                  {isHi ? 'Google लॉग इन कब आवश्यक है' : 'When Google sign-in is required'}
                </p>
                <p className="text-[var(--haq-ink-muted)]">
                  {isHi
                    ? 'नए मामले जोड़ने, दस्तावेज़ व ड्राफ्ट सहेजने, क्लाउड बैकअप और दूसरे डिवाइस पर केस पुनर्स्थापित करने के लिए।'
                    : 'Adding personal cases, saving document checklists or drafts, backing up local cases, and restoring cloud cases.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] p-3">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--haq-safe)]"
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <div className="space-y-1 text-xs leading-relaxed">
                <p className="font-bold text-[var(--haq-ink)]">
                  {isHi ? 'हमेशा बिना लॉग इन के खुला' : 'Always open without login'}
                </p>
                <p className="text-[var(--haq-ink-muted)]">
                  {isHi
                    ? 'कानूनी सहायता, मार्गदर्शन, 112/181/1930/15100 हेल्पलाइन, सेवा निर्देशिका और आधिकारिक स्रोत बिना साइन इन के उपलब्ध हैं।'
                    : 'Legal search, guidance, emergency helplines (112, 181, 1930, 15100), directory, and official sources stay free and public.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4">
          <CivicSkylineRibbon />
        </div>
      </section>
    </div>
  );
}
