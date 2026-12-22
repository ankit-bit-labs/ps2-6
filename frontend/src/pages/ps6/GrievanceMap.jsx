import React, { useMemo, useState } from "react";
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useAdvancedMarkerRef,
} from "@vis.gl/react-google-maps";
import { Eye, UserCheck, MapPin, Download } from "lucide-react";
import { StatusText } from "../../components/ps6/GrievanceSharedUI.jsx";
import {
  downloadCSV,
  downloadExcel,
  isTransformerComplaint,
  priorityTone,
  statusTone,
  todayISO,
} from "../../utils/grievanceStorage.js";

// Add your Google Maps JavaScript API key in .env as:
// VITE_GOOGLE_MAPS_API_KEY=your_api_key_here
const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
const ODISHA_CENTER = { lat: 20.38, lng: 85.15 };

function markerColor(complaint) {
  if (complaint.status === "Resolved") return "var(--pm-success)";
  if (complaint.priority === "Critical") return "var(--pm-danger)";
  return "var(--pm-warning)";
}

function markerBorder(complaint) {
  if (complaint.status === "Resolved") return "var(--pm-elevated)";
  if (complaint.priority === "Critical") return "var(--pm-accent-2-ink)";
  return "var(--pm-accent-2-ink)";
}

function formatDemoCoords(coords) {
  if (!coords) return "Not tagged";
  if (typeof coords.lat === "number" && typeof coords.lng === "number") {
    return `${coords.lat.toFixed(4)}°N, ${coords.lng.toFixed(4)}°E (Demo)`;
  }
  return `${coords.lat}, ${coords.lng}`;
}

