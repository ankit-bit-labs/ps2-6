import { useState, useEffect, useMemo } from 'react';
import { CloseIcon, AlertTriangleIcon, MeterIcon } from './ConsumerIcons.jsx';
import {
  calculateUnitsConsumed,
  calculateElectricityBill,
  formatCurrency,
  formatNumber,
} from '../../utils/consumerBilling.js';

export default function MeterUpdateModal({
  isOpen,
  onClose,
  meter,
  onSave,
  language,
  t,
}) {
  const [newReading, setNewReading] = useState('');
  const [readingDate, setReadingDate] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setNewReading(String(meter.currentReading));
      setReadingDate(new Date().toISOString().slice(0, 10));
      setError('');
    }
  }, [isOpen, meter.currentReading]);

  const parsedReading = Number(newReading);
  const isValidNum = newReading.trim() !== '' && Number.isFinite(parsedReading);
  const isTooLow = isValidNum && parsedReading < meter.currentReading;

  const previewUnits = useMemo(() => {
    if (!isValidNum || parsedReading < meter.previousReading) return 0;
    return calculateUnitsConsumed(parsedReading, meter.previousReading);
  }, [isValidNum, parsedReading, meter.previousReading]);

  const previewBill = useMemo(
    () => calculateElectricityBill(previewUnits),
    [previewUnits]
  );

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isValidNum || parsedReading < 0) {
      setError(t.meterModal.invalidNumber);
      return;
    }
    if (parsedReading < meter.previousReading) {
      setError(t.meterModal.lessThanPrevious);
      return;
    }
    if (!readingDate) {
      setError(t.meterModal.dateLabel);
      return;
    }
    onSave(parsedReading, readingDate);
    onClose();
  };

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="meter-modal-title"
      onClick={onClose}
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 id="meter-modal-title" className="modal-title">
              {t.meterModal.title}
            </h2>
            <p className="card-subtitle">{t.meterModal.subtitle}</p>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label={t.meterModal.cancel}
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="page-stack" style={{ gap: '16px' }}>
          <div className="form-field">
            <label htmlFor="meter-reading-input" className="form-label">
              {t.meterModal.currentLabel}
            </label>
            <input
              id="meter-reading-input"
              type="number"
              step="0.1"
              className={`form-input tabular ${error ? 'has-error' : ''}`}
              value={newReading}
              onChange={(e) => {
                setNewReading(e.target.value);
                setError('');
              }}
              placeholder={String(meter.currentReading + 15)}
              autoFocus
            />
            <span className="form-hint">
              {t.meterModal.previousLabel}: <strong className="tabular">{formatNumber(meter.previousReading)} kWh</strong>
              {' · '}
              {t.home.latestReading}: <strong className="tabular">{formatNumber(meter.currentReading)} kWh</strong>
            </span>
          </div>

          <div className="form-field">
            <label htmlFor="meter-date-input" className="form-label">
              {t.meterModal.dateLabel}
            </label>
            <input
              id="meter-date-input"
              type="date"
              className="form-input tabular"
              value={readingDate}
              onChange={(e) => setReadingDate(e.target.value)}
            />
          </div>

          {error && (
            <div className="form-error">
              <AlertTriangleIcon size={15} />
              <span>{error}</span>
            </div>
          )}

          {!error && isTooLow && (
            <div className="status-inline warning" style={{ fontSize: '0.8rem' }}>
              <AlertTriangleIcon size={15} />
              <span>New reading is below your last recorded value ({meter.currentReading} kWh).</span>
            </div>
          )}

          {!error && previewUnits > 420 && (
            <div className="status-inline warning" style={{ fontSize: '0.8rem' }}>
              <AlertTriangleIcon size={15} />
              <span>{t.meterModal.highWarning}</span>
            </div>
          )}

          <div className="slab-list">
            <div className="slab-row">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <MeterIcon size={15} />
                {t.meterModal.calcUnits}
              </span>
              <strong className="tabular" style={{ color: 'var(--pm-accent-strong)' }}>
                {formatNumber(previewUnits, previewUnits % 1 === 0 ? 0 : 1)} kWh
              </strong>
            </div>
            <div className="slab-row total">
              <span>{t.meterModal.estBillLabel}</span>
              <span className="tabular">{formatCurrency(previewBill.total, language)}</span>
            </div>
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              {t.meterModal.cancel}
            </button>
            <button type="submit" className="btn btn-primary">
              {t.meterModal.saveReading}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
