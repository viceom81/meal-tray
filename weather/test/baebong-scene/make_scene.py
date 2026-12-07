# 배봉초 배경 장면 만들기(C팀, 2026-12-07)
#   python3 weather/test/baebong-scene/make_scene.py [원본 사진] [출력 폴더] [--debug 폴더]
# 원본: 서울배봉초등학교 홈페이지 상단 사진(약 950x213 배너) → weather/schools/baebong/img/src/baebong_homepage_banner.png
# 하는 일
#  1) 가장자리 페이지 테두리(위 2줄·아래 1줄) 버리기, 약한 잡티 제거
#  2) 표어 글씨 지우기: 「꿈이 자라고 …」(하늘 위) → 하늘로, 「행복한 학교」(오른쪽 건물 지붕 위) → 같은 줄 띠 색(지붕)·한 층 아래 같은 칸(창문 윗부분)으로 메우기
#  3) 하늘 분리: 하늘 색 모형 + 위에서 이어진 영역 + 지붕선 아래 금지선 → 부드러운 알파, 테두리 색 오염 걷어내기
#  4) 땅(앞 도로)은 아래로, 옆은 사진/반복으로 이어 그리기(단순 확장, 생성 없음)
#  5) 변형(원본 하늘·맑음·흐림비·밤·눈·일러스트)과 크기(1920x1080·960·세로·폴드·엔진 판 형식)로 내보내기
# 좌표: 모든 그림은 「사진 좌표(sx, sy)」 한 판에서 잘라 키워요. 주 장면(1920x1080 무대): sx = 150 + X/S, sy = 2 + (Y-404)/S, S = 1920/797
import os, sys, math, json
import numpy as np
from PIL import Image, ImageFilter
import cv2
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
_args, _flags, _i = [], {}, 1
while _i < len(sys.argv):
    if sys.argv[_i].startswith('--'): _flags[sys.argv[_i][2:]] = sys.argv[_i + 1] if _i + 1 < len(sys.argv) else ''; _i += 2
    else: _args.append(sys.argv[_i]); _i += 1
SRC = _args[0] if len(_args) > 0 else os.path.join(ROOT, 'schools/baebong/img/src/baebong_homepage_banner.png')
OUT = _args[1] if len(_args) > 1 else os.path.join(ROOT, 'schools/baebong/img')
DBG = _flags.get('debug')
ONLY = _flags['only'].split(',') if 'only' in _flags else None
if DBG: os.makedirs(DBG, exist_ok=True)

# ── 주 장면 구도(무대 1920x1080) ──
CROP_X0, CROP_X1 = 150, 947          # 왼쪽 숲 조금 + 노란 별관 ~ 오른쪽 사진 끝(파란 계단 탑이 74% 자리)
S = 1920.0 / (CROP_X1 - CROP_X0)     # 2.409배
STRIP_Y = 404                         # 사진 맨 윗줄(sy=2)이 놓이는 무대 y
def st2src(X, Y): return CROP_X0 + X / S, 2 + (Y - STRIP_Y) / S
def src2st(x, y): return (x - CROP_X0) * S, STRIP_Y + (y - 2) * S

# ── 1) 원본 읽기 ──
im0 = Image.open(SRC).convert('RGB')
A0 = np.asarray(im0).astype(np.uint8)
H0, W0 = A0.shape[:2]
Y0, Y1 = 2, H0 - 1                   # 위 2줄·아래 1줄은 홈페이지 바탕색 테두리
den = cv2.fastNlMeansDenoisingColored(A0, None, 3, 3, 5, 15)   # JPEG 잡티만 살짝(확대 때 덜 번지게)
P = den.astype(np.float32)

