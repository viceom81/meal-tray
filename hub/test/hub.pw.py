# 통합 관리 허브 화면 시험(playwright): python3 hub/test/hub.pw.py [출력폴더]
# 가짜 서버 = 진짜 Code.gs 를 node 가짜 구글 서비스로 돌리는 hub/test/serve.cjs (Apps Script 주소 요청을 가로채 넘겨요).
# 나이스 학교 검색도 가로채 시험 자료(neis_schoolinfo_baebong.json)로 답해요. 그 밖의 바깥 주소는 막아요.
# 1920x1080 · 390x844(아이폰) · 844x390 — 로그인 전(자료 없음) · 로그인 · 학교 목록 · 배봉 상세 · 기능 저장 · 공지 보내기 · 새 학교 마법사 · 옛 서버(읽기 전용) · 콘솔 오류 0
import os, sys, json, mimetypes, subprocess, time, urllib.request
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/hub-pw'
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
os.makedirs(OUT, exist_ok=True)
H = 'http://hub.test'
GAS = 'https://script.google.com/'
NEIS = 'https://open.neis.go.kr/'
import socket, atexit
def free_port():
    k = socket.socket(); k.bind(('127.0.0.1', 0)); n = k.getsockname()[1]; k.close(); return n
PORT = free_port()
PIN = '135790'  # serve.cjs 시험용 PIN(진짜 PIN 아님)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

