# 바람 학습지 화면 점검(playwright): python3 weather/test/wind/sheets.pw.py [출력폴더]
# 9종 × (오늘 풍속 4m/s · 고른 단계 휙휙) × (세로·가로) × (적게·많이) 쪽이 A4 안에서 넘치지 않는지(칸 안 글·그림 잘림 없음), 정답 켜면 빨간 표시가 생기는지 봐요.
import os, sys, mimetypes
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/wind-sheet-shots'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..')); os.makedirs(OUT, exist_ok=True)
fails = []
def check(c, m):
    if not c: print('FAIL ' + m); fails.append(m)
def serve(route):
    u = route.request.url.split('?')[0].replace('http://wt.test', ''); fp = ROOT + u
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
JS = """()=>{const out=[];document.querySelectorAll('.wd-page').forEach((p,i)=>{
  if(p.scrollHeight>p.clientHeight+1||p.scrollWidth>p.clientWidth+1) out.push('쪽'+i+' 넘침 '+p.scrollWidth+'x'+p.scrollHeight+'>'+p.clientWidth+'x'+p.clientHeight);
  const pr=p.getBoundingClientRect();
  p.querySelectorAll('.wd-sec,.wd-card,.wd-zone,.wd-row,.wd-stage,.ws-cut').forEach(e=>{const r=e.getBoundingClientRect(); if(r.width<2||r.height<2) return;
    if(r.bottom>pr.bottom+1||r.right>pr.right+1||r.left<pr.left-1) out.push('쪽'+i+' 밖 '+e.className.slice(0,24));
    if(e.scrollHeight>e.clientHeight+2&&getComputedStyle(e).overflow!=='visible') out.push('쪽'+i+' 잘림 '+e.className.slice(0,24)); });
  p.querySelectorAll('.wd-sec').forEach(s=>{ if(s.scrollHeight>s.clientHeight+2) out.push('쪽'+i+' 칸 내용 넘침 '+s.querySelector('.t')?.textContent); });
 }); return out;}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1200, 'height': 900}); ctx.route('http://wt.test/**', serve); ctx.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    for wind in ('4', 'stage'):
        for orient in ('portrait', 'land'):
            for ch in ('few', 'many'):
                q = 'wind=4&sheet=all&orient=%s&choices=%s&guide=1' % (orient, ch) + ('' if wind == '4' else '&stage=3')
                pg.goto('http://wt.test/weather/worksheet/wind-sheets.html?' + q); pg.wait_for_selector('body[data-ready="1"]', timeout=8000)
                pg.add_style_tag(content='#sheet{zoom:1!important}')
                bad = pg.evaluate(JS); check(not bad, '%s %s %s: %s' % (wind, orient, ch, bad[:4]))
                pg.screenshot(path='%s/%s_%s_%s.png' % (OUT, wind, orient, ch), full_page=True)
                if ch == 'few':
                    pg.goto('http://wt.test/weather/worksheet/wind-sheets.html?' + q + '&answer=1'); pg.wait_for_selector('body[data-ready="1"]')
                    n = pg.evaluate("document.querySelectorAll('.wd-ring,.wd-num .ans,.wd-sent .ans').length"); check(n > 8, '정답 표시가 있어요 %d' % n)
    check(not errs, '오류 ' + str(errs[:2]))
    b.close()
print('실패 %d' % len(fails)); sys.exit(1 if fails else 0)
