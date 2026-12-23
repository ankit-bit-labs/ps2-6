import React, { useCallback, useEffect, useState } from "react";
import "../../styles/ps2/analytics-module.css";
import { createInitialDemoDataset } from "../../services/analyticsDemoData.js";
import { ps6Service } from "../../services/ps6Service.js";
import {
  fetchConfiguredWeather,
  loadPortalState,
  loadSession,
  resetPortalState,
  savePortalState,
  saveSession,
} from "../../services/analyticsApiAdapter.js";
import { Sidebar } from "../../components/ps2/AnalyticsSidebar.jsx";
import { MobileBottomNav } from "../../components/ps2/AnalyticsMobileBottomNav.jsx";
import { TopBar } from "../../components/ps2/AnalyticsTopBar.jsx";
import { Modal, ToastContainer } from "../../components/ps2/AnalyticsUI.jsx";
import { HomeDashboard } from "./AnalyticsHome.jsx";
import { ConsumptionAnalytics } from "./AnalyticsConsumption.jsx";
import { DeepAnalysis } from "./AnalyticsDeepAnalysis.jsx";
import { PeakDemandAnalysis } from "./AnalyticsPeakDemand.jsx";
import { FraudAnalysis } from "./AnalyticsFraud.jsx";
import { TransformerMonitoring } from "./AnalyticsTransformer.jsx";
import { WeatherMonitoring } from "./AnalyticsWeather.jsx";
import { FileTransfer } from "./AnalyticsFileTransfer.jsx";
import { AccountSettings } from "./AnalyticsAccountSettings.jsx";
import { AuthScreen } from "./AnalyticsAuthScreen.jsx";

