import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useParams } from "react-router-dom";
import DashboardLayout from "../components/layout/DashboardLayout";
import AlertHeader from "../components/alerts/AlertHeader";
import IncidentSummary from "../components/alerts/IncidentSummary";
import EvidenceFeed from "../components/alerts/EvidenceFeed";
import ModelConfidencePanel from "../components/alerts/ModelConfidencePanel";
import AlertInformation from "../components/alerts/AlertInformation";
import IncidentSnapshotGallery from "../components/alerts/IncidentSnapshotGallery";
import EventTimeline from "../components/alerts/EventTimeline";
import { incidentDetailData as defaultData } from "../components/alerts/alertsData";
import { buildIncidentData } from "../components/alerts/buildIncidentData";
import alertService from "../services/alertService";
import cameraService from "../services/cameraService";
import { useSocket } from "../context/SocketContext";

const AI_STATUS_POLL_MS = 1500;
const ALERT_POLL_MS = 3000;
const WEAPON_HOLD_DURATION_MS = 90000; // 90 seconds active retention
const SNAPSHOTS_STORAGE_KEY = "visionix_incident_snapshots";
const DISMISSED_SNAPSHOTS_KEY = "visionix_dismissed_snapshot_ids";
const AUDIT_STORAGE_KEY = "visionix_audit_events";

function resolveSnapshotUrl(url) {
  return cameraService.getSavedSnapshotUrl(url);
}

function persistSnapshotsSafe(list) {
  let candidate = list.slice(0, 50);
  while (candidate.length >= 0) {
    try {
      localStorage.setItem(SNAPSHOTS_STORAGE_KEY, JSON.stringify(candidate));
      return candidate;
    } catch (err) {
      if (candidate.length <= 1) {
        console.warn("Storage full, unable to persist snapshots:", err);
        return candidate;
      }
      candidate = candidate.slice(0, candidate.length - 1);
    }
  }
  return candidate;
}

