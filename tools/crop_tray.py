#!/usr/bin/env python3
"""배봉초 식판 사진(6칸 스테인리스 식판, 위에서 찍은 사진)을 칸별로 자른다.

배치(사진 기준):
  위1 위2 위3 위4   ← 작은 칸 4개
  밥(왼쪽 아래)  국(오른쪽 아래, 둥근 칸)

사용:
  python3 -I tools/crop_tray.py <입력 jpg> <출력 폴더> [--size 512] [--debug]
출력: <출력 폴더>/<입력이름>_<칸>.jpg  (칸: top1 top2 top3 top4 rice soup)
      표준출력에 JSON 한 줄(칸별 선명도·밝기·식판 찾기 성공 여부)

식판 찾기: 채도가 낮고 밝은 영역(스테인리스)의 가장 큰 덩어리 → 기울어진 사각형 → 똑바로 펴기.
찾기에 실패하면 사진 전체를 식판으로 보고 자른다(배봉초 사진은 식판이 화면의 90~100%).
"""
import argparse
import json
import os
import sys

import cv2
import numpy as np

# 똑바로 편 식판(가로:세로 = 4:3 근처) 안에서 칸의 비율 위치 (x0, y0, x1, y1)
SLOTS = {
    "top1": (0.03, 0.04, 0.27, 0.43),
    "top2": (0.27, 0.04, 0.51, 0.43),
    "top3": (0.51, 0.04, 0.75, 0.43),
    "top4": (0.75, 0.04, 0.98, 0.43),
    "rice": (0.03, 0.46, 0.57, 0.97),
    "soup": (0.57, 0.43, 0.98, 0.97),
}


def find_tray(img):
    h, w = img.shape[:2]
    scale = 800.0 / max(h, w)
    small = cv2.resize(img, (int(w * scale), int(h * scale)))
    hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
    mask = ((hsv[..., 1] < 55) & (hsv[..., 2] > 80)).astype(np.uint8) * 255
    k = cv2.getStructuringElement(cv2.MORPH_RECT, (25, 25))
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, k)
    cnts, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not cnts:
        return None
    c = max(cnts, key=cv2.contourArea)
    area = cv2.contourArea(c) / float(small.shape[0] * small.shape[1])
    if area < 0.45:
        return None
    rect = cv2.minAreaRect(c)
    box = cv2.boxPoints(rect) / scale
    return box, area


def order_box(box):
    s = box.sum(1)
    d = np.diff(box, axis=1).ravel()
    tl, br = box[np.argmin(s)], box[np.argmax(s)]
    tr, bl = box[np.argmin(d)], box[np.argmax(d)]
    return np.array([tl, tr, br, bl], dtype=np.float32)


def straighten(img):
    found = find_tray(img)
    h, w = img.shape[:2]
    if not found:
        return img, False, 0.0
    box, area = found
    src = order_box(box)
    tw = int(max(np.linalg.norm(src[1] - src[0]), np.linalg.norm(src[2] - src[3])))
    th = int(max(np.linalg.norm(src[3] - src[0]), np.linalg.norm(src[2] - src[1])))
    if tw < th:  # 세로로 잡혔으면 실패로 봄
        return img, False, area
    dst = np.array([[0, 0], [tw, 0], [tw, th], [0, th]], dtype=np.float32)
    m = cv2.getPerspectiveTransform(src, dst)
    return cv2.warpPerspective(img, m, (tw, th)), True, area


def square(crop, size):
    h, w = crop.shape[:2]
    s = min(h, w)
    y0, x0 = (h - s) // 2, (w - s) // 2
    return cv2.resize(crop[y0:y0 + s, x0:x0 + s], (size, size), interpolation=cv2.INTER_AREA)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("outdir")
    ap.add_argument("--size", type=int, default=512)
    ap.add_argument("--debug", action="store_true")
    a = ap.parse_args()
    img = cv2.imread(a.src)
    if img is None:
        print(json.dumps({"src": a.src, "error": "read failed"}))
        sys.exit(1)
    tray, ok, area = straighten(img)
    th, tw = tray.shape[:2]
    os.makedirs(a.outdir, exist_ok=True)
    stem = os.path.splitext(os.path.basename(a.src))[0]
    res = {"src": a.src, "trayFound": ok, "trayArea": round(area, 3), "slots": {}}
    dbg = tray.copy() if a.debug else None
    for name, (x0, y0, x1, y1) in SLOTS.items():
        X0, Y0, X1, Y1 = int(x0 * tw), int(y0 * th), int(x1 * tw), int(y1 * th)
        crop = tray[Y0:Y1, X0:X1]
        sq = square(crop, a.size)
        gray = cv2.cvtColor(sq, cv2.COLOR_BGR2GRAY)
        out = os.path.join(a.outdir, f"{stem}_{name}.jpg")
        cv2.imwrite(out, sq, [cv2.IMWRITE_JPEG_QUALITY, 90])
        res["slots"][name] = {
            "file": out,
            "sharp": round(float(cv2.Laplacian(gray, cv2.CV_64F).var()), 1),
            "bright": round(float(gray.mean()), 1),
        }
        if dbg is not None:
            cv2.rectangle(dbg, (X0, Y0), (X1, Y1), (0, 255, 255), 3)
            cv2.putText(dbg, name, (X0 + 8, Y0 + 40), cv2.FONT_HERSHEY_SIMPLEX, 1.2, (0, 255, 255), 3)
    if dbg is not None:
        cv2.imwrite(os.path.join(a.outdir, f"{stem}_debug.jpg"), dbg)
    print(json.dumps(res, ensure_ascii=False))


if __name__ == "__main__":
    main()
