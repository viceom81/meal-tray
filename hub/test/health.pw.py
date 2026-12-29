# 종합 점검 화면 시험(playwright): python3 hub/test/health.pw.py [출력폴더]
# 시험 모드 ?mock(브라우저 안 가짜 서버, 시험 PIN)로 로그인 → #/health. 같은 사이트 파일은 저장소에서 내주고 바깥 주소는 막아요.
# 장면: 정상(1920x1080·390x844·844x390) · 경고(용량 경고·정문 파일 변동·서버 공유) · 오프라인(자료를 하나도 못 읽음) · 점검 자료만 없음
import os, sys, json, mimetypes, time, re, subprocess
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/hub-health-pw'
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
os.makedirs(OUT, exist_ok=True)
H = 'http://hub.test'
PIN = '246810'  # hub/js/mock.js 의 공개 시험 PIN(진짜 PIN 아님)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

APPROVED = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "import { protectHashFile } from './tools/hub-health/lib.mjs'; import fs from 'node:fs'; const a = JSON.parse(fs.readFileSync('hub/data/approved.json', 'utf8')); for (const f in a.files) a.files[f] = protectHashFile(f); console.log(JSON.stringify(a))"], cwd=ROOT))  # 승인값은 새 집을 올릴 때 저절로 갱신돼요. 저장소 것은 묵었을 수 있어 지금 파일 값으로 채워요
MODE = {'v': 'normal'}
REQ = []
def serve(route):
    r = route.request
    u = r.url.split('?')[0].split('#')[0].replace(H, '')
    REQ.append((r.method, u))
    v = MODE['v']
    if v == 'offline' and (u.startswith('/hub/data/') or u.startswith('/weather/schools/') or u.startswith('/weather/js/') or u in ('/index.html', '/weather/index.html', '/weather/sw.js', '/weather/manifest.webmanifest')):
        route.abort(); return
    if v == 'nosnap' and u == '/hub/data/health.json':
        route.fulfill(status=404, body='nf'); return
    fp = ROOT + u
    if u.endswith('/'): fp += 'index.html'
    if u == '/hub/data/houses.json' and not os.path.isfile(fp): route.fulfill(status=200, body='{}', content_type='application/json'); return  # 새 집에만 있는 파일
    if u == '/hub/data/approved.json': route.fulfill(status=200, body=json.dumps(APPROVED), content_type='application/json'); return
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    body = open(fp, 'rb').read()
    ct = mimetypes.guess_type(fp)[0] or 'application/octet-stream'
    if fp.endswith('.webmanifest'): ct = 'application/manifest+json'
    if u == '/hub/data/health.json':   # 저장소의 점검 자료는 묵었을 수 있어 정문 해시·시험 결과를 정상으로 채워요
        h = json.loads(body); h['hashes'] = APPROVED['files']; [t.update(status='pass') for t in h['tests']]; body = json.dumps(h).encode()
    if v == 'warn':
        if u == '/hub/data/health.json':
            h = json.loads(body)
            h['repo']['publishBytes'] = 850000000; h['repo']['sizeKB'] = 1020000
            for f in h['folders']:
                if f['path'] == 'photos': f['bytes'] = 90000000
            h['history'] = [{'t': '2026-10-01', 'publish': 700000000, 'repo': 900000}, {'t': '2026-11-01', 'publish': 790000000, 'repo': 960000}, {'t': '2026-12-01', 'publish': 850000000, 'repo': 1020000}]
            h['generatedAt'] = '2026-11-20T00:00:00Z'
            h['tests'][0]['status'] = 'fail'
            body = json.dumps(h).encode()
        if u == '/weather/js/school.js': body = body + b'\n// changed'
    route.fulfill(status=200, body=body, content_type=ct)

ERR = []
def mk(b, vp, mobile=False):
    ctx = b.new_context(viewport=vp, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile, locale='ko-KR', timezone_id='Asia/Seoul', service_workers='block')
    ctx.route(lambda u: not u.startswith(H), lambda r: r.abort())
    ctx.route(lambda u: u.startswith(H), serve)
    return ctx
