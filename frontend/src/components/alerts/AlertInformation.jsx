import React from "react";
import { Info, ShieldAlert, ShieldCheck, AlertTriangle, Crosshair, Users, Swords } from "lucide-react";

export default function AlertInformation({
  hasIncident = false,
  threatType = null, // "Weapon" | "Overcrowding" | "Fight"
  weaponClass = null, // "gun" | "knife" | "hazard_object" | string
  cameraId = "cam-01",
  zone = "Zone 1 - Main Entrance",
  timestamp = null,
  confidence = null,
  status = "UNDER REVIEW",
  riskLevel = "CRITICAL",
}) {
  const formattedTime = timestamp
    ? new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) +
      " (" +
      new Date(timestamp).toLocaleDateString([], { month: "short", day: "numeric" }) +
      ")"
    : "Live Feed Active";

  const getThreatIcon = () => {
    switch (threatType?.toLowerCase()) {
      case "weapon":
        return <Crosshair size={16} className="text-red-600" />;
      case "overcrowding":
        return <Users size={16} className="text-amber-600" />;
      case "fight":
        return <Swords size={16} className="text-purple-600" />;
      default:
        return <ShieldAlert size={16} className="text-red-600" />;
    }
  };

  const getThreatLabel = () => {
    if (!threatType) return "Unspecified Threat";
    switch (threatType.toLowerCase()) {
      case "weapon":
        return "Weapon Detected";
      case "overcrowding":
        return "Overcrowding & Surge";
      case "fight":
        return "Fight / Altercation (Future Integration)";
      default:
        return threatType;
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
        marginBottom: 18,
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
          <Info size={16} color="#475569" />
          <h3
            style={{
              margin: 0,
              fontFamily: "var(--vx-sans)",
              fontSize: 15,
              fontWeight: 800,
              color: "#0f172a",
            }}
          >
            Alert Information
          </h3>
        </div>

        {hasIncident ? (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              padding: "3px 10px",
              borderRadius: 999,
              backgroundColor: "#fee2e2",
              color: "#dc2626",
              border: "1px solid #fca5a5",
              fontFamily: "var(--vx-mono)",
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: "0.04em",
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                backgroundColor: "#dc2626",
              }}
            />
            ACTIVE THREAT
          </span>
        ) : (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              padding: "3px 10px",
              borderRadius: 999,
              backgroundColor: "#ecfdf5",
              color: "#059669",
              border: "1px solid #a7f3d0",
              fontFamily: "var(--vx-mono)",
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: "0.04em",
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                backgroundColor: "#059669",
              }}
            />
            SYSTEM NOMINAL
          </span>
        )}
      </div>

      {/* ── Content: Incident Details or Standby ── */}
      {hasIncident ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 12,
          }}
        >
          {/* Card 1: Threat Type */}
          <div
            style={{
              backgroundColor: "#fef2f2",
              border: "1px solid #fecaca",
              borderRadius: 12,
              padding: "10px 14px",
              display: "flex",
              flexDirection: "column",
              gap: 3,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontFamily: "var(--vx-mono)",
                fontSize: 10,
                fontWeight: 700,
                color: "#991b1b",
              }}
            >
              {getThreatIcon()}
              <span>THREAT TYPE</span>
            </div>
            <div
              style={{
                fontFamily: "var(--vx-sans)",
                fontSize: 13,
                fontWeight: 800,
                color: "#7f1d1d",
              }}
            >
              {getThreatLabel()}
            </div>
          </div>

          {/* Card 2: Actual Weapon Class / Threat Subject */}
          <div
            style={{
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: 12,
              padding: "10px 14px",
              display: "flex",
              flexDirection: "column",
              gap: 3,
            }}
          >
            <span
              style={{
                fontFamily: "var(--vx-mono)",
                fontSize: 10,
                fontWeight: 700,
                color: "#64748b",
              }}
            >
              DETECTED OBJECT / CLASS
            </span>
            <span
              style={{
                fontFamily: "var(--vx-mono)",
                fontSize: 13,
                fontWeight: 700,
                color: weaponClass ? "#0f172a" : "#64748b",
                textTransform: "capitalize",
              }}
            >
              {weaponClass || "N/A (Crowd Surge)"}
            </span>
          </div>

          {/* Card 3: Camera ID & Monitored Zone */}
          <div
            style={{
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: 12,
              padding: "10px 14px",
              display: "flex",
              flexDirection: "column",
              gap: 3,
            }}
          >
            <span
              style={{
                fontFamily: "var(--vx-mono)",
                fontSize: 10,
                fontWeight: 700,
                color: "#64748b",
              }}
            >
              CAMERA ID &amp; ZONE
            </span>
            <span
              style={{
                fontFamily: "var(--vx-sans)",
                fontSize: 12,
                fontWeight: 700,
                color: "#0f172a",
              }}
            >
              {cameraId} · {zone}
            </span>
          </div>

          {/* Card 4: Detection Timestamp */}
          <div
            style={{
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: 12,
              padding: "10px 14px",
              display: "flex",
              flexDirection: "column",
              gap: 3,
            }}
          >
            <span
              style={{
                fontFamily: "var(--vx-mono)",
                fontSize: 10,
                fontWeight: 700,
                color: "#64748b",
              }}
            >
              DETECTION TIMESTAMP
            </span>
            <span
              style={{
                fontFamily: "var(--vx-mono)",
                fontSize: 12,
                fontWeight: 600,
                color: "#0f172a",
              }}
            >
              {formattedTime}
            </span>
          </div>

          {/* Card 5: Model Confidence */}
          <div
            style={{
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: 12,
              padding: "10px 14px",
              display: "flex",
              flexDirection: "column",
              gap: 3,
            }}
          >
            <span
              style={{
                fontFamily: "var(--vx-mono)",
                fontSize: 10,
                fontWeight: 700,
                color: "#64748b",
              }}
            >
              MODEL CONFIDENCE
            </span>
            <span
              style={{
                fontFamily: "var(--vx-sans)",
                fontSize: 14,
                fontWeight: 800,
                color: confidence ? "#dc2626" : "#64748b",
              }}
            >
              {confidence !== null && confidence !== undefined ? `${confidence}%` : "N/A"}
            </span>
          </div>

          {/* Card 6: Incident Status & Risk Level */}
          <div
            style={{
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: 12,
              padding: "10px 14px",
              display: "flex",
              flexDirection: "column",
              gap: 3,
            }}
          >
            <span
              style={{
                fontFamily: "var(--vx-mono)",
                fontSize: 10,
                fontWeight: 700,
                color: "#64748b",
              }}
            >
              STATUS &amp; RISK LEVEL
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span
                style={{
                  fontFamily: "var(--vx-mono)",
                  fontSize: 11,
                  fontWeight: 800,
                  color: riskLevel === "CRITICAL" ? "#dc2626" : "#d97706",
                }}
              >
                {riskLevel}
              </span>
              <span style={{ color: "#cbd5e1" }}>·</span>
              <span
                style={{
                  fontFamily: "var(--vx-sans)",
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#475569",
                }}
              >
                {status}
              </span>
            </div>
          </div>
        </div>
      ) : (
        /* Standby State */
        <div
          style={{
            backgroundColor: "#f8fafc",
            borderRadius: 12,
            border: "1px dashed #cbd5e1",
            padding: "16px 20px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 14,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                backgroundColor: "#ecfdf5",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid #a7f3d0",
                flexShrink: 0,
              }}
            >
              <ShieldCheck size={20} color="#059669" />
            </div>
            <div>
              <div
                style={{
                  fontFamily: "var(--vx-sans)",
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#0f172a",
                }}
              >
                All Monitored Zones Nominal
              </div>
              <div
                style={{
                  fontFamily: "var(--vx-sans)",
                  fontSize: 11,
                  color: "#64748b",
                  marginTop: 2,
                }}
              >
                No active weapon detections, crowd surges, or anomalies detected on live video feeds.
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontFamily: "var(--vx-mono)",
              fontSize: 10,
              fontWeight: 600,
              color: "#64748b",
            }}
          >
            <span>{cameraId}</span>
            <span>·</span>
            <span>{zone}</span>
            <span>·</span>
            <span style={{ color: "#059669", fontWeight: 700 }}>Nominal</span>
          </div>
        </div>
      )}
    </div>
  );
}
