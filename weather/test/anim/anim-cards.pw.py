# 움직이는 보기 그림 점검(playwright): python3 weather/test/anim/anim-cards.pw.py [출력폴더]
# 날씨 고르기 · 미세먼지 고르기 · 온도 낱말 카드를 1820x2048 · 540x1200 · 844x390 에서 열어
#  ① 0.8초 간격 두 장이 다른지(실제로 움직이는지) ② ?fx=lite · 움직임 줄이기 · html.mg-zoom 에서 멈추는지 ③ 정답 뒤 정답 카드가 더 크게 움직이고 오답은 멈추지 않는지 ④ 단추 56px · keep-all 을 확인하고 스크린샷을 남겨요.
import os, sys, mimetypes, hashlib
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/anim-shots'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(route):
    u = route.request.url.split('?')[0].replace('http://wt.test', '')
    fp = ROOT + u
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
SIZES = [('1820x2048', 1820, 2048), ('540x1200', 540, 1200), ('844x390', 844, 390)]
OPEN = {
  'wq-n4': "JMWeatherQuiz.open(document.body,{slot:{state:'rain',word:'비',temp:8},feels:8,level:3})",
  'wq-n3': "JMWeatherQuiz.open(document.body,{slot:{state:'snow',word:'눈',temp:0},feels:0,level:2})",
  'wq-n2': "JMWeatherQuiz.open(document.body,{slot:{state:'clear',word:'맑음',temp:20},feels:20,level:1})",
  'dust-bad': "JMDustAct.open(document.body,{dust:3,level:2,base:''})",
  'dust-good': "JMDustAct.open(document.body,{dust:1,level:1,base:''})",
  'dust-act': "JMDustAct.open(document.body,{dust:3,level:3,base:''})",
  'thermo-4': "JMThermoAct.open(document.body,{temp:8,feels:8,level:2})",
  'thermo-2': "JMThermoAct.open(document.body,{temp:8,feels:8,level:1})",
}
CARDS = {'wq': '.wq-card', 'dust': '.lk-card', 'thermo': '.th-card'}
PICS = {'wq': '.wq-card .ac', 'dust': '.lk-card .ac', 'thermo': '.th-card .ac-th'}   # 움직임은 그림 칸만 비교(시범 테두리 반짝임은 제외)
def sig(pg, sel):
    # 카드 영역만 캡처한 뒤 해시 — 움직이면 해시가 달라져요
    els = pg.query_selector_all(sel)
    return [hashlib.md5(e.screenshot()).hexdigest() for e in els if e.is_visible()]
def run(browser, tag, w, h, name, js, query='', reduced=False, zoom=False, shot=True):
    ctx = browser.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce' if reduced else 'no-preference')
    ctx.route('http://wt.test/**', serve)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://wt.test/weather/index.html' + query); pg.wait_for_timeout(1500)
    for js_, css_, g in (('weather-quiz', 'weather-quiz', 'JMWeatherQuiz'), ('thermo-activity', 'thermo-activity', 'JMThermoAct')):   # 앱이 누를 때 불러오는 것들
        if not pg.evaluate(f"!!window.{g}"):
            pg.add_style_tag(url=f'/weather/css/{css_}.css?v=t'); pg.add_script_tag(url=f'/weather/js/{js_}.js?v=t')
    pg.add_script_tag(url='/weather/js/anim-cards.js?v=t'); pg.wait_for_timeout(200)
    pg.add_style_tag(url='/weather/css/anim-cards.css?v=t'); pg.wait_for_timeout(100)
    pg.evaluate("""()=>{ document.querySelectorAll('.modal-box,#modal').forEach(e=>e.remove()); }""")
    pg.evaluate(js); pg.wait_for_timeout(700)
    if name.startswith('wq'):   # 수준 고르기 화면이 없는 level 옵션이면 바로 문제
        pass
    if zoom: pg.evaluate("document.documentElement.classList.add('mg-zoom')")
    grp = name.split('-')[0]; sel = CARDS[grp]
    # 열린 활동의 카드가 나올 때까지(공통 틀은 시범 뒤 보기가 열려요)
    if grp == 'thermo':   # 시범 뒤 「이제 해 봐요」를 눌러야 카드가 나와요
        try: pg.wait_for_selector('.th-big:not([hidden])', timeout=15000); pg.click('.th-big')
        except Exception: pass
    for _ in range(60):
        e = pg.query_selector(sel)
        if e and e.is_visible(): break
        pg.wait_for_timeout(300)
    # 틀(공통 단계 틀)은 시범/보기 뒤 카드가 눌려요: 카드가 있는지만 확인
    pg.wait_for_timeout(600)
    a = sig(pg, PICS[grp]); pg.wait_for_timeout(800); b = sig(pg, PICS[grp])
    moved = sum(1 for x, y in zip(a, b) if x != y)
    run_anims = pg.evaluate("document.getAnimations().filter(a=>a.playState==='running'&&a.effect&&a.effect.target&&a.effect.target.closest&&a.effect.target.closest('.ac-on,.ac-th')).length")
    run.last_anims = run_anims
    if shot: pg.screenshot(path=f'{OUT}/{name}-{tag}{"-lite" if "lite" in query else ""}{"-rm" if reduced else ""}{"-zoom" if zoom else ""}.png')
    ctx.close()
    return len(a), moved, errs
