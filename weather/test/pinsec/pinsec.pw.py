# 관리자 번호·로그인 열쇠 보안 고침 화면 시험(playwright): python3 weather/test/pinsec/pinsec.pw.py [출력폴더]
#  · 옛 서버(다시 배포하기 전)와 새 서버 둘 다에서 짧은 옛 번호로 들어가지는지 · 「번호가 짧아요」 안내 · 번호가 주소에 실리는지
#  · 로그인 열쇠 7일 · 「이 기기에서 로그아웃」 · 배봉초(기기 안 관리 번호) 새 번호 8자리
# 진짜 서버에는 아무것도 보내지 않아요(가짜 Apps Script 를 page.route 로 흉내). 시험 번호는 모두 지어낸 값이에요.
import os, sys, json, mimetypes, time
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/pinsec'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
os.makedirs(OUT, exist_ok=True)
BASE = 'https://wt.test/weather/index.html'
SHORT, LONG, MIXED = '2468', '86420975', 'ab12cd34ef'
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
def serve(route):
    u = route.request.url.split('?')[0].replace('https://wt.test', '')
    fp = ROOT + u
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')

class Gas:
    """가짜 Apps Script 웹 앱. new=False 는 다시 배포하기 전의 옛 서버(read·msgCaps 를 몰라요)."""
    def __init__(self, new, pin): self.new = new; self.pin = pin; self.log = []; self.sess = {}; self.n = 0
    def admin(self): return {'ok': True, 'mode': 'admin', 'items': [], 'sheetUrl': '', 'courses': [], 'kinds': []}
    def read(self, q):
        if q.get('action') == 'evtGet': return {'ok': True, 'kind': 'evt', 'items': [], 'types': []} if q.get('pin') == self.pin or not q.get('pin') else {'ok': False, 'error': 'pin'}
        if q.get('action') in ('ctlGet', 'visitGet', 'visitHit'): return {'ok': True, 'same': True, 'v': 1, 'today': 1, 'total': 1}
        m = q.get('mode', 'student')
        if m == 'student': return {'ok': True, 'mode': 'student', 'items': []}
        if q.get('pin') != self.pin: return {'ok': False, 'error': 'pin', 'message': '관리자 비밀번호가 맞지 않아요.'}
        return self.admin()
    def handle(self, route):
        rq = route.request; url = rq.url; H = {'access-control-allow-origin': '*'}
        if rq.method == 'GET':
            q = {k: v[0] for k, v in parse_qs(urlparse(url).query).items()}
            self.log.append(('GET', url, ''))
            j = self.read(q); cb = q.get('callback')
            if cb: route.fulfill(status=200, body=cb + '(' + json.dumps(j) + ');', content_type='text/javascript', headers=H); return
            route.fulfill(status=200, body=json.dumps(j), content_type='application/json', headers=H); return
        body = rq.post_data or '{}'; self.log.append(('POST', url, body)); b = json.loads(body); a = b.get('action', '')
        if a == 'msgCaps': j = {'ok': True, 'caps': {'read': 1, 'pinMin': 8, 'sessDays': 7}} if self.new else {'ok': False, 'error': 'action', 'message': '모르는 동작이에요.'}
        elif a == 'read': j = self.read(b.get('q') or {}) if self.new else ({'ok': False, 'error': 'action'} if (b.get('q') or {}).get('pin') == self.pin else {'ok': False, 'error': 'pin'})
        elif a == 'msgLogin':
            if b.get('pin') != self.pin: j = {'ok': False, 'error': 'pin', 'message': '비밀번호가 맞지 않아요.'}
            else:
                self.n += 1; k = ('k%039d' % self.n); self.sess[k] = 1
                j = {'ok': True, 'atk': k, 'expires': int(time.time() * 1000) + 30 * 86400000, 'days': 30, 'rev': '1'}  # 옛 서버처럼 30일을 줘도 화면은 7일만
        elif a == 'msgLogout': self.sess.pop(b.get('atk'), None); j = {'ok': True}
        elif a.startswith('msgAdmin'): j = {'ok': True, 'rev': '1', 'users': {}, 'msgs': [], 'unread': 0, 'fb': [], 'fbUnread': 0} if b.get('atk') in self.sess else {'ok': False, 'error': 'auth'}
        elif a == 'msgMine': j = {'ok': True, 'rev': '1', 'msgs': [], 'registered': False}
        elif a == 'noteList': j = {'ok': True, 'rev': '1', 'notes': []}
        else: j = {'ok': True}
        route.fulfill(status=200, body=json.dumps(j), content_type='application/json', headers=H)
    def with_pin(self, pin): return [x for x in self.log if pin in x[1]]          # 번호가 주소에 실린 요청
    def posts(self, action): return [x for x in self.log if x[0] == 'POST' and ('"action":"%s"' % action) in x[2].replace(' ', '')]

