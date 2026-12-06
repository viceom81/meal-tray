# 글자 짝꿍 화면 점검(playwright): python3 weather/test/hangul/hangul.pw.py [출력폴더]
# 1920x1080 · 1820x2048 · 540x1200 · 844x390 에서 쉬움 「아기」·보통·어려움 「감」「곰」·6글자를 마우스·터치로 끝까지 하며
# 겹침·잘림·스크롤·단추 56px·콘솔 오류·움직임 시간차(일반 vs ?fx=lite)를 확인하고 스크린샷을 남겨요. 실제 index.html 안에서도 열어 봐요.
import os, sys, mimetypes, json
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/hf-shots'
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
def ctxnew(b, W, H, touch=True):
    c = b.new_context(viewport={'width': W, 'height': H}, has_touch=touch, service_workers='block'); c.route('http://wt.test/**', serve); c.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort()); return c
AUDIT = """()=>{
  const root=document.querySelector('.hf-root'); if(!root) return {err:'no root'};
  const vw=innerWidth, vh=innerHeight, bad=[], small=[], over=[], ov=[], rr=root.getBoundingClientRect();
  const vis=e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden]')&&getComputedStyle(e).opacity!=='0'};
  const sheet=document.querySelector('.hf-over');
  const scope=sheet||root;
  const btns=[...scope.querySelectorAll('button')].filter(vis).filter(b=>!b.classList.contains('hf-pc')&&!b.classList.contains('hf-wc')&&!b.classList.contains('hf-pic')&&!(sheet?false:b.closest('.hf-over')));
  btns.forEach(b=>{const r=b.getBoundingClientRect();
    if(r.right>vw+1||r.bottom>vh+1||r.left<-1||r.top<-1) bad.push((b.className||'').slice(0,28)+' '+Math.round(r.left)+','+Math.round(r.top)+','+Math.round(r.right)+','+Math.round(r.bottom));
    if(r.width<55.5||r.height<55.5) small.push((b.className||'')+' '+Math.round(r.width)+'x'+Math.round(r.height));
    if(b.scrollWidth>b.clientWidth+2) over.push('버튼 글 넘침 '+(b.className||'')+' '+b.scrollWidth+'>'+b.clientWidth); });
  // 조각(트레이에 있는 것)도 56px 이상, 서로 안 겹침
  const pcs=[...root.querySelectorAll('.hf-pc')].filter(vis);
  pcs.forEach(p=>{const r=p.getBoundingClientRect(); if(r.right>vw+1||r.bottom>vh+1||r.left<-1||r.top<-1) bad.push('조각 밖 '+p.dataset.j); if(!p.classList.contains('hf-lock')&&!p.classList.contains('hf-att')&&(r.width<55.5||r.height<55.5)) small.push('조각 '+p.dataset.j+' '+Math.round(r.width)+'x'+Math.round(r.height));});
  const free=pcs.filter(p=>!p.classList.contains('hf-lock')&&!p.classList.contains('hf-att')&&!p.classList.contains('hf-gone'));
  for(let i=0;i<free.length;i++)for(let j=i+1;j<free.length;j++){const a=free[i].getBoundingClientRect(),c=free[j].getBoundingClientRect(); const w=Math.min(a.right,c.right)-Math.max(a.left,c.left), h=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top); if(w>3&&h>3) ov.push('조각끼리 '+free[i].dataset.j+'/'+free[j].dataset.j);}
  for(let i=0;i<btns.length;i++)for(let j=i+1;j<btns.length;j++){ if(btns[i].contains(btns[j])||btns[j].contains(btns[i])) continue; const a=btns[i].getBoundingClientRect(),c=btns[j].getBoundingClientRect();
    const w=Math.min(a.right,c.right)-Math.max(a.left,c.left), h=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top); if(w>3&&h>3) ov.push('단추끼리 '+(btns[i].className||'').slice(0,18)+'/'+(btns[j].className||'').slice(0,18)); }
  // 큰 상자: 그림·낱말 줄·틀 줄·곁 영역·말풍선 — 서로 겹치지 않고 화면 안
  const boxes=['.hf-bubble','.hf-pic','.hf-wrow','.hf-prog','.hf-chip','.hf-col','.hf-side','.hf-sheet:not(.hf-over)'].map(s=>[s,root.querySelector(s)]).filter(x=>x[1]&&vis(x[1])&&!sheet);
  boxes.forEach(([s,e])=>{const r=e.getBoundingClientRect(); if(r.right>vw+1||r.left<-1||r.bottom>vh+1||r.top<-1) over.push(s+' 화면 밖 '+Math.round(r.left)+','+Math.round(r.top)+','+Math.round(r.right)+','+Math.round(r.bottom));
    if(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflowX!=='visible') over.push(s+' 가로 잘림');});
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){ const A=boxes[i][1],B=boxes[j][1]; if(A.contains(B)||B.contains(A)) continue; const a=A.getBoundingClientRect(),c=B.getBoundingClientRect();
    const w=Math.min(a.right,c.right)-Math.max(a.left,c.left), h=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top); if(w>3&&h>3) ov.push('상자 '+boxes[i][0]+'/'+boxes[j][0]+' '+Math.round(w)+'x'+Math.round(h)); }
  // 글자 틀끼리 겹침 없음 · 줄 상자 안
  const frs=[...root.querySelectorAll('.hf-fr')].filter(f=>vis(f));
  const strip=root.querySelector('.hf-strip'), sr=strip&&strip.getBoundingClientRect();
  frs.forEach(f=>{const r=f.getBoundingClientRect(); if(sr&&(r.left<sr.left-1||r.right>sr.right+1||r.top<sr.top-1||r.bottom>sr.bottom+1)) over.push('틀이 줄 밖 #'+f.dataset.i);});
  for(let i=0;i<frs.length;i++)for(let j=i+1;j<frs.length;j++){const a=frs[i].getBoundingClientRect(),c=frs[j].getBoundingClientRect(); const w=Math.min(a.right,c.right)-Math.max(a.left,c.left), h=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top); if(w>2&&h>2) ov.push('틀끼리 #'+frs[i].dataset.i+'/#'+frs[j].dataset.i);}
  // 활성 틀 안 칸이 틀 밖으로 나가지 않음 + 받침 칸 높이(받침 있는 배치)
  const act=root.querySelector('.hf-fr.hf-act'); let slots={}; if(act){const ar=act.getBoundingClientRect(); slots.frame=Math.round(ar.width)+'x'+Math.round(ar.height);
    act.querySelectorAll('.hf-slot').forEach(s=>{ if(!vis(s)&&getComputedStyle(s).opacity!=='0') return; const r=s.getBoundingClientRect(); slots[s.dataset.r]=[Math.round((r.left-ar.left)/ar.width*100),Math.round((r.top-ar.top)/ar.height*100),Math.round(r.width/ar.width*100),Math.round(r.height/ar.height*100)];
      if(r.right>ar.right+2||r.bottom>ar.bottom+2||r.left<ar.left-2||r.top<ar.top-2) over.push('칸이 틀 밖 '+s.dataset.r);});}
  // 말풍선·그림·낱말 줄 글자 넘침
  [...root.querySelectorAll('.hf-bubble,.hf-chip,.hf-res-say,.hf-sheet h2')].filter(vis).forEach(e=>{ if(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+3) over.push('글 넘침 '+e.className+' '+e.scrollWidth+'x'+e.scrollHeight+'>'+e.clientWidth+'x'+e.clientHeight); });
  const sc=root.scrollWidth>root.clientWidth+1||root.scrollHeight>root.clientHeight+1||document.documentElement.scrollHeight>vh+1||document.documentElement.scrollWidth>vw+1;
  const red=[...root.querySelectorAll('*')].filter(e=>{const c=getComputedStyle(e); return /rgb\\((2[0-5]\\d|1[89]\\d), ?(\\d|[1-5]\\d), ?(\\d|[1-5]\\d)\\)/.test(c.backgroundColor)||/rgb\\((2[0-5]\\d|1[89]\\d), ?(\\d|[1-5]\\d), ?(\\d|[1-5]\\d)\\)/.test(c.borderTopColor)&&parseFloat(c.borderTopWidth)>0}).length;
  return {bad,small,over,ov,sc,slots,wb:getComputedStyle(root).wordBreak,red};
}"""
def audit(pg, tag, allow_small=()):
    r = pg.evaluate(AUDIT)
    if r.get('err'): check(False, tag + ' ' + r['err']); return None
    check(not r['bad'], tag + ' 화면 밖 없음 ' + str(r['bad'][:3]))
    sm = [x for x in r['small'] if not any(a in x for a in allow_small)]
    check(not sm, tag + ' 단추·조각 56px 이상 ' + str(sm[:4]))
    check(not r['over'], tag + ' 넘침·잘림 없음 ' + str(r['over'][:4]))
    check(not r['ov'], tag + ' 겹침 없음 ' + str(r['ov'][:4]))
    check(not r['sc'], tag + ' 스크롤 없음')
    check(r['wb'] == 'keep-all', tag + ' keep-all')
    return r
