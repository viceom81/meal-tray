# 「학생 모드」(js/student-mode.js) 화면 시험(playwright): python3 weather/test/student/student.pw.py [출력폴더] [school]
# 1920x1080. ① 꺼짐: 더해진 것이 설정 한 줄뿐인지(BASE=옛 저장소 폴더 를 주면 창별 요소 수·글자를 견줘요) ② 켬: 창마다 카드 3~4장·크기·글자·간격
# ③ 카드마다 눌러서 열리는지 · ◀ 뒤로 · 닫았다 다시 열기 ④ 꺼진 기능의 카드가 다른 카드로 채워지는지 ⑤ 끄는 길 · 관리로 가는 길. 바깥 인터넷은 모두 막아요.
import os, sys, mimetypes
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/student-test'
SCHOOL = sys.argv[2] if len(sys.argv) > 2 else ''
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..')); BASE = os.environ.get('BASE', '')
os.makedirs(OUT, exist_ok=True)
H = 'http://wt.test'; fails = []; n = [0]; errs = []
def ok(c, m):
    n[0] += 1
    if not c: fails.append(m); print('FAIL ' + m)
def server(root):
    def serve(route):
        u = route.request.url.split('?')[0].replace(H, '')
        if u.endswith('/'): u += 'index.html'
        fp = root + u
        if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
        route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
    return serve
