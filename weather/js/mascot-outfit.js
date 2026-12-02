/*
 * mascot-outfit.js — 정이·무니가 실시간 날씨·체감온도에 맞춰 옷을 갈아입어요 (서울정문학교)
 * ------------------------------------------------------------
 * 그림: img/mascot/outfits/*.png — 모두 472x448 투명 PNG, 같은 자리(마스코트 그림 376x352 를 (48,96)에 둔 판)
 *   base.png = mascot_idle.png 그대로(학교 원본 그림, 다시 그리지 않음)
 *   뒤 층(정이·무니 뒤): umbrella_back · umbrella_snow_back · sunhat_back · earmuffs_back
 *   앞 층(그리는 순서): shorts|pants → tshirt|longsleeve → cardigan|jumper|coat|padding|raincoat → boots → gloves
 *                      → scarf|scarf_wind_l|scarf_wind_r → earmuffs → mask → sunhat → fan
 *   그림 만든 곳: art_src/gen_mascot_outfit.py (원본 흰 몸 모양대로 색칠한 옷 + 직접 그린 소품)
 *
 * 자료: window.JM_ENV(js/env-engine.js, 'jm-env' 이벤트마다 다시 계산) · 미세먼지 WEATHER_BOARD.dust.overall
 * 설정: config.js 의 mascotOutfit (기온 구간·비·바람·미세먼지 기준)
 * 움직임: 옷이 바뀔 때만 약 1초 교차 전환 + 살짝 콩(움직임 '멈춤'이면 없음). 같은 옷이면 아무것도 안 해요.
 *   app.js 가 마스코트 그림(.m-body)을 움직임 그림으로 바꾸면 같은 움직임을 옷 층 전체에 CSS 로 똑같이 줘요.
 * 누르기: 아래 메뉴가 열리는 것은 app.js 그대로, 메뉴가 열릴 때 옷차림 한 문장을 말해요(음성 안내 설정을 따라요).
 * 마스크: 미세먼지·초미세먼지 중 더 나쁜 등급이 '나쁨'(3) 이상이면.
 * 점검: ?outfit=temp:-3,rain,dust  (temp:숫자 · rain · heavy · snow · dust · wind · wind:l · sun · off)
 *       ?outfit=layers:pants+longsleeve+padding  (층을 직접 고르기)
 *
 * 공개: window.JMOutfit = { state(), line(), say(), update(), compute(env, dust) }
 */
