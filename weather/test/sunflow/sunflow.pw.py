# 「해 → 날씨 자세히 ↔ 활동」 한 틀 화면 점검(playwright): python3 weather/test/sunflow/sunflow.pw.py [출력폴더] [only=tag]
# index.html 에는 아직 sun-flow 줄이 없어도(총무가 넣기 전) 이 시험이 응답을 고쳐서 같은 줄을 끼워 줘요.
# 1820x2048 · 1280x720(전자칠판 비율) · 540x1200(폰 세로) · 844x390(폰 가로)에서: 해 → 날씨 자세히 → 칸/공부 카드 → 활동 → ◀ → 날씨 → ✕ 를 눌러 보며 스크린샷을 남기고
# 겹침·잘림·✕ 가림·단추 56px·뒤로가기 한 단계씩·classic 되돌리기를 확인해요.
import os, sys, mimetypes, re
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('only=') else '/tmp/sunflow'
ONLY = [a[5:] for a in sys.argv[1:] if a.startswith('only=')]
os.makedirs(OUT, exist_ok=True)
BASE = 'http://wt.test/weather/index.html'
def serve(route):
    u = route.request.url.split('?')[0].replace('http://wt.test', '')
    if u in ('/weather/', '/weather'): u = '/weather/index.html'
    fp = ROOT + u
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    body = open(fp, 'rb').read(); ct = mimetypes.guess_type(fp)[0] or 'application/octet-stream'
    if u.endswith('/weather/index.html'):
        t = body.decode('utf-8')
        if 'js/sun-flow.js' not in t:
            t = re.sub(r'(<script src="js/app\.js)', r'<script src="js/sun-flow.js"></script>\1', t, 1)
            t = re.sub(r'(<link rel="stylesheet" href="css/weather-tabs\.css[^>]*>)', r'\1<link rel="stylesheet" href="css/sun-flow.css">', t, 1)
        body = t.encode('utf-8')
    route.fulfill(status=200, body=body, content_type=ct)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def st(pg): return pg.evaluate("JMSunFlow.state()")
def wait(pg, ms=700): pg.wait_for_timeout(ms)
def geom(pg, sel):
    return pg.evaluate("(s)=>{var e=document.querySelector(s);if(!e)return null;var r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)]}", sel)
def bar_ok(pg, tag, name):
    r = pg.evaluate("""()=>{var b=document.getElementById('sfBar');if(!b||b.hidden)return null;var br=b.getBoundingClientRect(),out=[],small=[];
      b.querySelectorAll('button').forEach(function(x){var r=x.getBoundingClientRect();if(!r.width)return;var cs=getComputedStyle(x);if(cs.display==='none')return;
        if(r.right>br.right+1||r.left<br.left-1||r.bottom>br.bottom+1||r.top<br.top-1)out.push((x.getAttribute('aria-label')||x.className));
        if(Math.min(r.width,r.height)<55.5)small.push((x.getAttribute('aria-label')||x.className)+':'+Math.round(r.width)+'x'+Math.round(r.height));});
      var t=b.querySelector('.sf-title');return {out:out,small:small,vw:innerWidth,br:[br.left,br.right],tt:t&&t.scrollWidth>t.clientWidth+1}}""")
    check(r is not None, f'{tag}: {name}: 바 보임')
    if r:
        check(not r['out'], f'{tag}: {name}: 바 단추가 바 밖으로 안 나감 {r["out"]}')
        check(not r['small'], f'{tag}: {name}: 바 단추 56px 이상 {r["small"]}')
        check(r['br'][0] >= 0 and r['br'][1] <= r['vw'] + 1, f'{tag}: {name}: 바가 화면 안')
def region_same(pg, tag, name, sel):
    # 날씨 칸과 활동 칸이 같은 자리인가(화면 좌표)
    g = geom(pg, sel); w = pg.evaluate("window.__wbox")
    if g and w:
        d = max(abs(g[i] - w[i]) for i in range(4))
        check(d <= 3, f'{tag}: {name}: 날씨 칸과 같은 자리·크기(차이 {d}px) {g} vs {w}')
    else: check(False, f'{tag}: {name}: 칸 재기 {g} {w}')
