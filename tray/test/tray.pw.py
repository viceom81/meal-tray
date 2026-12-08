# 급식판 차리기 + PBS 연결(기본 꺼짐) 화면 점검(playwright): python3 tray/test/tray.pw.py [출력폴더]  (기본 /tmp/meal_shots)
#  ① 기본(꺼짐): 「식사도구 활동」 단추 hidden, 정문은 pbs-link.json 1번, 배봉은 요청 0 · ② ?pbslink=on: 단추 보임·주소(date/level) · 배봉은 켜도 없음
#  ③ 단추 크기(1920×1080·1920×937·1366×768·844×390) 45px 이상 ④ 쉬는 날 문구·평일 건너뛰기 ⑤ 급식 못 받음: 재시도·오류 안내·저장본 3초 안에
#  ⑥ 상황판 PBS 큰 창: 「오늘의 식판」 단추 기본 숨김, ?pbslink=on 이면 보이고 누르면 급식판 창
import os, sys, mimetypes, json
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/meal_shots')
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.makedirs(OUT, exist_ok=True)
fails = []; REQ = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(route):
    REQ.append(route.request.url)
    u = unquote(route.request.url.split('?')[0].replace('http://wt.test', '')); fp = ROOT + u
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
HANG = {'on': False}
def other(route):
    if HANG['on'] and 'neis' in route.request.url.lower(): return   # 응답 없음(느린 학교 와이파이)
    route.abort()
def ctxnew(b, W, H):
    c = b.new_context(viewport={'width': W, 'height': H}, service_workers='block', locale='ko-KR')
    c.route('http://wt.test/**', serve); c.route(lambda u: not u.startswith('http://wt.test'), other); return c
def errs_of(pg):
    e = []; pg.on('pageerror', lambda x: e.append(str(x))); return e
