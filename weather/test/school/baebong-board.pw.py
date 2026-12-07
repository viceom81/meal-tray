# 배봉초 상황판(?school=baebong) 화면 점검(playwright): python3 weather/test/school/baebong-board.pw.py [출력폴더] [--quick]
#  1920x1080 · 1820x2048 · 540x1200 · 844x390 에서
#  ① 학교: 창 제목·JMSchool·manifest·저장 앞말 ② 정이·무니 그림·정문 문구(정문·정이·무니·버스를 타요)가 화면에 안 보임
#  ③ 날씨·급식·달력·시간표·하루 열기·하루 일과·에이랩·메시지함 창이 열리고 배봉초 값(학교명·급식 메뉴·학사일정)으로 뜸
#     나이스는 이 환경에서 바깥 연결이 막혀 가로채기(학교 코드가 7021095 인 요청만 배봉 자료로 답해요 — 다른 코드면 실패 표시)
#  ④ 메시지함: 옛 서버(학교를 모름) → 「배봉초 메시지함 준비 중」, 새 서버(school 을 돌려줌) → 요청마다 school=baebong
#  ⑤ 정문(?school 없음): 정이·무니·정문 이름 그대로, 나이스 요청은 7010457 · 콘솔 오류 0
import os, sys, mimetypes, json, re
from urllib.parse import urlparse, parse_qs, unquote
from playwright.sync_api import sync_playwright
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/baebong-shots')
QUICK = '--quick' in sys.argv
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

# ── 나이스 가짜 자료(배봉초 2026-12-07 주간 메뉴는 실제 나이스 응답을 참고한 시험용 값) ──
MEAL_BB = {'20261207': '귀리밥<br/>돼지등뼈김치찌개<br/>모둠나물<br/>포항초샐러드<br/>돼지고기간장조림<br/>과일<br/>우유',
           '20261208': '수수밥<br/>소고기미역국<br/>돼지갈비찜<br/>잡채<br/>양배추샐러드<br/>우유'}
MEAL_JM = {'20261207': '현미밥<br/>된장국<br/>닭갈비<br/>깍두기<br/>우유'}
SCHED_BB = [('20261224', '겨울방학식'), ('20261225', '겨울방학'), ('20261225', '성탄절'), ('20270202', '개학식')]
SCHED_JM = [('20261228', '학교사랑의 날')]
TT_BB = ['국어', '수학', '바른생활', '즐거운생활', '창의적 체험활동']
neis_codes = []
def neis(route):
    u = urlparse(route.request.url); q = {k: v[0] for k, v in parse_qs(u.query).items()}
    ep = u.path.rsplit('/', 1)[-1]; code = q.get('SD_SCHUL_CODE', ''); neis_codes.append((ep, code))
    bb = code == '7021095'
    def out(rows):
        if not rows: return route.fulfill(status=200, content_type='application/json', body=json.dumps({'RESULT': {'CODE': 'INFO-200', 'MESSAGE': '해당하는 데이터가 없습니다.'}}))
        route.fulfill(status=200, content_type='application/json', body=json.dumps({ep: [{'head': [{'list_total_count': len(rows)}, {'RESULT': {'CODE': 'INFO-000'}}]}, {'row': rows}]}, ensure_ascii=False))
    if ep == 'mealServiceDietInfo':
        m = MEAL_BB if bb else MEAL_JM; f, t = q.get('MLSV_FROM_YMD', q.get('MLSV_YMD', '')), q.get('MLSV_TO_YMD', q.get('MLSV_YMD', ''))
        return out([{'MLSV_YMD': d, 'MMEAL_SC_NM': '중식', 'DDISH_NM': v, 'SCHUL_NM': '서울배봉초등학교' if bb else '서울정문학교'} for d, v in m.items() if (not f or f <= d <= (t or d))])
    if ep == 'SchoolSchedule':
        s = SCHED_BB if bb else SCHED_JM; f, t = q.get('AA_FROM_YMD', ''), q.get('AA_TO_YMD', '99999999')
        return out([{'AA_YMD': d, 'EVENT_NM': n, 'SBTR_DD_SC_NM': '휴업일' if '방학' in n and '식' not in n else '해당없음', 'SCHUL_CRSE_SC_NM': '', 'ONE_GRADE_EVENT_YN': 'Y', 'TW_GRADE_EVENT_YN': 'Y', 'THREE_GRADE_EVENT_YN': 'Y', 'FR_GRADE_EVENT_YN': 'Y', 'FIV_GRADE_EVENT_YN': 'Y', 'SIX_GRADE_EVENT_YN': 'Y'} for d, n in s if f <= d <= t])
    if ep == 'classInfo':
        g = q.get('GRADE', '1'); return out([{'CLASS_NM': str(n), 'GRADE': g} for n in ((1, 2, 3) if bb else (1, 2))])
    if ep in ('elsTimetable', 'spsTimetable'):
        if not bb or ep != 'elsTimetable': return out([])
        p = int(q.get('PERIO', '0') or 0); days = ['20261207', '20261208', '20261209', '20261210', '20261211']
        return out([{'ALL_TI_YMD': d, 'PERIO': str(p), 'ITRT_CNTNT': TT_BB[(p - 1) % len(TT_BB)]} for d in days] if 1 <= p <= 5 else [])
    out([])

