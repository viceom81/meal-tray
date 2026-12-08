# 배봉초 새 배경(제미나이 v2 + 배봉 교표) → 엔진 판 12장(plate·wide·tall × clear·cloudy·night·snow)
#   python3 weather/test/baebong-scene/make_plate_v2.py [교표 넣은 1600x1000 그림] [--debug 폴더] [--suffix _nt]
#   --suffix _nt : 파일 이름 끝에 붙여 새 파일로 저장(옛 판은 그대로) 예) plate_clear_nt.webp (나무 지운 판 — test/baebong-scene/remove_trees.py)
# 하늘은 위에서 이어진 하늘색·구름을 찾아 따로 갈아 끼우고(흐림·눈·밤), 땅은 하단 띠로 이어 그려요(생성 없음).
import os, sys, json
import numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import baebong_windows as BW     # 창문을 깨끗한 일정한 창으로 다시 그림(실제 배봉초 창 모양)
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
SRC = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else os.path.join(ROOT, 'schools/baebong/img/src/baebong_gemini_v2_emblem.png')
DBG = sys.argv[sys.argv.index('--debug') + 1] if '--debug' in sys.argv else None
SUF = sys.argv[sys.argv.index('--suffix') + 1] if '--suffix' in sys.argv else ''
OUT = os.path.join(ROOT, 'schools/baebong/img/engine'); os.makedirs(OUT, exist_ok=True)
if DBG: os.makedirs(DBG, exist_ok=True)
A = cv2.cvtColor(cv2.imread(SRC), cv2.COLOR_BGR2RGB)
H, W = A.shape[:2]; assert (W, H) == (1600, 1000)
# 1) 제미나이 반짝이 표시 지우기(오른쪽 아래 마름모)
m = np.zeros((H, W), np.uint8)
cv2.fillPoly(m, [np.array([[1453, 830], [1488, 853], [1453, 888], [1418, 853]])], 255)
m = cv2.dilate(m, np.ones((9, 9), np.uint8))
# 같은 화단·바닥 줄을 왼쪽 70px 에서 복사해 붙임(번짐 없이 결이 이어지게)
SH = 70
src = np.roll(A, SH, axis=1)
bgr = cv2.cvtColor(A, cv2.COLOR_RGB2BGR); srcb = cv2.cvtColor(src, cv2.COLOR_RGB2BGR)
ys, xs = np.where(m > 0); cx, cy = int((xs.min() + xs.max()) / 2), int((ys.min() + ys.max()) / 2)
A = cv2.cvtColor(cv2.seamlessClone(srcb, bgr, m, (cx, cy), cv2.NORMAL_CLONE), cv2.COLOR_BGR2RGB)
# 1-2) 창문 다시 그리기(낮 그림 기준 — 밤은 아래에서 같은 격자에 불빛만 얹음)
A_RAW = A.copy()
A = BW.redraw_day(A)
# 1-3) 깃대: 원본의 흐릿한 얼룩(층 띠마다 번진 점)을 지우고 선명한 한 줄로 다시 그림
def clean_pole(A, x0=1556, x1=1565, y0=216, y1=846):
    A = A.copy()
    A[y0:y1, x0:x1] = (186, 186, 190)          # 기둥 몸통
    A[y0:y1, x0 - 1:x0] = (72, 72, 82)          # 왼쪽 윤곽
    A[y0:y1, x1:x1 + 1] = (72, 72, 82)          # 오른쪽 윤곽
    A[y0:y1, x0 + 1:x0 + 3] = (205, 205, 208)   # 빛 받는 줄
    return A
A = clean_pole(A)
# 2) 하늘 찾기: 어두운 윤곽선을 벽으로 두고 맨 윗줄에서 이어진 밝은 영역
f = A.astype(np.float32); L = f @ np.array([.299, .587, .114], np.float32)
wall = (L < 175).astype(np.uint8)
wall = cv2.dilate(wall, np.ones((3, 3), np.uint8))
free = (1 - wall).astype(np.uint8)
n, lab = cv2.connectedComponents(free, connectivity=4)
top = np.unique(lab[0:3, :]); top = top[top > 0]
sky = np.isin(lab, top)
# 하늘 안쪽 구멍(구름 그림자)은 메우되, 건물 흰 벽이 윤곽 틈으로 새면 안 되니 y 한계를 둠
sky = cv2.morphologyEx(sky.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)).astype(bool)
sky[:, :] &= (np.arange(H)[:, None] < 420)
alpha = cv2.GaussianBlur(sky.astype(np.float32), (0, 0), 1.2)
# 지붕선(정문 그림 좌표 1600x1000 꺾은선, 67px 간격)
roof = []
for x in range(0, 1600, 67):
    xs = slice(max(0, x - 6), min(W, x + 7)); ys = []
    for xx in range(xs.start, xs.stop):
        col = sky[:, xx]; nz = np.where(~col)[0]; ys.append(int(nz[0]) if len(nz) else H)
    roof.append([x, int(np.median(ys))])
