import React, { useState } from "react";

export default function PeakHoursHeatmap({ data = [] }) {
  const [hoveredCell, setHoveredCell] = useState(null);

  const hoursList = Array.from({ length: 24 }, (_, i) => i);

  // Determine cell background color from density level
  const getCellColor = (density) => {
    if (!density || density === 0) return "#f8fafc"; // Clean empty/standby
    if (density >= 1.0) return "#b83a24"; // Surge red/rust
    if (density >= 0.5) return "#236b3e"; // Dark forest green
    if (density >= 0.15) return "#6eb37b"; // Medium green
    if (density >= 0.02) return "#c2e0c6"; // Light sage green
    return "#e2e8f0"; // Micro density
  };

  return (
    <div style={{
      backgroundColor: "#ffffff",
      borderRadius: 16,
      border: "1px solid rgba(226,220,212,0.9)",
      padding: "20px 22px",
      boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
      marginTop: 20,
    }}>
      {/* ── Top Header ── */}
      <div style={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 12,
        marginBottom: 16,
      }}>
        <div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
            <h2 style={{
              margin: 0,
              fontFamily: "var(--vx-sans)",
              fontSize: 18,
              fontWeight: 800,
              color: "#0f172a",
              letterSpacing: "-0.01em",
            }}>
              Hourly Incident &amp; Density Heatmap
            </h2>
            <span style={{
              fontFamily: "var(--vx-sans)",
              fontSize: 12,
              fontWeight: 600,
              color: "#64748b",
            }}>
              7-Day Matrix · 24-Hour Resolution
            </span>
          </div>
          <p style={{
            margin: "4px 0 0 0",
            fontFamily: "var(--vx-sans)",
            fontSize: 12,
            color: "#64748b",
          }}>
            Visualizing micro-density concentrations and incident patterns across weekdays.
          </p>
        </div>

        {/* Legend */}
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          fontFamily: "var(--vx-sans)",
          fontSize: 11,
          color: "#475569",
          fontWeight: 600,
          flexWrap: "wrap",
        }}>
          <span>Standby (0.0)</span>
          <div style={{ display: "flex", alignItems: "center", gap: 3 }}>
            <span style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: "#f8fafc", border: "1px solid #cbd5e1" }} />
            <span style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: "#c2e0c6" }} />
            <span style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: "#6eb37b" }} />
            <span style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: "#236b3e" }} />
            <span style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: "#b83a24" }} />
          </div>
          <span>1.0+ pers/m² (Surge)</span>
        </div>
      </div>

      {/* ── Heatmap Grid Container ── */}
      <div style={{ overflowX: "auto", position: "relative" }}>
        <div style={{ minWidth: 700 }}>

          {/* Time Header Row */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "55px repeat(24, 1fr)",
            gap: 4,
            marginBottom: 6,
          }}>
            <div /> {/* Empty top-left cell */}
            {hoursList.map((h) => (
              <div
                key={h}
                style={{
                  textAlign: "center",
                  fontFamily: "var(--vx-mono)",
                  fontSize: 9,
                  fontWeight: 600,
                  color: "#94a3b8",
                }}
              >
                {h % 2 === 0 ? `${String(h).padStart(2, '0')}:00` : ""}
              </div>
            ))}
          </div>

          {/* Day Rows */}
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            {data.map((dayRow) => (
              <div
                key={dayRow.day}
                style={{
                  display: "grid",
                  gridTemplateColumns: "55px repeat(24, 1fr)",
                  gap: 4,
                  alignItems: "center",
                }}
              >
                {/* Day Label */}
                <div style={{
                  fontFamily: "var(--vx-sans)",
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#475569",
                }}>
                  {dayRow.day}
                </div>

                {/* 24 Hour Cells */}
                {dayRow.hours.map((cell) => {
                  const bg = getCellColor(cell.density);
                  return (
                    <div
                      key={cell.hour}
                      onMouseEnter={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setHoveredCell({
                          day: dayRow.day,
                          hourLabel: cell.hourLabel,
                          density: cell.density || 0,
                          incidentCount: cell.incidentCount || 0,
                          x: rect.left + rect.width / 2,
                          y: rect.top,
                        });
                      }}
                      onMouseLeave={() => setHoveredCell(null)}
                      style={{
                        height: 24,
                        borderRadius: 4,
                        backgroundColor: bg,
                        border: cell.density > 0 ? "none" : "1px solid #f1f5f9",
                        cursor: "pointer",
                        transition: "transform 0.1s ease, filter 0.1s ease",
                      }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Floating Tooltip */}
        {hoveredCell && (
          <div style={{
            position: "fixed",
            left: hoveredCell.x,
            top: hoveredCell.y - 8,
            transform: "translate(-50%, -100%)",
            backgroundColor: "#0f172a",
            color: "#ffffff",
            padding: "6px 12px",
            borderRadius: 6,
            fontSize: 11,
            fontFamily: "var(--vx-sans)",
            pointerEvents: "none",
            boxShadow: "0 4px 10px rgba(0,0,0,0.2)",
            zIndex: 100,
            whiteSpace: "nowrap",
          }}>
            <div style={{ fontWeight: 700 }}>{hoveredCell.day} {hoveredCell.hourLabel}</div>
            <div style={{ fontSize: 10, color: "#94a3b8", marginTop: 2 }}>
              Density: <span style={{ color: "#38bdf8", fontWeight: 700 }}>{hoveredCell.density} pers/m²</span>
            </div>
            {hoveredCell.incidentCount > 0 && (
              <div style={{ fontSize: 10, color: "#f87171", fontWeight: 700, marginTop: 1 }}>
                Alerts: {hoveredCell.incidentCount} incident{hoveredCell.incidentCount !== 1 ? "s" : ""}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
