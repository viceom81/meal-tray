# 서비스 워커 보관함 시험(playwright + 로컬 서버): python3 weather/test/sw/sw-cache.pw.py [--school baebong] [--keep]
#  저장소를 임시 폴더에 복사해 그 안에서만 번호를 올려요(저장소의 ?v= 는 건드리지 않아요).
#  (1) 예전 모양(판 번호만, 지문표 없음) 그대로: 두 번째 방문에서 ?v= 붙은 코드·그림을 서버에 다시 묻지 않음 · 인터넷이 끊겨도 첫 화면과 창 3개
#  (2) node tools/bump-version.mjs → 내용 지문 + 지문표: 첫 방문 → 두 번째 방문(서버 요청 수) → 오프라인
#  (3) 파일 2개(코드 1 · 그림 1)만 고치고 다시 bump → 새 판으로 건너가면 「바뀐 파일만」 새로 받음 → 1분 뒤 정리(여기서는 바로)에서 옛 것만 지워짐
#  (4) 번호를 안 올리고 파일만 고친 경우: 지문이 달라 보관하지 않음(새 내용이 그대로 옴) · --check 가 잡아냄
#  (5) 강제 재시작 방식(cache:'reload')은 보관본을 건너뛰고 서버에서 받음 · ?sw=off 는 보관함을 비움
import os, sys, re, json, time, shutil, hashlib, tempfile, threading, mimetypes, subprocess, asyncio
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
LOG = []; LOCK = threading.Lock(); DOWN = [False]
class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def do_GET(self):
        if DOWN[0]:
            try: self.connection.close()
            except Exception: pass
            return
        u = urlsplit(self.path); p = unquote(u.path); fp = os.path.normpath(TMP + p)
        if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
        if not fp.startswith(TMP) or not os.path.isfile(fp): return self.out(404, b'nf', 'text/plain', None)
        b = open(fp, 'rb').read(); et = '"' + hashlib.md5(b).hexdigest()[:16] + '"'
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
def versioned(L): return [p for p, c in L if '?v=' in p and FIRST.search(p.split('?')[0]) and '/sw.js' not in p]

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
async def outside(route):
    u = route.request.url
    if u.startswith('http://127.0.0.1'): await route.fallback(); return
    try:
        if DOWN[0]: await route.abort(); return
        if 'air-quality' in u: body = air_json()
        elif 'open-meteo' in u: body = env_json() if 'past_days' in u else forecast_json()
        elif 'open.neis.go.kr' in u: body = {'RESULT': {'CODE': 'INFO-200', 'MESSAGE': '해당하는 데이터가 없습니다.'}}
        elif 'jm-gallery' in u: body = {'items': []}
        else:
            m = re.search(r'[?&]callback=([^&]+)', u)
            if m: await route.fulfill(status=200, content_type='application/javascript', body=m.group(1) + '({"ok":true,"items":[],"count":0})'); return
            if 'script.google' in u: body = {'ok': True, 'items': []}
            else: await route.fulfill(status=204, body=''); return
        await route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body))
    except Exception: pass
INIT = "(()=>{ window.__ll = { t: null }; const iv = setInterval(() => { const h = document.documentElement; if (!h) return; if (h.classList.contains('jm-boot') || h.classList.contains('jm-soft-vt')) window.__ll.seen = 1; else if (window.__ll.seen && document.body) { window.__ll.t = Math.round(performance.now()); clearInterval(iv); } }, 5); })();"
KEYS = "async()=>{ const out = []; for (const k of await caches.keys()) { if (k.indexOf('jm-board-shell-') !== 0) continue; const c = await caches.open(k); for (const r of await c.keys()) out.push(r.url.replace(location.origin + '/weather/', '')); } return out; }"
async def visit(c, q='', wait_sw=True, errs=None):
    pg = await c.new_page()
    if errs is not None:
        pg.on('console', lambda m: errs.append(m.text + ' @' + str(m.location.get('url'))[-60:]) if m.type == 'error' and 'gallery_links' not in str(m.location.get('url')) else None)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
    await pg.goto(BASE + (Q or '?') + ('&' if Q else '') + q.lstrip('&'), wait_until='commit')
    await pg.wait_for_function('window.__ll && window.__ll.t != null', timeout=40000)
    await pg.wait_for_function('window.JMLate && JMLate.done', timeout=40000)
    await pg.wait_for_load_state('load')
    if wait_sw:
        await pg.wait_for_function('navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL.indexOf("v=" + window.APP_V) > 0', timeout=30000)
    return pg