# ── 2) 글씨 지우기 ──
yy, xx = np.mgrid[0:H0, 0:W0]
forced_sky = np.zeros((H0, W0), bool)
forced_sky[8:48, 645:W0] = True                       # 「꿈이 자라고 사랑이 싹트는」: 모두 하늘 위
SLOPE = 0.055                                         # 오른쪽 날개 건물 가로줄 기울기(오른쪽으로 내려감)
v = yy - SLOPE * (xx - 780)                           # 기울기 편 줄 번호
box2 = (xx >= 809) & (yy >= 50) & (yy <= 86)          # 「행복한 학교」 상자(글씨 x813~943, y54~84 + 테두리)
forced_sky |= box2 & (v < 61)                          # 지붕선 위는 하늘
rep = P.copy()
fix = box2 & (v >= 61)
ref_cols = (xx >= 778) & (xx <= 806)
# 지붕 띠(가로로 고른 색): 왼쪽 깨끗한 칸(x778~806)의 세로 줄 색을 기울기만큼 옮겨 맞춘 뒤 중앙값 → 줄 번호(소수)로 보간
vg = np.arange(56, 80, 0.25)
profs = []
for x in range(778, 807):
    vcol = np.arange(H0) - SLOPE * (x - 780)
    profs.append(np.stack([np.interp(vg, vcol, P[:, x, c]) for c in range(3)], 1))
prof = np.median(np.stack(profs), axis=0)              # (len(vg), 3)
band_t = fix & (v < 76)
for c in range(3): rep[..., c][band_t] = np.interp(v[band_t], vg, prof[:, c])
low = fix & (v >= 76)                                  # 처마·창문 윗부분: 바로 아래층 같은 칸(20줄 아래)을 그대로
ys, xs = np.nonzero(low)
rep[ys, xs] = P[np.clip(ys + 20, 0, H0 - 1), xs]
# 경계 2px 부드럽게
wfix = ndi.gaussian_filter(fix.astype(np.float32), 0.8)
wfix = np.maximum(wfix, fix * 1.0)[..., None]
P = P * (1 - wfix) + rep * wfix

# ── 3) 하늘 분리 ──
def lum(a): return a[..., 0] * 0.299 + a[..., 1] * 0.587 + a[..., 2] * 0.114
# 하늘 색 모형: 확실한 하늘 칸(위쪽 가운데)에서 줄마다 중앙값 → y 2차식, x 1차식
samp = np.zeros((H0, W0), bool)
samp[3:26, 470:640] = True; samp[3:40, 540:640] = True; samp[3:9, 650:940] = True; samp[48:52, 860:940] = True
c0 = np.median(P[3:20, 470:640].reshape(-1, 3), axis=0)
samp &= (np.linalg.norm(P - c0, axis=2) < 28)
X = np.stack([np.ones(samp.sum()), yy[samp], yy[samp] ** 2, xx[samp] / 100.0], 1)
coef = np.linalg.lstsq(X, P[samp], rcond=None)[0]       # (4,3)
def sky_photo(sx, sy):
    sx = np.clip(sx, 380, 946)                           # 사진 하늘이 있는 x 범위 밖은 끝 값 그대로(왼쪽 위가 하얗게 날지 않게)
    sy_c = np.clip(sy, -9999, 60)                       # 사진 하늘은 y 2~60 에서만 맞춘 식 → 위로는 천천히 밝아지다 멈춤
    base = coef[0] + np.multiply.outer(sy_c, coef[1]) + np.multiply.outer(sy_c ** 2, coef[2]) + np.multiply.outer(sx / 100.0, coef[3])
    top = coef[0] + coef[3] * (sx / 100.0)[..., None] if np.ndim(sx) else coef[0] + coef[3] * sx / 100.0
    k = np.clip((2 - sy) / 120.0, 0, 1)[..., None]     # 사진 위로 올라갈수록 맨 윗줄 색 쪽으로 + 조금 더 밝게
    up = top + np.array([6, 7, 9]) * k
    out = np.where((sy < 2)[..., None], base * 0 + up, base)
    return np.clip(out, 0, 255)
SKY0 = sky_photo(xx.astype(np.float32), yy.astype(np.float32))
d = np.linalg.norm(P - SKY0, axis=2)
mx, mn = P.max(2), P.min(2)
cand = (d < 17) & ((mx - mn) < 34) & (lum(P) > 185)
# 지붕선 아래로는 하늘 금지(흰 지붕이 하늘 색과 비슷해서): 사진 좌표 꺾은선
YMAX_PTS = [(0, 3), (205, 3), (212, 20), (300, 22), (330, 27), (460, 27), (461, 40), (520, 42), (521, 44), (640, 44), (641, 50),
            (700, 52), (738, 50), (776, 55), (808, 56), (948, 62)]
