# 첫 화면 시험(playwright): python3 weather/test/quickboot/quickboot.pw.py [출력폴더] [--school baebong] [--root 폴더] [--json 파일] [--base]
#  날씨 서버를 8초 늦게 대답하게 해 두고, 보관 날씨가 (가) 10분 전 (나) 5시간 전 (다) 어제(밤 10시쯤) (라) 없음 일 때
#  「화면이 처음 보이는 시각(ms)」과 그때 보이는 내용, 새 값이 온 뒤의 내용을 적어요.
#  보관 값은 「받은 때의 지금 기온 15° · 오늘 시간별 예보 7° · 어제 최고 20° · 오늘 최고 9°」, 새 값은 4°.
#  → 묵은 보관 값(나·다)은 15°(그때의 지금)가 아니라 7°(지금 시각 예보)와 「저장된 날씨 · … 기준」이 보여야 하고, 오늘 최고는 20°(어제)가 아니라 9°여야 해요.
import os, sys, re, json, mimetypes, asyncio
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from urllib.parse import unquote
from playwright.async_api import async_playwright
A = sys.argv[1:]
def opt(n, d=None): return A[A.index(n) + 1] if n in A else d
pos = [a for i, a in enumerate(A) if not a.startswith('--') and (i == 0 or A[i - 1] not in ('--school', '--root', '--json'))]
OUT = pos[0] if pos else '/tmp/qb_shots'; os.makedirs(OUT, exist_ok=True)
ROOT = os.path.abspath(opt('--root') or os.path.join(os.path.dirname(__file__), '..', '..', '..'))
SCHOOL = opt('--school', ''); Q = ('?school=' + SCHOOL) if SCHOOL else ''
BASE = '--base' in A   # 고치기 전 코드(비교용): 통과·실패를 따지지 않고 숫자만 적어요
DELAY = 8.0
fails = []
def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c and not BASE: fails.append(m)
KST = ZoneInfo('Asia/Seoul')
def hours(past, days):
    d0 = datetime.now(KST).replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=past)
    return [(d0 + timedelta(hours=h)).strftime('%Y-%m-%dT%H:00') for h in range((past + days) * 24)]
TODAY = datetime.now(KST).strftime('%Y-%m-%d')
def NOW15(): n = datetime.now(KST); return n.replace(minute=n.minute - n.minute % 15).strftime('%Y-%m-%dT%H:%M')
def forecast_json(cur, hr):
    t = hours(1, 7); f = lambda v: [v] * len(t)
    temp = [18 if x[:10] < TODAY else hr for x in t]
    days = sorted(set(x[:10] for x in t))
    return {'utc_offset_seconds': 32400, 'hourly': {'time': t, 'temperature_2m': temp, 'apparent_temperature': temp, 'relative_humidity_2m': f(50), 'precipitation_probability': f(10), 'precipitation': f(0), 'weather_code': f(3), 'cloud_cover': f(80), 'wind_speed_10m': f(2), 'snowfall': f(0)},
            'current': {'time': NOW15(), 'temperature_2m': cur, 'apparent_temperature': cur, 'relative_humidity_2m': 50, 'weather_code': 3, 'cloud_cover': 80, 'wind_speed_10m': 2, 'precipitation': 0, 'snowfall': 0},
            'daily': {'time': days, 'temperature_2m_max': [20 if d < TODAY else hr + 2 for d in days], 'temperature_2m_min': [12 if d < TODAY else hr - 4 for d in days]}}
ENV_H = ['temperature_2m','relative_humidity_2m','precipitation','rain','showers','snowfall','weather_code','cloud_cover','cloud_cover_low','cloud_cover_mid','cloud_cover_high','visibility','wind_speed_10m','wind_direction_10m','wind_gusts_10m','shortwave_radiation','direct_radiation','diffuse_radiation','is_day']
def env_json(cur, hr, days=3):
    t = hours(1, days); H = {'time': t}
    for k in ENV_H: H[k] = [(18 if x[:10] < TODAY else hr) if k == 'temperature_2m' else (3 if k == 'weather_code' else (80 if k.startswith('cloud') else (1 if k == 'is_day' else (20000 if k == 'visibility' else 0)))) for x in t]
    c = {'time': NOW15()}
    for k in ['temperature_2m','relative_humidity_2m','weather_code','cloud_cover','wind_speed_10m','wind_direction_10m','wind_gusts_10m','is_day']: c[k] = cur if k == 'temperature_2m' else 1
    return {'utc_offset_seconds': 32400, 'hourly': H, 'current': c}
def both_json(cur, hr):   # 예보 두 가지를 한 번에 받는 모양(js/wx-net.js NET.shared): 어제부터 8일, 항목은 모두
    a, b = env_json(cur, hr, 7), forecast_json(cur, hr)
    return {**b, 'hourly': {**a['hourly'], **b['hourly']}, 'current': {**a['current'], **b['current']}}
