import { useState, useMemo } from 'react';
import ConsumptionChart from '../../components/ps2/ConsumerConsumptionChart.jsx';
import SmartMeterChart from '../../components/ps2/ConsumerSmartMeterChart.jsx';
import {
  InfoIcon,
  ChartIcon,
  BarChartIcon,
  BoltIcon,
  ActivityIcon,
  TrendUpIcon,
  TrendDownIcon,
  ReceiptIcon,
  MeterIcon,
  ClockIcon,
  CheckCircleIcon,
} from '../../components/ps2/ConsumerIcons.jsx';
import { SAMPLE_CONSUMPTION } from '../../services/consumerInitialData.js';
import {
  calculateElectricityBill,
  calculateUnitsConsumed,
  estimateIntervalCost,
  formatCurrency,
  formatNumber,
} from '../../utils/consumerBilling.js';

export default function ConsumptionPage({
  profile,
  meter,
  smartMeter,
  language,
  t,
}) {
  const [period, setPeriod] = useState('monthly');
  const [chartType, setChartType] = useState('line');

  const currentCycleUnits = useMemo(
    () => calculateUnitsConsumed(meter.currentReading, meter.previousReading),
    [meter.currentReading, meter.previousReading]
  );

  const activeData = useMemo(() => {
    const base = SAMPLE_CONSUMPTION[period] || SAMPLE_CONSUMPTION.monthly;
    if (period === 'monthly') {
      return base.map((item, idx) =>
        idx === base.length - 1 ? { ...item, units: currentCycleUnits } : item
      );
    }
    return base;
  }, [period, currentCycleUnits]);

  const stats = useMemo(() => {
    const values = activeData.map((d) => d.units);
    const total = values.reduce((sum, v) => sum + v, 0);
    const highestItem = activeData.reduce((a, b) => (b.units > a.units ? b : a), activeData[0]);
    const lowestItem = activeData.reduce((a, b) => (b.units < a.units ? b : a), activeData[0]);
    const divisor =
      period === 'daily'
        ? activeData.length
        : period === 'weekly'
          ? activeData.length * 7
          : activeData.length * 30;
    const avgDaily = total / Math.max(divisor, 1);
    const estimatedBill =
      period === 'monthly'
        ? calculateElectricityBill(currentCycleUnits).total
        : estimateIntervalCost(total);

    return {
      total: Number(total.toFixed(1)),
      avgDaily: Number(avgDaily.toFixed(2)),
      highest: highestItem,
      lowest: lowestItem,
      estimatedBill,
    };
  }, [activeData, period, currentCycleUnits]);

  const weekCurrent = SAMPLE_CONSUMPTION.comparisons.currentWeek;
  const weekPrev = SAMPLE_CONSUMPTION.comparisons.previousWeek;
  const weekDiffPct = ((weekCurrent - weekPrev) / weekPrev) * 100;
  const weekMax = Math.max(weekCurrent, weekPrev, 1);

  const monthCurrent = currentCycleUnits;
  const monthPrev = SAMPLE_CONSUMPTION.comparisons.previousMonth;
  const monthDiffPct = ((monthCurrent - monthPrev) / Math.max(monthPrev, 1)) * 100;
  const monthMax = Math.max(monthCurrent, monthPrev, 1);

  const avgValue = stats.total / Math.max(activeData.length, 1);

  return (
    <div className="page-stack animate-page">
      <div className="sample-banner" role="note">
        <InfoIcon size={17} />
        <span>
          <strong>{t.consumption.sampleTag}:</strong> {t.sampleNotice}
        </span>
      </div>

      {/* ================= SMART METER 15-MIN ANALYTICS ================= */}
      {smartMeter && (
        <section className="page-stack" style={{ gap: '18px' }} aria-labelledby="smart-meter-heading">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <div>
              <h2 id="smart-meter-heading" className="section-title" style={{ fontSize: '1.35rem' }}>
                Smart Meter Load Profile (15-Minute Intervals)
              </h2>
              <div className="meta-line" style={{ marginTop: '4px' }}>
                <span className="tabular">{smartMeter.consumerId}</span>
                <span className="meta-sep" aria-hidden="true">·</span>
                <span className="tabular">{smartMeter.divisionId}</span>
                <span className="meta-sep" aria-hidden="true">·</span>
                <span className="tabular">{smartMeter.transformerId}</span>
                <span className="meta-sep" aria-hidden="true">·</span>
                <span>{profile.tariffCategory || 'LT-Domestic'}</span>
              </div>
            </div>
            <span className="status-inline info">
              <MeterIcon size={16} />
              <span>{smartMeter.activeSegment?.name}</span>
            </span>
          </div>

          {/* Smart Meter KPI Row */}
          <div className="smart-kpi-grid">
            <div className="glass-card kpi-card highlight">
              <div className="kpi-top">
                <span className="kpi-label">15-Min Total (24 hrs)</span>
                <span className="kpi-icon"><BoltIcon size={17} /></span>
              </div>
              <div className="kpi-value">
                {formatNumber(smartMeter.totalKwh, 2)}
                <span className="kpi-unit">kWh</span>
              </div>
              <div className="kpi-foot">96 intervals summed</div>
            </div>

            <div className="glass-card kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Peak Demand</span>
                <span className="kpi-icon amber"><TrendUpIcon size={17} /></span>
              </div>
              <div className="kpi-value" style={{ color: 'var(--pm-warning)' }}>
                {formatNumber(smartMeter.peakSlot.demandKw, 2)}
                <span className="kpi-unit">kW</span>
              </div>
              <div className="kpi-foot tabular">At {smartMeter.peakSlot.label}</div>
            </div>

            <div className="glass-card kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Average Demand</span>
                <span className="kpi-icon"><ActivityIcon size={17} /></span>
              </div>
              <div className="kpi-value">
                {formatNumber(smartMeter.avgKw, 2)}
                <span className="kpi-unit">kW</span>
              </div>
              <div className="kpi-foot">Daily mean load</div>
            </div>

            <div className="glass-card kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Peak-to-Average Ratio</span>
                <span className={`kpi-icon ${smartMeter.par > 2.2 ? 'amber' : 'green'}`}>
                  <MeterIcon size={17} />
                </span>
              </div>
              <div className="kpi-value">
                {formatNumber(smartMeter.par, 2)}
                <span className="kpi-unit">PAR</span>
              </div>
              <div className="kpi-foot">
                {smartMeter.par > 2.2 ? 'High peak concentration' : 'Balanced demand curve'}
              </div>
            </div>
          </div>

          {/* 15-Minute Usage Chart */}
          <div className="glass-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">15-Minute Smart Meter Usage (00:00 – 23:45)</h3>
                <p className="card-subtitle">
                  Hover any bar to inspect kW demand and 15-min kWh energy · Dashed line shows average load ({smartMeter.avgKw} kW)
                </p>
              </div>
              <span className="meta-line">{t.consumption.sampleTag}</span>
            </div>
            <SmartMeterChart series={smartMeter.series} avgKw={smartMeter.avgKw} />
          </div>

          {/* Peak Times + Recommendations */}
          <div className="comparison-grid">
            <div className="glass-card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Peak Times</h3>
                  <p className="card-subtitle">Detected high-demand windows from 15-min intervals</p>
                </div>
                <span className="kpi-icon amber"><ClockIcon size={17} /></span>
              </div>
              <div className="preview-list">
                {smartMeter.peakWindows.map((win, idx) => (
                  <div key={win.range} className="preview-row">
                    <div className="preview-row-top">
                      <span className="preview-title tabular">
                        {idx + 1}. {win.range}
                      </span>
                      <span className="status-inline warning tabular">
                        {formatNumber(win.peakKw, 2)} kW peak
                      </span>
                    </div>
                    <div className="meta-line">
                      <span>{win.intervals} × 15-min blocks</span>
                      <span className="meta-sep" aria-hidden="true">·</span>
                      <span className="tabular">{formatNumber(win.totalKwh, 2)} kWh used</span>
                    </div>
                  </div>
                ))}
                <div className="preview-row">
                  <div className="preview-row-top">
                    <span className="preview-title tabular">
                      Secondary morning peak · {smartMeter.morningPeak.label}
                    </span>
                    <span className="status-inline info tabular">
                      {formatNumber(smartMeter.morningPeak.demandKw, 2)} kW
                    </span>
                  </div>
                  <div className="meta-line">
                    <span>Typical water-heater / kitchen overlap window</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="glass-card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">Recommendations</h3>
                  <p className="card-subtitle">Tailored load-shifting actions to reduce peak demand & PAR</p>
                </div>
                <span className="kpi-icon green"><CheckCircleIcon size={17} /></span>
              </div>
              <div className="preview-list">
                {smartMeter.recommendations.map((rec) => (
                  <div key={rec.id} className="preview-row">
                    <div className="preview-row-top">
                      <span className="preview-title">{rec.title}</span>
                      <span className="status-inline normal" style={{ fontSize: '0.76rem' }}>
                        {rec.priority}
                      </span>
                    </div>
                    <p className="preview-desc">{rec.detail}</p>
                    <div className="meta-line" style={{ color: 'var(--pm-accent-strong)' }}>
                      <span>{rec.savings}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 5 Consumer Segments */}
          <div className="glass-card">
            <div className="card-header">
              <div>
                <h3 className="card-title">5 Consumer Segments</h3>
                <p className="card-subtitle">
                  Division load clustering based on 15-minute smart meter shapes ({smartMeter.divisionId})
                </p>
              </div>
              <span className="meta-line">
                Your segment: <strong style={{ color: 'var(--pm-accent-strong)' }}>{smartMeter.activeSegment?.id}</strong>
              </span>
            </div>

            <div className="segment-list-grid">
              {smartMeter.segments.map((seg) => (
                <div
                  key={seg.id}
                  className={`segment-row-card ${seg.isCurrent ? 'current' : ''}`}
                >
                  <div className="preview-row-top">
                    <span className="preview-title">
                      {seg.id} · {seg.name}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {seg.isCurrent && (
                        <span className="status-inline info" style={{ fontSize: '0.78rem' }}>
                          <CheckCircleIcon size={14} />
                          Your profile
                        </span>
                      )}
                      <span className="tabular" style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                        {seg.sharePct}%
                      </span>
                    </div>
                  </div>

                  <div className="compare-track" style={{ margin: '8px 0' }}>
                    <div
                      className={`compare-fill ${seg.isCurrent ? 'current' : 'previous'}`}
                      style={{ width: `${seg.sharePct * 2.4}%` }}
                    />
                  </div>

                  <div className="meta-line">
                    <span>Peak: {seg.typicalPeak}</span>
                    <span className="meta-sep" aria-hidden="true">·</span>
                    <span className="tabular">Avg PAR: {seg.avgPar.toFixed(2)}</span>
                    <span className="meta-sep" aria-hidden="true">·</span>
                    <span>{seg.description}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ================= STANDARD PERIOD TRENDS ================= */}
      <section className="consumption-controls" style={{ paddingTop: '8px' }}>
        <div>
          <h2 className="section-title" style={{ fontSize: '1.25rem' }}>
            {t.consumption.title}
          </h2>
          <p className="section-desc">{t.consumption.subtitle}</p>
        </div>

        <div className="chart-controls-right">
          <div className="segmented-control" role="tablist" aria-label="Consumption period">
            {[
              { id: 'daily', label: t.consumption.daily },
              { id: 'weekly', label: t.consumption.weekly },
              { id: 'monthly', label: t.consumption.monthly },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={period === item.id}
                className={`segment-btn ${period === item.id ? 'active' : ''}`}
                onClick={() => setPeriod(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="segmented-control" role="tablist" aria-label="Graph type">
            <button
              type="button"
              role="tab"
              aria-selected={chartType === 'line'}
              className={`segment-btn ${chartType === 'line' ? 'active' : ''}`}
              onClick={() => setChartType('line')}
            >
              <ChartIcon size={15} />
              <span>{t.consumption.lineGraph}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chartType === 'bar'}
              className={`segment-btn ${chartType === 'bar' ? 'active' : ''}`}
              onClick={() => setChartType('bar')}
            >
              <BarChartIcon size={15} />
              <span>{t.consumption.barGraph}</span>
            </button>
          </div>
        </div>
      </section>

      <section className="summary-grid-5">
        <div className="glass-card kpi-card highlight">
          <div className="kpi-top">
            <span className="kpi-label">{t.consumption.totalUnits}</span>
            <span className="kpi-icon"><BoltIcon size={17} /></span>
          </div>
          <div className="kpi-value">
            {formatNumber(stats.total, stats.total % 1 === 0 ? 0 : 1)}
            <span className="kpi-unit">kWh</span>
          </div>
          <div className="kpi-foot">{t.consumption.sampleTag}</div>
        </div>

        <div className="glass-card kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">{t.consumption.avgDaily}</span>
            <span className="kpi-icon"><ActivityIcon size={17} /></span>
          </div>
          <div className="kpi-value">
            {formatNumber(stats.avgDaily, 1)}
            <span className="kpi-unit">kWh</span>
          </div>
          <div className="kpi-foot">/ day</div>
        </div>

        <div className="glass-card kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">{t.consumption.highestUsage}</span>
            <span className="kpi-icon amber"><TrendUpIcon size={17} /></span>
          </div>
          <div className="kpi-value">
            {formatNumber(stats.highest.units, stats.highest.units % 1 === 0 ? 0 : 1)}
            <span className="kpi-unit">kWh</span>
          </div>
          <div className="kpi-foot">{stats.highest.label}</div>
        </div>

        <div className="glass-card kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">{t.consumption.lowestUsage}</span>
            <span className="kpi-icon green"><TrendDownIcon size={17} /></span>
          </div>
          <div className="kpi-value">
            {formatNumber(stats.lowest.units, stats.lowest.units % 1 === 0 ? 0 : 1)}
            <span className="kpi-unit">kWh</span>
          </div>
          <div className="kpi-foot">{stats.lowest.label}</div>
        </div>

        <div className="glass-card kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">{t.consumption.estimatedBill}</span>
            <span className="kpi-icon"><ReceiptIcon size={17} /></span>
          </div>
          <div className="kpi-value">
            {formatCurrency(stats.estimatedBill, language)}
          </div>
          <div className="kpi-foot">
            {period === 'monthly' ? 'Current cycle slab' : 'Estimated interval cost'}
          </div>
        </div>
      </section>

      <section className="glass-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">
              {period === 'daily'
                ? `${t.consumption.daily} ${t.nav.consumption}`
                : period === 'weekly'
                  ? `${t.consumption.weekly} ${t.nav.consumption}`
                  : `${t.consumption.monthly} ${t.nav.consumption}`}
            </h3>
            <p className="card-subtitle">
              Hover or focus any data point for kWh and estimated cost · Dashed amber line shows period average
            </p>
          </div>
          <span className="meta-line">{t.consumption.sampleTag}</span>
        </div>

        <ConsumptionChart
          key={`${period}-${chartType}`}
          data={activeData}
          chartType={chartType}
          language={language}
          t={t}
        />
      </section>

      <section>
        <div className="section-head">
          <div>
            <h3 className="section-title">{t.consumption.comparisonTitle}</h3>
          </div>
        </div>
        <div className="comparison-grid">
          <div className="glass-card">
            <div className="card-header" style={{ marginBottom: '12px' }}>
              <h4 className="card-title">{t.consumption.weekCompare}</h4>
              <span className={`delta-text ${weekDiffPct > 0 ? 'up' : 'down'}`}>
                {weekDiffPct > 0 ? <TrendUpIcon size={15} /> : <TrendDownIcon size={15} />}
                {weekDiffPct > 0 ? '+' : ''}
                {weekDiffPct.toFixed(1)}%
              </span>
            </div>
            <div className="comparison-metrics">
              <span className="comparison-main">
                {formatNumber(weekCurrent, 1)} <span className="kpi-unit">kWh</span>
              </span>
              <span className="meta-line">
                {Math.abs(weekDiffPct).toFixed(1)}%{' '}
                {weekDiffPct > 0 ? t.consumption.higherThanPrev : t.consumption.lowerThanPrev}
              </span>
            </div>
            <div className="compare-bar-group">
              <div className="compare-bar-row">
                <span style={{ color: 'var(--text-primary)' }}>{t.consumption.currentPeriod}</span>
                <div className="compare-track">
                  <div
                    className="compare-fill current"
                    style={{ width: `${(weekCurrent / weekMax) * 100}%` }}
                  />
                </div>
                <span className="tabular" style={{ textAlign: 'right' }}>
                  {formatNumber(weekCurrent, 1)} kWh
                </span>
              </div>
              <div className="compare-bar-row">
                <span style={{ color: 'var(--text-muted)' }}>{t.consumption.previousPeriod}</span>
                <div className="compare-track">
                  <div
                    className="compare-fill previous"
                    style={{ width: `${(weekPrev / weekMax) * 100}%` }}
                  />
                </div>
                <span className="tabular" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                  {formatNumber(weekPrev, 1)} kWh
                </span>
              </div>
            </div>
          </div>

          <div className="glass-card">
            <div className="card-header" style={{ marginBottom: '12px' }}>
              <h4 className="card-title">{t.consumption.monthCompare}</h4>
              <span className={`delta-text ${monthDiffPct > 0 ? 'up' : 'down'}`}>
                {monthDiffPct > 0 ? <TrendUpIcon size={15} /> : <TrendDownIcon size={15} />}
                {monthDiffPct > 0 ? '+' : ''}
                {monthDiffPct.toFixed(1)}%
              </span>
            </div>
            <div className="comparison-metrics">
              <span className="comparison-main">
                {formatNumber(monthCurrent, monthCurrent % 1 === 0 ? 0 : 1)}{' '}
                <span className="kpi-unit">kWh</span>
              </span>
              <span className="meta-line">
                {Math.abs(monthDiffPct).toFixed(1)}%{' '}
                {monthDiffPct > 0 ? t.consumption.higherThanPrev : t.consumption.lowerThanPrev}
              </span>
            </div>
            <div className="compare-bar-group">
              <div className="compare-bar-row">
                <span style={{ color: 'var(--text-primary)' }}>{t.consumption.currentPeriod}</span>
                <div className="compare-track">
                  <div
                    className="compare-fill current"
                    style={{ width: `${(monthCurrent / monthMax) * 100}%` }}
                  />
                </div>
                <span className="tabular" style={{ textAlign: 'right' }}>
                  {formatNumber(monthCurrent, monthCurrent % 1 === 0 ? 0 : 1)} kWh
                </span>
              </div>
              <div className="compare-bar-row">
                <span style={{ color: 'var(--text-muted)' }}>{t.consumption.previousPeriod}</span>
                <div className="compare-track">
                  <div
                    className="compare-fill previous"
                    style={{ width: `${(monthPrev / monthMax) * 100}%` }}
                  />
                </div>
                <span className="tabular" style={{ textAlign: 'right', color: 'var(--text-muted)' }}>
                  {formatNumber(monthPrev, 0)} kWh
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="glass-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">{t.consumption.breakdownTable}</h3>
            <p className="card-subtitle">{t.consumption.sampleTag}</p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t.consumption.periodCol}</th>
                <th className="num">{t.consumption.usageCol}</th>
                <th className="num">{t.consumption.estCostCol}</th>
                <th>{t.consumption.statusCol}</th>
              </tr>
            </thead>
            <tbody>
              {activeData.map((row) => {
                const level =
                  row.units > avgValue * 1.1
                    ? { label: t.consumption.levelHigh, cls: 'warning' }
                    : row.units < avgValue * 0.88
                      ? { label: t.consumption.levelLow, cls: 'normal' }
                      : { label: t.consumption.levelNormal, cls: 'info' };
                return (
                  <tr key={row.label}>
                    <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{row.label}</td>
                    <td className="num">{formatNumber(row.units, row.units % 1 === 0 ? 0 : 1)}</td>
                    <td className="num">{formatCurrency(estimateIntervalCost(row.units), language)}</td>
                    <td>
                      <span className={`status-inline ${level.cls}`}>{level.label}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
