# 「낱말 만들기」·「칠판 놀이」 화면 점검(playwright): python3 tray/test/board.pw.py [출력폴더]  (기본 /tmp/board_shots)
#  끌어서 낱말 완성 · 틀리면 돌아오고 두 번이면 도움 · 문지르기 · 조각 · 짝 찾기 · 투표 · 내 맘대로 · 화면 크기마다 넘침 없음 · 배봉초
import os, sys, mimetypes
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/board_shots')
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
ACTS = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'p1', 'p2', 'p3', 'p4', 'p5']
OVER = """()=>{const b=document.getElementById('bdBody').getBoundingClientRect();return [...document.querySelectorAll('#bdBody button,.levelbar button:not([hidden]),.bdhead button')].filter(e=>{const r=e.getBoundingClientRect();if(!r.width)return false;const inb=e.closest('#bdBody');return r.right>innerWidth+1||r.left<-1||r.bottom>innerHeight+1||r.height<40||r.width<40||(inb&&(r.right>b.right+1||r.left<b.left-1||r.bottom>b.bottom+1||r.top<b.top-1))}).map(e=>e.className+':'+e.textContent.slice(0,8))}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
    def ctx(W, H, q):
        c = b.new_context(viewport={'width': W, 'height': H}, service_workers='block', locale='ko-KR')
        c.route('http://wt.test/**', serve); c.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
        pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda x: pg.errs.append(str(x)))
        pg.goto('http://wt.test/tray/index.html?from=board&mock&date=2026-12-03&' + q); pg.wait_for_selector('#bdBody'); pg.wait_for_timeout(500); return c, pg
    for W, H, school in [(1920, 1080, ''), (1541, 770, ''), (1366, 768, '&school=baebong'), (1024, 768, ''), (800, 1200, '')]:
        c, pg = ctx(W, H, 'act=w1' + school); bad = []
        for a in ACTS:
            pg.click('.gp[data-group=%s]' % ('word' if a[0] == 'w' else 'play')); pg.click('.lv[data-act=%s]' % a); pg.wait_for_timeout(650)
            o = pg.evaluate(OVER); bad += [a + ' ' + x for x in o]
            pg.screenshot(path=OUT + '/%dx%d%s_%s.png' % (W, H, '_bb' if school else '', a))
        check(not bad, '%dx%d%s 넘치거나 작은 단추 없음 %s' % (W, H, school, bad[:6])); check(not pg.errs, '오류 0 %s' % pg.errs[:1]); c.close()
    c, pg = ctx(1541, 770, 'act=w4')
    def mid(q): r = pg.locator(q).first.bounding_box(); return r['x'] + r['width'] / 2, r['y'] + r['height'] / 2
    def drag(a, z):
        x, y = mid(a); u, v = mid(z); pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move((x + u) / 2, (y + v) / 2, steps=3); pg.mouse.move(u + 12, v, steps=3); pg.mouse.up(); pg.wait_for_timeout(280)
    w = pg.evaluate("__tray.W.wordItems(__tray.S.round.slots)[0].word")
    for _ in range(2): drag('.wtile[data-t="%s"]' % w[1], '.wslot[data-i="0"]'); pg.wait_for_timeout(420)
    check(pg.locator('.wslot.full').count() == 0, '틀리면 돌아옴'); pg.wait_for_timeout(400); check(pg.locator('.glow').count() >= 2, '두 번 틀리면 도움')
    x, y = mid('.wtile[data-t="%s"]' % w[0]); pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x + 60, y - 90, steps=3); fx, fy = mid('.fly'); check(abs(fx - x - 60) < 6 and abs(fy - y + 90) < 6, '끄는 글자가 손가락을 바로 따라옴'); pg.mouse.move(5, 5); pg.mouse.up(); pg.wait_for_timeout(450)
    for i, t in enumerate(w): drag('.wtile:not(.used)[data-t="%s"]' % t, '.wslot[data-i="%d"]' % i)
    pg.wait_for_selector('[data-do=next]', timeout=3000); check(pg.locator('.wslots.joined').count() == 1, '「%s」 한 낱말로 합쳐짐' % w)
    pg.click('.gp[data-group=play]'); pg.wait_for_timeout(400); r = pg.locator('#scrCv').bounding_box(); pg.mouse.move(r['x'] + 5, r['y'] + 20); pg.mouse.down()
    for k in range(10): pg.mouse.move(r['x'] + (15 if k % 2 else r['width'] - 15), r['y'] + 20 + k * (r['height'] - 40) / 9, steps=4)
    pg.mouse.up(); check(pg.locator('#scrCv.gone').count() == 1, '문지르면 음식이 보임')
    pg.click('.lv[data-act=p2]'); pg.wait_for_timeout(400)
    for i in range(pg.locator('.jz').count()): drag('.jp[data-i="%d"]' % i, '.jz[data-i="%d"]' % i)
    check(pg.locator('.jig.whole').count() == 1, '조각 완성')
    pg.click('.lv[data-act=p4]'); pg.wait_for_timeout(300); drag('.heart', '.vote[data-i="1"]'); pg.click('.vote[data-i="1"]')
    pg.locator('.heart').first.click(); pg.click('.vote[data-i="1"]'); pg.wait_for_timeout(450); check(pg.locator('.vnum').nth(1).inner_text() == '3', '투표: 끌기·누르기·골라서 누르기 한 표씩')
    pg.click('.lv[data-act=p5]'); pg.wait_for_timeout(300); drag('.fd', '.fz[data-k=rice]'); check(pg.locator('.fz.filled').count() == 1, '내 맘대로 담기')
    pg.click('.gp[data-group=tray]'); pg.wait_for_timeout(300); check(pg.locator('#stage').is_visible() and pg.locator('#board').is_hidden(), '차리기로 돌아옴')
    check(not pg.errs, '오류 0'); b.close()
print('실패 %d' % len(fails)); sys.exit(1 if fails else 0)
