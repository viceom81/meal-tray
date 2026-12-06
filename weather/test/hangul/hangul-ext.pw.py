# 글자 짝꿍 확장 화면 점검(playwright): python3 weather/test/hangul/hangul-ext.pw.py [출력폴더]
# 1920x1080 · 1820x2048 · 540x1200 · 844x390 에서 「돼지고기김치볶음밥」(9글자·덩어리)·「사과」(과=합성 모음 미리 채움)·「꽃」(ㄲ+ㅊ받침, 겹받침 아님)·
# 「닭갈비」(겹받침 ㄺ)·「뷔페」(ㅟ 합성형)를 수준 1·2·3 으로 끝까지 하고, mount 위젯(240x140·400x220·접힘·들어요·어려움)과 「가+」 단추를 확인해요.
# 겹침·잘림·화면 밖·단추 크기·스크롤·콘솔 오류는 hangul.pw.py 의 AUDIT 를 그대로 써요.
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/hf-ext-shots'
_src = open(os.path.join(HERE, 'hangul.pw.py'), encoding='utf-8').read()
_ns = {'__file__': os.path.join(HERE, 'hangul.pw.py')}
_argv = sys.argv; sys.argv = [_argv[0], OUT]
exec(compile(_src.split('with sync_playwright() as p:')[0], 'hangul.pw.py', 'exec'), _ns)   # AUDIT·audit·tap·ctxnew·check·fails 를 빌려 써요
sys.argv = _argv
from playwright.sync_api import sync_playwright
check, audit, tap0, ctxnew, wait_for, fails = _ns['check'], _ns['audit'], _ns['tap'], _ns['ctxnew'], _ns['wait_for'], _ns['fails']
def tap(pg, sel, touch):   # 화면 밖(시험 쪽이 길 때)이면 먼저 보이게
    try: pg.locator(sel).first.scroll_into_view_if_needed(timeout=2000)
    except Exception: pass
    tap0(pg, sel, touch)
os.makedirs(OUT, exist_ok=True)

ST = """(()=>{const s=__inst.state,st=s.steps[s.pi],ok=document.querySelector('.hf-ok'),hr=document.querySelector('.hf-hear');
 return {ph:s.phase,kind:st&&st.kind,pi:s.pi,ci:s.ci,t:s.pk.todo[0]||null,pend:!!s.pk.pend,okdis:ok?ok.disabled:null,hear:!!hr,heard:s.heard,
   rec:s.pk.rec?JSON.parse(JSON.stringify(s.pk.rec)):null,pcs:document.querySelectorAll('.hf-pc:not(.hf-lock):not(.hf-gone)').length,
   skip:!!document.querySelector('[data-a=skip]'),o:(document.querySelector('.hf-fr.hf-act')||{dataset:{}}).dataset.o}})()"""
LONGCHK = """(()=>{const pv=document.querySelector('.hf-pv'),st=document.querySelector('.hf-strip');if(!pv)return {pv:false};
 const cards=[...pv.querySelectorAll('.hf-pvs')],pr=pv.getBoundingClientRect(),sr=st.getBoundingClientRect(),col=document.querySelector('.hf-col').getBoundingClientRect();
 const minH=Math.min(...cards.map(c=>c.getBoundingClientRect().height)),rows=new Set(cards.map(c=>Math.round(c.getBoundingClientRect().top))).size;
 const frs=[...st.querySelectorAll('.hf-fr')].filter(f=>getComputedStyle(f).opacity!=='0');let ovl=0;
 frs.forEach(f=>{const r=f.getBoundingClientRect();if(r.top<pr.bottom-1)ovl++;});
 const out=cards.filter(c=>{const r=c.getBoundingClientRect();return r.left<col.left-1||r.right>col.right+1}).length;
 return {pv:true,n:cards.length,chunks:pv.querySelectorAll('.hf-pvc').length,minH:minH,rows:rows,frames:frs.length,ovl:ovl,out:out,cur:pv.querySelectorAll('.hf-pvc.hf-cur').length}})()"""