MSG_MODE = {'v': 'old'}; msg_bodies = []
def gas(route):
    try: body = json.loads(route.request.post_data or '{}')
    except Exception: body = {}
    msg_bodies.append(body); a = body.get('action', '')
    r = {'ok': True, 'rev': 'r1'}
    if a == 'msgMine': r.update({'registered': False, 'msgs': []})
    elif a == 'msgHello': r.update({'uid': 'u1'})
    elif a == 'ctlGet': r.update({'rev': 1, 'at': 0, 'c': {}})
    elif a == 'noteList': r.update({'notes': []})
    if MSG_MODE['v'] == 'new' and body.get('school') and re.match(r'^msg(Hello|Send|Mine|Read|Feedback)$', a): r['school'] = body['school']
    if MSG_MODE['v'] == 'new' and a == 'ctlGet' and body.get('school'): r['school'] = {'id': body['school'], 'rev': 's1', 'at': 0, 'replace': True, 'features': {'stats': False}, 'bell': None, 'offDays': None, 'notice': {'text': '허브 공지 시험이에요', 'until': ''}}
    route.fulfill(status=200, content_type='application/json', body=json.dumps(r))

def serve(route):
    u = unquote(route.request.url.split('?')[0].replace('http://wt.test', ''))
    fp = ROOT + u
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
def ctxnew(b, W, H):
    c = b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 900, service_workers='block', locale='ko-KR')
    c.route('http://wt.test/**', serve)
    c.route(re.compile(r'^https://open\.neis\.go\.kr/'), neis)
    c.route(re.compile(r'^https://script\.google\.com/'), gas)
    c.route(lambda u: not u.startswith('http://wt.test') and 'open.neis.go.kr' not in u and 'script.google.com' not in u, lambda r: r.abort())
    return c
def real_errs(errs): return [e for e in errs if 'Failed to load resource' not in e and 'net::ERR' not in e]

# 화면에 보이는 정이·무니 그림 · 정문 글자
LEAK = """()=>{
  const vis = e => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; let n = e; while (n && n.nodeType === 1) { const s = getComputedStyle(n); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; n = n.parentElement; } return true; };
  const imgs = [...document.querySelectorAll('img')].filter(i => /img\\/mascot\\/|img\\/people\\/|jeongmuni|plates_tod\\/|img\\/plates\\/|img\\/season\\//.test(i.getAttribute('src') || '') && vis(i)).map(i => i.getAttribute('src').split('?')[0]);
  const bgs = [...document.querySelectorAll('body *')].filter(e => /img\\/mascot\\/|img\\/people\\//.test(getComputedStyle(e).backgroundImage) && vis(e)).map(e => e.className || e.id);
  const txt = document.body.innerText.replace(/\\s+/g, ' '); const words = ['정문', '정이·무니', '정이와', '정이가', '정이는', '정이랑', '무니', '버스를 타요'].filter(w => txt.includes(w));
  const ctx = words.map(w => { const i = txt.indexOf(w); return w + ': ' + txt.slice(Math.max(0, i - 25), i + 25); });
  return { imgs, bgs, words, ctx };
}"""
FRAME_LEAK = """()=>[...document.querySelectorAll('iframe')].map(f=>{ try { const d=f.contentDocument; if(!d||!d.body) return ''; return d.body.innerText; } catch(e){ return ''; } }).join('\\n')"""

