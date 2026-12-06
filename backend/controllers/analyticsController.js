const mongoose = require('mongoose');
const Reading = require('../models/Reading');
const Alert = require('../models/Alert');
const Zone = require('../models/Zone');

/**
 * Format timestamp into display label based on date range
 */
function formatTimeLabel(dateStr, range) {
  const d = new Date(dateStr);
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const timeStr = `${hours}:${minutes}`;

  if (range === 'today' || range === '24h') {
    return timeStr;
  }

  const month = d.toLocaleString('en-US', { month: 'short' });
  const day = d.getDate();
  return `${month} ${day} ${timeStr}`;
}

/**
 * GET /api/analytics
 * Returns comprehensive, real analytics aggregated from MongoDB Reading and Alert collections.
 */
exports.getAnalytics = async (req, res, next) => {
  try {
    const { range = '7d', startDate, endDate, zone } = req.query;

    const now = new Date();
    let start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    let end = now;

    if (range === 'today') {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      end = now;
    } else if (range === '24h') {
      start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      end = now;
    } else if (range === '7d') {
      start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      end = now;
    } else if (range === '30d') {
      start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      end = now;
    } else if (range === 'all') {
      start = new Date(0);
      end = now;
    }

    if (startDate) {
      const parsedStart = new Date(startDate);
      if (!isNaN(parsedStart.getTime())) start = parsedStart;
    }
    if (endDate) {
      const parsedEnd = new Date(endDate);
      if (!isNaN(parsedEnd.getTime())) end = parsedEnd;
    }

    // 1. Resolve Zone Filter
    let zoneFilter = {};
    let activeZoneDoc = null;
    if (zone && zone !== 'all' && zone !== 'All Venue Zones') {
      if (mongoose.Types.ObjectId.isValid(zone)) {
        activeZoneDoc = await Zone.findById(zone).lean();
        if (activeZoneDoc) zoneFilter = { zone: activeZoneDoc._id };
      } else {
        activeZoneDoc = await Zone.findOne({ name: zone }).lean();
        if (activeZoneDoc) zoneFilter = { zone: activeZoneDoc._id };
      }
    }

    // 2. Fetch all Zones for dropdown filter and location breakdown
    const allZones = await Zone.find().sort({ name: 1 }).lean();

    // 3. Query Readings
    const readingQuery = {
      timestamp: { $gte: start, $lte: end },
      ...zoneFilter,
    };
    const readings = await Reading.find(readingQuery)
      .populate('zone', 'name location')
      .sort({ timestamp: 1 })
      .lean();

    // 4. Query Alerts
    const alertQuery = {
      createdAt: { $gte: start, $lte: end },
      ...zoneFilter,
    };
    const alerts = await Alert.find(alertQuery)
      .populate('zone', 'name location')
      .sort({ createdAt: -1 })
      .lean();

    // 5. Compute KPI Metrics
    const totalReadings = readings.length;
    let totalFootfall = 0;
    let peakDensity = 0;
    let sumDensity = 0;
    let peakRiskScore = 0;
    let sumRiskScore = 0;
    let cameraConnectedCount = 0;
    let cameraDisconnectedCount = 0;
    const disconnectionEvents = [];

    readings.forEach((r) => {
      totalFootfall += (r.count || 0);
      const den = r.density || 0;
      if (den > peakDensity) peakDensity = den;
      sumDensity += den;

      const risk = r.riskScore || 0;
      if (risk > peakRiskScore) peakRiskScore = risk;
      sumRiskScore += risk;

      if (r.cameraStatus === 'connected') {
        cameraConnectedCount++;
      } else if (r.cameraStatus === 'disconnected') {
        cameraDisconnectedCount++;
        disconnectionEvents.push({
          timestamp: r.timestamp,
          zoneName: r.zone?.name || 'Main Zone',
        });
      }
    });

    const avgDensity = totalReadings > 0 ? sumDensity / totalReadings : 0;
    const avgRiskScore = totalReadings > 0 ? sumRiskScore / totalReadings : 0;

    // Standard deviation of density
    let variance = 0;
    if (totalReadings > 1) {
      variance = readings.reduce((acc, r) => acc + Math.pow((r.density || 0) - avgDensity, 2), 0) / (totalReadings - 1);
    }
    const stdDev = Math.sqrt(variance);

    // Weapon incidents from alerts and readings
    const weaponAlertsList = alerts.filter(
      (a) => a.weaponDetected || (a.signals && a.signals.weapon && a.signals.weapon.detected)
    );
    const activeWeaponCount = weaponAlertsList.filter((a) => a.status === 'active').length;
    const dismissedWeaponCount = weaponAlertsList.filter((a) => a.status === 'dismissed').length;
    const resolvedWeaponCount = weaponAlertsList.filter((a) => a.status === 'resolved').length;

    // Uptime percentage
    const uptimePercent = totalReadings > 0
      ? Math.round((cameraConnectedCount / totalReadings) * 1000) / 10
      : 100;

    // 6. Time-series points for Density & Risk Score trend chart
    let timePoints = [];
    const maxChartPoints = 60;

    if (totalReadings > 0) {
      if (totalReadings <= maxChartPoints) {
        timePoints = readings.map((r) => ({
          time: formatTimeLabel(r.timestamp, range),
          timestamp: r.timestamp,
          density: Number((r.density || 0).toFixed(3)),
          riskScore: Number((r.riskScore || 0).toFixed(1)),
          count: r.count || 0,
          isSurge: (r.density || 0) >= 1.0,
          weaponDetected: !!r.weaponDetected,
          cameraStatus: r.cameraStatus || 'connected',
        }));
      } else {
        // Uniform bucket downsampling
        const bucketSize = totalReadings / maxChartPoints;
        for (let i = 0; i < maxChartPoints; i++) {
          const startIndex = Math.floor(i * bucketSize);
          const endIndex = Math.min(Math.floor((i + 1) * bucketSize), totalReadings);
          const slice = readings.slice(startIndex, endIndex);
          if (slice.length === 0) continue;

          const rep = slice[Math.floor(slice.length / 2)];
          const bDensity = slice.reduce((acc, p) => acc + (p.density || 0), 0) / slice.length;
          const bRisk = Math.max(...slice.map((p) => p.riskScore || 0));
          const bCount = Math.round(slice.reduce((acc, p) => acc + (p.count || 0), 0) / slice.length);
          const hasSurge = slice.some((p) => (p.density || 0) >= 1.0);
          const hasWeapon = slice.some((p) => p.weaponDetected);

          timePoints.push({
            time: formatTimeLabel(rep.timestamp, range),
            timestamp: rep.timestamp,
            density: Number(bDensity.toFixed(3)),
            riskScore: Number(bRisk.toFixed(1)),
            count: bCount,
            isSurge: hasSurge,
            weaponDetected: hasWeapon,
            cameraStatus: rep.cameraStatus || 'connected',
          });
        }
      }
    }

    // Peak timestamp label
    let peakTimestampLabel = '';
    if (totalReadings > 0) {
      const peakReading = readings.reduce((max, r) => ((r.density || 0) > (max.density || 0) ? r : max), readings[0]);
      if (peakReading && peakReading.timestamp) {
        peakTimestampLabel = formatTimeLabel(peakReading.timestamp, range);
      }
    }

    // 7. Group Incidents by Location (Zone)
    const locationMap = new Map();
    allZones.forEach((z) => {
      locationMap.set(String(z._id), {
        id: String(z._id),
        name: z.name,
        totalIncidents: 0,
        breakdown: { low: 0, med: 0, high: 0, critical: 0 },
        percentages: { low: 0, med: 0, high: 0, critical: 0 },
      });
    });

    alerts.forEach((alert) => {
      const zId = alert.zone?._id ? String(alert.zone._id) : (alert.zone ? String(alert.zone) : null);
      let loc = zId ? locationMap.get(zId) : null;
      if (!loc) {
        const zoneName = alert.zone?.name || 'Monitored Zone';
        loc = {
          id: zId || 'unknown',
          name: zoneName,
          totalIncidents: 0,
          breakdown: { low: 0, med: 0, high: 0, critical: 0 },
          percentages: { low: 0, med: 0, high: 0, critical: 0 },
        };
        locationMap.set(loc.id, loc);
      }

      loc.totalIncidents++;
      const sev = alert.severity || 'Warning';
      if (sev === 'Critical') {
        loc.breakdown.critical++;
      } else if (sev === 'Dangerous' || sev === 'High Risk') {
        loc.breakdown.high++;
      } else if (sev === 'Crowded') {
        loc.breakdown.med++;
      } else {
        loc.breakdown.low++;
      }
    });

    const locationIncidents = Array.from(locationMap.values()).map((loc) => {
      const total = loc.totalIncidents;
      if (total > 0) {
        loc.percentages = {
          low: Math.round((loc.breakdown.low / total) * 100),
          med: Math.round((loc.breakdown.med / total) * 100),
          high: Math.round((loc.breakdown.high / total) * 100),
          critical: Math.round((loc.breakdown.critical / total) * 100),
        };
      }
      return loc;
    });

    // Find highest frequency zone
    let highFrequencyZone = { name: allZones[0]?.name || 'Monitored Zone', total: 0 };
    locationIncidents.forEach((loc) => {
      if (loc.totalIncidents > highFrequencyZone.total) {
        highFrequencyZone = { name: loc.name, total: loc.totalIncidents };
      }
    });

    // 8. Incident Distribution by Threat Type
    let weaponThreatCount = 0;
    let overcrowdingCount = 0;
    let fightCount = 0;

    alerts.forEach((a) => {
      const isWeapon = a.weaponDetected || (a.signals && a.signals.weapon && a.signals.weapon.detected);
      const isFight = !!(a.signals && a.signals.fight && a.signals.fight.detected);
      const isCrowd = a.severity === 'Critical' || a.severity === 'Dangerous' || a.severity === 'Crowded' || (a.density || 0) >= 1.0;

      if (isWeapon) weaponThreatCount++;
      if (isFight) fightCount++;
      if (isCrowd && !isWeapon) overcrowdingCount++;
    });

    // 9. 7-Day x 24-Hour Matrix Heatmap from actual readings
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const heatmapMatrix = days.map((day) => ({
      day,
      hours: Array.from({ length: 24 }, (_, h) => ({
        hour: h,
        hourLabel: `${String(h).padStart(2, '0')}:00`,
        density: 0,
        incidentCount: 0,
        samples: 0,
      })),
    }));

    readings.forEach((r) => {
      if (!r.timestamp) return;
      const d = new Date(r.timestamp);
      const dayIdx = (d.getDay() + 6) % 7; // 0 = Mon, 6 = Sun
      const hour = d.getHours();
      if (heatmapMatrix[dayIdx] && heatmapMatrix[dayIdx].hours[hour]) {
        const cell = heatmapMatrix[dayIdx].hours[hour];
        cell.density += (r.density || 0);
        cell.samples++;
      }
    });

    // Incorporate alert counts into heatmap cells
    alerts.forEach((a) => {
      if (!a.createdAt) return;
      const d = new Date(a.createdAt);
      const dayIdx = (d.getDay() + 6) % 7;
      const hour = d.getHours();
      if (heatmapMatrix[dayIdx] && heatmapMatrix[dayIdx].hours[hour]) {
        heatmapMatrix[dayIdx].hours[hour].incidentCount++;
      }
    });

    // Finalize cell averages
    heatmapMatrix.forEach((row) => {
      row.hours.forEach((cell) => {
        if (cell.samples > 0) {
          cell.density = Number((cell.density / cell.samples).toFixed(3));
        }
      });
    });

    // Return complete payload
    res.json({
      success: true,
      data: {
        filter: {
          range,
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          zone: activeZoneDoc ? activeZoneDoc.name : 'All Venue Zones',
        },
        kpis: {
          totalFootfall,
          totalReadings,
          peakDensity: Number(peakDensity.toFixed(3)),
          avgDensity: Number(avgDensity.toFixed(3)),
          peakRiskScore: Number(peakRiskScore.toFixed(1)),
          avgRiskScore: Number(avgRiskScore.toFixed(1)),
          weaponIncidents: weaponAlertsList.length,
          activeWeaponCount,
          dismissedWeaponCount,
          resolvedWeaponCount,
          uptimePercent,
          totalAlerts: alerts.length,
        },
        densityTrend: {
          dateLabel: range === 'all'
            ? 'All Historical Telemetry'
            : `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`,
          safetyThreshold: 1.0,
          timePoints,
          summaryStats: {
            stdDev: `±${stdDev.toFixed(2)} pers/m²`,
            peakMax: `${peakDensity.toFixed(2)} pers/m²${peakTimestampLabel ? ` (${peakTimestampLabel})` : ''}`,
            avgDensity: `${avgDensity.toFixed(2)} pers/m²`,
            aggregation: totalReadings > maxChartPoints
              ? `Sampled from ${totalReadings.toLocaleString()} telemetry points`
              : `${totalReadings} telemetry readings recorded`,
          },
        },
        locationIncidents,
        highFrequencyZone,
        incidentDistribution: {
          weapon: weaponThreatCount,
          overcrowding: overcrowdingCount,
          fight: fightCount,
          total: alerts.length,
        },
        cameraStats: {
          uptimePercent,
          connectedCount: cameraConnectedCount,
          disconnectedCount: cameraDisconnectedCount,
          disconnectionEvents: disconnectionEvents.slice(-10),
        },
        heatmapMatrix,
        zones: allZones.map((z) => ({ _id: z._id, name: z.name, location: z.location })),
      },
    });
  } catch (err) {
    next(err);
  }
};
