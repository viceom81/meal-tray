# 에이랩 단독 페이지(weather/gallery/) 화면 점검: python3 weather/test/gallery/page.pw.py [출력폴더]
#  진짜 서버는 부르지 않아요(목록·올리기 모두 route 가짜 응답). 127.0.0.1 = 에이랩, localhost = 업무 홈 흉내(서로 다른 출처).
#  ① 링크·html 올리기(성공·점검 실패·서버 오류) ② 다른 출처의 sandbox iframe 안에서 같은 일 + postMessage ③ 저장 막힘 ④ ?app= ⑤ 상황판 안 에이랩 ⑥ 콘솔 오류·전송량
import os, sys, json, threading, functools, http.server, hashlib
from playwright.sync_api import sync_playwright
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/alab_page'); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        if self.path.startswith('/__host'): # 업무 홈 흉내: 안쪽 주소는 # 뒤
            b = ('<!doctype html><meta charset=utf-8><title>host</title><style>html,body{margin:0;height:100%}iframe{width:100%;height:100%;border:0;display:block}</style><script>var got=[];addEventListener("message",function(e){got.push({o:e.origin,d:e.data})});addEventListener("DOMContentLoaded",function(){var f=document.createElement("iframe");f.setAttribute("sandbox","allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads");f.src=location.hash.slice(1);document.body.appendChild(f)})</script><body>').encode()
            self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.end_headers(); self.wfile.write(b); return
        super().do_GET()
srv = http.server.ThreadingHTTPServer(('0.0.0.0', 0), functools.partial(H, directory=ROOT)); PORT = srv.server_port
threading.Thread(target=srv.serve_forever, daemon=True).start()
LAB = 'http://127.0.0.1:%d/weather/gallery/' % PORT; HOST = 'http://localhost:%d/__host#' % PORT; BOARD = 'http://127.0.0.1:%d/weather/?mock=1&date=2026-12-08&time=08:30' % PORT
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m, flush=True)
    if not c: fails.append(m)
APP_HTML = '<!doctype html><meta charset="utf-8"><body style="font:40px sans-serif;background:#FFF8E8"><h1 id="t">동전 세기</h1><button onclick="t.textContent=\'눌렀어요\'">눌러요</button>'
def app(i, **k): return dict(dict(id=i, title='작품 ' + i, desc='1부터 10까지 세어 봐요', how='열기를 눌러요', author='시험', authorShown=True, subjects=['math'], grades=['초5~6'], tags=[], file='apps/%s/app.html.txt' % i, thumb='preset:num', bytes=len(APP_HTML.encode()), sha256=hashlib.sha256(APP_HTML.encode()).hexdigest(), version=1, created='2026-12-01', updated='2026-12-01', status='published'), **k)
INDEX = {'v': 1, 'updated': '2026-12-08', 'apps': [app('g-html-01'), app('g-bad-sha', sha256='0' * 64), app('g-link-01', type='link', url='https://padlet.com/example/a', file='')] + [app('g-more-%02d' % n) for n in range(9)]}
state = {'mode': 'ok', 'posts': []}
CORS = {'Access-Control-Allow-Origin': '*'}
def ext(route):
    u = route.request.url; p = u.split('?')[0]
    if p.startswith('https://viceom81.github.io/jm-gallery/'):
        n = p.split('jm-gallery/')[1]
        if n == 'index.json': return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps(INDEX))
        if n == 'links.json': return route.fulfill(status=200, headers=CORS, content_type='application/json', body='{"v":1,"links":[]}')
        if n == 'rules.json': return route.fulfill(status=200, headers=CORS, content_type='application/json', body=open(ROOT + '/weather/gallery/rules.json', encoding='utf-8').read())
        if n == 'covers/catalog.json': return route.fulfill(status=200, headers=CORS, content_type='application/json', body='{"items":{}}')
        if n.endswith('.html.txt'): return route.fulfill(status=200, headers=CORS, content_type='text/plain; charset=utf-8', body=APP_HTML)
        return route.fulfill(status=404, headers=CORS, body='')
    if p.startswith('https://script.google.com/') and route.request.method == 'POST':
        b = json.loads(route.request.post_data or '{}')
        if b.get('action') == 'galleryBlocklist': return route.fulfill(status=200, headers=CORS, content_type='application/json', body='{"ok":true,"ids":[],"likes":{"g-html-01":3,"g-more-00":0,"g-more-01":"<b>x"}}')
        if b.get('action') == 'galleryUpload':
            state['posts'].append(b)
            if state['mode'] == 'err': r = {'ok': False, 'error': 'server', 'message': '서버에서 문제가 생겼어요(시험).'}
            elif state['mode'] == 'block': r = {'ok': False, 'error': 'block', 'message': '자동 점검에서 걸린 곳이 있어요. 고친 뒤 다시 올려 주세요.'}
            else: r = {'ok': True, 'id': 'g-new-1', 'status': 'published' if b.get('type') == 'link' else 'pending', 'message': ''}
            return route.fulfill(status=200, headers=CORS, content_type='application/json', body=json.dumps(r))
        return route.fulfill(status=200, headers=CORS, content_type='application/json', body='{"ok":false}')
    route.abort()
