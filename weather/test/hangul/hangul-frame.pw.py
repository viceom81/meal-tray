# 글자 틀 정석 배치 점검(playwright, 글자 짝꿍 v2): python3 weather/test/hangul/hangul-frame.pw.py [출력폴더]
# 글자 틀 배치(세로형: 자음|모음 · 가로형: 자음/모음 위아래 · 받침은 늘 맨 아래)는 첫 화면부터 목표 글자로 정해지고, 학생이 무엇을 눌러도 그대로인지 봐요.
# 1920x1080 · 844x390 · 540x1200 × 수준 1·2·3 × 원터치·자모판 × 「홍합무국」「감」「우유」「뷔페」
#  · 배치의 정답은 상황판 쪽 계산(js/hangul-logic.js jamoOf)으로 따로 구해 견줘요 — 첫 화면, 틀린 조각을 눌렀을 때, 칸을 채울 때마다
#  · 틀린 조각은 칸에 들어가지 않고(틀·채운 칸 그대로) 부드럽게 흔들리기만 해요. 맞는 조각은 자기 칸에 그 자모로 들어가고, 다 채우면 완성 글자
#  · 수준대로: 1 = 모든 칸 비움 + 견본 연하게 · 2 = 빈칸 하나만(나머지는 미리 채움) · 3 = 모든 칸 비움, 견본 없음
#  · 조각 단추 56px 이상(원터치) · 조각끼리·틀과 안 겹침 · 가로로 넘치지 않음 · 첫 화면에서 조각이 모두 보임(폰을 눕혀도) · 위쪽 단추 56px(1920x1080) · 콘솔 오류 0
# HF_ONLY=big|land|port 로 한 크기만. 예전 v1(끌어 붙이기·다이얼) 판은 2026-12 v2 로 바뀌어 없어졌어요.
import os, sys, json, mimetypes
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/hf-frame-shots'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(route):
    fp = ROOT + route.request.url.split('?')[0].replace('http://wt.test', '')
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
# 지금 틀: 칸 위치(틀 안 자리 — 움직임 효과의 영향을 안 받는 offset 값)와 상황판 쪽 계산(JMHangulLogic)으로 구한 목표
FR = """(()=>{const S=__inst.state, f=document.querySelector('#hgv2Frame'), s=S.syls[S.si], t=JMHangulLogic.jamoOf(s.ch), box={}, txt={}, cls={};
 const x0=f.offsetLeft, y0=f.offsetTop;
 f.querySelectorAll('.m-slot').forEach(e=>{const r=['c','v','f'].find(k=>e.classList.contains('role-'+k)); box[r]=[e.offsetLeft-x0,e.offsetTop-y0,e.offsetWidth,e.offsetHeight]; txt[r]=e.textContent.trim(); cls[r]=e.className;});
 return {i:S.si, ch:s.ch, o:t.o, want:{c:t.c,v:t.v,f:t.f||''}, box, txt, cls, fcls:f.className, todo:S.todo.slice(), filled:Object.assign({},S.filled), busy:S.busy, si:S.si, done:!document.querySelector('#hgv2DoneBar').hidden, merged:(f.querySelector('.merged-glyph')||{}).textContent||''}})()"""
def frame_ok(pg, tag, sig=None):
    r = pg.evaluate(FR); b = r['box']; bad = []
    if 'c' not in b or 'v' not in b: check(False, tag + ' 자음·모음 칸이 없음 ' + json.dumps(r, ensure_ascii=False)); return sig, r
    c, v, f = b['c'], b['v'], b.get('f')
    if r['o'] == 'h':
        if not (v[1] >= c[1] + c[3] - 1 and abs((v[0] + v[2] / 2) - (c[0] + c[2] / 2)) <= 2): bad.append('가로형인데 모음이 자음 아래가 아님')
    elif not (v[0] >= c[0] + c[2] - 1 and abs(v[1] - c[1]) <= 2): bad.append('세로형·합성형인데 모음이 자음 오른쪽이 아님')
    if f and not (f[1] >= max(c[1] + c[3], v[1] + v[3]) - 1): bad.append('받침이 맨 아래가 아님')
    if f and not r['want']['f']: bad.append('받침 없는 글자에 받침 칸')
    if not f and r['want']['f'] and (r['todo'][:1] == ['f'] or r['filled']['f']): bad.append('받침 차례인데 받침 칸이 없음')
    for k in ('c', 'v', 'f'):
        if r['filled'][k] and not (r['filled'][k] == r['want'][k] == r['txt'].get(k) and 'empty' not in r['cls'][k]): bad.append(k + ' 칸 글자가 목표와 다름')
    me = (r['i'], c, v)   # 자음·모음 칸 자리는 한 글자를 만드는 동안 안 바뀜(받침 칸은 차례가 되면 아래에 생겨요)
    if sig and sig[0] == me[0] and any(abs(a - z) > 2 for k in (1, 2) for a, z in zip(sig[k], me[k])): bad.append('칸 자리가 바뀜 %s → %s' % (sig, me))
    check(not bad, tag + ' %s 정석 틀 %s%s' % (r['ch'], {'v': '세로형', 'h': '가로형'}.get(r['o'], '합성형'), '+받침' if r['want']['f'] else '') + (' ← ' + '; '.join(bad) + ' ' + json.dumps(r, ensure_ascii=False) if bad else ''))
    return me, r
