/*
 * temp-bands.js — 상황판 기온 구간 한 곳 (서울정문학교 정문학교 상황판)
 * ------------------------------------------------------------
 * 상황판 안의 모든 기온 구간은 이 파일 하나만 봐요(2026-12-05 선생님 결정).
 *   ① 계산: 체감온도 8구간 하나 — 경계는 config.js 의 mascotOutfit.bands('max 이하'이면 그 구간)를 그대로 써요.
 *        freezing 0° 이하 · cold 1~4° · chilly 5~8° · cool 9~11° · brisk 12~16° · mild 17~22° · warm 23~27° · hot 28° 이상
 *   ② 학생에게 보이는 단순 표시: 8구간을 묶은 4칸(경계가 8구간과 정확히 맞물려요)
 *        더워요 = warm + hot (22° 넘음) · 따뜻해요 = mild (16° 넘고 22° 이하)
 *        쌀쌀해요 = brisk + cool (8° 넘고 16° 이하) · 추워요 = chilly + cold + freezing (8° 이하)
 *   ③ 같은 구간이라도 계절마다 다른 옷은 config.js 의 mascotOutfit.wear(계절별 옷 표)가 그대로 정해요.
 *
 * 쓰는 곳: 정이·무니 옷(mascot-outfit.js) · 옷차림 창·활동·옷 학습지·PPT(outfit-kit.js 등) · 오늘 날씨 고르기(weather-quiz.js)
 *   · 오늘의 날짜·날씨 학습지(worksheet/worksheet.js) · 정이만/무니만 그림(app.js + img/people/people.json) · 해·달 아래 기온 색 · 음성(voice.js)
 *   · 날씨 자료 층(api/weather-data.js 의 체감온도·outfit 칸)
 * 숫자(경계)를 바꿀 때는 config.js 의 mascotOutfit.bands 만 고쳐요. 다른 파일에 기온 숫자를 쓰지 않아요.
 *
 * 공개: window.JMTempBands = { BANDS, S4, bandOf, band, simple4, s4OfBand, feelsLike, feelWord, rangeText, peopleKeyOf, ... }
 *   (일반 <script> 로도, ES 모듈에서 불러와도(api/weather-data.js 처럼), node 시험에서도 같은 것이 globalThis.JMTempBands 에 생겨요)
 */
