# 「정문 PBS 게시판」 점검(playwright): python3 weather/test/pbs/pbs.pw.py [출력폴더]   (기본 /tmp/pbs_shots)
#  ① 정문: 기둥 벽에 게시판이 보이고 표지 썸네일이 보임(이름표·달 스티커), 첫 화면에는 쪽 이미지(p*.webp)·PDF 요청이 없음(지연 로딩)
#  ② 썸네일 누르면 바로 큰 창 + 1쪽 이미지(창 이름 pbs), PDF 원본 열기(새 탭·rel noopener)·PDF 받기(download) 링크
#  ③ 다음/이전·쪽 번호·방향키·밀어 넘기기, 끝쪽에서 「처음」, 닫기(✕·바깥), 다시 열면 1쪽
#  ④ 배봉(?school=baebong): 게시판 없음·pbs 요청 0 · 정문 기존 화면 그대로(무대 안 다른 요소 자리 변화 없음)·콘솔 오류 0
#  ⑤ 데스크톱 1920×1080 · 폰 세로 540×1200 · 폰 가로 · 폴드 1820×2048 에서 게시판·창이 화면 안
import os, sys, mimetypes, json, re
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/pbs_shots')
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
REQ = []
def serve(route):
    REQ.append(route.request.url)
    u = unquote(route.request.url.split('?')[0].replace('http://wt.test', '')); fp = ROOT + u
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
def ctxnew(b, W, H, touch=False):
    c = b.new_context(viewport={'width': W, 'height': H}, has_touch=touch, service_workers='block', locale='ko-KR', accept_downloads=True)
    c.route('http://wt.test/**', serve)
    c.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
    return c
