# 「숟가락/젓가락 나누기」(Step3 시안) 화면 점검(playwright): python3 weather/test/pbs/utensil.pw.py [출력폴더]  (기본 /tmp/pbs_shots, utensil_*.png)
#  단계별 개수·칸 · 큰 단추(45px 이상) · 누르기·끌어놓기 · 정답/오답/힌트 · 칭찬 화면 · 콘솔 오류 0 · 정문 상황판·배봉 화면에 시안이 안 나옴(요청 없음)
import os, sys, mimetypes, json
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/pbs_shots')
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
fails = []; REQ = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(route):
    REQ.append(route.request.url)
    u = unquote(route.request.url.split('?')[0].replace('http://wt.test', '')); fp = ROOT + u
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
def ctxnew(b, W, H, touch=False):
    c = b.new_context(viewport={'width': W, 'height': H}, has_touch=touch, service_workers='block', locale='ko-KR')
    c.route('http://wt.test/**', serve); c.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
    return c
BASE = 'http://wt.test/weather/pbs/utensil/index.html'
def real_errs(errs): return [e for e in errs if 'Failed to load resource' not in e and 'net::ERR' not in e]
def new(b, q, W=1920, H=1080, touch=False):
    c = ctxnew(b, W, H, touch); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(BASE + '?' + q); pg.wait_for_selector('.food', timeout=8000); pg.wait_for_timeout(300); return c, pg, errs
STATE = "(()=>{const s=JMUtensil.state();return {level:s.level,sel:s.sel,foods:[...document.querySelectorAll('.food')].map(e=>({n:e.dataset.n,gone:e.classList.contains('gone')})),bins:[...document.querySelectorAll('.bin')].map(e=>e.dataset.b),hint:[...document.querySelectorAll('.bin.hint')].map(e=>e.dataset.b),tools:s.game.round.items.map(i=>[i.name,i.tool]),placed:Object.keys(s.game.placed).length,guide:document.getElementById('guide').textContent,praise:!document.getElementById('praise').hidden}})()"
def size_ok(pg, sel, minpx=45):
    r = pg.evaluate("(s)=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent!==null).map(e=>{const b=e.getBoundingClientRect();return [Math.round(b.width),Math.round(b.height)]})", sel)
    return all(w >= minpx and h >= minpx for w, h in r) and len(r) > 0, r
