# 하루 열기 일시정지 · 교사 전용 문 · 급식 안 창 점검(playwright): python3 weather/test/gate/gate.pw.py [출력폴더]
# index.html 에 아직 새 스크립트가 없으면 불러올 때 끼워 넣어 시험해요(admin-gate.js · meal-link.js · admin-gate.css).
import os, sys, mimetypes
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/gate'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
BASE = 'http://wt.test/weather/index.html'
def serve(route):
    u = route.request.url.split('?')[0].replace('http://wt.test', '')
    fp = ROOT + u
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    body = open(fp, 'rb').read()
    if u.endswith('/weather/index.html'):
        t = body.decode('utf-8')
        if 'js/activities.js' not in t: t = t.replace('<script src="js/dayopen.js', '<script src="js/activities.js"></script><script src="js/dayopen.js', 1)
        if 'js/admin-gate.js' not in t:
            t = t.replace('<script src="js/tray-link.js', '<link rel="stylesheet" href="css/admin-gate.css"><script src="js/admin-gate.js"></script><script src="js/tray-link.js', 1)
        if 'js/meal-link.js' not in t: t = t.replace('<script src="js/bundle.js', '<script src="js/meal-link.js"></script><script src="js/bundle.js', 1)
        body = t.encode('utf-8')
    route.fulfill(status=200, body=body, content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def mk(p, w, h, touch=False):
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, service_workers='block')
    ctx.route('http://wt.test/**', serve); ctx.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); return b, ctx, pg, errs
def ev(pg, js): return pg.evaluate(js)
def vis(pg, sel): return pg.evaluate("(s)=>{var e=document.querySelector(s);if(!e)return false;var r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.display!=='none'&&c.visibility!=='hidden'&&!e.hidden}", sel)
def inside(pg, sel, W, H):
    r = pg.evaluate("(s)=>{var e=document.querySelector(s);if(!e)return null;var r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}", sel)
    return bool(r) and r[0] >= -1 and r[1] >= -1 and r[2] <= W + 1 and r[3] <= H + 1

