import React, { useEffect, useMemo, useState } from "react";
import {
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Search,
  Gauge,
  AlertTriangle,
  CheckCircle2,
  X,
} from "lucide-react";
import { DIVISIONS, INVESTIGATION_STATUSES } from "../../services/analyticsDemoData.js";
import {
  analyzeConsumer,
  formatNumber,
  getStatusCssClass,
} from "../../utils/analyticsUtils.js";
import { AreaTrendChart, GroupedBarChart } from "../../components/ps2/AnalyticsCharts.jsx";
import { DataNotice, KpiCard, Modal } from "../../components/ps2/AnalyticsUI.jsx";

export function FraudAnalysis({
  consumers,
  onUpdateConsumerStatus,
  initialSearch = "",
  onNotify,
}) {
  const [activeTab, setActiveTab] = useState("abnormal"); // abnormal | meters
  const [search, setSearch] = useState(initialSearch);
  const [divisionFilter, setDivisionFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [patternFilter, setPatternFilter] = useState("All");
  const [meterFilter, setMeterFilter] = useState("All");
  const [inspectRecord, setInspectRecord] = useState(null);

  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);

  const analyzed = useMemo(() => consumers.map(analyzeConsumer), [consumers]);

  const gapStats = useMemo(() => {
    const positiveGaps = analyzed.filter((c) => c.gapKwh > 0);
    const negativeGaps = analyzed.filter((c) => c.gapKwh < 0);
    const suspiciousCount = analyzed.filter((c) => c.isSuspicious).length;
    const totalPositiveKwh = positiveGaps.reduce((s, c) => s + c.gapKwh, 0);
    const totalNegativeKwh = Math.abs(negativeGaps.reduce((s, c) => s + c.gapKwh, 0));
    const suddenDrops = analyzed.filter(
      (c) =>
        c.anomalyIndicator === "Sudden Unexpected Reduction" ||
        c.anomalyIndicator === "Repeated Zero Consumption"
    ).length;
    const spikes = analyzed.filter(
      (c) => c.anomalyIndicator === "Unexpected Consumption Increase"
    ).length;

    return {
      suspiciousCount,
      totalPositiveKwh,
      totalNegativeKwh,
      suddenDrops,
      spikes,
    };
  }, [analyzed]);

  const meterStats = useMemo(() => {
    const total = analyzed.length;
    const possibleFaulty = analyzed.filter((c) => c.meterHealthType === "possible-fault").length;
    const inspection = analyzed.filter((c) => c.meterHealthType === "inspect").length;
    const normal = analyzed.filter((c) => c.meterHealthType === "normal").length;
    return { total, possibleFaulty, inspection, normal };
  }, [analyzed]);

  const filteredSuspicious = useMemo(() => {
    const q = search.trim().toLowerCase();
    return analyzed.filter((c) => {
      if (divisionFilter !== "All" && c.division !== divisionFilter) return false;
      if (statusFilter !== "All" && c.status !== statusFilter) return false;
      if (patternFilter === "Suspicious Only" && !c.isSuspicious) return false;
      if (
        patternFilter !== "All" &&
        patternFilter !== "Suspicious Only" &&
        c.anomalyIndicator !== patternFilter
      ) {
        return false;
      }
      if (
        q &&
        !c.id.toLowerCase().includes(q) &&
        !c.regNo.toLowerCase().includes(q) &&
        !c.meterId.toLowerCase().includes(q) &&
        !c.area.toLowerCase().includes(q) &&
        !c.division.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [analyzed, search, divisionFilter, statusFilter, patternFilter]);

  const filteredMeters = useMemo(() => {
    const q = search.trim().toLowerCase();
    return analyzed.filter((c) => {
      if (divisionFilter !== "All" && c.division !== divisionFilter) return false;
      if (meterFilter !== "All" && c.meterHealth !== meterFilter) return false;
      if (
        q &&
        !c.meterId.toLowerCase().includes(q) &&
        !c.id.toLowerCase().includes(q) &&
        !c.area.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [analyzed, search, divisionFilter, meterFilter]);

  const gapChartData = useMemo(() => {
    return analyzed
      .filter((c) => c.isSuspicious)
      .slice(0, 8)
      .map((c) => ({
        label: c.id.replace("CON-", "#"),
        fullLabel: `${c.id} · ${c.area}`,
        expected: c.expectedKwh,
        recorded: c.recordedKwh,
      }));
  }, [analyzed]);

  const handleStatusChange = (id, newStatus) => {
    onUpdateConsumerStatus(id, newStatus);
    onNotify(`Updated ${id} status to "${newStatus}".`, "success");
    if (inspectRecord?.id === id) {
      setInspectRecord((prev) => (prev ? { ...prev, status: newStatus } : null));
    }
  };

  const uniquePatterns = Array.from(new Set(analyzed.map((c) => c.anomalyIndicator)));
  const uniqueMeterIssues = Array.from(new Set(analyzed.map((c) => c.meterHealth)));

  return (
    <div className="stack page-enter" style={{ gap: 20 }}>
      <DataNotice variant="warn">
        <strong>Analytical Disclaimer:</strong> Algorithmic indicators highlight unusual consumption
        gaps and possible meter anomalies strictly for investigation. Records are never labelled as
        confirmed fraud or definitively faulty hardware without field verification.
      </DataNotice>

      {/* Section Switcher */}
      <div className="flex-between">
        <div className="segmented" role="tablist" aria-label="Abnormal analysis views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "abnormal"}
            className={`segmented-btn ${activeTab === "abnormal" ? "active" : ""}`}
            onClick={() => setActiveTab("abnormal")}
          >
            Abnormal Consumption &amp; Gap Analysis
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "meters"}
            className={`segmented-btn ${activeTab === "meters" ? "active" : ""}`}
            onClick={() => setActiveTab("meters")}
          >
            Possible Faulty Meter Analysis
          </button>
        </div>
      </div>

      {activeTab === "abnormal" ? (
        <>
          {/* Summary KPIs */}
          <section className="grid grid-cols-4 grid-kpi-mobile-2">
            <KpiCard
              label="Patterns Requiring Review"
              value={String(gapStats.suspiciousCount)}
              note={`Out of ${analyzed.length} sample accounts`}
              icon={ShieldAlert}
              iconTone="red"
            />
            <KpiCard
              label="Positive Consumption Gap"
              value={formatNumber(gapStats.totalPositiveKwh)}
              unit="kWh"
              note="Expected > Recorded total"
              icon={TrendingDown}
              iconTone="orange"
            />
            <KpiCard
              label="Negative Consumption Gap"
              value={formatNumber(gapStats.totalNegativeKwh)}
              unit="kWh"
              note="Recorded > Expected total"
              icon={TrendingUp}
              iconTone="purple"
            />
            <KpiCard
              label="Drops / Zero vs Spikes"
              value={`${gapStats.suddenDrops} / ${gapStats.spikes}`}
              note="Unexpected drops vs increases"
              icon={AlertTriangle}
              iconTone="yellow"
            />
          </section>

          {/* Visual Consumption Gap Comparison */}
          <section className="glass-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">Expected vs Recorded Electricity Consumption Gap</h3>
                <p className="card-subtitle">
                  Formula: Consumption Gap = Expected Consumption − Meter-Recorded Consumption (kWh)
                </p>
              </div>
            </div>
            <GroupedBarChart
              data={gapChartData}
              bars={[
                { key: "expected", name: "Expected Consumption", color: "var(--pm-surface-active)" },
                { key: "recorded", name: "Recorded Consumption", color: "var(--pm-info)" },
              ]}
              unit="kWh"
              height={260}
            />
          </section>

          {/* Filter Bar */}
          <section className="glass-card">
            <div className="filter-bar">
              <div className="field" style={{ flex: 1, minWidth: 200 }}>
                <label className="field-label" htmlFor="fa-search">Search Consumer / Meter</label>
                <div className="search-box">
                  <Search size={15} className="search-icon" />
                  <input
                    id="fa-search"
                    type="text"
                    className="input search-input"
                    placeholder="Consumer ID, Reg No, Meter ID, Area..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {search && (
                    <button
                      type="button"
                      className="search-clear"
                      onClick={() => setSearch("")}
                      aria-label="Clear search"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="fa-div">Division</label>
                <select
                  id="fa-div"
                  className="select"
                  value={divisionFilter}
                  onChange={(e) => setDivisionFilter(e.target.value)}
                >
                  <option value="All">All Divisions</option>
                  {DIVISIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="fa-pat">Anomaly Indicator</label>
                <select
                  id="fa-pat"
                  className="select"
                  value={patternFilter}
                  onChange={(e) => setPatternFilter(e.target.value)}
                >
                  <option value="All">All Records</option>
                  <option value="Suspicious Only">Suspicious Patterns Only</option>
                  {uniquePatterns.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="fa-stat">Investigation Status</label>
                <select
                  id="fa-stat"
                  className="select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="All">All Statuses</option>
                  {INVESTIGATION_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Suspicious Record Table */}
          <section className="glass-card glass-card-flush">
            <div style={{ padding: "18px 20px 10px" }}>
              <h3 className="card-title">Suspicious Consumption Review Table</h3>
              <p className="card-subtitle">
                Showing {filteredSuspicious.length} records · Click a row to view 6-cycle reading history.
              </p>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Consumer ID</th>
                    <th>Reg Number</th>
                    <th>Area / Division</th>
                    <th className="num">Prev Reading</th>
                    <th className="num">Curr Reading</th>
                    <th className="num">Expected</th>
                    <th className="num">Recorded</th>
                    <th className="num">Gap (kWh)</th>
                    <th>Anomaly Indicator</th>
                    <th>Investigation Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSuspicious.map((c) => {
                    const gapClass =
                      c.gapKwh > 200
                        ? "status-red"
                        : c.gapKwh < -200
                        ? "status-yellow"
                        : "status-muted";
                    return (
                      <tr
                        key={c.id}
                        className="clickable"
                        onClick={() => setInspectRecord(c)}
                      >
                        <td className="row-primary tabular">{c.id}</td>
                        <td className="tabular" style={{ fontSize: 12 }}>{c.regNo}</td>
                        <td>
                          <div style={{ color: "var(--text-primary)" }}>{c.area}</div>
                          <div className="row-secondary">{c.division}</div>
                        </td>
                        <td className="num">{formatNumber(c.previousReading)}</td>
                        <td className="num">{formatNumber(c.currentReading)}</td>
                        <td className="num">{formatNumber(c.expectedKwh)}</td>
                        <td className="num">{formatNumber(c.recordedKwh)}</td>
                        <td className={`num ${gapClass}`} style={{ fontWeight: 600 }}>
                          {c.gapKwh > 0 ? `+${formatNumber(c.gapKwh)}` : formatNumber(c.gapKwh)}
                        </td>
                        <td>
                          <span
                            className={`status-text ${
                              c.severity === "critical"
                                ? "status-red"
                                : c.severity === "warning"
                                ? "status-yellow"
                                : "status-green"
                            }`}
                          >
                            {c.anomalyIndicator}
                          </span>
                        </td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <select
                            className={`select ${getStatusCssClass(c.status)}`}
                            style={{ minWidth: 162, minHeight: 32, padding: "4px 8px", fontSize: 12 }}
                            value={c.status}
                            onChange={(e) => handleStatusChange(c.id, e.target.value)}
                            aria-label={`Investigation status for ${c.id}`}
                          >
                            {INVESTIGATION_STATUSES.map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                  {!filteredSuspicious.length && (
                    <tr>
                      <td colSpan={10} style={{ textAlign: "center", padding: 28, color: "var(--text-muted)" }}>
                        No consumer records match your filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <>
          {/* Faulty Meter Health Summary */}
          <section className="grid grid-cols-4 grid-kpi-mobile-2">
            <KpiCard
              label="Total Monitored Meters"
              value={String(meterStats.total)}
              icon={Gauge}
              iconTone="cyan"
            />
            <KpiCard
              label="Possible Faulty Meters"
              value={String(meterStats.possibleFaulty)}
              note="Identical, frozen, or missing logs"
              noteTone={meterStats.possibleFaulty > 0 ? "danger" : "positive"}
              icon={AlertTriangle}
              iconTone="red"
            />
            <KpiCard
              label="Meters Requiring Inspection"
              value={String(meterStats.inspection)}
              note="Fluctuations or inconsistent data"
              noteTone="warning"
              icon={ShieldAlert}
              iconTone="yellow"
            />
            <KpiCard
              label="Meters with Normal Readings"
              value={String(meterStats.normal)}
              note="No health indicators triggered"
              noteTone="positive"
              icon={CheckCircle2}
              iconTone="green"
            />
          </section>

          <section className="glass-card">
            <div className="filter-bar">
              <div className="field" style={{ flex: 1, minWidth: 200 }}>
                <label className="field-label" htmlFor="mh-search">Search Meter</label>
                <input
                  id="mh-search"
                  type="text"
                  className="input"
                  placeholder="Meter ID, Consumer ID, or Area..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="mh-div">Division</label>
                <select
                  id="mh-div"
                  className="select"
                  value={divisionFilter}
                  onChange={(e) => setDivisionFilter(e.target.value)}
                >
                  <option value="All">All Divisions</option>
                  {DIVISIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="mh-issue">Health Indicator</label>
                <select
                  id="mh-issue"
                  className="select"
                  value={meterFilter}
                  onChange={(e) => setMeterFilter(e.target.value)}
                >
                  <option value="All">All Indicators</option>
                  {uniqueMeterIssues.map((iss) => (
                    <option key={iss} value={iss}>{iss}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className="glass-card glass-card-flush">
            <div style={{ padding: "18px 20px 10px" }}>
              <h3 className="card-title">Meter Health Screening Table</h3>
              <p className="card-subtitle">
                Potential meter issues detected from repeated identical values, zero change, missing
                telemetry, or sudden fluctuations. Field confirmation is required before replacement.
              </p>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Meter ID</th>
                    <th>Consumer ID</th>
                    <th>Area / Division</th>
                    <th>Recent 6-Cycle Profile (kWh)</th>
                    <th>Health Indicator</th>
                    <th>Classification</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMeters.map((m) => (
                    <tr
                      key={m.meterId}
                      className="clickable"
                      onClick={() => setInspectRecord(m)}
                    >
                      <td className="row-primary tabular">{m.meterId}</td>
                      <td className="tabular">{m.id}</td>
                      <td>
                        <div style={{ color: "var(--text-primary)" }}>{m.area}</div>
                        <div className="row-secondary">{m.division}</div>
                      </td>
                      <td className="tabular" style={{ fontSize: 12 }}>
                        {m.historyKwh.map((v) => (v === null ? "—" : v)).join(" · ")}
                      </td>
                      <td>{m.meterHealth}</td>
                      <td>
                        <span
                          className={`status-text ${
                            m.meterHealthType === "possible-fault"
                              ? "status-red"
                              : m.meterHealthType === "inspect"
                              ? "status-yellow"
                              : "status-green"
                          }`}
                        >
                          {m.meterHealthType === "possible-fault"
                            ? "Possible Faulty"
                            : m.meterHealthType === "inspect"
                            ? "Needs Inspection"
                            : "Normal"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Record Inspection Modal */}
      {inspectRecord && (
        <Modal
          title={`${inspectRecord.id} · ${inspectRecord.meterId}`}
          subtitle={`${inspectRecord.area} (${inspectRecord.division}) · Reg: ${inspectRecord.regNo}`}
          onClose={() => setInspectRecord(null)}
          footer={
            <button type="button" className="btn" onClick={() => setInspectRecord(null)}>
              Close
            </button>
          }
        >
          <div className="detail-kv" style={{ marginBottom: 16 }}>
            <div className="kv-item">
              <span className="kv-label">Expected Consumption</span>
              <span className="kv-value tabular">{formatNumber(inspectRecord.expectedKwh)} kWh</span>
            </div>
            <div className="kv-item">
              <span className="kv-label">Recorded Consumption</span>
              <span className="kv-value tabular">{formatNumber(inspectRecord.recordedKwh)} kWh</span>
            </div>
            <div className="kv-item">
              <span className="kv-label">Consumption Gap (Expected − Recorded)</span>
              <span className="kv-value tabular">
                {inspectRecord.gapKwh > 0 ? "+" : ""}
                {formatNumber(inspectRecord.gapKwh)} kWh ({inspectRecord.gapPct}%)
              </span>
            </div>
            <div className="kv-item">
              <span className="kv-label">Area Average Consumption</span>
              <span className="kv-value tabular">{formatNumber(inspectRecord.areaAvgKwh)} kWh</span>
            </div>
            <div className="kv-item">
              <span className="kv-label">Anomaly Indicator</span>
              <span className="kv-value">{inspectRecord.anomalyIndicator}</span>
            </div>
            <div className="kv-item">
              <span className="kv-label">Meter Health Note</span>
              <span className="kv-value">{inspectRecord.meterHealth}</span>
            </div>
          </div>

          <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 16 }}>
            {inspectRecord.anomalyNote}
          </p>

          <h4 style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 8 }}>
            Trailing 6-Cycle Consumption History (kWh)
          </h4>
          <AreaTrendChart
            data={inspectRecord.historyKwh.map((v, i) => ({
              label: `Cycle ${i + 1}`,
              value: v ?? 0,
            }))}
            unit="kWh"
            color={inspectRecord.severity === "critical" ? "var(--pm-danger)" : "var(--pm-info)"}
            secondaryColor="var(--pm-surface-active)"
            height={190}
            seriesName="Recorded"
          />

          <div className="field" style={{ marginTop: 14 }}>
            <label className="field-label" htmlFor="modal-status-select">
              Update Investigation Status
            </label>
            <select
              id="modal-status-select"
              className="select"
              value={inspectRecord.status}
              onChange={(e) => handleStatusChange(inspectRecord.id, e.target.value)}
            >
              {INVESTIGATION_STATUSES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>
        </Modal>
      )}
    </div>
  );
}
