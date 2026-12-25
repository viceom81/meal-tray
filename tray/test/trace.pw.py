# 따라 쓰기 「지우개」·「글자체」 화면 점검(playwright): python3 tray/test/trace.pw.py [출력폴더]  (기본 /tmp/trace_shots)
#  문지른 자리만 지워지는지 · 펜으로 돌아오기 · 다 지우면 저절로 펜 · 한 획 지우기 · 단추 크기와 줄 넘침
import os, sys, mimetypes
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/trace_shots')
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.makedirs(OUT, exist_ok=True)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(route):
    fp = ROOT + unquote(route.request.url.split('?')[0].replace('http://wt.test', ''))
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
INK = """([x,y])=>{const c=document.getElementById('trCanvas');return c.getContext('2d').getImageData(Math.round(c.width*x),Math.round(c.height*y),1,1).data[3]}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    only = os.environ.get('SIZE')   # 예: SIZE=1920x1080 이면 그 크기만
    for W, H, school in [(1920, 1080, ''), (1500, 800, ''), (1024, 768, '&school=baebong'), (800, 1200, '')]:
        if only and only != '%dx%d' % (W, H): continue
        c = b.new_context(viewport={'width': W, 'height': H}, service_workers='block', locale='ko-KR')
        c.route('http://wt.test/**', serve); c.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
        pg = c.new_page(); errs = []; pg.on('pageerror', lambda x: errs.append(str(x)))
        pg.goto('http://wt.test/tray/index.html?from=board&mock&date=2026-12-03&level=3' + school); pg.wait_for_timeout(900)
        tag = '%dx%d%s ' % (W, H, school)
        for i in range(pg.locator('.card').count()):   # 첫 칸에 맞는 음식을 찾을 때까지 놓아 보기
            if pg.locator('.slot.filled').count(): break
            pg.locator('.card').nth(i).click(force=True); pg.locator('.slot').first.click(force=True); pg.wait_for_timeout(1000)
        pg.locator('.slot.filled').first.click(force=True); pg.wait_for_timeout(700)
        check(pg.locator('#trace').is_visible(), tag + '따라 쓰기 판 열림')
        r = pg.locator('#trCanvas').bounding_box()
        ink = lambda x, y: pg.evaluate(INK, [x, y]) > 0
        def drag(x0, y0, x1, y1, steps=8, up=True):
            pg.mouse.move(r['x'] + r['width'] * x0, r['y'] + r['height'] * y0); pg.mouse.down()
            pg.mouse.move(r['x'] + r['width'] * x1, r['y'] + r['height'] * y1, steps=steps)
            if up: pg.mouse.up()
        fam = lambda q: pg.evaluate("q=>getComputedStyle(document.querySelector(q)).fontFamily", q)
        dash = lambda q: pg.evaluate("q=>getComputedStyle(document.querySelector(q)).strokeDasharray", q)
        check(dash('#trSvg .dots') != 'none' and pg.inner_text('#trDotsText') == '점선 보통' if W > 1000 else dash('#trSvg .dots') != 'none', tag + '테두리 기본은 점선 보통')
        pg.click('#trDots'); pg.wait_for_timeout(200); pg.screenshot(path=OUT + '/%dx%d_테두리.png' % (W, H))
        q = pg.locator('#trLines').bounding_box(); check(q['x'] >= 0 and q['x'] + q['width'] <= W and pg.locator('#trLines button').count() == 6, tag + '테두리 견본 여섯 개가 화면 안')
        pg.locator('#trLines button').nth(4).click(); pg.wait_for_timeout(200)
        check(dash('#trSvg .dots') == 'none' and dash('.slot .lab .dots') == 'none' and pg.locator('#trLines').is_hidden(), tag + '실선 보통: 판과 이름표 모두 실선')
        check(pg.evaluate("localStorage.getItem(Object.keys(localStorage).find(k=>k.endsWith('jm-tray.line')))") == 'solid', tag + '실선 기억')
        pg.screenshot(path=OUT + '/%dx%d_실선.png' % (W, H))
        pg.click('#trDots'); pg.click('#trFont'); check(pg.locator('#trLines').is_hidden() and pg.locator('#trFonts').is_visible(), tag + '고르는 창은 하나만'); pg.click('#trFont')
        pg.click('#trDots'); pg.locator('#trLines button').nth(1).click(); check(dash('#trSvg .dots') != 'none' and dash('.slot .lab .dots') != 'none', tag + '다시 점선')
        check('JM Trace Pen' in fam('#trSvg text'), tag + '글자체 기본은 바른펜')
        for i, n in enumerate(['JM Trace Pen', 'JM Trace Gothic', 'JM Trace Batang', 'Jua']):
            pg.click('#trFont'); pg.wait_for_timeout(250)
            if i == 1:
                pg.screenshot(path=OUT + '/%dx%d_글자체.png' % (W, H))
                q = pg.locator('#trFonts').bounding_box(); check(q['x'] >= 0 and q['x'] + q['width'] <= W, tag + '글자체 견본이 화면 안')
            pg.locator('#trFonts button').nth(i).click(); pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(150)
            check(n in fam('#trSvg text').split(',')[0] and pg.locator('#trFonts').is_hidden() and pg.evaluate("n=>[...document.fonts].some(f=>f.family.includes(n)&&f.status==='loaded')", n), tag + '글자체 ' + n)
            if W == 1500: pg.screenshot(path=OUT + '/font_%d.png' % i)
        check(pg.evaluate("localStorage.getItem(Object.keys(localStorage).find(k=>k.endsWith('jm-tray.font')))") == 'round', tag + '글자체 기억')
        check(pg.locator('#trErase').is_disabled(), tag + '쓴 것이 없으면 지우개 흐림')
        drag(.1, .35, .9, .35); drag(.1, .7, .9, .7)
        check(ink(.5, .35) and ink(.5, .7), tag + '두 획 씀')
        pg.click('#trErase'); drag(.5, .2, .5, .5, up=False); pg.screenshot(path=OUT + '/%dx%d_지우는중.png' % (W, H)); pg.mouse.up()
        if W == 1024: pg.click('#trErase'); pg.click('#trErase'); pg.screenshot(path=OUT + '/1024_안내글.png')
        check(not ink(.5, .35) and ink(.15, .35) and ink(.85, .35) and ink(.5, .7), tag + '먼저 쓴 획의 가운데만 지워짐')
        check(pg.locator('#trRub').is_hidden(), tag + '손을 떼면 동그라미 사라짐')
        pg.locator('#trPens .pen').first.click(); check(pg.get_attribute('#trErase', 'aria-pressed') == 'false', tag + '펜을 고르면 펜으로')
        drag(.5, .3, .5, .4); check(ink(.5, .35), tag + '지운 자리에 다시 씀')
        pg.click('#trUndo'); pg.click('#trUndo'); check(not ink(.5, .7) and ink(.15, .35), tag + '한 획 지우기: 마지막 획부터')
        pg.click('#trErase'); drag(.05, .35, .95, .35, steps=1)
        check(pg.locator('#trErase').is_disabled() and pg.get_attribute('#trErase', 'aria-pressed') == 'false', tag + '다 지우면 저절로 펜')
        drag(.1, .35, .9, .35); check(ink(.5, .35), tag + '바로 다시 써짐')
        pg.click('#trDone'); pg.wait_for_timeout(500); check(fam('.slot .dots text').startswith('Jua'), tag + '이름표도 고른 글자체')
        pg.locator('.slot.filled').first.click(force=True); pg.wait_for_timeout(600)
        check(pg.evaluate("document.querySelector('.thead').scrollWidth<=document.querySelector('.thead').clientWidth+1"), tag + '윗줄이 넘치지 않음')
        bs = pg.evaluate("[...document.querySelectorAll('.tfoot button')].map(x=>{const q=x.getBoundingClientRect();return [Math.round(q.width),Math.round(q.height),q.left>=0&&q.right<=innerWidth&&q.bottom<=innerHeight]})")
        check(all(q[0] >= 64 and q[1] >= 64 and q[2] for q in bs), tag + '단추 64px 이상·화면 안')
        check(pg.evaluate("[...document.querySelectorAll('.tfoot .big')].every(x=>x.scrollWidth<=x.clientWidth+1)"), tag + '단추 글자가 넘치지 않음')
        if W >= 1400: check(pg.evaluate("document.querySelector('.tfoot').offsetHeight") < 90, tag + '전자칠판에서 단추가 한 줄')
        check(not errs, tag + '오류 0 ' + str(errs[:1])); c.close()
    b.close()
print('실패 %d' % len(fails)); sys.exit(1 if fails else 0)