NOSTORE = "for (const n of ['localStorage','sessionStorage']) Object.defineProperty(window, n, {configurable:true, get(){ throw new DOMException('denied','SecurityError') }})"
def new(b, W, H_, init=None, sw='allow'): # 이 페이지는 서비스 워커를 등록하지 않아요(상황판만 막아요)
    c = b.new_context(viewport={'width': W, 'height': H_}, has_touch=W < 500, service_workers=sw)
    if init: c.add_init_script(init)
    c.route(lambda u: not (u.startswith('http://127.0.0.1') or u.startswith('http://localhost')), ext)
    pg = c.new_page(); errs = []; reqs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('response', lambda r: reqs.append(r)); return c, pg, errs, reqs
def fill(f, link):
    f.locator('.gl-choice').nth(1 if link else 0).click()
    if link: f.locator('#fLinkUrl').fill('https://padlet.com/example/number-play')
    f.locator('#fTitle').fill('숫자 놀이'); f.locator('#fDesc').fill('1부터 10까지 세어 봐요'); f.locator('#fName').fill('시험선생')
def pick(f, html): f.locator('#glFile').set_input_files({'name': 'coin.html', 'mimeType': 'text/html', 'buffer': html.encode()}); f.locator('.gl-one-chk').wait_for()
def flow(pg, f, tg, embed=False):
    msgs = lambda: pg.evaluate('got') if embed else []
    state['posts'].clear(); state['mode'] = 'ok'
    f.locator('.gl-choice').first.wait_for(); pg.screenshot(path='%s/%s_choose.png' % (OUT, tg))
    # 링크: 위험 주소 → 막힘, 서버 오류 → 안내, 성공
    fill(f, True); f.locator('#fLinkUrl').fill('http://padlet.com/a'); f.locator('[data-act=final]').click()
    check(f.locator('#glNext').is_disabled(), tg + ' 링크: http 주소면 올리기 막힘')
    f.locator('#fLinkUrl').fill('https://padlet.com/example/number-play'); pg.screenshot(path='%s/%s_link.png' % (OUT, tg))
    state['mode'] = 'err'; f.locator('#glNext').click(); f.locator('#glMsg', has_text='서버에서 문제').wait_for()
    check(msgs() == [], tg + ' 링크: 서버 오류면 안내하고 알림은 안 보냄')
    state['mode'] = 'ok'; f.locator('#glNext').click(); f.locator('.gl-wait').wait_for()
    check('전시관에 걸렸어요' in f.locator('.gl-wait').inner_text(), tg + ' 링크: 바로 공개 완료 화면'); pg.screenshot(path='%s/%s_link_done.png' % (OUT, tg))
    check(state['posts'][-1]['type'] == 'link' and 'html' not in state['posts'][-1], tg + ' 링크: 주소만 보냄')
    # html: 자동 점검 실패 → 막힘, 화면 찍기, 서버 점검 실패, 끊김, 성공
    f.locator('[data-act=again]').click(); fill(f, False)
    pick(f, '<!doctype html><script>fetch("https://evil.example/x")</script>'); check(f.locator('.gl-one-chk.no').count() == 1 and f.locator('#glNext').is_disabled(), tg + ' html: 자동 점검에서 걸리면 막힘')
    pick(f, APP_HTML); check(f.locator('.gl-one-chk.ok').count() == 1, tg + ' html: 자동 점검 통과')
    f.locator('[data-act=capture]').click(); f.locator('#glCapNow:not([disabled])').wait_for(); pg.wait_for_timeout(500); pg.screenshot(path='%s/%s_capture.png' % (OUT, tg))
    f.locator('#glCapNow').click()
    try: f.locator('.gl-thbox > img[alt="내 대표 그림"]').wait_for(timeout=12000); ok = True
    except Exception: ok = False
    check(ok, tg + ' html: 「화면으로 찍기」로 대표 그림')
    if not f.locator('[data-act=final]').get_attribute('aria-checked') == 'true': f.locator('[data-act=final]').click()
    pg.screenshot(path='%s/%s_html.png' % (OUT, tg))
    state['mode'] = 'block'; f.locator('#glNext').click(); f.locator('#glMsg', has_text='자동 점검').wait_for(); check(True, tg + ' html: 서버 점검 실패 안내')
    state['mode'] = 'ok'; f.locator('#glNext').click(); f.locator('.gl-wait').wait_for()
    check('승인을 기다려요' in f.locator('.gl-wait').inner_text(), tg + ' html: 승인 기다림 완료 화면'); pg.screenshot(path='%s/%s_html_done.png' % (OUT, tg))
    P = state['posts'][-1]; check(bool(P.get('html')) and (P['meta']['thumb'] or {}).get('kind') == 'image', tg + ' html: 파일 + 찍은 그림을 보냄')
    check(len(set(x['tok'] for x in state['posts'])) == 1, tg + ' 기기 열쇠가 같은 창에서 같음')
    if embed:
        want = [{'type': 'jm-alab', 'event': 'uploaded', 'status': s} for s in ('published', 'pending')]
        check([m['d'] for m in msgs()] == want and all(m['o'] == 'http://127.0.0.1:%d' % PORT for m in msgs()), tg + ' 부모가 받은 알림: ' + json.dumps(msgs()))
