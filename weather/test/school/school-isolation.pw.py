# 학교 구분(섞임 방지) 점검(playwright): python3 weather/test/school/school-isolation.pw.py [출력폴더] [--quick] [--baseline=<정문 스크린샷.png>]
#  규칙(docs/school-isolation.md): 학교 지정이 없는 접속은 항상 정문. 이어짐은 주소(?school=)·부모 창·같은 탭(referrer 같은 출처)만.
#  (a) 정문 주소 → 정문  (b) 배봉 주소 후 같은 브라우저 새 탭에서 지정 없는 주소 → 정문, 배봉 그림·글자·키 없음
#  (c) 옛 jm.school=baebong 저장 상태 + 정문 주소 → 정문, 값 지워짐  (d) 배봉 탭에서 링크·location·window.open·iframe 이동 후에도 배봉, 정문 단추로 복귀
#  (e) 정문·배봉 저장소(localStorage·IndexedDB 이름)가 서로의 값을 못 읽음  (f) 정문 화면 스크린샷(--baseline 으로 이전 판과 픽셀 비교)
#  (g) 원칙 3: 모르는 ?school= 값(오타·한글 등)은 정문으로 열지 않고 「학교를 찾을 수 없어요」 안내만(화면 글자·그림·저장소·서버 요청에 학교 정보 없음)
import os, sys, mimetypes, json, re
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
args = [a for a in sys.argv[1:] if not a.startswith('--')]
OUT = args[0] if args else '/tmp/school-isolation'
BASE = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--baseline=')), '')
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(route):
    u = unquote(route.request.url.split('?')[0].replace('http://wt.test', ''))
    fp = ROOT + u
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
def gas(route):
    try: body = json.loads(route.request.post_data or '{}')
    except Exception: body = {}
    r = {'ok': True, 'rev': 'r1'}
    route.fulfill(status=200, content_type='application/json', body=json.dumps(r))
def ctxnew(b):
    c = b.new_context(viewport={'width': 1920, 'height': 1080}, service_workers='block', locale='ko-KR')
    c.route('http://wt.test/**', serve)
    c.route(re.compile(r'^https://script\.google\.com/'), gas)
    c.route(lambda u: not u.startswith('http://wt.test') and 'script.google.com' not in u, lambda r: r.abort())
    return c
Q = 'date=2026-12-07&time=10:05'
JM = 'http://wt.test/weather/index.html?' + Q
BB = 'http://wt.test/weather/index.html?school=baebong&' + Q
INFO = "({id: JMSchool.id, def: JMSchool.isDefault, ds: document.documentElement.getAttribute('data-school'), title: document.title, tab: (()=>{ const f=document.createElement('iframe'); f.style.display='none'; document.body.appendChild(f); const v=f.contentWindow.sessionStorage.getItem('jm.school.tab'); f.remove(); return v; })(), old: localStorage.getItem('jm.school')})"
# 정문 화면에 배봉 흔적: 그림 주소·글자·'jm.sch.baebong' 앞말 키가 이 화면 저장소에서 보임
BBLEAK = """()=>{
  const imgs = [...document.querySelectorAll('img,link[rel=icon]')].map(e => e.getAttribute('src') || e.getAttribute('href') || '').filter(s => /schools\\/baebong|baebong/.test(s));
  const bgs = [...document.querySelectorAll('body *')].filter(e => /baebong/.test(getComputedStyle(e).backgroundImage)).length;
  const txt = document.body.innerText; const words = ['배봉'].filter(w => txt.includes(w));
  const keys = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/baebong/.test(k)) keys.push(k); }
  const mf = (document.querySelector('link[rel=manifest]') || {}).href || '';
  return { imgs, bgs, words, keys, mf, cls: document.documentElement.className };
}"""
def move(pg, js):   # 다른 화면으로 넘어가는 누름: 넘어간 화면이 다 열린 뒤에 재요(시간만 기다리면 느린 기기에서 넘어가는 도중에 재서 멈춰요)
    with pg.expect_navigation(wait_until='load', timeout=30000): pg.evaluate(js)
    pg.wait_for_timeout(2500)
