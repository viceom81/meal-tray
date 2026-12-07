# 날씨 못 받음 시나리오(playwright): python3 weather/test/wxnet/wxnet.pw.py [출력폴더]
#  (a) 직접 호출이 막히고 보관 값도 없음 → 「못 받았어요」+ 설정의 「날씨 점검」에 차단 추정
#  (b) 막혔지만 3시간 전 보관 값이 있음 → 기온 숫자 + 「저장된 날씨 · … 기준」 (진짜 최신인 척 안 함)
#  (c) 막혔지만 weatherProxyUrl(가짜 구글 주소)이 있음 → 서버 경유로 날씨가 나옴 + 점검 줄 「서버 경유」
#  (d) 정상 → 기온 숫자, 딱지 없음(회귀 없음)
import os, sys, re, json, mimetypes
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
OUT = next((a for a in sys.argv[1:] if not a.startswith('--')), '/tmp/wx_shots')
os.makedirs(OUT, exist_ok=True)
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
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
    return {'utc_offset_seconds': 32400, 'hourly': {'time': t, 'temperature_2m': f(temp), 'apparent_temperature': f(temp), 'relative_humidity_2m': f(50), 'precipitation_probability': f(10), 'precipitation': f(0), 'weather_code': f(3), 'cloud_cover': f(80), 'wind_speed_10m': f(2), 'snowfall': f(0)},
            'current': {'time': datetime.now(KST).strftime('%Y-%m-%dT%H:00'), 'temperature_2m': temp, 'apparent_temperature': temp, 'relative_humidity_2m': 50, 'weather_code': 3, 'cloud_cover': 80, 'wind_speed_10m': 2, 'precipitation': 0, 'snowfall': 0}, 'daily': {'time': [t[0][:10]], 'temperature_2m_max': [temp + 3], 'temperature_2m_min': [temp - 2]}}
ENV_H = ['temperature_2m','relative_humidity_2m','precipitation','rain','showers','snowfall','weather_code','cloud_cover','cloud_cover_low','cloud_cover_mid','cloud_cover_high','visibility','wind_speed_10m','wind_direction_10m','wind_gusts_10m','shortwave_radiation','direct_radiation','diffuse_radiation','is_day']
def env_json(temp=6):
    t = hours(1, 3); H = {'time': t}
    for k in ENV_H: H[k] = [temp if k == 'temperature_2m' else (3 if k == 'weather_code' else (80 if k.startswith('cloud') else (1 if k == 'is_day' else 0)))] * len(t)
    cur = {'time': datetime.now(KST).strftime('%Y-%m-%dT%H:00')}
    for k in ['temperature_2m','relative_humidity_2m','weather_code','cloud_cover','wind_speed_10m','wind_direction_10m','wind_gusts_10m','is_day']: cur[k] = temp if k == 'temperature_2m' else 1
    return {'utc_offset_seconds': 32400, 'hourly': H, 'current': cur}
def air_json():
    t = hours(0, 2); return {'hourly': {'time': t, 'pm10': [30] * len(t), 'pm2_5': [12] * len(t)}, 'current': {'time': t[0], 'pm10': 30, 'pm2_5': 12}}
def serve(route):
    u = unquote(route.request.url.split('?')[0].replace('http://wt.test', ''))
    fp = ROOT + u
    if os.path.isdir(fp): fp = os.path.join(fp, 'index.html')
    if not os.path.isfile(fp): route.fulfill(status=404, body='nf'); return
    body = open(fp, 'rb').read()
    if u.endswith('/weather/js/config.js') and PROXY[0]:
        body = body.replace(b"weatherProxyUrl: ''", ("weatherProxyUrl: '%s'" % PROXY[0]).encode())
    route.fulfill(status=200, body=body, content_type=mimetypes.guess_type(fp)[0] or 'application/octet-stream')
PROXY = ['']
PX = 'https://script.google.com/macros/s/AKfycTEST/exec'
hits = {'direct': 0, 'proxy': 0}
def gas(route):
    url = route.request.url
    if 'action=weatherGet' in url:
        hits['proxy'] += 1
        k = re.search(r'kind=(\w+)', url).group(1)
        body = {'forecast': forecast_json(9), 'env': env_json(9), 'air': air_json()}[k]
        route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(body)); return
    route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'rev': 'r1'}))
MODE = ['ok']
def om(mode):
    def h(route):
        hits['direct'] += 1
        url = route.request.url
        if (MODE[0] if mode == 'live' else mode) == 'block': route.abort('failed'); return
        k = 'air' if 'air-quality' in url else ('env' if 'past_days' in url else 'forecast')
        route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps({'forecast': forecast_json(6), 'env': env_json(6), 'air': air_json()}[k]))
    return h
