#!/usr/bin/env python3
"""율이·별이 윗옷·겉옷·목도리 그림 만들기 (「오늘 뭐 입을까?」).

기본 몸 그림(img/dressup/chars/{yul,byeol}/base.svg)의 목·어깨·팔 자리에 맞춰 옷을 그려요.
 - 목둘레는 기본 몸의 흰 티셔츠 목선과 같은 곡선을 써서 살과 옷 사이가 뜨지 않아요.
 - 옷깃이 목에 드리우는 옅은 그림자까지 옷 그림에 들어 있어요.
 - 결과는 다른 층과 같은 580x960 판의 SVG(안에 webp)예요. manifest.json 의 bbox·cards 도 함께 고쳐요.

후드티·롱패딩·긴 양말·손가락장갑은 이 그림들을 바탕으로 more.mjs 가 만들어요(이 파일을 먼저 돌려요).

쓰는 법:  pip install pillow numpy scipy  →  python3 weather/tools/dress-tops/build.py [--only tshirt,padding]
"""
import argparse, base64, io, json, re
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.interpolate import splev, splprep
from scipy.ndimage import distance_transform_edt, gaussian_filter

CHARS = Path(__file__).resolve().parents[2] / 'img/dressup/chars'
S = 2                       # 1칸 = 2픽셀(기본 몸 그림과 같은 촘촘함)
W, H = 580, 960
Y0, Y1 = 0, 720             # 윗옷이 놓이는 높이만 계산해요
SS = 2                      # 가장자리를 매끄럽게 하려고 두 배로 그렸다가 줄여요

# 몸 치수: 가운데(cx)에서 옆으로 얼마(dx), 높이(y). 기본 몸 그림의 픽셀을 재서 적었어요(좌우 대칭).
BODY = {
    'yul': dict(
        cx=292, chin=208, jaw=199, neck=25.5,
        nk_out=(46, 226.5, 257), nk_in=(40, 226, 247.5),     # 목둘레 바깥·안쪽: (모서리 dx, 모서리 y, 가운데 아래 y)
        shoulder=[(46, 227), (66, 236), (86, 244)],
        outer=[(86, 244), (99, 252), (112, 274), (123, 302), (138, 342), (141, 385), (144, 430), (149, 470), (155, 500), (163, 522)],
        inner=[(83, 372), (92, 400), (103, 440), (115, 470), (125, 498), (130, 520)],
        torso=[(83, 372), (80, 400), (82, 430), (86, 465), (90, 500), (91, 514)],
        tee=[(86, 244), (99, 252), (112, 275), (124, 302), (140, 346)], tee_in=(91, 370),
        hood=dict(top=8, w=91, y=122, side=80), face=(59, 146, 71)),
    'byeol': dict(
        cx=291, chin=237, jaw=228, neck=23,
        nk_out=(41, 252.5, 274), nk_in=(36, 252, 266),
        shoulder=[(41, 253), (60, 260), (78, 268)],
        outer=[(78, 268), (92, 277), (102, 298), (113, 325), (126, 361), (129, 400), (132, 440), (135, 475), (141, 503), (148, 526)],
        inner=[(74, 386), (82, 415), (92, 445), (105, 478), (114, 502), (118, 524)],
        torso=[(74, 386), (74, 415), (77, 445), (81, 475), (85, 505), (86, 526)],
        tee=[(78, 268), (92, 277), (102, 298), (113, 325), (128, 364)], tee_in=(80, 385),
        hood=dict(top=44, w=98, y=160, side=97, drape=36), face=(60, 176, 70)),
}
COLOR = {
    'yul': dict(tshirt='#7DBFE9', longsleeve='#F1CF68', knit='#D98A66', cardigan='#7FA98C', windbreaker='#4192DB', padding='#4467A8', raincoat='#FFD23C', vest='#D2F23C', scarf='#DB4A42'),
    'byeol': dict(tshirt='#F8B2C6', longsleeve='#C9B6EE', knit='#F4EDDF', cardigan='#F6BCD0', windbreaker='#F2A65A', padding='#F0A6BD', raincoat='#FFD23C', vest='#D2F23C', scarf='#86CDBB'),
}


def rgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def spline(pts, n=160):
    p = np.array(pts, float)
    p = p[np.r_[True, np.abs(np.diff(p, axis=0)).sum(1) > 1e-6]]   # 겹친 점은 하나로
    if len(p) < 3: return np.linspace(p[0], p[-1], n)
    tck, _ = splprep(p.T, s=0, k=min(3, len(p) - 1))
    return np.array(splev(np.linspace(0, 1, n), tck)).T


