# 바람 공부 화면 점검(playwright): python3 weather/test/wind/wind.pw.py [출력폴더]
# 1820x2048 · 540x1200 · 844x390 에서 활동 화면(홈·공부·시험·결과)과 학습지를 열어 겹침·잘림·단추 56px·글자 줄바꿈(keep-all)을 확인하고 스크린샷을 남겨요.
import os, sys, mimetypes
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/wind-shots'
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
# 안쪽 요소가 화면 밖이거나 서로 덮이는지, 단추 크기, keep-all
JS = """(sel)=>{
  const root=document.querySelector(sel); if(!root) return {err:'no root'};
  const vw=innerWidth, vh=innerHeight, bad=[], small=[];
  const vis=e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&getComputedStyle(e).visibility!=='hidden'};
  (root.querySelector('.wa-pane:not([hidden])')||root).querySelectorAll('button').forEach(b=>{ if(!vis(b)||b.closest('[hidden]')) return; const r=b.getBoundingClientRect();
    if(r.right>vw+1||r.bottom>vh+1||r.left<-1||r.top<-1) bad.push('밖:'+(b.className||b.textContent).slice(0,30)+' '+Math.round(r.left)+','+Math.round(r.top)+','+Math.round(r.right)+','+Math.round(r.bottom));
    if(r.width<55.5||r.height<55.5) small.push((b.className||'')+' '+Math.round(r.width)+'x'+Math.round(r.height)); });
  // 글자 넘침: 단추·낱말·제목이 자기 상자보다 넓으면
  const over=[]; root.querySelectorAll('button,.wa-word,.wa-qtitle,.wa-w,.lk-w,.lk-stim,.wa-tell,.wa-ms').forEach(e=>{ if(!vis(e)||e.closest('[hidden]')) return; if(e.scrollWidth>e.clientWidth+2 && getComputedStyle(e).overflowX!=='visible') over.push((e.className||'')+' '+e.scrollWidth+'>'+e.clientWidth); });
  // 서로 겹침(단추끼리)
  const pane=root.querySelector('.wa-pane:not([hidden])'); const scope=pane||root; const bs=[...scope.querySelectorAll('button')].filter(b=>vis(b)&&!b.closest('[hidden]')); const ov=[];
  for(let i=0;i<bs.length;i++)for(let j=i+1;j<bs.length;j++){const a=bs[i].getBoundingClientRect(),c=bs[j].getBoundingClientRect(); if(bs[i].contains(bs[j])||bs[j].contains(bs[i])) continue;
    const w=Math.min(a.right,c.right)-Math.max(a.left,c.left), h=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top); if(w>4&&h>4) ov.push((bs[i].className||'').slice(0,20)+'/'+(bs[j].className||'').slice(0,20)); }
  const wb=getComputedStyle(root).wordBreak;
  const sc=root.scrollWidth>root.clientWidth+1||root.scrollHeight>root.clientHeight+1;
  return {bad,small,over,ov,wb,sc};
}"""
def audit(pg, sel, tag):
    r = pg.evaluate(JS, sel)
    if r.get('err'): check(False, tag + ' ' + r['err']); return
    check(not r['bad'], tag + ' 화면 밖 단추 없음 ' + str(r['bad'][:3]))
    check(not r['small'], tag + ' 단추 56px 이상 ' + str(r['small'][:4]))
    check(not r['over'], tag + ' 글자 넘침 없음 ' + str(r['over'][:3]))
    check(not r['ov'], tag + ' 단추 겹침 없음 ' + str(r['ov'][:3]))
    check(r['wb'] == 'keep-all', tag + ' word-break keep-all (' + r['wb'] + ')')
    check(not r['sc'], tag + ' 스크롤로 잘리지 않음')
