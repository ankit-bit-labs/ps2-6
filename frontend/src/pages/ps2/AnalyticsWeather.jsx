import React, { useEffect, useMemo, useState } from "react";
import {
  Thermometer,
  Droplets,
  CloudRain,
  Wind,
  Sun,
  CloudSun,
  RefreshCw,
  MapPin,
  Link2,
} from "lucide-react";
import { aggregateSeries, computePearsonCorrelation } from "../../utils/analyticsUtils.js";
import { DualAxisWeatherChart } from "../../components/ps2/AnalyticsCharts.jsx";
import { DataNotice, KpiCard } from "../../components/ps2/AnalyticsUI.jsx";

function WeatherIcon({ condition = "", size = 24 }) {
  const c = condition.toLowerCase();
  if (c.includes("rain") || c.includes("shower") || c.includes("drizzle") || c.includes("thunder")) {
    return <CloudRain size={size} />;
  }
  if (c.includes("cloud") || c.includes("overcast") || c.includes("fog")) {
    return <CloudSun size={size} />;
  }
  return <Sun size={size} />;
}

export function WeatherMonitoring({
  areas,
  weather,
  settings,
  weatherSource,
  weatherLoading = false,
  weatherError = "",
  onRefreshWeather,
  onApplyWeatherConfig,
}) {
  const [provider, setProvider] = useState(settings?.weatherProvider || "sample");
  const [city, setCity] = useState(settings?.weatherCity || "");
  const [apiUrl, setApiUrl] = useState(settings?.weatherApiUrl || "");

  useEffect(() => {
    setProvider(settings?.weatherProvider || "sample");
    setCity(settings?.weatherCity || "");
    setApiUrl(settings?.weatherApiUrl || "");
  }, [settings?.weatherProvider, settings?.weatherCity, settings?.weatherApiUrl]);

  const combinedData = useMemo(() => {
    const count = weather.daily.length;
    const dailyDemand = aggregateSeries(areas, "daily", Math.max(5, Math.min(30, count)));
    const offset = Math.max(0, dailyDemand.length - count);
    return weather.daily.map((w, idx) => ({
      label: w.label,
      temperature: w.temperature,
      humidity: w.humidity,
      rainfall: w.rainfall,
      windSpeed: w.windSpeed,
      demandMw: Number(((dailyDemand[offset + idx]?.peakDemandKw || dailyDemand[dailyDemand.length - 1]?.peakDemandKw || 0) / 1000).toFixed(2)),
    }));
  }, [areas, weather]);

  const correlation = useMemo(() => {
    const temps = combinedData.map((d) => d.temperature);
    const demands = combinedData.map((d) => d.demandMw);
    return computePearsonCorrelation(temps, demands);
  }, [combinedData]);

  const maxTempDay = useMemo(
    () =>
      combinedData.reduce(
        (best, d) => (d.temperature > best.temperature ? d : best),
        combinedData[0]
      ),
    [combinedData]
  );

  const handleApply = async (e) => {
    e.preventDefault();
    await onApplyWeatherConfig({
      weatherProvider: provider,
      weatherCity: city.trim(),
      weatherApiUrl: apiUrl.trim(),
    });
  };

  const corrLabel =
    correlation >= 0.7
      ? "Strong positive relationship"
      : correlation >= 0.4
      ? "Moderate positive relationship"
      : correlation >= 0.1
      ? "Weak positive relationship"
      : "Low / inverse relationship";

  return (
    <div className="stack page-enter" style={{ gap: 20 }}>
      <div className="flex-between">
        <div style={{ flex: 1, minWidth: 240 }}>
          <DataNotice variant={weatherError ? "warn" : "info"}>
            <strong>
              {weatherSource === "live"
                ? `Live Weather Active (${weather.providerLabel || "API"}):`
                : "Sample Weather Data:"}
            </strong>{" "}
            {weatherError
              ? weatherError
              : weatherSource === "live"
              ? `Showing real weather for ${weather.location}${weather.updatedAt ? ` · Updated ${weather.updatedAt}` : ""}.`
              : "Connect a live city or paste any supported Weather API URL below to display real weather automatically."}
          </DataNotice>
        </div>
        <div className="flex-row">
          <button
            type="button"
            className="btn btn-sm"
            onClick={onRefreshWeather}
            disabled={weatherLoading || provider === "sample"}
          >
            <RefreshCw size={14} />
            {weatherLoading ? "Loading..." : "Refresh Weather"}
          </button>
        </div>
      </div>

      {/* Weather API Source & Location Panel */}
      <form className="glass-card stack" onSubmit={handleApply} style={{ gap: 14 }}>
        <div className="flex-between">
          <div>
            <h2 className="card-title">Weather API Source</h2>
            <p className="card-subtitle">
              Choose a free live city lookup or paste a custom Weather API URL (Open-Meteo, OpenWeatherMap, WeatherAPI, or custom JSON).
            </p>
          </div>
          <div className="segmented" role="tablist" aria-label="Weather data source">
            {[
              { id: "sample", label: "Sample Data" },
              { id: "open-meteo", label: "Live City" },
              { id: "custom-url", label: "Custom API URL" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={provider === opt.id}
                className={`segmented-btn ${provider === opt.id ? "active" : ""}`}
                onClick={() => setProvider(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-bar" style={{ alignItems: "flex-end" }}>
          {provider === "open-meteo" && (
            <div className="field" style={{ flex: 1, minWidth: 220 }}>
              <label className="field-label" htmlFor="wm-city">
                City / Location (Open-Meteo, no API key needed)
              </label>
              <div className="search-box">
                <MapPin size={15} className="search-icon" />
                <input
                  id="wm-city"
                  type="text"
                  className="input search-input"
                  placeholder="e.g. Bhubaneswar, Mumbai, Delhi, Bengaluru, London"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          {provider === "custom-url" && (
            <>
              <div className="field" style={{ flex: 1.8, minWidth: 240 }}>
                <label className="field-label" htmlFor="wm-url">
                  Weather API Endpoint URL
                </label>
                <div className="search-box">
                  <Link2 size={15} className="search-icon" />
                  <input
                    id="wm-url"
                    type="url"
                    className="input search-input"
                    placeholder="https://api.open-meteo.com/v1/forecast?... or your /api/weather URL"
                    value={apiUrl}
                    onChange={(e) => setApiUrl(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="field" style={{ flex: 0.7, minWidth: 160 }}>
                <label className="field-label" htmlFor="wm-label">
                  Display Label (optional)
                </label>
                <input
                  id="wm-label"
                  type="text"
                  className="input"
                  placeholder="e.g. Substation Zone A"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
            </>
          )}

          {provider === "sample" && (
            <div style={{ flex: 1, fontSize: 13, color: "var(--text-muted)", paddingBottom: 8 }}>
              Currently displaying built-in sample weather records. Select <strong style={{ color: "var(--text-primary)" }}>Live City</strong> or <strong style={{ color: "var(--text-primary)" }}>Custom API URL</strong> to fetch live weather.
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={weatherLoading}>
            {weatherLoading
              ? "Fetching..."
              : provider === "sample"
              ? "Use Sample Data"
              : "Connect & Load Weather"}
          </button>
        </div>
      </form>

      {/* Weather Metrics */}
      <section className="grid grid-kpi-mobile-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
        <KpiCard
          label="Temperature"
          value={`${weather.current.temperature}`}
          unit="°C"
          note={`Feels like ${weather.current.feelsLike}°C`}
          icon={Thermometer}
          iconTone="orange"
        />
        <KpiCard
          label="Humidity"
          value={`${weather.current.humidity}`}
          unit="%"
          note="Relative atmospheric moisture"
          icon={Droplets}
          iconTone="cyan"
        />
        <KpiCard
          label="Rainfall"
          value={`${weather.current.rainfall}`}
          unit="mm"
          note="Current precipitation"
          icon={CloudRain}
          iconTone="blue"
        />
        <KpiCard
          label="Wind Speed"
          value={`${weather.current.windSpeed}`}
          unit="km/h"
          note="Surface wind velocity"
          icon={Wind}
          iconTone="green"
        />
        <KpiCard
          label="Current Condition"
          value={weather.current.condition.split(" ")[0]}
          note={weather.current.condition}
          icon={Sun}
          iconTone="yellow"
        />
      </section>

      {/* Dual Axis Weather vs Electricity Demand Chart */}
      <section className="glass-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Temperature Trends vs Electricity Peak Demand (30 Days)</h3>
            <p className="card-subtitle">
              Comparing daily ambient temperature (°C) for {weather.location} against combined system peak demand (MW)
            </p>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Pearson Correlation (r)</div>
            <div
              className="tabular"
              style={{
                fontSize: 20,
                fontWeight: 600,
                color: correlation >= 0.4 ? "var(--accent-cyan)" : "var(--text-primary)",
              }}
            >
              {correlation}
            </div>
          </div>
        </div>

        <DualAxisWeatherChart data={combinedData} height={330} />

        <div className="summary-strip" style={{ marginTop: 18 }}>
          <div className="summary-item">
            <span className="summary-label">Observed Link</span>
            <span className="summary-val" style={{ fontFamily: "var(--font-body)", fontSize: 14 }}>
              {corrLabel}
            </span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Warmest Day in Series</span>
            <span className="summary-val">
              {maxTempDay?.temperature}°C ({maxTempDay?.label})
            </span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Demand on Warmest Day</span>
            <span className="summary-val">{maxTempDay?.demandMw} MW</span>
          </div>
        </div>
      </section>

      {/* 5-Day Forecast & Analytical Impact */}
      <section className="grid grid-equal-split">
        <div className="glass-card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>
            {weatherSource === "live"
              ? `5-Day Forecast · ${weather.location}`
              : "5-Day Sample Weather Forecast"}
          </h3>
          <div className="stack" style={{ gap: 10 }}>
            {weather.forecast.map((f) => (
              <div
                key={f.day}
                className="flex-between"
                style={{
                  padding: "10px 14px",
                  borderRadius: 12,
                  background: "color-mix(in srgb, var(--pm-sidebar-bg) 55%, transparent)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <div className="flex-row" style={{ gap: 12 }}>
                  <WeatherIcon condition={f.condition} size={20} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>{f.day}</div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{f.condition}</div>
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="tabular" style={{ fontWeight: 600 }}>
                    {f.high}° / {f.low}°C
                  </div>
                  <div style={{ fontSize: 11.5, color: "var(--accent-cyan)" }}>
                    {f.rainChance}% rain chance
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card">
          <h3 className="card-title" style={{ marginBottom: 12 }}>How Weather Influences Grid Demand</h3>
          <div className="stack" style={{ gap: 12, fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.6 }}>
            <p>
              <strong style={{ color: "var(--text-primary)" }}>Cooling Load Sensitivity:</strong>{" "}
              When ambient temperatures rise above 30°C, residential air-conditioning and commercial
              HVAC chillers operate longer duty cycles, increasing afternoon and evening coincident
              peaks.
            </p>
            <p>
              <strong style={{ color: "var(--text-primary)" }}>Humidity Effects:</strong> Higher
              humidity elevates perceived heat index and latent cooling demand, even when dry-bulb
              temperatures appear steady.
            </p>
            <p>
              <strong style={{ color: "var(--text-primary)" }}>Rainfall &amp; Cloud Cover:</strong>{" "}
              Showers typically reduce solar irradiance and ambient heat, softening cooling demand
              while occasionally increasing daytime lighting demand across commercial corridors.
            </p>
            <p>
              <strong style={{ color: "var(--text-primary)" }}>Wind &amp; Thermal Rating:</strong>{" "}
              Higher wind speeds assist passive cooling of overhead conductors and outdoor
              transformer radiators during sustained peak intervals.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
