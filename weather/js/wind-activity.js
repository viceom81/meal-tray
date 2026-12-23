/*
 * wind-activity.js — 「바람 공부」 (서울정문학교 정문학교 상황판 · 날씨 자세히 「바람」 칸에서 열어요)
 * ------------------------------------------------------------
 *   JMWindAct.open(host, {
 *     wind:   오늘 풍속(m/s, 없으면 null → 오늘 칸은 숨기고 단계 그림만 보여 줘요),
 *     level:  시험 수준 1쉬움 · 2보통 · 3어려움 (또는 'easy'|'normal'|'hard') — 있으면 「시험 봐요」가 고르기 없이 바로 그 수준으로 시작, 없으면 고르기 화면,
 *     speak(text), chime(), onClose(), sheetUrl, base(그림 주소 앞부분, 기본 '' = 상황판 index.html 기준)   // 앱의 음성·칭찬 소리·학습지 주소를 그대로 이어요(없으면 자체 음성·소리)
 *   }) → { close, root }
 *   JMWindAct.read() → 상황판이 이미 가진 오늘 풍속(m/s) 또는 null (새 외부 호출 없음: WS_BOARD.detail.today.wsd → WEATHER_BOARD.current.windMs)
 *
 * 화면(수준별): ① 바람 보기(오늘 바람 그림·낱말 하나·풍속 막대, 단계 4칸을 눌러 비교)
 *   ② 공부해요 = 공통 단계 틀(JMLevelKit) 5단계: 쉬움 1 보기·2 그림 고르기 / 보통 3 약한→센·4 날아가요 / 어려움 5 안전 낱말 (보기 2·3·4장)
 *   ③ 시험 봐요 = 수준별 5문항(쉬움 보기 2장 · 보통 3장 · 어려움 4장) → 별 1~3개  ④ 학습지 = worksheet/wind-sheets.html
 * 문항·정답·경계는 wind-logic.js 한 곳, 그림은 wind-art.js. 흔들림은 css/wind-activity.css(움직임 줄이기·?fx=lite 에서는 정지 그림). 이름은 wa- 로 시작해요.
 * 기록: 시험 별은 localStorage 'jm.wind.quiz'(수준별 최고 별), 공부 단계는 틀의 'jm.level.wind'. 이름·사진은 저장하지 않아요.
 */
