import React from "react";

export default function AlertHeader({ live = true }) {
  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "flex-end",
      marginBottom: 16,
    }}>
      <div style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        padding: "4px 10px",
        borderRadius: 999,
        backgroundColor: live ? "#e0f2fe" : "#f1f5f9",
        border: `1px solid ${live ? "#bae6fd" : "#cbd5e1"}`,
        color: live ? "#0369a1" : "#64748b",
        fontFamily: "var(--vx-mono)",
        fontSize: 11,
        fontWeight: 700,
      }}>
        <span style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          backgroundColor: live ? "#0284c7" : "#94a3b8"
        }} />
        <span>{live ? "Connected" : "Disconnected"}</span>
      </div>
    </div>
  );
}
