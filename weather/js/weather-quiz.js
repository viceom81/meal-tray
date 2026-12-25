/*
 * weather-quiz.js — 「오늘 날씨 고르기」 (서울정문학교 정문학교 상황판 · 전자칠판 16:9)
 * ------------------------------------------------------------
 *   JMWeatherQuiz.open(container, {
 *     slot:  { state, word, icon, temp },   // 상황판 '지금' 칸(실제 오늘 날씨) — 정답이 여기서 정해져요
 *     feels: 체감온도(°C) 또는 null,         // 있으면 기온 문제에서 체감온도를 써요(옷차림과 같은 구간)
 *     tp:    'hot'|'warm'|'cool'|'cold',    // 옷차림 창이 고른 4칸(js/temp-bands.js). 있으면 이것이 정답
 *     wind:  오늘 풍속(m/s, 없으면 JMWindLogic.readWind 로 상황판 값을 읽어요), level: 1|2|3|'easy'|'normal'|'hard'(있으면 수준 고르기 생략)
 *     speak: function (text) {},            // 상황판 음성(소리·음성 설정을 따라요). 없으면 브라우저 음성
 *     chime: function () {},                // 칭찬 소리
 *     onClose
 *   }) → { close, restart, state }
 *
 * * 문제: ① 오늘 날씨는 어때요?(맑음·구름 많음·흐림·비·눈)  ② 오늘 기온은 어때요?(더워요·따뜻해요·쌀쌀해요·추워요 — js/temp-bands.js 4칸)
 *       ③ 오늘 바람은 어때요?(바람 없어요·살랑살랑·씽씽·휙휙 위험 — js/wind-logic.js, 어려움은 늘·쉬움과 보통은 바람이 많이 부는 날(4 m/s 이상)에만·오늘 풍속이 있을 때)
 * 수준(2026-12-06 공통 단계 틀 방식): 열면 먼저 큰 그림 단추 3개로 고르고(쉬움=그림 2장 · 보통=3장 · 어려움=4장+기온·바람 낱말) 이 기기에 기억해요.
 *   저장 키 jm.level.wquiz = { level:1|2|3 }(공통 틀 jm.level.<id> 와 같은 모양). options.level(1~3 또는 'easy'|'normal'|'hard')이 있으면 고르기 없이 바로 시작.
 *   보기·정답·낱말은 planQs() 한 곳에서 정해요(낱말은 JMTempBands 4칸 · JMWindLogic 단계 그대로 → 보기와 정답이 어긋날 수 없어요).
 * 정답은 오늘 실제 날씨에서 자동으로 정해지고, 보기 그림은 섞여서 매번 자리가 바뀌어요. 틀려도 벌은 없어요(다시 해 봐요).
 * 선생님: 왼쪽 위 톱니 = 설정(보기 2개/4개 · 문제 종류 · 연습 날씨 · 힌트). 설정은 이 기기에만 저장돼요.
 * 기온·바람 보기 그림(2026-12-25): 줄·기호 대신 날씨 창과 같은 움직이는 장면(js/wx-scene.js, 친구·나무·깃발)이에요. 활동을 열 때 app.js JMWxSceneLoad 로 받고,
 *   아직 못 받았거나 이 화면만 따로 열었으면 바람은 작은 풍경(js/wind-art.js mini), 기온은 온도계 그림으로 보여요(scnHtml · paintScn).
 * 이름은 모두 .jmwq / wq- 로 시작해요.
 */