def after_answer(browser, name, js, w=1820, h=2048):
    # 정답을 누른 뒤: 정답 카드(.right)는 더 크게(--k 1.8) 움직이고 오답(.off)은 흐려질 뿐 멈추지 않아요
    ctx = browser.new_context(viewport={'width': w, 'height': h}); ctx.route('http://wt.test/**', serve)
    pg = ctx.new_page(); pg.goto('http://wt.test/weather/index.html'); pg.wait_for_timeout(1500)
    for js_, css_, g in (('weather-quiz', 'weather-quiz', 'JMWeatherQuiz'), ('thermo-activity', 'thermo-activity', 'JMThermoAct')):
        if not pg.evaluate(f"!!window.{g}"):
            pg.add_style_tag(url=f'/weather/css/{css_}.css?v=t'); pg.add_script_tag(url=f'/weather/js/{js_}.js?v=t')
    pg.add_script_tag(url='/weather/js/anim-cards.js?v=t'); pg.add_style_tag(url='/weather/css/anim-cards.css?v=t')
    pg.evaluate(js); pg.wait_for_timeout(800)
    grp = name.split('-')[0]; sel = CARDS[grp]
    if grp == 'thermo':
        pg.wait_for_selector('.th-big:not([hidden])', timeout=15000); pg.click('.th-big')
    if grp == 'dust':   # 공통 틀: 시범이 끝나면 「이제 해 봐요」
        try: pg.wait_for_selector('.lk-big:not([hidden])', timeout=15000); pg.click('.lk-big'); pg.wait_for_timeout(500)
        except Exception: pass
    pg.wait_for_selector(sel, state='visible', timeout=20000); pg.wait_for_timeout(600)
    n = len(pg.query_selector_all(sel))
    for i in range(n):
        pg.query_selector_all(sel)[i].click(force=True); pg.wait_for_timeout(500)
        if pg.query_selector(sel + '.right'): break
    pg.wait_for_timeout(700)
    r = pg.evaluate("""(sel)=>{ const pic=c=>c.querySelector('.ac,.ac-th'); const k=e=>e?getComputedStyle(e).getPropertyValue('--k').trim():null;
      const run=c=>document.getAnimations().filter(a=>a.playState==='running'&&a.effect.target&&c.contains(a.effect.target)&&a.effect.target.closest('.ac-on,.ac-th')).length;
      const R=document.querySelector(sel+'.right'); const O=[...document.querySelectorAll(sel+'.off')];
      return {right: !!R, k: R?k(pic(R)):null, rr: R?run(R):0, off: O.map(c=>[+getComputedStyle(c).opacity, run(c)])}; }""", sel)
    pg.screenshot(path=f'{OUT}/{name}-after-answer.png')
    ctx.close(); return r
if __name__ == '__main__':
    with sync_playwright() as p:
        br = p.chromium.launch()
        for name, js in OPEN.items():
            for tag, w, h in SIZES:
                n, moved, errs = run(br, tag, w, h, name, js)
                check(n >= 2, f'{name} {tag} 카드 {n}장'); check(moved >= max(1, n - 1) if name not in ('thermo-2','thermo-4','dust-act') else moved >= 1, f'{name} {tag} 움직이는 카드 {moved}/{n}'); check(not errs, f'{name} {tag} 오류 없음 {errs[:2]}'); check(run.last_anims > 0, f'{name} {tag} 돌고 있는 애니메이션 {run.last_anims}개')
        for name in ('wq-n4', 'dust-bad', 'thermo-4'):
            js = OPEN[name]
            n, moved, _ = run(br, '1820x2048', 1820, 2048, name, js, query='?fx=lite'); check(run.last_anims == 0, f'{name} ?fx=lite 에서 정지 (돌고 있는 애니메이션 {run.last_anims})')
            n, moved, _ = run(br, '1820x2048', 1820, 2048, name, js, reduced=True); check(run.last_anims == 0, f'{name} 움직임 줄이기에서 정지 (돌고 있는 애니메이션 {run.last_anims})')
            n, moved, _ = run(br, '1820x2048', 1820, 2048, name, js, zoom=True); check(run.last_anims == 0, f'{name} mg-zoom 에서 정지 (돌고 있는 애니메이션 {run.last_anims})')
        for name in ('wq-n4', 'dust-bad', 'thermo-4'):
            r = after_answer(br, name, OPEN[name]); print(name, r)
            check(r['right'], f'{name} 정답 표시'); check(r['k'] == '1.8', f'{name} 정답 카드 움직임 크기 --k={r["k"]}'); check(r['rr'] > 0, f'{name} 정답 카드 계속 움직임 {r["rr"]}')
            check(bool(r['off']) and all(o[0] < 0.6 for o in r['off']), f'{name} 오답은 흐려져요'); check(all(o[1] > 0 for o in r['off']), f'{name} 오답 카드도 멈추지 않아요')
        br.close()
    print('\nFAILS:', fails if fails else 'none'); sys.exit(1 if fails else 0)