px_, py_ = zip(*YMAX_PTS)
ymax = np.interp(np.arange(W0), px_, py_)
cand &= (yy <= ymax[None, :]) | forced_sky
cand |= forced_sky
# 왼쪽 위 나무 사이 밝은 하늘 조각(위와 안 이어져도): 밝고 색이 옅으면 하늘(나무는 초록이라 안전)
loose = (yy <= np.minimum(ymax, 30)[None, :]) & (xx < 470) & (d < 30) & ((mx - mn) < 40) & (lum(P) > 175)
cand |= loose
forced_sky[2:8, 345:] = True; cand |= forced_sky
cand[:Y0] = False; cand[Y1:] = False
lab, n = ndi.label(cand)
keep = set(np.unique(lab[Y0][cand[Y0]])) | set(np.unique(lab[forced_sky & cand])) | set(np.unique(lab[loose & cand]))
keep.discard(0)
sky = np.isin(lab, list(keep))
sky = ndi.binary_opening(sky, iterations=1) | forced_sky
sky = ndi.binary_fill_holes(sky | (yy >= Y1) | (yy < Y0)) & (yy >= Y0) & (yy < Y1)   # 하늘 속 작은 구멍(새·전선 잡티) 메우기
# 하늘 속 나무(초록) 섬은 그대로 두기: 채운 구멍 중 초록·어두운 것은 되돌림
green = (P[..., 1] > P[..., 2] + 18) & (P[..., 1] >= P[..., 0] - 10)
holes = sky & ~ndi.binary_opening(cand, iterations=1) & ~forced_sky & (green | (lum(P) < 150))
sky &= ~holes
# 위에 닿은 숲(왼쪽 위) 꼭대기를 나무 윤곽처럼 둥글게(사진 틀에 잘린 직선이 하늘과 만나지 않게)
rng = np.random.default_rng(7)
top_fg = ~sky[Y0]
cut = np.zeros(W0)
bumps = np.zeros(W0)
xg = np.arange(W0)
for _ in range(60):
    cx = rng.uniform(0, 480); w = rng.uniform(4, 13); h = rng.uniform(2, 9)
    bumps = np.maximum(bumps, h * np.sqrt(np.clip(1 - ((xg - cx) / w) ** 2, 0, 1)))
cut = np.where(top_fg, 13 - bumps, 0).clip(0)
cut = np.where(top_fg, np.maximum(cut, 4), 0)
cut = ndi.uniform_filter1d(cut, 3)
cut[xg > 480] = 0
canopy = (yy < (Y0 + cut)[None, :]) & top_fg[None, :]
sky |= canopy
# 부드러운 알파: 확실한 하늘 0, 확실한 전경 1, 경계 1px 띠는 색 거리로
er = ndi.binary_erosion(sky, iterations=1); di = ndi.binary_dilation(sky, iterations=1)
alpha = np.where(sky, 0.0, 1.0)
band = di & ~er & ~forced_sky & ~canopy
alpha[band] = np.clip((d[band] - 8) / 26.0, 0, 1)
alpha[canopy] = 0
# 나무 윤곽 자른 곳은 0.7px 흐림
cz = ndi.gaussian_filter(canopy.astype(np.float32), 0.7)
alpha = np.minimum(alpha, 1 - cz * (yy < Y0 + 16))
# 왼쪽 위 나무 꼭대기: 잎 사이로 비치는 뿌연 하늘은 밝기로 걸러냄(밝을수록 투명)
Z = (xx >= 150) & (xx < 470) & (yy <= np.minimum(ymax, 30)[None, :])
lumkey = np.clip((200 - lum(P)) / 40.0, 0, 1)
alpha[Z] = np.minimum(alpha[Z], lumkey[Z])
alpha[:Y0] = 0; alpha[Y1:] = 0
# 테두리 색 오염(하늘 빛) 걷어내기: F = (C - (1-a)·Sky)/a
a3 = alpha[..., None]
F = np.where(a3 > 0.12, (P - (1 - a3) * SKY0) / np.maximum(a3, 1e-3), P)
F = np.clip(F, 0, 255)
# 알파 0 칸은 가까운 전경 색으로 채움(확대할 때 테두리 번짐 방지)
solid = alpha > 0.5
idx = ndi.distance_transform_edt(~solid, return_distances=False, return_indices=True)
F = np.where((alpha < 0.12)[..., None], F[idx[0], idx[1]], F)

