# 「배봉 소식」 뉴스 전광판 점검(playwright): python3 weather/test/school/baebong-news.pw.py [출력폴더]
#  ① 배봉(?school=baebong): 입구 위 가로 LED 판(정문 띠와 같은 자리)(이름표 「배봉 소식」·달력 단추), 큰 글씨(≥28px), 판 자리 = 정문과 같은 126,680,1668×48, 왼쪽 벽은 비어 있음, 짧은 소식도 빈자리 없이 흐름
#  ② 소식: 나이스 학사일정(7021095) + 「일정 관리」에서 넣은 일정(이 기기·배봉 보관함)이 흐르는 줄에 나옴, 소식 없으면 날짜 + 달력 안내
#  ③ 누르면 달력 창이 열리고 학사일정·입력한 일정이 보임
#  ④ 쉬움(?nb=slide): 한 건씩 크게, 흐름 줄은 숨김 · 설정 메뉴에서 바꾸면 배봉 보관함에만 저장
#  ⑤ 배봉: 정문처럼 건물 위 교표 양옆 네온 간판 두 개(왼쪽 날짜, 오른쪽 시각·교시), LED 판 안에는 날짜·시계·교시 없음 — 가로·세로·폴드 모두
#  ⑥ 정문(?school 없음): 뉴스 모양 없음(띠 자리·글자 그대로) · 배봉 일정이 정문에 안 보임 · 콘솔 오류 0
import os, sys, mimetypes, json, re
from urllib.parse import urlparse, parse_qs, unquote
from playwright.sync_api import sync_playwright
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/nb_shots')
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
SCHED_BB = [('20261209', '겨울철 안전교육'), ('20261224', '겨울방학식'), ('20261225', '성탄절')]
def neis(route):
    u = urlparse(route.request.url); q = {k: v[0] for k, v in parse_qs(u.query).items()}
    ep = u.path.rsplit('/', 1)[-1]; code = q.get('SD_SCHUL_CODE', ''); bb = code == '7021095'
    def out(rows):
        if not rows: return route.fulfill(status=200, content_type='application/json', body=json.dumps({'RESULT': {'CODE': 'INFO-200', 'MESSAGE': '해당하는 데이터가 없습니다.'}}))
        route.fulfill(status=200, content_type='application/json', body=json.dumps({ep: [{'head': [{'list_total_count': len(rows)}, {'RESULT': {'CODE': 'INFO-000'}}]}, {'row': rows}]}, ensure_ascii=False))
    if ep == 'SchoolSchedule' and bb and not NO_SCHED['v']:
        f, t = q.get('AA_FROM_YMD', ''), q.get('AA_TO_YMD', '99999999')
        return out([{'AA_YMD': d, 'EVENT_NM': n, 'SBTR_DD_SC_NM': '해당없음', 'SCHUL_CRSE_SC_NM': '', 'ONE_GRADE_EVENT_YN': 'Y', 'TW_GRADE_EVENT_YN': 'Y', 'THREE_GRADE_EVENT_YN': 'Y', 'FR_GRADE_EVENT_YN': 'Y', 'FIV_GRADE_EVENT_YN': 'Y', 'SIX_GRADE_EVENT_YN': 'Y'} for d, n in SCHED_BB if f <= d <= t])
    out([])
NO_SCHED = {'v': False}
def serve(route):
    u = unquote(route.request.url.split('?')[0].replace('http://wt.test', '')); fp = ROOT + u
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    if NO_SCHED['v'] and '/data/schedule/' in u: route.fulfill(status=404, body='nf'); return   # 「소식 없음」: 미리 만든 학사일정 파일도 없는 것으로(화면은 이 파일을 나이스보다 먼저 봐요)
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
def gas(route): route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'rev': 'r1', 'c': {}, 'notes': [], 'msgs': [], 'registered': False}))
def ctxnew(b, W, H):
    c = b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 900, service_workers='block', locale='ko-KR')
    c.route('http://wt.test/**', serve)
    c.route(re.compile(r'^https://open\.neis\.go\.kr/'), neis)
    c.route(re.compile(r'^https://script\.google\.com/'), gas)
    c.route(lambda u: not u.startswith('http://wt.test') and 'open.neis.go.kr' not in u and 'script.google.com' not in u, lambda r: r.abort())
    return c
