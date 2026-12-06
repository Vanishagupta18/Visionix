const Zone = require('../models/Zone');
const Reading = require('../models/Reading');
const Alert = require('../models/Alert');
const { evaluateRisk } = require('../services/riskEngine');

const DISMISS_COOLDOWN_MS = 2 * 60 * 1000;

/**
 * POST /api/ingest/reading
 * Ingests live telemetry from AI service, calculates authoritative unified risk,
 * updates MongoDB models, manages active alerts, and broadcasts via Socket.IO.
 */
exports.ingestReading = async (req, res, next) => {
  try {
    const {
      zoneName,
      count,
      status,
      timestamp,
      density,
      countSource,
      crowdMode,
      weaponDetected,
      snapshotUrl,
      signals,
      objectDetections,
      cameraStatus,
      inferenceMs,
    } = req.body;

    if (!zoneName || count === undefined) {
      return res.status(400).json({ success: false, message: 'zoneName and count are required' });
    }

    const when = timestamp ? new Date(timestamp) : new Date();

    // 1. Fetch or initialize zone
    let zone = await Zone.findOne({ name: zoneName });
    if (!zone) {
      zone = new Zone({ name: zoneName, zoneAreaSqm: 60.0 });
    }

    // 2. Authoritative Unified Risk Engine Calculation
    const riskResult = evaluateRisk({
      count,
      density,
      zoneAreaSqm: zone.zoneAreaSqm || 60.0,
      weaponDetected,
      snapshotUrl,
      signals,
      objectDetections,
    });

    // 3. Update Zone document
    zone.currentCount = count;
    zone.currentStatus = riskResult.status;
    zone.density = riskResult.density;
    zone.riskScore = riskResult.score;
    zone.riskLabel = riskResult.label;
    zone.weaponDetected = riskResult.weaponDetected;
    zone.signals = riskResult.signals;
    if (countSource) zone.countSource = countSource;
    if (crowdMode) zone.crowdMode = crowdMode;
    if (cameraStatus) zone.cameraStatus = cameraStatus;
    zone.lastUpdated = when;
    await zone.save();

    // 4. Create Reading historical entry
    const reading = await Reading.create({
      zone: zone._id,
      count,
      status: riskResult.status,
      density: riskResult.density,
      riskScore: riskResult.score,
      riskLabel: riskResult.label,
      weaponDetected: riskResult.weaponDetected,
      signals: riskResult.signals,
      countSource: countSource || zone.countSource,
      crowdMode: crowdMode || zone.crowdMode,
      cameraStatus: cameraStatus || zone.cameraStatus,
      inferenceMs,
      timestamp: when,
    });

    // 5. Evaluate alert state
    const io = req.app.get('io');
    const elevated =
      riskResult.label === 'Warning' ||
      riskResult.label === 'High Risk' ||
      riskResult.label === 'Critical' ||
      riskResult.weaponDetected;

    const severity = riskResult.label;

    const activeSignals = Object.fromEntries(
      Object.entries(riskResult.signals || {}).filter(([, v]) => v && v.detected)
    );
    const activeNames = Object.keys(activeSignals).map((k) => k.toUpperCase());
    const suffix = activeNames.length ? ` - ${activeNames.join(', ')} DETECTED` : '';

    const liveFields = {
      count,
      severity,
      riskScore: riskResult.score,
      density: riskResult.density,
      countSource: countSource || zone.countSource,
      crowdMode: crowdMode || zone.crowdMode,
      weaponDetected: riskResult.weaponDetected,
      ...(snapshotUrl ? { snapshotUrl } : {}),
      signals: activeSignals,
      reading: reading._id,
    };

    if (elevated) {
      const open = await Alert.findOne({ zone: zone._id, status: 'active' });

      if (open) {
        const existingSnapshotUrl = open.snapshotUrl;
        Object.assign(open, liveFields);
        if (existingSnapshotUrl) {
          open.snapshotUrl = existingSnapshotUrl;
        }
        open.signals = activeSignals;
        open.weaponDetected = Boolean(activeSignals.weapon?.detected);
        open.updatedAt = new Date();
        open.markModified('signals');
        const names = Object.keys(open.signals).map((k) => k.toUpperCase());
        open.message = `${zone.name} is ${severity} (${count} people)${names.length ? ` - ${names.join(', ')} DETECTED` : ''}`;
        await open.save();

        if (io) {
          io.emit('alert-updated', open);
          io.emit('alert:update', open);
        }
      } else {
        const recentlyDismissed = await Alert.findOne({
          zone: zone._id,
          status: 'dismissed',
          dismissedAt: { $gte: new Date(Date.now() - DISMISS_COOLDOWN_MS) },
        });

        // Allow genuine new weapon detections to trigger even if a prior non-weapon alert was dismissed.
        // If a weapon alert was itself dismissed, respect the cooldown to prevent repeated alert spam.
        const isWeaponThreat = Boolean(riskResult.weaponDetected);
        const shouldCreate = !recentlyDismissed || (isWeaponThreat && !recentlyDismissed.weaponDetected);

        if (shouldCreate) {
          const alert = await Alert.create({
            zone: zone._id,
            ...liveFields,
            message: `${zone.name} is ${severity} (${count} people)${suffix}`,
          });

          if (io) {
            io.emit('new-alert', alert);
            io.emit('alert:new', alert);
          }
        }
      }
    } else {
      const result = await Alert.updateMany(
        { zone: zone._id, status: 'active' },
        { status: 'resolved', resolvedAt: new Date() }
      );
      if (io && result.modifiedCount > 0) {
        io.emit('alert-resolved', { zone: zone._id });
        io.emit('alert:resolved', { zone: zone._id });
      }
    }

    // 6. Broadcast real-time unified reading & risk update via Socket.IO
    if (io) {
      const livePayload = {
        zoneId: zone._id,
        zoneName: zone.name,
        count,
        status: riskResult.status,
        density: riskResult.density,
        riskScore: riskResult.score,
        riskLabel: riskResult.label,
        countSource: zone.countSource,
        crowdMode: zone.crowdMode,
        cameraStatus: zone.cameraStatus,
        weaponDetected: riskResult.weaponDetected,
        signals: riskResult.signals,
        breakdown: riskResult.breakdown,
        summary: riskResult.summary,
        lastUpdated: when.toISOString(),
      };

      io.emit('reading:update', livePayload);
      io.emit('risk:update', livePayload);
    }

    res.status(201).json({
      success: true,
      data: reading,
      risk: {
        score: riskResult.score,
        label: riskResult.label,
        status: riskResult.status,
        density: riskResult.density,
        weaponDetected: riskResult.weaponDetected,
        breakdown: riskResult.breakdown,
      },
    });
  } catch (err) {
    next(err);
  }
};
