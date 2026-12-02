/*
 * mascot-outfit.js — 정이·무니가 계절·날씨·체감온도에 맞춰 옷을 갈아입어요 (서울정문학교)
 * ------------------------------------------------------------
 * 그림: img/mascot/outfits/*.png — 모두 472x448 투명 PNG, 같은 자리(마스코트 그림 376x352 를 (48,96)에 둔 판)
 *   base.png = mascot_idle.png 그대로(학교 원본 그림, 다시 그리지 않음)
 *   뒤 층(정이·무니 뒤): umbrella_*_back(우산 7가지) · sunhat_back · earmuffs_back
 *   앞 층(그리는 순서): shorts|pants → tshirt|longsleeve → cardigan|windbreaker|jumper|trench|coat|padding|raincoat → vest
 *      → boots|winterboots → 손에 쥐는 것(jacket_arm|drink|handwarmer|fan|bottle) → gloves → umbrella_front
 *      → scarf_thin|scarf|scarf_wind_l|scarf_wind_r → earmuffs → mask → worry|sweat|shiver → sunglasses → sunhat
 *   그림 만든 곳: art_src/gen_mascot_outfit.py (원본 흰 몸 모양대로 색칠한 옷 + 직접 그린 소품)
 *
 * 규칙(고치는 곳은 config.js 의 mascotOutfit — 기온 구간 × 계절 옷 표, 비·눈·바람·미세먼지·폭염·한파 기준):
 *   ① 계절: 상황판의 날짜(?date=2026-07-10 으로 점검 가능, ?season= 도 따라요)  3~5 봄 · 6~8 여름 · 9~11 가을 · 12~2 겨울
 *   ② 체감온도(바람·습도) → 기온 구간(freezing…hot) → 계절별 옷 표(wear)
 *   ③ 날씨 덧입기: 이슬비(투명 우산) · 비(우산) · 소나기 · 장마(우비+장화) · 폭우(우비+장화+우산) · 뇌우(우비, 우산은 접어요)
 *      · 눈(눈 쌓인 우산+털장화) · 진눈깨비(우산+털장화) · 강풍(목도리 날림·모자 벗음·우산 대신 우비)
 *      · 미세먼지 나쁨(마스크)/매우나쁨(마스크+걱정) · 안개(안전 조끼) · 자외선(모자+선글라스) · 폭염(땀+시원한 음료) · 한파(핫팩+털장화+덜덜)
 *      · 일교차(낮이 8°↑ 따뜻 → 겉옷을 벗어 팔에 / 저녁이 8°↓ 추워짐 → 겉옷 챙김) · 열대야(밤에도 반팔+부채)
 *   ④ 누르면 상황에 맞는 문장으로 말해요(음성 안내 설정을 따라요)
 *
 * 자료: window.JM_ENV(js/env-engine.js, 'jm-env' 이벤트마다 다시 계산) · 시간별 예보 JMEnv.at(시각) · 미세먼지 WEATHER_BOARD.dust.overall
 * 움직임: 옷이 바뀔 때만 약 1초 교차 전환 + 살짝 콩(움직임 '멈춤'이면 없음). 비 올 때 우산 위에서 빗방울이 톡톡 튕겨요(CSS, 가벼움).
 *   app.js 가 마스코트 그림(.m-body)을 움직임 그림으로 바꾸면 같은 움직임을 옷 층 전체에 CSS 로 똑같이 줘요.
 * 점검: ?outfit=season:summer,rain,heavy  ?outfit=temp:-3,snow,dust:4  ?outfit=season:autumn,temp:12,swing:9
 *   (season:봄여름가을겨울 · temp:숫자 · rain[:mm] · drizzle · shower · heavy · thunder · snow[:cm] · sleet · dust[:등급] · wind[:l] · gust:m/s
 *    · sun(맑음) · uv · fog · night · swing:+9/-9(낮 일교차) · umb:duo|jeongi|muni|clear · off)   ?outfit=layers:pants+longsleeve+padding
 *
 * 공개: window.JMOutfit = { state(), line(), say(), update(), compute(env, dust), describe(), words, config }
 */
