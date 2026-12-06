# 글자 짝꿍 「글자 보기 힌트」 화면 점검(playwright): python3 weather/test/hangul/hangul-peek.pw.py [출력폴더] [대표 스크린샷 폴더]
# 1920x1080 · 1820x2048 · 540x1200 · 844x390 에서 보통 「비」(누르기·다이얼) · 어려움 「닭갈비」 · 긴 낱말 「돼지고기김치볶음밥」(만들 범위 all)을 만드는 중에
#   ① 그림 누르기 → 낱말 칸(긴 낱말은 미리보기 줄)에 목표 낱말이 보였다가(시간차 스크린샷 두 장) peekSec 뒤 사라짐 · 글자 틀에도 연하게 · 지금 칸 기록 = 도움(pk peek)
#   ② 「👁 글자 보기」 토글 켜기 → 계속 보임(aria-pressed) · 끄기 → 숨김 · 겹침·잘림·56px(hangul.pw.py AUDIT) · 콘솔 오류 0
# + 키보드 Space/Enter · ?fx=lite 즉시 · 도움 사다리 1단계 그림 테두리(누르기·다이얼) · 쉬움은 켜진 채 시작(기본 조건은 도움 아님) · 토글 켠 채 맞힌 칸 = 도움(show)
# + 톱니 설정(저장 병합 · 단추 숨기기) · 위젯(mount) 낱말 자리 누르기 → 잠깐 보기, 넓은 위젯만 「👁」
import os, sys, json, shutil
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/hf-peek-shots'
REP = sys.argv[2] if len(sys.argv) > 2 else OUT
_src = open(os.path.join(HERE, 'hangul.pw.py'), encoding='utf-8').read()
_ns = {'__file__': os.path.join(HERE, 'hangul.pw.py')}
_argv = sys.argv; sys.argv = [_argv[0], OUT]
exec(compile(_src.split('with sync_playwright() as p:')[0], 'hangul.pw.py', 'exec'), _ns)
sys.argv = _argv
from playwright.sync_api import sync_playwright
check, audit, ctxnew, fails = _ns['check'], _ns['audit'], _ns['ctxnew'], _ns['fails']
os.makedirs(OUT, exist_ok=True); os.makedirs(REP, exist_ok=True)
URL = 'http://wt.test/weather/test/hangul/dial.html?'
SEED = """()=>{ localStorage.setItem('jm.level.hangul', JSON.stringify({level:2, scope:'level', input:'tap', hintSec:10, words:{easy:['아기']}})); }"""
# 보이는지: 아직 안 만든 칸(hf-blank)의 글자 색이 투명이 아님
VIS = """(sel)=>{ const r=__inst.root; const c=[...r.querySelectorAll(sel)].filter(e=>e.classList.contains('hf-blank')&&e.offsetWidth>0);
  if(!c.length) return {n:0}; const col=getComputedStyle(c[0]).color; const m=col.match(/rgba?\\(([^)]+)\\)/); const a=m?m[1].split(',').map(Number):[0,0,0,0];
  const pg=r.querySelector('.hf-fr.hf-act .hf-peekg'); return {n:c.length, alpha:a.length>3?a[3]:1, col, txt:c.map(e=>e.textContent).join(''), peeking:r.classList.contains('hf-peeking'), show:r.classList.contains('hf-showw'), fr: pg?+getComputedStyle(pg).opacity:null}; }"""
CUR = """(()=>{const s=__inst.state; const r=s.dial&&s.dial.state?s.dial.state.rec:(s.pk.todo.length?s.pk.rec:null); return r?JSON.parse(JSON.stringify(r)):null})()"""
KIND = "(()=>{const s=__inst.state,st=s.steps[s.pi]; return {ph:s.phase,kind:st&&st.kind,board:!!s.dial,todo:s.pk.todo.length}})()"

