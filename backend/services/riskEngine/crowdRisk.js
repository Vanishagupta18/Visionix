/**
 * crowdRisk.js
 * Calculates crowd density and risk score based on real crowd-safety engineering principles
 * (Fruin's Level of Service & people per square meter).
 */

const { DENSITY_THRESHOLDS, DEFAULT_ZONE_AREA_SQM, RISK_LABELS } = require('./RiskConfig');

/**
 * Calculates crowd density and corresponding risk score.
 *
 * @param {Object} params
 * @param {number} [params.count=0] - Number of detected individuals
 * @param {number} [params.zoneAreaSqm] - Monitored zone area in m²
 * @param {number} [params.density] - Direct precomputed density if provided
 * @returns {Object} { density, crowdScore, crowdLabel, breakdown }
 */
function calculateCrowdRisk(params = {}) {
  const safeParams = (params && typeof params === 'object') ? params : {};
  const { count = 0, zoneAreaSqm, density: precomputedDensity } = safeParams;
  const safeCount = Math.max(0, Number(count) || 0);
  const area = Number(zoneAreaSqm) > 0 ? Number(zoneAreaSqm) : DEFAULT_ZONE_AREA_SQM;

  // Use precomputed density if valid, else calculate from headcount and area
  let density = typeof precomputedDensity === 'number' && !isNaN(precomputedDensity) && precomputedDensity >= 0
    ? precomputedDensity
    : safeCount / area;

  density = Math.round(density * 1000) / 1000; // round to 3 decimal places

  let crowdScore = 0.0;
  let crowdLabel = RISK_LABELS.SAFE;

  if (density <= DENSITY_THRESHOLDS.SAFE) {
    // 0 to 2.0 people/m² -> Safe (0 - 30)
    crowdScore = (density / DENSITY_THRESHOLDS.SAFE) * 30.0;
    crowdLabel = RISK_LABELS.SAFE;
  } else if (density <= DENSITY_THRESHOLDS.WARNING) {
    // 2.0 to 4.0 people/m² -> Warning (30 - 60)
    const span = DENSITY_THRESHOLDS.WARNING - DENSITY_THRESHOLDS.SAFE;
    crowdScore = 30.0 + ((density - DENSITY_THRESHOLDS.SAFE) / span) * 30.0;
    crowdLabel = RISK_LABELS.WARNING;
  } else if (density <= DENSITY_THRESHOLDS.HIGH_RISK) {
    // 4.0 to 5.0 people/m² -> High Risk (60 - 85)
    const span = DENSITY_THRESHOLDS.HIGH_RISK - DENSITY_THRESHOLDS.WARNING;
    crowdScore = 60.0 + ((density - DENSITY_THRESHOLDS.WARNING) / span) * 25.0;
    crowdLabel = RISK_LABELS.HIGH_RISK;
  } else {
    // > 5.0 people/m² -> Critical / crowd turbulence (85 - 100)
    const over = density - DENSITY_THRESHOLDS.HIGH_RISK;
    crowdScore = Math.min(100.0, 85.0 + (over / (over + 3.0)) * 15.0);
    crowdLabel = RISK_LABELS.CRITICAL;
  }

  crowdScore = Math.round(Math.min(100.0, Math.max(0.0, crowdScore)) * 10) / 10;

  return {
    density,
    crowdScore,
    crowdLabel,
    breakdown: {
      count: safeCount,
      zone_area_sqm: area,
      people_per_sqm: density,
      density_score: crowdScore,
    },
  };
}

module.exports = {
  calculateCrowdRisk,
};