if DBG:
    Image.fromarray(np.clip(P, 0, 255).astype(np.uint8)).resize((W0 * 3, H0 * 3), Image.NEAREST).save(DBG + '/repaired_x3.png')
    vis = np.clip(P, 0, 255).astype(np.uint8).copy(); vis[sky] = (vis[sky] * 0.3 + np.array([255, 0, 255]) * 0.7).astype(np.uint8)
    Image.fromarray(vis).resize((W0 * 3, H0 * 3), Image.NEAREST).save(DBG + '/skymask_x3.png')
    Image.fromarray((alpha * 255).astype(np.uint8)).resize((W0 * 3, H0 * 3), Image.NEAREST).save(DBG + '/alpha_x3.png')

# ── 4) 넓힌 사진 판(사진 좌표 그대로, 하늘 칸은 알파 0) ──
XL, XR, YT, YB = -60, 1160, -520, 800
EW, EH = XR - XL, YB - YT
FE = np.zeros((EH, EW, 3), np.float32); AE = np.zeros((EH, EW), np.float32)
def put(xs, ys, F_, A_):
    FE[ys - YT, xs - XL] = F_; AE[ys - YT, xs - XL] = A_
xin = np.arange(0, W0); yin = np.arange(Y0, Y1)
FE[Y0 - YT:Y1 - YT, 0 - XL:W0 - XL] = F[Y0:Y1]; AE[Y0 - YT:Y1 - YT, 0 - XL:W0 - XL] = alpha[Y0:Y1]
# 오른쪽 끝(사진 x947 넘어): 오른쪽 날개 건물을 창 간격(PER)만큼 옮겨 반복(가로줄 기울기도 이어서)
XE = 946                                                # 사진 오른쪽 끝 2줄은 살짝 흐려서 946 까지만 씀
def best_period():
    best = None
    for per in range(30, 100):
        dy = SLOPE * per
        a = P[86:112, XE - 70:XE].astype(np.float32)
        b = ndi.shift(P[:, :, :], (dy, 0, 0), order=1)[86:112, XE - 70 - per:XE - per]
        e = np.mean((a - b) ** 2)
        if best is None or e < best[0]: best = (e, per)
    return best[1]
PER = best_period()
for x in range(XE, XR):
    k = int(math.ceil((x - XE + 1) / PER)); xs_ = x - k * PER; dy = SLOPE * k * PER
    colF = np.stack([np.interp(np.arange(EH) - dy, np.arange(EH), FE[:, xs_ - XL, c]) for c in range(3)], 1)
    colA = np.interp(np.arange(EH) - dy, np.arange(EH), AE[:, xs_ - XL])
    FE[:, x - XL] = colF; AE[:, x - XL] = colA
# 왼쪽 끝(사진 x0 앞): 숲 칸(x2~24)을 거울로 이어 붙임
for x in range(XL, 2):
    t = (2 - x) % 44; xs_ = 2 + (t if t < 22 else 43 - t)
    FE[:, x - XL] = FE[:, xs_ - XL]; AE[:, x - XL] = AE[:, xs_ - XL]
# 땅(사진 아래 sy≥211): 맨 아래 6줄 평균을 가로로 흐린 뒤, 아래로 갈수록 도로 평균색으로
g0 = Y1 - YT                                            # 첫 빈 줄(사진 y212)
base = np.median(FE[g0 - 4:g0], 0)
road = np.median(base, 0) * np.array([0.95, 0.95, 0.97])
# 물건 밑동(기둥·안내판·화분)처럼 도로 색과 먼 칸은 도로 색으로 바꾼 뒤 넓게 흐림
far = np.linalg.norm(base - road, axis=1) > 28
base[far] = road
base = np.stack([ndi.gaussian_filter1d(base[:, c], 40, mode='nearest') for c in range(3)], 1)
for r in range(g0 - 5, EH):
    if r < g0:                                         # 마지막 5줄은 원본과 섞어 이음매를 줄임
        w = (r - (g0 - 6)) / 6.0 * 0.55
        FE[r] = FE[r] * (1 - w) + base * w; continue
    t = 1 - math.exp(-(r - g0) / 22.0)
    FE[r] = base * (1 - t) + road * t
    AE[r] = 1
