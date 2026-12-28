# 반별 통계 보내기 — 앱·브라우저 똑같이(playwright): python3 weather/test/stats-sync/stats-sync.pw.py [출력폴더]
# 일반 브라우저 탭에서 반 설정 창으로 「초등 3학년 1반」을 고르고 쓰면 classStatPush(초3-1, 앱판 끝 -web)가 나가는지,
# 다른 탭을 3분마다 오가도 계속 나가는지, 앱 창 흉내(display-mode standalone)도 같은지(-app), 둘러보기(?tour=1)는 반 통계를 안 보내는지,
# 관리자 통계(?mockstats)의 반 상세에 「앱 · 브라우저」 기기 수가 보이는지 · 콘솔 오류 0.
# Apps Script 호출은 모두 가로채요(실제 서버로 보내지 않아요). navigator.webdriver 는 거짓으로 덮어써요(진짜 교실 브라우저처럼).
import os, sys, json, mimetypes, datetime, time
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/stats-sync-pw'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
H = 'http://wt.test'; GAS = 'https://script.google.com/'
KST = datetime.timezone(datetime.timedelta(hours=9))
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(route):
    u = route.request.url.split('?')[0].replace(H, ''); fp = ROOT + u
    if u.endswith('/'): fp += 'index.html'
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
INIT = """
Object.defineProperty(Navigator.prototype,'webdriver',{get:function(){return false},configurable:true});
try{localStorage.setItem('jm-weather.tt.nudgeSkipped','1');}catch(e){}
window.__H=false;Object.defineProperty(document,'hidden',{configurable:true,get:function(){return window.__H}});
Object.defineProperty(document,'visibilityState',{configurable:true,get:function(){return window.__H?'hidden':'visible'}});
"""
APP = """(function(){var mm=window.matchMedia;window.matchMedia=function(q){if(/display-mode:\\s*standalone/.test(q))return {matches:true,media:q,onchange:null,addEventListener:function(){},removeEventListener:function(){},addListener:function(){},removeListener:function(){}};return mm.call(window,q);};})();"""

