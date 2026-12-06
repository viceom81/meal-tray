# 글자 짝꿍 학습지 인쇄 점검(playwright): python3 weather/test/hangul-sheets/hangul-sheets.pw.py [출력폴더] [대표PDF경로]
# 급식 긴 낱말(2·6·9·12글자)·합성 글자(뷔페·꽃게탕·월요일·의사소통)로 9종 × 쉬움·보통·어려움 × A4 세로·가로·A3 를 그려
# 쪽 밖으로 넘침·잘림(.hs-main/.hs-body 넘침)·조각끼리 겹침·콘솔 오류 0 을 확인하고, PDF → PNG 를 남겨요.
import os, sys, mimetypes, subprocess, urllib.parse
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/hs-shots'
REP = sys.argv[2] if len(sys.argv) > 2 else None
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))   # meal-tray (급식 사진 ../../photos_food 포함)
os.makedirs(OUT, exist_ok=True)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(route):
    u = urllib.parse.unquote(route.request.url.split('?')[0].replace('http://hs.test', ''))
    fp = ROOT + u
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
WORDS = ['돼지고기김치볶음밥', '친환경현미밥', '닭갈비', '뷔페', '꽃게탕', '월요일', '의사소통', '아기', '친환경돼지고기김치볶음밥']
AUDIT = """()=>{
  const out={pages:0,over:[],clip:[],ov:[]};
  const pages=[...document.querySelectorAll('.hs-page')]; out.pages=pages.length;
  pages.forEach((pg,pi)=>{
    const R=pg.getBoundingClientRect(), tag=pg.dataset.sheet+'#'+(pi+1);
    pg.querySelectorAll('.hs-main,.hs-body').forEach(m=>{ if(m.scrollHeight>m.clientHeight+2||m.scrollWidth>m.clientWidth+2) out.clip.push(tag+' '+m.className+' '+m.scrollWidth+'x'+m.scrollHeight+'>'+m.clientWidth+'x'+m.clientHeight); });
    const body=pg.querySelector('.hs-body').getBoundingClientRect();
    pg.querySelectorAll('.hs-body svg, .hs-body .hs-pic, .hs-body .hs-chunk, .hs-body .hs-wtxt, .hs-body .hs-mname b').forEach(e=>{
      const r=e.getBoundingClientRect(); if(r.width<1) return;
      if(r.left<body.left-1||r.right>body.right+1||r.top<body.top-3||r.bottom>body.bottom+1) out.over.push(tag+' '+(e.getAttribute('class')||e.tagName)+' '+Math.round(r.right-body.right)+','+Math.round(r.bottom-body.bottom));
    });
    const els=[...pg.querySelectorAll('.hs-pieces > svg, .hs-frow > svg, .hs-chunk')];
    for(let i=0;i<els.length;i++)for(let j=i+1;j<els.length;j++){ if(els[i].contains(els[j])||els[j].contains(els[i])) continue;
      const a=els[i].getBoundingClientRect(),c=els[j].getBoundingClientRect(),w=Math.min(a.right,c.right)-Math.max(a.left,c.left),h=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top);
      if(w>1.5&&h>1.5) out.ov.push(tag+' '+(els[i].getAttribute('class')||'')+'/'+(els[j].getAttribute('class')||'')); }
  });
  return out;
}"""
def url(**kw):
    return 'http://hs.test/weather/worksheet/hangul-sheets.html?' + urllib.parse.urlencode(kw)
