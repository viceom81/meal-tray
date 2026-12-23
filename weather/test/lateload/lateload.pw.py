# 「나중」 스크립트 시험(playwright): python3 weather/test/lateload/lateload.pw.py [--school baebong] [--root 폴더] [--delay 초]
#  index.html 의 <template id="jmLate"> 안 스크립트를 일부러 늦게(기본 1.5초) 주고,
#  첫 화면이 보인 바로 뒤(나중 코드가 오기 전)에 여기저기를 눌러요. → 「여는 중…」이 뜨고, 다 온 뒤 결국 열려야 해요. 콘솔 오류 0건.
#  (가) 핵심 묶음만으로 첫 화면이 그려지는지  (나) 하단 바 단추·네온·전광판·우체통·에이랩·반 명패·설정·관리  (다) ?dayopen=run · ?admin=1 · ?stats=open 주소 시작
#  (라) 나중 파일 하나가 404 여도 나머지가 오고 누름이 풀리는지
import os, sys, re, json, mimetypes, asyncio
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from urllib.parse import unquote
from playwright.async_api import async_playwright
A = sys.argv[1:]
def opt(n, d=None): return A[A.index(n) + 1] if n in A else d
ROOT = os.path.abspath(opt('--root') or os.path.join(os.path.dirname(__file__), '..', '..', '..'))
SCHOOL = opt('--school', ''); SQ = ('&school=' + SCHOOL) if SCHOOL else ''
DELAY = float(opt('--delay', '1.5'))
ONLY = opt('--only', '')
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)
HTML = open(os.path.join(ROOT, 'weather', 'index.html'), encoding='utf-8').read()
TPL = re.search(r'<template id="jmLate">(.*?)</template>', HTML, re.S)
LATE = re.findall(r'<script\b[^>]*\bsrc="([^"?]+)', TPL.group(1)) if TPL else []
CORE = re.findall(r'<script\b[^>]*\bsrc="([^"?]+)', HTML.replace(TPL.group(0), '') if TPL else HTML)
KST = ZoneInfo('Asia/Seoul')
def hours(past, days):
    d0 = datetime.now(KST).replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=past)
    return [(d0 + timedelta(hours=h)).strftime('%Y-%m-%dT%H:00') for h in range((past + days) * 24)]
TODAY = datetime.now(KST).strftime('%Y-%m-%d')
def NOW15(): n = datetime.now(KST); return n.replace(minute=n.minute - n.minute % 15).strftime('%Y-%m-%dT%H:%M')
def forecast_json():
    t = hours(1, 7); f = lambda v: [v] * len(t); days = sorted(set(x[:10] for x in t))
    return {'utc_offset_seconds': 32400, 'hourly': {'time': t, 'temperature_2m': f(6), 'apparent_temperature': f(6), 'relative_humidity_2m': f(50), 'precipitation_probability': f(10), 'precipitation': f(0), 'weather_code': f(3), 'cloud_cover': f(80), 'wind_speed_10m': f(2), 'snowfall': f(0)},
            'current': {'time': NOW15(), 'temperature_2m': 6, 'apparent_temperature': 6, 'relative_humidity_2m': 50, 'weather_code': 3, 'cloud_cover': 80, 'wind_speed_10m': 2, 'precipitation': 0, 'snowfall': 0},
            'daily': {'time': days, 'temperature_2m_max': [8] * len(days), 'temperature_2m_min': [2] * len(days)}}
