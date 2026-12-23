"""Visionix - Fight Detection add-on (C3D, trained from scratch).

Classes: 0 = Normal, 1 = Fight.
Input to the model: (B, 3, 16, 112, 112).
"""
import cv2
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

LABELS = {0: "Normal", 1: "Fight"}


class C3D(nn.Module):
    """Simplified C3D (4 conv blocks), trained from scratch."""

    def __init__(self, num_classes=2):
        super().__init__()
        self.conv1 = nn.Conv3d(3, 64, kernel_size=3, padding=1)
        self.pool1 = nn.MaxPool3d(kernel_size=(1, 2, 2), stride=(1, 2, 2))
        self.conv2 = nn.Conv3d(64, 128, kernel_size=3, padding=1)
        self.pool2 = nn.MaxPool3d(kernel_size=2, stride=2)
        self.conv3 = nn.Conv3d(128, 256, kernel_size=3, padding=1)
        self.pool3 = nn.MaxPool3d(kernel_size=2, stride=2)
        self.conv4 = nn.Conv3d(256, 256, kernel_size=3, padding=1)
        self.pool4 = nn.MaxPool3d(kernel_size=2, stride=2)
        self.relu = nn.ReLU()
        self.dropout = nn.Dropout(0.5)
        self.fc1 = None  # created lazily on first forward pass
        self.fc2 = nn.Linear(512, num_classes)

    def forward(self, x):
        x = self.pool1(self.relu(self.conv1(x)))
        x = self.pool2(self.relu(self.conv2(x)))
        x = self.pool3(self.relu(self.conv3(x)))
        x = self.pool4(self.relu(self.conv4(x)))
        x = x.view(x.size(0), -1)
        if self.fc1 is None:
            self.fc1 = nn.Linear(x.size(1), 512).to(x.device)
        x = self.relu(self.fc1(x))
        x = self.dropout(x)
        return self.fc2(x)


def load_model(weights_path, device=None):
    device = device or ("cuda" if torch.cuda.is_available() else "cpu")
    model = C3D(num_classes=2).to(device)
    # IMPORTANT: dummy forward creates fc1 BEFORE loading the weights
    with torch.no_grad():
        model(torch.zeros(1, 3, 16, 112, 112, device=device))
    model.load_state_dict(torch.load(weights_path, map_location=device))
    model.eval()
    return model, device


def preprocess(frames_rgb):
    """16 RGB uint8 frames -> tensor (1, 3, 16, 112, 112).
    Letterbox: resize so max side = 112, pad the rest with black."""
    x = torch.from_numpy(np.stack(frames_rgb)).permute(0, 3, 1, 2).float() / 255.0
    _, _, h, w = x.shape
    scale = 112 / max(h, w)
    nh, nw = max(1, round(h * scale)), max(1, round(w * scale))
    x = F.interpolate(x, size=(nh, nw), mode="bilinear", align_corners=False)
    top, left = (112 - nh) // 2, (112 - nw) // 2
    x = F.pad(x, (left, 112 - nw - left, top, 112 - nh - top))
    return x.permute(1, 0, 2, 3).unsqueeze(0)


class FightDetector:
    def __init__(self, weights_path, threshold=0.65, min_hits=2, device=None):
        self.model, self.device = load_model(weights_path, device)
        self.threshold = threshold
        self.min_hits = min_hits

    @torch.no_grad()
    def predict_window(self, frames_rgb):
        """Returns P(Fight) for 16 RGB frames."""
        x = preprocess(frames_rgb).to(self.device)
        return F.softmax(self.model(x), dim=1)[0, 1].item()

    def analyze_video(self, path, window_sec=5, step_sec=1, max_width=320):
        """Sliding window over a video file.
        Returns (list of (start_sec, end_sec, p_fight), alert_bool, fps)."""
        cap = cv2.VideoCapture(path)
        if not cap.isOpened():
            raise IOError(f"Cannot open video: {path}")
        fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
        frames = []
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            h, w = frame.shape[:2]
            if w > max_width:
                frame = cv2.resize(frame, (max_width, int(h * max_width / w)),
                                   interpolation=cv2.INTER_AREA)
            frames.append(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
        cap.release()
        if len(frames) < 16:
            raise ValueError("Video is too short (need at least 16 frames).")

        win, step = max(16, int(fps * window_sec)), max(1, int(fps * step_sec))
        results = []
        start = 0
        while True:
            end = min(start + win, len(frames))
            idx = np.linspace(start, end - 1, 16).astype(int)
            p = self.predict_window([frames[i] for i in idx])
            results.append((start / fps, end / fps, p))
            if end >= len(frames):
                break
            start += step
        hits = sum(p >= self.threshold for _, _, p in results)
        alert = hits >= min(self.min_hits, len(results))
        return results, alert, fps