def real_errs(errs): return [e for e in errs if 'Failed to load resource' not in e and 'net::ERR' not in e]
Q = 'date=2026-12-08&time=12:00'
INFO = """()=>{ const led=document.getElementById('led'), r=led.getBoundingClientRect(), st=document.getElementById('stage'); const k=r.width/led.offsetWidth;
  const top=(r.top-(st?st.getBoundingClientRect().top:0))/k; const items=[...document.querySelectorAll('#ledTrack .led-item')].map(e=>e.textContent);
  return { cls: document.documentElement.className, tag: (led.querySelector('.led-tag')||{}).textContent, side: !!led.querySelector('.nb-side,.nb-clock,.nb-date,.nb-period'), left: led.offsetLeft, full: document.getElementById('ledTrack').scrollWidth/2 >= led.querySelector('.led-win').clientWidth, fit: led.scrollWidth <= led.clientWidth,
    fs: parseFloat(getComputedStyle(document.querySelector('#ledTrack .led-item')||led).fontSize), top: led.offsetTop, h: led.offsetHeight, w: led.offsetWidth, items, aria: led.getAttribute('aria-label'),
    slideShown: getComputedStyle(led.querySelector('.nb-slide')||led).display, trackShown: getComputedStyle(document.getElementById('ledTrack')).display, slide: (led.querySelector('.nb-slide-txt')||{}).textContent||'' } }"""
# 간판: 보임·교표 기준 좌우 대칭·같은 높이·명패/온도계와 안 겹침(그림 빛 번짐 여백 8% 는 빼고 봐요)·글자가 칸 안
NEON = """()=>{ const st=document.getElementById('stage').getBoundingClientRect(), k=document.getElementById('led').getBoundingClientRect().width/1668;
  const R=e=>{const r=e.getBoundingClientRect(); return {l:(r.left-st.left)/k,t:(r.top-st.top)/k,r:(r.right-st.left)/k,b:(r.bottom-st.top)/k}};
  const a=document.getElementById('neon'), b=document.getElementById('neon2'), sh=e=>getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().width>0;
  const A=R(a), B=R(b), P=R(document.getElementById('classPlate')), m=(B.r-B.l)*.08;
  const mid=(A.l+A.r+B.l+B.r)/4;
  return { ok: sh(a)&&sh(b)&&Math.abs(mid-1281)<2&&Math.abs(A.t-B.t)<1&&B.r-m<P.l&&B.l+m>1478&&A.r-m<1102, mid:Math.round(mid), l:a.textContent.trim(), r:b.textContent.trim(),
    fit:[...document.querySelectorAll('#neon .nz-t,#neon2 .nz-t')].every(e=>e.getBoundingClientRect().right<=e.closest('.neon').getBoundingClientRect().right) } }"""
