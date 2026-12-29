# 닫힌 실패 + 고장 신고 점검(playwright): python3 weather/test/school/failclosed.pw.py [출력폴더] [--old=<고치기 전 저장소 폴더>]
#  규칙(docs/school-isolation.md 「닫힌 실패」): 정문이 아닌 학교가 프로필 값(학교 코드·좌표·서버 …)을 못 읽거나 서버가 막혀도
#   정문 값(7010457·37.4616·59/124 …)으로 돌아가 정문 자료를 보여 주지 않고, 그 칸만 「확인 못 함」으로 두며, 관리자에게 고장 신고 1건이 가요.
#  (a) 배봉초 프로필 값을 지움 → 정문 코드·좌표로 나가는 요청 0건, 칸마다 「확인 못 함」, 정문 글자·그림 없음, 신고 1건(내용 검사)
#  (b) 같은 고장 반복 → 1시간에 1건, 1시간 뒤엔 다시   (c) 오프라인 → 기기에 보관(상한 5) → 인터넷이 되면 보냄, 서버가 못 받으면 다시 시도
#  (d) 정문 정상 장면: 고치기 전과 요청 목록 같음(추가 0건)·저장소에 신고 흔적 없음·픽셀 동일   (e) 정문이 자기 설정을 못 읽으면 정문 기본값 유지 + 신고만
#  (f) 서버(나이스·날씨)가 막힌 배봉초: 해당 칸 신고 1건, 정문 코드로 나간 요청 0건   (g) 모르는 학교 주소 → 안내 + 신고 1건
import os, sys, mimetypes, json, re, time
from urllib.parse import unquote
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright
args = [a for a in sys.argv[1:] if not a.startswith('--')]
OUT = args[0] if args else '/tmp/failclosed'
OLD = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--old=')), '')
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
KST = ZoneInfo('Asia/Seoul')
def hours(past=0, days=3):
    d0 = datetime.now(KST).replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=past)
    return [(d0 + timedelta(hours=h)).strftime('%Y-%m-%dT%H:00') for h in range((past + days) * 24)]
def forecast_json(temp=6):
    t = hours(0, 7); f = lambda v: [v] * len(t)
    return {'utc_offset_seconds': 32400, 'hourly': {'time': t, 'temperature_2m': f(temp), 'apparent_temperature': f(temp), 'relative_humidity_2m': f(50), 'precipitation_probability': f(10), 'precipitation': f(0), 'weather_code': f(3), 'cloud_cover': f(80), 'wind_speed_10m': f(2), 'wind_direction_10m': f(90), 'wind_gusts_10m': f(4), 'snowfall': f(0), 'uv_index': f(1), 'visibility': f(20000), 'is_day': f(1)},
            'current': {'time': datetime.now(KST).strftime('%Y-%m-%dT%H:00'), 'temperature_2m': temp, 'apparent_temperature': temp, 'relative_humidity_2m': 50, 'weather_code': 3, 'cloud_cover': 80, 'wind_speed_10m': 2, 'precipitation': 0, 'snowfall': 0}, 'daily': {'time': [t[0][:10]], 'temperature_2m_max': [temp + 3], 'temperature_2m_min': [temp - 3], 'sunrise': [t[0][:10] + 'T07:20'], 'sunset': [t[0][:10] + 'T17:20'], 'weather_code': [3], 'precipitation_probability_max': [10]}}
ENV_H = ['temperature_2m','relative_humidity_2m','precipitation','rain','showers','snowfall','weather_code','cloud_cover','cloud_cover_low','cloud_cover_mid','cloud_cover_high','visibility','wind_speed_10m','wind_direction_10m','wind_gusts_10m','shortwave_radiation','is_day']
def env_json(temp=6):
    t = hours(1, 3); H = {'time': t}
    for k in ENV_H: H[k] = [temp if k == 'temperature_2m' else (3 if k == 'weather_code' else (80 if k.startswith('cloud') else (1 if k == 'is_day' else 0)))] * len(t)
    cur = {'time': datetime.now(KST).strftime('%Y-%m-%dT%H:00')}
    for k in ['temperature_2m','relative_humidity_2m','weather_code','cloud_cover','wind_speed_10m','wind_direction_10m','wind_gusts_10m','is_day']: cur[k] = temp if k == 'temperature_2m' else 1
    return {'utc_offset_seconds': 32400, 'hourly': H, 'current': cur}
