/*
 * thermo-activity.js — 「온도계로 하는 학습활동」 (서울정문학교 정문학교 상황판 · 전자칠판 16:9)
 * ------------------------------------------------------------
 *   JMThermoAct.open(container, {
 *     temp:      오늘 기온(°C) — 빨간 기둥이 여기까지 올라가요(화면 알약 숫자와 같은 값),
 *     feels:     체감온도(°C, 없으면 temp) — 낱말(더워요…)은 체감으로 골라요(옷차림과 같은 기준),
 *     yesterday: 어제 같은 시각 기온(없으면 3단계는 2단계로 대신해요),
 *     level:     1~6 (없으면 이 기기에 저장된 값 → config thermoAct.level),
 *     speak, chime, onClose, onDress(temp)   // onDress: 6단계가 끝나면 「옷 입으러 가요」
 *   }) → { close, state, setLevel }
 *
 * 모든 단계: 먼저 지금 기온을 크게(「오늘 8°」 깃발 + 「지금 밖은 8도예요」 음성) → ① 보세요(5초 안팎 시범) → 「이제 해 봐요」 → ② 한 가지만 해 봐요. 위쪽 한 줄이 아이가 할 일이에요.
 * 단계  1 「8° 추워요」를 보고 2개 중 고르기(정답에 테두리 힌트)  2 같은 일, 4개 중 고르기
 *       3 어제·오늘 온도계에 숫자를 붙여 견주기(더워요·추워요·같아요)  4 「8°」 점선까지 빨간 동그라미 올리기(끌기 또는 ▲▼ 1°씩, ±1칸이면 딩동)
 *       5 기둥 끝 보조선으로 눈금 숫자 읽기(10°→5°→1°)  6 보조선 없이 읽고 옷 입으러 가기
 * 틀려도 벌이 없어요: 힌트 → 정답 보여 주기 → 다시. 기록은 localStorage 'jm.level.temp'(이름·개인정보 없음)에만.
 * 단계 올림/내림은 선생님께 「제안」만 보여 줘요(자동으로 바뀌지 않아요). 이름은 모두 .jmth / th- 로 시작해요.
 */
