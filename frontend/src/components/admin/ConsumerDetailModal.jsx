import { useEffect } from 'react';
import { IconClose, IconBolt, IconClipboard } from './Icons.jsx';
import { BarChart } from './Charts.jsx';
import { SourceBadge } from './SourceBadge.jsx';
import {
  formatEnergy,
  formatINR,
  formatNumber,
  formatDate,
  evaluateDeadlineInfo,
} from '../../utils/authority/calculations.js';

export function ConsumerDetailModal({
  consumer,
  divisions,
  complaints,
  slaConfig,
  onClose,
  onOpenComplaint,
  onUpdateMeter,
  canEditMeter,
}) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!consumer) return null;

  const division = divisions.find((d) => d.id === consumer.divisionId);
  const linkedComplaints = complaints.filter(
    (c) => c.consumerId === consumer.id || c.registrationNo === consumer.registrationNo
  );

  const historyItems = (consumer.consumptionHistory || []).map((h) => ({
    label: h.month,
    fullLabel: `${h.month} 2026`,
    value: h.kwh,
  }));

  const healthTone =
    consumer.meterHealth === 'Check meter'
      ? 'red'
      : consumer.meterHealth === 'Data missing'
      ? 'yellow'
      : 'green';

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Meter alias details">
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 11.5, color: 'var(--accent-blue)', fontWeight: 600 }}>
                SMART METER ALIAS PROFILE
              </span>
              <SourceBadge source={consumer.healthSource || 'mock'} compact />
            </div>
            <h2 style={{ fontSize: 20, marginTop: 2 }}>{consumer.alias}</h2>
            <p className="mono" style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              {consumer.registrationNo} · {consumer.id} · {consumer.connectionNo}
            </p>
          </div>
          <button type="button" className="btn btn-secondary btn-icon" onClick={onClose} aria-label="Close">
            <IconClose size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="kv-grid">
            <div>
              <div className="kv-label">Division</div>
              <div className="kv-value">{division ? division.name : consumer.divisionId}</div>
            </div>
            <div>
              <div className="kv-label">Tariff Category</div>
              <div className="kv-value">{consumer.tariffCategory}</div>
            </div>
            <div>
              <div className="kv-label">Meter Health</div>
              <div className="kv-value">
                <span className={`status-text ${healthTone}`}>
                  <span className={`status-square ${healthTone}`} />
                  {consumer.meterHealth}
                </span>
              </div>
            </div>
            <div>
              <div className="kv-label">Transformer / Area</div>
              <div className="kv-value mono">{consumer.transformerId} · {consumer.areaType}</div>
            </div>
            <div>
              <div className="kv-label">Current Meter Reading</div>
              <div className="kv-value mono" style={{ color: 'var(--accent-blue)' }}>
                {formatNumber(consumer.meterReading)} kWh
              </div>
            </div>
            <div>
              <div className="kv-label">Latest Monthly Usage</div>
              <div className="kv-value mono">{formatEnergy(consumer.monthlyConsumptionKWh)}</div>
            </div>
            <div>
              <div className="kv-label">Estimated Monthly Bill</div>
              <div className="kv-value mono">{formatINR(consumer.billIllustrativeINR)} <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>illustrative</span></div>
            </div>
            <div>
              <div className="kv-label">Critical Facility</div>
              <div className="kv-value">{consumer.criticalFacility || 'None'}</div>
            </div>
            <div>
              <div className="kv-label">Demo Coordinates</div>
              <div className="kv-value mono">{consumer.demoCoords?.lat}, {consumer.demoCoords?.lng} (Demo)</div>
            </div>
          </div>

          {consumer.investigationNote && (
            <div style={{ padding: 12, borderRadius: 10, background: 'color-mix(in srgb, var(--pm-sidebar-bg) 55%, transparent)', border: '1px solid var(--border-divider)', marginBottom: 16, fontSize: 12.5, color: 'var(--text-secondary)' }}>
              <strong>Meter Health Note:</strong> {consumer.investigationNote}
            </div>
          )}

          <div style={{ marginBottom: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <IconBolt size={16} />
              <h3 style={{ fontSize: 15 }}>6-Month Consumption History (kWh)</h3>
            </div>
            <div style={{ padding: '12px 12px 6px', borderRadius: 12, background: 'color-mix(in srgb, var(--pm-sidebar-bg) 55%, transparent)', border: '1px solid var(--border-divider)' }}>
              <BarChart items={historyItems} height={190} unit="kWh" />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <IconClipboard size={16} />
              <h3 style={{ fontSize: 15 }}>Complaint History ({linkedComplaints.length})</h3>
            </div>
            {linkedComplaints.length === 0 ? (
              <div style={{ padding: 16, borderRadius: 10, background: 'color-mix(in srgb, var(--pm-sidebar-bg) 55%, transparent)', border: '1px solid var(--border-divider)', color: 'var(--text-muted)', fontSize: 13 }}>
                No complaints registered for this meter alias.
              </div>
            ) : (
              <div className="alert-list">
                {linkedComplaints.map((cmp) => {
                  const info = evaluateDeadlineInfo(cmp, slaConfig);
                  const tone = cmp.status === 'Resolved' ? 'green' : info.mayExceedTarget ? 'red' : 'yellow';
                  return (
                    <button
                      key={cmp.id}
                      type="button"
                      className={`alert-row ${info.mayExceedTarget ? 'overdue' : info.isApproaching ? 'warning' : ''}`}
                      onClick={() => onOpenComplaint(cmp)}
                    >
                      <div className="alert-row-main">
                        <div className="alert-row-title">
                          <span className="mono">{cmp.id}</span> · {cmp.uiCategory}
                        </div>
                        <div className="alert-row-sub">
                          {formatDate(cmp.submissionDate)} · Officer: {cmp.assignedOfficer} · {cmp.description}
                        </div>
                      </div>
                      <span className={`status-text ${tone}`}>
                        <span className={`status-square ${tone}`} />
                        {cmp.status}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          {canEditMeter && onUpdateMeter && (
            <button type="button" className="btn btn-secondary" onClick={() => onUpdateMeter(consumer)}>
              Update Meter Reading
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Close Profile
          </button>
        </div>
      </div>
    </div>
  );
}
