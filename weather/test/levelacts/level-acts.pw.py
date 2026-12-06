# 달력·시간표 수준 활동 화면 점검(playwright): python3 weather/test/levelacts/level-acts.pw.py [출력폴더]
# 1820x2048 · 540x1200 · 844x390 에서 달력 활동·시간표 활동의 쉬움/보통/어려움 문항을 열어 겹침·잘림·단추 56px·keep-all 을 확인하고 스크린샷을 남겨요.
import os, sys, mimetypes, json
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/levelacts-shots'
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
JS = """()=>{
  const root=document.querySelector('.lk-root'); if(!root) return {err:'no root'};
  const vw=innerWidth, vh=innerHeight, bad=[], small=[], over=[], ov=[];
  const vis=e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden]')};
  const scope=[...root.querySelectorAll('.lk-sheet:not([hidden])')].pop()||root;
  const bs=[...scope.querySelectorAll('button')].filter(vis);
  bs.forEach(b=>{ const r=b.getBoundingClientRect();
    if(r.right>vw+1||r.bottom>vh+1||r.left<-1||r.top<-1) bad.push('밖:'+(b.className||b.textContent).slice(0,30)+' '+Math.round(r.left)+','+Math.round(r.top)+','+Math.round(r.right)+','+Math.round(r.bottom));
    if((r.width<55.5||r.height<55.5)&&!b.classList.contains('lk-gear')) small.push((b.className||'')+' '+Math.round(r.width)+'x'+Math.round(r.height)); });
  scope.querySelectorAll('button,.lk-w,.lk-stim,.lka-chip,.lka-ev,.lka-mini,.lka-no').forEach(e=>{ if(!vis(e)) return; if(e.scrollWidth>e.clientWidth+2 && getComputedStyle(e).overflowX!=='visible') over.push((e.className||'')+' '+e.scrollWidth+'>'+e.clientWidth); });
  for(let i=0;i<bs.length;i++)for(let j=i+1;j<bs.length;j++){const a=bs[i].getBoundingClientRect(),c=bs[j].getBoundingClientRect(); if(bs[i].contains(bs[j])||bs[j].contains(bs[i])) continue;
    const w=Math.min(a.right,c.right)-Math.max(a.left,c.left), h=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top); if(w>4&&h>4) ov.push((bs[i].className||'').slice(0,20)+'/'+(bs[j].className||'').slice(0,20)); }
  // 보기 카드 안쪽이 카드 밖으로 넘치는지, 가운데 그림 칸이 잘리는지
  const clip=[]; root.querySelectorAll('.lk-card').forEach(c=>{ if(!vis(c)) return; const r=c.getBoundingClientRect(); c.querySelectorAll('*').forEach(x=>{ const q=x.getBoundingClientRect(); if(q.width>1&&(q.bottom>r.bottom+2||q.right>r.right+2||q.left<r.left-2||q.top<r.top-2)) clip.push((x.className&&x.className.baseVal!==undefined?x.className.baseVal:x.className||x.tagName)+''); }); });
  const st=root.querySelector('.lk-stage'), sr=st.getBoundingClientRect(), sclip=[]; st.querySelectorAll('.lka-stage *').forEach(x=>{ if(!vis(x)) return; const q=x.getBoundingClientRect(); if(q.width>1&&(q.bottom>sr.bottom+2||q.top<sr.top-2||q.right>sr.right+2||q.left<sr.left-2)) sclip.push((x.className&&x.className.baseVal!==undefined?'svg':x.className||x.tagName)+''); });
  const cards=[...root.querySelectorAll('.lk-card')].filter(vis);
  const wb=getComputedStyle(root).wordBreak, sc=root.scrollWidth>root.clientWidth+1||root.scrollHeight>root.clientHeight+1;
  return {bad,small,over,ov,clip,sclip,wb,sc,ncards:cards.length};
}"""
def audit(pg, tag, want=None):
    r = pg.evaluate(JS)
    if r.get('err'): check(False, tag + ' ' + r['err']); return None
    check(not r['bad'], tag + ' 화면 밖 단추 없음 ' + str(r['bad'][:3]))
    check(not r['small'], tag + ' 단추 56px 이상 ' + str(r['small'][:4]))
    check(not r['over'], tag + ' 글자 넘침 없음 ' + str(r['over'][:3]))
    check(not r['ov'], tag + ' 단추 겹침 없음 ' + str(r['ov'][:3]))
    check(not r['clip'], tag + ' 카드 안쪽 잘림 없음 ' + str(r['clip'][:3]))
    check(not r['sclip'], tag + ' 그림 칸 잘림 없음 ' + str(r['sclip'][:3]))
    check(r['wb'] == 'keep-all', tag + ' word-break keep-all (' + r['wb'] + ')')
    check(not r['sc'], tag + ' 스크롤로 잘리지 않음')
    if want is not None: check(r['ncards'] == want, tag + ' 보기 %d장 (%d)' % (want, r['ncards']))
    return r