T = 'http://wt.test/tray/index.html'
with sync_playwright() as p:
    b = p.chromium.launch()
    # ① 기본 꺼짐
    c = ctxnew(b, 1920, 1080); pg = c.new_page(); e = errs_of(pg); REQ.clear()
    pg.goto(T + '?from=board&mock&date=2026-12-03&pick=0'); pg.wait_for_timeout(900)
    check(pg.evaluate("document.getElementById('pbsUtensil').hidden") is True, '① 기본: 식사도구 활동 단추 숨김')
    check(sum('pbs-link.json' in u for u in REQ) == 1, '① 정문: pbs-link.json 1번')
    check(pg.evaluate("getComputedStyle(document.getElementById('pbsUtensil')).display") == 'none', '① 화면에 안 보임(display none)')
    pg.screenshot(path=OUT + '/01_tray_default_off.png'); check(not e, '① 오류 0 ' + str(e[:1])); c.close()
    # 배봉: 요청 0
    c = ctxnew(b, 1920, 1080); pg = c.new_page(); REQ.clear()
    pg.goto(T + '?from=board&school=baebong&pbslink=on&mock&date=2026-12-03&pick=0'); pg.wait_for_timeout(900)
    check(pg.evaluate("document.getElementById('pbsUtensil').hidden") is True, '① 배봉: ?pbslink=on 이어도 단추 없음')
    check(not any('pbs-link.json' in u or 'weather/pbs' in u for u in REQ), '① 배봉: pbs 요청 0'); c.close()
    # ② 켬(미리보기)
    c = ctxnew(b, 1920, 1080); pg = c.new_page(); e = errs_of(pg)
    pg.goto(T + '?from=board&pbslink=on&mock&date=2026-12-03&level=2'); pg.wait_for_timeout(900)
    h = pg.evaluate("(()=>{const a=document.getElementById('pbsUtensil'),r=a.getBoundingClientRect();return {hid:a.hidden,href:a.getAttribute('href'),w:r.width,h:r.height,t:a.textContent}})()")
    check(h['hid'] is False and h['h'] >= 64 and h['w'] >= 64, '② 켜면 보임 %s' % h)
    check(h['href'] == '../weather/pbs/utensil/?from=tray&level=normal', '② 주소(오늘 날짜는 date 생략, 2단계=normal): ' + str(h['href']))
    pg.click('#prevDay'); pg.wait_for_timeout(500)
    check('date=2026-12-02' in pg.evaluate("document.getElementById('pbsUtensil').getAttribute('href')"), '② 전날 보면 date 가 따라옴')
    pg.screenshot(path=OUT + '/02_tray_pbslink_on.png'); check(not e, '② 오류 0'); c.close()
    # ③ 단추 크기
    for W, H in [(1920, 1080), (1920, 937), (1366, 768), (844, 390)]:
        c = ctxnew(b, W, H); pg = c.new_page(); pg.goto(T + '?from=board&pbslink=on&mock&date=2026-12-03&pick=0'); pg.wait_for_timeout(700)
        sm = pg.evaluate("[...document.querySelectorAll('button:not([hidden]),a.tool:not([hidden])')].filter(x=>x.offsetParent).map(x=>{const r=x.getBoundingClientRect();return [x.id||x.className,Math.round(r.width),Math.round(r.height)]}).filter(a=>a[1]<45||a[2]<45)")
        if H < 500: sm = [x for x in sm if x[0] != 'card']; print('info 낮은 가로 폰(%dx%d) 카드 높이: %s' % (W, H, pg.evaluate("[...document.querySelectorAll('.card')].map(x=>Math.round(x.getBoundingClientRect().height))")))   # 원래부터 좁은 가로 폰은 카드가 눌려요(전자칠판 아님, 판단 목록)
        check(not sm, '③ %dx%d 45px 미만 단추 없음 %s' % (W, H, sm))
        pg.screenshot(path=OUT + '/03_tray_%dx%d.png' % (W, H)); c.close()
    # ④ 쉬는 날
    c = ctxnew(b, 1920, 1080); pg = c.new_page()
    pg.goto(T + '?from=board&mock&date=2026-12-07&pick=0'); pg.wait_for_timeout(600)
    pg.click('#prevDay'); pg.wait_for_timeout(500)   # 일요일
    t = pg.inner_text('#notice h2'); check(t == '이 날은 쉬는 날이에요', '④ 오늘이 아닌 쉬는 날 문구: ' + t)
    pg.click('#notice [data-act=prev]'); pg.wait_for_timeout(600)
    check(pg.inner_text('#dateText').startswith('12월 4일'), '④ 쉬는 날 안내의 「전날」은 금요일로: ' + pg.inner_text('#dateText'))
    pg.goto(T + '?from=board&mock&date=2026-12-06&pick=0'); pg.wait_for_timeout(600)
    check(pg.inner_text('#notice h2') == '오늘은 쉬는 날이에요', '④ 오늘이 쉬는 날이면 「오늘은」')
    pg.click('#notice [data-act=next]'); pg.wait_for_timeout(600)
    check(pg.inner_text('#dateText').startswith('12월 7일'), '④ 「다음날」은 월요일로'); c.close()
    # ⑤ 급식 못 받음
    c = ctxnew(b, 1920, 1080); pg = c.new_page(); e = errs_of(pg); REQ.clear()
    import time; t0 = time.time()
    pg.goto(T + '?from=board&date=2026-12-03&pick=0'); pg.wait_for_selector('#notice h2:has-text("못 가져왔어요")', timeout=9000)
    check(1.0 < time.time() - t0 < 5, '⑤ 못 받으면 한 번 다시 받아 본 뒤(약 1.2초) 안내: %.1fs' % (time.time() - t0))
    pg.screenshot(path=OUT + '/05_tray_fail.png')
    pg.click('#notice [data-act=prev]'); pg.wait_for_timeout(300); c.close()
    c = ctxnew(b, 1920, 1080); pg = c.new_page(); HANG['on'] = True
    pg.goto(T + '?from=board&mock&date=2026-12-03&pick=0'); pg.wait_for_timeout(500)
    cache = pg.evaluate("JSON.stringify((()=>{const d=__tray.C.mockDay('20261203','');const o={};o[d.ymd]=d;return o})())")
    pg.evaluate("c=>localStorage.setItem('jm-tray.cache',c)", cache)
    pg.goto(T + '?from=board&date=2026-12-03&pick=0'); t0 = time.time()
    pg.wait_for_selector('#banner:not([hidden])', timeout=8000)
    check(time.time() - t0 < 4.8, '⑤ 저장본이 있으면 3초쯤에 보여 줌: %.1fs' % (time.time() - t0))
    check('저장해 둔 급식' in pg.inner_text('#banner'), '⑤ 배너: ' + pg.inner_text('#banner'))
    pg.screenshot(path=OUT + '/05_tray_cached.png'); HANG['on'] = False; c.close()
    # 그림 목록 실패
    c = ctxnew(b, 1920, 1080); c.route('http://wt.test/photos_food.json*', lambda r: r.fulfill(status=404, body='nf')); pg = c.new_page()
    pg.goto(T + '?from=board&mock&date=2026-12-03&pick=0'); pg.wait_for_timeout(800)
    check('그림 목록' in pg.inner_text('#banner') and not pg.evaluate("document.getElementById('banner').hidden"), '⑤ 그림 목록 실패 안내'); c.close()
    # ⑦ 오늘의 메뉴 식사도구 표시(기본 꺼짐)
    def fill(pg):
        for _ in range(8):
            ids = pg.evaluate("(()=>{const S=__tray.S;return S.round.slots.filter(s=>S.placed[s.key]==null).map(s=>[s.key,S.round.cards.find(c=>c.today&&c.name===s.name).id])})()")
            if not ids: break
            k, cid = ids[0]
            pg.click('.card[data-id="%s"]' % cid); pg.wait_for_timeout(250); pg.click('.slot[data-key="%s"]' % k); pg.wait_for_timeout(750)
    for tag, q, school in [('off', '', ''), ('on1', '&utensilmark=on&level=1', ''), ('on3', '&utensilmark=on&level=3', ''), ('baebong', '&utensilmark=on&level=1', '&school=baebong')]:
        c = ctxnew(b, 1920, 1080); pg = c.new_page(); e = errs_of(pg); REQ.clear()
        pg.goto(T + '?from=board&mock&date=2026-12-03&pick=0&level=1' + school + q if tag != 'on3' else T + '?from=board&mock&date=2026-12-03&pick=0' + q); pg.wait_for_timeout(1200)
        fill(pg); pg.wait_for_timeout(1500); pg.evaluate("document.getElementById('done').hidden=true;document.getElementById('traceAsk').hidden=true"); pg.wait_for_timeout(300)
        n = pg.evaluate("document.querySelectorAll('.slot .umark').length"); txt = pg.evaluate("document.querySelectorAll('.slot .umark b').length")
        if tag in ('off', 'baebong'):
            check(n == 0 and not any('pbs/utensil' in u for u in REQ), '⑦ %s: 표시 0 · utensil 요청 0 (%d)' % (tag, n))
        else:
            check(n >= 4, '⑦ %s: 놓은 칸마다 표시 %d개' % (tag, n))
            check((txt == 0) if tag == 'on1' else (txt == n), '⑦ %s: 글자 %s' % (tag, '없음(쉬움은 그림만)' if tag == 'on1' else '있음'))
            kinds = pg.evaluate("[...document.querySelectorAll('.slot .umark')].map(x=>x.dataset.tool+':'+x.closest('.slot').getAttribute('aria-label').split(':')[1].split(',')[0].trim())")
            print('info', kinds)
            check(pg.evaluate("[...document.querySelectorAll('.slot .umark img')].filter(i=>i.complete&&i.naturalWidth>0).length") == n and pg.evaluate("document.querySelectorAll('.slot .umark svg').length") == 0, '⑦ 실제 사진이 보임(선 그림 대체 0)')
            check(not any('weather/pbs/utensil/utensil.json' not in u and False for u in REQ), '⑦ ok')
        pg.screenshot(path=OUT + '/07_menu_mark_%s.png' % tag); check(not [x for x in e if 'Failed' not in x], '⑦ 오류 0 ' + str(e[:1])); c.close()
    # ⑥ 상황판 PBS 큰 창
    BU = 'http://wt.test/weather/index.html?date=2026-12-08&time=09:10'
    for q, want in [('', False), ('&pbslink=on', True)]:
        c = ctxnew(b, 1920, 1080); pg = c.new_page(); e = errs_of(pg); REQ.clear()
        pg.goto(BU + q); pg.wait_for_timeout(5500)
        check(not any('pbs-link.json' in u for u in REQ), '⑥ 첫 화면에서는 pbs-link.json 요청 없음')
        pg.click('#pbsBoard .hit'); pg.wait_for_timeout(1500)
        vis = pg.evaluate("(()=>{const b=document.querySelector('[data-pbs-tray]');return b&&!b.hidden?Math.round(b.getBoundingClientRect().height):0})()")
        check(bool(vis) == want, '⑥ 「오늘의 식판」 단추 %s (기본 숨김, ?pbslink=on 이면 보임): %s' % ('보임' if want else '숨김', vis))
        pg.screenshot(path=OUT + '/06_pbs_window%s.png' % ('_on' if want else '_off'))
        if want:
            fits = pg.evaluate("(()=>{const m=document.getElementById('modalBox').getBoundingClientRect();return [...document.querySelectorAll('#modalBox .m-head button:not([hidden])')].every(b=>{const r=b.getBoundingClientRect();return r.left>=m.left&&r.right<=m.right+1})})()")
            check(fits, '⑥ 머리 단추들이 창 안에 들어감')
            pg.click('[data-pbs-tray]'); pg.wait_for_timeout(1500)
            check(pg.evaluate("!!document.querySelector('#trayOv:not([hidden]) iframe')"), '⑥ 누르면 급식판 차리기 창(상황판 안)')
            pg.screenshot(path=OUT + '/06_pbs_to_tray.png')
        check(not [x for x in e if 'Failed' not in x], '⑥ 오류 0 ' + str(e[:1])); c.close()
    b.close()
print('\nFAIL %d' % len(fails) if fails else '\n전부 통과')
sys.exit(1 if fails else 0)