def mk(p, gas):
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
    ctx = b.new_context(viewport={'width': 1920, 'height': 1080}, service_workers='block')
    ctx.route('https://wt.test/**', serve)
    ctx.route(lambda u: u.startswith('https://script.google.com/') or u.startswith('https://script.googleusercontent.com/'), gas.handle)
    ctx.route(lambda u: not u.startswith('https://wt.test') and not u.startswith('https://script.google'), lambda r: r.abort())
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('dialog', lambda d: d.accept())
    return b, ctx, pg, errs
def ev(pg, js): return pg.evaluate(js)
def vis(pg, sel): return pg.evaluate("(s)=>{var e=document.querySelector(s);if(!e)return false;var r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.display!=='none'&&c.visibility!=='hidden'&&!e.hidden}", sel)
def gate_login(pg, pin, keep=False):
    ev(pg, "NoticeAdmin.open()"); pg.wait_for_selector('#admPin', state='visible')
    ev(pg, "document.getElementById('admKeep').checked=%s" % ('true' if keep else 'false'))
    pg.fill('#admPin', pin); pg.click('.gate-key.main')
def wait_main(pg, ms=9000):
    try: pg.wait_for_selector('#admMain', state='visible', timeout=ms); return True
    except Exception: return False

def jeongmun(p, new):
    tag = '새 서버' if new else '옛 서버'
    gas = Gas(new, SHORT); b, ctx, pg, errs = mk(p, gas)
    pg.goto(BASE + '?date=2026-12-04&time=10:00&sw=off'); pg.wait_for_timeout(3500)
    # 1) 예전 짧은 번호로 들어가기
    gate_login(pg, SHORT)
    check(wait_main(pg), f'{tag}: 예전 4자리 번호로 관리 화면에 들어가요')
    check(vis(pg, '#admWeak') and '8자리' in ev(pg, "document.getElementById('admWeakText').textContent"), f'{tag}: 「번호가 짧아요」 안내가 보여요')
    check(SHORT not in ev(pg, "document.getElementById('adm').innerText") and SHORT not in ev(pg, "JSON.stringify(Object.assign({},localStorage))+JSON.stringify(Object.assign({},sessionStorage))"), f'{tag}: 번호가 화면·저장소에 남지 않아요')
    pg.wait_for_timeout(2500); pg.screenshot(path=f'{OUT}/{"new" if new else "old"}_weak.png')
    if new:
        check(len(gas.with_pin(SHORT)) == 0, f'{tag}: 번호가 주소(GET)에 한 번도 실리지 않아요')
        check(len(gas.posts('read')) >= 1, f'{tag}: 번호는 본문(POST read)으로 가요')
    else:
        check(len(gas.posts('read')) == 0, f'{tag}: 번호를 실은 POST 를 보내지 않아요(옛 서버가 틀린 횟수로 세지 않게)')
        check(len(gas.with_pin(SHORT)) == 1, f'{tag}: 예전처럼 GET 으로 한 번만 확인해요')
    check(len(gas.posts('msgCaps')) == 1, f'{tag}: 서버에 묻기(msgCaps)는 한 번')
    pg.click('#admWeakOk'); check(not vis(pg, '#admWeak'), f'{tag}: 「알겠어요」를 누르면 안내가 사라져요')
    ev(pg, "NoticeAdmin.close(true)")
    # 2) 틀린 번호: 한 번만 보내요
    n0 = len(gas.log); gate_login(pg, '99990000'); pg.wait_for_timeout(1500)
    sent = [x for x in gas.log[n0:] if '99990000' in x[1] or '99990000' in x[2]]
    check(len(sent) == 1 and '달라요' in ev(pg, "document.getElementById('admLoginMsg').textContent"), f'{tag}: 틀린 번호는 한 번만 보내고 「달라요」')
    ev(pg, "NoticeAdmin.close(true)")
    # 3) 8자리 이상(글자 섞음)이면 안내 없음
    gas.pin = MIXED; gate_login(pg, MIXED)
    check(wait_main(pg) and not vis(pg, '#admWeak'), f'{tag}: 8자리 이상(영어 글자 섞음) 번호는 안내 없이 들어가요')
    ev(pg, "NoticeAdmin.close(true)")
    # 4) 메시지함 로그인 열쇠: 받은 시각 저장 · 7일 · 로그아웃
    gas.pin = SHORT
    ev(pg, "MsgBox.note.login('%s')" % SHORT); pg.wait_for_timeout(1200)
    at = ev(pg, "+localStorage.getItem('jm-weather.msg.atkAt')||+Object.keys(localStorage).filter(k=>/atkAt$/.test(k)).map(k=>localStorage.getItem(k))[0]||0")
    check(ev(pg, "MsgBox.isAdmin()") and abs(at - time.time() * 1000) < 60000, f'{tag}: 로그인하면 열쇠 받은 시각을 같이 적어요')
    K = ev(pg, "Object.keys(localStorage).filter(k=>/atkAt$/.test(k))[0]").replace('atkAt', '')
    check(not any(SHORT in x[1] for x in gas.posts('msgLogin')), f'{tag}: 메시지함 로그인 번호는 본문으로만')
    ev(pg, "NoticeAdmin.open()"); pg.wait_for_timeout(400)
    check(vis(pg, '#admSignOut'), f'{tag}: 관리 화면에 「이 기기에서 로그아웃」이 보여요')
    pg.screenshot(path=f'{OUT}/{"new" if new else "old"}_signout.png')
    n0 = len(gas.posts('msgLogout')); pg.click('#admSignOut'); pg.wait_for_timeout(800)
    check(not ev(pg, "MsgBox.isAdmin()") and ev(pg, "(k)=>!localStorage.getItem(k+'atk')&&!localStorage.getItem(k+'atkAt')&&!localStorage.getItem(k+'atkExp')") if False else (not ev(pg, "MsgBox.isAdmin()") and pg.evaluate("(k)=>!localStorage.getItem(k+'atk')&&!localStorage.getItem(k+'atkAt')&&!localStorage.getItem(k+'atkExp')", K)), f'{tag}: 로그아웃하면 열쇠가 이 기기에서 지워져요')
    check(len(gas.posts('msgLogout')) == n0 + 1 and not ev(pg, "JMAdminMode.on()"), f'{tag}: 서버에도 지워 달라고 알리고 관리자 모드도 꺼요')
    # 5) 받은 지 8일 된 열쇠 → 다시 열면 지워져요
    ev(pg, "MsgBox.note.login('%s')" % SHORT); pg.wait_for_timeout(1000)
    pg.evaluate("(k)=>localStorage.setItem(k+'atkAt', String(Date.now()-8*86400000))", K)
    pg.reload(); pg.wait_for_timeout(3000)
    check(not ev(pg, "MsgBox.isAdmin()") and pg.evaluate("(k)=>!localStorage.getItem(k+'atk')", K), f'{tag}: 받은 지 7일이 지난 열쇠는 스스로 지워요')
    # 6) 예전에 저장된 열쇠(받은 시각 없음) → 그대로 쓰고, 지금을 받은 시각으로 적어요
    ev(pg, "MsgBox.note.login('%s')" % SHORT); pg.wait_for_timeout(1000)
    pg.evaluate("(k)=>localStorage.removeItem(k+'atkAt')", K)
    pg.reload(); pg.wait_for_timeout(3000)
    at2 = pg.evaluate("(k)=>+localStorage.getItem(k+'atkAt')||0", K)
    check(ev(pg, "MsgBox.isAdmin()") and abs(at2 - time.time() * 1000) < 60000, f'{tag}: 예전 열쇠(받은 시각 없음)는 그대로 쓰고 오늘부터 7일을 세요')
    # 7) 켜 둔 채로 7일이 지나면(확인 때) 로그아웃
    pg.evaluate("(k)=>localStorage.setItem(k+'atkAt', String(Date.now()-7*86400000-5000))", K)
    ev(pg, "MsgBox.poll()"); pg.wait_for_timeout(800)
    check(not ev(pg, "MsgBox.isAdmin()"), f'{tag}: 켜 둔 채 7일이 지나면 다음 확인 때 로그아웃돼요')
    check(len(errs) == 0, f'{tag}: 화면 오류 0건 ({errs[:2]})')
    b.close()

