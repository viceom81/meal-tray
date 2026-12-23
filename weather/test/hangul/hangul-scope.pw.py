# 글자 짝꿍 「모든 글자 만들기」 화면 점검(playwright, 글자 짝꿍 v2): python3 weather/test/hangul/hangul-scope.pw.py [출력폴더]
#  날씨 자세히 「가+」 · 급식판 앱 위 「가+ 급식 글자」 · 급식판 메뉴별 길(openWords + startWord) 을 1920x1080 · 844x390 에서 진짜 단추로 열어
#  ① 그 위치의 낱말로 열리고 ② 수준 1(따라)에서 첫 낱말의 모든 글자·모든 자모가 만들 것(미리 채움 0)인지 — 긴 급식 이름(9글자)도 자르지 않고 통째로
#  ③ 1920x1080 은 끝까지 눌러 낱말 완성 → 모은 낱말에 담김 → 「다음 낱말」 ④ 844x390 은 첫 글자 뒤 ✕ 로 그만하기 → 상황판·급식판이 원래대로, 담긴 낱말 없음
#  ⑤ 콘솔 오류 0. 스크린샷은 출력폴더에.
# ※ v2 에는 「만들 범위」(scope) 고르기·덩어리 쉬기 화면이 없어요. 예전에 저장한 범위 값이 있어도 v2 창은 쓰지 않아요(관리 화면에서도 뺐어요) → 여기서는 수준 1 이 늘 모든 글자를 만드는지로 지켜요.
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
# 단추가 연 창의 상태를 보려고(누르기는 모두 진짜 단추로) v2 엔진의 open 이 돌려준 것을 window.__inst 에 적어 둬요
CATCH = """(()=>{ let v; Object.defineProperty(window, 'HangulV2Embed', { configurable: true, get: () => v, set: x => { const o = x.open; x.open = (h, p) => (window.__inst = o(h, p)); v = x; } }); })()"""
def ctxnew(b, W, H):
    c = b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 900, service_workers='block'); c.add_init_script(CATCH)
    c.route('http://wt.test/**', serve); c.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort()); return c
def real_errs(errs): return [e for e in errs if 'Failed to load resource' not in e and 'net::ERR' not in e]
DAY = '2026-12-07'
SEED = """(sc)=>{
  localStorage.setItem('jm-tray.cache', JSON.stringify({'20261207':{ymd:'20261207',rice:'돼지고기김치볶음밥',soup:'계란국',small:['깍두기','감귤']}}));
  localStorage.setItem('jm.hangul.hooks', JSON.stringify({scope: sc}));
  localStorage.setItem('jm.level.hangul', JSON.stringify({level:1}));
}"""
ST = """(()=>{const S=__inst.state, s=S.syls[S.si]; return {si:S.si, n:S.syls.length, wi:S.wi, word:(S.words[S.wi]||{}).word, words:S.words.map(w=>w.word), ch:s&&s.ch, jamo:s?[s.c,s.v,s.f].filter(Boolean):[], all:S.syls.map(s=>[s.c,s.v,s.f].filter(Boolean).length), todo:S.todo.slice(), ans:S.todo.length?s[S.todo[0]]:'', busy:S.busy, filled:[S.filled.c,S.filled.v,S.filled.f].filter(Boolean), done:!document.querySelector('#hgv2DoneBar').hidden}})()"""
PACK = "((JSON.parse(localStorage.getItem('hangul-v2.packs')||'[]').find(p=>p.id===HangulStore.BOARD_PACK_ID)||{}).words||[]).map(w=>w.word)"
def play(pg, stop_after=None):
    """정답 조각을 차례로 눌러요. 글자마다 시작 모습(미리 채움·만들 자모)과 누른 자모를 적어요."""
    start, taps = {}, {}
    for _ in range(1500):
        s = pg.evaluate(ST)
        if s['done'] or (stop_after is not None and s['si'] >= stop_after): return s, start, taps
        if s['busy'] or not s['todo']: pg.wait_for_timeout(60); continue
        start.setdefault(s['si'], (s['filled'], len(s['todo'])))
        pg.locator('#hgv2Tiles [data-j="%s"]' % s['ans']).click(); taps.setdefault(s['si'], []).append(s['ans']); pg.wait_for_timeout(60)
    return s, start, taps
