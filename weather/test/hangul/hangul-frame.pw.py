# 글자 틀 정석 배치 점검(playwright, 2026-12-07): python3 weather/test/hangul/hangul-frame.pw.py [출력폴더] [대표 스크린샷 경로]
# 글자 틀 배치(세로형·가로형·합성형 + 받침 칸)는 첫 화면부터 목표 글자로 정해지고, 학생이 고른 후보·단계와 상관없이 그대로인지 봐요.
# 1920x1080 · 844x390 · 540x1200 × 쉬움·보통·어려움 × 누르기·다이얼 × 「홍합무국」「감」「우유」「뷔페」(만들 범위 '모든 글자' — 모든 글자를 직접 만들어요)
#  · 활성 틀의 data-o/hf/gf 와 칸 위치(%)가 JMHangulLogic.frameFor(목표 글자, 수준)와 같음 — 구경·시범 첫 화면, 채우기 첫 화면, 틀린 후보를 붙였을 때, 칸을 정할 때마다
#  · 틀린 후보(예: 가로형 칸에 ㅏ)는 그 칸 안에 그려지고 틀 모양은 그대로
#  · 다이얼 판: 가로형 글자면 자음 다이얼 위 · 모음 다이얼 아래 · 받침 다이얼 맨 아래(hdb-oh)
#  · 수준대로(기본) 쉬움 「홍합무국」: 홍은 미리 채운 글자 카드(연하게)
#  · 겹침·잘림·화면 밖·56px·스크롤은 hangul.pw.py 의 audit, 콘솔 오류 0
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/hf-frame-shots'
REP = sys.argv[2] if len(sys.argv) > 2 else os.path.join(OUT, 'hangul-hong-fixed.png')
_src = open(os.path.join(HERE, 'hangul.pw.py'), encoding='utf-8').read()
_ns = {'__file__': os.path.join(HERE, 'hangul.pw.py')}
_argv = sys.argv; sys.argv = [_argv[0], OUT]
exec(compile(_src.split('with sync_playwright() as p:')[0], 'hangul.pw.py', 'exec'), _ns)   # check·audit·ctxnew·wait_for·fails 를 빌려 써요
sys.argv = _argv
from playwright.sync_api import sync_playwright
check, audit, ctxnew, wait_for, fails = _ns['check'], _ns['audit'], _ns['ctxnew'], _ns['wait_for'], _ns['fails']
os.makedirs(OUT, exist_ok=True)

# 활성 틀: 데이터 + 칸 위치(틀 안쪽 % · 테두리 뺌) + frameFor 기대값
FR = """(()=>{const f=document.querySelector('.hf-fr.hf-act'); if(!f) return null; const S=__inst.state, s=S.syls[+f.dataset.i], t=JMHangulLogic.frameFor(s, S.lv.id);
 const ar=f.getBoundingClientRect(), x0=ar.left+f.clientLeft, y0=ar.top+f.clientTop, W=f.clientWidth, H=f.clientHeight, got={}, op={};
 f.querySelectorAll('.hf-slot').forEach(sl=>{const r=sl.getBoundingClientRect(); got[sl.dataset.r]=[(r.left-x0)/W*100,(r.top-y0)/H*100,r.width/W*100,r.height/H*100].map(v=>Math.round(v*10)/10); op[sl.dataset.r]=+getComputedStyle(sl).opacity;});
 const want={}; ['c','v','v2','f','f2'].forEach(k=>{ if(got[k]) want[k]=t[k]; });
 return {i:+f.dataset.i, ch:s.ch, o:f.dataset.o, hf:f.dataset.hf, gf:f.dataset.gf, wo:t.o, whf:t.hasF?'1':'0', wgf:t.ghostF?'1':'0', got, want, op, closed:f.classList.contains('hf-fclosed'), glyph:f.classList.contains('hf-glyphon')}})()"""