def play(pg, tag, touch, shot_prefix=None, long_word=False):
    wait_for(pg, "document.querySelector('.hf-pic')"); pg.wait_for_timeout(250)
    audit(pg, tag + ' 시작')
    if shot_prefix: pg.screenshot(path=OUT + '/' + shot_prefix + '-intro.png')
    tap(pg, '.hf-pic', touch); pg.wait_for_timeout(150); tap(pg, '.hf-go', touch)
    seen = []; audited = set(); longinfo = []
    for _ in range(3000):
        pg.wait_for_timeout(60)
        s = pg.evaluate(ST)
        if s['ph'] == 'done': break
        k = s['kind']
        if k and (not seen or seen[-1][0] != k or seen[-1][1] != s['ci']): seen.append((k, s['ci'], s['o']))
        if k in ('see', 'demo'):
            if s['skip']: pg.wait_for_timeout(250); tap(pg, '[data-a=skip]', touch); pg.wait_for_timeout(250)
            continue
        if k == 'hear':
            if s['hear'] and not s['heard']:
                pg.wait_for_timeout(300); audit(pg, tag + ' 들어요')
                if shot_prefix: pg.screenshot(path=OUT + '/' + shot_prefix + '-hear.png')
                tap(pg, '.hf-hear', touch)
            elif s['okdis'] is False: tap(pg, '.hf-ok', touch); pg.wait_for_timeout(200)
            continue
        if s['t'] and s['pcs'] > 0 and not s['pend'] and s['rec'] is not None and s['rec'].get('r') == s['t']['r']:
            t = s['t']
            tap(pg, '.hf-pc[data-j="%s"][data-r="%s"]:not(.hf-lock)' % (t['j'], t['r']), touch)
            pg.wait_for_timeout(500)
            key = (s['ci'], t['r'])
            if key not in audited and (len(audited) < 6 or t['r'] in ('v2', 'f2')):
                audited.add(key); audit(pg, tag + ' %d번 글자 %s 붙임' % (s['ci'] + 1, t['r']))
                if long_word: longinfo.append(pg.evaluate(LONGCHK))
                if shot_prefix and len(audited) == 2: pg.screenshot(path=OUT + '/' + shot_prefix + '-mid.png')
                if shot_prefix and t['r'] in ('v2', 'f2') and not os.path.exists(OUT + '/' + shot_prefix + '-' + t['r'] + '.png'): pg.screenshot(path=OUT + '/' + shot_prefix + '-' + t['r'] + '.png')
            tap(pg, '.hf-ok', touch); pg.wait_for_timeout(120)
    else:
        check(False, tag + ' 낱말이 끝나지 않음 ' + json.dumps(pg.evaluate(ST), ensure_ascii=False))
    pg.wait_for_timeout(1100)
    if shot_prefix: pg.screenshot(path=OUT + '/' + shot_prefix + '-done.png')
    audit(pg, tag + ' 낱말 완성')
    return seen, longinfo

