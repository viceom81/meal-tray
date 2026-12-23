/*
 * env-engine.js — 실시간 환경 엔진 (서울정문학교 상황판)
 * ------------------------------------------------------------
 * "지금 교실 창밖(학교 앞)에서 보이는 모습"에 가깝게: 해 높이·구름·햇빛 세기·비/눈 세기·바람·시정(안개)을
 * 1분마다 계산해서 그림 위에 이어지는(연속) 빛·색을 입혀요. 자세한 값·조정 상수는 ENV_ENGINE.md.
 *
 * 자료:  Open-Meteo /v1/forecast (키 없음) — 12분마다 새로 받고, 그 사이는 시간 자료를 1분 단위로 보간
 *        (minutely_15 는 한국에서는 시간 자료를 보간한 값이라 따로 받지 않아요)
 * 계산:  js/sun-position.js (해·달 위치, 달 모양)
 * 결과:  window.JM_ENV (아래 계약) + window 'jm-env' 이벤트(값이 바뀔 때)
 * 화면:  #envPlates  배경판(새벽·낮·노을·밤) 4장을 해 높이로 섞기 + 하늘 띠 색 보정
 *        #envTint    건물 쪽 빛 색(곱하기·부드러운 빛), 햇빛 방향, 뿌연 공기, 안개
 *        #seasonLayer 밝기 필터, #nightLights(창문·차양 불빛) 투명도, #starsImg(별) 투명도
 *        scene.js 의 비·눈 입자는 JM_ENV 의 강수 세기·바람을 매 프레임 읽어요
 *
 * 연결(app.js):  applyScene() 안에서 JMEnv.focus(지금이면 null, 시간 칸이면 {day, hour})
 *                phaseAt(d) → JMEnv.phaseAt(d) (새벽·낮·노을·밤 경계를 해 높이로)
 * 점검 주소:     ?envmock=clear_noon (test/env-mock/*.json, 날짜는 오늘로 옮겨요)  ?envdebug=1 (값 표시)
 *                ?time=17:05  ?date=2026-12-02  ?state=rain  ?phase=night  ?env=off (엔진 끄기)
 */