with sync_playwright() as p:
    b = p.chromium.launch()
    # ── (a) 정문 주소 → 정문
    ctx = ctxnew(b); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e)))
    pg.goto(JM); pg.wait_for_timeout(3500)
    i = pg.evaluate(INFO)
    check(i['id'] == 'jeongmun' and i['def'] and i['ds'] == 'jeongmun', '(a) 정문 주소 → 정문 ' + str(i))
    check(i['title'].startswith('정문학교 상황판'), '(a) 창 제목 정문: ' + i['title'])
    check(i['tab'] is None and i['old'] is None, '(a) 정문은 이 탭·기기에 학교를 기억하지 않음')
    check(pg.evaluate("document.getElementById('jmSchoolBadge')") is None, '(a) 정문 화면에는 학교 확인 표시·정문 단추 없음')
    check(pg.evaluate("document.querySelector('link[rel=manifest]').getAttribute('href')") == 'manifest.webmanifest', '(a) 정문 manifest 그대로')
    pg.screenshot(path=os.path.join(OUT, 'jeongmun-a.png'))
    # ── (b) 배봉 주소 후, 같은 컨텍스트의 새 탭에서 지정 없는 정문 주소
    bb = ctx.new_page(); bb.on('pageerror', lambda e: errs.append('PE ' + str(e)))
    bb.goto(BB); bb.wait_for_timeout(3500)
    i = bb.evaluate(INFO)
    check(i['id'] == 'baebong' and i['ds'] == 'baebong' and i['tab'] == 'baebong', '(b) 배봉 주소 → 배봉(이 탭에만 이어 둠) ' + str(i))
    check(i['old'] is None, '(b) 배봉도 기기(localStorage)에는 기억하지 않음')
    check(bb.evaluate("!!document.getElementById('jmSchoolBadge')") and '서울배봉초등학교' in bb.evaluate("document.getElementById('jmSchoolBadge').innerText"), '(b) 배봉 화면: 설정 메뉴에 「지금 화면: 서울배봉초등학교」 표시')
    check(bb.evaluate("!!document.getElementById('jmSchoolBack')"), '(b) 배봉 화면: 정문으로 돌아가기 단추')
    bb.evaluate("localStorage.setItem('sentinel','S')")
    n1 = ctx.new_page(); n1.on('pageerror', lambda e: errs.append('PE ' + str(e)))
    n1.goto('http://wt.test/weather/index.html?' + Q); n1.wait_for_timeout(3500)
    i = n1.evaluate(INFO)
    check(i['id'] == 'jeongmun' and i['def'] and i['ds'] == 'jeongmun', '(b) 새 탭 + 지정 없는 주소 → 정문 ' + str(i))
    check(i['title'].startswith('정문학교 상황판'), '(b) 새 탭 제목 정문: ' + i['title'])
    L = n1.evaluate(BBLEAK)
    check(not L['imgs'] and not L['bgs'] and not L['words'] and 'baebong' not in L['mf'] and 'jm-school-other' not in L['cls'], '(b) 정문 화면에 배봉 그림·소식·키 없음 ' + str(L)[:200])
    # 같은 탭에서 주소창으로 정문 주소 직접 입력(referrer 없음) → 정문
    bb.goto('http://wt.test/weather/index.html?' + Q); bb.wait_for_timeout(2500)
    check(bb.evaluate(INFO)['id'] == 'jeongmun', '(b) 배봉이던 탭에서 주소를 직접 입력해도 정문')
    # 정문 주소에서 연 사용 기록 키: 정문 화면 쓰기가 배봉 앞말로 들어가지 않음
    n1.evaluate("localStorage.setItem('jm-weather.probe','JM')")
    check(n1.evaluate("[localStorage.getItem('jm.sch.baebong:sentinel'), Object.keys(localStorage).filter(k=>/baebong.*probe/.test(k)), localStorage.getItem('sentinel')]") == ['S', [], None], '(b) 정문 화면을 열고 써도 배봉 키(앞말 jm.sch.baebong:)가 바뀌지 않고, 정문은 배봉 값을 못 읽음')
    # ── (c) 옛 jm.school=baebong 이 저장된 기기에서 정문 주소
    c2 = ctxnew(b); q0 = c2.new_page()
    q0.goto('http://wt.test/weather/schools/index.json'); q0.evaluate("localStorage.setItem('jm.school','baebong'); localStorage.setItem('jm.sch.baebong:jm-weather.tt.class','BBCLASS')")
    q1 = c2.new_page(); q1.goto(JM); q1.wait_for_timeout(3000)
    i = q1.evaluate(INFO)
    check(i['id'] == 'jeongmun' and i['old'] is None, '(c) 옛 jm.school=baebong + 정문 주소 → 정문, 값 지워짐 ' + str(i))
    check(q1.evaluate("localStorage.getItem('jm-weather.tt.class')") is None and q1.evaluate("localStorage.getItem('jm.sch.baebong:jm-weather.tt.class')") == 'BBCLASS', '(c) 정문 키 오염 없음, 배봉 값은 배봉 칸에 그대로')
    q2 = c2.new_page(); q2.goto('http://wt.test/weather/index.html'); q2.wait_for_timeout(2500)
    check(q2.evaluate(INFO)['id'] == 'jeongmun', '(c) 이후 지정 없는 접속도 정문')
    # ── (d) 배봉 탭 안 이동
    d = ctx.new_page(); d.on('pageerror', lambda e: errs.append('PE ' + str(e)))
    d.goto(BB); d.wait_for_timeout(3000)
    d.evaluate("(()=>{const a=document.createElement('a');a.id='tl';a.href='../timetable/?from=board&date=2026-12-07&time=10:05';a.textContent='tt';a.style.cssText='position:fixed;left:0;top:0;z-index:99999;padding:20px;background:#fff';document.body.appendChild(a);})()")
    d.click('#tl'); d.wait_for_timeout(3000)
    check('school=baebong' in d.url and d.evaluate("JMSchool.id") == 'baebong', '(d) 내부 링크(시간표) 이동 후에도 배봉, 주소에 school 이어 붙음: ' + d.url)
    d.goto(BB); d.wait_for_timeout(2500)
    move(d, "location.href='../tray/?from=board'")
    check(d.evaluate("JMSchool.id") == 'baebong', '(d) location.href(school 없는 주소) 이동 → 같은 탭 규칙으로 배봉 유지: ' + d.url)
    d.goto(BB); d.wait_for_timeout(2500)
    with d.expect_popup() as pop:
        d.evaluate("window.open('../calendar/?from=board','jm-cal-test')")
    pp = pop.value; pp.wait_for_timeout(2500)
    check('school=baebong' in pp.url and pp.evaluate("JMSchool.id") == 'baebong', '(d) window.open 새 창도 배봉: ' + pp.url)
    d.evaluate("(()=>{const f=document.createElement('iframe');f.id='fr';f.src='../tray/?from=board';f.style.cssText='position:fixed;left:0;top:0;width:300px;height:200px';document.body.appendChild(f);})()")
    d.wait_for_timeout(2500)
    fid = d.evaluate("document.getElementById('fr').contentWindow.JMSchool && document.getElementById('fr').contentWindow.JMSchool.id")
    check(fid == 'baebong', '(d) 상황판 안 창(iframe)은 부모 학교(배봉)')
    # 정문 단추로 복귀 + 복귀 뒤 이어서 정문
    move(d, "document.getElementById('jmSchoolBack').click()")
    i = d.evaluate(INFO)
    check(i['id'] == 'jeongmun' and i['tab'] is None, '(d) 정문 단추 → 정문, 탭 이어짐 해제 ' + str(i))
    move(d, "location.href='../tray/?from=board'")
    check(d.evaluate("JMSchool.id") == 'jeongmun', '(d) 정문으로 돌아온 뒤 다른 페이지 이동도 정문')
    # ── (e) 저장소 분리
    e1 = ctx.new_page(); e1.goto(BB); e1.wait_for_timeout(2500)
    e1.evaluate("localStorage.setItem('jm-weather.myevents.v1','BBEVT'); localStorage.setItem('jm-weather.user.v1','BBUSER')")
    e2 = ctx.new_page(); e2.goto(JM); e2.wait_for_timeout(2500)
    check(e2.evaluate("[localStorage.getItem('jm-weather.myevents.v1'), localStorage.getItem('jm-weather.user.v1')]") == [None, None], '(e) 정문이 배봉의 일정·사용자 설정을 못 읽음')
    e2.evaluate("localStorage.setItem('jm-weather.myevents.v1','JMEVT'); localStorage.setItem('jm-weather.user.v1','JMUSER')")
    check(e1.evaluate("[localStorage.getItem('jm-weather.myevents.v1'), localStorage.getItem('jm-weather.user.v1')]") == ['BBEVT', 'BBUSER'], '(e) 배봉이 정문 값에 덮이지 않고 자기 값만 읽음')
    check(e2.evaluate("[localStorage.getItem('jm-weather.myevents.v1'), localStorage.getItem('jm-weather.user.v1')]") == ['JMEVT', 'JMUSER'], '(e) 정문은 자기 값 그대로')
    e1.evaluate("sessionStorage.setItem('probe','BB')")
    check(e2.evaluate("sessionStorage.getItem('probe')") is None, '(e) sessionStorage 도 탭·학교 분리')
    # IndexedDB 이름: 달력 창(calendar-board)을 학교별로 열어 이름 확인
    for sch, url in (('jeongmun', 'http://wt.test/calendar/index.html?from=board&' + Q), ('baebong', 'http://wt.test/calendar/index.html?from=board&school=baebong&' + Q)):
        cx = ctxnew(b); cp = cx.new_page(); cp.goto(url); cp.wait_for_timeout(2500)
        names = cp.evaluate("indexedDB.databases().then(a=>a.map(x=>x.name))")
        bad = [n for n in names if (sch == 'jeongmun' and 'baebong' in n) or (sch == 'baebong' and n.startswith('jm-weather') and not n.endswith('-baebong'))]
        check(not bad, '(e) %s 화면(새 브라우저)의 IndexedDB 이름이 학교별 %s' % (sch, names)); cx.close()
    src = open(ROOT + '/weather/js/calendar-board.js', encoding='utf8').read() + open(ROOT + '/weather/js/school-events.js', encoding='utf8').read() + open(ROOT + '/index.html', encoding='utf8').read() + open(ROOT + '/weather/js/song-break.js', encoding='utf8').read()
    check(src.count("'-' + g.JMSchool.id") + src.count('"-" + window.JMSchool.id') + src.count("'-' + global.JMSchool.id") >= 4, '(e) IndexedDB 이름(달력·일정·급식 사진·노래)이 학교별 접미사를 붙임')
    # ── (f) 정문 화면 스크린샷
    f = ctx.new_page(); f.goto(JM); f.wait_for_timeout(3500)
    f.screenshot(path=os.path.join(OUT, 'jeongmun-board.png'))
    if BASE and os.path.isfile(BASE):
        try:
            from PIL import Image, ImageChops
            A, B2 = Image.open(BASE).convert('RGB'), Image.open(os.path.join(OUT, 'jeongmun-board.png')).convert('RGB')
            for im in (A, B2): im.paste((0, 0, 0), (1250, 0, 1920, 175))   # 오른쪽 위 시계 칸은 실시간이라 가려요
            bbx = ImageChops.difference(A, B2).getbbox() if A.size == B2.size else (0, 0, 1, 1)
            check(bbx is None, '(f) 정문 화면 스크린샷이 이전 판과 같음(차이 영역 %s)' % (bbx,))
        except ImportError:
            print('skip (f) 픽셀 비교: PIL 없음')
    else:
        print('skip (f) 픽셀 비교: --baseline 없음(스크린샷만 저장)')
    # ── (g) 원칙 3: 모르는 ?school= 는 안내만
    NF = '이 주소의 학교를 찾을 수 없어요.\n주소를 확인해 주세요.'
    for tag, url in (('board', 'http://wt.test/weather/index.html?school=nowhere&' + Q), ('typo', 'http://wt.test/weather/index.html?school=baebon&' + Q), ('korean', 'http://wt.test/weather/index.html?school=%EC%A0%95%EB%AC%B8&' + Q),
                     ('tray', 'http://wt.test/tray/index.html?from=board&school=nowhere&' + Q), ('root', 'http://wt.test/index.html?from=board&school=nowhere&' + Q), ('calendar', 'http://wt.test/calendar/index.html?from=board&school=nowhere&' + Q)):
        gx = ctxnew(b); gp = gx.new_page(); reqs = []; gerr = []
        gp.on('request', lambda r, reqs=reqs: reqs.append(r.url)); gp.on('pageerror', lambda e, gerr=gerr: gerr.append(str(e)))
        gp.goto(url, wait_until='commit'); gp.wait_for_timeout(3000)   # window.stop() 로 불러오기를 멈추므로 load 이벤트를 기다리지 않아요
        info = gp.evaluate("""() => ({ txt: document.getElementById('jmSchoolNotFound') ? document.getElementById('jmSchoolNotFound').innerText : null, vis: document.getElementById('jmSchoolNotFound') ? getComputedStyle(document.getElementById('jmSchoolNotFound')).display : '', title: document.title,
          body: document.body ? getComputedStyle(document.body).display : 'none', imgs: document.querySelectorAll('img').length, cfg: typeof window.WEATHER_CONFIG, inv: !!(window.JMSchool && window.JMSchool.invalid),
          ds: document.documentElement.getAttribute('data-school'), icons: document.querySelectorAll('link[rel~=icon],link[rel=manifest],link[rel=apple-touch-icon]').length })""")
        check(info['txt'] == NF and info['vis'] != 'none', '(g) %s: 안내 문구만 보임 %r' % (tag, info['txt']))
        check(info['title'] == '학교를 찾을 수 없어요' and info['inv'] and info['ds'] is None, '(g) %s: 제목도 안내, 학교 표시(data-school) 없음 %r' % (tag, info['title']))
        check(info['body'] == 'none' and info['imgs'] == 0 and info['cfg'] == 'undefined', '(g) %s: 본문 숨김·그림 없음·나머지 스크립트 멈춤(config 없음) %s' % (tag, info))
        vis = gp.evaluate("document.documentElement.innerText")
        leak = [w for w in ('정문', '정이', '무니', '배봉', '서울', '날씨', '급식') if w in vis]
        check(not leak, '(g) %s: 화면 글자에 학교 이름·캐릭터·정문 정보 없음 %s' % (tag, leak))
        check(info['icons'] == 0, '(g) %s: 정문 아이콘·manifest 링크 없음' % tag)
        bad = [u for u in reqs if re.search(r'script\.google\.com|/data/|/photos|schools/index\.json|manifest', u)]   # 브라우저가 미리 받아 두는 그림·코드 파일은 화면에 나오지 않아요. 자료·서버 요청은 없어야 해요
        gasreq = [u for u in bad if 'script.google.com' in u]; bad = [u for u in bad if 'script.google.com' not in u]   # 고장 신고(failclosed): 모르는 학교 주소는 관리자에게 신고 1건(서버 요청 1번)만 보내요 — 그 밖의 자료·서버 요청은 없어야 해요
        check(not bad and len(gasreq) <= 1, '(g) %s: 자료·서버·manifest 요청 없음(고장 신고 1건만 허용) %s' % (tag, (bad + gasreq)[:3]))
        if tag == 'board': gp.screenshot(path=os.path.join(OUT, 'invalid-school.png'))
        if tag in ('board', 'typo'):
            # 같은 출처의 다른 문서에서 진짜 저장소 확인: 이 접속이 아무것도 쓰지 않았어야 해요
            st2 = gx.new_page(); st2.goto('http://wt.test/weather/schools/index.json'); st2.wait_for_timeout(300)
            check(st2.evaluate("[Object.keys(localStorage).filter(k => !/^jm\\.fail\\./.test(k)).length, sessionStorage.length]") == [0, 0], '(g) %s: 기기·탭 저장소에 쓴 것 없음(고장 신고 보관 jm.fail.* 만 허용)' % tag)
        real = [e for e in gerr if 'Failed to load' not in e]
        check(not real, '(g) %s: 콘솔 오류 없음 %s' % (tag, str(real)[:150]))
        gx.close()
    # 정상 학교·지정 없음은 그대로(안내 화면이 뜨지 않음)
    for tag, url, want in (('none', JM, 'jeongmun'), ('jm', JM + '&school=jeongmun', 'jeongmun'), ('bb', BB, 'baebong'), ('empty', JM + '&school=', 'jeongmun')):
        gx = ctxnew(b); gp = gx.new_page(); gp.goto(url); gp.wait_for_timeout(3000)
        check(gp.evaluate("!document.getElementById('jmSchoolNotFound') && JMSchool.id") == want, '(g) 정상 주소(%s) → %s, 안내 화면 없음' % (tag, want)); gx.close()
    real = [e for e in errs if 'Failed to load' not in e]
    check(not real, '콘솔 오류 없음 ' + str(real)[:200])
    b.close()
print('FAIL %d' % len(fails) if fails else 'ALL OK'); sys.exit(1 if fails else 0)
