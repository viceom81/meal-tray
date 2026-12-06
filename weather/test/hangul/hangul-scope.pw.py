# 글자 짝꿍 「만들 범위」 화면 점검(playwright): python3 weather/test/hangul/hangul-scope.pw.py [출력폴더]
#  날씨 자세히 「가+」(위치별 범위 weather='all') · 급식판 앱 위 「가+ 급식 글자」(tray='all') 를 1920x1080 · 844x390 에서 진짜 단추로 열어
#  ① 수준 고르기 아래 「모든 글자 만들기」 표시 ② 쉬움으로 골라 첫 낱말의 모든 글자가 만들 글자(미리 채움 0)인지
#  ③ 1920x1080 은 끝까지 저절로 풀어(정답 조각 → 정해요) 낱말 완성, 긴 낱말은 덩어리 사이 「한 덩어리 완성!」→ 「계속해요」
#  ④ 844x390 은 첫 덩어리 뒤 쉬기 화면 → 「여기까지」 → 결과(「여기까지 했어요!」) ⑤ 콘솔 오류 0. 스크린샷은 출력폴더에.
import os, sys, mimetypes, json
from playwright.sync_api import sync_playwright
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/hf-scope-shots')
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(route):
    u = route.request.url.split('?')[0].replace('http://wt.test', '')
    fp = ROOT + u
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
def ctxnew(b, W, H):
    c = b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 900, service_workers='block')
    c.route('http://wt.test/**', serve); c.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort()); return c
def real_errs(errs): return [e for e in errs if 'Failed to load resource' not in e and 'net::ERR' not in e]
DAY = '2026-12-07'
SEED = """(sc)=>{
  localStorage.setItem('jm-tray.cache', JSON.stringify({'20261207':{ymd:'20261207',rice:'돼지고기김치볶음밥',soup:'계란국',small:['깍두기','감귤']}}));
  localStorage.setItem('jm.hangul.hooks', JSON.stringify({scope: sc}));
  localStorage.setItem('jm.level.hangul', JSON.stringify({level:1, input:'tap'}));
}"""
# 단추로 연 창의 인스턴스(.hf-root._hf)를 window.__inst 로
WRAP = """()=>{ const r=document.querySelector('body > .hf-root'); window.__inst=r&&r._hf||null; return !!window.__inst; }"""
# 한 걸음 저절로: 반환 = 지금 상태 글
STEP = """(mode)=>{
  const I=window.__inst; if(!I) return 'none'; const st=I.state, r=I.root, q=s=>r.querySelector(s);
  if(st.phase==='result') return 'result';
  if(st.phase==='done') return 'done';
  if(st.phase==='intro'){ const p=q('.hf-pic'); if(p) p.click(); const g=q('.hf-go'); if(g&&!g.disabled) g.click(); return 'intro'; }
  if(st.phase!=='build') return st.phase;
  if(q('.hf-cont')) return 'break';
  const step=st.steps[st.pi]; if(!step) return 'wait';
  if(step.kind==='see'||step.kind==='demo'){ const s=q('[data-a="skip"]'); if(s) s.click(); return 'skip'; }
  if(step.kind==='hear'){ const h=q('.hf-hear'); if(h&&!st.heard) h.click(); const ok=q('.hf-ok'); if(ok&&!ok.disabled) ok.click(); return 'hear'; }
  const t=st.pk.todo[0]; if(!t) return 'wait';
  const ok=q('.hf-ok');
  if(st.pk.pend && st.pk.pend.dataset.j===t.j && st.pk.pend.dataset.r===t.r){ if(ok&&!ok.disabled){ ok.click(); return 'ok '+t.r+t.j; } return 'wait'; }
  const pc=[...r.querySelectorAll('.hf-layer .hf-pc:not(.hf-lock)')].find(p=>p.dataset.j===t.j&&p.dataset.r===t.r&&!p.classList.contains('hf-gone'));
  if(pc){ pc.click(); return 'pick '+t.r+t.j; } return 'wait';
}"""
def play(pg, mode, tg, limit=1400):
    seen = set(); k2 = 0
    for k in range(limit):
        s = pg.evaluate(STEP, mode)
        if s in ('done', 'result'): return s, seen
        if s == 'break':
            if mode == 'stop': return s, seen
            if 'cont' not in seen: pg.wait_for_timeout(400); pg.screenshot(path='%s/%s_2break.png' % (OUT, tg))
            seen.add('cont'); pg.evaluate("__inst.root.querySelector('.hf-cont').click()")
        if s.startswith('pick'):
            k2 += 1
            if k2 == 6: pg.screenshot(path='%s/%s_2mid.png' % (OUT, tg))
        pg.wait_for_timeout(120)
    return 'timeout ' + s, seen
