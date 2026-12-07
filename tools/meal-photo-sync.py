"""공용 급식 사진 창고 ↔ 저장소 동기화 도구 (설계·절차: docs/meal-photo-library.md)

드라이브 쪽 일(올리기·내려받기·설명 칸 쓰기)은 Claude 가 Google Drive 도구(MCP)로 하고,
이 도구는 저장소 쪽 일(목록 갱신·512px 사본 만들기·품질 검사·점검)만 한다. 바깥 호출 없음.

  python tools/meal-photo-sync.py check
      목록(tray/data/meal-photo-index.json) ↔ photos/·photos_food/·photos.json 이 맞는지 점검(틀리면 종료 코드 1)
  python tools/meal-photo-sync.py pending-upload [--json]
      저장소에는 있는데 드라이브 id 가 없는 사진 = 드라이브에 올릴 것 (이름·크기·sha256·경로)
  python tools/meal-photo-sync.py scan-repo [--source 정문_생성]
      photos/ 에 새로 생긴 사진을 목록에 넣음(드라이브 id 는 비워 둠 → pending-upload 에 나옴)
  python tools/meal-photo-sync.py merge-drive 검색결과.json [--folder 원본/정문_생성]
      Google Drive search_files 결과(JSON 파일)를 읽어 이름+크기가 같은 항목에 드라이브 id 를 채움
  python tools/meal-photo-sync.py ingest 받은폴더 --source 배봉_게시판 [--generated photo] [--date 20261207] [--slot s1]
      드라이브 「새로_넣기」 등에서 받은 사진 → 이름 정리 → 품질 검사 → photos/<메뉴>.png (512 정사각, 흰 배경)
      기준 통과 + 그 메뉴 사진이 아직 없으면 대표(main), 아니면 후보(candidate). 끝나면 cutout.py 를 돌릴 것.
  python tools/meal-photo-sync.py export-drive-index 출력.json
      드라이브 폴더에 올릴 index.json 을 만듦(저장소 목록과 같은 내용)
"""
import argparse, datetime as dt, hashlib, io, json, os, shutil, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import meal_photo_lib as L

ROOT = L.ROOT
PHOTOS = os.path.join(ROOT, "photos")
FOOD = os.path.join(ROOT, "photos_food")
KST = dt.timezone(dt.timedelta(hours=9))
IMG_EXT = (".png", ".jpg", ".jpeg", ".webp")

# 품질 기준(정문 사진과 나란히 놓아도 어색하지 않게) — 문서 3장과 같은 값
Q_MIN_SIDE = 256        # 자른 조각의 짧은 변이 이것보다 작으면 후보
Q_MIN_SHARP = 60.0      # 라플라시안 분산(초점) — 이보다 흐리면 후보
Q_BRIGHT = (70, 235)    # 평균 밝기 범위(0~255) — 너무 어둡거나 하얗게 날아가면 후보
OUT_SIDE = 512


def sha256(path):
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def today():
    return dt.datetime.now(KST).strftime("%Y-%m-%d")


def repo_rel(p):
    return os.path.relpath(p, ROOT).replace(os.sep, "/")


# ---------- 점검 ----------
def cmd_check(a):
    ix = L.load_index()
    probs = []
    menus = ix.get("menus", {})
    names = sorted(f[:-4] for f in os.listdir(PHOTOS) if f.endswith(".png"))
    try:
        listed = json.load(open(os.path.join(ROOT, "photos.json"), encoding="utf-8"))
    except Exception:
        listed = []
    for n in names:
        k = L.key_of(n)
        m = menus.get(k)
        if not m and L.resolve(ix, n)[1] == "alias":
            continue                      # gen_photos.py 가 창고 대표 사진을 별칭 이름으로 복사한 것(정상)
        if not m:
            probs.append(f"목록에 없음: photos/{n}.png")
            continue
        if not any((p.get("repo") or {}).get("orig") == f"photos/{n}.png" for p in m.get("photos", [])):
            probs.append(f"목록에 저장소 경로 없음: {n}")
    for n, m in menus.items():
        mains = [p for p in m.get("photos", []) if p.get("main")]
        if len(mains) != 1:
            probs.append(f"대표 사진 {len(mains)}장: {n}")
        for p in m.get("photos", []):
            r = p.get("repo") or {}
            for kind in ("orig", "food"):
                if r.get(kind) and not os.path.exists(os.path.join(ROOT, r[kind])):
                    probs.append(f"파일 없음: {r[kind]}")
    for t in ix.get("aliases", {}).values():
        if t not in menus:
            probs.append(f"별칭 대상 없음: {t}")
    if sorted(listed) != names:
        probs.append("photos.json 과 photos/ 파일 목록이 다름")
    nd = sum(1 for m in menus.values() for p in m.get("photos", []) if p.get("drive", {}).get("id"))
    np_ = sum(len(m.get("photos", [])) for m in menus.values())
    print(f"메뉴 {len(menus)}개 · 사진 {np_}장 · 드라이브 id 있는 사진 {nd}장 · 저장소 photos/ {len(names)}장 · 별칭 {len(ix.get('aliases', {}))}개")
    for p in probs:
        print(" -", p)
    print("문제 없음" if not probs else f"문제 {len(probs)}건")
    return 1 if probs else 0


