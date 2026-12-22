import { Link } from 'react-router-dom';
import { APP_NAME, APP_TAGLINE } from '../../utils/constants.js';

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="pm-shell-footer">
      <div>
        <strong>{APP_NAME}</strong> · {APP_TAGLINE} · © {year}
      </div>
      <div className="pm-footer-disclaimer">
        Prototype built for the Odisha Energy Innovation Hackathon 2027.
        Not an official government portal. Demo data only.
      </div>
      <div className="pm-footer-links">
        <Link to="/profile">Profile</Link>
        <Link to="/notifications">Notifications</Link>
        <Link to="/settings">Settings</Link>
        <span className="pm-footer-pill">Demo mode · Local data</span>
      </div>
    </footer>
  );
}