def mk(p, app=False):
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1920, 'height': 1080}, timezone_id='Asia/Seoul', service_workers='block')
    pushes = []
    def gas(route):
        r = route.request; body = {}
        try: body = json.loads(r.post_data or '{}')
        except Exception: pass
        res = {'ok': True}
        if body.get('action') == 'classStatPush':
            body['_type'] = r.resource_type; pushes.append(body); res = {'ok': True, 'saved': len(body['days']), 'okDays': [d['d'] for d in body['days']]}
        route.fulfill(status=200, body=json.dumps(res), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
    ctx.route(lambda u: not u.startswith(H) and not u.startswith(GAS), lambda r: r.abort())
    ctx.route(H + '/**', serve); ctx.route(GAS + '**', gas)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    def con(m):
        if m.type == 'error' and 'Failed to load resource' not in m.text and 'net::' not in m.text: errs.append('console: ' + m.text)
    pg.on('console', con)
    pg.add_init_script(INIT)
    if app: pg.add_init_script(APP)
    pg.clock.install(time=datetime.datetime(2026, 12, 7, 9, 50, tzinfo=KST))  # 월요일 수업 시간
    return b, pg, errs, pushes

def adv(pg, ms, toggle_min=None):
    t = 0; hidden = False
    while t < ms:
        pg.clock.fast_forward(20000); pg.wait_for_timeout(25); t += 20000
        if toggle_min and t % (toggle_min * 60000) == 0:
            hidden = not hidden
            pg.evaluate("h=>{window.__H=h;document.dispatchEvent(new Event('visibilitychange'))}", hidden)
    if hidden: pg.evaluate("()=>{window.__H=false;document.dispatchEvent(new Event('visibilitychange'))}")
    pg.wait_for_timeout(300)

def pick_31(pg, label):
    pg.evaluate("JMTT.openSetup()"); pg.wait_for_timeout(600)
    for sel in ['[data-tab="homeroom"]', '[data-course="초등"]', '[data-grade="3"]', '[data-cls="1"]']:
        el = pg.locator(sel).first
        if el.count(): el.click(); pg.wait_for_timeout(200)
    pg.locator('[data-act="save"]').first.click(); pg.wait_for_timeout(1500)
    check(pg.evaluate("UsageLog.classLabel()") == '초3-1', f'{label}: 반 설정 창에서 초등 3학년 1반 → 통계 반 이름 초3-1')

def scenario(p, label, app, tag):
    b, pg, errs, pushes = mk(p, app)
    pg.goto(H + '/weather/index.html?sw=off&nodayopen=1'); pg.wait_for_timeout(3000)
    check(pg.evaluate("JMClassStatsSync.via()") == ('app' if app else 'web'), f'{label}: 접속 방식 판단 = {pg.evaluate("JMClassStatsSync.via()")}')
    pick_31(pg, label)
    adv(pg, 2 * 60000)
    c31 = [x for x in pushes if x['cls'] == '초3-1']
    check(len(c31) >= 1, f'{label}: 연 뒤 2분 안에 통계 요청(초3-1) {len(c31)}번')
    if c31:
        x = c31[-1]
        check(x['action'] == 'classStatPush' and x['app'].endswith('-' + tag) and x['days'][0]['cls'] == '초3-1', f'{label}: 형식 app={x["app"]} days={[(d["d"], d["cls"], d["min"], d["v"]) for d in x["days"]]}')
    n0 = len(pushes)
    adv(pg, 30 * 60000, toggle_min=3)   # 다른 탭을 3분마다 오가며 30분
    check(len(pushes) - n0 >= 2, f'{label}: 다른 탭을 3분마다 오가도 30분 동안 계속 보냄({len(pushes) - n0}번)')
    devs = set(x['dev'] for x in pushes)
    check(len(devs) == 1, f'{label}: 기기 번호 하나({devs})')
    check(not errs, f'{label}: 콘솔 오류 0 {errs[:3]}')
    pg.screenshot(path=f'{OUT}/{tag}.png')
    b.close()

def close_case(p, label, use_sec, after_first, expect_beacon):
    # 짧게 쓰고 탭 닫기: pagehide 에서 sendBeacon(안 되면 keepalive)으로 그날 기록이 나가는지(실제 크롬)
    b, pg, errs, pushes = mk(p)
    pg.goto(H + '/weather/index.html?sw=off&nodayopen=1'); pg.wait_for_timeout(3000)
    pick_31(pg, label)
    adv(pg, use_sec * 1000)
    n0 = len([x for x in pushes if x['cls'] == '초3-1'])
    if after_first: check(n0 >= 1, f'{label}: 닫기 전 첫 보내기 {n0}번')
    else: check(n0 == 0, f'{label}: 닫기 전에는 아직 0번')
    # 닫기 흉내: 실제 닫기 순서대로 숨김(visibilitychange) → pagehide. (playwright 는 닫힌 뒤의 비콘을 가로채지 못해서, 페이지를 살려 둔 채 사건만 보내요)
    pg.evaluate("()=>{window.__H=true;document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}))}")
    for _ in range(30):
        if len([x for x in pushes if x['cls'] == '초3-1']) > n0: break
        pg.wait_for_timeout(100)
    c31 = [x for x in pushes if x['cls'] == '초3-1']
    beac = bool(c31) and c31[-1].get('_type') == 'ping'
    check(len(c31) == n0 + 1 and c31[-1]['days'][-1]['v'] >= 1, f'{label}: 탭을 닫을 때 마지막 보내기 1번(초3-1, 입장 {c31[-1]["days"][-1]["v"] if c31 else "-"}, 사용 {c31[-1]["days"][-1]["min"] if c31 else "-"}분)')
    check(beac == expect_beacon, f'{label}: 보낸 길 = {"sendBeacon" if beac else "fetch keepalive"}')
    check(not errs, f'{label}: 콘솔 오류 0 {errs[:3]}')
    b.close()

with sync_playwright() as p:
    close_case(p, '1분 쓰고 닫기(첫 보내기 전)', 60, False, False)   # 숨을 때 keepalive 가 먼저 → pagehide 비콘은 겹치지 않음
    close_case(p, '첫 보내기 뒤 2분 30초 더 쓰고 닫기', 4 * 60, True, True)  # 숨을 때는 3분 간격 안 → pagehide 에 sendBeacon
    scenario(p, '일반 브라우저 탭', False, 'web')
    scenario(p, '앱 창 흉내', True, 'app')
    # 둘러보기: 반별 통계는 안 보냄(외부인 방문 1번 = 초6-15 만)
    b, pg, errs, pushes = mk(p)
    pg.goto(H + '/weather/index.html?tour=1&sw=off&nodayopen=1'); pg.wait_for_timeout(3000)
    adv(pg, 20 * 60000)
    other = [x for x in pushes if x['cls'] != '초6-15']
    check(pg.evaluate("JMClassStatsSync.status().skip") == 'tour' and not other, f'둘러보기(?tour=1): 반별 통계 0번(외부인 방문 {len(pushes) - len(other)}번만)')
    check(not errs, f'둘러보기: 콘솔 오류 0 {errs[:3]}')
    b.close()
    # 관리자 통계(가짜 서버): 반 상세에 접속 방식
    b, pg, errs, pushes = mk(p)
    pg.goto(H + '/weather/index.html?mockstats&sw=off&nodayopen=1'); pg.wait_for_timeout(3000)
    pg.evaluate("""()=>{var h=document.createElement('div');h.id='csT';h.style.cssText='position:fixed;inset:0;z-index:99;background:#fff;overflow:auto';document.body.appendChild(h);return JMClassStatsApi.loadMock().then(function(){JMClassStats.mount(h,{pin:JMClassStatsMock.PIN});});}""")
    pg.wait_for_timeout(1500)
    pg.locator('#csT .cs-vbar [data-v=heat]').click(); pg.wait_for_timeout(300)   # 첫 화면은 「날마다」 막대, 표는 단추를 눌러요
    btn = pg.locator('#csT .cs-cb').first
    check(btn.count() > 0, '관리자 통계(가짜 서버) 열림')
    if btn.count():
        btn.click(); pg.wait_for_timeout(600)
        txt = pg.evaluate("document.querySelector('#csT .cs-detail').textContent")
        check('앱 ' in txt and '브라우저 ' in txt, '반 상세 「최근 기록」 칸에 앱·브라우저 기기 수: ' + (txt[txt.find('최근 기록'):txt.find('최근 기록') + 40] if '최근 기록' in txt else txt[:60]))
        csv = pg.evaluate("JMClassStats._csv()") or ''
        check('앱으로 연 기기' in csv.split('\n')[0] and '브라우저로 연 기기' in csv.split('\n')[0], 'CSV 머리에 접속 방식 두 칸')
        pg.screenshot(path=f'{OUT}/admin-detail.png')
    check(not errs, f'관리자 통계: 콘솔 오류 0 {errs[:3]}')
    b.close()

print('실패 %d건' % len(fails) if fails else '모두 통과')
sys.exit(1 if fails else 0)
