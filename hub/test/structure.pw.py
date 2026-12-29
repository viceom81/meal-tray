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
        h['hashes'] = APPROVED['files']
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

with sync_playwright() as p:
    b = p.chromium.launch()
    # ───── 정상 PC ─────
    MODE['v'] = 'normal'
    ctx = mk(b, {'width': 1920, 'height': 1080}); pg = ctx.new_page(); watch(pg, 'pc')
    enter(pg); open_st(pg)
    t = pg.inner_text('#view')
    check('구조도' in t and '읽기 전용' in t, '제목·읽기 전용')
    check('정문' in t and '배봉초' in t and '에이랩 갤러리' in t and '상황판 저장소' in t and '급식 사진 보관' not in t and '준비 중' not in t and '공동 창고' in t and '새 기능 보내기' in t, '학교 2 · 실제로 있는 곳 3 · 새 기능 보내기 칸(계획 칸 없음)')
    check('고장 0' in sumtxt(pg) and '주의 0' in sumtxt(pg) and '정상' in sumtxt(pg), '요약줄: ' + sumtxt(pg))
    check('겹치는 설정이 없어요' in t and '한 페이지를 같이 써요' in t, '겹치는 설정 없음 · 정문·배봉초가 한 페이지를 같이 쓴다는 안내')
    check(pg.locator('#st-lines path.ln-ok').count() == 3 and pg.locator('#st-lines path.ln').count() == 3, '연결선: 갈래마다 하나 — 에이랩·상황판 저장소 → 깃허브 페이지 → 서버 = 3')
    check(pg.locator('#st-lines path.ln-bad').count() == 0, '고장 선 없음(정상 장면)')
    check('2곳이 같이 써요' in t and '시범에 아직 안 보낸 변경이 3번' in t, '같이 쓰는 서버 · 새 기능 보내기(판 날짜·남은 변경)')
    check(pg.locator('.nd.sv.st-ok').count() == 1 and pg.locator('.nd.send.st-ok').count() == 1, '서버 칸 정상 · 새 기능 보내기 칸 정상')
    check(not [r for r in REQ if r[0] != 'GET'], '읽기만: GET 이외 요청 없음')
    pg.click('#n-school-jeongmun'); pg.wait_for_timeout(200)
    check(pg.locator('#st-lines path.ln.strong').count() == 3, '학교를 누르면 그 학교가 쓰는 창고·서버로 굵은 선 3개')
    pg.click('#st-panel [data-k="school:jeongmun:link:board"]'); pg.wait_for_timeout(200)
    pn = pg.inner_text('#st-panel'); check('무슨 뜻' in pn and '지금 무엇이' in pn and '어떻게 하면' in pn and '알아내지 못했' not in pn, '칸 누르면 설명 3칸(정문×상황판 저장소=연결됨)')
    pg.click('#n-server-srv0'); pg.wait_for_timeout(200)
    check('같은 서버' in pg.inner_text('#st-panel') and pg.locator('#n-school-baebong.rel').count() == 1, '서버 누르면 쓰는 학교 강조 + 설명')
    pg.click('#n-unit-alab'); pg.wait_for_timeout(200)
    check(pg.locator('#n-school-jeongmun.rel').count() == 1 and pg.locator('#n-school-baebong.rel').count() == 1, '창고 누르면 연결한 학교 강조')
    pg.click('[data-sact=close]'); pg.wait_for_timeout(100)
    pg.screenshot(path=os.path.join(OUT, 'pc-1-normal-top.png')); shot(pg, 'pc-1-normal-full.png')
    check(pg.locator('a[data-nav=health].on').count() >= 1, '메뉴 「종합 점검」 켜짐(구조도도 그 아래)')
    # 연결표
    open_st(pg, 'structure/matrix')
    t = pg.inner_text('#view')
    check('연결표' in t and pg.locator('.mxt tbody tr').count() == 2 and pg.locator('.mxt thead th.mxh').count() == 3, '연결표 2행 × 3열')
    check(pg.locator('.mxc.none').count() == 2 and pg.locator('.mxc button[data-uid]').count() == 4, '연결표 칸: 연결됨 4칸 · 공동 창고는 아직 연결 안 함 2칸')
    shot(pg, 'pc-1b-matrix-normal.png')
    # 목록 화면에 보기 전환
    pg.evaluate("() => { location.hash = '#/health'; }"); pg.wait_for_selector('#hs-sch'); wait_js(pg, "!document.querySelector('#view .spin')")
    check(pg.locator('.vsw a').count() == 4 and pg.locator('.vsw a.on').inner_text() == '목록', '종합 점검 화면 위에 보기 전환(목록·구조도·연결표·공공데이터)')
    pg.click('.vsw a:has-text("구조도")'); pg.wait_for_selector('#st-root'); check('구조도' in pg.inner_text('#view .page-head'), '전환 → 구조도')
    ctx.close()
    # ───── 정상 폰·가로 ─────
    for name, vp, mob in [('m', {'width': 390, 'height': 844}, True), ('l', {'width': 844, 'height': 390}, True)]:
        MODE['v'] = 'normal'
        ctx = mk(b, vp, mob); pg = ctx.new_page(); watch(pg, name)
        enter(pg); open_st(pg); no_overflow(pg, name + ' 구조도')
        check(pg.locator('.tabs a[data-nav=health].on').is_visible(), name + ': 점검 탭 켜짐')
        shot(pg, name + '-1-normal-full.png')
        pg.click('#n-school-baebong'); pg.wait_for_timeout(300)
        vis = pg.evaluate("() => { const e = document.getElementById('st-panel'); const r = e.getBoundingClientRect(); return [getComputedStyle(e).display, r.top >= 0, r.bottom <= innerHeight + 1, Math.round(r.height)]; }")
        check(vis[0] != 'none' and vis[1] and vis[2], name + ': 설명 칸이 화면 안에 보임 ' + str(vis))
        pg.screenshot(path=os.path.join(OUT, name + '-2-panel.png'))
        pg.click('[data-sact=close]'); pg.wait_for_timeout(100)
        open_st(pg, 'structure/matrix'); no_overflow(pg, name + ' 연결표'); shot(pg, name + '-3-matrix.png')
        ctx.close()
    # ───── 주소로 연결한 학교: 하나 더하면 하나 늘고, 학교가 많아도 한 화면 ─────
    MODE['v'] = 'links'
    memo = lambda n: {'sb10%07d' % (7000001 + i): {'memo': 'LAB1 s=B10%07d&%sf=가짜%d%s&p=서울.종로구' % (7000001 + i, '' if i % 4 else 'm=school&', i, '초등학교' if i % 4 else '학교')} for i in range(n)}
    for name, vp, ns in [('laptop', {'width': 1366, 'height': 768}, [3, 4, 38]), ('wide', {'width': 1920, 'height': 1080}, [38])]:
        ctx = mk(b, vp); pg = ctx.new_page(); watch(pg, name, console=False); enter(pg)
        for n in ns:
            pg.evaluate("m => { const k = 'jm-hub.mock.db', d = JSON.parse(localStorage.getItem(k)); Object.assign(d.set, m); localStorage.setItem(k, JSON.stringify(d)); }", memo(n))
            pg.reload(); pg.wait_for_selector('#main:not([hidden])'); open_st(pg); tag = '%s 연결 %d곳' % (name, n)
            cnt = pg.locator('#st-main .tl').count(); check(cnt == n + 4, tag + ': 학교 칸 %d개(코드 고침 없이)' % cnt)
            fits = pg.evaluate("() => { const r = document.getElementById('st-map').getBoundingClientRect(); return [Math.round(r.bottom), innerHeight]; }"); check(fits[0] <= fits[1], tag + ': 구조도가 한 화면에 들어옴 ' + str(fits)); no_overflow(pg, tag)
            check(pg.locator('.nd.sv.' + ('st-bad' if n >= 38 else 'st-ok')).count() == 1, tag + ': 서버 칸은 40곳 한도로 판단')
            pg.screenshot(path=os.path.join(OUT, '%s-6-links-%d.png' % (name, n)))
        open_st(pg, 'structure/matrix'); check(pg.locator('.mxt tbody tr').count() == 42, name + ': 연결표 42행')
        fits = pg.evaluate("() => { const e = document.getElementById('mxs'), r = e.getBoundingClientRect(); return [Math.round(r.bottom), innerHeight, e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth]; }"); check(fits[0] <= fits[1] and fits[2] <= 1 and fits[3] <= 1, name + ': 연결표 42곳이 한 화면(안쪽 스크롤 없음) ' + str(fits))
        pg.screenshot(path=os.path.join(OUT, name + '-6b-matrix-38.png')); ctx.close()
    # ───── 섞임(고장·주의) ─────
    MODE['v'] = 'mixed'
    ctx = mk(b, {'width': 1920, 'height': 1080}); pg = ctx.new_page(); watch(pg, 'mixed')
    enter(pg); open_st(pg)
    s = sumtxt(pg); t = pg.inner_text('#view')
    m_ = re.search(r'고장 (\d+) · 주의 (\d+) · 정상 (\d+)', s)
    check(m_ and int(m_.group(1)) >= 3 and int(m_.group(2)) >= 2, '요약줄에 고장·주의: ' + s)
    check(pg.locator('#st-lines path.ln-bad').count() == 1, '에이랩 고장 → 에이랩에서 나온 선만 빨강: %d' % pg.locator('#st-lines path.ln-bad').count())
    check(pg.locator('#st-lines .lnb svg.ic-bad').count() == 1, '막힌 선 가운데에 ✕ 표지')
    check(pg.locator('#st-lines path.ln-warn').count() == 1, '상황판 저장소 선은 에이랩과 따로 주의 — 고장이 번지지 않음')
    check(pg.locator('#n-unit-board.st-warn').count() == 1 and pg.locator('#n-unit-alab.st-bad').count() == 1, '창고마다 따로: 에이랩=고장 · 상황판 저장소=주의(급식 사진 폴더 경고선)')
    check(pg.locator('#n-school-baebong.st-bad').count() == 1 and pg.locator('#n-school-jeongmun.st-bad').count() == 1, '고장 학교 칸 표시')
    check(pg.locator('.jumps .jb').count() >= 3, '문제 칸 바로가기 단추들')
    pg.click('[data-sact=next]'); pg.wait_for_timeout(700)
    check(pg.locator('.sel').count() >= 1 and '지금 무엇이' in pg.inner_text('#st-panel'), '「문제 칸으로」 → 그 칸 선택 + 설명')
    pg.click('#n-unit-alab'); pg.wait_for_timeout(200)
    check('고장' in pg.inner_text('#st-panel') and '사이트' in pg.inner_text('#st-panel'), '고장 창고 설명(쉬운 말)')
    pg.click('.stf [data-f=bad]'); pg.wait_for_timeout(200)
    check(pg.locator('#st-main .nd.st-ok, #st-main .ch.st-ok, #st-main .tl.st-ok').count() == 0, '고장만 보기: 정상 칸 사라짐')
    pg.click('.stf [data-f=all]')
    pg.screenshot(path=os.path.join(OUT, 'pc-2-mixed-top.png')); shot(pg, 'pc-2-mixed-full.png')
    open_st(pg, 'structure/matrix')
    check(pg.locator('.mxc.st-bad').count() == 2 and pg.locator('.mxc.st-bad svg.ic-bad').count() == 2, '연결표: 고장 창고 열에서 연결한 두 칸만 ✕')
    shot(pg, 'pc-2b-matrix-mixed.png')
    ctx.close()
    # ───── 학교 100곳 × 창고 20개 ─────
    MODE['v'] = 'many'
    ctx = mk(b, {'width': 1920, 'height': 1080}); pg = ctx.new_page(); watch(pg, 'many')
    enter(pg); t0 = time.time(); open_st(pg)
    check(time.time() - t0 < 20, '100개 학교 화면 준비 %.1f초' % (time.time() - t0))
    s = sumtxt(pg); print('   요약:', s)
    check(pg.locator('#st-main .tl').count() == 100, '학교 100곳 모두 그려짐')
    first = pg.locator('#st-main .tl').first.get_attribute('class'); check('st-bad' in first, '맨 앞은 고장 학교: ' + first)
    check(pg.locator('#n-unit-alab, #n-unit-w3').count() == 2, '창고 20개 중 문제 창고(w3)도 보임')
    pg.evaluate("() => document.querySelector('.gp').scrollIntoView({block: 'center'})"); pg.wait_for_timeout(300)
    inview = pg.evaluate("() => [...document.querySelectorAll('#st-main .tl')].filter(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight }).length")
    check(inview == 100, '학교 100곳이 한 화면에 보임(%d개)' % inview)
    pg.screenshot(path=os.path.join(OUT, 'pc-5-many-chips.png'))
    check(pg.locator('#st-lines path.ln').count() <= 1, '창고가 너무 많으면 평소엔 창고 선을 안 그림(같이 쓰는 서버 선만)')
    pg.click('#n-unit-w3'); pg.wait_for_timeout(300)
    check(pg.locator('#st-lines path.ln.strong').count() >= 1 and pg.locator('#st-lines path.ln-bad').count() == pg.locator('#st-lines path.ln.strong').count(), '고장 창고(w3)를 누르면 그 연결선만 굵게(모두 빨강): %d' % pg.locator('#st-lines path.ln.strong').count())
    pg.click('[data-sact=close]'); pg.wait_for_timeout(100)
    # 검색·필터
    pg.evaluate('() => window.scrollTo(0,0)'); pg.fill('#st-q', '가짜7'); pg.wait_for_timeout(300)
    n_ = pg.locator('#st-main .tl').count(); check(n_ == 11, '검색 「가짜7」 → 11곳: %d' % n_)
    check(pg.evaluate("() => document.activeElement.id") == 'st-q', '검색 중에도 입력칸 포커스 유지')
    pg.fill('#st-q', '없는학교'); pg.wait_for_timeout(300); check('찾는 학교가 없어요' in pg.inner_text('#st-main'), '없는 이름 안내')
    pg.fill('#st-q', ''); pg.wait_for_timeout(200)
    pg.click('.stf [data-f=unknown]'); pg.wait_for_timeout(300)
    check(pg.locator('#st-main .ch.st-ok, #st-main .nd.st-ok, #st-main .tl.st-ok').count() == 0, '확인 못 함만 보기')
    pg.click('.stf [data-f=all]'); pg.wait_for_timeout(200)
    shot(pg, 'pc-5-many-full.png')
    pg.screenshot(path=os.path.join(OUT, 'pc-5-many-top.png'))
    # 연결표 100 × 20
    t1 = time.time(); open_st(pg, 'structure/matrix')
    check(pg.locator('.mxt tbody tr').count() == 100 and pg.locator('.mxt thead th.mxh').count() == 21, '연결표 100행 × 21열 (%.1f초)' % (time.time() - t1))
    check(pg.locator('.mxc.none').count() > 300 and pg.locator('.mxc button[data-uid]').count() > 300, '연결됨·연결 안 함 모두 있음(학교마다 다르게 연결)')
    wd = pg.evaluate("() => { const s = document.getElementById('mxs'); return [s.scrollWidth, s.clientWidth, s.scrollHeight, s.clientHeight] }"); print('   연결표 크기:', wd)
    check(wd[0] <= wd[1] + 2, '연결표 20열이 가로 스크롤 없이 들어감')
    pg.screenshot(path=os.path.join(OUT, 'pc-5b-matrix-100x20.png'))
    pg.fill('#st-q', '가짜5'); pg.wait_for_timeout(300); check(pg.locator('.mxt tbody tr').count() == 11, '연결표 검색 → 11행')
    ctx.close()
    # 폰에서 100곳
    ctx = mk(b, {'width': 390, 'height': 844}, True); pg = ctx.new_page(); watch(pg, 'many-m')
    enter(pg); open_st(pg); no_overflow(pg, '100곳 폰 구조도'); shot(pg, 'm-5-many-full.png'); pg.screenshot(path=os.path.join(OUT, 'm-5-many-top.png'))
    open_st(pg, 'structure/matrix'); no_overflow(pg, '100곳 폰 연결표'); pg.screenshot(path=os.path.join(OUT, 'm-5b-matrix.png'))
    ctx.close()
    # ───── 자료 없음(health.json 만) ─────
    MODE['v'] = 'nosnap'
    ctx = mk(b, {'width': 1920, 'height': 1080}); pg = ctx.new_page(); watch(pg, 'nosnap', console=False)
    enter(pg); open_st(pg); t = pg.inner_text('#view')
    check('data/health.json' in t and '확인 못 함' in t and '배봉초' in t, '점검 자료 없음 → 안내 + 확인 못 함 + 학교는 직접 읽어 표시')
    shot(pg, 'pc-3-nosnap-full.png'); ctx.close()
    # ───── 오프라인 ─────
    MODE['v'] = 'offline'
    ctx = mk(b, {'width': 1920, 'height': 1080}); pg = ctx.new_page(); watch(pg, 'offline', console=False)
    enter(pg); open_st(pg); t = pg.inner_text('#view')
    check('하나도 못 읽었어요' in t, '오프라인: 안내 띠')
    check(pg.locator('#st-root').count() == 1 and pg.locator('#st-main .st-unknown').count() >= 1 and pg.locator('#st-main .st-bad').count() == 0, '오프라인: 화면이 살아 있고 「확인 못 함」만 보임(고장으로 안 셈)')
    check('고장 0' in sumtxt(pg), '오프라인 요약: ' + sumtxt(pg))
    shot(pg, 'pc-4-offline-full.png')
    MODE['v'] = 'normal'; pg.click('.page-head [data-sact=reload]'); wait_js(pg, "document.querySelector('#n-school-baebong')", 20000)
    check('하나도 못 읽었어요' not in pg.inner_text('#view'), '다시 확인 → 회복')
    ctx.close()
    b.close()
check(not ERR, '콘솔 오류·페이지 오류 0 ' + (str(ERR[:3]) if ERR else ''))
print('\n캡처:', OUT); print('실패 %d' % len(fails)); sys.exit(1 if fails else 0)
