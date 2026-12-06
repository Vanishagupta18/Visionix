/**
 * weaponRisk.js
 * Evaluates weapon detection signals.
 * Any verified weapon detection immediately escalates to a Critical risk score (90–100).
 */

const { WEAPON_CONFIG, RISK_LABELS } = require('./RiskConfig');

/**
 * Evaluates weapon detections from input signals and object detections.
 *
 * @param {Object} params
 * @param {boolean} [params.weaponDetected=false] - Direct boolean flag
 * @param {Object} [params.signals] - Signals map containing weapon data
 * @param {Array} [params.objectDetections] - Raw bounding box detections from object detector
 * @returns {Object} { hasWeapon, weaponScore, confidence, detections, label, isCritical }
 */
function calculateWeaponRisk(params = {}) {
  const safeParams = (params && typeof params === 'object') ? params : {};
  const { weaponDetected = false, signals = {}, objectDetections = [] } = safeParams;
  const detections = [];
  let maxConfidence = 0.0;
  let hasWeapon = false;

  // 1. Check direct boolean flag
  if (weaponDetected === true) {
    hasWeapon = true;
  }

  // 2. Check signals.weapon object
  if (signals && typeof signals === 'object' && signals.weapon) {
    const weaponSig = signals.weapon;
    if (weaponSig.detected === true) {
      hasWeapon = true;
      if (typeof weaponSig.confidence === 'number' && weaponSig.confidence > 0) {
        maxConfidence = Math.max(maxConfidence, weaponSig.confidence);
      }
    }
    if (Array.isArray(weaponSig.detections)) {
      weaponSig.detections.forEach((d) => {
        if (d && typeof d === 'object') {
          detections.push(d);
          const conf = Number(d.confidence) || 0;
          if (conf > maxConfidence) maxConfidence = conf;
          hasWeapon = true;
        }
      });
    }
  }

  // 3. Check objectDetections array
  if (Array.isArray(objectDetections) && objectDetections.length > 0) {
    objectDetections.forEach((item) => {
      if (!item) return;
      const className = String(item.className || item.label || item.class || '').toLowerCase();
      const isWeaponClass = WEAPON_CONFIG.WEAPON_CLASSES.some(
        (cls) => className.includes(cls) || cls.includes(className)
      );

      if (isWeaponClass) {
        hasWeapon = true;
        detections.push(item);
        const conf = Number(item.confidence) || WEAPON_CONFIG.DEFAULT_CONFIDENCE;
        if (conf > maxConfidence) maxConfidence = conf;
      }
    });
  }

  // Ensure confidence is normalized between 0.0 and 1.0
  maxConfidence = Math.min(1.0, Math.max(0.0, maxConfidence));

  // If weapon detected, scale between CRITICAL_FLOOR (90) and CRITICAL_CEILING (100)
  let weaponScore = 0.0;
  let finalConfidence = 0.0;
  if (hasWeapon) {
    finalConfidence = maxConfidence > 0 ? maxConfidence : WEAPON_CONFIG.DEFAULT_CONFIDENCE;
    weaponScore = WEAPON_CONFIG.CRITICAL_FLOOR + finalConfidence * (WEAPON_CONFIG.CRITICAL_CEILING - WEAPON_CONFIG.CRITICAL_FLOOR);
    weaponScore = Math.round(Math.min(100.0, Math.max(90.0, weaponScore)) * 10) / 10;
  }

  return {
    hasWeapon,
    weaponScore,
    confidence: finalConfidence,
    detections,
    label: hasWeapon ? RISK_LABELS.CRITICAL : RISK_LABELS.SAFE,
    isCritical: hasWeapon,
  };
}

module.exports = {
  calculateWeaponRisk,
};
