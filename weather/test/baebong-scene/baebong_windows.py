# 배봉초 그림(1600x1000)의 창문을 깨끗한 일정한 창으로 다시 그려 넣는 모듈
#   - make_plate_v2.py 가 불러 써요(제미나이 그림의 일그러진 창을 지우고 같은 자리에 직접 그린 창으로 교체).
#   - 창 모양: 배봉초 건물 창 관찰(홈페이지 사진) — 짙은 청록·회색 틀, 가로로 긴 창 한 칸에 유리 4칸(세로 창살 3개),
#     가운데 가로 띠(중간 틀)를 경계로 위는 유리, 아래는 가는 세로 난간 살, 창 밑에 얇은 턱.
#   - 낮: 하늘빛 유리 / 밤: 따뜻한 불빛(일부 꺼진 창) + 창살 선이 선명하게. 직접 그린 일러스트(학교 사진 안 씀).
import numpy as np, cv2
from PIL import Image, ImageDraw

SS = 4                                   # 슈퍼샘플링(부드러운 선)
FRAME = (50, 54, 64)                     # 창틀(짙은 청회색)
RAIL = (96, 102, 112)                    # 가운데 가로 띠(난간 윗틀)
BAR = (66, 72, 84)                       # 난간 세로 살
GLASS_T = (208, 230, 240); GLASS_B = (186, 212, 228)
SILL = (252, 240, 210); SILL_LINE = (150, 128, 90)
WHITE = (240, 244, 246); CREAM = (246, 242, 214)

# 위층 창(일정 크기 160x104, 세로 간격 153, 가로 간격 ≈273). x 는 왼쪽 가장자리.
WIN_W, WIN_H = 160, 104
ROW_TOP = [262, 416, 569]                # 3개 층 창 윗선
ROW_CLEAR = [(252, 371), (409, 524), (560, 611)]   # 옛 창·턱 지우는 세로 칸(띠·처마 선은 건드리지 않음)
UPPER_X = [174, 446, 720, 1266, 1520]    # 창 왼쪽 가장자리(가운데 간격 272·274·546=2×273 — 546 칸은 탑)
CLEAR_PAD = 100                          # 창 가운데 ±100 지움
CUT_Y = 611                              # 3층 창은 차양(전광판) 위까지만 보임
CANOPY_END = 1505                        # 차양은 x 1505 에서 끝나 오른쪽 맨 끝 3층 창은 끝까지 보임
END_TOP3 = 567                           # 그 창의 윗선(원본 그대로 567~671)
# 아래층(1층) 창: 옛 칸 그대로 안만 다시 그림 (x0, y0, w, h)
GROUND = [(283, 701, 64, 71), (1270, 702, 148, 74), (1530, 702, 80, 74)]
POLE = (1555, 1565, 195, 855)            # 깃대(앞에 있어서 원본 그대로 보존)
DOOR = [(197, 698, 26, 141), (227, 698, 26, 141)]   # 현관문 유리(밤 불빛용)


def wall_color(x, row_y):
    # 흰 벽 / 크림 벽 띠(원본 그림의 벽 색 띠): 크림 = 525~800, 1231~
    return CREAM if (525 <= x < 800 or x >= 1231) else WHITE


def _lerp(c0, c1, t):
    return tuple(int(round(c0[i] + (c1[i] - c0[i]) * t)) for i in range(3))


def _window_geom(x0, y0, w, h):
    """창 한 칸의 격자(좌표는 창 왼쪽 위 기준). 반환: 유리 칸 사각형 리스트, 틀 사각형 리스트, 난간 살 사각형 리스트"""
    ft = 4                                # 바깥틀 두께
    mt = 4                                # 세로 창살 두께
    n = 4 if w >= 110 else 2              # 유리 칸 수(큰 창 4칸, 작은 창 2칸)
    iw = w - 2 * ft
    pw = (iw - (n - 1) * mt) / n
    up_h = round(h * 0.44)                # 위쪽 유리 높이
    rail_y = ft + up_h                    # 가운데 가로 띠 위
    rail_h = 6 if h > 90 else 4
    low_y = rail_y + rail_h
    bot_y = h - ft
    panes_up, panes_low, mullions = [], [], []
    for i in range(n):
        px = ft + i * (pw + mt)
        panes_up.append((px, ft, px + pw, rail_y))
        panes_low.append((px, low_y, px + pw, bot_y))
        if i < n - 1:
            mullions.append((px + pw, ft, px + pw + mt, bot_y))
    bars = []
    per = 3 if n == 4 else 3             # 한 칸 안 난간 살 수
    for i in range(n):
        px = ft + i * (pw + mt)
        for k in range(1, per + 1):
            bx = px + pw * k / (per + 1)
            bars.append((bx - 1.1, low_y, bx + 1.1, bot_y))
    return dict(ft=ft, panes_up=panes_up, panes_low=panes_low, mullions=mullions, bars=bars,
                rail=(0, rail_y, w, rail_y + rail_h), rail_ext=3)


