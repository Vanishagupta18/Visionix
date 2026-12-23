"""Visionix fight detection demo.

Usage:
    python demo.py --video my_video.mp4
    python demo.py --video my_video.mp4 --save output/result.mp4
    python demo.py --webcam            (laptop camera, press Q to quit)
    python demo.py --url http://192.168.1.5:8080/video   (phone via IP Webcam)
"""
import argparse
import os
from collections import deque

import cv2
import numpy as np

from fight_detector import FightDetector


def run_file(det, video, save):
    results, alert, fps = det.analyze_video(video)
    print(f"\nVideo: {video}")
    print("-" * 46)
    for s, e, p in results:
        flag = "FIGHT" if p >= det.threshold else "normal"
        print(f"{s:6.1f}s - {e:6.1f}s | P(Fight) = {p*100:5.1f}% | {flag}")
    print("-" * 46)
    hits = sum(p >= det.threshold for _, _, p in results)
    print(f"Windows above threshold ({det.threshold}): {hits}/{len(results)}")
    print("RESULT:", "ALERT - Fight detected!" if alert else "Normal - no fight detected")

    if save:
        os.makedirs(os.path.dirname(save) or ".", exist_ok=True)
        cap = cv2.VideoCapture(video)
        w, h = int(cap.get(3)), int(cap.get(4))
        out = cv2.VideoWriter(save, cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h))
        n = 0
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            t = n / fps
            cur = next((p for s, e, p in results if s <= t < e), results[-1][2])
            vis = frame.copy()  # never draw on the original frame
            fight = cur >= det.threshold
            color = (0, 0, 255) if fight else (0, 180, 0)
            cv2.rectangle(vis, (0, 0), (w, 40), color, -1)
            text = f"ALERT: FIGHT  P={cur*100:.0f}%" if fight else f"Normal  P(Fight)={cur*100:.0f}%"
            cv2.putText(vis, text, (10, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)
            out.write(vis)
            n += 1
        cap.release()
        out.release()
        print("Annotated video saved to:", save)


def run_webcam(det, source=0):
    cap = cv2.VideoCapture(source)
    if not cap.isOpened():
        raise IOError(f"Cannot open camera/stream: {source}")
    buf = deque(maxlen=48)   # ~recent frames
    probs = deque(maxlen=3)
    n, label = 0, "Normal"
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        small = cv2.resize(frame, (320, int(frame.shape[0] * 320 / frame.shape[1])))
        buf.append(cv2.cvtColor(small, cv2.COLOR_BGR2RGB))
        n += 1
        if len(buf) == buf.maxlen and n % 15 == 0:
            idx = np.linspace(0, len(buf) - 1, 16).astype(int)
            probs.append(det.predict_window([buf[i] for i in idx]))
            hits = sum(p >= det.threshold for p in probs)
            label = "ALERT: FIGHT" if hits >= min(det.min_hits, len(probs)) else "Normal"
        vis = frame.copy()
        color = (0, 0, 255) if label.startswith("ALERT") else (0, 180, 0)
        cv2.putText(vis, label, (10, 35), cv2.FONT_HERSHEY_SIMPLEX, 1, color, 2)
        cv2.imshow("Visionix Fight Detection (Q to quit)", vis)
        if cv2.waitKey(1) & 0xFF in (ord("q"), ord("Q")):
            break
    cap.release()
    cv2.destroyAllWindows()


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Visionix fight detection demo")
    ap.add_argument("--video", help="path to a video file")
    ap.add_argument("--webcam", action="store_true", help="use laptop camera")
    ap.add_argument("--url", help="live stream URL, e.g. IP Webcam: http://<phone-ip>:8080/video")
    ap.add_argument("--weights", default="models/visionix_binary_v2_best.pth")
    ap.add_argument("--threshold", type=float, default=0.65)
    ap.add_argument("--save", help="save annotated video to this path")
    a = ap.parse_args()
    det = FightDetector(a.weights, threshold=a.threshold)
    if a.url:
        run_webcam(det, a.url)
    elif a.webcam:
        run_webcam(det)
    elif a.video:
        run_file(det, a.video, a.save)
    else:
        ap.error("give --video <file>, --webcam or --url <stream>")
