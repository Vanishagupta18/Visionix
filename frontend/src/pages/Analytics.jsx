import React, { useState, useEffect, useCallback } from "react";
import DashboardLayout from "../components/layout/DashboardLayout";
import AnalyticsHeader from "../components/analytics/AnalyticsHeader";
import AnalyticsKpiGrid from "../components/analytics/AnalyticsKpiGrid";
import DensityTrendChart from "../components/analytics/DensityTrendChart";
import IncidentsByLocation from "../components/analytics/IncidentsByLocation";
import analyticsService from "../services/analyticsService";

export default function Analytics() {
  const [activeNav, setActiveNav] = useState("Analytics");
  const [dateRangeOption, setDateRangeOption] = useState({ label: "Past 7 Days", value: "7d" });
  const [zone, setZone] = useState("All Venue Zones");
  const [analyticsData, setAnalyticsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch real analytics from backend
  const loadAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await analyticsService.getAnalytics({
        range: dateRangeOption.value,
        zone: zone,
      });

      if (res && res.success && res.data) {
        setAnalyticsData(res.data);
      } else {
        setError("Unable to load analytics data.");
      }
    } catch (err) {
      console.error("[Visionix Analytics] Error fetching analytics:", err);
      setError(err?.response?.data?.message || "Failed to connect to analytics service.");
    } finally {
      setLoading(false);
    }
  }, [dateRangeOption.value, zone]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  // Handle Date Range Selection
  const handleDateRangeChange = (opt) => {
    if (typeof opt === "string") {
      setDateRangeOption({ label: opt, value: opt.toLowerCase().includes("today") ? "today" : "7d" });
    } else {
      setDateRangeOption(opt);
    }
  };

  // CSV Export: Exports currently filtered real dataset
  const handleExportCsv = () => {
    if (!analyticsData) {
      alert("No data available to export.");
      return;
    }

    const { kpis, densityTrend, filter } = analyticsData;
    const timePoints = densityTrend?.timePoints || [];

    const metaHeaders = [
      `# Visionix Crowd Dynamics & Incident Analytics Report`,
      `# Filter Range: ${filter?.range || dateRangeOption.label}`,
      `# Start Date: ${filter?.startDate || "N/A"}`,
      `# End Date: ${filter?.endDate || "N/A"}`,
      `# Monitored Zone: ${zone}`,
      `# Generated At: ${new Date().toISOString()}`,
      `# Total Person Detections: ${kpis?.totalFootfall ?? 0}`,
      `# Peak Crowd Density: ${kpis?.peakDensity ?? 0} pers/m2`,
      `# Average Crowd Density: ${kpis?.avgDensity ?? 0} pers/m2`,
      `# Total Weapon Incidents: ${kpis?.weaponIncidents ?? 0}`,
      `# Peak Risk Score: ${kpis?.peakRiskScore ?? 0}/100`,
      `# Average Risk Score: ${kpis?.avgRiskScore ?? 0}/100`,
      `# Camera Feed Uptime: ${kpis?.uptimePercent ?? 100}%`,
      ``,
    ];

    const dataHeaders = [
      "Timestamp",
      "Time Label",
      "Zone",
      "Person Count",
      "Density (pers/m2)",
      "Risk Score",
      "Surge Detected",
      "Weapon Threat",
      "Camera Status",
    ];

    const rows = timePoints.map((pt) => [
      `"${pt.timestamp || ""}"`,
      `"${pt.time || ""}"`,
      `"${zone}"`,
      pt.count ?? 0,
      pt.density ?? 0,
      pt.riskScore ?? 0,
      pt.isSurge ? "YES" : "NO",
      pt.weaponDetected ? "YES" : "NO",
      `"${pt.cameraStatus || "connected"}"`,
    ]);

    const csvContent = [...metaHeaders, dataHeaders.join(","), ...rows.map((r) => r.join(","))].join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeZone = zone.replace(/[^a-zA-Z0-9]/g, "_").toLowerCase();
    link.setAttribute("href", url);
    link.setAttribute("download", `visionix_analytics_${dateRangeOption.value}_${safeZone}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // PDF Export: Styled printable report
  const handleExportPdf = () => {
    window.print();
  };

  // Empty fallback values when data is loading or null
  const kpisData = analyticsData?.kpis || {
    totalFootfall: 0,
    totalReadings: 0,
    peakDensity: 0,
    avgDensity: 0,
    peakRiskScore: 0,
    avgRiskScore: 0,
    weaponIncidents: 0,
    activeWeaponCount: 0,
    dismissedWeaponCount: 0,
    uptimePercent: 100,
  };

  const densityTrendData = analyticsData?.densityTrend || {
    dateLabel: dateRangeOption.label,
    safetyThreshold: 1.0,
    timePoints: [],
    summaryStats: {
      stdDev: "±0.00 pers/m²",
      peakMax: "0.00 pers/m²",
      avgDensity: "0.00 pers/m²",
      aggregation: "No historical telemetry recorded",
    },
  };

  const locationIncidents = analyticsData?.locationIncidents || [];
  const highFrequencyZone = analyticsData?.highFrequencyZone || { name: zone };
  const incidentDistribution = analyticsData?.incidentDistribution || { weapon: 0, overcrowding: 0, fight: 0, total: 0 };
  const cameraStats = analyticsData?.cameraStats || { uptimePercent: 100, connectedCount: 0, disconnectedCount: 0 };
  const availableZones = analyticsData?.zones || [];

  return (
    <DashboardLayout activeNav={activeNav} onNavSelect={setActiveNav}>
      <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
        {/* ── Page Header & Controls ── */}
        <AnalyticsHeader
          dateRange={dateRangeOption.label}
          onDateRangeChange={handleDateRangeChange}
          zone={zone}
          zones={availableZones}
          onZoneChange={setZone}
          onExportCsv={handleExportCsv}
          onExportPdf={handleExportPdf}
        />

        {error && (
          <div style={{
            padding: "10px 16px",
            backgroundColor: "#fef2f2",
            border: "1px solid #fecaca",
            borderRadius: 10,
            color: "#991b1b",
            fontSize: 12,
            fontFamily: "var(--vx-sans)",
            marginBottom: 16,
          }}>
            {error} (Displaying standby state)
          </div>
        )}

        {/* ── 4 KPI Cards Grid ── */}
        <AnalyticsKpiGrid kpis={kpisData} />

        {/* ── Middle Row: Crowd Density Trajectory Chart (2/3) + Incidents by Location (1/3) ── */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(12, 1fr)",
          gap: 16,
          alignItems: "stretch",
          marginBottom: 0,
        }}>
          <div style={{ gridColumn: "span 8", minWidth: 0 }}>
            <DensityTrendChart data={densityTrendData} />
          </div>
          <div style={{ gridColumn: "span 4", minWidth: 0 }}>
            <IncidentsByLocation
              locations={locationIncidents}
              highFrequencyZone={highFrequencyZone}
              incidentDistribution={incidentDistribution}
              cameraStats={cameraStats}
            />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