def air_json():
    t = hours(0, 2); return {'hourly': {'time': t, 'pm10': [30] * len(t), 'pm2_5': [12] * len(t)}, 'current': {'time': t[0], 'pm10': 30, 'pm2_5': 12}}
async def serve(route):
    u = unquote(route.request.url.split('?')[0].replace('http://wt.test', ''))
    fp = ROOT + u
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    if not os.path.isfile(fp): await route.fulfill(status=404, body='nf'); return
    await route.fulfill(status=200, body=open(fp, 'rb').read(), content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
MODE = ['seed']
async def om(route):
    url = route.request.url
    k = 'air' if 'air-quality' in url else ('both' if 'past_days' in url and 'forecast_days=7' in url else 'env' if 'past_days' in url else 'forecast')
    if MODE[0] == 'seed': body = {'forecast': forecast_json(15, 7), 'env': env_json(15, 7), 'both': both_json(15, 7), 'air': air_json()}[k]
    else:
        await asyncio.sleep(DELAY)   # 느린 망: 8초 뒤에야 대답(다른 요청은 막지 않아요)
        body = {'forecast': forecast_json(4, 4), 'env': env_json(4, 4), 'both': both_json(4, 4), 'air': air_json()}[k]
    try: await route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body))
    except Exception: pass
INIT = """(()=>{ window.__qb = { t: null };
  const look = () => { const h = document.documentElement; if (!h || !document.body || window.__qb.t != null) return; if (window.__qb.seen && !h.classList.contains('jm-boot') && !h.classList.contains('jm-soft-vt')) window.__qb.t = Math.round(performance.now()); else if (h.classList.contains('jm-boot') || h.classList.contains('jm-soft-vt')) window.__qb.seen = 1; };
  const iv = setInterval(() => { const h = document.documentElement; if (h && h.classList.contains('jm-boot')) window.__qb.seen = 1; look(); if (window.__qb.t != null) clearInterval(iv); }, 10); })();"""
SNAP = """()=>{ const $=i=>document.getElementById(i), B=window.WEATHER_BOARD, E=window.JM_ENV||{}, ag=$('skyAge');
  return { t: window.__qb.t, pill: ($('skyTemp')||{}).textContent, age: ag && !ag.hidden ? ag.textContent : '', dust: ($('dustSig')||{getAttribute(){}}).getAttribute('aria-label'),
    neon: ($('neonText')||{}).textContent, neon2: ($('neonText2')||{}).textContent, night: document.body.classList.contains('night'), phase: window.Scene && Scene.phase, envSrc: E.source, envTemp: E.temp == null ? null : Math.round(E.temp),
    tmx: B && B.current ? B.current.tempMax : null, cur: B && B.current ? B.current.temp : null, stale: B ? !!B.stale : null, sample: document.body.classList.contains('wx-sample'), opacity: getComputedStyle(document.body).opacity,
    plate: !!document.querySelector('#envPlates img, #bgLayer img'), mascot: !!($('mascot') && $('mascot').offsetWidth) }; }"""
BACK = """(h)=>{ const sh = s => new Date(new Date(s).getTime() - h*3600000).toISOString();
  const shK = s => { const d = new Date(new Date(s + ':00+09:00').getTime() - h*3600000 + 9*3600000); return d.toISOString().slice(0, 16); };   // 'YYYY-MM-DDTHH:MM'(한국 시각) 을 h 시간 앞으로
  for (const k of Object.keys(localStorage)) { try { const o = JSON.parse(localStorage.getItem(k)); if (!o) continue;
  if (k.indexOf('jm-env.v1') >= 0 && o.at) { o.at -= h*3600000; if (o.j && o.j.current && o.j.current.time) o.j.current.time = shK(o.j.current.time); localStorage.setItem(k, JSON.stringify(o)); }
  else if (k.indexOf('jm-weather-api.v1') >= 0 && o.savedAt) { o.savedAt = sh(o.savedAt); if (o.dustAt) o.dustAt = sh(o.dustAt); if (o.weather && o.weather.fetchedAt) o.weather.fetchedAt = sh(o.weather.fetchedAt);
    if (o.weather && o.weather.current && o.weather.current.time) o.weather.current.time = shK(o.weather.current.time); localStorage.setItem(k, JSON.stringify(o)); } } catch (e) {} } }"""