def draw_window(x0, y0, w, h, mode, lit=True, tone=0):
    """창 한 칸을 RGBA 조각으로 그려 반환(좌표 원점 = 창 왼쪽 위, 사방 PAD 여백).
    mode: 'day'(전부) / 'glass'(밤 불빛 층: 유리 칸만, 불 켠 색)"""
    PAD = 4
    W, H = w + 2 * PAD, h + 2 * PAD
    im = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    g = _window_geom(x0, y0, w, h)

    def R(x0_, y0_, x1_, y1_, col, a=255):
        d.rectangle([(x0_ + PAD) * SS, (y0_ + PAD) * SS, (x1_ + PAD) * SS - 1, (y1_ + PAD) * SS - 1], fill=col + (a,))

    if mode == 'day':
        R(0, 0, w, h, FRAME)                                      # 바깥틀(전체를 틀 색으로 깔고 유리를 뚫음)
        R(-g['rail_ext'], g['rail'][1], w + g['rail_ext'], g['rail'][3], RAIL)   # 가운데 띠는 양옆으로 살짝 나옴
        for r in g['panes_up'] + g['panes_low']:
            # 유리 위→아래 부드러운 그라데이션(칸 단위 세로 줄)
            ys = int(r[1]); ye = int(round(r[3]))
            for yy in range(ys, ye):
                t = (yy - 4) / max(1, h - 8)
                R(r[0], yy, r[2], yy + 1, _lerp(GLASS_T, GLASS_B, t + tone * 0.0))
        for b in g['bars']:
            R(b[0], b[1], b[2], b[3], BAR)
        # 유리 반사 빛(첫 칸에 비스듬히, 정문 그림과 같은 느낌)
        n = len(g['panes_up'])
        p = g['panes_up'][0]; q = g['panes_low'][0]
        hl = [((p[0] + 14 + PAD) * SS, (p[1] + PAD) * SS), ((p[0] + 22 + PAD) * SS, (p[1] + PAD) * SS),
              ((p[0] + 6 + PAD) * SS, (q[3] - 2 + PAD) * SS), ((p[0] + 0 + PAD) * SS, (q[3] - 2 + PAD) * SS)]
        hl_im = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(hl_im).polygon(hl, fill=(255, 255, 255, 70))
        # 반사 빛은 유리·난간 살 위에만(틀 위로 나가지 않게 마스크)
        mask = Image.new('L', im.size, 0); md = ImageDraw.Draw(mask)
        for r in g['panes_up'] + g['panes_low']:
            md.rectangle([(r[0] + PAD) * SS, (r[1] + PAD) * SS, (r[2] + PAD) * SS - 1, (r[3] + PAD) * SS - 1], fill=255)
        hl_a = np.array(hl_im)[..., 3].astype(np.float32) * (np.array(mask).astype(np.float32) / 255)
        hl_np = np.array(im).astype(np.float32)
        a = hl_a / 255.0
        for c in range(3):
            hl_np[..., c] = np.where(hl_np[..., 3] > 0, hl_np[..., c] * (1 - a) + 255 * a, hl_np[..., c])
        im = Image.fromarray(hl_np.astype(np.uint8), 'RGBA')
    else:  # 'glass': 밤 불빛 층(유리 칸만)
        base_top, base_bot = ((252, 222, 128), (244, 190, 92)) if lit else ((38, 52, 92), (30, 42, 78))
        for r in g['panes_up'] + g['panes_low']:
            ys = int(r[1]); ye = int(round(r[3]))
            for yy in range(ys, ye):
                t = (yy - 4) / max(1, h - 8)
                R(r[0], yy, r[2], yy + 1, _lerp(base_top, base_bot, t))
        for b in g['bars']:                                            # 난간 살 자리는 비워 둠(어두운 선으로 보임)
            d.rectangle([(b[0] + PAD) * SS, (b[1] + PAD) * SS, (b[2] + PAD) * SS - 1, (b[3] + PAD) * SS - 1], fill=(0, 0, 0, 0))
    return im.resize((W, H), Image.LANCZOS), PAD


