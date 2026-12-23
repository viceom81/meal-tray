# 서비스 워커 보관함 · 새 판 갱신 시험(playwright + 로컬 서버): python3 weather/test/sw/sw-cache.pw.py [--school baebong] [--old 커밋] [--only 번호글자] [--keep]
#  저장소를 임시 폴더에 복사해 그 안에서만 번호를 올려요(저장소의 ?v= 는 건드리지 않아요).
#  (0) 지문표가 빈 상태: 늘 인터넷 먼저(보관본 먼저로 주지 않음) · 인터넷이 끊겨도 열림
#  (1) 판 N: 두 번째 방문에서 ?v= 붙은 코드·그림을 서버에 묻지 않음 · 오프라인으로 다시 열기 + 창 3개
#  (2) 판 N → N+1: 켜 둔 화면이 저절로 새 판으로 · 바뀐 파일만 새로 받음 · 다섯 가지 파일(핵심·나중·모듈·css·그림)이 모두 새 판 · 옛 보관본 정리
#  (3) 새 판의 첫 화면만 받고 끊김: 오프라인으로 열면 「한 벌이 다 있는」 옛 판이 통째로 열림(섞이지 않음)
#  (4) 배포 틈(첫 화면은 새 판, 파일은 아직 옛 내용): 보관하지 않음 → 다음에 새 내용
#  (5) 켜는 도중에 새 판이 올라옴: 화면이 알아채고 새 판으로
#  (6) 첫 화면이 아주 느림: 4초쯤 뒤 보관본으로 열림   (7) 404·206 은 보관하지 않음 · 강제 새로 받기 · ?sw=off
#  (8) --old 커밋(예: 지금 실제 주소의 판)을 쓰던 기기가 이 판으로 저절로 넘어옴
import atexit, socket, os, sys, re, json, time, shutil, hashlib, tempfile, threading, mimetypes, subprocess, asyncio
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import unquote, urlsplit
from playwright.async_api import async_playwright
A = sys.argv[1:]
def opt(n, d=None): return A[A.index(n) + 1] if n in A else d
SRC = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
SCHOOL = opt('--school', ''); Q = ('?school=' + SCHOOL) if SCHOOL else ''
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
mimetypes.add_type('application/javascript', '.js'); mimetypes.add_type('font/woff2', '.woff2'); mimetypes.add_type('application/manifest+json', '.webmanifest')

# ── 임시 복사본(시험·문서·큰 사진 폴더는 빼요) ──
TMP = tempfile.mkdtemp(prefix='jm-sw-')
if '--keep' not in A: atexit.register(shutil.rmtree, TMP, ignore_errors=True)   # 시험이 중간에 죽어도 임시 폴더를 지워요
def copy_repo():
    skip = shutil.ignore_patterns('.git', 'photos', 'photos_food', 'design', 'node_modules', 'test', 'docs', 'devnotes', '*.md')
    for name in os.listdir(SRC):
        s = os.path.join(SRC, name)
        if name in ('.git', 'photos', 'photos_food', 'design', 'docs', 'tools', 'hub', 'node_modules', '.github'): continue
        if os.path.isdir(s): shutil.copytree(s, os.path.join(TMP, name), ignore=skip)
        elif os.path.getsize(s) < 3e6: shutil.copy2(s, TMP)
    shutil.copytree(os.path.join(SRC, 'weather', 'tools'), os.path.join(TMP, 'weather', 'tools'), dirs_exist_ok=True)