def run_part(p, tag, W, H):
    b, ctx, pg, errs = mk(p, W, H, touch=W < 900)
    # ── 1. 하루 열기: 창 닫으면 일시정지(다음으로 안 넘어가요) ──
    pg.goto(BASE + '?dayopen=run&date=2026-12-04&time=08:30&sw=off&admin=off'); pg.wait_for_timeout(4200)
    st = ev(pg, "JMDayOpen.state().run")
    check(bool(st), f'{tag}: 하루 열기 시작')
    for _ in range(40):
        if ev(pg, "JMDayOpen.state().run.phase") == 'open': break
        pg.wait_for_timeout(300)
    check(ev(pg, "JMDayOpen.state().run.phase") == 'open', f'{tag}: 첫 칸 열림(open)')
    i0 = ev(pg, "JMDayOpen.state().run.i")
    ev(pg, "(function(){try{if(JMBoard.modalName&&JMBoard.modalName())JMBoard.closeModal();}catch(e){} document.querySelectorAll('.sg-ov:not(#doMark) .tl-x, .jmof [data-act=close], .jmwq [data-act=close], .jmcal [data-act=close], .jmth [data-act=close]').forEach(function(b){b.click();});})()")
    pg.wait_for_timeout(2200)
    ph = ev(pg, "JMDayOpen.state().run.phase")
    check(ph == 'paused', f'{tag}: 창을 닫으면 paused (지금 {ph})')
    check(ev(pg, "JMDayOpen.state().run.i") == i0, f'{tag}: 칸 번호 그대로(다음으로 안 넘어감)')
    check(vis(pg, '.do-ask') and not vis(pg, '.do-bmsg'), f'{tag}: 「하루 열기를 멈출까요?」 줄 보임')
    check(inside(pg, '.do-ask .do-ab[data-r=resume]', W, H) and inside(pg, '.do-ask .do-ab[data-r=halt]', W, H), f'{tag}: [계속][멈추기] 화면 안')
    pg.screenshot(path=f'{OUT}/{tag}_paused.png')
    pg.wait_for_timeout(4000)
    check(ev(pg, "JMDayOpen.state().run.i") == i0 and ev(pg, "JMDayOpen.state().run.phase") == 'paused', f'{tag}: 4초 더 지나도 그대로(저절로 안 넘어감)')
    pg.click('.do-ab[data-r=resume]'); pg.wait_for_timeout(1800)
    check(ev(pg, "JMDayOpen.state().run.i") == i0 and ev(pg, "JMDayOpen.state().run.phase") in ('open', 'opening'), f'{tag}: 계속 → 같은 칸이 다시 열림')
    # 다음은 진행 띠 「다음」으로만
    pg.wait_for_timeout(1500)
    pg.click('.do-bb[data-r=next]'); pg.wait_for_timeout(1500)
    check(ev(pg, "JMDayOpen.state().run.i") == i0 + 1, f'{tag}: 「다음」 단추로 다음 칸')
    # 멈추기(처음 칸에서 다시)
    pg.goto(BASE + '?dayopen=run&date=2026-12-04&time=08:30&sw=off&admin=off'); pg.wait_for_timeout(4200)
    for _ in range(30):
        if ev(pg, "JMDayOpen.state().run.phase") == 'open': break
        pg.wait_for_timeout(300)
    ev(pg, "(function(){try{if(JMBoard.modalName&&JMBoard.modalName())JMBoard.closeModal();}catch(e){} document.querySelectorAll('.sg-ov:not(#doMark) .tl-x, .jmof [data-act=close], .jmwq [data-act=close], .jmcal [data-act=close], .jmth [data-act=close]').forEach(function(b){b.click();});})()")
    for _ in range(20):
        if ev(pg, "JMDayOpen.state().run && JMDayOpen.state().run.phase") == 'paused': break
        pg.wait_for_timeout(300)
    if vis(pg, '.do-ask'):
        pg.click('.do-ab[data-r=halt]'); pg.wait_for_timeout(600)
        check(ev(pg, "!JMDayOpen.running()"), f'{tag}: 멈추기 → 하루 열기 끝')
    else:
        check(False, f'{tag}: 두 번째 일시정지 못 만남')
    # 20분 무동작 종료 보존
    pg.goto(BASE + '?dayopen=run&date=2026-12-04&time=08:30&sw=off&admin=off'); pg.wait_for_timeout(4200)
    ev(pg, "(function(){var o=Date.now;Date.now=function(){return o()+21*60000;};})()"); pg.wait_for_timeout(900)
    check(ev(pg, "!JMDayOpen.running()"), f'{tag}: 20분 무동작이면 저절로 끝')
    # 마지막 칸 칭찬 화면
    pg.goto(BASE + '?dayopen=run&date=2026-12-04&time=08:30&sw=off&admin=off'); pg.wait_for_timeout(4200)
    n = ev(pg, "JMDayOpen.state().run.n")
    for _ in range(n - 1):
        pg.wait_for_timeout(1200); pg.click('.do-bb[data-r=next]'); pg.wait_for_timeout(1300)
    pg.wait_for_timeout(1500); pg.click('.do-bb[data-r=next]'); pg.wait_for_timeout(900)
    check(vis(pg, '.do-done'), f'{tag}: 마지막 「다 했어요」 → 칭찬 화면')
    pg.wait_for_timeout(4600)
    check(ev(pg, "!JMDayOpen.running()"), f'{tag}: 칭찬 화면 뒤 저절로 끝')
    check(not errs, f'{tag}: 오류 없음 {errs[:2]}')
    b.close()