AUDIT = """(()=>{const R=e=>e.getBoundingClientRect(), root=document.querySelector('.hgv2-overlay'), ts=[...document.querySelectorAll('#hgv2Tiles [data-j]')], f=R(document.querySelector('#hgv2Frame')), hit=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>3&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>3;
 const ov=[]; ts.forEach((a,i)=>{ if(hit(R(a),f)) ov.push('틀/'+a.dataset.j); ts.slice(i+1).forEach(b=>{ if(hit(R(a),R(b))) ov.push(a.dataset.j+'/'+b.dataset.j); }); });
 return {n:ts.length, min:Math.round(Math.min(...ts.map(e=>Math.min(R(e).width,R(e).height)))), ov, hs:root.scrollWidth>root.clientWidth+1||ts.some(e=>R(e).right>innerWidth+1||R(e).left<-1), below:ts.filter(e=>R(e).bottom>innerHeight+1).length}})()"""
NOTE = {}
def run(pg, tag, shot, mode, lv, first_only, W, H, vt):
    first = True; sig = None; made = []; n_syl = pg.evaluate("__inst.state.syls.length"); wrong = set()
    for _ in range(400):
        r = pg.evaluate(FR)
        if r['done'] or (first_only and r['si'] > 0): break
        if r['busy'] or not r['todo']: pg.wait_for_timeout(60); continue
        role = r['todo'][0]; ans = r['want'][role]; key = (r['si'], role)
        if (r['si'], 'open') not in wrong:   # 이 글자의 첫 화면(아무것도 누르기 전)
            wrong.add((r['si'], 'open')); pg.wait_for_timeout(380)   # 앞 글자와 모양이 다르면 틀 폭이 0.28초 동안 바뀌어요
            sig, r = frame_ok(pg, tag + ' [첫 화면]')
            blank = [k for k in ('c', 'v', 'f') if r['want'][k] and not r['filled'][k]]
            check(len(blank) == (1 if lv == 2 else 2 + bool(r['want']['f'])) and blank == r['todo'], tag + ' 수준 %d 의 빈칸 %s' % (lv, blank))
            ghost = r['txt'][role] == ans
            check(ghost == (lv == 1), tag + ' 견본 글자 ' + ('보임' if lv == 1 else '안 보임') + ' 「%s」' % r['txt'][role])
        if first:
            a = pg.evaluate(AUDIT); first = False
            check(a['n'] >= (4 if mode == 'tile' else 6) and (mode != 'tile' or a['min'] >= 56), tag + ' 조각 %d개·가장 작은 것 %dpx' % (a['n'], a['min']))
            check(a['below'] == 0, tag + ' 첫 화면에서 조각이 모두 보임(아래로 안 내려가도) %d/%d개 밖' % (a['below'], a['n']))
            ui = pg.evaluate("[...document.querySelectorAll('.hgv2-bar button, .hgv2-bar a')].filter(e=>e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return [e.textContent.trim().slice(0,6),Math.round(r.height),r.left>=-1&&r.right<=innerWidth+1,e.scrollWidth<=e.clientWidth+2]})")
            check(all(x[1] >= (56 if W == 1920 else 38) and x[2] and x[3] for x in ui) and len(ui) >= 9, tag + ' 위쪽 단추 크기·안 잘림 ' + str(ui if any(x[1] < 56 for x in ui) and W == 1920 else min(x[1] for x in ui)))
            check(mode == 'tile' or a['min'] >= {'land': 50, 'low': 40}.get(vt, 56), tag + ' 자모판 단추 %dpx' % a['min'])
            check(not a['ov'] and not a['hs'], tag + ' 겹침·가로 넘침 없음 ' + str(a['ov'][:3]))
            NOTE.setdefault((tag.split()[0], mode), [a['min'], a['below'], a['n']]); pg.screenshot(path='%s/%s-1first.png' % (OUT, shot))
        if key not in wrong:   # 틀린 조각 먼저
            wrong.add(key); wj = pg.evaluate("a=>(([...document.querySelectorAll('#hgv2Tiles [data-j]')].find(e=>e.dataset.j!==a)||{}).dataset||{}).j", ans)
            pg.locator('#hgv2Tiles [data-j="%s"]' % wj).click(); pg.wait_for_timeout(60)
            shake = pg.evaluate("j=>document.querySelector('#hgv2Tiles [data-j=\"'+j+'\"]').classList.contains('wrong-shake')", wj)
            sig, r2 = frame_ok(pg, tag + ' 틀린 조각 %s(%s 칸) 누름' % (wj, role), sig)
            check(shake and r2['filled'] == r['filled'] and r2['todo'] == r['todo'] and not r2['busy'], tag + ' 틀린 조각 %s 는 칸에 안 들어가고 흔들리기만' % wj)
        pg.locator('#hgv2Tiles [data-j="%s"]' % ans).click(); pg.wait_for_timeout(60)
        sig, r2 = frame_ok(pg, tag + ' 맞는 조각 %s 붙음' % ans, sig)
        check(r2['filled'][role] == ans, tag + ' %s → %s 칸' % (ans, role))
        if not r2['todo']:   # 다 채움 → 완성 글자
            try: pg.wait_for_function("(document.querySelector('#hgv2Frame .merged-glyph')||{}).textContent", timeout=3000, polling=40)
            except Exception: pass
            g = pg.evaluate("(document.querySelector('#hgv2Frame .merged-glyph')||{}).textContent||''"); made.append(g)
            check(g == r['ch'], tag + ' 다 채우면 완성 글자 「%s」' % g)
    else: check(False, tag + ' 낱말이 끝나지 않음 ' + json.dumps(pg.evaluate(FR), ensure_ascii=False))
    check(len(made) == (1 if first_only else n_syl), tag + ' 만든 글자 ' + ''.join(made))
    if not first_only:
        pg.wait_for_function("!document.querySelector('#hgv2DoneBar').hidden", timeout=5000); pg.wait_for_timeout(250)
        e = pg.evaluate("(()=>{const r=document.querySelector('.hgv2-overlay [data-a=next]').getBoundingClientRect();return [document.querySelectorAll('#hgv2Syls .syl-chip.done').length,document.querySelectorAll('#hgv2Syls .syl-chip').length,r.top>=0&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1]})()")
        check(e[0] == e[1] == n_syl, tag + ' 마지막 글자까지 「됨」 %d/%d' % (e[0], e[1])); check(e[2], tag + ' 「다음 낱말」 단추가 화면 안')
    if not first_only: pg.screenshot(path='%s/%s-3done.png' % (OUT, shot))
