# 쉬는 시간 배너 자리(playwright): python3 weather/test/break/recess-place.pw.py [출력폴더]
#  쉬는 시간(10:30)에 창을 하나씩 열어 배너가 창의 글·그림·단추를 가리지 않는지(빈자리로 옮기거나, 자리가 없으면 숨는지), 닫으면 위 가운데로 돌아오는지 봐요.
#  정문·배봉초 × 1920x1080 · 1820x2048 · 844x390 · 540x1200. 화면을 움직이지 않게(prefers-reduced-motion) 한 것도 한 번. 콘솔 오류 0. RC_ONLY=big,fold,land,port
import os, sys, mimetypes
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/recess-place'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..')); os.makedirs(OUT, exist_ok=True)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(route):
    fp = ROOT + route.request.url.split('?')[0].replace('http://wt.test', '')
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
SEED = """()=>{ localStorage.setItem('jm-weather.tt.class', JSON.stringify({course:'초등',grade:6,classNo:1}));
  localStorage.setItem('jm-weather.tt.week.초등-6-1.20261207', JSON.stringify({at:Date.now(), days:{'20261207':['국어','실과','수학','음악','의사소통']}})); }"""
WINS = [('날씨', "JMBoard.act.wx('detail')"), ('시간표', 'JMTT.openPopup()'), ('반 명패', 'JMClassPlate.open()')] + [(n, "document.querySelector('.bar-btn[data-id=%s]').click()" % i) for n, i in
        [('옷차림', 'btn_outfit'), ('미세먼지', 'btn_dust'), ('달력', 'btn_calendar'), ('하루 일과', 'btn_daily'), ('급식', 'btn_meal'), ('학습지', 'btn_worksheet'), ('에이랩', 'btn_gallery')]]
# 배너 아래에 있는 것(배너를 빼고 맨 위) 가운데 글·그림·단추. 글은 글자 상자가 배너와 겹치는 것만
HIT = r"""()=>{ const e=document.getElementById('recess'); if(!e||e.hidden) return {gone:1};
  const cs=getComputedStyle(e), r=e.getBoundingClientRect(), o={hid:cs.visibility==='hidden', mini:e.classList.contains('rc-mini'), box:[r.left,r.top,r.right,r.bottom].map(Math.round), cd:(e.querySelector('[data-cd]')||{}).textContent, hit:[]};
  if(o.hid||cs.display==='none'){ o.hid=true; return o; }
  const mid=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2); o.under=!e.contains(mid); const S='button,a,input,select,textarea,label,img,svg,canvas,video,iframe,[role=button],[role=tab],.wxg', seen=new Set();
  for(let x=r.left+2;x<r.right;x+=4) for(let y=r.top+2;y<r.bottom;y+=4){ const l=document.elementsFromPoint(x,y), t=l.find(q=>!e.contains(q)); if(!t||seen.has(t)) continue; seen.add(t);
    if(!l.some(q=>e.contains(q))||!e.contains(l[0])) continue;   // 둥근 모서리 바깥 · 배너보다 위에 있는 창(배너가 안 가려요)
    if(t.closest(S)) o.hit.push((t.closest(S).className||t.tagName).toString().slice(0,30));
    else for(const n of t.childNodes) if(n.nodeType===3&&n.nodeValue.trim()){ const g=document.createRange(); g.selectNodeContents(n); for(const q of g.getClientRects()) if(q.left<r.right&&q.right>r.left&&q.top<r.bottom&&q.bottom>r.top){ o.hit.push('글 '+n.nodeValue.trim().slice(0,12)); break; } } }
  return o; }"""
OPEN = "document.documentElement.classList.contains('bg-rest')||document.documentElement.classList.contains('sf-on')||!!(window.JMBoard&&JMBoard.modalName())"
VPS = [('big', 1920, 1080), ('fold', 1820, 2048), ('land', 844, 390), ('port', 540, 1200)]
only = os.environ.get('RC_ONLY'); seen = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for sch in ('', 'baebong'):
        for tag, W, H in [v for v in VPS if not only or v[0] in only.split(',')]:
            tg = (sch or 'jeongmun') + ' ' + tag
            c = b.new_context(viewport={'width': W, 'height': H}, has_touch=tag != 'big', is_mobile=tag != 'big', service_workers='block', reduced_motion='reduce' if tag == 'port' else 'no-preference')
            c.route('http://wt.test/**', serve); c.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
            pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto('http://wt.test/weather/index.html?mock=1&date=2026-12-07&time=10:30&recess=banner&nudge=0' + ('&school=' + sch if sch else '')); pg.evaluate(SEED); pg.reload(); pg.wait_for_timeout(4500)
            h0 = pg.evaluate(HIT); check(not h0.get('gone') and not h0['hid'] and h0['cd'], tg + ' 창이 없을 때 배너 보임 %s' % h0['box'])
            for n, js in WINS:
                try: pg.evaluate(js)
                except Exception: print('     건너뜀 %s %s(이 학교에 없음)' % (tg, n)); continue
                pg.wait_for_timeout(1900)
                if not pg.evaluate(OPEN): print('     건너뜀 %s %s(창이 안 열림)' % (tg, n)); continue
                h = pg.evaluate(HIT); how = '숨음' if h.get('hid') else '창 뒤' if h.get('under') else ('작게 ' if h.get('mini') else '') + str(h.get('box'))
                check(not h.get('gone') and (h['hid'] or not h['hit']), '%s 「%s」 창을 안 가림 — %s %s' % (tg, n, how, h.get('hit', [])[:4])); seen[(sch, tag, n)] = how
                pg.screenshot(path='%s/%s_%s_%s.png' % (OUT, sch or 'jm', tag, n))
                for _ in range(5):
                    if not pg.evaluate(OPEN): break
                    pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
                pg.wait_for_timeout(700); h2 = pg.evaluate(HIT)
                check(not pg.evaluate(OPEN) and not h2.get('gone') and not h2['hid'] and h2['box'] == h0['box'] and not h2['mini'], '%s 「%s」 닫으면 제자리로 %s' % (tg, n, h2.get('box')))
            shown = [n for n, _ in WINS if '[' in seen.get((sch, tag, n), '')]
            if tag == 'big': check(len(shown) == len([1 for k in seen if k[:2] == (sch, tag)]), tg + ' 전자칠판에서는 모든 창에서 배너가 계속 보임 %d곳' % len(shown))
            print('     %s 배너가 보인 창: %s' % (tg, ' '.join(shown))); check(not errs, tg + ' 코드 오류 0 ' + str(errs[:2])); c.close()
    b.close()
print('\n실패 %d개' % len(fails) if fails else '\n모두 통과'); sys.exit(1 if fails else 0)
