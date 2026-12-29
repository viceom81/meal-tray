# 공공데이터 점검 화면 시험(playwright): python3 hub/test/datacheck.pw.py [출력폴더]
# 시험 모드 ?mock(브라우저 안 가짜 서버, 공개 시험 PIN)로 로그인 → #/datacheck. 같은 사이트 파일은 저장소에서 내주고 바깥 주소는 막아요.
# 장면: 정상(점검 자료 없음=설정만 · 인터넷 점검 정상) PC·폰·가로 · 잘못 연결 섞임 · 학교 100곳 × 8종류 · 오프라인
import os, sys, json, mimetypes, time, re, subprocess, functools
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/hub-datacheck-pw'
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
KINDS = ['meal', 'timetable', 'calendar', 'news', 'weather', 'dust', 'photo', 'server']
def sig(kind, p):
    j = lambda xs: '|'.join('' if x is None else (str(x) if not isinstance(x, float) or x != int(x) else str(int(x))) for x in xs)
    if kind in ('meal', 'calendar', 'news'): return j([p.get('atpt', ''), p.get('code', '')])
    if kind == 'timetable': return j([p.get('atpt', ''), p.get('code', ''), p.get('level', '')])
    if kind == 'weather': return j([p.get('lat'), p.get('lon'), p.get('address', '')])
    if kind == 'dust': return j([p.get('lat'), p.get('lon')])
    if kind == 'photo': t = p.get('trayPhotos') or {}; return j([t.get('base', ''), t.get('ext', ''), t.get('names', '')])
    return ''
def live_doc(profs, over=None, age_days=0):
    # 인터넷 점검 결과 모음(가짜): 모두 정상, over={(학교,종류): (상태, [(상태, 코드, facts)])}
    now = time.time() - age_days * 86400; at = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(now))
    d = {'v': 1, 'generatedAt': at, 'mode': 'network', 'source': {'repo': 'x', 'sha': 'x'}, 'schools': {}}
    for sid, p in profs.items():
        d['schools'][sid] = {}
        for k in KINDS[:7]:
            st, items = 'ok', []
            if over and (sid, k) in over: st, items = over[(sid, k)][0], [{'state': s, 'code': c, 'facts': f} for s, c, f in over[(sid, k)][1]]
            d['schools'][sid][k] = {'state': st, 'sig': sig(k, p), 'at': at, 'lastOk': at if st == 'ok' else None, 'items': items}
    return d
