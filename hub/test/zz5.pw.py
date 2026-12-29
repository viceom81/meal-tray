# 구조도·연결표 화면 시험(playwright): python3 hub/test/structure.pw.py [출력폴더]
# 시험 모드 ?mock(브라우저 안 가짜 서버, 공개 시험 PIN)로 로그인 → #/structure · #/structure/matrix. 같은 사이트 파일은 저장소에서 내주고 바깥 주소는 막아요.
# 장면: 정상(PC·폰·가로) · 주소로 연결한 학교 3·4·38곳(저절로 늘고 한 화면에 들어오는지) · 섞임(고장·주의) · 학교 100곳×창고 20개 · 자료 없음 · 오프라인 · 연결표
import os, sys, json, mimetypes, time, re, subprocess, tempfile
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/hub-structure-pw'
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
os.makedirs(OUT, exist_ok=True)
H = 'http://hub.test'; PIN = '246810'
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
APPROVED = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "import { protectHashFile } from './tools/hub-health/lib.mjs'; import fs from 'node:fs'; const a = JSON.parse(fs.readFileSync('hub/data/approved.json', 'utf8')); for (const f in a.files) a.files[f] = protectHashFile(f); console.log(JSON.stringify(a))"], cwd=ROOT))  # 승인값은 새 집을 올릴 때 저절로 갱신돼요. 저장소 것은 묵었을 수 있어 지금 파일 값으로 채워요
MODE = {'v': 'normal'}; REQ = []
def rd(u): return open(ROOT + u, 'rb').read()
HOMES = tempfile.mkdtemp(); subprocess.check_call(['node', ROOT + '/tools/lab-home/build.mjs', HOMES], stdout=subprocess.DEVNULL)  # 새 집에만 있는 data/houses.json(시범학교 두 곳)
def fake_schools(N):
    idx = json.loads(rd('/weather/schools/index.json')); tpl = json.loads(rd('/weather/schools/baebong.json')); profs = {}
    for i in range(1, N - 1):
        sid = 's%03d' % i; p = json.loads(json.dumps(tpl))
        p.update({'id': sid, 'name': '가짜%d초등학교' % i, 'short': '가짜%d' % i, 'storagePrefix': 'jm.sch.%s:' % sid, 'msgboxSchool': sid, 'manifest': 'schools/%s/manifest.webmanifest' % sid})
        p['servers'] = dict(p['servers'], msgApiUrl='https://script.google.com/macros/s/AKfycb%sx/exec' % sid, galleryBase='')
        p['packs'] = [u for j, u in enumerate(['alab', 'board'] + ['w%d' % k for k in range(18)]) if (i * 7 + j * 3) % 5 < 2]
        if i == 12: p['level'] = 'zzz'
        if i == 20: p['storagePrefix'] = 'jm.sch.s021:'
        if i == 21: p['storagePrefix'] = 'jm.sch.s021:'
        profs[sid] = p
        idx['schools'].append({'id': sid, 'name': p['name'], 'short': p['short'], 'boardName': '가짜상황판', 'profile': 'weather/schools/%s.json' % sid, 'board': 'weather/?school=' + sid})
    return idx, profs
