import { useState, useMemo } from 'react';
import {
  IconBolt,
  IconActivity,
  IconAlertTriangle,
  IconCheckCircle,
  IconDownload,
  IconInfo,
  IconSearch,
} from '../../components/admin/Icons.jsx';
import { SourceBadge } from '../../components/admin/SourceBadge.jsx';
import {
  computePilotAggregates,
  formatEnergy,
  formatINR,
} from '../../utils/authority/calculations.js';
import { exportConsumersAliasCSV } from '../../utils/authority/excelExport.js';

/** Interactive SVG 96-point 15-minute usage curve (~2.5 MW evening peak) */
function FifteenMinProfileChart({ profile24h }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const w = 780;
  const h = 250;
  const pad = { top: 20, right: 20, bottom: 34, left: 54 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  if (!profile24h?.length) return null;

  const vals = profile24h.map((p) => Number(p.demandMW) || 0);
  const maxV = Math.max(...vals, 2.5) * 1.12;
  const minV = Math.max(0, Math.min(...vals) * 0.85);
  const range = Math.max(maxV - minV, 0.5);

  const getX = (i) => pad.left + (i / Math.max(profile24h.length - 1, 1)) * plotW;
  const getY = (v) => pad.top + plotH - ((v - minV) / range) * plotH;

  const linePath = profile24h
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(p.demandMW).toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${getX(profile24h.length - 1).toFixed(1)} ${(pad.top + plotH).toFixed(
    1
  )} L ${getX(0).toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;

  const peakIdx = vals.indexOf(Math.max(...vals));
  const hovered = hoverIdx !== null ? profile24h[hoverIdx] : null;
  const xTicks = [0, 12, 24, 36, 48, 60, 72, 84, 95];

  return (
    <div className="chart-container" onMouseLeave={() => setHoverIdx(null)}>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="15-minute load profile in MW">
        <defs>
          <linearGradient id="sm15Grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--pm-info)" stopOpacity="0.34" />
            <stop offset="100%" stopColor="var(--pm-info)" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const val = minV + range * t;
          const y = getY(val);
          return (
            <g key={t}>
              <line x1={pad.left} x2={w - pad.right} y1={y} y2={y} stroke="color-mix(in srgb, var(--pm-sidebar-text) 12%, transparent)" strokeDasharray="3 4" />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" fill="var(--pm-muted)" fontSize="11" fontFamily="IBM Plex Mono, monospace">
                {val.toFixed(1)}
              </text>
            </g>
          );
        })}

        <path d={areaPath} fill="url(#sm15Grad)" />
        <path d={linePath} fill="none" stroke="var(--pm-info)" strokeWidth="2.4" strokeLinejoin="round" />

        {/* Peak callout dot */}
        <circle cx={getX(peakIdx)} cy={getY(profile24h[peakIdx].demandMW)} r="5" fill="var(--pm-warning)" stroke="var(--pm-bg)" strokeWidth="2" />
        <text
          x={Math.min(getX(peakIdx), w - 90)}
          y={Math.max(getY(profile24h[peakIdx].demandMW) - 10, 14)}
          fill="var(--pm-accent-2)"
          fontSize="10.5"
          fontWeight="600"
          fontFamily="IBM Plex Mono, monospace"
        >
          Peak {profile24h[peakIdx].demandMW.toFixed(2)} MW ({profile24h[peakIdx].label})
        </text>

        {xTicks.map((idx) => {
          const pt = profile24h[idx];
          if (!pt) return null;
          return (
            <text
              key={idx}
              x={getX(idx)}
              y={h - 10}
              textAnchor="middle"
              fill="var(--pm-muted)"
              fontSize="10.5"
              fontFamily="IBM Plex Mono, monospace"
            >
              {pt.label}
            </text>
          );
        })}

        {hoverIdx !== null && (
          <line
            x1={getX(hoverIdx)}
            x2={getX(hoverIdx)}
            y1={pad.top}
            y2={pad.top + plotH}
            stroke="color-mix(in srgb, var(--pm-info) 50%, transparent)"
            strokeDasharray="3 3"
          />
        )}

        {profile24h.map((pt, i) => (
          <rect
            key={pt.slot}
            x={getX(i) - plotW / (profile24h.length * 2)}
            y={pad.top}
            width={Math.max(plotW / profile24h.length, 4)}
            height={plotH + 22}
            fill="transparent"
            onMouseEnter={() => setHoverIdx(i)}
            style={{ cursor: 'crosshair' }}
          />
        ))}
      </svg>

      {hovered && (
        <div
          className="chart-tooltip"
          style={{
            left: `${Math.min(Math.max((getX(hoverIdx) / w) * 100, 16), 84)}%`,
            top: '18%',
          }}
        >
          <div className="chart-tooltip-title">Slot {hovered.label} (15 min)</div>
          <div className="chart-tooltip-row">
            <span style={{ color: 'var(--pm-info)' }}>Demand</span>
            <strong className="mono">{Number(hovered.demandMW).toFixed(2)} MW</strong>
          </div>
          <div className="chart-tooltip-row">
            <span>Energy</span>
            <span className="mono">{hovered.kwh} kWh</span>
          </div>
        </div>
      )}
    </div>
  );
}

