import { useRef, useState, useEffect } from "react";
import { Play, Pause, Volume2, VolumeX, Lock } from "lucide-react";

const iconBtnStyle = {
  display: "flex", alignItems: "center", justifyContent: "center",
  width: 24, height: 24, borderRadius: 6, border: "none", cursor: "pointer",
  backgroundColor: "rgba(2,6,23,0.75)", color: "#fff",
};

// Plays a real local video file (or an MJPEG <img> when isMjpeg is true, for
// the one actual live camera). No fabricated FPS/PTZ/confidence overlays -
// detectedCount is only shown if the caller actually passes a real number.
//
// onSelect (optional): makes the tile clickable, for use as a thumbnail
// that switches a separate "main feed" view - see Cameras.jsx.
export default function VideoZoneTile({
  zoneName,
  videoSrc,
  isMjpeg = false,
  live = false,
  detectedCount,
  onSelect,
  active = false,
  isPlaying,
  onTogglePlay,
  isLocked = false,
  mediaRef,
  showInternalControls = false,
}) {
  const localVideoRef = useRef(null);
  const localImgRef = useRef(null);
  const [localPlaying, setLocalPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const [frozenFrame, setFrozenFrame] = useState(null);

  const effectivePlaying = isPlaying !== undefined ? isPlaying : localPlaying;

  const setMediaRef = (el) => {
    if (isMjpeg) {
      localImgRef.current = el;
    } else {
      localVideoRef.current = el;
    }
    if (typeof mediaRef === "function") {
      mediaRef(el);
    } else if (mediaRef) {
      mediaRef.current = el;
    }
  };

  // Synchronize HTML5 video playback with effectivePlaying
  useEffect(() => {
    const v = localVideoRef.current;
    if (!v || isMjpeg) return;
    if (effectivePlaying) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  }, [effectivePlaying, isMjpeg, videoSrc]);

  // Handle MJPEG stream freeze on pause without stopping backend
  useEffect(() => {
    if (!isMjpeg) {
      setFrozenFrame(null);
      return;
    }

    if (effectivePlaying === false) {
      const img = localImgRef.current;
      if (img) {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth || img.clientWidth || 640;
          canvas.height = img.naturalHeight || img.clientHeight || 480;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          setFrozenFrame(canvas.toDataURL("image/jpeg"));
        } catch (e) {
          console.warn("Could not freeze MJPEG frame on pause:", e);
        }
      }
    } else {
      setFrozenFrame(null);
    }
  }, [effectivePlaying, isMjpeg, videoSrc]);

  const togglePlay = (e) => {
    e.stopPropagation();
    if (isLocked) return;
    if (onTogglePlay) {
      onTogglePlay();
    } else {
      const v = localVideoRef.current;
      if (!v) return;
      if (v.paused) {
        v.play().catch(() => {});
        setLocalPlaying(true);
      } else {
        v.pause();
        setLocalPlaying(false);
      }
    }
  };

  return (
    <div
      onClick={isLocked ? undefined : onSelect}
      style={{
        backgroundColor: "#fff", borderRadius: 12,
        border: active ? "2px solid #0f172a" : "1px solid rgba(226,220,212,0.9)",
        boxShadow: "0 1px 4px rgba(0,0,0,0.05)", overflow: "hidden",
        cursor: onSelect && !isLocked ? "pointer" : "default",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px" }}>
        <span style={{ fontFamily: "var(--vx-sans)", fontSize: 12, fontWeight: 600, color: "#0f172a" }}>
          {zoneName}
        </span>
        <span style={{
          fontFamily: "var(--vx-mono)", fontSize: 9, fontWeight: 700, padding: "2px 8px", borderRadius: 999,
          backgroundColor: live ? "#fef2f2" : "#f1f5f9", color: live ? "#dc2626" : "#64748b",
        }}>
          {live ? "LIVE" : "Recorded footage"}
        </span>
      </div>

      <div style={{ position: "relative", width: "100%", aspectRatio: "16/9", backgroundColor: "#0f172a" }}>
        {isMjpeg ? (
          <img
            ref={setMediaRef}
            src={frozenFrame || videoSrc}
            crossOrigin="anonymous"
            alt={zoneName}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <video
            ref={setMediaRef}
            src={videoSrc}
            autoPlay
            loop
            muted={muted}
            playsInline
            onPlay={() => setLocalPlaying(true)}
            onPause={() => setLocalPlaying(false)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        )}

        {isLocked && (
          <div style={{
            position: "absolute", top: 8, right: 8, zIndex: 20,
            backgroundColor: "rgba(15, 23, 42, 0.85)", color: "#f59e0b",
            border: "1px solid rgba(245, 158, 11, 0.4)", borderRadius: 6,
            padding: "3px 8px", fontFamily: "var(--vx-mono)", fontSize: 10,
            fontWeight: 700, display: "flex", alignItems: "center", gap: 5,
            boxShadow: "0 2px 6px rgba(0,0,0,0.3)", pointerEvents: "none",
            backdropFilter: "blur(4px)",
          }}>
            <Lock size={11} /> FEED LOCKED
          </div>
        )}

        {typeof detectedCount === "number" && (
          <div style={{
            position: "absolute", bottom: 8, left: 8,
            backgroundColor: "rgba(2,6,23,0.75)", padding: "3px 8px", borderRadius: 6,
            fontFamily: "var(--vx-mono)", fontSize: 10, color: "#fbbf24", fontWeight: 700,
          }}>
            {detectedCount} detected
          </div>
        )}

        {!isMjpeg && showInternalControls && (
          <div style={{ position: "absolute", bottom: 8, right: 8, display: "flex", gap: 6 }}>
            <button onClick={togglePlay} style={iconBtnStyle}>
              {effectivePlaying ? <Pause size={12} /> : <Play size={12} />}
            </button>
            <button onClick={(e) => { e.stopPropagation(); setMuted((m) => !m); }} style={iconBtnStyle}>
              {muted ? <VolumeX size={12} /> : <Volume2 size={12} />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}