def scenario(p, name, mode, proxy='', backdate=None, wait=12000, shot=None, q=''):
    PROXY[0] = proxy; hits['direct'] = hits['proxy'] = 0
    b = p.chromium.launch()
    c = b.new_context(viewport={'width': 1920, 'height': 1080}, service_workers='block', locale='ko-KR')
    c.route('http://wt.test/**', serve)
    c.route(re.compile(r'^https://script\.google\.com/'), gas)
    c.route(re.compile(r'^https://(air-quality-)?api\.open-meteo\.com/'), om(mode))
    c.route(lambda u: not u.startswith('http://wt.test') and 'script.google.com' not in u and 'open-meteo.com' not in u, lambda r: r.abort())
    pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://wt.test/weather/index.html' + q, wait_until='load')
    if backdate is not None:   # 먼저 정상으로 한 번 받아 보관시키고, N시간 전에 받은 것처럼 되돌린 뒤 막힌 상태로 다시 열기
        pg.wait_for_timeout(4000)
        pg.evaluate("(h)=>{ for (const k of Object.keys(localStorage)) { try { const o = JSON.parse(localStorage.getItem(k)); if (k.indexOf('jm-env.v1') >= 0 && o.at) { o.at -= h*3600000; localStorage.setItem(k, JSON.stringify(o)); } else if (k.indexOf('jm-weather-api.v1') >= 0 && o.savedAt) { o.savedAt = new Date(new Date(o.savedAt).getTime() - h*3600000).toISOString(); if (o.dustAt) o.dustAt = o.savedAt; localStorage.setItem(k, JSON.stringify(o)); } else if (k.indexOf('wxcheck') >= 0) localStorage.removeItem(k); } catch (e) {} } }", backdate)
        MODE[0] = 'block'; pg.reload(wait_until='load')
    pg.wait_for_timeout(wait)
    pill = pg.evaluate("()=>({t: (document.getElementById('skyTemp')||{}).textContent, age: (document.getElementById('skyAge')||{}).textContent, ageHidden: (document.getElementById('skyAge')||{hidden:true}).hidden, sample: document.body.classList.contains('wx-sample')})")
    pg.evaluate("()=>{ if (window.JMWxNet) JMWxNet.paint(localStorage); }")
    line = pg.evaluate("()=>(document.getElementById('wxCheck')||{}).textContent")
    if shot: pg.screenshot(path=os.path.join(OUT, shot))
    print('   [%s] pill=%s line=%s hits=%s errs=%d' % (name, pill, line, dict(hits), len(errs)))
    b.close(); return pill, line, errs
with sync_playwright() as p:
    pill, line, errs = scenario(p, 'a-막힘·보관 없음', 'block', shot='a_blocked_nocache.png')
    check(pill['t'] == '못 받았어요', '(a) 알약이 「못 받았어요」')
    check('차단 추정' in (line or ''), '(a) 날씨 점검 줄에 차단 추정: ' + str(line))
    check(not errs, '(a) 화면 오류 없음 ' + str(errs[:2]))
    MODE[0] = 'ok'
    pill, line, errs = scenario(p, 'b-막힘·3시간 전 보관', 'live', backdate=3, shot='b_blocked_cached.png')
    check(pill['t'] not in (None, '못 받았어요') and not pill['ageHidden'] and '저장된 날씨 · ' in (pill['age'] or '') and '기준' in pill['age'], '(b) 보관 값 + 시각 표시: ' + str(pill))
    check('못 받았어요' not in (pill['t'] or ''), '(b) 예시 아님')
    MODE[0] = 'ok'
    pill, line, errs = scenario(p, 'c-막힘·서버 경유', 'block', proxy=PX, shot='c_proxy.png', q='?snd=open')
    check(hits['proxy'] >= 1, '(c) 프록시 호출됨')
    check(pill['t'] != '못 받았어요' and pill['ageHidden'], '(c) 서버 경유로 날씨 표시(딱지 없음): ' + str(pill))
    check('서버 경유' in (line or ''), '(c) 점검 줄 서버 경유: ' + str(line))
    pill, line, errs = scenario(p, 'd-정상', 'ok', wait=4000, shot='d_normal.png')
    check(pill['t'] != '못 받았어요' and pill['ageHidden'] and not pill['sample'], '(d) 정상 경로 그대로: ' + str(pill))
    check('최근 성공' in (line or ''), '(d) 점검 줄 최근 성공: ' + str(line))
print('FAILED: %d' % len(fails) if fails else 'ALL OK')
sys.exit(1 if fails else 0)