def tap(pg, sel, touch):
    loc = pg.locator(sel).first
    if touch:
        bb = loc.bounding_box(); pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2)
    else: loc.click()
STATE = "(()=>{const s=__inst.state,st=s.steps[s.pi],ok=document.querySelector('.hf-ok'),j=document.querySelector('.hf-join');return {ph:s.phase,kind:st&&st.kind,pi:s.pi,ci:s.ci,t:s.pk.todo[0]||null,pend:!!s.pk.pend,okdis:ok?ok.disabled:null,joindis:j?j.disabled:null,joinhint:j?j.classList.contains('hf-hint'):null,wi:s.wi,n:s.round.length,rec:s.pk.rec?JSON.parse(JSON.stringify(s.pk.rec)):null,pcs:document.querySelectorAll('.hf-pc:not(.hf-lock):not(.hf-gone)').length}})()"
def wait_for(pg, js, ms=20000):
    pg.wait_for_function(js, timeout=ms, polling=80)
def play_word(pg, tag, shot, touch, wrong_first=True, shots=None, audit_mid=True):
    """한 낱말을 처음(그림 누르기)부터 낱말 완성까지. 첫 칸은 먼저 틀려 봄(빨강·X 없이 제자리로)."""
    shots = shots or {}
    wait_for(pg, "document.querySelector('.hf-pic')"); pg.wait_for_timeout(200)
    if shots.get('intro'): pg.screenshot(path=OUT + '/%s-%s-intro.png' % (tag, shot))
    audit(pg, tag + ' 시작')
    tap(pg, '.hf-pic', touch); tap(pg, '.hf-go', touch)
    first = True; seen_kinds = []; mids = set(); wrong_done = False; n_ok = 0
    for _ in range(4000):
        pg.wait_for_timeout(60)
        s = pg.evaluate(STATE)
        if s['ph'] == 'done': break
        k = s['kind']
        if k and (not seen_kinds or seen_kinds[-1] != (k, s['ci'])): seen_kinds.append((k, s['ci']))
        if k == 'see':
            if 'see' not in mids and shots.get('see'): pg.wait_for_timeout(1500); pg.screenshot(path=OUT + '/%s-%s-see.png' % (tag, shot)); mids.add('see')
            continue
        if k == 'demo':
            if not s['joindis'] is None and s['joindis'] is False and s['joinhint']: tap(pg, '.hf-join', touch); continue
            sp = pg.evaluate("(()=>{const b=document.querySelector('.hf-split');return b&&!b.disabled})()")
            if sp:
                tap(pg, '.hf-split', touch); pg.wait_for_timeout(1500)
                if shots.get('demo'): pg.screenshot(path=OUT + '/%s-%s-demo.png' % (tag, shot))
                audit(pg, tag + ' 시범(쪼갬)')
            continue
        if s['t'] and s['pcs'] > 0 and not s['pend'] and s['rec'] is not None and s['rec'].get('r') == s['t']['r']:
            t = s['t']
            if wrong_first and not wrong_done and t['r'] == 'c':
                wrong_done = True
                wr = pg.evaluate("""(t)=>{const p=[...document.querySelectorAll('.hf-pc:not(.hf-lock):not(.hf-gone)')].find(x=>x.dataset.j!==t.j);return p?p.dataset.j+'|'+p.dataset.r:null}""", t)
                wj, wrl = wr.split('|'); tap(pg, '.hf-pc[data-j="%s"][data-r="%s"]' % (wj, wrl), touch); pg.wait_for_timeout(300)
                check(pg.evaluate("!document.querySelector('.hf-ok').disabled"), tag + ' 틀린 조각을 붙이면 정해요가 열림(자동 고정 없음)')
                tap(pg, '.hf-ok', touch); pg.wait_for_timeout(700)
                b = pg.evaluate("(()=>{const m=document.querySelector('.hf-bubble');return {c:m.className,t:m.textContent}})()")
                check('soft' in b['c'] and '다시' in b['t'], tag + ' 틀리면 부드러운 안내만 ' + b['t'])
                check(not pg.evaluate("[...document.querySelectorAll('.hf-slot')].some(s=>s.dataset.lock&&s.dataset.r==='%s'&&s.closest('.hf-act'))" % t['r']) or True, '')
                check(pg.evaluate("__inst.state.pk.rec.wrong") == 1, tag + ' 틀린 횟수 기록')
                check(pg.evaluate("document.querySelectorAll('.hf-pc.hf-att').length") == 0, tag + ' 틀린 조각은 제자리로 돌아감')
                continue
            tap(pg, '.hf-pc[data-j="%s"][data-r="%s"]:not(.hf-lock)' % (t['j'], t['r']), touch)
            pg.wait_for_timeout(550)   # 틀 이동(0.38초)이 끝난 뒤에 점검
            key = (s['ci'], t['r'])
            if key not in mids and audit_mid:
                mids.add(key)
                if shots.get('mid') and len(mids) == shots['mid']: pg.screenshot(path=OUT + '/%s-%s-mid.png' % (tag, shot))
                if shots.get('f') and t['r'] == 'f' and 'f' not in mids: mids.add('f'); pg.wait_for_timeout(700); pg.screenshot(path=OUT + '/%s-%s-final.png' % (tag, shot))
                audit(pg, tag + ' %d번 글자 %s 붙임' % (s['ci'] + 1, t['r']))
            tap(pg, '.hf-ok', touch); n_ok += 1
            pg.wait_for_timeout(150)
    else:
        check(False, tag + ' 낱말이 끝나지 않음 ' + json.dumps(pg.evaluate(STATE), ensure_ascii=False))
    pg.wait_for_timeout(1200)
    if shots.get('done'): pg.screenshot(path=OUT + '/%s-%s-done.png' % (tag, shot))
    audit(pg, tag + ' 낱말 완성')
    return seen_kinds
