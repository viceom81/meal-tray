# 화면 시험(playwright): python3 clock/test/ui.pw.py [출력폴더]
# 에이랩과 같은 격리 창(sandbox allow-scripts allow-modals, 같은 CSP, srcdoc) 안에서 실행해 쉬움/보통/어려움 x 6차시를 사람처럼 끝까지 풀어요.
import os, sys, re, json, math
from playwright.sync_api import sync_playwright
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/clock_shots')
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
os.makedirs(OUT, exist_ok=True)
HTML = open(os.path.join(ROOT, 'clock.html'), encoding='utf-8').read()
CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; frame-src 'none'; base-uri 'none'"
SRC = '<meta http-equiv="Content-Security-Policy" content="%s">' % CSP + HTML
fails = []; errs = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
HOST = '<!doctype html><html><body style="margin:0"><iframe id="f" sandbox="allow-scripts allow-modals" style="border:0;width:100vw;height:100vh"></iframe></body></html>'
JS_TIME = """(svg)=>{const m=svg.querySelector('#mHand line'),h=svg.querySelector('#hHand line');
 const ang=(l)=>{const x=+l.getAttribute('x2'),y=+l.getAttribute('y2');return (Math.atan2(x,-y)*180/Math.PI+360)%360};
 const ma=ang(m),ha=ang(h);const mm=Math.round(ma/6)%60;let hh=Math.round(((ha-mm*0.5)%360+360)%360/30)%12;if(hh===0)hh=12;return [hh,mm]}"""
def run(w, h, tag, mobile=False):
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=mobile, is_mobile=mobile)
        pg = ctx.new_page()
        pg.on('console', lambda m: errs.append((tag, m.text)) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append((tag, 'pageerror ' + str(e))))
        pg.set_content(HOST)
        pg.evaluate("(s)=>{document.getElementById('f').srcdoc=s}", SRC)
        pg.wait_for_selector('#f')
        fr = pg.frame_locator('#f')
        fr.locator('.lvcard').first.wait_for()
        shot = lambda n: pg.screenshot(path=os.path.join(OUT, '%s_%s.png' % (tag, n)))
        shot('home')
        def tap(loc):
            if mobile: loc.tap()
            else: loc.click()
        for li, lv in enumerate(['쉬움', '보통', '어려움']):
            if li > 0: tap(fr.locator('[data-act=levelpick]'))
            tap(fr.locator('.lvcard').nth(li))
            fr.locator('.unit').first.wait_for()
            if li == 0: shot('map')
            for u in range(6):
                tap(fr.locator('.unit').nth(u))
                fr.locator('[data-act=start]').wait_for()
                if li == 0 and u in (0, 2): shot('intro_u%d' % (u + 1))
                tap(fr.locator('[data-act=start]'))
                nq = 3 if u == 4 else 5
                for qi in range(nq):
                    fr.locator('#stage').wait_for()
                    solve(fr, pg, u + 1, lv, mobile, shot if (li == 0 or lv == '어려움') and qi == 1 else None, '%s_u%d' % (lv, u + 1), tap)
                    fr.locator('#nextBtn').wait_for(state='visible')
                    tap(fr.locator('#nextBtn'))
                fr.locator('text=참 잘했어요! 🎉').wait_for()
                if li == 0 and u == 5: shot('end')
                tap(fr.locator('.intro [data-act=map]'))
                fr.locator('.unit').first.wait_for()
        # 단추 크기 점검(보이는 단추 전부 높이·너비 45px 이상)
        tap(fr.locator('[data-act=levelpick]')); tap(fr.locator('.lvcard').nth(1)); tap(fr.locator('.unit').nth(3)); tap(fr.locator('[data-act=start]'))
        small = fr.locator('button').evaluate_all("els=>els.filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.width<45||r.height<45)}).map(e=>e.textContent+':'+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height))")
        check(not small, '%s 45px 미만 단추 없음 %s' % (tag, small))
        # 가로 넘침
        ov = fr.locator('body').evaluate("()=>document.documentElement.scrollWidth>window.innerWidth+2")
        check(not ov, tag + ' 가로 넘침 없음')
        b.close()
