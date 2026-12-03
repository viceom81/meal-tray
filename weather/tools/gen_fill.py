"""상황판 장면 옆(가로)·위아래(세로) 확장 그림 만들기.
원본 1600x1000 그림 → wide/ (2400x1000: 양옆 400px씩) · tall/ (1600x2160: 위아래 580px씩)
규칙(그림 좌표):
  하늘(y<194): 가장자리에서 접어 비추기(왼쪽 [0,340) · 오른쪽 [1260,1600) — 가운데 탑을 안 넣어요)
  위층(194<=y<536): 창문 간격 250px 그대로 이어 반복(오른쪽은 국기봉을 지운 판에서)
  1층(536<=y<843): 왼쪽 가장자리 벽·창 [0,90) 을 접어 반복(180px, 오른쪽도 같은 것을 거울로), 차양 끝은 빼요
  땅(y>=843): 줄마다 가장자리 바닥색(가로줄 이음) — 이음매 30px 은 원래 그림에서 서서히
세로: 위는 하늘 맨 윗줄의 하늘 색(구름을 뺀 어두운 쪽 한 색)으로, 아래는 바닥 맨 아랫줄 색으로 — 이음매 80px 은 맨 끝 줄 색에서 서서히
"""
import sys, os
import numpy as np
from PIL import Image

EX = 400   # 가로 확장(그림 px) — 무대 480px
EY = 580   # 세로 확장(그림 px) — 무대 696px
SKY_Y, UP_Y, GR_Y, AW_Y, PV_Y = 194, 536, 843, 612, 843
P = 250

def fold(d, period):
    m = d % period
    return m if m < period // 2 else period - 1 - m

def col_map_left(y):
    """왼쪽 확장 칸 d(0..EX-1, 0이 이음매 바로 옆) → 원본 x"""
    out = np.zeros(EX, int)
    for d in range(EX):
        x = -1 - d
        if y < SKY_Y:
            v = fold(d, 680)  # [0,340)
        elif y < UP_Y:
            v = x % P
        else:
            v = fold(d, 180)  # [0,90)
            if y < AW_Y and v >= 76: v = 151 - v
        out[d] = v
    return out

def col_map_right(y):
    out = np.zeros(EX, int)
    for d in range(EX):
        if y < SKY_Y:
            v = 1599 - fold(d, 680)  # (1260,1600)
        elif y < UP_Y:
            v = 1350 + (d % P)
        else:
            v = fold(d, 180)  # 1층은 국기봉이 없는 왼쪽 가장자리 벽·창을 거울로 써요(창 높이·모양이 같아요)
            if y < AW_Y and v >= 76: v = 151 - v
        out[d] = v
    return out

MAPL = [col_map_left(y) for y in range(1000)]
MAPR = [col_map_right(y) for y in range(1000)]

def remove_pole(a):
    a = a.copy()
    a[194:536, 1546:1575] = a[194:536, 1296:1325]   # 위층: 창문 간격 250
    a[843:941, 1546:1575] = a[843:941, 1296:1325]     # 땅(국기봉 그림자)
    return a

def pave_flat(a, cols):
    # 줄마다 중앙값(가로 이음줄은 그대로 이어져요)
    return np.median(a[:, cols[0]:cols[1]].astype(float), axis=1)

def wide(a, kind):
    h, w, c = a.shape
    a = a.astype(float)
    src = remove_pole(a) if kind != 'season' else a
    out = np.zeros((h, w + 2 * EX, c))
    out[:, EX:EX + w] = a
    if kind == 'season':
        # 왼쪽 나무: 가장자리에서 비춰 한 그루 더(나무가 가장자리에서 잘려 보이지 않게) — 260px 뒤로는 비움, 오른쪽은 비움
        for d in range(260):
            px = a[:, d].copy()
            if d > 230: px[:, 3] *= (260 - d) / 30.0
            out[:, EX - 1 - d] = px
        return out
    flatL = pave_flat(a, (0, 40)); flatR = pave_flat(src, (1590, 1600))
    for y in range(h):
        out[y, EX - 1 - np.arange(EX)] = src[y, MAPL[y]]
        out[y, EX + w + np.arange(EX)] = src[y, MAPR[y]]
        if y >= PV_Y:
            t = np.clip(np.arange(EX) / 30.0, 0, 1)[:, None]
            mirL = src[y, np.minimum(np.arange(EX), w - 1)]
            mirR = src[y, np.maximum(w - 1 - np.arange(EX), 0)]
            out[y, EX - 1 - np.arange(EX)] = mirL * (1 - t) + flatL[y] * t
            out[y, EX + w + np.arange(EX)] = mirR * (1 - t) + flatR[y] * t
    return out

