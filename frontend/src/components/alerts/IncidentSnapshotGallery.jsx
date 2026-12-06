import React, { useState, useEffect } from "react";
import {
  Camera,
  Maximize2,
  Trash2,
  X,
  Download,
  AlertTriangle,
  Clock,
  ShieldAlert,
  ZoomIn,
} from "lucide-react";

export default function IncidentSnapshotGallery({
  snapshots = [],
  onDeleteSnapshot,
}) {
  const [expandedSnapshot, setExpandedSnapshot] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  // Esc key listener for modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setExpandedSnapshot(null);
        setConfirmDeleteId(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleDeleteClick = (id, e) => {
    e?.stopPropagation();
    setConfirmDeleteId(id);
  };

  const handleConfirmDelete = (id) => {
    if (onDeleteSnapshot) {
      onDeleteSnapshot(id);
    }
    if (expandedSnapshot?.id === id) {
      setExpandedSnapshot(null);
    }
    setConfirmDeleteId(null);
  };

  const handleDownload = async (snapshot, e) => {
    e?.stopPropagation();
    if (!snapshot?.imageData) return;
    const filename = `incident_${snapshot.incidentId || "snapshot"}_${snapshot.threatType || "evidence"}_${Date.now()}.jpg`;
    if (snapshot.imageData.startsWith("http://") || snapshot.imageData.startsWith("https://")) {
      try {
        const res = await fetch(snapshot.imageData, { credentials: "include" });
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(blobUrl);
        return;
      } catch {
        // fallback below
      }
    }
    const link = document.createElement("a");
    link.href = snapshot.imageData;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatSnapshotTime = (isoString) => {
    if (!isoString) return "";
    try {
      const d = new Date(isoString);
      return (
        d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) +
        " · " +
        d.toLocaleDateString([], { month: "short", day: "numeric" })
      );
    } catch {
      return isoString;
    }
  };

  const getThreatBadgeStyle = (threatType) => {
    switch (threatType?.toLowerCase()) {
      case "weapon":
        return { bg: "#dc2626", text: "#ffffff", border: "#ef4444" };
      case "overcrowding":
        return { bg: "#ea580c", text: "#ffffff", border: "#f97316" };
      case "fight":
        return { bg: "#9333ea", text: "#ffffff", border: "#a855f7" };
      default:
        return { bg: "#dc2626", text: "#ffffff", border: "#ef4444" };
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
        marginBottom: 20,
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
          marginBottom: 14,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Camera size={16} color="#475569" />
          <h3
            style={{
              margin: 0,
              fontFamily: "var(--vx-sans)",
              fontSize: 15,
              fontWeight: 800,
              color: "#0f172a",
            }}
          >
            Incident Snapshot Gallery
          </h3>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              fontFamily: "var(--vx-mono)",
              fontSize: 10,
              fontWeight: 700,
              padding: "2px 8px",
              borderRadius: 6,
              backgroundColor: snapshots.length > 0 ? "#eff6ff" : "#f1f5f9",
              color: snapshots.length > 0 ? "#1d4ed8" : "#64748b",
              border: `1px solid ${snapshots.length > 0 ? "#bfdbfe" : "#e2e8f0"}`,
            }}
          >
            {snapshots.length} {snapshots.length === 1 ? "Snapshot" : "Snapshots"} Archived
          </span>
        </div>
      </div>

      {/* ── Gallery Content ── */}
      {snapshots.length === 0 ? (
        /* Empty / Standby State */
        <div
          style={{
            backgroundColor: "#f8fafc",
            borderRadius: 12,
            border: "1px dashed #cbd5e1",
            padding: "24px 20px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            gap: 8,
          }}
        >
          <Camera size={28} className="text-slate-300" />
          <div
            style={{
              fontFamily: "var(--vx-sans)",
              fontSize: 13,
              fontWeight: 700,
              color: "#334155",
            }}
          >
            No Incident Evidence Captured
          </div>
          <div
            style={{
              fontFamily: "var(--vx-sans)",
              fontSize: 11,
              color: "#64748b",
              maxWidth: 420,
              lineHeight: 1.4,
            }}
          >
            High-resolution evidentiary frames are automatically extracted from the active camera
            stream whenever a weapon, severe crowd surge, or critical threat occurs.
          </div>
        </div>
      ) : (
        /* Grid of Snapshot Cards */
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
            gap: 12,
          }}
        >
          {snapshots.map((snap) => {
            const badgeStyle = getThreatBadgeStyle(snap.threatType);
            const isPendingDelete = confirmDeleteId === snap.id;

            return (
              <div
                key={snap.id}
                style={{
                  backgroundColor: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 12,
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                  transition: "all 0.15s ease",
                  boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                }}
              >
                {/* Thumbnail Container */}
                <div
                  style={{
                    position: "relative",
                    width: "100%",
                    height: 125,
                    backgroundColor: "#090d16",
                    overflow: "hidden",
                    cursor: "pointer",
                  }}
                  onClick={() => setExpandedSnapshot(snap)}
                >
                  <img
                    src={snap.imageData}
                    alt={snap.threatType || "Incident Snapshot"}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      display: "block",
                      transition: "transform 0.25s ease",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.04)")}
                    onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
                  />

                  {/* Threat Badge */}
                  <div
                    style={{
                      position: "absolute",
                      top: 6,
                      left: 6,
                      backgroundColor: badgeStyle.bg,
                      color: badgeStyle.text,
                      border: `1px solid ${badgeStyle.border}`,
                      fontFamily: "var(--vx-mono)",
                      fontSize: 9,
                      fontWeight: 800,
                      padding: "2px 6px",
                      borderRadius: 4,
                      textTransform: "uppercase",
                      letterSpacing: "0.03em",
                      boxShadow: "0 1px 3px rgba(0,0,0,0.4)",
                    }}
                  >
                    {snap.threatType}
                  </div>

                  {/* Expand Hint Overlay Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpandedSnapshot(snap);
                    }}
                    title="Expand Full View"
                    style={{
                      position: "absolute",
                      top: 6,
                      right: 6,
                      backgroundColor: "rgba(15, 23, 42, 0.75)",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: 4,
                      padding: "4px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Maximize2 size={12} />
                  </button>

                  {/* Confidence Pill (bottom-left) */}
                  {snap.confidence !== null && snap.confidence !== undefined && (
                    <div
                      style={{
                        position: "absolute",
                        bottom: 6,
                        left: 6,
                        backgroundColor: "rgba(0,0,0,0.75)",
                        color: "#f8fafc",
                        fontFamily: "var(--vx-mono)",
                        fontSize: 9,
                        fontWeight: 700,
                        padding: "1px 5px",
                        borderRadius: 3,
                      }}
                    >
                      {snap.confidence}%
                    </div>
                  )}
                </div>

                {/* Metadata & Actions */}
                <div
                  style={{
                    padding: "8px 10px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 4,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: "var(--vx-sans)",
                        fontSize: 11,
                        fontWeight: 700,
                        color: "#0f172a",
                        textTransform: "capitalize",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {snap.weaponClass ? `${snap.weaponClass}` : snap.threatType}
                    </span>

                    <span
                      style={{
                        fontFamily: "var(--vx-mono)",
                        fontSize: 9,
                        color: "#64748b",
                        fontWeight: 600,
                      }}
                    >
                      {snap.incidentId}
                    </span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      fontSize: 10,
                      color: "#64748b",
                      fontFamily: "var(--vx-mono)",
                    }}
                  >
                    <span style={{ fontSize: 9 }}>
                      {snap.timestamp ? new Date(snap.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : ""}
                    </span>

                    {/* Action Buttons: Expand & Delete */}
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      <button
                        onClick={() => setExpandedSnapshot(snap)}
                        title="Expand Image"
                        style={{
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                          color: "#475569",
                          padding: "2px",
                        }}
                      >
                        <Maximize2 size={13} />
                      </button>

                      <button
                        onClick={(e) => handleDeleteClick(snap.id, e)}
                        title="Delete Snapshot"
                        style={{
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                          color: "#dc2626",
                          padding: "2px",
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Inline Delete Confirmation */}
                  {isPendingDelete && (
                    <div
                      style={{
                        marginTop: 4,
                        padding: "6px 8px",
                        backgroundColor: "#fef2f2",
                        border: "1px solid #fecaca",
                        borderRadius: 6,
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      <span
                        style={{
                          fontFamily: "var(--vx-sans)",
                          fontSize: 10,
                          fontWeight: 700,
                          color: "#991b1b",
                        }}
                      >
                        Delete evidence snapshot?
                      </span>
                      <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          style={{
                            padding: "2px 6px",
                            fontSize: 10,
                            borderRadius: 4,
                            border: "1px solid #cbd5e1",
                            background: "#ffffff",
                            cursor: "pointer",
                          }}
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleConfirmDelete(snap.id)}
                          style={{
                            padding: "2px 6px",
                            fontSize: 10,
                            borderRadius: 4,
                            border: "none",
                            background: "#dc2626",
                            color: "#ffffff",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Full-Size Expand Modal / Lightbox ── */}
      {expandedSnapshot && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(10, 15, 29, 0.88)",
            backdropFilter: "blur(4px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
          onClick={() => setExpandedSnapshot(null)}
        >
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: 16,
              maxWidth: 960,
              width: "100%",
              overflow: "hidden",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.35)",
              display: "flex",
              flexDirection: "column",
              border: "1px solid rgba(255,255,255,0.1)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "12px 18px",
                borderBottom: "1px solid #e2e8f0",
                backgroundColor: "#f8fafc",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span
                  style={{
                    backgroundColor: getThreatBadgeStyle(expandedSnapshot.threatType).bg,
                    color: "#ffffff",
                    fontFamily: "var(--vx-mono)",
                    fontSize: 11,
                    fontWeight: 800,
                    padding: "3px 8px",
                    borderRadius: 5,
                    textTransform: "uppercase",
                  }}
                >
                  {expandedSnapshot.threatType}
                </span>

                <div style={{ fontFamily: "var(--vx-sans)", fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
                  Incident Snapshot ({expandedSnapshot.incidentId || "N/A"})
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button
                  onClick={(e) => handleDownload(expandedSnapshot, e)}
                  title="Download Image"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 12px",
                    borderRadius: 6,
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#ffffff",
                    color: "#334155",
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <Download size={13} />
                  <span>Download</span>
                </button>

                <button
                  onClick={() => handleConfirmDelete(expandedSnapshot.id)}
                  title="Delete Evidence"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 12px",
                    borderRadius: 6,
                    border: "1px solid #fecaca",
                    backgroundColor: "#fef2f2",
                    color: "#dc2626",
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <Trash2 size={13} />
                  <span>Delete</span>
                </button>

                <button
                  onClick={() => setExpandedSnapshot(null)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#64748b",
                    cursor: "pointer",
                    padding: 4,
                  }}
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Modal Image Viewport */}
            <div
              style={{
                backgroundColor: "#090d16",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                maxHeight: "68vh",
                overflow: "hidden",
                position: "relative",
              }}
            >
              <img
                src={expandedSnapshot.imageData}
                alt="Expanded CCTV Evidence"
                style={{
                  maxWidth: "100%",
                  maxHeight: "68vh",
                  objectFit: "contain",
                  display: "block",
                }}
              />
            </div>

            {/* Modal Footer Metadata */}
            <div
              style={{
                padding: "12px 18px",
                backgroundColor: "#f8fafc",
                borderTop: "1px solid #e2e8f0",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 12,
                fontFamily: "var(--vx-mono)",
                fontSize: 11,
                color: "#64748b",
              }}
            >
              <div>
                <strong style={{ color: "#0f172a" }}>Camera:</strong> {expandedSnapshot.cameraId || "cam-01"} ·{" "}
                <strong style={{ color: "#0f172a" }}>Zone:</strong> {expandedSnapshot.zone || "Zone 1"}
              </div>

              {expandedSnapshot.weaponClass && (
                <div>
                  <strong style={{ color: "#0f172a" }}>Weapon Class:</strong> {expandedSnapshot.weaponClass}
                </div>
              )}

              {expandedSnapshot.confidence && (
                <div>
                  <strong style={{ color: "#0f172a" }}>Confidence:</strong> {expandedSnapshot.confidence}%
                </div>
              )}

              <div>
                <strong style={{ color: "#0f172a" }}>Timestamp:</strong> {formatSnapshotTime(expandedSnapshot.timestamp)}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
