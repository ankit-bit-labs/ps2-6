import React, { useRef, useState } from "react";
import { Save, RotateCcw, Download, Upload } from "lucide-react";
import { Modal } from "../../components/ps6/GrievanceSharedUI.jsx";

export function SettingsPage({
  settings,
  onSaveSettings,
  onExportBackup,
  onImportBackup,
  onResetDemoData,
}) {
  const [form, setForm] = useState(settings);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const fileRef = useRef(null);

  const handleSave = (e) => {
    e.preventDefault();
    onSaveSettings(form);
  };

  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        onImportBackup(parsed);
      } catch {
        onImportBackup(null);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="page-enter">
      <div className="page-header">
        <div>
          <h2 className="page-title">Account &amp; Portal Settings</h2>
          <p className="page-desc">
            Manage Grievance Agent profile details, SLA preferences, and browser demo storage.
          </p>
        </div>
      </div>

      <div className="two-col-asymmetric">
        <section className="glass-card">
          <h3 className="card-title" style={{ marginBottom: 4 }}>Grievance Agent Profile</h3>
          <p className="card-subtitle" style={{ marginBottom: 16 }}>
            Displayed inside the portal sidebar and transfer records
          </p>
          <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="form-grid">
              <div className="field-group">
                <label className="field-label">Agent Full Name</label>
                <input
                  className="input"
                  value={form.agentName}
                  onChange={(e) => setForm({ ...form, agentName: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label className="field-label">Agent Badge ID</label>
                <input
                  className="input mono"
                  value={form.badgeId}
                  onChange={(e) => setForm({ ...form, badgeId: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label className="field-label">Official Email</label>
                <input
                  className="input"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label className="field-label">Contact Phone</label>
                <input
                  className="input mono"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label className="field-label">Control Circle / Region</label>
                <input
                  className="input"
                  value={form.region}
                  onChange={(e) => setForm({ ...form, region: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label className="field-label">Duty Shift</label>
                <input
                  className="input"
                  value={form.shift}
                  onChange={(e) => setForm({ ...form, shift: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label className="field-label">SLA Warning Threshold (Hours)</label>
                <input
                  type="number"
                  min="1"
                  className="input mono"
                  value={form.slaWarningHours ?? 4}
                  onChange={(e) => {
                    const val = Math.max(1, Number(e.target.value));
                    setForm({ ...form, slaWarningHours: val, slaHoursCritical: val });
                  }}
                />
              </div>
              <div className="field-group">
                <label className="field-label">High Priority SLA (Hours)</label>
                <input
                  type="number"
                  min="1"
                  className="input mono"
                  value={form.slaHoursHigh}
                  onChange={(e) => setForm({ ...form, slaHoursHigh: Number(e.target.value) })}
                />
              </div>
            </div>

            <label style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13 }}>
              <input
                type="checkbox"
                checked={Boolean(form.autoFlagDuplicates)}
                onChange={(e) => setForm({ ...form, autoFlagDuplicates: e.target.checked })}
              />
              Automatically highlight duplicate complaints during analysis
            </label>

            <div>
              <button type="submit" className="btn btn-primary">
                <Save size={15} /> Save Profile &amp; Settings
              </button>
            </div>
          </form>
        </section>

        <section className="glass-card" style={{ alignSelf: "start", display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <h3 className="card-title">Demo Data Storage</h3>
            <p className="card-subtitle">
              All portal data persists exclusively in browser localStorage. No backend database is connected.
            </p>
          </div>

          <button type="button" className="btn btn-secondary" onClick={onExportBackup}>
            <Download size={15} /> Export Full Backup (JSON)
          </button>

          <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
            <Upload size={15} /> Import Backup (JSON)
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            style={{ display: "none" }}
            onChange={handleImport}
          />

          <div style={{ borderTop: "1px solid color-mix(in srgb, var(--pm-border) 16%, transparent)", paddingTop: 14, marginTop: 4 }}>
            <p style={{ fontSize: 12.5, color: "var(--pm-border)", marginBottom: 10 }}>
              Restore all complaints, transformer records, employees, assignments, and transfers back to the default sample dataset.
            </p>
            <button type="button" className="btn btn-danger" style={{ width: "100%" }} onClick={() => setShowResetConfirm(true)}>
              <RotateCcw size={15} /> Reset to Default Demo Data
            </button>
          </div>
        </section>
      </div>

      {showResetConfirm && (
        <Modal
          title="Reset Demo Data?"
          subtitle="This replaces all current localStorage changes with the original sample dataset."
          narrow
          onClose={() => setShowResetConfirm(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowResetConfirm(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  onResetDemoData();
                  setShowResetConfirm(false);
                }}
              >
                Confirm Reset
              </button>
            </>
          }
        >
          <p style={{ fontSize: 13.5, color: "var(--pm-text-soft)" }}>
            Custom complaints, assignments, uploaded files, and edited employee records stored in this browser will be reset.
          </p>
        </Modal>
      )}
    </div>
  );
}