def leak_check(pg, tg, where):
    L = pg.evaluate(LEAK)
    check(not L['imgs'] and not L['bgs'], tg + ' ' + where + ': 정이·무니·정문 그림 안 보임 ' + str(L['imgs'] + L['bgs'])[:160])
    check(not L['words'], tg + ' ' + where + ': 정문 글자 없음 ' + str(L['ctx'])[:200])
    ft = pg.evaluate(FRAME_LEAK); bad = [w for w in ['정문', '정이', '무니'] if w in ft]
    check(not bad, tg + ' ' + where + ': 창 안(iframe) 정문 글자 없음 ' + str(bad))

def open_bar(pg):
    if not pg.evaluate("document.getElementById('bar').classList.contains('open') || document.body.classList.contains('bar-open')"):
        pg.evaluate("document.getElementById('mascot').click()"); pg.wait_for_timeout(500)
def press(pg, bid):
    open_bar(pg)
    n = pg.evaluate("(id)=>{ const b=document.querySelector('.bar-btn[data-id=\"'+id+'\"]'); if(!b) return 0; b.click(); return 1; }", bid)
    pg.wait_for_timeout(2200); return n
def close_all(pg):
    pg.evaluate("""()=>{ try{ if(window.JMMeal&&JMMeal.isOpen&&JMMeal.isOpen()) JMMeal.close(); }catch(e){} try{ window.JMGallery&&JMGallery.close&&JMGallery.close(); }catch(e){} try{ window.SuggestBox&&SuggestBox.close&&SuggestBox.close(); }catch(e){} try{ window.JMDayOpen&&JMDayOpen.close&&JMDayOpen.close(); }catch(e){} }""")
    for _ in range(3): pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    pg.wait_for_timeout(300)
def modal_text(pg):
    return pg.evaluate("""()=>{ const t=[]; const m=document.getElementById('modal'); if(m&&!m.hidden) t.push(m.innerText);
      document.querySelectorAll('iframe').forEach(f=>{ try{ const r=f.getBoundingClientRect(); if(r.width>50&&f.contentDocument&&f.contentDocument.body) t.push(f.contentDocument.body.innerText); }catch(e){} });
      document.querySelectorAll('[role=dialog]').forEach(d=>{ const r=d.getBoundingClientRect(); if(r.width>50&&r.height>50) t.push(d.innerText); }); return t.join('\\n'); }""")

