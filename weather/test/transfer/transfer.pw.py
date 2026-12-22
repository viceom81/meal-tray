# 「이 교실 설정 옮기기」 화면 시험(playwright): python3 weather/test/transfer/transfer.pw.py [출력폴더] [--school baebong]
#  ① 선생님 기기: 설정 → 이 교실 설정 옮기기 → 내보내기(파일 내용 확인) → 처음 상태로(2단계) → 반·소리·하루 열기 사라짐 → 가져오기(요약 확인) → 그대로 돌아옴
#  ② 다른 학교 파일은 거절  ③ 선생님 기기가 아니면: 그냥 누르면 안 열리고, 꾹 눌러 확인해도 「처음 상태로」는 안 보임
import os, sys, re, json, mimetypes
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
A = sys.argv[1:]
SCHOOL = A[A.index('--school') + 1] if '--school' in A else ''
pos = [a for i, a in enumerate(A) if not a.startswith('--') and (i == 0 or A[i - 1] != '--school')]
OUT = pos[0] if pos else '/tmp/st_shots'; os.makedirs(OUT, exist_ok=True)
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
Q = ('?school=' + SCHOOL) if SCHOOL else ''
SID = SCHOOL or 'jeongmun'; TAG = '_' + SCHOOL if SCHOOL else ''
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
DAYOPEN = {'v': 2, 'classes': {'초등-6-2': {'sets': [{'id': 's1', 'name': '아침 열기', 'slots': ['calendar', 'dust', None], 'remind': {'on': False, 'time': '09:00'}}], 'current': 's1', 'def': 's1'}}}
SEED = {'jm-weather.tt.class': json.dumps({'course': '초등', 'grade': 6, 'classNo': 2}), 'jm-weather.notices.course': '초등', 'jm-weather.dayopen': json.dumps(DAYOPEN, ensure_ascii=False),
        'jm-weather.soundPrefs': json.dumps({'v': 2, 'master': True, 'ambient': False, 'effect': True, 'voice': True, 'chime': False, 'bell': True, 'volume': 0.35}),
        'jm-weather.flag.students': json.dumps({'r1': {'1': '토끼'}}, ensure_ascii=False), 'jm.level.temp': json.dumps({'level': 3})}
KEEP = {'jm-weather.notices.atk': 'TESTTOKEN-DO-NOT-EXPORT', 'jm-weather.notices.atkExp': '9999999999999', 'jm-weather.ctl.dev': 'devdevdev123', 'jm-tray.level': '2'}
SNAP = "()=>{ const C = JMSettingsTransfer.core, o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (C.classify(k) === 'setting') o[k] = localStorage.getItem(k); } return o; }"
def boot(p, teacher):
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome')
    c = b.new_context(viewport={'width': 1920, 'height': 1080}, service_workers='block', locale='ko-KR', timezone_id='Asia/Seoul', accept_downloads=True)
    c.route('http://wt.test/**', serve)
    c.route(lambda u: not u.startswith('http://wt.test'), lambda r: r.abort())
    pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'net::ERR' not in m.text and 'Failed to load resource' not in m.text else None)
    pg.goto('http://wt.test/weather/index.html' + Q, wait_until='load'); pg.wait_for_timeout(1500)
    pg.evaluate("([s,k,t])=>{ for (const x in s) localStorage.setItem(x, s[x]); for (const x in k) localStorage.setItem(x, k[x]); if (t) localStorage.setItem('jm-weather.adminmode', '1'); else localStorage.removeItem('jm-weather.adminmode'); }", [SEED, KEEP, teacher])
    pg.reload(wait_until='load'); pg.wait_for_timeout(3500)
    return b, pg, errs
def open_panel(pg, hold=False):
    pg.evaluate("()=>{ const m = document.getElementById('sndMenu'); if (m.hidden) document.getElementById('spk').click(); }"); pg.wait_for_timeout(300)
    row = pg.locator('#stRow'); row.scroll_into_view_if_needed()
    if hold:
        bb = row.bounding_box(); pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); pg.mouse.down(); pg.wait_for_timeout(950); pg.mouse.up()
    else: row.click()
    pg.wait_for_timeout(400)
