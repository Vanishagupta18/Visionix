"""Visionix - training script for the C3D fight detector (from scratch).

Data is STREAMED / downloaded on the fly, nothing is stored in the repo:
  - RWF-2000        (Hugging Face: DanJoshua/RWF-2000, streamed)
  - RLVS            (Hugging Face: khoipd/Violence, zip downloaded once)
Classes: 0 = Normal, 1 = Fight.

Needs a GPU (e.g. a free Colab T4). Example (Colab):
    !pip install -r requirements-train.txt
    !python train.py --out-dir /content/drive/MyDrive --epochs 6
Resume / fine-tune from an existing checkpoint:
    !python train.py --resume visionix_binary_v2_best.pth --lr 5e-5
"""
import argparse
import glob
import os
import random
import shutil
import time
import zipfile

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
import torch.optim as optim
import torch.optim.lr_scheduler as lr_scheduler
import torchcodec
from datasets import load_dataset
from huggingface_hub import hf_hub_download
from torch.utils.data import DataLoader, IterableDataset

from fight_detector import C3D


# ---------------------------------------------------------------- preprocessing
def prep_clip(frames_u8, size=112, train=False):
    """(T, C, H, W) uint8 -> (C, T, size, size) float.
    Train: 60% letterbox, 20% center-crop, 20% squash + h-flip + brightness.
    Eval: always letterbox (same as fight_detector.preprocess)."""
    x = frames_u8.float() / 255.0
    _, _, h, w = x.shape
    mode = "pad"
    if train:
        r = random.random()
        mode = "pad" if r < 0.6 else "crop" if r < 0.8 else "squash"
    if mode == "squash":
        x = F.interpolate(x, size=(size, size), mode="bilinear", align_corners=False)
    elif mode == "crop":
        s = min(h, w)
        t0, l0 = (h - s) // 2, (w - s) // 2
        x = F.interpolate(x[:, :, t0:t0 + s, l0:l0 + s], size=(size, size),
                          mode="bilinear", align_corners=False)
    else:
        scale = size / max(h, w)
        nh, nw = max(1, round(h * scale)), max(1, round(w * scale))
        x = F.interpolate(x, size=(nh, nw), mode="bilinear", align_corners=False)
        top, left = (size - nh) // 2, (size - nw) // 2
        x = F.pad(x, (left, size - nw - left, top, size - nh - top))
    if train:
        if random.random() < 0.5:
            x = torch.flip(x, dims=[3])
        x = (x * random.uniform(0.8, 1.2)).clamp(0, 1)
    return x.permute(1, 0, 2, 3)


def read_clip(decoder, train=False, num_frames=16):
    idx = np.linspace(0, len(decoder) - 1, num_frames).astype(int)
    return prep_clip(decoder.get_frames_at(idx).data, train=train)


# ---------------------------------------------------------------- datasets
class BinaryFightDataset(IterableDataset):
    """Alternates between sources (used for validation)."""

    def __init__(self, hf_fight=(), hf_normal=(), files_fight=(), files_normal=(), train=False):
        self.hf_fight, self.hf_normal = hf_fight, hf_normal
        self.files_fight, self.files_normal = files_fight, files_normal
        self.train = train

    def _hf(self, ds, label):
        for ex in ds:
            try:
                yield read_clip(ex["avi"], self.train), label
            except Exception:
                continue

    def _files(self, paths, label):
        for p in paths:
            try:
                yield read_clip(torchcodec.decoders.VideoDecoder(p), self.train), label
            except Exception:
                continue

    def __iter__(self):
        gens = [self._hf(self.hf_fight, 1), self._hf(self.hf_normal, 0),
                self._files(self.files_fight, 1), self._files(self.files_normal, 0)]
        while gens:
            for g in list(gens):
                try:
                    yield next(g)
                except StopIteration:
                    gens.remove(g)


class RandomMixDataset(BinaryFightDataset):
    """Random size-weighted mix of sources, so an epoch never ends with a
    single class (round-robin mixing caused all-Fight batches at epoch end)."""

    def __iter__(self):
        ff, fn = list(self.files_fight), list(self.files_normal)
        random.shuffle(ff)
        random.shuffle(fn)
        gens = [self._hf(self.hf_fight, 1), self._hf(self.hf_normal, 0),
                self._files(ff, 1), self._files(fn, 0)]
        left = [900, 900, len(ff), len(fn)]  # ~900 RWF clips per class
        while gens:
            i = random.choices(range(len(gens)), weights=left)[0]
            try:
                yield next(gens[i])
                left[i] = max(left[i] - 1, 1)
            except StopIteration:
                del gens[i]
                del left[i]


