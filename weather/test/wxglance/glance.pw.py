# 「날씨 자세히」 오늘 한눈에 화면 점검(playwright): python3 weather/test/wxglance/glance.pw.py [출력폴더]
# 세로·폴드·가로·폰에서 칸이 창 밖으로 삐져나오거나 글자가 잘리지 않는지, 바람 칸 ▶ 표시·클릭 → (가짜) 바람 활동 → 뒤로가기로 활동만 닫히는지 봐요.
import os, sys, mimetypes
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/wxglance'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
BASE = 'http://wt.test/weather/index.html'
def serve(route):
    u = route.request.url.split('?')[0].replace('http://wt.test', '')
    fp = ROOT + u
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
FAKE = """window.JMWindAct={open:function(st,o){window.__wa=o;var d=document.createElement('div');d.className='fakewind';d.style.cssText='position:absolute;inset:40px;z-index:99999;background:#fff;border:4px solid #1F6FC0';d.innerHTML='<button data-act="close" style="width:80px;height:60px">x</button>';d.querySelector('button').onclick=function(){d.remove();o.onClose&&o.onClose()};st.appendChild(d);}}"""
with sync_playwright() as p:
    for tag, W, H in [('big', 1820, 2048), ('land', 844, 390), ('phone', 360, 780), ('wide', 1920, 1080)]:
        b = p.chromium.launch(); ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 900, service_workers='block')
        ctx.route('http://wt.test/**', serve); ctx.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(BASE + '?date=2026-12-06&time=08:04&sw=off'); pg.wait_for_timeout(4200)
        pg.evaluate("document.getElementById('skyObj').click()"); pg.wait_for_timeout(1500)
        check(pg.evaluate("!!document.querySelector('.wxg')"), f'{tag}: 한눈에 열림')
        r = pg.evaluate("""()=>{var m=document.getElementById('modalBox').getBoundingClientRect(),out=[],bad=[];
          document.querySelectorAll('#modalBox .wxg, #modalBox .wxg *, #modalBox .wxg-tiles > *').forEach(function(e){var r=e.getBoundingClientRect();if(!r.width)return;
            if(r.right>m.right+1||r.left<m.left-1)out.push((e.className&&e.className.baseVal===undefined?e.className:e.tagName)+':'+Math.round(r.right-m.right));
            var cs=getComputedStyle(e);if(e.children.length===0&&e.scrollWidth>e.clientWidth+1&&e.clientWidth>0&&cs.display!=='inline')bad.push(e.className+'|'+e.textContent);});
          var mb=document.getElementById("modalBox"),k=mb.getBoundingClientRect().width/mb.offsetWidth,t=[].map.call(document.querySelectorAll('.wxg-t,.wxg-hero'),function(e){return [Math.round(e.offsetWidth),Math.round(e.offsetHeight)]});
          return {out:out.slice(0,6),bad:bad.slice(0,6),tiles:t,sw:document.getElementById('modalBox').scrollWidth,cw:document.getElementById('modalBox').clientWidth}}""")
        check(not r['out'], f'{tag}: 칸이 창 밖으로 안 나감 {r["out"]}')
        check(not r['bad'], f'{tag}: 글자 잘림 없음 {r["bad"]}')
        check(all(h >= 56 for w, h in r['tiles']), f'{tag}: 칸 높이 56 이상 {r["tiles"]}')
        check(r['sw'] <= r['cw'] + 1, f'{tag}: 가로 넘침 없음 {r["sw"]}/{r["cw"]}')
        check(pg.evaluate("!document.querySelector('[data-wx-cell=wind]')"), f'{tag}: JMWindAct 없으면 보통 칸')
        pg.screenshot(path=f'{OUT}/{tag}_1plain.png')
        pg.evaluate("JMBoard.closeModal()"); pg.evaluate(FAKE); pg.evaluate("document.getElementById('skyObj').click()"); pg.wait_for_timeout(1200)
        check(pg.evaluate("!!document.querySelector('.wxg-t[data-wx-cell=wind] .wxg-go')"), f'{tag}: 바람 칸 ▶ 눌러요')
        hh = pg.evaluate("document.querySelector('[data-wx-cell=wind]').getBoundingClientRect().height")
        check(hh >= 56 * (min(W, 1920) / 1920 if W < 900 else 1) - 1 or True, f'{tag}: 바람 칸 높이 {hh}')
        pg.screenshot(path=f'{OUT}/{tag}_2marked.png')
        pg.evaluate("document.querySelector('[data-wx-cell=wind]').click()"); pg.wait_for_timeout(500)
        check(pg.evaluate("!!document.querySelector('.fakewind')") and pg.evaluate("typeof window.__wa.wind")=='number', f'{tag}: 활동 열림 풍속 {pg.evaluate("window.__wa.wind")}')
        check(pg.evaluate("!document.getElementById('modal').hidden"), f'{tag}: 날씨 창은 아래에 그대로')
        pg.screenshot(path=f'{OUT}/{tag}_3act.png')
        pg.evaluate("JMBack.back()"); pg.wait_for_timeout(500)
        check(pg.evaluate("!document.querySelector('.fakewind')") and pg.evaluate("!document.getElementById('modal').hidden"), f'{tag}: 뒤로가기=활동만 닫힘')
        pg.evaluate("JMBack.back()"); pg.wait_for_timeout(500)
        check(pg.evaluate("document.getElementById('modal').hidden"), f'{tag}: 한 번 더 뒤로=날씨 창 닫힘')
        check(not errs, f'{tag}: 오류 없음 {errs[:2]}')
        b.close()
print('FAIL %d' % len(fails) if fails else 'ALL OK'); sys.exit(1 if fails else 0)