W = os.path.join(TMP, 'weather')
def bump(*a):
    r = subprocess.run(['node', 'tools/bump-version.mjs', *a], cwd=W, capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr
def app_v(): return re.search(r"window\.APP_V = '([^']+)'", open(os.path.join(W, 'index.html'), encoding='utf-8').read()).group(1)

# ── 로컬 서버(GitHub Pages 처럼 max-age=600 · ETag) + 요청 기록 + 끊기 ──
SLOW = [None, 0]   # (주소 글자, 초): 이 글자가 든 요청을 늦게
STALE = {}         # 파일 → 옛 내용(배포 틈 흉내)
LOG = []; LOCK = threading.Lock(); DOWN = [False]
class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def do_GET(self):
        if DOWN[0]:
            self.close_connection = True
            try: self.connection.shutdown(socket.SHUT_RDWR)   # 연결을 바로 끊어요(닫기만 하면 화면이 끝없이 기다려요)
            except Exception: pass
            return
        u = urlsplit(self.path); p = unquote(u.path); fp = os.path.normpath(TMP + p)
        if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
        if not fp.startswith(TMP) or not os.path.isfile(fp): return self.out(404, b'nf', 'text/plain', None)
        if SLOW[0] and SLOW[0] in self.path: time.sleep(SLOW[1])
        b = STALE.get(os.path.relpath(fp, W)) or open(fp, 'rb').read(); et = '"' + hashlib.md5(b).hexdigest()[:16] + '"'
        if self.headers.get('If-None-Match') == et:
            with LOCK: LOG.append((self.path, 304))
            self.send_response(304); self.send_header('ETag', et); self.send_header('Cache-Control', 'max-age=600'); self.send_header('Content-Length', '0'); self.end_headers(); return
        self.out(200, b, mimetypes.guess_type(fp)[0] or 'application/octet-stream', et)
    def out(self, code, b, ct, et):
        with LOCK: LOG.append((self.path, code))
        self.send_response(code); self.send_header('Content-Type', ct + ('; charset=utf-8' if ct.startswith('text/') or 'javascript' in ct or 'json' in ct else '')); self.send_header('Content-Length', str(len(b)))
        if et: self.send_header('ETag', et); self.send_header('Cache-Control', 'max-age=600')
        self.end_headers()
        try: self.wfile.write(b)
        except Exception: pass
SRV = ThreadingHTTPServer(('127.0.0.1', 0), H); PORT = SRV.server_address[1]
threading.Thread(target=SRV.serve_forever, daemon=True).start()
BASE = 'http://127.0.0.1:%d/weather/' % PORT
def reset():
    with LOCK: LOG.clear()
def log():
    with LOCK: return list(LOG)
FIRST = re.compile(r'\.(?:css|m?js|png|jpe?g|webp|gif|svg|ico|woff2?)$', re.I)
def versioned(L): return [p for p, c in L if re.search(r'\?v=\d{8}-\d+$', p) and FIRST.search(p.split('?')[0]) and '/sw.js' not in p]

# ── 바깥 서버 가짜 응답 ──
KST = ZoneInfo('Asia/Seoul')
def hours(past, days):
    d0 = datetime.now(KST).replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=past)
    return [(d0 + timedelta(hours=h)).strftime('%Y-%m-%dT%H:00') for h in range((past + days) * 24)]
def NOW15(): n = datetime.now(KST); return n.replace(minute=n.minute - n.minute % 15).strftime('%Y-%m-%dT%H:%M')
def forecast_json():
    t = hours(1, 7); f = lambda v: [v] * len(t); days = sorted(set(x[:10] for x in t))
    return {'utc_offset_seconds': 32400, 'hourly': {'time': t, 'temperature_2m': f(6), 'apparent_temperature': f(6), 'relative_humidity_2m': f(50), 'precipitation_probability': f(10), 'precipitation': f(0), 'weather_code': f(3), 'cloud_cover': f(80), 'wind_speed_10m': f(2), 'snowfall': f(0)},
            'current': {'time': NOW15(), 'temperature_2m': 6, 'apparent_temperature': 6, 'relative_humidity_2m': 50, 'weather_code': 3, 'cloud_cover': 80, 'wind_speed_10m': 2, 'precipitation': 0, 'snowfall': 0},
            'daily': {'time': days, 'temperature_2m_max': [8] * len(days), 'temperature_2m_min': [2] * len(days)}}