ENV_H = ['temperature_2m','relative_humidity_2m','precipitation','rain','showers','snowfall','weather_code','cloud_cover','cloud_cover_low','cloud_cover_mid','cloud_cover_high','visibility','wind_speed_10m','wind_direction_10m','wind_gusts_10m','shortwave_radiation','direct_radiation','diffuse_radiation','is_day','uv_index']
def env_json():
    t = hours(1, 3); H = {'time': t}
    for k in ENV_H: H[k] = [6 if k == 'temperature_2m' else (3 if k == 'weather_code' else (80 if k.startswith('cloud') else (1 if k == 'is_day' else (20000 if k == 'visibility' else 0)))) for x in t]
    c = {'time': NOW15()}
    for k in ['temperature_2m','relative_humidity_2m','weather_code','cloud_cover','wind_speed_10m','wind_direction_10m','wind_gusts_10m','is_day']: c[k] = 6 if k == 'temperature_2m' else 1
    return {'utc_offset_seconds': 32400, 'hourly': H, 'current': c}
def air_json():
    t = hours(0, 2); return {'hourly': {'time': t, 'pm10': [30] * len(t), 'pm2_5': [12] * len(t)}, 'current': {'time': t[0], 'pm10': 30, 'pm2_5': 12}}
ONCE = [False]; CFGOFF = [0]; GONE = ['']
MISS = ['']   # 이 글자가 든 나중 파일은 404 로
async def serve(route):
    u = unquote(route.request.url.split('?')[0].replace('http://wt.test', ''))
    fp = ROOT + u
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    rel = u.replace('/weather/', '', 1)
    if GONE[0] and rel == GONE[0]: await route.fulfill(status=404, body='nf'); return
    if CFGOFF[0] and rel == 'js/config.js': await route.fulfill(status=200, content_type='application/javascript', body=open(fp, encoding='utf-8').read().replace('lateLoad: true', 'lateLoad: false')); return
    if rel in LATE:
        await asyncio.sleep(DELAY)
        if MISS[0] and MISS[0] in rel:
            if ONCE[0]: MISS[0] = ''
            await route.fulfill(status=404, body='nf'); return
    if not os.path.isfile(fp): await route.fulfill(status=404, body='nf'); return
    try: await route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
    except Exception: pass
async def outside(route):
    u = route.request.url
    try:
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
# 큰 창이 새로 떴는지: 화면의 20% 넘게 덮는, 전에는 안 보이던 것
BIG = """()=>{ const out = []; const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width * r.height > 1920 * 1080 * 0.12 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.5; };
  for (const e of document.querySelectorAll('body > *, #stage > *, #sceneLayer > *, #modal, [role=dialog]')) { if (e.id === 'stage' || e.id === 'xmasLayer' || e.id === 'sceneLayer' || e.id === 'app' || e.tagName === 'SCRIPT' || e.tagName === 'TEMPLATE') continue; if (!e.hidden && vis(e)) out.push(e.tagName + '#' + e.id + '.' + String(e.className).split(' ')[0]); }
  return out; }"""
async def page(p, q):
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--disable-background-networking'])
    c = await b.new_context(viewport={'width': 1920, 'height': 1080}, service_workers='block', locale='ko-KR', timezone_id='Asia/Seoul')
    await c.route('**/*', outside); await c.route('http://wt.test/**', serve)
    await c.add_init_script(INIT)
    pg = await c.new_page(); errs = []
    pg.on('console', lambda m: errs.append(m.text + ' @' + str(m.location.get('url'))[-70:]) if m.type == 'error' and 'gallery_links' not in str(m.location.get('url')) else None)
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
    await pg.goto('http://wt.test/weather/?' + ('lt=1' if 'admin=' in q else 'admin=off') + SQ + q, wait_until='commit')
    await pg.wait_for_function('window.__ll && window.__ll.t != null', timeout=30000)
    return b, pg, errs
async def still(pg, el, bx):   # 메뉴가 미끄러져 올라오는 중이면 화면 안에서 멈출 때까지(움직이는 중에 재면 빈 곳을 눌러요)
    same = 0
    for i in range(60):
        await pg.wait_for_timeout(50); b2 = await el.bounding_box() or bx
        same = same + 1 if abs(b2['x'] - bx['x']) < 0.5 and abs(b2['y'] - bx['y']) < 0.5 and b2['y'] + b2['height'] / 2 < 1080 else 0
        bx = b2
        if same >= 2: break
    return bx
