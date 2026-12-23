import React, { useState } from "react";
import { Zap, LogIn } from "lucide-react";
import { SUBSTATION_BANNER_URL } from "../../services/analyticsDemoData.js";

export function AuthScreen({ profile, onSignIn }) {
  const [employeeId, setEmployeeId] = useState(profile.employeeId || "EMP-EL-4082");
  const [password, setPassword] = useState("••••••••");
  const [bgFailed, setBgFailed] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSignIn(employeeId.trim() || profile.employeeId);
  };

  return (
    <main className="auth-screen">
      <div className="auth-visual">
        {!bgFailed && (
          <img
            src={SUBSTATION_BANNER_URL}
            alt="High-voltage electrical substation at twilight"
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
          />
        )}
        <div className="auth-scrim" />
        <div className="auth-visual-copy">
          <div className="flex-row" style={{ gap: 10, marginBottom: 14 }}>
            <div className="brand-mark">
              <img src="/logo.png" alt="Smart Utility Management System logo" />
            </div>
            <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: "0.02em" }}>
              Smart Utility Management System
            </span>
          </div>
          <h1 style={{ fontSize: "clamp(28px, 3vw, 40px)", lineHeight: 1.15, marginBottom: 12 }}>
            Analytics Portal for Electricity Grid Operations
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 15, lineHeight: 1.6 }}>
            Monitor total demand, compare area peak loads, review consumption gaps, track
            transformer thresholds, and transfer analytical reports to department authorities.
          </p>
        </div>
      </div>

      <div className="auth-panel">
        <form className="glass-card auth-card" onSubmit={handleSubmit}>
          <div>
            <h2 style={{ fontSize: 22, fontWeight: 700 }}>Sign In to Portal</h2>
            <p className="card-subtitle" style={{ marginTop: 4 }}>
              Session signed out. Sign back in using the pre-filled demo analyst credentials.
            </p>
          </div>

          <div className="field field-full">
            <label className="field-label" htmlFor="auth-emp">Employee ID</label>
            <input
              id="auth-emp"
              type="text"
              className="input tabular"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              required
            />
          </div>

          <div className="field field-full">
            <label className="field-label" htmlFor="auth-pw">Passcode (Demo)</label>
            <input
              id="auth-pw"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-prominent" style={{ width: "100%" }}>
            <LogIn size={16} />
            Enter Analytics Portal
          </button>

          <p style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.5 }}>
            Demo authentication runs locally in your browser via <code>localStorage</code>. Connect
            your identity provider when deploying a production backend.
          </p>
        </form>
      </div>
    </main>
  );
}