def flow(pg, tg, W, want_long=False):
    check(pg.evaluate(WRAP), tg + ' 글자 짝꿍 창 열림')
    check(pg.evaluate("__inst.state.scope") == 'all', tg + ' 위치별 범위(all)가 open 에 넘어감 ' + str(pg.evaluate("__inst.state.scope")))
    sc = pg.evaluate("(document.querySelector('.hf-root .hf-scope')||{}).textContent||''")
    check(sc == '모든 글자 만들기', tg + ' 수준 고르기에 범위 표시 「' + sc + '」')
    pg.screenshot(path='%s/%s_1pick.png' % (OUT, tg))
    pg.evaluate("document.querySelector('.hf-root [data-a=\"lv\"][data-v=\"1\"]').click()"); pg.wait_for_timeout(800)
    P = pg.evaluate("(()=>{const p=__inst.state.plan; return {w:p.word, n:p.syls.length, build:p.build, pre:p.pre, long:p.long, chunks:p.chunks.length, scope:p.scope, level:p.level}})()")
    check(P['scope'] == 'all' and P['level'] == 'easy' and not P['pre'] and len(P['build']) == P['n'], tg + ' 쉬움·모든 글자: 모든 글자를 만들어요 ' + json.dumps(P, ensure_ascii=False))
    if W == 1920:
        res, seen = play(pg, 'all', tg)
        if 'cont' in seen: pass
        check(res == 'done', tg + ' 첫 낱말 끝까지 만들기 → ' + res + (' (덩어리 쉬기 지남)' if 'cont' in seen else ''))
        if P['long']: check('cont' in seen, tg + ' 긴 낱말: 덩어리 사이 「한 덩어리 완성!」 쉬기를 지남')
        pg.wait_for_timeout(600)
        d = pg.evaluate("(()=>{const s=__inst.state; return {done:s.doneSyl.filter(Boolean).length, n:s.syls.length, recs:s.recs.length, glyph:[...__inst.root.querySelectorAll('.hf-fr.hf-done')].length}})()")
        check(d['done'] == d['n'], tg + ' 낱말 완성(모든 글자 칸) ' + json.dumps(d))
        pg.screenshot(path='%s/%s_3done.png' % (OUT, tg))
    else:
        # 긴 낱말이면 첫 덩어리 뒤 쉬기 → 「여기까지」, 아니면 낱말 끝까지
        res, seen = play(pg, 'stop', tg)
        if res == 'break':
            t = pg.evaluate("__inst.root.querySelector('.hf-bubble').textContent")
            check('한 덩어리 완성' in t, tg + ' 쉬기 화면 「' + t + '」')
            pg.screenshot(path='%s/%s_2break.png' % (OUT, tg))
            a = pg.evaluate("(()=>{const r=__inst.root.querySelector('.hf-stop').getBoundingClientRect(), c=__inst.root.querySelector('.hf-cont').getBoundingClientRect(); return {s:[r.width,r.height,r.right<=innerWidth&&r.bottom<=innerHeight], c:[c.width,c.height,c.right<=innerWidth&&c.bottom<=innerHeight]}})()")
            check(a['s'][1] >= 48 and a['s'][2] and a['c'][1] >= 48 and a['c'][2], tg + ' 「계속해요」·「여기까지」 48px 이상·화면 안 ' + json.dumps(a))
            pg.evaluate("__inst.root.querySelector('.hf-stop').click()"); pg.wait_for_timeout(1500)
            h2 = pg.evaluate("(__inst.root.querySelector('.hf-result h2')||{}).textContent||''")
            say = pg.evaluate("(__inst.root.querySelector('.hf-res-say')||{}).textContent||''")
            stars = pg.evaluate("__inst.root.querySelectorAll('.hf-result .hf-star.hf-on').length")
            check(h2 == '여기까지 했어요!' and '글자 중' in say and 1 <= stars <= 3, tg + ' 「여기까지」 → 결과 ' + h2 + ' · ' + say + ' · 별 ' + str(stars))
            pg.screenshot(path='%s/%s_4result.png' % (OUT, tg))
        else:
            check(res == 'done', tg + ' 짧은 낱말 끝까지 → ' + res)
            pg.screenshot(path='%s/%s_3done.png' % (OUT, tg))
    if want_long: check(P['long'], tg + ' 긴 낱말로 열림 ' + P['w'])
with sync_playwright() as p:
    b = p.chromium.launch()
    for app in ['weather', 'tray']:
        for (W, H) in [(1920, 1080), (844, 390)]:
            tg = '%s_%dx%d' % (app, W, H)
            ctx = ctxnew(b, W, H); pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append('PE ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
            if app == 'weather':
                pg.goto('http://wt.test/weather/index.html?mock=1&date=' + DAY + '&time=10:30'); pg.evaluate(SEED, {'weather': 'all'}); pg.reload(); pg.wait_for_timeout(3500)
                pg.evaluate("JMBoard.act.wx('detail')"); pg.wait_for_timeout(1500)
                btn = '#sfBar .hh-slot .hfb'
            else:
                pg.goto('http://wt.test/tray/index.html?from=board&mock&date=' + DAY + '&level=1'); pg.evaluate(SEED, {'tray': 'all'}); pg.reload(); pg.wait_for_timeout(3000)
                pg.evaluate("document.getElementById('lvPick').hidden=true"); pg.wait_for_timeout(300)
                btn = '.tools .hh-trtop button'
            n = pg.evaluate("(s)=>document.querySelectorAll(s).length", btn)
            check(n == 1, tg + ' 「가+」 단추 ' + str(n))
            if not n: ctx.close(); continue
            pg.evaluate("(s)=>document.querySelector(s).click()", btn); pg.wait_for_timeout(2500)
            flow(pg, tg, W)
            if app == 'tray':   # 다 차린 뒤 메뉴별 「가+」와 같은 길(openWords + startWord) — 긴 낱말: 덩어리 쉬기·「여기까지」
                pg.evaluate("(()=>{const r=document.querySelector('body > .hf-root'); if(r&&r._hf) r._hf.close();})()"); pg.wait_for_timeout(500)
                pg.evaluate("JMHangulHooks.openWords('meal', {title:'급식 글자', startWord:'돼지고기김치볶음밥', scope: JMHangulHooks.scopeFor('tray')})"); pg.wait_for_timeout(2500)
                flow(pg, tg + '_long', W, True)
            e2 = real_errs(errs)
            check(not e2, tg + ' 콘솔 오류 0 ' + str(e2[:3]))
            ctx.close()
    b.close()
print('FAILS', len(fails)); [print(' -', f) for f in fails]
sys.exit(1 if fails else 0)
