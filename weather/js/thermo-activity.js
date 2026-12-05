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
 * 단계  1 기둥이 올라가고 「오늘은 ○○요」(2개 중 고르기, 낱말 3개: 더워요·덥지도 춥지도 않아요·추워요)  2 같은 일, 4개 중 고르기
 *       3 어제 기둥과 견주기(더워요·추워요·같아요)  4 눈금에서 오늘 기온까지 기둥 맞추기(끌기 또는 ▲▼, ±1칸이면 딩동)
 *       5 눈금 읽고 숫자 카드(10°→5°→1°)  6 읽은 기온으로 옷 입으러 가기
 * 틀려도 벌이 없어요: 힌트 → 정답 보여 주기 → 다시. 기록은 localStorage 'jm.level.temp'(이름·개인정보 없음)에만.
 * 단계 올림/내림은 선생님께 「제안」만 보여 줘요(자동으로 바뀌지 않아요). 이름은 모두 .jmth / th- 로 시작해요.
 */
(function (global) {
  'use strict';
  var LSK = 'jm.level.temp';
  var CFG = (global.WEATHER_CONFIG && global.WEATHER_CONFIG.thermoAct) || {};
  var TB = global.JMTempBands || (typeof require === 'function' ? require('./temp-bands.js') : null);
  var V = function (u) { return global.APP_V ? u + '?v=' + global.APP_V : u; };
  var PRAISE = ['잘했어요!', '맞았어요!', '최고예요!', '멋져요!'];
  var SOFT = ['다시 해 봐요', '괜찮아요, 다시!', '한 번 더 봐요'];
  var CONF = ['#FFD45C', '#FF8FA3', '#00B0F0', '#8ED1C0', '#C9B6E4'];
  var LEVELS = [['1', '보고 말해요'], ['2', '4개 중에'], ['3', '어제와 견줘요'], ['4', '기둥 맞춰요'], ['5', '눈금 읽어요'], ['6', '옷까지']];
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
    var d = t - y, k = isNum(tol) ? tol : 1;
    return d > k ? 'hot' : d < -k ? 'cold' : 'same';
  }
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
  var BTW = function () { return TB.BETWEEN; };
  var PHOTO_FALLBACK = [
    { id: 'icecream', emoji: '🍦', word: '아이스크림', t: 'hot' }, { id: 'fan', emoji: '🌀', word: '선풍기', t: 'hot' },
    { id: 'snowman', emoji: '⛄', word: '눈사람', t: 'cold' }, { id: 'mitten', emoji: '🧤', word: '장갑', t: 'cold' },
    { id: 'leaf', emoji: '🍂', word: '가을 낙엽', t: 'between' }, { id: 'bike', emoji: '🚲', word: '자전거 타기', t: 'between' }
  ];

  function wordSvg(c) { // 낱말 카드 그림: 4칸은 상황판 4칸 그림, 「덥지도 춥지도 않아요」는 회색 온도계
    if (c.id === 'between') return '<svg viewBox="0 0 120 160" aria-hidden="true"><rect x="46" y="8" width="28" height="104" rx="14" fill="#FFF" stroke="#8A97A3" stroke-width="5"/><circle cx="60" cy="126" r="26" fill="#9AA7B4" stroke="#8A97A3" stroke-width="5"/><rect x="53" y="62" width="14" height="64" rx="7" fill="#9AA7B4"/><path d="M92 62h18M92 74h18" stroke="#8A97A3" stroke-width="5" stroke-linecap="round"/></svg>';
    var s = TB.s4(c.id); return s ? s.svg : '';
  }
  function arrowSvg(k) {
    var col = k === 'hot' ? '#E5484D' : k === 'cold' ? '#2A5FC4' : '#8A97A3';
    var p = k === 'hot' ? '<path d="M60 18 L100 70 H76 V132 H44 V70 H20 Z" fill="' + col + '"/>' : k === 'cold' ? '<path d="M60 142 L100 90 H76 V28 H44 V90 H20 Z" fill="' + col + '"/>' : '<rect x="18" y="52" width="84" height="18" rx="9" fill="' + col + '"/><rect x="18" y="90" width="84" height="18" rx="9" fill="' + col + '"/>';
    return '<svg viewBox="0 0 120 160" aria-hidden="true">' + p + '</svg>';
  }

  function open(container, options) {
    options = options || {};
    var st = { level: clampLevel(options.level) || savedLevel(), temp: isNum(options.temp) ? options.temp : null, feels: isNum(options.feels) ? options.feels : null,
      yest: isNum(options.yesterday) ? options.yesterday : null, closed: false, timers: [], wrong: 0, solved: false, q: null, moves: 0, step: CFG.readStep || 10, streak: 0, mode: 'main' };
    if (st.feels == null) st.feels = st.temp;
    var rec = loadRec(), firstMode = (rec.mode === '1-ga' || rec.mode === '1-na') ? rec.mode : (CFG.firstMode === '1-ga' ? '1-ga' : '1-na');
    var TH = TB.THERMO;
    var root = document.createElement('div');
    root.className = 'jmth'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '온도계 활동');
    root.innerHTML =
      '<div class="th-stage">' +
      '<header class="th-head">' +
      '<button type="button" class="th-gear" data-act="gear" aria-label="교사 설정(꾹 누르기)">' + GEAR_SVG + '</button>' +
      '<div class="th-title"><span class="th-q" aria-live="polite"></span></div>' +
      '<button type="button" class="th-round" data-act="say" aria-label="다시 듣기">' + SAY_SVG + '</button>' +
      '<button type="button" class="th-round" data-act="close" aria-label="닫기">' + X_SVG + '</button>' +
      '</header>' +
      '<main class="th-main"><section class="th-gauge"></section><section class="th-act"><div class="th-cards"></div><div class="th-ctl" hidden></div><div class="th-info" hidden></div></section></main>' +
      '<footer class="th-foot"><div class="th-levels" role="group" aria-label="단계"></div><span class="th-grow"></span>' +
      '<button type="button" class="th-small" data-act="photos">사진 나누기</button>' +
      '<button type="button" class="th-big" data-act="next" hidden>다음</button></footer>' +
      '<div class="th-praise" hidden></div><div class="th-panel" hidden></div>' +
      '</div>';
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    container.appendChild(root);
    var stage = root.querySelector('.th-stage');
    var $ = function (sel) { return root.querySelector(sel); };
    function fit() { var w = root.clientWidth, h = root.clientHeight; if (!w || !h) return; var s = Math.min(w / 1920, h / 1080); stage.style.transform = 'translate(' + ((w - 1920 * s) / 2) + 'px,' + ((h - 1080 * s) / 2) + 'px) scale(' + s + ')'; }
    var ro = global.ResizeObserver ? new ResizeObserver(fit) : null; if (ro) ro.observe(root); else global.addEventListener('resize', fit); fit();

    function speak(t) { if (!t) return; if (options.speak) { try { options.speak(t); } catch (e) {} } else ownSpeak(t); }
    function chime() { if (options.chime) { try { options.chime(); } catch (e) {} } else if (!options.speak) ownChime(); }
    function later(fn, ms) { var t = setTimeout(function () { if (!st.closed) fn(); }, ms); st.timers.push(t); return t; }
    function clearTimers() { st.timers.forEach(clearTimeout); st.timers = []; }

    function word() { return TB.simpleWord(st.feels, firstMode); }
    function cat4() { return TB.simple4(st.feels); }
    function extreme() { var E = CFG.extreme || {}, f = st.feels; return f != null && ((isNum(E.hot) && f >= E.hot) ? 'hot' : (isNum(E.cold) && f <= E.cold) ? 'cold' : ''); }
    function lv() { return st.level === 3 && st.yest == null ? 2 : st.level; }   // 어제 기온이 없으면 3단계는 2단계로

    // ── 온도계(큰 그림) ──
    function gauge(opt) {
      var w = document.createElement('div'); w.className = 'th-wrap' + (opt.cls ? ' ' + opt.cls : '');
      var svg = '<svg class="th-svg" viewBox="0 0 40 100" aria-hidden="true">' + TB.thermoInner({ ticks: opt.ticks !== false }) + (opt.minor ? minorTicks() : '') + '</svg>';
      w.innerHTML = svg + (opt.labels ? labels() : '') + (opt.cap ? '<div class="th-cap">' + esc(opt.cap) + '</div>' : '') + (opt.grab ? '<button type="button" class="th-grab" aria-label="온도계 기둥 끌기"></button><div class="th-ghost" hidden></div>' : '');
      if (opt.gray) w.classList.add('gray');
      return w;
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
    function rise(w, t, delay) { setCol(w, null); later(function () { setCol(w, t); }, delay || 150); }   // 처음엔 비어 있다가 천천히 올라가요
    function gaugeEl(i) { return root.querySelectorAll('.th-wrap')[i || 0]; }

    // ── 질문 ──
    function nextBtn(label, glow) { var b = $('.th-big'); b.textContent = label; b.hidden = false; b.classList.toggle('glow', !!glow); }
    function hideNext() { $('.th-big').hidden = true; }
    function renderLevels() {
      $('.th-levels').innerHTML = LEVELS.map(function (l, i) { return '<button type="button" class="th-lv' + (st.level === i + 1 ? ' on' : '') + '" data-lv="' + (i + 1) + '" aria-label="' + (i + 1) + '단계 ' + l[1] + '"><b>' + l[0] + '</b><small>' + l[1] + '</small></button>'; }).join('');
    }
    function info(html) { var i = $('.th-info'); i.innerHTML = html || ''; i.hidden = !html; }
    function setQ(t) { $('.th-q').textContent = t; }

    function restart() {
      clearTimers(); hidePraise(); $('.th-panel').hidden = true; st.mode = 'main'; st.wrong = 0; st.solved = false; st.moves = 0; hideNext(); info('');
      $('.th-ctl').hidden = true; $('.th-ctl').innerHTML = '';
      $('.th-foot').classList.remove('hide-lv'); root.setAttribute('data-level', st.level);
      renderLevels();
      var g = $('.th-gauge'); g.innerHTML = '';
      var cards = $('.th-cards'); cards.innerHTML = ''; cards.className = 'th-cards';
      if (st.temp == null || st.feels == null) { setQ('온도를 아직 몰라요'); info('<span class="th-chip">인터넷이 연결되면 다시 눌러 봐요</span>'); usage('no-temp'); return; }
      var ex = extreme();
      if (ex) { showExtreme(ex); return; }
      usage('open-L' + st.level);
      var L = lv();
      if (L === 1 || L === 2) qWord(L);
      else if (L === 3) qCompare();
      else if (L === 4) qSet();
      else qRead(L);
    }

    function showExtreme(ex) {
      setQ(ex === 'hot' ? '오늘은 아주 더워요' : '오늘은 아주 추워요');
      var g = $('.th-gauge'); var w = gauge({ labels: false, ticks: false }); g.appendChild(w); rise(w, st.temp, 150);
      $('.th-cards').innerHTML = '<div class="th-alert ' + ex + '"><div class="th-alert-pic" aria-hidden="true">' + (ex === 'hot' ? '🥵' : '🥶') + '</div><b>' + (ex === 'hot' ? '밖에 오래 있지 않아요 · 물을 마셔요' : '밖에 오래 있지 않아요 · 따뜻하게 입어요') + '</b><span>선생님과 함께 해요</span></div>';
      speak((ex === 'hot' ? '오늘은 아주 더워요.' : '오늘은 아주 추워요.') + ' 선생님과 함께 해요.');
      usage('extreme-' + ex);
    }

    // 1·2단계 — 기둥이 오늘 기온까지 올라가고 「오늘은 ○○요」
    function qWord(L) {
      var A = word(), g = $('.th-gauge'), w = gauge({ labels: false, ticks: true }); g.appendChild(w); rise(w, st.temp, 200);
      setQ('오늘은 어때요?');
      var list;
      if (L === 1) {
        var all = firstMode === '1-ga' ? [TB.simpleWord(30, '1-ga'), TB.simpleWord(0, '1-ga')] : [TB.simpleWord(30), BTW(), TB.simpleWord(0)];
        var others = all.filter(function (c) { return c.id !== A.id; });
        var dis = A.id === 'between' ? rnd(others) : (others.indexOf(BTW()) >= 0 ? others.filter(function (c) { return c.id !== 'between'; })[0] || others[0] : others[0]);
        list = shuffle([A, dis]);
      } else {
        list = shuffle(TB.S4.slice());
      }
      st.q = { kind: 'word', ans: (L === 2 ? cat4().id : A.id), L: L };
      var box = $('.th-cards'); box.className = 'th-cards n' + list.length;
      box.innerHTML = list.map(function (c) { return card(c.id, wordSvg(c), c.word, c.say); }).join('');
      later(function () { speak(L === 1 ? '온도계가 올라가요. 오늘은 ' + A.say + '. ' : '오늘은 어때요? 알맞은 그림을 눌러요.'); }, 600);
      info('');
    }
    function card(id, pic, w, say) { return '<button type="button" class="th-card" data-k="' + esc(id) + '" aria-label="' + esc(say) + '"><span class="th-pic">' + pic + '</span><span class="th-w">' + esc(w) + '</span></button>'; }

    // 3단계 — 어제 기둥과 견주기
    function qCompare() {
      var g = $('.th-gauge');
      var wy = gauge({ cap: '어제', cls: 'small gray', ticks: true }), wt = gauge({ cap: '오늘', cls: 'small', ticks: true });
      g.appendChild(wy); g.appendChild(wt); rise(wy, st.yest, 150); rise(wt, st.temp, 450);
      setQ('어제보다 오늘은?');
      var ans = compare(st.temp, st.yest, 1);
      st.q = { kind: 'cmp', ans: ans, L: 3 };
      var items = [['hot', '더워요', '어제보다 더워요'], ['cold', '추워요', '어제보다 추워요'], ['same', '같아요', '어제와 같아요']];
      var box = $('.th-cards'); box.className = 'th-cards n3';
      box.innerHTML = items.map(function (c) { return card(c[0], arrowSvg(c[0]), c[1], c[2]); }).join('');
      later(function () { speak('어제보다 오늘은 어때요? 두 기둥을 견줘 봐요.'); }, 700);
    }

    // 4단계 — 눈금에서 오늘 기온까지 기둥 맞추기
    function qSet() {
      var g = $('.th-gauge'), w = gauge({ labels: true, minor: true, grab: true, ticks: true }); g.appendChild(w);
      st.cur = 0; setGrab(w, st.cur);
      setQ('기둥을 오늘 기온까지 올려요');
      st.q = { kind: 'set', ans: Math.round(st.temp), L: 4 };
      $('.th-cards').innerHTML = '<div class="th-target"><small>오늘</small><b>' + esc(fmt(Math.round(st.temp))) + '</b><span>까지 올려요</span></div>';
      var ctl = $('.th-ctl'); ctl.hidden = false;
      ctl.innerHTML = '<button type="button" class="th-step" data-act="up" aria-label="올려요">▲</button><button type="button" class="th-step" data-act="down" aria-label="내려요">▼</button><button type="button" class="th-small" data-act="hint">힌트</button>';
      later(function () { speak('기둥을 오늘 ' + Math.round(st.temp) + '도까지 올려요. 끌어 올리거나 위 화살표를 눌러요.'); }, 600);
    }
    function setGrab(w, t) {
      st.cur = Math.max(TH.min, Math.min(TH.max, Math.round(t)));
      setCol(w, st.cur);
      var gr = w.querySelector('.th-grab'); if (gr) gr.style.top = TB.thermoY(st.cur).toFixed(2) + '%';
      var tg = $('.th-target'); if (tg) tg.setAttribute('data-now', fmt(st.cur));
    }
    function checkSet() {
      var q = st.q; if (!q || q.kind !== 'set' || st.solved) return;
      st.moves++;
      if (Math.abs(st.cur - q.ans) <= 1) { win(q, 'set'); }
      else if (st.moves === 6 || st.moves === 12) showGhost();
    }
    function showGhost() {
      var w = gaugeEl(0), gh = w && w.querySelector('.th-ghost'); if (!gh) return;
      gh.style.top = TB.thermoY(st.q.ans).toFixed(2) + '%'; gh.hidden = false; st.wrong = Math.max(st.wrong, 2);
      speak('여기까지 올려요.');
    }

    // 5·6단계 — 눈금 읽고 숫자 카드
    function qRead(L) {
      var g = $('.th-gauge'), w = gauge({ labels: true, minor: true, ticks: true }); g.appendChild(w); rise(w, st.temp, 200);
      setQ('온도는 몇 도일까요?');
      var ch = readChoices(st.temp, st.step, TH.min, TH.max), r = Math.round(st.temp);
      st.q = { kind: 'read', ans: String(r), L: L };
      var box = $('.th-cards'); box.className = 'th-cards n3 num';
      box.innerHTML = ch.map(function (n) { return '<button type="button" class="th-card num" data-k="' + n + '" aria-label="' + n + '도"><span class="th-w">' + esc(fmt(n)) + '</span></button>'; }).join('');
      later(function () { speak('눈금을 읽어요. 온도는 몇 도일까요?'); }, 600);
    }

    // ── 고르기/맞히기 ──
    function pick(id, btn) {
      var q = st.q; if (!q || st.solved || st.closed) return;
      if (String(id) === String(q.ans)) { btn.classList.add('right'); root.querySelectorAll('.th-card').forEach(function (c) { if (c !== btn) c.classList.add('off'); }); win(q, q.kind, btn); }
      else {
        if (btn.classList.contains('shake')) return;
        st.wrong++; btn.classList.add('shake'); setTimeout(function () { btn.classList.remove('shake'); }, 600);
        showPraise(rnd(SOFT), '', true); usage('wrong-L' + q.L);
        help(q);
      }
    }
    // 도움 단계: ① 한 번 틀림 = 부분 도움(기둥·눈금 반짝) ② 두 번 = 정답을 보여 줘요(모델링). 점수는 깎이지 않아요
    function help(q) {
      var w = gaugeEl(0);
      if (st.wrong === 1) { if (w) w.classList.add('look'); speak('다시 해 봐요. 기둥을 잘 봐요.'); }
      else {
        var c = $('.th-card[data-k="' + q.ans + '"]'); if (c) c.classList.add('hint');
        speak(q.kind === 'cmp' ? '이 그림이에요.' : q.kind === 'read' ? '이 숫자예요.' : '이 그림이에요.');
      }
    }
    function sayWin(q) {
      if (q.kind === 'word') { var A = q.L === 1 ? word() : cat4(); return '오늘은 ' + A.say + '.'; }
      if (q.kind === 'cmp') return q.ans === 'hot' ? '어제보다 더워요.' : q.ans === 'cold' ? '어제보다 추워요.' : '어제와 같아요.';
      if (q.kind === 'set') return '오늘은 ' + q.ans + '도예요.';
      return '오늘은 ' + q.ans + '도예요.';
    }
    function win(q, kind) {
      st.solved = true; var ind = st.wrong === 0;
      rec = addResult(loadRec(), ind); rec.level = st.level; rec.mode = firstMode; saveRec(rec);
      usage((ind ? 'right-L' : 'assist-L') + q.L);
      chime(); showPraise(rnd(PRAISE), '');
      speak(rnd(PRAISE) + ' ' + sayWin(q));
      var w = gaugeEl(0); if (w) { w.classList.remove('look'); }
      var shown = q.kind === 'word' ? (q.L === 1 ? word().word : cat4().word) : q.kind === 'cmp' ? ({ hot: '더워요', cold: '추워요', same: '같아요' })[q.ans] : '';
      info('<span class="th-chip">오늘 <b>' + esc(fmt(Math.round(st.temp))) + '</b>' + (shown ? ' · ' + esc(shown) : '') + '</span>');
      if (q.kind === 'read') { st.streak = ind ? st.streak + 1 : 0; if (ind && st.streak >= 2 && st.step > 1) { st.step = st.step > 5 ? 5 : 1; st.streak = 0; } }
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
      try { fetch(V('data/thermo_photos.json')).then(function (r) { return r.json(); }).then(function (j) { done(j && j.items); }, function () { done(null); }); } catch (e) { done(null); }
    }
    function photoGame() {
      loadPhotos(function (items) {
        if (st.closed) return;
        clearTimers(); hidePraise(); hideNext(); info('');
        st.mode = 'photos'; st.wrong = 0; st.solved = false; $('.th-gauge').innerHTML = ''; $('.th-ctl').hidden = true;
        var it = items[Math.floor(Math.random() * items.length)];
        setQ('어느 날씨에 어울려요?');
        var a = firstMode === '1-ga' ? [TB.simpleWord(30, '1-ga'), TB.simpleWord(0, '1-ga')] : [TB.simpleWord(30), BTW(), TB.simpleWord(0)];
        var pic = it.img ? '<img src="' + esc(V(it.img)) + '" alt="">' : '<span class="th-emoji" aria-hidden="true">' + esc(it.emoji || '?') + '</span>';
        st.q = { kind: 'photo', ans: firstMode === '1-ga' && it.t === 'between' ? 'hot' : it.t, L: 0, it: it };
        var g = $('.th-gauge'); g.innerHTML = '<div class="th-photo" role="img" aria-label="' + esc(it.word) + '">' + pic + '<b>' + esc(it.word) + '</b></div>';
        var box = $('.th-cards'); box.className = 'th-cards n' + a.length;
        box.innerHTML = a.map(function (c) { return card(c.id, wordSvg(c), c.word, c.say); }).join('');
        later(function () { speak(it.word + '. 어느 날씨에 어울려요?'); }, 400);
      });
    }

    // ── 선생님 설정(톱니 꾹 누르기) ──
    function openPanel() {
      rec = loadRec();
      var sug = suggest(rec.days, st.level, { passRate: CFG.passRate, days: CFG.suggestDays, pass: CFG.suggestPass });
      var days = Object.keys(rec.days || {}).sort().slice(-7).map(function (k) { var d = rec.days[k]; return '<li><span>' + esc(k.slice(5)) + '</span><b>' + d.ind + ' / ' + d.n + '</b></li>'; }).join('') || '<li><span>아직 기록이 없어요</span></li>';
      var seg = function (k, v, label, on) { return '<button type="button" class="th-opt' + (on ? ' on' : '') + '" data-set="' + k + '" data-v="' + v + '">' + label + '</button>'; };
      $('.th-panel').innerHTML = '<div class="th-panel-box"><h3>선생님 설정 <small>이 기기에만 저장돼요 · 이름은 저장하지 않아요</small></h3>' +
        '<div class="th-row"><b>단계</b>' + LEVELS.map(function (l, i) { return seg('level', i + 1, (i + 1) + '단계', st.level === i + 1); }).join('') + '</div>' +
        '<div class="th-row"><b>1단계 낱말</b>' + seg('mode', '1-na', '확실한 날만(23° 이상 더워요 · 8° 이하 추워요)', firstMode === '1-na') + seg('mode', '1-ga', '17° 이상 더워요 · 16° 이하 추워요', firstMode === '1-ga') + '</div>' +
        '<div class="th-row"><b>최근 기록</b><ul class="th-days">' + days + '</ul><small>도움 없이 맞힌 수 / 푼 수</small></div>' +
        (sug ? '<div class="th-row sug"><b>제안</b><span>' + (sug === 'up' ? '잘하고 있어요 — ' + (st.level + 1) + '단계로 올려 볼까요?' : '어려워 보여요 — ' + (st.level - 1) + '단계로 내려 볼까요?') + '</span>' + seg('level', sug === 'up' ? st.level + 1 : st.level - 1, '바꾸기', false) + '</div>' : '') +
        '<div class="th-panel-foot"><button type="button" class="th-small" data-act="resetrec">기록 지우기</button><button type="button" class="th-small" data-act="panelclose">닫기</button></div></div>';
      $('.th-panel').hidden = false;
    }
    function setLevel(n) {
      n = clampLevel(n); if (!n) return; st.level = n; rec = loadRec(); rec.level = n; rec.mode = firstMode; saveRec(rec); restart();
    }

    // ── 눌림 ──
    var gearTimer = 0;
    root.addEventListener('pointerdown', function (e) {
      var g = e.target.closest('.th-gear'); if (g) { gearTimer = setTimeout(function () { gearTimer = 0; openPanel(); }, 700); return; }
      var gr = e.target.closest('.th-grab'); if (gr && st.q && st.q.kind === 'set' && !st.solved) { drag(e, gr); }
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
      if (b.classList.contains('th-lv')) { setLevel(b.dataset.lv); return; }
      var a = b.dataset.act, s = b.dataset.set;
      if (s) { if (s === 'level') { setLevel(b.dataset.v); openPanel(); } else if (s === 'mode') { firstMode = b.dataset.v === '1-ga' ? '1-ga' : '1-na'; rec = loadRec(); rec.mode = firstMode; saveRec(rec); restart(); openPanel(); } return; }
      if (a === 'close') close();
      else if (a === 'say') { var q = st.q; speak(q && q.kind === 'cmp' ? '어제보다 오늘은 어때요?' : q && q.kind === 'set' ? '기둥을 오늘 ' + q.ans + '도까지 올려요.' : q && q.kind === 'read' ? '온도는 몇 도일까요?' : '오늘은 어때요?'); }
      else if (a === 'gear') { if (global.navigator && !gearTimer) info('<span class="th-chip">선생님은 톱니를 꾹 눌러요</span>'); }
      else if (a === 'next') { if (b.dataset.dress === '1' && options.onDress) { var t = Math.round(st.temp); close(); options.onDress(t); } else if (st.mode === 'photos') photoGame(); else restart(); }
      else if (a === 'photos') photoGame();
      else if (a === 'up' || a === 'down') { if (st.q && st.q.kind === 'set' && !st.solved) { setGrab(gaugeEl(0), st.cur + (a === 'up' ? 1 : -1)); checkSet(); } }
      else if (a === 'hint') { showGhost(); }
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
    function onKey(e) { if (e.key === 'Escape') close(); else if (st.q && st.q.kind === 'set' && !st.solved && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); setGrab(gaugeEl(0), st.cur + (e.key === 'ArrowUp' ? 1 : -1)); checkSet(); } }
    document.addEventListener('keydown', onKey);

    function close() {
      if (st.closed) return; st.closed = true; clearTimers(); stopGear();
      document.removeEventListener('keydown', onKey); if (ro) ro.disconnect(); else global.removeEventListener('resize', fit);
      try { if (global.speechSynthesis && !options.speak) global.speechSynthesis.cancel(); } catch (e) {}
      if (root.parentNode) root.parentNode.removeChild(root);
      if (options.onClose) { try { options.onClose(); } catch (e) {} }
    }
    restart();
    return { close: close, state: st, setLevel: setLevel, root: root };
  }

  var API = { open: open, logic: { compare: compare, readChoices: readChoices, yToTemp: yToTemp, suggest: suggest, levelKind: levelKind, addResult: addResult, clampLevel: clampLevel }, savedLevel: savedLevel, KEY: LSK };
  global.JMThermoAct = API;
  if (typeof module === 'object' && module && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