# 맨 아래로 갈수록 아주 살짝 어둡게(땅이 앞으로 다가오는 느낌)
for r in range(g0, EH):
    FE[r] *= 1 - 0.10 * min(1, (r - g0) / 260.0)
FE = np.clip(FE, 0, 255)

# ── 밤 창문 불빛 지도(사진 좌표) ──
Pl = lum(P)
yel = (P[..., 0] > 165) & (P[..., 2] < 140) & (P[..., 0] - P[..., 2] > 55)
blu = (P[..., 2] > P[..., 0] + 25)
# 창 칸: 사진을 확대해 직접 잰 층(창 줄)과 기둥 사이 칸. 가로줄 기울기를 편 v 좌표로 적음
L = np.zeros((H0, W0), np.float32)
rng2 = np.random.default_rng(12)
modu = 0.5 + 0.5 * np.clip((Pl - 60) / 150.0, 0, 1)            # 유리(밝음)는 더 밝게, 창틀(어두움)은 어둡게
tree = (P[..., 1] - P[..., 2] > 45) & (P[..., 1] >= P[..., 0] - 30)   # 나무 잎(창 유리의 옅은 초록빛과 구별)
SECTIONS = [  # (기울기, 기준 x, 층 창 줄 [v0,v1], 칸 경계 x)
    (0.05, 480, [(60, 72), (88, 100), (108, 121), (125, 137)], [470, 498, 527, 552, 578, 603, 628, 654, 680, 697]),
    (0.055, 780, [(80, 91), (99, 111), (119, 131)], [779, 805, 843, 878, 912, 946]),
]
for sl, xr, floors, edges in SECTIONS:
    vv = yy - sl * (xx - xr)
    for (v0, v1) in floors:
        for i in range(len(edges) - 1):
            if rng2.random() > 0.42: continue
            m = (vv >= v0) & (vv <= v1) & (xx >= edges[i] + 2) & (xx <= edges[i + 1] - 2) & ~tree & (alpha > 0.95)
            L = np.maximum(L, m * modu)
glass = (xx >= 720) & (xx <= 758) & (yy >= 74) & (yy <= 135) & ~tree & (alpha > 0.95)
Lt = glass * (0.18 + 0.30 * modu)                              # 계단 탑 유리벽(복도 불빛)
LE = np.zeros((EH, EW), np.float32); LtE = np.zeros((EH, EW), np.float32)
LE[Y0 - YT:Y1 - YT, 0 - XL:W0 - XL] = L[Y0:Y1]; LtE[Y0 - YT:Y1 - YT, 0 - XL:W0 - XL] = Lt[Y0:Y1]

# ── 5) 2단 확대 준비(미리 2배, 곱한 알파로 테두리 번짐 없이) ──
PRE = 2
rgba = np.dstack([FE, AE * 255]).astype(np.uint8)
big = Image.fromarray(rgba, 'RGBA').convert('RGBa').resize((EW * PRE, EH * PRE), Image.LANCZOS)
big_rgb = big.convert('RGBA')
big_rgb = Image.merge('RGBA', list(big_rgb.convert('RGB').filter(ImageFilter.UnsharpMask(1.0, 35, 2)).split()) + [big_rgb.split()[3]]).convert('RGBa')
bigL = Image.fromarray((np.dstack([LE, LtE, np.zeros_like(LE)]) * 255).astype(np.uint8)).resize((EW * PRE, EH * PRE), Image.BILINEAR)

def render_fg(sx0, sy0, s, W, H):
    """사진 좌표 (sx0, sy0) 에서 s 배로 W×H 를 잘라 키운 전경(RGB 0~1, 알파 0~1, 불빛 2장)"""
    box = ((sx0 - XL) * PRE, (sy0 - YT) * PRE, (sx0 - XL + W / s) * PRE, (sy0 - YT + H / s) * PRE)
    im = big_rgb.resize((W, H), Image.LANCZOS, box=box).convert('RGBA')
    rgb = im.convert('RGB').filter(ImageFilter.UnsharpMask(1.2, 40 if s > 2 else 25, 2))
    a = np.asarray(im)[..., 3].astype(np.float32) / 255
    lm = np.asarray(bigL.resize((W, H), Image.BILINEAR, box=box)).astype(np.float32) / 255
    return np.asarray(rgb).astype(np.float32) / 255, a, lm[..., 0], lm[..., 1]