def click_food(pg, name): pg.click('.food[data-n="%s"]' % name)
def bin_of(st, name): return dict(st['tools'])[name]
with sync_playwright() as p:
    b = p.chromium.launch()
    # ───── 쉬움 1920 ─────
    c, pg, errs = new(b, 'mock&level=easy&seed=1&sound=off&date=2026-12-08')
    st = pg.evaluate(STATE)
    check(len(st['foods']) == 3 and st['bins'] == ['spoon', 'chopsticks'], '쉬움: 음식 3개 · 칸 2개(숟가락·젓가락)')
    check(st['sel'] is not None and len(st['hint']) == 1 and st['hint'][0] == bin_of(st, st['sel']), '쉬움: 첫 음식 자동 선택 + 정답 칸 반짝(큰 힌트)')
    for sel, nm in [('.bin', '칸'), ('.food', '음식 카드'), ('.lv button', '단계 단추'), ('#sound', '소리 단추')]:
        ok_, r = size_ok(pg, sel); check(ok_, '쉬움 1920: %s 45px 이상 %s' % (nm, r[:3]))
    check(pg.evaluate("[...document.querySelectorAll('.bin')].every(e=>e.getBoundingClientRect().height>=150)"), '쉬움 1920: 칸 높이 150 이상')
    check(pg.evaluate("document.querySelectorAll('.food img').length")>=1 and pg.evaluate("[...document.querySelectorAll('.food img')].every(i=>i.complete&&i.naturalWidth>0)"), '쉬움: 음식 그림이 보임(기존 photos_food 재사용)')
    pg.screenshot(path=OUT + '/utensil_1920_easy.png')
    # 틀려 보기 → 안 놓임
    sel = st['sel']; wrong = [x for x in st['bins'] if x != bin_of(st, sel)][0]
    pg.click(force=True, selector='.bin[data-b="%s"]' % wrong); pg.wait_for_timeout(100)
    s2 = pg.evaluate(STATE); check(s2['placed'] == 0 and s2['sel'] == sel and '다시' in s2['guide'] or '반짝' in s2['guide'], '쉬움: 틀리면 안 놓이고 안내: ' + s2['guide'])
    pg.screenshot(path=OUT + '/utensil_1920_easy_wrong.png')
    # 맞게 눌러서 모두 놓기(누르기)
    n = 0
    while True:
        s = pg.evaluate(STATE)
        if s['praise']: break
        left = [f['n'] for f in s['foods'] if not f['gone']]
        if not left: break
        if s['sel'] != left[0]: click_food(pg, left[0])
        pg.click(force=True, selector='.bin[data-b="%s"]' % bin_of(s, left[0])); pg.wait_for_timeout(120); n += 1
        if n > 5: break
    s = pg.evaluate(STATE)
    check(s['praise'] and s['placed'] == 3, '쉬움: 3개 다 놓으면 칭찬 화면')
    check(pg.evaluate("document.querySelectorAll('.bin .chip').length") == 3, '쉬움: 놓은 음식이 칸 안에 쌓임')
    check(pg.evaluate("!!document.querySelector('#praise img').complete") and pg.evaluate("document.querySelector('#praise img').naturalWidth")>0, '칭찬 화면: 정이·무니 그림')
    ok_, r = size_ok(pg, '#praise button'); check(ok_, '칭찬 화면 단추 45px 이상 %s' % r)
    pg.screenshot(path=OUT + '/utensil_1920_praise.png')
    stats = pg.evaluate("JMUtensil.stats()"); lv = stats.get('levels', {}).get('easy', {})
    check(lv.get('ut_place_ok') == 3 and lv.get('ut_place_wrong') == 1 and lv.get('ut_done') == 1, '사용 기록(이 기기 세기): %s' % lv)
    ev = json.dumps(pg.evaluate("JMUtensil.events"), ensure_ascii=False)
    check(not any(x in ev for x in ['흑미', '배추', '메론', '임연수']), '사용 기록에 음식 이름·개인 정보 없음')
    # 다음 단계 → 보통
    pg.click('#next'); pg.wait_for_timeout(200); s = pg.evaluate(STATE)
    check(s['level'] == 'normal' and len(s['foods']) == 6 and s['bins'] == ['spoon', 'chopsticks', 'both'] and not s['hint'], '다음 단계 → 보통: 음식 6개 · 칸 3개 · 처음엔 힌트 없음')
    check(not s['praise'], '다음 단계: 칭찬 창 닫힘')
    # 보통: 같은 음식 2번 틀리면 반짝
    nm = s['foods'][0]['n']; click_food(pg, nm); wr = [x for x in s['bins'] if x != bin_of(s, nm)]
    pg.click(force=True, selector='.bin[data-b="%s"]' % wr[0]); pg.wait_for_timeout(80); h1 = pg.evaluate(STATE)['hint']
    pg.click(force=True, selector='.bin[data-b="%s"]' % wr[1 % len(wr)]); pg.wait_for_timeout(80); h2 = pg.evaluate(STATE)['hint']
    check(h1 == [] and h2 == [bin_of(s, nm)], '보통: 1번 틀리면 힌트 없음, 2번 틀리면 정답 칸 반짝 %s→%s' % (h1, h2))
    pg.screenshot(path=OUT + '/utensil_1920_normal.png')
    # 끌어놓기: 다른 음식을 칸으로
    nm2 = [f['n'] for f in s['foods'] if f['n'] != nm][0]; fb = pg.locator('.food[data-n="%s"]' % nm2).bounding_box(); bb = pg.locator('.bin[data-b="%s"]' % bin_of(s, nm2)).bounding_box()
    pg.mouse.move(fb['x'] + fb['width'] / 2, fb['y'] + fb['height'] / 2); pg.mouse.down(); pg.mouse.move(fb['x'] + fb['width'] / 2 + 40, fb['y'] + fb['height'] / 2 + 40, steps=4)
    pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2, steps=8); pg.screenshot(path=OUT + '/utensil_1920_dragging.png'); pg.mouse.up(); pg.wait_for_timeout(150)
    s3 = pg.evaluate(STATE); check(s3['placed'] == 1 and any(f['n'] == nm2 and f['gone'] for f in s3['foods']), '끌어놓기: 칸에 놓으면 맞게 들어감')
    ev = pg.evaluate("JMUtensil.events.filter(e=>e.how==='drag').length"); check(ev >= 1, '끌어놓기 기록(how=drag)')
    # 끌었는데 칸 밖 → 그대로
    left = [f['n'] for f in s3['foods'] if not f['gone']][0]; fb = pg.locator('.food[data-n="%s"]' % left).bounding_box()
    pg.mouse.move(fb['x'] + 20, fb['y'] + 20); pg.mouse.down(); pg.mouse.move(fb['x'] + 80, fb['y'] + 60, steps=4); pg.mouse.up(); pg.wait_for_timeout(100)
    check(pg.evaluate(STATE)['placed'] == 1, '끌다가 칸 밖에 놓으면 그대로(오답 아님)')
    # 어려움
    pg.click('.lv button[data-lv="hard"]'); pg.wait_for_timeout(200); s = pg.evaluate(STATE)
    check(s['level'] == 'hard' and len(s['foods']) == 6 and s['bins'] == ['spoon', 'chopsticks', 'both'] and not s['hint'], '어려움: 오늘(모의) 메뉴 전체 6개 · 힌트 없음')
    check(pg.evaluate("document.getElementById('note').hidden"), '어려움(메뉴 있음): 연습 음식 안내 없음')
    pg.screenshot(path=OUT + '/utensil_1920_hard.png')
    check(not real_errs(errs), '데스크톱 콘솔 오류 0 %s' % real_errs(errs)); c.close()
    # ───── 급식 정보를 못 받을 때(오프라인 모사): 연습 음식 ─────
    c, pg, errs = new(b, 'level=hard&seed=2&sound=off&date=2026-12-08')
    s = pg.evaluate(STATE); check(len(s['foods']) == 6 and not pg.evaluate("document.getElementById('note').hidden"), '급식 못 받음: 연습 음식 6개 + 안내 글 (%s)' % pg.evaluate("document.getElementById('note').textContent"))
    check(not real_errs(errs), '급식 못 받음 콘솔 오류 0 %s' % real_errs(errs)); c.close()
    # ───── 이 기기에 남은 오늘 급식(급식판 앱 저장)을 쓰는지 ─────
    c = ctxnew(b, 1920, 1080); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://wt.test/weather/pbs/utensil/index.html?level=hard&sound=off&date=2026-12-08'); pg.evaluate("localStorage.setItem('jm-tray.cache', JSON.stringify({'20261208': {ymd:'20261208', rice:'현미밥', soup:'미역국', small:['돈육야채볶음','야채계란말이','깍두기','사과']}}))"); pg.reload(); pg.wait_for_selector('.food'); pg.wait_for_timeout(200)
    s = pg.evaluate(STATE); names = sorted(f['n'] for f in s['foods'])
    check(names == sorted(['현미밥', '미역국', '돈육야채볶음', '야채계란말이', '깍두기', '사과']), '급식판 앱이 남긴 오늘 급식으로 어려움 구성: %s' % names)
    check(dict(s['tools'])['현미밥'] == 'spoon' and dict(s['tools'])['미역국'] == 'spoon' and dict(s['tools'])['깍두기'] == 'chopsticks', '밥·국=숟가락, 김치=젓가락')
    check(pg.evaluate("[...document.querySelectorAll('.food.noimg')].map(e=>e.dataset.n)") == ['미역국'], '그림 없는 음식은 글자 카드(%s)' % pg.evaluate("[...document.querySelectorAll('.food.noimg')].map(e=>e.dataset.n)"))
    # 선생님이 json 고치기 모사: 사과를 숟가락으로 → 반영
    def fix(route):
        t = json.load(open(ROOT + '/weather/pbs/utensil/utensil.json', encoding='utf8')); t['exact']['사과'] = 'both'
        route.fulfill(status=200, body=json.dumps(t, ensure_ascii=False), content_type='application/json')
    c.route('**/utensil/utensil.json*', fix); pg.reload(); pg.wait_for_selector('.food'); pg.wait_for_timeout(200)
    check(dict(pg.evaluate(STATE)['tools'])['사과'] == 'both', 'utensil.json 한 곳을 고치면 도구가 바뀜(사과→둘 다)')
    check(not real_errs(errs), '콘솔 오류 0'); c.close()
    # ───── 폰 세로 390×844(터치) ─────
    c, pg, errs = new(b, 'mock&level=normal&seed=1&sound=off&date=2026-12-08', 390, 844, True)
    for sel, nm in [('.bin', '칸'), ('.food', '음식 카드'), ('.lv button', '단계 단추'), ('#sound', '소리 단추')]:
        ok_, r = size_ok(pg, sel); check(ok_, '폰: %s 45px 이상 %s' % (nm, r[:3]))
    check(pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1 && document.getElementById('app').scrollHeight<=innerHeight+2"), '폰: 화면 안(가로·세로 넘침 없음)')
    pg.screenshot(path=OUT + '/utensil_phone_normal.png')
    s = pg.evaluate(STATE); nm = s['foods'][0]['n']; pg.tap('.food[data-n="%s"]' % nm); pg.tap('.bin[data-b="%s"]' % bin_of(s, nm), force=True); pg.wait_for_timeout(120)
    check(pg.evaluate(STATE)['placed'] == 1, '폰: 터치로 누르기 두 번에 놓임')
    pg.screenshot(path=OUT + '/utensil_phone_placed.png')
    check(not real_errs(errs), '폰 콘솔 오류 0 %s' % real_errs(errs)); c.close()
    c, pg, errs = new(b, 'mock&level=easy&seed=1&sound=off&date=2026-12-08', 390, 844, True); pg.screenshot(path=OUT + '/utensil_phone_easy.png'); c.close()
    # ───── 전자칠판 1366×768 ─────
    c, pg, errs = new(b, 'mock&level=hard&seed=1&sound=off&date=2026-12-08', 1366, 768)
    check(pg.evaluate("document.getElementById('app').scrollHeight<=innerHeight+2"), '1366×768 어려움: 세로 넘침 없음'); pg.screenshot(path=OUT + '/utensil_1366_hard.png'); c.close()
    # ───── 정문 상황판·배봉: 시안 요청/링크 없음 ─────
    for q in ['', '&school=baebong']:
        c = ctxnew(b, 1920, 1080); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); REQ.clear()
        pg.goto('http://wt.test/weather/index.html?date=2026-12-08&time=09:10' + q); pg.wait_for_timeout(4500)
        check(not any('utensil' in u for u in REQ), '상황판%s: utensil 요청 0' % (q or '(정문)')); check('utensil' not in pg.content(), '상황판%s: utensil 링크 0' % (q or '(정문)'))
        check(not real_errs(errs), '상황판%s 콘솔 오류 0 %s' % (q or '(정문)', real_errs(errs))); c.close()
    # ───── 사진(img/*.webp) 없으면 그림으로 대체 ─────
    for lv in ['easy', 'normal', 'hard']:
        c, pg, errs = new(b, 'mock&level=%s&seed=1&sound=off&date=2026-12-08' % lv); pg.wait_for_timeout(800)
        n = pg.evaluate("document.querySelectorAll('.bin').length"); sv = pg.evaluate("document.querySelectorAll('.bin svg').length"); im = pg.evaluate("document.querySelectorAll('.bin img.uphoto').length")
        check(n > 0 and sv + im == n, '사진 대체(%s): 칸 %d = 그림 %d + 사진 %d' % (lv, n, sv, im)); check(im == n and pg.evaluate("[...document.querySelectorAll('.bin img.uphoto')].every(i=>i.complete&&i.naturalWidth>0)"), '실제 사진 표시(%s): 사진 %d/%d' % (lv, im, n)); pg.screenshot(path=OUT + '/utensil_photo_%s.png' % lv); c.close()
    b.close()
print('\n실패 %d' % len(fails)); sys.exit(1 if fails else 0)