class Sheet:
    """옷 한 벌을 겹쳐 그리는 판(미리 곱한 알파)."""

    def __init__(self, who):
        self.b, self.cx = BODY[who], BODY[who]['cx']
        self.h, self.w = (Y1 - Y0) * S, W * S
        self.rgb = np.zeros((self.h, self.w, 3)); self.a = np.zeros((self.h, self.w))
        self.yy, self.xx = np.mgrid[0:self.h, 0:self.w] / S
        self.yy += Y0

    # 좌표: side=-1 왼쪽, 1 오른쪽
    def P(self, pts, side=1): return [(self.cx + side * dx, y) for dx, y in pts]

    def mask(self, poly):
        k = S * SS
        im = Image.new('L', (W * k, (Y1 - Y0) * k), 0)
        ImageDraw.Draw(im).polygon([(x * k, (y - Y0) * k) for x, y in poly], fill=255)
        return np.asarray(im.resize((self.w, self.h), Image.BOX), float) / 255

    def stroke(self, pts, width, blur=0.0, taper=True):
        k = S * SS
        c = spline(pts, 90); im = Image.new('L', (W * k, (Y1 - Y0) * k), 0); d = ImageDraw.Draw(im)
        for i, (x, y) in enumerate(c):
            t = i / (len(c) - 1); r = width / 2 * (np.sin(np.pi * (0.12 + 0.76 * t)) if taper else 1)
            d.ellipse([(x - r) * k, (y - Y0 - r) * k, (x + r) * k, (y - Y0 + r) * k], fill=255)
        if len(c) > 1 and not taper: d.line([(x * k, (y - Y0) * k) for x, y in c], fill=255, width=max(1, int(width * k)))
        m = np.asarray(im.resize((self.w, self.h), Image.BOX), float) / 255
        return gaussian_filter(m, blur * S) if blur else m

    def over(self, color, alpha):
        color = np.broadcast_to(color, self.rgb.shape)
        self.rgb = color * alpha[..., None] + self.rgb * (1 - alpha[..., None])
        self.a = alpha + self.a * (1 - alpha)

    def part(self, m, color, shade=None, form=1.0, soft=9, line=1.25, light=(-.55, -.6), linec=None):
        """천 한 장: 둥근 느낌(form) + 주름(shade, 곱하는 값) + 옷 색을 어둡게 한 가는 테두리."""
        g = gaussian_filter(m, soft * S); gy, gx = np.gradient(g)
        n = (gx * -light[0] + gy * -light[1]) * soft * S * 2.0
        d = distance_transform_edt(m > .5) / S
        v = 1 - .13 * np.exp(-d / 5) * form - np.clip(n, -.5, .5) * -.34 * form
        v = np.clip(v, .62, 1.12)
        if shade is not None: v = v * shade
        base = np.where(v[..., None] <= 1, color * (v[..., None] ** np.array([1.0, 1.08, .96])), color + (255 - color) * (v[..., None] - 1) * 2.2)
        dark = linec if linec is not None else color * np.array([.50, .43, .45]) + 8
        ln = np.clip((line + .45 - d) / .9, 0, 1) * .82
        base = base * (1 - ln[..., None]) + dark * ln[..., None]
        self.over(np.clip(base, 0, 255), m)
        return m

    def tint(self, layer, color, alpha): self.over(color, layer * alpha * (self.a > 0))

    def skin_shadow(self, m, strength=.30, spread=3.2, up=2.0):
        """옷깃이 목에 드리우는 그림자 — 목 살 위에만."""
        b = self.b
        g = gaussian_filter(m, spread * S); g = np.roll(g, int(-up * S), 0)
        zone = (np.abs(self.xx - self.cx) < b['nk_in'][0]) & (self.yy > b['chin'] - 4)
        zone = gaussian_filter(zone.astype(float), .8 * S) * self.body
        al = np.clip(g * 1.5, 0, 1) * strength * zone * (1 - m)
        self.over(np.array([150., 84, 66]), al * (1 - self.a))


def neck_curve(cx, spec, n=60):
    dx, y, yb = spec; t = np.linspace(-1, 1, n)
    return np.c_[cx + dx * np.sign(t) * np.abs(t) ** .92, y + (yb - y) * (1 - np.abs(t) ** 2.5) ** .72]


def grow(pts, o, dy=0): return [(x + o, y + dy) for x, y in pts]


def body_poly(s, o, neck, hem, flare=0):
    b = s.b; pts = []
    sh = grow(b['shoulder'], 0, -o * .45); sh[0] = (neck[0], neck[1])
    arm = spline([(sh[-1][0] + o * .2, sh[-1][1]), (b['torso'][0][0] - 2 + o * .3, (sh[-1][1] + b['torso'][0][1]) / 2), (b['torso'][0][0] + o * .5, b['torso'][0][1] + o * .6)], 40)
    tor = [(x + o * .6 + flare * max(0, (y - b['torso'][0][1])) / 130, y) for x, y in b['torso'] if y < hem - 6]
    lx, ly = b['torso'][-1]
    tor.append((lx + o * .6 + flare * (hem - b['torso'][0][1]) / 130, hem))
    side = np.r_[spline(sh, 40), arm, spline(tor, 80)]
    R = s.P(side, 1); L = s.P(side, -1)
    hemc = [(s.cx + t * (R[-1][0] - s.cx), hem + 3.5 * (1 - t * t)) for t in np.linspace(1, -1, 40)]
    top = [tuple(p) for p in neck_curve(s.cx, neck)]
    return top + R + hemc + L[::-1]