/** October Forecast line + Aug–Sep Backtest SVG Chart */
function ForecastBacktestChart({ octoberForecast }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const w = 780;
  const h = 250;
  const pad = { top: 24, right: 20, bottom: 34, left: 56 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  const backtest = octoberForecast?.backtest || [];
  const forecast = octoberForecast?.forecast || [];
  const combined = [
    ...backtest.map((d) => ({ ...d, isForecast: false })),
    ...forecast.map((d) => ({ label: d.label, actualMWh: null, predictedMWh: d.predictedMWh, isForecast: true })),
  ];
  if (!combined.length) return null;

  const allVals = combined.flatMap((d) =>
    [d.actualMWh, d.predictedMWh].filter((v) => v != null)
  );
  const maxV = Math.max(...allVals) * 1.04;
  const minV = Math.min(...allVals) * 0.96;
  const range = Math.max(maxV - minV, 1);

  const getX = (i) => pad.left + (i / Math.max(combined.length - 1, 1)) * plotW;
  const getY = (v) => pad.top + plotH - ((v - minV) / range) * plotH;

  const splitX = backtest.length > 0 ? (getX(backtest.length - 1) + getX(backtest.length)) / 2 : pad.left;

  const actualPath = backtest
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(d.actualMWh).toFixed(1)}`)
    .join(' ');
  const backtestPredPath = backtest
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(d.predictedMWh).toFixed(1)}`)
    .join(' ');
  const forecastStartIdx = Math.max(backtest.length - 1, 0);
  const forecastPath = combined
    .slice(forecastStartIdx)
    .map((d, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(forecastStartIdx + idx).toFixed(1)} ${getY(d.predictedMWh).toFixed(1)}`)
    .join(' ');

  const hovered = hoverIdx !== null ? combined[hoverIdx] : null;

  return (
    <div className="chart-container" onMouseLeave={() => setHoverIdx(null)}>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Aug-Sep backtest and October weekly energy forecast in MWh">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const val = minV + range * t;
          const y = getY(val);
          return (
            <g key={t}>
              <line x1={pad.left} x2={w - pad.right} y1={y} y2={y} stroke="color-mix(in srgb, var(--pm-sidebar-text) 12%, transparent)" strokeDasharray="3 4" />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" fill="var(--pm-muted)" fontSize="11" fontFamily="IBM Plex Mono, monospace">
                {val.toFixed(0)}
              </text>
            </g>
          );
        })}

        {/* Shaded October forecast zone */}
        <rect x={splitX} y={pad.top} width={Math.max(w - pad.right - splitX, 0)} height={plotH} fill="color-mix(in srgb, var(--pm-warning) 8%, transparent)" />
        <line x1={splitX} x2={splitX} y1={pad.top} y2={pad.top + plotH} stroke="color-mix(in srgb, var(--pm-warning) 50%, transparent)" strokeDasharray="4 4" />
        <text x={splitX + 8} y={pad.top + 14} fill="var(--pm-accent-2)" fontSize="10.5" fontWeight="600">
          Oct Forecast (model estimate)
        </text>
        <text x={pad.left + 8} y={pad.top + 14} fill="var(--pm-muted)" fontSize="10.5">
          Aug–Sep Backtest
        </text>

        <path d={actualPath} fill="none" stroke="var(--pm-info)" strokeWidth="2.4" />
        <path d={backtestPredPath} fill="none" stroke="var(--pm-success)" strokeWidth="2" strokeDasharray="5 4" />
        <path d={forecastPath} fill="none" stroke="var(--pm-warning)" strokeWidth="2.6" strokeDasharray="6 4" />

        {combined.map((d, i) => (
          <g key={d.label} onMouseEnter={() => setHoverIdx(i)} style={{ cursor: 'pointer' }}>
            {d.actualMWh != null && (
              <circle cx={getX(i)} cy={getY(d.actualMWh)} r={hoverIdx === i ? 5 : 3.2} fill="var(--pm-info)" />
            )}
            <circle
              cx={getX(i)}
              cy={getY(d.predictedMWh)}
              r={hoverIdx === i ? 5 : 3.2}
              fill={d.isForecast ? 'var(--pm-warning)' : 'var(--pm-success)'}
            />
            <text x={getX(i)} y={h - 10} textAnchor="middle" fill="var(--pm-muted)" fontSize="10.5" fontFamily="IBM Plex Mono, monospace">
              {d.label}
            </text>
            <rect
              x={getX(i) - plotW / (combined.length * 2)}
              y={pad.top}
              width={plotW / combined.length}
              height={plotH + 22}
              fill="transparent"
            />
          </g>
        ))}
      </svg>

      {hovered && (
        <div
          className="chart-tooltip"
          style={{
            left: `${Math.min(Math.max((getX(hoverIdx) / w) * 100, 16), 84)}%`,
            top: '20%',
          }}
        >
          <div className="chart-tooltip-title">{hovered.label}</div>
          {hovered.actualMWh != null && (
            <div className="chart-tooltip-row">
              <span style={{ color: 'var(--pm-info)' }}>Actual</span>
              <strong className="mono">{hovered.actualMWh.toFixed(1)} MWh</strong>
            </div>
          )}
          <div className="chart-tooltip-row">
            <span style={{ color: hovered.isForecast ? 'var(--pm-warning)' : 'var(--pm-success)' }}>
              {hovered.isForecast ? 'Forecast' : 'Backtest'}
            </span>
            <strong className="mono">{hovered.predictedMWh.toFixed(1)} MWh</strong>
          </div>
        </div>
      )}
    </div>
  );
}

export function SmartMeterView({
  consumers,
  divisions,
  transformers,
  smartMeterTelemetry,
  permissions,
  currentUser,
  onSelectConsumer,
  onRecordExport,
}) {
  const [healthFilter, setHealthFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const profile24h = smartMeterTelemetry?.profile24h || [];
  const octoberForecast = smartMeterTelemetry?.octoberForecast;
  const segments = smartMeterTelemetry?.segments || [];
  const weatherSample = smartMeterTelemetry?.weatherSample;

  const pilot = useMemo(
    () => computePilotAggregates(divisions, consumers, profile24h),
    [divisions, consumers, profile24h]
  );

  const healthCounts = useMemo(() => {
    let normal = 0;
    let checkMeter = 0;
    let dataMissing = 0;
    consumers.forEach((c) => {
      if (c.meterHealth === 'Check meter') checkMeter += 1;
      else if (c.meterHealth === 'Data missing') dataMissing += 1;
      else normal += 1;
    });
    return { normal, checkMeter, dataMissing };
  }, [consumers]);

  const filteredMeters = useMemo(() => {
    const q = search.trim().toLowerCase();
    return consumers.filter((c) => {
      if (healthFilter !== 'ALL' && c.meterHealth !== healthFilter) return false;
      if (!q) return true;
      return (
        c.alias.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.divisionName.toLowerCase().includes(q) ||
        c.transformerId.toLowerCase().includes(q)
      );
    });
  }, [consumers, healthFilter, search]);

  const overloadedSample = useMemo(
    () => (transformers || []).filter((t) => Number(t.loadPctSample) >= 85),
    [transformers]
  );

  const handleExportAliases = () => {
    const res = exportConsumersAliasCSV(filteredMeters, 'power_monitor_smart_meters_aliases');
    onRecordExport({
      id: `EXP-${Math.floor(100 + Math.random() * 900)}`,
      timestamp: res.timestamp,
      fileName: res.fileName,
      filterLabel: 'Smart Meter Health CSV (Aliases Only)',
      rowCount: res.rowCount,
      exportedBy: currentUser?.fullName || 'Authority User (Demo)',
    });
  };

  return (
    <div className="animate-view">
      <div className="page-header">
        <div>
          <h1>Smart Meter Telemetry &amp; Segments</h1>
          <p>
            15-minute load envelope, peak-to-average ratio, October forecast with Aug–Sep backtest, 5 consumer segments, and Abnormal usage / Check meter review.
          </p>
        </div>
        <div className="header-actions">
          <SourceBadge source={smartMeterTelemetry?.source || 'mock'} />
          {permissions.exportReports && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportAliases}>
              <IconDownload size={14} />
              Export Meters CSV (Aliases)
            </button>
          )}
        </div>
      </div>

      {/* Pilot Summary Strip */}
      <section className="kpi-grid-5">
        <div className="kpi-card tone-blue">
          <div className="kpi-top">
            <span className="kpi-label">Pilot Smart Meters</span>
            <span className="kpi-icon-box"><IconActivity size={16} /></span>
          </div>
          <div className="kpi-value">{pilot.totalSmartMeters.toLocaleString('en-IN')}</div>
          <div className="kpi-meta"><span className="trend-neutral">{pilot.divisionCount} divisions</span></div>
        </div>
        <div className="kpi-card tone-blue">
          <div className="kpi-top">
            <span className="kpi-label">Daily Pilot Energy</span>
            <span className="kpi-icon-box"><IconBolt size={16} /></span>
          </div>
          <div className="kpi-value">{formatEnergy(pilot.dailyEnergyKWh)}</div>
          <div className="kpi-meta"><span className="trend-neutral">{formatEnergy(pilot.monthlyEnergyKWh)} / mo</span></div>
        </div>
        <div className="kpi-card tone-red">
          <div className="kpi-top">
            <span className="kpi-label">Evening Peak Demand</span>
            <span className="kpi-icon-box"><IconAlertTriangle size={16} /></span>
          </div>
          <div className="kpi-value">{pilot.peakDemandMW.toFixed(2)} MW</div>
          <div className="kpi-meta"><span className="trend-warn">Peak at {pilot.peakTime}</span></div>
        </div>
        <div className="kpi-card tone-yellow">
          <div className="kpi-top">
            <span className="kpi-label">Peak-to-Average (PAR)</span>
            <span className="kpi-icon-box"><IconActivity size={16} /></span>
          </div>
          <div className="kpi-value">{pilot.peakToAverageRatio}×</div>
          <div className="kpi-meta"><span className="trend-neutral">Avg {pilot.avgDemandMW} MW · Low {pilot.lowTime}</span></div>
        </div>
        <div className="kpi-card tone-green">
          <div className="kpi-top">
            <span className="kpi-label">Est. Daily Billing</span>
            <span className="kpi-icon-box"><IconBolt size={16} /></span>
          </div>
          <div className="kpi-value">{formatINR(pilot.illustrativeDailyBillINR)}</div>
          <div className="kpi-meta"><span className="trend-neutral">illustrative</span></div>
        </div>
      </section>

      {/* 15-Minute Usage Curve */}
      <section className="glass-card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">15-Minute Pilot Usage Profile (96 Intervals)</h2>
            <p className="card-subtitle">
              Evening peak: <strong className="mono">{pilot.peakDemandMW.toFixed(2)} MW</strong> at <strong className="mono">{pilot.peakTime}</strong> · Low: <strong className="mono">{pilot.lowDemandMW.toFixed(2)} MW</strong> at <strong className="mono">{pilot.lowTime}</strong> · PAR: <strong className="mono">{pilot.peakToAverageRatio}×</strong>
            </p>
          </div>
          <SourceBadge source="mock" compact />
        </div>
        <FifteenMinProfileChart profile24h={profile24h} />
      </section>

      {/* October Forecast + Aug-Sep Backtest */}
      <section className="glass-card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">October Forecast &amp; Aug–Sep Backtest (Weekly MWh)</h2>
            <p className="card-subtitle">
              {octoberForecast?.note || 'Aug–Sep backtest vs October forecast (model estimate — human decides)'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11.5, color: 'var(--pm-info)' }}>● Actual</span>
            <span style={{ fontSize: 11.5, color: 'var(--pm-success)' }}>● Backtest</span>
            <span style={{ fontSize: 11.5, color: 'var(--pm-warning)' }}>● Oct Forecast</span>
            <SourceBadge source={octoberForecast?.source || 'model'} compact />
          </div>
        </div>
        <ForecastBacktestChart octoberForecast={octoberForecast} />
      </section>

      {/* 5 Consumer Segments */}
      <section className="glass-card" style={{ marginBottom: 18 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">5 Consumer Segments &amp; Operational Recommendations</h2>
            <p className="card-subtitle">
              Heavy steady users (297 meters, 27%) drive <strong>67% of evening energy</strong>. Totals reflect rounded segment fallback counts.
            </p>
          </div>
          <SourceBadge source="mock" compact />
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Segment</th>
                <th className="num">Meters</th>
                <th className="num">Share</th>
                <th className="num">Evening Energy</th>
                <th className="num">Avg Daily</th>
                <th className="num">Illustrative Mo. ₹</th>
                <th>Recommendation</th>
              </tr>
            </thead>
            <tbody>
              {segments.map((seg) => {
                const isHeavy = seg.id === 'SEG-1';
                const estMonthlyINR = Math.round(seg.avgDailyKWh * 30 * 6.3);
                return (
                  <tr key={seg.id} style={isHeavy ? { background: 'color-mix(in srgb, var(--pm-warning) 8%, transparent)' } : undefined}>
                    <td>
                      <div style={{ fontWeight: 700 }}>
                        {seg.name}
                        {isHeavy && (
                          <span style={{ marginLeft: 8, fontSize: 10.5, color: 'var(--pm-accent-2)', fontWeight: 600 }}>
                            67% evening load driver
                          </span>
                        )}
                      </div>
                      <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>{seg.id}</div>
                    </td>
                    <td className="num mono" style={{ fontWeight: 700 }}>{seg.count}</td>
                    <td className="num mono">{seg.pct}%</td>
                    <td className="num mono" style={{ color: isHeavy ? 'var(--pm-accent-2)' : 'var(--text-primary)', fontWeight: isHeavy ? 700 : 400 }}>
                      {seg.eveningEnergySharePct}%
                    </td>
                    <td className="num mono">{seg.avgDailyKWh} kWh</td>
                    <td className="num mono">{formatINR(estMonthlyINR)} <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>illustrative</span></td>
                    <td style={{ fontSize: 12.5, color: 'var(--text-secondary)', minWidth: 240 }}>{seg.recommendation}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Abnormal Usage / Check Meter Health List */}
      <section className="grid-asymmetric">
        <div className="glass-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Abnormal usage / Check meter</h2>
              <p className="card-subtitle">
                Meters flagged as <strong>Check meter</strong> or <strong>Data missing</strong> — labelled &ldquo;needs investigation&rdquo;; a human decides.
              </p>
            </div>
            <SourceBadge source="model" compact />
          </div>

          <div className="toolbar" style={{ marginBottom: 12 }}>
            <div className="toolbar-group">
              <div className="toolbar-search">
                <IconSearch size={15} />
                <input
                  type="text"
                  className="input"
                  placeholder="Search Meter alias, ID, transformer..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="segmented">
              <button type="button" className={healthFilter === 'ALL' ? 'active' : ''} onClick={() => setHealthFilter('ALL')}>
                All ({consumers.length})
              </button>
              <button type="button" className={healthFilter === 'Normal' ? 'active' : ''} onClick={() => setHealthFilter('Normal')}>
                Normal ({healthCounts.normal})
              </button>
              <button type="button" className={healthFilter === 'Check meter' ? 'active' : ''} onClick={() => setHealthFilter('Check meter')}>
                Check meter ({healthCounts.checkMeter})
              </button>
              <button type="button" className={healthFilter === 'Data missing' ? 'active' : ''} onClick={() => setHealthFilter('Data missing')}>
                Data missing ({healthCounts.dataMissing})
              </button>
            </div>
          </div>

          <div className="table-wrap" style={{ maxHeight: 380, overflowY: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Meter Alias</th>
                  <th>Division / DTR</th>
                  <th>Health Label</th>
                  <th>Source</th>
                  <th className="num">Monthly</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {filteredMeters.slice(0, 20).map((m) => {
                  const tone =
                    m.meterHealth === 'Check meter'
                      ? 'red'
                      : m.meterHealth === 'Data missing'
                      ? 'yellow'
                      : 'green';
                  return (
                    <tr key={m.id} style={{ cursor: 'pointer' }} onClick={() => onSelectConsumer(m)}>
                      <td>
                        <button type="button" className="cell-link-btn" onClick={() => onSelectConsumer(m)}>
                          {m.alias}
                        </button>
                        <div className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{m.id}</div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div>{m.divisionName}</div>
                        <div className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{m.transformerId}</div>
                      </td>
                      <td>
                        <span className={`status-text ${tone}`}>
                          {m.meterHealth === 'Normal' ? <IconCheckCircle size={13} /> : <IconAlertTriangle size={13} />}
                          {m.meterHealth}
                        </span>
                      </td>
                      <td><SourceBadge source={m.healthSource || 'mock'} compact /></td>
                      <td className="num mono">{formatEnergy(m.monthlyConsumptionKWh)}</td>
                      <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{m.investigationNote}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Weather & Transformer 85% Load Threshold — explicitly marked "Sample data, not from the dataset" */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="glass-card">
            <div className="card-header" style={{ marginBottom: 10 }}>
              <div>
                <h2 className="card-title">Weather Monitoring</h2>
                <p className="card-subtitle">Sample data, not from the dataset</p>
              </div>
              <SourceBadge source="mock" compact />
            </div>
            <div className="demo-notice" style={{ marginBottom: 12 }}>
              <div className="demo-notice-text">
                <IconInfo size={14} />
                <span>Sample data, not from the dataset</span>
              </div>
            </div>
            {weatherSample && (
              <div className="kv-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginBottom: 8 }}>
                <div>
                  <div className="kv-label">Temp</div>
                  <div className="kv-value mono">{weatherSample.temperatureC}°C</div>
                </div>
                <div>
                  <div className="kv-label">Humidity</div>
                  <div className="kv-value mono">{weatherSample.humidityPct}%</div>
                </div>
                <div>
                  <div className="kv-label">Wind</div>
                  <div className="kv-value mono">{weatherSample.windKmh} km/h</div>
                </div>
              </div>
            )}
            <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{weatherSample?.advisory}</p>
          </div>

          <div className="glass-card">
            <div className="card-header" style={{ marginBottom: 10 }}>
              <div>
                <h2 className="card-title">Transformer Load (85% Threshold)</h2>
                <p className="card-subtitle">Sample data, not from the dataset</p>
              </div>
              <SourceBadge source="mock" compact />
            </div>
            <div className="alert-list">
              {(overloadedSample.length ? overloadedSample : (transformers || []).slice(0, 4)).map((trf) => (
                <div key={trf.id} className={`alert-row ${trf.loadPctSample >= 85 ? 'overdue' : ''}`}>
                  <div className="alert-row-main">
                    <div className="alert-row-title">{trf.id} · {trf.name}</div>
                    <div className="alert-row-sub">Rated {trf.ratedKVA} kVA · Sample load check</div>
                  </div>
                  <span className={`mono status-text ${trf.loadPctSample >= 85 ? 'red' : 'yellow'}`}>
                    {trf.loadPctSample}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
