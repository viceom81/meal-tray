# 「개발자에게 의견 보내기」 점검(playwright): python3 weather/test/feedback/feedback.pw.py [출력폴더]
# 상황판 설정 → 의견 창 → 보내기(서버 호출은 가로채서 형식만 확인) · 옛 서버 → 기기 저장 → 다시 보내기
# 받는 방법 3가지(config feedback.mode openchat · both · server, 가짜 링크 https://open.kakao.com/o/test — 새 창 열기 호출만 확인, 실제 이동은 막음)
# 급식판 수준 고르기 창 → 의견 창 · 메시지함 관리자 「💬 앱 의견」 칸(시험 서버 ?mockmsg 가짜 자료) · 1920x1080 · 844x390 · 콘솔 오류 0
import os, sys, json, mimetypes, time
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/feedback-pw'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
H = 'http://wt.test'
GAS = 'https://script.google.com/'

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

def mk(p, w, h, gas=None):
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 900, service_workers='block')
    ctx.route(lambda u: not u.startswith(H) and not u.startswith(GAS), lambda r: r.abort())
    ctx.route(H + '/**', serve)
    if gas: ctx.route(GAS + '**', gas)
    else: ctx.route(GAS + '**', lambda r: r.abort())
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    def con(m):
        if m.type == 'error' and 'Failed to load resource' not in m.text and 'net::' not in m.text: errs.append('console: ' + m.text)
    pg.on('console', con)
    return b, ctx, pg, errs

def ev(pg, js, arg=None): return pg.evaluate(js, arg) if arg is not None else pg.evaluate(js)
def inside(pg, sel, W, H_):
    r = ev(pg, "(s)=>{var e=document.querySelector(s);if(!e)return null;var r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}", sel)
    return bool(r) and r[0] >= -1 and r[1] >= -1 and r[2] <= W + 1 and r[3] <= H_ + 1

def board_open_settings_fb(pg):
    # 하루 열기 등 큰 창이 떠 있으면 닫고, 오른쪽 위 소리(설정) → 맨 아래 「개발자에게 의견 보내기」
    ev(pg, "(function(){try{if(window.JMBoard&&JMBoard.closeModal)JMBoard.closeModal();}catch(e){}})()")
    pg.click('#spk'); pg.wait_for_timeout(400)
    row = pg.locator('#sndMenu .jfb-entry-row')
    row.scroll_into_view_if_needed(); row.click(); pg.wait_for_timeout(300)

def fill_send(pg, kind='wish', text='사진을 두 장 올리고 싶어요', contact=''):
    pg.click('.jfb-kind[data-k="%s"]' % kind)
    pg.fill('#jfbText', text)
    if contact: pg.fill('#jfbContact', contact)
    pg.click('#jfbSend')