def serve(route):
    r = route.request
    u = r.url.split('?')[0].split('#')[0].replace(H, '')
    REQ.append((r.method, u)); v = MODE['v']
    if v == 'offline' and (u.startswith('/hub/data/') or u.startswith('/weather/schools/') or u.startswith('/weather/js/') or u in ('/index.html', '/weather/index.html', '/weather/sw.js', '/weather/manifest.webmanifest')):
        route.abort(); return
    if v == 'nosnap' and u == '/hub/data/health.json': route.fulfill(status=404, body='nf'); return
    if v == 'many':
        idx, profs = fake_schools(100)
        if u == '/weather/schools/index.json': route.fulfill(status=200, body=json.dumps(idx), content_type='application/json'); return
        m = re.match(r'^/weather/schools/(s\d{3})\.json$', u)
        if m: route.fulfill(status=200, body=json.dumps(profs[m.group(1)]), content_type='application/json'); return
        m = re.match(r'^/weather/schools/(s\d{3})/manifest\.webmanifest$', u)
        if m:
            if m.group(1) == 's033': route.fulfill(status=404, body='nf'); return
            route.fulfill(status=200, body=json.dumps({'start_url': './?school=' + m.group(1), 'id': './?school=' + m.group(1)}), content_type='application/manifest+json'); return
        if m is None and re.match(r'^/weather/schools/s\d{3}\.json$', u) is None and u.startswith('/weather/schools/s'): route.fulfill(status=404, body='nf'); return
    fp = HOMES + '/data/houses.json' if v == 'links' and u == '/hub/data/houses.json' else ROOT + u
    if u.endswith('/'): fp += 'index.html'
    if u == '/hub/data/houses.json' and not os.path.isfile(fp): route.fulfill(status=200, body='{}', content_type='application/json'); return  # 새 집에만 있는 파일
    if u == '/hub/data/approved.json': route.fulfill(status=200, body=json.dumps(APPROVED), content_type='application/json'); return
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    body = open(fp, 'rb').read(); ct = mimetypes.guess_type(fp)[0] or 'application/octet-stream'
    if fp.endswith('.webmanifest'): ct = 'application/manifest+json'
    if u == '/hub/data/health.json' and v != 'raw':
        h = json.loads(body)
        # 점검 자료는 새 집을 올릴 때마다 새로 만들어요. 저장소의 것은 묵었을 수 있어 정문 해시·창고 판을 지금 값으로 채워요
        h['hashes'] = APPROVED['files']; h['houses'] = [{'id': i, 'siteOk': True, 'siteHttp': 200} for i in ('pilotschool','pilotclass','anyclass','anyschool')]
        h['units'] = [x for x in h['units'] if x['id'] != 'store'] + [{'id': 'store', 'siteOk': True, 'siteHttp': 200}]
        h['store'] = {'now': 'a' * 40, 'next': 'b' * 40, 'prev': 'a' * 40, 'nowAt': '2026-12-24T01:05:00Z', 'nextAt': '2026-12-25T05:33:59Z', 'waiting': 3}
        h['units'] = [x for x in h['units'] if x['id'] != 'board'] + [{'id': 'board', 'repoSizeKB': 180000, 'siteOk': True, 'siteHttp': 200, 'pathBytes': 56000000}]
        for x in h['units']:
            if x['id'] == 'alab': x['siteOk'] = True; x['siteHttp'] = 200   # 수집 환경엔 인터넷이 없어 비어 있던 값(실제 점검에선 채워져요)
        if v == 'mixed':
            for x in h['units']:
                if x['id'] == 'alab': x['siteOk'] = False; x['siteHttp'] = 404
            for f in h['folders']:
                if f['path'] == 'photos': f['bytes'] = 50000000
        if v == 'many':
            for x in h['units']: pass
            for k in range(18):
                h['units'].append({'id': 'w%d' % k, 'repoSizeKB': None, 'siteOk': False if k == 3 else None if k == 4 else True, 'siteHttp': 200, 'pathBytes': None})
        body = json.dumps(h).encode()
    if u == '/hub/data/units.json' and v == 'many':
        d = json.loads(body)
        for k in range(18):
            d['units'].append({'id': 'w%d' % k, 'name': '자료창고%d' % k, 'repo': 'viceom81/w%d' % k, 'site': 'https://viceom81.github.io/w%d/' % k, 'status': 'live', 'paths': [], 'linkedBy': []})
        body = json.dumps(d).encode()
    if v == 'mixed':
        if u == '/weather/js/school.js': body = body + b'\n// changed'
        if u == '/weather/schools/baebong.json':
            p = json.loads(body); p['storagePrefix'] = ''; body = json.dumps(p).encode()
    route.fulfill(status=200, body=body, content_type=ct)