def _paste(canvas, patch, x, y, keep=None):
    """RGBA 조각을 float 캔버스에 알파 합성. keep: 앞에 있는 물체(보존) 마스크 0~1"""
    px, py = int(x), int(y)
    pa = np.array(patch).astype(np.float32)
    ph, pw = pa.shape[:2]
    X0, Y0 = max(px, 0), max(py, 0); X1, Y1 = min(px + pw, canvas.shape[1]), min(py + ph, canvas.shape[0])
    if X1 <= X0 or Y1 <= Y0: return
    sub = pa[Y0 - py:Y1 - py, X0 - px:X1 - px]
    a = sub[..., 3:4] / 255.0
    if keep is not None:
        a = a * (1 - keep[Y0:Y1, X0:X1, None])
    canvas[Y0:Y1, X0:X1] = canvas[Y0:Y1, X0:X1] * (1 - a) + sub[..., :3] * a


def _keep_mask(A):
    """앞에 서 있는 물체(나무·깃대·안내판)는 창 그림에서 보존: 1 = 원본 유지"""
    H, W = A.shape[:2]
    f = A.astype(np.int16)
    tree = ((f[..., 1] > f[..., 0] + 12) & (f[..., 1] > f[..., 2] + 12)).astype(np.uint8)
    tree = cv2.morphologyEx(tree, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    Lg = f @ np.array([.299, .587, .114], np.float32)
    outline = ((Lg < 135).astype(np.uint8)) & cv2.dilate(tree, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))   # 나무 윤곽(짙은 선)
    tree = cv2.dilate(tree, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))) | outline
    keep = np.zeros((H, W), np.float32)
    keep[650:] = tree[650:]                                # 나무는 1층 높이(y>650)에서만
    px0, px1, py0, py1 = POLE
    keep[py0:py1, px0:px1] = 1.0                           # 깃대
    keep[768:800, 306:370] = 1.0                           # 왼쪽 안내판(창 아래쪽 겹침)
    return cv2.GaussianBlur(keep, (0, 0), 0.7)


def window_list():
    """(종류, x0, y0, w, h, 줄·열 번호) 전체 창 목록"""
    out = []
    for r, y0 in enumerate(ROW_TOP):
        for c, x0 in enumerate(UPPER_X):
            yy = END_TOP3 if (r == 2 and x0 >= CANOPY_END) else y0
            out.append(('up', x0, yy, WIN_W, WIN_H, r, c))
    for c, (x0, y0, w, h) in enumerate(GROUND):
        out.append(('ground', x0, y0, w, h, 3, c))
    return out


def lit_pattern(seed=7):
    rng = np.random.RandomState(seed)
    ws = window_list()
    return [bool(rng.rand() < 0.82) for _ in ws]


