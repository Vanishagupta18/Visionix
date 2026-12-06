import { useState, useRef, useEffect } from "react";
import DashboardLayout from "../components/layout/DashboardLayout";
import CameraOverlayControls from "../components/cameras/CameraOverlayControls";
import IncidentReplay from "../components/cameras/IncidentReplay";
import VideoZoneTile from "../components/dashboard/VideoZoneTile";
import { Video, LayoutGrid } from "lucide-react";
import cameraService from "../services/cameraService";

// The one real camera (your phone's IP Webcam, via the AI service's MJPEG
// stream) plus the recorded clips that already have YOLO's overlay baked in
// from an earlier multi_zone_monitor.py run. Swap the recorded paths for
// whatever you actually copied into frontend/public/videos/.
const FEEDS = [
  {
    id: "live",
    zoneName: "Zone 1 - Entrance",
    src: cameraService.getStreamUrl(),
    isMjpeg: true,
    live: true,
  },
  {
    id: "zone1",
    zoneName: "Zone 1 - Main Concourse",
    src: "/videos/zone1_v2.mp4",
    isMjpeg: false,
    live: false,
  },
  {
    id: "zone2",
    zoneName: "Zone 2 - North Turnstile Bank & Egress",
    src: "/videos/zone2_v2.mp4",
    isMjpeg: false,
    live: false,
  },
  {
    id: "zone3",
    zoneName: "Zone 3 - West Escalator & Mezzanine",
    src: "/videos/zone3_v2.mp4",
    isMjpeg: false,
    live: false,
  },
];

export default function Cameras() {
  const [activeNav, setActiveNav] = useState("Cameras");
  const [activeFeedId, setActiveFeedId] = useState(FEEDS[0].id);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const mainFeedContainerRef = useRef(null);
  const mediaRef = useRef(null);

  const activeFeed = FEEDS.find((f) => f.id === activeFeedId) || FEEDS[0];

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", onFullscreenChange);
    };
  }, []);

  const handleTogglePlay = () => {
    if (isLocked) return;
    setIsPlaying((prev) => !prev);
  };

  const handleToggleLock = () => {
    setIsLocked((prev) => !prev);
  };

  const handleSnapshot = () => {
    if (isLocked) return;
    const el = mediaRef.current;
    if (!el) return;

    try {
      const canvas = document.createElement("canvas");
      const width = el.videoWidth || el.naturalWidth || el.clientWidth || 1280;
      const height = el.videoHeight || el.naturalHeight || el.clientHeight || 720;
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext("2d");
      ctx.drawImage(el, 0, 0, width, height);

      const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
      const link = document.createElement("a");
      const zoneSlug = (activeFeed.zoneName || "camera").replace(/[^a-zA-Z0-9_-]/g, "_");
      link.download = `${zoneSlug}_snapshot_${Date.now()}.jpg`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("Failed to capture screenshot:", err);
    }
  };

  const handleFullscreen = () => {
    if (isLocked) return;
    const container = mainFeedContainerRef.current;
    if (!container) return;

    if (!document.fullscreenElement) {
      if (container.requestFullscreen) {
        container.requestFullscreen().catch(() => {});
      } else if (container.webkitRequestFullscreen) {
        container.webkitRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    }
  };

  return (
    <DashboardLayout activeNav={activeNav} onNavSelect={setActiveNav}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">

        {/* ── LEFT COLUMN: Main Feed, Overlay Controls & Encoder Diagnostics ── */}
        <div className="lg:col-span-8 flex flex-col gap-3.5">

          <div
            ref={mainFeedContainerRef}
            className={`bg-white rounded-2xl border border-[#e2dcd4] p-3 shadow-xs flex flex-col gap-2.5 ${
              isFullscreen ? "fixed inset-0 z-50 rounded-none border-none p-4 bg-slate-950 justify-between overflow-auto" : ""
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <Video size={18} className={isFullscreen ? "text-slate-200" : "text-slate-800"} />
                <h2 className={`font-bold text-base tracking-tight font-sans ${isFullscreen ? "text-white" : "text-slate-800"}`}>
                  {activeFeed.zoneName}
                </h2>
              </div>

              <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
                {activeFeed.live ? (
                  <span className="text-red-600 font-semibold">● LIVE</span>
                ) : (
                  <span className="text-slate-500 font-semibold">Recorded footage</span>
                )}
              </div>
            </div>

            {/* Real video/MJPEG feed */}
            <VideoZoneTile
              zoneName={activeFeed.zoneName}
              videoSrc={activeFeed.src}
              isMjpeg={activeFeed.isMjpeg}
              live={activeFeed.live}
              isPlaying={isPlaying}
              onTogglePlay={handleTogglePlay}
              isLocked={isLocked}
              mediaRef={mediaRef}
              showInternalControls={false}
            />

            <CameraOverlayControls
              isPlaying={isPlaying}
              onTogglePlay={handleTogglePlay}
              isLocked={isLocked}
              onToggleLock={handleToggleLock}
              onSnapshot={handleSnapshot}
              onFullscreen={handleFullscreen}
              isFullscreen={isFullscreen}
            />
          </div>

          <IncidentReplay />

        </div>

        {/* ── RIGHT COLUMN: Dedicated Camera Zones (click to view in main feed) ── */}
        <div className="lg:col-span-4 flex flex-col gap-3">

          <div className="bg-white rounded-2xl border border-[#e2dcd4] p-3 shadow-xs flex items-center justify-between">
            <div className="flex items-center gap-2 font-sans font-bold text-slate-800 text-sm">
              <LayoutGrid size={16} className="text-slate-700" />
              <span>Dedicated Camera Zones</span>
            </div>

            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#eef7f3] border border-[#d2e9dd] font-mono text-[11px] font-bold text-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>{FEEDS.length} Feeds Available</span>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {FEEDS.map((feed) => (
              <VideoZoneTile
                key={feed.id}
                zoneName={feed.zoneName}
                videoSrc={feed.src}
                isMjpeg={feed.isMjpeg}
                live={feed.live}
                active={feed.id === activeFeedId}
                onSelect={() => !isLocked && setActiveFeedId(feed.id)}
              />
            ))}
          </div>

        </div>

      </div>
    </DashboardLayout>
  );
}