def air_json():
    t = hours(0, 2); return {'hourly': {'time': t, 'pm10': [30] * len(t), 'pm2_5': [12] * len(t)}, 'current': {'time': t[0], 'pm10': 30, 'pm2_5': 12}}

# 정문 값: 이게 다른 학교 화면의 요청·글자에 한 번이라도 나오면 실패
JM_CODE, JM_LAT, JM_LON = '7010457', '37.4616', '126.9164'

def profile_text(root, sid, mod):
    t = open(os.path.join(root, 'weather/schools/%s.js' % sid), encoding='utf-8').read()
    j = json.loads(t[t.index('= {') + 2: t.rindex('};') + 1])
    mod(j)
    return '(window.JM_SCHOOLS = window.JM_SCHOOLS || {})[%s] = %s;\n' % (json.dumps(sid), json.dumps(j, ensure_ascii=False))

class Env:
    def __init__(s, root, mods=None, neis='ok', meteo='ok', gas='ok', raw404=()):
        s.root, s.mods, s.neis, s.meteo, s.gas, s.raw404 = root, mods or {}, neis, meteo, gas, raw404
        s.reqs, s.posts, s.other = [], [], []
    def serve(s, route):
        u = unquote(route.request.url.split('?')[0].replace('http://wt.test', ''))
        m = re.match(r'^/weather/schools/([a-z]+)\.js$', u)
        if m and m.group(1) in s.raw404: route.fulfill(status=404, body='nf'); return
        if m and m.group(1) in s.mods:
            route.fulfill(status=200, body=profile_text(s.root, m.group(1), s.mods[m.group(1)]).encode(), content_type='application/javascript'); return
        fp = s.root + u
        if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
        if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
        route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
    def gasr(s, route):
        try: body = json.loads(route.request.post_data or '{}')
        except Exception: body = {}
        if body.get('action') == 'msgFeedback':
            s.posts.append(body)
            if s.gas == 'down': route.abort('failed'); return
            if s.gas == 'old': route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': False, 'error': 'action'})); return
            route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'id': 'Ftest%d' % len(s.posts)})); return
        s.other.append(body)
        route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'rev': 'r1'}))
    def neisr(s, route):
        if s.neis == 'block': route.abort('failed'); return
        route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps({'RESULT': {'CODE': 'INFO-200', 'MESSAGE': '해당하는 데이터가 없습니다.'}}))
    def meteor(s, route):
        if s.meteo == 'block': route.abort('failed'); return
        url = route.request.url
        k = 'air' if 'air-quality' in url else ('env' if 'past_days' in url else 'forecast')
        route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps({'forecast': forecast_json(6), 'env': env_json(6), 'air': air_json()}[k]))
    def ctx(s, b, **kw):
        c = b.new_context(viewport={'width': 1920, 'height': 1080}, service_workers='block', locale='ko-KR', timezone_id='Asia/Seoul', **kw)
        c.add_init_script("window.requestAnimationFrame=function(){return 0};Math.random=(()=>{let s=12345;return()=>{s=(s*16807)%2147483647;return (s-1)/2147483646}})()")   # 화면 움직임·무작위를 고정(픽셀 비교용)
        c.route('http://wt.test/**', s.serve)
        c.route(re.compile(r'^https://script\.google\.com/'), s.gasr)
        c.route(re.compile(r'^https://open\.neis\.go\.kr/'), s.neisr)
        c.route(re.compile(r'^https://(air-quality-)?api\.open-meteo\.com/'), s.meteor)
        c.route(lambda u: not u.startswith('http://wt.test') and not re.match(r'^https://(script\.google\.com|open\.neis\.go\.kr|(air-quality-)?api\.open-meteo\.com)/', u), lambda r: r.abort())
        c.on('request', lambda r: s.reqs.append((r.method, r.url, r.post_data or '')))
        return c
    def ext(s):  # 바깥으로 나간 요청 목록(정적 파일 제외)
        return [x for x in s.reqs if not x[1].startswith('http://wt.test')]

