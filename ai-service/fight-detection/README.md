# Visionix - Fight Detection (add-on)

Fight detection module for the Visionix AI crowd-monitoring project.
A **C3D** 3D-CNN video classifier **trained from scratch** (no pretrained weights).

- Classes: `Normal` (0), `Fight` (1)
- Input: 16 frames, 112x112 (letterboxed)
- Inference: sliding window (5 s window, 1 s step); **ALERT** if at least 2 windows have P(Fight) >= 0.65

## Training data (streamed, nothing stored locally)
- RWF-2000 (`DanJoshua/RWF-2000`, Hugging Face)
- Real Life Violence Dataset (`khoipd/Violence`, Hugging Face)

Held-out validation: 100+100 videos per source.

## Results
| Validation set | Accuracy |
|---|---|
| RWF-2000 | 78.5% (Normal 70%, Fight 87%) |
| RLVS | 91.5% (Normal 90%, Fight 93%) |

## Setup
```bash
pip install -r requirements.txt
```
Download `visionix_binary_v2_best.pth` (link from the team / GitHub Release) and place it in `models/`.

## Training (needs a GPU, e.g. free Colab T4)
```bash
pip install -r requirements-train.txt
python train.py --out-dir ./checkpoints --epochs 6
python train.py --resume models/visionix_binary_v2_best.pth --lr 5e-5   # continue from a checkpoint
```
Data is streamed/downloaded on the fly. `notebooks/training_notebook.ipynb` is the raw Colab history
(all experiments, including the abandoned 3-class version); `train.py` is the cleaned final pipeline.

## Run
```bash
python demo.py --video my_video.mp4
python demo.py --video my_video.mp4 --save output/result.mp4
python demo.py --webcam
```

## Use in code
```python
from fight_detector import FightDetector
det = FightDetector("models/visionix_binary_v2_best.pth", threshold=0.65)
results, alert, fps = det.analyze_video("clip.mp4")
```

## Honest limitations
- Validation uses the **same sources** as training, so those numbers are optimistic.
- On our own external test videos only about 13/18 were correct. Normal videos with fast motion (children playing, jogging) can trigger **false alarms**.
- Output probabilities are overconfident (often near 0% or 100%).
- The datasets have a visual style bias (e.g. CCTV-like fights vs. normal clips), which the model partly learns.
- Lazy `fc1` layer: always run a dummy forward pass **before** loading weights or creating the optimizer (handled in `load_model`).
- Trained from scratch on limited data and free Colab GPU time.

## Future work
- YOLO person boxes to highlight where the fight happens
- Flask API wrapper to join the team pipeline (Flask -> Node -> Socket.io -> dashboard)
- More diverse normal data, calibration, and a larger/pretrained backbone (out of scope for now)