def fit(f): return f.locator('html').evaluate("e=>[e.scrollWidth<=innerWidth, [...document.querySelectorAll('.gl-foot,.gl-choose,.gl-tabs,.gl-filters,.gl-pane')].every(x=>{const r=x.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1})]")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for (W, H_) in [(1366, 768), (1920, 1080), (390, 844)]:
        tg = 'page_%d' % W; c, pg, errs, reqs = new(b, W, H_)
        pg.goto(LAB); pg.locator('.gl-card').first.wait_for(); pg.wait_for_timeout(700); pg.screenshot(path='%s/%s_shelf.png' % (OUT, tg))
        if W == 1366:
            own = [r for r in reqs if '127.0.0.1' in r.url]; by = sum(len(r.body()) for r in own if r.status == 200)
            print('info 전시관 첫 화면: 우리 파일 %d개 %dKB(압축 전), 바깥 요청 %d개' % (len(own), by // 1024, len(reqs) - len(own)))
            for r in own: print('     ', r.url.split('/weather/')[1].split('?')[0], len(r.body()) // 1024, 'KB', r.status)
        check(pg.locator('.gl-like').count() == 1 and '3' in pg.locator('.gl-card[data-id=g-html-01] .gl-like').inner_text(), tg + ' 유용해요 수: 받은 카드에만 보이고 0·이상한 값은 안 보임')
        check(all(fit(pg)), tg + ' 가로 넘침 없음'); check(all(r.status < 400 for r in reqs), tg + ' 못 찾은 파일 없음 ' + str([r.url for r in reqs if r.status >= 400]))
        pg.keyboard.press('Escape'); check(pg.locator('.gl-card').first.is_visible(), tg + ' Esc 를 눌러도 빈 화면이 되지 않음')
        pg.goto(LAB + '?tab=upload'); flow(pg, pg, tg); check(all(fit(pg)), tg + ' 올리기 가로 넘침 없음')
        check(errs == [], tg + ' 콘솔 오류 0 ' + str(errs)); c.close()
    # ② 다른 출처 sandbox iframe · ③ 저장 막힘
    for (tg, W, H_, init) in [('embed_1366', 1366, 768, None), ('embed_390', 390, 844, None), ('nostore_1366', 1366, 768, NOSTORE)]:
        c, pg, errs, reqs = new(b, W, H_, init)
        pg.goto(HOST + LAB + '?embed=1&tab=upload'); f = pg.frame_locator('iframe').first
        flow(pg, f, tg, True)
        check(f.locator('.gp-top').is_hidden() and f.locator('.gl-x').is_hidden(), tg + ' 자체 닫기·위쪽 줄 없음')
        check(f.locator('#gpNote').is_visible() == bool(init), tg + ' 저장 막힘 안내 표시=' + str(bool(init)))
        with pg.expect_file_chooser() as fc:
            f.locator('[data-act=again]').click(); f.locator('.gl-choice').first.click(); f.locator('#glDrop [data-act=pickfile]').click()
        check(fc.value is not None, tg + ' 파일 고르기 창이 열림')
        f.locator('#glDrop').evaluate("(d,h)=>{const t=new DataTransfer();t.items.add(new File([h],'drop.html',{type:'text/html'}));d.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:t}))}", APP_HTML)
        f.locator('.gl-one-chk.ok').wait_for(); check(True, tg + ' 끌어다 놓기')
        f.locator('[data-t=shelf]').first.click(); f.locator('.gl-card[data-id=g-link-01]').click()
        with c.expect_page() as np_: f.locator('.gl-actions [data-act=linkopen]').click()
        check(np_.value is not None, tg + ' 링크 작품이 새 탭으로 열림'); np_.value.close()
        e2 = [e for e in errs if 'ERR_FAILED' not in e]; check(e2 == [], tg + ' 콘솔 오류 0 ' + str(e2)); c.close()
    # ④ ?app=
    for (q, want) in [('g-html-01', 'run'), ('g-link-01', 'detail'), ('g-none-99', 'none'), ('g-bad-sha', 'sha'), ('../x"<b>', 'none')]:
        c, pg, errs, reqs = new(b, 1366, 768); from_ = __import__('urllib.parse').parse.quote(q)
        pg.goto(HOST + LAB + '?embed=1&app=' + from_); f = pg.frame_locator('iframe').first
        if want == 'run':
            i = f.locator('.gl-runbody iframe'); i.wait_for(); g = f.frame_locator('.gl-runbody iframe'); g.locator('button').click()
            check(g.locator('#t').inner_text() == '눌렀어요' and i.get_attribute('sandbox') == 'allow-scripts allow-modals', 'app html: 격리 창에서 바로 실행')
            pg.screenshot(path=OUT + '/app_run.png'); f.locator('[data-act=runclose]').click(); check(f.locator('.gl-detail').is_visible(), 'app html: 닫으면 상세 화면'); pg.screenshot(path=OUT + '/app_detail.png')
        elif want == 'detail': f.locator('.gl-actions [data-act=linkopen]').wait_for(); check(f.locator('.gl-run').count() == 0, 'app 링크: 상세 화면')
        elif want == 'sha': f.locator('.gl-runbody .err').wait_for(); check('파일이 달라졌어요' in f.locator('.gl-runbody').inner_text(), 'app: 파일이 바뀌면 안 열림')
        else: f.locator('#gpNote').wait_for(); f.locator('.gl-card').first.wait_for(); check(True, 'app 없음/이상한 값(%s): 안내 + 전시관' % q)
        check(errs == [], 'app %s 콘솔 오류 0 %s' % (q, errs)); c.close()
    # 배봉초·모르는 학교
    c, pg, errs, reqs = new(b, 1366, 768); pg.goto(LAB + '?school=baebong&tab=upload'); pg.locator('.gl-choice').first.wait_for()
    check(pg.evaluate('JMSchool.id') == 'baebong', '배봉초: 올리기가 열림(수업·업무 두 줄은 levels.pw.py)'); pg.locator('[data-t=shelf]').click(); pg.locator('.gl-card').first.wait_for()
    pg.wait_for_timeout(700); check(pg.locator('.gl-like').count() == 0, '배봉초: 정문 업무 홈의 유용해요 수는 안 보임')
    check(errs == [], '배봉초 콘솔 오류 0 ' + str(errs)); c.close()
    # ⑤ 상황판 안의 에이랩
    c, pg, errs, reqs = new(b, 1920, 1080, sw='block'); pg.goto(BOARD); pg.wait_for_function('window.JMGallery&&window.JMBoard'); pg.wait_for_timeout(2500)
    pg.evaluate("window.got=[];addEventListener('message',e=>{if(e.data&&e.data.type==='jm-alab')got.push(1)});JMGallery.open('upload')"); pg.locator('.gl-choice').first.wait_for(); pg.wait_for_timeout(500); pg.screenshot(path=OUT + '/board_choose.png')
    r = pg.locator('.gl-box').evaluate('e=>[e.offsetLeft,e.offsetTop,e.offsetWidth,getComputedStyle(e).zoom]'); check(r[0] == 110 and r[2] == 1700 and r[3] == '1', '상황판: 창 크기 그대로 ' + str(r))
    fill(pg, True); pg.locator('[data-act=final]').click(); pg.locator('#glNext').click(); pg.locator('.gl-wait').wait_for(); check(pg.evaluate('got.length') == 0, '상황판: 올리기 완료, 바깥 알림 없음')
    pg.locator('.gl-x').click(); check(pg.evaluate("document.getElementById('galleryOv').hidden && !JMGallery.isOpen()"), '상황판: 닫기 단추로 창이 닫힘')
    bad = [e for e in errs if 'ERR_' not in e and 'Failed to load' not in e]; check(bad == [], '상황판 콘솔 오류 0 ' + str(bad)); c.close()
    b.close()
print('실패 %d건' % len(fails), fails); sys.exit(1 if fails else 0)
