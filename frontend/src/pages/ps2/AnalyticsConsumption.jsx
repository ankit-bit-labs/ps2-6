import React, { useMemo, useState } from "react";
import { Download, Zap, TrendingUp, ArrowDown, Gauge } from "lucide-react";
import { CONSUMER_CATEGORIES, DIVISIONS, SERIES_COLORS } from "../../services/analyticsDemoData.js";
import {
  aggregateSeries,
  downloadTextFile,
  enrichAreas,
  formatEnergy,
  formatNumber,
} from "../../utils/analyticsUtils.js";
import { AreaTrendChart, GroupedBarChart } from "../../components/ps2/AnalyticsCharts.jsx";
import { DataNotice, KpiCard } from "../../components/ps2/AnalyticsUI.jsx";

export function ConsumptionAnalytics({ areas, settings, onNotify }) {
  const [rangeDays, setRangeDays] = useState(30);
  const [divisionFilter, setDivisionFilter] = useState("All");
  const [areaFilter, setAreaFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const filteredAreas = useMemo(() => {
    return areas.filter((a) => {
      if (divisionFilter !== "All" && a.division !== divisionFilter) return false;
      if (areaFilter !== "All" && a.id !== areaFilter) return false;
      if (categoryFilter !== "All" && a.dominantCategory !== categoryFilter) return false;
      return true;
    });
  }, [areas, divisionFilter, areaFilter, categoryFilter]);

  const enrichedFiltered = useMemo(
    () => enrichAreas(filteredAreas, "daily", rangeDays),
    [filteredAreas, rangeDays]
  );

  const dailyAgg = useMemo(
    () => aggregateSeries(filteredAreas, "daily", rangeDays),
    [filteredAreas, rangeDays]
  );
  const weeklyAgg = useMemo(() => aggregateSeries(filteredAreas, "weekly"), [filteredAreas]);
  const monthlyAgg = useMemo(() => aggregateSeries(filteredAreas, "monthly"), [filteredAreas]);
  const yearlyAgg = useMemo(() => aggregateSeries(filteredAreas, "yearly"), [filteredAreas]);

  const scaleVal = (kwh) =>
    settings.energyUnit === "MWh" ? Number((kwh / 1000).toFixed(2)) : Math.round(kwh);

  const stats = useMemo(() => {
    const vals = dailyAgg.map((d) => d.consumptionKwh);
    const total = vals.reduce((a, b) => a + b, 0);
    const avg = vals.length ? total / vals.length : 0;
    const max = vals.length ? Math.max(...vals) : 0;
    const min = vals.length ? Math.min(...vals) : 0;
    return { total, avg, max, min };
  }, [dailyAgg]);

  const divisionBreakdown = useMemo(() => {
    return DIVISIONS.map((div, idx) => {
      const members = enrichedFiltered.filter((a) => a.division === div);
      const totalKwh = members.reduce((s, a) => s + a.totalKwh, 0);
      return {
        label: div.split(" ")[0],
        fullLabel: div,
        value: scaleVal(totalKwh),
        barColor: SERIES_COLORS[idx % SERIES_COLORS.length],
      };
    }).filter((d) => d.value > 0);
  }, [enrichedFiltered, settings.energyUnit]);

  const categoryBreakdown = useMemo(() => {
    return CONSUMER_CATEGORIES.map((cat, idx) => {
      const members = enrichedFiltered.filter((a) => a.dominantCategory === cat);
      const totalKwh = members.reduce((s, a) => s + a.totalKwh, 0);
      return {
        label: cat.slice(0, 6),
        fullLabel: cat,
        value: scaleVal(totalKwh),
        barColor: SERIES_COLORS[(idx + 2) % SERIES_COLORS.length],
      };
    }).filter((d) => d.value > 0);
  }, [enrichedFiltered, settings.energyUnit]);

  const areaBreakdown = useMemo(() => {
    return enrichedFiltered.map((a) => ({
      label: a.shortName,
      fullLabel: a.name,
      value: scaleVal(a.totalKwh),
      barColor: a.category.color,
    }));
  }, [enrichedFiltered, settings.energyUnit]);

  const handleExportCsv = () => {
    const header = "Area_ID,Area_Name,Division,Category,Consumers,Total_kWh,Avg_Daily_kWh,Peak_kW";
    const rows = enrichedFiltered.map(
      (a) =>
        `${a.id},"${a.name}","${a.division}",${a.dominantCategory},${a.consumers},${Math.round(a.totalKwh)},${Math.round(a.avgDailyKwh)},${a.maxDemandKw}`
    );
    downloadTextFile(
      `consumption_analytics_${rangeDays}d.csv`,
      [header, ...rows].join("\n")
    );
    onNotify("Consumption analytics CSV exported.", "success");
  };

  const tF = formatEnergy(stats.total, settings.energyUnit);
  const aF = formatEnergy(stats.avg, settings.energyUnit);
  const maxF = formatEnergy(stats.max, settings.energyUnit);
  const minF = formatEnergy(stats.min, settings.energyUnit);

  return (
    <div className="stack page-enter" style={{ gap: 20 }}>
      <DataNotice>
        <strong>Demo Data:</strong> Consistent consumption figures are displayed in{" "}
        <strong>{settings.energyUnit}</strong>. Change display units anytime in Account &amp; Settings.
      </DataNotice>

      {/* Filter Toolbar */}
      <section className="glass-card">
        <div className="flex-between" style={{ marginBottom: 14 }}>
          <div>
            <h2 className="card-title">Analytics Filters</h2>
            <p className="card-subtitle">
              Showing {filteredAreas.length} of {areas.length} monitored areas
            </p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleExportCsv}>
            <Download size={14} />
            Export CSV
          </button>
        </div>
        <div className="filter-bar">
          <div className="field">
            <label className="field-label" htmlFor="ca-range">Date Range</label>
            <select
              id="ca-range"
              className="select"
              value={rangeDays}
              onChange={(e) => setRangeDays(Number(e.target.value))}
            >
              <option value={7}>Last 7 Days</option>
              <option value={14}>Last 14 Days</option>
              <option value={30}>Last 30 Days</option>
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ca-div">Division</label>
            <select
              id="ca-div"
              className="select"
              value={divisionFilter}
              onChange={(e) => {
                setDivisionFilter(e.target.value);
                setAreaFilter("All");
              }}
            >
              <option value="All">All Divisions</option>
              {DIVISIONS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ca-area">Area</label>
            <select
              id="ca-area"
              className="select"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
            >
              <option value="All">All Areas</option>
              {areas
                .filter((a) => divisionFilter === "All" || a.division === divisionFilter)
                .map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="ca-cat">Consumer Category</label>
            <select
              id="ca-cat"
              className="select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="All">All Categories</option>
              {CONSUMER_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setRangeDays(30);
              setDivisionFilter("All");
              setAreaFilter("All");
              setCategoryFilter("All");
            }}
          >
            Reset Filters
          </button>
        </div>
      </section>

      {/* Summary KPIs */}
      <section className="grid grid-cols-4 grid-kpi-mobile-2">
        <KpiCard
          label={`Total Consumption (${rangeDays}d)`}
          value={tF.value}
          unit={tF.unit}
          icon={Zap}
          iconTone="cyan"
        />
        <KpiCard
          label="Average Daily Consumption"
          value={aF.value}
          unit={aF.unit}
          icon={Gauge}
          iconTone="blue"
        />
        <KpiCard
          label="Maximum Daily Consumption"
          value={maxF.value}
          unit={maxF.unit}
          icon={TrendingUp}
          iconTone="purple"
        />
        <KpiCard
          label="Minimum Daily Consumption"
          value={minF.value}
          unit={minF.unit}
          icon={ArrowDown}
          iconTone="green"
        />
      </section>

      {/* A. Daily & B. Weekly */}
      <section className="grid grid-equal-split">
        <div className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">A. Daily Consumption Graph</h3>
              <p className="card-subtitle">Last {rangeDays} days aggregated load</p>
            </div>
          </div>
          <AreaTrendChart
            data={dailyAgg.map((d) => ({ label: d.label, value: scaleVal(d.consumptionKwh) }))}
            unit={settings.energyUnit}
            color="var(--pm-info)"
            secondaryColor="var(--pm-surface-active)"
            height={240}
            seriesName="Daily Consumption"
          />
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">B. Weekly Consumption Graph</h3>
              <p className="card-subtitle">Rolling 12-week trend</p>
            </div>
          </div>
          <AreaTrendChart
            data={weeklyAgg.map((d) => ({ label: d.label, value: scaleVal(d.consumptionKwh) }))}
            unit={settings.energyUnit}
            color="var(--pm-violet)"
            secondaryColor="var(--pm-surface-active)"
            height={240}
            seriesName="Weekly Consumption"
          />
        </div>
      </section>

      {/* C. Monthly & D. Yearly */}
      <section className="grid grid-equal-split">
        <div className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">C. Monthly Consumption Graph</h3>
              <p className="card-subtitle">Seasonal profile across 12 months</p>
            </div>
          </div>
          <GroupedBarChart
            data={monthlyAgg.map((d) => ({ label: d.label, value: scaleVal(d.consumptionKwh) }))}
            bars={[{ key: "value", name: "Monthly Total", color: "var(--pm-surface-active)" }]}
            unit={settings.energyUnit}
            height={240}
          />
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">D. Yearly Consumption Graph</h3>
              <p className="card-subtitle">Five-year historical comparison (2022–2026)</p>
            </div>
          </div>
          <GroupedBarChart
            data={yearlyAgg.map((d) => ({ label: d.label, value: scaleVal(d.consumptionKwh) }))}
            bars={[{ key: "value", name: "Annual Total", color: "var(--pm-info)" }]}
            unit={settings.energyUnit}
            height={240}
          />
        </div>
      </section>

      {/* Area / Division / Category Comparison */}
      <section className="grid grid-equal-split">
        <div className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Consumption by Division</h3>
              <p className="card-subtitle">Selected {rangeDays}-day totals per division</p>
            </div>
          </div>
          <GroupedBarChart
            data={divisionBreakdown}
            bars={[{ key: "value", name: "Division Total", color: "var(--pm-surface-active)" }]}
            unit={settings.energyUnit}
            height={250}
          />
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Consumption by Consumer Category</h3>
              <p className="card-subtitle">Aggregated by dominant area category</p>
            </div>
          </div>
          <GroupedBarChart
            data={categoryBreakdown}
            bars={[{ key: "value", name: "Category Total", color: "var(--pm-violet)" }]}
            unit={settings.energyUnit}
            height={250}
          />
        </div>
      </section>

      <section className="glass-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Consumption by Area</h3>
            <p className="card-subtitle">
              Bar color reflects consumption tier (Red: Very High · Orange: High · Yellow: Medium · Green: Low)
            </p>
          </div>
        </div>
        <GroupedBarChart
          data={areaBreakdown}
          bars={[{ key: "value", name: "Area Total", color: "var(--pm-info)" }]}
          unit={settings.energyUnit}
          height={270}
        />

        <div className="table-scroll" style={{ marginTop: 18 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Area</th>
                <th>Division</th>
                <th>Category</th>
                <th className="num">Consumers</th>
                <th className="num">Total ({settings.energyUnit})</th>
                <th className="num">Avg/Day ({settings.energyUnit})</th>
                <th>Tier</th>
              </tr>
            </thead>
            <tbody>
              {enrichedFiltered.map((a) => {
                const tot = formatEnergy(a.totalKwh, settings.energyUnit);
                const avg = formatEnergy(a.avgDailyKwh, settings.energyUnit);
                return (
                  <tr key={a.id}>
                    <td>
                      <div className="row-primary">{a.name}</div>
                      <div className="row-secondary">{a.id}</div>
                    </td>
                    <td>{a.division}</td>
                    <td>{a.dominantCategory}</td>
                    <td className="num">{formatNumber(a.consumers)}</td>
                    <td className="num">{tot.value}</td>
                    <td className="num">{avg.value}</td>
                    <td>
                      <span className={`status-text ${a.category.cssClass}`}>
                        {a.category.shortLabel}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {!enrichedFiltered.length && (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: 28, color: "var(--text-muted)" }}>
                    No areas match your current filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
