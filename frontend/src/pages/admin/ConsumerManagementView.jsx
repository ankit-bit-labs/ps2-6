import { useState, useMemo } from 'react';
import { IconSearch, IconPlus, IconClose, IconEdit, IconEye, IconDownload } from '../../components/admin/Icons.jsx';
import { SourceBadge } from '../../components/admin/SourceBadge.jsx';
import { formatEnergy, formatINR, formatNumber } from '../../utils/authority/calculations.js';
import { exportConsumersAliasCSV } from '../../utils/authority/excelExport.js';

export function ConsumerManagementView({
  consumers,
  divisions,
  complaints,
  permissions,
  currentUser,
  onSelectConsumer,
  onAddConsumer,
  onUpdateMeterReading,
  onRecordExport,
}) {
  const [search, setSearch] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('ALL');
  const [healthFilter, setHealthFilter] = useState('ALL');
  const [showAdd, setShowAdd] = useState(false);
  const [meterTarget, setMeterTarget] = useState(null);
  const [newReading, setNewReading] = useState('');

  const [form, setForm] = useState({
    category: 'LT-Domestic',
    divisionId: divisions[0]?.id || 'DIV-01',
    sanctionedLoadKW: 3,
    monthlyConsumptionKWh: 540,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return consumers.filter((c) => {
      if (divisionFilter !== 'ALL' && c.divisionId !== divisionFilter) return false;
      if (healthFilter !== 'ALL' && c.meterHealth !== healthFilter) return false;
      if (!q) return true;
      return (
        c.registrationNo.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.alias.toLowerCase().includes(q) ||
        c.connectionNo.toLowerCase().includes(q) ||
        c.meterNo.toLowerCase().includes(q) ||
        c.transformerId.toLowerCase().includes(q)
      );
    });
  }, [consumers, search, divisionFilter, healthFilter]);

  const handleCreate = (e) => {
    e.preventDefault();
    onAddConsumer(form);
    setForm({
      category: 'LT-Domestic',
      divisionId: divisions[0]?.id || 'DIV-01',
      sanctionedLoadKW: 3,
      monthlyConsumptionKWh: 540,
    });
    setShowAdd(false);
  };

  const handleMeterSubmit = (e) => {
    e.preventDefault();
    const val = Number(newReading);
    if (!meterTarget || Number.isNaN(val) || val < 0) return;
    onUpdateMeterReading(meterTarget.id, val);
    setMeterTarget(null);
    setNewReading('');
  };

  const handleExportCsv = () => {
    const res = exportConsumersAliasCSV(filtered, 'power_monitor_consumers_aliases');
    onRecordExport({
      id: `EXP-${Math.floor(100 + Math.random() * 900)}`,
      timestamp: res.timestamp,
      fileName: res.fileName,
      filterLabel: 'Consumers Alias Directory CSV',
      rowCount: res.rowCount,
      exportedBy: currentUser?.fullName || 'Authority User (Demo)',
    });
  };

  return (
    <div className="animate-view">
      <div className="page-header">
        <div>
          <h1>Consumer Management (Aliases Only)</h1>
          <p>
            Representative smart meter aliases (&ldquo;Meter 001&rdquo;…) from the 1,091-meter pilot. Health labels indicate &ldquo;needs investigation&rdquo; where flagged.
          </p>
        </div>
        <div className="header-actions">
          {permissions.exportReports && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCsv}>
              <IconDownload size={14} />
              Export CSV (Aliases)
            </button>
          )}
          {permissions.manageConsumers && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}>
              <IconPlus size={15} />
              Add Meter Alias
            </button>
          )}
        </div>
      </div>

      <section className="glass-card">
        <div className="toolbar">
          <div className="toolbar-group">
            <div className="toolbar-search">
              <IconSearch size={15} />
              <input
                type="text"
                className="input"
                placeholder="Search Meter 001, Reg No, ID, DTR..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="select"
              value={divisionFilter}
              onChange={(e) => setDivisionFilter(e.target.value)}
              aria-label="Filter by division"
            >
              <option value="ALL">All Divisions</option>
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>

            <select
              className="select"
              value={healthFilter}
              onChange={(e) => setHealthFilter(e.target.value)}
              aria-label="Filter by meter health"
            >
              <option value="ALL">All Health States</option>
              <option value="Normal">Normal</option>
              <option value="Check meter">Check meter</option>
              <option value="Data missing">Data missing</option>
            </select>
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {filtered.length} meter alias{filtered.length === 1 ? '' : 'es'}
          </span>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Meter Alias</th>
                <th>Registration No.</th>
                <th>Division / DTR</th>
                <th>Tariff Category</th>
                <th>Health (Source)</th>
                <th className="num">Meter Reading</th>
                <th className="num">Monthly Usage</th>
                <th className="num">Illustrative ₹</th>
                <th className="num">Complaints</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="10">
                    <div className="empty-state">
                      <h3>No matching meter aliases</h3>
                      <p>Try clearing your search or changing filters.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const div = divisions.find((d) => d.id === c.divisionId);
                  const count = complaints.filter((cmp) => cmp.consumerId === c.id).length;
                  const tone =
                    c.meterHealth === 'Check meter'
                      ? 'red'
                      : c.meterHealth === 'Data missing'
                      ? 'yellow'
                      : 'green';
                  return (
                    <tr key={c.id}>
                      <td>
                        <button type="button" className="cell-link-btn" onClick={() => onSelectConsumer(c)}>
                          {c.alias}
                        </button>
                        <div className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{c.id}</div>
                      </td>
                      <td className="mono">{c.registrationNo}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div>{div?.name || c.divisionId}</div>
                        <div className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{c.transformerId}</div>
                      </td>
                      <td>{c.tariffCategory}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span className={`status-text ${tone}`}>{c.meterHealth}</span>
                          <SourceBadge source={c.healthSource || 'mock'} compact />
                        </div>
                      </td>
                      <td className="num mono">{formatNumber(c.meterReading)}</td>
                      <td className="num mono" style={{ color: 'var(--accent-blue)' }}>
                        {formatEnergy(c.monthlyConsumptionKWh)}
                      </td>
                      <td className="num mono">{formatINR(c.billIllustrativeINR)}</td>
                      <td className="num mono">{count}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onSelectConsumer(c)}>
                            <IconEye size={13} />
                            View
                          </button>
                          {permissions.manageConsumers && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => {
                                setMeterTarget(c);
                                setNewReading(String(c.meterReading));
                              }}
                              title="Update meter reading"
                            >
                              <IconEdit size={13} />
                              Meter
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add Aliased Smart Meter Modal */}
      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)} role="dialog" aria-modal="true">
          <div className="modal-panel narrow" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 style={{ fontSize: 18 }}>Add Aliased Smart Meter (Demo)</h2>
              <button type="button" className="btn btn-secondary btn-icon" onClick={() => setShowAdd(false)}>
                <IconClose size={16} />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="modal-body">
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
                  Alias (&ldquo;Meter {String(consumers.length + 1).padStart(3, '0')}&rdquo;) is auto-assigned so no real personal info is stored.
                </p>
                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label" htmlFor="add-con-div">Division</label>
                    <select
                      id="add-con-div"
                      className="select"
                      value={form.divisionId}
                      onChange={(e) => setForm((s) => ({ ...s, divisionId: e.target.value }))}
                    >
                      {divisions.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="add-con-cat">Tariff Category</label>
                    <select
                      id="add-con-cat"
                      className="select"
                      value={form.category}
                      onChange={(e) => setForm((s) => ({ ...s, category: e.target.value }))}
                    >
                      <option value="LT-Domestic">LT-Domestic</option>
                      <option value="LT-Domestic High">LT-Domestic High</option>
                      <option value="LT-Commercial">LT-Commercial</option>
                      <option value="LT-Public Lighting">LT-Public Lighting</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="add-con-load">Sanctioned Load (kW)</label>
                    <input
                      id="add-con-load"
                      type="number"
                      min="1"
                      className="input mono"
                      value={form.sanctionedLoadKW}
                      onChange={(e) => setForm((s) => ({ ...s, sanctionedLoadKW: Number(e.target.value) }))}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label" htmlFor="add-con-kwh">Initial Monthly Usage (kWh)</label>
                    <input
                      id="add-con-kwh"
                      type="number"
                      min="0"
                      className="input mono"
                      value={form.monthlyConsumptionKWh}
                      onChange={(e) => setForm((s) => ({ ...s, monthlyConsumptionKWh: Number(e.target.value) }))}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Meter Alias</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Meter Reading Modal */}
      {meterTarget && (
        <div className="modal-backdrop" onClick={() => setMeterTarget(null)} role="dialog" aria-modal="true">
          <div className="modal-panel narrow" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 style={{ fontSize: 18 }}>Update Meter Reading</h2>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  {meterTarget.alias} · {meterTarget.meterNo}
                </p>
              </div>
              <button type="button" className="btn btn-secondary btn-icon" onClick={() => setMeterTarget(null)}>
                <IconClose size={16} />
              </button>
            </div>
            <form onSubmit={handleMeterSubmit}>
              <div className="modal-body">
                <div className="form-field">
                  <label className="form-label" htmlFor="meter-val">New Cumulative Meter Reading (kWh)</label>
                  <input
                    id="meter-val"
                    type="number"
                    className="input mono"
                    min={meterTarget.previousReading}
                    required
                    value={newReading}
                    onChange={(e) => setNewReading(e.target.value)}
                  />
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    Previous reading: {formatNumber(meterTarget.previousReading)} kWh.
                  </span>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setMeterTarget(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Update Reading</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
