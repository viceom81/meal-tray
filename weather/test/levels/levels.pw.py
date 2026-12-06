# 날씨 고르기·미세먼지 고르기 수준 화면 점검(playwright): python3 weather/test/levels/levels.pw.py [출력폴더]
# 1820x2048 · 540x1200 · 844x390 에서 수준 고르기 → 수준별 문제 화면을 열어 정답을 눌러 보고, 단추 56px·화면 밖·겹침·keep-all 을 확인하고 스크린샷을 남겨요.
import os, sys, mimetypes
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/levels-shots'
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
# sc: 화면 크기 기준 단추 실제(화면) 크기. 전자칠판 무대(1920x1080)는 축소되므로 wq- 는 무대 배율을 곱한 실제 크기로 봐요
JS = """(sel)=>{
  const root=document.querySelector(sel); if(!root) return {err:'no root '+sel};
  const vw=innerWidth, vh=innerHeight, bad=[], small=[], over=[];
  const vis=e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden]')};
  const bs=[...root.querySelectorAll('button')].filter(vis).filter(b=>{const p=b.closest('.wq-panel');return !p});
  const top=(e)=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,t=document.elementFromPoint(x,y);return t&&(e===t||e.contains(t))};
  bs.forEach(b=>{const r=b.getBoundingClientRect();
    if(r.right>vw+1||r.bottom>vh+1||r.left<-1||r.top<-1) bad.push('밖:'+(b.className||b.textContent).slice(0,30)+' '+[r.left,r.top,r.right,r.bottom].map(Math.round));
    if(r.width<55.5||r.height<55.5) small.push((b.className||'')+' '+Math.round(r.width)+'x'+Math.round(r.height));});
  root.querySelectorAll('button,.wq-w,.lk-w,.lk-stim,.da-ln,.da-ls,.wq-lvn,.wq-lvs').forEach(e=>{ if(!vis(e)) return; if(e.scrollWidth>e.clientWidth+2 && getComputedStyle(e).overflowX!=='visible') over.push((e.className||'')+' '+e.scrollWidth+'>'+e.clientWidth); });
  const ov=[]; for(let i=0;i<bs.length;i++)for(let j=i+1;j<bs.length;j++){const a=bs[i].getBoundingClientRect(),c=bs[j].getBoundingClientRect(); if(bs[i].contains(bs[j])||bs[j].contains(bs[i])) continue;
    const w=Math.min(a.right,c.right)-Math.max(a.left,c.left), h=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top); if(w>4&&h>4) ov.push((bs[i].className||'').slice(0,20)+'/'+(bs[j].className||'').slice(0,20)); }
  const wb=getComputedStyle(root).wordBreak, n=bs.length;
  return {bad,small,over,ov,wb,n};
}"""
def audit(pg, sel, tag, minpx=56):
    r = pg.evaluate(JS, sel)
    if r.get('err'): check(False, tag + ' ' + r['err']); return
    check(r['n'] > 0, tag + ' 단추 %d개' % r['n'])
    check(not r['bad'], tag + ' 화면 밖 단추 없음 ' + str(r['bad'][:3]))
    check(not r['small'], tag + ' 단추 %dpx 이상 ' % minpx + str(r['small'][:4]))
    check(not r['over'], tag + ' 글자 넘침 없음 ' + str(r['over'][:3]))
    check(not r['ov'], tag + ' 단추 겹침 없음 ' + str(r['ov'][:3]))
    check(r['wb'] == 'keep-all', tag + ' word-break keep-all (' + r['wb'] + ')')