def fake_schools(N, tpl_id='baebong'):
    idx = json.loads(rd('/weather/schools/index.json')); tpl = json.loads(rd('/weather/schools/baebong.json')); profs = {}
    for i in range(1, N - 1):
        sid = 's%03d' % i; p = json.loads(json.dumps(tpl))
        p.update({'id': sid, 'name': '가짜%d초등학교' % i, 'short': '가짜%d' % i, 'storagePrefix': 'jm.sch.%s:' % sid, 'msgboxSchool': sid, 'manifest': 'schools/%s/manifest.webmanifest' % sid,
                  'code': str(7100000 + i), 'lat': round(33.5 + (i % 40) * 0.1, 4), 'lon': round(126.5 + (i // 40) * 0.7 + (i % 7) * 0.08, 4), 'address': '서울특별시 동대문구 가짜로 %d' % i, 'airStation': '동대문구', 'kma': {'nx': None, 'ny': None}})
        p['servers'] = dict(p['servers'], msgApiUrl='https://script.google.com/macros/s/AKfycb%sx/exec' % sid, galleryBase='')
        p['trayPhotos'] = {'base': 'photos_%s/' % sid, 'ext': '.jpg', 'names': 'data/%s/photo-names.json' % sid}
        profs[sid] = p
        idx['schools'].append({'id': sid, 'name': p['name'], 'short': p['short'], 'boardName': '가짜상황판', 'profile': 'weather/schools/%s.json' % sid, 'board': 'weather/?school=' + sid})
    return idx, profs
@functools.lru_cache(maxsize=None)
def scene(v):  # 요청마다 다시 만들지 않게 한 번만
    idx = json.loads(rd('/weather/schools/index.json')); profs = {s['id']: json.loads(rd('/' + s['profile'])) for s in idx['schools']}
    over = None; age = 0; withlive = False
    if v in ('live', 'mixed'): withlive = True
    if v == 'mixed':
        jm, bb = profs['jeongmun'], profs['baebong']; pristine = json.loads(json.dumps(bb))
        bb['atpt'], bb['code'] = jm['atpt'], jm['code']                         # 정문 학교 코드를 복사한 학교(복사 실수)
        bb['lat'], bb['lon'], bb['airStation'] = jm['lat'], jm['lon'], jm['airStation']   # 정문 위치·측정소 복사
        bb['servers']['statsUrl'] = jm['servers']['statsUrl']                    # 정문 통계 서버를 빌려 씀
        for sid, nm in (('x001', '이름다른'), ('x002', '비어있는'), ('x003', '정상')):
            p = json.loads(json.dumps(pristine)); p.update({'id': sid, 'name': '가짜%s초등학교' % nm, 'short': nm, 'storagePrefix': 'jm.sch.%s:' % sid, 'msgboxSchool': sid, 'manifest': 'schools/%s/manifest.webmanifest' % sid})
            p['atpt'], p['code'], p['lat'], p['lon'] = 'B10', '71000%02d' % int(sid[-1]), 35.1 + int(sid[-1]), 127.1 + int(sid[-1]); p['airStation'] = '동대문구'; p['kma'] = {'nx': None, 'ny': None}
            p['servers'] = dict(p['servers'], msgApiUrl='https://script.google.com/macros/s/AKfycb%sx/exec' % sid); p['trayPhotos'] = {'base': 'photos_%s/' % sid, 'ext': '.jpg', 'names': 'data/%s/names.json' % sid}
            profs[sid] = p; idx['schools'].append({'id': sid, 'name': p['name'], 'short': p['short'], 'boardName': 'x', 'profile': 'weather/schools/%s.json' % sid, 'board': 'weather/?school=' + sid})
        x2 = profs['x002']; x2['code'] = ''; x2['lat'] = None; x2['level'] = 'q'; x2['trayPhotos']['base'] = '../x/'
        over = {('x001', 'meal'): ('bad', [('bad', 'name-differs', {'neisName': '서울정문학교', 'setName': '가짜이름다른초등학교', 'atpt': 'B10', 'code': '7100001'})]),
                ('x001', 'timetable'): ('bad', [('bad', 'level-differs', {'neisKind': '특수학교', 'setKind': '초등학교'})]),
                ('x001', 'weather'): ('bad', [('bad', 'coord-echo', {'lat': 36.1, 'lon': 128.1, 'echoLat': 39.1, 'echoLon': 131.1}), ('bad', 'far-from-address', {'km': 12.3})]),
                ('x001', 'dust'): ('unknown', [('unknown', 'unreachable', {})]), ('x001', 'photo'): ('warn', [('warn', 'photo-missing', {'total': 381, 'missing': 4, 'examples': ['가지구이', '감자탕', '계란국']})]),
                ('x003', 'calendar'): ('warn', [('warn', 'empty', {})]), ('baebong', 'news'): ('unknown', [('unknown', 'limited', {})])}
    if v == 'many':
        idx, profs = fake_schools(100); jm = json.loads(rd('/weather/schools/jeongmun.json')); idx0 = json.loads(rd('/weather/schools/index.json'))
        idx['schools'] = idx0['schools'] + idx['schools'][2:] if len(idx['schools']) > 100 else idx['schools']
        # fake_schools 는 정문·배봉초 뒤에 98곳을 덧붙여요: 색인에서 정문·배봉초 프로필도 함께 쓰이도록 합쳐요
        idx, extra = fake_schools(100); profs = {s['id']: json.loads(rd('/' + s['profile'])) for s in idx['schools'][:2]}; profs.update(extra)
        over = {}
        for i in range(1, 99):
            sid = 's%03d' % i; p = profs[sid]
            if i % 10 == 0: p['code'] = ''                                    # 코드 비어 있음(정문으로 되돌아감) 9곳
            if i % 13 == 0: p['atpt'], p['code'] = 'B10', '7010457'            # 정문 코드 복사
            if i % 17 == 0: p['airStation'] = '관악구'
            if i % 19 == 0: p['kma'] = {'nx': 10, 'ny': 10}
            if i % 23 == 0: p['servers']['msgApiUrl'] = profs['jeongmun']['servers']['msgApiUrl']
            if i % 29 == 0: p['features']['meal'] = False
            if i % 7 == 0: over[(sid, 'weather')] = ('unknown', [('unknown', 'unreachable', {})])
            if i % 11 == 0: over[(sid, 'dust')] = ('warn', [('warn', 'empty', {})])
            if i % 31 == 0: over[(sid, 'timetable')] = ('bad', [('bad', 'level-differs', {'neisKind': '중학교', 'setKind': '초등학교'})])
        withlive = True
    return idx, profs, (live_doc(profs, over, age) if withlive else None)
def serve(route):
    r = route.request
    u = r.url.split('?')[0].split('#')[0].replace(H, '')
    REQ.append((r.method, u)); v = MODE['v']
    if v == 'offline' and (u.startswith('/hub/data/') or u.startswith('/weather/schools/') or u.startswith('/weather/js/') or u in ('/index.html', '/weather/index.html', '/weather/sw.js', '/weather/manifest.webmanifest')):
        route.abort(); return
    if v == 'normal' and u == '/hub/data/datacheck.json': route.fulfill(status=200, body='{"v":1,"schools":{}}', content_type='application/json'); return  # 아직 한 번도 안 돈 빈 틀
    if v in ('mixed', 'many', 'live'):
        idx, profs, dc = scene(v)
        if u == '/weather/schools/index.json': route.fulfill(status=200, body=json.dumps(idx), content_type='application/json'); return
        m = re.match(r'^/weather/schools/([a-z0-9]+)\.json$', u)
        if m and m.group(1) in profs: route.fulfill(status=200, body=json.dumps(profs[m.group(1)]), content_type='application/json'); return
        m = re.match(r'^/weather/schools/([a-z0-9]+)/manifest\.webmanifest$', u)
        if m and m.group(1) not in ('baebong',):
            route.fulfill(status=200, body=json.dumps({'start_url': './?school=' + m.group(1), 'id': './?school=' + m.group(1)}), content_type='application/manifest+json'); return
        if u == '/hub/data/datacheck.json' and dc: route.fulfill(status=200, body=json.dumps(dc), content_type='application/json'); return
        if v != 'live' and u.startswith('/weather/schools/') and u.endswith('.json') and not os.path.isfile(ROOT + u): route.fulfill(status=404, body='nf'); return
    fp = ROOT + u
    if u.endswith('/'): fp += 'index.html'
    if u == '/hub/data/houses.json' and not os.path.isfile(fp): route.fulfill(status=200, body='{}', content_type='application/json'); return  # 새 집에만 있는 파일
    if u == '/hub/data/approved.json': route.fulfill(status=200, body=json.dumps(APPROVED), content_type='application/json'); return
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    body = open(fp, 'rb').read(); ct = mimetypes.guess_type(fp)[0] or 'application/octet-stream'
    if fp.endswith('.webmanifest'): ct = 'application/manifest+json'
    if u == '/hub/data/health.json':
        h = json.loads(body)
        for x in h['units']:
            if x['id'] == 'alab': x['siteOk'] = True; x['siteHttp'] = 200
        body = json.dumps(h).encode()
    route.fulfill(status=200, body=body, content_type=ct)
ERR = []
def mk(b, vp, mobile=False):
    ctx = b.new_context(viewport=vp, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile, locale='ko-KR', timezone_id='Asia/Seoul', service_workers='block')
    ctx.route(lambda u: not u.startswith(H), lambda r: r.abort()); ctx.route(lambda u: u.startswith(H), serve); return ctx
def watch(pg, tag, console=True):
    if console: pg.on('console', lambda m: ERR.append(tag + ' console: ' + m.text) if m.type == 'error' and not ('404' in m.text and tag.startswith(('mixed', 'many'))) else None)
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
def open_dc(pg):
    pg.evaluate("() => { location.hash = '#/datacheck'; }")
    pg.wait_for_selector('#dc-root, .banner', timeout=20000); wait_js(pg, "!document.querySelector('#view .spin')"); pg.wait_for_timeout(500)
def shot(pg, name, full=True):
    pg.evaluate('() => window.scrollTo(0, 0)'); pg.wait_for_timeout(200); pg.screenshot(path=os.path.join(OUT, name), full_page=full)
def no_overflow(pg, tag):
    w = pg.evaluate('() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]'); check(w[0] <= w[1] + 1, tag + ': 화면이 가로로 넘치지 않음 ' + str(w))
def sumtxt(pg): return re.sub(r'\s+', ' ', pg.inner_text('#dc-sum'))
def cell(pg, sid, k): return pg.locator('#dc-row-%s td:nth-child(%d)' % (sid, KINDS.index(k) + 2))
def cls(pg, sid, k): return cell(pg, sid, k).get_attribute('class')

with sync_playwright() as p:
    b = p.chromium.launch()
    # ───── 정상 PC: 점검 자료 없음 = 설정 점검만 ─────
    MODE['v'] = 'normal'
    ctx = mk(b, {'width': 1920, 'height': 1080}); pg = ctx.new_page(); watch(pg, 'pc')
    enter(pg); open_dc(pg)
    t = pg.inner_text('#view')
    check('공공데이터 점검' in t and '읽기 전용' in t, '제목·읽기 전용')
    check('설정 점검만 반영했어요' in pg.inner_text('.banner.warn'), '점검 자료가 없으면 「설정 점검만 반영」 안내')
    check(pg.locator('.dct tbody tr').count() == 2 and pg.locator('.dct thead th.dch').count() == 8, '표 2행(학교) × 8열(종류)')
    check([x for x in pg.locator('.dct thead th.dch b').all_inner_texts()] == ['급식', '시간표', '학사일정', '학교 소식', '날씨', '미세먼지', '급식 사진', '서버'], '열 이름 8가지')
    check(pg.locator('.dct td.st-ok').count() == 16 and pg.locator('.dct td.st-warn').count() == 0, '칸: 정상 16(같은 서버를 쓰는 것은 주의가 아님)')
    check('이상 0' in sumtxt(pg) and '주의 0' in sumtxt(pg) and '학교 2곳' in sumtxt(pg), '요약줄: ' + sumtxt(pg))
    check('st-ok' in cls(pg, 'jeongmun', 'server') and 'st-ok' in cls(pg, 'baebong', 'server'), '두 학교의 서버 칸 정상')
    cell(pg, 'baebong', 'server').locator('button').click(); pg.wait_for_timeout(200)
    pn = pg.inner_text('#dc-panel'); check('같은 서버' in pn and '섞이지 않아요' in pn and '어떻게 하면' in pn and '점검한 때' in pn and 'script.google.com' not in pn, '서버 칸 설명: 같은 서버(참고) · 점검한 때 · 주소 전체는 안 보임')
    cell(pg, 'baebong', 'meal').locator('button').click(); pg.wait_for_timeout(200)
    pn = pg.inner_text('#dc-panel'); check('문제 없어요' in pn and '아직 점검 전' in pn and '정문 비상 기본값' in pn, '정상 칸 설명: 문제 없음 · 실제 연결은 점검 전 · 참고 안내')
    cell(pg, 'baebong', 'meal').locator('button').click(); pg.wait_for_timeout(100)
    check(not [r for r in REQ if r[0] != 'GET'] and all(r[1].startswith('/') for r in REQ), '읽기만: GET 이외 요청 없음')
    check(pg.locator('a[data-nav=health].on').count() >= 1 and pg.locator('.vsw a').count() == 4 and pg.locator('.vsw a.on').inner_text() == '공공데이터', '메뉴 「종합 점검」 켜짐 · 보기 전환에 「공공데이터」')
    check(pg.locator('details.dcwhat').count() == 1, '종류별 점검 항목표(접힘)'); pg.locator('details.dcwhat summary').click(); pg.wait_for_timeout(100)
    check(pg.locator('.dcwt tbody tr').count() == 8, '점검 항목표 8줄')
    shot(pg, 'pc-1-normal-nodata.png')
    pg.click('.vsw a:has-text("목록")'); pg.wait_for_selector('#hs-sch'); check('종합 점검' in pg.inner_text('#view .page-head'), '보기 전환: 목록으로')
    pg.click('.vsw a:has-text("공공데이터")'); pg.wait_for_selector('#dc-root'); check('공공데이터 점검' in pg.inner_text('#view .page-head'), '보기 전환: 공공데이터로')
    ctx.close()
    # ───── 인터넷 점검까지 정상 ─────
    MODE['v'] = 'live'
    ctx = mk(b, {'width': 1920, 'height': 1080}); pg = ctx.new_page(); watch(pg, 'live')
    enter(pg); open_dc(pg)
    check(pg.locator('.banner').count() == 0 and '실제 연결 점검 ' in pg.inner_text('.hmeta') and '(오늘)' in pg.inner_text('.hmeta'), '점검 자료가 있으면 안내 띠 없음 · 점검 날짜 표시')
    check(pg.locator('.dct td.st-ok').count() == 16 and pg.locator('.dct td.st-warn').count() == 0, '인터넷 점검까지 정상: 정상 16')
    cell(pg, 'baebong', 'meal').locator('button').click(); pg.wait_for_timeout(200)
    pn = pg.inner_text('#dc-panel'); check('실제 연결도 이 학교 것으로 맞아요' in pn and '실제 연결 점검: ' in pn, '정상 칸 설명: 실제 연결도 맞음 · 점검 시각')
    shot(pg, 'pc-2-live-ok.png'); ctx.close()
    # ───── 정상 폰·가로 ─────
    for name, vp, mob in [('m', {'width': 390, 'height': 844}, True), ('l', {'width': 844, 'height': 390}, True)]:
        MODE['v'] = 'live'
        ctx = mk(b, vp, mob); pg = ctx.new_page(); watch(pg, name)
        enter(pg); open_dc(pg); no_overflow(pg, name + ' 정상')
        check(pg.locator('.tabs a[data-nav=health].on').is_visible(), name + ': 점검 탭 켜짐')
        shot(pg, name + '-1-ok-full.png')
        cell(pg, 'baebong', 'server').locator('button').click(); pg.wait_for_timeout(300)
        vis = pg.evaluate("() => { const e = document.getElementById('dc-panel'); const r = e.getBoundingClientRect(); return [getComputedStyle(e).display, r.top >= 0, r.bottom <= innerHeight + 1, Math.round(r.height)]; }")
        check(vis[0] != 'none' and vis[1] and vis[2], name + ': 설명 칸이 화면 안에 보임 ' + str(vis))
        pg.screenshot(path=os.path.join(OUT, name + '-2-panel.png'))
        sw = pg.evaluate("() => { const s = document.getElementById('dcs'); return [s.scrollWidth, s.clientWidth] }"); check(sw[0] >= sw[1], name + ': 표는 안에서 가로로 밀어 볼 수 있음 ' + str(sw))
        pg.click('[data-dact=close]'); pg.wait_for_timeout(100)
        ctx.close()
    # ───── 잘못 연결 섞임 ─────
    MODE['v'] = 'mixed'
    ctx = mk(b, {'width': 1920, 'height': 1080}); pg = ctx.new_page(); watch(pg, 'mixed')
    enter(pg); open_dc(pg)
    s = sumtxt(pg); m_ = re.search(r'이상 (\d+) · 주의 (\d+) · 정상 (\d+)', s)
    check(m_ and int(m_.group(1)) == 4 and int(m_.group(3)) == 0, '요약줄: 정문·배봉초·가짜 둘 이상, 정상 학교는 0: ' + s)
    check(pg.locator('.dct tbody tr').count() == 5, '표 5행(학교 5곳)')
    rows = pg.locator('.dct tbody tr').evaluate_all("els => els.map(e => e.getAttribute('data-sid') + ':' + e.className)"); print('   행 순서:', rows)
    check(rows[-1].startswith('x003') and 'st-warn' in rows[-1], '이상 학교가 위, 주의(x003)가 맨 아래')
    check(all('st-bad' in cls(pg, 'baebong', k) for k in ['meal', 'timetable', 'calendar', 'news', 'weather', 'dust', 'server']), '배봉초: 정문 코드·위치·측정소·서버 복사 → 일곱 칸 이상')
    check('st-ok' in cls(pg, 'baebong', 'photo'), '배봉초 사진 폴더는 정상(칸마다 따로)')
    check(all('st-bad' in cls(pg, 'jeongmun', k) for k in ['meal', 'weather']), '정문 쪽에도 같이 이상 표시(어느 쪽이 복사인지 둘 다 보임)')
    check('같음' in cell(pg, 'baebong', 'meal').inner_text() and '정문' in cell(pg, 'baebong', 'meal').inner_text(), '칸 안 짧은 이유: ' + cell(pg, 'baebong', 'meal').inner_text().replace('\n', ' '))
    cell(pg, 'baebong', 'meal').locator('button').click(); pg.wait_for_timeout(200)
    pn = pg.inner_text('#dc-panel'); check('정문과 같아요' in pn and '정문 급식이 나올 수 있어요' in pn and '7010457' in pn and '어떻게 잘못 연결됐나요' in pn, '배봉초 급식 설명: ' + pn.replace('\n', ' ')[:160])
    cell(pg, 'baebong', 'dust').locator('button').click(); pg.wait_for_timeout(200)
    pn = pg.inner_text('#dc-panel'); check('정문과 같아요' in pn and '정문의 「관악구」 그대로' in pn, '배봉초 미세먼지: 위치·측정소 두 가지 이유')
    cell(pg, 'baebong', 'server').locator('button').click(); pg.wait_for_timeout(200)
    pn = pg.inner_text('#dc-panel'); check('반별 통계 서버' in pn and '같이 쓰고 있어요' in pn, '배봉초 서버: 정문 통계 서버를 빌려 씀')
    cell(pg, 'baebong', 'news').locator('button').click(); pg.wait_for_timeout(200)
    pn = pg.inner_text('#dc-panel'); check('정문 소식이 나올 수 있어요' in pn and '요청이 많다며' in pn and '실제 연결 점검' in pn, '배봉초 소식: 설정 이상 + 인터넷 점검은 확인 못 함이 함께 보임(두 층)')
    # 가짜 학교 x001: 인터넷 점검 이유
    cell(pg, 'x001', 'meal').locator('button').click(); pg.wait_for_timeout(200)
    pn = pg.inner_text('#dc-panel'); check('「서울정문학교」인데' in pn and '「가짜이름다른초등학교」' in pn and pg.locator('#dc-panel .dcw:has-text("실제 연결 점검")').count() >= 1, 'x001 급식: 나이스 이름이 설정 이름과 다름')
    cell(pg, 'x001', 'weather').locator('button').click(); pg.wait_for_timeout(200)
    pn = pg.inner_text('#dc-panel'); check('다른 위치(39.1, 131.1)' in pn and '약 12.3km' in pn, 'x001 날씨: 좌표 안 맞음 + 주소와 멀어요')
    cell(pg, 'x001', 'timetable').locator('button').click(); pg.wait_for_timeout(200)
    check('「특수학교」로 되어 있는데' in pg.inner_text('#dc-panel'), 'x001 시간표: 학교급 다름')
    cell(pg, 'x001', 'dust').locator('button').click(); pg.wait_for_timeout(200)
    pn = pg.inner_text('#dc-panel'); check('st-unknown' in cls(pg, 'x001', 'dust') and '고장이라는 뜻은 아니에요' in pn, 'x001 미세먼지: 확인 못 함(고장으로 단정 안 함)')
    cell(pg, 'x001', 'photo').locator('button').click(); pg.wait_for_timeout(200)
    check('381개 중 4개' in pg.inner_text('#dc-panel') and 'st-warn' in cls(pg, 'x001', 'photo'), 'x001 사진: 일부 없음 = 주의')
    # 가짜 학교 x002: 비어 있음
    cell(pg, 'x002', 'meal').locator('button').click(); pg.wait_for_timeout(200)
    pn = pg.inner_text('#dc-panel'); check('학교 코드가 비어 있어요' in pn and '정문 급식이 나와요' in pn and '정문 값으로 되돌아가는 길(지금 열려 있어요)' in pn, 'x002 급식: 비어 있음 → 정문 값으로 되돌아감')
    check('정문 값으로 되돌아갈 길' in pg.locator('#dc-row-x002 th.dcr').inner_text(), 'x002 학교 이름 칸에 「정문 값으로 되돌아갈 길」 표시')
    cell(pg, 'x002', 'photo').locator('button').click(); pg.wait_for_timeout(200); check('저장소 밖' in pg.inner_text('#dc-panel'), 'x002 사진 폴더: 저장소 밖을 가리킴')
    # 문제 칸으로 · 필터 · 종류 · 검색
    pg.click('[data-dact=next]'); pg.wait_for_timeout(600)
    check(pg.locator('#dc-main .sel').count() >= 1 and '어떻게 하면' in pg.inner_text('#dc-panel'), '「문제 칸으로」 → 그 칸 선택 + 설명')
    pg.click('.stf [data-f=bad]'); pg.wait_for_timeout(200)
    check(pg.locator('.dct tbody tr').count() == 4, '이상만 보기: 4행')
    pg.click('.stf [data-f=all]'); pg.select_option('#dc-kind', 'weather'); pg.wait_for_timeout(200)
    check(pg.locator('.dct thead th.dch.on').count() == 1, '종류: 날씨 열 강조')
    pg.select_option('#dc-kind', 'all'); pg.fill('#dc-q', '비어있는'); pg.wait_for_timeout(200)
    check(pg.locator('.dct tbody tr').count() == 1 and pg.evaluate("() => document.activeElement.id") == 'dc-q', '검색 「비어있는」 → 1행, 입력칸 포커스 유지')
    pg.fill('#dc-q', '없는학교'); pg.wait_for_timeout(200); check('찾는 학교가 없어요' in pg.inner_text('#dc-main'), '없는 이름 안내')
    pg.fill('#dc-q', ''); pg.wait_for_timeout(200)
    pg.locator('.dch button[data-kind=weather]').click(); pg.wait_for_timeout(200); check(pg.locator('#dc-kind').input_value() == 'weather', '열 이름을 누르면 그 종류만 보기')
    pg.locator('.dch button[data-kind=weather]').click(); pg.wait_for_timeout(200)
    pg.screenshot(path=os.path.join(OUT, 'pc-3-mixed-top.png')); shot(pg, 'pc-3-mixed-full.png')
    cell(pg, 'x001', 'weather').locator('button').click(); pg.wait_for_timeout(200); pg.screenshot(path=os.path.join(OUT, 'pc-3b-mixed-panel.png'))
    ctx.close()
    ctx = mk(b, {'width': 390, 'height': 844}, True); pg = ctx.new_page(); watch(pg, 'mixed-m')
    enter(pg); open_dc(pg); no_overflow(pg, '섞임 폰'); shot(pg, 'm-3-mixed-full.png')
    cell(pg, 'x001', 'weather').locator('button').click(); pg.wait_for_timeout(300)
    vis = pg.evaluate("() => { const e = document.getElementById('dc-panel'); const r = e.getBoundingClientRect(); return [r.top >= 0, r.bottom <= innerHeight + 1, Math.round(r.height)]; }"); check(vis[0] and vis[1], '폰: 이상 설명 칸이 화면 안에 보임 ' + str(vis))
    pg.screenshot(path=os.path.join(OUT, 'm-3b-mixed-panel.png')); ctx.close()
    # ───── 학교 100곳 × 8종류 ─────
    MODE['v'] = 'many'
    ctx = mk(b, {'width': 1920, 'height': 1080}); pg = ctx.new_page(); watch(pg, 'many')
    enter(pg); t0 = time.time(); open_dc(pg)
    check(time.time() - t0 < 20, '100개 학교 화면 준비 %.1f초' % (time.time() - t0))
    s = sumtxt(pg); print('   요약:', s); m_ = re.search(r'이상 (\d+) · 주의 (\d+) · 정상 (\d+)', s)
    check(m_ and '학교 100곳' in s, '요약줄 학교 100곳: ' + s)
    nrows, nchips = pg.locator('.dct tbody tr').count(), pg.locator('.dc-chips .ch').count()
    check(nrows + nchips == 100 and nchips >= 30 and nrows >= 20, '문제 학교는 표 줄(%d), 정상은 칩(%d)으로 접힘 — 합 100' % (nrows, nchips))
    check('st-bad' in pg.locator('.dct tbody tr').first.get_attribute('class'), '맨 위 줄은 이상 학교')
    check(pg.locator('.dct tbody tr').first.locator('td').count() == 8, '학교마다 8칸')
    box = pg.evaluate("() => { const l = [...document.querySelectorAll('.dc-chips .ch')]; const r = l.map(e => e.getBoundingClientRect()); return [Math.max(...r.map(x => x.bottom)) - Math.min(...r.map(x => x.top)), l.length]; }"); print('   칩 영역 높이:', box)
    check(box[0] < 900, '정상 칩이 한 화면 안에 들어옴(높이 %d)' % box[0])
    pg.screenshot(path=os.path.join(OUT, 'pc-4-many-top.png'))
    pg.click('.stf [data-f=ok]'); pg.wait_for_timeout(400); check(pg.locator('.dct tbody tr').count() == nchips, '정상 필터: 접었던 정상 학교가 표 줄로 펼쳐짐(%d)' % pg.locator('.dct tbody tr').count())
    pg.click('.stf [data-f=all]'); pg.wait_for_timeout(300)
    pg.click('[data-dact=expand]'); pg.wait_for_timeout(500); check(pg.locator('.dct tbody tr').count() == 100, '「정상도 모두 펼치기」 → 100줄'); shot(pg, 'pc-4-many-full.png')
    pg.click('[data-dact=expand]'); pg.wait_for_timeout(300)
    pg.fill('#dc-q', '가짜7'); pg.wait_for_timeout(300); n_ = pg.locator('.dct tbody tr').count() + pg.locator('.dc-chips .ch').count(); check(n_ == 11, '검색 「가짜7」 → 11곳: %d' % n_)
    pg.fill('#dc-q', ''); pg.wait_for_timeout(200)
    pg.select_option('#dc-kind', 'meal'); pg.click('.stf [data-f=bad]'); pg.wait_for_timeout(300); nb = pg.locator('.dct tbody tr').count(); check(nb >= 10 and all('st-bad' in pg.locator('.dct tbody tr td:nth-child(2)').nth(i).get_attribute('class') for i in range(min(nb, 6))), '종류 급식 + 이상 → 급식이 이상인 학교만(%d곳)' % nb)
    pg.click('.stf [data-f=all]'); pg.select_option('#dc-kind', 'all'); pg.wait_for_timeout(200)
    pg.click('[data-dact=expand]'); pg.wait_for_timeout(500); check(pg.locator('.dct td.st-off').count() == 3 and pg.locator('#dc-row-s029 td.st-off').count() == 1, '급식을 끈 학교 3곳은 급식 칸이 「쓰지 않음」(세지 않아요)')
    ctx.close()
    ctx = mk(b, {'width': 390, 'height': 844}, True); pg = ctx.new_page(); watch(pg, 'many-m')
    enter(pg); open_dc(pg); no_overflow(pg, '100곳 폰'); shot(pg, 'm-4-many-full.png'); pg.screenshot(path=os.path.join(OUT, 'm-4-many-top.png')); ctx.close()
    # ───── 오프라인 ─────
    MODE['v'] = 'offline'
    ctx = mk(b, {'width': 1920, 'height': 1080}); pg = ctx.new_page(); watch(pg, 'offline', console=False)
    enter(pg); open_dc(pg); t = pg.inner_text('#view')
    check('하나도 못 읽었어요' in t, '오프라인: 안내 띠')
    check(pg.locator('#dc-root').count() == 1 and 'st-bad' not in ' '.join(pg.locator('.dct td').evaluate_all("els => els.map(e => e.className)")) if pg.locator('.dct').count() else pg.locator('#dc-root').count() == 1, '오프라인: 화면이 살아 있고 고장으로 안 셈')
    shot(pg, 'pc-5-offline-full.png')
    MODE['v'] = 'normal'; pg.click('.page-head [data-dact=reload]'); wait_js(pg, "document.querySelector('#dc-row-baebong')", 20000)
    check('하나도 못 읽었어요' not in pg.inner_text('#view'), '다시 확인 → 회복')
    ctx.close()
    b.close()
check(not ERR, '콘솔 오류·페이지 오류 0 ' + (str(ERR[:3]) if ERR else ''))
print('\n캡처:', OUT); print('실패 %d' % len(fails)); sys.exit(1 if fails else 0)