with sync_playwright() as p:
    for tag, W, H in [('big', 1820, 2048), ('tv', 1280, 720), ('port', 540, 1200), ('land', 844, 390)]:
        if ONLY and tag not in ONLY: continue
        b = p.chromium.launch(); ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 900, service_workers='block')
        ctx.route('http://wt.test/**', serve); ctx.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(BASE + '?date=2026-12-06&time=08:04&sw=off&mockweather=1'); pg.wait_for_timeout(4200)
        check(pg.evaluate("typeof JMSunFlow==='object' && JMSunFlow.on()"), f'{tag}: 한 틀 켜짐')
        # 1) 해 → 날씨 자세히
        pg.evaluate("document.getElementById('skyObj').click()"); wait(pg, 1300)
        check(st(pg)['view'] == 'weather', f'{tag}: 해 → 날씨 자세히(틀 열림) {st(pg)}')
        check(pg.evaluate("document.documentElement.classList.contains('sf-on')"), f'{tag}: sf-on')
        bar_ok(pg, tag, '날씨')
        check(pg.evaluate("[].map.call(document.querySelectorAll('.wxt-tab'),function(e){return e.dataset.wxt}).join()") == 'now,hours,week,more,study', f'{tag}: 탭 5개(공부 포함)')
        check(pg.evaluate("getComputedStyle(document.querySelector('#modalBox .m-head')).display==='none'"), f'{tag}: 창 안 제목줄은 바로 합쳐짐(두 겹 아님)')
        check(pg.evaluate("getComputedStyle(document.querySelector('#modalBox .wx-golist')).display==='none'"), f'{tag}: 아래 따로 학습 단추 줄 없음')
        pg.evaluate("window.__wbox=(function(){var r=document.getElementById('modalBox').getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)]})()")
        # 칸 표시 (눌러요)
        marks = pg.evaluate("[].map.call(document.querySelectorAll('#modalBox [data-sf]'),function(e){return e.getAttribute('data-sf')+':'+(e.querySelector(':scope > .wxg-go')?1:0)}).join()")
        print('     눌러요 칸:', marks)
        check('thermo' in marks and 'dress' in marks, f'{tag}: 기온·옷차림 칸 눌림 표시')
        # 칸이 창 밖으로 안 나감
        r = pg.evaluate("""()=>{var m=document.getElementById('modalBox'),mr=m.getBoundingClientRect(),out=[];
          m.querySelectorAll('.wxg, .wxg *, .wxg-tiles > *, .outfit-row').forEach(function(e){var r=e.getBoundingClientRect();if(!r.width)return;if(r.right>mr.right+1||r.left<mr.left-1)out.push(e.className&&e.className.baseVal===undefined?e.className:e.tagName)});return {out:out.slice(0,5)}}""")
        check(not r['out'], f'{tag}: 날씨 칸이 창 밖으로 안 나감 {r["out"]}')
        pg.screenshot(path=f'{OUT}/{tag}_1weather.png')
        # 공부 탭
        pg.evaluate("document.querySelector('.wxt-tab[data-wxt=study]').click()"); wait(pg, 500)
        sc = pg.evaluate("[].map.call(document.querySelectorAll('.sf-card'),function(e){var r=e.getBoundingClientRect();return [e.dataset.sf,Math.round(r.width),Math.round(r.height)]})")
        print('     공부 카드:', sc)
        check(len(sc) >= 3 and all(c[1] >= 56 and c[2] >= 56 for c in sc), f'{tag}: 공부 카드 56px 이상')
        pg.screenshot(path=f'{OUT}/{tag}_2study.png')
        # 2) 공부 카드(온도계) → 활동
        pg.evaluate("document.querySelector('.sf-card[data-sf=thermo]').click()"); wait(pg, 1800)
        check(st(pg)['view'] == 'act' and st(pg)['act'] == 'thermo' and st(pg)['ret'] == 'study', f'{tag}: 공부 카드 → 온도계 {st(pg)}')
        check(pg.evaluate("!!document.querySelector('.jmth')") and pg.evaluate("document.getElementById('modal').hidden"), f'{tag}: 온도계 열림 · 날씨 창은 접힘')
        bar_ok(pg, tag, '온도계')
        region_same(pg, tag, '온도계', '.jmth')
        pg.screenshot(path=f'{OUT}/{tag}_3thermo.png')
        # 바 안 ✕ 가 가려지지 않았나(맨 위에 놓였나)
        x = pg.evaluate("(()=>{var b=document.querySelector('#sfBar .sf-x').getBoundingClientRect();var e=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return e&&e.closest('.sf-x')?1:0})()")
        check(x == 1, f'{tag}: ✕ 가려짐 없음(맨 위)')
        # 3) ◀(뒤로) 한 단계 → 날씨 자세히(공부 탭)
        pg.evaluate("document.querySelector('#sfBar .sf-back').click()"); wait(pg, 900)
        check(st(pg)['view'] == 'weather' and not pg.evaluate("!!document.querySelector('.jmth')"), f'{tag}: ◀ 한 번 → 날씨 자세히 {st(pg)}')
        check(pg.evaluate("document.querySelector('.wxt').getAttribute('data-tab')") == 'study', f'{tag}: 보던 「공부」 탭으로 돌아옴')
        # 4) 칸(기온) → 온도계 → ☼ → 날씨(지금)
        pg.evaluate("document.querySelector('.wxt-tab[data-wxt=now]').click()"); wait(pg, 300)
        pg.evaluate("document.querySelector('.wxg-hero').click()"); wait(pg, 1800)
        check(st(pg)['act'] == 'thermo' and st(pg)['from'] == 'cell', f'{tag}: 기온 칸 → 온도계 {st(pg)}')
        pg.evaluate("document.querySelector('#sfBar .sf-sun').click()"); wait(pg, 900)
        check(st(pg)['view'] == 'weather' and not pg.evaluate("!!document.querySelector('.jmth')"), f'{tag}: ☼ → 날씨 자세히 {st(pg)}')
        check(pg.evaluate("document.querySelector('.wxt').getAttribute('data-tab')") == 'now', f'{tag}: 「지금」 탭으로')
        # 5) 바람 칸 → 바람 활동
        if pg.evaluate("!!document.querySelector('[data-sf=wind]')"):
            pg.evaluate("document.querySelector('.wxg-t[data-sf=wind]').click()"); wait(pg, 1200)
            check(st(pg)['act'] == 'wind' and pg.evaluate("!!document.querySelector('.wa-root')"), f'{tag}: 바람 칸 → 바람 {st(pg)}')
            region_same(pg, tag, '바람', '.wa-root'); bar_ok(pg, tag, '바람')
            pg.screenshot(path=f'{OUT}/{tag}_4wind.png')
            # dock: 바람 → 미세먼지 고르기(활동 사이를 바로)
            if pg.evaluate("!!document.querySelector('.sf-dock .dock[data-sf-go=dust]') && getComputedStyle(document.querySelector('.sf-dock')).display!=='none'"):
                pg.evaluate("document.querySelector('.sf-dock .dock[data-sf-go=dust]').click()"); wait(pg, 1400)
                check(st(pg)['act'] == 'dust' and not pg.evaluate("!!document.querySelector('.wa-root')"), f'{tag}: 바 공부 단추: 바람 → 미세먼지 {st(pg)}')
                region_same(pg, tag, '미세먼지', '.da-pick, .lk-root')
                pg.screenshot(path=f'{OUT}/{tag}_5dust.png')
            # 뒤로가기 키(JMBack) = 한 단계씩
            pg.evaluate("JMBack.back()"); wait(pg, 900)
            check(st(pg)['view'] == 'weather', f'{tag}: 뒤로 가기 키 → 날씨 자세히 {st(pg)}')
        # 6) 날씨 칸(비) → 비 안내 → 옷 입기
        if pg.evaluate("!!document.querySelector('.wxg-t[data-sf=rain]')"):
            pg.evaluate("document.querySelector('.wxg-t[data-sf=rain]').click()"); wait(pg, 700)
            check(st(pg)['act'] == 'rain' and pg.evaluate("!!document.querySelector('.sf-rain')"), f'{tag}: 비 칸 → 비 안내 {st(pg)}')
            region_same(pg, tag, '비 안내', '.sf-rain'); pg.screenshot(path=f'{OUT}/{tag}_6rain.png')
            pg.evaluate("JMBack.back()"); wait(pg, 700)
            check(st(pg)['view'] == 'weather' and not pg.evaluate("!!document.querySelector('.sf-rain')"), f'{tag}: 비 안내에서 뒤로 → 날씨 {st(pg)}')
        # 7) 옷차림 칸 → 옷 입기
        if pg.evaluate("!!document.querySelector('.outfit-row[data-sf=dress]')"):
            pg.evaluate("document.querySelector('.outfit-row[data-sf=dress]').click()"); wait(pg, 2500)
            check(st(pg)['act'] == 'dress' and pg.evaluate("!!document.querySelector('.jmdu')"), f'{tag}: 옷차림 칸 → 옷 입기 {st(pg)}')
            region_same(pg, tag, '옷 입기', '.jmdu'); pg.screenshot(path=f'{OUT}/{tag}_7dress.png')
            pg.evaluate("document.querySelector('#sfBar .sf-x').click()"); wait(pg, 900)
            check(st(pg)['view'] == 'closed' and pg.evaluate("document.getElementById('modal').hidden && !document.querySelector('.jmdu')"), f'{tag}: ✕ 한 번 → 전체 닫힘 {st(pg)}')
        # 8) 날씨 고르기 / ✕ 전체 닫기 / 뒤로가기로 닫기
        pg.evaluate("document.getElementById('skyObj').click()"); wait(pg, 1000)
        pg.evaluate("document.querySelector('.wxt-tab[data-wxt=study]').click()"); wait(pg, 300)
        pg.evaluate("document.querySelector('.sf-card[data-sf=quiz]').click()"); wait(pg, 1800)
        check(st(pg)['act'] == 'quiz' and pg.evaluate("!!document.querySelector('.jmwq')"), f'{tag}: 날씨 고르기 {st(pg)}')
        region_same(pg, tag, '날씨 고르기', '.jmwq'); bar_ok(pg, tag, '날씨 고르기'); pg.screenshot(path=f'{OUT}/{tag}_8quiz.png')
        pg.evaluate("JMBack.back()"); wait(pg, 800)
        check(st(pg)['view'] == 'weather', f'{tag}: 뒤로 1 → 날씨')
        pg.evaluate("JMBack.back()"); wait(pg, 800)
        check(st(pg)['view'] == 'closed' and pg.evaluate("document.getElementById('modal').hidden"), f'{tag}: 뒤로 2 → 닫힘 {st(pg)}')
        check(pg.evaluate("document.getElementById('sfBar').hidden && !document.documentElement.classList.contains('sf-on')"), f'{tag}: 닫히면 바·표시 사라짐')
        # 9) 알약 온도계(직접) → 같은 틀 입힘 → ☼ → 날씨
        pg.evaluate("document.getElementById('skyTemp') && document.getElementById('skyTemp').click()"); wait(pg, 1800)
        if st(pg)['view'] == 'act':
            check(st(pg)['from'] == 'direct', f'{tag}: 알약 온도계도 같은 틀 {st(pg)}')
            pg.evaluate("document.querySelector('#sfBar .sf-sun').click()"); wait(pg, 900)
            check(st(pg)['view'] == 'weather', f'{tag}: 알약 온도계 → ☼ → 날씨 자세히')
            pg.evaluate("document.querySelector('#sfBar .sf-x').click()"); wait(pg, 600)
        check(st(pg)['view'] == 'closed', f'{tag}: 끝 상태 닫힘')
        check(not errs, f'{tag}: 오류 없음 {errs[:3]}')
        # 10) classic 되돌리기
        pg2 = ctx.new_page(); pg2.goto(BASE + '?date=2026-12-06&time=08:04&sw=off&mockweather=1&sunflow=classic'); pg2.wait_for_timeout(3800)
        pg2.evaluate("document.getElementById('skyObj').click()"); pg2.wait_for_timeout(1000)
        check(pg2.evaluate("!JMSunFlow.on() && !document.documentElement.classList.contains('sf-on') && document.getElementById('sfBar').hidden"), f'{tag}: classic: 틀 꺼짐')
        check(pg2.evaluate("[].map.call(document.querySelectorAll('.wxt-tab'),function(e){return e.dataset.wxt}).join()") == 'now,hours,week,more' and pg2.evaluate("!!document.querySelector('.wx-golist') && getComputedStyle(document.querySelector('.wx-golist')).display!=='none' && !!document.querySelector('#modalBox .m-head .m-x')"), f'{tag}: classic: 예전 모양(탭 4개·아래 학습 단추·창 안 ✕)')
        pg2.screenshot(path=f'{OUT}/{tag}_9classic.png'); pg2.close()
        b.close()
print('FAIL %d' % len(fails) if fails else 'ALL OK'); sys.exit(1 if fails else 0)