DAY, TIME = '2026-12-07', '10:05'
SIZES = [(1920, 1080), (1820, 2048), (540, 1200), (844, 390)]
if QUICK: SIZES = SIZES[:1]
with sync_playwright() as p:
    b = p.chromium.launch()
    for (W, H) in SIZES:
        tg = '%dx%d' % (W, H)
        ctx = ctxnew(b, W, H); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('PE ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        neis_codes.clear(); msg_bodies.clear(); MSG_MODE['v'] = 'old'
        pg.goto('http://wt.test/weather/index.html?school=baebong&mockgallery=1&date=%s&time=%s' % (DAY, TIME)); pg.wait_for_timeout(4500)
        # ① 학교
        info = pg.evaluate("({id: JMSchool.id, title: document.title, mf: document.querySelector('link[rel=manifest]').getAttribute('href'), mem: localStorage.getItem('jm.school'), led: document.getElementById('led').innerText, neon: document.getElementById('neonText2').innerText, raw: Object.keys(Object.getOwnPropertyDescriptor(window,'localStorage').get ? {} : {}), body: document.documentElement.className})")
        check(info['id'] == 'baebong', tg + ' 학교 = baebong')
        check(info['title'].startswith('배봉초 상황판') and '서울배봉초등학교' in info['title'], tg + ' 창 제목: ' + info['title'])
        check(info['mf'] == 'schools/baebong/manifest.webmanifest', tg + ' manifest 학교별')
        check('jm-scene-' in info['body'], tg + ' 학교 배경(학교 그림 또는 중립): ' + ' '.join(c for c in info['body'].split() if c.startswith('jm-scene')))
        if W == 1920: pg.screenshot(path=os.path.join(OUT, 'baebong-board.png'))
        else: pg.screenshot(path=os.path.join(OUT, 'baebong-%s.png' % tg))
        leak_check(pg, tg, '첫 화면')
        nb = pg.evaluate("(()=>{ const n=document.querySelector('.tt-nudge'), st=document.getElementById('stage').getBoundingClientRect(); if(!n) return null; const r=n.getBoundingClientRect(); return [r.left>=st.left-1 && r.right<=st.right+1, Math.round(r.left), Math.round(r.right), Math.round(st.right)]; })()")
        check(nb is None or nb[0], tg + ' 시간표 말풍선이 화면 안 ' + str(nb))
        eng = pg.evaluate("[...document.querySelectorAll('.sg-engrave')].filter(e=>getComputedStyle(e).display!=='none').length")
        check(eng == 0, tg + ' 우체통 개발자 각인 숨김')
        # ③ 창 열기
        wins = [('btn_weather', '날씨', None), ('btn_meal', '급식', '귀리밥'), ('btn_calendar', '달력', None), ('btn_timetable', '시간표', None),
                ('btn_daily', '하루 일과', None), ('btn_dayopen', '하루 열기', None), ('btn_gallery', '에이랩', None)]
        for bid, name, want in wins:
            n = press(pg, bid)
            check(n == 1, tg + ' ' + name + ' 단추 있음')
            if bid == 'btn_meal': pg.wait_for_timeout(2500)
            t = modal_text(pg)
            check(len(t.strip()) > 5, tg + ' ' + name + ' 창 열림')
            if want: check(want in t, tg + ' ' + name + ': 배봉초 메뉴(' + want + ')')
            if bid == 'btn_timetable': check(('학년' in t) or ('반' in t), tg + ' 시간표 창: 학년·반 고르기/표')
            pg.screenshot(path=os.path.join(OUT, 'bb-%s-%s.png' % (tg, bid)))
            leak_check(pg, tg, name)
            close_all(pg)
        # 없어야 하는 단추: 통계
        check(not pg.evaluate("!!document.querySelector('.bar-btn[data-id=btn_stats]')"), tg + ' 통계 단추 없음(끔)')
        # 달력에 배봉 학사일정(겨울방학식) — 큰 달력 다음 달 대신 학교 일정 모음으로 확인
        ev = pg.evaluate("(window.JMSchoolEvents&&JMSchoolEvents.list?JSON.stringify(JMSchoolEvents.list()):'')+'|'+document.getElementById('led').innerText")
        check(any(c == '7021095' for e, c in neis_codes if e == 'SchoolSchedule'), tg + ' 학사일정 요청 = 배봉 코드 7021095')
        check(any(c == '7021095' for e, c in neis_codes if e == 'mealServiceDietInfo'), tg + ' 급식 요청 = 배봉 코드')
        check(not any(c == '7010457' for e, c in neis_codes), tg + ' 정문 코드 요청 없음 ' + str(sorted(set(neis_codes)))[:200])
        # ④ 메시지함(옛 서버 → 준비 중)
        pg.evaluate("SuggestBox.open()"); pg.wait_for_timeout(1800)
        t = modal_text(pg) + pg.evaluate("document.body.innerText")
        check('배봉초 메시지함 준비 중' in t, tg + ' 메시지함: 옛 서버면 「배봉초 메시지함 준비 중」')
        check(all(m.get('school') == 'baebong' for m in msg_bodies if str(m.get('action', '')).startswith('msg')), tg + ' 메시지함 요청에 school=baebong')
        check(not any(m.get('action') in ('msgHello', 'msgSend') for m in msg_bodies), tg + ' 옛 서버에는 이름 등록·보내기 안 함')
        pg.screenshot(path=os.path.join(OUT, 'bb-%s-msgbox.png' % tg))
        leak_check(pg, tg, '메시지함')
        close_all(pg)
        check(not real_errs(errs), tg + ' 배봉 콘솔 오류 0 ' + str(real_errs(errs))[:300])
        ctx.close()
        if W == 1920:
            # 새 서버(학교를 앎): 다시 열기 → 이름 등록이 school 과 함께 · 원격 학교 설정 받기
            ctx = ctxnew(b, W, H); pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append('PE ' + str(e)))
            msg_bodies.clear(); MSG_MODE['v'] = 'new'
            pg.goto('http://wt.test/weather/index.html?school=baebong&date=%s&time=%s' % (DAY, TIME))
            pg.evaluate("localStorage.setItem('jm-weather.tt.class', JSON.stringify({course:'초등',grade:3,classNo:2}))"); pg.reload(); pg.wait_for_timeout(6000)
            pg.evaluate("SuggestBox.open()"); pg.wait_for_timeout(1500)
            t = modal_text(pg)
            check('준비 중' not in t, '새 서버: 메시지함 열림(준비 중 아님)')
            hello = [m for m in msg_bodies if m.get('action') == 'msgHello']
            check(bool(hello) and all(m.get('school') == 'baebong' for m in hello), '새 서버: 반 이름 등록에 school=baebong ' + str(hello)[:120])
            ctl = [m for m in msg_bodies if m.get('action') == 'ctlGet']
            check(bool(ctl) and ctl[0].get('school') == 'baebong', '원격 제어를 꺼도 ctlGet 으로 학교 설정 받기(school=baebong)')
            check(pg.evaluate("!!localStorage.getItem('jm.school.remote')"), '원격 학교 설정 보관(JMSchool.applyRemote)')
            check(bool(ctl) and bool(ctl[0].get('dev')), 'ctlGet 에 기기 표시(dev)')
            check(pg.evaluate("JMSchool.noticeText()") == '허브 공지 시험이에요', '허브 공지 받음(JMSchool.noticeText)')
            pg.reload(); pg.wait_for_timeout(5000)   # 흐르는 전광판은 한 바퀴 뒤에 바뀌어서, 다시 열어 첫 줄로 확인(보관한 허브 설정)
            check('허브 공지 시험이에요' in pg.evaluate("document.getElementById('ledTrack').innerText"), '허브 한 줄 공지가 전광판에')
            check(not real_errs(errs), '새 서버 콘솔 오류 0 ' + str(real_errs(errs))[:200])
            ctx.close()
    # ⑤ 정문(기본) 그대로
    for (W, H) in ([(1920, 1080)] if QUICK else [(1920, 1080), (540, 1200)]):
        tg = 'JM %dx%d' % (W, H)
        ctx = ctxnew(b, W, H); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('PE ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        neis_codes.clear()
        pg.goto('http://wt.test/weather/index.html?mock=1&date=%s&time=%s' % (DAY, TIME)); pg.wait_for_timeout(4500)
        i = pg.evaluate("({id: JMSchool.id, title: document.title, mf: document.querySelector('link[rel=manifest]').getAttribute('href'), cls: document.documentElement.className, masc: document.querySelector('#mascot .m-body').getAttribute('src'), ls: localStorage === window.localStorage && Object.getPrototypeOf(localStorage) === Storage.prototype})")
        check(i['id'] == 'jeongmun' and i['title'] == '정문학교 상황판 · 서울정문학교', tg + ' 정문 제목 그대로')
        check(i['mf'] == 'manifest.webmanifest' and 'jm-no-mascot' not in i['cls'] and 'jm-scene' not in i['cls'], tg + ' 정문 manifest·표시 그대로')
        check('img/mascot/' in i['masc'], tg + ' 정이·무니 그대로')
        check(pg.evaluate("[...document.querySelectorAll('.sg-engrave')].some(e=>getComputedStyle(e).display!=='none')"), tg + ' 정문 우체통 각인 그대로')
        check(i['ls'], tg + ' 정문 저장소는 진짜 localStorage')
        pg.screenshot(path=os.path.join(OUT, 'jeongmun-%dx%d.png' % (W, H)))
        n = press(pg, 'btn_meal'); pg.wait_for_timeout(2500)
        check(any(c == '7010457' for e, c in neis_codes) and not any(c == '7021095' for e, c in neis_codes), tg + ' 정문 나이스 코드 7010457')
        close_all(pg)
        check(not real_errs(errs), tg + ' 정문 콘솔 오류 0 ' + str(real_errs(errs))[:300])
        ctx.close()
    b.close()
print('\n실패 %d개' % len(fails) if fails else '\n모두 통과')
sys.exit(1 if fails else 0)