def sleeve_poly(s, side, o, end=None, tee=False):
    b = s.b; lead = [(x, y - o * .45) for x, y in b['shoulder'][1:-1]]   # 어깨선에서 이어져 나와요(소매가 따로 붙은 것처럼 보이지 않게)
    if tee:
        out = [(x + o * (.3 if i == 0 else 1), y - o * .45) for i, (x, y) in enumerate(b['tee'])]; inn = [(b['tee_in'][0], b['tee_in'][1] + o), (b['torso'][0][0] - 6, b['torso'][0][1] - 12)]
        pts = np.r_[lead, spline(out, 80), np.array(inn)]
    else:
        out = [(x + o * (.5 if i == 0 else 1), y - (o * .45 if i < 2 else 0)) for i, (x, y) in enumerate(b['outer'])]
        inn = [(x - o * .55 * min(1, i / 2), y + o * .6 * (i == 0)) for i, (x, y) in enumerate(b['inner'])]
        e = end or 0
        out[-1] = (out[-1][0], out[-1][1] + e); inn[-1] = (inn[-1][0], inn[-1][1] + e)
        a, z = spline(out, 120), spline(inn, 90)[::-1]
        pts = np.r_[lead, a, z, [(b['torso'][0][0] - 14, b['torso'][0][1] - 30), (b['shoulder'][-1][0] - 12, b['shoulder'][-1][1] + 6)]]
    return s.P(pts, side)


def folds(s, spec):
    """부드러운 주름: (점들, 너비, 번짐, 세기). 세기>0 어둡게, <0 밝게. 좌우로 함께 넣어요."""
    v = np.ones((s.h, s.w))
    for pts, w, bl, k in spec:
        for sd in (-1, 1): v *= 1 - k * s.stroke(s.P(pts, sd), w, bl)
    return v


def cloth_folds(s, amt=1.0):
    b = s.b; ax, ay = b['torso'][0]; hem = b['torso'][-1][1]
    return folds(s, [
        ([(ax - 2, ay - 8), (ax - 20, ay + 14), (ax - 40, ay + 22)], 9, 4, .20 * amt), ([(ax - 1, ay + 6), (ax - 18, ay + 32), (ax - 32, ay + 44)], 7, 3.5, .15 * amt),
        ([(ax - 10, hem - 50), (ax - 14, hem - 25), (ax - 11, hem - 4)], 9, 5, .13 * amt), ([(22, hem - 62), (28, hem - 34), (24, hem - 6)], 10, 6, .09 * amt),
        ([(ax - 24, ay + 6), (ax - 44, ay + 10)], 8, 5, -.06 * amt), ([(ax + 2, ay - 60), (ax - 4, ay - 30), (ax, ay - 6)], 9, 5, .12 * amt)])


def sleeve_folds(s, amt=1.0, tee=False):
    b = s.b; ax, ay = b['inner'][0]
    if tee: return folds(s, [([(ax + 4, ay - 14), (ax + 18, ay - 34), (ax + 24, ay - 56)], 9, 4, .16 * amt)])
    ex, ey = b['inner'][2]
    return folds(s, [([(ax + 3, ay + 2), (ax + 20, ay - 22), (ax + 30, ay - 50)], 11, 5, .19 * amt), ([(ex - 6, ey - 12), (ex + 12, ey - 14), (ex + 26, ey - 26)], 7, 3, .17 * amt),
                     ([(ex - 2, ey + 2), (ex + 14, ey + 4), (ex + 24, ey - 4)], 6, 2.6, .13 * amt), ([(b['outer'][-2][0] - 24, b['outer'][-2][1] - 4), (b['outer'][-2][0] - 6, b['outer'][-2][1] - 12)], 6, 2.4, .12 * amt)])


def cuff(s, side, o, c, h=12, bulge=1.5, end=0):
    """소맷부리 띠."""
    b = s.b; (x2, y2), (x1, y1) = b['outer'][-1], b['outer'][-2]
    (i2, j2), (i1, j1) = b['inner'][-1], b['inner'][-2]
    t = h / (y2 - y1)
    A = [(x2 + o - (x2 - x1) * t - .5, y2 + end - h), (x2 + o + bulge * .6, y2 + end + 1), (i2 - o * .55 - bulge * .4, j2 + end + 2), (i2 - o * .55 - (i2 - i1) * t + .5, j2 + end - h + 2)]
    m = s.mask(s.P(A, side)); s.part(m, c * .97, soft=4, line=1.1)


def rib_lines(s, m, pts_list, color, a=.22, w=.9):
    for p in pts_list: s.over(color, s.stroke(p, w, .15, False) * m * a)