def gate_part(p, tag, W, H):
    b, ctx, pg, errs = mk(p, W, H, touch=W < 900)
    pg.goto(BASE + '?date=2026-12-04&time=08:30&sw=off'); pg.wait_for_timeout(3500)
    check(ev(pg, "document.documentElement.classList.contains('jm-gate-lock')"), f'{tag}: 학생 기기 = 잠금')
    ev(pg, "document.getElementById('spk').click()"); pg.wait_for_timeout(400)
    check(vis(pg, '#sndAll') and not vis(pg, '#sndMenu .nv-course'), f'{tag}: 설정 「소리 모두 끄기」는 누구나 보임 · 「과정」 숨김')
    check(vis(pg, '#sndMenu #sndVol') or vis(pg, '#sndMenu .snd-row[data-k=chime]'), f'{tag}: 소리 스위치·크기는 남음')
    ev(pg, "document.getElementById('sndClose').click()")
    ev(pg, "JMBundle.open('time')"); pg.wait_for_timeout(600)
    check(ev(pg, "document.querySelectorAll('#modalBox .bun-card.tch').length") == 0, f'{tag}: 학습지 모음(시간표) 선생님 카드 숨김')
    ev(pg, "JMBoard.closeModal()"); pg.wait_for_timeout(300)
    ev(pg, "JMBundle.open('weather')"); pg.wait_for_timeout(600)
    check(ev(pg, "document.querySelectorAll('#modalBox .bun-card.tch').length") == 0 and ev(pg, "!/선생님 메뉴/.test(document.getElementById('modalBox').textContent)"), f'{tag}: 날씨 학습 모음 선생님 메뉴 숨김')
    ev(pg, "JMBoard.closeModal()"); pg.wait_for_timeout(300)
    # 하루 열기 바꾸기: 단추는 있으나 꾹 + 확인
    ev(pg, "JMDayOpen.open()"); pg.wait_for_timeout(900)
    # 카드 화면이면 톱니, 아니면 「바꾸기」 단추
    cards = vis(pg, '.do-cgear')
    sel = '.do-cgear' if cards else '.do-editb'
    check(vis(pg, sel), f'{tag}: 바꾸기 입구 보임({sel})')
    pg.click(sel); pg.wait_for_timeout(500)
    check(not ev(pg, "JMDayOpen.state().view") == 'edit', f'{tag}: 짧게 누르면 바꾸기로 안 들어감')
    box = pg.locator(sel).first.bounding_box()
    pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2); pg.mouse.down(); pg.wait_for_timeout(950)
    check(vis(pg, '.ag-ov'), f'{tag}: 꾹 누르면 「선생님이세요?」 확인')
    check(inside(pg, '.ag-box', W, H), f'{tag}: 확인 창 화면 안')
    pg.screenshot(path=f'{OUT}/{tag}_gate_ask.png')
    pg.mouse.up(); pg.wait_for_timeout(200)
    pg.click('.ag-no'); pg.wait_for_timeout(300)
    check(ev(pg, "JMDayOpen.state().view") != 'edit', f'{tag}: 「아니요」면 그대로')
    pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2); pg.mouse.down(); pg.wait_for_timeout(950); pg.mouse.up(); pg.wait_for_timeout(200)
    pg.click('.ag-yes'); pg.wait_for_timeout(700)
    check(ev(pg, "JMDayOpen.state().view") == 'edit', f'{tag}: 「네」면 바꾸기 화면')
    ev(pg, "JMBoard.closeModal()"); pg.wait_for_timeout(300)
    # 선생님 기기: 모두 보임
    ev(pg, "JMAdminMode.set(true)"); pg.wait_for_timeout(300)
    check(not ev(pg, "document.documentElement.classList.contains('jm-gate-lock')"), f'{tag}: 선생님 기기 = 잠금 풀림')
    ev(pg, "document.getElementById('spk').click()"); pg.wait_for_timeout(400)
    check(vis(pg, '#sndAll') and vis(pg, '#sndMenu .nv-course'), f'{tag}: 선생님 기기: 설정 모두 보임')
    ev(pg, "document.getElementById('sndClose').click()")
    ev(pg, "JMBundle.open('weather')"); pg.wait_for_timeout(600)
    check(ev(pg, "document.querySelectorAll('#modalBox .bun-card.tch').length") >= 2, f'{tag}: 선생님 기기: 선생님 카드 보임')
    ev(pg, "JMBoard.closeModal()"); pg.wait_for_timeout(300)
    ev(pg, "JMDayOpen.open('edit')"); pg.wait_for_timeout(700)
    check(ev(pg, "JMDayOpen.state().view") == 'edit', f'{tag}: 선생님 기기: 바로 바꾸기')
    b.close()
    # ?admin=off 폴백
    b, ctx, pg, errs = mk(p, W, H, touch=W < 900)
    pg.goto(BASE + '?date=2026-12-04&time=08:30&sw=off&admin=off'); pg.wait_for_timeout(3500)
    ev(pg, "document.getElementById('spk').click()"); pg.wait_for_timeout(400)
    check(vis(pg, '#sndAll') and vis(pg, '#sndMenu .nv-course'), f'{tag}: ?admin=off → 예전처럼 모두 보임')
    check(not errs, f'{tag}: 오류 없음 {errs[:2]}')
    b.close()