def src_y_map(sy0, s, W, H):
    return sy0 + (np.arange(H) + 0.5) / s

# ── 6) 하늘·변형 ──
ROOF_SY = 50.0                                          # 사진 지붕선 근처(하늘 띠 기준)
def grad(sy, top, hor, span=170.0, gamma=0.8):
    t = np.clip((ROOF_SY - sy) / span, 0, 1) ** gamma
    return np.array(hor)[None, :] / 255 * (1 - t[:, None]) + np.array(top)[None, :] / 255 * t[:, None]
def sky_for(var, sx0, sy0, s, W, H):
    sy = src_y_map(sy0, s, W, H)
    if var == 'day':
        sxv = sx0 + (np.arange(W) + 0.5) / s
        SX, SY = np.meshgrid(sxv, sy)
        return sky_photo(SX.astype(np.float32), SY.astype(np.float32)) / 255
    if var in ('clear', 'illust'): col = grad(sy, (118, 192, 242), (206, 234, 250), 190, 0.75)
    elif var == 'cloudy': col = grad(sy, (150, 160, 172), (196, 202, 208), 200, 0.9)
    elif var == 'night': col = grad(sy, (8, 16, 40), (34, 50, 86), 220, 0.7)
    elif var == 'snow': col = grad(sy, (184, 197, 212), (226, 232, 238), 200, 0.9)
    return np.broadcast_to(col[:, None, :], (H, W, 3)).copy()

def sat(rgb, k):
    g = (rgb * np.array([0.299, 0.587, 0.114])).sum(2, keepdims=True)
    return g + (rgb - g) * k
def grade(var, rgb, L, Lt):
    if var == 'day': return rgb
    if var in ('clear', 'illust'):
        o = rgb * np.array([0.985, 1.0, 1.035]); o = sat(o, 1.08); o = (o - 0.5) * 1.06 + 0.5 + 0.02
        return np.clip(o, 0, 1)
    if var == 'cloudy':
        o = sat(rgb, 0.6) * np.array([0.97, 0.99, 1.03]) * 0.82; o = (o - 0.45) * 0.95 + 0.45
        return np.clip(o, 0, 1)
    if var == 'snow':
        o = sat(rgb, 0.55) * np.array([0.95, 0.98, 1.06]) * 0.96 + 0.035
        return np.clip(o, 0, 1)
    if var == 'night':
        o = sat(rgb, 0.45) * np.array([0.15, 0.18, 0.30])
        warm = np.array([1.0, 0.80, 0.52]); cool = np.array([0.98, 0.90, 0.72])
        lw = np.clip(L * 1.0, 0, 1)[..., None]; lt = np.clip(Lt, 0, 1)[..., None]
        o = o * (1 - lw) + warm * lw
        o = o + cool * lt * 0.5
        return np.clip(o, 0, 1)
    return rgb