ENV_H = ['temperature_2m','relative_humidity_2m','precipitation','rain','showers','snowfall','weather_code','cloud_cover','cloud_cover_low','cloud_cover_mid','cloud_cover_high','visibility','wind_speed_10m','wind_direction_10m','wind_gusts_10m','shortwave_radiation','direct_radiation','diffuse_radiation','is_day','uv_index']
def env_json():
    t = hours(1, 3); H2 = {'time': t}
    for k in ENV_H: H2[k] = [6 if k == 'temperature_2m' else (3 if k == 'weather_code' else (80 if k.startswith('cloud') else (1 if k == 'is_day' else (20000 if k == 'visibility' else 0)))) for x in t]
    c = {'time': NOW15()}
    for k in ['temperature_2m','relative_humidity_2m','weather_code','cloud_cover','wind_speed_10m','wind_direction_10m','wind_gusts_10m','is_day']: c[k] = 6 if k == 'temperature_2m' else 1
    return {'utc_offset_seconds': 32400, 'hourly': H2, 'current': c}
def air_json():
    t = hours(0, 2); return {'hourly': {'time': t, 'pm10': [30] * len(t), 'pm2_5': [12] * len(t)}, 'current': {'time': t[0], 'pm10': 30, 'pm2_5': 12}}
# route() 를 쓰면 크롬이 캐시를 꺼 버려서(요청이 모두 「캐시 없이」로 바뀜) 보관함을 시험할 수 없어요 → 화면의 fetch 만 바꿔 주고, 바깥 주소는 크롬 옵션으로 막아요
FAKE = """(()=>{ const D = %s, F = window.fetch; window.fetch = function (r, o) { const u = String(r && r.url || r); if (!/^https?:/.test(u) || u.indexOf(location.origin) === 0) return F.apply(this, arguments);
  let b = null; if (u.includes('air-quality')) b = D.air; else if (u.includes('open-meteo')) b = u.includes('past_days') ? D.env : D.fc; else if (u.includes('neis.go.kr')) b = { RESULT: { CODE: 'INFO-200', MESSAGE: '없음' } }; else b = { ok: true, items: [] };
  if (window.__down) return Promise.reject(new TypeError('Failed to fetch')); return Promise.resolve(new Response(JSON.stringify(b), { status: 200, headers: { 'Content-Type': 'application/json' } })); }; })();""" % json.dumps({'air': air_json(), 'env': env_json(), 'fc': forecast_json()})
INIT = "(()=>{ window.__ll = { t: null }; const iv = setInterval(() => { const h = document.documentElement; if (!h) return; if (h.classList.contains('jm-boot') || h.classList.contains('jm-soft-vt')) window.__ll.seen = 1; else if (window.__ll.seen && document.body) { window.__ll.t = Math.round(performance.now()); clearInterval(iv); } }, 5); })();"
KEYS = "async()=>{ const out = []; for (const k of await caches.keys()) { if (k.indexOf('jm-board-shell-') !== 0) continue; const c = await caches.open(k); for (const r of await c.keys()) out.push(r.url.replace(location.origin + '/weather/', '')); } return out; }"
async def visit(c, q='', wait_sw=True, errs=None):
    pg = await c.new_page()
    if errs is not None:
        pg.on('console', lambda m: errs.append(m.text + ' @' + str(m.location.get('url'))[-60:]) if m.type == 'error' and 'net::ERR_NAME_NOT_RESOLVED' not in m.text and 'gallery_links' not in str(m.location.get('url')) else None)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
    await pg.goto(BASE + (Q or '?') + ('&' if Q else '') + q.lstrip('&'), wait_until='commit')
    await pg.wait_for_function('window.__ll && window.__ll.t != null', timeout=40000)
    await pg.wait_for_function('window.JMLate && JMLate.done', timeout=40000)
    await pg.wait_for_load_state('load')
    if wait_sw:
        await pg.wait_for_function('navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL.indexOf("v=" + window.APP_V) > 0', timeout=30000)
    return pg
