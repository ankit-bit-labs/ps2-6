import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';
import { NotificationProvider } from './context/NotificationContext.jsx';
import AppRoutes from './routes/AppRoutes.jsx';
import ApiStatusBanner from './components/common/ApiStatusBanner.jsx';

/**
 * Unified Power Monitor frontend entry tree:
 * BrowserRouter → AuthProvider (unified demo session) → LanguageProvider
 * (shared language preference) → NotificationProvider (toasts + inbox) →
 * AppRoutes (protected role-based workspaces).
 */
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LanguageProvider>
          <NotificationProvider>
            <ApiStatusBanner />
            <AppRoutes />
          </NotificationProvider>
        </LanguageProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