with sync_playwright() as p:
    b = p.chromium.launch()
    for tag, W, H in [v for v in [('big', 1820, 2048), ('port', 540, 1200), ('land', 844, 390)] if len(sys.argv) < 3 or v[0] in sys.argv[2].split(',')]:
        ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, service_workers='block')
        ctx.route('http://wt.test/**', serve); ctx.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        U = 'http://wt.test/weather/test/levelacts/level-acts-demo.html'
        # ── 처음 열기: 저장된 수준이 없으면 큰 그림 단추 수준 고르기 창이 먼저 ──
        for who in ('cal', 'tt'):
            pg.goto(U + '?fresh=1&auto=' + who); pg.wait_for_timeout(900)
            check(pg.evaluate("!document.querySelector('.lk-picker').hidden"), '%s %s 처음 열면 수준 고르기 창' % (tag, who))
            pg.screenshot(path='%s/%s_%s_picker.png' % (OUT, tag, who)); audit(pg, '%s %s 수준창' % (tag, who))
            n3 = pg.evaluate("document.querySelectorAll('.lk-picker .lk-lv').length"); check(n3 == 3, '%s %s 수준 3개' % (tag, who))
            pg.click('.lk-picker .lk-lv[data-v="2"]'); pg.wait_for_timeout(500)
            # 고른 수준은 저장 단계(home)가 아니라 이번 화면만 — 선생님 설정에서만 저장. 그래서 저장 키는 아직 비어 있어요
        for who, ctor in (('cal', 'openCal'), ('tt', 'openTT')):
            for lv in (1, 2, 3):
                pg.goto(U + '?date=2026-12-03&time=10:30'); pg.wait_for_timeout(300)
                pg.evaluate("localStorage.setItem('jm.level.%s', JSON.stringify({level:%d}))" % ('calact' if who == 'cal' else 'ttact', lv))
                pg.evaluate("window.__who='%s'" % who)
                pg.evaluate("(%s)()" % ('()=>{window.__inst=openCal()}' if who == 'cal' else '()=>{openTT().then(i=>window.__inst=i)}')); pg.wait_for_timeout(900)
                want = {1: 2, 2: 3, 3: 3}[lv]
                # 시범 → 이제 해 봐요
                pg.screenshot(path='%s/%s_%s_L%d_demo.png' % (OUT, tag, who, lv))
                if pg.evaluate("!document.querySelector('.lk-go').hidden") is False: pg.wait_for_timeout(5200)
                pg.click('.lk-go .lk-big'); pg.wait_for_timeout(500)
                check(pg.evaluate("localStorage.getItem('jm.level.%s')" % ('calact' if who == 'cal' else 'ttact')) is not None, '%s %s L%d 저장 키 있음' % (tag, who, lv))
                for qn in range(3 if who == 'cal' else 4):
                    pg.screenshot(path='%s/%s_%s_L%d_q%d.png' % (OUT, tag, who, lv, qn))
                    audit(pg, '%s %s 수준%d 문제%d' % (tag, who, lv, qn + 1), want)
                    ans = pg.evaluate("window.__who==='cal' ? JMCalLevel._state().q.answer : window.__tts().q.answer")
                    # 틀린 것 먼저 하나
                    wrong = pg.evaluate("[...document.querySelectorAll('.lk-card')].map(c=>c.dataset.k).find(k=>k!==%s)" % json.dumps(ans))
                    pg.click('.lk-card[data-k="%s"]' % wrong); pg.wait_for_timeout(250)
                    if qn == 0: pg.screenshot(path='%s/%s_%s_L%d_wrong.png' % (OUT, tag, who, lv)); audit(pg, '%s %s 수준%d 오답 뒤' % (tag, who, lv), want)
                    pg.click('.lk-card[data-k="%s"]' % ans); pg.wait_for_timeout(1100)
                    check(pg.evaluate("!!document.querySelector('.lk-card.right')"), '%s %s L%d 정답 표시' % (tag, who, lv))
                    pg.click('.lk-go .lk-big'); pg.wait_for_timeout(450)
        check(not errs, tag + ' 자바스크립트 오류 없음 ' + str(errs[:3]))
        ctx.close()
    b.close()
print('\n실패 %d' % len(fails))
sys.exit(1 if fails else 0)
