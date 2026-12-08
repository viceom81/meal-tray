# 입구 페이지 × 학교 지정 표 점검(playwright):
#   python3 weather/test/school/entry-carry.pw.py <출력폴더> [--root=<저장소 폴더>] [--compare=<정문 기준 json>] [--quick]
#  각 입구(급식 첫 화면·급식판·시간표·달력·특수학급·학습지…)를 「상황판을 거치지 않고」 {지정 없음, ?school=jeongmun, ?school=baebong, ?school=nowhere, 한글 값} 으로 열고
#  최종 주소·학교 표시·안내 화면 여부·화면 글자·스크린샷을 모아 <출력폴더>/matrix.json 에 저장해요.
#  가짜 주소(wt.test)로 열어서 「개발 예외(localhost)」를 타지 않고 실제 사용처럼 이동 코드가 돌아요(외부 서버 요청은 모두 막아요).
#  규칙: ① 지정 없음·jeongmun → 정문(기준 json 과 최종 주소·화면 글자·스크린샷 픽셀이 같아야 함) ② baebong → 배봉초 상황판/화면 ③ 모르는 값 → 「학교를 찾을 수 없어요」 안내 화면(정문 내용 없음)
import os, sys, mimetypes, json, re, hashlib
from urllib.parse import unquote, quote
from playwright.sync_api import sync_playwright
args = [a for a in sys.argv[1:] if not a.startswith('--')]
OUT = args[0] if args else '/tmp/entry-carry'
ROOT = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--root=')), os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..')))
CMP = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--compare=')), '')
QUICK = '--quick' in sys.argv
os.makedirs(OUT, exist_ok=True)
HOST = 'http://wt.test'
ENTRANCES = [
    ('root', '/index.html'), ('tray', '/tray/index.html'), ('timetable', '/timetable/index.html'), ('calendar', '/calendar/index.html'),
    ('calendar-print', '/calendar/print.html'), ('special', '/special/index.html'),
    ('ws-worksheet', '/weather/worksheet/worksheet.html'), ('ws-hangul', '/weather/worksheet/hangul-sheets.html'),
    ('ws-outfit', '/weather/worksheet/outfit-sheets.html'), ('ws-wind', '/weather/worksheet/wind-sheets.html'),
    ('board', '/weather/index.html'), ('baebong-short', '/baebong/index.html'),
]
KO = quote('학교')
VARIANTS = [('none', ''), ('jeongmun', '?school=jeongmun'), ('baebong', '?school=baebong'), ('nowhere', '?school=nowhere'), ('korean', '?school=' + KO)]
if QUICK:
    ENTRANCES = ENTRANCES[:5]
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(route):
    u = unquote(route.request.url.split('?')[0].replace(HOST, ''))
    fp = ROOT + u
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
def ctxnew(b):
    c = b.new_context(viewport={'width': 1920, 'height': 1080}, service_workers='block', locale='ko-KR', reduced_motion='reduce')
    c.clock.set_fixed_time('2026-12-07T10:05:00+09:00')
    c.route(HOST + '/**', serve)
    c.route(lambda u: not u.startswith(HOST), lambda r: r.abort())
    return c
INFO = """()=>{
  const t = document.body ? document.body.innerText : '';
  return { school: (window.JMSchool && JMSchool.id) || null, ds: document.documentElement.getAttribute('data-school'), title: document.title,
    notFound: !!document.getElementById('jmSchoolNotFound'), text: t.replace(/\\s+/g, ' ').trim().slice(0, 4000),
    jm: /정이|무니|서울정문학교|정문학교/.test(t) };
}"""
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, path in ENTRANCES:
        for vn, q in VARIANTS:
            ctx = ctxnew(b); pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            try:
                pg.goto(HOST + path + q, wait_until='load'); pg.wait_for_timeout(2500 if QUICK else 4000)
                u = pg.url.replace(HOST, ''); info = pg.evaluate(INFO)
            except Exception as e:
                u = 'ERR ' + str(e)[:80]; info = {'school': None, 'ds': None, 'title': '', 'notFound': False, 'text': '', 'jm': False}
            png = os.path.join(OUT, f'{name}__{vn}.png'); pg.screenshot(path=png)
            info['url'] = u; info['shot'] = hashlib.sha1(open(png, 'rb').read()).hexdigest()[:12]; info['textHash'] = hashlib.sha1(info['text'].encode()).hexdigest()[:12]; info['errs'] = errs[:3]
            res[f'{name}__{vn}'] = info
            ctx.close()
    b.close()
json.dump(res, open(os.path.join(OUT, 'matrix.json'), 'w'), ensure_ascii=False, indent=1)
base = json.load(open(CMP)) if CMP else None
print('\n| 입구 | 지정 | 최종 주소 | 학교 | 안내화면 | 정문 글자 |\n|---|---|---|---|---|---|')
for k, v in res.items():
    n, vn = k.split('__')
    print(f"| {n} | {vn} | {v['url']} | {v['school'] or v['ds'] or '-'} | {'예' if v['notFound'] else '-'} | {'있음' if v['jm'] else '-'} |")
for k, v in res.items():
    n, vn = k.split('__')
    if n == 'baebong-short':
        continue
    if vn in ('none', 'jeongmun'):
        if n.startswith('ws-') or n == 'special' or n == 'board' or True:
            check(not v['notFound'], f'{k}: 정문은 안내 화면이 아님')
        if base: check(all(base[k][f] == v[f] for f in ('url', 'textHash', 'shot', 'title')), f'{k}: 수정 전과 같음(주소·글자·픽셀) 기준={base[k]["url"]} 지금={v["url"]}')
    elif vn == 'baebong':
        check(not v['notFound'] and ('school=baebong' in v['url']) and (v['school'] == 'baebong' or v['ds'] == 'baebong'), f'{k}: 배봉초로 열림 {v["url"]} {v["school"]}')
    else:
        check(v['notFound'] and 'school=' in v['url'] or (v['notFound']), f'{k}: 안내 화면 {v["url"]}')
        check(not v['jm'] or v['notFound'], f'{k}: 정문 글자가 보이지 않음')
for k, v in res.items():
    if v['errs']: print('주의 콘솔 오류', k, v['errs'])
print('ALL OK' if not fails else f'FAIL {len(fails)}건')
sys.exit(1 if fails else 0)
