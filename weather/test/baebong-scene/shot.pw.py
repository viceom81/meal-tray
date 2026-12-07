# 배봉초 배경 장면 미리보기 스크린샷(playwright): python3 weather/test/baebong-scene/shot.pw.py [출력폴더]
# 정문 상황판을 띄우고 배경만 배봉초 장면으로 바꾼 preview.html 을 1920x1080·1820x2048(폴드)·844x390(폰 가로)에서 찍어요.
import os, sys, mimetypes
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/baebong-scene'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
BASE = 'http://wt.test/weather/test/baebong-scene/preview.html'
def serve(route):
    u = route.request.url.split('?')[0].replace('http://wt.test', '')
    fp = ROOT + u
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
fails = []
CASES = [('1920x1080', 1920, 1080, 'clear', '11:04'), ('1920x1080', 1920, 1080, 'night', '19:30'), ('1920x1080', 1920, 1080, 'cloudy', '11:04'),
         ('1920x1080', 1920, 1080, 'snow', '11:04'), ('1920x1080', 1920, 1080, 'illust', '11:04'), ('1820x2048', 1820, 2048, 'clear', '11:04'),
         ('1820x2048', 1820, 2048, 'night', '19:30'), ('844x390', 844, 390, 'clear', '11:04')]
with sync_playwright() as p:
    b = p.chromium.launch()
    for tag, W, H, v, t in CASES:
        ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 900, service_workers='block')
        ctx.route('http://wt.test/**', serve); ctx.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        st = 'snow' if v == 'snow' else ('cloudy' if v == 'cloudy' else 'clear')
        pg.goto(f'{BASE}?v={v}&date=2026-12-07&time={t}&state={st}'); pg.wait_for_timeout(5500)
        fr = pg.frame_locator('#f')
        ok = pg.evaluate("(()=>{var d=document.getElementById('f').contentDocument;var i=d&&d.querySelector('#bbBg img');return !!(i&&i.complete&&i.naturalWidth>0)})()")
        print(('ok   ' if ok else 'FAIL ') + f'{tag} {v}: 배봉 배경 그림 뜸')
        if not ok: fails.append(tag + v)
        pg.screenshot(path=f'{OUT}/{tag}_{v}.png')
        ctx.close()
    b.close()
print('FAIL %d' % len(fails) if fails else 'ALL OK'); sys.exit(1 if fails else 0)