(function (global) {
  'use strict';
  var CFG0 = (global.WEATHER_CONFIG && global.WEATHER_CONFIG.mascotOutfit) || {};
  var C = {
    enabled: CFG0.enabled !== false, feelsLike: CFG0.feelsLike !== false,
    bands: CFG0.bands || [{ max: 0, key: 'freezing' }, { max: 4, key: 'cold' }, { max: 8, key: 'chilly' }, { max: 11, key: 'cool' },
      { max: 16, key: 'brisk' }, { max: 22, key: 'mild' }, { max: 27, key: 'warm' }, { max: 99, key: 'hot' }],
    rainMm: num(CFG0.rainMm, 0.1), heavyRainMm: num(CFG0.heavyRainMm, 3), snowCm: num(CFG0.snowCm, 0.05),
    windMs: num(CFG0.windMs, 8), windGustMs: num(CFG0.windGustMs, 13), dustBadGrade: num(CFG0.dustBadGrade, 3),
    sunHatMin: num(CFG0.sunHatMin, 23), fadeMs: num(CFG0.fadeMs, 1000)
  };
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }

  var DIR = 'img/mascot/outfits/';
  var BACK = ['umbrella_back', 'umbrella_snow_back', 'sunhat_back', 'earmuffs_back'];
  var FRONT = ['shorts', 'pants', 'tshirt', 'longsleeve', 'cardigan', 'jumper', 'coat', 'padding', 'raincoat', 'boots', 'gloves',
    'scarf', 'scarf_wind_l', 'scarf_wind_r', 'earmuffs', 'mask', 'sunhat', 'fan'];
  var OUTER = ['cardigan', 'jumper', 'coat', 'padding'];
  // 기온 구간별 옷
  var BAND = {
    freezing: { layers: ['pants', 'longsleeve', 'padding', 'scarf', 'gloves', 'earmuffs'], feel: '아주 추워서', wear: '두꺼운 패딩을 입고 목도리, 귀마개, 장갑도 했어요' },
    cold:     { layers: ['pants', 'longsleeve', 'padding', 'scarf'], feel: '추워서', wear: '패딩을 입고 목도리를 했어요' },
    chilly:   { layers: ['pants', 'longsleeve', 'coat', 'scarf'], feel: '쌀쌀해서', wear: '코트를 입고 목도리를 했어요' },
    cool:     { layers: ['pants', 'longsleeve', 'jumper'], feel: '조금 쌀쌀해서', wear: '잠바를 입었어요' },
    brisk:    { layers: ['pants', 'longsleeve', 'cardigan'], feel: '선선해서', wear: '얇은 겉옷을 입었어요' },
    mild:     { layers: ['pants', 'longsleeve'], feel: '따뜻해서', wear: '긴팔 옷을 입었어요' },
    warm:     { layers: ['pants', 'tshirt'], feel: '조금 더워서', wear: '반팔 옷을 입었어요' },
    hot:      { layers: ['shorts', 'tshirt', 'fan'], feel: '아주 더워서', wear: '반팔, 반바지를 입고 부채를 들었어요' }
  };
  var WMO_RAIN = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99];
  var WMO_HEAVY = [63, 65, 67, 81, 82, 95, 96, 99];
  var WMO_SNOW = [71, 73, 75, 77, 85, 86];

  // ===== 체감온도 (기상청 식) =====
  function feelsLike(t, windMs, rh) {
    if (t == null || isNaN(t)) return null;
    if (!C.feelsLike) return t;
    var v = (windMs || 0) * 3.6;
    if (t <= 10 && v >= 4.8) { var p = Math.pow(v, 0.16); return 13.12 + 0.6215 * t - 11.37 * p + 0.3965 * p * t; } // 겨울(바람)
    if (t >= 20 && rh != null && !isNaN(rh)) { // 여름(습도, Stull 습구온도)
      var tw = t * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) + Math.atan(t + rh) - Math.atan(rh - 1.676331) + 0.00391838 * Math.pow(rh, 1.5) * Math.atan(0.023101 * rh) - 4.686035;
      return Math.max(t - 2, -0.2442 + 0.55399 * tw + 0.45535 * t - 0.0022 * tw * tw + 0.00278 * tw * t + 3.0);
    }
    return t;
  }
  function seasonOf(d) { var m = d.getMonth() + 1; return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'; }
  function dustGrade() {
    var B = global.WEATHER_BOARD, W = global.WS_BOARD;
    var d = (B && B.dust) || (W && W.dust);
    if (d) { // 미세먼지(PM10)·초미세먼지(PM2.5) 중 더 나쁜 등급
      var g = Math.max(+d.overall || 0, +d.grade10 || 0, +d.grade25 || 0, +(d.pm10 && d.pm10.grade) || 0, +(d.pm25 && d.pm25.grade) || 0);
      if (g) return g;
    }
    var e = global.JM_ENV; return e && e.plate === 'dust_bad' ? 3 : 0;
  }

  // ===== 점검용 ?outfit= =====
  var Q = new URLSearchParams(location.search), OV = null, OV_LAYERS = null;
  (function () {
    var s = Q.get('outfit'); if (!s) return;
    if (/^off$/i.test(s)) { C.enabled = false; return; }
    if (/^layers:/i.test(s)) { OV_LAYERS = s.slice(7).split(/[+ ,]/).filter(function (k) { return BACK.indexOf(k) >= 0 || FRONT.indexOf(k) >= 0; }); return; }
    OV = {};
    s.split(',').forEach(function (t) {
      var kv = t.split(':'), k = kv[0].trim().toLowerCase(), v = kv[1];
      if (k === 'temp' || k === 't') OV.temp = parseFloat(v);
      else if (k === 'rain') OV.rain = v != null ? parseFloat(v) : 1;
      else if (k === 'heavy') OV.rain = 8;
      else if (k === 'snow') OV.snow = v != null ? parseFloat(v) : 1;
      else if (k === 'dust') OV.dust = v != null ? parseInt(v, 10) : 3;
      else if (k === 'wind') { OV.wind = 11; OV.windDir = v === 'l' || v === 'left' ? 90 : 270; }
      else if (k === 'sun' || k === 'clear') OV.sun = true;
    });
  })();

  // ===== 옷 고르기 =====
  function compute(env, dust) {
    env = env || global.JM_ENV || {};
    if (OV_LAYERS) return { layers: OV_LAYERS.slice(), key: OV_LAYERS.join('+'), band: null, info: {} };
    var o = OV || {};
    var temp = o.temp != null ? o.temp : env.temp;
    var useRaw = o.temp != null;  // 점검값은 체감온도로 그대로
    var wind = o.wind != null ? o.wind : (OV ? 0 : env.windSpeed || 0), gust = OV ? wind : env.gust || 0;
    var feels = useRaw ? temp : feelsLike(temp, wind, env.humidity);
    var bandKey;
    if (feels == null) bandKey = { winter: 'cold', spring: 'brisk', summer: 'warm', autumn: 'brisk' }[seasonOf(new Date())]; // 자료가 없을 때: 계절
    else { bandKey = 'hot'; for (var i = 0; i < C.bands.length; i++) if (feels <= C.bands[i].max) { bandKey = C.bands[i].key; break; } }
    if (!BAND[bandKey]) bandKey = 'mild';
    var wmo = OV ? -1 : +env.wmo;
    var rainR = o.rain != null ? o.rain : (OV ? 0 : env.rainRate || 0);
    var snowR = o.snow != null ? o.snow : (OV ? 0 : env.snowRate || 0);
    var snow = snowR >= C.snowCm || WMO_SNOW.indexOf(wmo) >= 0 || (!OV && env.plate === 'snow' && env.isNow !== false && !(rainR > 0));
    var rain = !snow && (rainR >= C.rainMm || WMO_RAIN.indexOf(wmo) >= 0);
    var heavy = rain && (rainR >= C.heavyRainMm || WMO_HEAVY.indexOf(wmo) >= 0);
    var dg = o.dust != null ? o.dust : (OV ? 0 : (dust != null ? dust : dustGrade()));
    var masked = dg >= C.dustBadGrade;
    var windy = (wind >= C.windMs || gust >= C.windGustMs) && (feels == null || feels < 23);
    var windDir = o.windDir != null ? o.windDir : env.windDir;
    var day = OV ? true : (env.sunAlt == null ? true : env.sunAlt > 8);
    var clear = OV ? !!o.sun : (env.cloud != null ? env.cloud < 0.45 : env.plate === 'clear');
    var L = BAND[bandKey].layers.slice();
    var hat = !rain && !snow && (bandKey === 'hot' || (feels != null && feels >= C.sunHatMin && clear && day));
    if (rain) {
      L.unshift('umbrella_back');
      if (heavy) { L = L.filter(function (k) { return OUTER.indexOf(k) < 0 && k !== 'fan'; }); L.push('raincoat', 'boots'); }
    }
    if (snow) { L.unshift('umbrella_snow_back'); if (L.indexOf('gloves') < 0) L.push('gloves'); }
    if (windy) {
      var side = windDir != null && Math.sin(windDir * Math.PI / 180) > 0 ? 'scarf_wind_l' : 'scarf_wind_r'; // 불어오는 방향 270(서풍) → 오른쪽으로 날려요
      L = L.filter(function (k) { return k !== 'scarf'; }); L.push(side);
    }
    if (masked) L.push('mask');
    if (hat) L.push('sunhat');
    if (L.indexOf('earmuffs') >= 0) L.push('earmuffs_back');
    if (L.indexOf('sunhat') >= 0) L.push('sunhat_back');
    // 정해진 순서로(중복 없이)
    var order = BACK.concat(FRONT), uniq = order.filter(function (k) { return L.indexOf(k) >= 0; });
    return { layers: uniq, key: uniq.join('+'), band: bandKey,
      info: { temp: temp, feels: feels == null ? null : Math.round(feels * 10) / 10, rain: rain, heavy: heavy, snow: snow, dust: dg, mask: masked, windy: windy, hat: hat } };
  }

  // ===== 말하기 문장(누를 때 쓰려고 준비) =====
  function lineOf(st) {
    if (!st || !st.band) return '';
    var I = st.info, B = BAND[st.band], out = [];
    if (I.snow) out.push('눈이 와서 우산을 쓰고 장갑을 꼈어요.');
    else if (I.heavy) out.push('비가 많이 와서 우비를 입고 장화를 신었어요. 우산도 썼어요.');
    else if (I.rain) out.push('비가 와서 우산을 썼어요.');
    var wear = B.wear;
    if (I.hat && st.band !== 'hot') wear = wear.replace(/었어요$/, '고 모자를 썼어요');
    if (st.band === 'hot' && I.hat) wear = '반팔, 반바지를 입고 모자를 썼어요. 부채도 들었어요';
    if (I.heavy) wear = st.band === 'hot' || st.band === 'warm' ? '' : (st.band === 'freezing' || st.band === 'cold' || st.band === 'chilly' ? '목도리도 했어요' : '');
    if (I.snow) wear = wear.replace(', 장갑도 했어요', '도 했어요');
    if (wear) out.push((out.length ? '' : '오늘은 ') + B.feel + ' ' + wear + '.');
    if (I.mask) out.push('미세먼지가 나빠서 마스크를 썼어요.');
    if (I.windy) out.push('바람이 세게 불어서 목도리가 날려요.');
    return out.join(' ').replace(/\s+/g, ' ').trim();
  }

  // ===== 화면 =====
  var root, backBox, frontBox, mascotEl, cur = null, curKey = null, busy = 0, pending = null;
  var CSS = [
    '#mascot .mo{position:absolute;left:-12.766%;top:-27.273%;width:125.532%;height:127.273%;pointer-events:none;transform-origin:50% 98.21%;transition:transform .12s ease-out, filter .2s}',
    '#mascot .mo-set{position:absolute;inset:0;transition:opacity var(--mo-fade,1s) ease}',
    '#mascot .mo-set.in{opacity:0}',
    '#mascot.mo-on .m-body{opacity:0}',
    '#mascot .mo.hover{filter:drop-shadow(0 0 6px rgba(255,236,150,.95)) drop-shadow(0 0 2px rgba(255,236,150,.9))}',
    '#mascot .mo.bounce{animation:moBounce .7s ease-out}',
    '@keyframes moBounce{0%{transform:none}25%{transform:scale(1.05,.94)}55%{transform:translateY(-6%) scale(.97,1.04)}80%{transform:translateY(0) scale(1.02,.98)}100%{transform:none}}',
    '@media (prefers-reduced-motion: reduce){#mascot .mo.bounce{animation:none}}'
  ].join('\n');
  // app.js 의 움직임 그림 → 같은 움직임(gen_mascot2.py frame() 과 같은 값)
  var FRAME_TF = {
    'mascot_frame_02.png': 'scale(1.04,0.955)',
    'mascot_frame_03.png': 'translateY(-3.125%) scale(0.98,1.03)',  // 7*2px / 448
    'mascot_frame_04.png': 'rotate(-3deg)',
    'mascot_hover.png': 'translateY(-1.786%) scale(1.03)'
  };
  function V(u) { return global.APP_V ? u + '?v=' + global.APP_V : u; }
  function motionOff() { return global.Scene && global.Scene.motion === 'off'; }

  function ensureDom() {
    if (root) return true;
    mascotEl = document.getElementById('mascot'); if (!mascotEl) return false;
    if (!document.getElementById('moStyle')) { var st = document.createElement('style'); st.id = 'moStyle'; st.textContent = CSS; document.head.appendChild(st); }
    root = document.createElement('span'); root.className = 'mo'; root.setAttribute('aria-hidden', 'true');
    root.style.setProperty('--mo-fade', C.fadeMs + 'ms');
    backBox = document.createElement('span'); backBox.className = 'mo-box';
    var base = document.createElement('img'); base.className = 'mo-base'; base.alt = ''; base.src = V(DIR + 'base.png'); base.decoding = 'async';
    frontBox = document.createElement('span'); frontBox.className = 'mo-box';
    root.appendChild(backBox); root.appendChild(base); root.appendChild(frontBox);
    mascotEl.insertBefore(root, mascotEl.firstChild);
    base.onerror = function () { mascotEl.classList.remove('mo-on'); }; // 그림이 없으면 원래 마스코트
    // app.js 가 바꾸는 움직임 그림을 따라 해요
    var body = mascotEl.querySelector('.m-body');
    if (body && global.MutationObserver) new MutationObserver(function () {
      var f = (body.getAttribute('src') || '').split('?')[0].split('/').pop();
      root.style.transform = FRAME_TF[f] || '';
      root.classList.toggle('hover', f === 'mascot_hover.png');
    }).observe(body, { attributes: true, attributeFilter: ['src'] });
    return true;
  }
  function makeSet(names) {
    var set = { back: document.createElement('span'), front: document.createElement('span') };
    set.back.className = set.front.className = 'mo-set';
    var waits = [];
    names.forEach(function (n) {
      var im = document.createElement('img'); im.alt = ''; im.src = V(DIR + n + '.png'); im.dataset.layer = n;
      waits.push(im.decode ? im.decode().catch(function () {}) : Promise.resolve());
      (BACK.indexOf(n) >= 0 ? set.back : set.front).appendChild(im);
    });
    set.ready = Promise.all(waits);
    return set;
  }
  function apply(st) {
    if (!C.enabled || !ensureDom()) return;
    if (st.key === curKey) return;              // 같은 옷이면 아무것도 안 해요
    if (busy) { pending = st; return; }
    var first = curKey === null; curKey = st.key; S.state = st;
    var set = makeSet(st.layers), old = cur; cur = set; busy = 1;
    set.ready.then(function () {
      if (!first) { set.back.classList.add('in'); set.front.classList.add('in'); }
      backBox.appendChild(set.back); frontBox.appendChild(set.front);
      mascotEl.classList.add('mo-on');
      mascotEl.dataset.outfit = st.key;
      var fade = first || motionOff() ? 0 : C.fadeMs;
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        if (fade) { set.back.classList.remove('in'); set.front.classList.remove('in'); }
        if (old) { old.back.style.opacity = '0'; old.front.style.opacity = '0'; if (!fade) { old.back.style.transition = old.front.style.transition = 'none'; } }
        if (!first && !motionOff()) { root.classList.remove('bounce'); void root.offsetWidth; setTimeout(function () { root.classList.add('bounce'); }, fade * 0.4); }
        setTimeout(function () {
          if (old) { old.back.remove(); old.front.remove(); }
          busy = 0; if (pending) { var p = pending; pending = null; apply(p); }
        }, fade + 60);
      }); });
    });
  }
  var S = { state: null };
  function update() { if (!C.enabled) return; var st = compute(global.JM_ENV, null); apply(st); return st; }

  function say() {
    var t = lineOf(S.state || compute());
    if (t && global.JMBoard && global.JMBoard.speak) global.JMBoard.speak(t); // 설정 메뉴의 '음성 안내'를 따라요
    return t;
  }

  function start() {
    if (!C.enabled) return;
    global.addEventListener('jm-env', update);
    root || ensureDom();
    update();
    // 누르기: 아래 메뉴 열기는 app.js 그대로. 메뉴가 열릴 때 옷차림을 짧게 말해요(설정의 '음성 안내'를 따라요)
    var m = document.getElementById('mascot');
    if (m) m.addEventListener('click', function () {
      setTimeout(function () { if (m.getAttribute('aria-expanded') === 'true') say(); }, 650);
    });
    setInterval(function () { if (!document.hidden) update(); }, 60000); // 미세먼지 자료가 늦게 와도 1분 안에 반영
    // 점검용 바로 보기: ?outfit=… 일 때 JM_ENV 를 기다리지 않아요
  }
  global.JMOutfit = { state: function () { return S.state; }, line: function () { return lineOf(S.state || compute()); }, say: say, update: update, compute: compute, feelsLike: feelsLike, config: C };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window);