srv = subprocess.Popen(['node', os.path.join(HERE, 'serve.cjs'), str(PORT)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
first = srv.stdout.readline()
atexit.register(lambda: srv.poll() is None and srv.terminate())  # 시험이 중간에 멈춰도 가짜 서버를 꺼요
if not first.startswith('ready'): print('가짜 서버 시작 실패: ' + first); sys.exit(1)
def local(path, body=None):
    req = urllib.request.Request('http://127.0.0.1:%d%s' % (PORT, path), data=(json.dumps(body).encode() if body is not None else None), method='POST' if body is not None else 'GET')
    return json.loads(urllib.request.urlopen(req, timeout=10).read())

def serve(route):
    u = route.request.url.split('?')[0].split('#')[0].replace(H, '')
    fp = ROOT + u
    if u.endswith('/'): fp += 'index.html'
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    ct = mimetypes.guess_type(fp)[0] or 'application/octet-stream'
    if fp.endswith('.webmanifest'): ct = 'application/manifest+json'
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=ct)

LOG = {'gas': [], 'files': [], 'neis': []}
def gas(route):
    r = route.request
    LOG['gas'].append(r.post_data or r.url)
    if r.method == 'POST':
        req = urllib.request.Request('http://127.0.0.1:%d/exec' % PORT, data=(r.post_data or '{}').encode(), method='POST')
    else:
        req = urllib.request.Request('http://127.0.0.1:%d/exec?%s' % (PORT, r.url.split('?', 1)[1] if '?' in r.url else ''))
    body = urllib.request.urlopen(req, timeout=10).read()
    route.fulfill(status=200, body=body, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
def neis(route):
    LOG['neis'].append(route.request.url)
    route.fulfill(status=200, body=open(os.path.join(HERE, 'neis_schoolinfo_baebong.json'), 'rb').read(), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})

def mkctx(b, vp, mobile=False):
    ctx = b.new_context(viewport=vp, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile, locale='ko-KR', timezone_id='Asia/Seoul', service_workers='block')
    ctx.route(lambda u: not (u.startswith(H) or u.startswith(GAS) or u.startswith(NEIS)), lambda r: r.abort())
    ctx.route(lambda u: u.startswith(H), serve)
    ctx.route(lambda u: u.startswith(GAS), gas)
    ctx.route(lambda u: u.startswith(NEIS), neis)
    return ctx
ERR = []
def watch(pg, tag):
    pg.on('console', lambda m: ERR.append(tag + ' console: ' + m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: ERR.append(tag + ' pageerror: ' + str(e)))
    pg.on('request', lambda r: LOG['files'].append(r.url) if '/weather/schools/' in r.url else None)
def shot(pg, name, full=False):
    if full: pg.evaluate('() => window.scrollTo(0, 0)'); pg.wait_for_timeout(150)
    pg.screenshot(path=os.path.join(OUT, name), full_page=full)
def login(pg, pin=PIN, remember=True):
    pg.fill('#pin', pin)
    if not remember: pg.locator('#rem').set_checked(False, force=True)
    pg.click('#lockGo')
def wait_js(pg, expr, ms=8000):  # CSP(script-src 'self') 때문에 wait_for_function 대신 evaluate 로 기다려요
    t = time.time() + ms / 1000
    while time.time() < t:
        if pg.evaluate('() => !!(' + expr + ')'): return True
        pg.wait_for_timeout(100)
    raise AssertionError('기다림 실패: ' + expr)
def confirm(pg):
    pg.wait_for_selector('#dlg:not([hidden])'); pg.click('#dlgYes')

with sync_playwright() as p:
    b = p.chromium.launch()
    # ───── 1920x1080 ─────
    ctx = mkctx(b, {'width': 1920, 'height': 1080}); pg = ctx.new_page(); watch(pg, 'pc')
    pg.goto(H + '/hub/'); pg.wait_for_selector('#lock:not([hidden])')
    pg.wait_for_timeout(500)
    txt = pg.inner_text('body')
    check('배봉' not in txt and '정문학교 상황판' not in txt and pg.locator('#main').is_hidden(), '로그인 전: 학교 이름·자료가 화면에 없음')
    check(not LOG['files'] and not LOG['gas'], '로그인 전: 학교 프로필·서버를 부르지 않음')
    check(pg.locator('meta[name=robots]').get_attribute('content').startswith('noindex'), 'meta robots noindex')
    shot(pg, 'pc-0-lock.png')
    login(pg, '000000'); wait_js(pg, "document.getElementById('lockMsg').textContent.includes('맞지 않아요')")
    check(pg.locator('#main').is_hidden(), '틀린 PIN → 들어가지 못함')
    login(pg); pg.wait_for_selector('.card.sc[data-school=baebong]'); wait_js(pg, "!document.querySelector('.spin')")
    pg.wait_for_timeout(300)
    check(pg.locator('#pin').input_value() == '', 'PIN 칸은 비워져요')
    ls = pg.evaluate("JSON.stringify(Object.assign({}, localStorage)) + JSON.stringify(Object.assign({}, sessionStorage))")
    check(PIN not in ls and 'jm-hub.atk' in ls, '기기에는 열쇠만(PIN 없음), 기억 켜면 localStorage')
    t = pg.inner_text('.lane.school .cards') + pg.inner_text('.lane.class .cards')
    check('서울정문학교' in pg.inner_text('.lane.school') and '서울배봉초등학교' in pg.inner_text('.lane.class') and '서울배봉초등학교' not in pg.inner_text('.lane.school'), '학교 카드 2개: 정문은 특수학교용, 배봉은 특수학급용')
    check('기기 2대' in pg.inner_text('.card.sc[data-school=baebong]') and '기기 6대' in pg.inner_text('.card.sc[data-school=jeongmun]'), '최근 확인 기기 수(배봉 2·정문 6)')
    check('12월 24일은 겨울방학식이에요' in pg.inner_text('.card.sc[data-school=baebong]'), '배봉 카드: 공지')
    check(pg.locator('.card.sc img.pic').evaluate_all('a => a.every(i => i.naturalWidth > 0)'), '학교 그림이 보여요')
    href = pg.locator('.card.sc[data-school=baebong] .card-acts a').nth(1).get_attribute('href')
    check(href == '../weather/?school=baebong', '상황판 열기 주소 ?school=baebong')
    shot(pg, 'pc-1-home.png'); shot(pg, 'hub-home.png')
    # 배봉 상세 · 개요
    pg.click('.card.sc[data-school=baebong] .btn.main'); pg.wait_for_selector('.kv'); pg.wait_for_timeout(200)
    check('7021095' in pg.inner_text('.kv') and '확인 필요' in pg.inner_text('.tabbody'), '배봉 개요: 학교코드·확인 필요 표시')
    shot(pg, 'pc-2-school-info.png', True)
    # 기능 스위치 저장
    pg.click('a.chip[href="#/s/baebong/feat"]'); pg.wait_for_selector('.feats')
    pg.click('button.seg[data-k=stats][data-v=on]'); pg.click('button.seg[data-k=dust][data-v=off]')
    check('바뀐 것 2개' in pg.inner_text('.savebar'), '기능 2개 바꿈 → 저장 줄')
    shot(pg, 'pc-3-feat-edit.png', True)
    pg.click('button[data-act=featSave]'); confirm(pg)
    wait_js(pg, "document.getElementById('toast').textContent.includes('저장')")
    st = local('/__state')
    pub = json.loads(st['props'].get('HUB_PUB__baebong', '{}'))
    check(pub.get('s', {}).get('features') == {'remote': True, 'stats': True, 'dust': False}, '서버에 저장: 배봉 features(remote·stats 켬, dust 끔) → ' + json.dumps(pub.get('s', {}).get('features')))
    check(not any(r[0] == 'jeongmun' for r in st['sheets'].get('학교설정', [])[1:]), '정문 설정은 그대로')
    pg.wait_for_selector('.feats'); pg.wait_for_timeout(300)
    shot(pg, 'hub-school.png', True)
    # 시정표
    pg.click('a.chip[href="#/s/baebong/bell"]'); pg.wait_for_selector('.bt-row')
    nrow = sum(len(v) for v in json.load(open(os.path.join(ROOT, 'weather/schools/baebong.json')))['bell']['tables'].values())
    check(pg.locator('.bt-row').count() == nrow and '학교 프로필 값' in pg.inner_text('.tabbody'), '배봉 시정표 %d줄(프로필 값)' % nrow)
    shot(pg, 'pc-4-bell.png', True)
    # 메시지함(배봉)
    pg.click('a.chip[href="#/s/baebong/inbox"]'); pg.wait_for_selector('.msgs .msg')
    it = pg.inner_text('.tabbody')
    check('11시 30분' in it and '급식 사진' not in it and '천천히' in it, '배봉 받은편지함: 배봉 글·의견만(정문 글 없음)')
    shot(pg, 'pc-5-inbox-baebong.png', True)
    # 모아서 보내기
    pg.click('.nav a[data-nav=send]'); pg.wait_for_selector('.compose')
    pg.check('input[data-bind=sschool][value=jeongmun]'); pg.check('input[data-bind=sschool][value=baebong]')
    pg.click('button.seg[data-k=notice][data-v=set]'); pg.fill('input[data-bind=stext]', '오늘 3시에 상황판 점검이 있어요')
    pg.click('button.seg[data-k=reload][data-v=soft]'); pg.click('button.seg[data-k="w:song"][data-v=off]')
    pg.wait_for_timeout(600)
    sm = pg.inner_text('.sum')
    check('오늘 3시에 상황판 점검' in sm and '새로고침' in sm and '동요 끔' in sm, '보낼 내용 요약')
    shot(pg, 'pc-6-send.png', True)
    pg.click('button[data-act=sendGo]'); confirm(pg)
    pg.wait_for_selector('.banner.ok')
    st = local('/__state')
    cj = json.loads(st['props']['CTL_STATE']); cb = json.loads(st['props']['CTL_STATE__baebong'])
    check(cj['c']['reloadNonce'] and cj['c']['breakWins']['song'] is False and cb['c']['reloadNonce'] == cj['c']['reloadNonce'], '모아서 보내기 → 정문·배봉 원격 값(새로고침·동요 끔)')
    pb = json.loads(st['props']['HUB_PUB__baebong']); pj = json.loads(st['props']['HUB_PUB__jeongmun'])
    check(pb['s']['notice']['text'] == pj['s']['notice']['text'] == '오늘 3시에 상황판 점검이 있어요', '두 학교 공지 저장')
    shot(pg, 'pc-7-send-done.png', True)
    # 새 학교 추가 마법사
    pg.click('.nav a[data-nav=add]'); pg.wait_for_selector('#wQ')
    pg.fill('#wQ', '배봉'); pg.click('#wForm button[type=submit]'); pg.wait_for_selector('.pickrow')
    check(len(LOG['neis']) == 1 and 'KEY=' not in LOG['neis'][0].upper() and 'SCHUL_NM=' in LOG['neis'][0], '나이스 검색(키 없음) 한 번')
    shot(pg, 'pc-8-wizard-search.png', True)
    pg.click('.pickrow'); pg.wait_for_selector('.form2')
    check('이미 있는 학교 표시' in pg.inner_text('.errs') and pg.locator('button[data-act=wMake]').is_disabled(), '같은 id(baebong) → 막기')
    pg.fill('input[data-f=id]', 'baebong2'); pg.wait_for_timeout(700)
    check(pg.locator('button[data-act=wMake]').is_enabled(), 'id 바꾸면 초안 만들기 가능')
    pg.click('button[data-act=wMake]'); pg.wait_for_selector('#wOut')
    j = json.loads(pg.input_value('#wOut'))
    check(j['id'] == 'baebong2' and j['code'] == '7021095' and j['storagePrefix'] == 'jm.sch.baebong2:' and j['features']['remote'] is False, '초안 JSON(학교코드·저장 앞말·1단계 기능)')
    pg.click('button.chip[data-v=index]'); ix = json.loads(pg.input_value('#wOut'))
    check([s['id'] for s in ix['schools']] == ['jeongmun', 'baebong', 'baebong2'], 'index.json 전체 내용(새 학교 더함)')
    pg.click('button.chip[data-v=js]')
    check(pg.input_value('#wOut').startswith('/* 학교 프로필: 서울배봉초등학교 (baebong2)'), '.js 파일 내용')
    with pg.expect_download() as dl: pg.click('button[data-act=wDown]')
    check(dl.value.suggested_filename == 'baebong2.js', '내려받기 파일 이름')
    shot(pg, 'pc-9-wizard-files.png', True)
    st2 = local('/__state')
    check(json.dumps(st2['sheets'].get('학교설정')) == json.dumps(st['sheets'].get('학교설정')), '마법사는 서버·저장소에 쓰지 않음')
    # 전체 메시지함 · 정보
    pg.click('.nav a[data-nav=inbox]'); pg.wait_for_selector('.msgs .msg'); shot(pg, 'pc-10-inbox.png', True)
    pg.click('.nav a[data-nav=about]'); pg.wait_for_selector('.todo'); shot(pg, 'pc-11-about.png', True)
    # 앱으로 설치(PC): 이벤트 전 = 메뉴 안내(바탕화면 바로가기 한 줄) → 가짜 beforeinstallprompt → 한 번 누르면 prompt() → 결과 글 → appinstalled
    check(pg.locator('[data-inst-note=manual]').count() == 1, '설치: 설치 창 이벤트 전에는 「메뉴에서 설치」 안내 글')
    pg.click('#main [data-act=install]'); pg.wait_for_selector('.inst-dlg')
    dt = pg.locator('.inst-dlg').inner_text()
    check('바탕화면 바로가기' in dt and '앱 설치' in dt and '설치 아이콘' in dt, '설치: 이벤트 없을 때 PC 크롬·엣지 안내 + 바탕화면 바로가기 안내')
    pg.locator('.inst-dlg .btn.main').click()
    pg.evaluate("""() => { window.__prompted = 0; var e = new Event('beforeinstallprompt', { cancelable: true });
      e.prompt = function () { window.__prompted++; return Promise.resolve(); }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); window.__prevented = e.defaultPrevented; }""")
    pg.wait_for_selector('[data-inst-note=prompt]')
    check(pg.evaluate("window.__prevented") is True and '바탕화면 바로가기' in pg.locator('[data-inst-note=prompt]').inner_text(), '설치: 이벤트를 잡아 두고 단추 아래에 「바로 설치 창이 떠요」 + 바탕화면 안내')
    pg.click('#main [data-act=install]'); pg.wait_for_selector('[data-inst-note=accepted]')
    check(pg.evaluate("window.__prompted") == 1 and pg.locator('.inst-dlg').count() == 0, '설치: 단추 한 번에 prompt() 바로 호출(안내 팝업 없음)')
    check('설치했어요' in pg.locator('[data-inst-note=accepted]').inner_text(), '설치: 수락 결과 글')
    pg.evaluate("() => window.dispatchEvent(new Event('appinstalled'))"); pg.wait_for_selector('[data-inst-note=installed]')
    check('LAB 관리' in pg.locator('[data-inst-note=installed]').inner_text(), '설치: appinstalled 로 설치 완료 글')
    # 기억: 새로 열어도 로그인 유지 → 로그아웃
    pg.reload(); pg.wait_for_selector('#main:not([hidden])'); pg.wait_for_selector('.todo'); check(pg.locator('#lock').is_hidden(), '기기 기억: 다시 열어도 로그인 유지')
    pg.click('header .lockbtn'); confirm(pg); pg.wait_for_selector('#lock:not([hidden])')
    ls = pg.evaluate("JSON.stringify(Object.assign({}, localStorage))")
    check('jm-hub.atk' not in ls, '로그아웃하면 열쇠 지움')
    ctx.close()

    # ───── 390x844 아이폰 ─────
    LOG['files'].clear()
    ctx = mkctx(b, {'width': 390, 'height': 844}, True); pg = ctx.new_page(); watch(pg, 'phone')
    pg.goto(H + '/hub/'); pg.wait_for_selector('#lock:not([hidden])'); pg.wait_for_timeout(300)
    check(not LOG['files'], '폰 로그인 전: 프로필 안 부름'); shot(pg, 'phone-0-lock.png')
    login(pg, remember=False); pg.wait_for_selector('.card.sc'); wait_js(pg, "!document.querySelector('.spin')"); pg.wait_for_timeout(300)
    check(pg.locator('nav.tabs').is_visible() and pg.locator('aside.side').is_hidden(), '폰: 아래 탭 · 왼쪽 메뉴 숨김')
    sizes = pg.evaluate("[...document.querySelectorAll('#main .btn, .tabs a, .chip')].filter(e => e.offsetParent).map(e => Math.round(e.getBoundingClientRect().height))")
    check(min(sizes) >= 44, '폰 단추 높이 44px 이상(대부분 48px): 최소 %d' % min(sizes))
    ls = pg.evaluate("JSON.stringify(Object.assign({}, localStorage))")
    check('jm-hub.atk' not in ls, '기억 끄면 localStorage 에 열쇠 없음(이 탭만)')
    shot(pg, 'phone-1-home.png'); shot(pg, 'hub-app.png')
    check(pg.locator('.page-head .inst-btn').is_visible(), '폰: 홈 위쪽에 「앱으로 설치」 단추')
    ow0 = pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"); check(ow0, '폰: 설치 단추가 있어도 가로로 안 넘침')
    pg.locator('.page-head .inst-btn').click(); pg.wait_for_selector('.inst-dlg'); shot(pg, 'phone-1b-install-dlg.png')
    check('홈 화면에 두면 앱처럼 한 번에 열려요' in pg.locator('.inst-dlg').inner_text(), '설치 안내 팝업 글')
    pg.locator('.inst-dlg .btn.main').click(); check(pg.locator('.inst-dlg').count() == 0, '안내 팝업 닫힘')
    pg.goto(H + '/hub/#/s/baebong/feat'); pg.wait_for_selector('.feats'); shot(pg, 'phone-2-feat.png')
    pg.goto(H + '/hub/#/send'); pg.wait_for_selector('.compose'); shot(pg, 'phone-3-send.png', True)
    pg.goto(H + '/hub/#/s/baebong/bell'); pg.wait_for_selector('.bt-row'); shot(pg, 'phone-4-bell.png')
    ow = pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
    check(ow, '폰: 가로로 넘치지 않음')
    pg.goto(H + '/hub/#/add'); pg.wait_for_selector('#wQ'); shot(pg, 'phone-5-add.png')
    ctx.close()

    # ───── 844x390 가로 ─────
    ctx = mkctx(b, {'width': 844, 'height': 390}, True); pg = ctx.new_page(); watch(pg, 'land')
    pg.goto(H + '/hub/'); pg.wait_for_selector('#lock:not([hidden])'); shot(pg, 'land-0-lock.png')
    login(pg); pg.wait_for_selector('.card.sc'); wait_js(pg, "!document.querySelector('.spin')"); pg.wait_for_timeout(300)
    box = pg.locator('nav.tabs').bounding_box()
    check(box and box['width'] < 120 and box['height'] > 250, '가로: 왼쪽 아이콘 줄')
    shot(pg, 'land-1-home.png')
    pg.goto(H + '/hub/#/s/baebong/feat'); pg.wait_for_selector('.feats'); shot(pg, 'land-2-feat.png')
    check(pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), '가로: 넘치지 않음')
    ctx.close()

    # ───── 옛 서버(새 버전 배포 전) → 읽기 전용 ─────
    local('/__reset', {'old': True})
    ctx = mkctx(b, {'width': 1920, 'height': 1080}); pg = ctx.new_page(); watch(pg, 'old')
    pg.goto(H + '/hub/'); pg.wait_for_selector('#lock:not([hidden])'); login(pg)
    pg.wait_for_selector('.banner.warn'); wait_js(pg, "!document.querySelector('.spin')")
    check('서버 업데이트 필요' in pg.inner_text('#srvPill') and '읽기 전용' in pg.inner_text('.banner.warn'), '옛 서버: 「서버 업데이트 필요」 띠')
    check('안 읽음' in pg.inner_text('.card.sc[data-school=jeongmun]'), '옛 서버: 메시지 숫자는 보여요(읽기)')
    shot(pg, 'old-1-home.png')
    pg.goto(H + '/hub/#/s/baebong/feat'); pg.wait_for_selector('.feats')
    check(pg.locator('button.seg[data-k=stats][data-v=on]').is_disabled() and pg.locator('.ro-note').count() == 1, '옛 서버: 기능 스위치 잠김')
    pg.goto(H + '/hub/#/send'); pg.wait_for_selector('.compose')
    check(pg.locator('button[data-act=sendGo]').is_disabled(), '옛 서버: 모아서 보내기 잠김')
    shot(pg, 'old-2-send.png')
    ctx.close()
    b.close()

srv.terminate()
check(not ERR, '콘솔 오류 0' + ('' if not ERR else ': ' + ' | '.join(ERR[:6])))
print('스크린샷:', OUT)
print('실패 %d' % len(fails) if fails else '모두 통과')
sys.exit(1 if fails else 0)