(function (global) {
  'use strict';
  var Q = new URLSearchParams(global.location.search);
  if (Q.get('env') === 'off') return;

  var LAT = 37.4616, LON = 126.9164;
  (function () { var k = global.WEATHER_CONFIG && global.WEATHER_CONFIG.kma; if (k && typeof k.lat === 'number' && typeof k.lon === 'number') { LAT = k.lat; LON = k.lon; } })(); // 학교 프로필 좌표(js/school.js → config.js)
  // 닫힌 실패(2026-12-08): 정문이 아닌 학교의 좌표가 없으면 정문 좌표(위 값)로 해·달 위치를 계산하지 않아요 → 환경 엔진을 켜지 않아요(?env=off 와 같은 모드, 시간대는 간단 계산으로)
  if (global.JMSchool && global.JMSchool.strict && !(global.WEATHER_CONFIG && global.WEATHER_CONFIG.kma && typeof global.WEATHER_CONFIG.kma.lat === 'number' && typeof global.WEATHER_CONFIG.kma.lon === 'number')) return;
  var REFRESH_MIN = 12, CACHE_KEY = 'jm-env.v1', CACHE_MAX_H = 6, QUICK_MAX_H = 24, MIN = 60000, HOUR = 3600000;   // QUICK_MAX_H: 첫 화면을 보관 자료로 먼저 그릴 때의 한도(새 자료를 못 받으면 6시간 규칙으로 돌아가요)
  var HOURLY = ['temperature_2m', 'relative_humidity_2m', 'precipitation', 'rain', 'showers', 'snowfall', 'weather_code',
    'cloud_cover', 'cloud_cover_low', 'cloud_cover_mid', 'cloud_cover_high', 'visibility',
    'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m', 'shortwave_radiation', 'direct_radiation', 'diffuse_radiation', 'is_day'];
  var CURRENT = ['temperature_2m', 'relative_humidity_2m', 'weather_code', 'cloud_cover', 'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m', 'is_day'];
  // '앞선 1시간 합계·평균' 값(시각 표시는 끝 시각) → 가운데(-30분)로 옮겨 보간
  var BACKWARD = { shortwave_radiation: 1, direct_radiation: 1, diffuse_radiation: 1, precipitation: 1, rain: 1, showers: 1, snowfall: 1, wind_gusts_10m: 1 };

  // ===== 조정 상수(ENV_ENGINE.md 표와 같아요) =====
  var TUNE = {
    // 배경판 섞기: 해 고도(°)
    nightFull: -10, nightZero: -3,      // 밤판: -10° 이하 1 → -3° 이상 0 (반은 -6.5°)
    dayZero: 1, dayFull: 8,             // 낮판: 1° 이하 0 → 8° 이상 1 (반은 4.5°)
    muteTwilight: 0.75,                 // 흐리면 노을·새벽판(알록달록) 비중을 이만큼까지 줄여요
    // 각 판이 '원래 나타내는' 밝기(0~1). 실제 밝기와의 차이만큼 필터를 걸어요
    plateLight: { day: { clear: 0.85, mostly_cloudy: 0.78, cloudy: 0.66, rain: 0.5, snow: 0.6, dust_bad: 0.7 }, dawn: 0.3, sunset: 0.3, night: 0.05 },
    plateCloud: { clear: 0.1, mostly_cloudy: 0.5, cloudy: 0.9, rain: 0.95, snow: 0.9, dust_bad: 0.2 },
    plateHaze: { dust_bad: 0.6 },
    brightGain: 0.6, brightMin: 0.62, brightMax: 1.08,
    // 계절 층(나무·화분)은 그림에 시간대가 없어서 판 섞임만큼 어둡게
    seasonBright: { day: 1, dawn: 0.88, sunset: 0.88, night: 0.55 }, seasonSat: { day: 1, dawn: 0.95, sunset: 0.95, night: 0.8 },
    // 빛 색
    warmMax: 0.3, warmColor: [255, 168, 88],     // 황금 시간(해 0~10°) 부드러운 빛
    blueMax: 0.32, blueColor: [140, 160, 225],   // 시민박명(-10~0°) 푸른 곱하기
    gloomMax: 0.34, gloomColor: [178, 188, 204], // 비·흐림 회청색 곱하기
    snowSoft: 0.14, snowColor: [222, 236, 255],
    sunSideMax: 0.16,                             // 햇빛 방향 쪽 밝기(남향 건물 가정)
    // 불빛·별·안개
    lightsOn: 0.42, lightsFull: 0.16,             // 밝기 0.42 아래로 내려가면 창문 불빛이 켜지기 시작, 0.16 에서 다 켜짐
    fogVisStart: 5000, fogVisFull: 400,           // 시정 5 km 부터 안개, 400 m 에서 가장 짙게
    fogMax: 0.5, hazeMax: 0.3,
    skyMix: 0.22                                  // 하늘 띠 색 보정 세기
  };

  // ===== 작은 도구 =====
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function bell(x, a, peak, b) { return x <= a || x >= b ? 0 : x < peak ? sstep(a, peak, x) : 1 - sstep(peak, b, x); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mix(c1, c2, t) { return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)]; }
  function hex(c) { return '#' + c.map(function (v) { v = Math.round(clamp(v, 0, 255)); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function rgba(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (+a).toFixed(3) + ')'; }
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  function lum(c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function V(u) { return global.APP_V ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'v=' + global.APP_V : u; }
  function FS(u) { return global.JMFill ? global.JMFill.src(u) : u; } // 16:9 가 아닌 화면: 옆·위아래로 이어 그린 그림(js/scene-fill.js)
  function r3(x) { return x == null ? null : Math.round(x * 1000) / 1000; }

  // ===== 시각(app.js 와 같은 ?time= 규칙 + ?date=) =====
  var TIME_OV = /^\d{1,2}:\d{2}$/.test(Q.get('time') || '') ? Q.get('time').split(':').map(Number) : null;
  var DATE_OV = /^\d{4}-\d{2}-\d{2}$/.test(Q.get('date') || '') ? Q.get('date').split('-').map(Number) : null;
  var T0 = Date.now();
  function now() {
    var d = new Date();
    if (DATE_OV) d.setFullYear(DATE_OV[0], DATE_OV[1] - 1, DATE_OV[2]);
    if (TIME_OV) { d.setHours(TIME_OV[0], TIME_OV[1], 0, 0); d = new Date(d.getTime() + (Date.now() - T0)); } // 고정 시각에서 흘러가게
    return d;
  }

  // ===== 자료 받기 =====
  var data = null, source = 'none', dataAt = 0; // dataAt: 지금 쓰는 자료를 받은 때(ms) — 오래되면 app.js 가 알약 옆에 「오전 9시 기준」을 붙여요
  function apiUrl() {
    return 'https://api.open-meteo.com/v1/forecast?latitude=' + LAT + '&longitude=' + LON +
      '&hourly=' + HOURLY.join(',') + '&current=' + CURRENT.join(',') +
      '&timezone=Asia%2FSeoul&past_days=1&forecast_days=3&wind_speed_unit=ms';
  }
  function parse(j, shiftDays) {
    if (!j || !j.hourly || !j.hourly.time) throw new Error('env: 응답 형식이 달라요');
    var off = (j.utc_offset_seconds != null ? j.utc_offset_seconds : 32400) * 1000, sh = (shiftDays || 0) * 86400000;
    function ms(s) { var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(s); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) - off + sh : NaN; }
    var out = { t: j.hourly.time.map(ms), f: {}, cur: null };
    HOURLY.forEach(function (k) { out.f[k] = j.hourly[k] || null; });
    if (j.current && j.current.time) { out.cur = { t: ms(j.current.time) }; CURRENT.forEach(function (k) { out.cur[k] = num(j.current[k]); }); }
    return out;
  }
  var cacheAt = 0, quickPending = false;   // quickPending: 보관 자료로 먼저 그려 두고 첫 새 자료를 기다리는 중
  function saveCache(j) { try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), j: j })); } catch (e) {} }
  function loadCache(maxH) {
    try { var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); if (c && Date.now() - c.at < (maxH || CACHE_MAX_H) * HOUR) { cacheAt = c.at; return c.j; } } catch (e) {}
    return null;
  }
  // 첫 화면: 새 자료를 기다리지 않고 보관 자료(시간별 예보를 지금 시각으로 보간)로 먼저 그려요. 알약 옆에는 「저장된 날씨 · … 기준」이 붙어요(app.js wxAge)
  function quickStart() {
    if (data || Q.get('envmock') || Q.get('quick') === 'off') return;
    var c = loadCache(QUICK_MAX_H); if (!c) return;
    try { data = parse(c); source = 'cache'; dataAt = cacheAt; quickPending = true; } catch (e) { data = null; source = 'none'; dataAt = 0; }
  }
  function fetchJSON(url) {
    var ctl = global.AbortController ? new AbortController() : null, tm = ctl && setTimeout(function () { ctl.abort(); }, 12000);
    return fetch(url, { cache: 'no-store', signal: ctl ? ctl.signal : undefined }).then(function (r) {
      clearTimeout(tm); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json();
    });
  }
  // 직접 호출 → (설정돼 있으면) 서버 대체 경로 → 쉬었다 다시 2번(js/wx-net.js). 없으면 예전처럼 한 번. 왜 실패했는지는 「날씨 점검」·사용 기록에 남겨요(개인정보 없음)
  function liveJSON() {
    var N = global.JMWxNet; if (!N) return fetchJSON(apiUrl());
    var inf = {}, st = null; try { st = global.localStorage; } catch (e) {}
    return N.getJSON(apiUrl(), { fetch: function (u, o) { return fetch(u, o); }, timeoutMs: 12000, kind: 'env', lat: LAT, lon: LON, storage: st,
      proxyUrl: (global.WEATHER_CONFIG && global.WEATHER_CONFIG.weatherProxyUrl) || '', onInfo: function (i) { inf = i; } }).then(function (j) {
      N.note(st, 'env', { ok: true, via: inf.via, tries: inf.tries, directCls: inf.directCls });
      if (inf.via === 'proxy') N.usage('ok_proxy'); else if (inf.tries > 1) N.usage('ok_retry');
      N.paint(st); return j;
    }, function (e) {
      var c = (inf && inf.cls) || N.classify(e); N.note(st, 'env', { ok: false, cls: c, directCls: inf && inf.directCls }); N.usage('fail_' + c); N.paint(st); throw e;
    });
  }
  function refresh() {
    var mock = Q.get('envmock');
    if (mock) {
      return fetchJSON(V('test/env-mock/' + encodeURIComponent(mock) + '.json')).then(function (j) {
        // 연습 자료 날짜를 오늘로 옮겨요(첫날이 어제가 되게: past_days=1 과 같은 모양)
        var first = /^(\d{4})-(\d{2})-(\d{2})/.exec(j.hourly.time[0]), n = now();
        var d0 = Date.UTC(+first[1], first[2] - 1, +first[3]), today = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
        data = parse(j, Math.round((today - d0) / 86400000) - 1); source = 'mock'; update(true);
      }).catch(function (e) { console.warn('[환경] 연습 자료를 못 읽었어요:', e.message); });
    }
    return liveJSON().then(function (j) { quickPending = false; data = parse(j); source = 'live'; dataAt = Date.now(); saveCache(j); update(true); })
      .catch(function (e) {
        quickPending = false;
        if (source === 'cache' && Date.now() - dataAt >= CACHE_MAX_H * HOUR) { data = null; source = 'none'; dataAt = 0; }   // 먼저 그려 둔 보관 자료가 6시간을 넘었으면 더 쓰지 않아요
        if (!data) { var c = loadCache(); if (c) { try { data = parse(c); source = 'cache'; dataAt = cacheAt; } catch (x) {} } }
        console.warn('[환경] Open-Meteo 자료를 못 받았어요' + (data ? '(앞서 받은 자료로 계속)' : '(날씨 상태로 대신)') + ':', e.message);
        update(true);
      });
  }

  // ===== 보간 =====
  function idx(t) { // t 를 사이에 둔 두 칸과 비율
    var T = data.t, n = T.length;
    if (!n) return null;
    if (t <= T[0]) return [0, 0, 0];
    if (t >= T[n - 1]) return [n - 1, n - 1, 0];
    var lo = 0, hi = n - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (T[mid] <= t) lo = mid; else hi = mid; }
    return [lo, hi, (t - T[lo]) / (T[hi] - T[lo])];
  }
  function at(k, t) {
    var a = data.f[k]; if (!a) return null;
    var p = idx(BACKWARD[k] ? t + 30 * MIN : t); if (!p) return null;
    var x = num(a[p[0]]), y = num(a[p[1]]);
    if (x == null) return y; if (y == null) return x;
    return lerp(x, y, p[2]);
  }
  function codeAt(t) { var a = data.f.weather_code; if (!a) return null; var p = idx(t + 30 * MIN); return p ? num(a[p[2] > 0 ? p[1] : p[0]]) : null; }
  function windAt(t) { // 방향은 바람 벡터로 보간(350°→10° 를 180° 로 돌지 않게)
    var s = data.f.wind_speed_10m, d = data.f.wind_direction_10m; if (!s || !d) return null;
    var p = idx(t); if (!p) return null;
    function uv(i) { var v = num(s[i]) || 0, r = (num(d[i]) || 0) * Math.PI / 180; return [v * Math.sin(r), v * Math.cos(r)]; }
    var a = uv(p[0]), b = uv(p[1]), u = lerp(a[0], b[0], p[2]), w = lerp(a[1], b[1], p[2]);
    var dir = Math.atan2(u, w) * 180 / Math.PI; if (dir < 0) dir += 360;
    return { speed: lerp(num(s[p[0]]) || 0, num(s[p[1]]) || 0, p[2]), dir: dir };
  }
  function sampleData(t, isNow) {
    var w = windAt(t) || { speed: null, dir: null };
    var I = {
      cloud: at('cloud_cover', t), low: at('cloud_cover_low', t), mid: at('cloud_cover_mid', t), high: at('cloud_cover_high', t),
      sw: at('shortwave_radiation', t), dir: at('direct_radiation', t), dif: at('diffuse_radiation', t), vis: at('visibility', t),
      precip: at('precipitation', t), rain: at('rain', t), showers: at('showers', t), snow: at('snowfall', t), code: codeAt(t),
      ws: w.speed, wd: w.dir, gust: at('wind_gusts_10m', t), rh: at('relative_humidity_2m', t), temp: at('temperature_2m', t)
    };
    var C = data.cur;
    if (isNow && C && C.t) { // '지금'은 15분 자료(current)를 더 믿어요 — 45분 지나면 시간 자료로
      var k = clamp(1 - Math.abs(t - C.t) / (45 * MIN), 0, 1);
      if (k > 0) {
        [['cloud', 'cloud_cover'], ['rh', 'relative_humidity_2m'], ['temp', 'temperature_2m'], ['gust', 'wind_gusts_10m'], ['ws', 'wind_speed_10m']].forEach(function (m) {
          if (C[m[1]] != null) I[m[0]] = I[m[0]] == null ? C[m[1]] : lerp(I[m[0]], C[m[1]], k);
        });
        if (C.wind_direction_10m != null && k > 0.5) I.wd = C.wind_direction_10m;
        if (C.weather_code != null && k > 0.5) I.code = C.weather_code;
      }
    }
    return I;
  }
  // 자료가 없거나 ?state= 로 정했을 때: 날씨 상태 → 대표값
  var STATE_IN = { // cloud, low, mid, high, precip(mm/h), snow(cm/h), vis(m), rh, ws, code
    clear: [8, 0, 3, 10, 0, 0, 24000, 45, 2.5, 0], mostly_cloudy: [55, 30, 40, 35, 0, 0, 20000, 55, 3, 2],
    cloudy: [95, 85, 70, 50, 0, 0, 15000, 70, 3, 3], rain: [100, 95, 85, 60, 3, 0, 6000, 95, 4, 63],
    shower: [95, 85, 80, 50, 8, 0, 4000, 95, 6, 81], snow: [100, 92, 85, 60, 1.5, 1.2, 2500, 90, 3, 73],
    dust_bad: [20, 5, 15, 20, 0, 0, 7000, 50, 2.5, 0], thunder: [100, 95, 90, 70, 10, 0, 4000, 95, 7, 95]
  };
  function sampleState(st) {
    var s = STATE_IN[st] || STATE_IN.clear;
    return { cloud: s[0], low: s[1], mid: s[2], high: s[3], sw: null, dir: null, dif: null, vis: s[6], precip: s[4], rain: s[5] ? 0 : s[4], showers: 0,
      snow: s[5], code: s[9], ws: s[8], wd: 290, gust: s[8] * 1.8, rh: s[7], temp: null };
  }

  // ===== 맑은 하늘 일사량(Haurwitz) =====
  function ghiClear(alt) { if (alt <= 0) return 0; var s = Math.sin(alt * Math.PI / 180); return 1098 * s * Math.exp(-0.057 / s); }

  // ===== 하늘 색: 해 고도 열쇠틀 [고도, 위, 아래] =====
  var SKY = [
    [-18, [6, 10, 28], [16, 22, 48]], [-12, [10, 16, 44], [30, 36, 80]], [-6, [26, 38, 92], [118, 92, 134]],
    [-3, [46, 68, 140], [228, 140, 116]], [0, [66, 102, 176], [252, 168, 120]], [3, [78, 128, 204], [255, 196, 150]],
    [8, [74, 144, 224], [204, 216, 232]], [20, [64, 140, 232], [172, 208, 240]], [50, [50, 128, 236], [160, 205, 246]]
  ];
  function skyAt(alt) {
    if (alt <= SKY[0][0]) return [SKY[0][1], SKY[0][2]];
    for (var i = 1; i < SKY.length; i++) if (alt <= SKY[i][0]) {
      var a = SKY[i - 1], b = SKY[i], t = (alt - a[0]) / (b[0] - a[0]);
      return [mix(a[1], b[1], t), mix(a[2], b[2], t)];
    }
    var L = SKY[SKY.length - 1]; return [L[1], L[2]];
  }
  function grey(c, k) { var l = lum(c) * k; return [l * 0.97, l * 0.99, l * 1.04]; }

  // ===== 상태 계산 =====
  var PLATE = { clear: 'clear', mostly_cloudy: 'mostly_cloudy', cloudy: 'cloudy', rain: 'rain', shower: 'rain', snow: 'snow', dust_bad: 'dust_bad' };
  var FORCED_PHASE = { dawn: [-2, 112], day: [28, 180], sunset: [-2, 248], night: [-28, 300] };
  function sunFor(date) {
    var ph = Q.get('phase');
    if (ph && FORCED_PHASE[ph]) return { alt: FORCED_PHASE[ph][0], az: FORCED_PHASE[ph][1] };
    return global.JMSun.sun(date, LAT, LON);
  }
  function plateWeights(alt, az, over) {
    var n = 1 - sstep(TUNE.nightFull, TUNE.nightZero, alt), d = sstep(TUNE.dayZero, TUNE.dayFull, alt), tw = Math.max(0, 1 - n - d);
    var mute = TUNE.muteTwilight * (over || 0), give = tw * mute, share = sstep(-6, 2, alt);
    tw -= give; d += give * share; n += give * (1 - share);
    var morning = az < 180;
    return { night: n, dawn: morning ? tw : 0, sunset: morning ? 0 : tw, day: d };
  }
  function dominant(w) { var best = 'day', bv = -1; ['night', 'dawn', 'sunset', 'day'].forEach(function (k) { if (w[k] > bv) { bv = w[k]; best = k; } }); return best; }

  function compute(date, I, plate, isNow) {
    var s = sunFor(date), m = global.JMSun.moon(date, LAT, LON), alt = s.alt;
    var cl = I.cloud != null ? I.cloud / 100 : 0.3;
    var lo = I.low != null ? I.low / 100 : null, mi = I.mid != null ? I.mid / 100 : null, hi = I.high != null ? I.high / 100 : null;
    var opq = lo != null && mi != null && hi != null ? 1 - (1 - lo) * (1 - 0.85 * mi) * (1 - 0.3 * hi) : cl; // 빛을 가리는 정도
    opq = Math.max(opq, cl * 0.7);
    var rainRate = I.rain != null || I.showers != null ? (I.rain || 0) + (I.showers || 0) : (I.snow > 0 ? 0 : I.precip || 0);
    if (rainRate === 0 && (I.precip || 0) > 0 && !(I.snow > 0)) rainRate = I.precip;
    var snowRate = Math.max(0, I.snow || 0), precip = Math.max(0, I.precip || 0);
    var cs = ghiClear(alt), ghi = I.sw != null ? Math.max(0, I.sw) : cs * (1 - 0.75 * Math.pow(opq, 3.4)) / (1 + precip * 0.12);
    var overC = sstep(0.45, 0.98, opq), over = overC;
    if (I.sw != null && alt > 6 && cs > 40) over = 0.65 * clamp((0.78 - ghi / cs) / 0.6, 0, 1) + 0.35 * overC;
    over = clamp(Math.max(over, sstep(0.3, 4, precip) * 0.9), 0, 1);
    var directFrac = I.sw != null && I.sw > 15 && I.dir != null ? clamp(I.dir / I.sw, 0, 1) : (alt > 2 ? clamp(1 - over * 1.1, 0, 1) : 0);
    var vis = I.vis != null ? I.vis : 20000, rh = I.rh != null ? I.rh : 60;
    // 비·눈이 오면 시정이 낮아도 그건 빗줄기·눈발 탓 → 안개·뿌연 막은 조금만(입자가 대신 보여 줘요)
    var pk = sstep(0.2, 2.5, precip + snowRate * 2), visK = 1 - 0.8 * pk;
    var fog = sstep(TUNE.fogVisStart, TUNE.fogVisFull, vis) * visK;
    if (rh > 95 && lo != null && lo > 0.8 && pk < 0.1) fog = Math.max(fog, 0.35 * sstep(95, 100, rh));
    var dustK = 0, B = global.WEATHER_BOARD;
    if (isNow && B && B.dust && B.dust.overall) dustK = B.dust.overall >= 4 ? 0.7 : B.dust.overall >= 3 ? 0.45 : 0;
    var haze = Math.max(sstep(20000, 5000, vis) * 0.6 * visK, dustK, rh > 90 && precip < 0.1 ? 0.25 * sstep(90, 98, rh) : 0);

    // 밝기(0~1, 사람 눈 느낌): 낮 일사량 + 박명 + 밤(도시 불빛·달빛)
    var Ld = Math.log(1 + ghi / 6) / Math.log(1 + 1000 / 6);
    var Lt = 0.3 * Math.pow(sstep(-10, 3, alt), 1.5) * (1 - sstep(4, 12, alt)) * (1 - 0.45 * over); // 박명 밝기(해가 높아지면 일사량이 대신)
    var moonUp = sstep(-1, 10, m.alt), Ln = 0.03 + 0.03 * cl + 0.04 * m.fraction * moonUp * (1 - opq);
    var light = clamp(1 - (1 - Ld) * (1 - Lt) * (1 - Ln), 0, 1);
    light *= 1 - 0.25 * fog;
    // 안개 '보이는 정도': 아침엔 짙고 해가 높아질수록(정오 쪽) 옅어져요. 값(fog)은 그대로 두고 그림에만 써요.
    var fogV = fog * (1 - 0.6 * sstep(4, 26, alt));

    var w = plateWeights(alt, s.az, over);
    var pl = PLATE[plate] || 'clear';
    var baked = w.day * (TUNE.plateLight.day[pl] || 0.8) + (w.dawn + w.sunset) * TUNE.plateLight.dawn + w.night * TUNE.plateLight.night;
    var dayness = w.day + 0.5 * (w.dawn + w.sunset);
    var rainK = sstep(0.5, 8, rainRate);
    var bright = clamp(1 + TUNE.brightGain * (light - baked), TUNE.brightMin, TUNE.brightMax);
    if (fogV > 0 && bright < 1) bright += (1 - bright) * 0.8 * fogV * (1 - w.night); // 안개는 장면을 어둡게 누르지 않고 하얗고 부드럽게(밤은 그대로)
    // 남향 건물 가정: 해가 건물 뒤(북쪽)로 가면 정면은 그늘
    var facing = Math.cos(alt * Math.PI / 180) * Math.cos((s.az - 180) * Math.PI / 180);
    if (alt > 0 && facing < 0) bright *= 1 - 0.06 * directFrac * sstep(0, 0.3, -facing);
    var contrast = clamp(1 + 0.04 * directFrac * sstep(3, 15, alt) - 0.1 * over * dayness - 0.1 * fogV - 0.05 * haze, 0.78, 1.06);
    var sat = clamp(1 - 0.22 * (opq - (TUNE.plateCloud[pl] || 0.3)) - 0.12 * rainK - 0.2 * fogV - 0.18 * Math.max(0, haze - (TUNE.plateHaze[pl] || 0)), 0.7, 1.08);

    // 빛 색
    var golden = bell(alt, -1.5, 3.5, 12) * (1 - 0.85 * over);
    var warmK = TUNE.warmMax * golden * (0.35 + 0.65 * w.day);
    var blueK = TUNE.blueMax * bell(alt, -11, -4, 0.5) * (1 - 0.5 * over) * (1 - 0.6 * w.night);
    var gloomK = TUNE.gloomMax * clamp(rainK * 0.7 + Math.max(0, over - 0.5) * 0.5 * dayness + (snowRate > 0 ? 0.15 : 0), 0, 1);
    var snowK = TUNE.snowSoft * sstep(0, 1, snowRate) * dayness;
    gloomK *= 1 - 0.75 * fogV; // 안개 낀 흐림은 곱하기 회청색을 줄여서 칙칙하지 않게
    var mulA = clamp(blueK + gloomK, 0, 0.5), mulC = mulA > 0 ? mix(TUNE.gloomColor, TUNE.blueColor, blueK / (blueK + gloomK)) : TUNE.gloomColor;
    var softA = clamp(warmK + snowK, 0, 0.4), softC = softA > 0 ? mix(TUNE.snowColor, TUNE.warmColor, warmK / (warmK + snowK)) : TUNE.warmColor;
    var side = Math.sin((s.az - 180) * Math.PI / 180); // -1 동쪽(화면 오른쪽) … +1 서쪽(화면 왼쪽)
    var sunSide = TUNE.sunSideMax * directFrac * sstep(0, 8, alt) * clamp(facing + 0.3, 0, 1) * Math.min(1, Math.abs(side) * 1.6);

    // 하늘 색
    var sk = skyAt(alt), top = sk[0], bot = sk[1];
    var ok = over * 0.85;
    top = mix(top, grey(top, 0.95), ok); bot = mix(bot, grey(bot, 1.05), ok);
    if (alt < -4) { var glow = sstep(-4, -12, alt) * opq; bot = [bot[0] + 34 * glow, bot[1] + 26 * glow, bot[2] + 20 * glow]; top = [top[0] + 14 * glow, top[1] + 12 * glow, top[2] + 12 * glow]; } // 흐린 밤: 도시 불빛이 구름에 비쳐요
    var hzC = dustK > 0.3 ? [214, 194, 158] : [206, 212, 220], hzN = light < 0.2 ? mix([62, 66, 82], hzC, light / 0.2) : hzC;
    top = mix(top, hzN, haze * 0.35); bot = mix(bot, hzN, haze * 0.55);
    if (fog > 0) { top = mix(top, hzN, fog * 0.6); bot = mix(bot, hzN, fog * 0.75); }
    var tint = mix([255, 250, 242], [255, 186, 118], golden * 0.8);
    tint = mix(tint, [120, 140, 200], bell(alt, -11, -4, 0.5)); tint = mix(tint, [60, 70, 110], w.night);
    tint = mix(tint, grey(tint, 0.9), over * 0.6);

    var lightsK = 1 - sstep(TUNE.lightsFull, TUNE.lightsOn, light);
    var starsK = (1 - sstep(-12, -5, alt)) * Math.pow(1 - opq, 1.6) * (1 - fog) * (1 - 0.5 * haze) * (1 - 0.3 * m.fraction * moonUp);
    // 안개 색: 한밤만 어둡고, 새벽·낮에는 부드러운 흰 회색(어두운 하늘색으로 가라앉지 않게)
    var fogDay = mix([172, 180, 192], [236, 238, 241], sstep(0.05, 0.3, light));
    var fogC = mix(mix([60, 66, 80], fogDay, sstep(-9, -3, alt)), [246, 222, 198], golden * 0.4);
    var tod = alt < -6 ? 'night' : alt < 0 ? 'twilight' : alt < 6 ? 'golden' : 'day';
    var code = I.code;

    return {
      time: date.toISOString(), isNow: !!isNow, source: source,
      sunAlt: r3(alt), sunAz: r3(s.az), moonPhase: r3(m.phase), moonAlt: r3(m.alt), moonAz: r3(m.az), moonFraction: r3(m.fraction),
      light: r3(light), cloud: r3(cl), cloudLow: r3(lo), cloudMid: r3(mi), cloudHigh: r3(hi), opacity: r3(opq), overcast: r3(over),
      precipRate: r3(precip), rainRate: r3(rainRate), snowRate: r3(snowRate),
      windSpeed: r3(I.ws), windDir: r3(I.wd), gust: r3(I.gust), visibility: I.vis == null ? null : Math.round(I.vis), humidity: I.rh == null ? null : Math.round(I.rh), temp: r3(I.temp),
      haze: r3(haze), fog: r3(fog), radiation: r3(ghi), directFrac: r3(directFrac), wmo: code, thunder: code != null && code >= 95,
      tod: tod, phase: dominant(plateWeights(alt, s.az, 0)), plateWeights: { night: r3(w.night), dawn: r3(w.dawn), sunset: r3(w.sunset), day: r3(w.day) },
      lights: r3(lightsK), stars: r3(starsK), plate: pl,
      colors: { skyTop: hex(top), skyBottom: hex(bot), tint: hex(tint) },
      rgb: { skyTop: top.map(Math.round), skyBottom: bot.map(Math.round), tint: tint.map(Math.round) },
      _fx: { bright: bright, contrast: contrast, sat: sat, mulC: mulC, mulA: mulA, softC: softC, softA: softA, side: side, sunSide: sunSide,
        haze: Math.max(0, haze - (TUNE.plateHaze[pl] || 0)), hazeC: hzN, fog: fog, fogV: fogV, fogC: fogC,
        seasonB: w.day * TUNE.seasonBright.day + w.dawn * TUNE.seasonBright.dawn + w.sunset * TUNE.seasonBright.sunset + w.night * TUNE.seasonBright.night,
        seasonS: w.day * TUNE.seasonSat.day + (w.dawn + w.sunset) * TUNE.seasonSat.dawn + w.night * TUNE.seasonSat.night, w: w }
    };
  }

  // ===== 화면 =====
  var el = {}, groups = [], curPlate = null, built = false;
  var ROOF = [[0, 194], [353, 194], [353, 172], [1247, 172], [1247, 194], [1600, 194]]; // 그림 좌표 지붕선(sky-anim.js 와 같은 값)
  (function () { var r = global.JMSchool && !global.JMSchool.isDefault && global.JMSchool.get('scene.roof', null); if (r && r.length > 1) ROOF = r; })(); // 학교 그림 지붕선(학교 프로필 scene.roof)
  function sx(x, y) { return [x * 1.2, y * 1.2 - 60]; }
  function roofPts() { return ROOF.map(function (p) { var q = sx(p[0], p[1]); return q[0].toFixed(1) + 'px ' + q[1].toFixed(1) + 'px'; }); }
  // 화면 옆·위아래 채우기(js/scene-fill.js): 넓은 그림이 무대 밖으로 가로 480px · 세로 756px(원래 잘라 두던 60px 포함) 더 있어요 → 하늘 띠·빛 색 층도 그만큼 넓혀요
  var FILL_X = 480, FILL_Y = 756;
  function fillOff() { var st = document.getElementById('stage'); return { x: st && st.classList.contains('fill-w') ? FILL_X : 0, y: st && st.classList.contains('fill-t') ? FILL_Y : 0 }; }
  function extPoly(kind, ex, ey) { // 무대 좌표 → 넓힌 상자 좌표(왼쪽 위가 -ex, -ey)
    var r = ROOF.map(function (p) { return sx(p[0], p[1]); }), side = r[0][1], pts;
    if (kind === 'sky') pts = [[-ex, -ey], [1920 + ex, -ey], [1920 + ex, side]].concat(r.slice().reverse(), [[-ex, side]]);
    else pts = [[-ex, side]].concat(r, [[1920 + ex, side], [1920 + ex, 1080 + ey], [-ex, 1080 + ey]]);
    return 'polygon(' + pts.map(function (q) { return (q[0] + ex).toFixed(1) + 'px ' + (q[1] + ey).toFixed(1) + 'px'; }).join(', ') + ')';
  }
  function fillCss() {
    var out = [];
    [['w', FILL_X, 0], ['t', 0, FILL_Y]].forEach(function (f) {
      var k = '#stage.fill-' + f[0] + ' ', ex = f[1], ey = f[2];
      out.push(k + '#envSky, ' + k + '#envTint > div { left:' + -ex + 'px; right:' + -ex + 'px; top:' + -ey + 'px; bottom:' + -ey + 'px; }');
      out.push(k + '#envSky { clip-path:' + extPoly('sky', ex, ey) + '; }');
      out.push(k + '#envTint .env-mul, ' + k + '#envTint .env-soft, ' + k + '#envTint .env-sun, ' + k + '#envTint .env-haze { clip-path:' + extPoly('ground', ex, ey) + '; }');
      if (ey) out.push(k + '#envTint .env-fogtex { background-position:0 ' + (640 + ey) + 'px; } ' + k + '#envTint .env-fogtex.b { background-position:0 ' + (420 + ey) + 'px; }');
    });
    return out;
  }
  function css() {
    var sky = 'polygon(0 0, 1920px 0, ' + roofPts().slice().reverse().join(', ') + ')';
    var ground = 'polygon(' + roofPts().join(', ') + ', 1920px 1080px, 0 1080px)';
    var tr = 'opacity 2.5s linear, background 2.5s linear';
    return [
      '#envPlates, #envTint { position:absolute; inset:0; pointer-events:none; }',
      '#envPlates .env-g { position:absolute; inset:0; opacity:0; transition:opacity 1s ease; }',
      '#envPlates .env-g.on { opacity:1; }',
      '#envPlates img { position:absolute; left:0; top:-60px; width:1920px; height:1200px; opacity:0; transition:opacity 2.5s linear; }',
      '#envPlates { transition: filter 2.5s linear; }',
      '#envSky { position:absolute; inset:0; clip-path:' + sky + '; transition:' + tr + '; }',
      '#envTint > div { position:absolute; inset:0; transition:' + tr + '; }',
      '#envTint .env-mul { mix-blend-mode:multiply; clip-path:' + ground + '; }',
      '#envTint .env-soft { mix-blend-mode:soft-light; clip-path:' + ground + '; }',
      '#envTint .env-sun { mix-blend-mode:soft-light; clip-path:' + ground + '; }',
      '#envTint .env-haze { clip-path:' + ground + '; }',
      '#envTint .env-fogtex { background-image:url(' + V('img/env/fog.png') + '); background-repeat:repeat-x; background-size:1600px 500px; background-position:0 640px; animation: envFog 160s linear infinite; }',
      '#envTint .env-fogtex.b { background-size:2200px 620px; background-position:0 420px; animation-duration:260s; animation-direction:reverse; }',
      '@keyframes envFog { from { background-position-x:0; } to { background-position-x:1600px; } }',
      'body.calm #envTint .env-fogtex { animation:none; }',
      '#seasonLayer.env-on { transition: filter 2.5s linear; }',
      '#envDebug { position:absolute; left:12px; bottom:12px; z-index:50; font:13px/1.35 ui-monospace,monospace; color:#fff; background:rgba(0,0,0,.55); padding:8px 10px; border-radius:8px; white-space:pre; pointer-events:none; }'
    ].concat(fillCss()).join('\n');
  }
  function build() {
    if (built) return true;
    var stage = document.getElementById('stage'), bg = document.getElementById('bgLayer'), scene = document.getElementById('sceneLayer');
    if (!stage || !bg || !scene) return false;
    var st = document.createElement('style'); st.id = 'envCss'; st.textContent = css(); document.head.appendChild(st);
    el.plates = document.createElement('div'); el.plates.id = 'envPlates'; el.plates.setAttribute('aria-hidden', 'true');
    el.sky = document.createElement('div'); el.sky.id = 'envSky'; el.plates.appendChild(el.sky);
    bg.parentNode.insertBefore(el.plates, bg.nextSibling); // 배경판 바로 위(시간대 층·하늘 움직임 아래)
    el.tint = document.createElement('div'); el.tint.id = 'envTint'; el.tint.setAttribute('aria-hidden', 'true');
    ['mul', 'soft', 'sun', 'haze', 'fog', 'fogtex', 'fogtex b'].forEach(function (k) { var d = document.createElement('div'); d.className = 'env-' + k; el.tint.appendChild(d); el[k.replace(' ', '')] = d; });
    stage.insertBefore(el.tint, scene); // 계절 층 위, 해·간판·마스코트 아래
    el.season = document.getElementById('seasonLayer'); if (el.season) el.season.classList.add('env-on');
    if (Q.get('envdebug')) { el.debug = document.createElement('div'); el.debug.id = 'envDebug'; stage.appendChild(el.debug); }
    built = true; return true;
  }
  var PH_ORDER = ['night', 'dawn', 'sunset', 'day'];
  function group(plate) {
    for (var i = 0; i < groups.length; i++) if (groups[i].plate === plate && !groups[i].dying) return groups[i];
    var g = { plate: plate, div: document.createElement('div'), imgs: {}, ready: false };
    g.div.className = 'env-g';
    el.plates.insertBefore(g.div, el.sky);
    groups.push(g); return g;
  }
  function plateSrc(plate, ph) {
    var A = global.__JM_SCENE_ART; // (선택) app 이 scene.json 을 알려 주면 그 경로 규칙을 따라요
    var pat = A && A.todPlates && A.todPlates[ph];
    if (!pat && ((A && A.neutral) || (!A && global.JMSchool && !global.JMSchool.isDefault))) return 'schools/neutral/blank.png'; // 중립 배경(학교 그림 없음)·학교 그림 목록 받기 전: 투명 한 점
    return pat ? pat.replace('{plate}', (A.plateMap && A.plateMap[plate]) || plate) : 'img/plates_tod/' + plate + '_' + ph + '.png';
  }
  // 건물 위 학교 교표: 배경판과 같은 묶음 안에 두어서, 시간대 섞임·밝기·채도·색 입힘을 배경판과 똑같이 받아요.
  // 판마다 벽 색에 맞춰 곱해 둔 그림(img/scene/emblem/{판}_{시간대}.png)을 같은 비율로 섞어 올려요.
  function embSrc(plate, ph) {
    var A = global.__JM_SCENE_ART, e = A && A.emblem;
    return e && e.tinted && e.rect ? V(e.tinted.replace('{plate}', plate).replace('{phase}', ph)) : null;
  }
  function embStyle(im) {
    var r = global.__JM_SCENE_ART.emblem.rect;
    im.style.left = (r.x * 1.2).toFixed(2) + 'px'; im.style.top = (r.y * 1.2 - 60).toFixed(2) + 'px';
    im.style.width = (r.w * 1.2).toFixed(2) + 'px'; im.style.height = (r.h * 1.2).toFixed(2) + 'px';
  }
  function setPlates(plate, w) {
    var g = group(plate), sum = 0, pending = 0, added = false;
    g.embs = g.embs || {};
    PH_ORDER.forEach(function (ph) {
      var wt = w[ph] > 0.004 ? w[ph] : 0, im = g.imgs[ph];
      if (wt && !im) {
        im = g.imgs[ph] = new Image(); im.alt = ''; im.decoding = 'async'; im.dataset.ph = ph; im.src = V(FS(plateSrc(plate, ph)));
        g.div.appendChild(im); im._ok = false; added = true;
        var es = embSrc(plate, ph), em = null;
        if (es) { em = g.embs[ph] = new Image(); em.alt = ''; em.decoding = 'async'; em.className = 'emb'; em.src = es; embStyle(em); g.div.appendChild(em); }
        var done = function () { im._ok = true; if (lastEnv) paint(lastEnv); };
        var pd = im.decode ? im.decode() : new Promise(function (ok, no) { im.onload = ok; im.onerror = no; });
        var ed = em ? (em.decode ? em.decode().catch(function () {}) : Promise.resolve()) : Promise.resolve(); // 교표 그림이 없어도 배경판은 보여요
        Promise.all([pd, ed]).then(done, function () {});
      }
      var emb = g.embs[ph];
      if (!emb && im && wt && !g.embDone) { var es2 = embSrc(plate, ph); if (es2) { emb = g.embs[ph] = new Image(); emb.alt = ''; emb.className = 'emb'; emb.src = es2; embStyle(emb); added = true; } } // scene.json 이 늦게 도착한 경우
      if (!im) return;
      if (wt && !im._ok) pending++;
      sum += im._ok ? wt : 0;
      var op = im._ok && wt ? (wt / sum).toFixed(3) : '0'; // 아래에서부터 쌓을 때 가중 평균이 되게
      im.style.opacity = op;
      if (emb) emb.style.opacity = op;
    });
    // DOM 순서: 배경판 night→dawn→sunset→day 먼저, 그 위에 교표 같은 순서(교표 첫 장은 불투명이라 벽이 비치지 않아요)
    if (added) {
      PH_ORDER.forEach(function (ph) { if (g.imgs[ph]) g.div.appendChild(g.imgs[ph]); });
      PH_ORDER.forEach(function (ph) { if (g.embs[ph]) g.div.appendChild(g.embs[ph]); });
    }
    if (!g.ready && sum > 0) {
      g.ready = true; g.div.classList.add('on');
      groups.forEach(function (o) { if (o !== g && !o.dying) { o.dying = true; o.div.classList.remove('on'); setTimeout(function () { if (o.div.parentNode) o.div.parentNode.removeChild(o.div); groups = groups.filter(function (x) { return x !== o; }); }, 1200); } });
    }
    return pending;
  }

  function paint(E) {
    if (!build()) return;
    var F = E._fx;
    setPlates(E.plate, F.w);
    var filt = 'brightness(' + F.bright.toFixed(3) + ') contrast(' + F.contrast.toFixed(3) + ') saturate(' + F.sat.toFixed(3) + ')';
    var fb = F.fogV > 0.15 ? ' blur(' + (1.1 * F.fogV).toFixed(2) + 'px)' : ''; // 먼 건물 가장자리를 안개 속처럼 살짝 부드럽게
    el.plates.style.filter = filt + fb;
    if (el.season) el.season.style.filter = 'brightness(' + (F.bright * F.seasonB).toFixed(3) + ') contrast(' + F.contrast.toFixed(3) + ') saturate(' + (F.sat * F.seasonS).toFixed(3) + ')' + fb;
    var o = fillOff(), py = function (p) { return (o.y + p * 1080).toFixed(0) + 'px'; }; // 넓힌 상자에서도 무대 부분 색은 그대로(위·아래로는 끝 색이 이어져요)
    el.sky.style.background = 'linear-gradient(180deg,' + E.colors.skyTop + ' ' + o.y + 'px,' + E.colors.skyBottom + ' ' + (o.y + 170) + 'px)';
    var rs = document.documentElement.style; // 해·달 그림: 안개 속에서는 흐릿하게(숨기지는 않아요)
    rs.setProperty('--fog-sun-op', (1 - 0.42 * F.fogV).toFixed(3)); rs.setProperty('--fog-sun-blur', (1.6 * F.fogV).toFixed(2) + 'px'); rs.setProperty('--fog-sun-sat', (1 - 0.4 * F.fogV).toFixed(3));
    el.sky.style.opacity = (TUNE.skyMix * (0.6 + 0.4 * E.overcast) + 0.25 * E.fog).toFixed(3);
    el.mul.style.background = rgba(F.mulC, 1); el.mul.style.opacity = F.mulA.toFixed(3);
    el.soft.style.background = rgba(F.softC, 1); el.soft.style.opacity = F.softA.toFixed(3);
    el.sun.style.background = 'linear-gradient(' + (F.side < 0 ? 270 : 90) + 'deg, rgba(255,238,205,1) ' + o.x + 'px, rgba(255,238,205,0.35) ' + (o.x + 864) + 'px, rgba(255,238,205,0) ' + (o.x + 1536) + 'px)';
    el.sun.style.opacity = F.sunSide.toFixed(3);
    el.haze.style.background = 'linear-gradient(180deg,' + rgba(F.hazeC, 1) + ' ' + py(0) + ',' + rgba(F.hazeC, 0.7) + ' ' + py(1) + ')';
    el.haze.style.opacity = (TUNE.hazeMax * F.haze).toFixed(3);
    el.fog.style.background = 'linear-gradient(180deg,' + rgba(F.fogC, 1) + ' ' + py(0) + ',' + rgba(F.fogC, 0.95) + ' ' + py(0.16) + ',' + rgba(F.fogC, 0.6) + ' ' + py(0.45) + ',' + rgba(F.fogC, 0.5) + ' ' + py(0.75) + ',' + rgba(F.fogC, 0.7) + ' ' + py(1) + ')'; // 먼 하늘이 가장 하얗고, 가까운 건물은 덜, 땅 가까이 다시 짙게
    el.fog.style.opacity = (TUNE.fogMax * F.fogV).toFixed(3);
    [el.fogtex, el.fogtexb].forEach(function (d, i) { d.style.opacity = (F.fogV * (i ? 0.55 : 0.75)).toFixed(3); d.style.display = F.fogV > 0.002 ? '' : 'none'; /* 안개가 없는 날엔 안 보이는 무늬를 계속 그리지 않아요 */ d.style.filter = F.fogC[0] < 150 ? 'brightness(0.35)' : ''; }); // 움직이는 안개 무늬(밤에는 어둡게)
    // 창문·차양 불빛, 별 그림(원래 장면 요소) — 인라인 값이 시간대 class 보다 앞서요
    var nl = document.getElementById('nightLights');
    if (nl) {
      var NLA = global.__JM_SCENE_ART, nlSrc = NLA && 'nightLights' in NLA ? NLA.nightLights : 'img/plates_tod/night_lights.png'; // 학교 그림이면 그 학교 불빛(없으면 안 켬)
      if (!nl.getAttribute('src') && E.lights > 0.01 && nlSrc) { nl.src = V(FS(nlSrc)); nl.hidden = false; }
      nl.style.opacity = E.lights.toFixed(3);
    }
    var st = document.getElementById('starsImg');
    if (st) {
      if (!st.getAttribute('src') && E.stars > 0.01) { st.src = V(FS('img/scene/stars.png')); st.hidden = false; }
      st.style.opacity = '1'; st.style.filter = 'opacity(' + E.stars.toFixed(3) + ')'; // 반짝임(애니메이션 opacity) × 구름에 가린 정도
    }
    if (el.debug) el.debug.textContent = debugText(E);
  }
  function debugText(E) {
    var F = E._fx, w = F.w;
    return ['환경 엔진 · ' + E.source + (E.isNow ? ' · 지금' : ' · 시간 칸') + ' · ' + new Date(E.time).toLocaleString('ko-KR', { hour12: false }),
      '해 ' + E.sunAlt.toFixed(1) + '° / ' + E.sunAz.toFixed(0) + '°   달 ' + E.moonAlt.toFixed(0) + '° 모양 ' + E.moonPhase.toFixed(2) + '   ' + E.tod + ' (' + E.phase + ')',
      '판 밤' + w.night.toFixed(2) + ' 새벽' + w.dawn.toFixed(2) + ' 노을' + w.sunset.toFixed(2) + ' 낮' + w.day.toFixed(2) + '  [' + E.plate + ']',
      '밝기 ' + E.light.toFixed(2) + '  일사 ' + Math.round(E.radiation) + 'W/㎡  직달 ' + E.directFrac.toFixed(2) + '  흐림 ' + E.overcast.toFixed(2),
      '구름 ' + Math.round(E.cloud * 100) + '% (하' + (E.cloudLow == null ? '-' : Math.round(E.cloudLow * 100)) + ' 중' + (E.cloudMid == null ? '-' : Math.round(E.cloudMid * 100)) + ' 상' + (E.cloudHigh == null ? '-' : Math.round(E.cloudHigh * 100)) + ')',
      '비 ' + E.rainRate + 'mm/h 눈 ' + E.snowRate + 'cm/h  바람 ' + E.windSpeed + 'm/s ' + Math.round(E.windDir || 0) + '° 돌풍 ' + E.gust,
      '시정 ' + E.visibility + 'm 습도 ' + E.humidity + '%  안개 ' + E.fog.toFixed(2) + ' 뿌옇게 ' + E.haze.toFixed(2),
      '필터 밝기' + F.bright.toFixed(2) + ' 대비' + F.contrast.toFixed(2) + ' 채도' + F.sat.toFixed(2) + '  곱' + F.mulA.toFixed(2) + ' 빛' + F.softA.toFixed(2) + ' 햇빛' + F.sunSide.toFixed(2),
      '불빛 ' + E.lights.toFixed(2) + '  별 ' + E.stars.toFixed(2) + '  하늘 ' + E.colors.skyTop + '→' + E.colors.skyBottom + '  빛색 ' + E.colors.tint].join('\n');
  }

  // ===== 갱신 =====
  var focusSel = null, lastEnv = null, lastSig = '', usedState = false;
  function sceneState() { return (global.Scene && global.Scene.state) || (Q.get('state') || 'clear'); }
  function targetDate() {
    var n = now();
    if (!focusSel) return n;
    var d = new Date(n.getTime());
    if (focusSel.day === 'tomorrow') d.setDate(d.getDate() + 1);
    d.setHours(focusSel.hour, 0, 0, 0);
    return d;
  }
  function inputsFor(date, isNow) {
    var forced = Q.get('state') && !Q.get('envmock');
    usedState = false;
    if (data && !forced && data.t.length && date.getTime() >= data.t[0] - HOUR && date.getTime() <= data.t[data.t.length - 1] + HOUR) return sampleData(date.getTime(), isNow);
    var st = Q.get('state') || sceneState();
    var I = sampleState(st); usedState = true;
    if (!forced && isNow && global.WEATHER_BOARD && global.WEATHER_BOARD.current) { // 실시간 엔진 자료는 없지만 날씨판 자료는 있을 때
      var c = global.WEATHER_BOARD.current;
      if (num(c.cloud) != null) I.cloud = c.cloud;
      if (num(c.humidity) != null) I.rh = c.humidity;
      if (num(c.windMs) != null) I.ws = c.windMs;
      if (num(c.precip) != null) { I.precip = c.precip; I.rain = I.snow > 0 ? 0 : c.precip; }
    }
    return I;
  }
  function sig(E) {
    return [E.plate, E.isNow, Math.round(E.sunAlt * 4), Math.round(E.light * 200), Math.round(E.cloud * 50), Math.round(E.precipRate * 20), Math.round(E.snowRate * 20),
      Math.round((E.windSpeed || 0) * 4), Math.round((E.windDir || 0) / 5), Math.round(E.fog * 50), Math.round(E.haze * 50), E.wmo].join('|');
  }
  function update(force) {
    if (!global.JMSun) return;
    var date = targetDate(), isNow = !focusSel;
    var E = compute(date, inputsFor(date, isNow), PLATE[sceneState()] || 'clear', isNow);
    if (usedState) E.source = 'state';
    lastEnv = E;
    var pub = {}; Object.keys(E).forEach(function (k) { if (k !== '_fx') pub[k] = E[k]; });
    global.JM_ENV = pub;
    paint(E);
    var s = sig(E);
    if (force || s !== lastSig) {
      lastSig = s;
      try { global.dispatchEvent(new CustomEvent('jm-env', { detail: pub })); } catch (e) {}
    }
  }

  var API = {
    focus: function (sel) { // null = 지금, {day:'today'|'tomorrow', hour:9..15}
      var k = sel && sel.hour != null ? (sel.day || 'today') + sel.hour : '';
      var prev = focusSel ? (focusSel.day || 'today') + focusSel.hour : '';
      var plate = PLATE[sceneState()];
      focusSel = sel && sel.hour != null ? { day: sel.day || 'today', hour: +sel.hour } : null;
      if (k !== prev || plate !== curPlate) { curPlate = plate; update(true); }
    },
    phaseAt: function (d) { // app.js 의 시간대(그림 4장 중 가장 큰 것) — 해 고도 기준
      var ph = Q.get('phase'); if (ph && FORCED_PHASE[ph]) return ph;
      var s = global.JMSun.sun(d, LAT, LON);
      return dominant(plateWeights(s.alt, s.az, 0));
    },
    yesterdayTemp: function () { // 어제 같은 시각 기온(°C, 정수) — 자료가 없으면 null (온도계 학습활동 3단계가 숨어요)
      try { if (!data || !data.f || !data.f.temperature_2m) return null; var v = at('temperature_2m', Date.now() - 24 * 3600 * 1000); return v == null ? null : Math.round(v); } catch (e) { return null; }
    },
    at: function (date) { return compute(date, inputsFor(date, false), PLATE[sceneState()] || 'clear', false); },
    refresh: refresh, update: function () { update(true); }, tune: TUNE,
    get data() { return data; }, get dataAt() { return dataAt; }, get pending() { return quickPending; }, get state() { return global.JM_ENV; }
  };
  global.JMEnv = API;

  function start() {
    build();
    quickStart();
    update(true);
    refresh();
    setInterval(function () { if (!document.hidden) update(false); }, MIN);         // 1분마다 빛·색(보간)
    setInterval(function () { if (!document.hidden) refresh(); }, REFRESH_MIN * MIN); // 12분마다 새 자료
    document.addEventListener('visibilitychange', function () { if (!document.hidden) update(true); });
    global.addEventListener('jm-fill', function () { if (lastEnv) paint(lastEnv); }); // 화면 비율이 바뀌면 넓힌 층의 그라디언트 위치를 다시
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window);
