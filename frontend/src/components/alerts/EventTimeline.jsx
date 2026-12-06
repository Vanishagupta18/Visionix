import React, { useMemo } from "react";
import { ListFilter, Clock, CheckCircle2, AlertTriangle, AlertCircle, ShieldAlert, Video, UserCheck } from "lucide-react";

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export default function EventTimeline({ events = [] }) {
  // ── 24-Hour Event Filtering & Chronological Sorting (Newest First) ──
  const visibleEvents = useMemo(() => {
    const now = Date.now();
    return (events || [])
      .filter((evt) => {
        const timeMs = evt.rawTimestamp || (evt.timestamp ? new Date(evt.timestamp).getTime() : null);
        if (!timeMs || isNaN(timeMs)) return true;
        return now - timeMs <= TWENTY_FOUR_HOURS_MS;
      })
      .sort((a, b) => {
        const timeA = a.rawTimestamp || (a.timestamp ? new Date(a.timestamp).getTime() : 0);
        const timeB = b.rawTimestamp || (b.timestamp ? new Date(b.timestamp).getTime() : 0);
        return timeB - timeA;
      });
  }, [events]);

  const formatEventTime = (timestamp, rawTimestamp) => {
    try {
      const d = rawTimestamp ? new Date(rawTimestamp) : new Date(timestamp);
      if (isNaN(d.getTime())) return timestamp || "";
      return (
        d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) +
        " · " +
        d.toLocaleDateString([], { month: "short", day: "numeric" })
      );
    } catch {
      return timestamp || "";
    }
  };

  const getEventBadge = (category, type) => {
    switch (category?.toUpperCase()) {
      case "WEAPON":
        return { label: "WEAPON", bg: "#fee2e2", text: "#dc2626", border: "#fca5a5" };
      case "OVERCROWDING":
        return { label: "CROWD", bg: "#ffedd5", text: "#ea580c", border: "#fed7aa" };
      case "FIGHT":
        return { label: "FIGHT", bg: "#f3e8ff", text: "#9333ea", border: "#e9d5ff" };
      case "CAMERA":
        return { label: "CAMERA", bg: "#f0fdf4", text: "#16a34a", border: "#bbf7d0" };
      case "OPERATOR":
        return { label: "OPERATOR", bg: "#e0f2fe", text: "#0284c7", border: "#bae6fd" };
      case "RESOLVED":
        return { label: "RESOLVED", bg: "#ecfdf5", text: "#059669", border: "#a7f3d0" };
      default:
        if (type === "critical") return { label: "ALERT", bg: "#fee2e2", text: "#dc2626", border: "#fca5a5" };
        return { label: "AUDIT", bg: "#f1f5f9", text: "#475569", border: "#e2e8f0" };
    }
  };

  return (
    <div
      style={{
        backgroundColor: "#ffffff",
        borderRadius: 16,
        border: "1px solid rgba(226,220,212,0.9)",
        padding: "18px 20px",
        boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* ── Top Header ── */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <ListFilter size={16} color="#475569" />
          <h2
            style={{
              margin: 0,
              fontFamily: "var(--vx-sans)",
              fontSize: 15,
              fontWeight: 800,
              color: "#0f172a",
            }}
          >
            Event Timeline &amp; Audit Log
          </h2>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              fontFamily: "var(--vx-mono)",
              fontSize: 10,
              fontWeight: 600,
              color: "#64748b",
            }}
          >
            24h Retention Window
          </span>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              fontFamily: "var(--vx-mono)",
              fontSize: 10,
              fontWeight: 700,
              color: "#16a34a",
            }}
          >
            <span style={{ width: 6, height: 6, borderRadius: "50%", backgroundColor: "#16a34a" }} />
            <span>Live Sync</span>
          </div>
        </div>
      </div>

      {/* ── Timeline Items List ── */}
      {visibleEvents.length === 0 ? (
        <div
          style={{
            backgroundColor: "#f8fafc",
            borderRadius: 12,
            border: "1px dashed #cbd5e1",
            padding: "20px",
            textAlign: "center",
            fontFamily: "var(--vx-sans)",
            fontSize: 12,
            color: "#64748b",
          }}
        >
          No security events logged in the last 24 hours. Monitored cameras are nominal.
        </div>
      ) : (
        <div
          style={{
            position: "relative",
            paddingLeft: 20,
            display: "flex",
            flexDirection: "column",
            gap: 12,
            maxHeight: 520,
            overflowY: "auto",
          }}
        >
          {/* Vertical line connecting events */}
          <div
            style={{
              position: "absolute",
              left: 6,
              top: 8,
              bottom: 8,
              width: 2,
              backgroundColor: "#e2e8f0",
            }}
          />

          {visibleEvents.map((evt) => {
            const isTrigger = evt.isTrigger || evt.type === "critical";
            const badge = getEventBadge(evt.category, evt.type);

            return (
              <div
                key={evt.id || `${evt.title}-${evt.rawTimestamp || evt.timestamp}`}
                style={{
                  position: "relative",
                  display: "flex",
                  flexDirection: "column",
                  gap: 4,
                }}
              >
                {/* Timeline Bullet Node */}
                <div
                  style={{
                    position: "absolute",
                    left: -20,
                    top: 4,
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    backgroundColor: isTrigger ? "#dc2626" : evt.type === "warning" ? "#ea580c" : evt.type === "success" ? "#16a34a" : "#2563eb",
                    border: "2px solid #ffffff",
                    boxShadow: isTrigger ? "0 0 6px rgba(220,38,38,0.4)" : "none",
                    zIndex: 2,
                  }}
                />

                {/* Event Container Card */}
                <div
                  style={{
                    backgroundColor: isTrigger ? "#fef2f2" : "#f8fafc",
                    border: isTrigger ? "1px solid #fca5a5" : "1px solid #e2e8f0",
                    borderRadius: 10,
                    padding: "9px 12px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 3,
                    transition: "background-color 0.15s ease",
                  }}
                >
                  {/* Top Bar: Timestamp, Badge, Zone/Camera */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 6,
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span
                        style={{
                          fontFamily: "var(--vx-mono)",
                          fontSize: 9,
                          fontWeight: 800,
                          padding: "1px 5px",
                          borderRadius: 4,
                          backgroundColor: badge.bg,
                          color: badge.text,
                          border: `1px solid ${badge.border}`,
                          letterSpacing: "0.03em",
                        }}
                      >
                        {badge.label}
                      </span>

                      <span
                        style={{
                          fontFamily: "var(--vx-mono)",
                          fontSize: 10,
                          fontWeight: 700,
                          color: isTrigger ? "#dc2626" : "#64748b",
                        }}
                      >
                        {formatEventTime(evt.timestamp, evt.rawTimestamp)}
                      </span>
                    </div>

                    {(evt.zone || evt.cameraId) && (
                      <span
                        style={{
                          fontFamily: "var(--vx-mono)",
                          fontSize: 9,
                          color: "#64748b",
                        }}
                      >
                        {evt.cameraId ? `${evt.cameraId} · ` : ""}{evt.zone || ""}
                      </span>
                    )}
                  </div>

                  {/* Title (if distinct) */}
                  {evt.title && (
                    <div
                      style={{
                        fontFamily: "var(--vx-sans)",
                        fontSize: 12,
                        fontWeight: 700,
                        color: isTrigger ? "#991b1b" : "#0f172a",
                      }}
                    >
                      {evt.title}
                    </div>
                  )}

                  {/* Event Description */}
                  <div
                    style={{
                      fontFamily: "var(--vx-sans)",
                      fontSize: 11,
                      color: isTrigger ? "#7f1d1d" : "#475569",
                      fontWeight: isTrigger ? 600 : 400,
                      lineHeight: 1.35,
                    }}
                  >
                    {evt.description}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