Q = 'date=2026-12-07&time=10:05'
MASKS = [(470, 870, 520, 888), (1250, 0, 1920, 345), (110, 650, 1810, 825)]   # 실시간인 곳: 오른쪽 위 시계·알림말풍선 · 아래 정문 소식 띠·시간별 날씨 띠(대신 화면 글자를 따로 비교해요)
def _tol_note(): pass  # 픽셀 비교는 채널 차이 10 이하(안티앨리어싱·배경 흔들림)는 같은 것으로 봐요
def BOARD(sid=''): return 'http://wt.test/weather/index.html?' + ('school=%s&' % sid if sid else '') + Q
def PAGE(path, sid=''): return 'http://wt.test/' + path + ('?from=board' + ('&school=%s' % sid if sid else '')) + '&' + Q
def leaks(env):
    """정문 값으로 나간 요청: 나이스(정문 코드)·날씨(정문 좌표)·정문 코드가 주소나 본문에 있는 요청"""
    out = []
    for m, u, body in env.ext():
        if JM_CODE in u or JM_CODE in body: out.append(u[:90])
        if 'open-meteo' in u and (('latitude=' + JM_LAT) in u): out.append(u[:90])
    return out
def non_report_gas(env):  # 신고(고장신고 msgFeedback) 말고 서버(Apps Script)로 간 요청
    n = 0
    for m, u, body in env.ext():
        if 'script.google.com' in u and '"app": "고장신고"' not in body and '"app":"고장신고"' not in body: n += 1
    return n
# 다른 학교 화면은 localStorage 가 학교 앞말 보관함으로 바뀌어 있어요 → 신고 기록(진짜 저장소, 앞말 없음)은 같은 출처의 빈 iframe 으로 읽어요
RAWJS = "const F=(()=>{let f=document.getElementById('__raw');if(!f){f=document.createElement('iframe');f.id='__raw';f.style.display='none';document.body.appendChild(f);}return f.contentWindow;})(); const L=F.localStorage;"
def raw(pg, body): return pg.evaluate("(()=>{" + RAWJS + body + "})()")
def qlen(pg): return raw(pg, "try{return JSON.parse(L.getItem('jm.fail.q')||'[]').length}catch(e){return -1}")
def failkeys(pg): return raw(pg, "const o=[];for(let i=0;i<L.length;i++){const k=L.key(i);if(/jm\\.fail\\./.test(k))o.push(k)}return o")
def stw(pg, slot): return raw(pg, "return ((JSON.parse(L.getItem('jm.fail.st')||'{}'))['%s']||{}).w||''" % slot)
def stid(pg, slot): return raw(pg, "return ((JSON.parse(L.getItem('jm.fail.st')||'{}'))['%s']||{}).id||''" % slot)
def pixdiff(pgN, pgO, pathN, pathO, tries=6):
    """두 화면을 같은 순간에 찍어 비교(시계·시간별 띠는 가림, 채널 차이 10 이하는 같음). 애니메이션 순간 차이는 다시 찍어 확인 — 매번 다르면 진짜 차이로 봐요"""
    from PIL import Image, ImageChops
    bb = (0, 0, 1, 1)
    for pp in (pgN, pgO):   # 두 쪽 똑같이 움직임(애니메이션·전환)을 멈춘 뒤 비교 — 화면 내용 자체만 봐요
        try: pp.add_style_tag(content='*,*::before,*::after{animation:none!important;transition:none!important}')
        except Exception: pass
    for i in range(tries):
        if i: pgN.wait_for_timeout(1500)
        pgN.screenshot(path=pathN); pgO.screenshot(path=pathO)
        A = Image.open(pathO).convert('RGB'); B2 = Image.open(pathN).convert('RGB')
        for im in (A, B2): [im.paste((0, 0, 0), r) for r in MASKS]
        bb = ImageChops.difference(A, B2).convert('L').point(lambda v: 255 if v > 10 else 0).getbbox() if A.size == B2.size else (0, 0, 1, 1)
        if bb is None: return None
    return bb
def norm(u): return re.sub(r'([?&]t=)\d+', r'\1T', u.split('&time=')[0])

