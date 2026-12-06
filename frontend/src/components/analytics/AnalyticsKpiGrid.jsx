import React from "react";
import AnalyticsKpiCard from "./AnalyticsKpiCard";

export default function AnalyticsKpiGrid({ kpis }) {
  // If kpis is an object (from real backend API), transform to the 4 cards
  let cards = [];

  if (Array.isArray(kpis)) {
    cards = kpis;
  } else if (kpis && typeof kpis === "object") {
    const totalFootfall = kpis.totalFootfall ?? 0;
    const totalReadings = kpis.totalReadings ?? 0;
    const peakDensity = kpis.peakDensity ?? 0;
    const avgDensity = kpis.avgDensity ?? 0;
    const weaponIncidents = kpis.weaponIncidents ?? 0;
    const activeWeapon = kpis.activeWeaponCount ?? 0;
    const dismissedWeapon = kpis.dismissedWeaponCount ?? 0;
    const peakRisk = kpis.peakRiskScore ?? 0;
    const avgRisk = kpis.avgRiskScore ?? 0;

    cards = [
      {
        id: "total_footfall",
        title: "Total Person Detections",
        value: totalFootfall.toLocaleString(),
        iconType: "users",
        subtext: totalReadings > 0
          ? `From ${totalReadings.toLocaleString()} telemetry frames`
          : "No telemetry recorded in period",
        subtextDotColor: totalReadings > 0 ? "#3b82f6" : "#94a3b8",
      },
      {
        id: "peak_density",
        title: "Peak Crowd Density",
        value: peakDensity.toFixed(2),
        unit: "pers/m²",
        iconType: "density",
        subtext: `Average: ${avgDensity.toFixed(2)} pers/m²`,
        subtextDotColor: peakDensity >= 1.0 ? "#dc2626" : (peakDensity > 0 ? "#16a34a" : "#94a3b8"),
      },
      {
        id: "weapon_incidents",
        title: "Total Weapon Incidents",
        value: weaponIncidents,
        unit: "incidents",
        iconType: "shield",
        subtext: weaponIncidents > 0
          ? `${activeWeapon} active · ${dismissedWeapon} dismissed`
          : "Zero weapon threats detected",
        subtextDotColor: weaponIncidents > 0 ? "#dc2626" : "#16a34a",
      },
      {
        id: "peak_risk",
        title: "Peak Risk Score",
        value: peakRisk.toFixed(1),
        unit: "/100",
        iconType: "hourglass",
        subtext: `Average Risk: ${avgRisk.toFixed(1)}/100`,
        subtextDotColor: peakRisk >= 70 ? "#dc2626" : (peakRisk >= 40 ? "#f59e0b" : (peakRisk > 0 ? "#16a34a" : "#94a3b8")),
      },
    ];
  }

  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
      gap: 16,
      marginBottom: 20,
    }}>
      {cards.map((kpi) => (
        <AnalyticsKpiCard
          key={kpi.id || kpi.title}
          title={kpi.title}
          value={kpi.value}
          unit={kpi.unit}
          iconType={kpi.iconType}
          trend={kpi.trend}
          subtext={kpi.subtext}
          subtextDotColor={kpi.subtextDotColor}
        />
      ))}
    </div>
  );
}