def to_build(pg):
    pg.wait_for_function("window.__inst && __inst.state.phase==='intro'", timeout=15000)
    pg.click('.hf-pic'); pg.wait_for_timeout(300)
    pg.wait_for_function("!document.querySelector('.hf-go').disabled", timeout=8000); pg.click('.hf-go')
    for _ in range(80):
        k = pg.evaluate(KIND)
        if k['kind'] in ('see', 'demo'):
            sk = pg.query_selector('[data-a="skip"]')
            if sk: sk.click()
            pg.wait_for_timeout(400); continue
        if k['ph'] == 'build' and k['kind'] in ('one', 'seq', 'two') and (k['board'] or k['todo']): break
        pg.wait_for_timeout(150)
    pg.wait_for_timeout(1300)

def errs_of(pg):
    e = []
    pg.on('pageerror', lambda x: e.append('PE ' + str(x))); pg.on('console', lambda m: e.append(m.text) if m.type == 'error' else None)
    return e

CASES = [('bi_tap', 'level=2&w=%EB%B9%84,%EC%95%84%EA%B8%B0&input=tap', '.hf-wrow .hf-wc'),
         ('bi_dial', 'level=2&w=%EB%B9%84,%EC%95%84%EA%B8%B0&input=dial', '.hf-wrow .hf-wc'),
         ('dak_tap', 'level=3&w=%EB%8B%AD%EA%B0%88%EB%B9%84,%EA%B0%90&input=tap', '.hf-wrow .hf-wc'),
         ('long_all', 'level=2&w=%EB%8F%BC%EC%A7%80%EA%B3%A0%EA%B8%B0%EA%B9%80%EC%B9%98%EB%B3%B6%EC%9D%8C%EB%B0%A5,%EC%95%84%EA%B8%B0&input=tap&scope=all', '.hf-pv .hf-wc')]
SIZES = [(1920, 1080), (1820, 2048), (540, 1200), (844, 390)]

