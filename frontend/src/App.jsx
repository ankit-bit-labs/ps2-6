import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { NotificationProvider } from './context/NotificationContext.jsx';
import AppRoutes from './routes/AppRoutes.jsx';
import ApiStatusBanner from './components/common/ApiStatusBanner.jsx';
import { isLiveApiEnabled } from './services/liveApi.js';

/**
 * Unified Power Monitor frontend entry tree:
 * BrowserRouter → AuthProvider (unified demo session) → NotificationProvider
 * (toasts + inbox) → AppRoutes (protected role-based workspaces).
 */
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <NotificationProvider>
          <ApiStatusBanner />
          <AppRoutes />
          {!isLiveApiEnabled() && (
            <div
              style={{
                position: 'fixed', bottom: 8, right: 8, zIndex: 9999,
                background: 'var(--pm-on-solid)', color: 'var(--pm-accent-2-ink)', border: '1px solid var(--pm-text)',
                borderRadius: 6, padding: '4px 10px', fontSize: 12, fontFamily: 'sans-serif',
              }}
            >
              demo data
            </div>
          )}
        </NotificationProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
