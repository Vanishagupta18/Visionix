import { Pause, Play, Camera, Lock, Unlock, Maximize2 } from "lucide-react";

export default function CameraOverlayControls({
  isPlaying = true,
  onTogglePlay,
  isLocked = false,
  onToggleLock,
  onSnapshot,
  onFullscreen,
  isFullscreen = false,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-white border border-[#e2dcd4] rounded-xl shadow-2xs text-xs">
      {/* Left Media Control Icon Buttons */}
      <div className="flex items-center gap-2">
        {/* Play/Pause Button */}
        <button
          onClick={!isLocked ? onTogglePlay : undefined}
          disabled={isLocked}
          className={`p-1.5 rounded-lg border border-slate-200 transition-colors ${
            isLocked
              ? "opacity-40 cursor-not-allowed text-slate-400 bg-slate-50"
              : "hover:bg-slate-100 text-slate-700 cursor-pointer"
          }`}
          title={isLocked ? "Controls locked" : (isPlaying ? "Pause" : "Resume")}
        >
          {isPlaying ? <Pause size={15} /> : <Play size={15} />}
        </button>

        {/* Camera / Snapshot Button */}
        <button
          onClick={!isLocked ? onSnapshot : undefined}
          disabled={isLocked}
          className={`p-1.5 rounded-lg border border-slate-200 transition-colors ${
            isLocked
              ? "opacity-40 cursor-not-allowed text-slate-400 bg-slate-50"
              : "hover:bg-slate-100 text-slate-700 cursor-pointer"
          }`}
          title={isLocked ? "Controls locked" : "Capture Screenshot"}
        >
          <Camera size={15} />
        </button>

        {/* Lock / Unlock Button */}
        <button
          onClick={onToggleLock}
          className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
            isLocked
              ? "bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100"
              : "border-slate-200 hover:bg-slate-100 text-slate-700"
          }`}
          title={isLocked ? "Unlock feed interaction" : "Lock feed interaction"}
        >
          {isLocked ? <Lock size={15} /> : <Unlock size={15} />}
        </button>

        {/* Fullscreen Button */}
        <button
          onClick={!isLocked ? onFullscreen : undefined}
          disabled={isLocked}
          className={`p-1.5 rounded-lg border border-slate-200 transition-colors ${
            isLocked
              ? "opacity-40 cursor-not-allowed text-slate-400 bg-slate-50"
              : "hover:bg-slate-100 text-slate-700 cursor-pointer"
          }`}
          title={isLocked ? "Controls locked" : (isFullscreen ? "Exit Fullscreen" : "Fullscreen")}
        >
          <Maximize2 size={15} />
        </button>
      </div>

      {isLocked && (
        <span className="font-mono text-[11px] text-amber-600 font-medium">
          Feed interaction locked
        </span>
      )}
    </div>
  );
}
