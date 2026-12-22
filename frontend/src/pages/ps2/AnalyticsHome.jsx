import React, { useMemo, useState } from "react";
import {
  Zap,
  Users,
  Cpu,
  Activity,
  Gauge,
  MapPin,
  Sun,
  CloudRain,
  CloudSun,
  ArrowRight,
} from "lucide-react";
import {
  aggregateSeries,
  enrichAreas,
  formatDemand,
  formatEnergy,
  formatNumber,
  getTransformerAlertState,
} from "../../utils/analyticsUtils.js";
import { AreaTrendChart } from "../../components/ps2/AnalyticsCharts.jsx";
import { DataNotice, KpiCard, SafeAvatar } from "../../components/ps2/AnalyticsUI.jsx";

function WeatherIcon({ condition = "", size = 28 }) {
  const c = condition.toLowerCase();
  if (c.includes("rain") || c.includes("shower")) return <CloudRain size={size} />;
  if (c.includes("cloud")) return <CloudSun size={size} />;
  return <Sun size={size} />;
}

const CATEGORY_DEFS = [
  { key: "very-high", label: "Very High Consumption", color: "var(--pm-danger)", cssClass: "status-red" },
  { key: "high", label: "High Consumption", color: "var(--pm-warning)", cssClass: "status-orange" },
  { key: "medium", label: "Medium Consumption", color: "var(--pm-warning)", cssClass: "status-yellow" },
  { key: "low", label: "Low Consumption", color: "var(--pm-success)", cssClass: "status-green" },
];

