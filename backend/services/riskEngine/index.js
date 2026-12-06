/**
 * index.js
 * Unified Visionix Risk Engine.
 *
 * Integrates crowd density, weapon detection, and future C3D fight/violence signals
 * into a single unified 0–100 risk score and standard severity label.
 */

const {
  RISK_LABELS,
  RISK_TO_STATUS,
  FIGHT_CONFIG,
} = require('./RiskConfig');
const { calculateCrowdRisk } = require('./crowdRisk');
const { calculateWeaponRisk } = require('./weaponRisk');

/**
 * Extensible evaluator for future C3D fight / violence detection.
 * Inspects signals map for fight/violence keys and calculates risk contribution.
 *
 * @param {Object} signals
 * @returns {Object} { hasFight, fightScore, confidence, isCritical }
 */
function calculateFightRisk(signals = {}) {
  if (!signals || typeof signals !== 'object') {
    return { hasFight: false, fightScore: 0.0, confidence: 0.0, isCritical: false };
  }

  const fightSig = signals.fight || signals.violence || null;
  if (!fightSig || !fightSig.detected) {
    return { hasFight: false, fightScore: 0.0, confidence: 0.0, isCritical: false };
  }

  const confidence = Math.min(1.0, Math.max(0.0, Number(fightSig.confidence) || 0.75));
  const isCritical = confidence >= FIGHT_CONFIG.CRITICAL_THRESHOLD;
  const fightScore = Math.round(
    Math.min(100.0, Math.max(50.0, confidence * (isCritical ? 95.0 : FIGHT_CONFIG.SCORE_MULTIPLIER))) * 10
  ) / 10;

  return {
    hasFight: true,
    fightScore,
    confidence,
    isCritical,
  };
}

/**
 * Evaluates unified risk across all active sensors and detectors.
 *
 * @param {Object} input
 * @param {number} [input.count=0] - Monitored headcount
 * @param {number} [input.density] - People per square meter (if precomputed)
 * @param {number} [input.zoneAreaSqm=60.0] - Monitored zone area in m²
 * @param {boolean} [input.weaponDetected=false] - Weapon detection flag
 * @param {Object} [input.signals={}] - Extensible map of detection signals
 * @param {Array} [input.objectDetections=[]] - Raw bounding box detections
 * @returns {Object} Unified risk evaluation result
 */
function evaluateRisk(input = {}) {
  const safeInput = (input && typeof input === 'object') ? input : {};
  const {
    count = 0,
    density,
    zoneAreaSqm,
    weaponDetected = false,
    signals = {},
    objectDetections = [],
  } = safeInput;

  // 1. Calculate crowd density risk
  const crowdResult = calculateCrowdRisk({ count, zoneAreaSqm, density });

  // 2. Calculate weapon detection risk
  const weaponResult = calculateWeaponRisk({ weaponDetected, signals, objectDetections });

  // 3. Calculate fight/violence risk (future C3D model extensibility)
  const fightResult = calculateFightRisk(signals);

  let unifiedScore = 0.0;
  let unifiedLabel = RISK_LABELS.SAFE;
  let summary = '';

  // 4. UNIFIED ARBITRATION & OVERRIDE LOGIC
  // Requirement 3: Weapon detection must immediately trigger Critical risk (90–100), regardless of crowd density.
  if (weaponResult.hasWeapon) {
    unifiedScore = weaponResult.weaponScore;
    unifiedLabel = RISK_LABELS.CRITICAL;
    summary = `CRITICAL ALERT: Weapon detected (${(weaponResult.confidence * 100).toFixed(0)}% confidence). Immediate operational intervention required.`;
  } else if (fightResult.hasFight && fightResult.isCritical) {
    unifiedScore = Math.max(crowdResult.crowdScore, fightResult.fightScore);
    unifiedLabel = RISK_LABELS.CRITICAL;
    summary = `CRITICAL ALERT: Violent altercation/fight detected (${(fightResult.confidence * 100).toFixed(0)}% confidence).`;
  } else if (fightResult.hasFight) {
    unifiedScore = Math.max(crowdResult.crowdScore, fightResult.fightScore);
    unifiedLabel = unifiedScore >= 61.0 ? RISK_LABELS.HIGH_RISK : RISK_LABELS.WARNING;
    summary = `WARNING: Physical altercation signal detected in monitored area.`;
  } else {
    // Crowd density driven risk
    unifiedScore = crowdResult.crowdScore;
    unifiedLabel = crowdResult.crowdLabel;
    summary = `${crowdResult.density.toFixed(2)} people/m² (${crowdResult.breakdown.count} people) — ${crowdResult.crowdLabel.toLowerCase()} density conditions.`;
  }

  // Ensure score is clamped between 0 and 100
  unifiedScore = Math.round(Math.min(100.0, Math.max(0.0, unifiedScore)) * 10) / 10;

  // Derive legacy status enum ('Safe', 'Crowded', 'Dangerous')
  const legacyStatus = RISK_TO_STATUS[unifiedLabel] || 'Safe';

  // Consolidate signals map
  const consolidatedSignals = {
    ...(signals && typeof signals === 'object' ? signals : {}),
    weapon: {
      detected: weaponResult.hasWeapon,
      confidence: weaponResult.confidence,
      detections: weaponResult.detections,
    },
    fight: {
      detected: fightResult.hasFight,
      confidence: fightResult.confidence,
    },
  };

  return {
    score: unifiedScore,
    label: unifiedLabel,
    status: legacyStatus,
    density: crowdResult.density,
    weaponDetected: weaponResult.hasWeapon,
    signals: consolidatedSignals,
    breakdown: {
      density_score: crowdResult.crowdScore,
      weapon_score: weaponResult.weaponScore,
      fight_score: fightResult.fightScore,
      people_per_sqm: crowdResult.density,
      zone_area_sqm: crowdResult.breakdown.zone_area_sqm,
      count: crowdResult.breakdown.count,
    },
    summary,
  };
}

module.exports = {
  evaluateRisk,
  calculateCrowdRisk,
  calculateWeaponRisk,
  calculateFightRisk,
};
