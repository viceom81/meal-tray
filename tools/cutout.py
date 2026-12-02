"""급식 사진에서 '음식만' 오려 내는 도구 (식판·접시·그릇 테두리 제거)

photos/메뉴.png (원본, 보존) → photos_food/메뉴.png (음식만 남은 투명 PNG)

규칙(새 사진이 추가돼도 같은 규칙으로 자동 처리)
  1) photos_adjust.json 에 그 메뉴의 손질값이 있으면 그대로 따른다.
       {"메뉴": {"shape":"ellipse"|"rrect"|"poly", "box":[x0,y0,x1,y1],      # 0~1 비율
                 "poly":[[x,y],...], "feather":0.03, "note":"..."}}
  2) 없으면 자동으로 음식 부분을 찾는다(채도·어두움·결 무늬), 가장자리 금속 테두리는 뺀다.
사용:  python tools/cutout.py            # 빠진 것만 새로 만들기
       python tools/cutout.py --all       # 전부 다시 만들기
       python tools/cutout.py --sheet 점검시트.jpg   # 점검용 모음 그림
"""
import json, os, sys
import numpy as np
import cv2
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "photos")
OUT = os.path.join(ROOT, "photos_food")
ADJ = os.path.join(ROOT, "photos_adjust.json")
MAXSIDE = 520          # 결과 그림 긴 변 최대(원본이 더 작으면 그대로)


def load_adjust():
    try:
        with open(ADJ, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


def _food_prob(bgr):
    """음식일 가능성(0~1): 색이 진하거나 어둡거나 결 무늬가 있는 곳"""
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV).astype(np.float32)
    s = hsv[..., 1] / 255.0
    v = hsv[..., 2] / 255.0
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)
    blur = cv2.GaussianBlur(gray, (0, 0), 2.2)
    tex = cv2.GaussianBlur(np.abs(gray - blur), (0, 0), 3.0)
    col = np.clip((s - 0.16) / 0.18, 0, 1)
    dark = np.clip((0.42 - v) / 0.18, 0, 1)
    texm = np.clip((tex - 5.0) / 7.0, 0, 1)
    return np.maximum.reduce([col, dark, texm * 0.9])


def auto_mask(bgr):
    h, w = bgr.shape[:2]
    p = _food_prob(bgr)
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    metal = ((hsv[..., 1] < 45) & (hsv[..., 2] > 95) & (p < 0.35))
    gc = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
    yy, xx = np.mgrid[0:h, 0:w]
    inner = (((xx - w / 2) / (w * 0.40)) ** 2 + ((yy - h / 2) / (h * 0.40)) ** 2) <= 1
    gc[inner] = cv2.GC_PR_FGD
    gc[(p > 0.6) & inner] = cv2.GC_FGD
    gc[metal] = cv2.GC_PR_BGD
    gc[(metal) & (~inner)] = cv2.GC_BGD
    b = int(min(h, w) * 0.07)
    gc[:b] = gc[-b:] = cv2.GC_BGD
    gc[:, :b] = gc[:, -b:] = cv2.GC_BGD
    bg = np.zeros((1, 65)); fg = np.zeros((1, 65))
    try:
        cv2.grabCut(bgr, gc, None, bg, fg, 4, cv2.GC_INIT_WITH_MASK)
    except Exception:
        return None
    m = ((gc == cv2.GC_FGD) | (gc == cv2.GC_PR_FGD)).astype(np.uint8)
    k = max(3, int(min(h, w) * 0.03)) | 1
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k * 2 + 1, k * 2 + 1)))
    n, lab, stats, cen = cv2.connectedComponentsWithStats(m, 8)
    if n <= 1:
        return None
    i = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    mm = (lab == i).astype(np.uint8)
    cnts, _ = cv2.findContours(mm, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    out = np.zeros((h, w), np.uint8)
    cv2.drawContours(out, cnts, -1, 1, -1)
    if out.sum() < 0.12 * h * w:
        return None
    return out


def shape_mask(h, w, a):
    sh = a.get("shape", "rrect")
    out = np.zeros((h, w), np.uint8)
    if sh == "poly":
        pts = np.array([[x * w, y * h] for x, y in a["poly"]], np.int32)
        cv2.fillPoly(out, [pts], 1)
        return out
    x0, y0, x1, y1 = a["box"]
    X0, Y0, X1, Y1 = x0 * w, y0 * h, x1 * w, y1 * h
    if sh == "ellipse":
        cv2.ellipse(out, (int((X0 + X1) / 2), int((Y0 + Y1) / 2)), (int((X1 - X0) / 2), int((Y1 - Y0) / 2)), 0, 0, 360, 1, -1)
        return out
    r = float(a.get("radius", 0.18)) * min(X1 - X0, Y1 - Y0)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    cx, cy = (X0 + X1) / 2, (Y0 + Y1) / 2
    hx, hy = (X1 - X0) / 2 - r, (Y1 - Y0) / 2 - r
    dx = np.maximum(np.abs(xx - cx) - hx, 0)
    dy = np.maximum(np.abs(yy - cy) - hy, 0)
    return (np.hypot(dx, dy) <= r).astype(np.uint8)


def cutout(path, adj=None):
    pil = Image.open(path).convert("RGB")
    scale = 1.0
    bgr = cv2.cvtColor(np.array(pil), cv2.COLOR_RGB2BGR)
    h, w = bgr.shape[:2]
    if adj:
        m = shape_mask(h, w, adj)
        feather = float(adj.get("feather", 0.03))
    else:
        m = auto_mask(bgr)
        if m is None:
            return None
        # 테두리 쪽 금속을 확실히 빼려고 살짝 안으로
        k = max(2, int(min(h, w) * 0.025))
        m = cv2.erode(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k * 2 + 1, k * 2 + 1)))
        feather = 0.03
        # 그릇·팬 테두리는 사진 가장자리에 있으므로 가운데만 남긴다
        m = m & shape_mask(h, w, {"shape": "rrect", "box": [0.16, 0.16, 0.84, 0.84], "radius": 0.34})
    ys, xs = np.where(m > 0)
    if len(xs) == 0:
        return None
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    f = max(1.0, feather * min(x1 - x0, y1 - y0))
    a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), f)
    # 가장자리만 부드럽게: 안쪽은 1 유지(0.5 지점이 오린 선)
    a = np.clip((a - 0.5) * 2.0 + 0.5, 0, 1)
    rgba = np.dstack([np.array(pil), (a * 255).astype(np.uint8)])
    crop = Image.fromarray(rgba[y0:y1, x0:x1], "RGBA")
    if max(crop.size) > MAXSIDE:
        r = MAXSIDE / max(crop.size)
        crop = crop.resize((int(crop.width * r), int(crop.height * r)), Image.LANCZOS)
    return crop


