# 아래 메뉴(js/dock.js) 화면 시험(playwright): python3 weather/test/dock/dock.pw.py [출력폴더]
# 1920x1080 에서 정문·배봉초를 띄워 단추 크기·간격·글자·겹침·소리 단추·설정 스위치·전체 메뉴 바와의 관계를 확인해요. 바깥 인터넷은 모두 막아요.
import os, sys, mimetypes
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/dock-test'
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
RECT = "(s)=>[...document.querySelectorAll(s)].map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,r:r.right,b:r.bottom,fs:parseFloat(getComputedStyle(e).fontSize),t:e.textContent.trim()}})"
def hit(a, b): return a['x'] < b['r'] and b['x'] < a['r'] and a['y'] < b['b'] and b['y'] < a['b']
def page(b, q, init=None):
    ctx = b.new_context(viewport={'width': 1920, 'height': 1080}, service_workers='block')
    ctx.route(H + '/**', serve); ctx.route(lambda u: not u.startswith(H), lambda r: r.abort())
    if init: ctx.add_init_script(init)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(H + '/weather/index.html?' + q); pg.wait_for_selector('#dock .dk-btn', state='attached', timeout=15000); pg.wait_for_timeout(7000)
    return ctx, pg, errs
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None, args=['--no-sandbox'])
    # ── 정문 ──
    ctx, pg, errs = page(b, 'date=2026-12-22&time=10:10&admin=off&envmock=clear_noon')
    btns = pg.evaluate(RECT, '#dock .dk-btn'); labs = pg.evaluate(RECT, '#dock .dk-btn span'); dock = pg.evaluate(RECT, '#dock')[0]
    ok([x['t'] for x in btns] == ['날씨', '급식', '시간표', '달력', '더보기', '소리 끄기'], '정문: 단추 6개(날씨·급식·시간표·달력·더보기·소리 끄기) — ' + ' '.join(x['t'] for x in btns))
    ok(all(x['w'] >= 72 and x['h'] >= 72 for x in btns), '단추 72x72 이상 — 최소 %dx%d' % (min(x['w'] for x in btns), min(x['h'] for x in btns)))
    ok(all(btns[i + 1]['x'] - btns[i]['r'] >= 12 for i in range(len(btns) - 1)), '단추 사이 12px 이상 — 최소 %d' % min(btns[i + 1]['x'] - btns[i]['r'] for i in range(len(btns) - 1)))
    ok(all(x['fs'] >= 22 for x in labs), '글자 22px 이상 — %s' % sorted(set(x['fs'] for x in labs)))
    ok(dock['b'] <= 1080.5 and dock['y'] >= 990, '맨 아래 얇은 줄(위 %d ~ 아래 %d)' % (dock['y'], dock['b']))
    for sel, name in [('#visPill', '방문자 수'), ('#mascot', '정이·무니'), ('.mv-tg', '말하기 스위치'), ('#xmasSign', '성탄 D-day 판'), ('#dustSig', '신호등'), ('#led', '전광판')]:
        rs = [r for r in pg.evaluate(RECT, sel) if r['w'] and r['h']]
        ok(all(not hit(dock, r) for r in rs), '겹치지 않음: %s%s' % (name, '' if rs else ' (화면에 없음)'))
    pg.screenshot(path=OUT + '/jeongmun_main.png')
    # 소리 단추 = 설정의 「소리 모두 끄기」와 같은 상태
    lv0 = pg.evaluate("JMBoard.soundState().level")
    pg.click('#dock .dk-snd'); pg.wait_for_timeout(300)
    lv1 = pg.evaluate("JMBoard.soundState().level"); t1 = pg.inner_text('#dock .dk-snd span'); spk1 = pg.evaluate("document.getElementById('spk').className")
    pg.click('#dock .dk-snd'); pg.wait_for_timeout(300)
    lv2 = pg.evaluate("JMBoard.soundState().level"); t2 = pg.inner_text('#dock .dk-snd span'); spk2 = pg.evaluate("document.getElementById('spk').className")
    ok(lv1 != lv2 and {lv1, lv2} & {'off'} and (('off' in spk1) == (lv1 == 'off')) and (('off' in spk2) == (lv2 == 'off')), '소리 단추: 누를 때마다 끄기/켜기, 설정 단추와 같은 상태 (%s → %s「%s」 → %s「%s」)' % (lv0, lv1, t1, lv2, t2))
    off_first = lv1 == 'off'
    ok((t1 == '소리 켜기') == off_first and (t2 == '소리 켜기') == (lv2 == 'off'), '소리 단추 글자가 상태와 맞음')
    if lv2 == 'off': pg.click('#dock .dk-snd'); pg.wait_for_timeout(200)
    pg.click('#dock .dk-snd'); pg.wait_for_timeout(300); pg.click('#spk'); pg.wait_for_timeout(400)
    ok(pg.inner_text('#sndAll').strip() == '소리 다시 켜기' and pg.get_attribute('#dock .dk-snd', 'aria-pressed') == 'true', '아래 메뉴에서 끄면 설정 창도 「소리 다시 켜기」')
    pg.click('#sndAll'); pg.wait_for_timeout(300)
    ok(pg.text_content('#dock .dk-snd span') == '소리 끄기', '설정 창에서 다시 켜면 아래 메뉴도 「소리 끄기」')   # 설정 창이 열린 동안 아래 메뉴는 숨어 있어요(글자는 바뀌어 있음)
    ok(pg.evaluate("getComputedStyle(document.getElementById('dock')).visibility") == 'hidden', '설정 창이 열린 동안 아래 메뉴는 숨음(아래 가운데 「닫기」 자리)')
    # 설정 스위치
    ok(pg.evaluate("(()=>{var r=document.getElementById('dkRow'),p=r.previousElementSibling;while(p&&!p.classList.contains('snd-sec'))p=p.previousElementSibling;return !!p&&p.textContent==='화면'&&r.getAttribute('aria-checked')==='true'})()"), '설정 「화면」 구역에 「아래 메뉴 항상 보이기」(기본 켜짐)')
    pg.evaluate("document.getElementById('dkRow').click()"); pg.wait_for_timeout(200)
    ok(pg.evaluate("document.getElementById('dock').hidden && localStorage.getItem('jm-weather.dock')==='0'"), '스위치를 끄면 숨고 기기에 저장')
    pg.evaluate("document.getElementById('sndClose').click()"); pg.wait_for_timeout(300); pg.screenshot(path=OUT + '/jeongmun_dock_off.png')
    pg.reload(); pg.wait_for_timeout(6000)
    ok(pg.evaluate("document.getElementById('dock').hidden && document.getElementById('dkRow').getAttribute('aria-checked')==='false'"), '새로 고쳐도 꺼진 채(예전 화면)')
    pg.evaluate("JMDock.setShow(true)"); pg.wait_for_timeout(200)
    # 더보기 = 전체 메뉴 바, 그동안 아래 메뉴는 숨음
    pg.click('#dock .dk-more'); pg.wait_for_timeout(700)
    ok(pg.evaluate("document.getElementById('bar').classList.contains('open') && getComputedStyle(document.getElementById('dock')).visibility==='hidden'"), '「더보기」 → 전체 메뉴 바가 열리고 아래 메뉴는 숨음')
    pg.screenshot(path=OUT + '/jeongmun_bar_open.png')
    pg.click('#mascot'); pg.wait_for_timeout(700)
    ok(pg.evaluate("!document.getElementById('bar').classList.contains('open') && getComputedStyle(document.getElementById('dock')).visibility==='visible'"), '정이·무니를 눌러 바를 닫으면 아래 메뉴가 다시 보임')
    pg.click('#mascot'); pg.wait_for_timeout(600)
    ok(pg.evaluate("document.getElementById('bar').classList.contains('open')"), '정이·무니를 누르면 예전처럼 전체 메뉴 바가 열림'); pg.click('#mascot'); pg.wait_for_timeout(600)
    # 단추마다 창이 열리고, 창이 열린 동안 아래 메뉴는 창 뒤
    for dk, name, probe in [('btn_weather', '날씨', "!document.getElementById('modal').hidden"), ('btn_calendar', '달력', "!document.getElementById('modal').hidden"),
                            ('btn_timetable', '시간표', "!!document.querySelector('.ttu-wrap, #modal:not([hidden])')"), ('btn_meal', '급식', "!!document.querySelector('.lk-ov, .ml-ov, [class*=meal], #modal:not([hidden])')")]:
        pg.click('#dock [data-dk="%s"]' % dk); pg.wait_for_timeout(1500)
        opened = pg.evaluate(probe)
        behind = pg.evaluate("(()=>{var d=document.querySelector('#dock .dk-btn').getBoundingClientRect();var e=document.elementFromPoint(d.x+d.width/2,d.y+d.height/2);return !(e&&e.closest('#dock'))})()")
        ok(opened and behind, '「%s」 창이 열리고 아래 메뉴는 창 뒤로 감' % name)
        pg.screenshot(path=OUT + '/jeongmun_open_%s.png' % dk)
        pg.evaluate("JMBack.close()"); pg.wait_for_timeout(700)
    ok(not errs, '정문: 코드 오류 0건' + (' — ' + '; '.join(errs[:3]) if errs else ''))
    ctx.close()
    # ── 쉬는 시간 안내창과 겹치지 않음 ──
    ctx, pg, errs = page(b, 'date=2026-12-22&time=09:45&admin=off&envmock=clear_noon')
    rc = [r for r in pg.evaluate(RECT, '#recess') if r['w']]; dock = pg.evaluate(RECT, '#dock')[0]
    ok(all(not hit(dock, r) for r in rc), '겹치지 않음: 쉬는 시간 안내창%s' % ('' if rc else ' (이 시각에는 안 뜸)'))
    pg.screenshot(path=OUT + '/jeongmun_recess.png'); ctx.close()
    # ── 배봉초: 꺼진 기능은 빠지고 다음 차례가 채움 ──
    ctx, pg, errs = page(b, 'school=baebong&date=2026-12-22&time=10:10&admin=off&envmock=clear_noon')
    got = pg.evaluate("[...document.querySelectorAll('#dock .dk-btn')].map(b=>b.getAttribute('data-dk'))")
    bar = pg.evaluate("[...document.querySelectorAll('#barBtns .bar-btn')].map(b=>b.dataset.id)")
    ok(all(g in bar for g in got[:-2]) and got[-2:] == ['more', 'sound'] and len(got) >= 3, '배봉초: 아래 메뉴는 그 학교에서 켜진 기능만 — ' + ' '.join(got))
    btns = pg.evaluate(RECT, '#dock .dk-btn'); dock = pg.evaluate(RECT, '#dock')[0]
    ok(all(x['w'] >= 72 and x['h'] >= 72 for x in btns), '배봉초: 단추 72x72 이상')
    for sel, name in [('#visPill', '방문자 수'), ('#mascot', '메뉴 표지판'), ('.mv-tg', '말하기 스위치')]:
        rs = [r for r in pg.evaluate(RECT, sel) if r['w'] and r['h']]
        ok(all(not hit(dock, r) for r in rs), '배봉초 겹치지 않음: %s%s' % (name, '' if rs else ' (화면에 없음)'))
    ok(not errs, '배봉초: 코드 오류 0건' + (' — ' + '; '.join(errs[:3]) if errs else ''))
    pg.screenshot(path=OUT + '/baebong_main.png'); ctx.close()
    ctx, pg, errs = page(b, 'school=baebong&feat=meal:off,timetable:off&date=2026-12-22&time=10:10&admin=off&envmock=clear_noon')
    got = pg.evaluate("[...document.querySelectorAll('#dock .dk-btn')].map(b=>b.getAttribute('data-dk'))")
    ok('btn_meal' not in got and 'btn_timetable' not in got and len(got) == 6 and got[:2] == ['btn_weather', 'btn_calendar'], '급식·시간표가 꺼진 학교: 두 단추가 빠지고 다음 차례가 채움 — ' + ' '.join(got))
    ctx.close()
    b.close()
print('\n%d개 가운데 %d개 통과' % (n[0], n[0] - len(fails)))
print('FAIL %d' % len(fails) if fails else 'ALL OK'); sys.exit(1 if fails else 0)
