# 글자 짝꿍 다이얼 조작 화면 점검(playwright): python3 weather/test/hangul/hangul-dial.pw.py [출력폴더] [대표 스크린샷 경로]
# 1920x1080 · 1820x2048 · 540x1200 · 844x390 에서 다이얼 모드로 쉬움 「아기」(구경 포함) · 어려움 「감」·「곰」(가로 모음)·「닭갈비」(겹받침)를
# 마우스 끌기 · 터치 끌기(CDP) · ▲▼ 단추 · 키보드 ↑↓ · 마우스 휠로 끝까지 하며 확인해요:
#   「정해요」 없이는 확정되지 않음 · 틀리면 「다시 돌려 봐요」 + 방향 힌트(빨강·X 없음) · 겹침·잘림·단추 56px(hangul.pw.py AUDIT) · 콘솔 오류 0
#   + 수준 고르기 「꾹 눌러 바꾸기」·선생님 설정 「조작」(저장 병합) · 위젯(mount) 축소 다이얼 · ?fx=lite 즉시 이동
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/hf-dial-shots'
LIVE = sys.argv[2] if len(sys.argv) > 2 else os.path.join(OUT, 'hangul-dial-live.png')
_src = open(os.path.join(HERE, 'hangul.pw.py'), encoding='utf-8').read()
_ns = {'__file__': os.path.join(HERE, 'hangul.pw.py')}
_argv = sys.argv; sys.argv = [_argv[0], OUT]
exec(compile(_src.split('with sync_playwright() as p:')[0], 'hangul.pw.py', 'exec'), _ns)
sys.argv = _argv
from playwright.sync_api import sync_playwright
check, audit, ctxnew, wait_for, fails = _ns['check'], _ns['audit'], _ns['ctxnew'], _ns['wait_for'], _ns['fails']
os.makedirs(OUT, exist_ok=True)
URL = 'http://wt.test/weather/test/hangul/dial.html'

ST = """(()=>{const s=__inst.state,b=s.dial,st=s.steps[s.pi];
 const o={ph:s.phase,kind:st&&st.kind,board:!!b,si:s.ci,recs:s.recs.length,word:s.word};
 if(!b) return o; const r=b.current(),d=r&&b.dials[r];
 o.r=r;o.busy=b.state.busy;o.demo=b.state.demo;
 if(d){o.idx=d.index();o.ans=d.ans;o.n=d.n;o.locked=d.isLocked();o.val=d.value();o.list=d.list.join('');}
 return o;})()"""
def dist_of(s):
    fw = (s['ans'] - s['idx']) % s['n']; bw = s['n'] - fw
    return fw if fw <= bw else -bw
def box(pg, sel):
    return pg.locator(sel).first.bounding_box()
def tapc(pg, sel, touch):
    bb = box(pg, sel)
    if touch: pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2)
    else: pg.mouse.click(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2)

def drag_mouse(pg, r, d, shot=None):
    bb = box(pg, '.hdb-%s .hd-win' % r); ih = bb['height'] / 3
    x, y = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2
    pg.mouse.move(x, y); pg.mouse.down()
    steps = max(8, abs(d) * 10); dy = -d * ih
    for k in range(1, steps + 1):
        pg.mouse.move(x, y + dy * k / steps); pg.wait_for_timeout(30)
        if shot and k == int(steps * 0.62): pg.screenshot(path=shot)   # 두 글자 사이에 걸친 「돌리는 중」
    pg.wait_for_timeout(120); pg.mouse.up()
def drag_touch(pg, cdp, r, d):
    bb = box(pg, '.hdb-%s .hd-win' % r); ih = bb['height'] / 3
    x, y = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
    steps = max(8, abs(d) * 10); dy = -d * ih
    for k in range(1, steps + 1):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y + dy * k / steps}]}); pg.wait_for_timeout(30)
    pg.wait_for_timeout(120); cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})