with sync_playwright() as p:
    b = p.chromium.launch()
    for tag, W, H, touch in [('big', 1820, 2048, True), ('port', 540, 1200, True), ('land', 844, 390, True)]:
        ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=touch, is_mobile=touch, service_workers='block')
        ctx.route('http://wt.test/**', serve); ctx.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        U = 'http://wt.test/weather/test/wind/wind-demo.html'
        for wind in (0, 2, 4, 11):
            pg.goto(U + '?wind=%s' % wind); pg.wait_for_timeout(500)
            pg.screenshot(path='%s/%s_home_w%s.png' % (OUT, tag, wind))
            if wind in (2, 4): audit(pg, '.wa-root', '%s 홈 %sm/s' % (tag, wind))
        pg.goto(U + '?wind=4'); pg.wait_for_timeout(400)
        # 칩을 눌러 단계 바꾸기
        pg.click('.wa-chip[data-v="3"]'); pg.wait_for_timeout(300); pg.screenshot(path='%s/%s_home_chip3.png' % (OUT, tag)); audit(pg, '.wa-root', tag + ' 칩3')
        # 시험: 수준 고르기 → 쉬움/보통/어려움 첫 문제 · 정답 맞히고 끝까지
        pg.click('.wa-act.quiz'); pg.wait_for_timeout(300); pg.screenshot(path='%s/%s_quiz_pick.png' % (OUT, tag)); audit(pg, '.wa-root', tag + ' 수준고르기')
        for lv in ('easy', 'normal', 'hard'):
            pg.click('.wa-lv[data-v="%s"]' % lv); pg.wait_for_timeout(500)
            pg.screenshot(path='%s/%s_quiz_%s.png' % (OUT, tag, lv)); audit(pg, '.wa-root', '%s 시험 %s' % (tag, lv))
            n = pg.evaluate("document.querySelectorAll('.wa-card').length"); check(n == {'easy': 2, 'normal': 3, 'hard': 4}[lv], '%s %s 보기 %d장' % (tag, lv, n))
            for i in range(5):
                # 틀린 것 하나 눌러 보고(첫 문제만) 정답 누르기
                if i == 0:
                    pg.evaluate("(()=>{const q=document.querySelector('.wa-card'); window.__first=q.dataset.k})()")
                ans = pg.evaluate("(()=>{const z=window.__wa_ans; return null})()")
                # 정답은 페이지 쪽 논리로 찾기
                k = pg.evaluate("""()=>{const z=document.querySelector('.wa-root'); const inst=window.__inst; return inst&&inst.state.quiz?inst.state.quiz.qs[inst.state.quiz.i].answer:null}""")
                if k is None: break
                pg.click('.wa-card[data-k="%s"]' % k); pg.wait_for_timeout(1800)
            pg.screenshot(path='%s/%s_quiz_end_%s.png' % (OUT, tag, lv)); audit(pg, '.wa-root', '%s 시험 결과 %s' % (tag, lv))
            check(pg.evaluate("document.querySelectorAll('.wa-star.on').length") == 3, tag + ' 다 맞히면 별 3개')
            pg.click('.wa-big.alt[data-a="quizpick"]'); pg.wait_for_timeout(300)
        # 공부(단계 틀)
        pg.goto(U + '?wind=4&auto=1'); pg.wait_for_timeout(300)
        pg.click('.wa-act.study'); pg.wait_for_timeout(700)
        for lvn in range(1, 6):
            pg.screenshot(path='%s/%s_study_L%d.png' % (OUT, tag, lvn)); audit(pg, '.lk-root', '%s 공부 L%d' % (tag, lvn))
            nb = pg.query_selector('.lk-b.next')
            if lvn < 5: nb.click(); pg.wait_for_timeout(600)
        check(not errs, tag + ' 자바스크립트 오류 없음 ' + str(errs[:2]))
        ctx.close()
    # 움직임 끔(fx-lite): 정지 그림
    ctx = b.new_context(viewport={'width': 844, 'height': 390}); ctx.route('http://wt.test/**', serve); ctx.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
    pg = ctx.new_page(); pg.goto('http://wt.test/weather/test/wind/wind-demo.html?wind=6&lite=1'); pg.wait_for_timeout(400)
    run = pg.evaluate("[...document.querySelectorAll('.wa-root *')].some(e=>{const a=getComputedStyle(e).animationName; return a&&a!=='none'})")
    check(not run, 'fx-lite 에서 움직임 없음')
    ctx.close()
    ctx = b.new_context(viewport={'width': 844, 'height': 390}, reduced_motion='reduce'); ctx.route('http://wt.test/**', serve); ctx.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
    pg = ctx.new_page(); pg.goto('http://wt.test/weather/test/wind/wind-demo.html?wind=6'); pg.wait_for_timeout(400)
    check(pg.evaluate("document.querySelectorAll('.wa-anim').length")==0, 'prefers-reduced-motion 이면 wa-anim 이 안 붙어요')
    ctx.close()
    ctx = b.new_context(viewport={'width': 844, 'height': 390}); ctx.route('http://wt.test/**', serve); ctx.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
    pg = ctx.new_page(); pg.goto('http://wt.test/weather/test/wind/wind-demo.html?wind=6'); pg.wait_for_timeout(400)
    check(pg.evaluate("[...document.querySelectorAll('.wa-root *')].some(e=>{const a=getComputedStyle(e).animationName; return a&&a!=='none'&&a.indexOf('wa-')===0})"), '기본에서는 흔들려요')
    # 시험 보기 카드(mini 장면)가 실제로 움직이고, 정답 뒤 오답 카드도 멈추지 않아요
    pg.click('.wa-act.quiz'); pg.click('.wa-lv[data-v="hard"]'); pg.wait_for_timeout(300)
    SIG = "()=>[...document.querySelectorAll('.wa-opts [class^=wm-]')].map(e=>getComputedStyle(e).transform).join('|')"
    s1 = pg.evaluate(SIG); pg.wait_for_timeout(400); s2 = pg.evaluate(SIG)
    check(pg.evaluate("document.querySelectorAll('.wa-card .wa-mini').length") == 4 and s1 != s2, '시험 보기 4장이 mini 장면이고 시간이 지나면 모양이 달라져요')
    check(pg.evaluate("[...document.querySelectorAll('.wa-card .wa-mini')].every(s=>s.querySelectorAll('*').length<=40)"), '카드 mini 노드 40개 이하')
    k = pg.evaluate("()=>{const z=window.__inst.state.quiz;return z.qs[z.i].answer}"); pg.click('.wa-card[data-k="%s"]' % k); pg.wait_for_timeout(700)
    OFF = "()=>[...document.querySelectorAll('.wa-card.off [class^=wm-]')].map(e=>getComputedStyle(e).transform).join('|')"
    o1 = pg.evaluate(OFF); pg.wait_for_timeout(400); o2 = pg.evaluate(OFF)
    check(o1 != o2, '정답 뒤 오답 카드도 계속 움직여요')
    ctx.close()
    b.close()
print('\n실패 %d' % len(fails))
sys.exit(1 if fails else 0)
