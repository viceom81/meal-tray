# 서버 확인 시각표 점검(playwright): python3 weather/test/pollplan/pollplan.pw.py [출력폴더]
# 가짜 시각(평일 10시 · 평일 22시 · 토요일 12시)으로 상황판을 열고 Apps Script 호출을 가로채 간격을 셈 · 화면 터치 → 바로 확인
# 관리 화면 「화면 설정 → 서버 확인 간격」 표시 · 반영 표시(작은 알약) · 폰 관리자 앱 안내 줄 · 콘솔 오류 0
import os, sys, json, mimetypes, datetime
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/pollplan-pw'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
H = 'http://wt.test'
GAS = 'https://script.google.com/'
KST = datetime.timezone(datetime.timedelta(hours=9))

def serve(route):
    u = route.request.url.split('?')[0].replace(H, '')
    fp = ROOT + u
    if u.endswith('/'): fp += 'index.html'
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')

fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

def mk(p, when, ctl_c=None):
    calls = []; st = {'rev': 1, 'c': ctl_c or {}}
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1920, 'height': 1080}, timezone_id='Asia/Seoul', service_workers='block')
    def gas(route):
        r = route.request; act = None
        try: act = json.loads(r.post_data or '{}').get('action')
        except Exception: pass
        if not act: act = (parse_qs(urlparse(r.url).query).get('action') or [''])[0]
        calls.append((act, pg.evaluate('Date.now()') if False else None))
        body = {'ok': True}
        if act == 'ctlGet':
            body = {'ok': True, 'rev': st['rev'], 'at': 1, 'c': st['c']}
        route.fulfill(status=200, body=json.dumps(body), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
    ctx.route(lambda u: not u.startswith(H) and not u.startswith(GAS), lambda r: r.abort())
    ctx.route(H + '/**', serve)
    ctx.route(GAS + '**', gas)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    def con(m):
        if m.type == 'error' and 'Failed to load resource' not in m.text and 'net::' not in m.text: errs.append('console: ' + m.text)
    pg.on('console', con)
    pg.clock.install(time=when)
    times = []
    def onreq(req):
        if req.url.startswith(GAS):
            try: a = json.loads(req.post_data or '{}').get('action')
            except Exception: a = None
            times.append((a or (parse_qs(urlparse(req.url).query).get('action') or [''])[0]))
    pg.on('request', onreq)
    return b, ctx, pg, errs, calls, st

def adv(pg, ms, step=20000):
    # 시계를 조금씩 건너뛰어요(run_for 는 1초 타이머가 많아 너무 느려요): 건너뛸 때마다 그때 할 일은 한 번씩 돌고, fetch 가 끝나게 잠깐 기다려요
    left = ms
    while left > 0:
        d = min(step, left); pg.clock.fast_forward(d); pg.wait_for_timeout(25); left -= d
    pg.wait_for_timeout(150)

def count(calls, act): return sum(1 for c in calls if c[0] == act)
def ctl_times(pg): return pg.evaluate("window.__ctlT||[]")
HOOK = """(function(){window.__ctlT=[];var f=window.fetch;window.fetch=function(u,o){try{if(String(u).indexOf('script.google.com')>=0&&o&&o.body&&JSON.parse(o.body).action==='ctlGet')window.__ctlT.push(Date.now());}catch(e){}return f.apply(this,arguments);};})()"""

def scenario(p, label, when, run_min, expect, step=None):
    b, ctx, pg, errs, calls, st = mk(p, when)
    pg.add_init_script(HOOK)
    pg.goto(H + '/weather/index.html?sw=off&nodayopen=1'); pg.wait_for_timeout(3000)
    adv(pg, 6000, 1000)
    check(pg.evaluate("typeof JMPollPlan==='object'"), f'{label}: JMPollPlan 있음')
    kind = pg.evaluate("JMPollPlan.timeKind()")
    adv(pg, run_min * 60000)
    t = ctl_times(pg)
    gaps = [round((t[i + 1] - t[i]) / 60000, 1) for i in range(len(t) - 1)]
    print(f'   {label}: 시간대={kind} 원격 확인 {len(t)}번, 간격(분) {gaps}, 메시지함 {count(calls, "msgMine") + count(calls, "msgAdminList")}번, 노트 {count(calls, "noteList")}번')
    check(expect(kind, t, gaps), f'{label}: 간격이 기대와 같음')
    check(not errs, f'{label}: 콘솔 오류 0 {errs[:3]}')
    out = (b, ctx, pg, errs, calls, st)
    if step: step(out)
    b.close()

with sync_playwright() as p:
    # 평일 10:00 → 열 때 1번 + 10분마다(10:10·10:20) + 종 10:30 → 35분 동안 4번
    scenario(p, '평일 10시', datetime.datetime(2026, 12, 7, 10, 0, tzinfo=KST), 35,
             lambda k, t, g: k == 'class' and len(t) == 4 and all(9 <= x <= 11 for x in g))
    # 평일 22:00 → 열 때 1번 + 60분 뒤 1번(65분)
    def touch_step(o):
        b, ctx, pg, errs, calls, st = o
        n0 = len(ctl_times(pg))
        pg.mouse.click(960, 600); adv(pg, 4000, 500)
        n1 = len(ctl_times(pg))
        check(n1 == n0 + 1, f'평일 22시: 화면을 누르면 바로 확인 ({n0}→{n1})')
        st['c'] = {'sound': {'voice': False}}; st['rev'] = 2
        adv(pg, 3 * 60000 + 2000)
        n2 = len(ctl_times(pg))
        check(n2 == n1 + 1, f'평일 22시: 누른 뒤 3분 간격 ({n1}→{n2})')
        check(pg.evaluate("JMCtl.state().rev") == 2, '서버 값 바뀜 → 반영(rev 2)')
        fl = pg.evaluate("(function(){var e=document.getElementById('ctlFlash');return e?[e.textContent,getComputedStyle(e).opacity,getComputedStyle(e).pointerEvents]:null})()")
        check(fl and '반영' in fl[0] and fl[2] == 'none', f'반영 표시 알약(누를 수 없음) {fl}')
        pg.screenshot(path=f'{OUT}/night-flash.png')
        adv(pg, 3500)
        check(pg.evaluate("document.getElementById('ctlFlash').style.opacity") == '0', '반영 표시 2.5초 뒤 사라짐')
        # 숨김 → 멈춤, 다시 보이면 바로
        pg.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:function(){return true}});document.dispatchEvent(new Event('visibilitychange'))")
        n3 = len(ctl_times(pg)); adv(pg, 70 * 60000)
        check(len(ctl_times(pg)) == n3, f'숨어 있는 동안 원격 확인 멈춤({n3}→{len(ctl_times(pg))})')
        pg.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:function(){return false}});document.dispatchEvent(new Event('visibilitychange'))")
        adv(pg, 4000, 500)
        check(len(ctl_times(pg)) == n3 + 1, '다시 보이면 바로 한 번 확인')
        check(not errs, f'터치·숨김 뒤 콘솔 오류 0 {errs[:3]}')
    scenario(p, '평일 22시', datetime.datetime(2026, 12, 7, 22, 0, tzinfo=KST), 65,
             lambda k, t, g: k == 'night' and len(t) == 2 and 59 <= g[0] <= 61, touch_step)
    # 토요일 12:00 → 열 때 1번 + 60분
    def admin_step(o):
        b, ctx, pg, errs, calls, st = o
        pg.evaluate("sessionStorage.setItem('jm-weather.adm.until', String(Date.now()+600000))")
        pg.evaluate("NoticeAdmin.open({})"); adv(pg, 800)
        pg.click('.adm-tab[data-tab="conf"]'); adv(pg, 300)
        txt = pg.evaluate("(document.getElementById('cPoll')||{}).textContent||''")
        check('서버 확인 간격' in txt and '지금은 주말·방학' in txt, f'관리 화면 표시: {txt[:80]}')
        pg.locator('#cPoll').scroll_into_view_if_needed()
        pg.screenshot(path=f'{OUT}/admin-conf.png')
        pg.select_option('#ppSlow', '30'); pg.click('#ppSave'); adv(pg, 300)
        pg.evaluate("JMPollPlan._set({lastAct:0})"); pg.evaluate("JMPollPlan.adminUi(document.getElementById('cPoll'))")
        check(pg.evaluate("JMPollPlan.cfg().slowMin") == 30 and '30분' in pg.evaluate("document.getElementById('ppNow').textContent"), '관리 화면에서 30분으로 저장 → 상태 바뀜: ' + pg.evaluate("document.getElementById('ppNow').textContent"))
        pg.select_option('#ppMode', 'legacy'); pg.click('#ppSave'); adv(pg, 300)
        check('예전처럼' in pg.evaluate("document.getElementById('ppNow').textContent"), '「예전처럼」 선택 가능')
        pg.click('#ppReset'); adv(pg, 300)
        check(pg.evaluate("JMPollPlan.cfg().mode") == 'bell' and pg.evaluate("JMPollPlan.cfg().slowMin") == 60, '기본값으로')
        check(not errs, f'관리 화면 콘솔 오류 0 {errs[:3]}')
    scenario(p, '토요일 12시', datetime.datetime(2026, 12, 12, 12, 0, tzinfo=KST), 65,
             lambda k, t, g: k == 'off' and len(t) == 2 and 59 <= g[0] <= 61, admin_step)

    # 폰 관리자 앱: 안내 줄(교실 쪽 조작 요구 없음)
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 412, 'height': 900}, timezone_id='Asia/Seoul', service_workers='block')
    ctx.route(lambda u: not u.startswith(H), lambda r: r.abort()); ctx.route(H + '/**', serve)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(H + '/weather/admin/index.html?mock'); pg.wait_for_timeout(1500)
    h = pg.evaluate("window.JMPollPlan?JMPollPlan.sendHint():''")
    check('10분 안에 저절로 반영' in h and '1시간 안' in h and '누르' not in h, f'폰 앱 안내: {h}')
    check(not errs, f'폰 앱 콘솔 오류 0 {errs[:3]}')
    b.close()

print('\n실패 %d개' % len(fails) if fails else '\n모두 통과')
sys.exit(1 if fails else 0)
