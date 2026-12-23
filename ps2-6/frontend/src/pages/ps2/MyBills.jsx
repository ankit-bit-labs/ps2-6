import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock, History, Receipt, TriangleAlert } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import { PageLoader } from '../../components/common/Loader.jsx';
import { useLanguage } from '../../hooks/useLanguage.js';
import consumerService from '../../services/consumerService.js';
import { formatCurrency, formatNumber } from '../../utils/consumerBilling.js';
import { buildYearlyBills } from '../../utils/consumerBillUtils.js';

const pad = (value) => String(value).padStart(2, '0');

const monthKeyFromDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;

const formatMonthLabel = (isoDate, language) => {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate || '';
  const locale = language === 'hi' ? 'hi-IN' : language === 'or' ? 'or-IN' : 'en-IN';
  try {
    return parsed.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  } catch {
    return parsed.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }
};

/**
 * /consumer/bills — Current month, past month and yearly electricity summary
 * for the signed-in demo consumer. Values are derived from the canonical meter
 * history using the existing monthly tariff (slabs, fixed charge, duty) applied
 * month by month; the reading date decides each month and year.
 */
export default function MyBills() {
  const { language, t } = useLanguage();
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedYear, setSelectedYear] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await consumerService.getSnapshot();
      setSnapshot(data);
    } catch (err) {
      setError(err?.message || 'load_failed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const yearlyBills = useMemo(() => buildYearlyBills(snapshot?.meter), [snapshot]);

  const monthlyByKey = useMemo(() => {
    const map = new Map();
    yearlyBills.forEach((summary) => {
      summary.months.forEach((month) => map.set(month.key, month));
    });
    return map;
  }, [yearlyBills]);

  const now = useMemo(() => new Date(), []);
  const currentKey = monthKeyFromDate(now);
  const previousKey = monthKeyFromDate(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const currentMonth = monthlyByKey.get(currentKey) || null;
  const pastMonth = monthlyByKey.get(previousKey) || null;

  const lastDayOfCurrentMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const todayKey = `${currentKey}-${pad(now.getDate())}`;
  const monthEndKey = `${currentKey}-${pad(lastDayOfCurrentMonth)}`;
  const isCurrentMonthIncomplete =
    Boolean(currentMonth) &&
    (currentMonth.date < monthEndKey || todayKey < monthEndKey);

  const activeYear = useMemo(() => {
    if (!yearlyBills.length) return null;
    return (
      yearlyBills.find((summary) => summary.year === selectedYear) ||
      yearlyBills.find((summary) => summary.year === now.getFullYear()) ||
      yearlyBills[0]
    );
  }, [yearlyBills, selectedYear, now]);

  if (loading && !snapshot) {
    return <PageLoader label={t.bills.loading} />;
  }

  if (error && !snapshot) {
    return (
      <section className="pm-page">
        <div className="pm-card">
          <p className="pm-alert pm-alert--danger">
            <TriangleAlert size={16} aria-hidden="true" />
            <span>{error === 'load_failed' ? t.bills.loadError : error}</span>
          </p>
          <div style={{ marginTop: 14 }}>
            <Button variant="primary" onClick={() => load()}>
              {t.bills.tryAgain}
            </Button>
          </div>
        </div>
      </section>
    );
  }

  const monthCards = [
    {
      id: 'current',
      label: t.bills.currentMonth,
      icon: Clock,
      tone: 'tone-info',
      summary: currentMonth,
      showSoFar: isCurrentMonthIncomplete,
    },
    {
      id: 'past',
      label: t.bills.pastMonth,
      icon: History,
      tone: 'tone-success',
      summary: pastMonth,
      showSoFar: false,
    },
  ];

  return (
    <section className="pm-page">
      <div className="pm-page-head">
        <div className="pm-page-head-copy">
          <span className="pm-eyebrow">
            <Receipt size={14} /> {t.bills.eyebrow}
          </span>
          <h2>{t.bills.title}</h2>
          <p>{t.bills.subtitle}</p>
        </div>
      </div>

      <div className="pm-bills-grid">
        {monthCards.map((card) => {
          const Icon = card.icon;
          const summary = card.summary;
          return (
            <article key={card.id} className="pm-card pm-bill-summary">
              <div className="pm-bill-summary-head">
                <div>
                  <span className="pm-kpi-label">{card.label}</span>
                  <div className="pm-bill-summary-title-row">
                    <h3 className="pm-bill-summary-title">
                      {summary ? formatMonthLabel(summary.date, language) : t.bills.noData}
                    </h3>
                    {card.showSoFar ? (
                      <span className="pm-badge pm-badge--accent">{t.bills.soFar}</span>
                    ) : null}
                  </div>
                </div>
                <span className={`pm-kpi-icon ${card.tone}`}>
                  <Icon size={17} aria-hidden="true" />
                </span>
              </div>

              {summary ? (
                <dl className="pm-bill-summary-metrics">
                  <div className="pm-bill-summary-metric">
                    <dt>{t.bills.totalAmount}</dt>
                    <dd>{formatCurrency(summary.amount, language)}</dd>
                  </div>
                  <div className="pm-bill-summary-metric">
                    <dt>{t.bills.unitsUsed}</dt>
                    <dd>{formatNumber(summary.units)} kWh</dd>
                  </div>
                </dl>
              ) : null}
            </article>
          );
        })}

        <article className="pm-card pm-bill-summary">
          <div className="pm-bill-summary-head">
            <div>
              <span className="pm-kpi-label">{t.bills.yearlyTotal}</span>
              <div className="pm-bill-summary-title-row">
                <h3 className="pm-bill-summary-title">
                  {activeYear ? activeYear.year : t.bills.noData}
                </h3>
              </div>
            </div>
            {yearlyBills.length ? (
              <div className="pm-bill-year-picker">
                <label className="pm-field-label" htmlFor="bill-year-select">
                  {t.bills.year}
                </label>
                <select
                  id="bill-year-select"
                  className="pm-input pm-select"
                  value={activeYear?.year ?? ''}
                  onChange={(event) => setSelectedYear(Number(event.target.value))}
                >
                  {yearlyBills.map((summary) => (
                    <option key={summary.year} value={summary.year}>
                      {summary.year}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <span className="pm-kpi-icon tone-violet">
                <CalendarDays size={17} aria-hidden="true" />
              </span>
            )}
          </div>

          {activeYear ? (
            <dl className="pm-bill-summary-metrics">
              <div className="pm-bill-summary-metric">
                <dt>{t.bills.totalAmount}</dt>
                <dd>{formatCurrency(activeYear.totalAmount, language)}</dd>
              </div>
              <div className="pm-bill-summary-metric">
                <dt>{t.bills.totalUnits}</dt>
                <dd>{formatNumber(activeYear.totalUnits)} kWh</dd>
              </div>
              <div className="pm-bill-summary-metric">
                <dt>{t.bills.monthsIncluded}</dt>
                <dd>
                  {t.bills.monthsOfYear.replace('{count}', String(activeYear.monthCount))}
                </dd>
              </div>
            </dl>
          ) : null}
        </article>
      </div>
    </section>
  );
}