def crew_top(s, c, o, tee=False, knit=False):
    b = s.b; hem = b['torso'][-1][1] + 1
    dark = c * np.array([.5, .43, .45])
    for sd in (-1, 1):
        m = s.mask(sleeve_poly(s, sd, o, tee=tee)); s.part(m, c, sleeve_folds(s, 1, tee))
        if tee:   # 소매 끝 박음질
            (x, y), (ix, iy) = b['tee'][-1], b['tee_in']; q = [(x + o - 3, y - 6), ((x + ix) / 2, (y + iy) / 2 - 5), (ix - 1, iy - 6)]
            s.over(dark, s.stroke(s.P(q, sd), .8, .1, False) * m * .4)
        else: cuff(s, sd, o, c, 13 if knit else 9)
    m = s.mask(body_poly(s, o, b['nk_in'], hem, 5 if tee else 1)); s.part(m, c, cloth_folds(s), soft=12)
    # 어깨 솔기
    ax, ay = b['torso'][0]; sx, sy = b['shoulder'][-1]
    # 목둘레 띠(기본 몸의 흰 티셔츠와 같은 자리)
    ring = s.mask([tuple(p) for p in neck_curve(s.cx, b['nk_in'])] + [tuple(p) for p in neck_curve(s.cx, b['nk_out'])][::-1])
    s.part(ring, c * (.95 if not knit else .93), form=.7, soft=3, line=.9)
    if knit:
        A, B = neck_curve(s.cx, b['nk_in'], 34), neck_curve(s.cx, b['nk_out'], 34)
        rib_lines(s, ring, [[tuple(p), tuple(q)] for p, q in zip(A, B)], dark, .45)
        bot = s.mask([(s.cx - 120, hem - 13), (s.cx + 120, hem - 13), (s.cx + 120, hem + 6), (s.cx - 120, hem + 6)]) * m
        s.over(c * .8, bot * .22); s.over(dark, s.stroke([(s.cx - 95, hem - 13), (s.cx, hem - 10), (s.cx + 95, hem - 13)], 1, .1, False) * m * .6)
        rib_lines(s, bot, [[(s.cx + i * 5.2, hem - 12), (s.cx + i * 5.2, hem + 5)] for i in range(-18, 19)], dark, .4)
        top = b['nk_out'][2] + 14   # 꽈배기 무늬
        for x0 in (-38, 0, 38):
            for ph in (0, np.pi):
                q = [(s.cx + x0 + 6 * np.sin(t * .19 + ph), top + (6 if x0 else 0) + t) for t in np.linspace(0, hem - 18 - top - 6, 40)]
                s.over(dark, s.stroke(q, 1.6, .5, False) * m * .34); s.over(np.full(3, 255.), s.stroke([(x - 1.6, y) for x, y in q], 1.6, .8, False) * m * .22)
            for e in (-11, 11): s.over(dark, s.stroke([(s.cx + x0 + e, top), (s.cx + x0 + e, hem - 16)], .8, .3, False) * m * .28)
    if tee:
        s.over(dark, s.stroke([(s.cx - 88, hem - 7), (s.cx, hem - 4), (s.cx + 88, hem - 7)], .8, .1, False) * m * .35)
    s.skin_shadow(np.maximum(m, ring))
    return m


def star(s, x, y, r):
    p = [(x + (r if i % 2 == 0 else r * .46) * np.sin(i * np.pi / 5), y - (r if i % 2 == 0 else r * .46) * np.cos(i * np.pi / 5)) for i in range(10)]
    s.part(s.mask(p), rgb('#FFF3B0'), form=.3, soft=3, line=.9)


def heart(s, x, y, r):
    t = np.linspace(0, 2 * np.pi, 60)
    s.part(s.mask(list(zip(x + r * np.sin(t) ** 3, y - r * (13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)) / 16))), rgb('#FFFFFF'), form=.3, soft=3, line=.9)


def stand_collar(s, c, hgt, spread, puff=0, open_=6):
    """목을 감싸는 선 깃: 뒤 깃(안감) → 앞 깃 두 장이 지퍼에서 만나요."""
    b = s.b; cx = s.cx; ox, oy, obt = b['nk_out']; nk = b['neck']; top = oy - hgt; tx = nk + spread
    zipy = max(b['chin'] + 9, top + hgt * .62)
    # 뒤 깃: 목 뒤로 보이는 안쪽(목 살 위에는 그리지 않아요)
    back = s.mask([(cx - tx, top), (cx - tx * .5, top - 3), (cx + tx * .5, top - 3), (cx + tx, top), (cx + ox - 6, oy + 3), (cx - ox + 6, oy + 3)])
    s.part(back * (1 - s.neckzone), c * .62, form=.5, soft=4, line=.8)
    fronts = []
    for sd in (-1, 1):
        q = np.r_[spline([(tx, top), (tx - 7, top + (zipy - top) * .55), (tx * .48, zipy - 2.5), (0, zipy)], 50),
                  spline([(0, obt + 4), (ox * .55, obt - 2), (ox - 1 + puff, oy + 6)], 40), spline([(ox - 1 + puff, oy + 6), (tx + 3 + puff * 1.4, (top + oy) / 2 + 2), (tx, top)], 30)]
        fronts.append(s.mask(s.P(q, sd)))
    m = np.clip(fronts[0] + fronts[1], 0, 1)
    s.skin_shadow(m, .34, 3.5, 2.5)
    s.part(m, c * 1.0, folds(s, [([(ox - 4, oy + 6), (ox * .55, obt - 6), (6, obt)], 6, 3, .12)]), soft=5)
    return m, zipy


def zipper(s, m, y0, y1, c, pull=None):
    s.over(c * .55, s.stroke([(s.cx, y0), (s.cx, y1)], 4.2, .4, False) * m * .55)
    s.over(rgb('#E9EEF4'), s.stroke([(s.cx, y0), (s.cx, y1)], 2.0, 0, False) * m)
    for y in np.arange(y0 + 1.5, y1, 3): s.over(rgb('#8792A0'), s.stroke([(s.cx - .8, y), (s.cx + .8, y)], .7, 0, False) * m * .7)
    if pull:
        p = s.mask([(s.cx - 2.4, pull), (s.cx + 2.4, pull), (s.cx + 1.8, pull + 11), (s.cx - 1.8, pull + 11)]); s.part(p, rgb('#DDE4EC'), soft=1.5, line=.7)


def outer_shell(s, c, o, hem, neck, flare=0, shade=None, sshade=None, cuffh=12, end=3):
    for sd in (-1, 1):
        m = s.mask(sleeve_poly(s, sd, o, end)); s.part(m, c, sleeve_folds(s) if sshade is None else sshade(sd))
        if cuffh: cuff(s, sd, o, c, cuffh, 2, end)
    return s.part(s.mask(body_poly(s, o, neck, hem, flare)), c, cloth_folds(s) if shade is None else shade, soft=13)


