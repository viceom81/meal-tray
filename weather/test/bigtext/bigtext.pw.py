# 첫 화면 글자 크기·「▶ 눌러요」 한 가지 모양·통계 창 머리 줄 화면 시험(playwright): python3 weather/test/bigtext/bigtext.pw.py [출력폴더]
# (css/big-text.css · css/tap-hint.css) 1920x1080, 정문·배봉초. 바깥 인터넷은 모두 막아요.
import os, sys, mimetypes
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/bigtext-test'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
H = 'http://wt.test'
def serve(route):
    u = route.request.url.split('?')[0].replace(H, '')
    if u.endswith('/'): u += 'index.html'
    fp = ROOT + u
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
fails = []; n = [0]
def ok(c, m):
    n[0] += 1; print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
FS = "(s)=>{const e=[...document.querySelectorAll(s)].filter(e=>e.getClientRects().length)[0];if(!e)return null;const r=e.getBoundingClientRect(),c=getComputedStyle(e);return {fs:parseFloat(c.fontSize),x:r.x,y:r.y,w:r.width,h:r.height,r:r.right,b:r.bottom,t:e.textContent.trim(),bg:c.backgroundColor,bd:c.borderTopColor,br:c.borderTopLeftRadius,before:getComputedStyle(e,'::before').content,after:getComputedStyle(e,'::after').content,afs:parseFloat(getComputedStyle(e,'::after').fontSize)}}"
def page(b, q):
    ctx = b.new_context(viewport={'width': 1920, 'height': 1080}, service_workers='block')
    ctx.route(H + '/**', serve); ctx.route(lambda u: not u.startswith(H), lambda r: r.abort())
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(H + '/weather/index.html?' + q); pg.wait_for_selector('#barBtns .bar-btn', state='attached', timeout=20000); pg.wait_for_timeout(6500)
    return ctx, pg, errs
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None, args=['--no-sandbox'])
    ctx, pg, errs = page(b, 'date=2026-12-22&time=10:10&admin=off&state=dust_bad&nudge=0')
    pg.screenshot(path=OUT + '/jeongmun_main.png')
    # ── 글자 크기 ──
    for sel, name, mn in [('.ds-word span', '신호등 등급 딱지', 26), ('#visTxt', '방문자 수', 22), ('#spkText', '오른쪽 위 「설정」', 22), ('.ge .nm', '에이랩 문패', 22), ('.pbsb .pb-chip', 'PBS 「눌러요」', 22), ('.sky-tap', '온도 알약 「눌러요」', 22), ('.led-hint', '전광판 「달력 눌러요」', 22), ('#dock .dk-btn span', '아래 메뉴 글자', 22)]:
        r = pg.evaluate(FS, sel)
        ok(bool(r) and r['fs'] >= mn, '%s %spx (기준 %d 이상)%s' % (name, r and r['fs'], mn, ' — 「' + r['t'] + '」' if r else ' — 화면에 없음'))
    r = pg.evaluate(FS, '.sg-box-btn'); ok(bool(r) and '메시지함' in r['after'] and r['afs'] >= 22, '우체통 아래 이름표 「메시지함」 %spx' % (r and r['afs']))
    ok(pg.evaluate("getComputedStyle(document.querySelector('.pbsb .pb-rule')).display") == 'none', 'PBS 게시판: 9px 약속 글은 뺌(누르면 큰 창)')
    g = pg.evaluate(FS, '.ds-word span'); ok(bool(g) and g['t'] in ('좋음', '보통', '나쁨', '매우 나쁨', '못 받았어요', '받는 중', '정보 없음'), '신호등 딱지 낱말: 「%s」' % (g and g['t']))
    ok(pg.evaluate("(()=>{var e=document.querySelector('.mv-tg .mv-tx');return !e||e.getBoundingClientRect().width<=2})()"), '「말하기」 11px 글자는 뺌(그림 + aria-label)')
    ok(pg.evaluate("(()=>{var e=document.querySelector('.mv-tg');return !e||/말하기/.test(e.getAttribute('aria-label')||'')})()"), '말하기 스위치: 듣는 이름(aria-label)은 그대로')
    # ── 「▶ 눌러요」 한 가지 모양 ──
    looks = []
    for sel in ['.sky-tap', '#classPlate .cp-tap', '.pbsb .pb-chip', '.led-hint']:
        r = pg.evaluate(FS, sel)
        if r: looks.append((sel, r['bg'], r['bd'], r['before'], r['t']))
    ok(len(looks) >= 4 and len(set((l[1], l[2], l[3]) for l in looks)) == 1, '「눌러요」 표시 %d곳이 같은 모양(바탕·테두리·▶)' % len(looks) + ('' if len(set((l[1], l[2], l[3]) for l in looks)) == 1 else ' — ' + str(looks)))
    ok(all('눌러요' in l[4] for l in looks), '글자도 모두 「눌러요」 — ' + ' / '.join(l[4] for l in looks))
    ok(not errs, '정문: 코드 오류 0건' + (' — ' + '; '.join(errs[:3]) if errs else '')); ctx.close()
    # 말풍선과 명패 안내가 같이 뜨지 않음
    ctx, pg, errs = page(b, 'date=2026-12-22&time=10:10&admin=off&state=clear')
    nud = pg.evaluate("!!document.querySelector('.tt-nudge')"); col = pg.evaluate("(()=>{var e=document.querySelector('#classPlate .cp-tap');return e?getComputedStyle(e).color:''})()")
    ok(nud and col == 'rgba(0, 0, 0, 0)', '말풍선 「우리 반을 고르면…」이 떠 있는 동안 명패의 「눌러요」는 숨음')
    pg.click('.tt-nudge .later'); pg.wait_for_timeout(400)
    col = pg.evaluate("(()=>{var e=document.querySelector('#classPlate .cp-tap');return e?getComputedStyle(e).color:''})()")
    ok(col != 'rgba(0, 0, 0, 0)', '말풍선을 닫으면 명패의 「눌러요」가 다시 나옴')
    # ── 통계 창 머리 줄 ──
    pg.evaluate("document.querySelector('.bar-btn[data-id=btn_stats]').click()"); pg.wait_for_timeout(2500)
    h2 = pg.evaluate(FS, '.st-head h2'); cl = pg.evaluate(FS, '.st-acts [data-a=clear]'); x = pg.evaluate(FS, '.st-x')
    ok(bool(h2) and h2['h'] < h2['fs'] * 1.6, '통계 제목 「%s」 한 줄(높이 %d)' % (h2 and h2['t'], h2 and h2['h']))
    ok(bool(cl) and bool(x) and x['x'] - cl['r'] >= 200, '「기록 지우기」가 닫기 ✕ 에서 %dpx 떨어짐(200 이상)' % (x['x'] - cl['r'] if cl and x else -1))
    nb = pg.evaluate("(()=>{const x=document.querySelector('.st-x').getBoundingClientRect();let best=null,d=1e9;document.querySelectorAll('.st-acts .st-btn').forEach(b=>{if(!b.getClientRects().length)return;const r=b.getBoundingClientRect();const g=x.left-r.right;if(g>=0&&g<d){d=g;best=b.textContent.trim()}});return best})()")
    ok(nb != '기록 지우기', '✕ 바로 옆 단추는 「%s」(지우기가 아님)' % nb)
    pg.click('.st-acts [data-a=clear]'); pg.wait_for_timeout(300)
    ok(pg.evaluate("!document.querySelector('.st-confirm').hidden && !!document.querySelector('[data-a=clear-yes]') && !!document.querySelector('[data-a=clear-no]')"), '「기록 지우기」는 확인 창(지우기/그만두기)을 한 번 더 거침')
    pg.screenshot(path=OUT + '/jeongmun_stats.png')
    pg.click('[data-a=clear-no]'); pg.wait_for_timeout(200); ctx.close()
    # ── 배봉초 ──
    ctx, pg, errs = page(b, 'school=baebong&date=2026-12-22&time=10:10&admin=off&state=clear&nudge=0')
    pg.screenshot(path=OUT + '/baebong_main.png')
    for sel, name, mn in [('.ds-word span', '신호등 등급 딱지', 26), ('#spkText', '「설정」', 22), ('#dock .dk-btn span', '아래 메뉴 글자', 22)]:
        r = pg.evaluate(FS, sel); ok(bool(r) and r['fs'] >= mn, '배봉초: %s %spx' % (name, r and r['fs']))
    r = pg.evaluate(FS, '#classPlate .cp-tap'); ok(bool(r) and r['before'] not in ('none', 'normal'), '배봉초: 명패 「눌러요」도 ▶ 알약')
    ok(not errs, '배봉초: 코드 오류 0건' + (' — ' + '; '.join(errs[:3]) if errs else '')); ctx.close()
    b.close()
print('\n%d개 가운데 %d개 통과' % (n[0], n[0] - len(fails)))
print('FAIL %d' % len(fails) if fails else 'ALL OK'); sys.exit(1 if fails else 0)