def run(force=False):
    os.makedirs(OUT, exist_ok=True)
    adj = load_adjust()
    done, fail = 0, []
    for fn in sorted(os.listdir(SRC)):
        if not fn.endswith(".png"):
            continue
        name = fn[:-4]
        if adj.get(name, {}).get("skip"):
            p = os.path.join(OUT, fn)
            if os.path.exists(p):
                os.remove(p)
            continue
        dst = os.path.join(OUT, fn)
        if os.path.exists(dst) and not force:
            continue
        try:
            im = cutout(os.path.join(SRC, fn), adj.get(name))
        except Exception as e:
            im = None
            print("오류", name, e)
        if im is None:
            fail.append(name)
            continue
        im.save(dst, optimize=True)
        done += 1
    names = sorted(f[:-4] for f in os.listdir(OUT) if f.endswith(".png"))
    json.dump(names, open(os.path.join(ROOT, "photos_food.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print(f"만든 것 {done}장, 못 만든 것 {len(fail)}장", fail)
    return fail


def sheet(outfile, bg=(168, 172, 178)):
    from PIL import ImageDraw, ImageFont
    names = sorted(f[:-4] for f in os.listdir(OUT) if f.endswith(".png"))
    S, cols = 250, 6
    rows = (len(names) + cols - 1) // cols
    fnt = None
    for p in ("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",):
        if os.path.exists(p):
            fnt = ImageFont.truetype(p, 17)
    sh = Image.new("RGB", (cols * S, rows * (S + 26)), "white")
    d = ImageDraw.Draw(sh)
    for i, n in enumerate(names):
        x, y = (i % cols) * S, (i // cols) * (S + 26)
        d.rectangle([x, y, x + S - 1, y + S - 1], fill=bg)
        im = Image.open(os.path.join(OUT, n + ".png")).convert("RGBA")
        r = (S - 16) / max(im.size)
        im = im.resize((max(1, int(im.width * r)), max(1, int(im.height * r))), Image.LANCZOS)
        sh.paste(im, (x + (S - im.width) // 2, y + (S - im.height) // 2), im)
        d.text((x + 3, y + S + 2), f"{i + 1}.{n[:12]}", fill="black", font=fnt)
    sh.save(outfile, quality=88)


if __name__ == "__main__":
    args = sys.argv[1:]
    if "--sheet" in args:
        sheet(args[args.index("--sheet") + 1])
    else:
        run(force="--all" in args)