def redraw_day(A):
    """낮 그림: 위층 창을 지우고(벽색) 일정한 창으로 다시 그림, 1층 창은 안쪽을 다시 그림. 반환 uint8 RGB"""
    H, W = A.shape[:2]
    out = A.astype(np.float32).copy()
    keep = _keep_mask(A)
    # 1) 위층 옛 창·턱·그림자 지우기(벽 색으로)
    # 기준 벽 색은 원본에서 그 줄의 벽 한 점씩 뽑아 씀(미세한 색 차이까지 맞춤)
    for r, (cy0, cy1) in enumerate(ROW_CLEAR):
        sy = min(cy0 + 14, 330 if r == 0 else (470 if r == 1 else 585))
        for c, x0 in enumerate(UPPER_X):
            cx = x0 + WIN_W // 2
            xa, xb = max(cx - CLEAR_PAD, 0), min(cx + CLEAR_PAD, W)
            ye = (672 if (r == 2 and x0 >= CANOPY_END) else cy1 + 1)
            for x in range(xa, xb):
                col = wall_color(x, sy)
                out[cy0:ye, x] = np.array(col, np.float32)
    # 가운데 칸에는 깃대 보존
    # 2) 위층 새 창(+턱+아주 연한 둘레 그림자)
    for kind, x0, y0, w, h, r, c in window_list():
        if kind != 'up': continue
        patch, pad = draw_window(x0, y0, w, h, 'day')
        # 턱·둘레: 벽보다 약간 짙은 얇은 그림자 띠 → 턱
        sh = Image.new('RGBA', (w + 28, h + 22), (0, 0, 0, 0)); sd = ImageDraw.Draw(sh)
        wc = wall_color(x0 + w // 2, y0)
        shade = tuple(int(v * 0.935) for v in wc)
        sd.rectangle([2, 2, w + 25, h + 8], fill=shade + (255,))            # 연한 둘레
        _paste(out, sh, x0 - 14, y0 - 7 - 0)  # 둘레 그림자
        _paste(out, patch, x0 - pad, y0 - pad, None)
        # 턱: 창 아래 얇은 판
        sill = Image.new('RGBA', (w + 20, 6), SILL + (255,)); sdr = ImageDraw.Draw(sill)
        sdr.rectangle([0, 5, w + 19, 5], fill=SILL_LINE + (255,)); sdr.rectangle([0, 0, w + 19, 0], fill=SILL_LINE + (255,))
        _paste(out, sill, x0 - 10, y0 + h)
    # 3) 맨 윗줄(3층)은 차양 위까지만: 차양(y>=612) 부분은 원본 복원
    out[CUT_Y + 1:700, :CANOPY_END] = A[CUT_Y + 1:700, :CANOPY_END]
    # 4) 1층 창: 옛 칸 안을 새로 그림(나무·깃대·안내판은 보존)
    for kind, x0, y0, w, h, r, c in window_list():
        if kind != 'ground': continue
        patch, pad = draw_window(x0, y0, w, h, 'day')
        _paste(out, patch, x0 - pad, y0 - pad, None)
    # 5) 앞 물체 복원(나무·깃대·안내판) — 창 그림이 위에 덮이지 않게
    k = keep[..., None]
    out = out * (1 - k) + A.astype(np.float32) * k
    # 6) 창 그림자 외곽이 차양·띠를 침범한 곳 방지: 띠(노란 슬래브) 줄은 원본 복원
    for (sy0, sy1) in [(222, 252), (372, 408), (525, 561)]:
        out[sy0:sy1] = A[sy0:sy1].astype(np.float32)
    return np.clip(out, 0, 255).astype(np.uint8)


def night_glass_layers(A):
    """밤 불빛 층: (RGB float, alpha float 0~1) — 유리 칸만 따뜻한 빛(켠 창/끈 창), 현관문 유리 포함.
    앞 물체(나무·깃대)는 가려서 보존"""
    H, W = A.shape[:2]
    keep = _keep_mask(A)
    rgb = np.zeros((H, W, 3), np.float32)
    al = np.zeros((H, W), np.float32)
    pat = lit_pattern()
    for (kind, x0, y0, w, h, r, c), lit in zip(window_list(), pat):
        patch, pad = draw_window(x0, y0, w, h, 'glass', lit=lit)
        pa = np.array(patch).astype(np.float32)
        px, py = x0 - pad, y0 - pad
        ph, pw = pa.shape[:2]
        X0, Y0 = max(px, 0), max(py, 0); X1, Y1 = min(px + pw, W), min(py + ph, H)
        if X1 <= X0 or Y1 <= Y0: continue
        sub = pa[Y0 - py:Y1 - py, X0 - px:X1 - px]
        a = sub[..., 3] / 255.0
        if kind == 'up' and r == 2 and x0 < CANOPY_END:                # 3층은 차양 위까지만
            a[max(0, CUT_Y + 1 - Y0):, :] = 0
        rgb[Y0:Y1, X0:X1] = np.where(a[..., None] > 0, sub[..., :3], rgb[Y0:Y1, X0:X1])
        al[Y0:Y1, X0:X1] = np.maximum(al[Y0:Y1, X0:X1], a)
    # 현관문 유리(밤엔 켜 둠)
    for (x0, y0, w, h) in DOOR:
        for yy in range(y0, y0 + h):
            t = (yy - y0) / h
            rgb[yy, x0:x0 + w] = _lerp((252, 226, 140), (240, 188, 92), t)
        al[y0:y0 + h, x0:x0 + w] = 1.0
    al = al * (1 - keep)
    return rgb, al