(function (global) {
  'use strict';
  var LSK = 'jm.level.temp';
  var CFG = (global.WEATHER_CONFIG && global.WEATHER_CONFIG.thermoAct) || {};
  // 움직이는 낱말 카드 그림(css/anim-cards.css): 얼굴 그림 안의 클래스만 움직여요. 스타일 시트가 없으면 늦게라도 달아요(그 전에는 정지 그림)
  (function () { var d = global.document; if (d && d.head && !d.querySelector('link[href*="anim-cards.css"]')) { var l = d.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/anim-cards.css' + (global.APP_V ? '?v=' + global.APP_V : ''); l.setAttribute('data-ac', '1'); d.head.appendChild(l); } })();
  var TB = global.JMTempBands || (typeof require === 'function' ? require('./temp-bands.js') : null);
  var V = function (u) { return global.APP_V ? u + '?v=' + global.APP_V : u; };
  var PRAISE = ['잘했어요!', '맞았어요!', '최고예요!', '멋져요!'];
  var SOFT = ['다시 해 봐요', '괜찮아요, 다시!', '한 번 더 봐요'];
  var CONF = ['#FFD45C', '#FF8FA3', '#00B0F0', '#8ED1C0', '#C9B6E4'];
  var LEVELS = [['1', '보기', '👀'], ['2', '고르기', '👆'], ['3', '어제', '↕'], ['4', '올리기', '⬆'], ['5', '숫자', '🔢'], ['6', '옷', '👕']];
  var X_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#404040" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var SAY_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#404040" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  var GEAR_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#5A6A78" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/></svg>';

  // ── 순수 함수(점검용으로 밖에도 내 줘요) ──
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function clampLevel(n) { n = Math.round(+n); return n >= 1 && n <= 6 ? n : 0; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  /** 어제와 견주기: 2° 이상 차이 나면 더워요/추워요, 1° 이하면 같아요 */
  function compare(t, y, tol) {
    if (!isNum(t) || !isNum(y)) return null;
    var r = TB.relativeWords(t, y); return r ? r.dir : null;   // 'up' | 'down' | 'same' — 구간 규칙은 temp-bands 한 곳
  }
  /** 4단계 정답 판정: ▲▼·키·눈금 탭(exact)은 목표와 같을 때만, 끌어 놓기는 ±1° 보정 */
  function setHit(cur, ans, exact) { return exact ? cur === ans : Math.abs(cur - ans) <= 1; }
  /** 눈금 읽기 숫자 카드: 정답 + 간격(step)만큼 떨어진 보기 2개 (눈금 범위 안에서) */
  function readChoices(temp, step, min, max) {
    var r = Math.round(temp), s = Math.max(1, Math.round(step || 10)), lo = isNum(min) ? min : -15, hi = isNum(max) ? max : 35;
    var c = [r], cand = [r - s, r + s, r - 2 * s, r + 2 * s, r - 3 * s, r + 3 * s];
    for (var i = 0; i < cand.length && c.length < 3; i++) if (cand[i] >= lo && cand[i] <= hi && c.indexOf(cand[i]) < 0) c.push(cand[i]);
    for (var k = 1; c.length < 3 && k < 60; k++) { var x = r + k; if (c.indexOf(x) < 0 && x <= hi) c.push(x); else if (c.indexOf(r - k) < 0 && r - k >= lo) c.push(r - k); }
    return shuffle(c);
  }
  /** 이 단계에서 보여 줄 보기 수(1단계 2개 · 그 밖 4개/3개) */
  function levelKind(level, haveYesterday) {
    if (level === 3 && !haveYesterday) return 2;
    return level;
  }
  /** y(눈금 그림 안 세로 위치 0~100, viewBox 기준) → 기온(정수, 눈금 범위 안) */
  function yToTemp(y, TH) {
    var T = TH || (TB && TB.THERMO) || { min: -15, max: 35 }, TOP = 8, BOT = 76;
    var l = (BOT - y) / (BOT - TOP); l = Math.max(0, Math.min(1, l));
    return Math.round(T.min + l * (T.max - T.min));
  }
  /** 눈금 칸 나누기: 기온 r(정수)이 든 10° 칸의 아래 끝. 10의 배수면 그 아래 칸(0°는 −10~0 칸) */
  function zoomLo(r) { r = Math.round(r); return r % 10 === 0 ? r - 10 : Math.floor(r / 10) * 10; }
  /** 4칸 색 띠: 정수 기온마다 낱말을 보고 이어진 구간으로 묶어요 → [{id, from, to}] (칸 가장자리 ±0.5, 눈금 범위 안) */
  function zoneSegs(min, max) {
    var segs = [], cur = null, t, c;
    for (t = min; t <= max; t++) {
      c = TB.simple4(t); if (!c) continue;
      if (cur && cur.id === c.id) cur.hi = t; else { cur = { id: c.id, lo: t, hi: t }; segs.push(cur); }
    }
    return segs.map(function (g) { return { id: g.id, from: Math.max(min, g.lo - 0.5), to: Math.min(max, g.hi + 0.5) }; });
  }
  /** 어제·오늘을 한 눈금자(10칸)에 올릴 수 있으면(차이 8° 이하) 눈금자 아래 끝, 아니면 null */
  function compareLo(a, b) { a = Math.round(a); b = Math.round(b); var mn = Math.min(a, b), span = Math.max(a, b) - mn; return span > 8 ? null : mn - 1 - Math.floor((9 - span) / 2); }
  /** 「오늘 날씨 한눈에」 창들(카드 탭): 그림 + 큰 숫자 + 낱말 한 개. 낱말은 화면의 오늘 기온(반올림) 4칸 하나만 따라요. 값이 없는 창은 만들지 않아요(새 외부 호출 없음).
   *  info = { temp, rain:{status,when,at}|null, pop, dust:{grade,word,face}|null, hi, lo, icon, isNow } — app.js 의 glanceInfo 모양(날씨 자세히 창 자료) */
  var OUTFIT_EMOJI = { hot: '🩳', warm: '👕', cool: '🧥', cold: '🧣' };
  function tourCards(info, sample) {
    info = info || {}; var out = [], t = isNum(info.temp) ? Math.round(info.temp) : null, z = t == null ? null : TB.simple4(t), live = info.isNow !== false;
    var pre = sample ? '연습이에요. 온도는 ' : '지금 밖은 ';
    if (z) out.push({ id: 'now', ico: '🌡', tab: z.word, big: fmt(t), word: z.word, sub: sample ? '연습' : '지금', face: z.id, icon: info.icon || '', c: z.color, bg: z.bg, ink: z.ink, say: pre + sayNum(t) + '예요. ' + z.word + '.' });
    var r = live ? info.rain : null, rw = null;
    if (r && r.status === 'need') rw = r.when === 'now' ? { w: '비가 와요', sub: '' } : { w: '곧 비가 와요', sub: r.at ? (+r.at.slice(0, 2)) + '시쯤' : '' };
    else if (r && r.status === 'none') rw = { w: '비가 안 와요', sub: '앞으로 2시간' };
    else if (live && isNum(info.pop)) rw = { w: info.pop >= 50 ? '비 올 수 있어요' : '비가 안 와요', sub: '' };
    if (rw) { var wet = rw.w !== '비가 안 와요'; out.push({ id: 'rain', ico: '☔', tab: '비', big: wet ? '☔' : '🌂', word: rw.w, sub: rw.sub + (isNum(info.pop) ? (rw.sub ? ' · ' : '') + '확률 ' + Math.round(info.pop) + '%' : ''), c: wet ? '#3A8FD9' : '#8A97A3', bg: wet ? '#E6F1FC' : '#F1F4F7', ink: wet ? '#1E5E9E' : '#4A5A68', say: rw.w + '.' + (rw.sub ? ' ' + rw.sub + '.' : '') }); }
    var d = live ? info.dust : null;
    if (d && d.grade >= 1 && d.word) { var DC = { 1: ['#1F7BD8', '#EAF3FB'], 2: ['#14A048', '#E8F7EC'], 3: ['#E0761F', '#FFF0E0'], 4: ['#E03B3B', '#FDECEC'] }[Math.min(4, d.grade)]; out.push({ id: 'dust', ico: '😷', tab: '미세먼지', big: d.face ? '' : (d.grade >= 3 ? '😷' : '🙂'), img: d.face || '', word: d.word, sub: '미세먼지', c: DC[0], bg: DC[1], ink: DC[0], say: '미세먼지는 ' + d.word + '.' }); }
    if (z) out.push({ id: 'dress', ico: '👕', tab: '옷', big: OUTFIT_EMOJI[z.id] || '👕', word: z.say, sub: z.word, c: z.color, bg: z.bg, ink: z.ink, say: z.word + '. ' + z.say + '.' });
    if (isNum(info.hi) || isNum(info.lo)) {
      var hz = isNum(info.hi) ? TB.simple4(Math.round(info.hi)) : null, lz = isNum(info.lo) ? TB.simple4(Math.round(info.lo)) : null;
      out.push({ id: 'day', ico: '↕', tab: '하루', big: (isNum(info.lo) ? '↓ ' + fmt(Math.round(info.lo)) : '') + (isNum(info.lo) && isNum(info.hi) ? '  ' : '') + (isNum(info.hi) ? '↑ ' + fmt(Math.round(info.hi)) : ''), word: '오늘 하루', sub: (lz ? '아침 ' + lz.word : '') + (lz && hz ? ' → ' : '') + (hz ? '낮 ' + hz.word : ''), c: '#F08A3C', bg: '#FFF4E3', ink: '#B5470A', say: '오늘 하루. ' + (isNum(info.lo) ? '가장 낮은 기온 ' + sayNum(info.lo) + '. ' : '') + (isNum(info.hi) ? '가장 높은 기온 ' + sayNum(info.hi) + '.' : '') });
    }
    return out;
  }
  var COUNTS = ['하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
  /** 기록에서 단계 제안: 최근 days 일 중 pass 일 이상 통과 → 'up' / 이틀 연속 통과율 50% 미만 → 'down' (제안만 해요) */
  function suggest(days, level, opt) {
    opt = opt || {};
    var rate = isNum(opt.passRate) ? opt.passRate : 0.7, N = opt.days || 5, P = opt.pass || 4;
    var keys = Object.keys(days || {}).sort().slice(-N), list = keys.map(function (k) { return days[k]; }).filter(function (d) { return d && d.n > 0; });
    if (list.length >= 2) {
      var a = list[list.length - 1], b = list[list.length - 2];
      if (a.ind / a.n < 0.5 && b.ind / b.n < 0.5 && level > 1) return 'down';
    }
    if (list.length >= N) { var ok = list.filter(function (d) { return d.ind / d.n >= rate; }).length; if (ok >= P && level < 6) return 'up'; }
    return null;
  }

  // ── 저장(이름 없이, 이 기기에만) ──
  function loadRec() { try { var j = JSON.parse(global.localStorage.getItem(LSK) || '{}'); return j && typeof j === 'object' ? j : {}; } catch (e) { return {}; } }
  function saveRec(o) { try { global.localStorage.setItem(LSK, JSON.stringify(o)); } catch (e) {} }
  function savedLevel() { var r = loadRec(), l = clampLevel(r.level); return l || clampLevel(CFG.level) || 2; }
  function addResult(rec, ind) {
    var d = today(), days = rec.days = rec.days || {}, x = days[d] = days[d] || { n: 0, ind: 0 };
    x.n++; if (ind) x.ind++;
    Object.keys(days).sort().slice(0, -14).forEach(function (k) { delete days[k]; });
    return rec;
  }
  function usage(detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'thermo_act', detail: detail } })); } catch (e) {} }

  var AC = null;
  function ownChime() {
    try { AC = AC || new (global.AudioContext || global.webkitAudioContext)(); [[784, 0], [1047, 0.16]].forEach(function (n) { var o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = n[0]; o.type = 'sine'; g.gain.setValueAtTime(0.0001, AC.currentTime + n[1]); g.gain.exponentialRampToValueAtTime(0.25, AC.currentTime + n[1] + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + n[1] + 0.5); o.connect(g); g.connect(AC.destination); o.start(AC.currentTime + n[1]); o.stop(AC.currentTime + n[1] + 0.55); }); } catch (e) {}
  }
  function ownSpeak(text) {
    try { var sy = global.speechSynthesis; if (!sy) return; sy.cancel(); var u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 0.9; setTimeout(function () { sy.speak(u); }, 60); } catch (e) {}
  }


  function fmt(t) { return (t < 0 ? '−' + Math.abs(t) : String(t)) + '°'; }
  function sayNum(t) { var r = Math.round(t); return r < 0 ? '영하 ' + Math.abs(r) + '도' : r + '도'; }
  var BTW = function () { return TB.BETWEEN; };
  var PHOTO_FALLBACK = [
    { id: 'icecream', emoji: '🍦', word: '아이스크림', t: 'hot' }, { id: 'fan', emoji: '🌀', word: '선풍기', t: 'hot' },
    { id: 'snowman', emoji: '⛄', word: '눈사람', t: 'cold' }, { id: 'mitten', emoji: '🧤', word: '장갑', t: 'cold' },
    { id: 'leaf', emoji: '🍂', word: '가을 낙엽', t: 'between' }, { id: 'bike', emoji: '🚲', word: '자전거 타기', t: 'between' }
  ];

  function meta(id) { return id === 'between' ? TB.BETWEEN : (TB.s4(id) || TB.BETWEEN); }
  function bgOf(id) { var m = meta(id); return m.bg || '#EEF1F4'; }
  // 얼굴 그림: 큰 글자·색과 함께 한눈에 (작은 온도계 그림은 쓰지 않아요)
  function faceSvg(id) {
    var P = { hot: ['#FFB199', '#E5484D'], warm: ['#FFD9A8', '#F08A3C'], cool: ['#CDEBFA', '#4FA6DE'], cold: ['#C6D8F5', '#2A5FC4'], between: ['#E3E8ED', '#8A97A3'] }[id] || ['#EEE', '#888'];
    var f = '<circle cx="60" cy="66" r="44" fill="' + P[0] + '" stroke="' + P[1] + '" stroke-width="6"/>', eyes = '<circle cx="44" cy="60" r="5.5" fill="#404040"/><circle cx="76" cy="60" r="5.5" fill="#404040"/>', m = '', x = '', back = '';
    // 움직임(css/anim-cards.css, 느린 CSS 애니메이션만): 얼굴 묶음 tf-head · 덧그림 tf-* — 정지 그림(?fx=lite·움직임 줄이기)에서도 그대로 보기 좋은 모양이에요
    if (id === 'hot') { m = '<path d="M42 80Q60 102 78 80Z" fill="#B43A3F"/>'; x = '<path class="tf-drop" d="M94 38q7 11 0 16q-7-5 0-16z" fill="#5BC0F0"/><path class="tf-drop b" d="M26 40q6 10 0 15q-6-5 0-15z" fill="#5BC0F0"/><g class="tf-sun" stroke="#F6A623" stroke-width="5" stroke-linecap="round"><path d="M100 8v10M112 14l-7 7M88 14l7 7"/></g><circle cx="38" cy="76" r="6" fill="#E5484D" opacity=".35"/><circle cx="82" cy="76" r="6" fill="#E5484D" opacity=".35"/>';
      back = '<g class="tf-fan"><path d="M100 114L100 96" stroke="#B87A3C" stroke-width="5" stroke-linecap="round"/><path d="M83 98A17 17 0 0 1 117 98Z" fill="#FFE08A" stroke="#E0A800" stroke-width="3" stroke-linejoin="round"/><path d="M100 98L91 84M100 98L109 84" stroke="#E0A800" stroke-width="2.5" stroke-linecap="round"/></g>'; }
    else if (id === 'warm') { m = '<path class="tf-smile" d="M42 78Q60 94 78 78" fill="none" stroke="#404040" stroke-width="5" stroke-linecap="round"/>'; x = '<circle class="tf-sun" cx="100" cy="18" r="12" fill="#FFD45C"/>'; }
    else if (id === 'cool') { m = '<path d="M46 82h28" stroke="#404040" stroke-width="5" stroke-linecap="round"/>'; x = '<g class="tf-wind" stroke="#7FD0F0" stroke-width="5" stroke-linecap="round" fill="none"><path d="M2 40q8-6 16 0t16 0"/><path d="M2 56q8-6 16 0t16 0"/></g><path d="M30 106l14 10 16-6 16 6 14-10" fill="#4FA6DE" stroke="#0A6E9C" stroke-width="3" stroke-linejoin="round"/><path d="M60 110v10" stroke="#0A6E9C" stroke-width="3"/>';
      back = '<g class="tf-arms" fill="none" stroke="#EDB98A" stroke-width="10" stroke-linecap="round"><path d="M12 118Q44 98 84 114"/><path d="M108 118Q76 98 36 114"/></g>'; }
    else if (id === 'cold') { m = '<path d="M44 84l8-6 8 6 8-6 8 6" fill="none" stroke="#404040" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'; x = '<g class="tf-snow" stroke="#2A5FC4" stroke-width="5" stroke-linecap="round"><path d="M100 8v26M88 21h24M91 12l18 18M109 12l-18 18"/></g><circle cx="38" cy="76" r="6" fill="#2A5FC4" opacity=".3"/><circle cx="82" cy="76" r="6" fill="#2A5FC4" opacity=".3"/>';
      back = '<g class="tf-puff" fill="#FFFFFF" stroke="#7FA0DC" stroke-width="3"><circle cx="66" cy="96" r="5"/><circle cx="74" cy="100" r="7"/><circle cx="83" cy="98" r="5"/></g>'; }
    else { m = '<path d="M46 80Q60 88 74 80" fill="none" stroke="#404040" stroke-width="5" stroke-linecap="round"/>'; }
    return '<svg class="ac-th ac-th-' + id + '" viewBox="0 0 120 120" aria-hidden="true"><g class="tf-head">' + f + eyes + m + '</g>' + x + back + '</svg>';
  }
  function wordSvg(c) { return faceSvg(c.id); }
  /** 3단계 설명 상자: 큰 줄(오늘 구간 낱말·얼굴·구간색) + 작은 줄(화살표 + 어제와 견준 말) */
  function relBanner(r) {
    var z = r.zone;
    return '<div class="th-banner cmp" style="--c:' + z.color + ';--bg:' + z.bg + '"><div class="th-b-pic">' + faceSvg(z.id) + '</div><div class="th-b-row"><b class="th-b-w big">' + esc(r.big) + '</b><div class="th-b-sub"><span class="th-b-arrow">' + r.arrow + '</span><span class="th-b-w small">' + esc(r.small) + '</span></div></div></div>';
  }
  function arrowSvg(k) {
    var col = k === 'up' ? '#E5484D' : k === 'down' ? '#2A5FC4' : '#8A97A3';
    var p = k === 'up' ? '<path d="M60 18 L100 70 H76 V132 H44 V70 H20 Z" fill="' + col + '"/>' : k === 'down' ? '<path d="M60 142 L100 90 H76 V28 H44 V90 H20 Z" fill="' + col + '"/>' : '<rect x="18" y="52" width="84" height="18" rx="9" fill="' + col + '"/><rect x="18" y="90" width="84" height="18" rx="9" fill="' + col + '"/>';
    return '<svg viewBox="0 0 120 160" aria-hidden="true">' + p + '</svg>';
  }
  var CMP_META = { up: { color: '#E5484D', bg: '#FFE8D6' }, down: { color: '#2A5FC4', bg: '#E4F4FF' }, same: { color: '#8A97A3', bg: '#EEF1F4' } };

  function open(container, options) {
    options = options || {};
    var st = { level: clampLevel(options.level) || savedLevel(), temp: isNum(options.temp) ? options.temp : null, feels: isNum(options.feels) ? options.feels : null,
      yest: isNum(options.yesterday) ? options.yesterday : null, closed: false, timers: [], wrong: 0, solved: false, q: null, moves: 0, step: CFG.readStep || 10, streak: 0, mode: 'main', phase: 'try', seen: {}, nOk: {}, say: '', sc: null, zoom: null };
    st.home = st.level;   // 이 기기에 저장되는 「기본 단계」: 아래 줄 단추로 옮겨 다닌 단계는 저장하지 않아요(선생님 설정으로 바꿀 때만)
    // 한 화면의 숫자와 낱말은 하나의 기준: 화면에 보이는 실제 기온(반올림). 체감은 옷차림 전용(options.feels 는 참고만)
    st.feels = st.temp == null ? null : Math.round(st.temp);
    // 예시(연습용) 기온일 때: 「오늘 5°」「지금 밖은 5도」처럼 진짜인 듯 말하지 않아요(app.js 가 sample 을 넘겨요)
    var SAMPLE = !!options.sample, DAYS = SAMPLE ? '연습 ' : '오늘 ', NOWS = SAMPLE ? '연습이에요. 온도는 ' : '지금 밖은 ';
    var rec = loadRec(), firstMode = (rec.mode === '1-ga' || rec.mode === '1-na') ? rec.mode : (CFG.firstMode === '1-ga' ? '1-ga' : '1-na');
    var TH = TB.THERMO;
    var root = document.createElement('div');
    root.className = 'jmth'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '온도계 활동');
    root.innerHTML =
      '<div class="th-stage">' +
      '<header class="th-head">' +
      '<button type="button" class="th-gear" data-act="gear" aria-label="교사 설정(꾹 누르기)">' + GEAR_SVG + '</button>' +
      '<div class="th-title"><span class="th-qi" aria-hidden="true"></span><span class="th-q" aria-live="polite"></span></div>' +
      '<button type="button" class="th-round pulse" data-act="say" aria-label="다시 듣기">' + SAY_SVG + '</button>' +
      '<button type="button" class="th-round" data-act="close" aria-label="닫기">' + X_SVG + '</button>' +
      '</header>' +
      '<main class="th-main"><section class="th-gauge"></section><section class="th-zoomcol" hidden aria-label="확대 칸"></section><section class="th-act"><div class="th-demo" hidden></div><div class="th-cards"></div><div class="th-ctl" hidden></div><div class="th-info" hidden></div></section></main>' +
      '<footer class="th-foot">' +
      '<button type="button" class="th-nav prev" data-act="lvprev" aria-label="앞 단계"><i aria-hidden="true">◀</i><span><small>앞 단계</small><b></b></span></button>' +
      '<button type="button" class="th-name" data-act="pick" aria-label="단계 고르기"></button><span class="th-grow"></span>' +
      '<button type="button" class="th-big" data-act="next" hidden>다음</button><span class="th-grow"></span>' +
      '<button type="button" class="th-small" data-act="replay">▶ 다시 보기</button>' +
      '<button type="button" class="th-nav next" data-act="lvnext" aria-label="다음 단계"><span><small>다음 단계</small><b></b></span><i aria-hidden="true">▶</i></button></footer>' +
      '<div class="th-praise" hidden></div><div class="th-panel" hidden></div><div class="th-picker" hidden></div>' +
      '</div>';
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    container.appendChild(root);
    var stage = root.querySelector('.th-stage');
    var $ = function (sel) { return root.querySelector(sel); };
    // 창 크기: 가로 화면은 1920×1080 무대를 맞춰 그리고, 세로 화면(폭 700 미만 또는 세로가 훨씬 긴 비율)은 폭 960 · 높이는 화면 비율대로 늘린 세로 무대를 화면 전체에 펼쳐요.
    //   (상황판 무대가 16:9 로 줄어 있어서, 세로 화면에서는 이 창만 무대 밖 위아래까지 넓혀 써요 — 무대 좌표→화면 배율을 직접 재서 맞춰요)
    var PW = 960;
    function fit() {
      var cont = root.parentNode, vw = global.innerWidth || 0, vh = global.innerHeight || 0, S = 1, por = false;
      try { var cr = cont.getBoundingClientRect(); S = cont.offsetWidth ? cr.width / cont.offsetWidth : 1; if (!(S > 0)) S = 1;
        por = vw > 0 && vh > 0 && (vw < 700 || vw / vh < 0.8) && vw < vh;
        if (por) { root.style.left = (-cr.left / S) + 'px'; root.style.top = (-cr.top / S) + 'px'; root.style.width = (vw / S) + 'px'; root.style.height = (vh / S) + 'px'; root.style.right = 'auto'; root.style.bottom = 'auto'; }
        else { root.style.left = root.style.top = root.style.width = root.style.height = root.style.right = root.style.bottom = ''; }
      } catch (e) { por = false; }
      root.classList.toggle('th-portrait', por);
      var w = root.clientWidth, h = root.clientHeight; if (!w || !h) return;
      var lw = por ? PW : 1920, lh = por ? Math.round(PW * h / w) : 1080, s = por ? w / PW : Math.min(w / 1920, h / 1080);
      stage.style.width = lw + 'px'; stage.style.height = lh + 'px';
      root.style.setProperty('--k', (s * S).toFixed(4)); root.style.setProperty('--s', s.toFixed(4));   // --k: 화면 1px 당 무대 몇 칸 · --s: 이 창 안 좌표 배율
      stage.style.transform = por ? 'scale(' + s + ')' : 'translate(' + ((w - 1920 * s) / 2) + 'px,' + ((h - 1080 * s) / 2) + 'px) scale(' + s + ')';
      try { var hd = root.querySelector('.th-head'); if (hd && por) root.style.setProperty('--hb', (hd.offsetTop + hd.offsetHeight + 8) + 'px'); } catch (e) {}
      try { drawLinks(); } catch (e) {}
    }
    var ro = global.ResizeObserver ? new ResizeObserver(fit) : null; if (ro) ro.observe(root); global.addEventListener('resize', fit); global.addEventListener('orientationchange', fit); fit();

    function speak(t) { if (!t) return; if (options.speak) { try { options.speak(t); } catch (e) {} } else ownSpeak(t); }
    function chime() { if (options.chime) { try { options.chime(); } catch (e) {} } else if (!options.speak) ownChime(); }
    function later(fn, ms) { var t = setTimeout(function () { if (!st.closed) fn(); }, ms); st.timers.push(t); return t; }
    function clearTimers() { st.timers.forEach(clearTimeout); st.timers = []; }

    function word() { return TB.simple4(st.feels); }   // 보기·정답·카드·음성 모두 화면에 보이는 오늘 기온의 4칸 낱말 하나(temp-bands simple4)
    function cat4() { return TB.simple4(st.feels); }
    function extreme() { var E = CFG.extreme || {}, f = st.feels; return f != null && ((isNum(E.hot) && f >= E.hot) ? 'hot' : (isNum(E.cold) && f <= E.cold) ? 'cold' : ''); }
    function lv() { return st.level === 3 && st.yest == null ? 2 : st.level; }   // 어제 기온이 없으면 3단계는 2단계로
    function tNow() { return Math.round(st.temp); }

    // ── 온도계(큰 그림) + 깃발(「오늘 8°」) ──
    function gauge(opt) {
      var w = document.createElement('div'); w.className = 'th-wrap' + (opt.cls ? ' ' + opt.cls : '');
      var bot = TB.thermoY(TH.min).toFixed(2);
      var svg = '<svg class="th-svg" viewBox="0 0 40 100" aria-hidden="true">' + TB.thermoInner({ ticks: opt.scale ? false : opt.ticks !== false }) + (opt.minor ? minorTicks() : '') + '</svg>';
      var fl = '';
      if (opt.flag) fl += '<div class="th-flag live ' + (opt.flagSide || 'left') + '" style="top:' + bot + '%">' + esc(opt.flag) + '</div>';
      if (isNum(opt.target)) fl += '<div class="th-ghost" style="top:' + TB.thermoY(opt.target).toFixed(2) + '%"></div><div class="th-flag target on ' + (opt.flagSide || 'left') + '" style="top:' + TB.thermoY(opt.target).toFixed(2) + '%">' + esc(fmt(opt.target)) + '</div>';
      w.innerHTML = svg + (opt.scale ? scaleHtml(opt.scale) : '') + (opt.labels && !opt.scale ? labels() : '') + fl + (opt.cap ? '<div class="th-cap">' + esc(opt.cap) + '</div>' : '') + (opt.grab ? '<div class="th-dir" hidden></div><button type="button" class="th-grab" aria-label="빨간 동그라미 끌기"></button>' : '');
      if (opt.gray) w.classList.add('gray');
      if (opt.scale) w.classList.add('zoned', 'sc-' + opt.scale);
      return w;
    }
    // 칸 눈금: 4칸 색 띠(더워요·따뜻해요·쌀쌀해요·추워요) + 10° 가로줄과 큰 숫자. kind: 'words'(낱말도) · 'color'(색만) · 'num'(숫자만)
    function scaleHtml(kind) {
      var h = '<div class="th-scale sc-' + kind + '" aria-hidden="true">', onId = cat4() ? cat4().id : '';
      if (kind !== 'num') zoneSegs(TH.min, TH.max).forEach(function (g) {
        var m = meta(g.id), y1 = TB.thermoY(g.to), y2 = TB.thermoY(g.from);
        h += '<div class="th-zone' + (g.id === onId ? ' on' : '') + '" data-z="' + g.id + '" style="top:' + y1.toFixed(2) + '%;height:' + (y2 - y1).toFixed(2) + '%;--zc:' + m.color + ';--zb:' + bgOf(g.id) + '">' + (kind === 'words' ? '<span>' + esc(m.word) + '</span>' : '') + '</div>';
      });
      for (var v = Math.ceil(TH.min / 10) * 10; v <= TH.max; v += 10) { var y = TB.thermoY(v).toFixed(2); h += '<i class="th-grid" style="top:' + y + '%"></i><b class="th-num" style="top:' + y + '%">' + esc(fmt(v)) + '</b>'; }
      return h + '</div>';
    }
    // ── 돋보기 창(오른쪽): 기둥 끝 둘레를 1°씩 큼직하게 · 온도계와 점선으로 이어요 ──
    //   o.win → 기둥 끝 ±3°(7칸)가 기둥을 따라 부드럽게 움직여요(1·2·4단계) / 아니면 10° 칸(3·5단계, 어제·오늘 표시 가능)
    //   모든 칸은 구간 색 띠 + 구간 낱말(구간이 바뀌는 칸), 기둥 끝은 굵은 빨간 줄 + 「지금 7°」, 목표는 점선 + 「목표 9°」
    var LENS_TOP = TH.max + 5, LENS_BOT = TH.min - 5;
    function zoomOff() { var z = $('.th-zoomcol'); z.hidden = true; z.innerHTML = ''; z.className = 'th-zoomcol'; $('.th-main').classList.remove('has-zoom'); st.zoom = null; drawLinks(); }
    function zoneOfV(v) { return v < TH.min || v > TH.max ? null : TB.simple4(v); }
    function zoomOn(lo, o) {
      o = o || {}; var z = $('.th-zoomcol'), win = !!o.win, n = win ? 7 : 10, por = root.classList.contains('th-portrait'), rh = win ? (por ? 70 : 84) : (por ? 50 : 58), h = '';
      h = '<div class="th-zhead"><i></i><b></b></div><div class="th-zcells" style="height:' + (n * rh) + 'px;--rh:' + rh + 'px"><div class="th-zstrip">';
      for (var v = LENS_TOP; v >= LENS_BOT; v--) {
        var zn = zoneOfV(v), zb = zoneOfV(v - 1), start = zn && (!zb || zb.id !== zn.id), mk = o.marks && o.marks[v], inR = !!zn;
        var txt = mk || (!inR ? '' : win || o.nums === 'all' || (o.nums === 'edge' && o.fixTop === v) || o.target === v ? fmt(v) : '');
        h += '<button type="button" class="th-zcell' + (inR ? '' : ' out') + (start ? ' zstart' : '') + (o.target === v ? ' target' : '') + (mk ? ' mk ' + (o.marksCls[v] || '') : '') + '" data-v="' + v + '" tabindex="-1" aria-label="' + esc(fmt(v)) + '"' +
          (zn ? ' style="--zc:' + zn.color + ';--zb:' + zn.bg + ';--zi:' + zn.ink + '"' : '') + '><span class="zn">' + esc(txt) + '</span>' + (zn ? '<em class="zw">' + esc(zn.word) + '</em>' : '') + (o.target === v ? '<u class="zpill t">목표 ' + esc(fmt(v)) + '</u>' : '') + '</button>';
      }
      h += '</div>' + (win ? '<div class="th-zend"><u class="zpill"></u></div><div class="th-zgo up" hidden></div><div class="th-zgo dn" hidden></div>' : '') + '</div>';
      z.innerHTML = h; z.className = 'th-zoomcol' + (o.click ? ' click' : '') + (win ? ' win' : ''); z.hidden = false; $('.th-main').classList.add('has-zoom');
      st.zoom = { lo: lo, o: o, win: win, n: n, rh: rh, c: win ? (isNum(o.fill) ? Math.round(o.fill) : Math.round(lo)) : null };
      if (!win && o.nums === 'edge') { var tc = z.querySelector('.th-zcell[data-v="' + (lo + 10) + '"] .zn'); if (tc) tc.textContent = fmt(lo + 10); }
      zoomPlace(true); if (isNum(o.fill)) zoomFill(o.fill, true); later(drawLinks, 40);
    }
    function zoomPlace(instant) {   // 두루마리를 기둥 끝(또는 10° 칸)에 맞춰요
      var zc = st.zoom; if (!zc) return; var strip = $('.th-zstrip'); if (!strip) return;
      var topV = zc.win ? zc.c + 3 : zc.lo + 10;
      if (instant) strip.style.transition = 'none';
      strip.style.transform = 'translateY(' + (-(LENS_TOP - topV) * zc.rh) + 'px)';
      if (instant) { void strip.offsetHeight; strip.style.transition = ''; }
    }
    var lensAC = null;
    function lensTick() {   // 한 칸 움직일 때 짧은 소리·진동(소리가 켜져 있을 때만)
      var on = false; try { on = options.soundOn ? !!options.soundOn() : false; } catch (e) {} if (!on) return;
      try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {}
      try {
        var AC = global.AudioContext || global.webkitAudioContext; if (!AC) return; lensAC = lensAC || new AC(); if (lensAC.state === 'suspended') lensAC.resume();
        var o = lensAC.createOscillator(), g = lensAC.createGain(); o.type = 'sine'; o.frequency.value = 660; g.gain.setValueAtTime(.0001, lensAC.currentTime); g.gain.exponentialRampToValueAtTime(.12, lensAC.currentTime + .01); g.gain.exponentialRampToValueAtTime(.0001, lensAC.currentTime + .09);
        o.connect(g); g.connect(lensAC.destination); o.start(); o.stop(lensAC.currentTime + .1);
      } catch (e) {}
    }
    function zoomFill(t, quiet) {
      var r = Math.round(t), zc = st.zoom;
      root.querySelectorAll('.th-zcell').forEach(function (c) { var v = +c.dataset.v; c.classList.toggle('on', v <= r && v >= TH.min); c.classList.toggle('cur', v === r); });
      if (!zc || !zc.win) return;
      var moved = zc.c !== r; zc.c = r; zoomPlace(false);
      var z = zoneOfV(r), hd = $('.th-zhead'); if (hd && z) { hd.style.setProperty('--zc', z.color); hd.style.setProperty('--zb', z.bg); hd.style.setProperty('--zi', z.ink); hd.querySelector('b').textContent = z.word; }
      var tg = zc.o.target, end = $('.th-zend .zpill'); if (end) end.textContent = isNum(tg) && tg === r ? '지금 ' + fmt(r) + ' · 목표!' : '지금 ' + fmt(r);
      var up = $('.th-zgo.up'), dn = $('.th-zgo.dn');
      if (up && dn) {
        var far = isNum(tg) ? tg - r : 0, nn = Math.abs(far);
        up.hidden = !(far > 3); dn.hidden = !(far < -3); if (far > 3) up.textContent = '⬆ 목표까지 ' + nn + '칸'; if (far < -3) dn.textContent = '⬇ 목표까지 ' + nn + '칸';
      }
      if (moved && !quiet) { lensTick(); drawLinks(); }
    }
    function countUp(lo, n, start, step) {
      for (var i = 1; i <= n; i++) (function (k) { later(function () { zoomFill(lo + k); }, start + k * step); })(i);
    }
    function drawLinks() {
      var main = $('.th-main'); if (!main) return; var svg = main.querySelector('.th-links');
      if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'th-links'); svg.setAttribute('aria-hidden', 'true'); main.appendChild(svg); }
      var zc = $('.th-zoomcol'), w = gaugeEl(0), cells = zc && zc.querySelector('.th-zcells');
      if (!st.zoom || !w || !cells || zc.hidden || st.zoom.o.marks) { svg.innerHTML = ''; return; }   // 어제·오늘 비교(3단계)는 온도계 두 개라 점선 깔때기는 그리지 않아요
      var mr = main.getBoundingClientRect(), sc = (stage.getBoundingClientRect().width / stage.offsetWidth) || 1, wr = w.getBoundingClientRect(), cr = cells.getBoundingClientRect();
      if (!mr.width || !wr.height) return;
      var X = function (x) { return (x - mr.left) / sc; }, Y = function (y) { return (y - mr.top) / sc; };
      var Z = st.zoom, rLo = Z.win ? Z.c - 3 : Z.lo, rHi = Z.win ? Z.c + 3 : Z.lo + 10;
      var yT = Y(wr.top + wr.height * TB.thermoY(Math.min(TH.max, rHi)) / 100), yB = Y(wr.top + wr.height * TB.thermoY(Math.max(TH.min, rLo)) / 100);
      var scEl = w.querySelector('.th-scale'), sr = scEl ? scEl.getBoundingClientRect() : null, x0 = sr ? X(sr.left) - 10 : X(wr.left) + 196, x1 = sr ? X(sr.right) + 12 : X(wr.left) + 578, zl = X(cr.left), zT = Y(cr.top), zB = Y(cr.bottom);
      svg.setAttribute('viewBox', '0 0 ' + (mr.width / sc).toFixed(1) + ' ' + (mr.height / sc).toFixed(1));
      var cy = Z.win ? Y(wr.top + wr.height * TB.thermoY(Z.c) / 100) : null, zc2 = (zT + zB) / 2;
      svg.innerHTML = '<polygon points="' + x1 + ',' + yT + ' ' + zl + ',' + zT + ' ' + zl + ',' + zB + ' ' + x1 + ',' + yB + '" fill="#FF9500" fill-opacity=".13"/>' +
        '<rect x="' + x0 + '" y="' + yT + '" width="' + (x1 - x0) + '" height="' + Math.max(2, yB - yT) + '" rx="10" fill="none" stroke="#FF9500" stroke-width="6" stroke-dasharray="14 10"/>' +
        '<line x1="' + x1 + '" y1="' + yT + '" x2="' + zl + '" y2="' + zT + '" stroke="#FF9500" stroke-width="5" stroke-dasharray="14 10"/>' +
        '<line x1="' + x1 + '" y1="' + yB + '" x2="' + zl + '" y2="' + zB + '" stroke="#FF9500" stroke-width="5" stroke-dasharray="14 10"/>' +
        (Z.win ? '<line x1="' + x1 + '" y1="' + cy + '" x2="' + zl + '" y2="' + zc2 + '" stroke="#E5484D" stroke-width="6" stroke-dasharray="4 12" stroke-linecap="round"/>' : '');
    }
    function minorTicks() {
      var h = '';
      for (var v = TH.min; v <= TH.max; v++) { if (v % 10 === 0) continue; var y = TB.thermoY(v).toFixed(1); h += '<line x1="28" x2="' + (v % 5 === 0 ? 32 : 30.5) + '" y1="' + y + '" y2="' + y + '" stroke="currentColor" stroke-width="' + (v % 5 === 0 ? 1.6 : 1) + '" opacity=".55"/>'; }
      return h;
    }
    function labels() {
      var h = '<div class="th-labels" aria-hidden="true">';
      for (var v = Math.ceil(TH.min / 10) * 10; v <= TH.max; v += 10) h += '<span style="top:' + TB.thermoY(v).toFixed(2) + '%">' + fmt(v) + '</span>';
      return h + '</div>';
    }
    function setCol(w, t) { var svg = w.querySelector('.th-svg'); TB.setThermo(svg, t); }
    function rise(w, t, delay) {   // 처음엔 비어 있다가 천천히 올라가요(깃발도 기둥 끝을 따라가요)
      setCol(w, null);
      later(function () { setCol(w, t); w.querySelectorAll('.th-flag.live').forEach(function (f) { f.style.top = TB.thermoY(t).toFixed(2) + '%'; f.classList.add('on'); }); }, delay || 150);
    }
    function gaugeEl(i) { return root.querySelectorAll('.th-wrap')[i || 0]; }

    // ── 화면 틀(머리 글·단계 단추·시범) ──
    function nextBtn(label, glow) { var b = $('.th-big'); b.textContent = label; b.hidden = false; b.classList.toggle('glow', !!glow); }
    function hideNext() { var b = $('.th-big'); b.hidden = true; b.dataset.go = ''; b.dataset.dress = ''; }
    // 학생 화면 아래에는 지금 하는 활동 이름만 보여요(단계 바꾸기·그림 놀이는 톱니 꾹 누르기 → 선생님 설정)
    function availLv() { var a = [1, 2]; if (st.yest != null) a.push(3); a.push(4, 5, 6); return a; }   // 어제 기온이 없으면 3단계는 건너뛰어요
    function neighbor(dir) { var a = availLv(), j = a.indexOf(lv()) + dir; return j >= 0 && j < a.length ? a[j] : 0; }
    function renderLevels() {
      var l = st.mode === 'photos' ? ['', '그림 놀이', '🖼'] : LEVELS[lv() - 1];
      if (st.mode === 'tour') l = ['', '한눈에', '🗺'];
      $('.th-name').innerHTML = '<span class="th-lvi" aria-hidden="true">' + l[2] + '</span><span class="th-nm"><small>문제 고르기</small><b>' + l[1] + '</b></span><em aria-hidden="true">▾</em>';
      if (st.mode === 'tour') { var ti = TOUR.i, tn = TOUR.cards.length, tp = $('.th-nav.prev'), tx = $('.th-nav.next');
        tp.disabled = ti <= 0; tp.classList.toggle('off', ti <= 0); tp.dataset.dress = ''; tp.querySelector('small').textContent = '앞 창'; tp.querySelector('b').textContent = ti > 0 ? TOUR.cards[ti - 1].ico + ' ' + TOUR.cards[ti - 1].tab : '';
        tx.disabled = ti >= tn - 1; tx.classList.toggle('off', ti >= tn - 1); tx.dataset.dress = ''; tx.querySelector('small').textContent = '다음 창'; tx.querySelector('b').textContent = ti < tn - 1 ? TOUR.cards[ti + 1].ico + ' ' + TOUR.cards[ti + 1].tab : ''; return; }
      var pv = neighbor(-1), nx = neighbor(1), pb = $('.th-nav.prev'), nb = $('.th-nav.next');
      pb.querySelector('small').textContent = '앞 단계'; pb.disabled = !pv; pb.classList.toggle('off', !pv); pb.querySelector('b').textContent = pv ? LEVELS[pv - 1][2] + ' ' + LEVELS[pv - 1][1] : '';
      var dress = !nx && !!options.onDress;
      nb.disabled = !nx && !dress; nb.classList.toggle('off', !nx && !dress); nb.dataset.dress = dress ? '1' : '';
      nb.querySelector('small').textContent = dress ? '끝났어요' : '다음 단계'; nb.querySelector('b').textContent = nx ? LEVELS[nx - 1][2] + ' ' + LEVELS[nx - 1][1] : dress ? '👕 옷 입으러' : '';
    }
    function goTo(n) {   // 손으로 옮긴 단계는 저장하지 않아요(기본 단계는 선생님 설정에서만). 옮기면 그 단계의 시범부터 시작
      n = clampLevel(n); if (!n) return; if (n === 3 && st.yest == null) n = 2;
      st.level = n; st.seen[n] = 0; $('.th-picker').hidden = true; usage('nav-L' + n); restart();
    }
    function openPicker() {
      var cur = lv(), avail = availLv();
      $('.th-picker').innerHTML = '<div class="th-pbox"><button type="button" class="th-round th-px" data-act="pickclose" aria-label="닫기">' + X_SVG + '</button><h3>어떤 문제를 할까요?</h3><div class="th-pgrid">' +
        LEVELS.map(function (l, i) { var n = i + 1, off = avail.indexOf(n) < 0; return '<button type="button" class="th-pc' + (n === cur ? ' on' : '') + (off ? ' off' : '') + '" data-act="gopick" data-v="' + n + '"' + (off ? ' disabled' : '') + '><span class="th-lvi" aria-hidden="true">' + l[2] + '</span><b>' + l[1] + '</b><small>' + n + '번' + (off ? ' · 어제 기온 없음' : n === cur && st.mode !== 'tour' ? ' · 지금' : '') + '</small></button>'; }).join('') +
        '<button type="button" class="th-pc tour' + (st.mode === 'tour' ? ' on' : '') + '" data-act="tour"><span class="th-lvi" aria-hidden="true">🗺</span><b>오늘 날씨 한눈에</b><small>여러 창으로 보기</small></button></div><button type="button" class="th-small" data-act="pickclose">닫기</button></div>';
      $('.th-picker').hidden = false; speak('어떤 문제를 할까요?');
    }
    function info(html) { var i = $('.th-info'); i.innerHTML = html || ''; i.hidden = !html; }
    function setHead(t, icon, say) { $('.th-q').textContent = t; $('.th-qi').textContent = icon || ''; st.say = say || t; }
    function setQ(t) { setHead(t, '', t); }
    function demoBox(html) { var d = $('.th-demo'); d.innerHTML = html || ''; d.hidden = !html; }
    function cardsShow(on) { $('.th-cards').classList.toggle('gone', !on); }
    function demoHeader() { setHead(NOWS + sayNum(st.temp) + '예요', '👀', ''); }   // 항상 지금 기온을 먼저
    function demoReady(ms) { later(function () { nextBtn('이제 해 봐요 ▶', true); $('.th-big').dataset.go = '1'; }, ms || 2800); }
    function toTry() { if (st.phase !== 'demo') return; clearTimers(); st.phase = 'try'; hideNext(); demoBox(''); cardsShow(true); if (st.sc && st.sc.tryIn) st.sc.tryIn(); }

    function restart() {
      clearTimers(); hidePraise(); $('.th-panel').hidden = true; $('.th-picker').hidden = true; zoomOff(); leaveTour(); st.mode = 'main'; st.phase = 'try'; st.wrong = 0; st.solved = false; st.moves = 0; hideNext(); info(''); demoBox(''); cardsShow(true);
      $('.th-ctl').hidden = true; $('.th-ctl').innerHTML = ''; st.sc = null;
      $('.th-foot').classList.remove('hide-lv'); root.setAttribute('data-level', st.level);
      renderLevels();
      var g = $('.th-gauge'); g.innerHTML = ''; g.classList.remove('zoned');
      var cards = $('.th-cards'); cards.innerHTML = ''; cards.className = 'th-cards';
      if (st.temp == null || st.feels == null) { setQ('온도를 아직 몰라요'); info('<span class="th-chip">인터넷이 연결되면 다시 눌러 봐요</span>'); usage('no-temp'); return; }
      var ex = extreme();
      if (ex) { showExtreme(ex); return; }
      usage('open-L' + st.level);
      if (lv() === 3 && st.yest != null && global.JMThermoDiff) {   // 「어제」 단계: 새 활동(js/thermo-diff.js)이 있으면 맡겨요(없으면 아래 기존 동작)
        global.JMThermoDiff.open(root, { today: tNow(), yesterday: Math.round(st.yest), speak: speak, chime: chime, soundOn: options.soundOn, onClose: function () { close(); }, onPrev: function () { goTo(2); }, onNext: function () { goTo(4); } });
        return;
      }
      var L = lv(), sc = (L === 1 || L === 2) ? qWord(L) : L === 3 ? qCompare() : L === 4 ? qSet() : qRead(L);
      st.sc = sc; g.classList.toggle('zoned', !!g.querySelector('.th-wrap.zoned'));
      st.noYest = st.level === 3 && st.yest == null;
      if (sc.demo && !st.seen[L]) { st.seen[L] = 1; st.phase = 'demo'; if (sc.hideCards) cardsShow(false); demoHeader(); sc.demo(); demoReady(sc.ready); }
      else { sc.tryIn(); }
      if (st.noYest) { info('<span class="th-chip">어제 기온이 없어서 고르기를 해요</span>'); later(function () { speak('어제 기온이 없어서 고르기를 해요.'); }, st.phase === 'demo' ? 5200 : 2200); }
    }

    function showExtreme(ex) {
      setQ(ex === 'hot' ? '오늘은 아주 더워요' : '오늘은 아주 추워요');
      var g = $('.th-gauge'); var w = gauge({ labels: false, ticks: false, flag: DAYS + fmt(tNow()) }); g.appendChild(w); rise(w, st.temp, 150);
      $('.th-cards').innerHTML = '<div class="th-alert ' + ex + '"><div class="th-alert-pic" aria-hidden="true">' + (ex === 'hot' ? '🥵' : '🥶') + '</div><b>' + (ex === 'hot' ? '밖에 오래 있지 않아요 · 물을 마셔요' : '밖에 오래 있지 않아요 · 따뜻하게 입어요') + '</b><span>선생님과 함께 해요</span></div>';
      speak(NOWS + sayNum(st.temp) + '예요. ' + (ex === 'hot' ? '오늘은 아주 더워요.' : '오늘은 아주 추워요.') + ' 선생님과 함께 해요.');
      usage('extreme-' + ex);
    }

    function card(id, pic, w, say, m) { m = m || {}; return '<button type="button" class="th-card" data-k="' + esc(id) + '" aria-label="' + esc(say) + '" style="--c:' + (m.color || '#F4C6C8') + ';--bg:' + (m.bg || '#FFF') + '"><span class="th-pic">' + pic + '</span><span class="th-w">' + esc(w) + '</span></button>'; }
    function wordCard(c) { var m = meta(c.id); return card(c.id, wordSvg(c), c.word, c.say, { color: m.color, bg: bgOf(c.id) }); }

    // 1·2단계 — ① 보세요: 기둥이 올라가고 「8° 추워요」 크게 ② 맞는 그림 누르기(1단계는 정답에 테두리 힌트)
    function qWord(L) {
      var A = word(), g = $('.th-gauge'), w = gauge({ scale: 'words', flag: DAYS + fmt(tNow()) }); g.appendChild(w); w.classList.add('hl');
      var CH = TB.choices(st.feels, L === 1 ? 2 : 4), list = CH.list;   // 쉬움 2장(오늘이 중간 칸이면 3장) · 어려움 4장 — 정답 낱말은 늘 카드에 있어요
      var ans = A;
      st.q = { kind: 'word', ans: ans.id, L: L };
      var box = $('.th-cards'); box.className = 'th-cards n' + list.length;
      box.innerHTML = list.map(wordCard).join('');
      var m = meta(ans.id);
      return {
        hideCards: true,
        demo: function () {
          rise(w, st.temp, 250);
          zoomOn(0, { win: true, nums: 'all', fill: TH.min }); later(function () { zoomFill(tNow()); }, 400);
          later(function () {
            demoBox('<div class="th-banner' + (ans.word.length > 6 ? ' long' : '') + '" style="--c:' + m.color + ';--bg:' + bgOf(ans.id) + '"><div class="th-b-pic">' + faceSvg(ans.id) + '</div><div class="th-b-row"><b class="th-b-num">' + esc(fmt(tNow())) + '</b><span class="th-b-w">' + esc(ans.word) + '</span></div></div>');
          }, 1500);
          speak(NOWS + sayNum(st.temp) + '예요. ' + sayNum(st.temp) + '는 ' + ans.word + '.');
        },
        tryIn: function () {
          if (!gaugeEl(0).querySelector('.th-flag.on')) rise(w, st.temp, 200); else setCol(w, st.temp);
          if (L === 2) { w.classList.remove('hl'); w.classList.add('nowords'); zoomOff(); }
          setHead('맞는 그림을 눌러요', '👆', '맞는 그림을 눌러요. ' + NOWS + sayNum(st.temp) + '예요.');
          if (L === 1 && (st.nOk[1] || 0) < 2) { var c = $('.th-card[data-k="' + ans.id + '"]'); if (c) c.classList.add('hint'); }
          later(function () { speak('맞는 그림을 눌러요.'); }, 300);
        }
      };
    }

    // 3단계 — 어제·오늘 온도계에 숫자를 붙이고 「오늘이 더 낮아요 → 추워요」를 화살표로
    function qCompare() {
      var g = $('.th-gauge'), pair = document.createElement('div'); pair.className = 'th-pair';
      var wy = gauge({ cap: '어제', cls: 'small gray', ticks: true, flag: fmt(Math.round(st.yest)), flagSide: 'right' }), wt = gauge({ cap: '오늘', cls: 'small', ticks: true, flag: fmt(tNow()), flagSide: 'right' });
      pair.appendChild(wy); pair.appendChild(wt); g.appendChild(pair);
      var rel = TB.relativeWords(st.temp, st.yest), ans = rel.dir, ty = TB.thermoY(st.yest), tt = TB.thermoY(st.temp);
      var line = document.createElement('div'); line.className = 'th-cmpline'; line.style.top = ty.toFixed(2) + '%'; pair.appendChild(line);
      var arr = document.createElement('div'); arr.className = 'th-dif ' + ans; arr.hidden = true;
      arr.style.top = Math.min(ty, tt).toFixed(2) + '%'; arr.style.height = Math.abs(ty - tt).toFixed(2) + '%'; if (Math.abs(ty - tt) < 3) arr.classList.add('tiny'); pair.appendChild(arr);
      st.q = { kind: 'cmp', ans: ans, L: 3 };
      var clo = compareLo(st.temp, st.yest);
      if (clo != null) {
        var ry = Math.round(st.yest), rt = tNow(), marks = {}, mc = {};
        if (ry === rt) { marks[rt] = '어제·오늘 ' + fmt(rt); mc[rt] = 'mk-b'; } else { marks[ry] = '어제 ' + fmt(ry); mc[ry] = 'mk-y'; marks[rt] = '오늘 ' + fmt(rt); mc[rt] = 'mk-t'; }
        zoomOn(clo, { nums: 'all', marks: marks, marksCls: mc });
      }
      var zn = rel.zone, items = ['up', 'down', 'same'].map(function (d) { var ph = TB.relPhrase(d, zn, d === ans ? rel.yzone : zn); return [d, ph.replace('어제보다 ', ''), ph]; });
      var box = $('.th-cards'); box.className = 'th-cards n3';
      box.innerHTML = items.map(function (c) { return card(c[0], arrowSvg(c[0]), c[1], c[2], CMP_META[c[0]]); }).join('');
      st.rel = rel;
      return {
        hideCards: true,
        demo: function () {
          rise(wy, st.yest, 150); rise(wt, st.temp, 450);
          later(function () { arr.hidden = false; }, 1800);
          later(function () { demoBox(relBanner(rel)); }, 2300);
          speak('어제는 ' + sayNum(st.yest) + ', 오늘은 ' + sayNum(st.temp) + '예요. ' + rel.say);
        },
        ready: 4200,
        tryIn: function () {
          setCol(wy, st.yest); setCol(wt, st.temp); [wy, wt].forEach(function (x) { x.querySelectorAll('.th-flag.live').forEach(function (f) { f.style.top = TB.thermoY(x === wy ? st.yest : st.temp).toFixed(2) + '%'; f.classList.add('on'); }); });
          setHead('어제보다 어때요? 눌러요', '👆', '어제보다 어때요? 맞는 그림을 눌러요.');
          later(function () { speak('어제보다 어때요? 맞는 그림을 눌러요.'); }, 300);
        }
      };
    }

    // 4단계 — 「8°」 점선 표시까지 빨간 동그라미를 올려요(끌기 또는 ▲▼ 1°씩)
    function qSet() {
      var g = $('.th-gauge'), ans = tNow(), w = gauge({ scale: 'words', minor: true, grab: true, target: ans, flagSide: 'right' }); g.appendChild(w);
      st.start = Math.abs(ans) < 4 ? (ans > 0 ? -10 : 10) : 0;
      st.cur = st.start; setGrab(w, st.cur);
      st.q = { kind: 'set', ans: ans, L: 4 };
      zoomOn(zoomLo(ans), { win: true, nums: 'all', target: ans, click: true, fill: st.cur });
      $('.th-cards').innerHTML = '<div class="th-target"><small>점선까지 올려요</small><b>' + esc(fmt(ans)) + '</b><div class="th-now">지금 <i>' + esc(fmt(st.cur)) + '</i></div></div>';
      setGrab(w, st.cur);
      return {
        demo: function () {
          st.q.demo = true; $('.th-ctl').hidden = true;
          later(function () { speak(NOWS + sayNum(ans) + '예요. 빨간 동그라미를 ' + sayNum(ans) + ' 점선까지 올려요.'); }, 200);
          var dir = ans > st.cur ? 1 : -1, n = Math.abs(ans - st.cur), ms = Math.max(25, Math.min(90, 2000 / Math.max(1, n)));
          for (var i = 1; i <= n; i++) (function (k) { later(function () { setGrab(w, st.start + dir * k); }, 600 + k * ms); })(i);
          later(function () { chime(); w.classList.add('spark'); }, 700 + n * ms);
          later(function () { w.classList.remove('spark'); setGrab(w, st.start); }, 700 + n * ms + 1400);
        },
        ready: 2600,
        tryIn: function () {
          st.q.demo = false; st.cur = st.start; setGrab(w, st.cur);
          setHead('빨간 동그라미를 점선까지 올려요', '👆', '빨간 동그라미를 ' + sayNum(ans) + ' 점선까지 올려요.');
          var ctl = $('.th-ctl'); ctl.hidden = false;
          ctl.innerHTML = '<button type="button" class="th-step" data-act="up" aria-label="올려요">▲</button><button type="button" class="th-step" data-act="down" aria-label="내려요">▼</button>';
          later(function () { speak('빨간 동그라미를 ' + sayNum(ans) + ' 점선까지 올려요.'); }, 300);
        }
      };
    }
    function setGrab(w, t) {
      st.cur = Math.max(TH.min, Math.min(TH.max, Math.round(t)));
      setCol(w, st.cur);
      var gr = w.querySelector('.th-grab'); if (gr) gr.style.top = TB.thermoY(st.cur).toFixed(2) + '%';
      var nv = $('.th-now i'); if (nv) nv.textContent = fmt(st.cur);
      if (st.zoom && isNum(st.zoom.o.fill)) zoomFill(st.cur);
      var d = w.querySelector('.th-dir'); if (d && st.q) { var diff = st.q.ans - st.cur; d.hidden = Math.abs(diff) <= 1; d.textContent = diff > 0 ? '⬆' : '⬇'; d.classList.toggle('dn', diff < 0); d.style.top = TB.thermoY(st.cur).toFixed(2) + '%'; }
    }
    function checkSet(exact) {
      var q = st.q; if (!q || q.kind !== 'set' || st.solved || q.demo) return;
      st.moves++;
      // ▲▼·키·눈금 탭은 정확히 목표일 때만 정답(8을 건너뛰지 않게). ±1 보정은 끌어서 놓을 때만.
      if (setHit(st.cur, q.ans, exact)) { setGrab(gaugeEl(0), q.ans); gaugeEl(0).classList.add('spark'); win(q, 'set'); }
      else if (st.moves === 6 || st.moves === 12) showGhost();
    }
    function showGhost() {
      var w = gaugeEl(0), gh = w && w.querySelector('.th-ghost'); if (!gh) return;
      gh.classList.add('pulse'); st.wrong = Math.max(st.wrong, 2);
      speak('점선까지 올려요.');
    }

    // 5·6단계 — 기둥 끝에서 옆으로 선을 그어 눈금 숫자를 읽고 숫자 카드를 눌러요(보조선은 처음 두 번만 또렷하게)
    function qRead(L) {
      var g = $('.th-gauge'), w = gauge({ scale: 'words', minor: true, flag: DAYS + fmt(tNow()) }); g.appendChild(w);
      var guide = document.createElement('div'); guide.className = 'th-guide'; guide.style.top = TB.thermoY(st.temp).toFixed(2) + '%'; w.appendChild(guide);
      var endn = document.createElement('div'); endn.className = 'th-endnum'; endn.style.top = TB.thermoY(st.temp).toFixed(2) + '%'; endn.textContent = fmt(tNow()); w.appendChild(endn);
      var ch = readChoices(st.temp, st.step, TH.min, TH.max), r = tNow(), lo = zoomLo(r), nCells = Math.max(0, Math.min(10, r - lo));
      st.q = { kind: 'read', ans: String(r), L: L };
      var box = $('.th-cards'); box.className = 'th-cards n3 num';
      box.innerHTML = ch.map(function (n) { return '<button type="button" class="th-card num" data-k="' + n + '" aria-label="' + n + '도"><span class="th-w">' + esc(fmt(n)) + '</span></button>'; }).join('');
      return {
        hideCards: true,
        demo: function () {
          w.classList.remove('hide-flag'); rise(w, st.temp, 250);
          var tEnd = 2500;
          if (L === 5) {   // 기둥 끝이 든 10° 칸을 크게 펼치고 한 칸씩 세어요: 「0에서 하나, 둘 … 여덟 → 8°」
            zoomOn(lo, { nums: 'all' }); $('.th-zoomcol').classList.add('pre');
            later(function () { guide.classList.add('on'); }, 1700);
            later(function () { $('.th-zoomcol').classList.remove('pre'); drawLinks(); }, 2100);
            countUp(lo, nCells, 2500, 420); tEnd = 2500 + (nCells + 1) * 420;
            speak(NOWS + sayNum(st.temp) + '예요. 기둥 끝이 있는 칸을 크게 봐요. ' + sayNum(lo) + '에서 한 칸씩 세어요. ' + COUNTS.slice(0, nCells).join(', ') + '. 눈금 숫자는 ' + sayNum(st.temp) + '이에요.');
          } else {
            later(function () { guide.classList.add('on'); }, 1700);
            speak(NOWS + sayNum(st.temp) + '예요. 기둥 끝에서 옆으로 선을 그어요. 눈금 숫자는 ' + sayNum(st.temp) + '이에요.');
          }
          later(function () { endn.classList.add('on'); demoBox('<div class="th-banner read"><span class="th-b-w">기둥 끝 눈금</span><b class="th-b-num">' + esc(fmt(tNow())) + '</b></div>'); }, tEnd);
        },
        ready: L === 5 ? 2500 + (nCells + 1) * 420 + 1700 : 3600,
        tryIn: function () {
          setCol(w, st.temp); endn.classList.remove('on'); w.querySelectorAll('.th-flag').forEach(function (f) { f.classList.remove('on'); });   // 이제 숫자는 스스로 읽어요
          var tier = Math.min(2, Math.floor((st.nOk[5] || 0) / 2));   // 5단계: 도움 점점 줄이기 — 보조선+칸 숫자 → 칸만(끝 숫자) → 숫자 없는 칸
          if (L === 5) { zoomOn(lo, { nums: ['all', 'edge', 'none'][tier], fill: st.temp }); drawLinks(); } else zoomOff();
          guide.classList.add('on'); guide.classList.toggle('faint', L === 5 && tier === 1); if (L === 6 || (L === 5 && tier === 2)) guide.classList.remove('on');
          setHead('기둥 끝의 숫자를 눌러요', '👆', '기둥 끝의 숫자를 눌러요.');
          later(function () { speak('기둥 끝 눈금의 숫자를 눌러요.'); }, 300);
        }
      };
    }

    // ── 고르기/맞히기 ──
    function pick(id, btn) {
      var q = st.q; if (!q || st.solved || st.closed || st.phase !== 'try') return;
      if (String(id) === String(q.ans)) { btn.classList.add('right'); root.querySelectorAll('.th-card').forEach(function (c) { if (c !== btn) c.classList.add('off'); c.classList.remove('hint'); }); win(q, q.kind, btn); }
      else {
        if (btn.classList.contains('shake')) return;
        st.wrong++; btn.classList.add('shake'); setTimeout(function () { btn.classList.remove('shake'); }, 600);
        showPraise(rnd(SOFT), '', true); usage('wrong-L' + q.L);
        help(q);
      }
    }
    // 도움 단계: ① 한 번 틀림 = 기둥 반짝 ② 두 번 = 정답 그림에 테두리(모델링). 점수는 깎이지 않아요
    function help(q) {
      var w = gaugeEl(0);
      if (st.wrong === 1) { if (w) { w.classList.add('look', 'hl'); w.classList.remove('nowords'); } speak('다시 해 봐요. 기둥을 잘 봐요.'); }
      else {
        var c = $('.th-card[data-k="' + q.ans + '"]'); if (c) c.classList.add('hint');
        speak('이 그림이에요.');
      }
    }
    function sayWin(q) {
      if (q.kind === 'word') { var A = word(); return sayNum(st.temp) + '는 ' + A.word + '.'; }
      if (q.kind === 'cmp') return st.rel ? st.rel.say : '';
      return '오늘은 ' + sayNum(q.ans) + '예요.';
    }
    function win(q, kind) {
      st.solved = true; var ind = st.wrong === 0;
      rec = addResult(loadRec(), ind); rec.level = st.home; rec.mode = firstMode; saveRec(rec);
      if (ind) st.nOk[q.L] = (st.nOk[q.L] || 0) + 1;
      usage((ind ? 'right-L' : 'assist-L') + q.L);
      chime(); showPraise(rnd(PRAISE), '');
      speak(rnd(PRAISE) + ' ' + sayWin(q));
      var w = gaugeEl(0); if (w) { w.classList.remove('look'); }
      var shown = q.kind === 'word' ? word().word : q.kind === 'cmp' && st.rel ? st.rel.big + ' ' + st.rel.arrow + ' ' + st.rel.small : '';
      info('<span class="th-chip">' + DAYS + '<b>' + esc(fmt(tNow())) + '</b>' + (shown ? ' · ' + esc(shown) : '') + '</span>');
      if (q.kind === 'read') { st.streak = ind ? st.streak + 1 : 0; if (ind && st.streak >= 2 && st.step > 1) { st.step = st.step > 5 ? 5 : 1; st.streak = 0; } var gd = $('.th-guide'); if (gd) { gd.classList.add('on'); gd.classList.remove('faint'); } }
      later(function () {
        if (q.L === 6 && options.onDress) nextBtn('옷 입으러 가요 ▶', true); else nextBtn('한 번 더 하기', true);
        $('.th-big').dataset.dress = q.L === 6 && options.onDress ? '1' : '';
      }, 900);
    }

    // ── 칭찬 ──
    function hidePraise() { var p = $('.th-praise'); p.hidden = true; p.innerHTML = ''; }
    function showPraise(text, sub, soft) {
      var p = $('.th-praise'); p.innerHTML = ''; p.hidden = false;
      if (!soft) for (var i = 0; i < 46; i++) { var c = document.createElement('i'); c.style.left = (Math.random() * 100) + '%'; c.style.background = CONF[i % CONF.length]; c.style.animationDelay = (Math.random() * 0.5) + 's'; c.style.animationDuration = (1.6 + Math.random() * 1.2) + 's'; p.appendChild(c); }
      var b = document.createElement('div'); b.className = 'th-bubble' + (soft ? ' soft' : ''); b.innerHTML = esc(text);
      p.appendChild(b); later(hidePraise, soft ? 1300 : 2600);
    }

    // ── 사진 나누기(놀이): 사진(지금은 이모지)을 보고 더워요·덥지도 춥지도 않아요·추워요 칸에 ──
    var photos = null;
    function loadPhotos(cb) {
      if (photos) return cb(photos);
      var done = function (a) { photos = a && a.length ? a : PHOTO_FALLBACK; cb(photos); };
      try { (global.JMTimeout ? global.JMTimeout(fetch(V('data/thermo_photos.json')), 10000) : fetch(V('data/thermo_photos.json'))).then(function (r) { return r.json(); }).then(function (j) { done(j && j.items); }, function () { done(null); }); } catch (e) { done(null); }
    }
    function photoGame() {
      loadPhotos(function (items) {
        if (st.closed) return;
        clearTimers(); hidePraise(); hideNext(); info('');
        leaveTour(); st.mode = 'photos'; renderLevels(); st.phase = 'try'; st.wrong = 0; st.solved = false; $('.th-gauge').innerHTML = ''; $('.th-ctl').hidden = true; demoBox(''); cardsShow(true);
        var it = items[Math.floor(Math.random() * items.length)];
        setHead('어울리는 그림을 눌러요', '👆', it.word + '. 어울리는 그림을 눌러요.');
        var a = firstMode === '1-ga' ? [TB.simpleWord(30, '1-ga'), TB.simpleWord(0, '1-ga')] : [TB.simpleWord(30), BTW(), TB.simpleWord(0)];
        var pic = it.img ? '<img src="' + esc(V(it.img)) + '" alt="">' : '<span class="th-emoji" aria-hidden="true">' + esc(it.emoji || '?') + '</span>';
        st.q = { kind: 'photo', ans: firstMode === '1-ga' && it.t === 'between' ? 'hot' : it.t, L: 0, it: it };
        var g = $('.th-gauge'); g.innerHTML = '<div class="th-photo" role="img" aria-label="' + esc(it.word) + '">' + pic + '<b>' + esc(it.word) + '</b></div>';
        var box = $('.th-cards'); box.className = 'th-cards n' + a.length;
        box.innerHTML = a.map(wordCard).join('');
        later(function () { speak(it.word + '. 어울리는 그림을 눌러요.'); }, 400);
      });
    }

    // ── 오늘 날씨 한눈에: 여러 창(탭)을 넘겨 보며 읽어 줘요 ──
    var TOUR = { cards: [], i: 0 };
    function glanceInfo() { var g = options.glance; try { if (typeof g === 'function') g = g(); } catch (e) { g = null; } var o = {}; if (g && typeof g === 'object') for (var k in g) o[k] = g[k]; o.temp = st.temp; return o; }
    function tourShow(i, quiet) {
      var c = TOUR.cards[i]; if (!c) return; TOUR.i = i; clearTimers();
      var el = $('.th-tour'); if (!el) return;
      el.querySelectorAll('.tt-tab').forEach(function (b, j) { b.classList.toggle('on', j === i); });
      var pic = c.face ? '<span class="tt-face">' + faceSvg(c.face) + '</span>' + (c.icon ? '<span class="tt-ico"><img src="' + esc(c.icon) + '" alt=""></span>' : '') : c.img ? '<img class="tt-img" src="' + esc(c.img) + '" alt="">' : '<span class="tt-emoji" aria-hidden="true">' + esc(c.id === 'day' ? '🌤' : c.big) + '</span>';
      var big = c.face ? '<b class="tt-big">' + esc(c.big) + '</b>' : (c.id === 'day' ? '<b class="tt-big day">' + esc(c.big) + '</b>' : '');
      $('.tt-card').innerHTML = '<div class="tt-pic">' + pic + '</div><div class="tt-tx">' + (c.sub && c.id !== 'dress' && c.id !== 'day' ? '<small class="tt-sub">' + esc(c.sub) + '</small>' : '') + big + '<span class="tt-word">' + esc(c.word) + '</span>' + (c.id === 'dress' || c.id === 'day' ? '<small class="tt-sub">' + esc(c.sub) + '</small>' : '') + '</div>';
      var cd = $('.tt-card'); cd.style.setProperty('--c', c.c); cd.style.setProperty('--bg', c.bg); cd.style.setProperty('--ink', c.ink); cd.dataset.id = c.id;
      setHead(c.id === 'now' ? '오늘 날씨' : c.tab, c.ico, c.say); renderLevels();
      if (!quiet) later(function () { speak(c.say); }, 250);
    }
    function openTour() {
      clearTimers(); hidePraise(); $('.th-panel').hidden = true; $('.th-picker').hidden = true; zoomOff(); hideNext(); info(''); demoBox(''); cardsShow(false);
      $('.th-ctl').hidden = true; st.q = null; st.mode = 'tour'; st.phase = 'try'; st.solved = false;
      var m = $('.th-main'); m.hidden = true; var old = $('.th-tour'); if (old) old.remove();
      TOUR.cards = tourCards(glanceInfo(), SAMPLE); TOUR.i = 0;
      var t = document.createElement('section'); t.className = 'th-tour'; t.setAttribute('aria-label', '오늘 날씨 한눈에');
      if (!TOUR.cards.length) { t.innerHTML = '<div class="tt-empty">날씨를 아직 몰라요</div>'; m.parentNode.insertBefore(t, m.nextSibling); setQ('날씨를 아직 몰라요'); renderLevels(); return; }
      t.innerHTML = '<div class="tt-tabs">' + TOUR.cards.map(function (c, j) { return '<button type="button" class="tt-tab" data-act="ttab" data-i="' + j + '" aria-label="' + esc(c.tab) + '"><span aria-hidden="true">' + c.ico + '</span><b>' + esc(c.tab) + '</b></button>'; }).join('') + '</div><div class="tt-card"></div>';
      m.parentNode.insertBefore(t, m.nextSibling);
      $('.th-foot').classList.remove('hide-lv'); root.setAttribute('data-level', 'tour'); usage('open-tour');
      tourShow(0);
    }
    function leaveTour() { var t = $('.th-tour'); if (t) t.remove(); $('.th-main').hidden = false; }

    // ── 선생님 설정(톱니 꾹 누르기) ──
    function openPanel() {
      rec = loadRec();
      var sug = suggest(rec.days, st.home, { passRate: CFG.passRate, days: CFG.suggestDays, pass: CFG.suggestPass });
      var days = Object.keys(rec.days || {}).sort().slice(-7).map(function (k) { var d = rec.days[k]; return '<li><span>' + esc(k.slice(5)) + '</span><b>' + d.ind + ' / ' + d.n + '</b></li>'; }).join('') || '<li><span>아직 기록이 없어요</span></li>';
      var seg = function (k, v, label, on) { return '<button type="button" class="th-opt' + (on ? ' on' : '') + '" data-set="' + k + '" data-v="' + v + '">' + label + '</button>'; };
      $('.th-panel').innerHTML = '<div class="th-panel-box"><h3>선생님 설정 <small>이 기기에만 저장돼요 · 이름은 저장하지 않아요</small></h3>' +
        '<div class="th-row"><b>단계</b><div class="th-lvgrid">' + LEVELS.map(function (l, i) { return '<button type="button" class="th-lv' + (st.level === i + 1 ? ' on' : '') + '" data-set="level" data-v="' + (i + 1) + '"><span class="th-lvi" aria-hidden="true">' + l[2] + '</span><b>' + (i + 1) + '단계</b><small>' + l[1] + '</small></button>'; }).join('') + '</div></div>' +
        (st.yest == null ? '<div class="th-row"><b></b><small>어제 기온이 없는 날에는 3단계 대신 「고르기」가 나와요</small></div>' : '') +
        '<div class="th-row"><b>놀이</b><button type="button" class="th-opt" data-act="photos">🖼 그림 놀이 하기</button></div>' +
        '<div class="th-row"><b>최근 기록</b><ul class="th-days">' + days + '</ul><small>도움 없이 맞힌 수 / 푼 수</small></div>' +
        (sug ? '<div class="th-row sug"><b>제안</b><span>' + (sug === 'up' ? '잘하고 있어요 — ' + (st.home + 1) + '단계로 올려 볼까요?' : '어려워 보여요 — ' + (st.home - 1) + '단계로 내려 볼까요?') + '</span>' + seg('level', sug === 'up' ? st.home + 1 : st.home - 1, '바꾸기', false) + '</div>' : '') +
        '<div class="th-panel-foot"><button type="button" class="th-small" data-act="resetrec">기록 지우기</button><button type="button" class="th-small" data-act="panelclose">닫기</button></div></div>';
      $('.th-panel').hidden = false;
    }
    function setLevel(n) {
      n = clampLevel(n); if (!n) return; st.level = n; st.home = n; st.seen[n] = 0; rec = loadRec(); rec.level = n; rec.mode = firstMode; saveRec(rec); restart();
    }

    // ── 눌림 ──
    var gearTimer = 0;
    root.addEventListener('pointerdown', function (e) {
      var g = e.target.closest('.th-gear'); if (g) { gearTimer = setTimeout(function () { gearTimer = 0; openPanel(); }, 700); return; }
      var gr = e.target.closest('.th-grab'); if (gr && st.q && st.q.kind === 'set' && !st.solved && st.phase === 'try') { drag(e, gr); }
    });
    function stopGear() { if (gearTimer) { clearTimeout(gearTimer); gearTimer = 0; } }
    root.addEventListener('pointerup', stopGear); root.addEventListener('pointerleave', stopGear); root.addEventListener('pointercancel', stopGear);
    function drag(e, gr) {
      e.preventDefault();
      var w = gr.closest('.th-wrap'), svg = w.querySelector('.th-svg');
      function move(ev) { var r = svg.getBoundingClientRect(), y = (ev.clientY - r.top) / r.height * 100; setGrab(w, yToTemp(y, TH)); }
      function up() { global.removeEventListener('pointermove', move); global.removeEventListener('pointerup', up); global.removeEventListener('pointercancel', up); checkSet(); }
      global.addEventListener('pointermove', move); global.addEventListener('pointerup', up); global.addEventListener('pointercancel', up);
    }
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !root.contains(b)) return;
      if (b.classList.contains('th-card')) { pick(b.dataset.k, b); return; }
      if (b.classList.contains('th-zcell')) { if (st.q && st.q.kind === 'set' && !st.solved && st.phase === 'try') { setGrab(gaugeEl(0), +b.dataset.v); checkSet(true); } return; }
            var a = b.dataset.act, s = b.dataset.set;
      if (s) { if (s === 'level') { setLevel(b.dataset.v); } else if (s === 'mode') { firstMode = b.dataset.v === '1-ga' ? '1-ga' : '1-na'; rec = loadRec(); rec.mode = firstMode; saveRec(rec); restart(); openPanel(); } return; }
      if (a === 'close') close();
      else if (a === 'lvprev' && st.mode === 'tour') { if (TOUR.i > 0) tourShow(TOUR.i - 1); }
      else if (a === 'lvnext' && st.mode === 'tour') { if (TOUR.i < TOUR.cards.length - 1) tourShow(TOUR.i + 1); }
      else if (a === 'lvprev') { var pv = neighbor(-1); if (pv) goTo(pv); }
      else if (a === 'lvnext') { var nx = neighbor(1); if (nx) goTo(nx); else if (b.dataset.dress === '1' && options.onDress) { var tt = Math.round(st.temp); close(); options.onDress(tt); } }
      else if (a === 'tour') openTour();
      else if (a === 'ttab') { tourShow(+b.dataset.i); }
      else if (a === 'pick') openPicker();
      else if (a === 'pickclose') { $('.th-picker').hidden = true; }
      else if (a === 'gopick') { goTo(b.dataset.v); }
      else if (a === 'say') { b.classList.remove('pulse'); speak(st.say); }
      else if (a === 'replay' && st.mode === 'tour') { var tc = TOUR.cards[TOUR.i]; if (tc) speak(tc.say); }
      else if (a === 'replay') { st.seen[lv()] = 0; if (st.mode === 'photos') st.mode = 'main'; restart(); }
      else if (a === 'gear') { if (global.navigator && !gearTimer) info('<span class="th-chip">선생님은 톱니를 꾹 눌러요</span>'); }
      else if (a === 'next') { if (b.dataset.go === '1') { toTry(); } else if (b.dataset.dress === '1' && options.onDress) { var t = Math.round(st.temp); close(); options.onDress(t); } else if (st.mode === 'photos') photoGame(); else restart(); }
      else if (a === 'photos') { $('.th-panel').hidden = true; photoGame(); }
      else if (a === 'up' || a === 'down') { if (st.q && st.q.kind === 'set' && !st.solved && st.phase === 'try') { setGrab(gaugeEl(0), st.cur + (a === 'up' ? 1 : -1)); checkSet(true); } }
            else if (a === 'panelclose') { $('.th-panel').hidden = true; }
      else if (a === 'resetrec') { var r = loadRec(); delete r.days; saveRec(r); openPanel(); }
    });
    // 사진 나누기 고르기: 같은 카드 클릭이지만 정답 처리만 달라요
    var origPick = pick;
    pick = function (id, btn) {
      if (st.mode === 'photos') {
        var q = st.q; if (!q || st.solved) return;
        if (String(id) === String(q.ans)) { st.solved = true; btn.classList.add('right'); root.querySelectorAll('.th-card').forEach(function (c) { if (c !== btn) c.classList.add('off'); }); chime(); showPraise(rnd(PRAISE), ''); speak(rnd(PRAISE) + ' ' + q.it.word + '.'); usage('photo-right'); later(function () { nextBtn('한 번 더 하기', true); $('.th-big').dataset.dress = ''; }, 800); }
        else { st.wrong++; btn.classList.add('shake'); setTimeout(function () { btn.classList.remove('shake'); }, 600); showPraise(rnd(SOFT), '', true); if (st.wrong >= 2) { var c = $('.th-card[data-k="' + q.ans + '"]'); if (c) c.classList.add('hint'); } }
        return;
      }
      origPick(id, btn);
    };
    function onKey(e) { if (e.key === 'Escape') { if (!$('.th-picker').hidden) $('.th-picker').hidden = true; else close(); } else if (st.q && st.q.kind === 'set' && !st.solved && st.phase === 'try' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); setGrab(gaugeEl(0), st.cur + (e.key === 'ArrowUp' ? 1 : -1)); checkSet(true); } }
    document.addEventListener('keydown', onKey);

    function close() {
      if (st.closed) return; st.closed = true; clearTimers(); stopGear();
      document.removeEventListener('keydown', onKey); if (ro) ro.disconnect(); global.removeEventListener('resize', fit); global.removeEventListener('orientationchange', fit);
      try { if (global.speechSynthesis && !options.speak) global.speechSynthesis.cancel(); } catch (e) {}
      if (root.parentNode) root.parentNode.removeChild(root);
      if (options.onClose) { try { options.onClose(); } catch (e) {} }
    }
    restart();
    return { close: close, state: st, setLevel: setLevel, root: root };
  }

  var API = { open: open, logic: { zoomLo: zoomLo, zoneSegs: zoneSegs, compareLo: compareLo, compare: compare, setHit: setHit, readChoices: readChoices, yToTemp: yToTemp, suggest: suggest, levelKind: levelKind, addResult: addResult, clampLevel: clampLevel, tourCards: tourCards }, savedLevel: savedLevel, KEY: LSK };
  global.JMThermoAct = API;
  if (typeof module === 'object' && module && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
