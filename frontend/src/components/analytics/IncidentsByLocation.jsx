import React, { useState } from "react";
import { BarChart2, ShieldAlert, Video, ChevronRight, Activity } from "lucide-react";

export default function IncidentsByLocation({
  locations = [],
  highFrequencyZone = { name: "Monitored Zone" },
  incidentDistribution = { weapon: 0, overcrowding: 0, fight: 0, total: 0 },
  cameraStats = { uptimePercent: 100, connectedCount: 0, disconnectedCount: 0 },
}) {
  const [activeTab, setActiveTab] = useState("location"); // "location" | "threat" | "camera"

  const totalIncidentsAcrossZones = locations.reduce((acc, loc) => acc + (loc.totalIncidents || 0), 0);

  return (
    <div style={{
      backgroundColor: "#ffffff",
      borderRadius: 16,
      border: "1px solid rgba(226,220,212,0.9)",
      padding: "20px 22px",
      boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      height: "100%",
    }}>
      {/* ── Top Header ── */}
      <div>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
          <div>
            <h2 style={{
              margin: 0,
              fontFamily: "var(--vx-sans)",
              fontSize: 17,
              fontWeight: 800,
              color: "#0f172a",
              letterSpacing: "-0.01em",
            }}>
              Incidents &amp; Threat Analytics
            </h2>
            <p style={{
              margin: "3px 0 0 0",
              fontFamily: "var(--vx-sans)",
              fontSize: 12,
              color: "#64748b",
            }}>
              Real incident distribution &amp; camera telemetry
            </p>
          </div>

          <BarChart2 size={18} color="#64748b" />
        </div>

        {/* Tab Selector */}
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          marginTop: 12,
          marginBottom: 14,
          padding: 3,
          backgroundColor: "#f1f5f9",
          borderRadius: 8,
          width: "fit-content",
        }}>
          <button
            onClick={() => setActiveTab("location")}
            style={{
              padding: "4px 10px",
              borderRadius: 6,
              border: "none",
              backgroundColor: activeTab === "location" ? "#ffffff" : "transparent",
              color: activeTab === "location" ? "#0f172a" : "#64748b",
              fontFamily: "var(--vx-sans)",
              fontSize: 11,
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: activeTab === "location" ? "0 1px 2px rgba(0,0,0,0.06)" : "none",
              transition: "all 0.15s ease",
            }}
          >
            By Zone
          </button>
          <button
            onClick={() => setActiveTab("threat")}
            style={{
              padding: "4px 10px",
              borderRadius: 6,
              border: "none",
              backgroundColor: activeTab === "threat" ? "#ffffff" : "transparent",
              color: activeTab === "threat" ? "#0f172a" : "#64748b",
              fontFamily: "var(--vx-sans)",
              fontSize: 11,
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: activeTab === "threat" ? "0 1px 2px rgba(0,0,0,0.06)" : "none",
              transition: "all 0.15s ease",
            }}
          >
            By Threat Type
          </button>
          <button
            onClick={() => setActiveTab("camera")}
            style={{
              padding: "4px 10px",
              borderRadius: 6,
              border: "none",
              backgroundColor: activeTab === "camera" ? "#ffffff" : "transparent",
              color: activeTab === "camera" ? "#0f172a" : "#64748b",
              fontFamily: "var(--vx-sans)",
              fontSize: 11,
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: activeTab === "camera" ? "0 1px 2px rgba(0,0,0,0.06)" : "none",
              transition: "all 0.15s ease",
            }}
          >
            Camera Uptime
          </button>
        </div>

        {/* ── Content View 1: By Zone (Severity Bars) ── */}
        {activeTab === "location" && (
          <div>
            {/* Severity Legend */}
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              marginBottom: 14,
              fontSize: 11,
              fontFamily: "var(--vx-sans)",
              color: "#475569",
              fontWeight: 600,
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <span style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: "#16a34a" }} />
                <span>Low</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <span style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: "#d97706" }} />
                <span>Med</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <span style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: "#ea580c" }} />
                <span>High</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <span style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: "#dc2626" }} />
                <span>Critical</span>
              </div>
            </div>

            {/* Locations List */}
            {locations.length === 0 || totalIncidentsAcrossZones === 0 ? (
              <div style={{
                padding: "24px 16px",
                textAlign: "center",
                backgroundColor: "#f8fafc",
                borderRadius: 10,
                border: "1px dashed #cbd5e1",
                color: "#64748b",
                fontFamily: "var(--vx-sans)",
                fontSize: 12,
              }}>
                No incident alerts recorded for the selected filter range.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {locations.map((loc) => {
                  const { low = 0, med = 0, high = 0, critical = 0 } = loc.percentages || {};
                  return (
                    <div key={loc.id || loc.name} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                      <div style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontFamily: "var(--vx-sans)",
                        fontSize: 12,
                      }}>
                        <span style={{ fontWeight: 700, color: "#1e293b" }}>{loc.name}</span>
                        <span style={{ fontWeight: 700, color: "#0f172a" }}>
                          {loc.totalIncidents} incident{loc.totalIncidents !== 1 ? "s" : ""}
                        </span>
                      </div>

                      {/* Stacked Severity Progress Bar */}
                      <div style={{
                        display: "flex",
                        height: 10,
                        width: "100%",
                        borderRadius: 5,
                        overflow: "hidden",
                        backgroundColor: "#f1f5f9",
                      }}>
                        {low > 0 && <div style={{ width: `${low}%`, backgroundColor: "#16a34a" }} title={`Low: ${loc.breakdown?.low || 0}`} />}
                        {med > 0 && <div style={{ width: `${med}%`, backgroundColor: "#d97706" }} title={`Med: ${loc.breakdown?.med || 0}`} />}
                        {high > 0 && <div style={{ width: `${high}%`, backgroundColor: "#ea580c" }} title={`High: ${loc.breakdown?.high || 0}`} />}
                        {critical > 0 && <div style={{ width: `${critical}%`, backgroundColor: "#dc2626" }} title={`Critical: ${loc.breakdown?.critical || 0}`} />}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── Content View 2: By Threat Type ── */}
        {activeTab === "threat" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 4 }}>
            {/* Weapon Threat */}
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "12px 14px",
              backgroundColor: "#fef2f2",
              border: "1px solid #fecaca",
              borderRadius: 10,
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <ShieldAlert size={18} color="#dc2626" />
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#991b1b", fontFamily: "var(--vx-sans)" }}>
                    Weapon Threats
                  </div>
                  <div style={{ fontSize: 11, color: "#b91c1c", fontFamily: "var(--vx-sans)" }}>
                    YOLO tool / scissor / blade detections
                  </div>
                </div>
              </div>
              <span style={{
                fontFamily: "var(--vx-mono)",
                fontSize: 16,
                fontWeight: 800,
                color: "#991b1b",
              }}>
                {incidentDistribution.weapon}
              </span>
            </div>

            {/* Overcrowding Surge */}
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "12px 14px",
              backgroundColor: "#fffbeb",
              border: "1px solid #fde68a",
              borderRadius: 10,
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Activity size={18} color="#d97706" />
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#92400e", fontFamily: "var(--vx-sans)" }}>
                    Overcrowding Surges
                  </div>
                  <div style={{ fontSize: 11, color: "#b45309", fontFamily: "var(--vx-sans)" }}>
                    Density &gt; 1.0 pers/m² threshold
                  </div>
                </div>
              </div>
              <span style={{
                fontFamily: "var(--vx-mono)",
                fontSize: 16,
                fontWeight: 800,
                color: "#92400e",
              }}>
                {incidentDistribution.overcrowding}
              </span>
            </div>

            {/* Fight Detection (Future AI Model) */}
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "12px 14px",
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: 10,
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <BarChart2 size={18} color="#64748b" />
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: "#334155", fontFamily: "var(--vx-sans)" }}>
                      Physical Fight Detections
                    </span>
                    <span style={{
                      fontSize: 9,
                      fontWeight: 700,
                      backgroundColor: "#e0f2fe",
                      color: "#0369a1",
                      padding: "1px 5px",
                      borderRadius: 4,
                      fontFamily: "var(--vx-mono)",
                    }}>
                      AI READY
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: "#64748b", fontFamily: "var(--vx-sans)" }}>
                    Action recognition pipeline connector
                  </div>
                </div>
              </div>
              <span style={{
                fontFamily: "var(--vx-mono)",
                fontSize: 16,
                fontWeight: 800,
                color: "#475569",
              }}>
                {incidentDistribution.fight}
              </span>
            </div>
          </div>
        )}

        {/* ── Content View 3: Camera Telemetry & Uptime ── */}
        {activeTab === "camera" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 4 }}>
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "12px 14px",
              backgroundColor: "#f0fdf4",
              border: "1px solid #bbf7d0",
              borderRadius: 10,
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Video size={18} color="#16a34a" />
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#166534", fontFamily: "var(--vx-sans)" }}>
                    Camera Feed Continuity
                  </div>
                  <div style={{ fontSize: 11, color: "#15803d", fontFamily: "var(--vx-sans)" }}>
                    Live RTSP / OpenCV feed uptime
                  </div>
                </div>
              </div>
              <span style={{
                fontFamily: "var(--vx-mono)",
                fontSize: 16,
                fontWeight: 800,
                color: "#166534",
              }}>
                {cameraStats.uptimePercent}%
              </span>
            </div>

            <div style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              padding: "12px 14px",
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: 10,
              fontSize: 12,
              fontFamily: "var(--vx-sans)",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", color: "#475569" }}>
                <span>Connected Telemetry Frames:</span>
                <strong style={{ color: "#0f172a" }}>{cameraStats.connectedCount?.toLocaleString() || 0}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", color: "#475569" }}>
                <span>Disconnection Incidents:</span>
                <strong style={{ color: cameraStats.disconnectedCount > 0 ? "#dc2626" : "#16a34a" }}>
                  {cameraStats.disconnectedCount || 0}
                </strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", color: "#475569" }}>
                <span>Video Protocol:</span>
                <strong style={{ color: "#0f172a" }}>MJPEG Stream / H.264 Buffer</strong>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Footer ── */}
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        paddingTop: 14,
        marginTop: 18,
        borderTop: "1px solid #f1f5f9",
        fontFamily: "var(--vx-sans)",
        fontSize: 12,
      }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 11, color: "#64748b" }}>High-frequency zone:</span>
          <span style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
            {highFrequencyZone?.name || "Monitored Zone"}
          </span>
        </div>

        <div style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          fontSize: 11,
          fontWeight: 700,
          color: "#0f172a",
          backgroundColor: "#f1f5f9",
          padding: "4px 8px",
          borderRadius: 6,
          fontFamily: "var(--vx-mono)",
        }}>
          <span>{totalIncidentsAcrossZones} Total Alerts</span>
        </div>
      </div>
    </div>
  );
}