with sync_playwright() as p:
    b = p.chromium.launch()
    # ── 배봉(1920x1080) ──
    ctx = ctxnew(b, 1920, 1080); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto('http://wt.test/weather/index.html?school=baebong&' + Q); pg.wait_for_timeout(4000)
    i = pg.evaluate(INFO)
    check('jm-newsboard' in i['cls'], '배봉: 뉴스 모양 표시(jm-newsboard)')
    check((i['tag'] or '').strip().replace('\n', ' ') == '배봉 소식', '배봉: 이름표 「배봉 소식」 = ' + repr(i['tag']))
    check(not i['side'], '배봉: LED 판에는 소식만(날짜·시계·교시 칸 없음)')
    check(i['fs'] >= 28, '배봉: 흐르는 글씨 크기 %spx ≥ 28' % i['fs'])
    check((i['left'], i['top'], i['w'], i['h']) == (126, 680, 1668, 48) and i['full'] and i['fit'], '배봉: 입구 위 가로 판 left=%s top=%s w=%s h=%s' % (i['left'], i['top'], i['w'], i['h']))
    check(any('겨울방학식' in t or '겨울철 안전교육' in t for t in i['items']), '배봉: 학사일정이 흐르는 줄에 ' + str(i['items'])[:120])
    check(not any('지진' in t or '타자왕' in t or '음악회' in t for t in i['items']), '배봉: 정문 행사 문구 없음')
    check('배봉 소식' in (i['aria'] or ''), '배봉: 접근성 이름 ' + (i['aria'] or '')[:30])
    nz = pg.evaluate(NEON); check(nz['ok'], '배봉: 네온 간판 2개가 교표(1281) 양옆 같은 거리·같은 높이, 다른 것과 안 겹침 ' + str(nz))
    check('12월 8일 화요일' in nz['l'] and '12:00' in nz['r'] and '4교시' in nz['r'] and nz['fit'], '배봉: 왼쪽 날짜, 오른쪽 시각·교시 ' + nz['l'] + ' / ' + nz['r'])
    ov = pg.evaluate("(()=>{const a=document.querySelector('.tt-nudge'); if(!a) return null; const r=a.getBoundingClientRect(); const o=document.querySelector('.cp-plate,#classPlate,.class-plate'); const s=document.getElementById('stage').getBoundingClientRect(); return {l:r.left-s.left,t:r.top-s.top,r:r.right-s.left,b:r.bottom-s.top,w:s.width}})()")
    check(ov is None or (ov['r'] <= ov['w'] + 1 and ov['l'] >= 0), '배봉: 시간표 권유 말풍선이 화면 안 ' + str(ov))
    pg.screenshot(path=OUT + '/bb_day_1920.png')
    # ② 일정 관리로 넣은 일정(이 기기)
    r = pg.evaluate("()=>JMSchoolEvents.mineSave({start:'20261208',name:'배봉 체육대회',time:'10:00',ahead:3}).then(r=>r.ok)"); check(r is True, '일정 관리 저장')
    pg.goto('http://wt.test/weather/index.html?school=baebong&' + Q); pg.wait_for_timeout(4000)   # 다시 열면 바로 줄에(떠 있는 동안엔 한 바퀴 돈 자리에서 바뀌는 기존 방식)
    i = pg.evaluate(INFO); check(any('배봉 체육대회' in t for t in i['items']), '배봉: 입력한 일정이 줄에 ' + str(i['items'])[:160])
    # ③ 달력
    pg.click('#led'); pg.wait_for_timeout(2500)
    mt = pg.evaluate("(()=>{const m=document.getElementById('modal'); return m&&!m.hidden?m.innerText:''})()")
    check('12월' in mt and ('겨울방학식' in mt or '겨울철 안전교육' in mt), '달력 창: 학사일정 보임')
    check('배봉 체육대회' in mt, '달력 창: 입력한 일정 보임')
    pg.screenshot(path=OUT + '/bb_calendar_1920.png')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    # ④ 쉬움(한 건씩) + 설정 메뉴
    pg.goto('http://wt.test/weather/index.html?school=baebong&nb=slide&' + Q); pg.wait_for_timeout(4500)
    i = pg.evaluate(INFO)
    check(i['slideShown'] != 'none' and i['trackShown'] == 'none' and len(i['slide']) > 3, '쉬움: 한 건씩 표시 ' + repr(i['slide']))
    fit = pg.evaluate("(()=>{const s=document.querySelector('.nb-slide'),x=document.querySelector('.nb-slide-txt'); return [x.scrollWidth<=x.clientWidth, parseFloat(getComputedStyle(x).fontSize)]})()"); check(fit[0] and fit[1] >= 20, '쉬움: 글이 판 안에 들어감(글자 %spx)' % fit[1])
    pg.screenshot(path=OUT + '/bb_slide_1920.png')
    first = i['slide']; pg.wait_for_timeout(7600); i2 = pg.evaluate(INFO); check(i2['slide'] != first and len(i2['slide']) > 3, '쉬움: 7초 뒤 다음 건 ' + repr(i2['slide']))
    pg.evaluate("document.getElementById('mascot') && 0")
    pg.evaluate("document.querySelector('.nb-b[data-nb=flow]') && document.querySelector('.nb-b[data-nb=flow]').click()"); pg.wait_for_timeout(500)
    i = pg.evaluate(INFO); check(i['trackShown'] != 'none' and i['slideShown'] == 'none', '보통으로 바꾸면 흐르는 줄')
    sv = pg.evaluate("localStorage.getItem('jm-weather.newsboard.mode')"); check(sv == 'flow', '모드는 배봉 보관함에 저장 ' + str(sv))
    ctx.close()
    # ── 소식 없음(학사일정 없음) ──
    NO_SCHED['v'] = True
    ctx = ctxnew(b, 1920, 1080); pg = ctx.new_page()
    pg.goto('http://wt.test/weather/index.html?school=baebong&' + Q); pg.wait_for_timeout(4000); i = pg.evaluate(INFO)
    check(len(i['items']) >= 2 and '오늘은 12월 8일 화요일' in i['items'][0] and '달력' in ' '.join(i['items']), '소식 없을 때: 날짜 + 달력 안내 ' + str(i['items'])[:120])
    check(i['full'], '소식 없을 때도 흐르는 줄에 빈자리 없음')
    pg.screenshot(path=OUT + '/bb_empty_1920.png'); ctx.close(); NO_SCHED['v'] = False
    # ── 밤·비, 폰, 폴드, 가로 폰 ──
    for tag, (W, H), q in [('night_rain_1920', (1920, 1080), 'state=rain&phase=night&time=21:00&date=2026-12-08'), ('day_rain_1920', (1920, 1080), 'state=rain&time=12:00&date=2026-12-08'),
                           ('night_clear_1920', (1920, 1080), 'state=clear&phase=night&time=21:00&date=2026-12-08'),
                           ('wide_2400', (2400, 1000), Q), ('wide_night_2400', (2400, 1000), 'state=clear&phase=night&time=21:00&date=2026-12-08'), ('tall_1024', (1024, 1366), Q), ('tall_night_1024', (1024, 1366), 'state=rain&phase=night&time=21:00&date=2026-12-08'), ('mobile_540', (540, 1200), Q), ('fold_1820', (1820, 2048), 'state=rain&phase=night&time=21:00&date=2026-12-08'), ('phone_land_844', (844, 390), Q)]:
        ctx = ctxnew(b, W, H); pg = ctx.new_page(); pg.goto('http://wt.test/weather/index.html?school=baebong&' + q); pg.wait_for_timeout(4000)
        pg.screenshot(path=OUT + '/bb_%s.png' % tag)
        nz = pg.evaluate(NEON); check(nz['ok'] and nz['fit'], tag + ': 네온 간판 2개 보임 ' + str(nz)); ctx.close()
    # ── 정문 ──
    ctx = ctxnew(b, 1920, 1080); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto('http://wt.test/weather/index.html?' + Q); pg.wait_for_timeout(4000); i = pg.evaluate(INFO)
    check('jm-newsboard' not in i['cls'] and not i['side'], '정문: 뉴스 모양 없음')
    nz = pg.evaluate("()=>['neon','neon2'].map(id=>{const e=document.getElementById(id); const r=e.getBoundingClientRect(); return getComputedStyle(e).display!=='none' && r.width>100})")
    check(all(nz), '정문: 네온 간판 2개 그대로 보임 ' + str(nz))
    check((i['tag'] or '').strip() == '정문 소식' and i['top'] == 680 and i['h'] == 48, '정문: 띠 그대로 %s top=%s h=%s' % (i['tag'], i['top'], i['h']))
    check(not any('배봉' in t for t in i['items']) and 'newsBoard' not in (pg.evaluate("JSON.stringify(JMSchool.profile)")), '정문: 배봉 소식 없음')
    pg.screenshot(path=OUT + '/jm_day_1920.png')
    check(not real_errs(errs), '정문: 콘솔 오류 0 ' + str(real_errs(errs))[:150]); ctx.close()
    b.close()
print('\nFAILED %d' % len(fails) if fails else '\nALL OK'); sys.exit(1 if fails else 0)