def illust(rgb):
    u8 = (np.clip(rgb, 0, 1) * 255).astype(np.uint8)
    h, w = u8.shape[:2]
    sm = cv2.resize(u8, (w // 2, h // 2), interpolation=cv2.INTER_AREA)
    sm = cv2.pyrMeanShiftFiltering(sm, 6, 22)                         # 색 덩어리 단순화
    sm = cv2.edgePreservingFilter(sm, flags=1, sigma_s=25, sigma_r=0.3)  # 붓질처럼 부드럽게(윤곽은 남김)
    o = cv2.resize(sm, (w, h), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255
    o = cv2.GaussianBlur(o, (0, 0), 0.7)
    o = sat(o, 1.12); o = o * 1.03 + 0.015
    return np.clip(o, 0, 1)

def compose(var, sx0, sy0, s, W, H, fg=None):
    rgb, a, L, Lt = fg if fg is not None else render_fg(sx0, sy0, s, W, H)
    o = grade(var, rgb, L, Lt)
    if var == 'illust': o = illust(o)
    sk = sky_for(var, sx0, sy0, s, W, H)
    out = o * a[..., None] + sk * (1 - a[..., None])
    if var == 'night':                                   # 창 불빛 번짐(살짝)
        glow = cv2.GaussianBlur(L + Lt * 0.6, (0, 0), max(2.0, 2.6 * s)) [..., None] * np.array([1.0, 0.78, 0.45]) * 0.35
        out = 1 - (1 - out) * (1 - np.clip(glow, 0, 1))
    n = np.random.default_rng(3).normal(0, 0.9 / 255, out.shape)     # 하늘·땅 띠 무늬(밴딩) 방지
    return np.clip(out + n, 0, 1), a

def save(img01, path, q=82, jpg=True, alpha=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    u8 = (np.clip(img01, 0, 1) * 255 + 0.5).astype(np.uint8)
    if alpha is not None:
        im = Image.fromarray(np.dstack([u8, (alpha * 255 + 0.5).astype(np.uint8)]), 'RGBA')
        im.save(path + '.webp', 'WEBP', quality=q, method=6, alpha_quality=90)
        im.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG).save(path + '.png', optimize=True)
        return
    im = Image.fromarray(u8)
    im.save(path + '.webp', 'WEBP', quality=q, method=6)
    if jpg:
        im.save(path + '.jpg', 'JPEG', quality=80, optimize=True, progressive=True, subsampling='4:2:0')

# ── 7) 내보내기 ──
VARS = ['day', 'clear', 'cloudy', 'night', 'snow', 'illust']
def want(v): return ONLY is None or v in ONLY
sx0m, sy0m = st2src(0, 0)
fg_main = render_fg(sx0m, sy0m, S, 1920, 1080)
for var in VARS:
    if not want(var): continue
    img, a = compose(var, sx0m, sy0m, S, 1920, 1080, fg_main)
    save(img, f'{OUT}/scene_{var}')
    small = cv2.resize(img.astype(np.float32), (960, 540), interpolation=cv2.INTER_AREA)
    save(small, f'{OUT}/960/scene_{var}_960')
    print('main', var)
# 투명 전경(하늘 0) — 낮·밤
if want('fg'):
    rgb, a, L, Lt = fg_main
    save(grade('day', rgb, L, Lt), f'{OUT}/fg_day', alpha=a)
    save(grade('night', rgb, L, Lt), f'{OUT}/fg_night', alpha=a)
    print('fg')
# 세로 화면용 따로 구도(탑 가운데쯤)
PORTRAIT = {
    'portrait_1080x1920': dict(W=1080, H=1920, s=3.0, sx0=558, top=870),
    'fold_1820x2048': dict(W=1820, H=2048, s=2.9, sx0=946 - 1820 / 2.9, top=989),
}
for name, g in PORTRAIT.items():
    sy0 = 2 - g['top'] / g['s']
    fgp = render_fg(g['sx0'], sy0, g['s'], g['W'], g['H'])
    for var in VARS:
        if var == 'day' or not want(var): continue
        img, _ = compose(var, g['sx0'], sy0, g['s'], g['W'], g['H'], fgp)
        save(img, f'{OUT}/portrait/{name}_{var}')
    print('portrait', name)
# 정문 환경 엔진 판 형식(무대에 1.2배로 깔리는 그림): 판 1600x1000 = 무대 (0,-60)~(1920,1140), 넓은 판 2400x1000 = 무대 x -480~2400, 높은 판 1600x2160 = 무대 y -756~1836
PLATES = {'plate': (0, -60, 1920, 1200, 1600, 1000), 'wide': (-480, -60, 2880, 1200, 2400, 1000), 'tall': (0, -756, 1920, 2592, 1600, 2160)}
for name, (X0, Yp0, Wst, Hst, Wo, Ho) in PLATES.items():
    sx0, sy0 = st2src(X0, Yp0); s = S * Wo / Wst
    fgp = render_fg(sx0, sy0, s, Wo, Ho)
    for var in ['clear', 'cloudy', 'night', 'snow']:
        if not want(var): continue
        img, _ = compose(var, sx0, sy0, s, Wo, Ho, fgp)
        save(img, f'{OUT}/engine/{name}_{var}', jpg=False)
    print('engine', name)
info = dict(S=S, CROP_X0=CROP_X0, STRIP_Y=STRIP_Y, PER=PER)
print(json.dumps(info))