export function PortalApp({ embedded = false, page, onNavigate } = {}) {
  const [portalState, setPortalState] = useState(() => loadPortalState());
  const [session, setSession] = useState(() =>
    embedded ? { isAuthenticated: true } : loadSession()
  );
  const [activePage, setActivePage] = useState(page || "home");
  const [routeContext, setRouteContext] = useState({});
  const [now, setNow] = useState(() => new Date());
  const [weatherSource, setWeatherSource] = useState("sample");
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState("");
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  // Persist portal state to localStorage on every change
  useEffect(() => {
    savePortalState(portalState);
  }, [portalState]);

  useEffect(() => {
    if (!embedded) saveSession(session);
  }, [session, embedded]);

  // Keep the embedded view in sync with the unified router page prop.
  useEffect(() => {
    if (embedded && page && page !== activePage) {
      setActivePage(page);
      setRouteContext({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, embedded]);

  // Live clock tick
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const notify = useCallback((message, tone = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleNavigate = (pageId, context = {}) => {
    setActivePage(pageId);
    setRouteContext(context);
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (onNavigate) onNavigate(pageId, context);
  };

  const handleJumpToResult = (targetPage, payload) => {
    handleNavigate(targetPage, payload);
  };

  const handleUpdateConsumerStatus = (consumerId, newStatus) => {
    setPortalState((prev) => ({
      ...prev,
      consumers: prev.consumers.map((c) =>
        c.id === consumerId ? { ...c, status: newStatus } : c
      ),
    }));
  };

  const handleUpdateThreshold = (newThreshold) => {
    setPortalState((prev) => ({
      ...prev,
      settings: { ...prev.settings, safeLoadThreshold: newThreshold },
    }));
  };

  const handleAddTransfer = (record) => {
    setPortalState((prev) => ({
      ...prev,
      transfers: [record, ...prev.transfers],
    }));
  };

  const handleUpdateTransferStatus = (id, status) => {
    setPortalState((prev) => ({
      ...prev,
      transfers: prev.transfers.map((t) => (t.id === id ? { ...t, status } : t)),
    }));
  };

  const handleDeleteTransfer = (id) => {
    setPortalState((prev) => ({
      ...prev,
      transfers: prev.transfers.filter((t) => t.id !== id),
    }));
  };

  const handleSaveProfile = (profile) => {
    setPortalState((prev) => ({ ...prev, profile }));
  };

  const handleRefreshWeather = useCallback(
    async (overrideSettings, { silent = false } = {}) => {
      const targetSettings = overrideSettings || portalState.settings;
      if (targetSettings.weatherProvider === "sample") {
        setWeatherSource("sample");
        setWeatherError("");
        return;
      }

      setWeatherLoading(true);
      setWeatherError("");
      const res = await fetchConfiguredWeather(targetSettings);
      setWeatherLoading(false);

      if (res.ok && res.data) {
        setWeatherSource("live");
        setPortalState((prev) => ({
          ...prev,
          weather: {
            ...prev.weather,
            location: res.data.location || prev.weather.location,
            updatedAt: res.data.updatedAt || prev.weather.updatedAt,
            providerLabel: res.data.providerLabel || "Live Weather API",
            current: {
              ...prev.weather.current,
              ...res.data.current,
            },
            forecast: res.data.forecast || prev.weather.forecast,
            daily: res.data.daily || prev.weather.daily,
          },
        }));
        if (!silent) {
          notify(`Live weather loaded for ${res.data.location}.`, "success");
        }
      } else {
        setWeatherSource("sample");
        setWeatherError(res.reason);
        if (!silent) {
          notify(res.reason, "warning");
        }
      }
    },
    [portalState.settings, notify]
  );

  // Auto-fetch live weather on boot whenever a live provider or URL is already saved
  useEffect(() => {
    const provider = portalState.settings.weatherProvider;
    const hasConfig =
      (provider === "open-meteo" && portalState.settings.weatherCity?.trim()) ||
      (provider === "custom-url" && portalState.settings.weatherApiUrl?.trim()) ||
      (!provider && portalState.settings.weatherApiUrl?.trim());
    if (hasConfig) {
      handleRefreshWeather(portalState.settings, { silent: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveSettings = (nextSettings) => {
    const weatherChanged =
      nextSettings.weatherProvider !== portalState.settings.weatherProvider ||
      nextSettings.weatherCity !== portalState.settings.weatherCity ||
      nextSettings.weatherApiUrl !== portalState.settings.weatherApiUrl;

    setPortalState((prev) => ({ ...prev, settings: nextSettings }));

    if (weatherChanged) {
      if (nextSettings.weatherProvider === "sample") {
        setWeatherSource("sample");
        setWeatherError("");
        notify("Switched back to sample weather data.", "info");
      } else {
        handleRefreshWeather(nextSettings);
      }
    }
  };

  const handleApplyWeatherConfig = async (weatherPatch) => {
    const nextSettings = { ...portalState.settings, ...weatherPatch };
    setPortalState((prev) => ({ ...prev, settings: nextSettings }));
    if (nextSettings.weatherProvider === "sample") {
      const sampleWeather = createInitialDemoDataset().weather;
      setPortalState((prev) => ({
        ...prev,
        settings: nextSettings,
        weather: sampleWeather,
      }));
      setWeatherSource("sample");
      setWeatherError("");
      notify("Reverted to clearly labelled sample weather data.", "info");
      return;
    }
    await handleRefreshWeather(nextSettings);
  };

  const handleResetDemoData = () => {
    ps6Service.resetDemo();
    const fresh = resetPortalState();
    setPortalState(fresh);
    setWeatherSource("sample");
    setWeatherError("");
  };

  const confirmLogout = () => {
    setLogoutModalOpen(false);
    setSession({ isAuthenticated: false, signedOutAt: new Date().toISOString() });
  };

  const handleSignIn = (empId) => {
    setPortalState((prev) => ({
      ...prev,
      profile: { ...prev.profile, employeeId: empId },
    }));
    setSession({ isAuthenticated: true, signedInAt: new Date().toISOString() });
    setActivePage("home");
    notify(`Signed in as ${portalState.profile.name}.`, "success");
  };

  if (!embedded && !session.isAuthenticated) {
    return (
      <div className="module-analytics">
        <AuthScreen profile={portalState.profile} onSignIn={handleSignIn} />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  return (
    <div className={`module-analytics${embedded ? " pm-embedded" : ""}`}>
      <div className="app-shell">
        {!embedded && (
          <Sidebar
            activePage={activePage}
            onNavigate={handleNavigate}
            profile={portalState.profile}
            onLogout={() => setLogoutModalOpen(true)}
          />
        )}

        <div className="main-wrapper">
          {!embedded && (
            <TopBar
              activePage={activePage}
              now={now}
              areas={portalState.areas}
              consumers={portalState.consumers}
              transformers={portalState.transformers}
              transfers={portalState.transfers}
              onJumpToResult={handleJumpToResult}
            />
          )}

          <main className="main-content">
          {activePage === "home" && (
            <HomeDashboard
              profile={portalState.profile}
              settings={portalState.settings}
              areas={portalState.areas}
              transformers={portalState.transformers}
              weather={portalState.weather}
              weatherSource={weatherSource}
              now={now}
              onOpenArea={(areaId) => handleNavigate("deep", { areaId })}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === "consumption" && (
            <ConsumptionAnalytics
              areas={portalState.areas}
              settings={portalState.settings}
              onNotify={notify}
            />
          )}

          {activePage === "deep" && (
            <DeepAnalysis
              areas={portalState.areas}
              transformers={portalState.transformers}
              settings={portalState.settings}
              initialSelectedAreaId={routeContext.areaId}
            />
          )}

          {activePage === "peak" && (
            <PeakDemandAnalysis
              areas={portalState.areas}
              settings={portalState.settings}
            />
          )}

          {activePage === "fraud" && (
            <FraudAnalysis
              consumers={portalState.consumers}
              onUpdateConsumerStatus={handleUpdateConsumerStatus}
              initialSearch={routeContext.search || ""}
              onNotify={notify}
            />
          )}

          {activePage === "transformers" && (
            <TransformerMonitoring
              transformers={portalState.transformers}
              settings={portalState.settings}
              onUpdateThreshold={handleUpdateThreshold}
              initialTransformerId={routeContext.transformerId}
            />
          )}

          {activePage === "weather" && (
            <WeatherMonitoring
              areas={portalState.areas}
              weather={portalState.weather}
              settings={portalState.settings}
              weatherSource={weatherSource}
              weatherLoading={weatherLoading}
              weatherError={weatherError}
              onRefreshWeather={() => handleRefreshWeather(portalState.settings)}
              onApplyWeatherConfig={handleApplyWeatherConfig}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === "transfer" && (
            <FileTransfer
              transfers={portalState.transfers}
              profile={portalState.profile}
              onAddTransfer={handleAddTransfer}
              onUpdateTransferStatus={handleUpdateTransferStatus}
              onDeleteTransfer={handleDeleteTransfer}
              initialSearch={routeContext.search || ""}
              onNotify={notify}
            />
          )}

          {activePage === "settings" && (
            <AccountSettings
              portalState={portalState}
              onSaveProfile={handleSaveProfile}
              onSaveSettings={handleSaveSettings}
              onResetDemoData={handleResetDemoData}
              onNotify={notify}
            />
          )}
        </main>
        </div>

        {/* Fixed Bottom Navigation Bar for Mobile (hidden when embedded in unified shell) */}
        {!embedded && (
          <MobileBottomNav
            activePage={activePage}
            onNavigate={handleNavigate}
            onLogout={() => setLogoutModalOpen(true)}
          />
        )}

        {!embedded && logoutModalOpen && (
          <Modal
            title="Sign Out of Smart Utility Management System?"
            subtitle="Your local demo records and preferences remain saved in this browser."
            onClose={() => setLogoutModalOpen(false)}
            footer={
              <>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setLogoutModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="button" className="btn btn-danger" onClick={confirmLogout}>
                  Confirm Logout
                </button>
              </>
            }
          >
            <p style={{ fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.6 }}>
              Signed in as <strong style={{ color: "var(--text-primary)" }}>{portalState.profile.name}</strong>{" "}
              ({portalState.profile.employeeId}). You can sign right back in from the portal sign-in screen.
            </p>
          </Modal>
        )}

        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    </div>
  );
}
