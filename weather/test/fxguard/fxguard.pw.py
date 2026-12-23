# 큰 창 그리기 지킴이 점검(playwright): python3 weather/test/fxguard/fxguard.pw.py [출력폴더]
# 하단 바 「날씨」 → 날씨 자세히 창 → 탭 5개(지금·시간별·이번 주·자세히·공부) 이동 때마다 창 상자가 화면 안에서 잘리지 않는지, 「공부」 탭의 학습 카드가 안 잘리는지,
# (날씨를 못 받으면 창이 「날씨를 받는 중」으로 떠요 → 이 시험은 바깥을 막으므로 mock=1 견본 날씨로 열어요)
# 창이 확대된 동안(mg-zoom) 장면 층이 숨고 닫으면 돌아오는지, 전자칠판 크기(1920×1080)에서는 mg-* 가 안 붙는지, ?fx=lite/full/auto · jm.fx 기억을 확인해요.
import os, sys, mimetypes
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/fxguard'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
BASE = 'http://wt.test/weather/index.html'
def serve(route):
    u = route.request.url.split('?')[0].replace('http://wt.test', '')
    fp = ROOT + u
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def mk(p, w, h, touch=False):
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, service_workers='block')
    ctx.route('http://wt.test/**', serve); ctx.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); return b, pg, errs
