import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  History,
  Receipt,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
  Wallet,
} from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import Input from '../../components/common/Input.jsx';
import Modal from '../../components/common/Modal.jsx';
import { PageLoader } from '../../components/common/Loader.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import consumerService from '../../services/consumerService.js';
import { todayISO } from '../../utils/formatDate.js';
import { formatCurrency, formatDate, formatNumber } from '../../utils/consumerBilling.js';
import { buildBills, readBillPayments, writeBillPayments } from '../../utils/consumerBillUtils.js';

const PAYMENT_METHODS = [
  'UPI',
  'Debit / Credit Card',
  'Net Banking',
  'Cash at collection counter',
];

const FILTERS = [
  { id: 'all', label: 'All bills' },
  { id: 'due', label: 'Due' },
  { id: 'paid', label: 'Paid' },
];

/**
 * /consumer/bills — Unified bill history for the signed-in demo consumer.
 * Bills are derived from the Consumer portal's meter history; demo payments
 * are persisted in localStorage (pm_unified_bill_payments_v1).
 */
export default function MyBills() {
  const { user } = useAuth();
  const { toast, addNotification } = useNotifications();

  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [payments, setPayments] = useState(() => readBillPayments());
  const [filter, setFilter] = useState('all');
  const [detailBillId, setDetailBillId] = useState(null);
  const [payBillId, setPayBillId] = useState(null);
  const [method, setMethod] = useState(PAYMENT_METHODS[0]);
  const [paying, setPaying] = useState(false);

  const load = useCallback(
    async (announce = false) => {
      setLoading(true);
      setError('');
      try {
        const data = await consumerService.getSnapshot();
        setSnapshot(data);
        if (announce) {
          toast('Bills recalculated from the latest meter readings.', 'info', {
            title: 'Bills refreshed',
          });
        }
      } catch (err) {
        setError(err.message || 'Could not load your bills.');
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    load();
  }, [load]);

  const bills = useMemo(
    () => buildBills(snapshot?.meter, payments),
    [snapshot, payments]
  );

  const stats = useMemo(() => {
    const due = bills.filter((bill) => !bill.isPaid);
    const paid = bills.filter((bill) => bill.isPaid);
    const sum = (list) => list.reduce((total, bill) => total + Number(bill.amount || 0), 0);
    return {
      dueCount: due.length,
      outstanding: sum(due),
      paidCount: paid.length,
      paidTotal: sum(paid),
      average: bills.length ? sum(bills) / bills.length : 0,
      latest: bills[0] || null,
    };
  }, [bills]);

  const counts = useMemo(
    () => ({
      all: bills.length,
      due: bills.filter((bill) => !bill.isPaid).length,
      paid: bills.filter((bill) => bill.isPaid).length,
    }),
    [bills]
  );

  const visibleBills = useMemo(() => {
    if (filter === 'due') return bills.filter((bill) => !bill.isPaid);
    if (filter === 'paid') return bills.filter((bill) => bill.isPaid);
    return bills;
  }, [bills, filter]);

  const detailBill = detailBillId ? bills.find((bill) => bill.id === detailBillId) || null : null;
  const payBill = payBillId ? bills.find((bill) => bill.id === payBillId) || null : null;

  const openPayment = (bill) => {
    setMethod(PAYMENT_METHODS[0]);
    setDetailBillId(null);
    setPayBillId(bill.id);
  };

  const handleConfirmPayment = async () => {
    if (!payBill) return;
    setPaying(true);
    try {
      // Demo latency only — no gateway is contacted from this frontend.
      await new Promise((resolve) => setTimeout(resolve, 450));
      const payment = {
        paidOn: todayISO(),
        method,
        reference: `TXN-${Date.now().toString(36).toUpperCase()}-${Math.floor(
          100 + Math.random() * 900
        )}`,
      };
      const next = writeBillPayments({ ...payments, [payBill.id]: payment });
      setPayments(next);
      toast(`${formatCurrency(payBill.amount)} paid for ${payBill.period}.`, 'success', {
        title: 'Payment successful',
      });
      addNotification({
        userId: user?.id,
        title: 'Bill payment successful',
        message: `${payBill.id} for ${payBill.period} (${formatCurrency(
          payBill.amount
        )}) paid via ${method}. Reference ${payment.reference}.`,
        type: 'success',
      });
      setPayBillId(null);
    } catch (err) {
      toast(err.message || 'Payment could not be completed.', 'error', {
        title: 'Payment failed',
      });
    } finally {
      setPaying(false);
    }
  };

  if (loading && !snapshot) {
    return <PageLoader label="Loading your bills…" />;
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

  const profile = snapshot?.profile;

  return (
    <section className="pm-page">
      <div className="pm-page-head">
        <div className="pm-page-head-copy">
          <span className="pm-eyebrow">
            <Receipt size={14} /> Billing &amp; payments
          </span>
          <h2>My Bills</h2>
          <p>
            View monthly electricity bills for {profile?.fullName || 'your connection'}, inspect the
            slab-wise breakdown and settle dues in this frontend demo.
          </p>
        </div>
        <div className="pm-page-actions">
          <Button variant="secondary" icon={RefreshCw} onClick={() => load(true)} loading={loading}>
            Refresh
          </Button>
        </div>
      </div>

      <div className="pm-kpi-grid">
        <div className="pm-kpi">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">Outstanding</span>
            <span className="pm-kpi-icon tone-danger">
              <Clock size={17} />
            </span>
          </div>
          <div className="pm-kpi-value">{formatCurrency(stats.outstanding)}</div>
          <div className="pm-kpi-meta">
            {stats.dueCount ? `${stats.dueCount} bill(s) awaiting payment` : 'All bills settled'}
          </div>
        </div>
        <div className="pm-kpi">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">Paid to date</span>
            <span className="pm-kpi-icon tone-success">
              <CheckCircle2 size={17} />
            </span>
          </div>
          <div className="pm-kpi-value">{formatCurrency(stats.paidTotal)}</div>
          <div className="pm-kpi-meta">{stats.paidCount} settled receipt(s)</div>
        </div>
        <div className="pm-kpi">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">Average monthly bill</span>
            <span className="pm-kpi-icon tone-info">
              <Wallet size={17} />
            </span>
          </div>
          <div className="pm-kpi-value">{formatCurrency(stats.average)}</div>
          <div className="pm-kpi-meta">Across {bills.length} billing cycle(s)</div>
        </div>
        <div className="pm-kpi">
          <div className="pm-kpi-top">
            <span className="pm-kpi-label">Latest bill</span>
            <span className="pm-kpi-icon tone-violet">
              <CalendarDays size={17} />
            </span>
          </div>
          <div className="pm-kpi-value">
            {stats.latest ? formatCurrency(stats.latest.amount) : '—'}
          </div>
          <div className="pm-kpi-meta">
            {stats.latest
              ? stats.latest.isPaid
                ? `Paid on ${formatDate(stats.latest.payment.paidOn)}`
                : `Due on ${formatDate(stats.latest.dueDate)}`
              : 'No bills yet'}
          </div>
        </div>
      </div>

      <p className="pm-alert">
        <ShieldCheck size={16} aria-hidden="true" />
        <span>
          Demo billing only: payments are recorded in this browser so the receipt and status persist
          across reloads. No real payment gateway or backend is connected.
        </span>
      </p>

      <div className="pm-card">
        <div className="pm-card-head">
          <div>
            <h3 className="pm-card-title">Electricity bills</h3>
            <p className="pm-card-subtitle">
              {profile?.consumerId} · {profile?.connectionNumber} · {profile?.tariffCategory}
            </p>
          </div>
          <div className="pm-filter-tabs" role="tablist" aria-label="Filter bills">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={filter === item.id}
                className={`pm-filter-tab${filter === item.id ? ' is-active' : ''}`}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
                <span className="pm-filter-tab-count">{counts[item.id]}</span>
              </button>
            ))}
          </div>
        </div>

        {visibleBills.length ? (
          <div className="pm-bill-list">
            {visibleBills.map((bill) => (
              <article
                key={bill.id}
                className={`pm-bill-card${!bill.isPaid ? ' is-due' : ''}`}
              >
                <div className="pm-bill-card-main">
                  <div className="pm-bill-head">
                    <strong>{bill.period} electricity bill</strong>
                    {bill.isPaid ? (
                      <span className="pm-badge pm-badge--success">
                        <CheckCircle2 size={12} /> Paid
                      </span>
                    ) : (
                      <span className="pm-badge pm-badge--danger">
                        <Clock size={12} /> Payment due
                      </span>
                    )}
                    {bill.isLatest ? <span className="pm-badge pm-badge--accent">Latest</span> : null}
                  </div>
                  <div className="pm-bill-meta">
                    <span>
                      Bill no <strong>{bill.id}</strong>
                    </span>
                    <span>
                      Reading date <strong>{formatDate(bill.date)}</strong>
                    </span>
                    <span>
                      Due date <strong>{formatDate(bill.dueDate)}</strong>
                    </span>
                    <span>
                      Consumption <strong>{formatNumber(bill.units)} kWh</strong>
                    </span>
                  </div>
                  <div className="pm-bill-slabs">
                    {bill.breakdown.slabs.map((slab) => (
                      <span className="pm-bill-slab" key={slab.label}>
                        {slab.label}: {formatNumber(slab.units)} × ₹{slab.rate.toFixed(2)}
                      </span>
                    ))}
                  </div>
                  <p className="pm-bill-slabs-summary">
                    Energy {formatCurrency(bill.breakdown.energyCharge)} · Fixed{' '}
                    {formatCurrency(bill.breakdown.fixedCharge)} · Duty{' '}
                    {formatCurrency(bill.breakdown.duty)}
                  </p>
                </div>

                <div className="pm-bill-card-side">
                  <div>
                    <div className="pm-bill-amount">{formatCurrency(bill.amount)}</div>
                    <span className="pm-bill-side-note">
                      {bill.isPaid
                        ? `Paid ${formatDate(bill.payment.paidOn)} · ${bill.payment.method}`
                        : `Pay by ${formatDate(bill.dueDate)}`}
                    </span>
                  </div>
                  <div className="pm-bill-actions">
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={Receipt}
                      onClick={() => setDetailBillId(bill.id)}
                    >
                      View bill
                    </Button>
                    {!bill.isPaid ? (
                      <Button
                        size="sm"
                        variant="primary"
                        icon={CreditCard}
                        onClick={() => openPayment(bill)}
                      >
                        Pay now
                      </Button>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="pm-empty">
            <span className="pm-empty-icon">
              <Receipt size={22} />
            </span>
            <strong>
              {bills.length ? 'No bills match this filter' : 'No bills generated yet'}
            </strong>
            <p>
              {bills.length
                ? 'Switch to “All bills” to see every recorded billing cycle.'
                : 'Update your meter reading from the Consumer dashboard to generate a bill.'}
            </p>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(detailBill)}
        onClose={() => setDetailBillId(null)}
        title={detailBill ? `${detailBill.period} electricity bill` : 'Electricity bill'}
        subtitle={detailBill ? `${detailBill.id} · ${detailBill.isPaid ? 'Paid' : 'Payment due'}` : ''}
        size="lg"
        footer={
          detailBill ? (
            <>
              <Button variant="secondary" onClick={() => setDetailBillId(null)}>
                Close
              </Button>
              {!detailBill.isPaid ? (
                <Button
                  variant="primary"
                  icon={CreditCard}
                  onClick={() => openPayment(detailBill)}
                >
                  Pay {formatCurrency(detailBill.amount)}
                </Button>
              ) : null}
            </>
          ) : null
        }
      >
        {detailBill ? (
          <div className="pm-profile-stack">
            <dl className="pm-kv-list">
              <div className="pm-kv">
                <dt>Consumer</dt>
                <dd>
                  {profile?.fullName} · {profile?.consumerId}
                </dd>
              </div>
              <div className="pm-kv">
                <dt>Connection number</dt>
                <dd className="pm-mono">{profile?.connectionNumber}</dd>
              </div>
              <div className="pm-kv">
                <dt>Meter reading</dt>
                <dd>
                  {formatNumber(detailBill.reading)} kWh · {formatDate(detailBill.date)}
                </dd>
              </div>
              <div className="pm-kv">
                <dt>Units consumed</dt>
                <dd>{formatNumber(detailBill.units)} kWh</dd>
              </div>
              <div className="pm-kv">
                <dt>Due date</dt>
                <dd>{formatDate(detailBill.dueDate)}</dd>
              </div>
            </dl>

            <div>
              <h4 className="pm-card-title" style={{ marginBottom: 8 }}>
                Slab-wise energy charges
              </h4>
              <div className="pm-table-wrap">
                <table className="pm-table">
                  <thead>
                    <tr>
                      <th>Slab</th>
                      <th className="is-right">Units</th>
                      <th className="is-right">Rate</th>
                      <th className="is-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailBill.breakdown.slabs.map((slab) => (
                      <tr key={slab.label}>
                        <td>{slab.label}</td>
                        <td className="is-right">{formatNumber(slab.units)}</td>
                        <td className="is-right">₹{slab.rate.toFixed(2)}</td>
                        <td className="is-right">{formatCurrency(slab.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <dl className="pm-receipt">
              <div className="pm-receipt-row">
                <dt>Energy charges</dt>
                <dd>{formatCurrency(detailBill.breakdown.energyCharge)}</dd>
              </div>
              <div className="pm-receipt-row">
                <dt>Fixed meter charge</dt>
                <dd>{formatCurrency(detailBill.breakdown.fixedCharge)}</dd>
              </div>
              <div className="pm-receipt-row">
                <dt>Electricity duty (4%)</dt>
                <dd>{formatCurrency(detailBill.breakdown.duty)}</dd>
              </div>
              <div className="pm-receipt-row">
                <dt>Total payable</dt>
                <dd>{formatCurrency(detailBill.amount)}</dd>
              </div>
              {detailBill.isPaid ? (
                <>
                  <div className="pm-receipt-row">
                    <dt>Paid on</dt>
                    <dd>{formatDate(detailBill.payment.paidOn)}</dd>
                  </div>
                  <div className="pm-receipt-row">
                    <dt>Payment method</dt>
                    <dd>{detailBill.payment.method}</dd>
                  </div>
                  <div className="pm-receipt-row">
                    <dt>Transaction reference</dt>
                    <dd className="pm-mono">{detailBill.payment.reference}</dd>
                  </div>
                </>
              ) : null}
            </dl>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(payBill)}
        onClose={() => {
          if (!paying) setPayBillId(null);
        }}
        title="Pay electricity bill"
        subtitle={payBill ? `${payBill.period} · ${payBill.id}` : ''}
        size="md"
        footer={
          payBill ? (
            <>
              <Button
                variant="secondary"
                onClick={() => setPayBillId(null)}
                disabled={paying}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                icon={CreditCard}
                loading={paying}
                onClick={handleConfirmPayment}
              >
                {paying ? 'Processing…' : `Pay ${formatCurrency(payBill.amount)}`}
              </Button>
            </>
          ) : null
        }
      >
        {payBill ? (
          <div className="pm-profile-form">
            <dl className="pm-receipt">
              <div className="pm-receipt-row">
                <dt>Consumer</dt>
                <dd>
                  {profile?.fullName} · {profile?.consumerId}
                </dd>
              </div>
              <div className="pm-receipt-row">
                <dt>Connection</dt>
                <dd className="pm-mono">{profile?.connectionNumber}</dd>
              </div>
              <div className="pm-receipt-row">
                <dt>Units consumed</dt>
                <dd>{formatNumber(payBill.units)} kWh</dd>
              </div>
              <div className="pm-receipt-row">
                <dt>Due date</dt>
                <dd>{formatDate(payBill.dueDate)}</dd>
              </div>
              <div className="pm-receipt-row">
                <dt>Amount payable</dt>
                <dd>{formatCurrency(payBill.amount)}</dd>
              </div>
            </dl>

            <Input
              as="select"
              id="bill-payment-method"
              label="Payment method"
              value={method}
              onChange={(event) => setMethod(event.target.value)}
              disabled={paying}
            >
              {PAYMENT_METHODS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Input>

            <p className="pm-alert">
              <History size={16} aria-hidden="true" />
              <span>
                This is a simulated payment. Confirming records a paid receipt in localStorage for
                this demo — no money moves and no card details are collected.
              </span>
            </p>
          </div>
        ) : null}
      </Modal>
    </section>
  );
}