async def warm(pg, prune=False):   # 화면이 4초·60초 뒤에 하는 일을 바로 시켜요
    await pg.wait_for_timeout(1500)
    await pg.evaluate("""(prune)=>new Promise(ok => { navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'jm-warmed' && (!prune || e.data.pruned >= 0)) ok(); }); JMOffline.warm(prune); setTimeout(ok, 40000); })""", prune)
async def offline_windows(c, tag):
    DOWN[0] = True; errs = []
    try:
        pg = await visit(c, 'bar=open&admin=off', wait_sw=False, errs=errs)
        s = await pg.evaluate("""()=>({ plate: !!document.querySelector('#envPlates img, #bgLayer img'), plateOk: [...document.querySelectorAll('#envPlates img, #bgLayer img')].some(i => i.complete && i.naturalWidth > 0), mascot: !!(document.getElementById('mascot') && document.getElementById('mascot').offsetWidth), neon: (document.getElementById('neonText') || {}).textContent, late: JMLate.info(), font: document.fonts.check('20px Jua') })""")
        check(s['plateOk'] and s['mascot'] and bool(s['neon']), tag + ' 오프라인: 첫 화면(배경 그림·캐릭터·네온 「%s」) 보임' % s['neon'])
        check(s['late']['state'] == 2 and not s['late']['failed'], tag + ' 오프라인: 「나중」 코드 %d개도 보관본에서 옴' % s['late']['total'])
        opened = []
        for bid, js in [('btn_calendar', "!!(window.JMBoard && JMBoard.modalName()) || !!document.querySelector('[class*=\"cb-\"]')"), ('btn_dayopen', "!!document.querySelector('[class*=\"do-\"]')"), ('btn_stats', "!!(window.JMStats && JMStats.isOpen())")]:
            if not await pg.evaluate("document.getElementById('bar').classList.contains('open')"): await pg.evaluate("document.getElementById('barHandle') && 0"); 
            if SCHOOL and not await pg.locator('.bar-btn[data-id="%s"]' % bid).count(): continue   # 이 학교에는 없는 단추
            await pg.evaluate("(id)=>document.querySelector('.bar-btn[data-id=\"' + id + '\"]').click()", bid)
            ok = False
            for i in range(25):
                await pg.wait_for_timeout(150); ok = await pg.evaluate(js)
                if ok: break
            opened.append((bid, ok))
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
            await pg.evaluate("() => { try { if (window.JMBoard && JMBoard.modalName()) JMBoard.closeModal(); if (window.JMStats && JMStats.isOpen()) JMStats.close(); if (window.JMDayOpen && JMDayOpen.close) JMDayOpen.close(); } catch (e) {} }")
            await pg.wait_for_timeout(300)
        check(all(o for _, o in opened), tag + ' 오프라인: 창 3개 열림 ' + json.dumps(opened))
        bad = [e for e in errs if 'ERR_INTERNET_DISCONNECTED' not in e and 'ERR_FAILED' not in e and 'ERR_CONNECTION' not in e and 'ERR_EMPTY_RESPONSE' not in e and 'Failed to fetch' not in e and 'net::' not in e]
        check(not bad, tag + ' 오프라인: 코드 오류 없음(끊긴 요청 알림 %d건 제외)' % (len(errs) - len(bad)) + (' ← ' + ' | '.join(bad)[:300] if bad else ''))
        await pg.close()
    finally: DOWN[0] = False