WORDS = ['홍합무국', '감', '우유', '뷔페']
VPS = [('big', 1920, 1080), ('land', 844, 390), ('port', 540, 1200), ('small', 390, 844), ('low', 667, 375)]
only = os.environ.get('HF_ONLY')
with sync_playwright() as p:
    b = p.chromium.launch()
    for vt, W, H in [v for v in VPS if not only or v[0] in only.split(',')]:
        ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=vt != 'big', service_workers='block')
        ctx.route('http://wt.test/**', serve); ctx.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in str(m.location) else None)
        for mode in ('tile', 'pad'):
            for lv in (1, 2, 3):
                for w in WORDS:
                    tag = '%s %s 수준%d %s' % (vt, mode, lv, w)
                    pg.goto('http://wt.test/weather/test/hangul/demo.html?in=%s&level=%d&w=%s' % (mode, lv, w)); pg.wait_for_function('window.__ready', timeout=20000)
                    run(pg, tag, '%s-%s-%d-%s' % (vt, mode, lv, w), mode, lv, len(w) > 2 and lv > 1, W, H, vt)
        check(not errs, vt + ' 콘솔 오류 0 ' + str(errs[:3]))
        ctx.close()
    b.close()
for k, v in NOTE.items(): print('     참고 %s %s: 가장 작은 조각 %dpx · 첫 화면에서 아래로 내려가야 보이는 조각 %d/%d개' % (k[0], k[1], *v))
print('\n실패 %d개' % len(fails) if fails else '\n모두 통과')
sys.exit(1 if fails else 0)