async def tap(p, name, q, sel, expect=None, pre=None, instant=False):   # instant: 「핵심」만으로 되는 단추(기다리지 않고 바로)
    if ONLY and ONLY not in name: return
    b, pg, errs = await page(p, q)
    try:
        await pg.wait_for_timeout(300)
        if pre: await pg.evaluate(pre)
        before = await pg.evaluate(BIG); early = await pg.evaluate('!JMLate.done')
        el = pg.locator(sel).first
        if not await el.count() or not await el.bounding_box(): check(SCHOOL != '' , name + ': 누를 것이 화면에 없음(' + sel + ')' + (' — 이 학교에는 없는 물건' if SCHOOL else '')); return
        bx = await el.bounding_box()
        bx = await still(pg, el, bx)
        await pg.mouse.click(bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2)
        held = await pg.evaluate(BIG)
        if instant:
            await pg.wait_for_timeout(200); check(early and await pg.evaluate(expect) and await pg.evaluate('!JMLate.done'), name + ': 나중 코드를 기다리지 않고 바로 열림'); check(not errs, name + ': 콘솔 오류 0건' + (' ← ' + ' | '.join(errs)[:300] if errs else '')); return
        await pg.wait_for_timeout(450); tip = await pg.evaluate("!!document.getElementById('jmLateTip')")
        await pg.wait_for_function('JMLate.done', timeout=20000)
        ok = False; after = []
        for i in range(40):
            await pg.wait_for_timeout(150); after = await pg.evaluate(BIG)
            ok = (await pg.evaluate(expect)) if expect else any(x not in before for x in after)
            if ok: break
        new = [x for x in after if x not in before]
        check(early, name + ': 누를 때 나중 코드는 아직 안 옴')
        check(held == before, name + ': 오기 전에는 아무것도 안 열림(누름을 붙잡음)')
        check(tip, name + ': 0.3초 넘게 기다리면 「여는 중…」')
        check(ok, name + ': 다 온 뒤 열림 → ' + (', '.join(new)[:120] or '(조건 확인)'))
        check(not await pg.evaluate("!!document.getElementById('jmLateTip')"), name + ': 「여는 중…」 사라짐')
        check(not errs, name + ': 콘솔 오류 0건' + (' ← ' + ' | '.join(errs)[:300] if errs else ''))
    finally: await b.close()