def meal_part(p, tag, W, H):
    b, ctx, pg, errs = mk(p, W, H, touch=W < 900)
    # 급식 앱 경로도 시험용으로 서빙돼요(루트 index.html)
    pg.goto(BASE + '?date=2026-12-04&time=08:30&sw=off&admin=off'); pg.wait_for_timeout(3500)
    url0 = pg.url
    ev(pg, "JMBundle.open('date')"); pg.wait_for_timeout(600)
    pg.click('#modalBox [data-bun=meal]'); pg.wait_for_timeout(2500)
    check(pg.url == url0, f'{tag}: 급식 카드 → 상황판을 안 떠남')
    check(vis(pg, '#mealOv iframe') or vis(pg, '#mealOv .ml-blk'), f'{tag}: 안 창(iframe) 또는 안내 보임')
    check(ev(pg, "!!document.querySelector('#mealOv iframe')") and ev(pg, "document.querySelector('#mealOv iframe').src.indexOf('from=board')>0"), f'{tag}: iframe 으로 급식 앱')
    check(inside(pg, '#mealOv .tl-x', W, H), f'{tag}: 「상황판으로」 단추 화면 안')
    check('상황판으로' in ev(pg, "document.querySelector('#mealOv .tl-x').textContent"), f'{tag}: 단추 글자 「상황판으로」')
    pg.screenshot(path=f'{OUT}/{tag}_meal.png')
    pg.click('#mealOv .tl-x'); pg.wait_for_timeout(500)
    check(not vis(pg, '#mealOv') and pg.url == url0, f'{tag}: 닫으면 상황판 그대로')
    # 하루 열기 안에서도 같은 창
    ev(pg, "JMMeal.open()"); pg.wait_for_timeout(800); ev(pg, "JMMeal.close()")
    # 새 창 폴백(?mealframe=off)
    b2, ctx2, pg2, e2 = mk(p, W, H, touch=W < 900)
    pg2.goto(BASE + '?date=2026-12-04&time=08:30&sw=off&admin=off&mealframe=off'); pg2.wait_for_timeout(3500)
    ev(pg2, "JMMeal.open()"); pg2.wait_for_timeout(500)
    check(vis(pg2, '#mealOv .ml-blk') and not ev(pg2, "!!document.querySelector('#mealOv iframe')"), f'{tag}: ?mealframe=off → 새 창 안내')
    with ctx2.expect_page() as np_:
        pg2.click('#mealOv .ml-go')
    check(bool(np_.value), f'{tag}: 「새 창으로 열기」 → 새 창')
    check(pg2.url.startswith('http://wt.test/weather/'), f'{tag}: 상황판은 그대로')
    pg2.screenshot(path=f'{OUT}/{tag}_meal_blk.png')
    # 하루 열기 중에 급식 칸이 끊기지 않는지(진행 상태 보존)
    check(not errs and not e2, f'{tag}: 오류 없음 {errs[:2]} {e2[:2]}')
    b2.close(); b.close()

with sync_playwright() as p:
    for tag, W, H in [('fold', 1820, 2048), ('land', 844, 390)]:
        run_part(p, tag, W, H)
        gate_part(p, tag, W, H)
        meal_part(p, tag, W, H)
print('FAILS:', fails)
sys.exit(1 if fails else 0)