def frame_ok(pg, tag, sig=None):
    r = pg.evaluate(FR)
    if not r: check(False, tag + ' 활성 틀 없음'); return sig
    bad = [k for k in r['want'] if any(abs(a - b) > 1.6 for a, b in zip(r['got'][k], r['want'][k]))]
    good = r['o'] == r['wo'] and r['hf'] == r['whf'] and r['gf'] == r['wgf'] and not bad
    vis = r['glyph'] or (all(r['op'].get(k, 0) > 0.9 for k in ('c', 'v')) and (r['hf'] != '1' or r['op'].get('f', 0) > 0.9))   # 완성 글자(시범 첫 장면·글자 됨)는 칸 대신 글자
    me = (r['i'], r['o'], r['hf'], json.dumps({k: [round(x) for x in v] for k, v in r['got'].items()}, sort_keys=True))
    same = sig is None or sig[0] != r['i'] or sig == me
    check(good and vis and same, tag + ' %s 정석 틀 %s%s%s' % (r['ch'], r['o'], '+받침' if r['hf'] == '1' else '', '' if good and vis and same else ' ' + json.dumps({'bad': bad, 'got': r['got'], 'want': r['want'], 'op': r['op'], 'same': same}, ensure_ascii=False)))
    return me
ST = """(()=>{const s=__inst.state,st=s.steps[s.pi],d=s.dial;return {ph:s.phase,kind:st&&st.kind,ci:s.ci,t:s.pk.todo[0]||null,pend:!!s.pk.pend,
 rec:s.pk.rec?s.pk.rec.r:null,pcs:document.querySelectorAll('.hf-tray ~ * .hf-pc, .hf-pc:not(.hf-lock):not(.hf-gone)').length,skip:!!document.querySelector('[data-a=skip]'),
 dial:!!d, dcur:d&&!d.state.busy?d.current():null}})()"""
# 후보 조각이 그 역할 칸 안에 그려졌는지(조각 가운데가 칸 안)
INSLOT = """(r)=>{const f=document.querySelector('.hf-fr.hf-act'); if(!f) return 'no frame';
 const sls=[...f.querySelectorAll('.hf-slot')].filter(x=>x.dataset.r===r||(r==='v'&&x.dataset.r==='v2')||(r==='f'&&x.dataset.r==='f2')); if(!sls.length) return 'no slot';
 const ps=[...document.querySelectorAll('.hf-pc.hf-att,.hf-pc.hf-try')].filter(p=>p.dataset.r===r||(r==='v'&&p.dataset.r==='v2')||(r==='f'&&p.dataset.r==='f2')); if(!ps.length) return 'no piece';
 return ps.every(pc=>{const p=pc.getBoundingClientRect(), cx=p.left+p.width/2, cy=p.top+p.height/2; return sls.some(sl=>{const s=sl.getBoundingClientRect(); return cx>=s.left-1&&cx<=s.right+1&&cy>=s.top-1&&cy<=s.bottom+1})}) ? 'ok' : 'out'}"""
DIALORI = """(()=>{const b=document.querySelector('.hdb'); if(!b) return null; const R=k=>{const e=b.querySelector('.hdb-'+k+' .hdb-host'); if(!e) return null; const r=e.getBoundingClientRect(); return [r.left,r.top,r.right,r.bottom]};
 const S=__inst.state; return {oh:b.classList.contains('hdb-oh'), o:S.syls[S.ci].o, c:R('c'), v:R('v'), f:R('f')}})()"""
def dial_ori_ok(pg, tag):
    d = pg.evaluate(DIALORI)
    if not d: return
    c, v, f = d['c'], d['v'], d['f']
    if d['o'] == 'h': good = d['oh'] and v[1] >= c[3] - 2 and (not f or f[1] >= v[3] - 2)
    else: good = not d['oh'] and v[0] >= c[2] - 2 and abs(v[1] - c[1]) < 3 and (not f or f[1] >= c[3] - 2)
    check(good, tag + ' 다이얼 판 배치 = 목표 글자 ' + ('가로형(자음 위·모음 아래·받침 맨 아래)' if d['o'] == 'h' else '세로형(자음·모음 옆 · 받침 아래)') + ('' if good else ' ' + json.dumps(d)))

