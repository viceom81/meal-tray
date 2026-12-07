"""Gemini 메뉴 그림(흰 배경) -> 음식만 투명 PNG(긴 변 520 이하).
사용:
  python3 -I tools/menu-cutout.py 입력폴더 "방울토마토,수박,골드키위" 출력폴더 [--since 에포크ms] [--log 로그.json] [--dry]
입력폴더의 Gemini_Generated_Image_*.png 를 받은 시각(mtime) 순으로 메뉴 이름과 짝지음(--since 이후 파일만).
장수와 이름 수가 다르거나 출력 이름이 이미 있으면 아무것도 쓰지 않고 멈춤. 원본은 건드리지 않음."""
import sys, os, json, glob, argparse
import numpy as np
from PIL import Image
MAXSIDE = 520

def pair_files(folder, names, since=0):
    files = [f for f in glob.glob(os.path.join(folder, "Gemini_Generated_Image_*.png"))
             if os.path.getmtime(f) * 1000 >= since]
    files.sort(key=os.path.getmtime)
    if len(files) != len(names):
        raise SystemExit("장수 불일치: 그림 %d장, 이름 %d개" % (len(files), len(names)))
    return list(zip(names, files))

def cut_threshold(im):
    import cv2
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    mx, mn = a.max(2), a.min(2)
    sat = (mx - mn) / np.maximum(mx, 1)
    bgish = (((mx > 215) & (sat < 0.10)) | ((mx > 200) & (sat < 0.05))).astype(np.uint8)
    _, lab = cv2.connectedComponents(bgish)
    edge = set(lab[0, :]) | set(lab[-1, :]) | set(lab[:, 0]) | set(lab[:, -1])
    edge.discard(0)
    alpha = (~np.isin(lab, list(edge))).astype(np.uint8) * 255
    alpha = cv2.GaussianBlur(cv2.morphologyEx(alpha, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), (0, 0), 1.2)
    out = im.convert("RGBA"); out.putalpha(Image.fromarray(alpha)); return out

def cut(im, method="auto"):
    if method in ("auto", "rembg"):
        try:
            from rembg import remove, new_session
            return remove(im.convert("RGB"), session=new_session("u2net")), "rembg-u2net"
        except Exception:
            if method == "rembg": raise
    return cut_threshold(im), "threshold"

def process(src, maxside=MAXSIDE, method="auto"):
    im = Image.open(src); im.load()
    im.thumbnail((1024, 1024))
    out, used = cut(im, method)
    bbox = out.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()
    if bbox: out = out.crop(bbox)
    out.thumbnail((maxside, maxside), Image.LANCZOS)
    return out, used

def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("folder"); ap.add_argument("names"); ap.add_argument("outdir")
    ap.add_argument("--since", type=float, default=0); ap.add_argument("--log")
    ap.add_argument("--method", default="auto"); ap.add_argument("--dry", action="store_true")
    a = ap.parse_args(argv)
    names = [n.strip() for n in a.names.split(",") if n.strip()]
    pairs = pair_files(a.folder, names, a.since)
    for n, f in pairs:
        if os.path.exists(os.path.join(a.outdir, n + ".png")):
            raise SystemExit("이미 있는 이름: " + n + ".png")
    rows = []
    for n, f in pairs:
        print(n, "<-", os.path.basename(f))
        if a.dry: continue
        out, used = process(f, method=a.method)
        out.save(os.path.join(a.outdir, n + ".png"), optimize=True)
        rows.append({"menu": n, "source": os.path.basename(f), "mtimeMs": int(os.path.getmtime(f) * 1000), "method": used, "size": list(out.size)})
    if a.log and rows:
        with open(a.log, "w", encoding="utf-8") as fh: json.dump(rows, fh, ensure_ascii=False, indent=1)

if __name__ == "__main__":
    main()