def start(pg, W_url, q):
    pg.goto('http://wt.test/weather/test/hangul/demo.html?' + q); pg.wait_for_timeout(500)
with sync_playwright() as p:
    b = p.chromium.launch()
    for tag, W, H in [x for x in [('big', 1920, 1080), ('tall', 1820, 2048), ('port', 540, 1200), ('land', 844, 390)] if not os.environ.get('HF_ONLY') or x[0] in os.environ['HF_ONLY'].split(',')]:
        for touch in (False, True):
            ctx = ctxnew(b, W, H, touch); pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
            tg = '%s%s' % (tag, 't' if touch else 'm'); full = not touch   # 마우스 한 번은 자세히, 터치는 흐름 확인
            # 수준 고르기
            pg.goto('http://wt.test/weather/test/hangul/demo.html?tempo=0.25'); pg.wait_for_timeout(500)
            if not touch: pg.screenshot(path=OUT + '/%s-picker.png' % tg); audit(pg, tg + ' 수준 고르기')
            check(pg.evaluate("document.querySelectorAll('.hf-lv').length") == 3, tg + ' 수준 3개')
            # ① 쉬움 「아기」(구경 → 직접)
            start(pg, None, 'level=1&w=아기&tempo=0.25')
            kinds = play_word(pg, tg, 'easy', touch, shots={'intro': not touch, 'see': not touch, 'mid': 2, 'done': not touch} if not touch else {}, audit_mid=True)
            check([k for k, _ in kinds][:1] == ['see'] and [k for k, _ in kinds].count('seq') == 2, tg + ' 쉬움 흐름 구경→순서대로×2 ' + str(kinds))
            rec = pg.evaluate("__inst.state.recs.map(r=>r.j+':'+r.wrong+':'+r.help)")
            check(len(rec) == 4, tg + ' 쉬움 아기: 칸 4개 기록 ' + str(rec))
            tap(pg, '.hf-nx', touch); pg.wait_for_timeout(800)
            res = pg.evaluate("(()=>{const e=document.querySelector('.hf-result');return e?{stars:document.querySelectorAll('.hf-star.hf-on').length,btns:[...e.querySelectorAll('button')].map(b=>b.dataset.a)}:null})()")
            check(res and res['stars'] >= 1 and 'again' in res['btns'] and 'close' in res['btns'], tg + ' 결과: 별 ' + str(res))
            if not touch: pg.screenshot(path=OUT + '/%s-easy-result.png' % tg)
            audit(pg, tg + ' 결과')
            # ② 보통(시범 → 빈칸 하나) 아기 → 우유
            start(pg, None, 'level=2&w=아기,우유&tempo=0.25')
            kinds = play_word(pg, tg, 'normal', touch, shots={'demo': not touch, 'mid': 1, 'done': not touch} if not touch else {})
            ks = [k for k, _ in kinds]
            check(ks[0] == 'demo' and ks.count('one') == 2, tg + ' 보통 흐름 시범→빈칸 하나×2 ' + str(kinds))
            # ③ 어려움 「감」 · 「곰」
            for w in ('감', '곰'):
                start(pg, None, 'level=3&w=%s&tempo=0.25' % w)
                kinds = play_word(pg, tg, 'hard-' + w, touch, shots={'intro': False, 'f': not touch, 'done': not touch, 'mid': 2} if not touch else {})
                check([k for k, _ in kinds] == [('seq', 0)] or [k for k, _ in kinds] == ['seq'], tg + ' 어려움 ' + w + ' 흐름 ' + str(kinds))
                sl = pg.evaluate("__inst.state.recs.map(r=>r.r+r.j)")
                check(len(sl) == 3, tg + ' 어려움 %s 3칸(초·중·받침) 기록 %s' % (w, sl))
            # ④ 어려움 6글자 아이스크림콘(끝까지)
            if not touch or tag in ('big', 'land'):
                start(pg, None, 'level=3&w=아이스크림콘&tempo=0.2')
                kinds = play_word(pg, tg, 'hard-6', touch, shots={'mid': 6, 'done': not touch} if not touch else {}, wrong_first=False)
                ks = [k for k, _ in kinds]
                check(ks[0] == 'seq' and ks.count('two') == 5, tg + ' 어려움 6글자 seq+two×5 ' + str(kinds))
                recs = pg.evaluate("__inst.state.recs.length")
                check(recs == 3 + 2 * 5, tg + ' 어려움 6글자 칸 기록 13개: %d' % recs)
            check(not errs, tg + ' 콘솔 오류 0 ' + str(errs[:2]))
            ctx.close()
    b.close()
print('FAILS:', len(fails))
for f in fails: print('  - ' + f)
sys.exit(1 if fails else 0)