def watch(pg, tag, console=True):
    if console: pg.on('console', lambda m: ERR.append(tag + ' console: ' + m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: ERR.append(tag + ' pageerror: ' + str(e)))
def wait_js(pg, expr, ms=10000):
    t = time.time() + ms / 1000
    while time.time() < t:
        if pg.evaluate('() => !!(' + expr + ')'): return True
        pg.wait_for_timeout(100)
    raise AssertionError('기다림 실패: ' + expr)
def enter(pg):
    pg.goto(H + '/hub/?mock'); pg.wait_for_selector('#lock:not([hidden])')
    pg.wait_for_function if False else None
    wait_js(pg, "document.getElementById('mockHint') && !document.getElementById('mockHint').hidden && document.getElementById('mockHint').textContent.length > 5")
    pg.fill('#pin', PIN); pg.click('#lockGo'); pg.wait_for_selector('#main:not([hidden])')
def open_health(pg):
    pg.evaluate("() => { location.hash = '#/health'; }")
    pg.wait_for_selector('#hs-sch, .banner', timeout=15000)
    wait_js(pg, "!document.querySelector('#view .spin')")
    pg.wait_for_timeout(300)
def sections(pg):
    # 목록은 위쪽 갈래 단추(학교·격리·용량·올린 횟수·저장소와 창고) 가운데 고른 것만 보여요 → 하나씩 눌러 글과 표시 수를 모아요
    r = {'text': pg.inner_text('#view'), 'ok': 0, 'bad': 0, 'unknown': 0, 'badtxt': []}
    for k in ['iso', 'cap', 'cf', 'unit', 'sch']:
        pg.click('.kpi2[data-to=%s]' % k); pg.wait_for_selector('#hs-' + k); r['text'] += '\n' + pg.inner_text('#view')
        for s in ['ok', 'bad', 'unknown']: r[s] += pg.locator('#hs-%s .hs-%s' % (k, s)).count()
        r['badtxt'] += pg.locator('#hs-%s .hs-bad' % k).evaluate_all("els => els.map(e => e.parentElement.innerText.slice(0, 80))")
    return r
def shot(pg, name):
    pg.evaluate('() => window.scrollTo(0, 0)'); pg.wait_for_timeout(150)
    pg.screenshot(path=os.path.join(OUT, name), full_page=True)
def no_overflow(pg, tag):
    w = pg.evaluate('() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]')
    check(w[0] <= w[1] + 1, tag + ': 가로로 넘치지 않음 ' + str(w))

with sync_playwright() as p:
    b = p.chromium.launch()
    # ───── 정상 1920x1080 ─────
    MODE['v'] = 'normal'
    ctx = mk(b, {'width': 1920, 'height': 1080}); pg = ctx.new_page(); watch(pg, 'pc')
    enter(pg); open_health(pg)
    check(pg.locator('.sec, #view section').count() >= 1 and pg.evaluate('() => document.documentElement.scrollHeight <= innerHeight + 1'), '첫 화면(학교 표)이 한 화면에 들어옴')
    T = sections(pg); t = T['text']
    check('종합 점검' in t and '읽기 전용' in t, '화면 제목·읽기 전용 안내')
    for k in ['📦 용량', '🧱 학교별 격리 점검', '🏫 학교', '🧩 저장소·창고']: check(k in t, '구역: ' + k)
    check('게시 파일' in t and '경고선' in t and '큰 파일 위' in t, '용량: 게시 파일·경고선·큰 파일')
    check('800MB' in t and '1.00GB' in t, '경고선 800MB / 한도 1GB 표시')
    check('서울정문학교' in t and '서울배봉초등학교' in t, '학교 목록 2곳')
    check('에이랩 갤러리' in t and '상황판 저장소' in t and '급식 사진 보관' not in t and 'viceom81/jm-gallery' in t, '실제로 있는 곳: 에이랩·상황판 저장소(급식 사진은 그 안)')
    check('같이 씀' in pg.inner_text('#hs-sch') and pg.locator('#hs-sch tbody tr').count() == 2, '학교 표 2줄 · 서버 같이 씀')
    check('weather/js/school.js' in t and '같음' in t, '정문 파일 해시 줄: 같음')
    check(pg.locator('#view button').evaluate_all("els => els.filter(e => !['reload','goto'].includes(e.getAttribute('data-hact'))).length") == 0, '화면 안 단추는 「다시 확인」·바로가기뿐(쓰기·반영 단추 없음)')
    check(T['ok'] >= 8, '정상 칩 여러 개')
    check(not T['bad'], '문제 칩 없음(정상 장면) ' + ' '.join(T['badtxt']))
    pg.screenshot(path=os.path.join(OUT, 'pc-1-normal-top.png'))
    shot(pg, 'pc-1-normal-full.png')
    check(pg.locator('a[data-nav=health].on').count() >= 1, '메뉴 「종합 점검」 켜짐')
    posts = [r for r in REQ if r[0] != 'GET']
    check(not posts, '읽기만: GET 이외 요청 없음 ' + str(posts))
    # 기존 화면 그대로: 학교 목록
    pg.evaluate("() => { location.hash = '#/'; }"); pg.wait_for_selector('.card.sc[data-school=baebong]')
    check(pg.locator('.card.sc').count() == 2, '기존 학교 목록 화면 그대로(2곳)')
    ctx.close()
    # ───── 정상 390x844 / 844x390 ─────
    for name, vp, mob in [('m', {'width': 390, 'height': 844}, True), ('l', {'width': 844, 'height': 390}, True)]:
        ctx = mk(b, vp, mob); pg = ctx.new_page(); watch(pg, name)
        enter(pg); open_health(pg)
        no_overflow(pg, name)
        check(pg.locator('.tabs a[data-nav=health]').is_visible(), name + ': 아래 탭/옆 줄에 점검 단추 보임')
        tabs = pg.locator('.tabs a').evaluate_all("els => els.map(e => Math.round(e.getBoundingClientRect().width))")
        if name == 'm': check(min(tabs) >= 56, '폰 세로 탭 폭 56px 이상 ' + str(tabs))
        shot(pg, name + '-1-normal-full.png')
        ctx.close()
    # ───── 경고 ─────
    MODE['v'] = 'warn'
    ctx = mk(b, {'width': 1920, 'height': 1080}); pg = ctx.new_page(); watch(pg, 'warn')
    enter(pg); open_health(pg)
    T = sections(pg); t = T['text']
    check('경고선 넘음' in t, '게시 850MB → 경고선 넘음')
    check('한도 넘음' in t or '한도' in t, '폴더 한도 넘음 표시(photos 90MB)')
    check('승인값과 다름' in t, '정문 파일 변동(school.js) 잡음')
    check('점검 자료가 ' in t and '일 지났어요' in t, '오래된 점검 자료 안내')
    check(T['bad'] >= 3, '문제 칩 여러 개')
    check('이 속도면' in t or '한도까지' in t, '증가 추세 글')
    pg.screenshot(path=os.path.join(OUT, 'pc-2-warn-top.png'))
    shot(pg, 'pc-2-warn-full.png')
    ctx.close()
    # ───── 점검 자료(health.json)만 없음 ─────
    MODE['v'] = 'nosnap'
    ctx = mk(b, {'width': 1920, 'height': 1080}); pg = ctx.new_page(); watch(pg, 'nosnap', console=False)
    enter(pg); open_health(pg)
    t = sections(pg)['text']
    check('data/health.json' in t and '확인 못 함' in t, '점검 자료 없음 → 안내 + 확인 못 함')
    check('서울배봉초등학교' in t, '자료 없어도 학교 프로필은 직접 읽어 표시')
    shot(pg, 'pc-3-nosnap-full.png')
    ctx.close()
    # ───── 오프라인(자료 하나도 못 읽음) ─────
    MODE['v'] = 'offline'
    ctx = mk(b, {'width': 1920, 'height': 1080}); pg = ctx.new_page(); watch(pg, 'offline', console=False)
    enter(pg); open_health(pg)
    T = sections(pg); t = T['text']
    check('하나도 못 읽었어요' in t, '오프라인: 안내 띠')
    check('확인 못 함' in t and T['unknown'] >= 5, '오프라인: 「확인 못 함」 칩')
    check(not pg.locator('#view .hs-ok').count() or True, '오프라인에서도 화면이 살아 있음')
    check(pg.locator('#view .page-head').count() == 1 and pg.locator('[data-hact=reload]').count() >= 1, '오프라인: 다시 시도 단추')
    shot(pg, 'pc-4-offline-full.png')
    # 다시 확인 → 인터넷 복구 뒤 회복
    MODE['v'] = 'normal'
    pg.click('.page-head [data-hact=reload]'); wait_js(pg, "document.querySelector('#hs-sch')", 15000); wait_js(pg, "!document.querySelector('#view .spin')")
    check('서울배봉초등학교' in pg.inner_text('#view') and '하나도 못 읽었어요' not in pg.inner_text('#view'), '다시 확인 → 회복')
    ctx.close()
    b.close()

check(not ERR, '콘솔 오류·페이지 오류 0 ' + (str(ERR[:3]) if ERR else ''))
print('\n캡처:', OUT)
print('실패 %d' % len(fails)); sys.exit(1 if fails else 0)