(function (global) {
  'use strict';
  var CFG0 = (global.WEATHER_CONFIG && global.WEATHER_CONFIG.mascotOutfit) || {};
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  var C = {
    enabled: CFG0.enabled !== false, feelsLike: CFG0.feelsLike !== false,
    bands: CFG0.bands || [{ max: 0, key: 'freezing' }, { max: 4, key: 'cold' }, { max: 8, key: 'chilly' }, { max: 11, key: 'cool' },
      { max: 16, key: 'brisk' }, { max: 22, key: 'mild' }, { max: 27, key: 'warm' }, { max: 99, key: 'hot' }],
    wear: CFG0.wear || {},
    seasonShift: CFG0.seasonShift || {},
    rainMm: num(CFG0.rainMm, 0.1), drizzleMm: num(CFG0.drizzleMm, 0.5), bootsMm: num(CFG0.bootsMm, 1.5), heavyRainMm: num(CFG0.heavyRainMm, 3),
    snowCm: num(CFG0.snowCm, 0.05),
    windMs: num(CFG0.windMs, 8), windGustMs: num(CFG0.windGustMs, 13), hatWindMs: num(CFG0.hatWindMs, 10), umbrellaWindMs: num(CFG0.umbrellaWindMs, 14),
    dustBadGrade: num(CFG0.dustBadGrade, 3), pollenMask: CFG0.pollenMask === true,
    sunHatMin: num(CFG0.sunHatMin, 23), uvRadiation: num(CFG0.uvRadiation, 650),
    heatwaveFeels: num(CFG0.heatwaveFeels, 33), coldwaveFeels: num(CFG0.coldwaveFeels, -10), coldwaveTemp: num(CFG0.coldwaveTemp, -12),
    icyBootsTemp: num(CFG0.icyBootsTemp, -5), sleetMaxTemp: num(CFG0.sleetMaxTemp, 1.5),
    fogVisM: num(CFG0.fogVisM, 1000),
    jangma: CFG0.jangma || { from: '06-20', to: '07-31' },
    thunderNoUmbrella: CFG0.thunderNoUmbrella !== false, clearUmbrellaForDrizzle: CFG0.clearUmbrellaForDrizzle !== false,
    umbrellaStyle: CFG0.umbrellaStyle || 'duo',
    diurnal: CFG0.diurnal || { gapC: 8, dropOuterBands: ['brisk', 'cool'], jacketLayer: 'jacket_arm' },
    debugTemp: CFG0.debugTemp || { spring: 15, summer: 28, autumn: 14, winter: 1 },
    fadeMs: num(CFG0.fadeMs, 1000)
  };

  var DIR = 'img/mascot/outfits/';
  var UMB = { duo: ['umbrella_back', 'umbrella_snow_back'], jeongi: ['umbrella_jeongi_back', 'umbrella_jeongi_snow_back'], muni: ['umbrella_muni_back', 'umbrella_muni_snow_back'] };
  var BACK = ['umbrella_back', 'umbrella_snow_back', 'umbrella_jeongi_back', 'umbrella_jeongi_snow_back', 'umbrella_muni_back', 'umbrella_muni_snow_back', 'umbrella_clear_back',
    'sunhat_back', 'earmuffs_back'];
  var HAND = ['jacket_arm', 'drink', 'handwarmer', 'fan', 'bottle'];   // 내린 손에 쥐는 것은 한 번에 하나(앞에 있는 것이 먼저)
  var FRONT = ['shorts', 'pants', 'hanbok_bottom', 'tshirt', 'longsleeve', 'hanbok', 'cardigan', 'windbreaker', 'jumper', 'trench', 'coat', 'padding', 'raincoat', 'vest',
    'carnation', 'taeguk_badge', 'hangul_badge', 'black_ribbon',
    'boots', 'winterboots', 'jacket_arm', 'drink', 'handwarmer', 'fan', 'bottle', 'gloves', 'umbrella_front',
    'scarf_thin', 'scarf', 'scarf_wind_l', 'scarf_wind_r', 'earmuffs', 'mask', 'worry', 'sweat', 'shiver', 'sunglasses', 'sunhat',
    'flower_crown', 'leaf_crown', 'party_hat', 'santa_hat', 'grad_cap'];   // 특별한 날 옷(js/mascot-daily.js)
  // 오늘의 모습 소품(js/mascot-daily.js dailyLayers): daily_N_a 위에 떠 있는 큰 소품 · daily_N_h 머리 · daily_N_f 얼굴 (N=0..8)
  for (var di = 0; di < 9; di++) FRONT.push('daily_' + di + '_f', 'daily_' + di + '_h', 'daily_' + di + '_a');
  var OUTER = ['cardigan', 'windbreaker', 'jumper', 'trench', 'coat', 'padding'];
  var LIGHT_OUTER = ['cardigan', 'windbreaker', 'jumper', 'trench'];
  var SEASONS = ['spring', 'summer', 'autumn', 'winter'];
  var SEASON_KO = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };

  // ===== 기온 구간 × 계절 옷 표(기본값 — config.js 의 mascotOutfit.wear 가 있으면 그 칸만 덮어써요) =====
  //  띄어쓰기로 층 이름을 이어요. all = 모든 계절 공통, 계절 이름 칸이 있으면 그 계절에 그 칸을 써요.
  var WEAR = {
    freezing: { all: 'pants longsleeve padding scarf gloves earmuffs' },
    cold:     { all: 'pants longsleeve padding scarf', winter: 'pants longsleeve padding scarf gloves' },
    chilly:   { all: 'pants longsleeve coat scarf', spring: 'pants longsleeve trench', summer: 'pants longsleeve trench', autumn: 'pants longsleeve trench scarf_thin' },
    cool:     { all: 'pants longsleeve jumper', spring: 'pants longsleeve windbreaker', summer: 'pants longsleeve cardigan', autumn: 'pants longsleeve windbreaker scarf_thin', winter: 'pants longsleeve jumper scarf' },
    brisk:    { all: 'pants longsleeve cardigan', autumn: 'pants longsleeve cardigan scarf_thin', winter: 'pants longsleeve jumper' },
    mild:     { all: 'pants longsleeve', summer: 'pants tshirt' },
    warm:     { all: 'pants tshirt', summer: 'shorts tshirt bottle' },
    hot:      { all: 'shorts tshirt fan' }
  };
  Object.keys(C.wear).forEach(function (b) { WEAR[b] = Object.assign({}, WEAR[b] || {}, C.wear[b]); });
  // 말하기용 말: 층 → [낱말, 동사 묶음]  (wear 입다 · shoe 신다 · glove 끼다 · put 하다 · hat 쓰다 · hold 들다)
  var WORD = {
    tshirt: ['반팔', 'wear'], longsleeve: ['긴팔 옷', 'wear'], shorts: ['반바지', 'wear'], pants: ['긴바지', 'wear'],
    cardigan: ['가디건', 'wear'], windbreaker: ['바람막이', 'wear'], jumper: ['잠바', 'wear'], trench: ['얇은 코트', 'wear'], coat: ['코트', 'wear'],
    padding: ['패딩', 'wear'], raincoat: ['우비', 'wear'], vest: ['눈에 잘 띄는 조끼', 'wear'],
    boots: ['장화', 'shoe'], winterboots: ['털장화', 'shoe'], gloves: ['장갑', 'glove'],
    scarf: ['목도리', 'put'], scarf_thin: ['스카프', 'put'], earmuffs: ['귀마개', 'put'],
    sunhat: ['모자', 'hat'], mask: ['마스크', 'hat'], sunglasses: ['선글라스', 'hat'],
    fan: ['부채', 'hold'], bottle: ['물병', 'hold'], drink: ['시원한 음료', 'hold'], handwarmer: ['핫팩', 'hold'], jacket_arm: ['겉옷', 'hold']
  };
  var VERB = { wear: ['입고', '입었어요'], shoe: ['신고', '신었어요'], glove: ['끼고', '꼈어요'], put: ['하고', '했어요'], hat: ['쓰고', '썼어요'], hold: ['들고', '들었어요'] };
  var VERB_ORDER = ['wear', 'shoe', 'glove', 'put', 'hat', 'hold'];
  var BASIC = ['pants', 'longsleeve', 'tshirt', 'shorts'];
  var FEEL = { freezing: '아주 추워서', cold: '추워서', chilly: '쌀쌀해서', cool: '조금 쌀쌀해서', brisk: '선선해서', mild: '따뜻해서', warm: '조금 더워서', hot: '아주 더워서' };
  var WMO_RAIN = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99];
  var WMO_DRIZZLE = [51, 53, 55];
  var WMO_SHOWER = [80, 81, 82];
  var WMO_SLEET = [56, 57, 66, 67];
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

  // ===== 날짜(상황판 날짜: ?date= 점검값 → 환경 엔진이 보는 시각 → 지금) =====
  var Q = new URLSearchParams(location.search);
  var DATE_OV = /^(\d{4})-(\d{2})-(\d{2})$/.exec(Q.get('date') || '');
  function boardDate(env) {
    var d = null;
    if (env && env.time) { var t = new Date(env.time); if (!isNaN(t)) d = t; }
    if (!d) d = new Date();
    if (DATE_OV && !(env && env.time)) d.setFullYear(+DATE_OV[1], +DATE_OV[2] - 1, +DATE_OV[3]);
    return d;
  }
  function mmdd(d) { return ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function inJangma(d) { var k = mmdd(d); return k >= C.jangma.from && k <= C.jangma.to; }

  // ===== 점검용 ?outfit= =====
  var OV = null, OV_LAYERS = null;
  (function () {
    var s = Q.get('outfit'); if (!s) return;
    if (/^off$/i.test(s)) { C.enabled = false; return; }
    if (/^layers:/i.test(s)) { OV_LAYERS = s.slice(7).split(/[+ ,]/).filter(function (k) { return BACK.indexOf(k) >= 0 || FRONT.indexOf(k) >= 0; }); return; }
    OV = {};
    s.split(',').forEach(function (t) {
      var kv = t.split(':'), k = kv[0].trim().toLowerCase(), v = kv[1];
      if (k === 'temp' || k === 't') OV.temp = parseFloat(v);
      else if (k === 'season') { var se = { 봄: 'spring', 여름: 'summer', 가을: 'autumn', 겨울: 'winter' }[v] || v; if (SEASONS.indexOf(se) >= 0) OV.season = se; }
      else if (k === 'rain') OV.rain = v != null ? parseFloat(v) : 1;
      else if (k === 'drizzle') { OV.rain = 0.3; OV.wmo = 51; }
      else if (k === 'shower') { OV.rain = 5; OV.wmo = 80; }
      else if (k === 'heavy') OV.rain = 8;
      else if (k === 'thunder') { OV.rain = 8; OV.wmo = 95; }
      else if (k === 'snow') OV.snow = v != null ? parseFloat(v) : 1;
      else if (k === 'sleet') { OV.rain = 1; OV.snow = 0.3; if (OV.temp == null) OV.temp = 1; }
      else if (k === 'dust') OV.dust = v != null ? parseInt(v, 10) : 3;
      else if (k === 'wind') { OV.wind = 11; OV.windDir = v === 'l' || v === 'left' ? 90 : 270; }
      else if (k === 'gust') OV.gust = parseFloat(v);
      else if (k === 'sun' || k === 'clear') OV.sun = true;
      else if (k === 'uv') { OV.sun = true; OV.uv = true; }
      else if (k === 'fog') OV.fog = true;
      else if (k === 'night') OV.night = true;
      else if (k === 'swing') OV.swing = parseFloat(v);
      else if (k === 'umb') OV.umb = v;
    });
  })();

  // ===== 일교차: 시간별 예보(JMEnv.at)에서 낮·저녁 체감온도 =====
  function swingOf(env, feelsNow, date) {
    if (feelsNow == null) return null;
    if (OV) return OV.swing != null && Math.abs(OV.swing) >= C.diurnal.gapC ? { dir: OV.swing > 0 ? 'warmer' : 'colder', delta: Math.abs(OV.swing) } : null;
    if (!global.JMEnv || !global.JMEnv.at || !env || env.isNow === false) return null;
    var h0 = date.getHours(), best = null, warm = -99, cold = 99, any = false;
    function at(h) {
      var d = new Date(date.getTime()); d.setHours(h, 0, 0, 0);
      var e; try { e = global.JMEnv.at(d); } catch (x) { return null; }
      return e && typeof e.temp === 'number' ? feelsLike(e.temp, e.windSpeed, e.humidity) : null;
    }
    if (h0 < 12) for (var h = Math.max(h0 + 1, 12); h <= 16; h++) { var f = at(h); if (f != null) { any = true; warm = Math.max(warm, f); } }
    if (h0 >= 11) for (var g = h0 + 1; g <= 21; g++) { var f2 = at(g); if (f2 != null) { any = true; cold = Math.min(cold, f2); } }
    if (!any) return null;
    if (warm - feelsNow >= C.diurnal.gapC) return { dir: 'warmer', delta: Math.round(warm - feelsNow) };
    if (feelsNow - cold >= C.diurnal.gapC) return { dir: 'colder', delta: Math.round(feelsNow - cold) };
    return best;
  }

  function wearOf(band, season) { var r = WEAR[band] || WEAR.mild; return (r[season] || r.all || '').split(/\s+/).filter(Boolean); }

  // ===== 옷 고르기 =====
  function compute(env, dust, opt) {
    env = env || global.JM_ENV || {};
    if (OV_LAYERS) return { layers: OV_LAYERS.slice(), key: OV_LAYERS.join('+'), band: null, info: {} };
    var o = OV || {};
    var date = boardDate(env);
    var qs = Q.get('season');
    var season = o.season || (SEASONS.indexOf(qs) >= 0 ? qs : seasonOf(date));
    var temp = o.temp != null ? o.temp : (OV && env.temp == null ? C.debugTemp[season] : env.temp);
    if (OV && o.temp == null) temp = C.debugTemp[season];
    var useRaw = !!OV;  // 점검값은 체감온도로 그대로
    var wind = o.wind != null ? o.wind : (OV ? 0 : env.windSpeed || 0);
    var gust = o.gust != null ? o.gust : (OV ? wind : env.gust || 0);
    var feels = useRaw ? temp : feelsLike(temp, wind, env.humidity);
    var bandKey;
    if (feels == null) bandKey = { winter: 'cold', spring: 'brisk', summer: 'warm', autumn: 'brisk' }[season]; // 자료가 없을 때: 계절
    else { var eff = feels + num(C.seasonShift[season], 0); bandKey = 'hot'; for (var i = 0; i < C.bands.length; i++) if (eff <= C.bands[i].max) { bandKey = C.bands[i].key; break; } }
    if (!WEAR[bandKey]) bandKey = 'mild';
    var wmo = OV ? (o.wmo != null ? o.wmo : -1) : +env.wmo;
    var rainR = o.rain != null ? o.rain : (OV ? 0 : env.rainRate || 0);
    var snowR = o.snow != null ? o.snow : (OV ? 0 : env.snowRate || 0);
    var snowOn = snowR >= C.snowCm || WMO_SNOW.indexOf(wmo) >= 0 || (!OV && env.plate === 'snow' && env.isNow !== false && !(rainR > 0));
    var rainOn = rainR >= C.rainMm || WMO_RAIN.indexOf(wmo) >= 0;
    var thunder = wmo >= 95 || (!OV && env.thunder === true);
    var sleet = !thunder && (WMO_SLEET.indexOf(wmo) >= 0 || (snowOn && rainOn) || (rainOn && temp != null && temp <= C.sleetMaxTemp && temp >= -1.5 && season !== 'summer'));
    var snow = snowOn && !sleet;
    var rain = rainOn && !sleet && !snow;
    var heavy = rain && (rainR >= C.heavyRainMm || WMO_HEAVY.indexOf(wmo) >= 0);
    var shower = rain && WMO_SHOWER.indexOf(wmo) >= 0 && !thunder;
    var drizzle = rain && !heavy && !shower && (WMO_DRIZZLE.indexOf(wmo) >= 0 || rainR < C.drizzleMm);
    var jangma = season === 'summer' && inJangma(date) && rain && !drizzle;
    var wet = rain || snow || sleet;
    var dg = o.dust != null ? o.dust : (OV ? 0 : (dust != null ? dust : dustGrade()));
    var masked = dg >= C.dustBadGrade;
    var windy = (wind >= C.windMs || gust >= C.windGustMs) && (feels == null || feels < 23);
    var windDir = o.windDir != null ? o.windDir : env.windDir;
    var day = OV ? !o.night : (env.sunAlt == null ? true : env.sunAlt > 8);
    var clear = OV ? !!o.sun : (env.cloud != null ? env.cloud < 0.45 : env.plate === 'clear');
    var vis = OV ? (o.fog ? 300 : null) : env.visibility;
    var foggy = vis != null && vis < C.fogVisM;
    var rad = OV ? (o.uv ? 900 : null) : env.radiation;
    var heatwave = feels != null && feels >= C.heatwaveFeels;
    var coldwave = feels != null && (feels <= C.coldwaveFeels || (temp != null && temp <= C.coldwaveTemp));
    var tropicalNight = season === 'summer' && !day && temp != null && temp >= 25;
    var L = wearOf(bandKey, season);
    var info = { season: season, temp: temp, feels: feels == null ? null : Math.round(feels * 10) / 10 };

    // --- 비·눈 ---
    var umbOK = wet && !(thunder && C.thunderNoUmbrella) && !(gust >= C.umbrellaWindMs && !snow) && !(snow && gust >= C.umbrellaWindMs + 4);
    var rainwear = heavy || jangma || (rain && !umbOK);
    if (rainwear) {
      L = L.filter(function (k) { return OUTER.indexOf(k) < 0 && k !== 'fan' && k !== 'bottle'; });
      L.push('raincoat');
    }
    if (rain || sleet || snow) {
      var boots = rainwear || sleet || snow || rainR >= C.bootsMm || (season === 'winter' && feels != null && feels < 3);
      if (boots) L.push(snow || sleet || (feels != null && feels <= 3) ? 'winterboots' : 'boots');
    }
    var umb = null;
    if (umbOK) {
      var st = OV && o.umb && (UMB[o.umb] || o.umb === 'clear') ? o.umb : C.umbrellaStyle;
      var withSnow = snow || (sleet && snowOn);
      if (drizzle && C.clearUmbrellaForDrizzle && st !== 'jeongi' && st !== 'muni') umb = 'umbrella_clear_back';
      else if (OV && o.umb === 'clear') umb = 'umbrella_clear_back';
      else umb = (UMB[st] || UMB.duo)[withSnow ? 1 : 0];
      L.push(umb, 'umbrella_front');
    }
    if (snow && L.indexOf('gloves') < 0) L.push('gloves');
    if (sleet && feels != null && feels < 8 && L.indexOf('gloves') < 0) L.push('gloves');

    // --- 더위·한파·자외선 ---
    var uvStrong = !wet && day && clear && (rad != null ? rad >= C.uvRadiation : (feels != null && feels >= 28 && season !== 'winter'));
    var hatBlow = false;
    var hat = !wet && day && ((clear && feels != null && feels >= C.sunHatMin) || (bandKey === 'hot' && clear !== false && !foggy) || heatwave);
    if (hat && (gust >= C.hatWindMs || wind >= C.hatWindMs)) { hat = false; hatBlow = true; }
    var sunglasses = !wet && day && (uvStrong || (heatwave && clear)) && !foggy;
    if (heatwave) { L = L.filter(function (k) { return k !== 'fan' && k !== 'bottle'; }); L.push('drink', 'sweat'); }
    else if (feels != null && feels >= 30 && !wet) L.push('sweat');
    if (tropicalNight && L.indexOf('fan') < 0 && !wet) { L = L.filter(function (k) { return k !== 'bottle'; }); L.push('fan'); }
    if (coldwave) { L.push('handwarmer', 'shiver'); if (L.indexOf('winterboots') < 0) L = L.filter(function (k) { return k !== 'boots'; }).concat('winterboots'); }
    else if (season === 'winter' && temp != null && temp <= C.icyBootsTemp && L.indexOf('winterboots') < 0 && !rainwear) L.push('winterboots');

    // --- 일교차 ---
    var sw = swingOf(env, feels, date), jacket = false;
    if (sw && !rainwear && !wet) {
      if (sw.dir === 'warmer' && C.diurnal.dropOuterBands.indexOf(bandKey) >= 0) {
        L = L.filter(function (k) { return LIGHT_OUTER.indexOf(k) < 0; }); jacket = true;
      } else if (sw.dir === 'colder' && (bandKey === 'mild' || bandKey === 'warm') && !L.some(function (k) { return OUTER.indexOf(k) >= 0; })) jacket = true;
    }
    if (jacket) L.push(C.diurnal.jacketLayer);

    // --- 바람 ---
    var windScarf = null;
    if (windy) {
      var side = windDir != null && Math.sin(windDir * Math.PI / 180) > 0 ? 'scarf_wind_l' : 'scarf_wind_r'; // 불어오는 방향 270(서풍) → 오른쪽으로 날려요
      if (L.indexOf('scarf') >= 0 || L.indexOf('scarf_thin') >= 0 || (feels != null && feels < 17)) { L = L.filter(function (k) { return k !== 'scarf' && k !== 'scarf_thin'; }); L.push(side); windScarf = side; }
    }
    // --- 먼지·안개 ---
    if (masked || (C.pollenMask && season === 'spring' && !wet && clear)) L.push('mask');
    if (dg >= 4) L.push('worry');
    if (foggy && C.fogVest !== false) L.push('vest');
    if (hat) L.push('sunhat');
    if (sunglasses) L.push('sunglasses');
    if (L.indexOf('earmuffs') >= 0) L.push('earmuffs_back');
    if (L.indexOf('sunhat') >= 0) L.push('sunhat_back');
    // --- 특별한 날 옷(js/mascot-daily.js): 안전·날씨 옷 위에 더해요. 연습 날씨(opt.noSpecial)는 날씨 규칙만 써요 ---
    var baseL = L.slice(), spec = null;
    if (!(opt && opt.noSpecial) && global.JMDaily) {
      try { spec = global.JMDaily.special(date); if (spec) L = global.JMDaily.dress(L, spec, { feels: feels, band: bandKey, rainwear: rainwear }); if (L.indexOf('sunhat') < 0) hat = false; } catch (e) { spec = null; }
    }
    // 오늘의 모습 소품(매일 달라요): 날씨·특별한 날 옷과 자리가 겹치면 그 자리 소품만 빼요
    if (!(opt && opt.noSpecial) && global.JMDaily && global.JMDaily.dailyLayers) {
      try { L = L.concat(global.JMDaily.dailyLayers(date, L)); } catch (e) {}
    }
    // 손에 쥐는 것은 하나만
    var hp = HAND.filter(function (k) { return L.indexOf(k) >= 0; });
    if (hp.length > 1) L = L.filter(function (k) { return HAND.indexOf(k) < 0 || k === hp[0]; });
    // 정해진 순서로(중복 없이)
    var order = BACK.concat(FRONT), uniq = order.filter(function (k) { return L.indexOf(k) >= 0; }), baseUniq = order.filter(function (k) { return baseL.indexOf(k) >= 0; });
    Object.assign(info, {
      rain: rain || sleet, heavy: heavy, snow: snow || (sleet && snowOn), dust: dg, mask: masked, windy: windy, hat: hat,
      sleet: sleet, drizzle: drizzle, shower: shower, thunder: thunder, jangma: jangma, umbrella: !!umb, umbrellaLayer: umb, rainwear: rainwear,
      heatwave: heatwave, coldwave: coldwave, uv: uvStrong, sunglasses: sunglasses, hatBlow: hatBlow, fog: foggy, night: !day, tropicalNight: tropicalNight,
      swing: sw, jacket: jacket, windScarf: windScarf, rainMm: rainR, gust: gust, wetKind: sleet ? 'sleet' : snow ? 'snow' : rain ? (thunder ? 'thunder' : heavy ? 'heavy' : shower ? 'shower' : drizzle ? 'drizzle' : 'rain') : null
    });
    info.special = spec;
    return { layers: uniq, baseLayers: baseUniq, key: uniq.join('+'), band: bandKey, season: season, info: info };
  }

  // ===== 말하기 문장(누를 때) =====
  function eulreul(w) { var c = w.charCodeAt(w.length - 1); return c >= 0xAC00 && c <= 0xD7A3 ? ((c - 0xAC00) % 28 ? '을' : '를') : '를'; }
  function groupClause(names, skip) {
    var PRI = ['tshirt', 'longsleeve', 'shorts', 'pants'];
    names = names.slice().sort(function (a, b) { var x = PRI.indexOf(a), y = PRI.indexOf(b); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); });
    var g = {}; names.forEach(function (n) { var w = WORD[n]; if (!w || skip.indexOf(n) >= 0) return; (g[w[1]] = g[w[1]] || []).push(w[0]); });
    var vs = VERB_ORDER.filter(function (v) { return g[v]; });
    return vs.map(function (v, i) {
      var ws = g[v], last = ws[ws.length - 1];
      return ws.join(', ') + eulreul(last) + ' ' + VERB[v][i === vs.length - 1 ? 1 : 0];
    }).join(' ');
  }
  function lineOf(st) {
    if (!st || !st.band) return '';
    var I = st.info, Ls = st.layers, out = [], said = ['umbrella_back', 'umbrella_front'];
    function has(k) { return Ls.indexOf(k) >= 0; }
    var rainWord = I.jangma ? '장맛비' : ({ spring: '봄비', autumn: '가을비', winter: '겨울비' }[I.season] || '비');
    if (I.thunder) { out.push('천둥 번개가 쳐서 우비를 입고 장화를 신었어요. 우산은 접고 건물 안에 있어요.'); said.push('raincoat', 'boots', 'winterboots'); }
    else if (I.snow && !I.sleet) { out.push('눈이 와서 우산을 쓰고 ' + (has('winterboots') ? '털장화를 신고 ' : '') + '장갑을 꼈어요.'); said.push('gloves', 'winterboots'); }
    else if (I.sleet) { out.push('진눈깨비가 내려서 우산을 쓰고 털장화를 신었어요.'); said.push('winterboots', 'boots', 'gloves'); }
    else if (I.heavy) { out.push((I.jangma ? '장마철에 ' : '') + (I.shower ? '소나기가 쏟아져서' : '비가 많이 와서')+ ' 우비를 입고 장화를 신었어요.' + (I.umbrella ? ' 우산도 썼어요.' : ' 바람이 세서 우산은 쓰지 않아요.')); said.push('raincoat', 'boots', 'winterboots'); }
    else if (I.jangma) { out.push('장맛비가 와서 우비를 입고 장화를 신었어요.' + (I.umbrella ? ' 우산도 썼어요.' : '')); said.push('raincoat', 'boots', 'winterboots'); }
    else if (I.shower && !I.heavy) { out.push('소나기가 와서 우산을 썼어요.'); if (has('boots')) { out[0] = '소나기가 와서 우산을 쓰고 장화를 신었어요.'; said.push('boots'); } }
    else if (I.drizzle) out.push('이슬비가 내려서 투명 우산을 썼어요.');
    else if (I.rain) { out.push(rainWord + '가 와서 우산을 ' + (has('boots') ? '쓰고 장화를 신었어요.' : '썼어요.')); if (has('boots')) said.push('boots'); }
    if (I.rain && !I.sleet && !I.umbrella && !I.thunder && !I.heavy && !I.jangma) { out.length = 0; out.push(rainWord + '가 와서 우비를 입고 장화를 신었어요. 바람이 세서 우산은 쓰지 않아요.'); said.push('raincoat', 'boots', 'winterboots'); }
    var extras = [];
    if (I.heatwave) extras.push('폭염이에요. 너무 더워서 땀이 나요. 시원한 음료를 들고 물을 자주 마셔요.');
    if (I.coldwave) extras.push('한파예요. 너무 추워서 덜덜 떨려요. 핫팩을 들고 털장화를 신고 꽁꽁 싸맸어요.');
    var skip = said.slice();
    if (I.heatwave) skip.push('drink', 'sweat');
    if (I.tropicalNight) skip.push('fan');
    if (I.coldwave) skip.push('handwarmer', 'winterboots', 'shiver');
    skip.push('sweat', 'shiver', 'worry', 'sunglasses', 'mask', 'sunhat', 'scarf_wind_l', 'scarf_wind_r', 'jacket_arm', 'vest', 'earmuffs_back', 'sunhat_back');
    var main = Ls.filter(function (k) { return skip.indexOf(k) < 0 && !(BASIC.indexOf(k) >= 0 && Ls.some(function (o) { return OUTER.indexOf(o) >= 0; })); });
    // 겉옷이 없으면 윗옷·아랫옷, 있으면 겉옷만 이야기해요(긴바지는 말하지 않아요)
    main = main.filter(function (k) { return k !== 'pants'; });
    var wc = groupClause(main, []);
    if (wc && !I.heatwave && !I.coldwave) out.push(FEEL[st.band] + ' ' + wc + '.');
    else if (wc) out.push(wc + '.');
    extras.forEach(function (e) { out.push(e); });
    if (I.hat || I.sunglasses) {
      var sunWhy = I.uv ? '햇볕이 강해서 ' : (I.heatwave || st.band === 'hot') ? '' : I.sunglasses ? '햇볕이 눈부셔서 ' : '햇볕이 따가워서 ';
      out.push(sunWhy + (I.hat && I.sunglasses ? '모자와 선글라스를 썼어요.' : I.hat ? '모자를 썼어요.' : '선글라스를 썼어요.'));
    }
    if (I.tropicalNight) out.push('열대야라서 밤에도 더워요. 부채를 들었어요.');
    if (I.dust >= 4) out.push('미세먼지가 아주 나빠서 마스크를 쓰고 걱정이 돼요. 밖에서 오래 놀지 않아요.');
    else if (I.mask) out.push('미세먼지가 나빠서 마스크를 썼어요.');
    if (I.fog) out.push('안개가 껴서 눈에 잘 띄는 조끼를 입었어요. 길을 건널 때 조심해요.');
    if (I.windScarf) out.push('바람이 세게 불어서 목도리가 날려요.');
    else if (I.windy) out.push('바람이 세게 불어요.');
    if (I.hatBlow) out.push('바람이 세서 모자는 쓰지 않았어요.');
    if (I.swing) out.push(I.swing.dir === 'warmer'
      ? (I.jacket ? '아침엔 쌀쌀해도 낮에는 따뜻해져서 겉옷을 팔에 걸었어요.' : '낮에는 따뜻해지니 더우면 겉옷을 벗어요.')
      : (I.jacket ? '저녁에는 쌀쌀해지니 겉옷을 챙겼어요.' : '저녁에는 더 추워지니 옷을 잘 여며요.'));
    if (I.special && global.JMDaily) { var ssy = global.JMDaily.sayFor(I.special); if (ssy) out.unshift(ssy); }
    var t = out.join(' ').replace(/\s+/g, ' ').trim();
    return t ? (/^오늘은/.test(t) ? t : '오늘은 ' + t) : '';
  }
  function describe() { var st = S.state || compute(); return { state: st, line: lineOf(st), season: st && st.season, seasonKo: st && SEASON_KO[st.season], layers: st && st.layers.slice() }; }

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
    '#mascot .mo-fx{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}',
    '#mascot .mo-st{animation:moStreak var(--d,1.3s) linear var(--dl,0s) infinite;opacity:0}',
    '#mascot .mo-sl{animation:moSpL var(--d,1.3s) ease-out var(--dl,0s) infinite;opacity:0}',
    '#mascot .mo-sr{animation:moSpR var(--d,1.3s) ease-out var(--dl,0s) infinite;opacity:0}',
    '@keyframes moStreak{0%{transform:translate(1px,-10px);opacity:0}10%{opacity:.95}36%{transform:translate(0,-1px);opacity:.95}38%,100%{transform:translate(0,0);opacity:0}}',
    '@keyframes moSpL{0%,37%{transform:translate(0,0);opacity:0}40%{opacity:1}62%{transform:translate(-3.4px,-5.2px)}100%{transform:translate(-7px,.6px);opacity:0}}',
    '@keyframes moSpR{0%,37%{transform:translate(0,0);opacity:0}40%{opacity:1}62%{transform:translate(3.4px,-5.2px)}100%{transform:translate(7px,.6px);opacity:0}}',
    '#mascot.mo-still .mo-fx *{animation:none!important;opacity:0!important}',
    '@media (prefers-reduced-motion: reduce){#mascot .mo.bounce{animation:none}#mascot .mo-fx *{animation:none!important;opacity:0!important}}'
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
  // 비 올 때 우산 덮개 위에서 빗방울이 톡 튕겨요(그림 좌표 → 472x448 층 좌표, gen_mascot_outfit.py 의 돔 값과 같아요)
  function fxSvg(names, kind) {
    var clear = names.indexOf('umbrella_clear_back') >= 0, R = clear ? 1010 : 1060, H = clear ? 560 : 500, UX = 897, RIM = -40;
    var n = kind === 'heavy' ? 14 : kind === 'drizzle' ? 5 : 9, seed = 11;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var h = '<svg class="mo-fx" viewBox="0 0 472 448" aria-hidden="true">';
    for (var i = 0; i < n; i++) {
      var a = Math.PI * (0.1 + 0.8 * (i + rnd() * 0.7) / n), x = UX + R * Math.cos(a), y = RIM - H * Math.sin(a) + 2;
      var px = (x + 386.2) * 0.18384, py = (y + 673.8) * 0.18404, d = (kind === 'heavy' ? 0.75 : 1.0) + rnd() * 0.7, dl = -rnd() * d * 3;
      h += '<g transform="translate(' + px.toFixed(1) + ',' + py.toFixed(1) + ')" style="--d:' + d.toFixed(2) + 's;--dl:' + dl.toFixed(2) + 's">' +
        '<line class="mo-st" x1="0" y1="-4" x2="0" y2="0" stroke="#EAF6FF" stroke-width=".9" stroke-linecap="round"/>' +
        '<circle class="mo-sl" r="1.05" fill="#F4FAFF" stroke="#6C93B8" stroke-width=".3"/><circle class="mo-sr" r="1.05" fill="#F4FAFF" stroke="#6C93B8" stroke-width=".3"/></g>';
    }
    return h + '</svg>';
  }
  function makeSet(names, fxKind) {
    var set = { back: document.createElement('span'), front: document.createElement('span') };
    set.back.className = set.front.className = 'mo-set';
    var waits = [];
    names.forEach(function (n) {
      var im = document.createElement('img'); im.alt = ''; im.src = V(DIR + n + '.png'); im.dataset.layer = n;
      waits.push(im.decode ? im.decode().catch(function () {}) : Promise.resolve());
      (BACK.indexOf(n) >= 0 ? set.back : set.front).appendChild(im);
    });
    set.ready = Promise.all(waits);
    if (fxKind) set.back.insertAdjacentHTML('beforeend', fxSvg(names, fxKind));
    return set;
  }
  function fxKindOf(st) {
    var I = st.info || {};
    if (!I.umbrella || !(I.rain && !I.snow) || I.sleet && I.snow) return null;
    return I.heavy ? 'heavy' : I.drizzle ? 'drizzle' : 'rain';
  }
  function apply(st) {
    if (!C.enabled || !ensureDom()) return;
    if (st.key === curKey) return;              // 같은 옷이면 아무것도 안 해요
    if (busy) { pending = st; return; }
    var first = curKey === null; curKey = st.key; S.state = st;
    var set = makeSet(st.layers, fxKindOf(st)), old = cur; cur = set; busy = 1;
    set.ready.then(function () {
      if (!first) { set.back.classList.add('in'); set.front.classList.add('in'); }
      backBox.appendChild(set.back); frontBox.appendChild(set.front);
      mascotEl.classList.add('mo-on');
      mascotEl.dataset.outfit = st.key; mascotEl.classList.toggle('mo-still', motionOff());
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