def build_data(rlvs_dir, batch_size):
    def is_fight(ex):
        return "Fight" in ex["__key__"] and "NonFight" not in ex["__key__"]

    def is_nonfight(ex):
        return "NonFight" in ex["__key__"]

    full = load_dataset("DanJoshua/RWF-2000", split="train", streaming=True)
    rwf_fight, rwf_normal = full.filter(is_fight), full.filter(is_nonfight)
    rwf_fight_val, rwf_fight_train = rwf_fight.take(100), rwf_fight.skip(100)
    rwf_normal_val, rwf_normal_train = rwf_normal.take(100), rwf_normal.skip(100)

    if not os.path.exists(rlvs_dir):
        zp = hf_hub_download(repo_id="khoipd/Violence", repo_type="dataset",
                             filename="Real_Life_Violence_Dataset.zip")
        with zipfile.ZipFile(zp) as z:
            z.extractall(rlvs_dir)
    base = os.path.join(rlvs_dir, "Real_Life_Violence_Dataset")
    rlvs_fight = sorted(glob.glob(os.path.join(base, "Violence", "*.mp4")))
    rlvs_normal = sorted(glob.glob(os.path.join(base, "NonViolence", "*.mp4")))
    assert rlvs_fight and rlvs_normal, "RLVS videos not found - check the download"
    random.seed(42)  # fixed split: the same 100+100 clips are always validation
    random.shuffle(rlvs_fight)
    random.shuffle(rlvs_normal)
    rf_val, rf_train = rlvs_fight[:100], rlvs_fight[100:]
    rn_val, rn_train = rlvs_normal[:100], rlvs_normal[100:]
    print(f"RLVS: Fight train {len(rf_train)} / val {len(rf_val)} | "
          f"Normal train {len(rn_train)} / val {len(rn_val)}")

    train_loader = DataLoader(
        RandomMixDataset(rwf_fight_train, rwf_normal_train, rf_train, rn_train, train=True),
        batch_size=batch_size)
    val_rwf = DataLoader(BinaryFightDataset(hf_fight=rwf_fight_val, hf_normal=rwf_normal_val),
                         batch_size=batch_size)
    val_rlvs = DataLoader(BinaryFightDataset(files_fight=rf_val, files_normal=rn_val),
                          batch_size=batch_size)
    return train_loader, val_rwf, val_rlvs


# ---------------------------------------------------------------- evaluation
def evaluate(model, loader, device):
    """Returns (accuracy, normal recall, fight recall, n) in percent."""
    model.eval()
    tp = tn = fp = fn = 0
    with torch.no_grad():
        for clips, labels in loader:
            preds = model(clips.to(device)).argmax(1).cpu()
            for t, p in zip(labels.tolist(), preds.tolist()):
                if t == 1 and p == 1:
                    tp += 1
                elif t == 0 and p == 0:
                    tn += 1
                elif t == 0 and p == 1:
                    fp += 1
                else:
                    fn += 1
    n = tp + tn + fp + fn
    return ((tp + tn) / n * 100 if n else 0,
            tn / (tn + fp) * 100 if (tn + fp) else 0,
            tp / (tp + fn) * 100 if (tp + fn) else 0, n)


def report(tag, model, loaders, device):
    (a1, n1, f1, _), (a2, n2, f2, _) = [evaluate(model, l, device) for l in loaders]
    print(f"{tag} RWF val: {a1:.1f}% (normal {n1:.0f}%, fight {f1:.0f}%) | "
          f"RLVS val: {a2:.1f}% (normal {n2:.0f}%, fight {f2:.0f}%)")
    return (a1 + a2) / 2


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default=".", help="where checkpoints are saved (e.g. Google Drive folder)")
    ap.add_argument("--resume", help="checkpoint (.pth) to start from")
    ap.add_argument("--epochs", type=int, default=6)
    ap.add_argument("--patience", type=int, default=3, help="stop after N epochs without improvement")
    ap.add_argument("--lr", type=float, default=5e-5)
    ap.add_argument("--batch-size", type=int, default=4)
    ap.add_argument("--rlvs-dir", default="RLVS_data")
    a = ap.parse_args()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print("Device:", device)
    assert device.type == "cuda", "No GPU found. In Colab: Runtime > Change runtime type > T4 GPU"
    os.makedirs(a.out_dir, exist_ok=True)
    best_path = os.path.join(a.out_dir, "visionix_binary_v2_best.pth")
    last_path = os.path.join(a.out_dir, "visionix_binary_v2_last.pth")

    train_loader, val_rwf, val_rlvs = build_data(a.rlvs_dir, a.batch_size)

    model = C3D(num_classes=2).to(device)
    with torch.no_grad():  # creates fc1 BEFORE the optimizer / load_state_dict
        model(torch.zeros(1, 3, 16, 112, 112).to(device))
    if a.resume:
        model.load_state_dict(torch.load(a.resume, map_location=device))
        print("Loaded checkpoint:", a.resume)
        if os.path.exists(best_path):  # keep a backup before anything gets overwritten
            shutil.copy(best_path, best_path.replace("_best.pth", "_good_backup.pth"))

    criterion = nn.CrossEntropyLoss()
    optimizer = optim.Adam(model.parameters(), lr=a.lr)
    scheduler = lr_scheduler.StepLR(optimizer, step_size=3, gamma=0.5)

    best_score = report("Start:", model, (val_rwf, val_rlvs), device)
    bad_epochs, step, t0 = 0, 0, time.time()

    for epoch in range(1, a.epochs + 1):
        model.train()
        recent_loss, recent_n = 0.0, 0
        for clips, labels in train_loader:
            clips, labels = clips.to(device), labels.to(device)
            optimizer.zero_grad()
            loss = criterion(model(clips), labels)
            loss.backward()
            optimizer.step()
            recent_loss += loss.item()
            recent_n += 1
            step += 1
            if step % 100 == 0:
                print(f"  epoch {epoch} | step {step} | loss (last 100) "
                      f"{recent_loss / recent_n:.4f} | {(time.time() - t0) / 60:.1f} min")
                recent_loss, recent_n = 0.0, 0
            if step % 300 == 0:
                torch.save(model.state_dict(), last_path)
        scheduler.step()

        score = report(f"=== Epoch {epoch}/{a.epochs} |", model, (val_rwf, val_rlvs), device)
        torch.save(model.state_dict(), last_path)
        if score > best_score:
            best_score, bad_epochs = score, 0
            torch.save(model.state_dict(), best_path)
            print("    -> new best model saved:", best_path)
        else:
            bad_epochs += 1
            if bad_epochs >= a.patience:
                print("No improvement, stopping early.")
                break

    print(f"Training complete. Best average validation accuracy: {best_score:.1f}%")


if __name__ == "__main__":
    main()