def cmd_pending(a):
    ix = L.load_index()
    out = []
    for n, m in sorted(ix.get("menus", {}).items()):
        for p in m.get("photos", []):
            r = p.get("repo") or {}
            if r.get("orig") and not (p.get("drive") or {}).get("id"):
                path = os.path.join(ROOT, r["orig"])
                out.append({"name": n, "title": os.path.basename(path), "source": p.get("source"),
                            "size": os.path.getsize(path), "sha256": sha256(path), "path": path})
    if a.json:
        print(json.dumps(out, ensure_ascii=False, indent=1))
    else:
        for o in out:
            print(f"{o['title']}\t{o['size']}\tsha256:{o['sha256']}:{o['path']}")
        print(f"올릴 것 {len(out)}장")
    return 0


def new_photo(name, source, school, generated, made, orig, food=None, main=True, status="ok", **extra):
    p = {"source": source, "school": school, "generated": generated, "made": made, "status": status, "main": main,
         "repo": {"orig": orig}, "drive": {}}
    if food:
        p["repo"]["food"] = food
    full = os.path.join(ROOT, orig)
    if os.path.exists(full):
        p["sha256"] = sha256(full)
        p["size"] = os.path.getsize(full)
    p.update({k: v for k, v in extra.items() if v is not None})
    return p


def cmd_scan(a):
    ix = L.load_index()
    src = ix.get("sources", {}).get(a.source, {})
    added = []
    for f in sorted(os.listdir(PHOTOS)):
        if not f.endswith(".png"):
            continue
        n = f[:-4]
        k = L.key_of(n)
        if k not in ix.get("menus", {}) and L.resolve(ix, n)[1] == "alias":
            continue                      # 별칭 사본은 목록에 따로 넣지 않음
        m = ix.setdefault("menus", {}).setdefault(k, {"aliases": [], "photos": []})
        orig = f"photos/{f}"
        if any((p.get("repo") or {}).get("orig") == orig for p in m["photos"]):
            continue
        food = f"photos_food/{f}" if os.path.exists(os.path.join(FOOD, f)) else None
        m["photos"].append(new_photo(k, a.source, src.get("school", ""), src.get("generated", "ai"), today(), orig, food,
                                     main=not any(p.get("main") for p in m["photos"])))
        added.append(k)
    if not added:
        print("새로 넣을 사진 없음"); return 0     # 목록을 건드리지 않음(자동 실행 때 빈 커밋 방지)
    ix["updated"] = today()
    L.save_index(ix)
    print(f"새로 넣음 {len(added)}: {', '.join(added)}")
    return 0


def cmd_merge(a):
    ix = L.load_index()
    raw = json.load(open(a.listing, encoding="utf-8"))
    if isinstance(raw, list) and raw and isinstance(raw[0], dict) and "text" in raw[0]:
        raw = json.loads(raw[0]["text"])          # Claude 도구 결과를 그대로 저장한 모양
    files = raw.get("files", raw) if isinstance(raw, dict) else raw
    by = {}
    for f in files:
        by.setdefault(f.get("title"), []).append(f)
    hit = miss = 0
    for n, m in ix.get("menus", {}).items():
        for p in m.get("photos", []):
            r = p.get("repo") or {}
            if not r.get("orig"):
                continue
            title = os.path.basename(r["orig"])
            size = os.path.getsize(os.path.join(ROOT, r["orig"]))
            c = [f for f in by.get(title, []) if int(f.get("fileSize", -1)) == size]
            if c:
                p["drive"] = {"id": c[0]["id"], "name": title, "folder": a.folder, "size": size}
                hit += 1
            else:
                miss += 1
    ix["updated"] = today()
    L.save_index(ix)
    print(f"드라이브 id 채움 {hit}장, 못 찾음 {miss}장")
    return 0