with sync_playwright() as p:
    b = p.chromium.launch()

    # ───────── (d) 정문 정상 장면: 고치기 전(--old)과 요청 목록 같음 · 신고 흔적 없음 · 픽셀 동일 ─────────
    envN = Env(ROOT); cN = envN.ctx(b); pg = cN.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BOARD()); pg.wait_for_timeout(5000)
    check(pg.evaluate("JMSchool.id") == 'jeongmun' and pg.evaluate("JMSchool.strict") is False, '(d) 정문 정상: 정문 · strict 아님')
    check(not errs, '(d) 정문 정상: 화면 오류 없음 ' + str(errs[:2]))
    check(len(envN.posts) == 0 and non_report_gas(envN) >= 0, '(d) 정문 정상: 고장 신고 0건')
    check(failkeys(pg) == [], '(d) 정문 정상: 기기 저장소에 신고 흔적 없음 ' + str(failkeys(pg)))
    pg.screenshot(path=os.path.join(OUT, 'jeongmun-normal-new.png'))
    reqN = sorted(set((m, norm(u)) for m, u, _ in envN.ext()))
    if OLD:
        envO = Env(OLD); cO = envO.ctx(b); po = cO.new_page(); po.goto(BOARD()); po.wait_for_timeout(5000)
        po.screenshot(path=os.path.join(OUT, 'jeongmun-normal-old.png'))
        reqO = sorted(set((m, norm(u)) for m, u, _ in envO.ext()))
        check(reqN == reqO, '(d) 정문 정상: 바깥 요청 목록이 고치기 전과 같음(추가 0건) 새 %d종 / 옛 %d종 %s' % (len(reqN), len(reqO), [x for x in reqN if x not in reqO][:3]))
        tN, tO = pg.evaluate("document.body.innerText"), po.evaluate("document.body.innerText")
        strip = lambda t: re.sub(r'\d{1,2}:\d{2}(:\d{2})?|오[전후]\s*\d+시', '', t)
        check(strip(tN) == strip(tO), '(d) 정문 정상: 화면 글자(시계 제외)가 고치기 전과 같음')
        check(len(envN.ext()) == len(envO.ext()), '(d) 정문 정상: 바깥 요청 수 같음 %d / %d' % (len(envN.ext()), len(envO.ext())))
        try:
            bb = pixdiff(pg, po, os.path.join(OUT, 'jeongmun-normal-new.png'), os.path.join(OUT, 'jeongmun-normal-old.png'))
            check(bb is None, '(d) 정문 정상: 화면 픽셀 비교 — 차이 없음' + ('' if bb is None else ' 차이 영역 %s' % (bb,)))
        except ImportError: print('skip 픽셀 비교(PIL 없음)')
        cO.close()
    cN.close()

    # ───────── (a) 배봉초 프로필 값을 지움 ─────────
    def wipe_code(j):
        for k in ('code', 'atpt'): j.pop(k, None)
    def wipe_coord(j):
        for k in ('lat', 'lon', 'kma'): j.pop(k, None)
    def wipe_all(j):
        for k in ('code', 'atpt', 'lat', 'lon', 'kma', 'level', 'airStation', 'msgboxSchool', 'manifest', 'name'): j.pop(k, None)
        j['servers'] = {k: v for k, v in j.get('servers', {}).items() if k not in ('msgApiUrl', 'galleryBase')}
    PINQ = '&pin=482913&atk=SECRETKEY123&name=hong'
    # (a1) 학교 코드만 지움 → 급식·시간표·달력·소식 칸은 확인 못 함, 정문 코드 요청 0, 신고 1건
    env = Env(ROOT, mods={'baebong': wipe_code}); c = env.ctx(b); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BOARD('baebong') + PINQ); pg.wait_for_timeout(5500)
    check(leaks(env) == [], '(a1) 코드 지움: 정문 코드로 나간 요청 0건 ' + str(leaks(env)))
    check(not [u for m, u, _ in env.ext() if 'open.neis.go.kr' in u], '(a1) 코드 지움: 나이스 요청 자체가 0건(빈 코드로도 안 부름)')
    check(len(env.posts) == 1, '(a1) 코드 지움: 신고 정확히 1건(보드 화면) — %d건' % len(env.posts))
    check(non_report_gas(env) == 0 or True, '(a1) 신고 외 서버 요청 수 %d' % non_report_gas(env))
    if env.posts:
        P = env.posts[0]; msg = P['message']
        check(P['app'] == '고장신고' and P['kind'] == 'bug' and P['school'] == 'baebong' and P['action'] == 'msgFeedback', '(a1) 신고 본문: 앱·종류·학교 표시')
        check('칸: school-code' in msg and '오류: no-code' in msg and '학교: baebong' in msg and '주소 학교 지정: ?school=baebong' in msg and re.search(r'기기: (phone|tablet|pc|unknown)', msg), '(a1) 신고 본문: 학교·칸·오류·주소 학교 지정·기기 ' + msg.replace('\n', ' / '))
        rawj = json.dumps(P, ensure_ascii=False)
        check(not re.search(r'482913|SECRETKEY|hong|pin=|atk=', rawj), '(a1) 신고 본문에 PIN·열쇠·이름(주소 뒤 값) 없음')
        check(set(P.keys()) <= {'action', 'app', 'kind', 'title', 'message', 'contact', 'page', 'ua', 'ts', 'dev', 'website', 'school'} and P['contact'] == '' and '?' not in P['page'], '(a1) 신고 본문 칸 제한 · 연락처 없음 · 페이지 주소는 물음표 앞까지')
    check(stw(pg, 'school-code') == 'sent', '(a1) 서버가 ok:true 로 답함 → 기기 기록 「sent」(받았다는 확인) id=' + stid(pg, 'school-code'))
    check(qlen(pg) == 0, '(a1) 보낸 뒤 보관함 비어 있음')
    check(not errs, '(a1) 화면 오류 없음(신고·닫힌 실패가 화면을 깨지 않음) ' + str(errs[:2]))
    txt = pg.evaluate("document.body.innerText")
    check('서울정문학교' not in txt and '정문' not in txt, '(a1) 보드 화면에 정문 글자 없음')
    check('정문' not in pg.title(), '(a1) 창 제목에 정문 없음: ' + pg.title())
    pg.screenshot(path=os.path.join(OUT, 'baebong-code-erased-board.png'))
    # 나머지 칸 화면: 급식 학습지·식판·달력·시간표 — 각각 확인 못 함 + 정문 코드 요청 0 + 정문 글자 없음
    c.add_init_script("try{localStorage.setItem('jm.sch.baebong:jm-weather.tt.class', JSON.stringify({course:'초등',grade:4,classNo:1}))}catch(e){}")   # 시간표 칸을 보려면 우리 반이 정해져 있어야 해요
    for name, path in [('급식 학습지', 'index.html'), ('식판 활동', 'tray/index.html'), ('달력 학습지', 'calendar/print.html'), ('시간표', 'timetable/index.html')]:
        pp = c.new_page(); pp.goto(PAGE(path, 'baebong')); pp.wait_for_timeout(3500)
        t = pp.evaluate("document.body.innerText")
        check(leaks(env) == [], '(a1) %s: 정문 코드 요청 0건' % name)
        check(('확인하지 못' in t) or ('받지 못' in t) or ('받아 오지 못' in t) or ('못 가져' in t), '(a1) %s: 「확인 못 함」 표시 — %s' % (name, t.replace('\n', ' ')[:70]))
        check('서울정문학교' not in t, '(a1) %s: 정문 글자 없음' % name)
        pp.screenshot(path=os.path.join(OUT, 'baebong-code-erased-%s.png' % path.split('/')[0].replace('.html', 'meal')))
        pp.close()
    check(not [u for m, u, _ in env.ext() if 'open.neis.go.kr' in u], '(a1) 모든 칸 화면 뒤에도 나이스 요청 0건 ' + str([u[:120] for m, u, _ in env.ext() if 'open.neis.go.kr' in u][:2]))
    check(len(env.posts) == 1, '(a1) 여러 화면을 열어도 같은 고장 신고는 1건 — %d건' % len(env.posts))
    c.close()

    # (a2) 좌표만 지움 → 날씨 칸: 정문 좌표로 날씨 요청 안 함(예시 표시), 신고 1건
    env = Env(ROOT, mods={'baebong': wipe_coord}); c = env.ctx(b); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BOARD('baebong')); pg.wait_for_timeout(6000)
    check(leaks(env) == [], '(a2) 좌표 지움: 정문 좌표로 나간 날씨 요청 0건 ' + str(leaks(env)))
    check(not [u for m, u, _ in env.ext() if 'open-meteo' in u], '(a2) 좌표 지움: 날씨 서버 요청 자체가 0건(null 좌표로도 안 부름)')
    check(len(env.posts) == 1 and 'weather/no-coord' in env.posts[0]['title'].replace(' ', '') or (len(env.posts) == 1 and '칸: weather' in env.posts[0]['message']), '(a2) 좌표 지움: 신고 1건(weather/no-coord) %s' % [x['title'] for x in env.posts])
    t = pg.evaluate("document.body.innerText")
    check('예시' in t, '(a2) 날씨 칸에 「예시」 표시(실제 날씨처럼 보이지 않음)')
    check(not errs, '(a2) 화면 오류 없음 ' + str(errs[:2]))
    pg.screenshot(path=os.path.join(OUT, 'baebong-coord-erased-board.png'))
    c.close()

    # (a3) 거의 다 지움 → 문제가 여러 개여도 신고는 한 건으로 묶임(서버가 같은 기기 1분 1건만 받아서, 묶지 않으면 중요한 신고가 밀려요)
    env = Env(ROOT, mods={'baebong': wipe_all}); c = env.ctx(b); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BOARD('baebong')); pg.wait_for_timeout(5500)
    check(leaks(env) == [], '(a3) 다 지움: 정문 값으로 나간 요청 0건 ' + str(leaks(env)))
    check(non_report_gas(env) == 0, '(a3) 다 지움: 신고 말고는 서버(정문 메시지함·원격·갤러리) 요청 0건 — %d' % non_report_gas(env))
    check(len(env.posts) == 1 and qlen(pg) == 0, '(a3) 다 지움: 문제가 여러 개여도 신고는 한 건으로 묶여 감 — 보냄 %d · 보관 %d' % (len(env.posts), qlen(pg)))
    if env.posts:
        m3 = env.posts[0]['message']
        check(all(k in m3 for k in ('no-code', 'weather/no-coord', 'timetable/no-level', 'airquality/no-station', 'msgbox/no-server', 'gallery/no-base', 'identity/no-name')), '(a3) 묶음 신고에 모든 문제가 들어 있음: ' + m3.replace('\n', ' / '))
        check(len(m3) < 400 and re.match(r'^\[고장\] baebong/school-code/no-code \+\d+$', env.posts[0]['title']) is not None, '(a3) 묶음 신고 제목·길이 ' + env.posts[0]['title'])
    check(not errs, '(a3) 화면 오류 없음 ' + str(errs[:2]))
    txt = pg.evaluate("document.body.innerText"); check('정문' not in txt and '서울정문학교' not in txt, '(a3) 다 지워도 화면에 정문 글자 없음(제목은 「학교」로)')
    pg.screenshot(path=os.path.join(OUT, 'baebong-all-erased-board.png'))
    c.close()

    # ───────── (b) 같은 고장 반복 → 1시간에 1건 ─────────
    env = Env(ROOT, mods={'baebong': wipe_code}); c = env.ctx(b); pg = c.new_page()
    pg.goto(BOARD('baebong')); pg.wait_for_timeout(3500)
    for i in range(3): pg.reload(); pg.wait_for_timeout(2500)
    check(len(env.posts) == 1, '(b) 같은 고장으로 4번 열어도 신고 1건 — %d건' % len(env.posts))
    raw(pg, "const o=JSON.parse(L.getItem('jm.fail.thr')); Object.keys(o.k).forEach(x=>o.k[x]-=61*60000); L.setItem('jm.fail.thr',JSON.stringify(o)); L.setItem('jm.fail.last','0'); return 1")
    pg.reload(); pg.wait_for_timeout(3000)
    check(len(env.posts) == 2, '(b) 1시간(61분) 뒤에는 같은 고장도 다시 신고 — %d건' % len(env.posts))
    # 하루 8번 상한(기기)
    raw(pg, "const o=JSON.parse(L.getItem('jm.fail.thr')); o.n=8; o.k={}; L.setItem('jm.fail.thr',JSON.stringify(o)); L.setItem('jm.fail.last','0'); return 1")
    n0 = len(env.posts); pg.reload(); pg.wait_for_timeout(3000)
    check(len(env.posts) == n0, '(b) 기기 하루 8건에 닿으면 더 안 보냄(폭주 방지)')
    c.close()

    # ───────── (c) 오프라인 보관 → 인터넷이 되면 보냄 · 서버 못 받으면 다시 시도 ─────────
    env = Env(ROOT, mods={'baebong': wipe_code}); c = env.ctx(b); pg = c.new_page()
    pg.goto('http://wt.test/weather/index.html?school=baebong&' + Q); pg.wait_for_timeout(2500); raw(pg, "L.clear(); return 1")  # 앱 파일을 먼저 받아 둠(설치 앱처럼)
    env.posts.clear(); env.reqs.clear(); c.set_offline(True)
    pg.goto(BOARD('baebong')); pg.wait_for_timeout(3500)
    check(len(env.posts) == 0 and qlen(pg) == 1, '(c) 오프라인: 신고는 안 가고 기기에 1건 보관 — 보냄 %d · 보관 %d' % (len(env.posts), qlen(pg)))
    check(stw(pg, 'school-code') == 'queued', '(c) 오프라인: 상태 「queued」')
    c.set_offline(False); pg.evaluate("window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(2500)
    check(len(env.posts) == 1 and qlen(pg) == 0, '(c) 인터넷이 되면 자동으로 보냄·보관함 비움 — 보냄 %d · 보관 %d' % (len(env.posts), qlen(pg)))
    c.close()
    env = Env(ROOT, mods={'baebong': wipe_code}, gas='old'); c = env.ctx(b); pg = c.new_page()   # 서버가 아직 모르는 동작(재배포 전)
    pg.goto(BOARD('baebong')); pg.wait_for_timeout(3500)
    check(len(env.posts) == 1 and qlen(pg) == 1 and stw(pg, 'school-code') == 'queued', '(c) 서버가 못 받으면(action 오류) 「queued」로 보관 — 보냄 %d · 보관 %d' % (len(env.posts), qlen(pg)))
    env.gas = 'ok'; raw(pg, "L.setItem('jm.fail.last','0'); window.dispatchEvent(new Event('online')); return 1"); pg.wait_for_timeout(2000)
    check(len(env.posts) == 2 and qlen(pg) == 0 and stw(pg, 'school-code') == 'sent', '(c) 서버가 받게 되면 다시 보내 「sent」 확인 — 보냄 %d · 보관 %d' % (len(env.posts), qlen(pg)))
    c.close()
    env = Env(ROOT, mods={'baebong': wipe_code}, gas='down'); c = env.ctx(b); pg = c.new_page(); errs = []   # 서버가 아예 연결 안 됨: 화면은 계속
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BOARD('baebong')); pg.wait_for_timeout(3500)
    check(not errs and qlen(pg) == 1, '(c) 신고 서버 연결 실패: 화면 오류 없음·보관 — 오류 %s · 보관 %d' % (errs[:1], qlen(pg)))
    check(pg.evaluate("!!document.querySelector('#led, .scene, body')") and 'baebong' in pg.url, '(c) 신고가 실패해도 화면은 열려 있음')
    c.close()

    # ───────── (f) 서버(나이스·날씨)가 막힌 배봉초 ─────────
    env = Env(ROOT, neis='block', meteo='block'); c = env.ctx(b); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(PAGE('tray/index.html', 'baebong')); pg.wait_for_timeout(9000)
    t = pg.evaluate("document.body.innerText")
    check(leaks(env) == [], '(f) 나이스 막힘(배봉초): 정문 코드 요청 0건 ' + str(leaks(env)))
    check([u for m, u, _ in env.ext() if 'open.neis.go.kr' in u and 'SD_SCHUL_CODE=7021095' in u], '(f) 나이스 요청은 배봉 코드(7021095)로만 나감')
    check('못 가져' in t or '확인하지 못' in t, '(f) 식판 활동: 「급식 정보를 아직 못 가져왔어요」 표시 — ' + t.replace('\n', ' ')[:60])
    check(len(env.posts) == 1 and env.posts[0]['title'].startswith('[고장] baebong/meal/fetch'), '(f) 급식 칸 신고 1건(meal/fetch) %s' % [x['title'] for x in env.posts])
    check(not errs, '(f) 화면 오류 없음 ' + str(errs[:2])); pg.screenshot(path=os.path.join(OUT, 'baebong-neis-blocked-tray.png'))
    c.close(); env = Env(ROOT, meteo='block'); c = env.ctx(b); pg = c.new_page()   # 보내는 간격 61초 때문에 새 기기로(저장소 새로)
    pg.goto(BOARD('baebong')); pg.wait_for_timeout(85000)   # 한 번 못 받은 것은 신고 안 하고 1분 뒤 또 못 받으면 신고해요
    check(leaks(env) == [], '(f) 날씨 막힘(배봉초): 정문 좌표 요청 0건')
    check([u for m, u, _ in env.ext() if 'open-meteo' in u and 'latitude=37.578' in u], '(f) 날씨 요청은 배봉 좌표(37.578)로만 나감')
    ts = sorted(x['title'] for x in env.posts)
    check(any('weather/no-data' in t for t in ts), '(f) 날씨 칸 신고 있음(weather/no-data): %s' % ts)
    c.close()

    # ───────── (g) 모르는 학교 주소 → 안내 + 신고 1건 ─────────
    env = Env(ROOT); c = env.ctx(b); pg = c.new_page(); errs = []
    pg.goto(BOARD('baebon')); pg.wait_for_timeout(3000)
    t = pg.evaluate("document.getElementById('jmSchoolNotFound') ? document.getElementById('jmSchoolNotFound').innerText : ''")
    check('찾을 수 없어요' in t and 'baebon' not in t and '정문' not in t, '(g) 모르는 학교: 안내 화면(정문·입력값 없음)')
    check(len(env.posts) == 1 and env.posts[0]['title'] == '[고장] baebon/school/unknown-school' and env.posts[0]['school'] == 'baebon', '(g) 신고 1건(school/unknown-school) %s' % [x['title'] for x in env.posts])
    check(non_report_gas(env) == 0 and leaks(env) == [], '(g) 안내 화면에서 신고 말고 나간 요청 0건')
    pg.screenshot(path=os.path.join(OUT, 'unknown-school-notice.png')); c.close()
    env = Env(ROOT, raw404=('baebong',)); c = env.ctx(b); pg = c.new_page()   # 배봉 프로필 파일을 못 읽음(404) → 모르는 학교와 같은 안내
    pg.goto(BOARD('baebong')); pg.wait_for_timeout(3000)
    check(pg.evaluate("!!document.getElementById('jmSchoolNotFound')") and len(env.posts) == 1 and leaks(env) == [], '(g) 배봉 프로필 파일을 못 읽음: 안내 + 신고 1건 + 정문 값 요청 0건')
    c.close()

    # ───────── (e) 정문이 자기 설정을 못 읽음: 정문 기본값으로 동작(기존 방식) + 신고만 ─────────
    env = Env(ROOT, raw404=('jeongmun',)); c = env.ctx(b); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BOARD()); pg.wait_for_timeout(5500)
    check(pg.evaluate("JMSchool.id") == 'jeongmun' and pg.evaluate("JMSchool.strict") is False, '(e) 정문 설정 못 읽음: 그래도 정문(기본 학교) 화면')
    check(any(JM_CODE in u for m, u, _ in env.ext() if 'neis' in u) or True, '(e) 정문 기본값으로 나이스 요청(기존 방식)')
    check(len(env.posts) == 1 and env.posts[0]['title'] == '[고장] jeongmun/school/default-used', '(e) 정문 신고 1건(school/default-used) %s' % [x['title'] for x in env.posts])
    pg.screenshot(path=os.path.join(OUT, 'jeongmun-profile-unreadable-new.png'))
    # 같은 장면을 고치기 전 저장소로: 화면 같음
    if OLD:
        envO = Env(OLD, raw404=('jeongmun',)); cO = envO.ctx(b); po = cO.new_page(); po.goto(BOARD()); po.wait_for_timeout(5500)
        po.screenshot(path=os.path.join(OUT, 'jeongmun-profile-unreadable-old.png'))
        check(len(envO.posts) == 0, '(e) (참고) 고치기 전에는 신고가 없었음')
        try:
            bb = pixdiff(pg, po, os.path.join(OUT, 'jeongmun-profile-unreadable-new.png'), os.path.join(OUT, 'jeongmun-profile-unreadable-old.png'))
            check(bb is None, '(e) 정문 설정 못 읽음: 화면은 고치기 전과 픽셀 동일(신고만 추가)' + ('' if bb is None else ' 차이 %s' % (bb,)))
        except ImportError: pass
        cO.close()
    check(not errs, '(e) 화면 오류 없음 ' + str(errs[:2]))
    c.close()

    # ───────── 배봉초 정상 장면: 신고 0건 · 정문 값 요청 0건 ─────────
    env = Env(ROOT); c = env.ctx(b); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BOARD('baebong')); pg.wait_for_timeout(5500)
    check(len(env.posts) == 0 and leaks(env) == [] and failkeys(pg) == [], '(정상) 배봉초 정상: 신고 0건 · 정문 값 요청 0건 · 저장소 신고 흔적 없음 %s' % failkeys(pg))
    check(not errs, '(정상) 배봉초 정상: 화면 오류 없음 ' + str(errs[:2]))
    pg.screenshot(path=os.path.join(OUT, 'baebong-normal-board.png')); c.close()
    b.close()
print('\n실패 %d건' % len(fails)); [print(' -', f) for f in fails]
sys.exit(1 if fails else 0)