WINS = [('날씨', 'btn_weather', '#modalBox', 'weather'), ('달력', 'btn_calendar', '#modalBox', 'calendar'), ('하루 일과', 'btn_daily', '#modalBox', 'daily'), ('학습지', 'btn_worksheet', '#modalBox', 'worksheet'), ('에이랩', 'btn_gallery', '#glBox', 'gallery')]
SAME = [('옷차림', 'btn_outfit', '#modalBox'), ('미세먼지', 'btn_dust', '#modalBox')]
COUNT = r'''s => [...document.querySelectorAll(s + ' :is(button, a[href], input, select, [role=button], [tabindex="0"])')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).pointerEvents !== 'none' && !e.disabled).length'''
SHAPE = r'''s => { const b = document.querySelector(s); return [b.className, [b.offsetLeft, b.offsetTop, b.offsetWidth, b.offsetHeight].join(), b.querySelectorAll('*:not(.gl-new)').length, b.textContent.replace(/업데이트 \d+:\d+/, '').replace(/-?\d+°/g, '°').replace(/새로 왔어요/g, '')   /* 시험용 날씨는 실제 시각 따라 1° 움직이고, 「새로 왔어요」는 한 번 열면 사라져요 */.replace(/\s+/g, ' ')]; }'''
OPEN = "!!JMBack.top() || !!document.querySelector('.lk-root, .wa-root, .da-pick, .ttu-wrap, .fsu-wrap')"
def press(pg, i): pg.evaluate("document.querySelector('.bar-btn[data-id=%s]').click()" % i); pg.wait_for_timeout(2300)
def close(pg):
    for _ in range(4):
        if not pg.evaluate(OPEN): return
        if pg.locator('.ms-close').is_visible(): pg.click('.ms-close')
        else: pg.keyboard.press('Escape')
        pg.wait_for_timeout(700)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None, args=['--no-sandbox'])
    def page(root=ROOT, q=''):
        c = b.new_context(viewport={'width': 1920, 'height': 1080}, service_workers='block')
        c.route(H + '/**', server(root)); c.route(lambda u: not u.startswith(H), lambda r: r.abort())
        pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        go(pg, q); return pg
    def go(pg, q=''):
        pg.goto(H + '/weather/index.html?date=2026-12-22&time=10:10&admin=off&envmock=clear_noon&mockgallery=1&nudge=0' + ('&school=' + SCHOOL if SCHOOL else '') + q)
        pg.wait_for_selector('#barBtns .bar-btn', state='attached', timeout=20000); pg.wait_for_selector('#sampleTag:not([hidden])', timeout=30000); pg.wait_for_timeout(1500)   # 첫 날씨 자료(못 받아 예시)가 올 때까지 — 그 전에는 「날씨를 받는 중」 창이 먼저 떠요
    def survey(pg):
        o = {'첫 화면 요소': pg.evaluate("[...document.querySelectorAll('#ui > *, #barBtns *')].map(e => e.tagName + '.' + e.className + '#' + e.id).join('|')"), 'html': pg.evaluate("document.documentElement.className")}
        for w in WINS + SAME:
            press(pg, w[1]); o[w[0]] = pg.evaluate(SHAPE, w[2]); o[w[0] + '#'] = pg.evaluate(COUNT, w[2]); close(pg)
        return o
    # ① 꺼짐
    pg = page(); bar0 = pg.evaluate("[...document.querySelectorAll('#barBtns .bar-btn')].map(e => e.dataset.id).join()"); off = survey(pg)
    ok(pg.locator('.sm-root, .sm-tag, .sm-bar, .sm-ask').count() == 0 and not pg.evaluate("document.documentElement.classList.contains('jm-student')"), '꺼짐: 더해진 요소 없음')
    ok(pg.evaluate("localStorage.getItem('jm-weather.student')") is None, '꺼짐: 저장 값도 없음')
    if BASE:
        o_ = page(BASE); old = survey(o_); o_.context.close()
        for k in old: ok(old[k] == off[k], '꺼짐 = 옛 화면: ' + k + ('' if old[k] == off[k] else ' %s / %s' % (str(old[k])[:300], str(off[k])[:300])))
    # ② 켬(설정 줄)
    pg.click('#spk'); pg.wait_for_timeout(300); pg.locator('#smRow').scroll_into_view_if_needed(); pg.screenshot(path=OUT + '/setting.png'); pg.click('#smRow')
    ok(pg.get_attribute('#smRow', 'aria-checked') == 'true' and pg.evaluate("localStorage.getItem('jm-weather.student')") == '1', '설정 줄로 켜지고 저장됨'); pg.click('#sndClose')
    ok(pg.evaluate("JMSettingsTransfer.core.classify('jm-weather.student')") == 'setting', '설정 옮기기에 담기는 열쇠')
    go(pg); ok(pg.locator('#smTag').is_visible(), '다시 열어도 켜져 있음(표시 보임)')
    rows = []
    for name, bid, sel, k in WINS:
        press(pg, bid)
        cs = pg.evaluate("s => [...document.querySelectorAll(s + ' .sm-card')].map(e => { const r = e.getBoundingClientRect(); return { x: r.x, r: r.right, b: r.bottom, w: r.width, h: r.height, id: e.dataset.sm, t: e.querySelector(':scope > b').textContent, fs: Math.min(...[...e.querySelectorAll(':scope > b, .sm-sub')].map(x => parseFloat(getComputedStyle(x).fontSize))), cut: e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1 } })", sel)
        ok(3 <= len(cs) <= 4, name + ': 카드 3~4장 (%d)' % len(cs))
        ok(all(c['w'] >= 240 and c['h'] >= 200 and c['fs'] >= 32 and not c['cut'] for c in cs), name + ': 카드 240x200·글자 32px 이상·잘림 없음')
        ok(all(cs[i + 1]['x'] - cs[i]['r'] >= 24 for i in range(len(cs) - 1)), name + ': 카드 사이 24px 이상')
        if k == 'daily':   # 반을 고르지 않으면 「지금」「다음」 그림이 같아서 교시 숫자로 구별해요
            nums = pg.evaluate("[...document.querySelectorAll('#modalBox .sm-num')].map(e => e.textContent + getComputedStyle(e).backgroundColor)"); ok(len(nums) == 2 and nums[0] != nums[1], '하루 일과: 지금·다음이 서로 다른 교시 숫자 ' + ' / '.join(nums))
        rows.append((name, off[name + '#'], pg.evaluate(COUNT, sel), ' · '.join(c['t'] for c in cs)))
        pg.screenshot(path='%s/%s_cards.png' % (OUT, k)); close(pg)
        # ③ 카드마다
        for c in cs:
            press(pg, bid); card = pg.locator(sel + ' .sm-card[data-sm="%s"]' % c['id'])
            if not card.count(): ok(False, name + ': 다시 열면 카드부터 — ' + c['t']); close(pg); continue
            say = card.locator('.sm-ear').count(); card.click(); pg.wait_for_timeout(2600)
            if say: ok(card.is_visible(), name + '/' + c['t'] + ': 듣기 카드는 그대로'); close(pg); continue
            ok(pg.evaluate(OPEN) and not card.is_visible(), name + '/' + c['t'] + ': 열림'); pg.screenshot(path='%s/%s_%s.png' % (OUT, k, c['id']))
            if c['id'] == 'day': ok(pg.evaluate("(()=>{const m=document.querySelector('.dsc-mark').getBoundingClientRect(),c=document.querySelector('.dsc-card.now').getBoundingClientRect();return Math.abs(m.x+m.width/2-c.x-c.width/2)<8})()"), '하루 보기: 「지금」 표시가 지금 칸 위')
            if pg.evaluate("JMStudentMode.view('%s')" % k) in ('focus',) or k in ('gallery', 'weather'):   # 한 단계 뒤로 = 카드
                pg.evaluate("JMBack.back()"); pg.wait_for_timeout(1200); ok(card.is_visible(), name + '/' + c['t'] + ': ◀ 뒤로 → 카드')
            close(pg); ok(not pg.evaluate(OPEN), name + '/' + c['t'] + ': 닫힘')
        press(pg, bid); pg.click(sel + ' .sm-more'); pg.wait_for_timeout(500)
        ok(pg.evaluate(COUNT, sel) == off[name + '#'], name + ': 「더 보기」 = 지금의 전체 화면 (%d / %d)' % (pg.evaluate(COUNT, sel), off[name + '#']))
        pg.evaluate("history.back()"); pg.wait_for_timeout(700); ok(pg.locator(sel + ' .sm-card').first.is_visible(), name + ': 기기 뒤로 가기 → 카드')
        pg.evaluate("history.back()"); pg.wait_for_timeout(700); ok(not pg.evaluate(OPEN), name + ': 한 번 더 → 닫힘')
    for w in SAME: press(pg, w[1]); ok(pg.evaluate(SHAPE, w[2]) == off[w[0]], w[0] + ': 켜도 그대로'); close(pg)
    # ④ 꺼진 기능
    pg.evaluate("(()=>{const h = JMSchool.has; window.__h = h; JMSchool.has = f => ['tray', 'timetable'].includes(f) ? false : h.call(JMSchool, f)})()")
    press(pg, 'btn_worksheet'); ids = pg.evaluate("[...document.querySelectorAll('#modalBox .sm-card')].map(e => e.dataset.sm)"); ok('tray' not in ids and 'tt_act' not in ids and len(ids) == 4, '꺼진 기능 대신 다른 카드: ' + ','.join(ids)); close(pg)
    press(pg, 'btn_daily'); ids = pg.evaluate("[...document.querySelectorAll('#modalBox .sm-card')].map(e => e.dataset.sm)"); ok(ids == ['now', 'next', 'day'], '시간표가 꺼지면 하루 일과 3장: ' + ','.join(ids)); close(pg)
    pg.evaluate("JMSchool.has = window.__h")
    # ⑤ 바 · 관리 · 끄기
    vis = "[...document.querySelectorAll('#barBtns .bar-btn')].filter(e => e.getClientRects().length).map(e => e.dataset.id)"
    pg.evaluate("document.getElementById('mascot').click()"); pg.wait_for_timeout(700); v = pg.evaluate(vis)
    ok('btn_sm_teacher' in v and not set(v) & {'btn_stats', 'btn_install', 'btn_credits', 'btn_admin', 'btn_sm_off'}, '바: 선생님 단추 숨김')
    pg.click('[data-id=btn_sm_teacher]'); v = pg.evaluate(vis); ok({'btn_install', 'btn_credits', 'btn_admin', 'btn_sm_off', 'btn_sm_back'} <= set(v) and 'btn_weather' not in v, '바: 선생님 메뉴')
    pg.click('[data-id=btn_admin]'); pg.wait_for_timeout(800); ok(pg.evaluate("!document.getElementById('adm').hidden"), '관리 화면이 열림'); pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    pg.click('#smTag'); pg.wait_for_timeout(200); pg.click('.sm-ask [data-v=off]'); pg.wait_for_timeout(400)
    ok(pg.locator('.sm-root, .sm-tag, .sm-bar, .sm-ask').count() == 0 and pg.evaluate("localStorage.getItem('jm-weather.student')") == '0', '표시로 끄면 더한 것이 모두 사라짐')
    back = survey(pg)
    for k in off:   # 첫 화면은 창을 처음 열 때 생기는 요소(에이랩 창 등)가 남으므로 메뉴 바만 견줘요
        x, y = off[k], back[k]
        if k in ('html', '첫 화면 요소'): continue
        ok(x == y, '끈 뒤 = 켜기 전: ' + k + ('' if x == y else ' %s / %s' % (str(x)[:700], str(y)[:700])))
    ok(pg.evaluate("[...document.querySelectorAll('#barBtns .bar-btn')].map(e => e.dataset.id).join()") == bar0, '끈 뒤 = 켜기 전: 메뉴 바')
    pg.evaluate("localStorage.setItem('jm-weather.student', '1')"); go(pg, '&student=off'); ok(pg.locator('#smTag').count() == 0, '비상용 ?student=off')
    go(pg); pg.evaluate("document.getElementById('mascot').click()"); pg.wait_for_timeout(600); pg.click('[data-id=btn_sm_teacher]'); pg.click('[data-id=btn_sm_off]'); ok(pg.locator('#smTag').count() == 0, '바 「학생 모드 끄기」')
    ok(not errs, '콘솔·코드 오류 0건 ' + '; '.join(errs[:4])); b.close()
print('\n| 창 | 누를 수 있는 것(꺼짐) | 켬 | 카드 |\n|---|---|---|---|')
for r in rows: print('| %s | %s | %s | %s |' % r)
print('\n%d개 가운데 %d개 통과' % (n[0], n[0] - len(fails))); print('FAIL %d' % len(fails) if fails else 'ALL OK'); sys.exit(1 if fails else 0)