def flow(pg, tg, W, first=None):
    pg.wait_for_function("window.__inst && __inst.state.syls.length && document.querySelector('body > .hf-root.hgv2-overlay')", timeout=20000); pg.wait_for_timeout(300)
    s = pg.evaluate(ST)
    check(len(s['words']) >= 3 and s['todo'], tg + ' 글자 짝꿍 창 열림 — 낱말 %d개: %s' % (len(s['words']), ' '.join(s['words'][:5])))
    if first: check(s['word'] == first and s['n'] == len(first), tg + ' 「%s」 %d글자를 자르지 않고 통째로 %s' % (first, len(first), s['word']))
    check(pg.evaluate("document.querySelector('.hgv2-overlay [data-lv].active').dataset.lv") == '1', tg + ' 이 기기 수준(1 따라)으로 열림')
    chips = pg.evaluate("[...document.querySelectorAll('#hgv2Syls .syl-chip')].map(e=>e.textContent)")
    check(''.join(chips) == s['word'], tg + ' 글자 줄에 모든 글자 ' + ' '.join(chips))
    pack0 = pg.evaluate(PACK); pg.screenshot(path='%s/%s_1open.png' % (OUT, tg))
    if W == 1920:
        e, start, taps = play(pg); pg.wait_for_timeout(300)
        check(e['done'], tg + ' 첫 낱말 「%s」 끝까지' % s['word'])
        check(sorted(start) == list(range(s['n'])) and all(f == [] and k == s['all'][i] for i, (f, k) in start.items()), tg + ' 모든 글자를 처음부터 만들어요(미리 채움 0) ' + json.dumps(start, ensure_ascii=False)[:160])
        check([len(taps.get(i, [])) for i in range(s['n'])] == s['all'], tg + ' 누른 자모 = 낱말의 모든 자모 %d개' % sum(s['all']))
        d = pg.evaluate("[document.querySelectorAll('#hgv2Syls .syl-chip.done').length, document.querySelector('#hgv2DoneWord').textContent]")
        check(s['word'] in d[1] and d[0] == s['n'], tg + ' 칭찬에 낱말 · 글자 줄이 마지막까지 모두 「됨」 %d/%d' % (d[0], s['n']))
        pk = pg.evaluate(PACK); check(s['word'] in pk and len(pk) == len(set(pk)), tg + ' 모은 낱말에 한 번만 담김 ' + ' '.join(pk)); pg.screenshot(path='%s/%s_3done.png' % (OUT, tg))
        pg.click('.hgv2-overlay [data-a="next"]'); pg.wait_for_timeout(300); s2 = pg.evaluate(ST) if s['wi'] + 1 < len(s['words']) else None
        if s2: check(s2['wi'] == s['wi'] + 1 and not s2['done'] and s2['si'] == 0, tg + ' 「다음 낱말」 → 「%s」' % s2['word'])
    else:
        e, start, taps = play(pg, stop_after=1)
        check(start.get(0) == ([], s['all'][0]) and (e['si'] == 1 or e['done']), tg + ' 첫 글자를 처음부터 만들고 다음 글자로'); pg.screenshot(path='%s/%s_2mid.png' % (OUT, tg))
        if s['n'] > 1: check(pg.evaluate(PACK) == pack0, tg + ' 다 만들지 않은 낱말은 담지 않음')
    if pg.locator('.hgv2-overlay').count(): pg.click('.hgv2-overlay .hf-x')
    pg.wait_for_timeout(400)
    left = pg.evaluate("[document.querySelectorAll('.hf-root').length, document.documentElement.classList.contains('hf-cover'), document.documentElement.classList.contains('hh-flip-open')]")
    check(left == [0, False, False], tg + ' 닫으면 뒤 화면이 원래대로 ' + str(left)); pg.evaluate("window.__inst = null")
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
                # mock 을 붙이면 견본 메뉴가 나와요 → 붙이지 않고, 이 기기에 저장된 급식(SEED 의 긴 메뉴)을 쓰게 해요
                pg.goto('http://wt.test/tray/index.html?from=board&date=' + DAY + '&level=1'); pg.evaluate(SEED, {'tray': 'all'}); pg.reload(); pg.wait_for_timeout(3000)
                pg.evaluate("document.getElementById('lvPick').hidden=true"); pg.wait_for_timeout(300)
                btn = '.tools .hh-trtop button'
            n = pg.evaluate("(s)=>document.querySelectorAll(s).length", btn)
            check(n == 1, tg + ' 「가+」 단추 ' + str(n))
            if not n: ctx.close(); continue
            pg.evaluate("(s)=>document.querySelector(s).click()", btn)
            flow(pg, tg, W)
            if app == 'tray':   # 다 차린 뒤 메뉴별 「가+」와 같은 길(openWords + startWord)
                pg.evaluate("JMHangulHooks.openWords('meal', {title:'급식 글자', startWord:'돼지고기김치볶음밥', scope: JMHangulHooks.scopeFor('tray')})")
                flow(pg, tg + '_long', W, '돼지고기김치볶음밥')
                # 메뉴 이름에 구분 글자가 있어도 누른 메뉴의 낱말이 열려요(말없이 다른 낱말이 열리지 않게)
                pg.evaluate("()=>{ const A=JMTrayApp; A.allPlaced=()=>true; A.menus=()=>['요구르트/바나나','김치·깍두기','우유(백색)2.','사과&배','감귤 1/2','쌀밥, 보리밥','없던메뉴'].map(name=>({name})); JMHangulHooks.scan(); }"); pg.wait_for_timeout(300)
                L = pg.evaluate("[...document.querySelectorAll('.hh-mb')].map(e=>[e.querySelector('.hh-mn').textContent, e.dataset.word, e.getAttribute('aria-label')])")
                check([x[1] for x in L] == ['요구르트', '김치', '우유', '사과', '감귤', '쌀밥', '없던메뉴'] and all(x[2].startswith(x[0]) for x in L), tg + ' 메뉴 단추: 이름표는 메뉴 그대로, 낱말은 맨 앞 것 ' + str([x[:2] for x in L]))
                for i, x in enumerate(L):
                    pg.evaluate("i=>document.querySelectorAll('.hh-mb')[i].click()", i); pg.wait_for_function("window.__inst && __inst.state.syls.length", timeout=20000); w = pg.evaluate(ST)['word']
                    check(w == x[1], tg + ' 「%s」 단추 → 「%s」 열림' % (x[0], w)); pg.evaluate("__inst.close(); window.__inst = null"); pg.wait_for_timeout(150)
                for sw, want in (('요구르트/바나나', '요구르트'), ('목록에없는낱말', '목록에없는낱말')):   # 엔진에 바로 줘도
                    pg.evaluate("w=>JMHangulHooks.openWords('meal', {startWord: w})", sw); pg.wait_for_function("window.__inst && __inst.state.syls.length", timeout=20000); w = pg.evaluate(ST)['word']
                    check(w == want, tg + ' startWord 「%s」 → 「%s」' % (sw, w)); pg.evaluate("__inst.close(); window.__inst = null"); pg.wait_for_timeout(150)
            e2 = real_errs(errs)
            check(not e2, tg + ' 콘솔 오류 0 ' + str(e2[:3]))
            ctx.close()
    b.close()
print('FAILS', len(fails)); [print(' -', f) for f in fails]
sys.exit(1 if fails else 0)
