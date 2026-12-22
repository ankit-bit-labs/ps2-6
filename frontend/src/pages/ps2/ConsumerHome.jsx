import { useState, useMemo } from 'react';
import {
  MeterIcon,
  BoltIcon,
  ReceiptIcon,
  ActivityIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  InfoIcon,
  ArrowRightIcon,
  EditIcon,
  WrenchIcon,
  BellIcon,
} from '../../components/ps2/ConsumerIcons.jsx';
import { IMPORTANT_ANNOUNCEMENTS } from '../../services/consumerInitialData.js';
import {
  calculateUnitsConsumed,
  calculateElectricityBill,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  getMeterHealth,
} from '../../utils/consumerBilling.js';

export default function HomePage({
  profile,
  meter,
  notifications,
  language,
  onNavigate,
  onOpenMeterModal,
  onToggleConnectionStatus,
  t,
}) {
  const [showSlabDetails, setShowSlabDetails] = useState(false);

  const unitsConsumed = useMemo(
    () => calculateUnitsConsumed(meter.currentReading, meter.previousReading),
    [meter.currentReading, meter.previousReading]
  );

  const billBreakdown = useMemo(
    () => calculateElectricityBill(unitsConsumed),
    [unitsConsumed]
  );

  const meterHealth = getMeterHealth(unitsConsumed);
  const meterStatusConfig =
    meterHealth === 'normal'
      ? {
          label: t.home.statusNormal,
          note: t.home.meterNoteNormal,
          colorClass: 'normal',
          iconClass: 'green',
          Icon: CheckCircleIcon,
        }
      : meterHealth === 'high'
        ? {
            label: t.home.statusHigh,
            note: t.home.meterNoteHigh,
            colorClass: 'warning',
            iconClass: 'amber',
            Icon: AlertTriangleIcon,
          }
        : {
            label: t.home.statusCheck,
            note: t.home.meterNoteCheck,
            colorClass: 'critical',
            iconClass: 'red',
            Icon: AlertTriangleIcon,
          };

  const recentNotifications = notifications.slice(0, 3);
  const isActive = profile.status === 'Active';

  return (
    <div className="page-stack animate-page">
      {/* Sample / Demo Data Honesty Notice */}
      <div className="sample-banner" role="note">
        <InfoIcon size={17} />
        <span>{t.sampleNotice}</span>
      </div>

      {/* A. Welcome Section */}
      <section className="welcome-hero">
        <div className="welcome-content">
          <div className="welcome-kicker">{t.brandTitle}</div>
          <h2 className="welcome-heading">
            {t.home.welcomePrefix} {profile.fullName}
          </h2>
          <div className="welcome-meta">
            <span>
              {t.home.consumerId}: <strong className="tabular">{profile.consumerId}</strong>
            </span>
            <span className="meta-sep" aria-hidden="true">·</span>
            <span>
              {t.home.connectionNo}: <strong className="tabular">{profile.connectionNumber}</strong>
            </span>
            {profile.divisionId && (
              <>
                <span className="meta-sep" aria-hidden="true">·</span>
                <span>
                  Division: <strong className="tabular">{profile.divisionId}</strong>
                </span>
              </>
            )}
            {profile.transformerId && (
              <>
                <span className="meta-sep" aria-hidden="true">·</span>
                <span>
                  Transformer: <strong className="tabular">{profile.transformerId}</strong>
                </span>
              </>
            )}
            <span className="meta-sep" aria-hidden="true">·</span>
            <span>
              {t.home.provider}: <strong>{profile.provider}</strong>
            </span>
          </div>
        </div>

        <div className="welcome-actions">
          <button
            type="button"
            className={`status-toggle-btn ${isActive ? 'active' : 'inactive'}`}
            onClick={onToggleConnectionStatus}
            title={t.home.toggleStatusHint}
          >
            {isActive ? <CheckCircleIcon size={16} /> : <AlertTriangleIcon size={16} />}
            <span>{isActive ? t.home.statusActive : t.home.statusInactive}</span>
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={onOpenMeterModal}
          >
            <EditIcon size={16} />
            <span>{t.home.updateReading}</span>
          </button>
        </div>
      </section>

      {/* B. Personal Information Summary */}
      <section aria-label={t.home.personalSummary}>
        <div className="glass-card info-strip">
          <div className="info-cell">
            <div className="info-cell-label">{t.home.consumerName}</div>
            <div className="info-cell-value">{profile.fullName}</div>
          </div>
          <div className="info-cell">
            <div className="info-cell-label">{t.home.mobileNumber}</div>
            <div className="info-cell-value tabular">{profile.mobile}</div>
          </div>
          <div className="info-cell">
            <div className="info-cell-label">{t.home.consumerId}</div>
            <div className="info-cell-value tabular">{profile.consumerId}</div>
          </div>
          <div className="info-cell">
            <div className="info-cell-label">{t.home.registeredAddress}</div>
            <div className="info-cell-value" title={profile.address}>
              {profile.address}
            </div>
          </div>
        </div>
      </section>

      {/* C. Current Electricity Usage */}
      <section aria-labelledby="usage-section-heading">
        <div className="section-head">
          <div>
            <h3 id="usage-section-heading" className="section-title">
              {t.home.currentUsage}
            </h3>
            <p className="section-desc">{t.home.usageSubtitle}</p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowSlabDetails((prev) => !prev)}
          >
            <ReceiptIcon size={15} />
            <span>{t.home.viewBreakdown}</span>
          </button>
        </div>

        <div className="usage-grid">
          <div className="glass-card kpi-card highlight">
            <div className="kpi-top">
              <span className="kpi-label">{t.home.latestReading}</span>
              <span className="kpi-icon">
                <MeterIcon size={18} />
              </span>
            </div>
            <div>
              <div className="kpi-value">
                {formatNumber(meter.currentReading, meter.currentReading % 1 === 0 ? 0 : 1)}
                <span className="kpi-unit">kWh</span>
              </div>
            </div>
            <div className="kpi-foot tabular">
              {t.home.currentReadingDate}: {formatDate(meter.currentReadingDate, language)}
            </div>
          </div>

          <div className="glass-card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">{t.home.previousReading}</span>
              <span className="kpi-icon">
                <ActivityIcon size={18} />
              </span>
            </div>
            <div>
              <div className="kpi-value">
                {formatNumber(meter.previousReading, meter.previousReading % 1 === 0 ? 0 : 1)}
                <span className="kpi-unit">kWh</span>
              </div>
            </div>
            <div className="kpi-foot tabular">
              {t.home.lastReadingDate}: {formatDate(meter.lastReadingDate, language)}
            </div>
          </div>

          <div className="glass-card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">{t.home.unitsConsumed}</span>
              <span className="kpi-icon">
                <BoltIcon size={18} />
              </span>
            </div>
            <div>
              <div className="kpi-value" style={{ color: 'var(--pm-accent-strong)' }}>
                {formatNumber(unitsConsumed, unitsConsumed % 1 === 0 ? 0 : 1)}
                <span className="kpi-unit">kWh</span>
              </div>
            </div>
            <div className="kpi-foot tabular">
              {formatNumber(meter.currentReading)} − {formatNumber(meter.previousReading)}
            </div>
          </div>

          <div className="glass-card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">{t.home.estimatedBill}</span>
              <span className="kpi-icon">
                <ReceiptIcon size={18} />
              </span>
            </div>
            <div>
              <div className="kpi-value">
                {formatCurrency(billBreakdown.total, language)}
              </div>
            </div>
            <div className="kpi-foot">{t.consumption.sampleTag}</div>
          </div>

          <div className="glass-card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">{t.home.meterStatus}</span>
              <span className={`kpi-icon ${meterStatusConfig.iconClass}`}>
                <meterStatusConfig.Icon size={18} />
              </span>
            </div>
            <div>
              <div className={`status-inline ${meterStatusConfig.colorClass}`} style={{ fontSize: '1.15rem' }}>
                {meterStatusConfig.label}
              </div>
            </div>
            <div className="kpi-foot">{meterStatusConfig.note}</div>
          </div>
        </div>

        {/* Optional expandable Bill Slab Breakdown */}
        {showSlabDetails && (
          <div className="glass-card animate-fade" style={{ marginTop: '16px' }}>
            <div className="card-header" style={{ marginBottom: '6px' }}>
              <div>
                <h4 className="card-title">{t.home.viewBreakdown}</h4>
                <p className="card-subtitle">{t.home.sampleSlabNote}</p>
              </div>
            </div>
            <div className="slab-list" style={{ borderTop: 'none', marginTop: '4px', paddingTop: '4px' }}>
              {billBreakdown.slabs.map((slab) => (
                <div key={slab.label} className="slab-row">
                  <span>
                    {slab.label} ({formatNumber(slab.units)} kWh × ₹{slab.rate.toFixed(2)})
                  </span>
                  <span className="tabular">{formatCurrency(slab.amount, language)}</span>
                </div>
              ))}
              <div className="slab-row">
                <span>Fixed Meter Charge</span>
                <span className="tabular">{formatCurrency(billBreakdown.fixedCharge, language)}</span>
              </div>
              <div className="slab-row">
                <span>Electricity Duty (4%)</span>
                <span className="tabular">{formatCurrency(billBreakdown.duty, language)}</span>
              </div>
              <div className="slab-row total">
                <span>{t.home.estimatedBill}</span>
                <span className="tabular" style={{ color: 'var(--pm-accent-strong)' }}>
                  {formatCurrency(billBreakdown.total, language)}
                </span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* D & E. Notifications Preview + Important Messages */}
      <div className="home-split">
        <section className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">{t.home.recentNotifications}</h3>
              <p className="card-subtitle">{t.home.recentNotifSub}</p>
            </div>
            <button
              type="button"
              className="btn-link"
              onClick={() => onNavigate('notifications')}
            >
              <span>{t.home.viewAll}</span>
              <ArrowRightIcon size={15} />
            </button>
          </div>

          {recentNotifications.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px 12px' }}>
              <BellIcon size={24} />
              <p className="empty-state-text">{t.home.noNotifications}</p>
            </div>
          ) : (
            <div className="preview-list">
              {recentNotifications.map((item) => {
                const statusClass =
                  item.severity === 'urgent'
                    ? 'critical'
                    : item.severity === 'warning'
                      ? 'warning'
                      : 'info';
                return (
                  <div key={item.id} className="preview-row">
                    <div className="preview-row-top">
                      <span className="preview-title">{item.title}</span>
                      {!item.read && (
                        <span className={`status-inline ${statusClass}`} style={{ fontSize: '0.75rem' }}>
                          {t.notifications.unread}
                        </span>
                      )}
                    </div>
                    <p className="preview-desc">{item.message}</p>
                    <div className="meta-line">
                      <span>{t.notifications.categories[item.category] || item.category}</span>
                      <span className="meta-sep" aria-hidden="true">·</span>
                      <span className="tabular">{formatDateTime(item.timestamp, language)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="glass-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">{t.home.importantMessages}</h3>
              <p className="card-subtitle">{t.home.importantSub}</p>
            </div>
          </div>

          <div className="preview-list">
            {IMPORTANT_ANNOUNCEMENTS.map((msg) => {
              const Icon =
                msg.type === 'maintenance'
                  ? WrenchIcon
                  : msg.type === 'outage'
                    ? AlertTriangleIcon
                    : msg.type === 'reminder'
                      ? ReceiptIcon
                      : CheckCircleIcon;
              const sevClass =
                msg.severity === 'critical'
                  ? 'critical'
                  : msg.severity === 'warning'
                    ? 'warning'
                    : msg.severity === 'normal'
                      ? 'normal'
                      : 'info';

              return (
                <div key={msg.id} className="preview-row">
                  <div className="preview-row-top">
                    <span className="preview-title">{msg.title}</span>
                    <span className={`status-inline ${sevClass}`} style={{ fontSize: '0.76rem' }}>
                      <Icon size={14} />
                    </span>
                  </div>
                  <p className="preview-desc">{msg.description}</p>
                  <div className="meta-line">
                    <span>{msg.date}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
