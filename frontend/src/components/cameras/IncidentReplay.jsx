import { useState, useEffect, useRef } from "react";
import {
  Film,
  Play,
  Pause,
  RotateCcw,
  Download,
  Maximize2,
  Trash2,
  Clock,
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  HardDrive,
  Layers,
  AlertTriangle,
  Flame,
  CheckCircle2,
  X,
} from "lucide-react";
import cameraService from "../../services/cameraService";

export default function IncidentReplay() {
  const [recordings, setRecordings] = useState([]);
  const [recorderStatus, setRecorderStatus] = useState(null);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isDeleting, setIsDeleting] = useState(false);
  const [incidentPendingDelete, setIncidentPendingDelete] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const videoRef = useRef(null);
  const playerContainerRef = useRef(null);

  // Fetch recordings and status
  const fetchRecordings = async () => {
    try {
      setErrorMsg(null);
      const res = await cameraService.getRecordings();
      const recs = res?.recordings || [];
      setRecordings(recs);
      setRecorderStatus(res?.status || null);

      // Auto-select newest if none selected or if previous selection gone
      if (recs.length > 0) {
        setSelectedIncident((prev) => {
          if (!prev || !recs.some((r) => r.id === prev.id)) {
            return recs[0];
          }
          return prev;
        });
      } else {
        setSelectedIncident(null);
      }
    } catch (err) {
      console.warn("Failed to fetch incident recordings:", err);
      setErrorMsg("Unable to reach AI recording service. Ensure live_service is running.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRecordings();
    const interval = setInterval(fetchRecordings, 5000); // Polling for newly completed incident recordings
    return () => clearInterval(interval);
  }, []);

  // Update video element when selected incident changes
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.pause();
      setIsPlaying(false);
      setCurrentTime(0);
      videoRef.current.playbackRate = playbackSpeed;
      try {
        videoRef.current.load();
      } catch (e) {
        console.warn("Video load reset error:", e);
      }
    }
  }, [selectedIncident]);

  // Handle Play/Pause
  const handleTogglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused || videoRef.current.ended) {
      videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  // Handle Seek
  const handleSeek = (e) => {
    const targetTime = parseFloat(e.target.value);
    setCurrentTime(targetTime);
    if (videoRef.current) {
      videoRef.current.currentTime = targetTime;
    }
  };

  // Handle Speed Change
  const handleSpeedChange = (speed) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  // Handle Restart
  const handleRestart = () => {
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  // Handle Fullscreen
  const handleFullscreen = () => {
    const el = playerContainerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } else {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
    }
  };

  // Auto-dismiss feedback message
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => {
      setFeedback(null);
    }, feedback.type === "success" ? 4000 : 6000);
    return () => clearTimeout(timer);
  }, [feedback]);

  // Request Delete Incident (shows confirmation dialog)
  const handleRequestDelete = (incident, e) => {
    e?.stopPropagation();
    setIncidentPendingDelete(incident);
  };

  // Confirm Delete Incident
  const handleConfirmDelete = async () => {
    if (!incidentPendingDelete || isDeleting) return;
    const targetId = incidentPendingDelete.id;
    setIsDeleting(true);
    setFeedback(null);

    try {
      await cameraService.deleteRecording(targetId);

      // If the deleted incident was currently selected, select another or null
      setSelectedIncident((prev) => {
        if (prev?.id === targetId) {
          const remaining = recordings.filter((r) => r.id !== targetId);
          return remaining.length > 0 ? remaining[0] : null;
        }
        return prev;
      });

      // Refresh recordings list immediately
      await fetchRecordings();

      setFeedback({
        type: "success",
        message: `Incident recording ${targetId} was permanently deleted from disk.`,
      });
      setIncidentPendingDelete(null);
    } catch (err) {
      console.error("Failed to delete recording:", err);
      setFeedback({
        type: "error",
        message: `Failed to delete incident recording: ${err.message || "Operation failed"}`,
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Format seconds to mm:ss
  const formatTime = (seconds) => {
    if (isNaN(seconds) || seconds < 0) return "00:00";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  // Format date
  const formatTimestamp = (isoString) => {
    if (!isoString) return "Recent Incident";
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) + " (" + d.toLocaleDateString([], { month: "short", day: "numeric" }) + ")";
    } catch {
      return isoString;
    }
  };

  const videoUrl = selectedIncident
    ? cameraService.getVideoUrl(selectedIncident.videoUrl || selectedIncident.filename)
    : null;

  return (
    <div className="bg-white rounded-2xl border border-[#e2dcd4] p-4 shadow-xs flex flex-col gap-3.5">
      {/* ── Top Header Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <Film size={18} className="text-slate-700" />
          <h3 className="font-semibold text-slate-800 text-sm tracking-tight">
            Incident Video Recording
          </h3>
        </div>

        <div className="flex items-center gap-2.5 text-xs font-mono text-slate-500">
          {/* Circular buffer status badge */}
          <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#eef7f3] border border-[#d2e9dd] text-[11px] font-bold text-emerald-800">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            20s Rolling Buffer Active
          </span>

          <span className="text-slate-300">|</span>

          {recorderStatus?.isRecordingActive ? (
            <span className="flex items-center gap-1 font-bold text-red-600 animate-pulse">
              <span className="w-2 h-2 rounded-full bg-red-600 inline-block" />
              Recording Threat...
            </span>
          ) : (
            <span>
              Archived: <strong className="text-slate-700 font-bold">{recordings.length}</strong>
            </span>
          )}

          <button
            onClick={fetchRecordings}
            title="Refresh recordings list"
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <RefreshCw size={13} className={isLoading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* ── Feedback Notification (Success / Error) ── */}
      {feedback && (
        <div
          className={`px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 transition-all ${
            feedback.type === "success"
              ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
              : "bg-red-50 border border-red-200 text-red-800"
          }`}
        >
          <div className="flex items-center gap-2 font-medium">
            {feedback.type === "success" ? (
              <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle size={15} className="text-red-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            onClick={() => setFeedback(null)}
            className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer"
            title="Dismiss"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* ── Recording in Progress Alert Banner ── */}
      {recorderStatus?.isRecordingActive && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-2.5 flex items-center justify-between gap-2 text-xs text-red-800 animate-pulse">
          <div className="flex items-center gap-2 font-semibold">
            <ShieldAlert size={16} className="text-red-600" />
            <span>
              LIVE INCIDENT CAPTURE IN PROGRESS — Preserving 20s pre-event buffer &amp; capturing 20s post-event footage
            </span>
          </div>
          <span className="font-mono text-[11px] bg-red-100 text-red-900 px-2 py-0.5 rounded font-bold uppercase">
            {recorderStatus?.activeThreats?.join(" + ") || "Threat"} Detected
          </span>
        </div>
      )}

      {/* ── Main Content Area ── */}
      {isLoading && recordings.length === 0 ? (
        <div className="h-44 flex flex-col items-center justify-center gap-2 text-slate-400">
          <RefreshCw size={24} className="animate-spin text-slate-400" />
          <span className="text-xs font-mono">Loading incident recordings...</span>
        </div>
      ) : recordings.length > 0 ? (
        /* Video Player + Clip Selector Split View */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
          {/* Left: Video Player */}
          <div
            ref={playerContainerRef}
            className="lg:col-span-7 bg-slate-950 rounded-xl overflow-hidden border border-slate-800 flex flex-col justify-between"
          >
            {/* Player Viewport */}
            <div className="relative aspect-video bg-black flex items-center justify-center">
              {videoUrl ? (
                <video
                  key={selectedIncident?.id || videoUrl}
                  ref={videoRef}
                  preload="auto"
                  playsInline
                  controls={false}
                  className="w-full h-full object-contain cursor-pointer"
                  onClick={handleTogglePlay}
                  onTimeUpdate={() => {
                    if (videoRef.current) setCurrentTime(videoRef.current.currentTime);
                  }}
                  onLoadedMetadata={() => {
                    if (videoRef.current) {
                      setDuration(videoRef.current.duration || selectedIncident?.durationSeconds || 0);
                    }
                  }}
                  onLoadedData={() => {
                    if (videoRef.current && videoRef.current.duration) {
                      setDuration(videoRef.current.duration);
                    }
                  }}
                  onEnded={() => setIsPlaying(false)}
                  onError={(e) => {
                    console.error("Incident video playback error:", e.target.error);
                  }}
                >
                  <source src={videoUrl} type="video/mp4" />
                  Your browser does not support HTML5 MP4 video playback.
                </video>
              ) : (
                <div className="text-slate-500 text-xs font-mono">No video selected</div>
              )}

              {/* Threat Overlay Badge */}
              {selectedIncident && (
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2 py-1 rounded bg-black/75 backdrop-blur-xs border border-white/10 text-[11px] font-mono text-white">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  <span className="font-bold text-red-400 uppercase tracking-wide">
                    {selectedIncident.primaryThreat || "Threat"}
                  </span>
                  <span className="text-slate-400">|</span>
                  <span className="text-slate-300">{selectedIncident.cameraId}</span>
                </div>
              )}

              {/* Pre/Post Event Annotation Tag */}
              <div className="absolute top-2.5 right-2.5 px-2 py-1 rounded bg-black/75 backdrop-blur-xs border border-white/10 text-[10px] font-mono text-slate-300">
                20s Pre + 20s Post Incident
              </div>

              {/* Big Center Play Button Overlay when paused */}
              {!isPlaying && videoUrl && (
                <button
                  onClick={handleTogglePlay}
                  className="absolute inset-0 m-auto w-12 h-12 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center backdrop-blur-xs border border-white/20 transition-all cursor-pointer shadow-lg hover:scale-105"
                  title="Play"
                >
                  <Play size={20} className="ml-0.5 fill-current" />
                </button>
              )}
            </div>

            {/* Custom Surveillance Controls Bar */}
            <div className="bg-slate-900 border-t border-slate-800 p-2.5 flex flex-col gap-2">
              {/* Progress Slider with Pre/Post Split marker */}
              <div className="relative flex flex-col gap-1">
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  step={0.1}
                  value={currentTime}
                  onChange={handleSeek}
                  className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500 hover:accent-emerald-400 transition-all"
                />
                <div className="flex justify-between items-center text-[10px] font-mono text-slate-400 px-0.5">
                  <span className="text-slate-300 font-bold">{formatTime(currentTime)}</span>
                  <span className="text-[9px] text-slate-500">
                    Marker: {currentTime < (duration / 2 || 20) ? "Pre-Buffer Phase" : "Post-Incident Phase"}
                  </span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              {/* Controls Row */}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={handleTogglePlay}
                    className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
                    title={isPlaying ? "Pause" : "Play"}
                  >
                    {isPlaying ? <Pause size={14} /> : <Play size={14} className="fill-current" />}
                  </button>

                  <button
                    onClick={handleRestart}
                    className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
                    title="Restart Clip"
                  >
                    <RotateCcw size={14} />
                  </button>

                  {/* Speed Selector Pills */}
                  <div className="flex items-center rounded-md bg-slate-800 p-0.5 ml-1 border border-slate-700/60 text-[10px] font-mono">
                    {[0.5, 1, 1.5, 2].map((speed) => (
                      <button
                        key={speed}
                        onClick={() => handleSpeedChange(speed)}
                        className={`px-1.5 py-0.5 rounded cursor-pointer transition-all ${
                          playbackSpeed === speed
                            ? "bg-emerald-600 text-white font-bold"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {speed}x
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {videoUrl && (
                    <a
                      href={videoUrl}
                      download={selectedIncident?.filename || "incident_recording.mp4"}
                      className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                      title="Download MP4 Clip"
                    >
                      <Download size={14} />
                    </a>
                  )}

                  <button
                    onClick={handleFullscreen}
                    className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                    title="Fullscreen Replay"
                  >
                    <Maximize2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Incident Clip Selector List */}
          <div className="lg:col-span-5 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 px-1">
              <span>Recorded Incidents ({recordings.length})</span>
              <span className="font-mono text-[11px] text-slate-400">Click to load</span>
            </div>

            <div className="flex flex-col gap-2 max-h-[310px] overflow-y-auto pr-1">
              {recordings.map((inc) => {
                const isSelected = selectedIncident?.id === inc.id;
                const isWeapon = inc.threatTypes?.includes("weapon") || inc.primaryThreat === "weapon";
                const isFight = inc.threatTypes?.includes("fight") || inc.primaryThreat === "fight";

                return (
                  <div
                    key={inc.id}
                    onClick={() => setSelectedIncident(inc)}
                    className={`rounded-xl p-2.5 border transition-all cursor-pointer flex flex-col gap-1.5 ${
                      isSelected
                        ? "bg-[#f8faf8] border-emerald-500 ring-1 ring-emerald-500/20 shadow-xs"
                        : "bg-white border-[#e5ece8] hover:border-slate-300 hover:bg-slate-50/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      {/* Threat Badge */}
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold font-mono px-2 py-0.5 rounded-md uppercase ${
                          isWeapon
                            ? "bg-red-50 text-red-700 border border-red-200"
                            : isFight
                            ? "bg-amber-50 text-amber-700 border border-amber-200"
                            : "bg-red-50 text-red-700 border border-red-200"
                        }`}
                      >
                        {isWeapon ? (
                          <ShieldAlert size={12} className="text-red-600" />
                        ) : (
                          <Flame size={12} className="text-amber-600" />
                        )}
                        {inc.primaryThreat || "Threat Detected"}
                      </span>

                      {/* Timestamp */}
                      <span className="text-[11px] font-mono text-slate-500">
                        {formatTimestamp(inc.timestamp)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-600 font-sans">
                      <span className="font-medium text-slate-800">{inc.cameraId || "Zone 1"}</span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {inc.durationSeconds ? `${inc.durationSeconds}s` : "40s"} ({(inc.frameCount || 0)} frames)
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[10px] font-mono text-slate-400">
                      <span>ID: {inc.id?.slice(-8) || "INCIDENT"}</span>
                      <button
                        onClick={(e) => handleRequestDelete(inc, e)}
                        className="text-slate-400 hover:text-red-600 p-0.5 rounded transition-colors cursor-pointer"
                        title="Delete this incident video"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Empty State with Live Buffer & Architecture Telemetry */
        <div className="flex flex-col gap-3">
          <div className="bg-[#fcfdfd] border border-dashed border-[#d8e3dc] rounded-xl p-5 flex flex-col items-center justify-center text-center gap-2">
            <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
              <ShieldCheck size={20} />
            </div>
            <div className="flex flex-col gap-0.5">
              <h4 className="font-semibold text-slate-800 text-sm">
                No Incident Recordings Captured Yet
              </h4>
              <p className="text-xs text-slate-500 max-w-lg">
                The AI background engine is actively buffering the last 20 seconds in memory. When a weapon or fight threat is detected on any camera feed, a full 40-second incident video (20s pre + 20s post) will automatically be saved and displayed here.
              </p>
            </div>
          </div>

          {/* 4 Telemetry Diagnostic Cards (maintaining layout harmony with original diagnostics) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 pt-0.5">
            <div className="bg-[#fcfdfd] border border-[#e5ece8] rounded-xl p-2.5 flex flex-col gap-1">
              <span className="text-[11px] text-slate-500 font-medium">Pre-Event Buffer</span>
              <div className="flex items-baseline gap-1">
                <span className="font-bold text-slate-800 text-sm font-mono">20.0s</span>
                <span className="text-[11px] font-semibold text-emerald-600">(RAM Ring)</span>
              </div>
            </div>

            <div className="bg-[#fcfdfd] border border-[#e5ece8] rounded-xl p-2.5 flex flex-col gap-1">
              <span className="text-[11px] text-slate-500 font-medium">Post-Event Capture</span>
              <div className="flex items-baseline gap-1">
                <span className="font-bold text-slate-800 text-sm font-mono">20.0s</span>
                <span className="text-[11px] font-semibold text-emerald-600">(Auto-Merge)</span>
              </div>
            </div>

            <div className="bg-[#fcfdfd] border border-[#e5ece8] rounded-xl p-2.5 flex flex-col gap-1">
              <span className="text-[11px] text-slate-500 font-medium">Active Threat Triggers</span>
              <div className="flex items-baseline gap-1 flex-wrap">
                <span className="font-bold text-slate-800 text-xs font-mono">Weapon + Fight</span>
                <span className="text-[10px] text-emerald-600 font-mono">(Armed)</span>
              </div>
            </div>

            <div className="bg-[#fcfdfd] border border-[#e5ece8] rounded-xl p-2.5 flex flex-col gap-1">
              <span className="text-[11px] text-slate-500 font-medium">Video Codec &amp; Format</span>
              <div className="flex items-baseline gap-1">
                <span className="font-bold text-slate-800 text-xs font-mono">MP4 (H.264 / AVC)</span>
                <span className="text-[10px] text-slate-400 font-mono">(Native)</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="text-[11px] font-mono text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2 flex items-center gap-1.5">
          <AlertTriangle size={14} className="text-amber-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ── Confirmation Dialog Modal ── */}
      {incidentPendingDelete && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => !isDeleting && setIncidentPendingDelete(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xl max-w-sm w-full flex flex-col gap-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 border border-red-200 flex items-center justify-center shrink-0">
                <Trash2 size={18} className="text-red-600" />
              </div>
              <div className="flex flex-col">
                <h4 className="font-bold text-slate-800 text-sm">Delete Recording?</h4>
                <span className="text-[11px] font-mono text-slate-500">
                  {incidentPendingDelete.id}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to permanently delete this incident recording? The MP4 video file and its metadata will be permanently removed from disk. This action cannot be undone.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIncidentPendingDelete(null)}
                disabled={isDeleting}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <RefreshCw size={13} className="animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={13} />
                    <span>Delete Permanently</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