def turn(pg, cdp, s, method, touch, shot=None):
    d = dist_of(s)
    if d == 0: return
    if method == 'drag': drag_mouse(pg, s['r'], d, shot)
    elif method == 'touch': drag_touch(pg, cdp, s['r'], d)
    elif method == 'key':
        pg.locator('.hdb-%s .hd' % s['r']).first.focus()
        for _ in range(abs(d)): pg.keyboard.press('ArrowUp' if d > 0 else 'ArrowDown'); pg.wait_for_timeout(330)
    elif method == 'wheel':
        bb = box(pg, '.hdb-%s .hd-win' % s['r']); pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2)
        for _ in range(abs(d)): pg.mouse.wheel(0, 60 if d > 0 else -60); pg.wait_for_timeout(330)
    else:
        for _ in range(abs(d)): tapc(pg, '.hdb-up' if d > 0 else '.hdb-dn', touch); pg.wait_for_timeout(330)
    pg.wait_for_timeout(700)

def play(pg, cdp, tag, touch, methods, shots=False, live=None):
    wait_for(pg, "document.querySelector('.hf-pic')"); pg.wait_for_timeout(200)
    pg.locator('.hf-pic').first.click() if not touch else tapc(pg, '.hf-pic', True)
    pg.wait_for_timeout(150); tapc(pg, '.hf-go', touch)
    k = 0; wrong_tested = set(); audited = False; methods_used = set(); seen_demo = False; noauto = 0; lastkey = None
    for _ in range(3000):
        pg.wait_for_timeout(70)
        s = pg.evaluate(ST)
        if s['ph'] == 'done': break
        if s['kind'] == 'see':
            seen_demo = seen_demo or s.get('demo', False)
            continue
        if not s['board'] or not s.get('r') or s.get('busy') or s.get('locked'): continue
        key = (s['si'], s['r'])
        if key == lastkey and s['idx'] == s['ans']:
            continue
        if s['word'] not in wrong_tested:   # 처음 다이얼: 정답이 아닌 채로 「정해요」 → 다시 돌려 봐요 + 방향 힌트
            wrong_tested.add(s['word'])
            check(s['idx'] != s['ans'], tag + ' 시작 칸은 정답이 아님(%s %s)' % (s['list'], s['val']))
            if not audited:
                pg.wait_for_timeout(500)   # 틀 줄이 판 옆으로 줄어드는 전환(.38s)이 끝난 뒤
                audit(pg, tag + ' 다이얼 판', allow_small=('조각',)); audited = True
                if shots: pg.screenshot(path=OUT + '/%s-board.png' % tag)
            tapc(pg, '.hdb-ok', touch); pg.wait_for_timeout(250)
            w = pg.evaluate("""(()=>{const b=document.querySelector('.hf-bubble'),cs=getComputedStyle(b);const s=__inst.state.dial;const r=s.current();
              return {t:b.textContent,soft:b.classList.contains('soft'),hint:!!document.querySelector('.hdb-step.hf-hint'),locked:s.dials[r].isLocked(),bg:cs.backgroundColor,
              x:/[✕×X]/.test(b.textContent),wrong:s.state.rec?s.state.rec.wrong:-1}})()""")
            check('다시 돌려 봐요' in w['t'] and w['soft'] and not w['x'], tag + ' 틀리면 「다시 돌려 봐요」(X 없음) ' + w['t'])
            check(w['hint'], tag + ' 틀리면 방향(▲/▼) 힌트')
            check(not w['locked'] and w['wrong'] == 1, tag + ' 틀린 후보는 고정 안 됨·틀림 1회 기록')
            check(w['bg'] in ('rgb(255, 243, 214)',), tag + ' 말풍선 빨강 아님 ' + w['bg'])
            pg.wait_for_timeout(200); s = pg.evaluate(ST)
        m = methods[k % len(methods)]; k += 1; methods_used.add(m)
        turn(pg, cdp, s, m, touch, shot=(live if live and k == 1 else None))
        s2 = pg.evaluate(ST)
        if s2.get('r') == s['r'] and s2['idx'] != s2['ans']:   # 끌기 결과가 한 칸 어긋나면 단추로 마저
            turn(pg, cdp, s2, 'buttons', touch); s2 = pg.evaluate(ST)
        check(s2['idx'] == s2['ans'], tag + ' %s 로 정답까지 (%s %s)' % (m, s['r'], s2.get('val')))
        if noauto < 2:   # 「정해요」 없이 기다려도 확정되지 않음
            pg.wait_for_timeout(1300); s3 = pg.evaluate(ST)
            check(s3.get('r') == s['r'] and not s3.get('locked') and s3['recs'] == s['recs'], tag + ' 정해요 없이 확정되지 않음'); noauto += 1
        if shots and k == 2: pg.screenshot(path=OUT + '/%s-mid.png' % tag)
        tapc(pg, '.hdb-ok', touch); lastkey = key; pg.wait_for_timeout(300)
    s = pg.evaluate(ST)
    check(s['ph'] == 'done', tag + ' 낱말 완성까지')
    pg.wait_for_timeout(600)
    if shots: pg.screenshot(path=OUT + '/%s-done.png' % tag)
    audit(pg, tag + ' 완성')
    return seen_demo, methods_used