FILES = {'core': 'js/recess.js', 'late': 'js/calendar-board.js', 'mod': 'js/timetable-ui.js', 'css': 'css/recess.css', 'img': 'bar/icons/btn_weather.svg'}
BASE_TXT = {}
def mark(n, only=None):   # 파일마다 「몇 번째 판」인지 적어 둬요
    for k, f in FILES.items():
        if only and k not in only: continue
        fp = os.path.join(W, f); BASE_TXT.setdefault(f, open(fp, encoding='utf-8').read()); s = BASE_TXT[f]
        if k == 'css': s += '\n:root{--jmk:"%s"}\n' % n
        elif k == 'img': s += '\n<!-- %s -->\n' % n
        else: s += '\n;(globalThis.__mk = globalThis.__mk || {}).%s = "%s";\n' % (k, n)
        open(fp, 'w', encoding='utf-8').write(s)
MARKS = "async()=>{ const m = Object.assign({}, window.__mk); m.css = getComputedStyle(document.documentElement).getPropertyValue('--jmk').replace(/[\"' ]/g, ''); try { const t = await (await fetch('bar/icons/btn_weather.svg?v=' + APP_V)).text(); m.img = (/<!-- (\\w+) -->/.exec(t) || [])[1]; } catch (e) { m.img = '' } m.v = APP_V; return m; }"
def same(m, n, v): return m.get('v') == v and all(m.get(k) == n for k in FILES)
def files_of(L): return sorted(set(re.sub(r'^/weather/|\?.*', '', p) for p in versioned(L)))
async def moved(pg, v, secs=60):   # 저절로 새 판으로 넘어갈 때까지
    for i in range(secs * 2):
        try:
            if await pg.evaluate("window.APP_V") == v and await pg.evaluate("!!(window.JMLate ? JMLate.done : document.readyState === 'complete')"): return True
        except Exception: pass
        await asyncio.sleep(.5)
    return False