// Safe local storage loader
function loadStorage(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export default function Alerts() {
  const [activeNav, setActiveNav] = useState("Alerts");
  const [liveAlert, setLiveAlert] = useState(null);
  const [aiStatus, setAiStatus] = useState(null);

  // Weapon detection 90-second dynamic incident window state
  const [lastWeaponTime, setLastWeaponTime] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [isDismissed, setIsDismissed] = useState(false);
  const [incidentStatus, setIncidentStatus] = useState("CRITICAL THREAT");
  const [activeWeaponInfo, setActiveWeaponInfo] = useState(null);

  // Snapshot gallery state
  const [snapshots, setSnapshots] = useState(() => {
    const saved = loadStorage(SNAPSHOTS_STORAGE_KEY, []);
    if (!Array.isArray(saved)) return [];
    return saved.map((s) =>
      s?.imageData ? { ...s, imageData: resolveSnapshotUrl(s.imageData) || s.imageData } : s
    );
  });

  // Audit timeline state
  const [auditEvents, setAuditEvents] = useState(() => loadStorage(AUDIT_STORAGE_KEY, []));

  const { id } = useParams();
  const { latestAlert } = useSocket();

  // ── 1-second interval ticker for reactive 90s countdown and auto-hide ──
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // ── Poll AI status (YOLO weapon detection, person count, CSRNet) ──
  useEffect(() => {
    let alive = true;
    const loadAI = async () => {
      try {
        const json = await cameraService.getMonitoringStatus();
        if (alive) {
          setAiStatus(json && json.aiServiceReachable === false ? null : json);
        }
      } catch {
        if (alive) setAiStatus(null);
      }
    };
    loadAI();
    const t = setInterval(loadAI, AI_STATUS_POLL_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  // ── Derived Live Status ──
  const r = aiStatus?.latestResult;
  const live = !!aiStatus && r?.cameraStatus === "connected";
  const objDets = useMemo(() => r?.objectDetections || [], [r?.objectDetections]);
  const hasWeaponInFrame = objDets.length > 0;
  const csrOn = r?.crowdMode === "CSRNET";
  const dens = Number(r?.density?.peoplePerSquareMeter ?? 0).toFixed(2);
  const isOvercrowded = csrOn || Number(dens) >= 1.0;

  // ── Poll backend alerts for MongoDB persistence ──
  const loadAlerts = useCallback(async () => {
    try {
      let a = null;
      if (id) {
        const res = await alertService.getAlert(id);
        a = res.data;
      } else {
        const active = await alertService.getAlerts("active");
        a = active.data?.[0] || null;
      }
      setLiveAlert(a);
    } catch {
      setLiveAlert(null);
    }
  }, [id]);

  useEffect(() => {
    loadAlerts();
    const t = setInterval(loadAlerts, ALERT_POLL_MS);
    return () => clearInterval(t);
  }, [loadAlerts]);

  // ── Calculate 90-second dynamic banner visibility ──
  const timeSinceLastDetection = lastWeaponTime ? now - lastWeaponTime : Infinity;
  const isWithin90s = timeSinceLastDetection < WEAPON_HOLD_DURATION_MS;
  const isWeaponIncidentActive = isWithin90s && !isDismissed;

  const activeAlertId = liveAlert?._id || liveAlert?.id || null;
  const displayIncidentId = activeAlertId
    ? `#INC-${String(activeAlertId).slice(-6).toUpperCase()}`
    : lastWeaponTime
    ? `#WPN-${String(lastWeaponTime).slice(-6)}`
    : "#INC-8942";

  // ── Audit Log Event Appender Helper ──
  const addAuditEvent = useCallback((eventData) => {
    setAuditEvents((prev) => {
      const newEvent = {
        id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        rawTimestamp: Date.now(),
        timestamp: new Date().toISOString(),
        cameraId: r?.cameraId || "cam-01",
        zone: r?.zoneName || "Zone 1 - Main Entrance",
        ...eventData,
      };

      // Prevent duplicate identical event within 4 seconds
      if (
        prev.length > 0 &&
        prev[0].title === newEvent.title &&
        Date.now() - (prev[0].rawTimestamp || 0) < 4000
      ) {
        return prev;
      }

      const updated = [newEvent, ...prev].slice(0, 100);
      try {
        localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(updated));
      } catch (err) {
        console.warn("Audit log save error:", err);
      }
      return updated;
    });
  }, [r?.cameraId, r?.zoneName]);

  // ── Snapshot Capture Engine ──
  const lastCaptureTimeRef = useRef({});

  const captureIncidentSnapshot = useCallback(
    async ({
      threatType = "Weapon",
      weaponClass = null,
      confidence = null,
      incidentId = null,
    }) => {
      const currentTime = Date.now();
      const lastTime = lastCaptureTimeRef.current[threatType] || 0;
      // 8-second debounce per threat type to capture distinct evidentiary frames without flooding
      if (currentTime - lastTime < 8000) return;
      lastCaptureTimeRef.current[threatType] = currentTime;

      const camId = r?.cameraId || "cam-01";
      const currentZone = r?.zoneName || "Zone 1 - Main Entrance";
      const incId =
        incidentId ||
        (activeAlertId
          ? `#INC-${String(activeAlertId).slice(-6).toUpperCase()}`
          : `#THREAT-${String(currentTime).slice(-6)}`);

      try {
        let dataUrl =
          threatType === "Weapon" && r?.snapshotUrl
            ? resolveSnapshotUrl(r.snapshotUrl)
            : null;

        // 1. Fetch exact frame directly from live AI service memory
        if (!dataUrl) {
          try {
            const res = await fetch(cameraService.getLiveSnapshotUrl(), {
              cache: "no-store",
              credentials: "include",
            });
            if (res.ok) {
              const blob = await res.blob();
              dataUrl = await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result);
                reader.readAsDataURL(blob);
              });
            }
          } catch (fetchErr) {
            // If fetch fails, fall back to canvas extraction below
          }
        }

        // 2. Fallback to DOM canvas snapshot from active camera stream
        if (!dataUrl) {
          const imgEl =
            document.querySelector('img[src*="/stream/live"]') ||
            document.querySelector('img[alt="CCTV Evidence Feed"]');
          if (imgEl && (imgEl.naturalWidth || imgEl.clientWidth)) {
            const canvas = document.createElement("canvas");
            canvas.width = imgEl.naturalWidth || 640;
            canvas.height = imgEl.naturalHeight || 360;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(imgEl, 0, 0, canvas.width, canvas.height);
            dataUrl = canvas.toDataURL("image/jpeg", 0.85);
          }
        }

        if (dataUrl) {
          const newSnapshot = {
            id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            incidentId: incId,
            cameraId: camId,
            zone: currentZone,
            threatType,
            weaponClass,
            confidence,
            timestamp: new Date().toISOString(),
            imageData: dataUrl,
          };

          setSnapshots((prev) => {
            if (prev.some((s) => s.imageData === dataUrl)) {
              return prev;
            }
            const updated = [newSnapshot, ...prev].slice(0, 50);
            persistSnapshotsSafe(updated);
            return updated;
          });
        }
      } catch (err) {
        console.warn("Snapshot capture failed:", err);
      }
    },
    [r?.cameraId, r?.zoneName, r?.snapshotUrl, activeAlertId]
  );

  // ── Merge Backend / MongoDB Alert Snapshots ──
  const mergeBackendSnapshots = useCallback(
    (alertItems = []) => {
      const dismissed = new Set(loadStorage(DISMISSED_SNAPSHOTS_KEY, []));
      const incoming = alertItems
        .filter((al) => al?._id && al?.snapshotUrl)
        .map((al) => {
          const imageData = resolveSnapshotUrl(al.snapshotUrl);
          if (!imageData) return null;
          const isWeapon = al.weaponDetected || Boolean(al.signals?.weapon?.detected);
          const dets = al.signals?.weapon?.detections || [];
          const classes = dets.length
            ? [...new Set(dets.map((d) => d.className || "Weapon"))].join(", ")
            : isWeapon
            ? "Weapon"
            : null;
          const confRaw = al.signals?.weapon?.confidence;
          const confidence =
            confRaw !== undefined && confRaw !== null
              ? Math.round(Number(confRaw) * 1000) / 10
              : null;
          return {
            id: `alert_${al._id}`,
            incidentId: `#INC-${String(al._id).slice(-6).toUpperCase()}`,
            cameraId: al.zone?.name || r?.cameraId || "cam-01",
            zone: al.zone?.name || "Zone 1 - Main Entrance",
            threatType: isWeapon ? "Weapon" : "Overcrowding",
            weaponClass: classes,
            confidence,
            timestamp: al.createdAt,
            imageData,
            fromBackend: true,
          };
        })
        .filter((s) => s && !dismissed.has(s.id));

      if (incoming.length === 0) return;

      setSnapshots((prev) => {
        const existingIds = new Set(prev.map((s) => s.id));
        const incomingUrls = new Set(incoming.map((s) => s.imageData));
        const filteredPrev = prev.filter(
          (s) => s.fromBackend || !incomingUrls.has(s.imageData)
        );
        const toAdd = incoming.filter((s) => !existingIds.has(s.id));
        if (toAdd.length === 0 && filteredPrev.length === prev.length) return prev;

        const combined = [...toAdd, ...filteredPrev]
          .sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0))
          .slice(0, 50);
        persistSnapshotsSafe(combined);
        return combined;
      });
    },
    [r?.cameraId]
  );

  useEffect(() => {
    if (liveAlert?.snapshotUrl) {
      mergeBackendSnapshots([liveAlert]);
    }
  }, [liveAlert, mergeBackendSnapshots]);

  // ── Delete Snapshot Handler ──
  const handleDeleteSnapshot = useCallback((snapshotId) => {
    if (String(snapshotId).startsWith("alert_")) {
      try {
        const dismissed = loadStorage(DISMISSED_SNAPSHOTS_KEY, []);
        if (!dismissed.includes(snapshotId)) {
          localStorage.setItem(
            DISMISSED_SNAPSHOTS_KEY,
            JSON.stringify([snapshotId, ...dismissed].slice(0, 200))
          );
        }
      } catch {}
    }
    setSnapshots((prev) => {
      const updated = prev.filter((s) => s.id !== snapshotId);
      persistSnapshotsSafe(updated);
      return updated;
    });
  }, []);

  // ── Dynamic Weapon Detection Tracking ──
  useEffect(() => {
    if (hasWeaponInFrame) {
      const maxConf =
        Math.round(Math.max(...objDets.map((d) => Number(d.confidence) || 0)) * 1000) / 10;
      const classes = [...new Set(objDets.map((d) => d.className || "Weapon"))].join(", ");
      const detectionTime = Date.now();

      setLastWeaponTime(detectionTime);
      setIsDismissed(false);
      setActiveWeaponInfo({
        classes,
        confidence: maxConf,
        count: objDets.length,
        timestamp: detectionTime,
      });

      setIncidentStatus((prev) => (prev === "ACKNOWLEDGED" ? prev : "CRITICAL THREAT"));

      // Capture incident snapshot of the weapon
      captureIncidentSnapshot({
        threatType: "Weapon",
        weaponClass: classes,
        confidence: maxConf,
        incidentId: displayIncidentId,
      });
    }
  }, [hasWeaponInFrame, objDets, captureIncidentSnapshot, displayIncidentId]);

  // ── Overcrowding Event & Snapshot Tracking ──
  const prevCrowdStateRef = useRef(false);
  useEffect(() => {
    if (isOvercrowded !== prevCrowdStateRef.current) {
      if (isOvercrowded) {
        addAuditEvent({
          title: "Overcrowding Detected",
          description: `Crowd surge detected: ${dens} persons/m² in ${r?.zoneName || "Zone 1"}. CSRNet density mode activated.`,
          category: "OVERCROWDING",
          type: "critical",
        });

        captureIncidentSnapshot({
          threatType: "Overcrowding",
          weaponClass: null,
          confidence: null,
          incidentId: displayIncidentId,
        });
      } else if (prevCrowdStateRef.current) {
        addAuditEvent({
          title: "Overcrowding Resolved",
          description: `Crowd density normalized (${dens} persons/m²). Standard YOLO monitoring resumed.`,
          category: "RESOLVED",
          type: "success",
        });
      }
      prevCrowdStateRef.current = isOvercrowded;
    }
  }, [isOvercrowded, dens, r?.zoneName, addAuditEvent, captureIncidentSnapshot, displayIncidentId]);

  // ── Weapon Detected Audit Log (Debounced to once every 12 seconds per detection burst) ──
  const lastWeaponLogTimeRef = useRef(0);
  useEffect(() => {
    if (hasWeaponInFrame) {
      const currentTime = Date.now();
      if (currentTime - lastWeaponLogTimeRef.current > 12000) {
        lastWeaponLogTimeRef.current = currentTime;
        const maxConf =
          Math.round(Math.max(...objDets.map((d) => Number(d.confidence) || 0)) * 1000) / 10;
        const classes = [...new Set(objDets.map((d) => d.className || "Weapon"))].join(", ");

        addAuditEvent({
          title: `Weapon Detected (${classes})`,
          description: `YOLO identified ${classes} with ${maxConf}% confidence in ${r?.zoneName || "Zone 1"}.`,
          category: "WEAPON",
          type: "critical",
          isTrigger: true,
        });
      }
    }
  }, [hasWeaponInFrame, objDets, r?.zoneName, addAuditEvent]);

  // ── Camera Connected / Disconnected State Transitions ──
  const prevCameraConnectedRef = useRef(null);
  useEffect(() => {
    if (aiStatus) {
      const isConnected = r?.cameraStatus === "connected";
      if (prevCameraConnectedRef.current !== null && prevCameraConnectedRef.current !== isConnected) {
        if (isConnected) {
          addAuditEvent({
            title: "Camera Connected",
            description: `Optical stream established on ${r?.cameraId || "cam-01"} (${r?.zoneName || "Zone 1"}).`,
            category: "CAMERA",
            type: "success",
          });
        } else {
          addAuditEvent({
            title: "Camera Disconnected",
            description: `Optical stream disconnected or paused on ${r?.cameraId || "cam-01"}.`,
            category: "CAMERA",
            type: "warning",
          });
        }
      }
      prevCameraConnectedRef.current = isConnected;
    }
  }, [aiStatus, r?.cameraStatus, r?.cameraId, r?.zoneName, addAuditEvent]);

  // ── Future Fight Detection Generic Integration Handler ──
  const handleGenericFightEvent = useCallback(
    ({ confidence = null, zoneName = null, cameraId = null }) => {
      const z = zoneName || r?.zoneName || "Zone 1 - Main Entrance";
      const c = cameraId || r?.cameraId || "cam-01";
      addAuditEvent({
        title: "Fight / Violence Detected",
        description: `Physical altercation pattern detected in ${z}. Security alert flagged.`,
        category: "FIGHT",
        type: "critical",
        zone: z,
        cameraId: c,
        isTrigger: true,
      });

      captureIncidentSnapshot({
        threatType: "Fight",
        weaponClass: "Physical Violence",
        confidence,
      });
    },
    [r?.zoneName, r?.cameraId, addAuditEvent, captureIncidentSnapshot]
  );

  // Check if future fight signal arrives from backend or liveResult
  useEffect(() => {
    if (r?.fightDetected || liveAlert?.signals?.fight?.detected) {
      handleGenericFightEvent({
        confidence: liveAlert?.signals?.fight?.confidence ? Math.round(Number(liveAlert.signals.fight.confidence) * 100) : null,
      });
    }
  }, [r?.fightDetected, liveAlert?.signals?.fight, handleGenericFightEvent]);

  // ── Live Socket.IO Alerts Synchronization ──
  useEffect(() => {
    if (latestAlert?._id) {
      const isWeapon = latestAlert.weaponDetected || Boolean(latestAlert.signals?.weapon?.detected);
      addAuditEvent({
        id: `sock_${latestAlert._id}_${Date.now()}`,
        title: isWeapon ? "Weapon Detected (Live Socket)" : "Crowd Alert (Live Socket)",
        description:
          latestAlert.message || `${latestAlert.zone?.name || "Zone"} is ${latestAlert.severity}`,
        category: isWeapon ? "WEAPON" : "OVERCROWDING",
        type: "critical",
        zone: latestAlert.zone?.name || "Zone 1",
        cameraId: "cam-01",
      });
      if (latestAlert.snapshotUrl) {
        mergeBackendSnapshots([latestAlert]);
      }
    }
  }, [latestAlert, addAuditEvent, mergeBackendSnapshots]);

  // ── Initial 24-Hour Backend Historical Alerts Sync ──
  useEffect(() => {
    let cancelled = false;
    const loadHistoricalAuditEvents = async () => {
      try {
        const res = await alertService.getAlerts();
        const alertList = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        if (!cancelled && alertList.length > 0) {
          mergeBackendSnapshots(alertList);
        }
        const cutoff = Date.now() - 24 * 60 * 60 * 1000;

        const historical = [];
        alertList.forEach((al) => {
          const createdAt = new Date(al.createdAt).getTime();
          if (createdAt >= cutoff) {
            const isWeapon = al.weaponDetected || Boolean(al.signals?.weapon?.detected);
            historical.push({
              id: `hist_${al._id}_created`,
              rawTimestamp: createdAt,
              timestamp: al.createdAt,
              title: isWeapon
                ? "Weapon Threat Flagged"
                : al.severity === "Critical"
                ? "Critical Overcrowding Alert"
                : "Incident Alert Registered",
              description: al.message || `${al.zone?.name || "Zone"} elevated to ${al.severity}`,
              category: isWeapon ? "WEAPON" : "OVERCROWDING",
              type: "critical",
              zone: al.zone?.name || "Zone 1",
              cameraId: "cam-01",
            });

            if (al.acknowledged && al.acknowledgedAt) {
              const ackTime = new Date(al.acknowledgedAt).getTime();
              if (ackTime >= cutoff) {
                historical.push({
                  id: `hist_${al._id}_ack`,
                  rawTimestamp: ackTime,
                  timestamp: al.acknowledgedAt,
                  title: "Incident Acknowledged",
                  description: `Operator acknowledged incident in ${al.zone?.name || "Zone 1"}.`,
                  category: "OPERATOR",
                  type: "info",
                  zone: al.zone?.name || "Zone 1",
                  cameraId: "cam-01",
                });
              }
            }

            if (al.status === "dismissed" && al.dismissedAt) {
              const dismTime = new Date(al.dismissedAt).getTime();
              if (dismTime >= cutoff) {
                historical.push({
                  id: `hist_${al._id}_dism`,
                  rawTimestamp: dismTime,
                  timestamp: al.dismissedAt,
                  title: "Incident Dismissed",
                  description: `Incident in ${al.zone?.name || "Zone 1"} marked as false positive.`,
                  category: "OPERATOR",
                  type: "neutral",
                  zone: al.zone?.name || "Zone 1",
                  cameraId: "cam-01",
                });
              }
            }

            if (al.status === "resolved" && al.resolvedAt) {
              const resTime = new Date(al.resolvedAt).getTime();
              if (resTime >= cutoff) {
                historical.push({
                  id: `hist_${al._id}_res`,
                  rawTimestamp: resTime,
                  timestamp: al.resolvedAt,
                  title: "Incident Resolved",
                  description: `Threat in ${al.zone?.name || "Zone 1"} resolved. Nominal parameters restored.`,
                  category: "RESOLVED",
                  type: "success",
                  zone: al.zone?.name || "Zone 1",
                  cameraId: "cam-01",
                });
              }
            }
          }
        });

        if (!cancelled && historical.length > 0) {
          setAuditEvents((prev) => {
            const existingIds = new Set(prev.map((e) => e.id));
            const newEntries = historical.filter((h) => !existingIds.has(h.id));
            const combined = [...prev, ...newEntries];
            combined.sort((a, b) => (b.rawTimestamp || 0) - (a.rawTimestamp || 0));
            return combined.slice(0, 100);
          });
        }
      } catch (err) {
        console.warn("Failed to load historical audit events:", err);
      }
    };

    loadHistoricalAuditEvents();
    return () => {
      cancelled = true;
    };
  }, [mergeBackendSnapshots]);

  // ── Actions: Dismiss as False Positive ──
  const handleDismiss = async () => {
    setIsDismissed(true);
    setIncidentStatus("DISMISSED / FALSE POSITIVE");

    addAuditEvent({
      title: "Incident Dismissed",
      description: `Operator marked incident ${displayIncidentId} as false positive. Banner dismissed.`,
      category: "OPERATOR",
      type: "neutral",
    });

    if (activeAlertId) {
      try {
        await alertService.dismiss(activeAlertId);
        await loadAlerts();
      } catch (err) {
        console.warn("Backend dismiss failed:", err);
      }
    }
  };

  // ── Actions: Acknowledge Incident ──
  const handleAcknowledge = async () => {
    setIncidentStatus("ACKNOWLEDGED");

    addAuditEvent({
      title: "Incident Acknowledged",
      description: `Operator acknowledged incident ${displayIncidentId}. Status set to ACKNOWLEDGED.`,
      category: "OPERATOR",
      type: "info",
    });

    if (activeAlertId) {
      try {
        await alertService.acknowledge(activeAlertId);
        await loadAlerts();
      } catch (err) {
        console.warn("Backend acknowledge failed:", err);
      }
    }
  };

  // ── Actions: Notify Field Security & Dispatch ──
  const handleNotifyDispatch = async () => {
    if (!activeAlertId) {
      window.alert(
        "Dispatch Service Status:\nNo registered alert ID found in backend storage to dispatch."
      );
      return;
    }

    try {
      const res = await alertService.notifyDispatch(activeAlertId);
      window.alert(`Dispatch Success: ${res?.message || "Field security units alerted."}`);
    } catch (err) {
      const errMsg =
        err?.response?.data?.message ||
        (err?.response?.status === 404
          ? "No field security dispatch gateway or webhook is implemented on the backend server (HTTP 404)."
          : err.message || "Failed to trigger dispatch");
      window.alert(`Dispatch Integration Result:\n${errMsg}`);
    }
  };

  const isLive = !!liveAlert;
  const data = isLive ? buildIncidentData(liveAlert) : defaultData;

  // Derive active threat information for AlertInformation panel
  const activeThreatType = isWeaponIncidentActive
    ? "Weapon"
    : isOvercrowded
    ? "Overcrowding"
    : null;

  const activeWeaponClass = isWeaponIncidentActive ? activeWeaponInfo?.classes : null;
  const activeConfidence = isWeaponIncidentActive ? activeWeaponInfo?.confidence : null;

  return (
    <DashboardLayout activeNav={activeNav} onNavSelect={setActiveNav}>
      <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
        {/* ── Top Header: Connection Status Badge (No Blue Back Button) ── */}
        <AlertHeader live={live} />

        {/* ── Live Monitoring Sections at the Top ── */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(12, 1fr)",
            gap: 18,
            alignItems: "start",
          }}
        >
          {/* Left Column (7 cols): Live Evidence Feed, Alert Information & Snapshot Gallery */}
          <div
            style={{
              gridColumn: "span 7",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Live Evidence Feed (Unchanged) */}
            <EvidenceFeed
              feedData={{
                ...data.evidenceFeed,
                title: `Optical Evidence Feed - ${r?.cameraId || "Zone 1 (Main Entrance)"}`,
                fps: `${Math.round(r?.fps || 30)} FPS`,
                imageSrc: cameraService.getStreamUrl(),
                showOverlayBoxes: false,
              }}
            />

            {/* Alert Information Panel (Replaces Temporal Forensic Scrub) */}
            <AlertInformation
              hasIncident={isWeaponIncidentActive || isOvercrowded}
              threatType={activeThreatType}
              weaponClass={activeWeaponClass}
              cameraId={r?.cameraId || "cam-01"}
              zone={r?.zoneName || "Zone 1 - Main Entrance"}
              timestamp={
                isWeaponIncidentActive
                  ? activeWeaponInfo?.timestamp
                  : isOvercrowded
                  ? now
                  : null
              }
              confidence={activeConfidence}
              status={incidentStatus}
              riskLevel={
                isWeaponIncidentActive
                  ? "CRITICAL"
                  : isOvercrowded
                  ? "HIGH RISK"
                  : "NOMINAL"
              }
            />

            {/* Incident Snapshot Gallery (Compact Gallery with Expand & Delete) */}
            <IncidentSnapshotGallery
              snapshots={snapshots}
              onDeleteSnapshot={handleDeleteSnapshot}
            />
          </div>

          {/* Right Column (5 cols): AI Model Confidence & Multi-Head + 24h Timeline */}
          <div
            style={{
              gridColumn: "span 5",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* AI Model Confidence Panel (Unchanged) */}
            <ModelConfidencePanel
              aiStatus={aiStatus}
              models={data.modelConfidences}
              ensembleVersion={data.ensembleVersion}
            />

            {/* Event Timeline & Audit Log (Fully Functional with 24-Hour Retention) */}
            <EventTimeline events={auditEvents} />
          </div>
        </div>

        {/* ── Dynamic Weapon Incident Banner: Displayed BELOW Live Monitoring ONLY when Active ── */}
        {isWeaponIncidentActive && (
          <div style={{ marginTop: 20 }}>
            <IncidentSummary
              incidentId={displayIncidentId}
              title="Weapon Detected in Monitored Zone"
              severity="CRITICAL"
              status={incidentStatus}
              location={
                r?.cameraId
                  ? `Zone 1 - Monitored Feed (${r.cameraId})`
                  : "Zone 1 - Main Entrance"
              }
              onDismiss={handleDismiss}
              onAcknowledge={handleAcknowledge}
              onNotifyDispatch={handleNotifyDispatch}
            />
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
