# 「닫기」 한 벌(css/close-kit.css · js/modal-safe.js) 화면 시험(playwright): python3 weather/test/closekit/closekit.pw.py [출력폴더] [school]
# 1920x1080 에서 창을 하나씩 열어 ① 오른쪽 위 ✕(72px·같은 테두리·모서리 24px) ② 아래 가운데 「닫기」(72px 이상·폭 240 이상·세로 85% 아래·내용과 안 겹침)
# ③ 아래 「닫기」·✕·Esc 로 닫히는지 확인하고, 표와 스크린샷을 남겨요. 바깥 인터넷은 모두 막아요.
import os, sys, mimetypes, json
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/closekit-test'
SCHOOL = sys.argv[2] if len(sys.argv) > 2 else ''
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
H = 'http://wt.test'
def serve(route):
    u = route.request.url.split('?')[0].replace(H, '')
    if u.endswith('/'): u += 'index.html'
    fp = ROOT + u
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
fails = []; n = [0]; rows = []
def ok(c, m):
    n[0] += 1
    if not c: fails.append(m); print('FAIL ' + m)
    return c
BAR = lambda i: "document.querySelector('.bar-btn[data-id=%s]').click()" % i
# (이름, 여는 JS, ✕ 고르개, ✕ 기준 상자 고르개(없으면 화면), 종류)   종류: x = 원형 ✕ 24px 규칙 · bar = 위쪽 바 끝 · text = 글자 단추 · own = 활동 자체 ✕(모양만)
WINS = [
 ('날씨', BAR('btn_weather'), '.sf-bar .sf-x', '.sf-bar', 'bar'),
 ('옷차림', BAR('btn_outfit'), '.modal-box .m-x', '.modal-box', 'x'),
 ('미세먼지', BAR('btn_dust'), '.modal-box .m-x', '.modal-box', 'x'),
 ('급식', BAR('btn_meal'), '.tl-x', '.tl-box', 'text'),
 ('시간표(반 고르기 마법사)', BAR('btn_timetable'), '.ttu-x, .fsu-x', '', 'wiz'),   # 특수학급이 있는 학교는 「교실 정하기」 창(.fsu-wrap)
 ('달력', BAR('btn_calendar'), '.modal-box .m-x', '.modal-box', 'x'),
 ('하루 일과', BAR('btn_daily'), '.modal-box .m-x', '.modal-box', 'x'),
 ('하루 열기', BAR('btn_dayopen'), '.modal-box .m-x', '.modal-box', 'x'),
 ('학습지', BAR('btn_worksheet'), '.modal-box .m-x', '.modal-box', 'x'),
 ('에이랩', BAR('btn_gallery'), '.gl-x', '.gl-box', 'x'),
 ('에이랩 상세', BAR('btn_gallery') + ";setTimeout(()=>{var c=document.querySelector('.gl-card');c&&c.click()},1200)", '.gl-x', '.gl-box', 'x'),
 ('에이랩 실행', BAR('btn_gallery') + ";setTimeout(()=>{var c=document.querySelector('.gl-card');c&&c.click();setTimeout(()=>{var r=document.querySelector('[data-act=run]');r&&r.click()},700)},1200)", '[data-act=runclose]', '.gl-run', 'text'),
 ('통계', BAR('btn_stats'), '.st-x', '.st', 'x'),
 ('앱 설치', BAR('btn_install'), '.modal-box .m-x', '.modal-box', 'x'),
 ('출처', BAR('btn_credits'), '.modal-box .m-x', '.modal-box', 'x'),
 ('메시지함', "document.querySelector('.sg-box-btn').click()", '.sg-x', '.sg-box', 'x'),
 ('설정', "document.getElementById('spk').click()", '#sndClose', '#sndMenu', 'snd'),
 ('네온 간판 묶음(시간표 모음)', "document.getElementById('neon2').click()", '.modal-box .m-x', '.modal-box', 'x'),
 ('달력 활동', "JMBoard.act.calActivity()", '.lk-x', '', 'lk'),
 ('옷 입혀 봐요(활동)', "JMBoard.feature('dress')", '.du-x', '', 'own'),
 ('온도계(활동, 날씨 틀)', "document.getElementById('skyTh').dispatchEvent(new MouseEvent('click',{bubbles:true}))", '.sf-bar .sf-x', '.sf-bar', 'bar'),
 ('의견 보내기(작은 창, 안에 「닫기」)', "document.querySelector('[data-jm-feedback]').click()", '.jfb-x', '.jfb-box', 'small'),
]
ONLY = os.environ.get('ONLY', '')
PROBE = r'''([xs, bs]) => {
  const vis = e => e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  const R = e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; };
  const x = [...document.querySelectorAll(xs)].filter(vis).pop(), box = bs ? [...document.querySelectorAll(bs)].filter(vis).pop() : null, ms = document.querySelector('.ms-close');
  const o = { x: null, box: null, ms: null, hit: [] };
  if (x) { const s = getComputedStyle(x); o.x = Object.assign(R(x), { bd: s.borderTopWidth + ' ' + s.borderTopColor, br: s.borderTopLeftRadius, txt: x.textContent.trim().slice(0, 8) }); }
  if (box) { const s = getComputedStyle(box); o.box = Object.assign(R(box), { bl: parseFloat(s.borderRightWidth) || 0, bt: parseFloat(s.borderTopWidth) || 0 }); } else o.box = { x: 0, y: 0, r: innerWidth, b: innerHeight, bl: 0, bt: 0 };
  if (ms && vis(ms)) {
    const m = R(ms); o.ms = m;
    // 「닫기」 자리에 창 내용(단추·글자·그림)이 깔려 있는지: 겹치는 요소 가운데 내용이 있는 것만
    const tops = [...document.querySelectorAll('.lk-root, .wa-root, .da-pick, .jfb-ov, .fsu-wrap, .sf-bar')].filter(vis); const jt = window.JMBack && JMBack.top(); if (jt) tops.push(jt); if (!document.getElementById('sndMenu').hidden) tops.push(document.getElementById('sndMenu'));
    const all = []; tops.forEach(t => t.querySelectorAll('*').forEach(e => all.push(e)));   // 창 안의 것만(뒤 장면 그림은 빼요)
    for (const e of all) {
      if (e === ms || !vis(e) || e.matches('.bgimg')) continue;   // 창 바탕 그림은 내용이 아니에요
      const leaf = e.matches('button, a, input, select, textarea, img, svg, canvas, video, iframe') || [...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim());
      if (!leaf) continue;
      const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
      if (r.left < m.r - 1 && m.x < r.right - 1 && r.top < m.b - 1 && m.y < r.bottom - 1) {
        // 스크롤 상자 안에서 잘려 안 보이는 부분은 빼요
        let p = e.parentElement, clipped = false;
        while (p && p !== document.body) { const cs = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(cs.overflowY + cs.overflowX)) { const pr = p.getBoundingClientRect(); if (pr.bottom <= m.y + 1 || pr.top >= m.b - 1 || pr.right <= m.x + 1 || pr.left >= m.r - 1) { clipped = true; break; } } p = p.parentElement; }
        if (!clipped) o.hit.push((e.tagName + '.' + String(e.className && e.className.baseVal != null ? e.className.baseVal : e.className)).slice(0, 40));
      }
    }
  }
  o.open = !!(window.JMBack && JMBack.top()) || [...document.querySelectorAll('.lk-root, .wa-root, .da-pick, .jfb-ov, .fsu-wrap')].some(vis) || !document.getElementById('sndMenu').hidden;
  return o; }'''