def tall(a, kind):
    h, w, c = a.shape
    a = a.astype(float)
    out = np.zeros((h + 2 * EY, w, c))
    out[EY:EY + h] = a
    if kind in ('season', 'lights'):
        return out
    if kind == 'stars':
        for u in range(EY):  # 하늘 띠 [0,190) 를 접어 위로 계속
            out[EY - 1 - u] = a[fold(u, 380)]
        return out
    tp = a[0:12].reshape(-1, c); lum = tp[:, :3] @ np.array([0.3, 0.59, 0.11]); o = np.argsort(lum)
    top = tp[o[int(len(o) * 0.15):int(len(o) * 0.35)]].mean(axis=0)  # 하늘 색(구름보다 어두운 쪽) 한 가지 — 구름 기둥이 생기지 않게
    bot = np.median(a[h - 12:h].reshape(-1, c), axis=0)
    def hblur(row, r=160):  # 가로로 크게 흐리게(구름 끝이 기둥처럼 위로 번지지 않게)
        k = np.ones(2 * r + 1) / (2 * r + 1)
        pad = np.pad(row, ((r, r), (0, 0)), mode='edge')
        return np.stack([np.convolve(pad[:, i], k, 'valid') for i in range(row.shape[1])], 1)
    r0, r1 = hblur(a[0]), hblur(a[h - 1])
    for u in range(EY):
        t = min(1.0, u / 80.0); t2 = min(1.0, u / 12.0)
        rt = a[0] * (1 - t2) + r0 * t2; rb = a[h - 1] * (1 - t2) + r1 * t2  # 첫 12줄 안에 흐린 색으로, 80줄 안에 한 색으로
        out[EY - 1 - u] = rt * (1 - t) + top * t
        out[EY + h + u] = rb * (1 - t) + bot * t
    return out

def save(arr, mode, path):
    arr = np.clip(np.rint(arr), 0, 255).astype(np.uint8)
    Image.fromarray(arr, mode).save(path, optimize=True)

def run(root, rel, kind):
    p = os.path.join(root, rel)
    im = Image.open(p)
    mode = 'RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB'
    a = np.array(im.convert(mode))
    d, f = os.path.split(p)
    for sub, fn in (('wide', wide), ('tall', tall)):
        od = os.path.join(d, sub); os.makedirs(od, exist_ok=True)
        save(fn(a, kind), mode, os.path.join(od, f))
    print(rel)

if __name__ == '__main__':
    # 사용: python3 weather/tools/gen_fill.py weather/img [이름 일부 ...]  (원본 그림을 바꾸면 다시 돌려요)
    root = sys.argv[1]
    only = sys.argv[2:]  # 일부만
    jobs = []
    for f in sorted(os.listdir(os.path.join(root, 'plates_tod'))):
        if f.endswith('.png'): jobs.append(('plates_tod/' + f, 'lights' if f == 'night_lights.png' else 'plate'))
    for f in sorted(os.listdir(os.path.join(root, 'plates'))):
        if f.endswith('.png'): jobs.append(('plates/' + f, 'plate'))
    for f in sorted(os.listdir(os.path.join(root, 'season'))):
        if f.endswith('.png'): jobs.append(('season/' + f, 'season'))
    jobs.append(('scene/stars.png', 'stars'))
    for rel, kind in jobs:
        if only and not any(o in rel for o in only): continue
        run(root, rel, kind)
