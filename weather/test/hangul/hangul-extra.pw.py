# 글자 짝꿍 추가 점검(playwright): 움직임 시간차(일반 vs 정지) · 도움 사다리 시간 · 교사 설정 · 실제 index.html 안에서 열기
import os, sys, mimetypes, json
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/hf-extra'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..')); os.makedirs(OUT, exist_ok=True)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(route):
    u = route.request.url.split('?')[0].replace('http://wt.test', ''); fp = ROOT + u
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
def ctxnew(b, W, H):
    c = b.new_context(viewport={'width': W, 'height': H}, service_workers='block'); c.route('http://wt.test/**', serve); c.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort()); return c
D = 'http://wt.test/weather/test/hangul/demo.html?'
def to_build(pg):
    pg.wait_for_selector('.hf-pic'); pg.click('.hf-pic'); pg.click('.hf-go'); pg.wait_for_selector('.hf-pc:not(.hf-lock)', timeout=15000)
with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    # ① 움직임 시간차: 쉬움에서 조각을 한 번 누르면 느리게 날아감 / 정지 대체는 바로 놓임
    for name, q in (('motion', ''), ('lite', '&fx=lite')):
        ctx = ctxnew(b, 1920, 1080); pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(D + 'level=2&w=우유&tempo=1' + q)   # 보통: 시범 건너뛰고 빈칸 하나부터
        pg.wait_for_selector('.hf-pic'); pg.click('.hf-pic'); pg.click('.hf-go'); pg.wait_for_selector('[data-a="skip"]'); pg.click('[data-a="skip"]')
        pg.wait_for_selector('.hf-pc:not(.hf-lock)', timeout=20000); pg.wait_for_timeout(500)
        st = pg.evaluate("(()=>{const t=__inst.state.pk.todo[0];return t})()")
        sel = '.hf-pc[data-j="%s"][data-r="%s"]:not(.hf-lock)' % (st['j'], st['r'])
        x0 = pg.evaluate("s=>document.querySelector(s).getBoundingClientRect().left", sel)
        pg.click(sel); xs = []
        for ms in (120, 500, 1500):
            pg.wait_for_timeout(ms if not xs else ms - [120, 500, 1500][len(xs) - 1]); xs.append(pg.evaluate("s=>document.querySelector(s).getBoundingClientRect().left", sel))
            if name == 'motion' and len(xs) == 2: pg.screenshot(path=OUT + '/anim-mid-flight.png')
        print(name, '조각 left', round(x0), [round(x) for x in xs])
        if name == 'motion': check(xs[0] > xs[1] > xs[2] and abs(xs[0] - xs[2]) > 20 and abs(xs[1] - xs[2]) > 5, '일반: 조각이 시간을 두고 이동 ' + str(xs))
        else: check(abs(xs[0] - xs[2]) < 2, '정지(?fx=lite): 바로 제자리 ' + str(xs))
        ctx.close()
    # ② 도움 사다리 시간(쉬움 = 2.4초 · 4.8초 · 7.2초)
    ctx = ctxnew(b, 1920, 1080); pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(D + 'level=1&w=아기&tempo=1'); pg.wait_for_selector('.hf-pic'); pg.click('.hf-pic'); pg.click('.hf-go'); pg.wait_for_selector('[data-a="skip"]'); pg.click('[data-a="skip"]')
    pg.wait_for_selector('.hf-pc:not(.hf-lock)', timeout=20000)
    got = {}
    pg.evaluate("window.__t0=performance.now()")
    for _ in range(140):
        pg.wait_for_timeout(100); r = pg.evaluate("({h:!!document.querySelector('.hf-pc.hf-hint'),f:!!document.querySelector('.hf-fing'),d:!!document.querySelector('.hf-pc.hf-dim'),t:performance.now()-window.__t0})")
        for k in 'hfd':
            if r[k] and k not in got: got[k] = r['t']
        if len(got) == 3: break
    print('도움 시각(ms)', {k: round(v) for k, v in got.items()})
    check(2300 <= got.get('h', 0) <= 3300 and 4600 <= got.get('f', 0) <= 5600 and 7000 <= got.get('d', 0) <= 8000, '쉬움 도움 사다리 시간 2.4·4.8·7.2초 ' + str(got))
    pg.screenshot(path=OUT + '/hint-ladder.png'); ctx.close()
    # ③ 교사 설정(톱니 꾹 누르기)
    for tag, W, H in (('big', 1920, 1080), ('port', 540, 1200), ('land', 844, 390)):
        ctx = ctxnew(b, W, H); pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(D + 'level=1&tempo=0.3'); pg.wait_for_selector('.hf-gear')
        bb = pg.locator('.hf-gear').bounding_box(); pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); pg.mouse.down(); pg.wait_for_timeout(900); pg.mouse.up()
        pg.wait_for_selector('.hf-teacher'); pg.wait_for_timeout(300); pg.screenshot(path=OUT + '/teacher-%s.png' % tag)
        r = pg.evaluate("(()=>{const t=document.querySelector('.hf-teacher');return {sw:t.scrollWidth,cw:t.clientWidth,btn:[...t.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().height<55.5).length}})()")
        check(r['sw'] <= r['cw'] + 1 and r['btn'] == 0, tag + ' 교사 설정 가로 넘침·작은 단추 없음 ' + str(r))
        if tag == 'big':
            pg.evaluate("(()=>{const i=document.querySelector('.hf-hr-in');i.value=7;i.dispatchEvent(new Event('input',{bubbles:true}))})()")
            pg.click('.hf-t-words button >> nth=0'); pg.wait_for_timeout(200)
            sv = pg.evaluate("JSON.parse(localStorage.getItem('jm.level.hangul'))")
            check(sv['hintSec'] == 7 and len(sv['words']['easy']) == 4, '교사 설정 저장 ' + json.dumps(sv, ensure_ascii=False))
            pg.click('[data-a="tclose"]'); check(pg.evaluate("!document.querySelector('.hf-teacher')"), '교사 설정 닫힘')
        ctx.close()
    # ④ 실제 index.html 안에서 열기(1920x1080 무대 · 좁은 화면 · mg-zoom)
    for tag, W, H, cls in (('stage', 1920, 1080, ''), ('narrow', 540, 1200, ''), ('zoom', 1920, 1080, 'mg-zoom')):
        ctx = ctxnew(b, W, H); pg = ctx.new_page(); ie = []
        pg.on('pageerror', lambda e: ie.append(str(e)))
        pg.goto('http://wt.test/weather/index.html?fx=' + ('lite' if cls else 'x')); pg.wait_for_timeout(1500)
        pg.add_style_tag(url='http://wt.test/weather/css/hangul-flip.css')
        for s in ('hangul-logic', 'hangul-words', 'hangul-flip'): pg.add_script_tag(url='http://wt.test/weather/js/%s.js' % s)
        if cls: pg.evaluate("document.documentElement.classList.add('%s')" % cls)
        pg.evaluate("window.__inst=JMHangulFlip.open(document.body,{level:2,words:['아기','우유'],tempo:0.25,speak:function(){},chime:function(){}})"); pg.wait_for_timeout(600)
        pg.click('.hf-pic'); pg.click('.hf-go'); pg.wait_for_selector('.hf-split', timeout=10000); pg.wait_for_timeout(500)
        pg.screenshot(path=OUT + '/index-%s-demo.png' % tag)
        r = pg.evaluate("(()=>{const r=document.querySelector('.hf-root').getBoundingClientRect(),top=document.elementFromPoint(innerWidth/2,innerHeight/2);return {w:r.width,h:r.height,onTop:!!(top&&top.closest('.hf-root')),sc:document.documentElement.scrollHeight>innerHeight+1}})()")
        check(r['onTop'] and abs(r['w'] - W) < 2 and abs(r['h'] - H) < 2, 'index.html(%s)에서 화면을 덮고 맨 위 %s' % (tag, r))
        pg.click('.hf-split'); pg.wait_for_timeout(1200); pg.screenshot(path=OUT + '/index-%s-split.png' % tag)
        pg.evaluate("__inst.close()"); check(pg.evaluate("!document.querySelector('.hf-root')"), 'index.html(%s) 닫기' % tag)
        check(not ie, 'index.html(%s) 페이지 오류 0 %s' % (tag, ie[:2]))
        ctx.close()
    check(not errs, '콘솔 오류 0 ' + str(errs[:2]))
    b.close()
print('FAILS:', len(fails))
for f in fails: print('  - ' + f)
sys.exit(1 if fails else 0)