with sync_playwright() as p:
    b = p.chromium.launch()
    errs = []
    for (W, H, touch, methods) in [(1920, 1080, False, ['drag', 'buttons', 'key', 'wheel']), (1820, 2048, False, ['drag', 'buttons', 'wheel']),
                                   (540, 1200, True, ['touch', 'buttons']), (844, 390, True, ['touch', 'buttons'])]:
        c = ctxnew(b, W, H, touch)
        for lv, w in [(1, '아기'), (3, '감'), (3, '곰'), (3, '닭갈비')]:
            pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
            cdp = c.new_cdp_session(pg)
            pg.goto(URL + '?input=dial&level=%d&w=%s&tempo=0.4' % (lv, w))
            tag = '%dx%d %s' % (W, H, w)
            live = LIVE if (W == 1920 and w == '닭갈비') else None
            sd, mu = play(pg, cdp, tag, touch, methods, shots=True, live=live)
            if w == '아기': check(sd, tag + ' 쉬움 첫 낱말 구경(다이얼이 저절로)')
            if w == '곰':
                o = pg.evaluate("document.querySelector('.hf-fr[data-i=\"0\"]') ? document.querySelector('.hf-strip').dataset.lm : ''")
            pg.close()
        c.close()

    # 수준 고르기 「꾹 눌러 바꾸기」 + 선생님 설정 「조작」 — 저장은 다른 칸을 지우지 않고 합쳐요
    c = ctxnew(b, 1920, 1080, False); pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + '?picker=1'); pg.evaluate("localStorage.setItem('jm.level.hangul', JSON.stringify({scope:'chunks',level:2,hintSec:5}))"); pg.reload()
    wait_for(pg, "document.querySelector('.hf-inp')")
    check('눌러서 붙이기' in pg.inner_text('.hf-inp'), '수준 고르기: 조작 전환 단추(기본 눌러서 붙이기)')
    pg.click('.hf-inp'); pg.wait_for_timeout(200)
    check(pg.evaluate("__inst.state.input") == 'tap', '짧게 누르면 안 바뀜')
    bb = box(pg, '.hf-inp'); pg.mouse.move(bb['x'] + 20, bb['y'] + 20); pg.mouse.down(); pg.wait_for_timeout(900); pg.mouse.up(); pg.wait_for_timeout(200)
    rec = pg.evaluate("JSON.parse(localStorage.getItem('jm.level.hangul'))")
    check(pg.evaluate("__inst.state.input") == 'dial' and rec.get('input') == 'dial', '꾹 누르면 다이얼로 바뀌고 저장')
    check(rec.get('scope') == 'chunks' and rec.get('level') == 2 and rec.get('hintSec') == 5, '저장 병합(scope·level·hintSec 그대로) ' + json.dumps(rec, ensure_ascii=False))
    pg.screenshot(path=OUT + '/picker-toggle.png')
    gb = box(pg, '.hf-gear'); pg.mouse.move(gb['x'] + 20, gb['y'] + 20); pg.mouse.down(); pg.wait_for_timeout(900); pg.mouse.up(); pg.wait_for_timeout(300)
    check(pg.locator('.hf-tin button').count() == 2, '선생님 설정에 「조작」 두 단추')
    pg.screenshot(path=OUT + '/teacher-input.png')
    pg.click('.hf-tin [data-v="tap"]'); pg.wait_for_timeout(200)
    rec = pg.evaluate("JSON.parse(localStorage.getItem('jm.level.hangul'))")
    check(rec.get('input') == 'tap' and rec.get('scope') == 'chunks', '선생님 설정에서 눌러서 붙이기로(병합 저장)')
    pg.click('[data-a="tclose"]'); pg.click('.hf-lv[data-v="1"]'); pg.wait_for_timeout(300)
    check(pg.evaluate("__inst.state.input") == 'tap', 'tap 이면 기존 조각 방식')
    pg.close(); c.close()

    # 위젯: 축소 다이얼 1개(400x220 m 곰 어려움 = ▲▼ 있음 · 240x140 s 아기 = 이웃 톡)
    c = ctxnew(b, 1920, 1080, False); pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(URL + '?widget=1'); pg.wait_for_timeout(500)
    check(pg.locator('#w1 .hfm-dial .hd').count() == 1 and pg.locator('#w1 .hfm-tray').count() == 0, '위젯: 조각 대신 다이얼 1개')
    check(pg.evaluate("getComputedStyle(document.querySelector('#w1 .hfm-steps')).display") == 'flex', '위젯 m: ▲▼ 보임')
    pg.screenshot(path=OUT + '/widget.png')
    for wid, word, mode in [('w1', '곰', 'steps'), ('w2', '아기', 'tapnb')]:
        for _ in range(40):
            if pg.evaluate("done.includes('%s')" % word): break
            s = pg.evaluate("(()=>{const d=W.%s.state.dial;if(!d||d.isLocked())return null;return {idx:d.index(),ans:d.ans,n:d.n}})()" % wid)
            if not s: pg.wait_for_timeout(300); continue
            d = dist_of(s)
            for _ in range(abs(d)):
                if mode == 'steps': pg.click('#%s [data-m="%s"]' % (wid, 'up' if d > 0 else 'dn'))
                else:
                    bb = box(pg, '#%s .hd-win' % wid); pg.mouse.click(bb['x'] + bb['width'] / 2, bb['y'] + (bb['height'] * 0.9 if d > 0 else bb['height'] * 0.1))
                pg.wait_for_timeout(380)
            pg.click('#%s [data-m="ok"]' % wid); pg.wait_for_timeout(700)
        pg.wait_for_timeout(2200)
        check(pg.evaluate("done.includes('%s')" % word), '위젯 %s %s 끝까지' % (wid, word))
    pg.screenshot(path=OUT + '/widget-done.png')
    pg.close(); c.close()

    # ?fx=lite: 관성·스냅 애니메이션 없이 즉시
    c = ctxnew(b, 1920, 1080, False); pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + '?input=dial&level=3&w=감&fx=lite&tempo=0.4'); wait_for(pg, "document.querySelector('.hf-pic')")
    pg.click('.hf-pic'); pg.click('.hf-go'); wait_for(pg, "__inst.state.dial && __inst.state.dial.current()")
    i0 = pg.evaluate("__inst.state.dial.dials.c.index()"); pg.click('.hdb-up')
    i1 = pg.evaluate("__inst.state.dial.dials.c.index()")
    tr = pg.evaluate("getComputedStyle(document.querySelector('.hdb-c .hd-fr')).transitionDuration")
    check(i1 == (i0 + 1) % pg.evaluate("__inst.state.dial.dials.c.n") and tr in ('0s',), '?fx=lite: ▲ 누르면 바로 한 칸(전환 없음) ' + tr)
    a = pg.evaluate("document.querySelector('.hdb-c .hd').getAttribute('role')+'|'+document.querySelector('.hdb-c .hd').getAttribute('aria-valuetext')")
    check(a.startswith('spinbutton|'), '접근성 role=spinbutton·aria-valuetext ' + a)
    pg.close(); c.close()
    b.close()
    errs = [e for e in errs if 'favicon' not in e]
    check(not errs, '콘솔 오류 0 ' + str(errs[:3]))
print('\n실패 %d개' % len(fails)); [print(' -', f) for f in fails]
sys.exit(1 if fails else 0)