def windbreaker(s, c):
    b = s.b; hem = b['torso'][-1][1] + 10; ox, oy, obt = b['nk_out']
    m = outer_shell(s, c, 6, hem, (ox - 9, oy - 3, obt - 8))
    y = b['torso'][0][1] - 78; band = s.mask([(s.cx - 170, y), (s.cx + 170, y), (s.cx + 170, y + 13), (s.cx - 170, y + 13)])
    yb = y + 7 + 3 * ((s.xx - s.cx) / 90) ** 2; stripe = np.clip(6.5 - np.abs(s.yy - yb), 0, 1) * (s.a > .5)
    keep = s.rgb.mean(2) / max(1, c.mean()); s.over(np.clip(rgb('#F5F8FC') * np.clip(keep[..., None], .6, 1.02), 0, 255), stripe * np.clip((s.a - .9) * 10, 0, 1))
    hb = s.mask([(s.cx - 130, hem - 13), (s.cx + 130, hem - 13), (s.cx + 130, hem + 8), (s.cx - 130, hem + 8)]) * m
    s.over(c * .72, hb * .35); s.over(c * .45, s.stroke([(s.cx - 98, hem - 13), (s.cx, hem - 9), (s.cx + 98, hem - 13)], 1, .1, False) * m * .7)
    for sd in (-1, 1): s.over(c * .42, s.stroke(s.P([(66, hem - 58), (52, hem - 28)], sd), 2, .3) * m * .8)
    col, zy = stand_collar(s, c, 19, 8)
    zipper(s, np.maximum(m, col), zy + 1, hem + 3, c, zy + 10)


def cardigan(s, c):
    """앞이 V로 열린 가디건: 안쪽 옷이 보여요."""
    b = s.b; hem = b['torso'][-1][1] + 8; ox, oy, obt = b['nk_out']; dark = c * np.array([.5, .43, .45])
    vy = b['torso'][0][1] + 16
    for sd in (-1, 1):
        m = s.mask(sleeve_poly(s, sd, 5, 3)); s.part(m, c, sleeve_folds(s)); cuff(s, sd, 5, c, 13, 2, 3)
    full = s.mask(body_poly(s, 5, (ox + 3, oy - 1, obt), hem))
    gap = s.mask(s.P(np.r_[[(0, 0)], spline([(ox - 1, oy - 14), (ox - 5, oy + 12), (22, vy - 40), (2, vy), (0, vy + 1)], 60)], 1)) + s.mask(s.P(np.r_[[(0, 0)], spline([(ox - 1, oy - 14), (ox - 5, oy + 12), (22, vy - 40), (2, vy), (0, vy + 1)], 60)], -1))
    m = full * (1 - np.clip(gap, 0, 1)); s.part(m, c, cloth_folds(s), soft=12)
    # 안쪽 옷에 드리우는 그림자
    sh = gaussian_filter(m, 3 * S) * np.clip(gap, 0, 1) * (s.yy > oy - 2) * full; s.over(np.array([90., 60, 80]), sh * .34 * (1 - m))
    for i in range(-19, 20):
        x = s.cx + i * 4.6; s.over(dark, s.stroke([(x, oy), (x, hem - 14)], .8, .4, False) * m * .13)
    for sd in (-1, 1):   # 앞단 띠
        e = [(ox - 1, oy - 3), (ox - 5, oy + 12), (22, vy - 40), (2, vy)]
        lin = spline(e, 80); edge = np.r_[lin, [(1, hem + 4)]]; outw = np.r_[lin + [7, 3], [(8, hem + 4)]]
        band = s.mask(s.P(np.r_[edge, outw[::-1]], sd)) * full; s.part(band, c * .96, form=.6, soft=3, line=.8)
    hb = s.mask([(s.cx - 130, hem - 13), (s.cx + 130, hem - 13), (s.cx + 130, hem + 8), (s.cx - 130, hem + 8)]) * m
    s.over(dark, s.stroke([(s.cx - 95, hem - 13), (s.cx, hem - 10), (s.cx + 95, hem - 13)], 1, .1, False) * m * .5); s.over(c * .8, hb * .2)
    for y in np.linspace(vy + 14, hem - 22, 4): s.part(((s.xx - s.cx) ** 2 + (s.yy - y) ** 2 < 3.4 ** 2).astype(float), rgb('#FFFDF8'), soft=1.5, line=.7, linec=dark)


def quilt(s, lines, amp=.17):
    """누빔 줄(점들의 목록)을 따라 아래는 그늘, 위는 볼록하게."""
    v = np.ones((s.h, s.w))
    for q in lines:
        v *= 1 - amp * 1.25 * s.stroke([(x, y - 2.4) for x, y in q], 5, 1.7, False); v *= 1 + amp * .42 * s.stroke([(x, y + 6) for x, y in q], 7, 2.6, False)
    return v


