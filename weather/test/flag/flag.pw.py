# 깃발에서 반 나가기·통합교육실·학생 원반 점검(playwright): python3 weather/test/flag/flag.pw.py [출력폴더]
#  (a) 정문: 반 설정 → 깃발 꾹 누르기 → 확인 없이는 안 지워짐 → 확인 → 미설정 · 저장소 잔여 없음 · 재설정 반복
#  (b) 정문: 통합교육실 고르기·학생 캐릭터가 나타나지 않음(프로필에 specialClass 없음)
#  (c) 배봉(시험용으로 프로필에 specialClass 를 덧붙임): 통합교육실1·2 고르기 → 설정→나가기→재설정, 학생 6명(기본), 1~8 늘리고 줄이기, 원반 정하기·바꾸기·지우기, 원반 가는 중
#  (d) 다른 학교 저장칸 불변 · 한글 · 콘솔 오류 0 · 터치 크기(폰·전자칠판)
import os, sys, re, json, mimetypes
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
args = [a for a in sys.argv[1:] if not a.startswith('--')]
OUT = args[0] if args else '/tmp/flag-test'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
SP = {"rooms": ["통합교육실1", "통합교육실2"]}  # 시험용: 슬롯은 생략(기본 6 · 최대 8)
def serve(route):
    u = unquote(route.request.url.split('?')[0].replace('http://wt.test', ''))
    fp = ROOT + u
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    body = open(fp, 'rb').read()
    if u.endswith('/schools/baebong.js') and INJECT.get('sp') is not None:
        body += ('\n;window.JM_SCHOOLS.baebong.specialClass=' + json.dumps(INJECT['sp'], ensure_ascii=False) + ';').encode('utf-8')
    route.fulfill(status=200, body=body, content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
INJECT = {'sp': SP}
def ctxnew(b, w=1920, h=1080, touch=False):
    c = b.new_context(viewport={'width': w, 'height': h}, service_workers='block', locale='ko-KR', reduced_motion='no-preference', has_touch=touch)
    c.route('http://wt.test/**', serve)
    c.route(re.compile(r'^https://script\.google\.com/'), lambda r: r.fulfill(status=200, content_type='application/json', body='{"ok":true}'))
    c.route(lambda u: not u.startswith('http://wt.test') and 'script.google.com' not in u, lambda r: r.abort())
    return c
Q = 'date=2026-12-07&time=10:05'
JM = 'http://wt.test/weather/index.html?' + Q
BB = 'http://wt.test/weather/index.html?school=baebong&' + Q
CLS = "localStorage.setItem('jm-weather.tt.class', JSON.stringify({course:'초등',grade:3,classNo:2,nickname:''}))"
KEYS = "(()=>{const o=[];for(let i=0;i<localStorage.length;i++)o.push(localStorage.key(i));return o.sort()})()"
RAW = "(()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=localStorage.getItem(k)}return o})()"
def open_page(c, url):
    pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PE ' + str(e)))
    pg.on('console', lambda m: errs.append('CE ' + m.text) if m.type == 'error' and 'Failed to load resource' not in m.text and 'net::' not in m.text else None)
    pg.goto(url)
    try: pg.wait_for_function("!document.documentElement.classList.contains('jm-boot')", timeout=60000)  # 첫 화면 가림막이 걷힌 뒤(스크린샷이 빈 하늘색이 되지 않게)
    except Exception: pass
    pg.wait_for_timeout(3500)
    return pg, errs
def hold(pg, sel='#classPlate', ms=1000):
    bb = pg.locator(sel).bounding_box(); x, y = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2
    pg.mouse.move(x, y); pg.mouse.down(); pg.wait_for_timeout(ms); pg.mouse.up(); pg.wait_for_timeout(300)
def plate_text(pg): return pg.evaluate("document.getElementById('classPlate').innerText + '|' + (document.getElementById('classPlate').getAttribute('aria-label')||'')")
def dlg_btn(pg, k): pg.locator('.fl-ov [data-fl="%s"]' % k).click(); pg.wait_for_timeout(350)
def min_touch(pg, sel):
    return pg.evaluate("(s)=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent!==null).map(e=>{const r=e.getBoundingClientRect();return Math.round(Math.min(r.width,r.height))})", sel)
def open_room(pg):  # 「우리 교실」 창(학생 캐릭터가 들어있는 창)이 지금 열려 있지 않으면 깃발을 눌러 열어요
    # 닫아도 flag-student.js watchDlg() 가 학생 창을 자동으로 다시 열 수 있어서(실제 동작), 안정될 때까지 몇 번 닫아요
    for _ in range(5):
        m = pg.evaluate("window.JMBoard && window.JMBoard.modalName && window.JMBoard.modalName()")
        if m == 'classplate': return
        if m or pg.locator('.fl-ov').count():
            pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        else:
            break
    pg.locator('#classPlate').click(); pg.wait_for_timeout(500)

with sync_playwright() as p:
    import os
    b = p.chromium.launch(executable_path=os.environ.get('PW_CHROME') or None, args=['--no-sandbox'])
    # ───────── (a) 정문
    c = ctxnew(b); c.add_init_script(CLS); pg, errs = open_page(c, JM)
    pg.screenshot(path=OUT + '/1-jm-set.png', animations='disabled')
    check('3-2' in plate_text(pg) or pg.evaluate("!!document.querySelector('#classPlate .cp-img')"), '(a) 설정한 깃발이 보임')
    check(pg.evaluate("document.querySelector('.fl-roster')") is None, '(b) 정문: 학생 캐릭터 창 없음')
    # 짧게 눌러도(탭) 나가기 확인이 안 뜸 · 반 창은 열림
    pg.locator('#classPlate').click(); pg.wait_for_timeout(500)
    check(pg.locator('.fl-ov').count() == 0 and pg.locator('.cpm-box').count() == 1, '(a) 짧게 누르면 반 창만 열림(확인 없음)')
    check(pg.locator('.cpm-leave').count() == 1, '(a) 반 창에 「반에서 나가기」 단추 있음')
    check(pg.locator('.cpm-foot [data-go=change]').count() == 1 and pg.evaluate("[...document.querySelectorAll('.cpm-foot button')].map(e=>e.innerText)").count('우리 반·사용자 바꾸기') == 1, '(a) 기존 「우리 반·사용자 바꾸기」 그대로')
    pg.screenshot(path=OUT + '/2-jm-modal-leave-btn.png', animations='disabled')
    pg.locator('.cpm-leave').click(); pg.wait_for_timeout(400)
    check(pg.locator('.fl-ov').count() == 1, '(a) 「반에서 나가기」를 눌러도 바로 안 지워지고 확인이 뜸')
    check(pg.evaluate("localStorage.getItem('jm-weather.tt.class')") is not None, '(a) 확인 전에는 반 값이 그대로')
    pg.screenshot(path=OUT + '/3-jm-confirm.png', animations='disabled')
    dlg_btn(pg, 'no')
    check(pg.evaluate("localStorage.getItem('jm-weather.tt.class')") is not None and pg.locator('.fl-ov').count() == 0, '(a) 「그대로 있기」 → 반 유지')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    # 반복: 꾹 누르기 → 확인 → 미설정
    for i in range(3):
        if pg.locator('#modalBox .cpm-box, .cpm-box').count(): pg.evaluate("window.JMBoard && JMBoard.closeModal && JMBoard.closeModal()")
        pg.wait_for_timeout(200)
        if i == 0: pg.evaluate("localStorage.setItem('jm-weather.msg.name','초3-2');localStorage.setItem('jm-weather.msg.kind','class');localStorage.setItem('jm-weather.msg.auto','1')")
        if i == 1: pg.evaluate("localStorage.setItem('jm-weather.msg.name','우리 이름');localStorage.setItem('jm-weather.msg.kind','class');localStorage.removeItem('jm-weather.msg.auto')")
        hold(pg, ms=1000)
        check(pg.locator('.fl-ov').count() == 1 and pg.evaluate("document.getElementById('modal').hidden"), '(a) 꾹 누르기 %d: 확인 창만 뜨고 반 창은 안 열림' % (i + 1))
        check(pg.evaluate("localStorage.getItem('jm-weather.tt.class')") is not None, '(a) 확인 전 반 값 그대로 %d' % (i + 1))
        dlg_btn(pg, 'yes'); pg.wait_for_timeout(500)
        ks = pg.evaluate(KEYS)
        check('jm-weather.tt.class' not in ks and 'jm-weather.user.v1' not in ks and not [k for k in ks if 'flag.' in k], '(a) 나간 뒤 반·사용자 값 없음 %d: %s' % (i + 1, [k for k in ks if 'class' in k or 'user' in k or 'flag' in k]))
        if i == 0: check(pg.evaluate("localStorage.getItem('jm-weather.msg.name')") is None, '(a) 메시지함의 자동 반 이름도 지워짐')
        if i == 1: check(pg.evaluate("localStorage.getItem('jm-weather.msg.name')") == '우리 이름', '(a) 손으로 정한 메시지함 이름은 그대로')
        t = plate_text(pg)
        check('우리 반을' in t, '(a) 깃발이 「우리 반을 입력해요」로 돌아옴 %d: %r' % (i + 1, t))
        if i == 0: pg.screenshot(path=OUT + '/4-jm-after-leave.png', animations='disabled')
        # 다시 설정(기존 흐름): 저장값을 넣고 이벤트
        pg.evaluate("localStorage.setItem('jm-weather.tt.class', JSON.stringify({course:'초등',grade:3,classNo:2,nickname:''})); window.dispatchEvent(new CustomEvent('jm-tt-class'))"); pg.wait_for_timeout(500)
        check('우리 반을' not in plate_text(pg), '(a) 다시 설정하면 깃발이 반으로 %d' % (i + 1))
    # 교과 선생님도 나가기
    pg.evaluate("localStorage.removeItem('jm-weather.tt.class'); localStorage.setItem('jm-weather.user.v1', JSON.stringify({v:1,type:'subject',subj:{course:'초등',subject:'음악',grades:[5,6],nickname:''},homeroom:{course:'초등',grade:3,classNo:2}})); window.dispatchEvent(new CustomEvent('jm-tt-class'))"); pg.wait_for_timeout(500)
    check('음악' in plate_text(pg), '(a) 교과 깃발: ' + plate_text(pg))
    hold(pg); dlg_btn(pg, 'yes'); pg.wait_for_timeout(400)
    ks = pg.evaluate(KEYS)
    check('jm-weather.user.v1' not in ks and '우리 반을' in plate_text(pg), '(a) 교과 선생님도 나가면 미설정, 이전 담임 반 기록(homeroom)까지 지워짐')
    # 미설정 정문: 눌러서 바로 고르기 화면(기존) — 통합교육실 고르기 없음
    pg.locator('#classPlate').click(); pg.wait_for_timeout(900)
    check(pg.locator('.fl-ov').count() == 0 and pg.locator('.ttu-top').count() >= 1, '(b) 정문 미설정: 눌러서 바로 반 고르기(통합교육실 고르기 없음)')
    check(errs == [], '(a) 정문 콘솔 오류 0 ' + str(errs))
    c.close()
    # ───────── (b2) 정문: 프로필에 specialClass 가 있어도 정문은 무시(정문 프로필엔 없음) — 시험용 덧붙임은 배봉에만 걸림
    c = ctxnew(b); pg, errs = open_page(c, JM)
    check(pg.evaluate("JMFlag.rooms().length") == 0 and pg.evaluate("JMFlag.room()") is None, '(b) 정문 JMFlag.rooms() 빈 목록')
    pg.locator('#classPlate').click(); pg.wait_for_timeout(900)
    check(pg.locator('.fl-room').count() == 0, '(b) 정문 미설정 깃발: 통합교육실 선택지 없음')
    c.close()
    # ───────── (c) 배봉(시험용 프로필)
    c = ctxnew(b); pg, errs = open_page(c, BB)
    jm_before = None
    check(pg.evaluate("JMFlag.rooms()") == ['통합교육실1', '통합교육실2'], '(c) 프로필에서 방 2개를 읽음')
    pg.locator('#classPlate').click(); pg.wait_for_timeout(600)
    rooms = pg.evaluate("[...document.querySelectorAll('.fl-room')].map(e=>e.innerText)")
    check(rooms == ['통합교육실1', '통합교육실2'], '(c) 미설정 깃발을 누르면 통합교육실1·2 고르기(한글): %r' % rooms)
    pg.screenshot(path=OUT + '/5-bb-pick.png', animations='disabled')
    for room in ['통합교육실1', '통합교육실2', '통합교육실1']:
        if pg.locator('.fl-ov').count() == 0:
            pg.locator('#classPlate').click(); pg.wait_for_timeout(600)
        pg.locator('.fl-room', has_text=room).click(); pg.wait_for_timeout(700)
        check(pg.evaluate("localStorage.getItem('jm-weather.flag.room')") == json.dumps(room, ensure_ascii=False), '(c) %s 저장(학교 앞말 칸)' % room)
        check(pg.evaluate("JMFlag.room()") == room and room in pg.evaluate("document.getElementById('classPlate').innerHTML + document.getElementById('classPlate').innerText"), '(c) 깃발에 %s 표시' % room)
        check(pg.evaluate("window.JMBoard.modalName()") == 'classplate', '(c) 교실을 고르면 바로 「우리 교실」 창이 열림(캐릭터는 창 안에, 운동장에 따로 없음)')
        n = pg.locator('.fl-roster .fl-st').count()
        check(n == 6, '(c) %s 학생 캐릭터 기본 6명: %d' % (room, n))
        if room == '통합교육실1': pg.screenshot(path=OUT + '/6-bb-room1.png', animations='disabled')
        # 나가기(먼저 「우리 교실」 창을 닫고 깃발을 꾹 눌러요)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(250)
        hold(pg); check(pg.locator('.fl-ov').count() == 1, '(c) 통합교육실 깃발 꾹 누르기 → 확인')
        check(pg.evaluate("JMFlag.room()") == room, '(c) 확인 전에는 그대로')
        dlg_btn(pg, 'yes'); pg.wait_for_timeout(400)
        ks = pg.evaluate(KEYS)
        check(not [k for k in ks if 'flag.' in k or 'tt.class' in k or 'user.v1' in k] and pg.evaluate("document.querySelector('.fl-roster')") is None and '우리 반을' in plate_text(pg), '(c) 나가면 미설정·캐릭터 사라짐·저장 잔여 없음 %s' % [k for k in ks if 'flag' in k])
    # 다시 통합교육실1 설정 → 학생 수 1~8, 원반
    pg.locator('#classPlate').click(); pg.wait_for_timeout(500); pg.locator('.fl-room', has_text='통합교육실1').click(); pg.wait_for_timeout(600)
    sc = lambda: pg.locator('.fl-roster .fl-st').count()
    def setcount(n):
        open_room(pg)
        pg.locator('.cpm-change', has_text='학생 수 바꾸기').click(); pg.wait_for_timeout(400)
        pg.locator('.fl-ov [data-fl="n%d"]' % n).click(); pg.wait_for_timeout(300)
        # 학생 수를 고르면 「우리 교실」 창이 바로 다시 열려요(그대로 둬요)
    nums = pg.evaluate("1")
    # 원반 정하기: 3번 → 3학년 2반 (교실을 고른 뒤라 「우리 교실」 창이 이미 열려 있어요)
    pg.locator('.fl-roster [data-no="3"]').click(); pg.wait_for_timeout(400)
    pg.locator('.fs-b[data-fs="ban"]').click(); pg.wait_for_timeout(300)
    check(pg.locator('.fl-ov [data-fl="save"]').is_disabled(), '(c) 학년·반을 다 고르기 전엔 정하기가 눌리지 않음')
    pg.locator('.fl-ov [data-fl="g3"]').click(); pg.wait_for_timeout(200)
    pg.locator('.fl-ov [data-fl="c2"]').click(); pg.wait_for_timeout(200)
    pg.screenshot(path=OUT + '/7-bb-student-pick.png', animations='disabled')
    check(pg.evaluate("JSON.parse(localStorage.getItem('jm-weather.flag.students')||'null')") is None, '(c) 정하기 누르기 전에는 저장 안 됨')
    pg.locator('.fl-ov [data-fl="save"]').click(); pg.wait_for_timeout(300)
    st = pg.evaluate("JSON.parse(localStorage.getItem('jm-weather.flag.students'))")
    check(st == {'통합교육실1': {'3': {'g': 3, 'c': 2}}}, '(c) 3번 원반 3-2 저장(번호·학년·반 숫자만): %s' % st)
    check(pg.evaluate("window.JMBoard.modalName()") == 'flagstudent', '(c) 「변경」 전 학생 창이 이미 다시 열려 있음(바로 저장 뒤 자동으로)')
    open_room(pg)
    check('원반 3-2' in pg.locator('.fl-roster [data-no="3"]').inner_text(), '(c) 「우리 교실」 창 캐릭터에 원반 3-2 표시')
    # 변경
    pg.locator('.fl-roster [data-no="3"]').click(); pg.wait_for_timeout(300)
    pg.locator('.fs-b[data-fs="ban"]').click(); pg.wait_for_timeout(300); pg.locator('.fl-ov [data-fl="pick"]').click(); pg.wait_for_timeout(200)
    pg.locator('.fl-ov [data-fl="g5"]').click(); pg.wait_for_timeout(150); pg.locator('.fl-ov [data-fl="c1"]').click(); pg.wait_for_timeout(150); pg.locator('.fl-ov [data-fl="save"]').click(); pg.wait_for_timeout(300)
    open_room(pg)
    check('원반 5-1' in pg.locator('.fl-roster [data-no="3"]').inner_text(), '(c) 원반 바꾸기 5-1')
    # 가는 중
    pg.locator('.fl-roster [data-no="3"]').click(); pg.wait_for_timeout(300)
    pg.locator('.fs-b[data-fs="ban"]').click(); pg.wait_for_timeout(300); pg.locator('.fl-ov [data-fl="away"]').click(); pg.wait_for_timeout(300)
    open_room(pg)
    check('→ 5-1' in pg.locator('.fl-roster [data-no="3"]').inner_text() and pg.locator('.fl-roster .away').count() == 1, '(c) 원반 수업 가는 중 표시')
    pg.screenshot(path=OUT + '/8-bb-away.png', animations='disabled')
    # 8번까지 늘리기: 슬롯 8 · 8번 원반 · 줄였다 늘리면 남아 있음
    setcount(8); check(sc() == 8, '(c) 8명까지 늘림: %d' % sc())
    pg.locator('.fl-roster [data-no="8"]').click(); pg.wait_for_timeout(300); pg.locator('.fs-b[data-fs="ban"]').click(); pg.wait_for_timeout(300)
    pg.locator('.fl-ov [data-fl="g1"]').click(); pg.wait_for_timeout(150); pg.locator('.fl-ov [data-fl="c3"]').click(); pg.wait_for_timeout(150); pg.locator('.fl-ov [data-fl="save"]').click(); pg.wait_for_timeout(300)
    open_room(pg)
    pg.screenshot(path=OUT + '/9-bb-8students.png', animations='disabled')
    # 8명 서로 구분(번호·색·모양) — 실제 그림(.fs-img, src)과 색깔 캐릭터(.fl-char, svg 내용)가 섞여 있을 수 있어요
    sig = pg.evaluate("[...document.querySelectorAll('.fl-roster .fl-char, .fl-roster .fs-img')].map(s=>s.tagName==='IMG'?s.getAttribute('src'):s.innerHTML)")
    check(len(sig) == 8 and len(set(sig)) == 8, '(c) 캐릭터 8명이 서로 다른 그림')
    setcount(2); check(sc() == 2, '(c) 2명으로 줄임: %d' % sc())
    st = pg.evaluate("JSON.parse(localStorage.getItem('jm-weather.flag.students'))")
    check('8' in st['통합교육실1'] and '3' in st['통합교육실1'], '(c) 줄여도 가려진 3번·8번 원반 값은 남아 있음')
    setcount(8); check('원반 1-3' in pg.locator('.fl-roster [data-no="8"]').inner_text(), '(c) 다시 8명으로 늘리면 8번 원반이 그대로 돌아옴')
    # 원반 지우기: 확인 필요
    pg.locator('.fl-roster [data-no="8"]').click(); pg.wait_for_timeout(300); pg.locator('.fs-b[data-fs="ban"]').click(); pg.wait_for_timeout(300); pg.locator('.fl-ov [data-fl="del"]').click(); pg.wait_for_timeout(300)
    check('1' in pg.evaluate("localStorage.getItem('jm-weather.flag.students')"), '(c) 지우기 첫 단추만으로는 안 지워짐')
    pg.locator('.fl-ov [data-fl="back"]').click(); pg.wait_for_timeout(300)
    open_room(pg)
    check('원반 1-3' in pg.locator('.fl-roster [data-no="8"]').inner_text(), '(c) 「그대로 두기」 → 유지')
    pg.locator('.fl-roster [data-no="8"]').click(); pg.wait_for_timeout(300); pg.locator('.fs-b[data-fs="ban"]').click(); pg.wait_for_timeout(300); pg.locator('.fl-ov [data-fl="del"]').click(); pg.wait_for_timeout(300); pg.locator('.fl-ov [data-fl="del2"]').click(); pg.wait_for_timeout(300)
    open_room(pg)
    check('＋원반' in pg.locator('.fl-roster [data-no="8"]').inner_text(), '(c) 확인 뒤 원반 지워짐(해제)')
    # 저장소에 이름 같은 것 없음: 값은 숫자·방 이름뿐
    raw = pg.evaluate(RAW); flag = {k: v for k, v in raw.items() if 'flag.' in k}
    old_keys = {k: v for k, v in flag.items() if k.split(':')[-1] in ('jm-weather.flag.room', 'jm-weather.flag.counts', 'jm-weather.flag.students', 'jm-weather.flag.away')}
    check(all(re.fullmatch(r'[\{\}\[\]":,\d\-gc통합교육실 ]*', v) for v in old_keys.values()), '(c) 저장값(원반·인원)에 방 이름·숫자만 있음: %s' % old_keys)
    sel_key = next((v for k, v in flag.items() if k.split(':')[-1] == 'jm-weather.flag.sel'), None)
    check(sel_key is None or re.fullmatch(r'\{"r":"[^"\\]*","no":\d+\}', sel_key), '(c) 지금 보는 친구 저장값은 방 이름·번호뿐(별명 없음): %s' % sel_key)
    real = pg.evaluate("(()=>{const f=document.createElement('iframe');f.style.display='none';document.body.appendChild(f);const ls=f.contentWindow.localStorage,o=[];for(let i=0;i<ls.length;i++)o.push(ls.key(i));f.remove();return o})()")
    fk = [k for k in real if 'flag.' in k]
    check(fk and all(k.startswith('jm.sch.baebong:') for k in fk), '(c) 진짜 저장소의 통합교육실 키는 모두 배봉 앞말: %s' % fk)
    # 터치 크기
    open_room(pg)
    sizes = min_touch(pg, '.fl-roster .fl-st')
    check(sizes and min(sizes) >= 44, '(c) 학생 단추 크기 ≥44: %s' % sizes)
    pg.locator('.fl-roster [data-no="2"]').click(); pg.wait_for_timeout(300)
    sizes = min_touch(pg, '.fs-box button')
    check(sizes and min(sizes) >= 44, '(c) 학생 창 단추 크기 \u2265 44: %s' % sizes)
    pg.locator('.fs-b[data-fs="ban"]').click(); pg.wait_for_timeout(300)
    sizes = min_touch(pg, '.fl-ov button')
    check(sizes and min(sizes) >= 44, '(c) 창 단추 크기 ≥44: %s' % sizes)
    pg.keyboard.press('Escape')
    # 방을 바꾸면 이전 방 학생 설정 지워짐
    hold(pg); dlg_btn(pg, 'yes'); pg.wait_for_timeout(300)
    # 정문 값과 섞이지 않음: 같은 브라우저 컨텍스트 새 탭에서 정문 열기
    jm = c.new_page(); jm.goto(JM); jm.wait_for_timeout(2500)
    check(jm.evaluate("JMFlag.rooms().length") == 0 and jm.evaluate("JMFlag.room()") is None and not [k for k in jm.evaluate(KEYS) if k.startswith('jm-weather.flag.')], '(d) 같은 브라우저의 정문 탭: 정문 칸에는 통합교육실 값 없음(배봉 값은 앞말 칸에만)')
    check(errs == [], '(c) 배봉 콘솔 오류 0 ' + str(errs))
    c.close()
    # ───────── (d) 해제가 다른 학교 반 설정을 지우지 않음: 배봉 반 설정이 정문 해제에 영향 없음, 반대도
    c = ctxnew(b)
    pg, e1 = open_page(c, JM); pg.evaluate("localStorage.setItem('jm-weather.tt.class', JSON.stringify({course:'초등',grade:6,classNo:1,nickname:''}))")
    pb, e2 = open_page(c, BB); pb.evaluate("localStorage.setItem('jm-weather.tt.class', JSON.stringify({course:'초등',grade:2,classNo:1,nickname:''}))")
    pg.reload(); pg.wait_for_timeout(3000); hold(pg); dlg_btn(pg, 'yes'); pg.wait_for_timeout(300)
    check(pg.evaluate("localStorage.getItem('jm-weather.tt.class')") is None, '(d) 정문 반 해제됨')
    check(pb.evaluate("localStorage.getItem('jm-weather.tt.class')") is not None, '(d) 배봉 반 설정은 그대로(정문 해제가 안 지움)')
    pb.reload(); pb.wait_for_timeout(3000); hold(pb); dlg_btn(pb, 'yes'); pb.wait_for_timeout(300)
    check(pb.evaluate("localStorage.getItem('jm-weather.tt.class')") is None and pg.evaluate("1") == 1, '(d) 배봉 해제됨')
    pg.evaluate("localStorage.setItem('jm-weather.tt.class', JSON.stringify({course:'초등',grade:6,classNo:1,nickname:''}))")
    pb.reload(); pb.wait_for_timeout(2500)
    check(pg.evaluate("localStorage.getItem('jm-weather.tt.class')") is not None, '(d) 배봉 해제가 정문 값을 지우지 않음')
    c.close()
    # ───────── 폰 크기·전자칠판 터치
    c = ctxnew(b, 412, 915, touch=True); c.add_init_script(CLS); pg, errs = open_page(c, JM)
    pg.evaluate("window.JMBoard && 1"); box = pg.locator('#classPlate').bounding_box()
    check(box['width'] >= 44 and box['height'] >= 44, '(터치) 폰 크기 깃발 ≥44: %dx%d' % (box['width'], box['height']))
    pg.locator('#classPlate').tap(); pg.wait_for_timeout(600)
    sz = min_touch(pg, '.cpm-leave'); check(sz and min(sz) >= 44, '(터치) 폰 나가기 단추 ≥44: %s' % sz)
    pg.screenshot(path=OUT + '/10-phone-modal.png', animations='disabled')
    pg.locator('.cpm-leave').click(); pg.wait_for_timeout(400)
    sz = min_touch(pg, '.fl-ov button'); check(sz and min(sz) >= 44, '(터치) 폰 확인 창 단추 ≥44: %s' % sz)
    check(errs == [], '(터치) 콘솔 오류 0 ' + str(errs))
    c.close()
    b.close()
print('\n실패 %d건' % len(fails)); [print(' -', f) for f in fails]
sys.exit(1 if fails else 0)