def real_errs(errs): return [e for e in errs if 'Failed to load resource' not in e and 'net::ERR' not in e]
Q = 'date=2026-12-08&time=09:10'
URL = 'http://wt.test/weather/index.html?' + Q
BOARD = "(()=>{const r=document.getElementById('pbsBoard');if(!r||r.hidden)return null;const h=r.querySelector('.hit'),b=h.getBoundingClientRect(),i=r.querySelector('.pb-s.on');return {x:b.left,y:b.top,w:b.width,h:b.height,thumb:i.complete&&i.naturalWidth,head:r.querySelector('.pb-head').textContent,rule:r.querySelector('.pb-rule').textContent,dots:r.querySelectorAll('.pb-dots b').length,chip:r.querySelector('.pb-chip').textContent,aria:h.getAttribute('aria-label'),vw:innerWidth,vh:innerHeight}})()"
MODAL = "(()=>{const m=document.getElementById('modal');if(m.hidden)return null;const b=document.getElementById('modalBox').getBoundingClientRect(),i=document.querySelector('.pbs-img');return {x:b.left,y:b.top,w:b.width,h:b.height,name:JMBoard.modalName(),src:i&&i.getAttribute('src'),nat:i&&i.complete&&i.naturalWidth,alt:i&&i.alt,count:(document.querySelector('.pbs-count')||{}).textContent,prevDis:(document.querySelector('.pbs-nav.prev')||{}).disabled,nextTxt:(document.querySelector('.pbs-nav.next')||{}).textContent,vw:innerWidth,vh:innerHeight}})()"
STAGE_RECTS = "(()=>{const o={};document.querySelectorAll('#stage > *').forEach(e=>{const b=e.getBoundingClientRect();o[e.id||e.className||e.tagName]=[Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)]});return o})()"
def settle(pg, ms=5500): pg.wait_for_timeout(ms)
with sync_playwright() as p:
    b = p.chromium.launch()
    # ───── ① 정문 1920 ─────
    c = ctxnew(b, 1920, 1080); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    REQ.clear(); pg.goto(URL); pg.wait_for_timeout(900)
    check(not any('/pbs/' in u for u in REQ), '① 첫 화면 0.9초: pbs 요청 없음(한가할 때 받음)')
    settle(pg)
    bd = pg.evaluate(BOARD)
    check(bd is not None and bd['thumb'] == 240, '① 벽걸이 세로 모니터 + 1쪽 작은 그림(240px webp)이 보임')
    check(bd and bd['head'] == '정문 PBS · 12월' and bd['rule'] == '식사도구로 스스로(바르게) 먹어요' and bd['dots'] == 4 and bd['chip'] == '눌러서 보기', '① 헤더·이달의 학교규칙·쪽 점 4개·「눌러서 보기」: %s' % str(bd and (bd['head'], bd['rule'])))
    check(bd and '정문 PBS 게시판' in bd['aria'] and '눌러서' in bd['aria'], '① 이름 붙이기(aria-label): ' + (bd['aria'] if bd else ''))
    check(bd and bd['w'] >= 70 and bd['h'] >= 140 and bd['w'] <= 80 and bd['h'] <= 160 and 0 < bd['x'] and bd['x'] + bd['w'] < 1920 and bd['y'] + bd['h'] < 1080, '① 누르는 영역 큼·화면 안: %s' % ({k: round(bd[k]) for k in 'xywh'} if bd else None))
    check(not any(re.search(r'/pbs/[^/]+/(p\d+\.webp|pbs\.pdf)', u) for u in REQ), '① 쪽 이미지·PDF 는 창 열기 전에 받지 않음(지연 로딩)')
    thumb_reqs = [u for u in REQ if '/t1.webp' in u]; mani = [u for u in REQ if 'pbs/manifest.json' in u]
    check(len(thumb_reqs) == 1 and len(mani) == 1, '① t1·manifest 각 1번만 받음')
    try: pg.wait_for_function("document.querySelector('.pb-dots b.on') !== document.querySelector('.pb-dots b')", timeout=9000)
    except Exception: pass
    pg.wait_for_timeout(1200)
    check(pg.evaluate("document.querySelector('.pb-dots b.on') !== document.querySelector('.pb-dots b') && [...document.querySelectorAll('.pb-s')].filter(e=>e.classList.contains('on')).length==1"), '① 5초쯤 뒤 저절로 다음 쪽으로 부드럽게 넘어감(한 장만 on)(쪽 점 이동)')
    check(any('/t2.webp' in u for u in REQ), '① 돌아가는 작은 그림 t2 받음(큰 p2 는 아직 안 받음)')
    pg.screenshot(path=OUT + '/01_desktop_board.png')
    pg.screenshot(path=OUT + '/01_desktop_board_zoom.png', clip={'x': 250, 'y': 640, 'width': 600, 'height': 440})
    rects_on = pg.evaluate(STAGE_RECTS)
    # ───── ② 누르기 → 창 ─────
    REQ.clear(); pg.click('#pbsBoard .hit'); pg.wait_for_timeout(1000)
    m = pg.evaluate(MODAL)
    check(m is not None and m['name'] == 'pbs', '② 한 번 누르면 바로 큰 창(JMBoard 창 이름 pbs)')
    check(m and m['src'] and m['src'].startswith('pbs/2026-12/p1.webp') and m['nat'] == 1092, '② 1쪽 큰 이미지(1092px)가 바로 보임: ' + str(m and m['src']))
    check(m and m['count'] == '1 / 4' and m['prevDis'] is True, '② 쪽 표시 「1 / 4」 · 1쪽에서는 이전 단추 꺼짐')
    check(m and m['x'] >= 0 and m['y'] >= 0 and m['x'] + m['w'] <= 1920 and m['y'] + m['h'] <= 1080, '② 창이 화면 안: %s' % ({k: round(m[k]) for k in 'xywh'} if m else None))
    check(m and '표지' in (m['alt'] or ''), '② 이미지 설명(alt): ' + str(m and m['alt']))
    lk = pg.evaluate("[...document.querySelectorAll('.pbs-btn')].map(a=>({t:a.textContent,h:a.getAttribute('href'),tg:a.target,rel:a.rel,dl:a.getAttribute('download')}))")
    check(len(lk) == 2 and lk[0]['t'] == 'PDF 원본 열기' and lk[0]['tg'] == '_blank' and 'noopener' in lk[0]['rel'] and lk[0]['h'].startswith('pbs/2026-12/pbs.pdf'), '② 「PDF 원본 열기」: 새 탭·noopener·원본 PDF 주소')
    check(lk[1]['t'] == 'PDF 받기' and lk[1]['dl'] == '12월_긍정적행동지원_카드뉴스.pdf', '② 「PDF 받기」: 받을 이름 ' + str(lk[1]['dl']))
    check(not any('pbs.pdf' in u for u in REQ), '② PDF 는 눌러야만 받음(창 열 때 안 받음)')
    check(pg.evaluate("document.querySelectorAll('#modalBox iframe, #modalBox embed, #modalBox object').length") == 0, '② iframe/embed 없음(안드로이드 크롬·전자칠판 안전)')
    pg.screenshot(path=OUT + '/02_desktop_modal_p1.png')
    pops = []; dls = []; c.on('page', lambda x: pops.append(x)); pg.on('download', lambda d: dls.append(d))
    pg.click('.pbs-btn >> nth=0'); pg.wait_for_timeout(1200)
    check(len(pops) >= 1 or len(dls) >= 1, '② PDF 원본 열기 → 새 탭이 열림(현재 창은 그대로 유지: 창 이름 %s)' % pg.evaluate("JMBoard.modalName()"))
    check(pg.evaluate("JMBoard.modalName()") == 'pbs', '② 새 탭을 열어도 상황판 창은 그대로')
    for x in pops:
        try: x.close()
        except Exception: pass
    # ───── ③ 넘기기 ─────
    for k in range(1, 4):
        pg.click('.pbs-nav.next'); pg.wait_for_timeout(500); m = pg.evaluate(MODAL)
        check(m['count'] == '%d / 4' % (k + 1) and ('/p%d.webp' % (k + 1)) in m['src'] and m['nat'] == 1092, '③ 다음 → %s' % m['count'])
        pg.screenshot(path=OUT + '/03_desktop_modal_p%d.png' % (k + 1))
    check('처음' in m['nextTxt'], '③ 4쪽에서는 다음 단추가 「처음」으로 바뀜')
    pg.click('.pbs-nav.next'); pg.wait_for_timeout(400); check(pg.evaluate(MODAL)['count'] == '1 / 4', '③ 「처음」 → 1쪽')
    pg.click('.pbs-nav.next'); pg.click('.pbs-nav.prev'); pg.wait_for_timeout(300); check(pg.evaluate(MODAL)['count'] == '1 / 4', '③ 이전 → 1쪽')
    pg.click('.pbs-dot >> nth=2'); pg.wait_for_timeout(400); check(pg.evaluate(MODAL)['count'] == '3 / 4', '③ 쪽 번호 3 → 3쪽')
    pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(300); check(pg.evaluate(MODAL)['count'] == '4 / 4', '③ 오른쪽 방향키 → 4쪽')
    pg.keyboard.press('ArrowLeft'); pg.wait_for_timeout(300); check(pg.evaluate(MODAL)['count'] == '3 / 4', '③ 왼쪽 방향키 → 3쪽')
    pgb = pg.locator('.pbs-page').bounding_box(); cx, cy = pgb['x'] + pgb['width'] / 2, pgb['y'] + pgb['height'] / 2
    pg.mouse.move(cx + 150, cy); pg.mouse.down(); pg.mouse.move(cx - 150, cy + 10, steps=6); pg.mouse.up(); pg.wait_for_timeout(300)
    check(pg.evaluate(MODAL)['count'] == '4 / 4', '③ 왼쪽으로 밀기(스와이프) → 다음 쪽')
    pg.mouse.move(cx - 150, cy); pg.mouse.down(); pg.mouse.move(cx + 150, cy + 10, steps=6); pg.mouse.up(); pg.wait_for_timeout(300)
    check(pg.evaluate(MODAL)['count'] == '3 / 4', '③ 오른쪽으로 밀기 → 이전 쪽')
    pg.mouse.move(cx, cy - 100); pg.mouse.down(); pg.mouse.move(cx + 10, cy + 150, steps=6); pg.mouse.up(); pg.wait_for_timeout(300)
    check(pg.evaluate(MODAL)['count'] == '3 / 4', '③ 위아래로 밀면 쪽이 안 넘어감')
    # 닫기
    pg.click('#modalBox .m-x'); pg.wait_for_timeout(300); check(pg.evaluate(MODAL) is None, '③ ✕ 닫기')
    pg.click('#pbsBoard .hit'); pg.wait_for_timeout(600); m = pg.evaluate(MODAL); check(m and m['count'] == '1 / 4', '③ 다시 열면 1쪽부터')
    pg.mouse.click(60, 540); pg.wait_for_timeout(300); check(pg.evaluate(MODAL) is None, '③ 바깥 눌러 닫기')
    log = pg.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('jm-weather.usage.v1')||'{}'))")
    check('pbs_open' in log and 'pbs_board' in log and 'pbs_pdf_open' in log, '③ 사용 기록(UsageLog): pbs_open · pbs_board · pbs_pdf_open')
    check(real_errs(errs) == [], '①~③ 콘솔 오류 0 %s' % real_errs(errs))
    # 숨은 게시판과 비교: 무대 안 다른 요소 자리 변화 없음
    pg.evaluate("document.getElementById('pbsBoard').hidden=true"); rects_off = pg.evaluate(STAGE_RECTS)
    check(rects_on == rects_off, '④ 게시판을 빼도 무대 안 다른 요소 자리 같음(레이아웃 영향 0)')
    c.close()
    # 이미지 실패(오프라인) 안내
    c = ctxnew(b, 1920, 1080); pg = c.new_page()
    c.route(re.compile(r'/pbs/2026-12/p2\.webp'), lambda r: r.abort())
    pg.goto(URL); settle(pg, 4500); pg.click('#pbsBoard .hit'); pg.click('.pbs-nav.next'); pg.wait_for_timeout(700)
    check(pg.evaluate("!document.querySelector('.pbs-err').hidden") and pg.evaluate("!!document.querySelector('.pbs-btn')"), '③ 쪽 그림이 안 와도 안내 + PDF 단추는 그대로')
    c.close()
    # ───── ④ 배봉·다른 학교 ─────
    for sch in ['baebong']:
        c = ctxnew(b, 1920, 1080); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        REQ.clear(); pg.goto('http://wt.test/weather/index.html?school=%s&%s' % (sch, Q)); settle(pg)
        check(pg.evaluate("!document.getElementById('pbsBoard') && !document.querySelector('.pbsb')"), '④ %s: 게시판 없음' % sch)
        check(not any('/pbs/' in u for u in REQ), '④ %s: pbs 요청 0' % sch)
        check(pg.evaluate("typeof window.JMPbs") == 'undefined', '④ %s: JMPbs 없음' % sch)
        if sch == 'baebong': pg.screenshot(path=OUT + '/04_baebong_no_board.png')
        check(real_errs(errs) == [], '④ %s: 콘솔 오류 0 %s' % (sch, real_errs(errs)))
        c.close()
    # ───── ⑤ 여러 화면 ─────
    for tag, W, H, touch in [('phone_portrait', 540, 1200, True), ('phone_landscape', 1200, 540, True), ('fold', 1820, 2048, True), ('desktop_1280', 1280, 720, False)]:
        c = ctxnew(b, W, H, touch); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(URL); settle(pg)
        bd = pg.evaluate(BOARD)
        check(bd is not None and bd['thumb'] == 240 and bd['x'] >= 0 and bd['x'] + bd['w'] <= W and bd['y'] >= 0 and bd['y'] + bd['h'] <= H, '⑤ %s: 게시판 화면 안·썸네일 보임 %s' % (tag, {k: round(bd[k]) for k in 'xywh'} if bd else None))
        if bd: check(min(bd['w'], bd['h']) >= (44 if W < 1100 else 30), '⑤ %s: 누르는 영역 한 변 %dpx' % (tag, min(bd['w'], bd['h'])))
        pg.screenshot(path=OUT + '/05_%s_board.png' % tag)
        if touch: pg.tap('#pbsBoard .hit')
        else: pg.click('#pbsBoard .hit')
        pg.wait_for_timeout(1100); m = pg.evaluate(MODAL)
        check(m is not None and m['name'] == 'pbs' and m['nat'] == 1092, '⑤ %s: 누르면 창+1쪽' % tag)
        check(m and m['x'] >= -1 and m['y'] >= -1 and m['x'] + m['w'] <= W + 1 and m['y'] + m['h'] <= H + 1, '⑤ %s: 창이 화면 안 %s' % (tag, {k: round(m[k]) for k in 'xywh'} if m else None))
        pg.screenshot(path=OUT + '/05_%s_modal.png' % tag)
        if touch:
            pg.tap('.pbs-nav.next'); pg.wait_for_timeout(500); check(pg.evaluate(MODAL)['count'] == '2 / 4', '⑤ %s: 터치로 다음 쪽' % tag)
        check(real_errs(errs) == [], '⑤ %s: 콘솔 오류 0 %s' % (tag, real_errs(errs)))
        c.close()
    b.close()
print('\n실패 %d개' % len(fails)); [print('  - ' + f) for f in fails]
sys.exit(1 if fails else 0)
