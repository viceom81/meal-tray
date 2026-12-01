/*
 * weather-data.js — 날씨 자료 층 (예시 자료 + 기상청·에어코리아 연결부)
 * ------------------------------------------------------------
 * WeatherData.load() → Promise<Board>
 *   Board = {
 *     source: 'mock' | 'live' | 'mock-fallback',
 *     updated: Date,
 *     today:    [Slot...],   // 첫 칸은 '지금', 이어서 schoolHours(9~15시)
 *     tomorrow: [Slot...],   // 내일 9~15시
 *     detail:   { today: Detail, tomorrow: Detail },
 *     dust:     { pm10: Dust, pm25: Dust }
 *   }
 *   Slot   = { label, hour, sky, pty, state, word, icon, temp, pop }
 *   Detail = { tmx, tmn, feels, reh, wsd, pop }
 *   Dust   = { grade(1~4), word, value }
 *
 * 상태(state) 키는 그림·소리와 같아요: clear | mostly_cloudy | cloudy | rain | shower | snow | dust_bad
 * 기상청 SKY/PTY → 상태 → 기상청 아이콘(원본 그대로) 은 아래 표(KMA_ICON) 를 따라요.
 */
(function (global) {
  'use strict';
  var CFG = global.WEATHER_CONFIG || {};
  var LS = 'jm-weather.';

  // ===== 기상청 아이콘(img/kma/mapping.json 과 같은 내용) =====
  var KMA_ICON = {
    sky: { 1: ['맑음', 'kma_01_clear.png'], 3: ['구름많음', 'kma_02_mostly_cloudy.png'], 4: ['흐림', 'kma_03_cloudy.png'] },
    pty: {
      1: ['비', 'kma_04_rain.png'], 2: ['비/눈', 'kma_05_rain_snow.png'], 3: ['눈', 'kma_07_snow.png'],
      4: ['소나기', 'kma_08_shower.png'], 5: ['빗방울', 'kma_09_drizzle.png'],
      6: ['빗방울눈날림', 'kma_10_drizzle_snowflurry.png'], 7: ['눈날림', 'kma_11_snowflurry.png']
    }
  };
  var PTY_STATE = { 1: 'rain', 2: 'rain', 3: 'snow', 4: 'shower', 5: 'rain', 6: 'snow', 7: 'snow' };
  var SKY_STATE = { 1: 'clear', 3: 'mostly_cloudy', 4: 'cloudy' };
  var STATE_CODE = { // 상태 → 대표 SKY/PTY (테스트·예시용)
    clear: [1, 0], mostly_cloudy: [3, 0], cloudy: [4, 0], rain: [4, 1], shower: [3, 4], snow: [4, 3], dust_bad: [1, 0]
  };
  var DUST_WORD = { 1: '좋음', 2: '보통', 3: '나쁨', 4: '매우나쁨' };

  function slot(label, hour, sky, pty, temp, pop) {
    sky = +sky || 1; pty = +pty || 0;
    var ic = pty ? KMA_ICON.pty[pty] : KMA_ICON.sky[sky];
    if (!ic) ic = KMA_ICON.sky[1];
    return {
      label: label, hour: hour, sky: sky, pty: pty,
      state: pty ? (PTY_STATE[pty] || 'rain') : (SKY_STATE[sky] || 'clear'),
      word: ic[0], icon: 'img/kma/' + ic[1],
      temp: temp == null || isNaN(temp) ? null : Math.round(+temp), pop: pop == null ? null : +pop
    };
  }
  function dust(grade, value) { grade = +grade || null; return { grade: grade, word: grade ? DUST_WORD[grade] : '정보 없음', value: value == null ? null : value }; }

  // ===== 예시 자료(연습용) =====
  function mockBoard() {
    var hours = CFG.schoolHours || [9, 10, 11, 12, 13, 14, 15];
    var T = { 9: [1, 0, 2, 0], 10: [3, 0, 4, 10], 11: [3, 0, 5, 20], 12: [4, 0, 6, 30], 13: [4, 0, 6, 40], 14: [4, 1, 7, 70], 15: [4, 1, 6, 70] };
    var M = { 9: [4, 0, 0, 30], 10: [4, 3, -1, 70], 11: [4, 3, -1, 70], 12: [4, 3, 0, 60], 13: [4, 0, 1, 30], 14: [3, 0, 2, 20], 15: [1, 0, 2, 10] };
    var today = [slot('지금', null, 1, 0, 3, 10)];
    var tomorrow = [];
    hours.forEach(function (h) {
      var a = T[h] || [1, 0, 3, 0], b = M[h] || [4, 0, 0, 0];
      today.push(slot(h + '시', h, a[0], a[1], a[2], a[3]));
      tomorrow.push(slot(h + '시', h, b[0], b[1], b[2], b[3]));
    });
    return {
      source: 'mock', updated: new Date(),
      today: today, tomorrow: tomorrow,
      detail: { today: { tmx: 7, tmn: -2, feels: 0, reh: 45, wsd: 2, pop: 10 }, tomorrow: { tmx: 2, tmn: -4, feels: -3, reh: 70, wsd: 3, pop: 70 } },
      dust: { pm10: dust(1, 24), pm25: dust(2, 18) }
    };
  }

  // 주소로 상태 바꿔 보기(점검·수업 연습용): ?state=rain | snow | dust_bad ...
  function applyOverrides(board) {
    var q = new URLSearchParams(global.location ? global.location.search : '');
    var st = q.get('state');
    if (st && STATE_CODE[st]) {
      var c = STATE_CODE[st], now = board.today[0];
      var temp = st === 'snow' ? -1 : now.temp;
      board.today[0] = slot(now.label, null, c[0], c[1], temp, now.pop);
      if (st === 'dust_bad') board.dust = { pm10: dust(3, 96), pm25: dust(3, 41) };
    }
    return board;
  }

  // ===== 기상청 격자 변환 (LCC, 기상청 공식식) =====
  function latLonToGrid(lat, lon) {
    var RE = 6371.00877, GRID = 5.0, SLAT1 = 30.0, SLAT2 = 60.0, OLON = 126.0, OLAT = 38.0, XO = 43, YO = 136;
    var D = Math.PI / 180, re = RE / GRID, s1 = SLAT1 * D, s2 = SLAT2 * D, olon = OLON * D, olat = OLAT * D;
    var sn = Math.log(Math.cos(s1) / Math.cos(s2)) / Math.log(Math.tan(Math.PI / 4 + s2 / 2) / Math.tan(Math.PI / 4 + s1 / 2));
    var sf = Math.pow(Math.tan(Math.PI / 4 + s1 / 2), sn) * Math.cos(s1) / sn;
    var ro = re * sf / Math.pow(Math.tan(Math.PI / 4 + olat / 2), sn);
    var ra = re * sf / Math.pow(Math.tan(Math.PI / 4 + lat * D / 2), sn);
    var th = lon * D - olon;
    if (th > Math.PI) th -= 2 * Math.PI; if (th < -Math.PI) th += 2 * Math.PI;
    th *= sn;
    return { nx: Math.floor(ra * Math.sin(th) + XO + 0.5), ny: Math.floor(ro - ra * Math.cos(th) + YO + 0.5) };
  }

  // ===== 인증키: 주소(?kmaKey=&airKey=) → localStorage, 주소에서는 지움 =====
  function readKeys() {
    var keys = { kma: (CFG.kma && CFG.kma.serviceKey) || '', air: (CFG.air && CFG.air.serviceKey) || '' };
    try {
      var url = new URL(global.location.href), changed = false;
      ['kmaKey', 'airKey'].forEach(function (k) {
        var v = url.searchParams.get(k);
        if (v !== null) { if (v) localStorage.setItem(LS + k, v); else localStorage.removeItem(LS + k); url.searchParams.delete(k); changed = true; }
      });
      if (changed) history.replaceState(null, '', url.pathname + (url.search ? url.search : '') + url.hash);
      keys.kma = keys.kma || localStorage.getItem(LS + 'kmaKey') || '';
      keys.air = keys.air || localStorage.getItem(LS + 'airKey') || '';
    } catch (e) { /* localStorage 를 못 쓰는 환경 */ }
    return keys;
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function viaProxy(url) { return CFG.proxyUrl ? CFG.proxyUrl + encodeURIComponent(url) : url; }
  function getJSON(url) {
    return fetch(viaProxy(url), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  // ----- 기상청 -----
  function kmaCall(op, key, baseDate, baseTime, grid) {
    var u = CFG.kma.baseUrl + '/' + op + '?serviceKey=' + encodeURIComponent(key) +
      '&pageNo=1&numOfRows=1000&dataType=JSON&base_date=' + baseDate + '&base_time=' + baseTime + '&nx=' + grid.nx + '&ny=' + grid.ny;
    return getJSON(u).then(function (j) {
      var h = j && j.response && j.response.header;
      if (!h || h.resultCode !== '00') throw new Error('KMA ' + op + ' ' + (h ? h.resultCode + ' ' + h.resultMsg : 'bad response'));
      return (j.response.body.items && j.response.body.items.item) || [];
    });
  }
  // 단기예보 발표: 02·05·08·11·14·17·20·23시 (약 10분 뒤 제공)
  function vilageBase(now) {
    var t = new Date(now.getTime() - 15 * 60000), hrs = [23, 20, 17, 14, 11, 8, 5, 2];
    for (var i = 0; i < hrs.length; i++) if (t.getHours() >= hrs[i]) return { date: ymd(t), time: pad(hrs[i]) + '00' };
    var y = new Date(t.getTime() - 86400000); return { date: ymd(y), time: '2300' };
  }
  // 초단기실황: 매시 정시 자료, 40분 이후 제공
  function ncstBase(now) {
    var t = new Date(now.getTime() - 40 * 60000); return { date: ymd(t), time: pad(t.getHours()) + '00' };
  }
  // 초단기예보: 매시 30분 발표, 45분 이후 제공
  function ufcstBase(now) {
    var t = new Date(now.getTime() - 45 * 60000); return { date: ymd(t), time: pad(t.getHours()) + '30' };
  }
  function byTime(items) { // {YYYYMMDDHHMM: {CAT: value}}
    var m = {};
    items.forEach(function (it) { var k = it.fcstDate + it.fcstTime; (m[k] = m[k] || {})[it.category] = it.fcstValue; });
    return m;
  }
  function windChill(t, v) { // 기상청 겨울 체감온도(풍속 m/s → km/h)
    var k = v * 3.6; if (t > 10 || k < 4.8) return Math.round(t);
    return Math.round(13.12 + 0.6215 * t - 11.37 * Math.pow(k, 0.16) + 0.3965 * Math.pow(k, 0.16) * t);
  }

  function loadKma(key) {
    var grid = (CFG.kma.nx && CFG.kma.ny) ? { nx: CFG.kma.nx, ny: CFG.kma.ny } : latLonToGrid(CFG.kma.lat, CFG.kma.lon);
    var now = new Date(), today = ymd(now), tmr = ymd(new Date(now.getTime() + 86400000));
    var vb = vilageBase(now), nb = ncstBase(now), ub = ufcstBase(now);
    // 오늘 아침 일찍 발표분(02시)은 오늘 9~15시와 최고·최저를 모두 담고 있어요 → 지난 시각 채우기용
    var early = now.getHours() * 60 + now.getMinutes() >= 2 * 60 + 15 ? { date: today, time: '0200' } : null;
    return Promise.all([
      kmaCall('getVilageFcst', key, vb.date, vb.time, grid),
      early && !(early.date === vb.date && early.time === vb.time) ? kmaCall('getVilageFcst', key, early.date, early.time, grid).catch(function () { return []; }) : Promise.resolve([]),
      kmaCall('getUltraSrtNcst', key, nb.date, nb.time, grid),
      kmaCall('getUltraSrtFcst', key, ub.date, ub.time, grid).catch(function () { return []; })
    ]).then(function (r) {
      var F = byTime(r[1]), L = byTime(r[0]);
      Object.keys(L).forEach(function (k) { F[k] = Object.assign(F[k] || {}, L[k]); }); // 최신 발표가 우선
      var N = {}; r[2].forEach(function (it) { N[it.category] = it.obsrValue; });
      var U = byTime(r[3]), uKeys = Object.keys(U).sort();
      var hours = CFG.schoolHours || [9, 10, 11, 12, 13, 14, 15];
      function at(date, h) { return F[date + pad(h) + '00'] || {}; }
      function dayDetail(date) {
        var tmx = null, tmn = null, pops = [];
        Object.keys(F).forEach(function (k) {
          if (k.slice(0, 8) !== date) return;
          if (F[k].TMX != null) tmx = Math.round(+F[k].TMX);
          if (F[k].TMN != null) tmn = Math.round(+F[k].TMN);
          if (F[k].POP != null) pops.push(+F[k].POP);
        });
        return { tmx: tmx, tmn: tmn, pop: pops.length ? Math.max.apply(null, pops) : null };
      }
      // 지금: 실황(기온·강수형태·습도·바람) + 하늘상태(초단기예보 가장 가까운 시각 → 없으면 단기예보)
      var sky = uKeys.length ? U[uKeys[0]].SKY : null;
      if (sky == null) { var f = at(today, now.getHours()); sky = f.SKY || 1; }
      var t1h = +N.T1H, wsd = +N.WSD;
      var nowSlot = slot('지금', null, sky, N.PTY, t1h, at(today, now.getHours()).POP);
      var todaySlots = [nowSlot], tmrSlots = [];
      hours.forEach(function (h) {
        var a = at(today, h), b = at(tmr, h);
        todaySlots.push(a.TMP != null ? slot(h + '시', h, a.SKY, a.PTY, a.TMP, a.POP) : Object.assign(slot(h + '시', h, 1, 0, null, null), { missing: true }));
        tmrSlots.push(b.TMP != null ? slot(h + '시', h, b.SKY, b.PTY, b.TMP, b.POP) : Object.assign(slot(h + '시', h, 1, 0, null, null), { missing: true }));
      });
      var dt = dayDetail(today), dm = dayDetail(tmr);
      var tw = at(tmr, 12);
      return {
        today: todaySlots, tomorrow: tmrSlots,
        detail: {
          today: { tmx: dt.tmx, tmn: dt.tmn, feels: isNaN(t1h) ? null : windChill(t1h, wsd || 0), reh: N.REH != null ? +N.REH : null, wsd: isNaN(wsd) ? null : Math.round(wsd), pop: dt.pop },
          tomorrow: { tmx: dm.tmx, tmn: dm.tmn, feels: null, reh: tw.REH != null ? +tw.REH : null, wsd: tw.WSD != null ? Math.round(+tw.WSD) : null, pop: dm.pop }
        }
      };
    });
  }

  // ----- 에어코리아 -----
  function gradeFrom(value, cuts) { var v = +value; if (isNaN(v)) return null; return v <= cuts[0] ? 1 : v <= cuts[1] ? 2 : v <= cuts[2] ? 3 : 4; }
  function loadAir(key) {
    var u = CFG.air.baseUrl + '/getMsrstnAcctoRltmMesureDnsty?serviceKey=' + encodeURIComponent(key) +
      '&returnType=json&numOfRows=1&pageNo=1&dataTerm=DAILY&ver=1.3&stationName=' + encodeURIComponent(CFG.air.stationName);
    return getJSON(u).then(function (j) {
      var it = j && j.response && j.response.body && j.response.body.items && j.response.body.items[0];
      if (!it) throw new Error('AirKorea: no item');
      var g10 = +it.pm10Grade1h || +it.pm10Grade || gradeFrom(it.pm10Value, [30, 80, 150]);
      var g25 = +it.pm25Grade1h || +it.pm25Grade || gradeFrom(it.pm25Value, [15, 35, 75]);
      return { pm10: dust(g10, it.pm10Value), pm25: dust(g25, it.pm25Value) };
    });
  }

  function load() {
    var keys = readKeys(), base = mockBoard();
    var useKma = !!(keys.kma || CFG.proxyUrl), useAir = !!(keys.air || CFG.proxyUrl);
    if (!useKma && !useAir) return Promise.resolve(applyOverrides(base));
    var jobs = [
      useKma ? loadKma(keys.kma).catch(function (e) { console.warn('[날씨] 기상청 자료를 못 받아 예시 자료를 써요:', e.message); return null; }) : Promise.resolve(null),
      useAir ? loadAir(keys.air).catch(function (e) { console.warn('[날씨] 에어코리아 자료를 못 받아 예시 자료를 써요:', e.message); return null; }) : Promise.resolve(null)
    ];
    return Promise.all(jobs).then(function (r) {
      var b = base;
      if (r[0]) { b.today = r[0].today; b.tomorrow = r[0].tomorrow; b.detail = r[0].detail; }
      if (r[1]) b.dust = r[1];
      b.source = (r[0] && (r[1] || !useAir)) ? 'live' : (r[0] || r[1]) ? 'partial' : 'mock-fallback';
      b.updated = new Date();
      return applyOverrides(b);
    });
  }

  global.WeatherData = {
    load: load, mockBoard: mockBoard, latLonToGrid: latLonToGrid, slot: slot,
    KMA_ICON: KMA_ICON, DUST_WORD: DUST_WORD,
    // 화면에 쓸 '장면 상태': 지금 칸 + 미세먼지 나쁨이면(비·눈이 아닐 때) dust_bad
    sceneState: function (s, dustInfo, isNow) {
      var bad = CFG.dustBadGrade || 3;
      if (isNow && dustInfo && ((dustInfo.pm10.grade || 0) >= bad || (dustInfo.pm25.grade || 0) >= bad) &&
        (s.state === 'clear' || s.state === 'mostly_cloudy' || s.state === 'cloudy')) return 'dust_bad';
      return s.state;
    }
  };
})(window);