def run(pg, tag, shot, inp, first_only=False, rep_shot=None):
    AS = ('hf-spk', 'hdb-press') + (('조각',) if inp == 'dial' else ())   # 시범 칸 속 작은 소리 단추·구경 중 눌리는 장면(잠깐 작아짐)·다이얼 후보 조각(틀 칸 안, 누르는 것 아님)은 56px 검사에서 빼요(hangul-dial.pw.py 와 같음)
    wait_for(pg, "document.querySelector('.hf-pic')"); pg.wait_for_timeout(200)
    pg.evaluate("document.querySelector('.hf-pic').click()"); pg.wait_for_timeout(100); pg.evaluate("document.querySelector('.hf-go').click()")
    sig = None; first = True; wrong = set(); shot_mid = False
    for _ in range(1500):
        pg.wait_for_timeout(60)
        s = pg.evaluate(ST)
        if s['ph'] == 'done': break
        k = s['kind']
        if k in ('see', 'demo'):
            if first:
                pg.wait_for_timeout(500); sig = frame_ok(pg, tag + ' [' + k + ' 첫 화면]', None)
                pg.screenshot(path='%s/%s-1first.png' % (OUT, shot)); audit(pg, tag + ' ' + k + ' 첫 화면', allow_small=AS); first = False
                if inp == 'dial': dial_ori_ok(pg, tag + ' ' + k)
            if s['skip']: pg.evaluate("document.querySelector('[data-a=skip]').click()"); pg.wait_for_timeout(200)
            continue
        if k == 'hear':
            pg.evaluate("(()=>{const h=document.querySelector('.hf-hear');if(h)h.click()})()"); pg.wait_for_timeout(1500)
            pg.evaluate("(()=>{const o=document.querySelector('.hf-ok');if(o&&!o.disabled)o.click()})()"); continue
        if not pg.evaluate("!!document.querySelector('.hf-fr.hf-act')"): continue
        if first:
            pg.wait_for_timeout(300); sig = frame_ok(pg, tag + ' [채우기 첫 화면]', None)
            pg.screenshot(path='%s/%s-1first.png' % (OUT, shot)); audit(pg, tag + ' 첫 화면', allow_small=AS); first = False
            if inp == 'dial': dial_ori_ok(pg, tag)
        if inp == 'tap':
            t = s['t']
            if not (t and not s['pend'] and s['rec'] == t['r'] and pg.evaluate("document.querySelectorAll('.hf-tray .hf-tc').length") > 0): continue
            pg.wait_for_timeout(150)
            key = (s['ci'], t['r'])
            if key not in wrong:   # 틀린 후보 먼저: 그 칸 안에 그려지고 틀은 그대로 → 정해요(틀림) → 돌아감
                wrong.add(key)
                wj = pg.evaluate("(a)=>{const p=[...document.querySelectorAll('.hf-pc:not(.hf-lock):not(.hf-gone)')].find(p=>p.dataset.r===a.r&&p.dataset.j!==a.j);if(!p)return null;p.click();return p.dataset.j}", t)
                if wj:
                    pg.wait_for_timeout(400)
                    sig = frame_ok(pg, tag + ' 틀린 후보 %s(%s 칸) 붙임' % (wj, t['r']), sig)
                    check(pg.evaluate(INSLOT, t['r']) == 'ok', tag + ' 틀린 후보 %s 가 %s 칸 안' % (wj, t['r']))
                    if rep_shot and not shot_mid and t['r'] in ('v',): pass
                    pg.evaluate("document.querySelector('.hf-ok').click()"); pg.wait_for_timeout(300)
                    continue
            pg.evaluate("(a)=>{const p=[...document.querySelectorAll('.hf-pc:not(.hf-lock):not(.hf-gone)')].find(p=>p.dataset.r===a.r&&p.dataset.j===a.j);if(p)p.click()}", t)
            pg.wait_for_timeout(350)
            if rep_shot and not shot_mid and s['ci'] == 0 and t['r'] == 'v':   # 사용자 화면과 같은 순간: ㅎ 정함 + ㅗ 붙임(정해요 전)
                pg.wait_for_timeout(500); pg.screenshot(path=rep_shot); shot_mid = True
                pg.screenshot(path='%s/%s-2mid.png' % (OUT, shot))
            sig = frame_ok(pg, tag + ' 맞는 조각 %s 붙임' % t['j'], sig)
            pg.evaluate("document.querySelector('.hf-ok').click()"); pg.wait_for_timeout(250)
            sig = frame_ok(pg, tag + ' %s 정함' % t['j'], sig)
        else:
            r = s['dcur']
            if not s['dial'] or not r: continue
            key = (s['ci'], r)
            if key not in wrong:
                wrong.add(key)
                wj = pg.evaluate("(r)=>{const d=__inst.state.dial.dials[r]; const i=d.list.findIndex((j,k)=>k!==d.ans); d.goto(i,0); return d.list[i]}", r)
                pg.wait_for_timeout(250)
                sig = frame_ok(pg, tag + ' 다이얼 틀린 후보 %s(%s)' % (wj, r), sig)
                check(pg.evaluate(INSLOT, r) == 'ok', tag + ' 다이얼 틀린 후보 %s 가 %s 칸 안' % (wj, r))
                pg.evaluate("__inst.state.dial.confirm()"); pg.wait_for_timeout(200)
                continue
            pg.evaluate("(r)=>{const d=__inst.state.dial.dials[r]; d.goto(d.ans,0)}", r); pg.wait_for_timeout(200)
            if rep_shot and not shot_mid and s['ci'] == 0 and r == 'v': pg.wait_for_timeout(300); pg.screenshot(path='%s/%s-2mid.png' % (OUT, shot)); shot_mid = True
            sig = frame_ok(pg, tag + ' 다이얼 맞는 후보(%s)' % r, sig)
            pg.evaluate("__inst.state.dial.confirm()"); pg.wait_for_timeout(450)
            sig = frame_ok(pg, tag + ' 다이얼 %s 정함' % r, sig)
        if first_only and s['ci'] > 0: break
    else:
        check(False, tag + ' 낱말이 끝나지 않음 ' + json.dumps(pg.evaluate(ST), ensure_ascii=False))
    if not first_only:
        pg.wait_for_timeout(900); audit(pg, tag + ' 낱말 완성', allow_small=AS)
        if shot.startswith('big-'): pg.screenshot(path='%s/%s-3done.png' % (OUT, shot))

