import { useId } from 'react';
import { X } from 'lucide-react';
import type { CloudflareAuthStatus } from '../api/client';
import type { UILanguage } from '../types';
import { AlertBanner, IconButton, Modal } from './ui';

export type AuthScenario = 'create_case' | 'save_document' | 'access_cases' | 'restore_cases' | 'general';

const SCENARIO_COPY: Record<
  AuthScenario,
  {
    reasonEn: string;
    reasonHi: string;
    secondaryEn: string;
    secondaryHi: string;
  }
> = {
  create_case: {
    reasonEn: 'Sign in to create your case and securely access it across your devices with your Google account.',
    reasonHi: 'अपना मामला बनाने और सभी डिवाइस पर सुरक्षित रूप से सहेजने के लिए Google खाते से साइन इन करें।',
    secondaryEn: 'Not Now',
    secondaryHi: 'अभी नहीं',
  },
  save_document: {
    reasonEn: 'Sign in to save your document checklist and drafts securely across your devices with your Google account.',
    reasonHi: 'अपनी दस्तावेज़ सूची और ड्राफ्ट सुरक्षित रूप से सहेजने के लिए Google खाते से साइन इन करें।',
    secondaryEn: 'Cancel',
    secondaryHi: 'रद्द करें',
  },
  access_cases: {
    reasonEn: 'Sign in to view cloud cases and access updates securely across your devices with your Google account.',
    reasonHi: 'अपने क्लाउड मामले देखने और सभी डिवाइस पर अपडेट सहेजने के लिए Google खाते से साइन इन करें।',
    secondaryEn: 'Cancel',
    secondaryHi: 'रद्द करें',
  },
  restore_cases: {
    reasonEn: 'Sign in to restore saved cases and checklists across your devices with your Google account.',
    reasonHi: 'अपने सहेजे गए मामले और दस्तावेज़ सूची पुनर्स्थापित करने के लिए Google खाते से साइन इन करें।',
    secondaryEn: 'Cancel',
    secondaryHi: 'रद्द करें',
  },
  general: {
    reasonEn: 'To securely save your case and access it across your devices, please sign in with your Google account.',
    reasonHi: 'अपने मामले सुरक्षित रूप से सहेजने और सभी डिवाइस पर उपयोग करने के लिए कृपया Google खाते से साइन इन करें।',
    secondaryEn: 'Cancel',
    secondaryHi: 'रद्द करें',
  },
};

interface Props {
  open: boolean;
  onClose: () => void;
  lang: UILanguage;
  scenario?: AuthScenario;
  reasonText?: string;
  cfAuth: CloudflareAuthStatus | null;
  loading: boolean;
  error: string | null;
  onContinueWithGoogle: () => void;
  onOpenSignInPage?: () => void;
}

