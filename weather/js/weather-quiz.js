/*
 * weather-quiz.js — 「오늘 날씨 고르기」 (서울정문학교 정문학교 상황판 · 전자칠판 16:9)
 * ------------------------------------------------------------
 *   JMWeatherQuiz.open(container, {
 *     slot:  { state, word, icon, temp },   // 상황판 '지금' 칸(실제 오늘 날씨) — 정답이 여기서 정해져요
 *     feels: 체감온도(°C) 또는 null,         // 있으면 기온 문제에서 체감온도를 써요(옷차림과 같은 구간)
 *     speak: function (text) {},            // 상황판 음성(소리·음성 설정을 따라요). 없으면 브라우저 음성
 *     chime: function () {},                // 칭찬 소리
 *     onClose
 *   }) → { close, restart, state }
 *
 * 문제: ① 오늘 날씨는 어때요?(맑음·구름 많음·흐림·비·눈)  ② 오늘 기온은 어때요?(더워요·따뜻해요·시원해요·추워요)
 * 정답은 오늘 실제 날씨에서 자동으로 정해지고, 보기 그림은 섞여서 매번 자리가 바뀌어요. 틀려도 벌은 없어요(다시 해 봐요).
 * 선생님: 왼쪽 위 톱니 = 설정(보기 2개/4개 · 문제 종류 · 연습 날씨 · 힌트). 설정은 이 기기에만 저장돼요.
 * 이름은 모두 .jmwq / wq- 로 시작해요.
 */
