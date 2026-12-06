import { useState, useEffect } from "react";
import {
  MapPin,
  Clock,
  SlidersHorizontal,
  Bell,
  Megaphone,
} from "lucide-react";

export default function Topbar({ activeNav = "Cameras" }) {
  // Live UTC / Local time for the System Settings header
  const [timeStr, setTimeStr] = useState({ utc: "", local: "" });

  useEffect(() => {
    if (activeNav !== "System Settings") return;
    const updateTime = () => {
      const now = new Date();
      const utc = now.toISOString().substring(11, 19);
      const local = now.toLocaleTimeString([], { hour12: false });
      setTimeStr({ utc, local });
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [activeNav]);

  if (activeNav === "System Settings") {
    return (
      <header className="flex items-center justify-between flex-wrap gap-2 px-6 py-2.5 bg-white/90 backdrop-blur-md border-b border-[#e2dcd4] shrink-0 min-h-[52px]">
        {/* Left: Venue Location */}
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 font-sans">
          <MapPin size={15} className="text-slate-500" />
          <span className="font-bold text-slate-900 text-sm tracking-tight">
            South Concourse &amp; Plaza Gates
          </span>
        </div>

        {/* Right: Clock + Telemetry + Broadcast Alarm */}
        <div className="flex items-center gap-2.5 flex-wrap text-xs">
          {/* Digital Clock */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f4f3ee] border border-[#e2dcd4] font-mono text-[11px] text-slate-700 font-semibold">
            <Clock size={12} className="text-slate-500" />
            <span>
              UTC {timeStr.utc || "14:32:08"} / Local {timeStr.local || "09:32:08"}
            </span>
          </div>

          {/* Node health pill */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#eef7f3] border border-[#d2e9dd] font-mono text-[11px] text-slate-700 font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-emerald-800">All 14 Nodes Nominal</span>
          </div>

          {/* Settings / Sliders button */}
          <button
            title="Configure edge thresholds"
            className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 shadow-2xs cursor-pointer transition-colors"
          >
            <SlidersHorizontal size={14} />
          </button>

          {/* Notifications button with red badge */}
          <button
            title="System notifications"
            className="relative p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 shadow-2xs cursor-pointer transition-colors"
          >
            <Bell size={14} />
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 absolute top-1 right-1" />
          </button>

          {/* Broadcast Alarm button */}
          <button
            title="Trigger venue broadcast alarm"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#144b41] hover:bg-[#0f3830] text-white font-bold text-xs shadow-xs cursor-pointer transition-colors"
          >
            <Megaphone size={14} className="text-white" />
            <span>Broadcast Alarm</span>
          </button>
        </div>
      </header>
    );
  }

  // Default Topbar for Dashboard, Cameras, Alerts, Analytics
  return (
    <header className="flex items-center justify-between flex-wrap gap-2 px-6 py-2.5 bg-white/90 backdrop-blur-md border-b border-[#e2dcd4] shrink-0 min-h-[52px]">
      {/* Left: Breadcrumbs + Live telemetry badge */}
      <div className="flex items-center gap-2 flex-wrap text-xs">
        {/* Breadcrumb container pill */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f4f3ee] border border-[#e2dcd4] font-sans font-medium text-slate-700">
          <span className="font-semibold text-slate-900">Cameras</span>
          <span className="text-slate-300">/</span>
          <span>Sector 1</span>
          <span className="text-slate-300">/</span>
          <span className="font-bold text-slate-900">Gate Atrium (4K PTZ Optical)</span>
        </div>

        {/* Telemetry pill */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#eef7f3] border border-[#d2e9dd] font-mono text-[11px] text-slate-700 font-semibold">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-emerald-800">LIVE - 59.9 FPS · 4K HEVC</span>
          <span className="text-emerald-300">|</span>
          <span className="text-emerald-700">14ms Edge Tensor</span>
        </div>
      </div>
    </header>
  );
}
