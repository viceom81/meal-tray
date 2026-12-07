"""공용 급식 사진 창고 — 파이썬 쪽 공용 함수 (tools/gen_photos.py, tools/meal-photo-sync.py 가 씀)

메뉴 이름 정리 규칙은 weather/js/hangul-logic.js 의 normalizeMenu 와 같고(tray/js/photo-library.js 도 같은 규칙),
tray/test/photo-library.test.js 가 세 곳의 결과가 같은지 확인한다.
목록 파일: tray/data/meal-photo-index.json  (설계: docs/meal-photo-library.md)
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(ROOT, "tray", "data", "meal-photo-index.json")
PREFIX = ["친환경", "유기농", "무농약", "국내산", "국산", "우리밀", "한우", "한돈"]

_OPEN = "(（\\[［{〔〈<《【"
_CLOSE = ")）\\]］}〕〉>》】"
_PAIR = re.compile("[" + _OPEN + "][^()（）\\[\\]［］{}〔〕〈〉<>《》【】]*[" + _CLOSE + "]")
_UNCLOSED = re.compile("[(（\\[［{〔〈《【].*$", re.M)
_SPLIT = re.compile("[\\n\\r/,，、&＆+＋·・|;]+")


def split_menu(s):
    """나이스 메뉴 글 → 한글만 남긴 항목 배열 (normalizeMenu 와 같은 규칙)"""
    if s is None:
        return []
    if isinstance(s, (list, tuple)):
        out = []
        for x in s:
            for w in split_menu(x):
                if w not in out:
                    out.append(w)
        return out
    s = re.sub(r"<br\s*/?>", "\n", str(s), flags=re.I)
    s = re.sub(r"<[^>]*>", " ", s).replace("&amp;", "&")
    s = re.sub(r"&lt;|&gt;|&quot;|&#39;|&nbsp;", " ", s)
    for _ in range(4):
        s = _PAIR.sub(" ", s)
    s = _UNCLOSED.sub(" ", s)
    out = []
    for part in _SPLIT.split(s):
        w = re.sub(r"[^가-힣]", "", part)
        if w and w not in out:
            out.append(w)
    return out


def key_of(s):
    """창고 열쇠: 정리한 첫 항목 + 앞 꾸밈말(친환경·유기농…) 제거"""
    a = split_menu(s)
    w = a[0] if a else ""
    for _ in range(3):
        hit = next((p for p in PREFIX if len(w) > len(p) and w.startswith(p)), None)
        if not hit:
            break
        w = w[len(hit):]
    return w


def load_index(path=INDEX):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {"version": 1, "menus": {}, "aliases": {}, "sources": {}}


def save_index(ix, path=INDEX):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(ix, f, ensure_ascii=False, indent=1)
        f.write("\n")


def main_photo(ix, name):
    m = ix.get("menus", {}).get(name)
    if not m:
        return None
    ok = [p for p in m.get("photos", []) if p.get("status", "ok") == "ok"]
    return next((p for p in ok if p.get("main")), ok[0] if ok else None)


def resolve(ix, raw):
    """메뉴 이름 → (창고 대표 이름, 'exact'|'alias') 또는 (None, None). 후보·검토 사진만 있으면 없음으로 본다."""
    k = key_of(raw)
    if not k:
        return None, None
    menus = ix.get("menus", {})
    if k in menus and main_photo(ix, k):
        return k, "exact"
    amap = {key_of(a): key_of(t) for a, t in ix.get("aliases", {}).items()}
    for n, m in menus.items():
        for a in m.get("aliases", []):
            amap[key_of(a)] = n
    t = amap.get(k)
    if t and t in menus and main_photo(ix, t):
        return t, "alias"
    return None, None