# ---------- 드라이브 → 저장소 ----------
def quality(im):
    """(통과 여부, 이유 목록). numpy·opencv 가 없으면 크기·밝기만 본다."""
    reasons = []
    w, h = im.size
    if min(w, h) < Q_MIN_SIDE:
        reasons.append(f"작음 {w}x{h}")
    g = im.convert("L")
    px = list(g.resize((64, 64)).getdata())
    mean = sum(px) / len(px)
    if not (Q_BRIGHT[0] <= mean <= Q_BRIGHT[1]):
        reasons.append(f"밝기 {mean:.0f}")
    try:
        import numpy as np, cv2
        arr = np.asarray(g.resize((min(w, 512), int(h * min(w, 512) / w))))
        sharp = float(cv2.Laplacian(arr, cv2.CV_64F).var())
        if sharp < Q_MIN_SHARP:
            reasons.append(f"흐림 {sharp:.0f}")
    except Exception:
        pass
    return (not reasons), reasons


def to_square(im, side=OUT_SIDE):
    """긴 변을 side 에 맞추고 흰 배경 정사각형 가운데에 놓음(정문 사진과 같은 512px·흰 배경)"""
    from PIL import Image
    im = im.convert("RGBA")
    im.thumbnail((side, side))
    bg = Image.new("RGB", (side, side), (255, 255, 255))
    bg.paste(im, ((side - im.width) // 2, (side - im.height) // 2), im)
    return bg


def cmd_ingest(a):
    from PIL import Image
    ix = L.load_index()
    src = ix.get("sources", {}).get(a.source)
    if not src:
        print(f"모르는 출처 {a.source} — 목록 sources 에 먼저 넣으세요"); return 1
    made = []
    for f in sorted(os.listdir(a.folder)):
        if not f.lower().endswith(IMG_EXT):
            continue
        k = L.key_of(os.path.splitext(f)[0])
        if not k:
            print("  이름 정리 실패, 건너뜀:", f); continue
        im = Image.open(os.path.join(a.folder, f))
        ok, why = quality(im)
        m = ix.setdefault("menus", {}).setdefault(k, {"aliases": [], "photos": []})
        has_main = any(p.get("main") for p in m["photos"])
        status = "ok" if ok else "candidate"
        main = ok and not has_main
        # 대표가 될 때만 photos/<메뉴>.png 로(앱이 바로 씀). 나머지는 photos_extra/ 에 두고 목록에만 적음
        if main:
            rel = f"photos/{k}.png"
        else:
            tag = (a.date or today().replace("-", "")) + (("_" + a.slot) if a.slot else "")
            rel = f"photos_extra/{a.source}/{k}_{tag}.png"
        out = os.path.join(ROOT, rel)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        to_square(im).save(out, "PNG", optimize=True)
        m["photos"].append(new_photo(k, a.source, src.get("school", ""), a.generated or src.get("generated", "photo"),
                                     today(), rel, main=main, status=status, date=a.date, slot=a.slot,
                                     note=("; ".join(why) or None)))
        made.append(f"{k}({'대표' if main else status}{' ' + ','.join(why) if why else ''})")
    names = sorted(f[:-4] for f in os.listdir(PHOTOS) if f.endswith(".png"))
    json.dump(names, open(os.path.join(ROOT, "photos.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    ix["updated"] = today()
    L.save_index(ix)
    print(f"넣음 {len(made)}: {', '.join(made)}")
    print("다음: python tools/cutout.py  (photos_food/ 와 photos_food.json 갱신) → scan 결과 확인: python tools/meal-photo-sync.py check")
    return 0


def cmd_export(a):
    ix = L.load_index()
    with open(a.out, "w", encoding="utf-8") as f:
        json.dump(ix, f, ensure_ascii=False, indent=1)
    print("만듦:", a.out)
    return 0


def main():
    ap = argparse.ArgumentParser(description="공용 급식 사진 창고 동기화")
    sp = ap.add_subparsers(dest="cmd", required=True)
    sp.add_parser("check").set_defaults(fn=cmd_check)
    p = sp.add_parser("pending-upload"); p.add_argument("--json", action="store_true"); p.set_defaults(fn=cmd_pending)
    p = sp.add_parser("scan-repo"); p.add_argument("--source", default="정문_생성"); p.set_defaults(fn=cmd_scan)
    p = sp.add_parser("merge-drive"); p.add_argument("listing"); p.add_argument("--folder", default="원본/정문_생성"); p.set_defaults(fn=cmd_merge)
    p = sp.add_parser("ingest"); p.add_argument("folder"); p.add_argument("--source", required=True)
    p.add_argument("--generated", choices=["ai", "photo"]); p.add_argument("--date"); p.add_argument("--slot"); p.set_defaults(fn=cmd_ingest)
    p = sp.add_parser("export-drive-index"); p.add_argument("out"); p.set_defaults(fn=cmd_export)
    a = ap.parse_args()
    sys.exit(a.fn(a))


if __name__ == "__main__":
    main()