roof.append([1599, roof[-1][1]])
json.dump(roof, open(os.path.join(HERE, 'v2_roof.json'), 'w'))
if DBG: cv2.imwrite(DBG + '/sky_mask.png', (alpha * 255).astype(np.uint8))
yy = np.arange(H, dtype=np.float32)[:, None, None]
def blend(base, skyimg, a=alpha): return base * (1 - a[..., None]) + skyimg * a[..., None]
def grad(top_c, bot_c, h=H, w=W):
    t = np.linspace(0, 1, h, dtype=np.float32)[:, None, None]
    return np.broadcast_to(np.array(top_c, np.float32) * (1 - t) + np.array(bot_c, np.float32) * t, (h, w, 3)).copy()
def tex(): return (L - cv2.GaussianBlur(L, (0, 0), 25))[..., None]    # 구름 결(밝은 덩이)
GROUND_Y = 842
def ground_mask():
    g = np.zeros((H, W), np.float32); g[GROUND_Y:, :] = 1
    return cv2.GaussianBlur(g, (0, 0), 2)[..., None]
def sat(img, k):
    g = img @ np.array([.299, .587, .114], np.float32); return g[..., None] + (img - g[..., None]) * k
# 3) 변형
V = {}
V['clear'] = f.copy()
c = f.copy(); c = sat(c, .72) * .93
sk = grad((150, 160, 172), (206, 211, 216)) + tex() * .55
V['cloudy'] = blend(c, sk)
s = sat(f, .8) * np.array([.96, .98, 1.03], np.float32)
sk = grad((184, 194, 208), (226, 232, 240)) + tex() * .45
s = blend(s, sk)
gm = ground_mask(); snowc = np.array([234, 239, 247], np.float32) + (L - 190)[..., None] * .25
s = s * (1 - gm * .78) + snowc * gm * .78
V['snow'] = s
n_ = sat(f, .6) * np.array([.27, .32, .50], np.float32)
sk = grad((8, 14, 38), (34, 52, 98))
n_ = blend(n_, sk)
# 창문 유리: 새로 그린 창 격자 그대로 유리 칸에만 따뜻한 불빛(일부는 꺼진 창) — 창살·난간 살은 어두운 선으로 남음
g_rgb, g_a = BW.night_glass_layers(A)
n_ = n_ * (1 - g_a[..., None]) + g_rgb * g_a[..., None]
lamp = ((L > 245) & (~sky) & (yy[..., 0] > 665) & (yy[..., 0] < 695)).astype(np.float32)
lamp[:, :500] = 0; lamp[:, 1100:] = 0                       # 현관 천장 등(x 510~1090)만 — 1층 창 둘레의 흰 점선은 제외
lamp = lamp[..., None]
n_ = n_ * (1 - lamp) + np.array([255, 236, 170], np.float32) * lamp
V['night'] = n_
# 4) 넓은 판(2400x1000): 양옆 400px 거울 이어 붙이기, 오른쪽 깃대 복사본은 지움
def widen(img):
    left = img[:, :400][:, ::-1]; right = img[:, -400:][:, ::-1]
    out = np.concatenate([left, img, right], 1).astype(np.uint8)
    m = np.zeros(out.shape[:2], np.uint8)
    m[180:900, 400 + 1600 + 32: 400 + 1600 + 52] = 255                   # 거울에 비친 깃대
    m[170:215, 400 + 1600 + 28: 400 + 1600 + 58] = 255
    return cv2.cvtColor(cv2.inpaint(cv2.cvtColor(out, cv2.COLOR_RGB2BGR), m, 6, cv2.INPAINT_TELEA), cv2.COLOR_BGR2RGB)
# 5) 높은 판(1600x2160): 위 580px 하늘 이어 그리기, 아래 580px 바닥 띠 거울 반복
def lengthen(img, key):
    img = img.astype(np.float32)
    topc = img[0:6].mean(0, keepdims=True)
    up = np.repeat(topc, 580, 0)
    if key in ('clear',):  # 하늘 위쪽은 살짝 짙게
        up = up * np.linspace(.94, 1.0, 580, dtype=np.float32)[:, None, None]
    strip = img[860:1000]; tiles = []; flip = True; need = 580
    while need > 0:
        t = strip[::-1] if flip else strip; tiles.append(t[::-1] if False else t); flip = not flip; need -= len(t)
    down = np.concatenate(tiles, 0)[:580]
    return np.concatenate([up, img, down], 0)
for k, v in V.items():
    v8 = np.clip(v, 0, 255).astype(np.uint8)
    for nm, img in (('plate', v8), ('wide', widen(v8)), ('tall', np.clip(lengthen(v8, k), 0, 255).astype(np.uint8))):
        Image.fromarray(img).save(os.path.join(OUT, '%s_%s%s.webp' % (nm, k, SUF)), quality=88, method=6)
    if DBG: Image.fromarray(v8).resize((800, 500)).save(DBG + '/%s.jpg' % k)
print('roof', roof)