async def scenario(p, name, backH, shot):
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
    c = await b.new_context(viewport={'width': 1920, 'height': 1080}, service_workers='block', locale='ko-KR', timezone_id='Asia/Seoul')
    await c.route('http://wt.test/**', serve)
    await c.route(re.compile(r'^https://(air-quality-)?api\.open-meteo\.com/'), om)
    async def block(r): await r.abort()
    await c.route(lambda u: not u.startswith('http://wt.test') and 'open-meteo.com' not in u, block)
    await c.add_init_script(INIT)
    pg = await c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'net::ERR' not in m.text and 'Failed to load resource' not in m.text else None)
    MODE[0] = 'seed'
    if backH is not None:
        await pg.goto('http://wt.test/weather/index.html' + Q, wait_until='load'); await pg.wait_for_timeout(3500)
        await pg.evaluate(BACK, backH)
        try: await pg.evaluate("()=>sessionStorage.removeItem('jm_soft')")
        except Exception: pass
    MODE[0] = 'slow'
    await pg.goto('about:blank'); await pg.goto('http://wt.test/weather/index.html' + Q, wait_until='commit')
    await pg.wait_for_function('() => window.__qb && window.__qb.t != null', timeout=15000)
    await pg.wait_for_timeout(700)
    first = await pg.evaluate(SNAP)
    await pg.screenshot(path=os.path.join(OUT, shot + '_first.png'))
    await pg.wait_for_timeout(int(DELAY * 1000) + 5000)
    last = await pg.evaluate(SNAP)
    await pg.screenshot(path=os.path.join(OUT, shot + '_after.png'))
    await b.close()
    print('   [%s] 처음 보인 때 %sms · 처음: 알약 %s / 딱지 "%s" / 신호등 %s / 오늘 최고 %s / 밤낮 %s  → 뒤: 알약 %s / 딱지 "%s" / 오류 %d' % (name, first['t'], first['pill'], first['age'], (first['dust'] or '')[:22], first['tmx'], first['phase'], last['pill'], last['age'], len(errs)))
    for e in errs[:3]: print('      ', e[:200])
    return first, last, errs
res = {}
async def main():
  async with async_playwright() as p:
      hourNow = datetime.now(KST).hour
      YBACK = min(hourNow + 2, 23.5)   # 어제 밤 10시쯤 받은 것(24시간 한도 안에서 날짜가 바뀌게)
      for key, name, back in [('a', '가-10분 전', 10 / 60), ('b', '나-5시간 전', 5), ('c', '다-어제', YBACK), ('d', '라-없음', None)]:
          f, l, e = await scenario(p, name, back, key + ('_' + SCHOOL if SCHOOL else ''))
          res[key] = {'first': f, 'last': l, 'errs': e}
          check(not e, '(%s) 콘솔·화면 오류 0건 %s' % (name, e[:1]))
          check(f['t'] is not None and f['t'] < 3000, '(%s) 화면이 3초 안에 보임: %sms' % (name, f['t']))
          check(f['plate'] and f['mascot'] and (f['neon2'] or '').strip() != '', '(%s) 건물·마스코트·시계 간판이 첫 화면에 있음' % name)
          check(l['pill'] == '4°' and l['age'] == '', '(%s) 새 값이 오면 4°, 딱지 없음: %s "%s"' % (name, l['pill'], l['age']))
          if key == 'a': check(re.match(r'^\d+°$', f['pill'] or '') and f['pill'] != '4°' and f['age'] == '', '(가) 30분 안의 보관 값은 딱지 없이 그대로: %s "%s"' % (f['pill'], f['age']))
          if key in ('b', 'c'):
              check(f['pill'] == '7°', '(%s) 그때의 지금(15°)이 아니라 지금 시각 예보(7°): %s' % (name, f['pill']))
              check('저장된 날씨' in f['age'] and '기준' in f['age'], '(%s) 「저장된 날씨 · … 기준」 딱지: "%s"' % (name, f['age']))
              check(f['tmx'] == 9, '(%s) 오늘 최고는 오늘 날짜 값(9°), 어제 값(20°) 아님: %s' % (name, f['tmx']))
          if key == 'c': check('어제' in f['age'] or hourNow >= 22, '(다) 딱지에 「어제」: "%s"' % f['age'])
          if key == 'd':
              check(f['pill'] == '받는 중', '(라) 알약 「받는 중」: %s' % f['pill'])
              check('받는 중' in (f['dust'] or ''), '(라) 신호등 「받는 중」: %s' % f['dust'])
          expNight = hourNow >= 20 or hourNow < 5
          if hourNow not in (5, 6, 7, 17, 18, 19): check((f['phase'] == 'night') == expNight, '(%s) 밤낮은 지금 시각으로: %s' % (name, f['phase']))
asyncio.run(main())
if opt('--json'): json.dump(res, open(opt('--json'), 'w'), ensure_ascii=False, indent=1)
print('FAILED: %d' % len(fails) if fails else 'ALL OK')
sys.exit(1 if fails else 0)