async def warm(pg, prune=False):   # 화면이 4초·60초 뒤에 하는 일을 바로 시켜요
    await pg.wait_for_timeout(2500)
    await pg.evaluate("""(prune)=>new Promise(ok => { let n = -1, same = 0; if (prune) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'jm-pruned') { window.__pruned = e.data.n; ok(); } });
      JMOffline.warm(prune); if (!prune) { const iv = setInterval(async () => { const c = await caches.open('jm-board-shell-k1'); const k = (await c.keys()).length; if (k === n) { if (++same >= 4) { clearInterval(iv); ok(); } } else { same = 0; n = k; } }, 500); } setTimeout(ok, 30000); })""", prune)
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
            el = pg.locator('.bar-btn[data-id="%s"]' % bid).first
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

async def main():
    copy_repo()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--disable-background-networking'])
        async def ctx():
            c = await b.new_context(viewport={'width': 1920, 'height': 1080}, locale='ko-KR', timezone_id='Asia/Seoul')
            await c.route('**/*', outside); await c.add_init_script(INIT); return c
        # ───── (1) 예전 모양 그대로 ─────
        c = await ctx(); v0 = app_v(); errs = []
        reset(); pg = await visit(c, errs=errs); await warm(pg); n1 = len(log())
        check(not errs, '(1) 첫 방문 콘솔 오류 0건' + (' ← ' + ' | '.join(errs)[:300] if errs else ''))
        await pg.close(); reset(); errs = []
        pg = await visit(c, errs=errs); await pg.wait_for_timeout(2500); L = log(); vq = versioned(L)
        check(len(vq) == 0, '(1) 예전 모양(판 %s · 지문표 없음) 두 번째 방문: ?v= 코드·그림을 서버에 다시 묻지 않음(서버 요청 %d → %d건, 그중 ?v= 코드·그림 %d건)' % (v0, n1, len(L), len(vq)) + (' ← ' + ', '.join(vq[:5]) if vq else ''))
        check(not errs, '(1) 두 번째 방문 콘솔 오류 0건' + (' ← ' + ' | '.join(errs)[:300] if errs else ''))
        await pg.close(); await offline_windows(c, '(1)'); await c.close()

        # ───── (2) 내용 지문 + 지문표 ─────
        code, out = bump(); v1 = app_v()
        html = open(os.path.join(W, 'index.html'), encoding='utf-8').read()
        nh = len(re.findall(r'\?v=h[0-9a-f]{8}"', html)); nv = len(re.findall(r'\?v=\d{8}-\d+"', html))
        check(code == 0 and nh > 100 and os.path.isfile(os.path.join(W, 'asset-map.json')), '(2) bump: index.html 내용 지문 %d곳 · 판 번호 %d곳 · 지문표 생김 (%s → %s)' % (nh, nv, v0, v1))
        check(bump('--check')[0] == 0, '(2) --check 통과')
        c = await ctx(); errs = []
        reset(); pg = await visit(c, errs=errs); await warm(pg, True); n1 = len(log())
        keys = await pg.evaluate(KEYS)
        check(not errs, '(2) 첫 방문 콘솔 오류 0건' + (' ← ' + ' | '.join(errs)[:300] if errs else ''))
        check(any(k.startswith('asset-map.json?v=' + v1) for k in keys) and not any(re.search(r'\.(png|js|css)\?v=\d{8}-', k) for k in keys), '(2) 보관함 %d칸: 지문표 있음 · 코드·그림은 모두 지문 열쇠(?v=h…)' % len(keys))
        await pg.close(); reset(); errs = []
        pg = await visit(c, errs=errs); await pg.wait_for_timeout(2500); L = log(); vq = versioned(L)
        check(len(vq) == 0, '(2) 두 번째 방문: 서버 요청 %d → %d건(?v= 코드·그림 %d건)' % (n1, len(L), len(vq)) + (' ← ' + ', '.join(vq[:5]) if vq else ''))
        print('     두 번째 방문에 서버로 간 것: ' + ', '.join(sorted(set(re.sub(r'\?.*', '', p).replace('/weather/', '') or '(첫 화면)' for p, _ in L)))[:600])
        check(not errs, '(2) 두 번째 방문 콘솔 오류 0건' + (' ← ' + ' | '.join(errs)[:300] if errs else ''))
        await pg.close(); await offline_windows(c, '(2)')

        # ───── (3) 파일 2개만 고치고 새 판 ─────
        js_f, img_f = 'js/bell.js', 'bar/icons/btn_calendar.png'
        open(os.path.join(W, js_f), 'a', encoding='utf-8').write('\n/* 시험: 한 줄 고침 */\n')
        open(os.path.join(W, img_f), 'ab').write(b'\x00')   # PNG 끝 뒤의 군더더기(그림은 그대로 보여요)
        old_keys = await (await visit(c)).evaluate(KEYS)
        check(bump('--check')[0] == 1, '(3) 고치고 번호를 안 올리면 --check 가 잡음(종료 코드 1)')
        code, out = bump(); v2 = app_v(); check(code == 0 and v2 != v1 and bump('--check')[0] == 0, '(3) 다시 bump: %s → %s · --check 통과' % (v1, v2))
        for pg0 in c.pages: await pg0.close()
        reset(); errs = []
        pg = await visit(c, errs=errs); await pg.wait_for_timeout(1500); L = log(); vq = sorted(set(re.sub(r'^/weather/', '', p) for p in versioned(L)))
        names = sorted(set(re.sub(r'\?.*', '', x) for x in vq))
        want = sorted([js_f, img_f, 'js/api/weather-data.js', 'js/api/weather-data-bridge.js'])   # 뒤의 둘은 안에 판 번호가 적혀 있어 내용이 바뀌어요
        check(names == want, '(3) 새 판 %s 로 건너감: 새로 받은 ?v= 코드·그림은 바뀐 것뿐(%d개: %s) · 서버 요청 모두 %d건' % (v2, len(names), ', '.join(names), len(L)))
        check(not errs, '(3) 새 판 첫 화면 콘솔 오류 0건' + (' ← ' + ' | '.join(errs)[:300] if errs else ''))
        await warm(pg, True); keys = await pg.evaluate(KEYS); pr = await pg.evaluate('window.__pruned')
        oldv = [k for k in keys if ('?v=' + v1) in k]; bell = [k for k in keys if k.startswith(js_f + '?')]
        check(not oldv and len(bell) == 1 and len(keys) <= len(old_keys) + 3, '(3) 정리: 옛 판 %s 것 0칸 · %s 는 새 지문 1칸만 · 보관함 %d → %d칸(지운 것 %s칸)' % (v1, js_f, len(old_keys), len(keys), pr))
        await pg.close(); await offline_windows(c, '(3)')

        # ───── (4) 번호를 안 올리고 파일만 고친 경우 ─────
        open(os.path.join(W, 'js/recess.js'), 'a', encoding='utf-8').write('\nwindow.__jmEdited = 1;\n')
        c2 = await ctx(); pg = await visit(c2); await warm(pg)
        keys = await pg.evaluate(KEYS)
        check(await pg.evaluate('window.__jmEdited === 1') and not any(k.startswith('js/recess.js?') for k in keys), '(4) 번호 없이 고친 파일: 새 기기는 새 내용을 받고, 지문이 달라 보관하지 않음(다음에도 서버에서 받아요)')
        check(bump('--check')[0] == 1, '(4) --check 가 잡음')
        await c2.close()

        # ───── (5) 강제 재시작 방식 · ?sw=off ─────
        pg = await visit(c); reset()
        await pg.evaluate("fetch(document.querySelector('script[src*=\"js/app.js\"]').src, { cache: 'reload' }).then(r => r.text())")
        check(any('js/app.js' in p for p, _ in log()), "(5) cache:'reload' 요청은 보관본을 건너뛰고 서버에서 받음(강제 재시작)")
        await pg.close()
        pg = await c.new_page(); await pg.goto(BASE + (Q or '?') + ('&' if Q else '') + 'sw=off'); await pg.wait_for_function('window.JMLate && JMLate.done'); await pg.wait_for_timeout(7000)
        left = await pg.evaluate(KEYS); regs = await pg.evaluate("navigator.serviceWorker.getRegistrations().then(r => r.length)")
        check(not left and regs == 0, '(5) ?sw=off: 등록 풀림 · 보관함 비움(남은 칸 %d)' % len(left))
        await b.close()
    SRV.shutdown()
    if '--keep' not in A: shutil.rmtree(TMP, ignore_errors=True)
    print('\n' + ('모두 통과' if not fails else '실패 %d건' % len(fails)))
    sys.exit(1 if fails else 0)
asyncio.run(main())
