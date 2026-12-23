import { useState, useMemo } from 'react';
import { IconBolt, IconActivity, IconArrowUpRight, IconDownload, IconInfo } from '../../components/admin/Icons.jsx';
import { AreaLineChart, BarChart } from '../../components/admin/Charts.jsx';
import { SourceBadge } from '../../components/admin/SourceBadge.jsx';
import {
  calculateDivisionStats,
  computePilotAggregates,
  getScaledSeries,
  formatEnergy,
  formatINR,
} from '../../utils/authority/calculations.js';
import { exportDivisionsCSV } from '../../utils/authority/excelExport.js';

export function ConsumptionAnalyticsView({
  consumers,
  complaints,
  divisions,
  transformers,
  slaConfig,
  profile24h,
  permissions,
  currentUser,
  onRecordExport,
}) {
  const [period, setPeriod] = useState('month');
  const [chartMode, setChartMode] = useState('area');
  const [demandPeriod, setDemandPeriod] = useState('day');

  const pilot = useMemo(
    () => computePilotAggregates(divisions, consumers, profile24h),
    [divisions, consumers, profile24h]
  );

  const divStats = useMemo(
    () => calculateDivisionStats(divisions, consumers, complaints, slaConfig),
    [divisions, consumers, complaints, slaConfig]
  );

  const mainSeries = useMemo(
    () => getScaledSeries(period, divisions, profile24h),
    [period, divisions, profile24h]
  );
  const demandSeries = useMemo(
    () => getScaledSeries(demandPeriod, divisions, profile24h),
    [demandPeriod, divisions, profile24h]
  );

  const demandStats = useMemo(() => {
    const pts = demandSeries.points || [];
    if (!pts.length) {
      return {
        peakMW: pilot.peakDemandMW,
        peakTime: pilot.peakTime,
        lowMW: pilot.lowDemandMW,
        lowTime: pilot.lowTime,
        avgMW: pilot.avgDemandMW,
      };
    }
    let peakMW = -Infinity;
    let peakTime = pilot.peakTime;
    let lowMW = Infinity;
    let lowTime = pilot.lowTime;
    let sum = 0;
    pts.forEach((p) => {
      const v = Number(p.demandMW) || 0;
      sum += v;
      if (v > peakMW) {
        peakMW = v;
        peakTime = p.label;
      }
      if (v < lowMW) {
        lowMW = v;
        lowTime = p.label;
      }
    });
    return {
      peakMW: Number(peakMW.toFixed(2)),
      peakTime,
      lowMW: Number(lowMW.toFixed(2)),
      lowTime,
      avgMW: Number((sum / pts.length).toFixed(2)),
    };
  }, [demandSeries, pilot]);

  const weeklyTotal = pilot.dailyEnergyKWh * 7;
  const divisionBarItems = divStats.map((d) => ({
    label: d.code,
    fullLabel: d.name,
    value: d.totalConsumptionKWh,
    meta: `${d.contributionPct}%`,
  }));

  const handleExportDivisions = () => {
    const res = exportDivisionsCSV(divStats, 'power_monitor_division_consumption');
    onRecordExport({
      id: `EXP-${Math.floor(100 + Math.random() * 900)}`,
      timestamp: res.timestamp,
      fileName: res.fileName,
      filterLabel: 'Division Consumption CSV',
      rowCount: res.rowCount,
      exportedBy: currentUser?.fullName || 'Authority User (Demo)',
    });
  };

  return (
    <div className="animate-view">
      <div className="page-header">
        <div>
          <h1>Consumption Analytics</h1>
          <p>
            Pilot-scale energy totals (auto-scaled kWh / MWh / GWh), 5 division comparisons, and peak/low MW demand envelope.
          </p>
        </div>
        <div className="header-actions">
          <SourceBadge source="mock" />
          {permissions?.exportReports && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportDivisions}>
              <IconDownload size={14} />
              Export CSV
            </button>
          )}
        </div>
      </div>

      {/* Total Consumption Cards — Single Source of Truth */}
      <section className="kpi-grid-5">
        <div className="kpi-card tone-blue">
          <div className="kpi-top">
            <span className="kpi-label">Daily Pilot Total</span>
            <span className="kpi-icon-box"><IconActivity size={16} /></span>
          </div>
          <div className="kpi-value">{formatEnergy(pilot.dailyEnergyKWh)}</div>
          <div className="kpi-meta"><span className="trend-neutral">{pilot.totalSmartMeters.toLocaleString('en-IN')} smart meters</span></div>
        </div>
        <div className="kpi-card tone-blue">
          <div className="kpi-top">
            <span className="kpi-label">Weekly Estimate</span>
            <span className="kpi-icon-box"><IconActivity size={16} /></span>
          </div>
          <div className="kpi-value">{formatEnergy(weeklyTotal)}</div>
          <div className="kpi-meta"><span className="trend-up"><IconArrowUpRight size={11} />7-day roll-up</span></div>
        </div>
        <div className="kpi-card tone-green">
          <div className="kpi-top">
            <span className="kpi-label">Monthly Consumption</span>
            <span className="kpi-icon-box"><IconBolt size={16} /></span>
          </div>
          <div className="kpi-value">{formatEnergy(pilot.monthlyEnergyKWh)}</div>
          <div className="kpi-meta"><span className="trend-neutral">{formatINR(pilot.illustrativeMonthlyBillINR)} illustrative</span></div>
        </div>
        <div className="kpi-card tone-yellow">
          <div className="kpi-top">
            <span className="kpi-label">Annualized Energy</span>
            <span className="kpi-icon-box"><IconBolt size={16} /></span>
          </div>
          <div className="kpi-value">{formatEnergy(pilot.yearlyEnergyKWh)}</div>
          <div className="kpi-meta"><span className="trend-neutral">365-day projection</span></div>
        </div>
        <div className="kpi-card tone-red">
          <div className="kpi-top">
            <span className="kpi-label">Evening Peak Demand</span>
            <span className="kpi-icon-box"><IconActivity size={16} /></span>
          </div>
          <div className="kpi-value">{pilot.peakDemandMW.toFixed(2)} MW</div>
          <div className="kpi-meta"><span className="trend-warn">PAR {pilot.peakToAverageRatio}× at {pilot.peakTime}</span></div>
        </div>
      </section>

      {/* Main Consumption Graph */}
      <section className="glass-card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Electricity Consumption Trend ({mainSeries.label})</h2>
            <p className="card-subtitle">Auto-scaled hover values matching pilot smart meter totals</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <div className="segmented">
              <button type="button" className={chartMode === 'area' ? 'active' : ''} onClick={() => setChartMode('area')}>Area</button>
              <button type="button" className={chartMode === 'line' ? 'active' : ''} onClick={() => setChartMode('line')}>Line</button>
            </div>
            <div className="segmented">
              {[
                { id: 'day', label: 'Daily' },
                { id: 'week', label: 'Weekly' },
                { id: 'month', label: 'Monthly' },
                { id: 'year', label: 'Yearly' },
              ].map((t) => (
                <button key={t.id} type="button" className={period === t.id ? 'active' : ''} onClick={() => setPeriod(t.id)}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <AreaLineChart
          points={mainSeries.points}
          mode={chartMode}
          height={290}
          showComparison
          unitLabel=""
          valueFormatter={formatEnergy}
        />
      </section>

      {/* Division-Wise Consumption Comparison */}
      <section className="grid-asymmetric" style={{ marginBottom: 18 }}>
        <div className="glass-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Division-Wise Consumption Table</h2>
              <p className="card-subtitle">Smart meters, daily/monthly energy, illustrative bill, and % pilot share</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table" style={{ minWidth: 580 }}>
              <thead>
                <tr>
                  <th>Division</th>
                  <th className="num">Meters</th>
                  <th className="num">Daily</th>
                  <th className="num">Monthly</th>
                  <th className="num">Illustrative ₹</th>
                  <th className="num">Share</th>
                </tr>
              </thead>
              <tbody>
                {divStats.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{d.name}</div>
                      <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>{d.id}</div>
                    </td>
                    <td className="num mono">{d.meterCount}</td>
                    <td className="num mono">{formatEnergy(d.dailyEnergyKWh)}</td>
                    <td className="num mono">{formatEnergy(d.totalConsumptionKWh)}</td>
                    <td className="num mono">{formatINR(d.illustrativeMonthlyBillINR)}</td>
                    <td className="num" style={{ minWidth: 110 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'flex-end' }}>
                        <div className="progress-track" style={{ width: 64 }}>
                          <div className="progress-fill blue" style={{ width: `${Math.min(d.contributionPct * 3, 100)}%` }} />
                        </div>
                        <span className="mono" style={{ color: 'var(--accent-blue)' }}>{d.contributionPct}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Division Comparison Chart</h2>
              <p className="card-subtitle">Monthly energy (kWh) across the 5 Odisha demo divisions</p>
            </div>
          </div>
          <BarChart items={divisionBarItems} height={265} unit="kWh" />
        </div>
      </section>

      {/* Peak & Low Demand Analytics (MW) */}
      <section className="glass-card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Peak &amp; Low Electricity Demand (MW)</h2>
            <p className="card-subtitle">Derived from pilot 15-minute load profile (~2.5 MW evening peak)</p>
          </div>
          <div className="segmented">
            {['day', 'week', 'year'].map((p) => (
              <button key={p} type="button" className={demandPeriod === p ? 'active' : ''} onClick={() => setDemandPeriod(p)}>
                {p[0].toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="kpi-grid-5" style={{ marginBottom: 16 }}>
          <div className="kpi-card tone-red">
            <div className="kpi-label">Peak Demand</div>
            <div className="kpi-value">{demandStats.peakMW} MW</div>
          </div>
          <div className="kpi-card tone-yellow">
            <div className="kpi-label">Peak Window</div>
            <div className="kpi-value mono">{demandStats.peakTime}</div>
          </div>
          <div className="kpi-card tone-green">
            <div className="kpi-label">Lowest Demand</div>
            <div className="kpi-value">{demandStats.lowMW} MW</div>
          </div>
          <div className="kpi-card tone-blue">
            <div className="kpi-label">Low Window</div>
            <div className="kpi-value mono">{demandStats.lowTime}</div>
          </div>
          <div className="kpi-card tone-blue">
            <div className="kpi-label">Average Demand</div>
            <div className="kpi-value">{demandStats.avgMW} MW</div>
          </div>
        </div>

        <AreaLineChart
          points={demandSeries.points}
          valueKey="demandMW"
          showComparison={false}
          mode="area"
          accentColor="var(--pm-warning)"
          unitLabel="MW"
          valueFormatter={(v) => Number(v).toFixed(2)}
          height={250}
        />
      </section>

      {/* Transformer 85% Load Threshold Panel — explicitly labelled "Sample data, not from the dataset" */}
      <section className="glass-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Transformer Load Threshold (85% Sample Monitor)</h2>
            <p className="card-subtitle">Sample data, not from the dataset</p>
          </div>
          <SourceBadge source="mock" compact />
        </div>
        <div className="demo-notice" style={{ marginBottom: 12 }}>
          <div className="demo-notice-text">
            <IconInfo size={14} />
            <span>Sample data, not from the dataset — 85% load threshold is an illustrative placeholder.</span>
          </div>
        </div>
        <div className="grid-2" style={{ gap: 10 }}>
          {(transformers || []).map((t) => {
            const isHigh = t.loadPctSample >= 85;
            return (
              <div key={t.id} className={`alert-row ${isHigh ? 'overdue' : ''}`}>
                <div className="alert-row-main">
                  <div className="alert-row-title">{t.id} · {t.name}</div>
                  <div className="alert-row-sub">Rated {t.ratedKVA} kVA · Demo lat/lng: {t.demoCoords.lat}, {t.demoCoords.lng}</div>
                </div>
                <span className={`mono status-text ${isHigh ? 'red' : 'green'}`}>
                  {t.loadPctSample}%
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