ERR = []
def mk(b, vp, mobile=False):
    ctx = b.new_context(viewport=vp, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile, locale='ko-KR', timezone_id='Asia/Seoul', service_workers='block')
    ctx.route(lambda u: not u.startswith(H), lambda r: r.abort()); ctx.route(lambda u: u.startswith(H), serve); return ctx
def watch(pg, tag, console=True):
    if console: pg.on('console', lambda m: ERR.append(tag + ' console: ' + m.text) if m.type == 'error' and not (tag.startswith('many') and '404' in m.text) else None)  # 100곳 장면의 일부러 없앤 manifest 404 는 제외
    pg.on('pageerror', lambda e: ERR.append(tag + ' pageerror: ' + str(e)))
def wait_js(pg, expr, ms=15000):
    t = time.time() + ms / 1000
    while time.time() < t:
        if pg.evaluate('() => !!(' + expr + ')'): return True
        pg.wait_for_timeout(100)
    raise AssertionError('기다림 실패: ' + expr)
def enter(pg):
    pg.goto(H + '/hub/?mock'); pg.wait_for_selector('#lock:not([hidden])')
    wait_js(pg, "document.getElementById('mockHint') && !document.getElementById('mockHint').hidden && document.getElementById('mockHint').textContent.length > 5")
    pg.fill('#pin', PIN); pg.click('#lockGo'); pg.wait_for_selector('#main:not([hidden])')
def open_st(pg, route='structure'):
    pg.evaluate("(r) => { location.hash = '#/' + r; }", route)
    pg.wait_for_selector('#st-root, .banner', timeout=20000); wait_js(pg, "!document.querySelector('#view .spin')"); pg.wait_for_timeout(500)
def shot(pg, name, full=True):
    pg.evaluate('() => window.scrollTo(0, 0)'); pg.wait_for_timeout(200); pg.screenshot(path=os.path.join(OUT, name), full_page=full)
def no_overflow(pg, tag):
    w = pg.evaluate('() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]'); check(w[0] <= w[1] + 1, tag + ': 가로로 넘치지 않음 ' + str(w))
def sumtxt(pg): return re.sub(r'\s+', ' ', pg.inner_text('#st-sum'))


import urllib.parse
S5 = [('sb107000001','','서울숭인초등학교'),('sb107000002','','서울응암초등학교'),('sb107000003','m=school&','서울정애학교')]
memo = {i: {'memo': 'LAB1 s=B10%s&%sf=%s&p=서울.종로구' % (i[4:], m, n)} for i, m, n in S5}
with sync_playwright() as p:
    b = p.chromium.launch(); MODE['v'] = 'links'
    for name, vp, mob in [('pc', {'width': 1366, 'height': 768}, False), ('phone', {'width': 390, 'height': 844}, True)]:
        ctx = mk(b, vp, mob); pg = ctx.new_page(); enter(pg)
        pg.evaluate("m => { const k = 'jm-hub.mock.db', d = JSON.parse(localStorage.getItem(k)); Object.assign(d.set, m); localStorage.setItem(k, JSON.stringify(d)); }", memo)
        pg.reload(); pg.wait_for_selector('#main:not([hidden])'); pg.wait_for_timeout(1500); shot(pg, name + '-0-home.png')
        open_st(pg); shot(pg, name + '-1-map.png')
        pg.click('#n-unit-board'); pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(OUT, name + '-2-board.png')); pg.click('[data-sact=close]')
        open_st(pg, 'structure/matrix'); shot(pg, name + '-3-matrix.png')
        pg.evaluate("() => { location.hash = '#/health'; }"); pg.wait_for_selector('.kpis2'); pg.wait_for_timeout(500); shot(pg, name + '-4-health.png')
        pg.click('[data-to=unit]'); pg.wait_for_timeout(300); shot(pg, name + '-5-units.png')
        for h in ('new', 'about'):
            pg.evaluate("h => { location.hash = '#/' + h; }", h); pg.wait_for_timeout(500); shot(pg, name + '-6-' + h + '.png')
        ctx.close()
