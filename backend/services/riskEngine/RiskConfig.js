/**
 * RiskConfig.js
 * Central configuration constants, thresholds, and weights for the Visionix Unified Risk Engine.
 */

// Density thresholds (people per square meter) based on Fruin's Level of Service & crowd safety engineering
const DENSITY_THRESHOLDS = {
  SAFE: 2.0,       // <= 2.0 people/m²: comfortable density, normal movement
  WARNING: 4.0,    // 2.0 - 4.0 people/m²: busy, constrained flow, manageable
  HIGH_RISK: 5.0,  // 4.0 - 5.0 people/m²: critical, crowd flow begins to fail
  // > 5.0 people/m²: crowd turbulence, severe crush risk
};

// Risk score boundaries (0 - 100 scale)
const RISK_BANDS = {
  SAFE: { min: 0, max: 30 },
  WARNING: { min: 31, max: 60 },
  HIGH_RISK: { min: 61, max: 85 },
  CRITICAL: { min: 86, max: 100 },
};

// Standard risk labels
const RISK_LABELS = {
  SAFE: 'Safe',
  WARNING: 'Warning',
  HIGH_RISK: 'High Risk',
  CRITICAL: 'Critical',
};

// Map 4-tier risk labels to legacy 3-tier Zone/Reading status enum
const RISK_TO_STATUS = {
  Safe: 'Safe',
  Warning: 'Crowded',
  'High Risk': 'Dangerous',
  Critical: 'Dangerous',
};

// Weapon detection parameters
const WEAPON_CONFIG = {
  CRITICAL_FLOOR: 90.0, // Minimum risk score when any weapon is detected
  CRITICAL_CEILING: 100.0,
  DEFAULT_CONFIDENCE: 0.85,
  WEAPON_CLASSES: [
    'gun',
    'handgun',
    'pistol',
    'rifle',
    'firearm',
    'knife',
    'blade',
    'machete',
    'dagger',
    'weapon',
    'hazard_object',
  ],
};

// Extensible C3D Fight / Violence detection configuration
const FIGHT_CONFIG = {
  DETECTION_THRESHOLD: 0.65, // Minimum confidence to trigger fight signal
  SCORE_MULTIPLIER: 85.0,    // Max risk contribution from violence detection alone
  CRITICAL_THRESHOLD: 0.85,  // Confidence above which violence becomes Critical
};

// Default monitored zone area in square meters (pace-measured demo area)
const DEFAULT_ZONE_AREA_SQM = 60.0;

// Signal weights when combining multi-signal risk in non-override scenarios
const SIGNAL_WEIGHTS = {
  crowd: 0.5,
  fight: 0.3,
  motion: 0.2,
};

module.exports = {
  DENSITY_THRESHOLDS,
  RISK_BANDS,
  RISK_LABELS,
  RISK_TO_STATUS,
  WEAPON_CONFIG,
  FIGHT_CONFIG,
  DEFAULT_ZONE_AREA_SQM,
  SIGNAL_WEIGHTS,
};