WORDS = ['돼지고기김치볶음밥', '사과', '꽃', '닭갈비', '뷔페']
with sync_playwright() as p:
    b = p.chromium.launch()
    for vt, W, H in [x for x in [('big', 1920, 1080), ('tall', 1820, 2048), ('port', 540, 1200), ('land', 844, 390)] if not os.environ.get('HF_ONLY') or x[0] in os.environ['HF_ONLY'].split(',')]:
        touch = vt in ('port', 'land')
        ctx = ctxnew(b, W, H, touch); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        for lv in (1, 2, 3):
            for w in WORDS:
                tag = '%s L%d %s' % (vt, lv, w)
                pg.goto('http://wt.test/weather/test/hangul/demo.html?level=%d&w=%s&tempo=0.15' % (lv, w)); pg.wait_for_timeout(400)
                sp = '%s-L%d-%s' % (vt, lv, w) if (w in ('돼지고기김치볶음밥', '뷔페', '닭갈비') or vt == 'big') else None
                seen, li = play(pg, tag, touch, sp, long_word=(w == '돼지고기김치볶음밥'))
                recs = pg.evaluate("__inst.state.recs.map(r=>r.r+r.j)")
                kinds = [k for k, _, _ in seen]
                if w == '꽃':
                    if lv < 3: check(kinds == ['hear'] and recs == [], tag + ' 만들 글자 없음 → 들어요 ' + str(kinds))
                    else: check(recs == ['cㄲ', 'vㅗ', 'fㅊ'], tag + ' ㄲ·ㅗ·ㅊ 받침(겹받침 아님) ' + str(recs))
                if w == '닭갈비':
                    if lv == 3: check(recs[:4] == ['cㄷ', 'vㅏ', 'fㄹ', 'f2ㄱ'], tag + ' 겹받침 ㄺ = ㄹ+ㄱ 두 조각 ' + str(recs[:4]))
                    else: check(all(x[1] == 2 for x in seen), tag + ' 비만 만들고 닭·갈은 미리 채움 ' + str(seen))
                    pre = pg.evaluate("__inst.state.plan.pre")
                    check(pre == ([0, 1] if lv < 3 else []), tag + ' 미리 채운 글자 ' + str(pre))
                if w == '뷔페':
                    if lv == 3:
                        check(recs[:4] == ['cㅂ', 'vㅜ', 'v2ㅣ', 'f없음'], tag + ' ㅟ = ㅜ+ㅣ 두 조각 ' + str(recs[:4]))
                        check(seen[0][2] == 'm', tag + ' 뷔 = 합성형 틀 ' + str(seen[0]))
                    elif lv == 2: check([x[1] for x in seen if x[0] != 'demo'] == [1], tag + ' 보통: 페만 만듦(뷔 미리 채움) ' + str(seen))
                    else: check(kinds == ['hear'], tag + ' 쉬움: 들어요 ' + str(kinds))
                if w == '사과':
                    check(set(x[1] for x in seen) == ({0} if lv < 3 else {0, 1}), tag + ' 사과 만들 글자 ' + str(seen))
                if w == '돼지고기김치볶음밥':
                    exp = {1: 2, 2: 4, 3: 4 + 8 * 2}[lv]   # 쉬움 = 김치의 치(볶음밥은 받침뿐 → 앞 덩어리) · 보통 = 돼지고기+김치 · 어려움 전부
                    bc = pg.evaluate("[__inst.state.plan.buildChunks, __inst.state.plan.keyChunk, __inst.state.plan.build]")
                    check(bc[0] == {1: [1], 2: [0, 1], 3: [0, 1, 2]}[lv] and bc[1] == {1: 1, 2: 1, 3: 2}[lv], tag + ' 핵심 덩어리(마지막 덩어리 먼저, pickKeyChunks) ' + str(bc))
                    check(len(recs) == exp, tag + ' 칸 기록 %d (기대 %d)' % (len(recs), exp))
                    check(li and all(x['pv'] for x in li), tag + ' 긴 낱말 미리보기 줄 있음')
                    for x in li:
                        check(x['n'] == 9 and x['chunks'] == 3 and x['cur'] == 1, tag + ' 미리보기 9글자·덩어리 3·지금 덩어리 1 ' + str(x))
                        check(x['minH'] >= 27.5, tag + ' 미리보기 글자 높이 28px↑ %.1f' % x['minH'])
                        check(x['rows'] <= 2, tag + ' 미리보기 한두 줄 ' + str(x['rows']))
                        check(x['frames'] <= 4 and x['ovl'] == 0 and x['out'] == 0, tag + ' 덩어리 틀 ≤4 · 미리보기와 안 겹침 ' + str(x))
                    fin = pg.evaluate("document.querySelectorAll('.hf-strip .hf-fr').length")
                    check(fin == 9, tag + ' 완성 때 9글자 틀 모두 ' + str(fin))
                    said = pg.evaluate("window.spoken.slice(-3)")
                    check('돼지고기김치볶음밥' in said, tag + ' 완성 = 전체 낱말 소리 ' + str(said))
                tap(pg, '.hf-nx', touch); pg.wait_for_timeout(500)
                check(pg.evaluate("!!document.querySelector('.hf-result')"), tag + ' 결과 화면')
                audit(pg, tag + ' 결과')
        # 출처·제목·startWord·공급자 이름으로 열기
        pg.goto('http://wt.test/weather/test/hangul/demo.html?tempo=0.3'); pg.wait_for_timeout(500)
        pg.evaluate("__inst.close();JMHangulWords.provider('meal',function(){return Promise.resolve(['돼지고기김치볶음밥1.5.6.9.10.','*친환경현미밥','우유(백색)2.','배추김치(완)9.','요구르트/바나나'])})")
        pg.evaluate("window.__inst=JMHangulFlip.open(document.body,{words:'meal',title:'오늘의 낱말: 급식',startWord:'배추김치',speak:function(t){spoken.push(t)},chime:function(){}})")
        pg.wait_for_timeout(600)
        info = pg.evaluate("(()=>({src:(document.querySelector('.hf-src')||{}).textContent||'',list:__inst.state.list,start:__inst.state.startIdx}))()")
        check('오늘의 낱말: 급식' in info['src'] and info['list'] == ['돼지고기김치볶음밥', '친환경현미밥', '우유', '배추김치', '요구르트', '바나나'], vt + ' 공급자로 열기·제목 ' + json.dumps(info, ensure_ascii=False))
        audit(pg, vt + ' 급식 수준 고르기')
        pg.screenshot(path=OUT + '/%s-meal-picker.png' % vt)
        tap(pg, '.hf-lv[data-v="1"]', touch); pg.wait_for_timeout(500)
        check(pg.evaluate("__inst.state.word") == '배추김치', vt + ' startWord 부터 ' + pg.evaluate("__inst.state.word"))
        check(pg.evaluate("document.querySelector('.hf-pic').innerHTML.includes('🥬')"), vt + ' 그림 없는 급식 낱말 = 이모지')
        pg.screenshot(path=OUT + '/%s-meal-intro.png' % vt)
        pg.evaluate("__inst.close()")
        # 위젯
        pg.goto('http://wt.test/weather/test/hangul/mount.html'); pg.wait_for_timeout(700)
        WCHK = """(id)=>{const box=document.getElementById(id),r=box.getBoundingClientRect(),root=box.querySelector('.hfm'),rr=root.getBoundingClientRect();
          const vis=e=>{const q=e.getBoundingClientRect();return q.width>1&&q.height>1&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden]')};
          const btn=[...root.querySelectorAll('button')].filter(vis),small=btn.filter(b=>{const q=b.getBoundingClientRect();return q.width<47.5||q.height<47.5}).map(b=>b.className);
          const outside=[...root.querySelectorAll('button,.hfm-fr,.hfm-wc')].filter(vis).filter(e=>{const q=e.getBoundingClientRect();return q.left<rr.left-1||q.right>rr.right+1||q.top<rr.top-1||q.bottom>rr.bottom+1}).map(e=>e.className);
          let ov=0;for(let i=0;i<btn.length;i++)for(let j=i+1;j<btn.length;j++){const a=btn[i].getBoundingClientRect(),c=btn[j].getBoundingClientRect();if(Math.min(a.right,c.right)-Math.max(a.left,c.left)>2&&Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top)>2)ov++;}
          return {fold:root.classList.contains('hfm-folded'),inBox:rr.left>=r.left-.5&&rr.right<=r.right+.5&&rr.top>=r.top-.5&&rr.bottom<=r.bottom+.5,h:rr.height,small:small,outside:outside,ov:ov,bg:getComputedStyle(root).backgroundColor}}"""
        for wid, want_fold in (('w1', False), ('w2', False), ('w3', True), ('w4', False), ('w5', False)):
            r = pg.evaluate(WCHK, wid)
            check(r['fold'] == want_fold, vt + ' 위젯 %s 접힘=%s %s' % (wid, want_fold, r))
            check(r['inBox'] and not r['outside'] and r['ov'] == 0, vt + ' 위젯 %s 영역 안·겹침 없음 %s' % (wid, r))
            check(not r['small'], vt + ' 위젯 %s 단추 48px↑ %s' % (wid, r['small']))
            check(want_fold or r['h'] >= 119.5, vt + ' 위젯 %s 높이 120px↑ %.0f' % (wid, r['h']))
            check(r['bg'] == 'rgb(255, 255, 255)', vt + ' 위젯 흰 카드')
        pg.screenshot(path=OUT + '/%s-mount-0.png' % vt)
        # 위젯 끝까지(맞는 조각 고르기: 조각을 붙이고 정해요 → 칸이 넘어가지 않으면 다른 조각)
        for wid in ('w1', 'w2', 'w5'):
            for _ in range(80):
                if pg.evaluate("W.%s.state.done" % wid): break
                pcs = pg.evaluate("[...document.querySelectorAll('#%s .hfm-pc:not(.hfm-used)')].map(b=>b.dataset.j)" % wid)
                if not pcs: pg.wait_for_timeout(250); continue
                before = pg.evaluate("W.%s.state.ri+','+W.%s.state.bi" % (wid, wid))
                for j in pcs:
                    tap(pg, '#%s .hfm-pc[data-j="%s"]' % (wid, j), touch); pg.wait_for_timeout(80)
                    tap(pg, '#%s .hfm-ok' % wid, touch); pg.wait_for_timeout(150)
                    if pg.evaluate("W.%s.state.ri+','+W.%s.state.bi" % (wid, wid)) != before or not pg.evaluate("document.querySelectorAll('#%s .hfm-pc').length" % wid): break
                pg.wait_for_timeout(100)
            pg.wait_for_timeout(2100)
            check(pg.evaluate("W.%s.state.done" % wid), vt + ' 위젯 %s 끝까지' % wid)
        tap(pg, '#w4 .hfm-hear', touch); pg.wait_for_timeout(1300)
        dn = pg.evaluate("window.done")
        check(sorted(dn) == sorted(['사과', '돼지고기김치볶음밥', '닭갈비', '꽃']), vt + ' 위젯 onDone ' + str(dn))
        for wid in ('w1', 'w2', 'w4', 'w5'):
            r = pg.evaluate(WCHK, wid); check(r['inBox'] and not r['outside'] and not r['small'] and r['ov'] == 0, vt + ' 위젯 %s 완성 화면 %s' % (wid, r))
        pg.screenshot(path=OUT + '/%s-mount-done.png' % vt)
        # 작아지면 접히고, 커지면 펴짐 · 크게 하기 · 가+ 단추
        pg.evaluate("document.getElementById('w1').style.width='170px'"); pg.wait_for_timeout(300)
        check(pg.evaluate(WCHK, 'w1')['fold'], vt + ' 위젯 좁아지면 접힘')
        pg.evaluate("document.getElementById('w1').style.width='240px'"); pg.wait_for_timeout(300)
        check(not pg.evaluate(WCHK, 'w1')['fold'], vt + ' 위젯 넓어지면 펴짐')
        # 상황판처럼 transform 으로 줄이면(실제 높이 < 90px) 접히고, 되돌리면 펴짐
        pg.evaluate("document.getElementById('w2').style.transform='scale(.35)';document.getElementById('w2').style.transformOrigin='0 0';dispatchEvent(new Event('resize'))"); pg.wait_for_timeout(300)
        check(pg.evaluate(WCHK, 'w2')['fold'], vt + ' 위젯 transform 축소(실제 77px)면 접힘')
        pg.evaluate("document.getElementById('w2').style.transform='';dispatchEvent(new Event('resize'))"); pg.wait_for_timeout(300)
        check(not pg.evaluate(WCHK, 'w2')['fold'], vt + ' 축소를 풀면 다시 펴짐')
        tap(pg, '#w3 .hfm-fold', touch); pg.wait_for_timeout(500)
        check(pg.evaluate("!!document.querySelector('.hf-root.hf-fixed')"), vt + ' 접힌 단추 → 큰 활동')
        pg.evaluate("document.querySelector('.hf-root [data-a=close]').click()"); pg.wait_for_timeout(200)
        tap(pg, '#w1 .hfm-big', touch); pg.wait_for_timeout(500)
        check(pg.evaluate("(()=>{const r=document.querySelector('.hf-root');return !!r&&!!r.querySelector('.hf-picker')})()"), vt + ' 크게 하기 → 수준 고르기')
        pg.evaluate("document.querySelector('.hf-root [data-a=close]').click()"); pg.wait_for_timeout(200)
        bb = pg.evaluate("(()=>{const r=document.querySelector('.hfb').getBoundingClientRect();return [r.width,r.height]})()")
        check(bb[0] >= 47.5 and bb[1] >= 47.5, vt + ' 가+ 단추 48px ' + str(bb))
        tap(pg, '.hfb', touch); pg.wait_for_timeout(700)
        check('급식' in pg.evaluate("(document.querySelector('.hf-src')||{}).textContent||''"), vt + ' 가+ 단추 → 급식 낱말')
        pg.evaluate("document.querySelector('.hf-root [data-a=close]').click()")
        check(not errs, vt + ' 콘솔 오류 0 ' + str(errs[:3]))
        ctx.close()
    # 움직임 줄이기: fx-lite 에서 위젯 전환 없음
    ctx = ctxnew(b, 1300, 700, False); pg = ctx.new_page()
    pg.goto('http://wt.test/weather/test/hangul/mount.html?lite=1'); pg.wait_for_timeout(400)
    check(pg.evaluate("getComputedStyle(document.querySelector('.hfm-glyph')).transitionDuration") in ('0s', '0s, 0s'), 'fx-lite 위젯 움직임 없음')
    ctx.close()
    b.close()
print('FAILS:', len(fails))
for f in fails: print('  - ' + f)
sys.exit(1 if fails else 0)