with sync_playwright() as p:
    b = p.chromium.launch()
    for (W, H) in SIZES:
        touch = W < 900
        for (nm, qs, sel) in CASES:
            tg = '%s_%dx%d' % (nm, W, H)
            ctx = ctxnew(b, W, H, touch); pg = ctx.new_page(); errs = errs_of(pg)
            pg.goto(URL + 'tempo=0.5'); pg.evaluate(SEED); pg.goto(URL + qs + '&tempo=0.5'); pg.wait_for_timeout(600)
            to_build(pg)
            v0 = pg.evaluate(VIS, sel)
            check(v0['n'] > 0 and v0['alpha'] == 0 and not v0['peeking'], tg + ' 처음엔 견본 숨김 ' + json.dumps(v0, ensure_ascii=False))
            # ① 그림 누르기 → 잠깐 보기
            _ns['tap'](pg, '.hf-pic', touch); pg.wait_for_timeout(650)
            v1 = pg.evaluate(VIS, sel)
            check(v1['peeking'] and v1['alpha'] > 0.9, tg + ' 그림 누르면 낱말 보임 ' + json.dumps(v1, ensure_ascii=False))
            check(v1['fr'] is not None and v1['fr'] > 0.2, tg + ' 글자 틀에도 연하게 ' + str(v1['fr']))
            pg.screenshot(path='%s/%s_1peek.png' % (OUT, tg))
            if nm == 'bi_tap' and W == 1920: shutil.copy('%s/%s_1peek.png' % (OUT, tg), os.path.join(REP, 'hangul-peek-on.png'))
            audit(pg, tg + ' 잠깐 보기')
            cr = pg.evaluate(CUR)
            check(cr and cr.get('pk') == 'peek' and cr.get('help', 0) >= 1, tg + ' 지금 칸 기록 = 도움 받음 ' + json.dumps(cr, ensure_ascii=False))
            sp = pg.evaluate("window.spoken.slice(-3)")
            check(any(s.replace(' ', '') in ('비', '닭갈비', '돼지고기김치볶음밥') for s in sp), tg + ' 낱말 소리 ' + json.dumps(sp, ensure_ascii=False))
            pg.wait_for_timeout(2600)   # 2.5초 + 사라지는 0.45초
            v2 = pg.evaluate(VIS, sel)
            check(not v2['peeking'] and v2['alpha'] == 0 and (v2['fr'] or 0) < 0.05, tg + ' 2.5초 뒤 사라짐 ' + json.dumps(v2, ensure_ascii=False))
            pg.screenshot(path='%s/%s_2gone.png' % (OUT, tg))
            # ② 고정 토글
            eye = pg.evaluate("(()=>{const e=__inst.root.querySelector('.hf-eye'); if(!e) return null; const r=e.getBoundingClientRect(); return {p:e.getAttribute('aria-pressed'), w:r.width, h:r.height, in:r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight}})()")
            check(eye and eye['p'] == 'false' and eye['w'] >= 56 and eye['h'] >= 56 and eye['in'], tg + ' 「글자 보기」 단추 56px↑·화면 안·꺼짐 ' + json.dumps(eye))
            _ns['tap'](pg, '.hf-eye', touch); pg.wait_for_timeout(3600)
            v3 = pg.evaluate(VIS, sel); p3 = pg.evaluate("__inst.root.querySelector('.hf-eye').getAttribute('aria-pressed')")
            check(p3 == 'true' and v3['show'] and v3['alpha'] > 0.9, tg + ' 토글 켬 → 3.6초 뒤에도 계속 보임 ' + json.dumps(v3, ensure_ascii=False))
            pg.screenshot(path='%s/%s_3toggle.png' % (OUT, tg))
            if nm == 'bi_tap' and W == 1920: shutil.copy('%s/%s_3toggle.png' % (OUT, tg), os.path.join(REP, 'hangul-peek-toggle.png'))
            audit(pg, tg + ' 토글 켬')
            _ns['tap'](pg, '.hf-eye', touch); pg.wait_for_timeout(700)
            v4 = pg.evaluate(VIS, sel)
            check(pg.evaluate("__inst.root.querySelector('.hf-eye').getAttribute('aria-pressed')") == 'false' and not v4['show'] and v4['alpha'] == 0, tg + ' 토글 끔 → 숨김')
            real = [e for e in errs if 'Failed to load resource' not in e]
            check(not real, tg + ' 콘솔 오류 0 ' + str(real[:2]))
            ctx.close()

    # ── 하나씩 더(1920x1080) ──
    W, H = 1920, 1080
    # 키보드 · 토글 켠 채 맞힌 칸 = 도움(show) · 도움 사다리 1단계 그림 테두리
    ctx = ctxnew(b, W, H, False); pg = ctx.new_page(); errs = errs_of(pg)
    pg.goto(URL); pg.evaluate("()=>localStorage.setItem('jm.level.hangul', JSON.stringify({level:2, input:'tap', hintSec:2}))")
    pg.goto(URL + 'level=2&w=%EB%B9%84,%EB%82%98%EB%AC%B4&input=tap'); pg.wait_for_timeout(500); to_build(pg)
    pg.wait_for_timeout(1600)   # 보통 2초 × 1 = 첫 도움
    check(pg.evaluate("__inst.root.querySelector('.hf-pic').classList.contains('hf-peekcue')"), '도움 사다리 1단계: 그림 테두리 은은하게(누르기)')
    shadow = pg.evaluate("getComputedStyle(__inst.root.querySelector('.hf-pic')).animationName")
    check(shadow == 'none', '그림 안내는 반짝임 없음(정지 빛) ' + shadow)
    pg.screenshot(path='%s/cue_tap.png' % OUT)
    pg.focus('.hf-eye'); pg.keyboard.press('Space'); pg.wait_for_timeout(300)
    check(pg.evaluate("__inst.root.querySelector('.hf-eye').getAttribute('aria-pressed')") == 'true', '키보드 Space 로 켬')
    check(not pg.evaluate("__inst.root.querySelector('.hf-pic').classList.contains('hf-peekcue')"), '글자가 보이면 그림 안내 꺼짐')
    pg.evaluate("""()=>{const s=__inst.state,t=s.pk.todo[0]; const pc=[...__inst.root.querySelectorAll('.hf-layer .hf-pc:not(.hf-lock)')].find(p=>p.dataset.j===t.j&&p.dataset.r===t.r); pc.click();}""")
    pg.wait_for_timeout(300); pg.click('.hf-ok'); pg.wait_for_timeout(400)
    last = pg.evaluate("JSON.parse(JSON.stringify(__inst.state.recs.slice(-1)[0]||null))")
    check(last and last.get('pk') == 'show' and last.get('help', 0) >= 1, '토글 켠 채 맞힌 칸 = 도움(show) ' + json.dumps(last, ensure_ascii=False))
    pg.focus('.hf-eye'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    check(pg.evaluate("__inst.root.querySelector('.hf-eye').getAttribute('aria-pressed')") == 'false', '키보드 Enter 로 끔')
    check(not [e for e in errs if 'Failed to load resource' not in e], '키보드·도움 콘솔 오류 0')
    ctx.close()
    # 다이얼: 도움 1단계 그림 테두리
    ctx = ctxnew(b, W, H, False); pg = ctx.new_page(); errs = errs_of(pg)
    pg.goto(URL); pg.evaluate("()=>localStorage.setItem('jm.level.hangul', JSON.stringify({level:2, input:'dial', hintSec:2}))")
    pg.goto(URL + 'level=2&w=%EB%B9%84,%EB%82%98%EB%AC%B4&input=dial'); pg.wait_for_timeout(500); to_build(pg); pg.wait_for_timeout(1600)
    check(pg.evaluate("__inst.root.querySelector('.hf-pic').classList.contains('hf-peekcue')"), '도움 사다리 1단계: 그림 테두리(다이얼)')
    pg.screenshot(path='%s/cue_dial.png' % OUT)
    pg.keyboard.press('ArrowUp'); pg.wait_for_timeout(500)
    check(not pg.evaluate("__inst.root.querySelector('.hf-pic').classList.contains('hf-peekcue')"), '다이얼을 돌리면 안내 지워짐')
    check(not [e for e in errs if 'Failed to load resource' not in e], '다이얼 도움 콘솔 오류 0')
    ctx.close()
    # 쉬움: 켜진 채 시작(기본 조건 = 도움 아님) · 끌 수 있음 · ?fx=lite 즉시
    ctx = ctxnew(b, W, H, False); pg = ctx.new_page(); errs = errs_of(pg)
    pg.goto(URL); pg.evaluate("()=>localStorage.setItem('jm.level.hangul', JSON.stringify({level:1, input:'tap', hintSec:10}))")
    pg.goto(URL + 'level=1&w=%EC%95%84%EA%B8%B0,%EB%82%98%EB%AC%B4&input=tap&fx=lite'); pg.wait_for_timeout(500); to_build(pg)
    check(pg.evaluate("__inst.root.querySelector('.hf-eye').getAttribute('aria-pressed')") == 'true' and pg.evaluate(VIS, '.hf-wrow .hf-wc')['alpha'] > 0.9, '쉬움: 처음부터 견본 보임(토글 켬)')
    pg.evaluate("""()=>{const s=__inst.state,t=s.pk.todo[0]; const pc=[...__inst.root.querySelectorAll('.hf-layer .hf-pc:not(.hf-lock)')].find(p=>p.dataset.j===t.j&&p.dataset.r===t.r); pc.click(); setTimeout(()=>__inst.root.querySelector('.hf-ok').click(),200);}""")
    pg.wait_for_timeout(700)
    last = pg.evaluate("JSON.parse(JSON.stringify(__inst.state.recs.slice(-1)[0]||null))")
    check(last and not last.get('pk') and last.get('help', 0) == 0, '쉬움 기본 견본은 도움 아님 ' + json.dumps(last, ensure_ascii=False))
    pg.click('.hf-eye'); pg.wait_for_timeout(100)
    check(pg.evaluate(VIS, '.hf-wrow .hf-wc')['alpha'] == 0, '쉬움도 토글로 끌 수 있음(?fx=lite 즉시 숨김)')
    pg.click('.hf-pic'); pg.wait_for_timeout(60)
    v = pg.evaluate(VIS, '.hf-wrow .hf-wc')
    check(v['alpha'] > 0.9 and v['fr'] > 0.2, '?fx=lite: 누르자마자 보임(움직임 없음) ' + json.dumps(v, ensure_ascii=False))
    pg.wait_for_timeout(2560)
    check(pg.evaluate(VIS, '.hf-wrow .hf-wc')['alpha'] == 0, '?fx=lite: 2.5초 뒤 바로 사라짐')
    check(not [e for e in errs if 'Failed to load resource' not in e], '쉬움·lite 콘솔 오류 0')
    ctx.close()
    # 톱니 설정: 저장 병합 · 단추 숨기기 · 시간
    ctx = ctxnew(b, W, H, False); pg = ctx.new_page(); errs = errs_of(pg)
    pg.goto(URL); pg.evaluate("()=>localStorage.setItem('jm.level.hangul', JSON.stringify({level:2, scope:'chunks', input:'dial', hintSec:7, words:{easy:['아기']}}))")
    pg.goto(URL + 'level=2&w=%EB%B9%84'); pg.wait_for_timeout(800)
    pg.evaluate("__inst.openTeacher()"); pg.wait_for_timeout(300)
    check(pg.evaluate("!!document.querySelector('.hf-tpk .hf-pk-in')") and pg.evaluate("document.querySelectorAll('.hf-tpk [data-a=tpk]').length") == 8, '톱니: 글자 보기 힌트 칸(시간 + 켬/끔 4개)')
    pg.screenshot(path='%s/teacher.png' % OUT, full_page=False)
    pg.evaluate("document.querySelector('.hf-tpk [data-k=showToggle][data-v=\"0\"]').click()"); pg.wait_for_timeout(200)
    pg.evaluate("document.querySelector('.hf-tpk [data-k=peekFrame][data-v=\"0\"]').click()"); pg.wait_for_timeout(200)
    pg.evaluate("(()=>{const i=document.querySelector('.hf-pk-in'); i.value='4'; i.dispatchEvent(new Event('input',{bubbles:true}));})()"); pg.wait_for_timeout(200)
    s = pg.evaluate("JSON.parse(localStorage.getItem('jm.level.hangul'))")
    check(s.get('showToggle') is False and s.get('peekFrame') is False and s.get('peekSec') == 4 and s.get('scope') == 'chunks' and s.get('input') == 'dial' and s.get('hintSec') == 7 and s.get('words') == {'easy': ['아기']}, '톱니 저장 병합 ' + json.dumps(s, ensure_ascii=False))
    pg.evaluate("document.querySelector('[data-a=tclose]').click()"); pg.wait_for_timeout(200)
    check(not pg.evaluate("!!__inst.root.querySelector('.hf-eye')") and not pg.evaluate("__inst.root.classList.contains('hf-pkfr')"), '단추 숨기기·틀 비춤 끔이 바로 적용')
    pg.evaluate("__inst.openTeacher()"); pg.evaluate("document.querySelector('.hf-tpk [data-k=showToggle][data-v=\"1\"]').click()"); pg.evaluate("document.querySelector('[data-a=tclose]').click()")
    check(pg.evaluate("!!__inst.root.querySelector('.hf-eye')"), '단추 다시 보이기')
    check(not [e for e in errs if 'Failed to load resource' not in e], '톱니 콘솔 오류 0')
    ctx.close()
    # 위젯(mount): 낱말 자리 누르기 → 잠깐 보기 · 넓은 위젯만 「👁」
    for (W2, H2) in [(1920, 1080), (540, 1200)]:
        for winput in ['tap', 'dial']:
            tg = 'widget_%s_%dx%d' % (winput, W2, H2)
            ctx = ctxnew(b, W2, H2, W2 < 900); pg = ctx.new_page(); errs = errs_of(pg)
            pg.goto(URL); pg.evaluate("()=>localStorage.removeItem('jm.level.hangul')")
            pg.goto(URL + 'widget=1&w1=%EB%B9%84&wl=normal&w2=%EB%82%98%EB%AC%B4&wl2=normal&winput=' + winput); pg.wait_for_timeout(900)
            WV = """(id)=>{const r=W[id].root; const c=[...r.querySelectorAll('.hfm-word .hfm-wc:not(.hfm-done):not(.hfm-pre)')]; const col=c.length?getComputedStyle(c[0]).color:''; const m=col.match(/rgba?\\(([^)]+)\\)/); const a=m?m[1].split(',').map(Number):[];
              const e=r.querySelector('.hfm-eye'); const pg=r.querySelector('.hfm-peekg'); return {n:c.length, alpha:a.length>3?a[3]:1, peeking:r.classList.contains('hfm-peeking'), eye:e?!e.hidden:false, fold:r.classList.contains('hfm-folded'), fr:pg?+getComputedStyle(pg).opacity:null}}"""
            a0 = pg.evaluate(WV, 'w1'); b0 = pg.evaluate(WV, 'w2')
            check(a0['n'] > 0 and a0['alpha'] == 0 and a0['eye'] and not b0['eye'], tg + ' 보통 위젯: 숨김 · 넓은 위젯만 「👁」 ' + json.dumps([a0, b0]))
            _ns['tap'](pg, '#w1 .hfm-word', W2 < 900); _ns['tap'](pg, '#w2 .hfm-word', W2 < 900); pg.wait_for_timeout(650)
            a1 = pg.evaluate(WV, 'w1'); b1 = pg.evaluate(WV, 'w2')
            check(a1['peeking'] and a1['alpha'] > 0.9 and a1['fr'] > 0.2 and b1['peeking'] and b1['alpha'] > 0.9, tg + ' 낱말 자리 누르면 잠깐 보임(틀에도 연하게) ' + json.dumps([a1, b1]))
            pg.screenshot(path='%s/%s_1peek.png' % (OUT, tg))
            pg.wait_for_timeout(2600)
            a2 = pg.evaluate(WV, 'w1')
            check(not a2['peeking'] and a2['alpha'] == 0, tg + ' 2.5초 뒤 사라짐')
            pg.screenshot(path='%s/%s_2gone.png' % (OUT, tg))
            _ns['tap'](pg, '#w1 .hfm-eye', W2 < 900); pg.wait_for_timeout(600)
            a3 = pg.evaluate(WV, 'w1')
            check(pg.evaluate("W.w1.root.querySelector('.hfm-eye').getAttribute('aria-pressed')") == 'true' and a3['alpha'] > 0.9, tg + ' 위젯 「👁」 켜면 계속 보임')
            pg.screenshot(path='%s/%s_3toggle.png' % (OUT, tg))
            out = pg.evaluate("""()=>{const bad=[]; ['w1','w2'].forEach(id=>{const r=W[id].root, rr=r.getBoundingClientRect(); [...r.querySelectorAll('button,.hfm-fr,.hfm-wc')].filter(e=>e.offsetWidth>0&&!e.closest('[hidden]')).forEach(e=>{const q=e.getBoundingClientRect(); if(q.left<rr.left-1||q.right>rr.right+1||q.top<rr.top-1||q.bottom>rr.bottom+1) bad.push(id+' '+e.className)})}); return bad}""")
            check(not out, tg + ' 위젯 밖으로 넘침 없음 ' + str(out[:3]))
            check(not [e for e in errs if 'Failed to load resource' not in e], tg + ' 콘솔 오류 0')
            ctx.close()
    b.close()
print('\n%d FAIL' % len(fails) if fails else '\nALL OK')
sys.exit(1 if fails else 0)
