# 창 등록부(js/win.js) 화면 시험(playwright): python3 weather/test/back/win.pw.py [baebong]
# 새 창을 등록 한 줄로 만들어 겹친 창 순서 · 기기 뒤로 가기 · 아래 「닫기」 · ESC · 닫은 뒤 원래 단추로 포커스를 확인해요.
import os, sys, mimetypes
from playwright.sync_api import sync_playwright
SCHOOL = sys.argv[1] if len(sys.argv) > 1 else ''
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..')); H = 'http://wt.test'; fails = []; n = [0]
def ok(c, m):
    n[0] += 1; print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(r):
    u = r.request.url.split('?')[0].replace(H, ''); u += 'index.html' if u.endswith('/') else ''
    if not os.path.isfile(ROOT + u): r.fulfill(status=404, body='nf'); return
    r.fulfill(status=200, body=open(ROOT + u, 'rb').read(), content_type=mimetypes.guess_type(u)[0] or 'application/octet-stream')
NEW = """()=>{ const mk=(c,z,x)=>{const d=document.createElement('div');d.className=c;d.style.cssText='position:fixed;left:'+x+'px;top:200px;width:700px;height:400px;background:#fff;z-index:'+z;d.innerHTML='<button class="'+c+'-x">끝</button><button class="'+c+'-in">안 단추</button>';d.querySelector('.'+c+'-x').onclick=()=>d.remove();document.body.appendChild(d);return d};
  window.mkA=()=>{const a=mk('tw-a',9000,300);a.querySelector('.tw-a-in').onclick=()=>mk('tw-b',9001,420)};
  const o=document.createElement('button');o.id='twOpen';o.textContent='열기';o.style.cssText='position:fixed;left:900px;top:300px;z-index:50;width:200px;height:90px';o.onclick=mkA;document.body.appendChild(o);
  JMWin.register({name:'시험 A',root:'.tw-a',close:'.tw-a-x'}); JMWin.register({name:'시험 B',root:'.tw-b',close:'.tw-b-x'}); }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1920, 'height': 1080}, service_workers='block'); ctx.route(lambda u: not u.startswith(H), lambda r: r.abort()); ctx.route(H + '/**', serve)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(H + '/weather/index.html?date=2026-12-22&time=10:10&admin=off&envmock=clear_noon&mockgallery=1' + ('&school=' + SCHOOL if SCHOOL else '')); pg.wait_for_selector('#dock .dk-btn', state='attached'); pg.wait_for_timeout(6000)
    st = lambda: pg.evaluate("(JMBack.sync(),JMWin.stack().map(e=>e.className||e.id).join())"); act = lambda: pg.evaluate("(document.activeElement.id||document.activeElement.dataset.dk||document.activeElement.className)+''"); w = pg.wait_for_timeout
    pg.evaluate(NEW)
    pg.click('#twOpen'); w(400); pg.click('.tw-a-in'); w(400)
    ok(st() == 'tw-a,tw-b', '등록 한 줄로 겹친 두 창을 알아봄: ' + st())
    pg.click('.ms-close'); w(500); ok(st() == 'tw-a', '아래 「닫기」 → 맨 위 창(B)만 닫힘'); ok(act() == 'tw-a-in', 'B 를 닫으면 B 를 연 단추(A 안)로 포커스: ' + act())
    pg.click('.tw-a-in'); w(400); pg.go_back(); w(500); ok(st() == 'tw-a', '기기 뒤로 가기 한 번 → B 만 닫힘')
    pg.go_back(); w(600); ok(st() == '' and 'weather' in pg.url, '한 번 더 → A 닫힘(상황판은 그대로)'); ok(act() == 'twOpen', '처음 연 단추로 포커스: ' + act())
    for dk in ('btn_calendar', 'btn_weather'):
        pg.click('#dock [data-dk=%s]' % dk); w(1800); o1 = st(); pg.keyboard.press('Escape'); w(700)
        ok(o1 != '' and st() == '', '%s: ESC 로 닫힘' % dk); ok(act() == dk, '%s: 닫은 뒤 아래 메뉴 단추로 포커스: %s' % (dk, act()))
    pg.evaluate("JMGallery.open()"); w(1500); pg.click('.gl-card'); w(900); d = pg.evaluate('JMBack.depth()'); pg.go_back(); w(700)
    ok(d == 1 and st() != '' and pg.evaluate('JMBack.depth()') == 0, '에이랩 상세 → 뒤로 가기 → 목록(창은 그대로)'); pg.go_back(); w(700); ok(st() == '', '한 번 더 → 에이랩 닫힘')
    pg.click('#dock [data-dk=btn_calendar]'); w(1500); pg.evaluate("mkA()"); w(400); ok(st().endswith('tw-a'), '원래 창 위에 새 창: 맨 위가 새 창'); pg.go_back(); w(500); ok(st() == 'modal' or 'modal' in st(), '뒤로 가기 → 새 창만 닫히고 달력은 그대로: ' + st()); pg.go_back(); w(600); ok(st() == '', '한 번 더 → 달력 닫힘')
    un = pg.evaluate("(()=>{const f=JMWin.register({root:'.tw-c'});const a=JMWin.defs().length;f();return a-JMWin.defs().length})()"); ok(un == 1, '등록 취소'); ok(not errs, '코드 오류 0건 %s' % errs[:2]); b.close()
print('%d개 가운데 %d개 통과' % (n[0], n[0] - len(fails))); print('ALL OK' if not fails else 'FAILED: %d' % len(fails)); sys.exit(1 if fails else 0)
