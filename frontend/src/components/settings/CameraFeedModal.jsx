import { useState, useEffect } from "react";
import { X, Video, Shield, AlertCircle } from "lucide-react";

export default function CameraFeedModal({ isOpen, onClose, onSave, feedToEdit, defaultCameraUrl = "" }) {
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [streamType, setStreamType] = useState("IP Webcam");
  const [url, setUrl] = useState("");
  const [resolution, setResolution] = useState("1920x1080");
  const [fps, setFps] = useState("30");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (feedToEdit) {
      setName(feedToEdit.name || "");
      setLocation(feedToEdit.location || "");
      setStreamType(feedToEdit.streamType || "IP Webcam");
      setUrl(feedToEdit.url || "");
      setResolution(feedToEdit.resolution || "1920x1080");
      setFps(String(feedToEdit.fps || "30"));
      setUsername(feedToEdit.username || "");
      setPassword(feedToEdit.password || "");
      setEnabled(feedToEdit.enabled ?? true);
      setError("");
    } else {
      setName("");
      setLocation("");
      setStreamType("IP Webcam");
      setUrl("");
      setResolution("1920x1080");
      setFps("30");
      setUsername("");
      setPassword("");
      setEnabled(true);
      setError("");
    }
  }, [feedToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Camera Name is required.");
      return;
    }
    if (!url.trim()) {
      setError("Stream URL or IP Webcam URL is required.");
      return;
    }

    const payload = {
      id: feedToEdit ? feedToEdit.id : `cam-${Date.now()}`,
      name: name.trim(),
      location: location.trim() || "Main Venue Sector",
      streamType,
      url: url.trim(),
      resolution,
      fps: parseInt(fps, 10) || 30,
      username: username.trim(),
      password,
      enabled,
      status: enabled ? (streamType === "IP Webcam" ? "Connected" : "Standby") : "Disabled",
      bitrate: enabled ? "12.4 Mbps" : "--",
      updatedAt: new Date().toISOString(),
    };

    onSave(payload);
    onClose();
  };

  const handlePreFillIpWebcam = () => {
    setName("Zone 1 - Entrance (Mobile PTZ)");
    setLocation("Sector 1 / Main Concourse");
    setStreamType("IP Webcam");
    setUrl(defaultCameraUrl || "");
    setResolution("1920x1080");
    setFps("30");
    if (!defaultCameraUrl) {
      setError("CAMERA_URL is unavailable because the AI service is offline. Enter the IP Webcam URL manually or start the AI service.");
    } else {
      setError("");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white rounded-2xl border border-[#e2dcd4] shadow-2xl max-w-lg w-full p-5 sm:p-6 flex flex-col gap-4 text-slate-800"
        style={{ fontFamily: "var(--vx-sans, sans-serif)" }}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#eef7f3] border border-[#d2e9dd] flex items-center justify-center text-emerald-800 shrink-0">
              <Video size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base tracking-tight">
                {feedToEdit ? "Edit Camera Configuration" : "Add Camera Feed"}
              </h3>
              <p className="text-xs text-slate-500 font-sans">
                Configure edge stream parameters, RTSP endpoint, and ingestion profile.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Validation Error Banner */}
        {error && (
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-mono">
            <AlertCircle size={15} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 text-xs">
          {/* Row 1: Name and Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="font-semibold text-slate-700 font-sans">
                Camera Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Gate Atrium Optical"
                className="px-3 py-2 rounded-lg border border-slate-200 bg-[#fdfdfd] focus:bg-white focus:outline-none focus:border-emerald-600 font-sans text-xs"
                required
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="font-semibold text-slate-700 font-sans">
                Location / Sector
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Sector 1 / North Concourse"
                className="px-3 py-2 rounded-lg border border-slate-200 bg-[#fdfdfd] focus:bg-white focus:outline-none focus:border-emerald-600 font-sans text-xs"
              />
            </div>
          </div>

          {/* Row 2: Stream Type and Pre-fill button */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div className="flex flex-col gap-1">
              <label className="font-semibold text-slate-700 font-sans">
                Stream Type
              </label>
              <select
                value={streamType}
                onChange={(e) => setStreamType(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-[#fdfdfd] focus:bg-white focus:outline-none focus:border-emerald-600 font-sans text-xs cursor-pointer"
              >
                <option value="IP Webcam">IP Webcam (HTTP / MJPEG)</option>
                <option value="RTSP">RTSP (H.264 / H.265)</option>
                <option value="ONVIF">ONVIF Profile S Endpoint</option>
              </select>
            </div>
            <div>
              <button
                type="button"
                onClick={handlePreFillIpWebcam}
                className="w-full px-2.5 py-2 rounded-lg bg-[#f4f3ee] hover:bg-[#eae7df] border border-[#e2dcd4] text-slate-700 font-semibold text-[11px] font-mono transition-colors"
              >
                Use Active IP Webcam Demo
              </button>
            </div>
          </div>

          {/* Row 3: Stream URL */}
          <div className="flex flex-col gap-1">
            <label className="font-semibold text-slate-700 font-sans">
              Stream URL / Endpoint <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={defaultCameraUrl || "http://<phone-ip>:8080/video or rtsp://<camera-ip>:554/live"}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-[#fdfdfd] focus:bg-white focus:outline-none focus:border-emerald-600 font-mono text-xs"
              required
            />
          </div>

          {/* Row 4: Resolution & FPS */}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="font-semibold text-slate-700 font-sans">
                Resolution
              </label>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-[#fdfdfd] focus:bg-white focus:outline-none focus:border-emerald-600 font-mono text-xs cursor-pointer"
              >
                <option value="1920x1080">1920x1080 (1080p FHD)</option>
                <option value="3840x2160">3840x2160 (4K UHD)</option>
                <option value="1280x720">1280x720 (720p HD)</option>
                <option value="640x480">640x480 (VGA)</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="font-semibold text-slate-700 font-sans">
                Target Frame Rate
              </label>
              <select
                value={fps}
                onChange={(e) => setFps(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-[#fdfdfd] focus:bg-white focus:outline-none focus:border-emerald-600 font-mono text-xs cursor-pointer"
              >
                <option value="60">60 FPS (Ultra Smooth)</option>
                <option value="30">30 FPS (Standard Live)</option>
                <option value="25">25 FPS (PAL Standard)</option>
                <option value="15">15 FPS (Bandwidth Saver)</option>
              </select>
            </div>
          </div>

          {/* Row 5: Optional Auth Credentials */}
          <div className="p-3 bg-[#faf9f6] rounded-xl border border-slate-200 flex flex-col gap-2.5">
            <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
              <Shield size={13} className="text-slate-500" />
              <span>Stream Authentication (Optional)</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username (optional)"
                className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:border-emerald-600 font-sans text-xs"
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (optional)"
                className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white focus:outline-none focus:border-emerald-600 font-sans text-xs"
              />
            </div>
          </div>

          {/* Row 6: Enable / Disable Toggle */}
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex flex-col">
              <span className="font-semibold text-slate-800 text-xs">Enable Stream</span>
              <span className="text-[11px] text-slate-500 font-sans">
                Activate ingestion pipeline upon configuration apply.
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600" />
            </label>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#154d43] hover:bg-[#0f3830] text-white font-bold shadow-xs transition-colors"
            >
              {feedToEdit ? "Update Feed" : "Save Camera Feed"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

