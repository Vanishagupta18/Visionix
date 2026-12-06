"""
Visionix - Incident Video Recording Manager.

Maintains a 20-second rolling circular buffer of pre-event frames in memory (compressed as JPEG).
When an incident is triggered (weapon detected, or future fight detected):
  1. Atomically captures the 20-second pre-event buffer.
  2. Records the subsequent 20 seconds of live camera frames.
  3. Merges overlapping or concurrent threat triggers into a single unified incident.
  4. Offloads video compilation (MP4) and metadata writing to a background worker thread.
  5. Never blocks the camera capture loop or inference loop.
"""

import collections
import json
import logging
import os
import queue
import shutil
import subprocess
import threading
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import cv2
import numpy as np

logger = logging.getLogger("VisionixRecorder")
if not logger.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(
        logging.Formatter("[Visionix Recorder] %(asctime)s [%(levelname)s] %(message)s")
    )
    logger.addHandler(handler)
logger.setLevel(logging.INFO)


class IncidentRecordingManager:
    def __init__(
        self,
        output_dir: Optional[str] = None,
        pre_buffer_seconds: float = 20.0,
        post_record_seconds: float = 20.0,
        cooldown_seconds: float = 10.0,
        max_incident_duration: float = 120.0,
        jpeg_quality: int = 80,
    ):
        self.pre_buffer_seconds = float(pre_buffer_seconds)
        self.post_record_seconds = float(post_record_seconds)
        self.cooldown_seconds = float(cooldown_seconds)
        self.max_incident_duration = float(max_incident_duration)
        self.jpeg_quality = int(jpeg_quality)

        if output_dir is None:
            output_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "recordings")
        self.output_dir = os.path.abspath(output_dir)
        os.makedirs(self.output_dir, exist_ok=True)
        self.manifest_path = os.path.join(self.output_dir, "manifest.json")

        # Rolling circular buffer: items are (timestamp: float, jpeg_bytes: bytes, w: int, h: int)
        self._pre_buffer = collections.deque()
        self._buffer_lock = threading.Lock()

        # Raw frame ingestion queue (fed by _capture_loop, consumed by _buffer_worker)
        self._raw_queue: queue.Queue = queue.Queue(maxsize=60)

        # Video encoding queue (fed by _buffer_worker when incident completes, consumed by _disk_writer)
        self._writer_queue: queue.Queue = queue.Queue(maxsize=10)

        # Active recording session tracking
        self._session_lock = threading.Lock()
        self._active_session: Optional[Dict[str, Any]] = None
        self._last_trigger_time: float = 0.0

        # Manifest file lock
        self._manifest_lock = threading.Lock()

        # Thread lifecycles
        self._stop_event = threading.Event()
        self._buffer_thread: Optional[threading.Thread] = None
        self._writer_thread: Optional[threading.Thread] = None
        self._is_running = False

        # Initialize manifest if missing
        self._init_manifest()

    def _init_manifest(self):
        with self._manifest_lock:
            if not os.path.exists(self.manifest_path):
                try:
                    with open(self.manifest_path, "w", encoding="utf-8") as f:
                        json.dump([], f, indent=2)
                except Exception as e:
                    logger.error(f"Failed to initialize manifest: {e}")

    # -------------------------------------------------------------------------
    # Lifecycle Control
    # -------------------------------------------------------------------------
    def start(self):
        """Starts background buffer worker and disk writer worker."""
        if self._is_running:
            return

        self._stop_event.clear()
        self._is_running = True

        self._buffer_thread = threading.Thread(
            target=self._buffer_worker, name="Visionix-BufferWorker", daemon=True
        )
        self._writer_thread = threading.Thread(
            target=self._writer_worker, name="Visionix-DiskWriter", daemon=True
        )

        self._buffer_thread.start()
        self._writer_thread.start()
        logger.info(
            f"IncidentRecordingManager started (pre={self.pre_buffer_seconds}s, post={self.post_record_seconds}s, dir={self.output_dir})"
        )

    def stop(self):
        """Stops background workers gracefully and flushes any active recording."""
        if not self._is_running:
            return

        logger.info("Stopping IncidentRecordingManager...")
        self._stop_event.set()

        # Finalize and dispatch any active session before exiting
        with self._session_lock:
            if self._active_session is not None:
                logger.info(f"Flushing active incident {self._active_session['id']} on shutdown.")
                session_copy = dict(self._active_session)
                self._active_session = None
                try:
                    self._writer_queue.put_nowait(session_copy)
                except queue.Full:
                    self._write_incident_direct(session_copy)

        # Unblock worker loops
        try:
            self._raw_queue.put_nowait(None)
        except Exception:
            pass
        try:
            self._writer_queue.put_nowait(None)
        except Exception:
            pass

        if self._buffer_thread and self._buffer_thread.is_alive():
            self._buffer_thread.join(timeout=2.0)
        if self._writer_thread and self._writer_thread.is_alive():
            self._writer_thread.join(timeout=4.0)

        self._is_running = False
        logger.info("IncidentRecordingManager stopped.")

    # -------------------------------------------------------------------------
    # Frame Ingestion (Non-blocking handoff from _capture_loop)
    # -------------------------------------------------------------------------
    def push_raw_frame(self, frame: np.ndarray, timestamp: Optional[float] = None):
        """
        Non-blocking handoff called directly from _capture_loop.
        Never performs JPEG compression or disk operations in this call.
        """
        if not self._is_running or frame is None:
            return

        ts = timestamp if timestamp is not None else time.time()
        try:
            self._raw_queue.put_nowait((ts, frame))
        except queue.Full:
            # Drop frame rather than blocking the real-time camera capture loop
            pass

    # -------------------------------------------------------------------------
    # Buffer Worker (Compresses JPEG, maintains 20s ring, collects post frames)
    # -------------------------------------------------------------------------
    def _buffer_worker(self):
        encode_params = [int(cv2.IMWRITE_JPEG_QUALITY), self.jpeg_quality]

        while not self._stop_event.is_set():
            try:
                item = self._raw_queue.get(timeout=0.2)
            except queue.Empty:
                continue

            if item is None:
                break

            ts, frame = item
            if frame is None or not isinstance(frame, np.ndarray):
                continue

            h, w = frame.shape[:2]
            ok, jpeg = cv2.imencode(".jpg", frame, encode_params)
            if not ok:
                continue
            jpeg_bytes = jpeg.tobytes()

            # 1. Update rolling pre-buffer
            with self._buffer_lock:
                self._pre_buffer.append((ts, jpeg_bytes, w, h))
                cutoff = ts - self.pre_buffer_seconds
                while self._pre_buffer and self._pre_buffer[0][0] < cutoff:
                    self._pre_buffer.popleft()

            # 2. Check active post-event recording session
            completed_session = None
            with self._session_lock:
                if self._active_session is not None:
                    self._active_session["post_frames"].append((ts, jpeg_bytes, w, h))
                    # Check if post-event duration is reached
                    if ts >= self._active_session["end_time"]:
                        completed_session = dict(self._active_session)
                        self._active_session = None

            # 3. If session completed, dispatch to disk writer
            if completed_session is not None:
                self._dispatch_to_writer(completed_session)

    def _dispatch_to_writer(self, session: Dict[str, Any]):
        """Dispatches completed session to disk writer queue with emergency fallback."""
        try:
            self._writer_queue.put_nowait(session)
            logger.info(
                f"Incident {session['id']} sent to disk writer queue (pre={len(session['pre_frames'])}, post={len(session['post_frames'])})"
            )
        except queue.Full:
            logger.warning(f"Disk writer queue full. Starting emergency write for {session['id']}")
            emergency_thread = threading.Thread(
                target=self._write_incident_direct,
                args=(session,),
                name=f"EmergencyWriter-{session['id']}",
                daemon=True,
            )
            emergency_thread.start()

    # -------------------------------------------------------------------------
    # Threat Trigger Logic (Weapon & Future Fight Detection)
    # -------------------------------------------------------------------------
    def trigger_incident(
        self,
        threat_type: str,
        camera_id: str = "Zone 1 - Entrance",
        details: Optional[Any] = None,
    ) -> bool:
        """
        Triggers an incident recording when a threat (weapon, fight, etc.) is detected.

        - If no session is active: snapshots pre-buffer, starts post-recording.
        - If a session is already active: merges new threat types and extends duration.
        - Returns True if a new incident was initiated; False if merged or throttled.
        """
        if not self._is_running:
            return False

        now = time.time()
        threat_clean = str(threat_type).lower().strip()

        with self._session_lock:
            # Case 1: An incident is already actively recording
            if self._active_session is not None:
                # Merge threat type
                self._active_session["threat_types"].add(threat_clean)
                if details:
                    self._active_session["details"].append(details)

                # Extend post-recording window up to max_incident_duration
                extended_end = now + self.post_record_seconds
                max_allowed = self._active_session["trigger_time"] + self.max_incident_duration
                self._active_session["end_time"] = min(extended_end, max_allowed)
                return False

            # Case 2: Cooldown check between separate incidents
            if now - self._last_trigger_time < self.cooldown_seconds:
                return False

            # Case 3: Start new incident recording
            # Atomically snapshot the pre-event buffer
            with self._buffer_lock:
                pre_snapshot = list(self._pre_buffer)

            incident_id = f"INC-{int(now)}-{uuid.uuid4().hex[:6].upper()}"
            self._active_session = {
                "id": incident_id,
                "threat_types": {threat_clean},
                "primary_threat": threat_clean,
                "camera_id": camera_id,
                "trigger_time": now,
                "trigger_iso": datetime.now(timezone.utc).isoformat(),
                "end_time": now + self.post_record_seconds,
                "pre_frames": pre_snapshot,
                "post_frames": [],
                "details": [details] if details else [],
            }
            self._last_trigger_time = now
            logger.info(
                f"[TRIGGER] Incident {incident_id} initiated for threat='{threat_clean}' on '{camera_id}' (pre-frames={len(pre_snapshot)})"
            )
            return True

    def trigger_weapon(
        self,
        camera_id: str = "Zone 1 - Entrance",
        confidence: float = 0.85,
        details: Optional[Any] = None,
    ) -> bool:
        """Convenience method for weapon detections."""
        return self.trigger_incident("weapon", camera_id=camera_id, details=details)

    def trigger_fight(
        self,
        camera_id: str = "Zone 1 - Entrance",
        confidence: float = 0.85,
        details: Optional[Any] = None,
    ) -> bool:
        """
        Future-ready interface for fight detection model.
        When C3D/SlowFast fight model is activated, call this method.
        """
        return self.trigger_incident(
            "fight", camera_id=camera_id, details={"confidence": confidence, "extra": details}
        )

    # -------------------------------------------------------------------------
    # Disk Writer Worker (Encodes MP4 video & updates manifest.json)
    # -------------------------------------------------------------------------
    def _writer_worker(self):
        while not self._stop_event.is_set():
            try:
                session = self._writer_queue.get(timeout=0.5)
            except queue.Empty:
                continue

            if session is None:
                break

            try:
                self._write_incident_direct(session)
            except Exception as e:
                logger.error(f"Error writing incident video: {e}", exc_info=True)

    @staticmethod
    def _get_ffmpeg_bin() -> Optional[str]:
        """Locates FFmpeg binary from imageio_ffmpeg or system PATH."""
        try:
            import imageio_ffmpeg
            exe = imageio_ffmpeg.get_ffmpeg_exe()
            if exe and os.path.exists(exe):
                return exe
        except Exception:
            pass

        sys_ffmpeg = shutil.which("ffmpeg")
        if sys_ffmpeg and os.path.exists(sys_ffmpeg):
            return sys_ffmpeg
        return None

    def _write_incident_direct(self, session: Dict[str, Any]):
        """
        Compiles JPEG frames into a browser-compatible H.264 MP4 with faststart.
        Uses direct FFmpeg image2pipe for maximum speed and compatibility.
        Falls back to OpenCV VideoWriter if FFmpeg is unavailable.
        """
        incident_id = session["id"]
        pre_frames = session.get("pre_frames", [])
        post_frames = session.get("post_frames", [])
        all_frames = sorted(pre_frames + post_frames, key=lambda x: x[0])

        if not all_frames:
            logger.warning(f"No frames available for incident {incident_id}, skipping MP4 output.")
            return

        threat_list = sorted(list(session.get("threat_types", {"incident"})))
        threat_slug = "_".join(threat_list)
        time_tag = datetime.fromtimestamp(session["trigger_time"]).strftime("%Y%m%d_%H%M%S")
        filename = f"{threat_slug}_{time_tag}_{incident_id}.mp4"
        file_path = os.path.join(self.output_dir, filename)

        # Dynamic Effective FPS calculation
        first_ts = all_frames[0][0]
        last_ts = all_frames[-1][0]
        time_span = max(0.2, last_ts - first_ts)
        calculated_fps = len(all_frames) / time_span
        # Normalize FPS to standard range (10 - 30) for smooth HTML5 video playback
        effective_fps = max(10.0, min(30.0, round(calculated_fps, 2)))

        target_w, target_h = all_frames[0][2], all_frames[0][3]

        ffmpeg_bin = self._get_ffmpeg_bin()
        encoded_with_ffmpeg = False
        written_count = 0

        # Method 1: Direct FFmpeg image2pipe with H.264 (yuv420p) and +faststart
        if ffmpeg_bin:
            try:
                cmd = [
                    ffmpeg_bin,
                    "-y",
                    "-f", "image2pipe",
                    "-vcodec", "mjpeg",
                    "-framerate", str(effective_fps),
                    "-i", "-",
                    "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2",
                    "-c:v", "libx264",
                    "-preset", "veryfast",
                    "-crf", "23",
                    "-pix_fmt", "yuv420p",
                    "-movflags", "+faststart",
                    file_path,
                ]
                proc = subprocess.Popen(
                    cmd,
                    stdin=subprocess.PIPE,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                for ts, jpeg_bytes, w, h in all_frames:
                    proc.stdin.write(jpeg_bytes)
                    written_count += 1
                proc.stdin.close()
                proc.wait(timeout=60)

                if proc.returncode == 0 and os.path.exists(file_path) and os.path.getsize(file_path) > 1000:
                    encoded_with_ffmpeg = True
                    logger.info(
                        f"Encoded H.264 (AVC) video with faststart via FFmpeg: {filename} ({written_count} frames, {effective_fps} fps)"
                    )
                else:
                    logger.warning(
                        f"FFmpeg encoding exited with code {proc.returncode}, falling back to OpenCV VideoWriter."
                    )
            except Exception as e:
                logger.warning(f"Direct FFmpeg encoding encountered error: {e}, falling back to OpenCV.")

        # Method 2: Fallback to OpenCV VideoWriter
        if not encoded_with_ffmpeg:
            written_count = 0
            writer = None
            for codec in ["avc1", "H264", "mp4v"]:
                try:
                    fourcc = cv2.VideoWriter_fourcc(*codec)
                    w_cand = cv2.VideoWriter(file_path, fourcc, effective_fps, (target_w, target_h))
                    if w_cand.isOpened():
                        writer = w_cand
                        logger.info(f"Using OpenCV VideoWriter with codec: {codec}")
                        break
                except Exception:
                    continue

            if writer is None or not writer.isOpened():
                logger.error(f"Failed to open any OpenCV VideoWriter for {file_path}")
                return

            try:
                for ts, jpeg_bytes, w, h in all_frames:
                    frame_bgr = cv2.imdecode(np.frombuffer(jpeg_bytes, np.uint8), cv2.IMREAD_COLOR)
                    if frame_bgr is None:
                        continue
                    if (w, h) != (target_w, target_h):
                        frame_bgr = cv2.resize(frame_bgr, (target_w, target_h))
                    writer.write(frame_bgr)
                    written_count += 1
            finally:
                writer.release()

            # If OpenCV wrote mp4v and FFmpeg is available, convert to browser-compatible H.264
            if ffmpeg_bin and os.path.exists(file_path):
                self._remux_to_h264_faststart(ffmpeg_bin, file_path)

        file_size = os.path.getsize(file_path) if os.path.exists(file_path) else 0

        # Construct incident metadata
        meta = {
            "id": incident_id,
            "filename": filename,
            "videoUrl": f"/recordings/{filename}",
            "threatTypes": threat_list,
            "primaryThreat": session.get("primary_threat", threat_list[0]),
            "cameraId": session.get("camera_id", "Zone 1 - Entrance"),
            "timestamp": session.get("trigger_iso", datetime.now(timezone.utc).isoformat()),
            "createdAt": session.get("trigger_time", time.time()),
            "durationSeconds": round(time_span, 1),
            "preBufferSeconds": self.pre_buffer_seconds,
            "postRecordSeconds": self.post_record_seconds,
            "frameCount": written_count,
            "fps": effective_fps,
            "fileSizeBytes": file_size,
            "status": "completed",
            "codec": "h264",
            "pixelFormat": "yuv420p",
            "fastStart": True,
            "details": session.get("details", []),
        }

        self._append_to_manifest(meta)
        logger.info(
            f"Successfully saved incident {incident_id}: {filename} ({written_count} frames, {meta['durationSeconds']}s, {round(file_size / (1024*1024), 2)} MB)"
        )

    def _remux_to_h264_faststart(self, ffmpeg_bin: str, file_path: str):
        """Transcodes/remuxes an MP4 file into browser-compatible H.264 (yuv420p, faststart)."""
        tmp_path = file_path + ".tmp.mp4"
        cmd = [
            ffmpeg_bin,
            "-y",
            "-i", file_path,
            "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2",
            "-c:v", "libx264",
            "-preset", "veryfast",
            "-crf", "23",
            "-pix_fmt", "yuv420p",
            "-movflags", "+faststart",
            tmp_path,
        ]
        try:
            res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)
            if res.returncode == 0 and os.path.exists(tmp_path) and os.path.getsize(tmp_path) > 1000:
                os.replace(tmp_path, file_path)
                logger.info(f"Remuxed {file_path} to H.264 with +faststart.")
            else:
                if os.path.exists(tmp_path):
                    os.remove(tmp_path)
        except Exception as e:
            logger.warning(f"Failed to remux file to H.264: {e}")


    def _append_to_manifest(self, meta: Dict[str, Any]):
        """Safely updates manifest.json with the new completed recording."""
        with self._manifest_lock:
            entries = []
            if os.path.exists(self.manifest_path):
                try:
                    with open(self.manifest_path, "r", encoding="utf-8") as f:
                        entries = json.load(f)
                except Exception:
                    entries = []

            # Prepend newest incident
            entries = [meta] + [e for e in entries if e.get("id") != meta["id"]]

            # Write atomically using a temporary file
            tmp_path = self.manifest_path + ".tmp"
            try:
                with open(tmp_path, "w", encoding="utf-8") as f:
                    json.dump(entries, f, indent=2)
                if os.path.exists(self.manifest_path):
                    os.replace(tmp_path, self.manifest_path)
                else:
                    os.rename(tmp_path, self.manifest_path)
            except Exception as e:
                logger.error(f"Failed to update manifest.json: {e}")

    # -------------------------------------------------------------------------
    # Public Query & Management APIs
    # -------------------------------------------------------------------------
    def _safe_child_path(self, filename: str) -> Optional[str]:
        """Resolves filename strictly within output_dir, returning None on traversal or invalid names."""
        if not filename or not isinstance(filename, str):
            return None
        if "/" in filename or "\\" in filename or ".." in filename:
            return None
        safe_name = os.path.basename(filename)
        if safe_name != filename or safe_name in (".", "..", "manifest.json"):
            return None
        base_real = os.path.realpath(self.output_dir)
        target_real = os.path.realpath(os.path.join(base_real, safe_name))
        try:
            if os.path.commonpath([base_real, target_real]) == base_real and target_real != base_real:
                return target_real
        except ValueError:
            return None
        return None

    def get_recordings(self) -> List[Dict[str, Any]]:
        """Returns list of all completed incident recordings sorted by timestamp desc."""
        with self._manifest_lock:
            if not os.path.exists(self.manifest_path):
                return []
            try:
                with open(self.manifest_path, "r", encoding="utf-8") as f:
                    entries = json.load(f)
                # Verify that files actually exist safely inside output_dir
                valid_entries = []
                for item in entries:
                    file_path = self._safe_child_path(item.get("filename", ""))
                    if file_path and os.path.isfile(file_path):
                        valid_entries.append(item)
                return sorted(valid_entries, key=lambda x: x.get("createdAt", 0), reverse=True)
            except Exception as e:
                logger.error(f"Error reading manifest: {e}")
                return []

    def get_recording_by_id(self, incident_id: str) -> Optional[Dict[str, Any]]:
        recordings = self.get_recordings()
        for r in recordings:
            if r.get("id") == incident_id:
                return r
        return None

    def delete_recording(self, incident_id: str) -> bool:
        """Deletes video file and removes it from the manifest safely."""
        clean_id = str(incident_id or "").strip()
        if not clean_id or "/" in clean_id or "\\" in clean_id or ".." in clean_id:
            logger.warning(f"Rejected unsafe recording deletion identifier: {incident_id!r}")
            return False
        if os.path.basename(clean_id) != clean_id or clean_id in (".", "..", "manifest.json"):
            logger.warning(f"Rejected invalid recording deletion identifier: {incident_id!r}")
            return False

        with self._manifest_lock:
            if not os.path.exists(self.manifest_path):
                return False
            try:
                with open(self.manifest_path, "r", encoding="utf-8") as f:
                    entries = json.load(f)

                target = next(
                    (
                        e
                        for e in entries
                        if e.get("id") == clean_id
                        or e.get("filename") == clean_id
                        or (len(clean_id) >= 6 and e.get("id", "").endswith(clean_id))
                    ),
                    None,
                )
                if not target:
                    # Fallback direct deletion only for valid .mp4 files inside output_dir
                    if clean_id.lower().endswith(".mp4"):
                        target_file = self._safe_child_path(clean_id)
                        if target_file and os.path.isfile(target_file):
                            try:
                                os.remove(target_file)
                                return True
                            except Exception:
                                return False
                    return False

                target_id = target.get("id")
                file_path = self._safe_child_path(target.get("filename", ""))
                if file_path and os.path.isfile(file_path):
                    try:
                        os.remove(file_path)
                    except Exception as e:
                        logger.error(f"Failed to delete file {file_path}: {e}")

                remaining = [e for e in entries if e.get("id") != target_id]
                tmp_path = self.manifest_path + ".tmp"
                with open(tmp_path, "w", encoding="utf-8") as f:
                    json.dump(remaining, f, indent=2)
                os.replace(tmp_path, self.manifest_path)
                logger.info(f"Successfully deleted recording {target_id} from disk and manifest.")
                return True
            except Exception as e:
                logger.error(f"Error deleting recording {incident_id}: {e}")
                return False

    def is_recording(self) -> bool:
        """Returns True if an incident is currently in its active post-recording window."""
        with self._session_lock:
            return self._active_session is not None

    def get_status(self) -> Dict[str, Any]:
        with self._session_lock:
            active = self._active_session is not None
            current_incident = self._active_session["id"] if active else None
            threats = list(self._active_session["threat_types"]) if active else []

        with self._buffer_lock:
            buffer_frames = len(self._pre_buffer)

        return {
            "isRunning": self._is_running,
            "isRecordingActive": active,
            "currentIncidentId": current_incident,
            "activeThreats": threats,
            "bufferedFrames": buffer_frames,
            "preBufferSeconds": self.pre_buffer_seconds,
            "postRecordSeconds": self.post_record_seconds,
        }