def noerr(errs, m): check(not errs, m + ' 콘솔 오류 0건' + (' ← ' + ' | '.join(errs)[:400] if errs else ''))
ONLY = opt('--only', ''); on = lambda n: not ONLY or n in ONLY
async def main():
    copy_repo(); OLD = opt('--old')
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'])
        async def ctx():
            c = await b.new_context(viewport={'width': 1920, 'height': 1080}, locale='ko-KR', timezone_id='Asia/Seoul')
            await c.add_init_script(FAKE); await c.add_init_script(INIT); return c
        if on('8') and OLD:   # 지금 실제 주소에 있는 판 → 이 판
            keep = os.path.join(TMP, '_new'); os.rename(W, keep)
            subprocess.run('git archive %s weather | tar -x -C %s' % (OLD, TMP), shell=True, cwd=SRC, check=True); vo = app_v()
            c = await ctx(); pg = await c.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
            await pg.goto(BASE + Q); await pg.wait_for_function('navigator.serviceWorker.controller', timeout=30000); await pg.wait_for_timeout(21000)   # 켜진 뒤 10초의 자동 확인이 지나고 10초 넘게
            shutil.rmtree(W); os.rename(keep, W); mark('A'); bump(); vn = app_v()
            await pg.evaluate("window.dispatchEvent(new Event('online'))")
            ok = await moved(pg, vn); m = await pg.evaluate(MARKS) if ok else {}
            mm = dict(m, mod='A')   # ?v= 없는 모듈은 「예전」 워커가 브라우저 10분 캐시를 그대로 줘서 이번 한 번은 늦을 수 있어요(예전부터 그랬고, 새 워커는 늘 확인해요)
            check(ok and same(mm, 'A', vn), '(8) 예전 방식 판 %s 를 쓰던 기기: 저절로 새 판 %s, ?v= 붙은 네 파일 모두 새 것 %s' % (vo, vn, m))
            for i in range(30):
                st = await pg.evaluate("navigator.serviceWorker.getRegistration().then(r => ['installing', 'waiting', 'active'].map(k => r[k] ? r[k].scriptURL.split('?')[1] + ' ' + r[k].state : ''))")
                if vn in st[2] and 'activated' in st[2]: break
                await pg.wait_for_timeout(1000)
            print('     새 워커로 바뀌는 데 %d초' % i, st)
            if vn not in st[2]: await pg.close(); await asyncio.sleep(3); pg = await visit(c)   # 예전 워커가 하던 일을 붙잡고 있으면: 다음에 열 때 바뀜
            check(same(await pg.evaluate(MARKS), 'A', vn), '(8) 새 워커에서 다섯 파일 모두 새 것'); await warm(pg, True)
            ks = await pg.evaluate("caches.keys()"); check([k for k in ks if k.startswith('jm-board-shell-')] == ['jm-board-shell-k1'], '(8) 예전 보관함은 지워지고 한 칸만 남음 ' + str(ks))
            ks = await pg.evaluate(KEYS); check('index.html' in ks, '(8) 새 판 한 벌이 다 모임(보관 %d칸)' % len(ks) + ('' if 'index.html' in ks else ' ← ' + str([k for k in ks if 'index' in k or '29' in k][:5])))
            noerr(errs, '(8)'); await pg.close(); await offline_windows(c, '(8)'); await c.close()
            shutil.rmtree(W); shutil.copytree(os.path.join(SRC, 'weather'), W, ignore=shutil.ignore_patterns('test', 'docs', 'devnotes', '*.md')); BASE_TXT.clear()
        if on('0'):
            # 저장소의 지문표는 이제 늘 채워져 있어요 → 임시 복사본의 표만 비워서 「표가 빈 상태」를 만들어요(뒤의 bump 가 다시 채워요)
            mp = os.path.join(W, 'asset-map.json'); j = json.load(open(mp, encoding='utf-8')); check(len(j['files']) > 100, '(0) 저장소의 지문표가 채워져 있음(%d개)' % len(j['files']))
            j['files'] = {}; json.dump(j, open(mp, 'w', encoding='utf-8'), ensure_ascii=False)
            c = await ctx(); errs = []; pg = await visit(c, errs=errs); await warm(pg); await pg.close(); reset()
            pg = await visit(c, errs=errs); await pg.wait_for_timeout(1500); keys = await pg.evaluate(KEYS)
            check(not any('js/app.js?v=h' in k for k in keys) and any('js/app.js?v=' in k for k in keys), '(0) 지문표가 비어 있으면 주소 그대로 보관하고 인터넷 먼저')
            noerr(errs, '(0)'); await pg.close(); await offline_windows(c, '(0)'); await c.close()
        mark('A'); check(bump()[0] == 0 and bump('--check')[0] == 0, '판 N 만들기 · --check 통과'); v1 = app_v()
        c = await ctx(); errs = []; reset()
        pg = await visit(c, errs=errs); await warm(pg, True); n1 = len(log()); keys = await pg.evaluate(KEYS); await pg.close()
        check('index.html' in keys and not any('jm-next' in k for k in keys), '(1) 한 벌이 다 모여 첫 화면이 「쓰는」 칸에 있음(보관 %d칸)' % len(keys))
        reset(); pg = await visit(c, errs=errs); await pg.wait_for_timeout(2500); L = log(); vq = versioned(L)
        check(not vq, '(1) 두 번째 방문: ?v= 코드·그림을 서버에 묻지 않음(서버 요청 %d → %d건)' % (n1, len(L)) + (' ← ' + ', '.join(vq[:5]) if vq else ''))
        bares = sorted(set(re.sub(r'^/weather/|\?.*', '', q) for q, _ in L if re.search(r'\.(js|css)$', q)))
        print('     ?v= 없는 코드 요청(늘 서버에 확인): ' + ', '.join(bares))
        check(same(await pg.evaluate(MARKS), 'A', v1), '(1) 다섯 파일 모두 판 N'); noerr(errs, '(1)')
        await pg.close(); await offline_windows(c, '(1)')
        # (2)
        pg = await visit(c, errs=errs); await warm(pg)
        mark('B'); check(bump('--check')[0] == 1, '(2) 고치고 번호를 안 올리면 --check 가 잡음'); bump(); v2 = app_v(); reset(); errs.clear()
        t0 = time.time(); await pg.evaluate('JMBoard.checkVersion()'); ok = await moved(pg, v2)
        check(ok, '(2) 켜 둔 화면이 저절로 %s → %s (%.0f초, 손댄 지 20초 규칙 포함)' % (v1, v2, time.time() - t0))
        m = await pg.evaluate(MARKS); check(same(m, 'B', v2), '(2) 다섯 파일 모두 판 N+1 ' + str(m))
        got = [f for f in files_of(log()) if not f.startswith('img/mascot/')]   # 캐릭터 움직임 그림은 그 순간 처음 필요해진 것일 수 있어요
        want = sorted([f for k, f in FILES.items() ] + ['js/api/weather-data.js', 'js/api/weather-data-bridge.js'])
        check(got == want, '(2) 새로 받은 ?v= 파일은 바뀐 것뿐 %d개: %s' % (len(got), ', '.join(got))); noerr(errs, '(2)')
        await pg.wait_for_function('navigator.serviceWorker.controller.scriptURL.indexOf(APP_V) > 0', timeout=40000); await warm(pg, True); keys = await pg.evaluate(KEYS)
        old = [k for k in keys if v1 in k]; one = [k for k in keys if k.startswith(FILES['core'] + '?')]
        check(not old and len(one) == 1, '(2) 정리: 옛 판 것 0칸 · 고친 파일은 새 것 1칸만(보관 %d칸)' % len(keys) + (' ← ' + str(old[:3] + one) if old or len(one) != 1 else ''))
        await pg.close(); await offline_windows(c, '(2)')
        # (3) 새 첫 화면만 받고 끊김
        if on('3'):
            pg = await visit(c); await pg.wait_for_timeout(500); mark('C'); bump(); v3 = app_v()
            await pg.evaluate("fetch(location.pathname + '?vc=1', { cache: 'no-store' }).then(r => r.text())"); await pg.wait_for_timeout(500)
            keys = await pg.evaluate(KEYS); await pg.close(); DOWN[0] = True
            pg = await visit(c, wait_sw=False); m = await pg.evaluate(MARKS); await pg.close(); DOWN[0] = False
            check(any('jm-next' in k for k in keys) and same(m, 'B', v2), '(3) 새 첫 화면(%s)만 받고 끊김 → 옛 판이 통째로 열림 %s' % (v3, m))
            pg = await visit(c); m = await pg.evaluate(MARKS); check(same(m, 'C', v3), '(3) 다시 연결 → 바로 새 판 ' + str(m)); await warm(pg, True); await pg.close()
        # (4) 배포 틈
        if on('4'):
            f = FILES['core']; was = 'C' if on('3') else 'B'; STALE[f] = open(os.path.join(W, f), 'rb').read(); mark('D'); bump(); v4 = app_v()
            pg = await visit(c); m = await pg.evaluate(MARKS); await warm(pg); keys = await pg.evaluate(KEYS)
            h = json.load(open(os.path.join(W, 'asset-map.json'), encoding='utf-8'))['files'][f]
            check(m['core'] == was and (f + '?v=h' + h) not in keys and any('jm-next' in k for k in keys), '(4) 배포 틈의 옛 내용은 새 판 칸에 보관하지 않고, 첫 화면도 아직 「대기」 칸')
            await pg.close(); await c.add_init_script("(()=>{ let o; Object.defineProperty(window, 'JMOffline', { configurable: true, get: () => o, set: v => { v.mixedWait = 3000; o = v; } }); })()")   # 11분 → 3초로 줄여 봐요(알림은 load 전에도 올 수 있어요)
            pg = await visit(c); m = await pg.evaluate(MARKS); STALE.clear()
            for i in range(80):
                await asyncio.sleep(.5)
                try: m2 = await pg.evaluate(MARKS)
                except Exception: continue
                if same(m2, 'D', v4): break
            check(m['core'] == was and same(m2, 'D', v4), '(4) 옛 내용이 섞인 채 켜 둔 화면이 스스로 다시 열려 한 벌이 맞춰짐 ' + str(m2)); await warm(pg, True); await pg.close()
            pg = await visit(c); m = await pg.evaluate(MARKS); check(same(m, 'D', v4), '(4) 다음에 열면 새 내용 ' + str(m)); await pg.close()
        # (5) 켜는 도중에 새 판
        if on('5'):
            c5 = await ctx(); pg = await visit(c5); await warm(pg, True)
            await pg.evaluate("(async()=>{ const c = await caches.open('jm-board-shell-k1'); for (const r of await c.keys()) if (r.url.includes('calendar-board.js')) await c.delete(r); })()"); await pg.close()
            pg = await c5.new_page(); SLOW[:] = ['js/calendar-board.js', 3]; await pg.goto(BASE + (Q or '?'), wait_until='commit'); await pg.wait_for_function('window.JMLate && JMLate.info().state >= 1', timeout=30000)
            mark('E'); bump(); v5 = app_v(); SLOW[0] = None
            ok = await moved(pg, v5, 90); m = await pg.evaluate(MARKS); check(ok and same(m, 'E', v5), '(5) 켜는 도중 새 판이 올라옴 → 스스로 알아채고 한 벌 모두 새 판 ' + str(m)); await c5.close()
        # (6) 아주 느린 첫 화면
        if on('6'):
            pg = await visit(c); await warm(pg, True); await pg.close(); SLOW[:] = ['/weather/?', 15]; t0 = time.time(); pg = await c.new_page()
            await pg.goto(BASE + (Q or '?'), wait_until='commit'); dt = time.time() - t0; SLOW[0] = None; check(3 < dt < 7, '(6) 첫 화면 응답이 15초 걸려도 %.1f초 만에 보관본으로 열림' % dt); await pg.close()
        # (7)
        if on('7'):
            pg = await visit(c); n0 = set(await pg.evaluate(KEYS)); reset()
            await pg.evaluate("Promise.all([fetch('img/none.png?v=' + APP_V), fetch('js/none.js'), fetch('css/style.css?v=' + APP_V, { headers: { Range: 'bytes=0-9' } })].map(p => p.then(r => r.text(), () => 0)))"); await pg.wait_for_timeout(500)
            new = set(await pg.evaluate(KEYS)) - n0; check(not any('none' in k for k in new), '(7) 404 는 보관하지 않음')
            await pg.evaluate("fetch(document.querySelector('script[src*=\"js/app.js\"]').src, { cache: 'reload' }).then(r => r.text())")
            check(any('js/app.js' in q for q, _ in log()), "(7) cache:'reload'(강제 재시작)는 보관본을 건너뛰고 서버에서 받음"); await pg.close()
            pg = await c.new_page(); await pg.goto(BASE + (Q or '?') + ('&' if Q else '') + 'sw=off'); await pg.wait_for_function('window.JMLate && JMLate.done'); await pg.wait_for_timeout(7000)
            left = await pg.evaluate(KEYS); regs = await pg.evaluate("navigator.serviceWorker.getRegistrations().then(r => r.length)")
            check(not left and regs == 0, '(7) ?sw=off: 등록 풀림 · 보관함 비움(남은 칸 %d)' % len(left))
        await b.close()
    SRV.shutdown()
    if '--keep' not in A: shutil.rmtree(TMP, ignore_errors=True)
    print('\n' + ('모두 통과' if not fails else '실패 %d건' % len(fails)))
    sys.exit(1 if fails else 0)
asyncio.run(main())