(function (global) {
  'use strict';
  // 움직이는 보기 그림 도우미(js/anim-cards.js · css/anim-cards.css): 없으면 늦게라도 불러오고, 그 전에는 정지 그림으로 보여요
  (function () { var d = global.document; if (d && d.head && !global.JMAnimCards && !d.querySelector('script[data-ac]')) { var s = d.createElement('script'); s.src = 'js/anim-cards.js' + (global.APP_V ? '?v=' + global.APP_V : ''); s.async = true; s.setAttribute('data-ac', '1'); d.head.appendChild(s); } })();
  var LSK = 'jm-weather.wxQuiz', LVK = 'jm.level.wquiz';
  var V = function (u) { return global.APP_V ? u + '?v=' + global.APP_V : u; };
  var PRAISE = ['잘했어요!', '맞았어요!', '최고예요!', '멋져요!'];
  var SOFT = ['다시 해 봐요', '괜찮아요, 다시!', '한 번 더 봐요'];
  var CONF = ['#FFD45C', '#FF8FA3', '#00B0F0', '#8ED1C0', '#C9B6E4'];
  var X_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#404040" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var SAY_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#404040" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';

  // ── 날씨 보기(상황판과 같은 기상청 그림) — group: 비슷한 것끼리 묶음(헷갈리는 보기는 가능하면 같이 안 내요)
  var WX = [
    { id: 'clear', word: '맑음', say: '맑아요', icon: 'img/kma/kma_01_clear.png', g: 0 },
    { id: 'mostly_cloudy', word: '구름 많음', say: '구름이 많아요', icon: 'img/kma/kma_02_mostly_cloudy.png', g: 1 },
    { id: 'cloudy', word: '흐림', say: '흐려요', icon: 'img/kma/kma_03_cloudy.png', g: 2 },
    { id: 'rain', word: '비', say: '비가 와요', icon: 'img/kma/kma_04_rain.png', g: 3 },
    { id: 'snow', word: '눈', say: '눈이 와요', icon: 'img/kma/kma_07_snow.png', g: 4 }
  ];
  var WXI = {}; WX.forEach(function (w) { WXI[w.id] = w; });
  var STATE2WX = { clear: 'clear', mostly_cloudy: 'mostly_cloudy', cloudy: 'cloudy', rain: 'rain', shower: 'rain', snow: 'snow', dust_bad: 'clear' };

  // ── 기온 보기: 옷차림 창·정이·무니와 같은 기준(js/temp-bands.js) — 체감온도 8구간을 묶은 4칸
  //    더워요(23° 이상) · 따뜻해요(17~22°) · 쌀쌀해요(9~16°) · 추워요(8° 이하). 이름·색·온도계 그림도 거기서 가져와요.
  var TBS = global.JMTempBands;
  var TP = ((TBS && TBS.S4) || []).map(function (s, i) { return { id: s.id, word: s.word, say: s.word, g: i, svg: s.svg, plain: s.plain || s.svg }; });
  var TPI = {}; TP.forEach(function (t) { TPI[t.id] = t; });
  function tempCat(t) { var s = TBS && t != null ? TBS.simple4(t) : null; return s ? s.id : null; }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }
  // 수준: 1 쉬움(그림 2장) · 2 보통(3장) · 3 어려움(4장 + 기온·바람 낱말)
  var LEVELS = [
    { id: 'easy', num: 1, name: '쉬움', n: 2, sub: '그림 2장 중에 골라요', kinds: null },
    { id: 'normal', num: 2, name: '보통', n: 3, sub: '그림 3장 중에 골라요', kinds: null },
    { id: 'hard', num: 3, name: '어려움', n: 4, sub: '그림 4장 · 기온 · 바람', kinds: ['wx', 'tp', 'wd'] }
  ];
  function levelNum(v) {
    if (v == null || v === '') return 0;
    for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === v || String(LEVELS[i].num) === String(v)) return LEVELS[i].num;
    return 0;
  }
  function loadLevel() { try { var o = JSON.parse(localStorage.getItem(LVK) || 'null'); return o && typeof o === 'object' ? levelNum(o.level) : 0; } catch (e) { return 0; } }
  function saveLevel(n) { try { var o = JSON.parse(localStorage.getItem(LVK) || 'null'); o = o && typeof o === 'object' ? o : {}; o.level = n; localStorage.setItem(LVK, JSON.stringify(o)); } catch (e) {} }
  function loadSet() {
    try {
      var o = JSON.parse(localStorage.getItem(LSK) || '{}');
      return { n: o.n === 2 ? 2 : 4, topic: ['weather', 'temp', 'both'].indexOf(o.topic) >= 0 ? o.topic : 'weather', practice: !!o.practice, hint: o.hint !== false };
    } catch (e) { return { n: 4, topic: 'weather', practice: false, hint: true }; }
  }
  function saveSet(s) { try { localStorage.setItem(LSK, JSON.stringify(s)); } catch (e) {} }
  function usage(detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'weather_quiz', detail: detail } })); } catch (e) {} }

  var AC = null;
  function ownChime() {
    try {
      AC = AC || new (global.AudioContext || global.webkitAudioContext)(); var t = AC.currentTime;
      [[784, 0], [1047, 0.13], [1319, 0.26]].forEach(function (n) { var o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = n[0];
        g.gain.setValueAtTime(0.0001, t + n[1]); g.gain.exponentialRampToValueAtTime(0.22, t + n[1] + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + n[1] + 0.5); o.connect(g); g.connect(AC.destination); o.start(t + n[1]); o.stop(t + n[1] + 0.55); });
    } catch (e) {}
  }
  function ownSpeak(text) {
    try { var sy = global.speechSynthesis; if (!sy) return; sy.cancel(); var u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 0.9;
      var J = global.JMVoice && global.JMVoice.chosen && global.JMVoice.chosen(); var v = J && J.voice ? J.voice : (sy.getVoices() || []).filter(function (x) { return /^ko/i.test(x.lang); })[0]; if (v) u.voice = v;
      setTimeout(function () { sy.speak(u); }, 60); } catch (e) {}
  }

  // ── 보기 고르기(순수 함수 — 점검용으로 밖에도 내 줘요) ──
  // list: 전체 보기, correctId: 정답, n: 2|4 → 섞인 보기 배열(정답 포함). 헷갈리는 이웃(g 차이 1)은 모자랄 때만 써요.
  function makeChoices(list, correctId, n) {
    var cor = list.filter(function (x) { return x.id === correctId; })[0]; if (!cor) return [];
    var others = list.filter(function (x) { return x.id !== correctId; });
    var far = shuffle(others.filter(function (x) { return Math.abs(x.g - cor.g) >= 2; }));
    var near = shuffle(others.filter(function (x) { return Math.abs(x.g - cor.g) < 2; }));
    var need = Math.min(n, list.length) - 1, pickd;
    if (n === 2 && far.length === 0) pickd = near.slice(-1); // 2개일 때 먼 보기가 없으면 가장 달라 보이는 것
    else pickd = far.concat(near).slice(0, need);
    return shuffle([cor].concat(pickd));
  }

  // ── 바람 보기(js/wind-logic.js 단계 그대로: 낱말·말·색) ──
  var WL = global.JMWindLogic || null;
  function windList() { return WL ? WL.BANDS.map(function (b) { return { id: b.id, word: b.word, say: b.say, g: b.stage, stage: b.stage, color: b.color }; }) : []; }
  function windId(ms) { var b = WL && ms != null ? WL.bandOf(ms) : null; return b ? b.id : null; }

  // ── 기온·바람 보기 그림 = 날씨 장면(js/wx-scene.js) ──
  // 기온 4칸은 그 느낌이 가장 잘 보이는 계절 풍경과 옷(더워요 여름 · 따뜻해요 봄 · 쌀쌀해요 가을 · 추워요 눈 오는 겨울). 바람 세기로 헷갈리지 않게 바람은 거의 없어요.
  var TPSCN = { hot: { season: 'summer', state: 'clear' }, warm: { season: 'spring', state: 'clear' }, cool: { season: 'autumn', state: 'clear' }, cold: { season: 'winter', state: 'snow' } };
  /** 보기 → 장면 값(순수 함수). season = 오늘 계절(바람 그림의 배경) */
  function sceneSpec(kind, id, season) {
    if (kind === 'tp') return TPSCN[id] ? { season: TPSCN[id].season, state: TPSCN[id].state, ms: 0.6, few: true } : null;
    var b = WL ? WL.BANDS.filter(function (x) { return x.id === id; })[0] : null;
    return b ? { season: season || 'spring', state: 'clear', ms: b.rep, few: true } : null;
  }

  /** 수준별 문제 한 벌(순수 함수 — 화면과 점검이 같이 써요). level 1|2|3, topic 'weather'|'temp'|'both'(쉬움·보통에서만),
   *  T = { wx, tp, wd }(정답 id, wd 는 없을 수 있음) → [{ kind:'wx'|'tp'|'wd', ans, choices:[보기...] }]
   *  쉬움 2장 · 보통 3장 · 어려움 4장(날씨 그림 4장 + 기온 4칸 낱말 + 바람 4단계 낱말). 보기는 늘 정답을 품어요. */
  function planQs(level, topic, T, T2) {
    var L = LEVELS[(levelNum(level) || 2) - 1], kinds = L.kinds ? L.kinds.slice() : topic === 'temp' ? ['tp'] : topic === 'both' ? ['wx', 'tp'] : ['wx'];
    if (!L.kinds && T && T.windy && kinds.indexOf('wx') >= 0) kinds.push('wd');   // 바람이 많이 부는 날(씽씽·휙휙)은 쉬움·보통에도 바람 문제
    var qs = [];
    kinds.forEach(function (k) {
      var list = k === 'wx' ? WX : k === 'tp' ? TP : windList(), ans = T && T[k];
      if (k === 'wd' && (!ans || !list.length)) return;   // 오늘 풍속을 모르면 바람 문제는 빼요
      var ch = makeChoices(list, ans, L.n);
      if (ch.length) qs.push({ kind: k, ans: ans, choices: ch });
    });
    return qs;
  }

  function open(container, options) {
    options = options || {}; WL = global.JMWindLogic || WL;
    var set = loadSet();
    var optLevel = levelNum(options.level);
    var st = { level: optLevel || loadLevel() || (set.n === 2 ? 1 : 2), picking: false, qs: [], qi: 0, q: null, wrong: 0, solved: false, closed: false, timers: [], done: false, hits: 0 };
    var root = document.createElement('div');
    root.className = 'jmwq'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '오늘 날씨 고르기');
    root.innerHTML =
      '<div class="wq-stage">' +
      '<header class="wq-head">' +
      '<button type="button" class="wq-gear" data-act="settings" aria-label="교사 설정"><svg viewBox="0 0 24 24" fill="none" stroke="#5A6A78" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button>' +
      '<div class="wq-title"><span class="wq-q" aria-live="polite"></span><span class="wq-dots"></span></div>' +
      '<button type="button" class="wq-round" data-act="say" aria-label="다시 듣기">' + SAY_SVG + '</button>' +
      '<button type="button" class="wq-round" data-act="close" aria-label="닫기">' + X_SVG + '</button>' +
      '</header>' +
      '<div class="wq-tag" hidden></div>' +
      '<main class="wq-main"><div class="wq-cards"></div></main>' +
      '<div class="wq-info" hidden></div>' +
      '<footer class="wq-foot">' +
      '<button type="button" class="wq-small" data-act="again">다시 하기</button>' +
      '<button type="button" class="wq-small wq-lvbtn" data-act="levels"><span class="wq-lvt"></span> 수준 바꾸기</button>' +
      '<span class="wq-grow"></span>' +
      '<button type="button" class="wq-big" data-act="next" hidden>다음</button>' +
      '</footer>' +
      '<div class="wq-praise" hidden></div><div class="wq-pick" hidden></div><div class="wq-panel" hidden></div>' +
      '</div>';
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    container.appendChild(root);
    var stage = root.querySelector('.wq-stage');
    var $ = function (sel) { return root.querySelector(sel); };
    function fit() {
      var w = root.clientWidth, h = root.clientHeight; if (!w || !h) return;
      // 폰·작은 창(너비 760 미만 또는 높이 560 미만)에서는 16:9 무대를 줄이지 않고 화면에 맞게 다시 짜요(단추가 56px 아래로 작아지지 않게)
      var compact = w < 760 || h < 560; root.classList.toggle('wq-compact', compact);
      if (compact) { stage.style.transform = ''; return; }
      var s = Math.min(w / 1920, h / 1080); stage.style.transform = 'translate(' + ((w - 1920 * s) / 2) + 'px,' + ((h - 1080 * s) / 2) + 'px) scale(' + s + ')';
    }
    var ro = global.ResizeObserver ? new ResizeObserver(fit) : null; if (ro) ro.observe(root); else global.addEventListener('resize', fit); fit();

    function speak(t) { if (!t) return; if (options.speak) { try { options.speak(t); } catch (e) {} } else ownSpeak(t); }
    function chime() { if (options.chime) { try { options.chime(); } catch (e) {} } else if (!options.speak) ownChime(); }
    function later(fn, ms) { var t = setTimeout(function () { if (!st.closed) fn(); }, ms); st.timers.push(t); return t; }
    function clearTimers() { st.timers.forEach(clearTimeout); st.timers = []; }

    // ── 오늘의 정답(실제 날씨) / 연습 날씨 ──
    function today() {
      var s = options.slot || {};
      var wx = STATE2WX[s.state] || 'clear';
      var t = options.feels != null ? options.feels : s.temp;
      var tp = options.tp && TPI[options.tp] ? options.tp : tempCat(t);   // options.tp = 옷차림 창이 고른 4칸(있으면 그대로)
      var ms = options.wind != null && windId(+options.wind) ? +options.wind : (WL ? WL.readWind(global) : null);   // 상황판이 이미 가진 풍속만 읽어요(새 호출 없음)
      return { wx: wx, temp: s.temp == null ? null : s.temp, feels: options.feels == null ? null : options.feels, tp: tp || 'cool', wd: windId(ms), ms: ms, windy: !!(WL && ms != null && WL.bandOf(ms) && WL.bandOf(ms).stage >= 2) };
    }
    function target() {
      var T = today();
      if (!set.practice) return T;
      var wx = rnd(WX).id, tp = rnd(TP).id, wl = windList();
      return { wx: wx, temp: null, feels: null, tp: tp, wd: wl.length ? rnd(wl).id : null, ms: null, practice: true };
    }

    function buildQs() {
      var T = target();
      return planQs(st.level, set.topic, T).map(function (q) { q.T = T; return q; });
    }

    function restart() {
      clearTimers(); hidePraise(); $('.wq-panel').hidden = true;
      st.qs = buildQs(); st.qi = 0; st.hits = 0; st.done = false;
      var tag = $('.wq-tag'); tag.hidden = !set.practice; tag.textContent = '연습 날씨 · 아무 날씨나 나와요';
      $('.wq-lvt').textContent = LEVELS[st.level - 1].name;
      usage('open-L' + st.level + '-' + set.topic);
      showQ();
    }

    // ── 수준 고르기(큰 그림 단추 3개 · 지난번 수준 표시 · 이 기기에 기억) ──
    function levelPics(L) {
      var ids = L.n === 2 ? ['clear', 'rain'] : L.n === 3 ? ['clear', 'cloudy', 'rain'] : ['clear', 'mostly_cloudy', 'cloudy', 'rain'];
      return ids.map(function (id) { return '<img src="' + esc(V(WXI[id].icon)) + '" alt="">'; }).join('');
    }
    function showPick() {
      clearTimers(); hidePraise(); $('.wq-panel').hidden = true; st.picking = true; root.classList.add('wq-picking');
      var last = loadLevel() || st.level;
      $('.wq-q').textContent = '어떤 수준으로 할까요?'; $('.wq-dots').innerHTML = ''; $('.wq-info').hidden = true; $('.wq-big').hidden = true;
      var p = $('.wq-pick');
      p.innerHTML = '<div class="wq-pick-row">' + LEVELS.map(function (L) {
        var extra = L.num === 3 ? '<span class="wq-lvx">' + (TP[0] ? scnHtml('tp', TP[0], 'wq-lvxs') : '') + (windList()[2] ? scnHtml('wd', windList()[2], 'wq-lvxs') : '') + '</span>' : '';
        return '<button type="button" class="wq-lvl' + (L.num === last ? ' last' : '') + '" data-act="lvl" data-v="' + L.num + '" aria-label="' + esc(L.name + '. ' + L.sub) + '">' +
          (L.num === last ? '<i class="wq-mark">지난번</i>' : '') +
          '<span class="wq-lvp n' + L.n + '">' + levelPics(L) + '</span>' + extra + '<span class="wq-lvn">' + esc(L.name) + '</span><span class="wq-lvs">' + esc(L.sub) + '</span></button>';
      }).join('') + '</div>';
      p.hidden = false; paintScn(p); var lb = p.querySelector('.wq-lvl.last'); if (lb && lb.focus) { try { lb.focus({ preventScroll: true }); } catch (e) {} }
      later(function () { speak('어떤 수준으로 할까요? 쉬움 보통 어려움 중에 눌러요.'); }, 300);
      usage('pick-open');
    }
    function choose(n) {
      n = levelNum(n); if (!n) return;
      st.level = n; saveLevel(n); st.picking = false; root.classList.remove('wq-picking'); $('.wq-pick').hidden = true; $('.wq-pick').innerHTML = '';
      usage('level-' + LEVELS[n - 1].id); restart();
    }

    function qText(q) { return q.kind === 'wx' ? '오늘 날씨는 어때요?' : q.kind === 'tp' ? '오늘 기온은 어때요?' : '오늘 바람은 어때요?'; }
    // 장면 칸: 먼저 멈춘 작은 그림을 넣고(바람 = 작은 풍경 · 기온 = 온도계), 장면 파일을 받으면 그 자리에 움직이는 장면을 그려요
    var season = null;
    function scnHtml(kind, c, cls) {
      var A = global.JMWindArt;
      return '<span class="wq-scn ' + (cls || '') + '" data-scn="' + kind + '"><span class="wq-scnb" data-id="' + esc(c.id) + '">' + (kind === 'tp' ? c.svg : A && A.mini ? A.mini({ stage: c.stage }, { animated: false }) : '') + '</span>' +
        (kind === 'tp' ? '<span class="wq-th">' + c.plain + '</span>' : '') + '</span>';
    }
    function paintScn(el) {
      if (season === null || !global.JMWxScene || !global.JMWxScene.card) return;
      el.querySelectorAll('.wq-scn:not(.on)').forEach(function (s) {
        var b = s.querySelector('.wq-scnb'), spec = sceneSpec(s.dataset.scn, b.dataset.id, season);
        if (spec) { s.classList.add('on'); global.JMWxScene.card(b, spec); }
      });
    }
    if (typeof global.JMWxSceneLoad === 'function') global.JMWxSceneLoad().then(function (v) { season = v || 'spring'; if (!st.closed) paintScn(root); }).catch(function () {});
    function cardHtml(kind, c) {
      var A = global.JMAnimCards, wxImg = kind === 'wx' ? '<img src="' + esc(V(c.icon)) + '" alt="">' : '';   // 날씨 그림은 느리게 움직이는 그림(맑음 햇살·구름 흐름·비·눈)으로 감싸요
      var pic = kind === 'wx' ? (A && A.wx ? A.wx(c.id, wxImg, true) : wxImg) : scnHtml(kind, c);
      return '<button type="button" class="wq-card" data-k="' + esc(c.id) + '" aria-label="' + esc(c.say) + '"' + (kind === 'wd' && c.color ? ' style="--wc:' + esc(c.color) + '"' : '') + '>' + pic + '<span class="wq-w"' + (kind === 'wd' && c.color ? ' style="color:' + esc(c.color) + '"' : '') + '>' + esc(c.word) + '</span></button>';
    }
    function itemOf(kind, id) { return kind === 'wx' ? WXI[id] : kind === 'tp' ? TPI[id] : windList().filter(function (w) { return w.id === id; })[0]; }
    function showQ() {
      var q = st.q = st.qs[st.qi]; st.wrong = 0; st.solved = false;
      $('.wq-q').textContent = qText(q);
      $('.wq-info').hidden = true; $('.wq-big').hidden = true;
      var dots = ''; if (st.qs.length > 1) for (var i = 0; i < st.qs.length; i++) dots += '<span class="wq-dot' + (i < st.qi ? ' done' : i === st.qi ? ' on' : '') + '"></span>';
      $('.wq-dots').innerHTML = dots;
      var box = $('.wq-cards'); box.className = 'wq-cards n' + q.choices.length;
      box.innerHTML = q.choices.map(function (c) { return cardHtml(q.kind, c); }).join(''); paintScn(box);
      later(function () { speak(qText(q) + ' 알맞은 그림을 눌러요.'); }, 350);
    }

    function pick(id, btn) {
      var q = st.q; if (!q || st.solved || st.closed) return;
      if (id === q.ans) {
        st.solved = true; st.hits++;
        box().querySelectorAll('.wq-card').forEach(function (c) { if (c !== btn) c.classList.add('off'); });
        btn.classList.add('right');
        var item = itemOf(q.kind, id);
        chime();
        showPraise(rnd(PRAISE), item.say);
        usage('right-' + q.kind + (st.wrong ? '-retry' : ''));
        var say = rnd(PRAISE) + ' 오늘은 ' + item.say + '.';
        speak(say);
        showInfo(q);
        later(function () {
          var more = st.qi < st.qs.length - 1;
          var nb = $('.wq-big'); nb.textContent = more ? '다음 문제' : '한 번 더 하기'; nb.dataset.more = more ? '1' : ''; nb.hidden = false; nb.classList.add('glow');
          if (!more) { st.done = true; usage('done'); }
        }, 900);
      } else {
        if (btn.classList.contains('shake')) return; /* 같은 카드를 빠르게 두 번 톡 눌러도 한 번만 틀린 걸로 세요 */
        st.wrong++;
        btn.classList.add('shake'); setTimeout(function () { btn.classList.remove('shake'); }, 600);
        showPraise(rnd(SOFT), '', true);
        usage('wrong-' + q.kind);
        speak('다시 해 봐요.');
        if (set.hint && st.wrong >= 2) { var c = box().querySelector('.wq-card[data-k="' + q.ans + '"]'); if (c) c.classList.add('hint'); }
      }
    }
    function box() { return $('.wq-cards'); }

    function showInfo(q) {
      var T = q.T, w = WXI[T.wx], i = $('.wq-info'), parts = [];
      if (T.practice) parts.push('<span class="wq-chip">연습 날씨예요</span>');
      else {
        parts.push('<span class="wq-chip"><img src="' + esc(V(w.icon)) + '" alt="">오늘은 ' + esc(w.say) + '</span>');
        if (options.dustBad) parts.push('<span class="wq-chip">공기는 나빠요 · 마스크를 써요</span>');
        if (T.wd && T.ms != null && q.kind === 'wd') parts.push('<span class="wq-chip">바람은 ' + esc(itemOf('wd', T.wd).word) + ' · ' + esc(WL.fmtMs(T.ms)) + ' m/s</span>');
        if (T.temp != null) parts.push('<span class="wq-chip">지금 ' + T.temp + '°' + (T.feels != null && T.feels !== T.temp ? ' <small>체감 ' + T.feels + '°</small>' : '') + ' · ' + esc(TPI[T.tp].say) + '</span>');
      }
      i.innerHTML = parts.join(''); i.hidden = false;
    }

    // ── 칭찬 ──
    function hidePraise() { var p = $('.wq-praise'); p.hidden = true; p.innerHTML = ''; }
    function showPraise(text, sub, soft) {
      var p = $('.wq-praise'); p.innerHTML = ''; p.hidden = false;
      if (!soft) for (var i = 0; i < 46; i++) { var c = document.createElement('i'); c.style.left = (Math.random() * 100) + '%'; c.style.background = CONF[i % CONF.length]; c.style.animationDelay = (Math.random() * 0.5) + 's'; c.style.animationDuration = (1.5 + Math.random() * 0.9) + 's'; p.appendChild(c); }
      var b = document.createElement('div'); b.className = 'wq-bubble' + (soft ? ' soft' : ''); b.innerHTML = (sub ? '<small>' + esc(sub) + '</small>' : '') + esc(text);
      b.style.left = '50%'; b.style.top = soft ? '168px' : '300px'; b.style.transform = 'translateX(-50%)'; p.appendChild(b);
      later(hidePraise, soft ? 1300 : 2600);
    }

    // ── 설정(선생님) ──
    function openSettings() {
      var seg = function (key, val, label) { return '<button type="button" class="wq-opt' + (set[key] === val ? ' on' : '') + '" data-set="' + key + '" data-v="' + val + '">' + label + '</button>'; };
      $('.wq-panel').innerHTML = '<div class="wq-panel-box"><h3>선생님 설정 <small>이 기기에만 저장돼요</small></h3>' +
        '<div class="wq-row"><b>수준</b>' + LEVELS.map(function (L) { return '<button type="button" class="wq-opt' + (st.level === L.num ? ' on' : '') + '" data-act="lvl" data-v="' + L.num + '">' + L.name + ' · ' + L.sub + '</button>'; }).join('') + '</div>' +
        '<div class="wq-row"><b>문제</b>' + seg('topic', 'weather', '날씨') + seg('topic', 'temp', '기온') + seg('topic', 'both', '날씨 + 기온') + '</div>' +
        '<div class="wq-row"><b>날씨</b>' + seg('practice', false, '오늘 실제 날씨') + seg('practice', true, '아무 날씨나(연습)') + '</div>' +
        '<div class="wq-row"><b>힌트</b>' + seg('hint', true, '두 번 틀리면 정답 카드가 반짝') + seg('hint', false, '끄기') + '</div>' +
        '<div class="wq-panel-foot"><button type="button" class="wq-small" data-act="panelclose">닫기</button></div></div>';
      $('.wq-panel').hidden = false;
    }
    function boolOr(v) { return v === 'true' ? true : v === 'false' ? false : (isNaN(+v) ? v : +v); }

    root.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !root.contains(b)) return;
      if (b.classList.contains('wq-card')) { pick(b.dataset.k, b); return; }
      if (b.dataset.set) { set[b.dataset.set] = boolOr(b.dataset.v); saveSet(set); restart(); openSettings(); return; }
      var a = b.dataset.act;
      if (a === 'close') close();
      else if (a === 'lvl') choose(b.dataset.v);
      else if (a === 'levels') showPick();
      else if (a === 'say') { if (st.picking) speak('어떤 수준으로 할까요? 쉬움 보통 어려움 중에 눌러요.'); else if (st.q) speak(qText(st.q) + ' 알맞은 그림을 눌러요.'); }
      else if (a === 'settings') openSettings();
      else if (a === 'panelclose') $('.wq-panel').hidden = true;
      else if (a === 'again') { if (st.picking) return; restart(); }
      else if (a === 'next') { b.classList.remove('glow'); if (b.dataset.more) { st.qi++; showQ(); } else restart(); }
    });
    function onKey(e) { if (e.key === 'Escape') { var p = $('.wq-panel'); if (!p.hidden) p.hidden = true; else close(); } }
    document.addEventListener('keydown', onKey);

    function close() {
      if (st.closed) return; st.closed = true; clearTimers();
      try { if (global.speechSynthesis) global.speechSynthesis.cancel(); } catch (e) {}
      document.removeEventListener('keydown', onKey); if (ro) ro.disconnect(); else global.removeEventListener('resize', fit);
      root.remove(); if (options.onClose) options.onClose();
    }

    if (optLevel) restart(); else showPick();   // options.level 이 있으면 고르기 없이 바로, 없으면 큰 그림 단추로 수준 먼저
    return { close: close, restart: restart, root: root, choose: choose, state: function () { return { level: st.level, picking: st.picking, set: set, q: st.q && { kind: st.q.kind, ans: st.q.ans, choices: st.q.choices.map(function (c) { return c.id; }) }, solved: st.solved, wrong: st.wrong }; } };
  }

  global.JMWeatherQuiz = { open: open, makeChoices: makeChoices, planQs: planQs, sceneSpec: sceneSpec, LEVELS: LEVELS, levelNum: levelNum, LEVEL_KEY: LVK, windList: windList, windId: windId, WX: WX, TP: TP, tempCat: tempCat, STATE2WX: STATE2WX };
})(window);