(function (global) {
  'use strict';
  var LSK = 'jm-weather.wxQuiz';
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

  // ── 기온 보기: 옷차림과 같은 구간(28° 더움 · 20° 따뜻 · 12° 시원 · 그 아래 추움)
  function therm(color, fill, extra) {
    return '<svg viewBox="0 0 120 160" aria-hidden="true"><rect x="46" y="8" width="28" height="104" rx="14" fill="#FFF" stroke="#8A97A3" stroke-width="5"/>' +
      '<circle cx="60" cy="126" r="26" fill="' + color + '" stroke="#8A97A3" stroke-width="5"/>' +
      '<rect x="53" y="' + fill + '" width="14" height="' + (126 - fill) + '" rx="7" fill="' + color + '"/>' + (extra || '') + '</svg>';
  }
  var TP = [
    { id: 'hot', word: '더워요', say: '더워요', g: 0, svg: therm('#E5484D', 22, '<g stroke="#F6A623" stroke-width="5" stroke-linecap="round"><path d="M96 22v12M108 28l-8 9M84 28l8 9"/></g><path d="M100 70q6 9 0 14q-6-5 0-14z" fill="#5BC0F0"/>') },
    { id: 'warm', word: '따뜻해요', say: '따뜻해요', g: 1, svg: therm('#F59A3C', 52, '<circle cx="98" cy="30" r="12" fill="#FFD45C"/>') },
    { id: 'cool', word: '시원해요', say: '시원해요', g: 2, svg: therm('#4FB3E8', 84, '<g stroke="#7FD0F0" stroke-width="5" stroke-linecap="round" fill="none"><path d="M86 34q8-6 16 0t16 0"/><path d="M86 48q8-6 16 0t16 0"/></g>') },
    { id: 'cold', word: '추워요', say: '추워요', g: 3, svg: therm('#2F6FD8', 108, '<g stroke="#2F6FD8" stroke-width="5" stroke-linecap="round"><path d="M100 22v28M88 36h24M91 27l18 18M109 27l-18 18"/></g>') }
  ];
  var TPI = {}; TP.forEach(function (t) { TPI[t.id] = t; });
  function tempCat(t) { return t == null ? null : t >= 28 ? 'hot' : t >= 20 ? 'warm' : t >= 12 ? 'cool' : 'cold'; }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }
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

  function open(container, options) {
    options = options || {};
    var set = loadSet();
    var st = { qs: [], qi: 0, q: null, wrong: 0, solved: false, closed: false, timers: [], done: false, hits: 0 };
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
      '<span class="wq-grow"></span>' +
      '<button type="button" class="wq-big" data-act="next" hidden>다음</button>' +
      '</footer>' +
      '<div class="wq-praise" hidden></div><div class="wq-panel" hidden></div>' +
      '</div>';
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    container.appendChild(root);
    var stage = root.querySelector('.wq-stage');
    var $ = function (sel) { return root.querySelector(sel); };
    function fit() { var w = root.clientWidth, h = root.clientHeight; if (!w || !h) return; var s = Math.min(w / 1920, h / 1080); stage.style.transform = 'translate(' + ((w - 1920 * s) / 2) + 'px,' + ((h - 1080 * s) / 2) + 'px) scale(' + s + ')'; }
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
      return { wx: wx, temp: s.temp == null ? null : s.temp, feels: options.feels == null ? null : options.feels, tp: tempCat(t) || 'cool' };
    }
    function target() {
      var T = today();
      if (!set.practice) return T;
      var wx = rnd(WX).id, tp = rnd(TP).id;
      return { wx: wx, temp: null, feels: null, tp: tp, practice: true };
    }

    function buildQs() {
      var T = target(), qs = [];
      if (set.topic !== 'temp') qs.push({ kind: 'wx', ans: T.wx, T: T });
      if (set.topic !== 'weather') qs.push({ kind: 'tp', ans: T.tp, T: T });
      return qs;
    }

    function restart() {
      clearTimers(); hidePraise(); $('.wq-panel').hidden = true;
      st.qs = buildQs(); st.qi = 0; st.hits = 0; st.done = false;
      var tag = $('.wq-tag'); tag.hidden = !set.practice; tag.textContent = '연습 날씨 · 아무 날씨나 나와요';
      usage('open-' + set.n + '-' + set.topic);
      showQ();
    }

    function qText(q) { return q.kind === 'wx' ? '오늘 날씨는 어때요?' : '오늘 기온은 어때요?'; }
    function showQ() {
      var q = st.q = st.qs[st.qi]; st.wrong = 0; st.solved = false;
      $('.wq-q').textContent = qText(q);
      $('.wq-info').hidden = true; $('.wq-big').hidden = true;
      var dots = ''; if (st.qs.length > 1) for (var i = 0; i < st.qs.length; i++) dots += '<span class="wq-dot' + (i < st.qi ? ' done' : i === st.qi ? ' on' : '') + '"></span>';
      $('.wq-dots').innerHTML = dots;
      var list = q.kind === 'wx' ? WX : TP;
      q.choices = makeChoices(list, q.ans, set.n);
      var box = $('.wq-cards'); box.className = 'wq-cards n' + q.choices.length;
      box.innerHTML = q.choices.map(function (c) {
        var pic = q.kind === 'wx' ? '<img src="' + esc(V(c.icon)) + '" alt="">' : '<span class="wq-svg">' + c.svg + '</span>';
        return '<button type="button" class="wq-card" data-k="' + c.id + '" aria-label="' + esc(c.say) + '">' + pic + '<span class="wq-w">' + esc(c.word) + '</span></button>';
      }).join('');
      later(function () { speak(qText(q) + ' 알맞은 그림을 눌러요.'); }, 350);
    }

    function pick(id, btn) {
      var q = st.q; if (!q || st.solved || st.closed) return;
      if (id === q.ans) {
        st.solved = true; st.hits++;
        box().querySelectorAll('.wq-card').forEach(function (c) { if (c !== btn) c.classList.add('off'); });
        btn.classList.add('right');
        var item = (q.kind === 'wx' ? WXI : TPI)[id];
        chime();
        showPraise(rnd(PRAISE), item.say);
        usage('right-' + q.kind + (st.wrong ? '-retry' : ''));
        var say = rnd(PRAISE) + ' ' + (q.kind === 'wx' ? '오늘은 ' : '오늘은 ') + item.say + '.';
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
        '<div class="wq-row"><b>보기 수</b>' + seg('n', 4, '4개 (보통)') + seg('n', 2, '2개 (쉬움)') + '</div>' +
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
      else if (a === 'say') { if (st.q) speak(qText(st.q) + ' 알맞은 그림을 눌러요.'); }
      else if (a === 'settings') openSettings();
      else if (a === 'panelclose') $('.wq-panel').hidden = true;
      else if (a === 'again') restart();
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

    restart();
    return { close: close, restart: restart, root: root, state: function () { return { set: set, q: st.q && { kind: st.q.kind, ans: st.q.ans, choices: st.q.choices.map(function (c) { return c.id; }) }, solved: st.solved, wrong: st.wrong }; } };
  }

  global.JMWeatherQuiz = { open: open, makeChoices: makeChoices, WX: WX, TP: TP, tempCat: tempCat, STATE2WX: STATE2WX };
})(window);