def padding(s, c):
    b = s.b; hem = b['torso'][-1][1] + 14; ox, oy, obt = b['nk_out']; o = 11; step = 27
    ys = np.arange(obt + 22, hem - 14, step)
    tor = [[(s.cx - 112, y - 5), (s.cx - 50, y + 1), (s.cx, y + 3), (s.cx + 50, y + 1), (s.cx + 112, y - 5)] for y in ys]
    O, I = spline(b['outer'], 200), spline(b['inner'], 200)
    def sl(sd):
        L = []
        for t in np.linspace(.20, .93, 9):
            a = O[int(t * 199)]; k = max(0, (t - .30) / .70); i = I[int(k * 199)] if t > .30 else np.array([b['shoulder'][-1][0] - 6, a[1] + 14])
            L.append(s.P([(i[0] - 8, i[1] + 4), ((a[0] + i[0]) / 2, (a[1] + i[1]) / 2 + 5), (a[0] + 14, a[1] + 1)], sd))
        return L
    cache = {sd: sl(sd) for sd in (-1, 1)}
    dark = c * np.array([.5, .46, .52])
    for sd in (-1, 1):
        m = s.mask(sleeve_poly(s, sd, o, 3)); s.part(m, c, quilt(s, cache[sd]) * sleeve_folds(s, .45), soft=10)
        for q in cache[sd]: s.over(dark, s.stroke(q, 1, .15, False) * m * .55)
        cuff(s, sd, o - 3, c * .92, 9, 1, 4)
    m = s.part(s.mask(body_poly(s, o, (ox - 9, oy - 4, obt - 8), hem)), c, quilt(s, tor) * cloth_folds(s, .45), soft=14)
    for q in tor: s.over(dark, s.stroke(q, 1, .15, False) * m * .55)
    hb = s.stroke([(s.cx - 100, hem - 9), (s.cx, hem - 5), (s.cx + 100, hem - 9)], 1.2, .1, False); s.over(dark, hb * m * .6)
    col, zy = stand_collar(s, c, 24, 11, puff=4)
    cl = spline([(-(ox + 6), oy - 1), (-ox * .5, (zy + obt) / 2 - 2), (0, (zy + obt) / 2 + 4), (ox * .5, (zy + obt) / 2 - 2), (ox + 6, oy - 1)], 50); cl = [(s.cx + x, y) for x, y in cl]
    k = quilt(s, [cl], .15); s.over(np.zeros(3), np.clip(1 - k, 0, 1) * col); s.over(dark, s.stroke(cl, 1, .15, False) * col * .5)
    zipper(s, np.maximum(m, col), zy + 1, hem + 3, c, zy + 11)


def raincoat(s, c):
    b = s.b; ox, oy, obt = b['nk_out']; hem = 694 if b['cx'] == 292 else 712; cx = s.cx; dark = c * np.array([.52, .42, .3])
    v = cloth_folds(s, .7) * folds(s, [([(44, 480), (56, 570), (70, 680)], 16, 8, .13), ([(16, 520), (22, 600), (24, 690)], 14, 8, .08), ([(30, 500), (38, 590), (46, 688)], 10, 6, -.07)])
    m = outer_shell(s, c, 9, hem, (ox - 4, oy - 6, obt - 6), 12, v, None, 11)
    s.over(c * .5, s.stroke([(cx + 7, obt), (cx + 7, hem + 3)], 1, .1, False) * m * .75)
    s.over(np.full(3, 255.), s.stroke([(cx - 66, oy + 60), (cx - 70, oy + 150), (cx - 80, oy + 260)], 5, 1.6) * m * .5)
    for y in np.arange(obt + 26, hem - 60, 74): s.part(((s.xx - cx) ** 2 + (s.yy - y) ** 2 < 3.9 ** 2).astype(float), c * .86, soft=1.5, line=.9)
    for sd in (-1, 1):
        q = s.mask(s.P([(30, hem - 178), (66, hem - 178), (69, hem - 142), (32, hem - 140)], sd)); s.part(q, c, soft=4, line=1)
        f = s.mask(s.P([(28, hem - 184), (68, hem - 184), (69, hem - 170), (29, hem - 169)], sd)); s.part(f, c * .98, soft=3, line=1)
    # 모자: 머리를 둥글게 감싸고, 얼굴 둘레는 턱까지 이어져요
    h = b['hood']; fw, fy, fh = b['face']; bot = oy + 15
    half = spline([(0, h['top']), (h['w'] * .25, h['top'] + 1), (h['w'] * .60, h['top'] + 12), (h['w'] * .92, h['y'] - 52), (h['w'], h['y'] + 6), (h['side'], (h['y'] + bot) / 2 + 22), (ox + h.get('drape', 10), bot + 5), (0, obt + 10)], 160)
    hood = s.mask(s.P(half, 1) + s.P(half, -1)[::-1])
    t = np.linspace(0, 2 * np.pi, 160); sq = lambda a, p: np.sign(a) * np.abs(a) ** p
    def oval(g): return s.mask(list(zip(cx + (fw + g) * sq(np.sin(t), .92), fy - (fh + g) * sq(np.cos(t), .92))))
    op = oval(0); rim = oval(7)
    lining = op * (1 - s.headzone); s.part(lining * (lining > .02), c * .55, form=.3, soft=4, line=0)   # 얼굴 옆으로 보이는 모자 안쪽
    fs = np.clip(gaussian_filter(1 - op, 5 * S) * 1.1, 0, 1) * op * s.headzone; s.over(np.array([120., 70, 40]), fs * .42)          # 얼굴 가장자리 그늘
    hm = hood * (1 - op)
    s.part(hm, c, folds(s, [([(fw + 12, fy - 30), (fw + 16, fy + 20), (fw + 2, fy + 62)], 9, 5, .14), ([(h['w'] * .6, bot - 12), (h['w'] * .5, bot)], 8, 4, .16)]), soft=10, form=.8)
    s.part(rim * (1 - op) * hood, c * .97, form=.8, soft=2.5, line=.9)
    s.over(np.full(3, 255.), s.stroke([(cx - h['w'] * .66, h['y'] - 44), (cx - h['w'] * .46, h['top'] + 34), (cx - h['w'] * .22, h['top'] + 20)], 6, 1.8) * hm * .55)
    for sd in (-1, 1): s.part(s.stroke(s.P([(13, fy + fh + 3), (14, fy + fh + 20), (12, fy + fh + 34)], sd), 2.4, 0, False), rgb('#FFFDF4'), form=0, line=.5, linec=dark)


