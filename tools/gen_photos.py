"""빠진 급식 사진을 Gemini API로 자동 생성해 photos/에 저장하는 스크립트 (GitHub Actions에서 실행)

환경변수
  GEMINI_API_KEY  : Google AI Studio에서 만든 API 키 (저장소 Settings > Secrets 에 저장)
  GEMINI_MODEL    : 이미지 모델 (기본 gemini-2.5-flash-image)
  WEEKS_AHEAD     : 오늘부터 몇 주 앞까지 볼지 (기본 3)
  UNTIL           : 이 날짜(YYYYMMDD) 이후는 무시 (기본: weather/schools/jeongmun.json 의 schoolYear.mealUntil)
  MAX_IMAGES      : 한 번 실행에 만들 최대 장수 (기본 60)
"""
import base64, datetime as dt, io, json, os, sys, time, urllib.request, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from classify import classify
import meal_photo_lib as LIB   # 공용 급식 사진 창고(tray/data/meal-photo-index.json) — 있으면 Gemini 대신 창고 사진을 씀

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PHOTOS = os.path.join(ROOT, "photos")
KEY = os.environ.get("GEMINI_API_KEY", "").strip()
MODEL = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash-image").strip()
WEEKS = int(os.environ.get("WEEKS_AHEAD", "3"))


def _meal_until():
    """끝 날짜 한 곳: weather/schools/jeongmun.json 의 schoolYear.mealUntil (docs/new-school-year.md).
    환경 변수 UNTIL 이 있으면 그 값이 먼저(손으로 돌릴 때). 둘 다 못 읽으면 아무것도 만들지 않아요(끝 날짜를 모르는 채로 계속 만들면 안 되니까)."""
    v = os.environ.get("UNTIL", "").strip()
    if not v:
        try:
            with open(os.path.join(ROOT, "weather", "schools", "jeongmun.json"), encoding="utf-8") as f:
                v = str((json.load(f).get("schoolYear") or {}).get("mealUntil") or "")
        except Exception:
            v = ""
    return v if len(v) == 8 and v.isdigit() else "00000000"


UNTIL = _meal_until()
MAX = int(os.environ.get("MAX_IMAGES", "60"))
NEIS = "https://open.neis.go.kr/hub/mealServiceDietInfo?Type=json&pSize=100&ATPT_OFCDC_SC_CODE=B10&SD_SCHUL_CODE=7010457"
KST = dt.timezone(dt.timedelta(hours=9))


def get_json(url, data=None, headers=None):
    req = urllib.request.Request(url, data=data, headers=headers or {})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read().decode("utf-8"))


def menus_for_weeks():
    today = dt.datetime.now(KST).date()
    mon = today - dt.timedelta(days=today.weekday())
    out = {}
    for w in range(WEEKS):
        a = mon + dt.timedelta(weeks=w); b = a + dt.timedelta(days=4)
        f, t = a.strftime("%Y%m%d"), min(b.strftime("%Y%m%d"), UNTIL)
        if f > UNTIL:
            break
        j = get_json(f"{NEIS}&MLSV_FROM_YMD={f}&MLSV_TO_YMD={t}")   # 나이스는 한 주씩 요청해야 전부 나옴
        rows = j.get("mealServiceDietInfo", [{}, {}])[1].get("row", []) if "mealServiceDietInfo" in j else []
        for r in rows:
            if r.get("MMEAL_SC_NM") == "중식":
                out[r["MLSV_YMD"]] = r["DDISH_NM"].split("<br/>")
        print(f"{f}~{t}: {len(rows)} rows")
    return out


def prompt_for(name):
    # 음식만! 식판·접시·그릇·팬은 그리지 않는다(식판 안에 또 식판이 보이는 문제 방지)
    if any(name == f or name.endswith(f) for f in ("감", "배", "사과", "귤", "메론", "파인애플", "바나나", "한라봉", "딸기", "포도", "키위", "오렌지")):
        what = f"먹기 좋게 까거나 자른 {name}"
    else:
        what = f"{name} 음식 한 그릇 분량"
    return (f"한국 학교 급식 메뉴 '{name}'의 실사 음식 사진. {what}만 가운데에 크게, 위에서 내려다본 구도. "
            "접시·그릇·식판·냄비·팬·쟁반·수저·테이블 없이 음식만 단독으로, 완전한 순백 배경, 밝고 깨끗한 조명, "
            "한 가지 음식만, 글자·로고·사람 없음, 정사각형.")