def baebong(p):
    gas = Gas(True, SHORT); b, ctx, pg, errs = mk(p, gas)
    pg.goto(BASE + '?school=baebong&date=2026-12-04&time=10:00&sw=off'); pg.wait_for_timeout(3500)
    ev(pg, "NoticeAdmin.open()"); pg.wait_for_selector('#admPin', state='visible')
    check('8자리 이상' in ev(pg, "document.querySelector('#adm .gate-note').textContent"), '배봉초: 처음 설정 안내에 「8자리 이상」')
    pg.fill('#admPin', '123456'); pg.click('.gate-key.main'); pg.wait_for_timeout(300)
    check('8자리 이상' in ev(pg, "document.getElementById('admLoginMsg').textContent") and not ev(pg, "Object.keys(localStorage).some(k=>/admin\\.localPin$/.test(k))"), '배봉초: 새 번호 6자리는 거절(저장 안 됨)')
    pg.fill('#admPin', LONG); pg.click('.gate-key.main'); pg.wait_for_timeout(300)
    pg.fill('#admPin', LONG); pg.click('.gate-key.main')
    check(wait_main(pg) and not vis(pg, '#admWeak'), '배봉초: 8자리 새 번호를 두 번 넣으면 들어가요(안내 없음)')
    LK = ev(pg, "Object.keys(localStorage).filter(k=>/admin\\.localPin$/.test(k))[0]")
    check(bool(LK) and LONG not in ev(pg, "JSON.stringify(Object.assign({},localStorage))"), '배봉초: 기기에는 번호가 아니라 해시만')
    ev(pg, "JMAdminMode.off(); NoticeAdmin.close(true)")
    # 예전에 정한 4자리 번호(해시)를 심고 → 들어가기 → 안내 → 지금 바꾸기
    pg.evaluate("""async ([k, pin]) => { const s='00112233445566778899aabb'; const d=await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s+':'+pin)); const h=[...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,'0')).join(''); localStorage.setItem(k, JSON.stringify({s:s,h:h,at:1})); }""", [LK, SHORT])
    gate_login(pg, SHORT)
    check(wait_main(pg) and vis(pg, '#admWeak') and vis(pg, '#admWeakChange'), '배봉초: 예전 4자리 번호로 들어가지고, 「번호가 짧아요 · 지금 바꾸기」가 보여요')
    pg.screenshot(path=f'{OUT}/baebong_weak.png')
    pg.click('#admWeakChange'); pg.wait_for_selector('#admPin', state='visible')
    old = pg.evaluate("(k)=>localStorage.getItem(k)", LK)
    pg.fill('#admPin', SHORT); pg.click('.gate-key.main'); pg.wait_for_timeout(300)
    check(pg.evaluate("(k)=>localStorage.getItem(k)", LK) == old and '8자리 이상' in ev(pg, "document.getElementById('admLoginMsg').textContent"), '배봉초: 바꿀 때도 짧은 번호는 거절(옛 번호 그대로)')
    pg.fill('#admPin', MIXED); pg.click('.gate-key.main'); pg.wait_for_timeout(300)
    pg.fill('#admPin', MIXED); pg.click('.gate-key.main')
    check(wait_main(pg) and pg.evaluate("(k)=>localStorage.getItem(k)", LK) != old and not vis(pg, '#admWeak'), '배봉초: 새 번호(글자 섞음)로 바뀌어요')
    ev(pg, "JMAdminMode.off(); NoticeAdmin.close(true)")
    gate_login(pg, SHORT); pg.wait_for_timeout(600)
    check(not vis(pg, '#admMain'), '배봉초: 바꾼 뒤에는 옛 번호로 못 들어가요')
    ev(pg, "NoticeAdmin.close(true)"); gate_login(pg, MIXED)
    check(wait_main(pg), '배봉초: 새 번호로 들어가요')
    real = [i['name'] for o in ctx.storage_state()['origins'] for i in o['localStorage']]  # 앞말을 붙이기 전의 진짜 저장 칸 이름
    check('jm-weather.admin.localPin' not in real and any(k.endswith('admin.localPin') for k in real), '배봉초: 관리 번호가 정문 저장 칸에 섞이지 않아요(학교 앞말 칸에만)')
    check(len([x for x in gas.log if SHORT in x[1] + x[2] or MIXED in x[1] + x[2] or LONG in x[1] + x[2]]) == 0, '배봉초: 관리 번호는 네트워크로 나가지 않아요')
    check(len(errs) == 0, f'배봉초: 화면 오류 0건 ({errs[:2]})')
    b.close()

with sync_playwright() as p:
    jeongmun(p, False); jeongmun(p, True); baebong(p)
print('\n' + ('실패 %d건' % len(fails) if fails else '모두 통과'))
sys.exit(1 if fails else 0)