function ComplaintAdvancedMarker({ complaint, isSelected, onSelect, onOpenComplaint }) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const color = markerColor(complaint);
  const border = markerBorder(complaint);
  const isTx = isTransformerComplaint(complaint);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: Number(complaint.coords.lat), lng: Number(complaint.coords.lng) }}
        title={`${complaint.id} — ${complaint.category} (Odisha Demo)`}
        onClick={() => onSelect(complaint.id)}
      >
        <Pin
          background={color}
          borderColor={border}
          glyphColor="var(--pm-overlay)"
          glyphText={isTx ? "TX" : ""}
          scale={isSelected ? 1.25 : 1}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={260}
          onCloseClick={() => onSelect(null)}
        >
          <div style={{ color: "var(--pm-panel)", fontFamily: "Public Sans, sans-serif", fontSize: 12.5, lineHeight: 1.45 }}>
            <div style={{ fontWeight: 700, marginBottom: 2 }}>
              {complaint.id} {isTx ? "(Transformer)" : ""}
            </div>
            <div>{complaint.category}</div>
            <div style={{ color: "var(--pm-faint)", marginTop: 2 }}>{complaint.area}</div>
            <div style={{ color: "var(--pm-faint)", fontSize: 11, marginTop: 3 }}>
              {complaint.priority} · {complaint.status} · Demo Coordinates
            </div>
            <button
              type="button"
              onClick={() => onOpenComplaint(complaint.id)}
              style={{
                marginTop: 8,
                padding: "4px 10px",
                background: "var(--pm-surface-active)",
                color: "var(--pm-on-solid)",
                border: "none",
                borderRadius: 5,
                fontSize: 11.5,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Open Analysis
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function MapPage({
  complaints,
  divisions,
  onOpenComplaint,
  onForwardAssign,
}) {
  const [divisionFilter, setDivisionFilter] = useState("All");
  const [markerFilter, setMarkerFilter] = useState("All");
  const [txOnly, setTxOnly] = useState(false);
  const [selectedId, setSelectedId] = useState(complaints[0]?.id || null);

  const visibleComplaints = useMemo(() => {
    return complaints.filter((c) => {
      if (!c.coords) return false;
      if (divisionFilter !== "All" && c.divisionId !== divisionFilter) return false;
      if (txOnly && !isTransformerComplaint(c)) return false;
      if (markerFilter === "Critical" && !(c.priority === "Critical" && c.status !== "Resolved")) return false;
      if (markerFilter === "Pending" && c.status === "Resolved") return false;
      if (markerFilter === "Resolved" && c.status !== "Resolved") return false;
      return true;
    });
  }, [complaints, divisionFilter, txOnly, markerFilter]);

  const selected = useMemo(
    () => complaints.find((c) => c.id === selectedId) || visibleComplaints[0] || null,
    [complaints, selectedId, visibleComplaints]
  );

  const selectedDiv = divisions.find((d) => d.id === selected?.divisionId);

  const mapCenter = useMemo(() => {
    if (divisionFilter !== "All") {
      const div = divisions.find((d) => d.id === divisionFilter);
      if (div?.center) return div.center;
    }
    return ODISHA_CENTER;
  }, [divisionFilter, divisions]);

  const mapZoom = divisionFilter !== "All" ? 10 : 7;

  const exportRows = () =>
    visibleComplaints.map((c) => [
      c.id,
      c.category,
      c.transformerId || "-",
      c.regNumber,
      divisions.find((d) => d.id === c.divisionId)?.name || c.divisionId,
      c.area,
      formatDemoCoords(c.coords),
      c.priority,
      c.status,
    ]);

  const exportHeaders = [
    "Complaint ID",
    "Category",
    "Transformer ID",
    "Consumer Reg No",
    "Division",
    "Area",
    "Odisha Demo Coordinates",
    "Priority",
    "Status",
  ];

  return (
    <div className="page-enter">
      <div className="page-header">
        <div>
          <h2 className="page-title">Odisha Complaint Location Map</h2>
          <p className="page-desc">
            Google Maps view with Odisha DEMO coordinates. Sample locations only — no real consumer addresses.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => downloadCSV(`PowerMonitor_Odisha_Map_${todayISO()}`, exportHeaders, exportRows())}
          >
            <Download size={14} /> CSV
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              downloadExcel(`PowerMonitor_Odisha_Map_${todayISO()}`, "Odisha Complaint Map Coordinates", exportHeaders, exportRows())
            }
          >
            <Download size={14} /> Excel
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card compact" style={{ marginBottom: 18 }}>
        <div className="filter-bar" style={{ marginBottom: 0 }}>
          <select
            className="select"
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            aria-label="Filter map by division"
          >
            <option value="All">All Odisha Demo Divisions</option>
            {divisions.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>

          <div className="tabs" role="tablist" aria-label="Marker status filter">
            {["All", "Critical", "Pending", "Resolved"].map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={markerFilter === m}
                className={`tab-btn ${markerFilter === m ? "active" : ""}`}
                onClick={() => setMarkerFilter(m)}
              >
                {m === "All" ? "All Markers" : m}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`btn btn-sm ${txOnly ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setTxOnly((v) => !v)}
          >
            {txOnly ? "Transformers Only" : "Transformer Markers"}
          </button>

          <span style={{ marginLeft: "auto", fontSize: 12, color: "var(--pm-border)" }} className="mono">
            {visibleComplaints.length} markers
          </span>
        </div>
      </div>

      <div className="notice-banner" style={{ marginBottom: 16 }}>
        <span>
          <strong>DEMO DATA Notice:</strong> Coordinates plotted on this Odisha map are illustrative division-level samples (Cuttack, Bhubaneswar, Puri, Sambalpur, Berhampur) and do not represent real consumer homes or live GPS telemetry.
        </span>
      </div>

      <div className="two-col-sidebar">
        {/* Live Google Map Slot — renders map ONLY when VITE_GOOGLE_MAPS_API_KEY is provided */}
        <div className="map-canvas-wrap" style={{ height: 520, minHeight: 520 }}>
          {MAPS_API_KEY ? (
            <>
              <APIProvider apiKey={MAPS_API_KEY} libraries={["marker"]} language="en" region="IN">
                <GoogleMap
                  key={`${divisionFilter}-${mapZoom}`}
                  mapId="DEMO_MAP_ID"
                  defaultCenter={mapCenter}
                  defaultZoom={mapZoom}
                  gestureHandling="greedy"
                  style={{ width: "100%", height: "100%" }}
                  internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
                >
                  {visibleComplaints
                    .filter((c) => typeof c.coords?.lat === "number" && typeof c.coords?.lng === "number")
                    .map((c) => (
                      <ComplaintAdvancedMarker
                        key={c.id}
                        complaint={c}
                        isSelected={selectedId === c.id}
                        onSelect={setSelectedId}
                        onOpenComplaint={onOpenComplaint}
                      />
                    ))}
                </GoogleMap>
              </APIProvider>

              <div className="map-legend-overlay">
                <span className="chart-legend-item">
                  <span className="chart-swatch" style={{ background: "var(--pm-danger)", borderRadius: "50%" }} />
                  Critical (Red)
                </span>
                <span className="chart-legend-item">
                  <span className="chart-swatch" style={{ background: "var(--pm-warning)", borderRadius: "50%" }} />
                  Pending / High (Yellow)
                </span>
                <span className="chart-legend-item">
                  <span className="chart-swatch" style={{ background: "var(--pm-success)", borderRadius: "50%" }} />
                  Resolved (Green)
                </span>
                <span className="chart-legend-item">
                  <span className="chart-swatch" style={{ background: "var(--pm-border)", borderRadius: 2 }} />
                  TX = Transformer
                </span>
              </div>
            </>
          ) : (
            <div
              style={{
                width: "100%",
                height: "100%",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: 24,
                textAlign: "center",
                color: "var(--pm-border)",
                gap: 8,
              }}
            >
              <MapPin size={28} style={{ color: "var(--pm-info)", opacity: 0.75 }} />
              <div style={{ fontSize: 15, fontWeight: 600, color: "var(--pm-on-solid)" }}>
                Google Maps API Key Not Added
              </div>
              <p style={{ fontSize: 13, maxWidth: 380 }}>
                Add <span className="mono" style={{ color: "var(--pm-info)" }}>VITE_GOOGLE_MAPS_API_KEY</span> to your <span className="mono">.env</span> file and restart the dev server to display the live Odisha map.
              </p>
            </div>
          )}
        </div>

        {/* Selected Marker Inspector Panel */}
        <aside className="glass-card" style={{ alignSelf: "start" }}>
          <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <MapPin size={16} style={{ color: "var(--pm-info)" }} />
            Selected Location Details
          </h3>
          <p className="card-subtitle" style={{ marginBottom: 16 }}>
            Click any marker on the Odisha map to inspect
          </p>

          {!selected ? (
            <div className="empty-state">No complaint marker selected.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <span className="mono" style={{ fontSize: 15, fontWeight: 700, color: "var(--pm-on-solid)" }}>
                  {selected.id}
                </span>
                <StatusText label={selected.priority} tone={priorityTone(selected.priority)} />
              </div>

              <div style={{ borderTop: "1px solid color-mix(in srgb, var(--pm-border) 16%, transparent)", paddingTop: 12, display: "flex", flexDirection: "column", gap: 10 }}>
                <div>
                  <div className="detail-item-label">Category</div>
                  <div className="detail-item-value">
                    {selected.category}
                    {selected.transformerId ? ` (${selected.transformerId})` : ""}
                  </div>
                </div>
                <div>
                  <div className="detail-item-label">Consumer Reg Number</div>
                  <div className="detail-item-value mono">{selected.regNumber}</div>
                </div>
                <div>
                  <div className="detail-item-label">Division / Subdivision</div>
                  <div className="detail-item-value">
                    {selectedDiv?.name || selected.divisionId} · {selected.subdivision}
                  </div>
                </div>
                <div>
                  <div className="detail-item-label">Sample Location</div>
                  <div className="detail-item-value">{selected.location}</div>
                </div>
                <div>
                  <div className="detail-item-label">Odisha Demo Coordinates</div>
                  <div className="detail-item-value mono" style={{ fontSize: 12.5 }}>
                    {formatDemoCoords(selected.coords)}
                  </div>
                </div>
                <div>
                  <div className="detail-item-label">Current Status</div>
                  <StatusText label={selected.status} tone={statusTone(selected.status)} />
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onOpenComplaint(selected.id)}
                >
                  <Eye size={14} /> Open Deep Analysis
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onForwardAssign(selected.id)}
                >
                  <UserCheck size={14} /> Assign Ground Employee
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