def generate(name):
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"
    body = {"contents": [{"parts": [{"text": prompt_for(name)}]}],
            "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": "1:1"}}}
    for attempt in range(2):
        try:
            j = get_json(url, json.dumps(body).encode(), {"Content-Type": "application/json", "x-goog-api-key": KEY})
            for c in j.get("candidates", []):
                for p in c.get("content", {}).get("parts", []):
                    d = p.get("inlineData") or p.get("inline_data")
                    if d and d.get("data"):
                        return base64.b64decode(d["data"])
            print("  no image in response:", json.dumps(j)[:300])
        except urllib.error.HTTPError as e:
            msg = e.read().decode("utf-8", "ignore")[:300]
            print(f"  HTTP {e.code}: {msg}")
            if e.code in (400, 401, 403):
                raise SystemExit("API 키나 모델 설정을 확인하세요.")
            if e.code == 429 and ("prepay" in msg.lower() or "billing" in msg.lower() or "credit" in msg.lower()):
                return None   # 잔액/결제 문제는 재시도해도 소용없음
        except Exception as e:
            print("  error:", e)
        time.sleep(10 * (attempt + 1))
    return None


def save_png(raw, path):
    from PIL import Image
    im = Image.open(io.BytesIO(raw)).convert("RGB")
    im.thumbnail((512, 512))
    im.save(path, "PNG", optimize=True)


def main():
    if not KEY:
        raise SystemExit("GEMINI_API_KEY가 없습니다. 저장소 Settings > Secrets and variables > Actions 에 추가하세요.")
    today = dt.datetime.now(KST).strftime("%Y%m%d")
    if today > UNTIL:
        print("운영 기간이 끝났습니다."); return
    menus = menus_for_weeks()
    have = {f[:-4] for f in os.listdir(PHOTOS) if f.endswith(".png")}
    # 테두리를 못 지워 '새 사진 필요'로 표시된 메뉴는 음식만 나온 새 사진으로 다시 만든다
    try:
        adj = json.load(open(os.path.join(ROOT, "photos_adjust.json"), encoding="utf-8"))
    except Exception:
        adj = {}
    redo = {k for k, v in adj.items() if v.get("skip")}
    have -= redo
    need = []
    for d in sorted(menus):
        c = classify(menus[d])
        for n in [c["rice"], c["soup"], *c["small"]]:
            if n and n not in have and n not in need:
                need.append(n)
    # ① 창고 먼저: 같은 음식 다른 이름(별칭·친환경 같은 꾸밈말)이면 창고 대표 사진을 복사하고 Gemini 를 부르지 않는다
    lib = LIB.load_index()
    reused = []
    for n in list(need):
        hit, via = LIB.resolve(lib, n)
        if hit and hit != n and hit not in redo and os.path.exists(os.path.join(PHOTOS, f"{hit}.png")):
            import shutil
            shutil.copyfile(os.path.join(PHOTOS, f"{hit}.png"), os.path.join(PHOTOS, f"{n}.png"))
            need.remove(n); reused.append(f"{n}←{hit}")
    if reused:
        print("창고에서 가져옴(생성 안 함):", reused)
    print("missing:", need)
    made, fails = [], 0
    for n in need[:MAX]:
        print("generating", n, flush=True)
        raw = generate(n)
        if raw:
            save_png(raw, os.path.join(PHOTOS, f"{n}.png")); made.append(n); fails = 0
            if n in adj:
                adj.pop(n)
                json.dump(adj, open(os.path.join(ROOT, "photos_adjust.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        else:
            fails += 1
            if fails >= 3:   # 결제·한도 문제로 연속 실패하면 비용·시간 낭비 없이 멈춤
                print("연속 3번 실패해서 멈춥니다. 결제/한도를 확인하세요.", flush=True)
                break
        time.sleep(4)
    names = sorted(f[:-4] for f in os.listdir(PHOTOS) if f.endswith(".png"))
    json.dump(names, open(os.path.join(ROOT, "photos.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print(f"made {len(made)}: {made}")
    with open(os.environ.get("GITHUB_STEP_SUMMARY", os.devnull), "a", encoding="utf-8") as s:
        s.write(f"### 급식 사진 자동 생성\n- 창고에서 가져온 사진: {len(reused)}장 {', '.join(reused)}\n- 새로 만든 사진: {len(made)}장 {', '.join(made)}\n- 남은 메뉴: {len(need) - len(made)}개\n")


if __name__ == "__main__":
    main()
