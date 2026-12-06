import React, { useState } from "react";
import { Clock, Activity, AlertTriangle } from "lucide-react";

export default function DensityTrendChart({ data = {} }) {
  const [hoveredPoint, setHoveredPoint] = useState(null);

  const points = data?.timePoints || [];
  const threshold = data?.safetyThreshold || 1.0;
  const summaryStats = data?.summaryStats || {};

  // Chart dimensions & bounds
  const svgWidth = 720;
  const svgHeight = 280;
  const paddingLeft = 45;
  const paddingRight = 45;
  const paddingTop = 25;
  const paddingBottom = 40;

  const chartWidth = svgWidth - paddingLeft - paddingRight;
  const chartHeight = svgHeight - paddingTop - paddingBottom;

  const pointsMax = points.length ? Math.max(...points.map((p) => p.density || 0)) : 0;
  const maxDensity = Math.max(1.0, Math.ceil(Math.max(pointsMax, threshold) * 10) / 10);
  const minDensity = 0.0;

  // Map data to SVG coordinates
  const getX = (index) => {
    if (points.length <= 1) return paddingLeft + chartWidth / 2;
    return paddingLeft + (index / (points.length - 1)) * chartWidth;
  };

  const getY = (val) => {
    const clamped = Math.max(minDensity, Math.min(val || 0, maxDensity));
    return paddingTop + chartHeight - ((clamped - minDensity) / (maxDensity - minDensity)) * chartHeight;
  };

  const getRiskY = (val) => {
    const clamped = Math.max(0, Math.min(val || 0, 100));
    return paddingTop + chartHeight - (clamped / 100) * chartHeight;
  };

  // Generate smooth cubic bezier SVG path string for density
  const createSmoothPath = (pts, valExtractor) => {
    if (pts.length === 0) return "";
    if (pts.length === 1) return `M ${getX(0)} ${valExtractor(pts[0])} L ${getX(0) + 1} ${valExtractor(pts[0])}`;

    let path = `M ${getX(0)} ${valExtractor(pts[0])}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const x0 = getX(i);
      const y0 = valExtractor(pts[i]);
      const x1 = getX(i + 1);
      const y1 = valExtractor(pts[i + 1]);

      const cpX1 = x0 + (x1 - x0) / 2;
      const cpY1 = y0;
      const cpX2 = x0 + (x1 - x0) / 2;
      const cpY2 = y1;

      path += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${x1} ${y1}`;
    }
    return path;
  };

  const densityPath = createSmoothPath(points, (p) => getY(p.density));
  const riskPath = createSmoothPath(points, (p) => getRiskY(p.riskScore));

  const lastX = points.length > 0 ? getX(points.length - 1) : paddingLeft;
  const firstX = getX(0);
  const areaPath = points.length > 0
    ? `${densityPath} L ${lastX} ${getY(0)} L ${firstX} ${getY(0)} Z`
    : "";

  // Y-axis ticks for density (left)
  const yTicks = [0.0, maxDensity * 0.25, maxDensity * 0.5, maxDensity * 0.75, maxDensity];
  const thresholdY = getY(threshold);

  // Peak / surge point
  let surgePointIndex = -1;
  if (points.length > 0) {
    // Find point with highest density or weapon threat
    let maxD = -1;
    points.forEach((p, idx) => {
      if ((p.density || 0) > maxD) {
        maxD = p.density || 0;
        surgePointIndex = idx;
      }
    });
  }
  const surgePoint = surgePointIndex !== -1 && points[surgePointIndex]?.density > 0 ? points[surgePointIndex] : null;
  const surgeX = surgePoint ? getX(surgePointIndex) : 0;
  const surgeY = surgePoint ? getY(surgePoint.density) : 0;

  // X-axis display tick indices (spread up to 8 labels across points)
  const xTickIndices = [];
  if (points.length > 0) {
    const numTicks = Math.min(points.length, 7);
    const step = points.length <= 1 ? 1 : (points.length - 1) / (numTicks - 1);
    for (let i = 0; i < numTicks; i++) {
      xTickIndices.push(Math.round(i * step));
    }
  }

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
      <div style={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 12,
        marginBottom: 16,
      }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <h2 style={{
              margin: 0,
              fontFamily: "var(--vx-sans)",
              fontSize: 18,
              fontWeight: 800,
              color: "#0f172a",
              letterSpacing: "-0.01em",
            }}>
              Crowd Density Trajectory &amp; Commute Surges
            </h2>
            {data?.dateLabel && (
              <span style={{
                fontFamily: "var(--vx-sans)",
                fontSize: 11,
                fontWeight: 600,
                color: "#64748b",
                backgroundColor: "#f1f5f9",
                border: "1px solid #e2e8f0",
                padding: "2px 9px",
                borderRadius: 999,
              }}>
                {data.dateLabel}
              </span>
            )}
          </div>
          <p style={{
            margin: "4px 0 0 0",
            fontFamily: "var(--vx-sans)",
            fontSize: 12,
            color: "#64748b",
          }}>
            Continuous spatial telemetry plotted against pedestrian comfort threshold.
          </p>
        </div>

        {/* Legend */}
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          fontFamily: "var(--vx-sans)",
          fontSize: 11,
          color: "#475569",
          fontWeight: 600,
          flexWrap: "wrap",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{
              width: 14,
              height: 2.5,
              backgroundColor: "#1e3a29",
              display: "inline-block",
              borderRadius: 2,
            }} />
            <span>Active Density (pers/m²)</span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{
              width: 14,
              height: 2,
              backgroundColor: "#ea580c",
              display: "inline-block",
              borderRadius: 2,
            }} />
            <span style={{ color: "#c2410c" }}>Risk Score (/100)</span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{
              width: 14,
              height: 0,
              borderTop: "2px dashed #dc2626",
              display: "inline-block",
            }} />
            <span style={{ color: "#dc2626" }}>Safety Threshold ({threshold})</span>
          </div>
        </div>
      </div>

      {/* ── Chart Container ── */}
      <div style={{ position: "relative", width: "100%", minHeight: 260 }}>
        {points.length === 0 ? (
          <div style={{
            height: 260,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            color: "#64748b",
            fontFamily: "var(--vx-sans)",
            backgroundColor: "#f8fafc",
            borderRadius: 12,
            border: "1px dashed #cbd5e1",
            margin: "10px 0",
          }}>
            <Activity size={30} color="#94a3b8" />
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#334155" }}>
                No Telemetry Recorded for Selected Range
              </div>
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 4, maxWidth: 360 }}>
                Continuous spatial density and risk telemetry are automatically recorded while live camera monitoring is active.
              </div>
            </div>
          </div>
        ) : (
          <div style={{ position: "relative", width: "100%", overflowX: "auto" }}>
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              style={{ width: "100%", height: "auto", display: "block" }}
            >
              <defs>
                {/* Density Area Gradient */}
                <linearGradient id="densityAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2d5a41" stopOpacity="0.22" />
                  <stop offset="60%" stopColor="#2d5a41" stopOpacity="0.08" />
                  <stop offset="100%" stopColor="#2d5a41" stopOpacity="0.00" />
                </linearGradient>
              </defs>

              {/* Background Grid Lines & Y-axis labels */}
              {yTicks.map((tick, idx) => {
                const y = getY(tick);
                return (
                  <g key={idx}>
                    <line
                      x1={paddingLeft}
                      y1={y}
                      x2={svgWidth - paddingRight}
                      y2={y}
                      stroke="#f1f5f9"
                      strokeWidth="1"
                    />
                    <text
                      x={paddingLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="#94a3b8"
                      fontSize="10"
                      fontFamily="var(--vx-mono)"
                    >
                      {tick.toFixed(2)}
                    </text>
                  </g>
                );
              })}

              {/* Right Y-axis labels for Risk Score (0, 50, 100) */}
              {[0, 50, 100].map((riskVal) => {
                const y = getRiskY(riskVal);
                return (
                  <text
                    key={`risk-${riskVal}`}
                    x={svgWidth - paddingRight + 8}
                    y={y + 4}
                    textAnchor="start"
                    fill="#ea580c"
                    fontSize="9"
                    fontFamily="var(--vx-mono)"
                  >
                    {riskVal}
                  </text>
                );
              })}

              {/* Safety Threshold Dashed Line */}
              <line
                x1={paddingLeft}
                y1={thresholdY}
                x2={svgWidth - paddingRight}
                y2={thresholdY}
                stroke="#dc2626"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />

              {/* Area Fill under curve */}
              {areaPath && <path d={areaPath} fill="url(#densityAreaGrad)" />}

              {/* Risk Score Curve */}
              {riskPath && (
                <path
                  d={riskPath}
                  fill="none"
                  stroke="#ea580c"
                  strokeWidth="1.8"
                  strokeDasharray="3 2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.85"
                />
              )}

              {/* Main Density Curve */}
              {densityPath && (
                <path
                  d={densityPath}
                  fill="none"
                  stroke="#1e3a29"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Peak Surge Marker & Vertical line */}
              {surgePoint && (
                <g>
                  <line
                    x1={surgeX}
                    y1={surgeY}
                    x2={surgeX}
                    y2={getY(0)}
                    stroke="#dc2626"
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={surgeX}
                    cy={surgeY}
                    r="4.5"
                    fill="#dc2626"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                </g>
              )}

              {/* X-axis Ticks & Time Labels */}
              {xTickIndices.map((idx) => {
                if (!points[idx]) return null;
                const x = getX(idx);
                return (
                  <text
                    key={idx}
                    x={x}
                    y={svgHeight - 12}
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="10"
                    fontFamily="var(--vx-mono)"
                  >
                    {points[idx].time}
                  </text>
                );
              })}

              {/* Interactive Hover Data Points */}
              {points.map((pt, i) => {
                const cx = getX(i);
                const cy = getY(pt.density);
                return (
                  <circle
                    key={i}
                    cx={cx}
                    cy={cy}
                    r="7"
                    fill="transparent"
                    style={{ cursor: "pointer" }}
                    onMouseEnter={() => setHoveredPoint({ ...pt, x: cx, y: cy })}
                    onMouseLeave={() => setHoveredPoint(null)}
                  />
                );
              })}
            </svg>

            {/* Hover Tooltip */}
            {hoveredPoint && (
              <div style={{
                position: "absolute",
                left: `${(hoveredPoint.x / svgWidth) * 100}%`,
                top: `${(hoveredPoint.y / svgHeight) * 100}%`,
                transform: "translate(-50%, -125%)",
                backgroundColor: "#0f172a",
                color: "#ffffff",
                padding: "8px 12px",
                borderRadius: 8,
                fontSize: 11,
                fontFamily: "var(--vx-sans)",
                pointerEvents: "none",
                boxShadow: "0 6px 14px rgba(0,0,0,0.2)",
                zIndex: 20,
                whiteSpace: "nowrap",
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}>
                <div style={{ fontFamily: "var(--vx-mono)", fontWeight: 700, color: "#94a3b8" }}>
                  {hoveredPoint.time}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ color: "#86efac", fontWeight: 700 }}>
                    Density: {hoveredPoint.density} pers/m²
                  </span>
                  <span style={{ color: "#fdba74" }}>
                    Risk: {hoveredPoint.riskScore}/100
                  </span>
                </div>
                <div style={{ color: "#cbd5e1", fontSize: 10 }}>
                  Persons: {hoveredPoint.count} · Cam: {hoveredPoint.cameraStatus || 'connected'}
                </div>
                {hoveredPoint.weaponDetected && (
                  <div style={{ color: "#f87171", fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}>
                    <AlertTriangle size={12} /> WEAPON DETECTED
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Summary Statistics Footer ── */}
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 10,
        paddingTop: 12,
        marginTop: 10,
        borderTop: "1px solid #f1f5f9",
        fontFamily: "var(--vx-sans)",
        fontSize: 12,
        color: "#64748b",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <span>
            Standard deviation: <strong style={{ color: "#1e293b" }}>{summaryStats.stdDev || "±0.00 pers/m²"}</strong>
          </span>
          <span>
            Peak Max: <strong style={{ color: "#1e293b" }}>{summaryStats.peakMax || "0.00 pers/m²"}</strong>
          </span>
          <span>
            Avg: <strong style={{ color: "#1e293b" }}>{summaryStats.avgDensity || "0.00 pers/m²"}</strong>
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "#64748b", fontFamily: "var(--vx-mono)" }}>
          <Clock size={12} color="#94a3b8" />
          <span>{summaryStats.aggregation || "Real-time spatial telemetry aggregation"}</span>
        </div>
      </div>
    </div>
  );
}
