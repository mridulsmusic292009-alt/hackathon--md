import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { AuthProvider } from './auth/AuthContext';

const AdminApp = lazy(() => import('./admin/AdminApp'));
const isAdminRoute =
  typeof window !== 'undefined' &&
  (window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isAdminRoute ? (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[var(--haq-bg)] p-6 text-sm font-semibold text-[var(--haq-ink-muted)]">
            Loading Haq Knowledge Management Console...
          </div>
        }
      >
        <AdminApp />
      </Suspense>
    ) : (
      <AuthProvider>
        <App />
      </AuthProvider>
    )}
  </StrictMode>
);