RECT = "(s)=>{var e=document.querySelector(s);if(!e)return null;var r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,innerWidth,innerHeight]}"
def inside(r): return r and r[0] >= -1 and r[1] >= -1 and r[2] <= r[4] + 1 and r[3] <= r[5] + 1
with sync_playwright() as p:
    for tag, W, H, touch in [('big', 1820, 2048, True), ('land', 844, 390, True), ('port', 540, 1200, True), ('wide', 1920, 1080, False)]:
        b, pg, errs = mk(p, W, H, touch)
        pg.goto(BASE + '?mock=1&mockweather=clear&sw=off&time=10:30&date=2026-12-04'); pg.wait_for_timeout(4500)
        pg.evaluate("document.getElementById('barHandle').click()"); pg.wait_for_timeout(600)
        pg.evaluate("document.querySelector('.bar-btn[data-id=btn_weather]').click()"); pg.wait_for_timeout(1500)
        check(pg.evaluate("!document.getElementById('modal').hidden"), f'{tag}: 날씨 창 열림')
        narrow = W / H < 1.5
        cls = pg.evaluate("document.documentElement.className")
        check(('mg-open' in cls) == narrow and ('mg-zoom' in cls) == narrow, f'{tag}: mg-open/mg-zoom {"켜짐" if narrow else "꺼짐(넓은 화면은 영향 없음)"} — {cls}')
        if narrow:
            check(pg.evaluate("getComputedStyle(document.getElementById('sceneLayer')).visibility") == 'hidden', f'{tag}: 확대 중 장면 층 숨김')
            check(pg.evaluate("getComputedStyle(document.getElementById('modalBox')).visibility") == 'visible', f'{tag}: 창은 보임')
        else:
            check(pg.evaluate("getComputedStyle(document.getElementById('sceneLayer')).visibility") == 'visible', f'{tag}: 장면 층 그대로')
        for tab in ['now', 'hours', 'week', 'more', 'study']:
            pg.evaluate("t=>document.querySelector('.wxt-tab[data-wxt='+t+']').click()", tab); pg.wait_for_timeout(500)
            r = pg.evaluate(RECT, '#modalBox')
            check(inside(r), f'{tag}/{tab}: 창 상자가 화면 안 {[round(x) for x in r]}')
            check(pg.evaluate("window.JMFxLite.check && !window.JMFxLite.check()"), f'{tag}/{tab}: 지킴이 점검 통과 ({pg.evaluate("JMFxLite.lastProblem")})')
            if tab == 'study':   # 예전 「날씨 학습」 단추 자리(sunFlow unified 부터 「공부」 탭의 카드)
                g = pg.evaluate("[...document.querySelectorAll('#modalBox .sf-card')].map(e=>{var r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,innerWidth,innerHeight]})")
                check(len(g) >= 3 and all(inside(x) and (x[3] - x[1]) > 20 for x in g), f'{tag}: 「공부」 탭 학습 카드 {len(g)}개가 안 잘림 {[[round(v) for v in x[:4]] for x in g if not inside(x)]}')
            pg.screenshot(path=f'{OUT}/{tag}_{tab}.png')
        pg.evaluate("document.querySelector('#modalBox [data-close]').click()"); pg.wait_for_timeout(900)
        cls = pg.evaluate("document.documentElement.className")
        check('mg-open' not in cls and 'mg-zoom' not in cls and 'modal-open' not in cls, f'{tag}: 닫으면 mg-* 모두 꺼짐 — {cls}')
        check(pg.evaluate("getComputedStyle(document.getElementById('sceneLayer')).visibility") == 'visible', f'{tag}: 닫으면 장면 돌아옴')
        check(not errs, f'{tag}: 오류 없음 {errs}')
        b.close()
    # 스위치: ?fx=lite / full / auto · jm.fx 기억 · 자동 감지
    b, pg, errs = mk(p, 1820, 2048, True)
    pg.goto(BASE + '?fx=full&sw=off'); pg.wait_for_timeout(800)
    check(pg.evaluate("!document.documentElement.classList.contains('fx-lite')"), 'fx=full: 가벼운 효과 꺼짐')
    pg.goto(BASE + '?fx=lite&sw=off'); pg.wait_for_timeout(800)
    check(pg.evaluate("document.documentElement.classList.contains('fx-lite')"), 'fx=lite: 켜짐')
    pg.goto(BASE + '?sw=off'); pg.wait_for_timeout(800)
    check(pg.evaluate("document.documentElement.classList.contains('fx-lite') && localStorage.getItem('jm-fx')") == 'lite', 'fx=lite 기억(jm-fx)')
    pg.goto(BASE + '?fx=auto&sw=off'); pg.wait_for_timeout(500)
    pg.evaluate("localStorage.setItem('jm.fx','lite')"); pg.goto(BASE + '?sw=off'); pg.wait_for_timeout(800)
    check(pg.evaluate("document.documentElement.classList.contains('fx-lite')"), 'jm.fx=lite 기억을 읽음')
    pg.goto(BASE + '?fx=auto&sw=off'); pg.wait_for_timeout(500)
    check(pg.evaluate("localStorage.getItem('jm.fx')") is None and pg.evaluate("localStorage.getItem('jm-fx')") is None, 'fx=auto: 두 기억 모두 지움')
    b.close()
    # 자동 감지: 창 상자 높이를 일부러 눌러서(보이는 높이 < 90%) 켜지는지 — 일반 PC 화면이라 lite 가 꺼진 상태에서 시작
    b, pg, errs = mk(p, 1920, 1080, False)
    pg.goto(BASE + '?mock=1&fx=full&sw=off&mockweather=clear'); pg.wait_for_timeout(4000)
    pg.goto(BASE + '?mock=1&sw=off&mockweather=clear'); pg.wait_for_timeout(4000)   # fx=full 은 기억돼요 → 지우고 다시
    pg.evaluate("localStorage.removeItem('jm-fx')")
    pg.reload(); pg.wait_for_timeout(4000)
    pg.evaluate("document.getElementById('barHandle').click()"); pg.wait_for_timeout(500)
    pg.evaluate("document.querySelector('.bar-btn[data-id=btn_weather]').click()"); pg.wait_for_timeout(1200)
    check(pg.evaluate("!document.documentElement.classList.contains('fx-lite')"), '자동: 정상 창에서는 lite 안 켜짐')
    pg.evaluate("var s=document.createElement('style');s.id='sq';s.textContent='#modalBox{max-height:300px !important;overflow:hidden !important}#modalBox *{flex-shrink:0}';document.head.appendChild(s)")
    pg.evaluate("JMFxLite.check()")   # 창이 열린 채 크기가 틀어진 경우: 지킴이 점검을 직접 불러요(열린 뒤 2프레임·0.7초 점검과 같은 함수)
    check(pg.evaluate("document.documentElement.classList.contains('fx-lite') && JMFxLite.auto"), '자동: 잘린 창을 감지하면 fx-lite 켬 (' + str(pg.evaluate("JMFxLite.lastProblem")) + ')')
    check(pg.evaluate("localStorage.getItem('jm.fx')") is None, '자동: PC(마우스) 화면에서는 jm.fx 에 기억하지 않음')
    b.close()
print('\nFAILS:', len(fails)); [print(' -', f) for f in fails]
sys.exit(1 if fails else 0)