(function (global) {
  'use strict';
  var L = global.JMWindLogic || (typeof require === 'function' ? require('./wind-logic.js') : null);
  var A = global.JMWindArt || (typeof require === 'function' ? require('./wind-art.js') : null);
  var LSK = 'jm.wind.quiz';
  var V = function (u) { return global.APP_V ? u + '?v=' + global.APP_V : u; };
  var PRAISE = ['잘했어요!', '맞아요!', '멋져요!', '최고예요!'], SOFT = ['다시 해 봐요', '괜찮아요, 다시!', '천천히 봐요'];
  var CUR = { wind: null, speak: null, chime: null, onClose: null, seeN: 0, q: null };   // 공부 틀이 마지막으로 연 상황(틀은 한 번만 만들어서)

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }
  function reduced() {
    try { var cl = global.document && global.document.documentElement.classList; if (cl && (cl.contains('fx-lite') || cl.contains('mg-zoom'))) return true; return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }
  var anim = function () { return !reduced(); };
  var ART = function (spec, o) { return A.art(spec, o); };

  // ───────── 소리 ─────────
  function ownSpeak(t) { try { var s = global.speechSynthesis; if (!s || !t) return; s.cancel(); var u = new global.SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = 0.9; s.speak(u); } catch (e) {} }
  function ownChime() {
    try { var AC = global.AudioContext || global.webkitAudioContext, c = new AC(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; g.gain.value = 0.12; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.18); } catch (e) {}
  }
  function say(t) { if (!t) return; if (CUR.speak) { try { CUR.speak(t); } catch (e) {} } else ownSpeak(t); }
  function ding() { if (CUR.chime) { try { CUR.chime(); } catch (e) {} } else if (!CUR.speak) ownChime(); }
  function usage(type, detail) { try { global.document.dispatchEvent(new global.CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }

  // ───────── 문항을 화면 글자로(공부 단계와 시험이 같이 써요) ─────────
  function band(id) { for (var i = 0; i < L.BANDS.length; i++) if (L.BANDS[i].id === id) return L.BANDS[i]; return L.BANDS[1]; }
  function stemHtml(q) {
    var s = q.stem || {}, b = L.BANDS[s.stage == null ? 1 : s.stage];
    if (s.kind === 'scene') return '<div class="wa-stem">' + ART({ kind: 'scene', stage: s.stage, ms: s.ms }, { anim: anim() }) + '</div>';
    if (s.kind === 'flag') return '<div class="wa-stem wa-flagstem">' + ART({ kind: 'flag', stage: s.stage, ms: s.ms }, { anim: anim() }) + '</div>';
    if (s.kind === 'word') return '<div class="wa-stem wa-wordstem"><span class="wa-big" style="color:' + b.color + '">' + esc(b.word) + '</span><span class="wa-ic">' + A.mini({ stage: s.stage }, { animated: anim() }) + '</span></div>';
    if (s.kind === 'order') return '<div class="wa-stem wa-orderstem"><span class="wa-ic">' + A.mini({ stage: s.stage }, { animated: anim() }) + '</span><span class="wa-big" style="color:' + b.color + '">' + esc(b.word) + '</span><span class="wa-arr" aria-hidden="true">➜</span><span class="wa-qm" aria-hidden="true">?</span></div>';
    return '';
  }
  // 보기 카드 그림: 글자·기호 대신 움직이는 작은 장면(JMWindArt.mini). 단계 보기는 그 단계의 풍경, 물건·행동은 센 바람 속 그 장면. 움직임 줄이기·fx-lite·mg-zoom 이면 같은 모양의 정지 그림
  function optPic(o, q) {
    var a = o.art; if (!a) return '';
    if (o.stage != null && (a.kind === 'lines' || a.kind === 'flag' || a.kind === 'scene')) return A.mini({ stage: o.stage }, { animated: anim() });
    if (A.MINI_ITEMS.indexOf(a.kind) >= 0) return A.mini({ item: a.kind, stage: q && q.stage != null ? q.stage : undefined }, { animated: anim() });
    return ART(a, { anim: false });
  }
  function optColor(o) { return o.stage != null && o.label ? L.BANDS[o.stage].color : ''; }
  function kitOptions(q) { return q.options.map(function (o) { return { id: o.id, label: o.label || '', say: o.say || o.label, pic: optPic(o, q), color: optColor(o) || undefined }; }); }

  // ───────── 공부 단계(공통 틀) ─────────
  var KIT = null;
  function getKit() {
    if (KIT || !global.JMLevelKit || !global.JMLevelKit.create) return KIT;
    KIT = global.JMLevelKit.create({
      id: 'wind', name: '바람 공부', icon: '🌬',   // group 을 빼서 틀이 스스로 등록하지 않아요(등록은 activities.js 한 줄)
      levels: L.STUDY.map(function (s, i) { return { id: s.id, name: s.name + ' · ' + L.TIERS[s.tier].name, icon: s.icon }; }),
      today: function () { var d = new Date(), p = function (x) { return (x < 10 ? '0' : '') + x; }; return { date: d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()), wind: CUR.wind }; },
      stimulus: function () { var q = CUR.q; return q ? { text: q.title, say: q.say } : { text: '바람 공부', say: '바람 공부' }; },
      buildQuestion: function (level) {
        var S = L.STUDY[level - 1], T = L.TIERS[S.tier], inf = CUR.wind != null ? L.info(CUR.wind) : null, stage = Math.floor(Math.random() * 4);
        if (S.type === 'see' && inf && CUR.seeN++ % 2 === 0) stage = inf.stage;   // 보기: 첫 번째는 오늘 바람, 다음엔 다른 바람
        var q = L.make(S.type, stage, T.n); CUR.q = q;
        return { answer: q.answer, prompt: q.prompt, options: kitOptions(q), stageHtml: stemHtml(q) };
      },
      speak: function (t) { say(t); }, chime: function () { ding(); },
      onClose: function () { if (CUR.afterStudy) { var f = CUR.afterStudy; CUR.afterStudy = null; f(); } }
    });
    return KIT;
  }

  // ───────── 시험 기록 ─────────
  function loadBest() { try { var v = JSON.parse(global.localStorage.getItem(LSK) || 'null'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } }
  function saveBest(id, stars) { try { var b = loadBest(); if (!(b[id] >= stars)) { b[id] = stars; global.localStorage.setItem(LSK, JSON.stringify(b)); } } catch (e) {} }
  function starsSvg(n, total) {
    var out = '';
    for (var i = 0; i < (total || 3); i++) out += '<svg viewBox="0 0 24 24" class="wa-star' + (i < n ? ' on' : '') + '" aria-hidden="true"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.2 1.2-6.5L2.5 9.5l6.6-.9z" stroke-linejoin="round"/></svg>';
    return '<span class="wa-stars" role="img" aria-label="별 ' + n + '개">' + out + '</span>';
  }

  // ───────── 열기 ─────────
  function open(host, opts) {
    opts = opts || {}; host = host || global.document.body;
    var doc = global.document, wind = opts.wind != null && L.info(opts.wind) ? +opts.wind : null;
    CUR.wind = wind; CUR.speak = opts.speak || null; CUR.chime = opts.chime || null; CUR.onClose = opts.onClose || null; CUR.seeN = 0;
    var today = wind != null ? L.info(wind) : null;
    var st = { sel: today ? today.stage : 1, closed: false, timers: [], quiz: null, qlevel: opts.level != null && opts.level !== '' ? opts.level : null };
    var root = doc.createElement('div'); root.className = 'wa-root'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', '바람 공부');
    var face = function (muni) { return V((opts.base || '') + 'img/people/person_mild' + (muni ? '_muni' : '') + '.png'); };
    root.innerHTML =
      '<div class="wa-top"><button type="button" class="wa-back" data-a="close" aria-label="뒤로"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>뒤로</button>' +
      '<div class="wa-title"><span>바람</span></div><button type="button" class="wa-x" data-a="close" aria-label="닫기">✕</button></div>' +
      '<div class="wa-main"><button type="button" class="wa-hero" data-a="say" aria-label="바람 그림 · 누르면 읽어 줘요"></button>' +
      '<div class="wa-info"><div class="wa-alert" hidden></div><div class="wa-wordrow"><span class="wa-badge" hidden>오늘</span><button type="button" class="wa-word" data-a="say"></button></div><div class="wa-ms"></div>' +
      '<div class="wa-gauge"></div><div class="wa-tell"></div>' +
      '<div class="wa-chips" role="group" aria-label="바람 단계 고르기"></div>' +
      '<div class="wa-chars" aria-hidden="false"><figure><img src="' + esc(face(false)) + '" alt="정이"><figcaption>정이</figcaption></figure><figure><img src="' + esc(face(true)) + '" alt="무니"><figcaption>무니</figcaption></figure></div></div></div>' +
      '<div class="wa-acts" role="group" aria-label="할 일 고르기"><button type="button" class="wa-act study" data-a="study"><span class="i" aria-hidden="true">📖</span><span>공부해요</span></button>' +
      '<button type="button" class="wa-act quiz" data-a="quiz"><span class="i" aria-hidden="true">⭐</span><span>시험 봐요</span></button>' +
      '<button type="button" class="wa-act sheet" data-a="sheet"><span class="i" aria-hidden="true">📝</span><span>학습지</span></button></div>' +
      '<div class="wa-pane" hidden></div>';
    host.appendChild(root);
    function $(s) { return root.querySelector(s); }
    function later(fn, ms) { var t = setTimeout(function () { if (!st.closed) fn(); }, ms); st.timers.push(t); return t; }
    function clearTimers() { st.timers.forEach(clearTimeout); st.timers = []; }

    // ── 바람 보기 ──
    // 큰 그림: 날씨 창과 같은 장면(js/wx-scene.js, 오늘 계절). 아직 못 받았거나 이 화면만 따로 열었으면 예전 그림(wind-art.js)
    var season = null;
    function hero(b, ms) {
      var h = $('.wa-hero'); h.setAttribute('aria-label', '바람 그림 ' + b.word + ' · 누르면 읽어 줘요');
      if (season && global.JMWxScene && global.JMWxScene.card) { global.JMWxScene.card(h, { season: season, state: 'clear', ms: ms }); return; }
      h.innerHTML = ART({ kind: 'scene', stage: st.sel, ms: ms }, { anim: anim(), label: '바람 그림 ' + b.word });
      if (season === null && typeof global.JMWxSceneLoad === 'function') { season = ''; global.JMWxSceneLoad().then(function (s) { season = s || 'spring'; if (!st.closed) render(); }).catch(function () {}); }
    }
    function render() {
      var b = L.BANDS[st.sel], isToday = today && today.stage === st.sel, ms = isToday ? today.ms : b.rep;
      root.setAttribute('data-s', st.sel);
      hero(b, ms);
      var w = $('.wa-word'); w.textContent = b.word; w.style.color = b.color; w.setAttribute('aria-label', b.word + ' · 누르면 읽어 줘요');
      $('.wa-badge').hidden = !isToday;
      $('.wa-ms').innerHTML = isToday ? '<b>' + esc(L.fmtMs(today.ms)) + '</b> m/s <small>오늘 바람</small>' : '<b>' + esc(b.range) + '</b> m/s';
      $('.wa-gauge').innerHTML = ART({ kind: 'gauge', ms: ms }, { label: '풍속 막대 ' + L.fmtMs(ms) + ' m/s' });
      var al = $('.wa-alert'); al.hidden = !(isToday && today.severe); al.textContent = '아주 위험! 밖에 나가지 않아요';
      $('.wa-tell').textContent = b.meaning;
      $('.wa-chips').innerHTML = L.BANDS.map(function (x) {
        return '<button type="button" class="wa-chip' + (x.stage === st.sel ? ' on' : '') + '" data-a="chip" data-v="' + x.stage + '" style="--c:' + x.color + ';--bg:' + x.bg + '" aria-pressed="' + (x.stage === st.sel) + '"><span class="ic">' + A.mini({ stage: x.stage }, { animated: anim(), label: '바람 ' + x.word }) + '</span><span class="tx">' + esc(x.word) + '</span>' + (today && today.stage === x.stage ? '<i class="td">오늘</i>' : '') + '</button>';
      }).join('');
    }
    function sayBand() { var b = L.BANDS[st.sel]; say(today && today.stage === st.sel ? '오늘 바람은 ' + b.say + '. ' + L.fmtMs(today.ms) + ' 미터.' : b.say + '.'); }

    // ── 시험 ──
    function quizPick() {
      var best = loadBest();
      pane('<div class="wa-qbox"><h2>시험 봐요</h2><p class="wa-sub">그림이 몇 장 나올까요?</p><div class="wa-lvgrid">' + L.TIERS.map(function (t) {
        return '<button type="button" class="wa-lv" data-a="qstart" data-v="' + t.id + '"><b>' + esc(t.name) + '</b><span class="n">그림 ' + t.n + '장</span>' + starsSvg(best[t.id] || 0, 3) + '</button>';
      }).join('') + '</div><button type="button" class="wa-small" data-a="paneclose">닫기</button></div>', 'pick');
      say('시험이에요. 쉬움 보통 어려움 중에 골라요.');
    }
    function pane(html, cls) { var p = $('.wa-pane'); p.className = 'wa-pane ' + (cls || ''); p.innerHTML = html; p.hidden = false; root.classList.add('wa-paned'); }
    function paneClose() { var p = $('.wa-pane'); p.hidden = true; p.innerHTML = ''; root.classList.remove('wa-paned'); st.quiz = null; clearTimers(); }
    function quizStart(level) {
      var T = L.tierOf(level), Q = L.buildQuiz(T.id, null, today ? today.stage : null);
      st.quiz = { T: T, qs: Q.questions, i: 0, first: 0, wrong: 0, solved: false, mark: [] };
      usage('wind_quiz', 'start-' + T.id); quizShow();
    }
    function dots() {
      var z = st.quiz; return '<div class="wa-dots" role="img" aria-label="' + (z.i + 1) + '번째 문제">' + z.qs.map(function (q, i) { return '<i class="' + (i < z.i ? 'done ' + (z.mark[i] ? 'ok' : 'tr') : i === z.i ? 'now' : '') + '"></i>'; }).join('') + '</div>';
    }
    function quizShow() {
      var z = st.quiz, q = z.qs[z.i]; z.wrong = 0; z.solved = false;
      pane('<div class="wa-qbox wa-qq"><div class="wa-qhead">' + dots() + '<button type="button" class="wa-spk" data-a="qsay" aria-label="문제 읽어 줘요">🔊</button><button type="button" class="wa-small" data-a="paneclose">그만</button></div>' +
        '<div class="wa-qbody"><div class="wa-qleft"><div class="wa-qtitle">' + esc(q.title) + '</div>' + (stemHtml(q) || '') + '<div class="wa-qprompt" aria-live="polite">' + esc(q.prompt) + '</div></div>' +
        '<div class="wa-opts n' + q.options.length + '">' + q.options.map(function (o) {
          return '<button type="button" class="wa-card" data-a="qpick" data-k="' + esc(o.id) + '" aria-label="' + esc(o.say || o.label) + '"' + (optColor(o) ? ' style="--c:' + optColor(o) + '"' : '') + '><span class="wa-pic">' + optPic(o, q) + '</span>' + (o.label ? '<span class="wa-w">' + esc(o.label) + '</span>' : '') + '</button>';
        }).join('') + '</div></div><div class="wa-praise" hidden></div></div>', 'quiz');
      later(function () { say(q.say); }, 250);
    }
    function flash(text, soft) { var p = $('.wa-praise'); if (!p) return; p.hidden = false; p.className = 'wa-praise' + (soft ? ' soft' : ''); p.textContent = text; later(function () { p.hidden = true; }, soft ? 1200 : 1500); }
    function quizPickAns(btn) {
      var z = st.quiz; if (!z || z.solved) return; var q = z.qs[z.i];
      if (btn.classList.contains('off')) return;
      if (L.judge(q, btn.dataset.k)) {
        z.solved = true; var first = z.wrong === 0; if (first) z.first++; z.mark[z.i] = first; btn.classList.add('right');
        root.querySelectorAll('.wa-card').forEach(function (c) { if (c !== btn) c.classList.add('off'); });
        ding(); flash(rnd(PRAISE)); var a = q.options.filter(function (o) { return o.id === q.answer; })[0]; say(rnd(PRAISE) + ' ' + (a ? (a.say || a.label || '') : ''));
        later(function () { z.i++; if (z.i >= z.qs.length) quizEnd(); else quizShow(); }, 1700);
      } else {
        z.wrong++; btn.classList.add('shake', 'off'); later(function () { btn.classList.remove('shake'); }, 600);
        flash(rnd(SOFT), true); say(z.wrong === 1 ? '다시 해 봐요.' : '반짝이는 것이에요.');
        if (z.wrong >= 2) { var c = $('.wa-card[data-k="' + String(q.answer).replace(/"/g, '\\"') + '"]'); if (c) c.classList.add('hint'); }
      }
    }
    function quizEnd() {
      var z = st.quiz, stars = L.starsFor(z.first, z.qs.length); saveBest(z.T.id, stars); usage('wind_quiz', 'end-' + z.T.id + '-' + z.first);
      pane('<div class="wa-qbox wa-end"><h2>' + esc(z.T.name) + ' 끝!</h2>' + starsSvg(stars, 3) + '<div class="wa-endmsg">' + (stars === 3 ? '최고예요!' : stars === 2 ? '잘했어요!' : '끝까지 했어요!') + '</div>' +
        '<div class="wa-dots end" role="img" aria-label="5개 중 ' + z.first + '개 한 번에 맞혔어요">' + z.qs.map(function (q, i) { return '<i class="' + (z.mark[i] ? 'ok' : 'tr') + '">' + (z.mark[i] ? '✓' : '') + '</i>'; }).join('') + '</div>' +
        '<div class="wa-endbtns"><button type="button" class="wa-big" data-a="qagain" data-v="' + z.T.id + '">다시 해요</button><button type="button" class="wa-big alt" data-a="quizpick">수준 바꾸기</button><button type="button" class="wa-big alt" data-a="paneclose">끝</button></div></div>', 'end');
      ding(); say(stars === 3 ? '최고예요! 별 세 개!' : stars === 2 ? '잘했어요! 별 두 개!' : '끝까지 했어요!');
    }

    // ── 열기 단추 ──
    function openStudy() {
      var kit = getKit(); if (!kit) { say('공부 틀을 불러오는 중이에요'); return; }
      if (global.speechSynthesis && !CUR.speak) { try { global.speechSynthesis.cancel(); } catch (e) {} }
      CUR.afterStudy = function () { render(); }; usage('wind_study', 'open'); kit.open(host);
    }
    function openSheet() {
      var url = (opts.sheetUrl || 'worksheet/wind-sheets.html') + (wind != null ? '?wind=' + encodeURIComponent(L.fmtMs(wind)) : ''), w = null;
      try { w = global.open(url, 'jm-worksheet'); } catch (e) {}
      if (!w) global.location.href = url; usage('wind_sheet', 'open');
    }

    root.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !root.contains(b)) return; var a = b.dataset.a;
      if (a === 'close') close();
      else if (a === 'chip') { st.sel = +b.dataset.v; render(); sayBand(); }
      else if (a === 'say') sayBand();
      else if (a === 'study') openStudy();
      else if (a === 'quiz') { if (st.qlevel != null) quizStart(st.qlevel); else quizPick(); }
      else if (a === 'quizpick') { st.qlevel = null; quizPick(); }
      else if (a === 'sheet') openSheet();
      else if (a === 'qstart' || a === 'qagain') quizStart(b.dataset.v);
      else if (a === 'qpick') quizPickAns(b);
      else if (a === 'qsay') { var q = st.quiz && st.quiz.qs[st.quiz.i]; if (q) say(q.say); }
      else if (a === 'paneclose') paneClose();
    });
    function paneOpen() { return !$('.wa-pane').hidden; }
    function onKey(e) { if (e.key === 'Escape' && !doc.querySelector('.lk-root')) { if (paneOpen()) paneClose(); else close(); } }
    doc.addEventListener('keydown', onKey);
    function close() {
      if (st.closed) return; st.closed = true; clearTimers(); try { if (mo) mo.disconnect(); } catch (e) {} doc.removeEventListener('keydown', onKey);
      try { if (global.speechSynthesis && !CUR.speak) global.speechSynthesis.cancel(); } catch (e) {}
      if (root.parentNode) root.parentNode.removeChild(root);
      if (opts.onClose) { try { opts.onClose(); } catch (e) {} }
    }
    try { if (global.JMBack && global.JMBack.register) global.JMBack.register({ root: root, up: function () { return paneOpen() ? root.querySelector('[data-a="paneclose"]') : null; }, close: function () { close(); } }); } catch (e) {}

    // 깃발 천(SMIL)은 CSS 로 멈출 수 없어서: 움직임 줄이기·fx-lite·mg-zoom 이면 첫 모양에서 멈추고, 풀리면 다시 흘러요
    function syncMotion() { var still = reduced(); [].forEach.call(doc.querySelectorAll('.wa-root svg.wa-anim, .lk-root svg.wa-anim'), function (v) { try { if (still) { v.setCurrentTime(0); v.pauseAnimations(); } else v.unpauseAnimations(); } catch (e) {} }); }
    var mo = null; try { if (global.MutationObserver) { mo = new global.MutationObserver(syncMotion); mo.observe(doc.documentElement, { attributes: true, attributeFilter: ['class'] }); } } catch (e) {}
    st.sync = syncMotion;

    render(); usage('wind_open', today ? 'today-' + today.stage : 'no-wind');
    later(function () { sayBand(); }, 350);
    return { close: close, root: root, state: st, quiz: quizStart };
  }

  var API = { open: open, read: function () { return L.readWind(global); }, logic: L, art: A, stemHtml: stemHtml, kit: getKit };
  global.JMWindAct = API;
  if (typeof module === 'object' && module && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