IS_OPEN = "(()=>{const vis=e=>e&&e.getClientRects().length;return !!(window.JMBack&&JMBack.top())||[...document.querySelectorAll('.lk-root, .wa-root, .da-pick, .jfb-ov, .fsu-wrap')].some(vis)||!document.getElementById('sndMenu').hidden})()"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1920, 'height': 1080}, service_workers='block')
    ctx.route(H + '/**', serve); ctx.route(lambda u: not u.startswith(H), lambda r: r.abort())
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    q = 'date=2026-12-22&time=10:10&admin=off&envmock=clear_noon&mockgallery=1&nudge=0' + ('&school=' + SCHOOL if SCHOOL else '')
    def fresh():
        pg.goto(H + '/weather/index.html?' + q); pg.wait_for_selector('#barBtns .bar-btn', state='attached', timeout=20000); pg.wait_for_timeout(5500)
    def open_(js):
        pg.evaluate("(()=>{try{" + js + "}catch(e){return String(e)}})()"); pg.wait_for_timeout(2600)
    fresh()
    ok(pg.evaluate("document.documentElement.classList.contains('ms-big')"), '큰 화면 표시(html.ms-big)')
    for i, (name, js, xs, bs, kind) in enumerate(WINS):
        if ONLY and ONLY not in name: continue
        if 'data-id=' in js:
            bid = js.split('data-id=')[1].split(']')[0]
            if not pg.evaluate("!!document.querySelector('.bar-btn[data-id=%s]')" % bid): rows.append((name, '이 학교에서는 꺼진 기능', '', '', '', '')); continue
        if name == '메시지함' and not pg.evaluate("!!document.querySelector('.sg-box-btn') && document.querySelector('.sg-box-btn').getClientRects().length>0"): rows.append((name, '이 학교에서는 꺼진 기능', '', '', '', '')); continue
        open_(js)
        o = pg.evaluate(PROBE, [xs, bs])
        pg.screenshot(path='%s/%02d_%s%s.png' % (OUT, i + 1, name.split('(')[0].replace(' ', ''), '_' + SCHOOL if SCHOOL else ''))
        if not ok(o['open'], name + ': 창이 열림'): fresh(); continue
        x, box, ms = o['x'], o['box'], o['ms']
        xdesc = '없음'; pos = ''
        if ok(bool(x), name + ': 오른쪽 위 닫기 단추가 보임'):
            dr = box['r'] - box['bl'] - x['r']; dt = x['y'] - box['y'] - box['bt']
            if kind in ('x', 'bar', 'wiz', 'lk', 'snd'):
                ok(abs(x['w'] - 72) < 1 and abs(x['h'] - 72) < 1, name + ': ✕ 72x72 (지금 %dx%d)' % (x['w'], x['h']))
                ok(x['bd'] == '4px rgb(10, 127, 176)' and x['br'] in ('50%', '36px'), name + ': ✕ 테두리·모양 같음 (%s %s)' % (x['bd'], x['br']))
            if kind == 'x': ok(abs(dr - 24) < 1.5 and abs(dt - 24) < 1.5, name + ': ✕ 가 창 모서리에서 24px (오른쪽 %d · 위 %d)' % (dr, dt))
            if kind == 'bar': ok(abs(dr) < 6 and abs(dt) < 6, name + ': ✕ 가 위쪽 바 오른쪽 끝 (오른쪽 %d · 위 %d)' % (dr, dt))
            if kind == 'text': ok(x['h'] >= 71.5, name + ': 글자 닫기 단추 높이 72 (지금 %d)' % x['h'])
            xdesc = ('원 %dx%d' % (x['w'], x['h'])) if kind != 'text' else ('글자 「%s」 %dx%d' % (x['txt'], x['w'], x['h']))
            pos = '오른쪽 %d · 위 %d' % (dr, dt)
        msdesc = '없음'
        if kind == 'small': ok(not ms and pg.evaluate("[...document.querySelectorAll('.jfb-box button')].some(b=>b.textContent.trim()==='닫기'&&b.getClientRects().length)"), name + ': 창 안에 「닫기」 글자 단추가 있음(아래 큰 닫기는 안 나옴)'); msdesc = '창 안 「닫기」'
        elif ok(bool(ms), name + ': 아래 가운데 「닫기」가 보임'):
            ok(ms['h'] >= 72 and ms['w'] >= 240, name + ': 아래 「닫기」 72 이상 x 240 이상 (지금 %dx%d)' % (ms['w'], ms['h']))
            ok(ms['y'] >= 1080 * 0.85 and abs((ms['x'] + ms['r']) / 2 - 960) < 2, name + ': 아래 「닫기」가 세로 85%% 아래 가운데 (위 %d)' % ms['y'])
            ok(not o['hit'], name + ': 아래 「닫기」가 창 내용을 가리지 않음' + (' — 겹침: ' + ', '.join(sorted(set(o['hit']))[:4]) if o['hit'] else ''))
            msdesc = '%dx%d · 세로 %d%%' % (ms['w'], ms['h'], round(ms['y'] / 10.8))
        # 닫는 세 가지 길
        res = []
        if ms:
            pg.click('.ms-close'); pg.wait_for_timeout(900); c = not pg.evaluate(IS_OPEN); ok(c, name + ': 아래 「닫기」로 닫힘'); res.append('아래 닫기 ' + ('○' if c else '×'))
            if not c: fresh()
            open_(js)
        if x and kind == 'small':
            pg.evaluate("document.querySelector('.jfb-x').click()"); pg.wait_for_timeout(700); c = not pg.evaluate("!!document.querySelector('.jfb-ov') && document.querySelector('.jfb-ov').getClientRects().length>0"); ok(c, name + ': ✕ 로 닫힘'); res.append('✕ ' + ('○' if c else '×'))
            rows.append((name, xdesc, pos, msdesc, '', ' · '.join(res))); pg.evaluate("document.getElementById('sndClose').click()"); continue
        if x:
            pg.evaluate("(s)=>{const l=[...document.querySelectorAll(s)].filter(e=>e.getClientRects().length);l.length&&l.pop().click()}", xs); pg.wait_for_timeout(900)
            c = not pg.evaluate(IS_OPEN)
            if kind == 'text' and name == '에이랩 실행': c2 = pg.evaluate("!document.querySelector('.gl-run') || !document.querySelector('.gl-run').getClientRects().length"); ok(c2, name + ': 「닫기 ×」로 실행 창이 닫힘(상세로 돌아감)'); res.append('닫기 × ' + ('○' if c2 else '×')); pg.evaluate("JMBack.close()"); pg.wait_for_timeout(500)
            else: ok(c, name + ': ✕ 로 닫힘'); res.append('✕ ' + ('○' if c else '×'))
            if pg.evaluate(IS_OPEN): fresh()
            open_(js)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(900)
        c = not pg.evaluate(IS_OPEN)
        if not c: pg.keyboard.press('Escape'); pg.wait_for_timeout(900); c = not pg.evaluate(IS_OPEN)   # 하위 화면(상세·단계 고르기)은 Esc 두 번
        if not c: pg.keyboard.press('Escape'); pg.wait_for_timeout(900); c = not pg.evaluate(IS_OPEN)
        ok(c, name + ': Esc 로 닫힘'); res.append('Esc ' + ('○' if c else '×'))
        rows.append((name, xdesc, pos, msdesc, '가림 없음' if ms and not o['hit'] else ('가림' if ms else ''), ' · '.join(res)))
        if pg.evaluate(IS_OPEN): fresh()
        else: pg.wait_for_timeout(300)
    ok(not errs, '코드 오류 0건' + (' — ' + '; '.join(errs[:3]) if errs else ''))
    b.close()
print('\n| 창 | 오른쪽 위 닫기 | 창 모서리에서 | 아래 「닫기」 | 내용 가림 | 닫히는 길 |\n|---|---|---|---|---|---|')
for r in rows: print('| ' + ' | '.join(r) + ' |')
print('\n%d개 가운데 %d개 통과' % (n[0], n[0] - len(fails)))
print('FAIL %d' % len(fails) if fails else 'ALL OK'); sys.exit(1 if fails else 0)
