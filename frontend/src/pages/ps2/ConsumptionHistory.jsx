import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Gauge,
  History,
  RefreshCw,
  TrendingUp,
  TriangleAlert,
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import { PageLoader } from '../../components/common/Loader.jsx';
import MiniBarChart from '../../components/charts/MiniBarChart.jsx';
import { useNotifications } from '../../hooks/useNotifications.js';
import consumerService from '../../services/consumerService.js';
import {
  calculateElectricityBill,
  formatCurrency,
  formatDate,
  formatNumber,
} from '../../utils/consumerBilling.js';

/**
 * /consumer/history — Unified monthly consumption history derived from the
 * Consumer portal's meter history (same data store as the migrated portal).
 */
export default function ConsumptionHistory() {
  const { toast } = useNotifications();
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(
    async (announce = false) => {
      setLoading(true);
      setError('');
      try {
        const data = await consumerService.getSnapshot();
        setSnapshot(data);
        if (announce) {
          toast('Consumption history refreshed from the meter store.', 'info', {
            title: 'History updated',
          });
        }
      } catch (err) {
        setError(err.message || 'Could not load consumption history.');
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo(() => {
    const history = [...(snapshot?.meter?.history || [])].sort((a, b) =>
      String(a.date).localeCompare(String(b.date))
    );
    return history.map((row, index) => {
      const previous = index > 0 ? history[index - 1].units : null;
      const diff = previous == null ? null : Number((row.units - previous).toFixed(1));
      const bill = calculateElectricityBill(row.units);
      return { ...row, previous, diff, billTotal: bill.total };
    });
  }, [snapshot]);

  const stats = useMemo(() => {
    if (!rows.length) {
      return { total: 0, average: 0, highest: null, latest: null };
    }
    const total = rows.reduce((sum, row) => sum + Number(row.units || 0), 0);
    const highest = rows.reduce((best, row) => (row.units > best.units ? row : best), rows[0]);
    return {
      total,
      average: total / rows.length,
      highest,
      latest: rows[rows.length - 1],
    };
  }, [rows]);

  const chartData = useMemo(
    () =>
      rows.map((row) => ({
        label: new Date(`${row.date}T00:00:00`).toLocaleDateString('en-IN', {
          month: 'short',
          year: '2-digit',
        }),
        value: Number(row.units),
        color:
          stats.highest && row.date === stats.highest.date ? 'var(--pm-warning)' : 'var(--pm-success)',
      })),
    [rows, stats.highest]
  );

  if (loading && !snapshot) {
    return <PageLoader label="Loading consumption history…" />;
  }

  if (error && !snapshot) {
    return (
      <section className="pm-page">
        <div className="pm-card">
          <p className="pm-alert pm-alert--danger">
            <TriangleAlert size={16} aria-hidden="true" />
            <span>{error}</span>
          </p>
          <div style={{ marginTop: 14 }}>
            <Button variant="primary" icon={RefreshCw} onClick={() => load()}>
              Try again
            </Button>
          </div>
        </div>
      </section>
    );
  }

  const meter = snapshot?.meter;
  const profile = snapshot?.profile;

  return (
    <section className="pm-page">
      <div className="pm-page-head">
        <div className="pm-page-head-copy">
          <span className="pm-eyebrow">
            <History size={14} /> Meter records
          </span>
          <h2>Consumption History</h2>
          <p>
            Month-by-month meter readings for {profile?.consumerId} ({profile?.connectionNumber}),
            with estimated bills calculated from the demo residential tariff slabs.
          </p>
        </div>
        <div className="pm-page-actions">
          <Button variant="secondary" icon={RefreshCw} onClick={() => load(true)} loading={loading}>
            Refresh
          </Button>
          <Link to="/consumer/consumption" className="pm-btn pm-btn--primary pm-btn--md">
            <BarChart3 size={17} />
            <span>Open consumption</span>
          </Link>
        </div>
      </div>

      <div className="pm-kpi-grid">
        <div className="pm-kpi">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">Months recorded</span>
            <span className="pm-kpi-icon tone-info">
              <History size={17} />
            </span>
          </div>
          <div className="pm-kpi-value">{rows.length}</div>
          <div className="pm-kpi-meta">Available billing cycles</div>
        </div>
        <div className="pm-kpi">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">Total consumption</span>
            <span className="pm-kpi-icon tone-success">
              <Gauge size={17} />
            </span>
          </div>
          <div className="pm-kpi-value">{formatNumber(stats.total)} kWh</div>
          <div className="pm-kpi-meta">Sum of recorded monthly units</div>
        </div>
        <div className="pm-kpi">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">Average / month</span>
            <span className="pm-kpi-icon">
              <TrendingUp size={17} />
            </span>
          </div>
          <div className="pm-kpi-value">{formatNumber(stats.average, 1)} kWh</div>
          <div className="pm-kpi-meta">Across {rows.length} cycle(s)</div>
        </div>
        <div className="pm-kpi">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">Highest month</span>
            <span className="pm-kpi-icon tone-violet">
              <BarChart3 size={17} />
            </span>
          </div>
          <div className="pm-kpi-value">
            {stats.highest ? `${formatNumber(stats.highest.units)} kWh` : '—'}
          </div>
          <div className="pm-kpi-meta">
            {stats.highest
              ? new Date(`${stats.highest.date}T00:00:00`).toLocaleDateString('en-IN', {
                  month: 'long',
                  year: 'numeric',
                })
              : 'No readings yet'}
          </div>
        </div>
      </div>

      <div className="pm-grid-main-side">
        <div className="pm-profile-stack">
          <div className="pm-card">
            <div className="pm-card-head">
              <div>
                <h3 className="pm-card-title">Monthly consumption trend</h3>
                <p className="pm-card-subtitle">
                  Units (kWh) recorded per billing cycle — highest month highlighted.
                </p>
              </div>
            </div>
            <MiniBarChart
              data={chartData}
              color="var(--pm-success)"
              height={210}
              valueFormatter={(value) => formatNumber(value)}
              unit=" kWh"
            />
          </div>

          <div className="pm-card">
            <div className="pm-card-head">
              <div>
                <h3 className="pm-card-title">Billing cycle records</h3>
                <p className="pm-card-subtitle">
                  Meter reading, units consumed and change compared with the previous cycle.
                </p>
              </div>
              <Link to="/consumer/bills" className="pm-btn pm-btn--ghost pm-btn--sm">
                <span>View bills</span>
                <ArrowRight size={14} />
              </Link>
            </div>

            {rows.length ? (
              <div className="pm-table-wrap">
                <table className="pm-table">
                  <thead>
                    <tr>
                      <th>Billing period</th>
                      <th>Reading date</th>
                      <th className="is-right">Meter reading</th>
                      <th className="is-right">Units consumed</th>
                      <th>Change</th>
                      <th className="is-right">Est. bill</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...rows].reverse().map((row) => (
                      <tr key={row.date}>
                        <td>
                          <strong>
                            {new Date(`${row.date}T00:00:00`).toLocaleDateString('en-IN', {
                              month: 'long',
                              year: 'numeric',
                            })}
                          </strong>
                        </td>
                        <td>{formatDate(row.date)}</td>
                        <td className="is-right pm-mono">{formatNumber(row.reading)}</td>
                        <td className="is-right">
                          <strong>{formatNumber(row.units)} kWh</strong>
                        </td>
                        <td>
                          {row.diff == null ? (
                            <span className="pm-muted">First record</span>
                          ) : (
                            <span
                              className={`pm-badge ${
                                row.diff > 0 ? 'pm-badge--warning' : 'pm-badge--success'
                              }`}
                            >
                              {row.diff > 0 ? '+' : ''}
                              {formatNumber(row.diff, 1)} kWh
                            </span>
                          )}
                        </td>
                        <td className="is-right">{formatCurrency(row.billTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="pm-empty">
                <span className="pm-empty-icon">
                  <History size={22} />
                </span>
                <strong>No meter history recorded yet</strong>
                <p>Update your meter reading from the Consumer dashboard to see history here.</p>
              </div>
            )}
          </div>
        </div>

        <div className="pm-profile-stack">
          <div className="pm-card">
            <div className="pm-card-head">
              <div>
                <h3 className="pm-card-title">Current meter snapshot</h3>
                <p className="pm-card-subtitle">Live demo values from the Consumer portal.</p>
              </div>
            </div>
            <dl className="pm-kv-list">
              <div className="pm-kv">
                <dt>Consumer ID</dt>
                <dd className="pm-mono">{profile?.consumerId || '—'}</dd>
              </div>
              <div className="pm-kv">
                <dt>Connection number</dt>
                <dd className="pm-mono">{profile?.connectionNumber || '—'}</dd>
              </div>
              <div className="pm-kv">
                <dt>Tariff category</dt>
                <dd>{profile?.tariffCategory || 'Residential LT'}</dd>
              </div>
              <div className="pm-kv">
                <dt>Previous reading</dt>
                <dd>
                  {formatNumber(meter?.previousReading)} kWh · {formatDate(meter?.lastReadingDate)}
                </dd>
              </div>
              <div className="pm-kv">
                <dt>Current reading</dt>
                <dd>
                  {formatNumber(meter?.currentReading)} kWh ·{' '}
                  {formatDate(meter?.currentReadingDate)}
                </dd>
              </div>
              <div className="pm-kv">
                <dt>Latest units</dt>
                <dd>{stats.latest ? `${formatNumber(stats.latest.units)} kWh` : '—'}</dd>
              </div>
            </dl>
          </div>

          <div className="pm-card">
            <div className="pm-card-head">
              <div>
                <h3 className="pm-card-title">Understanding your bill</h3>
                <p className="pm-card-subtitle">Illustrative demo tariff used across the portal.</p>
              </div>
            </div>
            <ul className="pm-list">
              <li>First 50 kWh at ₹3.00 per unit.</li>
              <li>Next 150 kWh (51–200) at ₹4.80 per unit.</li>
              <li>Next 200 kWh (201–400) at ₹5.80 per unit.</li>
              <li>Above 400 kWh at ₹6.20 per unit.</li>
              <li>Fixed meter charge of ₹50 plus 4% electricity duty on energy charges.</li>
            </ul>
            <p className="pm-alert" style={{ marginTop: 14 }}>
              <TriangleAlert size={16} aria-hidden="true" />
              <span>
                Estimated bills are demo calculations from this browser&apos;s meter history. Open{' '}
                <Link to="/consumer/bills">My Bills</Link> to view and settle them in the demo.
              </span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