def run_board_real(p, W, Ht, tag):
    """진짜 주소로 가는 요청을 가로채요: 처음엔 옛 서버(모르는 동작) → 기기 저장, 다음엔 성공 → 다시 보내기."""
    reqs = []; mode = {'v': 'old'}
    def gas(route):
        r = route.request
        try: act = json.loads(r.post_data or '{}').get('action')
        except Exception: act = None
        try: isfail = json.loads(r.post_data or '{}').get('app') == '고장신고'
        except Exception: isfail = False
        if isfail:  # 자동 고장 신고(failclosed): 이 시험은 사용자가 쓰는 의견 칸만 세요 — 신고는 받은 것으로만 답해요
            route.fulfill(status=200, body='{"ok":true,"id":"FX"}', content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}); return
        if act != 'msgFeedback':  # 상황판의 다른 서버 호출(메시지함·방문 수 등)은 조용히 거절
            route.fulfill(status=200, body='{"ok":false,"error":"test"}', content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}); return
        reqs.append({'method': r.method, 'ct': r.headers.get('content-type', ''), 'body': r.post_data or ''})
        body = {'ok': False, 'error': 'action', 'message': '모르는 동작이에요.'} if mode['v'] == 'old' else {'ok': True, 'id': 'F1'}
        route.fulfill(status=200, body=json.dumps(body), content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
    b, ctx, pg, errs = mk(p, W, Ht, gas)
    pg.goto(H + '/weather/index.html?sw=off&nodayopen=1&secret=abc#x'); pg.wait_for_timeout(3500)
    check(ev(pg, "typeof JMFeedback==='object'&&!!document.querySelector('#sndMenu .jfb-entry-row')"), f'{tag}: 모듈·설정 줄 있음')
    set_fb(pg, 'server', '')  # 커밋된 설정은 오픈채팅이라, 서버로 보내는 길은 server 로 바꿔서 시험해요
    board_open_settings_fb(pg)
    check(ev(pg, "JMFeedback.isOpen()") and inside(pg, '.jfb-box', W, Ht), f'{tag}: 설정 → 의견 창 열림(화면 안)')
    check(ev(pg, "getComputedStyle(document.querySelector('.jfb-ov')).position==='fixed'"), f'{tag}: 의견 css 적용')
    check('정문학교 상황판' in ev(pg, "document.getElementById('jfbApp').textContent"), f'{tag}: 앱 이름 표시')
    pg.screenshot(path=f'{OUT}/{tag}-board-open.png')
    # 빈 글은 화면에서 막아요
    pg.click('#jfbSend'); pg.wait_for_timeout(200)
    check('써 주세요' in ev(pg, "document.getElementById('jfbNote').textContent") and len(reqs) == 0, f'{tag}: 빈 글은 안 보내고 안내')
    fill_send(pg, 'bug', '버튼이 안 눌려요', '메시지함 이름 지구별'); pg.wait_for_timeout(1200)
    check(len(reqs) == 1, f'{tag}: 서버로 1번 보냄 ({len(reqs)})')
    if reqs:
        r = reqs[0]; bd = json.loads(r['body'] or '{}')
        check(r['method'] == 'POST' and r['ct'].startswith('text/plain'), f'{tag}: POST text/plain(사전 확인 없음) {r["ct"]}')
        check(bd.get('action') == 'msgFeedback' and bd.get('app') == '정문학교 상황판' and bd.get('title') == '설정' and bd.get('kind') == 'bug', f'{tag}: 본문 action·app·title·kind {bd.get("action")},{bd.get("app")},{bd.get("kind")}')
        check(bd.get('message') == '버튼이 안 눌려요' and bd.get('contact') == '메시지함 이름 지구별' and bd.get('website') == '', f'{tag}: 내용·연락처·허니팟 빈칸')
        check(bd.get('page') == H + '/weather/index.html', f'{tag}: 페이지 주소는 물음표·# 앞까지만 ({bd.get("page")})')
        check(isinstance(bd.get('ts'), (int, float)) and len(bd.get('dev', '')) == 24 and bd.get('ua'), f'{tag}: ts·dev·ua')
    txt = ev(pg, "document.getElementById('jfbDoneTxt').textContent")
    check('저장' in txt and ev(pg, "JMFeedback.pending()") == 1, f'{tag}: 옛 서버 → 기기에 저장 안내 ({txt})')
    pg.screenshot(path=f'{OUT}/{tag}-board-queued.png')
    pg.click('.jfb-done .jfb-btn'); pg.wait_for_timeout(200)
    check(not ev(pg, "JMFeedback.isOpen()"), f'{tag}: 닫기')
    # 서버가 새 버전이 되면 다시 보내기
    mode['v'] = 'new'
    ev(pg, "localStorage.setItem('jm-feedback.last', String(Date.now()-120000))")
    left = ev(pg, "JMFeedback.flush()")
    check(left == 0 and len(reqs) == 2 and json.loads(reqs[1]['body']).get('message') == '버튼이 안 눌려요', f'{tag}: 다시 보내기 → 대기열 비움 (남음 {left}, 요청 {len(reqs)})')
    # 다시 열어 바로 성공
    ev(pg, "localStorage.setItem('jm-feedback.last', String(Date.now()-120000))")
    board_open_settings_fb(pg)
    fill_send(pg, 'praise', '날씨 화면이 예뻐요'); pg.wait_for_timeout(1200)
    check('잘 보냈어요' in ev(pg, "document.getElementById('jfbDoneTxt').textContent"), f'{tag}: 성공 안내')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    check(not ev(pg, "JMFeedback.isOpen()"), f'{tag}: Esc 로 닫기')
    check(not errs, f'{tag}: 콘솔 오류 0 {errs[:3]}')
    b.close()

def run_board_mock_small(p, W, Ht, tag):
    b, ctx, pg, errs = mk(p, W, Ht)
    pg.goto(H + '/weather/index.html?sw=off&mockfb'); pg.wait_for_timeout(3500)
    set_fb(pg, 'server', '')  # 바로 적기(서버) 길 시험
    board_open_settings_fb(pg)
    check(inside(pg, '.jfb-box', W, Ht), f'{tag}: 작은 화면에서도 창이 화면 안')
    check(inside(pg, '#jfbSend', W, Ht) or ev(pg, "(function(){var b=document.querySelector('.jfb-box');return b.scrollHeight>b.clientHeight})()"), f'{tag}: 보내기 단추가 보이거나 창 안에서 스크롤')
    pg.screenshot(path=f'{OUT}/{tag}-board-open.png')
    fill_send(pg, 'etc', '작은 화면 시험이에요'); pg.wait_for_timeout(900)
    sent = ev(pg, "JMFeedback._mockSent.slice()")
    check(len(sent) == 1 and sent[0]['app'] == '정문학교 상황판' and sent[0]['kind'] == 'etc', f'{tag}: 시험 서버로 보냄')
    pg.screenshot(path=f'{OUT}/{tag}-board-sent.png')
    check(not errs, f'{tag}: 콘솔 오류 0 {errs[:3]}')
    b.close()

def run_tray(p, W, Ht, tag):
    b, ctx, pg, errs = mk(p, W, Ht)
    pg.goto(H + '/tray/index.html?from=board&mockfb'); pg.wait_for_timeout(2500)
    set_fb(pg, 'server', '')  # 바로 적기(서버) 길 시험
    if ev(pg, "document.getElementById('lvPick').hidden"):
        pg.click('#lvOpen'); pg.wait_for_timeout(400)
    btn = pg.locator('#lvPick .jfb-entry')
    check(btn.count() == 1, f'{tag}: 수준 고르기 창에 의견 단추')
    btn.scroll_into_view_if_needed()
    check(inside(pg, '#lvPick .jfb-entry', W, Ht), f'{tag}: 의견 단추가 화면 안')
    pg.screenshot(path=f'{OUT}/{tag}-tray-pick.png')
    btn.click(); pg.wait_for_timeout(300)
    check(ev(pg, "JMFeedback.isOpen()") and inside(pg, '.jfb-box', W, Ht), f'{tag}: 급식판 의견 창 열림')
    check('급식판 차리기' in ev(pg, "document.getElementById('jfbApp').textContent"), f'{tag}: 급식판 이름')
    pg.screenshot(path=f'{OUT}/{tag}-tray-open.png')
    fill_send(pg, 'wish', '반찬 그림을 더 넣어 주세요'); pg.wait_for_timeout(900)
    sent = ev(pg, "JMFeedback._mockSent.slice()")
    check(len(sent) == 1 and sent[0]['app'] == '급식판 차리기' and sent[0]['title'] == '수준 고르기', f'{tag}: 급식판에서 보냄')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    check(not ev(pg, "JMFeedback.isOpen()") and not ev(pg, "document.getElementById('lvPick').hidden"), f'{tag}: Esc 는 의견 창만 닫아요(수준 창은 그대로)')
    check(not errs, f'{tag}: 콘솔 오류 0 {errs[:3]}')
    b.close()

OC = 'https://open.kakao.com/o/test'
STUB_OPEN = "window.__opened=[];window.open=function(u,t,f){window.__opened.push([String(u),String(t),String(f)]);return null;};"
def open_fb(pg):
    # 설정 메뉴가 이미 열려 있으면 다시 누르지 않아요(#spk 는 열고 닫기)
    row = pg.locator('#sndMenu .jfb-entry-row')
    if not row.is_visible():
        ev(pg, "(function(){try{if(window.JMBoard&&JMBoard.closeModal)JMBoard.closeModal();}catch(e){}})()")
        pg.click('#spk'); pg.wait_for_timeout(400)
    row.scroll_into_view_if_needed(); row.click(); pg.wait_for_timeout(300)

def set_fb(pg, mode, url=OC):
    ev(pg, "(a)=>{window.WEATHER_CONFIG=window.WEATHER_CONFIG||{};window.WEATHER_CONFIG.feedback={mode:a[0],openchatUrl:a[1],apiUrl:''};}", [mode, url])

def run_modes(p, W, Ht, tag):
    """상황판: openchat · both · server 세 화면 + 빈 링크·이상한 주소 대체 + 단독 도구처럼 open() 옵션."""
    b, ctx, pg, errs = mk(p, W, Ht)
    ctx.add_init_script(STUB_OPEN)
    navs = []
    pg.on('framenavigated', lambda f: navs.append(f.url) if f == pg.main_frame else None)
    pg.goto(H + '/weather/index.html?sw=off&mockfb&nodayopen=1'); pg.wait_for_timeout(3500)
    check(ev(pg, "JMFeedback.mode()") == 'openchat' and ev(pg, "JMFeedback.openchatUrl()") == 'https://open.kakao.com/o/sm3JMk0i', f'{tag}: 커밋된 설정 → openchat(지구별 LAB 링크)')
    # 1) openchat
    set_fb(pg, 'openchat')
    open_fb(pg)
    check(ev(pg, "JMFeedback.isOpen() && document.getElementById('jfbOv').getAttribute('data-mode')==='openchat'"), f'{tag}: openchat 창 열림')
    check(ev(pg, "!document.getElementById('jfbOc').hidden && document.getElementById('jfbForm').hidden && document.getElementById('jfbOr').hidden && !document.getElementById('jfbOcRow').hidden"), f'{tag}: openchat → 오픈채팅만(바로 적기 숨김·닫기 줄 보임)')
    check(inside(pg, '#jfbOcBtn', W, Ht) and inside(pg, '.jfb-box', W, Ht), f'{tag}: 큰 오픈채팅 단추가 화면 안')
    txt = ev(pg, "document.getElementById('jfbOc').innerText")
    check('카카오톡 오픈채팅 「지구별 LAB」 열기' in txt and '정문학교 상황판을 쓰다가' in txt and '익명 프로필' in txt and '앱 정보 복사' in txt, f'{tag}: 단추·안내 멘트·복사 단추 글')
    info = ev(pg, "document.getElementById('jfbOcInfo').textContent")
    check(info == '[정문학교 상황판] 페이지: 설정 · ' + H + '/weather/index.html', f'{tag}: 앱 정보 문구(물음표 뒤 없음) {info}')
    check(ev(pg, "document.activeElement && document.activeElement.id") == 'jfbOcBtn', f'{tag}: 오픈채팅 단추에 초점')
    pg.screenshot(path=f'{OUT}/{tag}-mode-openchat.png')
    pg.click('#jfbOcBtn'); pg.wait_for_timeout(300)
    op = ev(pg, "window.__opened.slice()")
    check(len(op) == 1 and op[0][0] == OC and op[0][1] == '_blank' and 'noopener' in op[0][2], f'{tag}: 단추 → 새 창 열기 호출(가짜) {op}')
    check(all('open.kakao.com' not in u for u in navs), f'{tag}: 실제로 이동하지 않음')
    check('새 창' in ev(pg, "document.getElementById('jfbOcNote').textContent"), f'{tag}: 열었다는 안내')
    pg.click('#jfbOc [data-jfb="copy"]'); pg.wait_for_timeout(300)
    check('복사했어요' in ev(pg, "document.getElementById('jfbOcNote').textContent"), f'{tag}: 앱 정보 복사 안내')
    pg.screenshot(path=f'{OUT}/{tag}-mode-openchat-copied.png')
    pg.click('#jfbOcRow [data-jfb="close"]'); pg.wait_for_timeout(200)
    check(not ev(pg, "JMFeedback.isOpen()"), f'{tag}: openchat 닫기')
    # 2) both
    set_fb(pg, 'both')
    open_fb(pg)
    check(ev(pg, "!document.getElementById('jfbOc').hidden && !document.getElementById('jfbForm').hidden && !document.getElementById('jfbOr').hidden && document.getElementById('jfbOcRow').hidden"), f'{tag}: both → 위 오픈채팅 + 아래 바로 적기')
    check(ev(pg, "document.getElementById('jfbOc').getBoundingClientRect().top < document.getElementById('jfbForm').getBoundingClientRect().top"), f'{tag}: 오픈채팅이 위')
    check('바로 적기' in ev(pg, "document.getElementById('jfbOr').textContent"), f'{tag}: 「또는 여기에 바로 적기」')
    pg.screenshot(path=f'{OUT}/{tag}-mode-both.png')
    pg.click('#jfbOcBtn'); pg.wait_for_timeout(200)
    check(len(ev(pg, "window.__opened")) == 2, f'{tag}: both 에서도 새 창 열기')
    ev(pg, "localStorage.setItem('jm-feedback.last', String(Date.now()-120000))")
    fill_send(pg, 'wish', 'both 모드 바로 적기'); pg.wait_for_timeout(900)
    sent = ev(pg, "JMFeedback._mockSent.slice()")
    check(len(sent) == 1 and sent[0]['message'] == 'both 모드 바로 적기', f'{tag}: both 에서 바로 적기도 보냄')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    # 3) server
    set_fb(pg, 'server')
    open_fb(pg)
    check(ev(pg, "document.getElementById('jfbOc').hidden && !document.getElementById('jfbForm').hidden && document.getElementById('jfbOr').hidden"), f'{tag}: server → 지금처럼 바로 적기만')
    check(ev(pg, "document.activeElement && document.activeElement.id") == 'jfbText', f'{tag}: server 는 글 칸에 초점')
    pg.screenshot(path=f'{OUT}/{tag}-mode-server.png')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    # 빈 링크 · 이상한 주소 → 서버 방식
    for mode, url, nm in [('openchat', '', '빈 링크'), ('both', 'https://evil.test/o/x', '이상한 주소')]:
        set_fb(pg, mode, url); open_fb(pg)
        check(ev(pg, "document.getElementById('jfbOv').getAttribute('data-mode')") == 'server' and ev(pg, "document.getElementById('jfbOc').hidden"), f'{tag}: {nm} → 서버 방식')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    # 단독 도구처럼: config 는 server 인데 open() 옵션으로 오픈채팅
    set_fb(pg, 'server', '')
    ev(pg, "(u)=>JMFeedback.open({app:'글자 짝꿍',title:'만들기',mode:'openchat',openchatUrl:u})", OC); pg.wait_for_timeout(200)
    check(ev(pg, "document.getElementById('jfbOv').getAttribute('data-mode')") == 'openchat' and '[글자 짝꿍] 페이지: 만들기' in ev(pg, "document.getElementById('jfbOcInfo').textContent"), f'{tag}: open() 옵션 mode·openchatUrl')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    check(len(ev(pg, "window.__opened")) == 2, f'{tag}: 새 창 호출은 단추 누를 때만(2번)')
    check(not errs, f'{tag}: 콘솔 오류 0 {errs[:3]}')
    b.close()

def run_tray_openchat(p, W, Ht, tag):
    b, ctx, pg, errs = mk(p, W, Ht)
    ctx.add_init_script(STUB_OPEN)
    pg.goto(H + '/tray/index.html?from=board&mockfb'); pg.wait_for_timeout(2500)
    set_fb(pg, 'openchat')
    if ev(pg, "document.getElementById('lvPick').hidden"):
        pg.click('#lvOpen'); pg.wait_for_timeout(400)
    btn = pg.locator('#lvPick .jfb-entry'); btn.scroll_into_view_if_needed(); btn.click(); pg.wait_for_timeout(300)
    check(ev(pg, "document.getElementById('jfbOv').getAttribute('data-mode')") == 'openchat' and inside(pg, '#jfbOcBtn', W, Ht), f'{tag}: 급식판 openchat 창(단추 화면 안)')
    pg.screenshot(path=f'{OUT}/{tag}-tray-openchat.png')
    pg.click('#jfbOcBtn'); pg.wait_for_timeout(200)
    check(ev(pg, "window.__opened.length===1 && window.__opened[0][0]") == OC, f'{tag}: 급식판 새 창 열기 호출')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    check(not ev(pg, "JMFeedback.isOpen()") and not ev(pg, "document.getElementById('lvPick').hidden"), f'{tag}: Esc 는 의견 창만')
    check(not errs, f'{tag}: 콘솔 오류 0 {errs[:3]}')
    b.close()

SEED = """(function(){var t=Date.now();localStorage.setItem('jm-weather.mockmsg.db', JSON.stringify({users:{},msgs:[],sess:{},rev:'1',seq:5,
 fb:[{id:'Fa1',t:t-3600000,app:'글자 짝꿍',kind:'wish',title:'만들기',text:'사진을 두 장 올리고 싶어요',contact:'',page:'https://viceom81.github.io/meal-tray/hangul/',ua:'Mozilla/5.0 시험',ts:t,dev:'ab12cd34ef',read:0},
     {id:'Fa2',t:t-7200000,app:'급식판 차리기',kind:'bug',title:'수준 고르기',text:'따라 쓰기 칸이 잘려요',contact:'메신저 김OO',page:'https://viceom81.github.io/meal-tray/tray/',ua:'',ts:t,dev:'99aa88bb77',read:0},
     {id:'Fa3',t:t-86400000,app:'글자 짝꿍',kind:'praise',title:'',text:'아이들이 정말 좋아해요',contact:'',page:'',ua:'',ts:0,dev:'ab12cd34ef',read:t-80000000}]}));
 localStorage.removeItem('jm-weather.msg.atk');})()"""

def run_admin(p, W, Ht, tag):
    b, ctx, pg, errs = mk(p, W, Ht)
    ctx.add_init_script("if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');" + SEED + "}")
    pg.on('dialog', lambda d: d.accept())
    pg.goto(H + '/weather/index.html?sw=off&mockmsg&mockfb=msg'); pg.wait_for_timeout(3500)
    ev(pg, "(function(){try{if(window.JMBoard&&JMBoard.closeModal)JMBoard.closeModal();}catch(e){}})()")
    ev(pg, "SuggestBox.open()"); pg.wait_for_timeout(500)
    pg.click('#sgMsgRoot [data-act="toLogin"]'); pg.wait_for_timeout(200)
    pg.fill('#mbPin', '246810'); pg.click('#mbLogin'); pg.wait_for_timeout(1200)
    check(ev(pg, "MsgBox.isAdmin()"), f'{tag}: 메시지함 관리자 로그인(시험 PIN)')
    set_fb(pg, 'openchat')
    tab = pg.locator('#mbTabs [data-f="fb"]')
    check(tab.count() == 1 and '앱 의견' in tab.inner_text() and '2' in tab.inner_text(), f'{tag}: 「💬 앱 의견」 칸 + 안 읽음 2 ({tab.inner_text() if tab.count() else "-"})')
    check(ev(pg, "MsgBox.badge()") >= 2, f'{tag}: 배지에 앱 의견 안 읽음 포함')
    tab.click(); pg.wait_for_timeout(300)
    rows = ev(pg, "document.querySelectorAll('#mbList .mb-fbrow').length")
    check(rows == 3, f'{tag}: 의견 3개 목록 ({rows})')
    check('지금은 오픈채팅으로 의견을 받아요' in ev(pg, "(document.querySelector('#mbFbBar .mb-fbmode')||{}).textContent||''"), f'{tag}: openchat 모드 → 「앱 의견」 위 안내')
    check(ev(pg, "!document.getElementById('mbFbBar').hidden && document.querySelectorAll('#mbFbBar [data-act=fbApp]').length===3"), f'{tag}: 앱별 거르기(모든 앱·글자 짝꿍·급식판)')
    pg.screenshot(path=f'{OUT}/{tag}-admin-fb.png')
    pg.click('#mbFbBar [data-app="급식판 차리기"]'); pg.wait_for_timeout(200)
    check(ev(pg, "document.querySelectorAll('#mbList .mb-fbrow').length") == 1, f'{tag}: 급식판만 거르기')
    pg.click('#mbFbBar [data-app=""]'); pg.wait_for_timeout(200)
    pg.click('#mbList [data-id="Fa1"]'); pg.wait_for_timeout(600)
    det = ev(pg, "document.getElementById('mbDetail').innerText")
    check('사진을 두 장' in det and '글자 짝꿍' in det and '바라는 기능' in det and 'viceom81.github.io/meal-tray/hangul/' in det, f'{tag}: 자세히(내용·앱·종류·페이지)')
    check(ev(pg, "!document.querySelector('#mbList [data-id=Fa1]').classList.contains('unread')"), f'{tag}: 열면 읽음')
    pg.screenshot(path=f'{OUT}/{tag}-admin-fb-detail.png')
    pg.click('#mbDetail [data-act="fbUnread"]'); pg.wait_for_timeout(700)
    check(ev(pg, "document.querySelector('#mbList [data-id=Fa1]').classList.contains('unread')"), f'{tag}: 안 읽음으로')
    pg.click('#mbList [data-id="Fa2"]'); pg.wait_for_timeout(500)
    pg.click('#mbDetail [data-act="fbDel"]'); pg.wait_for_timeout(900)
    check(ev(pg, "document.querySelectorAll('#mbList .mb-fbrow').length") == 2 and not ev(pg, "!!document.querySelector('#mbList [data-id=Fa2]')"), f'{tag}: 확인 뒤 삭제')
    db = ev(pg, "JSON.parse(localStorage.getItem('jm-weather.mockmsg.db')).fb.filter(function(f){return f.id==='Fa2'})[0]")
    check(db and db.get('del') == 1, f'{tag}: 시험 서버에 삭제 표시')
    # 앱에서 보낸 의견이 관리자 칸에 들어와요(?mockfb=msg → 같은 시험 서버)
    ev(pg, "localStorage.setItem('jm-feedback.last', String(Date.now()-120000))")
    r = ev(pg, "JMFeedback.submit({app:'정문학교 상황판',title:'설정',kind:'bug',message:'관리자 칸 연결 시험'})")
    check(r.get('what') == 'sent', f'{tag}: 시험 서버로 의견 보냄 {r}')
    pg.click('#sgMsgRoot [data-act="reload"]'); pg.wait_for_timeout(1000)
    check('관리자 칸 연결 시험' in ev(pg, "document.getElementById('mbList').innerText"), f'{tag}: 보낸 의견이 「앱 의견」 목록에 보여요')
    set_fb(pg, 'server', '')
    pg.click('#mbTabs [data-f="all"]'); pg.wait_for_timeout(200); pg.click('#mbTabs [data-f="fb"]'); pg.wait_for_timeout(300)
    check(not ev(pg, "!!document.querySelector('#mbFbBar .mb-fbmode')"), f'{tag}: server 모드면 안내 없음')
    # 다른 칸으로 가면 원래 메시지 목록
    pg.click('#mbTabs [data-f="all"]'); pg.wait_for_timeout(300)
    check(ev(pg, "document.getElementById('mbFbBar').hidden && !document.querySelector('#mbList .mb-fbrow')"), f'{tag}: 전체 칸은 메시지 목록 그대로')
    check(not errs, f'{tag}: 콘솔 오류 0 {errs[:3]}')
    b.close()

def run_admin_old(p, W, Ht, tag):
    b, ctx, pg, errs = mk(p, W, Ht)
    ctx.add_init_script("if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');" + SEED + "}")
    pg.goto(H + '/weather/index.html?sw=off&mockmsg&mocknote=old'); pg.wait_for_timeout(3000)
    ev(pg, "(function(){try{if(window.JMBoard&&JMBoard.closeModal)JMBoard.closeModal();}catch(e){}})()")
    ev(pg, "SuggestBox.open()"); pg.wait_for_timeout(400)
    pg.click('#sgMsgRoot [data-act="toLogin"]'); pg.fill('#mbPin', '246810'); pg.click('#mbLogin'); pg.wait_for_timeout(1200)
    pg.click('#mbTabs [data-f="fb"]'); pg.wait_for_timeout(300)
    check('서버를 새 버전으로' in ev(pg, "document.getElementById('mbList').innerText"), f'{tag}: 재배포 전 서버면 「서버 업데이트」 안내')
    check(not errs, f'{tag}: 콘솔 오류 0 {errs[:3]}')
    b.close()

with sync_playwright() as p:
    run_board_real(p, 1920, 1080, 'L')
    run_board_mock_small(p, 844, 390, 'S')
    run_tray(p, 1920, 1080, 'L')
    run_tray(p, 844, 390, 'S')
    run_admin(p, 1920, 1080, 'L')
    run_admin(p, 844, 390, 'S')
    run_admin_old(p, 1920, 1080, 'L')
    run_modes(p, 1920, 1080, 'L')
    run_modes(p, 844, 390, 'S')
    run_tray_openchat(p, 1920, 1080, 'L')
    run_tray_openchat(p, 844, 390, 'S')

print('\n' + ('실패 %d개' % len(fails) if fails else '모두 통과') + ' · 화면: ' + OUT)
sys.exit(1 if fails else 0)
