import React, { useState } from "react";
import { Save, RotateCcw, Download, Server } from "lucide-react";
import { DIVISIONS } from "../../services/analyticsDemoData.js";
import { downloadTextFile } from "../../utils/analyticsUtils.js";
import { getApiEndpointConfig } from "../../services/analyticsApiAdapter.js";
import { DataNotice, SafeAvatar } from "../../components/ps2/AnalyticsUI.jsx";

export function AccountSettings({
  portalState,
  onSaveProfile,
  onSaveSettings,
  onResetDemoData,
  onNotify,
}) {
  const [profileForm, setProfileForm] = useState(portalState.profile);
  const [settingsForm, setSettingsForm] = useState(portalState.settings);

  const apiConfig = getApiEndpointConfig(settingsForm);

  const handleSaveAll = (e) => {
    e.preventDefault();
    onSaveProfile(profileForm);
    onSaveSettings(settingsForm);
    onNotify("Profile and portal preferences saved to localStorage.", "success");
  };

  const handleExportSnapshot = () => {
    downloadTextFile(
      "power_monitor_demo_snapshot.json",
      JSON.stringify(portalState, null, 2),
      "application/json"
    );
    onNotify("Exported complete portal state as JSON.", "success");
  };

  return (
    <form className="stack page-enter" style={{ gap: 20 }} onSubmit={handleSaveAll}>
      <DataNotice>
        <strong>Local Persistence &amp; Backend Readiness:</strong> Profile and settings are saved
        in browser <code>localStorage</code>. Configure a REST backend URL below whenever you are
        ready to connect this frontend to a live server.
      </DataNotice>

      <section className="grid grid-equal-split">
        {/* Analyst Profile */}
        <div className="glass-card stack">
          <div className="flex-row" style={{ gap: 14 }}>
            <SafeAvatar src={profileForm.avatar} name={profileForm.name} size={56} />
            <div>
              <h2 className="card-title">Analyst Profile</h2>
              <p className="card-subtitle">Shown on the personalized Home Dashboard welcome card.</p>
            </div>
          </div>

          <div className="grid grid-cols-2">
            <div className="field">
              <label className="field-label" htmlFor="as-name">Analyst Name</label>
              <input
                id="as-name"
                className="input"
                value={profileForm.name}
                onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="as-emp">Employee ID</label>
              <input
                id="as-emp"
                className="input tabular"
                value={profileForm.employeeId}
                onChange={(e) => setProfileForm((p) => ({ ...p, employeeId: e.target.value }))}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="as-desig">Designation</label>
              <input
                id="as-desig"
                className="input"
                value={profileForm.designation}
                onChange={(e) => setProfileForm((p) => ({ ...p, designation: e.target.value }))}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="as-dept">Department</label>
              <input
                id="as-dept"
                className="input"
                value={profileForm.department}
                onChange={(e) => setProfileForm((p) => ({ ...p, department: e.target.value }))}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="as-div">Assigned Division</label>
              <select
                id="as-div"
                className="select"
                value={profileForm.division}
                onChange={(e) => setProfileForm((p) => ({ ...p, division: e.target.value }))}
              >
                {DIVISIONS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="as-email">Email</label>
              <input
                id="as-email"
                type="email"
                className="input"
                value={profileForm.email}
                onChange={(e) => setProfileForm((p) => ({ ...p, email: e.target.value }))}
              />
            </div>
          </div>
        </div>

        {/* Display Units & Thresholds */}
        <div className="glass-card stack">
          <div>
            <h2 className="card-title">Analytics Preferences</h2>
            <p className="card-subtitle">Units and alert thresholds apply instantaneously across all charts.</p>
          </div>

          <div className="grid grid-cols-2">
            <div className="field">
              <label className="field-label" htmlFor="as-energy">Energy Unit</label>
              <select
                id="as-energy"
                className="select"
                value={settingsForm.energyUnit}
                onChange={(e) => setSettingsForm((s) => ({ ...s, energyUnit: e.target.value }))}
              >
                <option value="kWh">Kilowatt-hours (kWh)</option>
                <option value="MWh">Megawatt-hours (MWh)</option>
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="as-demand">Demand Unit</label>
              <select
                id="as-demand"
                className="select"
                value={settingsForm.demandUnit}
                onChange={(e) => setSettingsForm((s) => ({ ...s, demandUnit: e.target.value }))}
              >
                <option value="MW">Megawatts (MW)</option>
                <option value="kW">Kilowatts (kW)</option>
              </select>
            </div>
          </div>

          <div className="field field-full">
            <label className="field-label" htmlFor="as-threshold">
              Default Transformer Safe Load Threshold:{" "}
              <strong className="tabular" style={{ color: "var(--accent-cyan)" }}>
                {settingsForm.safeLoadThreshold}%
              </strong>
            </label>
            <input
              id="as-threshold"
              type="range"
              min="60"
              max="98"
              value={settingsForm.safeLoadThreshold}
              onChange={(e) =>
                setSettingsForm((s) => ({ ...s, safeLoadThreshold: Number(e.target.value) }))
              }
              className="range-input"
            />
          </div>

          <div className="field field-full">
            <label className="field-label" htmlFor="as-wx-provider">Weather Data Source</label>
            <select
              id="as-wx-provider"
              className="select"
              value={settingsForm.weatherProvider || "sample"}
              onChange={(e) =>
                setSettingsForm((s) => ({ ...s, weatherProvider: e.target.value }))
              }
            >
              <option value="sample">Sample Weather Data</option>
              <option value="open-meteo">Live City Weather (Open-Meteo, no key needed)</option>
              <option value="custom-url">Custom Weather API URL</option>
            </select>
          </div>

          {settingsForm.weatherProvider === "open-meteo" && (
            <div className="field field-full">
              <label className="field-label" htmlFor="as-wx-city">Weather City / Location</label>
              <input
                id="as-wx-city"
                type="text"
                className="input"
                placeholder="e.g. Bhubaneswar, Mumbai, Delhi, London"
                value={settingsForm.weatherCity || ""}
                onChange={(e) => setSettingsForm((s) => ({ ...s, weatherCity: e.target.value }))}
              />
            </div>
          )}

          {settingsForm.weatherProvider === "custom-url" && (
            <div className="field field-full">
              <label className="field-label" htmlFor="as-weather">
                Weather API JSON Endpoint (Open-Meteo, OpenWeatherMap, WeatherAPI, or custom JSON)
              </label>
              <input
                id="as-weather"
                type="url"
                className="input"
                placeholder="https://your-backend.example/api/weather"
                value={settingsForm.weatherApiUrl || ""}
                onChange={(e) => setSettingsForm((s) => ({ ...s, weatherApiUrl: e.target.value }))}
              />
            </div>
          )}
        </div>
      </section>

      {/* Backend Connector Readiness */}
      <section className="glass-card stack">
        <div className="flex-row" style={{ gap: 10 }}>
          <Server size={18} style={{ color: "var(--accent-cyan)" }} />
          <div>
            <h3 className="card-title">Future Backend Integration Endpoints</h3>
            <p className="card-subtitle">
              All data reads/writes go through <code>src/services/apiAdapter.js</code> for seamless backend hookup.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2">
          <div className="field">
            <label className="field-label" htmlFor="as-mode">Data Source Mode</label>
            <select
              id="as-mode"
              className="select"
              value={settingsForm.backendMode}
              onChange={(e) => setSettingsForm((s) => ({ ...s, backendMode: e.target.value }))}
            >
              <option value="demo-local">Demo Mode (localStorage)</option>
              <option value="rest-api">Connected REST API (when deployed)</option>
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="as-base">Backend Base URL</label>
            <input
              id="as-base"
              type="url"
              className="input"
              placeholder="https://api.power-monitor.example"
              value={settingsForm.backendBaseUrl}
              onChange={(e) => setSettingsForm((s) => ({ ...s, backendBaseUrl: e.target.value }))}
            />
          </div>
        </div>

        <div className="detail-kv" style={{ marginTop: 4 }}>
          {Object.entries(apiConfig.endpoints).slice(0, 6).map(([key, url]) => (
            <div className="kv-item" key={key}>
              <span className="kv-label">{key}</span>
              <span className="kv-value tabular" style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                {settingsForm.backendBaseUrl ? url : `/api/${key}`}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Actions */}
      <div className="flex-between">
        <div className="flex-row">
          <button type="button" className="btn" onClick={handleExportSnapshot}>
            <Download size={15} />
            Export JSON Data
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              onResetDemoData();
              onNotify("Demo dataset restored to initial values.", "info");
            }}
          >
            <RotateCcw size={15} />
            Reset Demo Data
          </button>
        </div>

        <button type="submit" className="btn btn-primary btn-prominent">
          <Save size={16} />
          Save Account &amp; Settings
        </button>
      </div>
    </form>
  );
}
