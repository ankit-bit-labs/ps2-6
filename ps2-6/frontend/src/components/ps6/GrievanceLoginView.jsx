import React, { useState } from "react";
import { Zap, ShieldCheck } from "lucide-react";

export function LoginView({ defaultEmail, onLogin }) {
  const [email, setEmail] = useState(defaultEmail || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim()) {
      setError("Please enter your Grievance Agent email or ID.");
      return;
    }
    setError("");
    onLogin(email.trim());
  };

  return (
    <div className="login-shell">
      <div className="login-card">
        <div className="login-brand">
          <div className="brand-mark" aria-hidden="true">
            <img src="/logo.png" alt="" />
          </div>
          <div>
            <h1 className="brand-title" style={{ fontSize: 16, lineHeight: 1.25 }}>Smart Utility Management System</h1>
            <p className="brand-sub">Grievance Agent Management Portal</p>
          </div>
        </div>

        <p style={{ fontSize: 13.5, color: "var(--pm-muted)", marginBottom: 20 }}>
          Sign in to review electricity complaints, inspect transformer faults, dispatch ground-level crews, and coordinate departmental transfers.
        </p>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="field-group">
            <label className="field-label" htmlFor="login-email">Agent Email / Badge ID</label>
            <input
              id="login-email"
              type="text"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>

          {error && <div className="notice-banner danger">{error}</div>}

          <button type="submit" className="btn btn-primary" style={{ marginTop: 6, width: "100%" }}>
            <ShieldCheck size={16} />
            Sign In to Control Portal
          </button>
        </form>

        <div className="notice-banner" style={{ marginTop: 18 }}>
          <span>
            Frontend-only demo workspace. All complaint, map, weather, and billing records are DEMO DATA saved locally in your browser.
          </span>
        </div>
      </div>
    </div>
  );
}