U = 'http://wt.test/weather/test/levels/levels-demo.html'
with sync_playwright() as p:
    b = p.chromium.launch()
    for tag, W, H in [('big', 1820, 2048), ('port', 540, 1200), ('land', 844, 390)]:
        ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, service_workers='block')
        ctx.route('http://wt.test/**', serve); ctx.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        # ── 날씨 고르기: 수준 고르기 → 3수준
        pg.goto(U + '?act=wquiz&temp=7&state=rain&wind=5'); pg.wait_for_timeout(500)
        pg.screenshot(path='%s/%s_wq_pick.png' % (OUT, tag)); audit(pg, '.jmwq', tag + ' 날씨 수준고르기')
        check(pg.locator('.wq-lvl').count() == 3, tag + ' 수준 단추 3개')
        for lv, nn in ((1, 2), (2, 3), (3, 4)):
            pg.goto(U + '?act=wquiz&temp=7&state=rain&wind=5'); pg.wait_for_timeout(300)
            pg.click('.wq-lvl[data-v="%d"]' % lv); pg.wait_for_timeout(500)
            check(pg.locator('.wq-card').count() == nn, tag + ' 날씨고르기 수준%d 보기 %d장' % (lv, nn))
            pg.screenshot(path='%s/%s_wq_L%d_q1.png' % (OUT, tag, lv)); audit(pg, '.jmwq', '%s 날씨 수준%d' % (tag, lv))
            check(pg.evaluate("JSON.parse(localStorage.getItem('jm.level.wquiz')).level") == lv, tag + ' 기억 jm.level.wquiz=%d' % lv)
            if lv == 3:
                for qi in range(3):   # 날씨 → 기온 → 바람 정답 누르기
                    st = pg.evaluate("__i.state()"); ans = st['q']['ans']
                    pg.screenshot(path='%s/%s_wq_L3_q%d.png' % (OUT, tag, qi + 1)) if qi else None
                    pg.click('.wq-card[data-k="%s"]' % ans); pg.wait_for_timeout(1100)
                    if qi < 2: pg.click('.wq-big'); pg.wait_for_timeout(500)
        # 기억: 다시 열면 지난번(3) 표시
        pg.goto(U + '?act=wquiz'); pg.wait_for_timeout(400)
        check(pg.locator('.wq-lvl.last').get_attribute('data-v') == '3', tag + ' 날씨 지난번 수준 표시')
        # ── 미세먼지
        pg.goto(U + '?act=dust&dust=3'); pg.wait_for_timeout(500)
        pg.screenshot(path='%s/%s_da_pick.png' % (OUT, tag)); audit(pg, '.da-pick', tag + ' 미세먼지 수준고르기')
        check(pg.locator('.da-lv').count() == 3, tag + ' 미세먼지 수준 단추 3개')
        for lv, nn in ((1, 2), (2, 4), (3, 2)):
            pg.goto(U + '?act=dust&dust=3'); pg.wait_for_timeout(300)
            pg.click('.da-lv[data-v="%d"]' % lv); pg.wait_for_timeout(700)
            check(pg.locator('.lk-card').count() == nn, tag + ' 미세먼지 수준%d 보기 %d장' % (lv, nn))
            pg.screenshot(path='%s/%s_da_L%d_demo.png' % (OUT, tag, lv))
            check(pg.evaluate("JSON.parse(localStorage.getItem('jm.level.dustact')).level") == lv, tag + ' 기억 jm.level.dustact=%d' % lv)
            pg.wait_for_timeout(5300)   # 시범(≤5초) 끝 → 「이제 해 봐요」
            pg.click('.lk-big'); pg.wait_for_timeout(400)
            pg.screenshot(path='%s/%s_da_L%d_try.png' % (OUT, tag, lv)); audit(pg, '.lk-root', '%s 미세먼지 수준%d' % (tag, lv))
        pg.goto(U + '?act=dust'); pg.wait_for_timeout(400)
        check(pg.locator('.da-lv.last').get_attribute('data-v') == '3', tag + ' 미세먼지 지난번 수준 표시')
        check(not errs, tag + ' 자바스크립트 오류 없음 ' + str(errs[:2]))
        ctx.close()
    b.close()
print('\n실패 %d개' % len(fails)); sys.exit(1 if fails else 0)
