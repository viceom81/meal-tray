# 「정문 PBS 게시판」 점검(playwright): python3 weather/test/pbs/pbs.pw.py [출력폴더]   (기본 /tmp/pbs_shots)
#  ① 정문: 기둥 벽에 게시판이 보이고 표지 썸네일이 보임(이름표·달 스티커), 첫 화면에는 쪽 이미지(p*.webp)·PDF 요청이 없음(지연 로딩)
#  ② 썸네일 누르면 바로 큰 창 + 1쪽 이미지(창 이름 pbs), PDF 원본 열기(새 탭·rel noopener)·PDF 받기(download) 링크
#  ③ 다음/이전·쪽 번호·방향키·밀어 넘기기, 끝쪽에서 「처음」, 닫기(✕·바깥), 다시 열면 1쪽
#  ④ 배봉(?school=baebong): 게시판 없음·pbs 요청 0 · 정문 기존 화면 그대로(무대 안 다른 요소 자리 변화 없음)·콘솔 오류 0
#  ⑥ Step1 영상 보기: 큰 창 위쪽 단추 → 영상 창(앞 4개 큰 카드·더 보기 5개·교사용 숨김)·카드 누르면 youtube-nocookie 임베드(열 때 자동재생 없음)·YouTube 링크 noopener·소리·사용 기록·닫으면 영상 꺼짐·배봉 없음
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
    check(bd and bd['head'] == 'PBS' and bd['rule'] == '식사도구로 스스로(바르게) 먹어요' and bd['dots'] == 4 and bd['chip'] == '눌러요', '① 큰 머리판 「PBS」·이달의 학교규칙(작은 화면에서는 숨김, 큰 창에서 읽어요)·쪽 점 4개·「▶ 눌러요」: %s' % str(bd and (bd['head'], bd['rule'])))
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

    # ───── ⑥ Step1 영상 보기 ─────
    import io
    from PIL import Image
    _b = io.BytesIO(); Image.new('RGB', (320, 180), (120, 180, 140)).save(_b, 'PNG'); PNG = _b.getvalue()
    def vctx(W=1920, H=1080, touch=False, thumbs=True, teacher=False):
        c = ctxnew(b, W, H, touch)
        def thumb(r): REQ.append(r.request.url); r.fulfill(status=200, body=PNG, content_type='image/png')
        def emb(r): REQ.append(r.request.url); r.fulfill(status=200, body='<html><body style="margin:0;background:#123">embed</body></html>', content_type='text/html')
        if thumbs: c.route(re.compile(r'https://i\.ytimg\.com/.*'), thumb)
        c.route(re.compile(r'https://www\.youtube-nocookie\.com/.*'), emb)
        if teacher: c.add_init_script("localStorage.setItem('jm-weather.adminmode','1')")
        return c
    VMODAL = "(()=>{const m=document.getElementById('modal');if(m.hidden)return null;const b=document.getElementById('modalBox').getBoundingClientRect();return {x:b.left,y:b.top,w:b.width,h:b.height,name:JMBoard.modalName(),vw:innerWidth,vh:innerHeight,cards:[...document.querySelectorAll('.pv-card')].map(c=>({t:c.querySelector('.pv-name').textContent,big:c.classList.contains('big'),vis:!!c.offsetParent,w:c.getBoundingClientRect().width,h:c.getBoundingClientRect().height,cat:c.querySelector('.pv-chip').textContent})),frames:document.querySelectorAll('#modalBox iframe').length,src:(document.querySelector('#modalBox iframe')||{}).src||''}})()"
    c = vctx(); pg = c.new_page(); errs = []; calls = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.add_init_script("window.__sp=[];window.__duck=[];")
    REQ.clear(); pg.goto(URL); settle(pg, 4500)
    check(not any('videos.json' in u or 'ytimg' in u or 'youtube' in u for u in REQ), '⑥ 첫 화면: videos.json·유튜브·썸네일 요청 없음(창을 열 때만)')
    pg.click('#pbsBoard .hit'); pg.wait_for_timeout(1200)
    check(pg.evaluate("!document.querySelector('[data-pbs-video]').hidden && !document.querySelector('[data-pbs-video]').classList.contains('prep')") and not any('ytimg' in u or 'youtube' in u for u in REQ), '⑥ 카드뉴스 창에 「Step1 영상 보기」 단추가 보임(영상 요청은 아직 없음)')
    vb = pg.locator('[data-pbs-video]').bounding_box()
    check(vb['height'] >= 64 and vb['width'] >= 150 and pg.evaluate("document.querySelector('[data-pbs-video]').textContent.replace(/\\s+/g,' ').trim()") == 'Step1 영상 보기', '⑥ 단추 크기 %dx%d' % (vb['width'], vb['height']))
    pg.evaluate("(()=>{const s=JMBoard.speak;JMBoard.speak=function(t){window.__sp.push(t);return s.apply(this,arguments)};const d=JMBoard.duck;JMBoard.duck=function(o){window.__duck.push(o);return d.apply(this,arguments)};})()")
    pg.screenshot(path=OUT + '/06_desktop_pbs_with_video_button.png')
    REQ.clear(); pg.click('[data-pbs-video]'); pg.wait_for_timeout(1500)
    m = pg.evaluate(VMODAL)
    check(m is not None and m['name'] == 'pbsvideo', '⑥ 누르면 영상 창(JMBoard 창 이름 pbsvideo)')
    vis = [c for c in m['cards'] if c['vis']] if m else []
    check(len(vis) == 4 and all(c['big'] for c in vis) and [c['t'] for c in vis][0].startswith('숟가락·젓가락 올바르게'), '⑥ 처음에는 쉬운 앞 4개 큰 카드만 보임: %s' % [c['t'][:8] for c in vis])
    check(all(c['w'] >= 200 and c['h'] >= 120 for c in vis), '⑥ 카드 누르는 영역 큼(최소 %dx%d)' % (min(c['w'] for c in vis), min(c['h'] for c in vis)))
    check(len(m['cards']) == 9 and not any('가정에서 할 수 있는' in c['t'] for c in m['cards']), '⑥ 카드 9개(학생용), 교사용 영상은 DOM 에도 없음')
    check(m['frames'] == 0 and not any('youtube-nocookie' in u for u in REQ), '⑥ 창이 열릴 때 영상(iframe)·유튜브 요청 없음(자동재생 금지)')
    check(m['x'] >= 0 and m['y'] >= 0 and m['x'] + m['w'] <= 1920 and m['y'] + m['h'] <= 1080, '⑥ 영상 창이 화면 안 %s' % {k: round(m[k]) for k in 'xywh'})
    check(any('i.ytimg.com/vi/' in u for u in REQ), '⑥ 썸네일은 i.ytimg.com 에서 지연 로딩')
    check(pg.evaluate("document.querySelector('.pv-src').textContent.includes('출처: YouTube')"), '⑥ 「출처: YouTube」 표시')
    pg.screenshot(path=OUT + '/07_desktop_video_easy.png')
    pg.click('[data-pv-more]'); pg.wait_for_timeout(500)
    m = pg.evaluate(VMODAL); vis = [c for c in m['cards'] if c['vis']]
    check(len(vis) == 9 and pg.evaluate("document.querySelector('[data-pv-more] span').textContent") == '접기', '⑥ 「더 보기」 → 나머지 5개까지 9개 보임·단추는 「접기」')
    check(m['y'] + m['h'] <= 1080 + 1, '⑥ 더 보기 후에도 창이 화면 안(스크롤 가능)')
    pg.screenshot(path=OUT + '/08_desktop_video_more.png')
    pg.click('[data-pv-more]'); pg.wait_for_timeout(300); check(len([c for c in pg.evaluate(VMODAL)['cards'] if c['vis']]) == 4, '⑥ 「접기」 → 다시 4개')
    pg.click('[data-pv-more]'); pg.wait_for_timeout(300)
    # 카드 누르기 → 임베드
    REQ.clear(); pg.click('.pv-card[data-pv="1"]'); pg.wait_for_timeout(1200)
    m = pg.evaluate(VMODAL)
    check(m['frames'] == 1 and m['src'] == 'https://www.youtube-nocookie.com/embed/rA1c3D5IS04?rel=0&modestbranding=1&playsinline=1&autoplay=1', '⑥ 카드(핑크퐁 우아한 젓가락) → youtube-nocookie 임베드 주소: ' + m['src'])
    check(pg.evaluate("(()=>{const f=document.querySelector('#modalBox iframe');return f.title.includes('우아한 젓가락') && f.hasAttribute('allowfullscreen') && f.getAttribute('allow').includes('autoplay')})()"), '⑥ iframe 제목·전체 화면·allow')
    yt = pg.evaluate("(()=>{const a=document.querySelector('[data-pv-yt]');return {h:a.href,t:a.target,r:a.rel,x:a.textContent}})()")
    check(yt['h'] == 'https://www.youtube.com/watch?v=rA1c3D5IS04' and yt['t'] == '_blank' and 'noopener' in yt['r'] and 'YouTube 에서 보기' in yt['x'], '⑥ 「YouTube 에서 보기」 새 탭 noopener: %s' % yt)
    check(pg.evaluate("document.querySelector('.pv-src').textContent.includes('안 나오면')") and pg.evaluate("window.__duck.includes(true)"), '⑥ 임베드 막힘 안내 문구 · 재생 중 배경 소리 낮춤(JMBoard.duck)')
    pg.screenshot(path=OUT + '/09_desktop_video_play.png')
    pg.click('[data-pv-next]'); pg.wait_for_timeout(600); check('OWa3U61UjrE' in pg.evaluate(VMODAL)['src'], '⑥ 다음 영상 → 3번째 영상 재생')
    pg.click('[data-pv-list]'); pg.wait_for_timeout(500); m = pg.evaluate(VMODAL)
    check(m['frames'] == 0 and len(m['cards']) == 9 and pg.evaluate("window.__duck[window.__duck.length-1]") is False, '⑥ 목록으로 → 영상 꺼짐(iframe 없음) · 배경 소리 되돌림')
    # 닫으면 영상이 꺼짐(소리 계속 나지 않음)
    pg.click('.pv-card[data-pv="0"]'); pg.wait_for_timeout(500); check(pg.evaluate(VMODAL)['frames'] == 1, '⑥ 다시 재생')
    pg.click('#modalBox .m-x'); pg.wait_for_timeout(500)
    check(pg.evaluate("document.querySelectorAll('iframe[src*=youtube]').length") == 0 and pg.evaluate(VMODAL) is None, '⑥ ✕ 로 닫으면 영상 iframe 도 사라짐(소리 계속 안 남)')
    # 카드뉴스로 돌아가기
    pg.click('#pbsBoard .hit'); pg.wait_for_timeout(600); pg.click('[data-pbs-video]'); pg.wait_for_timeout(900)
    pg.click('[data-pv-back]'); pg.wait_for_timeout(600); m = pg.evaluate(MODAL)
    check(m and m['name'] == 'pbs' and m['count'] == '1 / 4', '⑥ 「카드뉴스」 단추 → 카드뉴스 창(1쪽)')
    pg.click('.pbs-nav.next'); pg.wait_for_timeout(500); check(pg.evaluate(MODAL)['count'] == '2 / 4', '⑥ (영상 창을 다녀온 뒤에도) 다음 쪽이 한 쪽씩만 넘어감')
    pg.click('[data-pbs-video]'); pg.wait_for_timeout(900); pg.keyboard.press('Escape'); pg.wait_for_timeout(400); check(pg.evaluate(VMODAL) is None, '⑥ Esc 로 영상 창 닫기')
    ulog = pg.evaluate("localStorage.getItem('jm-weather.usage.v1')||''")
    check(all(k in ulog for k in ['pbs_step1_video', 'pbs_video', 'pbs_video_play', 'pbs_video_more', 'pbs_video_back']) and 'rA1c3D5IS04' not in ulog, '⑥ 사용 기록: pbs_step1_video·pbs_video·pbs_video_play·pbs_video_more·pbs_video_back(영상 주소는 기록 안 함)')
    check(real_errs(errs) == [], '⑥ 콘솔 오류 0 %s' % real_errs(errs))
    # 소리 안내: 음성 안내가 켜져 있을 때 창을 열면 안내 문장
    pg.evaluate("window.__sp.length=0; JMBoard.sayOn=function(){return true}")
    pg.click('#pbsBoard .hit'); pg.wait_for_timeout(500); pg.click('[data-pbs-video]'); pg.wait_for_timeout(1600)
    check(pg.evaluate("window.__sp.some(t=>t.includes('Step1 영상'))"), '⑥ 소리 안내(JMBoard.speak): 「Step1 영상이에요. 보고 싶은 영상을 눌러 봐요.」 ' + str(pg.evaluate("window.__sp")))
    c.close()
    # 썸네일이 막히면 글자 카드
    c = vctx(thumbs=False); c.route(re.compile(r'https://i\.ytimg\.com/.*'), lambda r: r.abort()); pg = c.new_page()
    pg.goto(URL); settle(pg, 4500); pg.click('#pbsBoard .hit'); pg.wait_for_timeout(600); pg.click('[data-pbs-video]'); pg.wait_for_timeout(1500)
    check(pg.evaluate("document.querySelectorAll('.pv-th.noimg').length>=4 && [...document.querySelectorAll('.pv-th.noimg .pv-fb')].every(e=>getComputedStyle(e).display!=='none' && e.textContent.length>0)"), '⑥ 썸네일이 안 와도 제목 글자 카드로 보임')
    pg.screenshot(path=OUT + '/10_desktop_video_textcards.png'); c.close()
    # 교사용: 관리자 모드 기기에서만 「선생님 자료」 접힘 칸
    c = vctx(teacher=True); pg = c.new_page(); pg.goto(URL); settle(pg, 4500); pg.click('#pbsBoard .hit'); pg.wait_for_timeout(600); pg.click('[data-pbs-video]'); pg.wait_for_timeout(1500)
    check(pg.evaluate("(()=>{const d=document.querySelector('.pv-teach');return !!d && !d.open && d.querySelectorAll('.pv-card').length===1 && d.textContent.includes('가정에서 할 수 있는 젓가락 지도방법')})()"), '⑥ 관리자 모드: 「선생님 자료」 접힘 칸에 교사용 영상 1개(닫힌 채)')
    pg.click('.pv-teach summary'); pg.wait_for_timeout(300); pg.click('.pv-teach .pv-card'); pg.wait_for_timeout(900)
    check('G0lgy1oMkS0' in pg.evaluate(VMODAL)['src'], '⑥ 교사용 영상도 임베드로 재생')
    pg.screenshot(path=OUT + '/11_desktop_video_teacher_play.png'); c.close()
    # 영상 목록을 못 받으면: 단추가 안 보임(카드뉴스는 그대로)
    c = vctx(); c.route(re.compile(r'/pbs/videos\.json'), lambda r: r.fulfill(status=404, body='nf')); pg = c.new_page(); pg.goto(URL); settle(pg, 4500); pg.click('#pbsBoard .hit'); pg.wait_for_timeout(1200)
    check(pg.evaluate("document.querySelector('[data-pbs-video]').classList.contains('prep')") and pg.evaluate(MODAL)['count'] == '1 / 4', '⑥ videos.json 이 없으면 Step1 단추만 흐린 「준비 중」이 되고 카드뉴스는 그대로'); c.close()
    # 우리가 만든 영상(file: pbs/video/<이름>.mp4): 같은 창 안에서 video 로 재생(YouTube 링크 없음)
    vj = json.loads(open(ROOT + '/weather/pbs/videos.json', encoding='utf8').read())
    vj['months']['2026-12']['step1']['videos'].insert(0, {'file': 'step1-why-tool.mp4', 'title': '왜 도구를 써요?', 'cat': 'ours'})
    c = vctx(); c.route(re.compile(r'/pbs/videos\.json'), lambda r: r.fulfill(status=200, body=json.dumps(vj), content_type='application/json'))
    c.route(re.compile(r'/pbs/video/step1-why-tool\.mp4'), lambda r: r.fulfill(status=200, body=b'\x00' * 64, content_type='video/mp4')); pg = c.new_page()
    pg.goto(URL); settle(pg, 4500); pg.click('#pbsBoard .hit'); pg.wait_for_timeout(600); pg.click('[data-pbs-video]'); pg.wait_for_timeout(1500)
    check(pg.evaluate("document.querySelector('.pv-card .pv-name').textContent")== '왜 도구를 써요?' and pg.evaluate("!!document.querySelector('.pv-card .pv-th.noimg')"), '⑥ 우리 영상 카드: 글자 카드·분류 「우리가 만든 영상」')
    pg.screenshot(path=OUT + '/14_desktop_video_ours_list.png')
    pg.click('.pv-card[data-pv="0"]'); pg.wait_for_timeout(800)
    check(pg.evaluate("(()=>{const v=document.querySelector('.pv-frame video');return !!v && v.getAttribute('src').startsWith('pbs/video/step1-why-tool.mp4') && v.controls && v.hasAttribute('playsinline') && !document.querySelector('[data-pv-yt]') && !document.querySelector('.pv-frame iframe')})()"), '⑥ 우리 영상: video 컨트롤·playsinline, YouTube 링크·iframe 없음')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400); check(pg.evaluate("document.querySelectorAll('video').length") == 0, '⑥ 닫으면 video 도 사라짐')
    c.close()
    # 배봉: 영상 창 없음
    c = vctx(); pg = c.new_page(); REQ.clear(); pg.goto('http://wt.test/weather/index.html?school=baebong&' + Q); settle(pg, 4500)
    check(pg.evaluate("typeof window.JMPbs")=='undefined' and not any('videos.json' in u or 'youtube' in u or 'ytimg' in u for u in REQ), '⑥ 배봉: 영상 창·videos.json·유튜브 요청 0'); c.close()
    # 여러 화면
    for tag, W, H, touch in [('phone_portrait', 540, 1200, True), ('fold', 1820, 2048, True), ('desktop_1280', 1280, 720, False)]:
        c = vctx(W, H, touch); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(URL); settle(pg, 4500)
        (pg.tap if touch else pg.click)('#pbsBoard .hit'); pg.wait_for_timeout(1000)
        (pg.tap if touch else pg.click)('[data-pbs-video]'); pg.wait_for_timeout(1500)
        m = pg.evaluate(VMODAL)
        check(m is not None and m['name'] == 'pbsvideo' and m['x'] >= -1 and m['y'] >= -1 and m['x'] + m['w'] <= W + 1 and m['y'] + m['h'] <= H + 1, '⑥ %s: 영상 창이 화면 안 %s' % (tag, {k: round(m[k]) for k in 'xywh'} if m else None))
        vis = [c for c in m['cards'] if c['vis']] if m else []
        check(len(vis) == 4 and min(c['w'] for c in vis) >= 40 and min(c['h'] for c in vis) >= 44, '⑥ %s: 큰 카드 4개 누를 수 있음(최소 %dx%d 화면px)' % (tag, min(c['w'] for c in vis), min(c['h'] for c in vis)))
        pg.screenshot(path=OUT + '/12_%s_video_list.png' % tag)
        (pg.tap if touch else pg.click)('.pv-card[data-pv="0"]'); pg.wait_for_timeout(1000)
        check(pg.evaluate(VMODAL)['frames'] == 1, '⑥ %s: 카드 눌러 재생 화면' % tag)
        pg.screenshot(path=OUT + '/13_%s_video_play.png' % tag)
        check(real_errs(errs) == [], '⑥ %s: 콘솔 오류 0 %s' % (tag, real_errs(errs)))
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

    # ───── ⑦ Step1~4 단추 한 줄 (pbs/steps.json 한 곳) ─────
    STEPS_JS = "(()=>{const m=document.getElementById('modalBox').getBoundingClientRect();return {m:{x:m.left,y:m.top,w:m.width,h:m.height},vw:innerWidth,vh:innerHeight,note:document.querySelector('.pbs-stepnote').textContent,items:[...document.querySelectorAll('.pbs-step')].map(e=>{const r=e.getBoundingClientRect();return {tag:e.tagName,n:e.getAttribute('data-pbs-step'),txt:e.textContent.replace(/\\s+/g,' ').trim(),w:r.width,h:r.height,x:r.left,y:r.top,ow:e.offsetWidth,oh:e.offsetHeight,prep:e.classList.contains('prep'),aria:e.getAttribute('aria-label'),href:e.getAttribute('href'),target:e.getAttribute('target'),rel:e.getAttribute('rel'),clip:[...e.querySelectorAll('b,small')].some(t=>t.scrollWidth>t.clientWidth+1)||e.scrollWidth>e.clientWidth+1}})}})()"
    def sctx(W=1920, H=1080, touch=False, steps=None, vstatus=None):
        c = ctxnew(b, W, H, touch)
        if steps is not None: c.route(re.compile(r'/pbs/steps\.json'), lambda r: r.fulfill(status=200, body=json.dumps(steps), content_type='application/json'))
        return c
    base_steps = json.loads(open(ROOT + '/weather/pbs/steps.json', encoding='utf8').read())
    c = sctx(); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    REQ.clear(); pg.goto(URL); settle(pg, 4500)
    check(not any('steps.json' in u for u in REQ), '⑦ 첫 화면: steps.json 요청 없음(큰 창을 열 때만)')
    pg.click('#pbsBoard .hit'); pg.wait_for_timeout(1500)
    st = pg.evaluate(STEPS_JS); it = st['items']
    check([i['n'] for i in it] == ['1', '2', '3', '4'] and [i['txt'] for i in it] == ['Step1 영상 보기', 'Step2 미리 생각해요', 'Step3 숟가락·젓가락', 'Step4 집에서도'], '⑦ 단추 4개 Step1~4 이름: %s' % [i['txt'] for i in it])
    check(all(i['oh'] >= 45 and i['ow'] >= 100 for i in it), '⑦ 단추마다 45px 이상(창 안 픽셀) %s' % [(i['ow'], i['oh']) for i in it])
    check(len({round(i['y']) for i in it}) == 1 and all(not i['clip'] for i in it), '⑦ 한 줄에 나란히·글자 안 잘림')
    check(all(i['x'] >= st['m']['x'] and i['x'] + i['w'] <= st['m']['x'] + st['m']['w'] and i['y'] + i['h'] <= st['m']['y'] + st['m']['h'] for i in it) and st['m']['y'] >= -1 and st['m']['y'] + st['m']['h'] <= st['vh'] + 1, '⑦ 단추·창이 화면 안(1920)')
    check([i['tag'] for i in it] == ['BUTTON', 'A', 'A', 'A'] and all(i['target'] == '_blank' and 'noopener' in i['rel'] for i in it[1:]), '⑦ Step2~4 는 새 탭 링크(target _blank·noopener)')
    check(re.match(r'pbs/think/\?from=pbs', it[1]['href']) and re.match(r'pbs/home/\?from=pbs', it[3]['href']) and re.match(r'pbs/utensil/\?from=pbs&v=|pbs/utensil/\?from=pbs', it[2]['href']), '⑦ 연결처: Step2 think·Step3 utensil·Step4 home %s' % [i['href'] for i in it])
    check(all('Step' + i['n'] in i['aria'] for i in it) and '새 탭' in it[2]['aria'], '⑦ aria-label(스크린 리더)')
    check(pg.evaluate("document.querySelectorAll('#modalBox iframe').length") == 0 and not pg.evaluate("document.querySelector('.pbs-step.on,.pbs-step[aria-current]')"), '⑦ 창 안에 iframe 없음·쪽 번호에 따른 강조 없음(카드 4쪽에 Step1~4 가 함께 있어서)')
    pg.screenshot(path=OUT + '/steps_1920.png')
    # Step3: 새 탭(noopener)으로 시안 페이지, 돌아올 길 안내, 기록
    with c.expect_page() as npi: pg.click('.pbs-step.s3')
    np_ = npi.value; np_.wait_for_timeout(1500)
    check('/pbs/utensil/' in np_.url and 'from=pbs' in np_.url and np_.evaluate("window.opener") is None, '⑦ Step3: 새 탭으로 열림(opener 없음) %s' % np_.url.split('/weather/')[-1])
    check(pg.evaluate(MODAL)['name'] == 'pbs' and '새 탭' in pg.evaluate("document.querySelector('.pbs-stepnote').textContent") and pg.evaluate("document.querySelector('.pbs-stepnote').textContent").count('돌아와요') == 1, '⑦ 큰 창은 그대로 + 돌아올 길 안내 한 줄')
    check(np_.evaluate("!document.getElementById('back').hidden") and np_.evaluate("!document.querySelector('.draft')") and np_.evaluate("document.querySelector('.ttl .step').textContent") == 'Step3', '⑦ 새 탭: 「상황판으로」 단추 보임·시안 꼬리표 없음·Step3 표시')
    np_.screenshot(path=OUT + '/steps_step3_tab.png'); np_.close()
    c2 = ctxnew(b, 1920, 1080); p2 = c2.new_page(); p2.goto('http://wt.test/weather/pbs/utensil/?mock&level=easy&sound=off'); p2.wait_for_timeout(1200)
    check(p2.evaluate("document.getElementById('back').hidden"), '⑦ 시안 주소를 그냥 열면(from=pbs 없음) 「상황판으로」 단추 없음'); c2.close()
    with c.expect_page() as npi: pg.click('.pbs-step.s2')
    npi.value.close()
    with c.expect_page() as npi: pg.click('.pbs-step.s4')
    npi.value.close()
    ulog = pg.evaluate("localStorage.getItem('jm-weather.usage.v1')||''")
    check(all(k in ulog for k in ['pbs_step2', 'pbs_step3', 'pbs_step4']) and 'utensil' not in ulog and 'viceom81' not in ulog, '⑦ 사용 기록 pbs_step2·3·4(단추 종류만, 주소 없음)')
    # Step1: 영상 창 → 카드뉴스로 돌아오면 Step 줄이 다시 있음
    pg.click('.pbs-step.s1'); pg.wait_for_timeout(1500)
    check(pg.evaluate(VMODAL)['name'] == 'pbsvideo', '⑦ Step1: 영상 창')
    pg.click('[data-pv-back]'); pg.wait_for_timeout(1500)
    check(pg.evaluate(MODAL)['name'] == 'pbs' and len(pg.evaluate(STEPS_JS)['items']) == 4 and pg.evaluate("document.querySelector('.pbs-stepnote').textContent") == '', '⑦ 영상 창 「카드뉴스」로 돌아오면 큰 창·Step 4개·안내 비어 있음')
    check(real_errs(errs) == [], '⑦ 콘솔 오류 0 %s' % real_errs(errs)); c.close()
    # 준비 중: steps.json 에서 Step2 enabled:false, Step4 주소 이상
    bs = json.loads(json.dumps(base_steps)); bs['steps'][1]['enabled'] = False; bs['steps'][3]['url'] = 'javascript:alert(1)'
    c = sctx(steps=bs); pg = c.new_page(); pg.goto(URL); settle(pg, 4500); pg.click('#pbsBoard .hit'); pg.wait_for_timeout(1500)
    it = pg.evaluate(STEPS_JS)['items']
    check([i['prep'] for i in it] == [False, True, False, True] and [i['tag'] for i in it] == ['BUTTON', 'BUTTON', 'A', 'BUTTON'] and all(i['href'] is None for i in (it[1], it[3])), '⑦ enabled:false·이상한 주소 → 흐린 「준비 중」 단추(링크 아님) %s' % [i['prep'] for i in it])
    pg.screenshot(path=OUT + '/steps_prep_1920.png')
    pg.click('.pbs-step.s2', force=True); pg.wait_for_timeout(300)
    check('준비 중' in pg.evaluate("document.querySelector('.pbs-stepnote').textContent") and pg.evaluate(MODAL)['name'] == 'pbs' and len(c.pages) == 1, '⑦ 준비 중 단추를 누르면 쉬운 안내 한 줄·아무 데도 안 감')
    ulog = pg.evaluate("localStorage.getItem('jm-weather.usage.v1')||''"); check('pbs_step2_prep' in ulog, '⑦ 사용 기록 pbs_step2_prep'); c.close()
    # steps.json 없음 → 기본 4개
    c = sctx(); c.route(re.compile(r'/pbs/steps\.json'), lambda r: r.fulfill(status=404, body='nf')); pg = c.new_page(); pg.goto(URL); settle(pg, 4500); pg.click('#pbsBoard .hit'); pg.wait_for_timeout(1500)
    check(len(pg.evaluate(STEPS_JS)['items']) == 4 and pg.evaluate(MODAL)['count'] == '1 / 4', '⑦ steps.json 이 없어도 기본 Step1~4 단추·카드뉴스 그대로'); c.close()
    # 여러 화면: 1280 · 폰 세로 · 폴드
    for tag, W, H, touch in [('1280', 1280, 720, False), ('phone', 540, 1200, True), ('fold', 1820, 2048, True)]:
        c = sctx(W, H, touch); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(URL); settle(pg, 4500); (pg.tap if touch else pg.click)('#pbsBoard .hit'); pg.wait_for_timeout(1500)
        st = pg.evaluate(STEPS_JS); it = st['items']
        check(len(it) == 4 and len({round(i['y']) for i in it}) == 1 and all(not i['clip'] for i in it) and all(i['oh'] >= 45 for i in it), '⑦ %s: 4개 한 줄·안 잘림·45px 이상' % tag)
        check(st['m']['x'] >= -1 and st['m']['y'] >= -1 and st['m']['x'] + st['m']['w'] <= W + 1 and st['m']['y'] + st['m']['h'] <= H + 1 and all(i['x'] >= -1 and i['x'] + i['w'] <= W + 1 for i in it), '⑦ %s: 창·단추가 화면 안' % tag)
        check(pg.evaluate("(()=>{const f=document.querySelector('.pbs-foot').getBoundingClientRect(),m=document.getElementById('modalBox').getBoundingClientRect();return f.bottom<=m.bottom+1})()"), '⑦ %s: 아래 쪽 번호·PDF 단추도 창 안' % tag)
        pg.screenshot(path=OUT + '/steps_%s.png' % ('phone' if tag == 'phone' else tag))
        check(real_errs(errs) == [], '⑦ %s: 콘솔 오류 0' % tag); c.close()
    # 배봉: 큰 창·steps 없음
    c = sctx(); pg = c.new_page(); REQ.clear(); pg.goto('http://wt.test/weather/index.html?school=baebong&' + Q); settle(pg, 4500)
    check(not any('steps.json' in u or '/pbs/' in u for u in REQ) and pg.evaluate("!document.querySelector('.pbs-steps')"), '⑦ 배봉: steps.json·pbs 요청 0·Step 줄 없음'); c.close()

    b.close()
print('\n실패 %d개' % len(fails)); [print('  - ' + f) for f in fails]
sys.exit(1 if fails else 0)
