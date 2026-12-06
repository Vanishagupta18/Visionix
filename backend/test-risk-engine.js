const assert = require('assert');
const {
  DENSITY_THRESHOLDS,
  RISK_BANDS,
  RISK_LABELS,
  RISK_TO_STATUS,
  WEAPON_CONFIG,
  DEFAULT_ZONE_AREA_SQM,
} = require('./services/riskEngine/RiskConfig');
const { calculateCrowdRisk } = require('./services/riskEngine/crowdRisk');
const { calculateWeaponRisk } = require('./services/riskEngine/weaponRisk');
const { evaluateRisk, calculateFightRisk } = require('./services/riskEngine');

function runTests() {
  console.log('=== VISIONIX BACKEND RISK ENGINE TEST SUITE ===\n');

  // -------------------------------------------------------------
  // TEST SUITE 1: Crowd Density Risk Calculation
  // -------------------------------------------------------------
  console.log('Test Suite 1: Crowd Density Risk');

  // Test 1.1: Low Density (Safe)
  const lowCrowd = calculateCrowdRisk({ count: 12, zoneAreaSqm: 60 });
  assert.strictEqual(lowCrowd.density, 0.2);
  assert.strictEqual(lowCrowd.crowdLabel, 'Safe');
  assert.ok(lowCrowd.crowdScore <= 30, 'Low density score must be <= 30');
  console.log('  ✓ 1.1 Low crowd (12 on 60m² -> 0.20 pers/m²):', lowCrowd.crowdScore, lowCrowd.crowdLabel);

  // Test 1.2: Boundary of Safe (2.0 pers/m² -> 120 people on 60m²)
  const borderSafe = calculateCrowdRisk({ count: 120, zoneAreaSqm: 60 });
  assert.strictEqual(borderSafe.density, 2.0);
  assert.strictEqual(borderSafe.crowdScore, 30.0);
  assert.strictEqual(borderSafe.crowdLabel, 'Safe');
  console.log('  ✓ 1.2 Boundary of Safe (120 on 60m² -> 2.0 pers/m²):', borderSafe.crowdScore, borderSafe.crowdLabel);

  // Test 1.3: Increasing Density (Warning: 2.0 to 4.0 pers/m²)
  const medCrowd = calculateCrowdRisk({ count: 180, zoneAreaSqm: 60 });
  assert.strictEqual(medCrowd.density, 3.0);
  assert.strictEqual(medCrowd.crowdLabel, 'Warning');
  assert.strictEqual(medCrowd.crowdScore, 45.0);
  console.log('  ✓ 1.3 Medium crowd (180 on 60m² -> 3.0 pers/m²):', medCrowd.crowdScore, medCrowd.crowdLabel);

  // Test 1.4: High Density (High Risk: 4.0 to 5.0 pers/m²)
  const highCrowd = calculateCrowdRisk({ count: 270, zoneAreaSqm: 60 });
  assert.strictEqual(highCrowd.density, 4.5);
  assert.strictEqual(highCrowd.crowdLabel, 'High Risk');
  assert.strictEqual(highCrowd.crowdScore, 72.5);
  console.log('  ✓ 1.4 High crowd (270 on 60m² -> 4.5 pers/m²):', highCrowd.crowdScore, highCrowd.crowdLabel);

  // Test 1.5: Extreme Density (Critical: > 5.0 pers/m²)
  const extremeCrowd = calculateCrowdRisk({ count: 360, zoneAreaSqm: 60 });
  assert.strictEqual(extremeCrowd.density, 6.0);
  assert.strictEqual(extremeCrowd.crowdLabel, 'Critical');
  assert.ok(extremeCrowd.crowdScore >= 85, 'Extreme crowd must score >= 85');
  console.log('  ✓ 1.5 Extreme crowd (360 on 60m² -> 6.0 pers/m²):', extremeCrowd.crowdScore, extremeCrowd.crowdLabel);

  // Test 1.6: Custom zone areas (Faculty benchmark: same count, different areas)
  const room30m = calculateCrowdRisk({ count: 120, zoneAreaSqm: 30 }); // 4.0 pers/m²
  const hall120m = calculateCrowdRisk({ count: 120, zoneAreaSqm: 120 }); // 1.0 pers/m²
  assert.strictEqual(room30m.crowdLabel, 'Warning');
  assert.strictEqual(hall120m.crowdLabel, 'Safe');
  console.log('  ✓ 1.6 Same count (120) across 30m² (Warning) vs 120m² (Safe): verified area scaling.');

  // -------------------------------------------------------------
  // TEST SUITE 2: Weapon Detection Risk
  // -------------------------------------------------------------
  console.log('\nTest Suite 2: Weapon Detection Risk');

  // Test 2.1: No weapon
  const noWeapon = calculateWeaponRisk({});
  assert.strictEqual(noWeapon.hasWeapon, false);
  assert.strictEqual(noWeapon.weaponScore, 0);
  assert.strictEqual(noWeapon.label, 'Safe');
  console.log('  ✓ 2.1 No weapon detected: score = 0, label = Safe');

  // Test 2.2: Direct boolean weaponDetected = true
  const boolWeapon = calculateWeaponRisk({ weaponDetected: true });
  assert.strictEqual(boolWeapon.hasWeapon, true);
  assert.ok(boolWeapon.weaponScore >= 90 && boolWeapon.weaponScore <= 100, 'Weapon score must be 90-100');
  assert.strictEqual(boolWeapon.label, 'Critical');
  console.log('  ✓ 2.2 Direct flag weaponDetected=true: score =', boolWeapon.weaponScore, boolWeapon.label);

  // Test 2.3: signals.weapon with confidence
  const sigWeapon = calculateWeaponRisk({
    signals: {
      weapon: { detected: true, confidence: 0.95 },
    },
  });
  assert.strictEqual(sigWeapon.hasWeapon, true);
  assert.strictEqual(sigWeapon.weaponScore, 99.5);
  assert.strictEqual(sigWeapon.label, 'Critical');
  console.log('  ✓ 2.3 signals.weapon with 0.95 confidence: score =', sigWeapon.weaponScore, sigWeapon.label);

  // Test 2.4: objectDetections array containing weapon classes
  const objWeapon = calculateWeaponRisk({
    objectDetections: [
      { className: 'knife', confidence: 0.88 },
      { className: 'backpack', confidence: 0.92 },
    ],
  });
  assert.strictEqual(objWeapon.hasWeapon, true);
  assert.strictEqual(objWeapon.detections.length, 1);
  assert.ok(objWeapon.weaponScore >= 90 && objWeapon.weaponScore <= 100);
  console.log('  ✓ 2.4 objectDetections knife detection: score =', objWeapon.weaponScore, objWeapon.label);

  // -------------------------------------------------------------
  // TEST SUITE 3: Unified Risk Engine (Arbitration & Extensibility)
  // -------------------------------------------------------------
  console.log('\nTest Suite 3: Unified Risk Engine (index.js)');

  // Requirement 3 Critical Test: Weapon in empty room (1 person) must trigger Critical (90-100)
  const emptyRoomWeapon = evaluateRisk({
    count: 1,
    zoneAreaSqm: 60,
    weaponDetected: true,
  });
  assert.strictEqual(emptyRoomWeapon.label, 'Critical');
  assert.strictEqual(emptyRoomWeapon.status, 'Dangerous');
  assert.ok(emptyRoomWeapon.score >= 90 && emptyRoomWeapon.score <= 100, 'Score must be clamped to 90-100');
  assert.strictEqual(emptyRoomWeapon.weaponDetected, true);
  console.log('  ✓ 3.1 REQUIREMENT 3: Weapon in empty room (1 person) -> immediately triggers Critical:', emptyRoomWeapon.score, emptyRoomWeapon.label);

  // Test 3.2: High crowd + Weapon detected
  const crowdedWeapon = evaluateRisk({
    count: 280,
    zoneAreaSqm: 60,
    weaponDetected: true,
  });
  assert.strictEqual(crowdedWeapon.label, 'Critical');
  assert.ok(crowdedWeapon.score >= 90 && crowdedWeapon.score <= 100);
  console.log('  ✓ 3.2 High crowd + Weapon -> Critical override:', crowdedWeapon.score, crowdedWeapon.label);

  // Test 3.3: Extensible C3D Fight / Violence Detection
  const fightSignal = evaluateRisk({
    count: 25,
    zoneAreaSqm: 60,
    signals: {
      fight: { detected: true, confidence: 0.80 },
    },
  });
  assert.strictEqual(fightSignal.signals.fight.detected, true);
  assert.strictEqual(fightSignal.label, 'High Risk');
  assert.strictEqual(fightSignal.status, 'Dangerous');
  console.log('  ✓ 3.3 REQUIREMENT 4: C3D Fight detection extensibility:', fightSignal.score, fightSignal.label);

  // Test 3.4: Critical violence event (> 0.85 confidence)
  const severeFight = evaluateRisk({
    count: 15,
    zoneAreaSqm: 60,
    signals: {
      violence: { detected: true, confidence: 0.90 },
    },
  });
  assert.strictEqual(severeFight.label, 'Critical');
  console.log('  ✓ 3.4 Severe violence signal (> 0.85 conf) -> Critical:', severeFight.score, severeFight.label);

  // Test 3.5: Missing / null / undefined inputs (Graceful degradation)
  const nullInput = evaluateRisk(null);
  assert.strictEqual(nullInput.score, 0);
  assert.strictEqual(nullInput.label, 'Safe');
  assert.strictEqual(nullInput.status, 'Safe');
  assert.strictEqual(nullInput.weaponDetected, false);
  console.log('  ✓ 3.5 Null/empty input safe handling: defaults to 0 score, Safe status.');

  // Test 3.6: Breakdown consistency
  assert.ok(emptyRoomWeapon.breakdown.density_score !== undefined);
  assert.ok(emptyRoomWeapon.breakdown.weapon_score >= 90);
  assert.ok(emptyRoomWeapon.breakdown.people_per_sqm !== undefined);
  console.log('  ✓ 3.6 Detailed breakdown object populated correctly.');

  console.log('\n======================================================');
  console.log('ALL 15 TESTS PASSED SUCCESSFULLY! ZERO REGRESSIONS.');
  console.log('======================================================\n');
}

runTests();