(function (root) {
  'use strict';
  var CFG = (root.WEATHER_CONFIG && root.WEATHER_CONFIG.mascotOutfit) || {};

  // ── 8구간(계산) ── config.js 가 없을 때만 쓰는 기본값(config.js 와 같은 값)
  var DEFAULT_BANDS = [{ max: 0, key: 'freezing' }, { max: 4, key: 'cold' }, { max: 8, key: 'chilly' }, { max: 11, key: 'cool' },
    { max: 16, key: 'brisk' }, { max: 22, key: 'mild' }, { max: 27, key: 'warm' }, { max: 99, key: 'hot' }];
  var BANDS = (Array.isArray(CFG.bands) && CFG.bands.length ? CFG.bands : DEFAULT_BANDS).map(function (b) { return { max: +b.max, key: String(b.key) }; });
  var SEASON_SHIFT = CFG.seasonShift || {};

  // 구간마다 하는 말: feel(~해요) · so(~해서, 정이·무니 문장) · because(~하니까, 옷 카드 이유) — 4칸 낱말이 늘 들어가게 맞췄어요
  var WORDS = {
    freezing: { feel: '아주 추워요', so: '아주 추워서', because: '아주 추우니까' },
    cold:     { feel: '추워요', so: '추워서', because: '추우니까' },
    chilly:   { feel: '조금 추워요', so: '조금 추워서', because: '조금 추우니까' },
    cool:     { feel: '쌀쌀해요', so: '쌀쌀해서', because: '쌀쌀하니까' },
    brisk:    { feel: '조금 쌀쌀해요', so: '조금 쌀쌀해서', because: '조금 쌀쌀하니까' },
    mild:     { feel: '따뜻해요', so: '따뜻해서', because: '따뜻하니까' },
    warm:     { feel: '조금 더워요', so: '조금 더워서', because: '조금 더우니까' },
    hot:      { feel: '아주 더워요', so: '아주 더워서', because: '아주 더우니까' }
  };

  // ── 4칸(학생 표시) ── 색·이름·옷차림 한마디·people 그림·온도계 그림(svg = 옆에 작은 기호 있음 · plain = 온도계만)
  function therm(color, fill, extra) {
    return '<svg viewBox="0 0 120 160" aria-hidden="true"><rect x="46" y="8" width="28" height="104" rx="14" fill="#FFF" stroke="#8A97A3" stroke-width="5"/>' +
      '<circle cx="60" cy="126" r="26" fill="' + color + '" stroke="#8A97A3" stroke-width="5"/>' +
      '<rect x="53" y="' + fill + '" width="14" height="' + (126 - fill) + '" rx="7" fill="' + color + '"/>' + (extra || '') + '</svg>';
  }
  var S4 = [
    { id: 'hot', word: '더워요', say: '시원하게 입어요', bands: ['warm', 'hot'], color: '#E5484D', bg: '#FFE8D6', ink: '#C2300A', level: 1, people: 'hot',
      plain: therm('#E5484D', 22), svg: therm('#E5484D', 22, '<g stroke="#F6A623" stroke-width="5" stroke-linecap="round"><path d="M96 22v12M108 28l-8 9M84 28l8 9"/></g><path d="M100 70q6 9 0 14q-6-5 0-14z" fill="#5BC0F0"/>') },
    { id: 'warm', word: '따뜻해요', say: '가볍게 입어요', bands: ['mild'], color: '#F08A3C', bg: '#FFF0DE', ink: '#B5470A', level: 0.72, people: 'mild',
      plain: therm('#F08A3C', 52), svg: therm('#F08A3C', 52, '<circle cx="98" cy="30" r="12" fill="#FFD45C"/>') },
    { id: 'cool', word: '쌀쌀해요', say: '겉옷을 입어요', bands: ['brisk', 'cool'], color: '#4FA6DE', bg: '#E8F7FC', ink: '#0A6E9C', level: 0.45, people: 'cool',
      plain: therm('#4FA6DE', 84), svg: therm('#4FA6DE', 84, '<g stroke="#7FD0F0" stroke-width="5" stroke-linecap="round" fill="none"><path d="M86 34q8-6 16 0t16 0"/><path d="M86 48q8-6 16 0t16 0"/></g>') },
    { id: 'cold', word: '추워요', say: '따뜻하게 입어요', bands: ['chilly', 'cold', 'freezing'], color: '#2A5FC4', bg: '#E4F4FF', ink: '#0B5FA5', level: 0.2, people: 'cold',
      plain: therm('#2A5FC4', 108), svg: therm('#2A5FC4', 108, '<g stroke="#2A5FC4" stroke-width="5" stroke-linecap="round"><path d="M100 22v28M88 36h24M91 27l18 18M109 27l-18 18"/></g>') }
  ];
  var S4I = {}; S4.forEach(function (s) { S4I[s.id] = s; });
  var BAND2S4 = {}; S4.forEach(function (s) { s.bands.forEach(function (b) { BAND2S4[b] = s.id; }); });

  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function toNum(v) { if (v == null || v === '') return null; var n = typeof v === 'number' ? v : parseFloat(String(v).replace('−', '-')); return isFinite(n) ? n : null; }

  /** 체감온도(°C) → 8구간 이름. season 이 있으면 config 의 seasonShift 만큼 더해서 골라요(지금은 모두 0). 값이 없으면 null */
  function bandOf(feels, season) {
    var f = toNum(feels); if (f == null) return null;
    var eff = f + (season && isNum(SEASON_SHIFT[season]) ? SEASON_SHIFT[season] : 0);
    for (var i = 0; i < BANDS.length; i++) if (eff <= BANDS[i].max) return BANDS[i].key;
    return BANDS[BANDS.length - 1].key;
  }
  /** 8구간 한 칸의 정보 { key, min(초과), max(이하), feel, so, because, s4 } */
  function bandInfo(key) {
    for (var i = 0; i < BANDS.length; i++) if (BANDS[i].key === key) {
      var w = WORDS[key] || {};
      return { key: key, min: i ? BANDS[i - 1].max : null, max: i < BANDS.length - 1 ? BANDS[i].max : null, feel: w.feel || '', so: w.so || '', because: w.because || '', s4: BAND2S4[key] || null };
    }
    return null;
  }
  function band(feels, season) { var k = bandOf(feels, season); return k ? bandInfo(k) : null; }
  /** 8구간 이름 → 4칸 정보 */
  function s4OfBand(key) { return S4I[BAND2S4[key]] || null; }
  /** 체감온도 → 4칸 정보 { id, word, say, color, bg, ink, level, svg, people, bands } (값이 없으면 null) */
  function simple4(feels, season) { var k = bandOf(feels, season); return k ? s4OfBand(k) : null; }
  function s4(id) { return S4I[id] || null; }
  /** 4칸(또는 8구간) 범위 말: 정수 기온으로 '23° 이상' · '17~22°' · '8° 이하' */
  function rangeText(id) {
    var keys = S4I[id] ? S4I[id].bands : [id], lo = null, hi = null, top = false, bottom = false;
    keys.forEach(function (k) {
      var b = bandInfo(k); if (!b) return;
      if (b.min == null) bottom = true; else if (lo == null || b.min < lo) lo = b.min;
      if (b.max == null) top = true; else if (hi == null || b.max > hi) hi = b.max;
    });
    if (bottom) lo = null; if (top) hi = null;
    if (lo == null && hi == null) return '';
    if (lo == null) return hi + '° 이하';
    if (hi == null) return (lo + 1) + '° 이상';
    return (lo + 1) + '~' + hi + '°';
  }

  // ── 체감온도(기상청 식) — 정이·무니·옷차림 창·날씨 자료 층이 모두 이 식 하나를 써요 ──
  //   10° 이하 + 바람 4.8km/h 이상: 겨울 바람냉각식 · 20° 이상 + 습도: 여름 식(Stull 습구온도) · 그 밖: 기온 그대로
  function feelsLike(t, windMs, rh) {
    var T = toNum(t); if (T == null) return null;
    if (CFG.feelsLike === false) return T;
    var v = (toNum(windMs) || 0) * 3.6, H = toNum(rh);
    if (T <= 10 && v >= 4.8) { var p = Math.pow(v, 0.16); return 13.12 + 0.6215 * T - 11.37 * p + 0.3965 * p * T; }
    if (T >= 20 && H != null) {
      var tw = T * Math.atan(0.151977 * Math.sqrt(H + 8.313659)) + Math.atan(T + H) - Math.atan(H - 1.676331) + 0.00391838 * Math.pow(H, 1.5) * Math.atan(0.023101 * H) - 4.686035;
      return Math.max(T - 2, -0.2442 + 0.55399 * tw + 0.45535 * T - 0.0022 * tw * tw + 0.00278 * tw * T + 3.0);
    }
    return T;
  }
  /** 체감온도 → 8구간 느낌말('조금 쌀쌀해요' 등, 4칸 낱말이 들어 있어요) */
  function feelWord(feels) { var b = band(feels); return b ? b.feel : ''; }

  // ── 정이만/무니만 그림(img/people 6장) 고르기 ── 옷 계산 결과(plan 또는 JMOutfit 결과) → people.json 의 그림 이름
  //   비(진눈깨비 포함) → rain · 미세먼지 나쁨 + 쌀쌀해요 → dust · 나머지는 4칸 그림(hot·mild·cool·cold). 눈은 비옷이 아니라 4칸 그림이에요.
  function peopleKeyOf(plan) {
    var i = (plan && plan.info) || {}, s = s4OfBand(plan && plan.band);
    if (i.rain && !i.snow) return 'rain';
    if (!s) return null;
    if (i.mask && s.id === 'cool') return 'dust';
    return s.people;
  }

  // ── 실제 기온 온도계(2026-12-05 선생님 결정) ──
  // 화면에 보이는 숫자와 빨간 기둥 높이가 언제나 같아요: 기온 안내가 7°면 기둥도 눈금 7°까지 올라가요.
  // 눈금 범위는 config.js mascotOutfit.thermoMin/thermoMax(없으면 −15° ~ 35°), 범위 밖은 끝에 멈춰요.
  var TH_MIN = isNum(CFG.thermoMin) ? CFG.thermoMin : -15, TH_MAX = isNum(CFG.thermoMax) ? CFG.thermoMax : 35;
  var TH_TOP = 8, TH_BOT = 76;           // 관 안쪽: 눈금 최고(TH_MAX)가 y=8, 최저(TH_MIN)가 y=76 (viewBox 0 0 40 100)
  function thermoLevel(t) { var n = toNum(t); if (n == null) return null; return Math.max(0, Math.min(1, (n - TH_MIN) / (TH_MAX - TH_MIN))); }
  function thermoY(t) { var l = thermoLevel(t); return l == null ? null : TH_BOT - l * (TH_BOT - TH_TOP); }
  /** 온도계 그림 속(svg 안쪽). ticks: 10° 마다 오른쪽 눈금(0°는 길게) */
  function thermoInner(opt) {
    opt = opt || {};
    var ticks = '';
    if (opt.ticks !== false) for (var v = Math.ceil(TH_MIN / 10) * 10; v <= TH_MAX; v += 10) {
      var y = thermoY(v).toFixed(1);
      ticks += '<line x1="28" x2="' + (v === 0 ? 37 : 33) + '" y1="' + y + '" y2="' + y + '" stroke="currentColor" stroke-width="' + (v === 0 ? 3 : 2.2) + '" stroke-linecap="round" opacity="' + (v === 0 ? 0.9 : 0.55) + '"/>';
    }
    return '<rect x="12" y="2" width="16" height="80" rx="8" fill="#FFFFFF" stroke="currentColor" stroke-width="3"/>' +
      '<circle class="th-bulb" cx="20" cy="86" r="12" fill="#E5484D" stroke="currentColor" stroke-width="3"/>' +
      '<rect class="th-col" x="16" y="' + TH_BOT + '" width="8" height="' + (90 - TH_BOT) + '" rx="4" fill="#E5484D"/>' + ticks;
  }
  /** 이미 그린 온도계(svg)의 빨간 기둥을 기온 t 까지 올려요(값이 없으면 기둥을 비우고 공을 회색으로) */
  function setThermo(svg, t) {
    if (!svg) return;
    if (!svg.querySelector('.th-col')) svg.innerHTML = thermoInner();
    var col = svg.querySelector('.th-col'), bulb = svg.querySelector('.th-bulb'), y = thermoY(t);
    var top = y == null ? 90 : y, h = 90 - top;
    col.setAttribute('y', top.toFixed(1)); col.setAttribute('height', h.toFixed(1));
    col.style.y = top.toFixed(1) + 'px'; col.style.height = h.toFixed(1) + 'px';   // CSS transition 으로 천천히 올라가요(크롬·엣지·웨일)
    bulb.setAttribute('fill', y == null ? '#B8C2CC' : '#E5484D');
    svg.setAttribute('data-level', y == null ? '' : thermoLevel(t).toFixed(3));
  }

  // ── 온도계 학습활동 1단계 낱말(js/thermo-activity.js · 상황판 알약이 같이 써요) ──
  // 구간 경계는 위 8구간(config.js mascotOutfit.bands)에서만 와요. 새 숫자를 따로 두지 않아요.
  //  mode '1-na'(기본): 확실한 날만 — 더워요(4칸 '더워요') · 추워요(4칸 '추워요') · 나머지는 「덥지도 춥지도 않아요」
  //  mode '1-ga': 더워요 = 더워요·따뜻해요(17° 이상) · 추워요 = 쌀쌀해요·추워요(16° 이하)
  var BETWEEN = { id: 'between', word: '덥지도 춥지도 않아요', say: '덥지도 춥지도 않아요', color: '#8A97A3', bg: '#EEF1F4', ink: '#4A5A68' };
  function simpleWord(feels, mode) {
    var c = simple4(feels); if (!c) return null;
    if (mode === '1-ga') return (c.id === 'hot' || c.id === 'warm') ? { id: 'hot', word: S4I.hot.word, say: S4I.hot.say, color: S4I.hot.color } : { id: 'cold', word: S4I.cold.word, say: S4I.cold.say, color: S4I.cold.color };
    if (c.id === 'hot') return { id: 'hot', word: S4I.hot.word, say: S4I.hot.say, color: S4I.hot.color };
    if (c.id === 'cold') return { id: 'cold', word: S4I.cold.word, say: S4I.cold.say, color: S4I.cold.color };
    return BETWEEN;
  }


  /** 그림 고르기 카드(2026-12-06): 보기·정답·카드·음성이 모두 오늘 기온의 4칸 낱말 하나(simple4)만 따라요. 정답 낱말은 늘 카드에 들어 있어요.
   *  n=2 쉬움: 추워요·더워요 두 장(오늘이 쌀쌀해요·따뜻해요면 정직하게 세 장) · n=3 보통 · n=4 어려움(네 장 모두). 차례는 추워요 → 더워요.
   *  → { ans:'cold|cool|warm|hot', ids:[...], list:[4칸 정보...], n } (값이 없으면 null) */
  function choices(feels, n) {
    var a = simple4(feels); if (!a) return null;
    var order = ['cold', 'cool', 'warm', 'hot'], extreme = a.id === 'cold' || a.id === 'hot', ids;
    n = n >= 4 ? 4 : n === 3 ? 3 : 2;
    if (n === 4) ids = order.slice();
    else if (n === 3 && extreme) ids = ['cold', a.id === 'cold' ? 'warm' : 'cool', 'hot'];
    else if (n === 2 && extreme) ids = ['cold', 'hot'];
    else ids = ['cold', a.id, 'hot'];
    ids.sort(function (x, y) { return order.indexOf(x) - order.indexOf(y); });
    return { ans: a.id, ids: ids, list: ids.map(function (i) { return S4I[i]; }), n: ids.length };
  }

  /** 어제와 견주기(구간별 표현): 오늘 구간 낱말을 앞에, 방향 화살표 + 작은 줄(덜/더 + 낱말).
   *  오른 때: 추운 쪽(추워요·쌀쌀해요) → 「덜 ‹어제 구간›」 / 따뜻한 쪽 → 「더 ‹오늘 구간›」
   *  내린 때: 따뜻한 쪽 → 「덜 ‹어제 구간›」 / 추운 쪽 → 「더 ‹오늘 구간›」
   *  같은 구간에서 1° 이내(같은 값 포함)면 「어제와 비슷해요」. 구간을 넘나들면 1°여도 방향을 말해요. */
  function relPhrase(dir, zone, yzone) {
    if (dir === 'same') return '어제와 비슷해요';
    var cold = zone.id === 'cold' || zone.id === 'cool';
    var more = (dir === 'up') !== cold; // 오름+따뜻 / 내림+추움 → 더
    return '어제보다 ' + (more ? '더 ' + zone.word : '덜 ' + (yzone || zone).word);
  }
  function relativeWords(t, y) {
    if (typeof t !== 'number' || typeof y !== 'number' || t !== t || y !== y) return null;
    var rt = Math.round(t), ry = Math.round(y), z = simple4(rt), yz = simple4(ry); if (!z || !yz) return null;
    var d = rt - ry, dir = z.id === yz.id && Math.abs(d) <= 1 ? 'same' : d > 0 ? 'up' : d < 0 ? 'down' : 'same';
    var small = relPhrase(dir, z, yz), arrow = dir === 'up' ? '↑' : dir === 'down' ? '↓' : '＝';
    return { dir: dir, zone: z, yzone: yz, big: z.word, arrow: arrow, small: small, say: z.word + '. ' + small + '.' };
  }
  var API = {
    BANDS: BANDS, S4: S4, WORDS: WORDS, relativeWords: relativeWords, relPhrase: relPhrase,
    bandOf: bandOf, band: band, bandInfo: bandInfo, simple4: simple4, s4: s4, s4OfBand: s4OfBand, rangeText: rangeText,
    feelsLike: feelsLike, feelWord: feelWord, peopleKeyOf: peopleKeyOf,
    THERMO: { min: TH_MIN, max: TH_MAX }, thermoLevel: thermoLevel, thermoY: thermoY, thermoInner: thermoInner, setThermo: setThermo,
    BETWEEN: BETWEEN, simpleWord: simpleWord, choices: choices
  };
  root.JMTempBands = API;
  if (typeof module === 'object' && module && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