export function GoogleMarkIcon({ className = 'h-4 w-4 shrink-0' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function HaqBrandLockup({ lang }: { lang: UILanguage }) {
  const isHi = lang === 'hi';
  return (
    <div className="flex items-center justify-center gap-2.5">
      <svg className="haq-auth-ink h-9 w-9 shrink-0 text-[#0F2F5F]" viewBox="0 0 40 40" fill="none" aria-hidden="true" focusable="false">
        <path d="M20 5v26" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M9 12h22" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="20" cy="6" r="2.2" fill="currentColor" />
        <path d="M10.5 12 6.5 22.5h8L10.5 12Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
        <path d="M29.5 12 25.5 22.5h8L29.5 12Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
        <path d="M6 22.5c.8 2.4 8.2 2.4 9 0H6Z" fill="currentColor" />
        <path d="M25 22.5c.8 2.4 8.2 2.4 9 0h-9Z" fill="currentColor" />
        <path d="M13 33.5h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
      <div className="text-left">
        <p className="haq-auth-ink text-[22px] font-extrabold leading-none tracking-tight text-[#0F2F5F]">
          Haq <span className="font-bold">हक़</span>
        </p>
        <p className="haq-auth-muted mt-1 text-[10.5px] font-semibold tracking-wide text-[#475569]">
          {isHi ? 'जानें • पूछें • न्याय पाएं' : 'Know • Ask • Get Justice'}
        </p>
      </div>
    </div>
  );
}

export function GoogleShieldHero() {
  return (
    <div className="relative mx-auto flex h-28 w-56 items-center justify-center" aria-hidden="true">
      {/* Pastel cloud backdrop */}
      <svg className="haq-auth-decorative absolute inset-0 h-full w-full" viewBox="0 0 240 120" fill="none">
        <path
          d="M28 84c-11 0-19-8-19-18 0-9 7-16 15-17 4-11 16-18 29-16 9-10 25-11 35-2 6-5 15-4 20 2v51H28Z"
          fill="#FEF3DA"
        />
        <path
          d="M126 84c-6-16 6-34 22-34 8-12 26-14 37-4 11-4 25 3 28 15 9 2 16 10 16 20 0 2-1 3-1 3H126Z"
          fill="#EAF2FF"
        />
        <line x1="60" y1="30" x2="66" y2="39" stroke="#2E9E5B" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="47" y1="45" x2="58" y2="48" stroke="#0F2F5F" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="50" y1="62" x2="60" y2="60" stroke="#3B82F6" strokeWidth="2.4" strokeLinecap="round" />
      </svg>

      {/* Center white circular Google medallion */}
      <div className="relative z-10 flex h-20 w-20 items-center justify-center rounded-full border border-[#E5ECF6] bg-white shadow-[0_8px_24px_rgba(15,47,95,0.12)]">
        <GoogleMarkIcon className="h-10 w-10" />
        {/* Overlapping blue security shield with lock */}
        <svg
          className="absolute -bottom-2 -right-3 h-10 w-10 drop-shadow-sm"
          viewBox="0 0 40 44"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M20 2 5 8v12c0 10.6 6.4 18.9 15 22 8.6-3.1 15-11.4 15-22V8L20 2Z"
            fill="#1D70B8"
            stroke="#FFFFFF"
            strokeWidth="2.5"
          />
          <rect x="14.5" y="19" width="11" height="8.5" rx="2" fill="#FFFFFF" />
          <path d="M16.8 19v-2.4a3.2 3.2 0 1 1 6.4 0V19" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}

export function GoogleTrustBadge({ lang }: { lang: UILanguage }) {
  const isHi = lang === 'hi';
  return (
    <div className="haq-auth-trust-pill mx-auto flex w-fit max-w-full items-center gap-2.5 rounded-xl border border-[#E5ECF6] bg-[#F4F7FB] px-3.5 py-2.5 text-left">
      <svg className="h-6 w-6 shrink-0" viewBox="0 0 24 26" fill="none" aria-hidden="true" focusable="false">
        <path d="M12 1 3 4.5v7c0 6.2 3.8 11.2 9 13 5.2-1.8 9-6.8 9-13v-7L12 1Z" fill="#2E9E5B" />
        <path
          d="m8.6 12.6 2.3 2.3 4.7-4.8"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="min-w-0">
        <p className="haq-auth-ink text-xs font-bold leading-snug text-[#0F2F5F]">
          {isHi ? 'आपका डेटा Google के साथ सुरक्षित है' : 'Your data is safe and secure with Google'}
        </p>
        <p className="haq-auth-muted text-[11px] leading-snug text-[#475569]">
          {isHi ? 'हम आपकी निजी जानकारी कभी साझा नहीं करते' : 'We never share your personal information'}
        </p>
      </div>
    </div>
  );
}

export function CivicSkylineRibbon() {
  return (
    <svg
      className="haq-auth-decorative pointer-events-none block h-12 w-full select-none"
      viewBox="0 0 440 52"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {/* Faint Indian civic monuments silhouette */}
      <g fill="#EAD9BA" opacity="0.6">
        <rect x="82" y="34" width="38" height="18" rx="1" />
        <path d="M128 34c0-10 10-16 20-16s20 6 20 16v18h-40V34Z" />
        <rect x="198" y="14" width="44" height="38" rx="2" />
        <path d="M210 52V32a10 10 0 0 1 20 0v20h-20Z" fill="#FFFFFF" />
        <rect x="194" y="10" width="52" height="5" rx="1" />
        <rect x="278" y="28" width="42" height="24" rx="1" />
        <path d="M330 34c4-7 14-7 18 0v18h-18V34Z" />
      </g>
      {/* Left saffron ribbon sweep */}
      <path d="M0 32c52 14 96 16 146 6-46 14-94 14-146 14V32Z" fill="#FDBA74" opacity="0.7" />
      <path d="M0 40c50 8 92 8 134 2-40 10-86 10-134 10V40Z" fill="#86EFAC" opacity="0.75" />
      {/* Right tricolor ribbon sweep */}
      <path d="M440 32c-52 14-96 16-146 6 46 14 94 14 146 14V32Z" fill="#FDBA74" opacity="0.7" />
      <path d="M440 40c-50 8-92 8-134 2 40 10 86 10 134 10V40Z" fill="#22C55E" opacity="0.65" />
    </svg>
  );
}

export function GoogleLoginModal({
  open,
  onClose,
  lang,
  scenario = 'general',
  reasonText,
  cfAuth,
  loading,
  error,
  onContinueWithGoogle,
  onOpenSignInPage,
}: Props) {
  const isHi = lang === 'hi';
  const headingId = useId();
  const copy = SCENARIO_COPY[scenario] || SCENARIO_COPY.general;

  const secondaryLabel = isHi ? copy.secondaryHi : copy.secondaryEn;
  const bodyCopy = isHi ? copy.reasonHi : copy.reasonEn;
  const normalizedReason =
    reasonText && reasonText.trim() && !/Sign in with Google/i.test(reasonText)
      ? reasonText.trim()
      : bodyCopy;

  const notConfiguredNote =
    cfAuth && !cfAuth.googleConfigured
      ? isHi
        ? 'Google OAuth अभी सर्वर पर कॉन्फ़िगर नहीं है (Cloudflare Worker में GOOGLE_CLIENT_ID और GOOGLE_CLIENT_SECRET जोड़ें)।'
        : 'Google OAuth is not configured on this server yet (set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and AUTH_SESSION_SECRET).'
      : null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      bare
      titleId={headingId}
      title={isHi ? 'हक़ में साइन इन करें' : 'Sign in to Haq'}
      closeLabel={isHi ? 'लॉग इन पॉप-अप बंद करें' : 'Close sign-in dialog'}
    >
      <div className="relative flex flex-col items-center px-6 pt-6 text-center sm:px-8">
        <div className="absolute right-3 top-3">
          <IconButton
            variant="ghost"
            ariaLabel={isHi ? 'लॉग इन पॉप-अप बंद करें' : 'Close sign-in dialog'}
            icon={<X className="haq-auth-ink h-5 w-5 text-[#1E293B]" strokeWidth={2} />}
            onClick={onClose}
          />
        </div>

        <HaqBrandLockup lang={lang} />

        <div className="mt-3">
          <GoogleShieldHero />
        </div>

        <h2
          id={headingId}
          className="haq-auth-ink mt-2 text-[26px] font-extrabold leading-tight tracking-tight text-[#0F2F5F]"
        >
          {isHi ? 'हक़ में साइन इन करें' : 'Sign in to Haq'}
        </h2>

        <p className="haq-auth-muted mt-2.5 max-w-[330px] text-[13.5px] leading-relaxed text-[#334155]">
          {scenario === 'create_case' || scenario === 'save_document' ? bodyCopy : normalizedReason}
        </p>

        {(error || notConfiguredNote) && (
          <div className="mt-3.5 w-full text-left">
            <AlertBanner tone="danger" urgent={false}>
              {error || notConfiguredNote}
            </AlertBanner>
          </div>
        )}

        <div className="mt-5 w-full space-y-3">
          <button
            type="button"
            disabled={loading}
            onClick={onContinueWithGoogle}
            className="haq-google-pill-btn flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-[#1A73E8] px-5 py-2.5 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#1557B0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F2F5F] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white shadow-xs">
              <GoogleMarkIcon className="h-4 w-4" />
            </span>
            <span>
              {loading
                ? isHi
                  ? 'Google लॉग इन खुल रहा है...'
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
            disabled={loading}
            onClick={onClose}
            className="haq-auth-secondary-btn flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-full border border-[#CBD5E1] bg-white px-5 py-2.5 text-[15px] font-bold text-[#0F2F5F] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F2F5F] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {secondaryLabel}
          </button>
        </div>

        <div className="mt-5 w-full">
          <GoogleTrustBadge lang={lang} />
        </div>

        {onOpenSignInPage ? (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSignInPage();
            }}
            className="mt-2 min-h-[36px] cursor-pointer text-xs font-semibold text-[#1A73E8] underline underline-offset-2 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F2F5F]"
          >
            {isHi ? 'पूर्ण साइन-इन पेज खोलें' : 'Open full sign-in screen'}
          </button>
        ) : null}
      </div>

      <div className="mt-2">
        <CivicSkylineRibbon />
      </div>
    </Modal>
  );
}