with sync_playwright() as p:
    b = p.chromium.launch()
    def page_for(W=1300, H=1000):
        c = b.new_context(viewport={'width': W, 'height': H}, service_workers='block')
        c.route('http://hs.test/**', serve); c.route(lambda u: not u.startswith('http://hs.test'), lambda r: r.abort())
        pg = c.new_page(); errs = []
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        return c, pg, errs
    combos = [(t, o, s) for t in ['easy', 'normal', 'hard'] for (o, s) in [('portrait', 'A4'), ('land', 'A4'), ('portrait', 'A3')]]
    for tier, orient, size in combos:
        c, pg, errs = page_for()
        pg.goto(url(words=','.join(WORDS), tier=tier, sheet='all', orient=orient, size=size, ansPage=1, guide=1))
        pg.wait_for_selector('body[data-ready="1"]', timeout=30000)
        a = pg.evaluate(AUDIT)
        name = f'{tier}-{orient}-{size}'
        check(a['pages'] >= 20, f'{name} 쪽 {a["pages"]}')
        check(not a['clip'], f'{name} 잘림 0 ' + '; '.join(a['clip'][:4]))
        check(not a['over'], f'{name} 넘침 0 ' + '; '.join(a['over'][:4]))
        check(not a['ov'], f'{name} 겹침 0 ' + '; '.join(a['ov'][:4]))
        check(not errs, f'{name} 콘솔 오류 0 ' + '; '.join(errs[:3]))
        pdf = os.path.join(OUT, name + '.pdf')
        pg.emulate_media(media='print')
        pg.pdf(path=pdf, prefer_css_page_size=True, print_background=True)
        c.close()
    # 정답 보기 · 흑백
    for tier in ['normal', 'hard']:
        c, pg, errs = page_for()
        pg.goto(url(words=','.join(WORDS), tier=tier, sheet='all', answer=1, color='bw'))
        pg.wait_for_selector('body[data-ready="1"]', timeout=30000)
        a = pg.evaluate(AUDIT)
        check(not a['clip'] and not a['over'] and not a['ov'] and not errs, f'{tier} 정답 쪽 잘림·넘침·겹침·오류 0 ' + '; '.join((a['clip'] + a['over'] + a['ov'] + errs)[:4]))
        c.close()
    # 출처 탭: 급식 캐시(jm-tray.cache)·시간표 캐시가 있으면 그것을 읽어요(새 외부 호출 없음)
    c, pg, errs = page_for()
    pg.goto('http://hs.test/weather/worksheet/blank-for-ls.html')  # 404 쪽에서 저장소 준비
    pg.evaluate("""()=>{const d=new Date(),p=n=>String(n).padStart(2,'0'),k=d.getFullYear()+p(d.getMonth()+1)+p(d.getDate());
      localStorage.setItem('jm-tray.cache',JSON.stringify({[k]:{ymd:k,rice:'친환경현미밥',soup:'꽃게탕(5.6.9)',small:['돼지고기김치볶음밥(1.5.9.10)','배추김치(완)9.']}}));
      localStorage.removeItem('jm-hangul-sheets.opts');}""")
    reqs = []
    pg.on('request', lambda r: reqs.append(r.url))
    pg.goto(url(src='meal', tier='normal', sheet='meal'))
    pg.wait_for_selector('body[data-ready="1"]', timeout=30000)
    words = pg.evaluate("()=>window.JMHangulSheetsPage.opts.words")
    check('친환경현미밥' in words and '꽃게탕' in words and '배추김치' in words, '오늘 급식 탭이 급식판 캐시를 읽어요: ' + ','.join(words))
    check(all(u.startswith('http://hs.test') for u in reqs), '바깥 호출 없음')
    pg.click('#srcs button[data-k="custom"]'); pg.fill('#wtext', '돼지고기김치볶음밥(1.5.9), 뷔페*, 꽃게탕 5.6'); pg.click('#waddBtn'); pg.wait_for_timeout(300)
    words = pg.evaluate("()=>window.JMHangulSheetsPage.opts.words")
    check(words[:3] == ['돼지고기김치볶음밥', '뷔페', '꽃게탕'], '직접 입력 정리: ' + ','.join(words))
    for k in ['weather', 'day', 'subject', 'school', 'season', 'basic', 'mealweek']:
        pg.click(f'#srcs button[data-k="{k}"]'); pg.wait_for_timeout(250)
        n = pg.evaluate("()=>document.querySelectorAll('#wgrid .wd').length")
        check(n >= 3, f'출처 {k} 낱말 {n}개')
    check(not errs, '출처 탭 콘솔 오류 0 ' + '; '.join(errs[:3]))
    pg.screenshot(path=os.path.join(OUT, 'ui-sources.png'))
    c.close()
    # 대표 PDF: 급식 메뉴 4개 · 보통 · A4 세로 (⑧ 오늘 급식 글자 판 · ② 글자 틀 판 · ③ 만들기 · ⑦ 평가지+정답지)
    if REP:
        c, pg, errs = page_for()
        menus = ['돼지고기김치볶음밥', '친환경현미밥', '꽃게탕', '닭갈비']
        pg.goto(url(words=','.join(menus), tier='normal', sheet='meal', ansPage=1))
        pg.wait_for_selector('body[data-ready="1"]', timeout=30000)
        pg.evaluate("""()=>{ const P=window.JMHangulSheetsPage; P.opts.sheet='all'; P.redraw(); }""")
        pg.evaluate("""()=>{ /* 대표 세트만: ⑧ ② ③ ⑦ */ const keep=['meal','frames','make','check']; document.querySelectorAll('.hs-page').forEach(p=>{ if(!keep.includes(p.dataset.sheet)) p.remove(); });
          const box=document.querySelector('.hs-sheets'); keep.forEach(k=>box.querySelectorAll('.hs-page[data-sheet="'+k+'"]').forEach(p=>box.appendChild(p))); }""")
        pg.wait_for_timeout(500)
        a = pg.evaluate(AUDIT)
        check(not a['clip'] and not a['over'] and not a['ov'] and not errs, f'대표 PDF {a["pages"]}쪽 잘림·넘침·겹침·오류 0 ' + '; '.join((a['clip'] + a['over'] + a['ov'] + errs)[:4]))
        pg.emulate_media(media='print')
        pg.pdf(path=REP, prefer_css_page_size=True, print_background=True)
        c.close()
    b.close()
# PDF → PNG(눈 확인용)
for f in sorted(os.listdir(OUT)):
    if f.endswith('.pdf'):
        subprocess.run(['pdftoppm', '-r', '40', '-png', os.path.join(OUT, f), os.path.join(OUT, f[:-4])], check=False)
if REP: subprocess.run(['pdftoppm', '-r', '60', '-png', REP, os.path.join(OUT, 'rep')], check=False)
print(('FAIL ' + str(len(fails))) if fails else '모두 통과')
sys.exit(1 if fails else 0)