WORDS = ['홍합무국', '감', '우유', '뷔페']
VPS = [('big', 1920, 1080), ('land', 844, 390), ('port', 540, 1200)]
only = os.environ.get('HF_ONLY')
with sync_playwright() as p:
    b = p.chromium.launch()
    for vt, W, H in [v for v in VPS if not only or v[0] in only.split(',')]:
        ctx = ctxnew(b, W, H, vt != 'big'); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        for inp in ('tap', 'dial'):
            for lv in (1, 2, 3):
                for w in WORDS:
                    tag = '%s %s 수준%d %s' % (vt, inp, lv, w); shot = '%s-%s-%d-%s' % (vt, inp, lv, w)
                    pg.goto('http://wt.test/weather/test/hangul/dial.html?input=%s&level=%d&w=%s&scope=all&tempo=0.15' % (inp, lv, w)); pg.wait_for_timeout(350)
                    rep = REP if (vt == 'big' and inp == 'tap' and lv == 1 and w == '홍합무국') else None
                    run(pg, tag, shot, inp, first_only=(len(w) > 2 and lv > 1), rep_shot=rep)
        # 수준대로(기본) 쉬움 「홍합무국」: 홍은 미리 채운 글자(연한 완성 카드), 만들 글자는 「무」
        pg.goto('http://wt.test/weather/test/hangul/dial.html?input=tap&level=1&w=홍합무국&scope=level&tempo=0.15'); pg.wait_for_timeout(350)
        wait_for(pg, "document.querySelector('.hf-pic')"); pg.evaluate("document.querySelector('.hf-pic').click()"); pg.wait_for_timeout(100); pg.evaluate("document.querySelector('.hf-go').click()")
        wait_for(pg, "document.querySelector('.hf-fr.hf-act')"); pg.wait_for_timeout(700)
        pre = pg.evaluate("(()=>{const f=document.querySelector('.hf-fr[data-i=\"0\"]'),g=f&&f.querySelector('.hf-glyph');return {pre:!!f&&f.classList.contains('hf-pre'),glyph:g?g.textContent:'',vis:g?+getComputedStyle(g).opacity:0,plan:__inst.state.plan.pre}})()")
        check(pre['pre'] and pre['glyph'] == '홍' and pre['vis'] > 0.9 and 0 in pre['plan'], vt + ' 수준대로 쉬움: 홍 = 미리 채운 글자 카드 ' + json.dumps(pre, ensure_ascii=False))
        frame_ok(pg, vt + ' 수준대로 쉬움 홍합무국 구경', None); pg.screenshot(path='%s/%s-level-easy-hong.png' % (OUT, vt))
        check(not errs, vt + ' 콘솔 오류 0 ' + str(errs[:3]))
        ctx.close()
    b.close()
print('\n실패 %d개' % len(fails) if fails else '\n모두 통과')
sys.exit(1 if fails else 0)