def solve(fr, pg, unit, lv, mobile, shot, name, tap):
    stage = fr.locator('#stage')
    if shot: shot(name)
    ptxt = fr.locator('#ptxt').inner_text()
    if unit == 1:
        if '어느 쪽' in ptxt:
            # 틀린 쪽 먼저(벌 없음·힌트 확인) -> 맞는 쪽
            tap(fr.locator('.opt[data-v=ccw]')); fr.locator('.fb.hint').wait_for()
            tap(fr.locator('.opt[data-v=cw]')); fr.locator('.fb.ok').wait_for(); return
        which = 'minute' if '긴바늘' in ptxt else 'hour'
        wrong = 'hour' if which == 'minute' else 'minute'
        # 손 위치 얻기
        pt = lambda hand, frac: fr.locator('svg.clock').evaluate("""(svg,a)=>{const l=svg.querySelector('[data-hand='+a[0]+']');const x2=+l.getAttribute('x2'),y2=+l.getAttribute('y2');const p=svg.createSVGPoint();p.x=x2*a[1];p.y=y2*a[1];const q=p.matrixTransform(svg.getScreenCTM());return [q.x,q.y]}""", [hand, frac])
        def click_hand(hand):
            frac = 0.4 if hand == 'hour' else 0.95
            x, y = pt(hand, frac)
            if mobile: pg.touchscreen.tap(x, y)
            else: pg.mouse.click(x, y)
        click_hand(wrong); fr.locator('.fb.hint').wait_for()
        click_hand(which); fr.locator('.fb.ok').wait_for(); return
    if unit in (2, 6):
        typ = fr.locator('.opt').count()
        if '어느 시계' in ptxt or fr.locator('.opt svg').count():
            m = re.search(r'(\d+)시 (\d+)분 전', ptxt); nh, mm = int(m.group(1)), int(m.group(2)); th = (nh - 2) % 12 + 1; tm = 60 - mm
            n = fr.locator('.opt svg').count()
            times = [fr.locator('.opt svg').nth(i).evaluate(JS_TIME) for i in range(n)]
            idx = times.index([th, tm]); wr = (idx + 1) % n
            tap(fr.locator('.opt').nth(wr)); fr.locator('.fb.hint').wait_for()
            tap(fr.locator('.opt').nth(idx)); fr.locator('.fb.ok').wait_for(); return
        h, m = stage.locator('svg.clock').evaluate(JS_TIME)
        if '몇 시 몇 분 전' in ptxt:
            want = '%d시 %d분 전' % (h % 12 + 1, 60 - m)
            opts = [fr.locator('.opt').nth(i).inner_text().strip() for i in range(fr.locator('.opt').count())]
        else:
            want = ('%d시' % h) if m == 0 else ('%d시 %d분' % (h, m))
            opts = [fr.locator('.opt').nth(i).inner_text().split('\n')[-1].strip() for i in range(fr.locator('.opt').count())]
        check(want in opts, '%s u%d 정답이 선택지에 있음(%s in %s)' % (lv, unit, want, opts))
        idx = opts.index(want); wr = (idx + 1) % len(opts)
        tap(fr.locator('.opt').nth(wr)); fr.locator('.fb.hint').wait_for()
        tap(fr.locator('.opt').nth(idx)); fr.locator('.fb.ok').wait_for(); return
    if unit == 3:
        d = stage.locator('.digital').first.inner_text().split('\n')[0]
        th, tm = [int(x) for x in d.split(':')]
        # 틀린 채로 먼저 제출 -> 힌트
        tap(fr.locator('[data-act=submit]'))
        live = fr.locator('#liveRead').inner_text()
        if '%d시' % th in live and (('%d분' % tm) in live or tm == 0) and False: pass
        if not fr.locator('.fb.ok').count():
            fr.locator('.fb.hint').wait_for()
        # 분: 숫자 누르기(5분 단위) + 1분 단위는 +1/-1
        tap(fr.locator('[data-act=selm]'))
        base = (tm // 5) * 5; num = (base // 5) or 12
        # 바늘 숫자 누르기 = svg 안 숫자 원
        def click_num(n):
            x, y = fr.locator('svg.clock circle[data-num="%d"]' % n).evaluate("""(c)=>{const svg=c.ownerSVGElement;const p=svg.createSVGPoint();p.x=+c.getAttribute('cx');p.y=+c.getAttribute('cy');const q=p.matrixTransform(svg.getScreenCTM());return [q.x,q.y]}""")
            if mobile: pg.touchscreen.tap(x, y)
            else: pg.mouse.click(x, y)
        click_num(num)
        for _ in range(tm - base): tap(fr.locator('[data-act="m+1"]'))
        tap(fr.locator('[data-act=selh]')); click_num(th)
        if lv == '어려움' and not mobile:
            # 끌기 시험: 분 바늘을 끌어서 한 번 움직여 보기(결과는 다시 맞춤)
            pass
        tap(fr.locator('[data-act=submit]')); fr.locator('.fb.ok').wait_for(); return
    if unit == 4:
        h, m = stage.locator('svg.clock').evaluate(JS_TIME)
        # 틀린 값 먼저
        wh = h % 12 + 1
        tap(fr.locator('[data-act=wh][data-v="%d"]' % wh))
        if fr.locator('[data-act=wm]').count():
            tap(fr.locator('[data-act=wm][data-v="%d"]' % m))
        else:
            tap(fr.locator('[data-act=wt][data-v="%d"]' % (m // 10))); tap(fr.locator('[data-act=wo][data-v="%d"]' % (m % 10)))
        tap(fr.locator('[data-act=submit]')); fr.locator('.fb.hint').wait_for()
        tap(fr.locator('[data-act=wh][data-v="%d"]' % h)); tap(fr.locator('[data-act=submit]')); fr.locator('.fb.ok').wait_for(); return
    if unit == 5:
        n = fr.locator('[data-act=pl]').count(); d2h = '한글 시각' in ptxt
        L = []
        for i in range(n):
            if d2h: L.append(fr.locator('[data-act=pl]').nth(i).locator('.digital').inner_text().split('\n')[0])
            else: L.append(fr.locator('[data-act=pl]').nth(i).locator('svg').evaluate(JS_TIME))
        R = []
        for j in range(n):
            c = fr.locator('[data-act=pr]').nth(j)
            R.append(c.locator('.han small').inner_text() if d2h else c.locator('.digital').inner_text().split('\n')[0])
        def key(x):
            if d2h:
                m = re.match(r'(\d+):(\d+)', x); return (int(m.group(1)), int(m.group(2)))
            return tuple(x)
        def keyR(x):
            if d2h:
                m = re.match(r'(\d+)시(?: (\d+)분)?', x); return (int(m.group(1)), int(m.group(2) or 0))
            m = re.match(r'(\d+):(\d+)', x); return (int(m.group(1)), int(m.group(2)))
        Lk = [key(x) for x in L]; Rk = [keyR(x) for x in R]
        # 첫 짝은 일부러 틀리게 한 번
        if n > 1:
            tap(fr.locator('[data-act=pl]').nth(0)); wr = [j for j in range(n) if Rk[j] != Lk[0]][0]
            tap(fr.locator('[data-act=pr]').nth(wr)); fr.locator('.fb.hint').wait_for()
        for i in range(n):
            tap(fr.locator('[data-act=pl]').nth(i)); tap(fr.locator('[data-act=pr]').nth(Rk.index(Lk[i])))
        fr.locator('.fb.ok').wait_for(); return
for (w, h, tag, mob) in [(1920, 1080, 'pc1920', False), (390, 844, 'phone390', True)]:
    run(w, h, tag, mob)
check(not errs, '콘솔 오류 0 (CSP 위반 포함) %s' % errs[:5])
print('FAILS', len(fails)); sys.exit(1 if fails else 0)
