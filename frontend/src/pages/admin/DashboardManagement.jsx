import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Lock, PanelsTopLeft, RotateCcw } from 'lucide-react';
import Button from '../../components/common/Button.jsx';
import { useNotifications } from '../../hooks/useNotifications.js';
import {
  getWorkspacePrefs,
  resetWorkspacePrefs,
  saveWorkspacePrefs,
} from '../../services/workspacePrefs.js';
import { ROLES, WORKSPACES, getRoleMeta } from '../../utils/constants.js';
import { getIcon } from '../../utils/iconMap.js';
import { useAuth } from '../../hooks/useAuth.js';

export default function DashboardManagement() {
  const { user } = useAuth();
  const { toast } = useNotifications();
  const [prefs, setPrefs] = useState(() => getWorkspacePrefs());

  const ordered = useMemo(
    () => prefs.order.map((id) => WORKSPACES[id]).filter(Boolean),
    [prefs]
  );

  const persist = (next) => {
    const saved = saveWorkspacePrefs(next);
    setPrefs(saved);
    return saved;
  };

  const move = (id, direction) => {
    if (id === 'authority') return;
    const order = [...prefs.order];
    const index = order.indexOf(id);
    if (index <= 0) return;
    const target = index + direction;
    // Keep Authority pinned at the top of the switcher.
    if (target < 0 || target >= order.length || order[target] === 'authority') return;
    [order[index], order[target]] = [order[target], order[index]];
    persist({ ...prefs, order });
    toast(`${WORKSPACES[id]?.label} moved ${direction < 0 ? 'up' : 'down'}.`, 'info', {
      title: 'Dashboard order updated',
    });
  };

  const toggleVisibility = (id) => {
    if (id === 'authority') return;
    const hidden = prefs.hidden.includes(id)
      ? prefs.hidden.filter((item) => item !== id)
      : [...prefs.hidden, id];
    persist({ ...prefs, hidden });
    const ws = WORKSPACES[id];
    toast(
      `${ws?.label} is now ${hidden.includes(id) ? 'hidden from the switcher' : 'visible in the switcher'}.`,
      'success',
      { title: 'Visibility updated' }
    );
  };

  const handleReset = () => {
    const fresh = resetWorkspacePrefs();
    setPrefs(fresh);
    toast('Dashboard order and visibility restored to defaults.', 'info', {
      title: 'Navigation reset',
    });
  };

  return (
    <section className="pm-page">
      <div className="pm-page-head">
        <div className="pm-page-head-copy">
          <span className="pm-eyebrow">
            <PanelsTopLeft size={14} /> Navigation control
          </span>
          <h2>Dashboard Management</h2>
          <p>
            Choose which dashboard modules appear in the Authority workspace switcher, reorder them
            and review who can access each one. Hiding a module only declutters the switcher — its
            URLs stay protected and reachable.
          </p>
        </div>
        <div className="pm-page-actions">
          <Button variant="secondary" icon={RotateCcw} onClick={handleReset}>
            Reset to defaults
          </Button>
        </div>
      </div>

      <div className="pm-grid-main-side">
        <div className="pm-card">
          <div className="pm-card-head">
            <div>
              <h3 className="pm-card-title">Modules &amp; switcher order</h3>
              <p className="pm-card-subtitle">
                {ordered.length - prefs.hidden.length} of {ordered.length} modules visible to{' '}
                {user?.fullName || 'the Authority'}.
              </p>
            </div>
          </div>

          <div className="pm-dash-list">
            {ordered.map((ws, index) => {
              const Icon = getIcon(ws.icon);
              const isAuthority = ws.id === 'authority';
              const isHidden = prefs.hidden.includes(ws.id);
              return (
                <div
                  key={ws.id}
                  className={`pm-dash-row${isHidden ? ' is-hidden' : ''}`}
                  style={{ '--ws-accent': ws.accent }}
                >
                  <div className="pm-dash-order">
                    <button
                      type="button"
                      className="pm-icon-btn"
                      aria-label={`Move ${ws.label} up`}
                      title="Move up"
                      disabled={isAuthority || index <= 1}
                      onClick={() => move(ws.id, -1)}
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      className="pm-icon-btn"
                      aria-label={`Move ${ws.label} down`}
                      title="Move down"
                      disabled={isAuthority || index === ordered.length - 1}
                      onClick={() => move(ws.id, 1)}
                    >
                      <ArrowDown size={13} />
                    </button>
                  </div>

                  <span
                    className="pm-module-card-icon"
                    style={{ '--ws-accent': ws.accent }}
                    aria-hidden="true"
                  >
                    <Icon size={17} />
                  </span>

                  <div className="pm-dash-info">
                    <div className="pm-dash-info-head">
                      <strong>{ws.label}</strong>
                      <span className="pm-chip">{ws.homePath}</span>
                      {isHidden ? <span className="pm-badge pm-badge--warning">Hidden</span> : null}
                      {isAuthority ? (
                        <span className="pm-badge pm-badge--accent">Always visible</span>
                      ) : null}
                    </div>
                    <p>{ws.description}</p>
                    <div className="pm-chip-list">
                      <span className="pm-chip pm-chip--accent">Access</span>
                      {ws.allowedRoles.map((role) => (
                        <span className="pm-chip" key={role}>
                          {getRoleMeta(role).shortLabel}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pm-dash-actions">
                    {isAuthority ? (
                      <span
                        className="pm-toggle is-on"
                        title="Authority workspace cannot be hidden"
                        aria-disabled="true"
                      >
                        <span className="pm-toggle-track">
                          <span className="pm-toggle-thumb" />
                        </span>
                        <Lock size={13} />
                      </span>
                    ) : (
                      <button
                        type="button"
                        className={`pm-toggle${isHidden ? '' : ' is-on'}`}
                        role="switch"
                        aria-checked={!isHidden}
                        aria-label={`${isHidden ? 'Show' : 'Hide'} ${ws.label} in the switcher`}
                        onClick={() => toggleVisibility(ws.id)}
                      >
                        <span className="pm-toggle-track">
                          <span className="pm-toggle-thumb" />
                        </span>
                        <span>{isHidden ? 'Hidden' : 'Visible'}</span>
                        {isHidden ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="pm-card">
          <div className="pm-card-head">
            <div>
              <h3 className="pm-card-title">How dashboard switching works</h3>
              <p className="pm-card-subtitle">Role-based access stays intact.</p>
            </div>
          </div>
          <ul className="pm-list">
            <li>
              <strong>Authority / Super Admin</strong> ({getRoleMeta(ROLES.AUTHORITY).label}) sees
              the workspace switcher and can open every dashboard without signing in again.
            </li>
            <li>
              Hiding a module removes it from the switcher and global search for Authority, but the
              route remains reachable from direct links and the sidebar still loads it.
            </li>
            <li>
              Order here controls the switcher sequence; the Authority workspace always stays at the
              top.
            </li>
            <li>
              Every other role only ever sees its own workspace — they never get a switcher, even if
              a module is visible.
            </li>
          </ul>
          <p className="pm-alert" style={{ marginTop: 14 }}>
            <PanelsTopLeft size={16} aria-hidden="true" />
            <span>
              Changes apply instantly across the sidebar and navbar search and persist in this
              browser. Use “Reset to defaults” anytime to restore the original navigation.
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}