def vest(s, c):
    b = s.b; ox, oy, obt = b['nk_out']; hem = b['torso'][-1][1] - 2; ax, ay = b['torso'][0]; dark = c * np.array([.5, .5, .3])
    q = np.r_[spline([(ox - 6, oy - 1.5), (ox - 13, oy + 26), (16, oy + 56), (0, oy + 78)], 60)[::-1], spline([(ox - 6, oy - 1.5), (ox + 12, oy + 3), (ox + 30, oy + 12)], 20),
              spline([(ox + 30, oy + 12), (ox + 24, oy + 60), (ax + 1, ay - 26), (ax + 8, ay + 4)], 40), spline([(ax + 8, ay + 4), (ax + 5, ay + 40), (ax + 9, hem - 40), (ax + 13, hem)], 40), [(0, hem + 4)]]
    m = np.clip(s.mask(s.P(q, 1)) + s.mask(s.P(q, -1)), 0, 1); s.part(m, c, cloth_folds(s, .7), soft=11)
    silver = rgb('#E3E8EE')
    def tape(p, w): t = s.stroke(p, w, 0, False) * m; s.over(silver, t); s.over(rgb('#A7B0BA'), (s.stroke(p, w, .8, False) * m) * .28); e = np.clip(s.stroke(p, w + 1.6, 0, False) * m - t, 0, 1); s.over(dark, e * .5)
    for sd in (-1, 1): tape(s.P([(ox + 10, oy - 2), (ox + 7, oy + 50), (ox + 6, ay + 12)], sd), 10)
    for y in (ay + 16, ay + 52): tape([(s.cx - 110, y - 3), (s.cx, y + 2), (s.cx + 110, y - 3)], 12)
    zipper(s, m, oy + 80, hem + 4, c)


def scarf(s, c):
    """목을 한 바퀴 두르고 한쪽 끝이 앞으로 내려와요."""
    b = s.b; ox, oy, obt = b['nk_out']; cx = s.cx; nk = b['neck']; chin = b['chin']; dark = c * np.array([.5, .42, .45]); cream = rgb('#FFF6E6')
    tail = s.mask([(cx + x, y) for x, y in np.r_[spline([(10, obt - 6), (14, obt + 40), (12, obt + 84)], 40), spline([(37, obt + 80), (39, obt + 40), (36, obt - 10)], 40)]])
    fr = np.zeros_like(tail)
    for x in np.linspace(14, 35, 8): fr = np.maximum(fr, s.stroke([(cx + x, obt + 78), (cx + x + .8, obt + 94)], 2, 0, False))
    s.part(np.maximum(fr * (1 - tail), 0), c * .95, form=.2, line=.35); s.part(tail, c, folds(s, [([(24, obt), (26, obt + 80)], 5, 3, .12)]), soft=6)
    for y in np.arange(obt + 26, obt + 80, 13): s.over(cream, s.stroke([(cx + 8, y), (cx + 25, y + 1.5), (cx + 42, y)], 4, 0, False) * tail * .95)
    hi = chin - 3
    back = s.mask([(cx - ox + 3, oy - 10), (cx - nk - 3, hi - 3), (cx + nk + 3, hi - 3), (cx + ox - 3, oy - 10), (cx + ox, oy + 8), (cx - ox, oy + 8)]); s.part(back * (1 - s.neckzone), c * .7, form=.5, soft=4, line=.8)
    lo = [(ox + 5, oy - 7), (ox + 6, oy + 9), (ox * .6, obt + 7), (0, obt + 13)]
    up = [(ox + 5, oy - 7), (nk + 7, hi - 1), (nk - 2, chin + 5), (nk * .5, chin + 11), (0, chin + 13)]
    m = s.mask(s.P(spline(up, 60), -1) + s.P(spline(up, 60)[::-1], 1) + s.P(spline(lo, 60), 1) + s.P(spline(lo, 60)[::-1], -1))
    s.skin_shadow(m, .40, 4, 3)
    mid = lambda k: [(cx + sd * ((1 - k) * u[0] + k * l[0]), (1 - k) * u[1] + k * l[1]) for sd, rng in ((-1, 1), (1, -1)) for u, l in list(zip(spline(up, 30), spline(lo, 30)))[::rng]]
    s.part(m, c, 1 - .20 * s.stroke(mid(.40), 4, 1.8) - .16 * s.stroke(mid(.72), 4, 1.8) + .05 * s.stroke(mid(.22), 5, 2), soft=6)
    s.over(dark, s.stroke(mid(.42), 1.1, .2) * m * .55); s.over(dark, s.stroke(mid(.74), 1.0, .2) * m * .4)
    for x in np.linspace(-ox, ox, 24): s.over(dark, s.stroke([(cx + x, oy - 12), (cx + x * .94, obt + 16)], .8, .4, False) * m * .10)