def plate(pg): return pg.evaluate("()=>{ const b = document.querySelector('.cplate'); return b ? { cls: b.className, text: (b.getAttribute('aria-label') || '').slice(0, 40) } : null; }")
with sync_playwright() as p:
    # ── ① 선생님 기기: 내보내기 → 처음 상태로 → 가져오기 ──
    b, pg, errs = boot(p, True)
    before = pg.evaluate(SNAP); pl0 = plate(pg)
    same = lambda snap: all(snap.get(k) == v for k, v in SEED.items() if k != 'jm-weather.dayopen') and '"s1"' in (snap.get('jm-weather.dayopen') or '')   # 하루 열기는 앱이 기본 묶음을 덧붙여 다시 저장해요
    check(same(before), '심어 둔 설정 %d개가 보임(전체 설정 %d개)' % (len(SEED), len(before)))
    open_panel(pg)
    check(pg.locator('.st-ov .st-box').count() == 1 and pg.locator('.st-ov [data-st="reset"]').count() == 1, '선생님 기기: 창이 열리고 「처음 상태로」가 보임')
    check('우리 반 별칭' in pg.locator('.st-ov').inner_text() and '다른 사람에게 보내지 마세요' in pg.locator('.st-ov').inner_text(), '별칭 안내 문구가 보임')
    pg.screenshot(path=os.path.join(OUT, 'st1_home%s.png' % TAG))
    with pg.expect_download() as di: pg.locator('.st-ov [data-st="export"]').click()
    dl = di.value; fpath = os.path.join(OUT, 'export%s.json' % TAG); dl.save_as(fpath)
    text = open(fpath, encoding='utf-8').read(); J = json.loads(text)
    check(re.match(r'^.+상황판-설정-\d{8}\.json$', dl.suggested_filename) and ('정문상황판' in dl.suggested_filename if not SCHOOL else '정문' not in dl.suggested_filename), '파일 이름: ' + dl.suggested_filename)
    check(J['app'] == 'jm-board-settings' and J['school'] == SID and J['cls'] == '초6-2' and J['count'] == len(before), '파일: 학교 %s · 반 %s · 설정 %s개' % (J['school'], J['cls'], J['count']))
    check(J['items'] == before, '파일의 설정 = 화면의 설정(글자 그대로)')
    leaks = [v for v in ['TESTTOKEN', 'devdevdev123', 'adminmode', 'atk', 'jm-tray', 'jm-env', 'jm-weather-api', 'usage.v1', 'ctl.dev', 'jm.sch.'] if v in text]
    check(not leaks, '파일에 민감 값·캐시·다른 앱 열쇠 없음 %s' % leaks)
    pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(OUT, 'st2_exported%s.png' % TAG))
    # 처음 상태로(2단계)
    pg.locator('.st-ov [data-st="reset"]').click(); pg.wait_for_timeout(200)
    check('먼저 「내보내기」' in pg.locator('.st-ov').inner_text(), '1단계 확인 창')
    pg.screenshot(path=os.path.join(OUT, 'st3_reset1%s.png' % TAG))
    pg.locator('.st-ov [data-st="next"]').click(); pg.wait_for_timeout(200)
    check('되돌릴 수 없어요' in pg.locator('.st-ov').inner_text() and '초6-2' in pg.locator('.st-ov').inner_text(), '2단계 확인 창(반 이름·되돌릴 수 없음)')
    check(pg.evaluate(SNAP) == before, '2단계 확인 전에는 아무것도 안 지워짐')
    pg.screenshot(path=os.path.join(OUT, 'st4_reset2%s.png' % TAG))
    with pg.expect_navigation(wait_until='load', timeout=10000): pg.locator('.st-ov [data-st="go"]').click()
    pg.wait_for_timeout(3500)
    after = pg.evaluate(SNAP); pl1 = plate(pg)
    gone = [k for k in SEED if k in after and not (k == 'jm-weather.dayopen' and '"s1"' not in after[k])]   # 하루 열기는 새로 열면 기본 묶음이 다시 생겨요(심어 둔 s1 은 없어야 해요)
    check(not gone, '처음 상태로: 심어 둔 설정이 모두 사라짐 %s (남은 설정 %d개: %s)' % (gone, len(after), sorted(after)[:6]))
    lab = pg.evaluate("()=>({ lab: window.JMClassUser ? JMClassUser.statLabel() : null, cls: localStorage.getItem('jm-weather.tt.class'), vol: document.getElementById('sndVol').value })")
    check(not lab['cls'] and not lab['lab'] and str(lab['vol']) == '70', '반이 비고 소리 크기가 기본(70)으로: %s' % lab)
    kept = pg.evaluate("(k)=>Object.keys(k).every(x=>localStorage.getItem(x)===k[x]) && localStorage.getItem('jm-weather.adminmode')==='1'", KEEP)
    check(kept, '로그인 열쇠·기기 난수·선생님 기기 표시·다른 앱 열쇠는 그대로')
    pg.screenshot(path=os.path.join(OUT, 'st5_after_reset%s.png' % TAG))
    # ② 다른 학교 파일 거절
    other = dict(J); other['school'] = 'baebong' if SID == 'jeongmun' else 'jeongmun'; other['schoolName'] = '다른 학교'
    op = os.path.join(OUT, 'other%s.json' % TAG); open(op, 'w', encoding='utf-8').write(json.dumps(other, ensure_ascii=False))
    open_panel(pg); pg.locator('.st-ov .st-file').set_input_files(op); pg.wait_for_timeout(500)
    check('다른 학교의 설정 파일' in pg.locator('.st-ov').inner_text() and pg.locator('.st-ov [data-st="go"]').count() == 0, '다른 학교 파일은 거절(안내만)')
    check(pg.evaluate(SNAP) == after, '거절 뒤 설정 그대로')
    pg.screenshot(path=os.path.join(OUT, 'st6_other_school%s.png' % TAG))
    bad = os.path.join(OUT, 'bad.json'); open(bad, 'w').write('{"app":"jm-calboard","events":[]}')
    pg.locator('.st-ov .st-file').set_input_files(bad); pg.wait_for_timeout(400)
    check('상황판 설정 파일이 아니에요' in pg.locator('.st-ov').inner_text(), '엉뚱한 파일은 거절')
    # 가져오기
    pg.locator('.st-ov .st-file').set_input_files(fpath); pg.wait_for_timeout(500)
    t = pg.locator('.st-ov').inner_text()
    check('이 파일로 바꿀까요' in t and '초6-2' in t and ('%d개' % len(before)) in t, '가져오기 요약: 반 초6-2 · %d개' % len(before))
    check(pg.evaluate(SNAP) == after, '확인 전에는 아무것도 안 바뀜')
    pg.screenshot(path=os.path.join(OUT, 'st7_import_confirm%s.png' % TAG))
    with pg.expect_navigation(wait_until='load', timeout=10000): pg.locator('.st-ov [data-st="go"]').click()
    pg.wait_for_timeout(3500)
    back = pg.evaluate(SNAP); pl2 = plate(pg)
    diff = sorted(k for k in set(before) | set(back) if before.get(k) != back.get(k))
    check(same(back), '가져오기: 반·소리·하루 열기·별칭·단계가 그대로 돌아옴')
    check(not [k for k in diff if k in before], '내보낸 설정 전부 같은 값으로 돌아옴(달라진 것: %s)' % diff)
    check(pl2 == pl0, '반 명패가 처음과 같음: %s' % pl2)
    snd = pg.evaluate("()=>{ const m = document.getElementById('sndMenu'); if (m.hidden) document.getElementById('spk').click(); const o = {}; m.querySelectorAll('[data-k]').forEach(e => o[e.dataset.k] = e.classList.contains('on')); o.vol = document.getElementById('sndVol').value; return o; }")
    check(snd.get('ambient') is False and snd.get('chime') is False and snd.get('voice') is True and snd.get('effect') is True and str(snd.get('vol')) == '35', '소리 설정 화면이 돌아옴: %s' % snd)
    do = pg.evaluate("()=>JSON.parse(localStorage.getItem('jm-weather.dayopen')).classes['초등-6-2'].sets.find(x => x.id === 's1').slots")
    check(do == ['calendar', 'dust', None], '하루 열기 구성이 돌아옴: %s' % do)
    pg.screenshot(path=os.path.join(OUT, 'st8_after_import%s.png' % TAG))
    check(not errs, '① 콘솔·화면 오류 0건 %s' % errs[:2])
    b.close()
    # ── ③ 선생님 기기가 아님 ──
    b, pg, errs = boot(p, False)
    check(pg.evaluate("()=>document.documentElement.classList.contains('jm-gate-lock')"), '잠금 상태(선생님 기기 아님)')
    pl = plate(pg); check(pl and 'set' in pl['cls'].split() and '6학년 2반' in pl['text'], '반 명패에 반이 보임: %s' % pl)
    open_panel(pg)
    check(pg.locator('.st-ov').count() == 0 and pg.locator('.ag-ov').count() == 0, '그냥 누르면 안 열림')
    check('꾹' in pg.locator('#stRow').inner_text(), '줄에 「선생님은 꾹 눌러요」 안내')
    open_panel(pg, hold=True)
    check(pg.locator('.ag-ov').count() == 1 and pg.locator('.st-ov').count() == 0, '꾹 누르면 「선생님이세요?」 확인')
    pg.screenshot(path=os.path.join(OUT, 'st9_gate%s.png' % TAG))
    pg.locator('.ag-ov [data-ag="yes"]').click(); pg.wait_for_timeout(300)
    check(pg.locator('.st-ov [data-st="export"]').count() == 1 and pg.locator('.st-ov [data-st="import"]').count() == 1 and pg.locator('.st-ov [data-st="reset"]').count() == 0, '확인 뒤: 내보내기·가져오기만, 「처음 상태로」는 없음')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    check(pg.locator('.st-ov').count() == 0, 'Esc 로 닫힘')
    check(not errs, '③ 콘솔·화면 오류 0건 %s' % errs[:2])
    b.close()
print('FAILED: %d' % len(fails) if fails else 'ALL OK')
sys.exit(1 if fails else 0)