async def main():
    check(bool(TPL) and len(LATE) >= 20, '「나중」 묶음(template#jmLate)에 스크립트 %d개 · 「핵심」 %d개' % (len(LATE), len(CORE)))
    size = lambda L: sum(os.path.getsize(os.path.join(ROOT, 'weather', f)) for f in L if os.path.isfile(os.path.join(ROOT, 'weather', f)))
    cs, ls = size(CORE), size(LATE)
    check(cs <= (cs + ls) * 0.5, '핵심 묶음이 전체 스크립트의 절반 이하(%d KB / %d KB = %d%%)' % (cs // 1024, (cs + ls) // 1024, cs * 100 // (cs + ls)))
    for must in ['js/app.js', 'js/scene.js', 'js/env-engine.js', 'js/bell.js', 'js/recess.js', 'js/smooth.js', 'js/late-load.js', 'js/modal-safe.js', 'js/back-nav.js', 'js/mascot-outfit.js', 'js/class-plate.js']:
        check(must in CORE, '핵심에 있어야 하는 파일: ' + must)
    async with async_playwright() as p:
        # (가) 첫 화면: 나중 코드 없이 그려짐
        if not ONLY:
            b, pg, errs = await page(p, '')
            s = await pg.evaluate("""()=>({ done: JMLate.done, plate: !!document.querySelector('#envPlates img, #bgLayer img'), mascot: !!(document.getElementById('mascot') && document.getElementById('mascot').offsetWidth), neon: (document.getElementById('neonText') || {}).textContent, pill: (document.getElementById('skyTemp') || {}).textContent, led: !!document.getElementById('led').offsetWidth, sig: !!document.getElementById('dustSig').offsetWidth, tpl: document.querySelectorAll('script[src*="dayopen.js"]').length })""")
            check(not s['done'] and s['tpl'] == 0, '(가) 첫 화면이 보일 때 나중 코드는 아직 안 받음')
            check(s['plate'] and s['mascot'] and bool(s['neon']) and s['led'] and s['sig'], '(가) 첫 화면: 배경·캐릭터·네온(%s)·전광판·신호등 보임 · 날씨 알약 %s' % (s['neon'], s['pill']))
            await pg.wait_for_function('JMLate.done', timeout=20000); await pg.wait_for_timeout(2500)
            s = await pg.evaluate("""()=>({ info: JMLate.info(), g: ['NoticeAdmin','JMDayOpen','JMGallery','JMStats','JMBundle','JMCalBoard','JMHangulFlip','JMLevelKit','JMActivities','JMSong','JMLunch','JMSettingsTransfer','JMWxTabs','qrcode'].filter(k => !window[k]),
              acts: (window.JMActivities && JMActivities.list ? JMActivities.list().map(a => a.id) : null), pbs: !!document.getElementById('pbsBoard') })""")
            check(s['info']['state'] == 2 and not s['info']['failed'] and s['info']['total'] == len(LATE), '(가) 나중 코드 %d개 모두 옴(%s ms)' % (s['info']['total'], s['info']['ms']))
            check(not s['g'], '(가) 나중 전역이 모두 생김' + (' ← 없음: ' + ','.join(s['g']) if s['g'] else ''))
            acts = s['acts'] or []
            check(all(k in acts for k in ['calact', 'ttact', 'study', 'break']), '(가) 활동 등록부에 달력 활동·시간표 활동·일과 카드가 등록됨(%d개)' % len(acts))
            check(not errs, '(가) 콘솔 오류 0건' + (' ← ' + ' | '.join(errs)[:400] if errs else ''))
            await b.close()
        # (나) 오기 전에 누르기
        for bid in ['btn_weather', 'btn_outfit', 'btn_dust', 'btn_meal', 'btn_timetable', 'btn_calendar', 'btn_daily', 'btn_dayopen', 'btn_worksheet', 'btn_gallery', 'btn_stats', 'btn_install', 'btn_credits', 'btn_admin']:
            await tap(p, '(나) 하단 바 ' + bid, '&bar=open', '.bar-btn[data-id="%s"]' % bid)
        await tap(p, '(나) 네온 날짜', '', '#neon')
        await tap(p, '(나) 네온 교시', '', '#neon2')
        await tap(p, '(나) 전광판', '', '#led')
        await tap(p, '(나) 우체통', '', '#sgBox')
        await tap(p, '(나) 에이랩 입구', '', '#geEntry .hit')
        await tap(p, '(나) 반 명패', '', '#classPlate')
        await tap(p, '(나) 설정(소리)', '', '#spk', expect="!document.getElementById('sndMenu').hidden", instant=True)
        await tap(p, '(나) 정이·무니(메뉴 펴기)', '', '#mascot', expect="document.getElementById('bar').classList.contains('open')", instant=True)
        await tap(p, '(나) 아래 메뉴 더보기', '', '.dk-more', expect="document.getElementById('bar').classList.contains('open')", instant=True)
        for bid in ['btn_weather', 'btn_meal', 'btn_timetable', 'btn_calendar']: await tap(p, '(나) 아래 메뉴 ' + bid, '', '.dk-btn[data-dk="%s"]' % bid)
        await tap(p, '(나) 해(지금 날씨)', '', '#skyObj')
        await tap(p, '(나) 신호등', '', '#dustSig')
        # (다) 주소 시작
        for name, q, js in [('?dayopen=run', '&dayopen=run', "!!(window.JMDayOpen && JMDayOpen.running && JMDayOpen.running())"), ('?dayopen=open', '&dayopen=open', "!!document.querySelector('.do-box, #dayOpen, .dayopen, [class*=\"do-\"]')"),
                            ('?admin=1', '&admin=1', "document.body.classList.contains('adm-open')"), ('?stats=open', '&stats=open', "!!(window.JMStats && JMStats.isOpen())")]:
            if ONLY and ONLY not in name: continue
            b, pg, errs = await page(p, q)
            await pg.wait_for_function('JMLate.done', timeout=20000)
            ok = False
            for i in range(40):
                await pg.wait_for_timeout(200); ok = await pg.evaluate(js)
                if ok: break
            check(ok, '(다) 주소 시작 ' + name + ' → 열림'); check(not errs, '(다) ' + name + ' 콘솔 오류 0건' + (' ← ' + ' | '.join(errs)[:300] if errs else ''))
            await b.close()
        # (라) 나중 파일이 404: 한 번만 실패(다시 받아 회복) / 끝내 실패(나머지는 되고 안내가 뜸)
        for once in ([True, False] if not ONLY or '(라)' in ONLY else []):
            MISS[0] = 'js/xmas-play.js'; ONCE[0] = once
            b, pg, errs = await page(p, '&bar=open')
            await pg.wait_for_timeout(300)
            el = pg.locator('.bar-btn[data-id="btn_calendar"]').first; bx = await still(pg, el, await el.bounding_box()); await pg.mouse.click(bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2)
            await pg.wait_for_function('JMLate.done', timeout=40000); await pg.wait_for_timeout(1200)
            s = await pg.evaluate("({ f: JMLate.info().failed.map(x => x.split('?')[0]), xmas: !!window.JMXmasPlay, opened: !!(window.JMBoard && JMBoard.modalName()) || !!document.querySelector('.cb-root, [class*=\"calb\"]'), note: !!document.getElementById('jmLateFail') })")
            if once: check(not s['f'] and s['xmas'] and s['opened'] and not s['note'], '(라) 한 번 실패 → 다시 받아 모두 옴 · 붙잡은 누름(달력)도 열림 ' + json.dumps(s))
            else: check(s['f'] == ['js/xmas-play.js'] and s['opened'] and s['note'], '(라) 끝내 실패 → 그 파일만 빼고 나머지는 됨(달력 열림) · 「다시 열기」 안내 ' + json.dumps(s))
            MISS[0] = ''; await b.close()
        # (마) 되돌리기 스위치: ?late=off · config lateLoad:false · late-load.js 를 못 받음
        for name, q, cfg, miss in [('?late=off', '&late=off', 0, ''), ('config lateLoad:false', '', 1, ''), ('late-load.js 404', '', 0, 'js/late-load.js')] if not ONLY or '(마)' in ONLY else []:
            CFGOFF[0] = cfg; GONE[0] = miss; b, pg, errs = await page(p, '&bar=open' + q)
            s = await pg.evaluate("({ n: document.querySelectorAll('script[src]').length, g: ['NoticeAdmin','JMDayOpen','JMGallery','JMBundle','JMCalBoard'].filter(k => !window[k]), done: !window.JMLate || JMLate.done })")
            await pg.locator('.bar-btn[data-id="btn_calendar"]').first.click(); await pg.wait_for_timeout(600); o = await pg.evaluate(BIG)
            bad = [x for x in errs if not miss or '404' not in x]
            check(not s['g'] and s['done'] and s['n'] >= len(LATE) + len(CORE) - 1 and o, '(마) %s → 첫 화면 때 이미 모두 받음(script %d개), 바로 열림' % (name, s['n'])); check(not bad, '(마) ' + name + ' 콘솔 오류 0건' + (' ← ' + ' | '.join(bad)[:300] if bad else ''))
            CFGOFF[0] = 0; GONE[0] = ''; await b.close()
    print('\n' + ('모두 통과' if not fails else '실패 %d건' % len(fails)))
    sys.exit(1 if fails else 0)
asyncio.run(main())