export function HomeDashboard({
  profile,
  settings,
  areas,
  transformers,
  weather,
  weatherSource,
  now,
  onOpenArea,
  onNavigate,
}) {
  const [timeframe, setTimeframe] = useState("daily");
  const [selectedCategory, setSelectedCategory] = useState(null);

  const enriched = useMemo(() => enrichAreas(areas, timeframe, 30), [areas, timeframe]);

  const metrics = useMemo(() => {
    const totalConsumers = areas.reduce((s, a) => s + a.consumers, 0);
    const totalTransformers = transformers.length;
    const trfAlerts = transformers.filter(
      (t) => getTransformerAlertState(t, settings.safeLoadThreshold).isAlert
    ).length;

    const totalDailyLatestKwh = areas.reduce(
      (s, a) => s + (a.daily[a.daily.length - 1]?.consumptionKwh || 0),
      0
    );
    const currentPeakKw = areas.reduce(
      (s, a) => s + (a.daily[a.daily.length - 1]?.peakDemandKw || 0),
      0
    );
    const avgPerAreaKwh = areas.length ? totalDailyLatestKwh / areas.length : 0;

    return {
      totalConsumers,
      totalTransformers,
      trfAlerts,
      totalDailyLatestKwh,
      currentPeakKw,
      avgPerAreaKwh,
    };
  }, [areas, transformers, settings.safeLoadThreshold]);

  const totalEnergy = formatEnergy(metrics.totalDailyLatestKwh, settings.energyUnit);
  const avgEnergy = formatEnergy(metrics.avgPerAreaKwh, settings.energyUnit);
  const peakDemand = formatDemand(metrics.currentPeakKw, settings.demandUnit);

  const chartSeries = useMemo(() => {
    const agg = aggregateSeries(areas, timeframe, 30);
    return agg.map((pt) => ({
      label: pt.label,
      value:
        settings.energyUnit === "MWh"
          ? Number((pt.consumptionKwh / 1000).toFixed(2))
          : pt.consumptionKwh,
    }));
  }, [areas, timeframe, settings.energyUnit]);

  const categoryCounts = useMemo(() => {
    return CATEGORY_DEFS.map((def) => {
      const members = enriched.filter((a) => a.category.key === def.key);
      return { ...def, count: members.length, members };
    });
  }, [enriched]);

  const activeCategoryObj = categoryCounts.find((c) => c.key === selectedCategory) || null;

  const weatherImpactText =
    weather.current.temperature >= 31
      ? `At ${weather.current.temperature}°C, elevated air-conditioning and cooling demand typically drives afternoon and evening peak loads higher across commercial and residential feeders.`
      : weather.current.rainfall > 0
      ? `Recent rainfall (${weather.current.rainfall} mm) and cooler air moderate HVAC cooling demand, easing peak transformer stress relative to hotter days.`
      : `Moderate conditions (${weather.current.temperature}°C, ${weather.current.humidity}% humidity) support balanced base-load demand without acute weather-driven peaks.`;

  const timeStr = now.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  const dateStr = now.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="stack page-enter" style={{ gap: 20 }}>
      <DataNotice>
        <strong>Demo Data Active:</strong> All electricity consumption, consumer meter, transformer,
        and weather records shown here are sample figures stored locally for demonstration.
      </DataNotice>

      {/* Welcome Banner */}
      <section className="glass-card welcome-card">
        <div className="welcome-left">
          <SafeAvatar src={profile.avatar} name={profile.name} size={64} />
          <div style={{ minWidth: 0 }}>
            <h2 className="welcome-heading">Welcome back, {profile.name}</h2>
            <div className="welcome-meta">
              <span>{profile.employeeId}</span>
              <span className="meta-sep">·</span>
              <span>{profile.designation}</span>
              <span className="meta-sep">·</span>
              <span>{profile.department}</span>
              <span className="meta-sep">·</span>
              <span style={{ color: "var(--accent-cyan)", fontWeight: 600 }}>
                {profile.division} Division
              </span>
            </div>
          </div>
        </div>
        <div className="welcome-clock-block">
          <span className="welcome-time tabular">{timeStr}</span>
          <span className="welcome-date">{dateStr}</span>
        </div>
      </section>

      {/* 6 Summary KPI Cards */}
      <section className="grid grid-cols-6 grid-kpi-mobile-2">
        <KpiCard
          label="Total Electricity Consumption (Today)"
          value={totalEnergy.value}
          unit={totalEnergy.unit}
          note="Across all monitored areas"
          icon={Zap}
          iconTone="cyan"
        />
        <KpiCard
          label="Total Number of Consumers"
          value={formatNumber(metrics.totalConsumers)}
          note="Registered active connections"
          icon={Users}
          iconTone="blue"
        />
        <KpiCard
          label="Total Number of Transformers"
          value={formatNumber(metrics.totalTransformers)}
          note={
            metrics.trfAlerts > 0
              ? `${metrics.trfAlerts} above ${settings.safeLoadThreshold}% safe threshold`
              : "All units within safe threshold"
          }
          noteTone={metrics.trfAlerts > 0 ? "danger" : "positive"}
          icon={Cpu}
          iconTone={metrics.trfAlerts > 0 ? "red" : "green"}
        />
        <KpiCard
          label="Current Peak Demand"
          value={peakDemand.value}
          unit={peakDemand.unit}
          note="Coincident daily system peak"
          icon={Activity}
          iconTone="purple"
        />
        <KpiCard
          label="Average Area Consumption"
          value={avgEnergy.value}
          unit={avgEnergy.unit}
          note="Per area daily average"
          icon={Gauge}
          iconTone="yellow"
        />
        <KpiCard
          label="Total Monitored Areas"
          value={String(areas.length)}
          note="Spanning 4 operational divisions"
          icon={MapPin}
          iconTone="green"
        />
      </section>

      {/* Consumption Categories */}
      <section className="glass-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Area Consumption Categories</h3>
            <p className="card-subtitle">
              Click any category to inspect the areas assigned to it based on daily average demand.
            </p>
          </div>
          {selectedCategory && (
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => setSelectedCategory(null)}
            >
              Clear selection
            </button>
          )}
        </div>

        <div className="category-grid">
          {categoryCounts.map((cat) => {
            const pct = areas.length ? Math.round((cat.count / areas.length) * 100) : 0;
            const active = selectedCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                className={`category-btn ${active ? "active" : ""}`}
                style={{ "--cat-color": cat.color }}
                onClick={() => setSelectedCategory(active ? null : cat.key)}
                aria-pressed={active}
              >
                <div className="category-head">
                  <span className="category-label">{cat.label}</span>
                </div>
                <div className="category-count">{cat.count}</div>
                <div className="category-bar-track">
                  <div className="category-bar-fill" style={{ width: `${pct}%` }} />
                </div>
                <span className="area-mini-meta">
                  {pct}% of monitored areas · Click to view
                </span>
              </button>
            );
          })}
        </div>

        {activeCategoryObj && (
          <div className="category-detail-list">
            {activeCategoryObj.members.length > 0 ? (
              activeCategoryObj.members.map((area) => {
                const e = formatEnergy(area.avgDailyKwh, settings.energyUnit);
                return (
                  <button
                    key={area.id}
                    type="button"
                    className="area-mini-card"
                    onClick={() => onOpenArea(area.id)}
                  >
                    <div className="flex-between" style={{ width: "100%" }}>
                      <span className="area-mini-title">{area.name}</span>
                      <ArrowRight size={14} style={{ color: "var(--accent-cyan)", flexShrink: 0 }} />
                    </div>
                    <span className="area-mini-meta">
                      {area.division} · {formatNumber(area.consumers)} consumers
                    </span>
                    <span className={`tabular ${activeCategoryObj.cssClass}`} style={{ fontSize: 13, fontWeight: 600 }}>
                      {e.value} {e.unit} / day avg
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="card-subtitle">No areas currently fall into this category.</p>
            )}
          </div>
        )}
      </section>

      {/* Main Total Consumption Chart + Weather Widget */}
      <section className="grid grid-dashboard-charts">
        <div className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Total Electricity Consumption</h3>
              <p className="card-subtitle">
                Combined system load across all {areas.length} areas ({settings.energyUnit})
              </p>
            </div>
            <div className="segmented" role="tablist" aria-label="Consumption timeframe">
              {["daily", "weekly", "monthly", "yearly"].map((tf) => (
                <button
                  key={tf}
                  type="button"
                  role="tab"
                  aria-selected={timeframe === tf}
                  className={`segmented-btn ${timeframe === tf ? "active" : ""}`}
                  onClick={() => setTimeframe(tf)}
                >
                  {tf.charAt(0).toUpperCase() + tf.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <AreaTrendChart
            data={chartSeries}
            valueKey="value"
            labelKey="label"
            unit={settings.energyUnit}
            color="var(--pm-info)"
            secondaryColor="var(--pm-surface-active)"
            height={280}
            seriesName={`Total ${timeframe.charAt(0).toUpperCase() + timeframe.slice(1)} Consumption`}
          />
        </div>

        <div className="glass-card" style={{ display: "flex", flexDirection: "column" }}>
          <div className="card-header" style={{ marginBottom: 12 }}>
            <div>
              <h3 className="card-title">Weather &amp; Load Outlook</h3>
              <p className="card-subtitle">
                {weatherSource === "live"
                  ? `Live · ${weather.location}${weather.updatedAt ? ` (${weather.updatedAt})` : ""}`
                  : "Sample weather data (connect API in Weather)"}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onNavigate("weather")}
            >
              Details
            </button>
          </div>

          <div className="weather-main">
            <div className="weather-temp-wrap">
              <div className="weather-icon-circle">
                <WeatherIcon condition={weather.current.condition} />
              </div>
              <div>
                <div className="weather-temp">{weather.current.temperature}°C</div>
                <div className="weather-condition">{weather.current.condition}</div>
              </div>
            </div>
            <span style={{ fontSize: 12, color: "var(--text-muted)", textAlign: "right" }}>
              Feels like {weather.current.feelsLike}°C
            </span>
          </div>

          <div className="weather-metrics">
            <div className="weather-metric-item">
              <span className="weather-metric-label">Humidity</span>
              <span className="weather-metric-val">{weather.current.humidity}%</span>
            </div>
            <div className="weather-metric-item">
              <span className="weather-metric-label">Wind Speed</span>
              <span className="weather-metric-val">{weather.current.windSpeed} km/h</span>
            </div>
            <div className="weather-metric-item">
              <span className="weather-metric-label">Rainfall</span>
              <span className="weather-metric-val">{weather.current.rainfall} mm</span>
            </div>
          </div>

          <div className="weather-forecast-strip">
            {weather.forecast.map((f) => (
              <div className="forecast-day" key={f.day}>
                <span className="forecast-name">{f.day}</span>
                <WeatherIcon condition={f.condition} size={18} />
                <span className="forecast-temp">{f.temp}°</span>
              </div>
            ))}
          </div>

          <p className="weather-insight">{weatherImpactText}</p>
        </div>
      </section>
    </div>
  );
}
