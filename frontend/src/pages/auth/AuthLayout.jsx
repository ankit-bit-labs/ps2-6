import '../../styles/auth/login.css';
import ThemeToggle from '../../components/ui/ThemeToggle.jsx';

const FEATURES = [
  'Consumption, meter and anomaly analytics for consumers and analysts',
  'Complaint-to-resolution workflow for grievance teams and field staff',
  'Authority dashboards for grid oversight, reporting and compliance',
];

/**
 * Split auth layout: brand panel (real Ashoka Chakra artwork) on the left,
 * form panel on the right. ThemeToggle sits top-right of the form panel.
 */
export default function AuthLayout({ children }) {
  return (
    <div className="auth-split">
      <aside className="auth-brand" aria-hidden="true">
        <div className="auth-brand-plate">
          <img
            src="/assets/ashoka-chakra.png"
            alt=""
            className="auth-chakra"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        </div>
        <div className="auth-brand-copy">
          <p className="auth-brand-kicker">Odisha Power Utility</p>
          <h1 className="auth-brand-name">Power Monitor</h1>
          <p className="auth-brand-tagline">
            Unified grid suite for electricity consumers, field teams and the department
          </p>
          <ul className="auth-brand-features">
            {FEATURES.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      </aside>

      <main className="auth-form-panel">
        <div className="auth-form-topbar">
          <ThemeToggle />
        </div>
        <div className="auth-form-body">{children}</div>
        <footer className="auth-footer">
          Prototype built for the Odisha Energy Innovation Hackathon 2027.
          Not an official government portal. Demo data only.
        </footer>
      </main>
    </div>
  );
}
