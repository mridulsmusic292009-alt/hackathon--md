import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  fetchCloudflareAuthMe,
  getGoogleAuthStartUrl,
  logoutCloudflareAuth,
  type CloudflareAuthStatus,
} from '../api/client';
import { GoogleLoginModal, type AuthScenario } from '../components/GoogleLoginModal';
import { clearPendingAction, savePendingAction, type PendingSavePayload } from '../storage/pendingSave';
import type { UILanguage } from '../types';

export type { AuthScenario };

export interface RequireGoogleAuthOptions {
  lang?: UILanguage;
  scenario?: AuthScenario;
  reasonEn?: string;
  reasonHi?: string;
  onAuthorized?: () => void;
  pendingRedirectSave?: PendingSavePayload;
}

export interface AuthContextValue {
  cfAuth: CloudflareAuthStatus | null;
  isAuthenticated: boolean;
  loading: boolean;
  refreshCloudflareAuth: () => Promise<CloudflareAuthStatus | null>;
  requireGoogleAuth: (opts?: RequireGoogleAuthOptions) => boolean;
  startGoogleSignIn: (opts?: { returnTo?: string; mode?: 'popup' | 'redirect' }) => Promise<void>;
  openSignInPage: () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function detectUiLang(): UILanguage {
  if (typeof document !== 'undefined' && document.documentElement.lang === 'hi') {
    return 'hi';
  }
  return 'en';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [cfAuth, setCfAuth] = useState<CloudflareAuthStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalLang, setModalLang] = useState<UILanguage>(() => detectUiLang());
  const [modalScenario, setModalScenario] = useState<AuthScenario>('general');
  const [modalReasonEn, setModalReasonEn] = useState<string | undefined>(undefined);
  const [modalReasonHi, setModalReasonHi] = useState<string | undefined>(undefined);
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalLoading, setModalLoading] = useState(false);

  const onAuthorizedRef = useRef<(() => void) | null>(null);
  const pendingSaveRef = useRef<PendingSavePayload | null>(null);

  const isAuthenticated = Boolean(cfAuth?.authenticated && cfAuth.user);

  const refreshCloudflareAuth = useCallback(async (signal?: AbortSignal) => {
    const status = await fetchCloudflareAuthMe(signal);
    if (!signal?.aborted) {
      setCfAuth(status);
      setLoading(false);
    }
    return status;
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    refreshCloudflareAuth(controller.signal).catch(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [refreshCloudflareAuth]);

  const runPendingAuthorizedCallback = useCallback(() => {
    const cb = onAuthorizedRef.current;
    onAuthorizedRef.current = null;
    pendingSaveRef.current = null;
    setModalOpen(false);
    setModalError(null);
    setModalLoading(false);
    cb?.();
  }, []);

  useEffect(() => {
    function handlePopupMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type !== 'haq:google-auth-success') return;
      refreshCloudflareAuth()
        .then((nextStatus) => {
          if (nextStatus?.authenticated) {
            clearPendingAction();
            runPendingAuthorizedCallback();
          } else {
            setModalLoading(false);
            setModalError(
              modalLang === 'hi'
                ? 'Google लॉग इन की पुष्टि नहीं हो सकी। कृपया पुनः प्रयास करें।'
                : 'Could not verify your Google session. Please try again.'
            );
          }
        })
        .catch(() => {
          setModalLoading(false);
        });
    }

    window.addEventListener('message', handlePopupMessage);
    return () => window.removeEventListener('message', handlePopupMessage);
  }, [modalLang, refreshCloudflareAuth, runPendingAuthorizedCallback]);

  const logout = useCallback(async () => {
    await logoutCloudflareAuth().catch(() => false);
    setCfAuth((prev) => (prev ? { ...prev, authenticated: false, user: null } : null));
  }, []);

  const requireGoogleAuth = useCallback(
    (opts?: RequireGoogleAuthOptions): boolean => {
      if (isAuthenticated) {
        opts?.onAuthorized?.();
        return true;
      }
      onAuthorizedRef.current = opts?.onAuthorized || null;
      pendingSaveRef.current = opts?.pendingRedirectSave || null;
      setModalLang(opts?.lang || detectUiLang());
      setModalScenario(opts?.scenario || 'general');
      setModalReasonEn(opts?.reasonEn);
      setModalReasonHi(opts?.reasonHi);
      setModalError(null);
      setModalLoading(false);
      setModalOpen(true);
      return false;
    },
    [isAuthenticated]
  );

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setModalLoading(false);
    setModalError(null);
    onAuthorizedRef.current = null;
    pendingSaveRef.current = null;
    clearPendingAction();
  }, []);

  const openSignInPage = useCallback(() => {
    setModalOpen(false);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('haq:navigate-signin'));
    }
  }, []);

  const startGoogleSignIn = useCallback(
    async (opts?: { returnTo?: string; mode?: 'popup' | 'redirect' }) => {
      const returnTo =
        opts?.returnTo || (typeof window !== 'undefined' ? window.location.pathname : '/');
      if (opts?.mode === 'redirect') {
        window.location.href = getGoogleAuthStartUrl({ returnTo, mode: 'redirect' });
        return;
      }
      const popupUrl = getGoogleAuthStartUrl({ returnTo, mode: 'popup' });
      const popup = window.open(popupUrl, 'haq_google_login', 'width=520,height=640,noopener=no');
      if (!popup) {
        window.location.href = getGoogleAuthStartUrl({ returnTo, mode: 'redirect' });
        return;
      }
      popup.focus?.();
    },
    []
  );

  const handleContinueWithGoogle = useCallback(async () => {
    setModalError(null);
    setModalLoading(true);
    const latestCf = cfAuth ?? (await refreshCloudflareAuth().catch(() => null));
    if (!latestCf?.googleConfigured) {
      setModalLoading(false);
      setModalError(
        modalLang === 'hi'
          ? 'Google OAuth अभी सर्वर पर कॉन्फ़िगर नहीं है (Cloudflare Worker में GOOGLE_CLIENT_ID और GOOGLE_CLIENT_SECRET जोड़ें)।'
          : 'Google OAuth is not configured on this server yet (add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to Cloudflare Worker secrets).'
      );
      return;
    }

    if (pendingSaveRef.current) {
      savePendingAction(pendingSaveRef.current);
    }

    const returnTo = typeof window !== 'undefined' ? window.location.pathname : '/';
    await startGoogleSignIn({ returnTo, mode: 'popup' });
  }, [cfAuth, modalLang, refreshCloudflareAuth, startGoogleSignIn]);

  return (
    <AuthContext.Provider
      value={{
        cfAuth,
        isAuthenticated,
        loading,
        refreshCloudflareAuth,
        requireGoogleAuth,
        startGoogleSignIn,
        openSignInPage,
        logout,
      }}
    >
      {children}
      <GoogleLoginModal
        open={modalOpen}
        onClose={closeModal}
        lang={modalLang}
        scenario={modalScenario}
        reasonText={modalLang === 'hi' ? modalReasonHi : modalReasonEn}
        cfAuth={cfAuth}
        loading={modalLoading}
        error={modalError}
        onContinueWithGoogle={handleContinueWithGoogle}
        onOpenSignInPage={openSignInPage}
      />
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