def draw(who, name):
    s = Sheet(who); b = s.b; c = rgb(COLOR[who][name])
    s.body = base_alpha(who)
    s.neckzone = ((np.abs(s.xx - s.cx) < b['neck'] + .5) & (s.yy > b['jaw'] - 20)).astype(float)
    s.headzone = s.body * (s.yy < b['chin'] + 26)
    if name in ('tshirt', 'longsleeve', 'knit'):
        crew_top(s, c, 1.5 if name == 'tshirt' else 2.5 if name == 'longsleeve' else 4, tee=name == 'tshirt', knit=name == 'knit')
        y = b['nk_out'][2] + 72
        if name == 'tshirt': (star if who == 'yul' else heart)(s, s.cx, y, 14 if who == 'yul' else 11)
    else: globals()[name](s, c)
    if name not in ('vest', 'scarf'):   # 기본 몸의 흰 티셔츠가 소매 틈으로 비치지 않게 같은 천을 뒤에 대요
        u = white_shirt(who); al = u * (1 - s.a); s.rgb += c * .86 * al[..., None]; s.a += al
    return s


_BA, _WS = {}, {}
def white_shirt(who): base_alpha(who); return _WS[who]


def base_alpha(who):
    if who not in _BA:
        t = (CHARS / who / 'base.svg').read_text(); g = re.search(r'<image x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" href="data:image/webp;base64,([^"]+)"', t)
        x, y, w, h = map(float, g.groups()[:4]); im = Image.open(io.BytesIO(base64.b64decode(g[5]))).convert('RGBA').resize((round(w * S), round(h * S)))
        cv = Image.new('L', (W * S, H * S), 0); cv.paste(im.getchannel('A'), (round(x * S), round(y * S))); _BA[who] = np.asarray(cv, float)[Y0 * S:Y1 * S] / 255
        rg = Image.new('RGB', (W * S, H * S)); rg.paste(im.convert('RGB'), (round(x * S), round(y * S))); q = np.asarray(rg, float)[Y0 * S:Y1 * S]
        b = BODY[who]; xx = np.abs(np.arange(W * S) / S - b['cx'])[None]; yy = (np.arange(Y1 * S) / S + Y0)[:, None]
        tone = (q.min(2) > 150) & (q.max(2) - q.min(2) < 19) & (_BA[who] > .3)
        side = (xx > b['shoulder'][-1][0] - 24) & (yy > b['shoulder'][-1][1] - 4 + np.maximum(0, xx - 90) * .5) & (yy < b['tee_in'][1] + 6)   # 어깨 솔기·소매 자리만(목 살·머리카락은 빼요)
        _WS[who] = np.clip(gaussian_filter((tone & side).astype(float), .8 * S) * 2, 0, 1) * _BA[who]
    return _BA[who]


NAMES = dict(tshirt='반소매 티셔츠', longsleeve='긴소매 티셔츠', knit='니트', cardigan='카디건', windbreaker='바람막이', padding='짧은 패딩', raincoat='비옷', vest='안전 조끼', scarf='목도리')


def save(who, name, s):
    a = np.clip(s.a, 0, 1); col = np.where(a[..., None] > .003, s.rgb / np.maximum(a[..., None], .003), 0)
    im = Image.fromarray(np.dstack([np.clip(col, 0, 255), a * 255]).round().astype('uint8'), 'RGBA')
    x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox(); x0 -= x0 % 2; y0 -= y0 % 2
    im = im.crop((x0, y0, x1, y1)); buf = io.BytesIO(); im.save(buf, 'WEBP', quality=84, method=6, alpha_quality=90)
    X, Y, w, h = x0 / S, y0 / S + Y0, im.width / S, im.height / S
    title = ('율이 ' if who == 'yul' else '별이 ') + NAMES[name]
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}"><title>{title}</title><image x="{X:g}" y="{Y:g}" width="{w:g}" height="{h:g}" href="data:image/webp;base64,{base64.b64encode(buf.getvalue()).decode()}"/></svg>\n'
    (CHARS / who / f'{name}.svg').write_text(svg)
    old = CHARS / 'cards' / who / f'{name}.svg'
    if old.exists(): old.unlink()          # 크게 보기 카드는 입는 그림을 그대로 써요(두 번 받지 않게)
    return [round(X), round(Y), round(w), round(h)], [X - 4, Y - 4, w + 8, h + 8], len(svg)


def make(who, name): return save(who, name, draw(who, name))


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--only', default=''); only = [x for x in ap.parse_args().only.split(',') if x]
    mf = CHARS / 'manifest.json'; man = json.loads(mf.read_text()); layers = {l['id']: l for l in man['layers']}
    jobs = [(w, n) for w in COLOR for n in COLOR[w] if not only or n in only]
    with Pool() as pool: done = pool.starmap(make, jobs)
    for (who, name), (bbox, vb, n) in zip(jobs, done):
        layers[name]['bbox'][who] = layers[name]['bbox'][{'yul': 'boy', 'byeol': 'girl'}[who]] = bbox
        man['cards'][who][name] = {'file': f'{who}/{name}.svg', 'vb': vb, 'sheet': True}
        print(who, name, bbox, f'{n / 1024:.0f}KB')
    mf.write_text(json.dumps(man, ensure_ascii=False, indent=1) + '\n')


if __name__ == '__main__': main()
