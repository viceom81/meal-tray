/*
 * flag-routine.js — 특수학급이 있는 학교 전용 「오늘 일과」(친구가 특수학급에 올 때마다 하는 짧은 학습 순서)
 * ------------------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js 가 같은 폴더에서 css/flag-routine.css 와 함께 불러와요(정문은 받지 않아요).
 * 여는 곳: 「오늘 우리 교실」(js/flag-today.js)에서 친구를 누르면 — 오늘 일과를 아직 안 했으면 이 화면, 했으면 학습 화면(js/flag-hub.js).
 *          학습 화면의 「오늘 일과」 단추로도 다시 열 수 있어요.
 * 순서(시각 일과표 — 위쪽 그림 줄에 지금 단계가 보여요, docs/flag-routine.md)
 *   1 나 찾기 → 2 마음 표정 → 3 친구 인사 → 4 지금·다음 → 5 할 일(선생님이 정한 것이 있을 때만) → 6 칭찬 별
 * 수준(학습 화면 선생님 설정의 1·2·3을 그대로 읽어요, docs/special-level-design.md)
 *   1 함께해요: 고르는 것 2개 · 소리 안내   2 골라요: 3~4개   3 스스로 해요: 6개 · 글자만 보고 찾기 · 문장틀
 * 칭찬 별: 일과를 끝내면 별 1개(하루 1번). 5개가 모이면 「보상 고르기」(고르기판)를 하고 새 판으로 시작해요.
 * 선생님 기록: 마지막 화면의 「선생님 기록」을 꾹 누르면 단계마다 도움 정도 5점(5 지시만 ~ 1 대부분 오답)을 누르고 1주 표를 봐요.
 *   틀린 횟수로 점수를 미리 골라 두지만(0번→5, 1번→3, 2번 넘게→2), 선생님이 눌러야 저장돼요.
 * 저장(이 기기에만): jm-weather.flag.routine = { d: { "YYYYMMDD|방|번호": { m: 마음, done: 1, err: {단계: 횟수}, help: {단계: 1~5} } },
 *                                               star: { "방|번호": 0~4 }, prize: { "방|번호": 보상 번호 } }  — 14일 지난 기록은 지우고, 마음(m)만 한 학기 두어요.
 *   이름·별칭은 저장하지 않아요(번호만). 소리 안내에는 별칭을 넣지 않아요(「안녕!」, 「기뻐요」처럼 낱말만). 인터넷 요청은 없어요.
 * 움직임: 지금 단계 그림만 천천히 살랑(3초에 한 번), 별은 한 번 톡 · prefers-reduced-motion 이면 멈춰요. 깜빡임 없음.
 * API: window.JMFlagRoutine { open(r, no) → true|false, close(), doneToday(r, no), mood(r, no), stars(r, no) }
 */
(function (G) {
  'use strict';
  var D = G.document;
  var K = 'jm-weather.flag.routine', K_HUB = 'jm-weather.flag.hub';
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var HOLD = 1200, STAR_N = 5;

  function F() { return G.JMFlag || null; }
  function FS() { return G.JMFlagStudent || null; }
  function B() { return G.JMBoard || {}; }
  function T() { return G.JMTT && G.JMTT.core; }
  function chime() { try { if (B().chime) B().chime(); } catch (e) {} }
  function say(t) { try { if (B().speak && B().sayOn && B().sayOn()) B().speak(t); } catch (e) {} } // 낱말만 — 별칭은 넣지 않아요
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function rd(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function wr(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function nowD() { var d; try { var t = T(); if (t && t.now) d = t.now(); } catch (e) {} if (!d) d = B().now ? B().now() : new Date(); return G.JMFlagDay ? G.JMFlagDay.apply(d) : d; } // 선생님이 바꾼 「보는 날」(js/flag-student.js JMFlagDay)
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function dash(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function course() { try { var t = T(); return (t.COURSES && t.COURSES[0] && t.COURSES[0].id) || '초등'; } catch (e) { return '초등'; } }
  function label(r, no) { var fs = FS(); return fs && fs.label ? fs.label(r, no) : (no + '번 친구'); }
  function charH(r, no) { var fs = FS(), f = F(); return fs && fs.charHtml ? fs.charHtml(r, no) : (f && f.charSvg ? f.charSvg(no) : ''); }
  function visitOn(r, no) { return G.JMFlagKit ? G.JMFlagKit.visitsOn(r, no, nowD()) : []; }

  // ───── 저장 ─────
  function semStart(t) { var y = t.getFullYear(), md = (t.getMonth() + 1) * 100 + t.getDate(); return md >= 816 ? y + '0816' : md >= 301 ? y + '0301' : (y - 1) + '0816'; }
  function data() { var o = rd(K) || {}; return { d: o.d || {}, star: o.star || {}, prize: o.prize || {} }; }
  function put(o) {
    // 일과 기록은 14일, 마음은 한 학기(1학기 3/1~ · 2학기 8/16~) 동안 두고 지워요. 「보는 날」을 바꿔도 진짜 오늘로 셈해요
    var t = G.JMFlagKit ? G.JMFlagKit.realNow() : nowD(), lim = ymd(new Date(t.getFullYear(), t.getMonth(), t.getDate() - 14)), sem = semStart(t);
    Object.keys(o.d).forEach(function (k) {
      var y = k.slice(0, 8), v = o.d[k]; if (y >= lim) return;
      if (y < sem || !v.m) delete o.d[k]; else { o.d[k] = { m: v.m }; if (v.y != null) o.d[k].y = v.y; }
    });
    var empty = !Object.keys(o.d).length && !Object.keys(o.star).length && !Object.keys(o.prize).length;
    wr(K, empty ? null : o);
  }
  function dkey(r, no, d) { return ymd(d || nowD()) + '|' + r + '|' + no; }
  function day(r, no, d) { return data().d[dkey(r, no, d)] || {}; }
  function putDay(r, no, fn) { var o = data(), k = dkey(r, no), v = o.d[k] || {}; fn(v); o.d[k] = v; put(o); }
  function stars(r, no) { var n = data().star[r + '|' + no]; return typeof n === 'number' && n >= 0 ? n % STAR_N : 0; }
  function level(r, no) { var h = rd(K_HUB) || {}, s = (h.s || {})[r + '|' + no] || {}; return s.lvl >= 1 && s.lvl <= 3 ? s.lvl : 3; }
  function todos(r, no) { var h = rd(K_HUB) || {}, s = (h.s || {})[r + '|' + no] || {}; return (s.todo || []).filter(function (x) { return typeof x === 'string' && x; }).slice(0, 8); }
  function todoDone(r, no) { var h = rd(K_HUB) || {}, a = (h.done || {})[ymd(nowD()) + '|' + r + '|' + no]; return Array.isArray(a) ? a : []; }
  function toggleTodo(r, no, i) { // 학습 화면(js/flag-hub.js)과 같은 자리에 「했어요」를 적어요
    var h = rd(K_HUB) || {}; h.s = h.s || {}; h.done = h.done || {};
    var k = ymd(nowD()) + '|' + r + '|' + no, a = (h.done[k] || []).slice(), j = a.indexOf(i);
    if (j >= 0) a.splice(j, 1); else a.push(i);
    if (a.length) h.done[k] = a; else delete h.done[k];
    wr(K_HUB, (Object.keys(h.s).length || Object.keys(h.done).length) ? h : null);
  }
  function isAway(r, no) { var f = F(), a = f && f.KEYS ? rd(f.KEYS.away) : null; return !!(a && a[r] && a[r][no] === dash(nowD())); }
  function setAway(r, no, on) {
    var f = F(); if (!f || !f.KEYS) return;
    var a = rd(f.KEYS.away) || {}, rs = a[r] || {};
    if (on) rs[no] = dash(nowD()); else delete rs[no];
    if (Object.keys(rs).length) a[r] = rs; else delete a[r];
    wr(f.KEYS.away, Object.keys(a).length ? a : null);
  }

  // ───── 마음 표정(새로 그린 얼굴 — 1초에 3번 넘게 바뀌지 않아요) ─────
  var MOODS = {
    good: { t: '좋아요', c: '#FFD34D', e: '', ey: 42, m: 'M32 62q18 18 36 0' },
    bad: { t: '싫어요', c: '#9EC1E0', e: '', ey: 42, m: 'M32 72q18 -16 36 0' },
    happy: { t: '기뻐요', c: '#FFD34D', e: 'M28 44q6 -8 12 0M60 44q6 -8 12 0', m: 'M30 60q20 24 40 0z' },
    sad: { t: '슬퍼요', c: '#8DB8E8', e: '', ey: 44, m: 'M34 74q16 -14 32 0', x: '<path d="M30 52q-4 8 0 12q4 -4 0 -12z" fill="#3E8FD8"/>' },
    angry: { t: '화나요', c: '#F28B7A', e: '', ey: 46, m: 'M34 72q16 -10 32 0', x: '<path d="M24 32l18 8M76 32l-18 8" stroke="#5A2A22" stroke-width="5" stroke-linecap="round"/>' },
    tired: { t: '피곤해요', c: '#C4A8EE', e: 'M27 46q7 5 14 0M59 46q7 5 14 0', m: 'M44 68a6 6 0 1 0 12 0a6 6 0 1 0 -12 0' },
    worry: { t: '걱정돼요', c: '#9AD7A8', e: '', ey: 46, m: 'M32 70q6 -6 12 0t12 0t12 0', x: '<path d="M26 36l14 -6M74 36l-14 -6" stroke="#2C5A36" stroke-width="5" stroke-linecap="round"/>' },
    wow: { t: '놀랐어요', c: '#FFB36B', e: '', ey: 44, m: 'M42 66a8 10 0 1 0 16 0a8 10 0 1 0 -16 0', big: 1 }
  };
  var MOOD_SET = { 1: ['good', 'bad'], 2: ['happy', 'sad', 'angry', 'tired'], 3: ['happy', 'sad', 'angry', 'tired', 'worry', 'wow'] };
  var WHY = ['친구 때문에', '공부 때문에', '몸 때문에', '집 일 때문에', '그냥'];
  function face(k) {
    var m = MOODS[k]; if (!m) return '';
    var ey = m.ey || 44, rr = m.big ? 7 : 5.5;
    var eyes = m.e
      ? '<path d="' + m.e + '" fill="none" stroke="#2B2B2B" stroke-width="5" stroke-linecap="round"/>'
      : '<circle cx="34" cy="' + ey + '" r="' + rr + '" fill="#2B2B2B"/><circle cx="66" cy="' + ey + '" r="' + rr + '" fill="#2B2B2B"/>';
    var closed = /z$/.test(m.m) || /a\d/.test(m.m);
    return '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle cx="50" cy="52" r="44" fill="' + m.c + '" stroke="rgba(0,0,0,.18)" stroke-width="3"/>' + eyes +
      '<path d="' + m.m + '" fill="' + (closed ? '#7A2E22' : 'none') + '" stroke="#2B2B2B" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' + (m.x || '') + '</svg>';
  }

  // ───── 단계 ─────
  var STEPS = [
    { id: 'find', t: '나 찾기', ic: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="21" cy="21" r="12" fill="#E3F5FD" stroke="#1EA7E1" stroke-width="4"/><path d="M30 30l10 10" stroke="#1EA7E1" stroke-width="5" stroke-linecap="round"/></svg>' },
    { id: 'mood', t: '마음 표정', ic: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18" fill="#FFD34D" stroke="#D97706" stroke-width="3"/><circle cx="18" cy="21" r="2.5"/><circle cx="30" cy="21" r="2.5"/><path d="M16 29q8 8 16 0" fill="none" stroke="#2B2B2B" stroke-width="3" stroke-linecap="round"/></svg>' },
    { id: 'hi', t: '친구 인사', ic: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 30V16a3 3 0 0 1 6 0v10M20 24V12a3 3 0 0 1 6 0v12M26 24V14a3 3 0 0 1 6 0v12M32 26v-6a3 3 0 0 1 6 0v10c0 8-6 13-13 13s-11-4-13-9l-4-8a3 3 0 0 1 5-3l3 5" fill="#FFE2CC" stroke="#C0563B" stroke-width="2.6" stroke-linejoin="round"/></svg>' },
    { id: 'when', t: '지금·다음', ic: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18" fill="#fff" stroke="#239047" stroke-width="4"/><path d="M24 14v10l7 5" fill="none" stroke="#166832" stroke-width="4" stroke-linecap="round"/></svg>' },
    { id: 'todo', t: '할 일', ic: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="9" y="7" width="30" height="36" rx="6" fill="#FFF5D9" stroke="#D97706" stroke-width="3"/><path d="M16 20l4 4 8-8M16 32h16" fill="none" stroke="#D97706" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
    { id: 'star', t: '칭찬 별', ic: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5l5.6 12 13 1.5-9.7 8.8 2.7 12.9L24 33.6 12.4 40.2l2.7-12.9L5.4 18.5l13-1.5z" fill="#FFD34D" stroke="#D97706" stroke-width="3" stroke-linejoin="round"/></svg>' }
  ];
  var HELP = [[5, '지시만'], [4, '시작 촉구'], [3, '첫 오류 뒤 혼자'], [2, '매번 오류 뒤 정답'], [1, '대부분 오답']];
  var PRIZES = ['좋아하는 놀이', '음악 듣기', '그림 그리기', '블록 놀이', '산책하기', '쉬는 시간'];
  var PRIZE_IC = ['🧸', '🎵', '🖍️', '🧱', '🚶', '🛋️'];

  var root = null, onKey = null, rt = null, holdT = 0, held = false;

  function steps() { return STEPS.filter(function (s) { return s.id !== 'todo' || todos(rt.r, rt.no).length; }); }
  function seeded(arr, seed) { // 날마다 같은 순서로 섞어요(다시 열어도 자리가 바뀌지 않게)
    var a = arr.slice(), x = seed;
    for (var i = a.length - 1; i > 0; i--) { x = (x * 9301 + 49297) % 233280; var j = Math.floor(x / 233280 * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function periodInfo() {
    var out = { p: 0, np: 0 };
    try {
      var t = T(), at = nowD(), KT = G.JMFlagKit; // 친구 학년의 종
      if (KT) { var q = KT.periodOf(rt.r, rt.no, at); if (q.cur) out = { p: q.cur, np: q.next }; else if (q.next) out = { p: q.next, np: KT.rows(rt.r, rt.no, at).some(function (x) { return x.period === q.next + 1; }) ? q.next + 1 : 0 }; return out; }
      var rows = t.bellTable(course());
      var c = t.currentPeriod(rows, at), n = t.nextPeriod(rows, at);
      if (c && c.kind === 'class') out.p = c.period;
      if (n && n.period) out.np = n.period;
      if (!out.p && out.np) { out.p = out.np; out.np = 0; var n2 = rows.filter(function (x) { return x.kind === 'class' && x.period === out.p + 1; })[0]; if (n2) out.np = n2.period; }
    } catch (e) {}
    return out;
  }
  function placeAt(p) { return visitOn(rt.r, rt.no).indexOf(p) >= 0 ? 'sp' : 'gn'; }
  function friendsHere() { // 오늘 같은 교시에 이 교실에 오는 다른 친구(없으면 이 교실 친구 모두)
    var f = F(), n = f.count(rt.r), p = periodInfo().p, same = [], all = [];
    for (var i = 1; i <= n; i++) {
      if (i === rt.no) continue; all.push(i);
      if (p && visitOn(rt.r, i).indexOf(p) >= 0) same.push(i);
    }
    return same.length ? same : all;
  }

  function topBar() {
    var ss = steps(), cur = rt.step, h = '';
    ss.forEach(function (s, i) {
      var st = i < cur ? ' frt-done' : (i === cur ? ' frt-cur' : '');
      h += '<li class="frt-st' + st + '" aria-current="' + (i === cur ? 'step' : 'false') + '"><span class="frt-sti">' + s.ic + (i < cur ? '<i class="frt-ck" aria-hidden="true">✓</i>' : '') + '</span><span class="frt-stt">' + s.t + '</span></li>';
    });
    return '<div class="frt-top">' + G.JMFlagKit.backBtn('data-frt="back"') + '<div class="frt-me">' + charH(rt.r, rt.no) + '<b>' + esc(label(rt.r, rt.no)) + '</b></div>' +
      '<ol class="frt-steps" aria-label="오늘 일과 순서">' + h + '</ol>' +
      G.JMFlagKit.homeBtn('data-frt="close"') + '</div>';
  }
  function navBar(canNext) {
    return '<div class="frt-nav">' +
      (rt.step > 0 ? '<button type="button" class="frt-btn frt-back" data-frt="prev" aria-label="앞 단계로">← 앞으로</button>' : '<span></span>') +
      (rt.msg ? '<p class="frt-msg" role="status">' + rt.msg + '</p>' : '<span></span>') +
      (canNext ? '<button type="button" class="frt-btn frt-go" data-frt="next" data-focus aria-label="다음 단계로">다음 →</button>' : '<span></span>') + '</div>';
  }

  function vFind() {
    var lv = rt.lvl, n = F().count(rt.r), others = [];
    for (var i = 1; i <= n; i++) if (i !== rt.no) others.push(i);
    var want = lv === 1 ? 1 : (lv === 2 ? 3 : 5);
    var pick = seeded(others, rt.no * 31 + +ymd(nowD()) % 997).slice(0, want).concat([rt.no]);
    pick = seeded(pick, rt.no * 7 + 3);
    var textOnly = lv === 3, ok = rt.found;
    var cards = pick.map(function (k) {
      var me = k === rt.no, wrong = rt.wrong && rt.wrong.indexOf(k) >= 0;
      return '<button type="button" class="frt-card frt-find' + (ok && me ? ' frt-yes' : '') + (wrong ? ' frt-no' : '') + (textOnly ? ' frt-txt' : '') + '" data-frt="find-' + k + '"' + (ok ? ' disabled' : '') + ' aria-label="' + (textOnly ? esc(label(rt.r, k)) : (k + '번 캐릭터')) + '">' +
        (textOnly ? '<span class="frt-nick">' + esc(label(rt.r, k)) + '</span>' : '<span class="frt-ch">' + charH(rt.r, k) + '</span>') + '</button>';
    }).join('');
    return '<section class="frt-body"><h2 class="frt-q">' + (textOnly ? '내 이름 카드를 찾아 눌러요' : '나는 어디 있을까요? 나를 찾아 눌러요') + '</h2>' +
      '<div class="frt-grid frt-n' + pick.length + '">' + cards + '</div>' +
      (ok ? '<div class="frt-cheer" role="status">왔어요! 반가워요</div>' : '') + '</section>' + navBar(ok);
  }
  function vMood() {
    var set = MOOD_SET[rt.lvl], m = day(rt.r, rt.no).m;
    var cards = set.map(function (k) {
      return '<button type="button" class="frt-card frt-mood' + (m === k ? ' frt-yes' : '') + '" data-frt="mood-' + k + '" aria-pressed="' + (m === k) + '" aria-label="' + MOODS[k].t + '"><span class="frt-face">' + face(k) + '</span><span class="frt-ml">' + MOODS[k].t + '</span></button>';
    }).join('');
    var frame = '';
    if (m && rt.lvl === 3) {
      frame = '<div class="frt-frame"><p>나는 <b>' + MOODS[m].t + '</b>. 왜냐하면 …</p><div class="frt-why">' +
        WHY.map(function (w, i) { return '<button type="button" class="frt-chip' + (rt.why === i ? ' frt-on' : '') + '" data-frt="why-' + i + '">' + w + '</button>'; }).join('') + '</div></div>';
    } else if (m) frame = '<div class="frt-frame"><p>나는 지금 <b>' + MOODS[m].t + '</b></p></div>';
    return '<section class="frt-body"><h2 class="frt-q">지금 내 마음은 어때요?</h2><div class="frt-grid frt-n' + set.length + '">' + cards + '</div>' + frame + '</section>' + navBar(!!m);
  }
  var HI_WORDS = ['안녕!', '반가워!', '같이 하자!'];
  function vHi() {
    var fr = friendsHere();
    if (!fr.length) {
      return '<section class="frt-body"><h2 class="frt-q">선생님께 인사해요</h2><div class="frt-grid frt-n1"><button type="button" class="frt-card frt-yes" data-frt="hi-t" aria-label="선생님께 안녕하세요"><span class="frt-nick">선생님, 안녕하세요!</span></button></div></section>' + navBar(true);
    }
    var lv = rt.lvl, list = lv === 1 ? fr.slice(0, 1) : fr.slice(0, lv === 2 ? 3 : 6);
    var cards = list.map(function (k) {
      var on = rt.hi === k;
      return '<button type="button" class="frt-card frt-friend' + (on ? ' frt-yes' : '') + '" data-frt="hi-' + k + '" aria-pressed="' + on + '" aria-label="' + esc(label(rt.r, k)) + '에게 인사하기"><span class="frt-ch">' + charH(rt.r, k) + '</span><span class="frt-ml">' + esc(label(rt.r, k)) + '</span>' +
        (on ? '<span class="frt-bubble">' + esc(HI_WORDS[rt.hiw || 0]) + '</span>' : '') + '</button>';
    }).join('');
    var words = lv === 3 && rt.hi ? '<div class="frt-why">' + HI_WORDS.map(function (w, i) { return '<button type="button" class="frt-chip' + ((rt.hiw || 0) === i ? ' frt-on' : '') + '" data-frt="hiw-' + i + '">' + w + '</button>'; }).join('') + '</div>' : '';
    return '<section class="frt-body"><h2 class="frt-q">' + (lv === 1 ? '친구에게 손을 흔들어요' : '누구에게 인사할까요?') + '</h2><div class="frt-grid frt-n' + list.length + '">' + cards + '</div>' + words +
      '<p class="frt-hint">화면 밖에서도 친구를 보고 직접 인사해 봐요</p></section>' + navBar(!!rt.hi);
  }
  function placeCard(kind, tag, p) {
    var sp = kind === 'sp', f = F();
    return '<div class="frt-place frt-' + kind + '"><span class="frt-ptag">' + tag + (p ? ' · ' + p + '교시' : '') + '</span>' +
      '<span class="frt-pic" aria-hidden="true">' + (sp
        ? '<svg viewBox="0 0 80 60"><rect x="6" y="14" width="68" height="40" rx="8" fill="#E5F7EB" stroke="#239047" stroke-width="4"/><path d="M6 24h68" stroke="#239047" stroke-width="4"/><circle cx="40" cy="38" r="8" fill="#239047"/></svg>'
        : '<svg viewBox="0 0 80 60"><rect x="6" y="14" width="68" height="40" rx="8" fill="#EAF3FD" stroke="#286EC7" stroke-width="4"/><path d="M6 24h68" stroke="#286EC7" stroke-width="4"/><rect x="30" y="30" width="20" height="16" fill="#286EC7"/></svg>') + '</span>' +
      '<b>' + (sp ? esc(rt.r) : '우리 반') + '</b></div>';
  }
  function vWhen() {
    var pi = periodInfo(), lv = rt.lvl;
    if (!pi.p) return '<section class="frt-body"><h2 class="frt-q">오늘 수업 시간이 아니에요</h2></section>' + navBar(true);
    var now = placeCard(placeAt(pi.p), '지금', pi.p);
    if (lv === 1 || !pi.np) return '<section class="frt-body"><h2 class="frt-q">지금은 여기에서 공부해요</h2><div class="frt-when">' + now + '</div></section>' + navBar(true);
    var nk = placeAt(pi.np);
    if (lv === 2) return '<section class="frt-body"><h2 class="frt-q">지금 → 다음</h2><div class="frt-when">' + now + '<span class="frt-arrow" aria-hidden="true">→</span>' + placeCard(nk, '다음', pi.np) + '</div></section>' + navBar(true);
    var ans = rt.whenAns, ok = ans === nk;
    return '<section class="frt-body"><h2 class="frt-q">다음 ' + pi.np + '교시에는 어디에서 공부해요?</h2><div class="frt-when">' + now + '<span class="frt-arrow" aria-hidden="true">→</span>' +
      '<div class="frt-quiz"><button type="button" class="frt-card frt-pq' + (ans === 'sp' ? (ok ? ' frt-yes' : ' frt-no') : '') + '" data-frt="when-sp">' + esc(rt.r) + '</button>' +
      '<button type="button" class="frt-card frt-pq' + (ans === 'gn' ? (ok ? ' frt-yes' : ' frt-no') : '') + '" data-frt="when-gn">우리 반</button></div></div></section>' + navBar(ok);
  }
  function vTodo() {
    var t = todos(rt.r, rt.no), dn = todoDone(rt.r, rt.no);
    var items = t.map(function (x, i) {
      var on = dn.indexOf(i) >= 0;
      return '<button type="button" class="frt-todo' + (on ? ' frt-on' : '') + '" data-frt="td-' + i + '" aria-pressed="' + on + '"><span class="frt-box" aria-hidden="true">' + (on ? '✓' : '') + '</span><span>' + esc(x) + '</span></button>';
    }).join('');
    return '<section class="frt-body"><h2 class="frt-q">오늘 할 일 · 다 하면 눌러요</h2><div class="frt-todos">' + items + '</div></section>' + navBar(true);
  }
  function vStar() {
    var n = stars(rt.r, rt.no), full = rt.prizeTime, slots = '';
    for (var i = 0; i < STAR_N; i++) slots += '<span class="frt-slot' + (full || i < n ? ' frt-got' : '') + (rt.newStar && (full ? i === STAR_N - 1 : i === n - 1) ? ' frt-pop' : '') + '">' + STEPS[5].ic + '</span>';
    var pi = periodInfo(), toGen = pi.np && placeAt(pi.np) === 'gn';
    var prize = '';
    if (full) {
      var cnt = rt.lvl === 1 ? 2 : (rt.lvl === 2 ? 4 : 6), pz = data().prize[rt.r + '|' + rt.no];
      prize = '<div class="frt-prize"><b>별 ' + STAR_N + '개를 모았어요! 무엇을 할까요?</b><div class="frt-grid frt-n' + cnt + '">' +
        PRIZES.slice(0, cnt).map(function (p, i) { return '<button type="button" class="frt-card frt-pz' + (pz === i ? ' frt-yes' : '') + '" data-frt="pz-' + i + '"><span class="frt-pzi" aria-hidden="true">' + PRIZE_IC[i] + '</span><span class="frt-ml">' + p + '</span></button>'; }).join('') + '</div></div>';
    }
    return '<section class="frt-body"><h2 class="frt-q">오늘 일과를 다 했어요! 정말 잘했어요</h2><div class="frt-stars" aria-label="칭찬 별 ' + (full ? STAR_N : n) + '개">' + slots + '</div>' + prize +
      '<div class="frt-endbtns">' +
        (toGen ? '<button type="button" class="frt-btn frt-go" data-frt="away">' + (isAway(rt.r, rt.no) ? '우리 반에 가 있어요 ✓' : '우리 반 다녀올게요') + '</button>' : '') +
        '<button type="button" class="frt-btn" data-frt="hub">학습 화면으로</button>' +
        '<button type="button" class="frt-btn frt-teach" data-hold="rec" aria-label="선생님 기록, 꾹 누르면 열려요">선생님 기록 <small>꾹</small><i class="frt-fill" aria-hidden="true"></i></button>' +
      '</div></section>' + (rt.msg ? '<div class="frt-nav"><span></span><p class="frt-msg" role="status">' + rt.msg + '</p><span></span></div>' : '');
  }
  function suggest(err) { return err == null ? 0 : (err === 0 ? 5 : (err === 1 ? 3 : 2)); }
  function vRec() {
    var dd = day(rt.r, rt.no), err = dd.err || {}, help = dd.help || {};
    var rows = STEPS.filter(function (s) { return s.id !== 'star'; }).map(function (s) {
      var cur = help[s.id] || 0, sg = suggest(err[s.id]);
      return '<tr><th scope="row">' + s.t + (err[s.id] ? '<small>틀린 횟수 ' + err[s.id] + '</small>' : '') + '</th>' + HELP.map(function (h) {
        var on = cur === h[0], sug = !cur && sg === h[0];
        return '<td><button type="button" class="frt-hs' + (on ? ' frt-on' : '') + (sug ? ' frt-sug' : '') + '" data-frt="help-' + s.id + '-' + h[0] + '" aria-pressed="' + on + '" aria-label="' + s.t + ' ' + h[0] + '점 ' + h[1] + (sug ? ', 추천' : '') + '">' + h[0] + '</button></td>';
      }).join('') + '</tr>';
    }).join('');
    // 1주 표(월~금): 마음과 단계별 점수
    var t = nowD(), dow = t.getDay(), mon = new Date(t.getFullYear(), t.getMonth(), t.getDate() - ((dow + 6) % 7)), wk = '';
    for (var i = 0; i < 5; i++) {
      var d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i), r = day(rt.r, rt.no, d), hp = r.help || {};
      wk += '<tr><th scope="row">' + DAYS[d.getDay()] + ' ' + (d.getMonth() + 1) + '/' + d.getDate() + '</th><td class="frt-wf">' + (r.m ? face(r.m) : '') + '</td>' +
        STEPS.filter(function (s) { return s.id !== 'star'; }).map(function (s) { return '<td>' + (hp[s.id] || '') + '</td>'; }).join('') + '<td>' + (r.done ? '★' : '') + '</td></tr>';
    }
    return '<section class="frt-body frt-rec"><h2 class="frt-q">선생님 기록 · 도움 정도</h2>' +
      '<p class="frt-hint">5 지시만 · 4 시작 촉구 · 3 첫 오류 뒤 혼자 · 2 매번 오류 뒤 정답 · 1 대부분 오답 — 점선 칸은 틀린 횟수로 고른 추천이에요. 눌러야 저장돼요.</p>' +
      '<table class="frt-ht"><tbody>' + rows + '</tbody></table>' +
      '<h3 class="frt-sub">이번 주</h3><table class="frt-wt"><thead><tr><th></th><th>마음</th>' + STEPS.filter(function (s) { return s.id !== 'star'; }).map(function (s) { return '<th>' + s.t + '</th>'; }).join('') + '<th>별</th></tr></thead><tbody>' + wk + '</tbody></table>' +
      '<div class="frt-endbtns"><button type="button" class="frt-btn frt-go" data-frt="rec-done" data-focus>다 했어요</button></div></section>';
  }

  function render() {
    if (!root || !rt) return;
    var f = F(); if (!f || f.room() !== rt.r) { close(); return; }
    var ss = steps(); if (rt.step >= ss.length) rt.step = ss.length - 1;
    var id = rt.rec ? 'rec' : ss[rt.step].id;
    var body = id === 'rec' ? vRec() : id === 'find' ? vFind() : id === 'mood' ? vMood() : id === 'hi' ? vHi() : id === 'when' ? vWhen() : id === 'todo' ? vTodo() : vStar();
    root.innerHTML = '<div class="frt-in frt-lv' + rt.lvl + '">' + topBar() + body + '</div>';
    rt.newStar = false;
    var foc = root.querySelector('[data-focus]'); if (foc) try { foc.focus({ preventScroll: true }); } catch (e) {}
  }
  function bump(stepId) { putDay(rt.r, rt.no, function (v) { v.err = v.err || {}; v.err[stepId] = (v.err[stepId] || 0) + 1; }); }
  function markTry(stepId) { putDay(rt.r, rt.no, function (v) { v.err = v.err || {}; if (v.err[stepId] == null) v.err[stepId] = 0; }); }
  function finish() {
    var already = day(rt.r, rt.no).done;
    putDay(rt.r, rt.no, function (v) { v.done = 1; });
    if (already) return;
    var o = data(), k = rt.r + '|' + rt.no, n = (typeof o.star[k] === 'number' ? o.star[k] : 0) + 1;
    if (n >= STAR_N) { rt.prizeTime = true; o.star[k] = 0; } else o.star[k] = n;
    put(o); rt.newStar = true;
  }

  function act(k) {
    var m; if (!rt) return;
    var ss = steps();
    rt.msg = '';
    if (k === 'close') { close(); return; }
    if (k === 'back') { if (rt.rec) { rt.rec = false; render(); return; } k = 'hub'; } // 뒤로: 기록 화면이면 일과로, 아니면 그 친구 화면으로
    if (k === 'prev') { if (rt.step > 0) rt.step--; render(); return; }
    if (k === 'next') {
      if (rt.step < ss.length - 1) { rt.step++; if (ss[rt.step].id === 'star') finish(); }
      render(); return;
    }
    if ((m = /^find-(\d+)$/.exec(k))) {
      var who = +m[1];
      if (who === rt.no) { rt.found = true; markTry('find'); say('왔어요!'); }
      else { rt.wrong = (rt.wrong || []).concat([who]); bump('find'); rt.msg = '다시 찾아봐요'; say('다시 찾아봐요'); }
      render(); return;
    }
    if ((m = /^mood-(\w+)$/.exec(k)) && MOODS[m[1]]) { var mk = m[1]; putDay(rt.r, rt.no, function (v) { v.m = mk; delete v.y; }); rt.why = null; say(MOODS[mk].t); render(); return; }
    if ((m = /^why-(\d)$/.exec(k))) { rt.why = +m[1]; putDay(rt.r, rt.no, function (v) { v.y = rt.why; }); render(); return; }
    if ((m = /^hi-(\d+|t)$/.exec(k))) { rt.hi = m[1] === 't' ? -1 : +m[1]; markTry('hi'); say(HI_WORDS[rt.hiw || 0]); render(); return; }
    if ((m = /^hiw-(\d)$/.exec(k))) { rt.hiw = +m[1]; say(HI_WORDS[rt.hiw]); render(); return; }
    if ((m = /^when-(sp|gn)$/.exec(k))) {
      var pi = periodInfo(), right = placeAt(pi.np);
      rt.whenAns = m[1];
      if (m[1] === right) { markTry('when'); say('맞아요'); } else { bump('when'); rt.msg = '시간표를 다시 봐요'; }
      render(); return;
    }
    if ((m = /^td-(\d+)$/.exec(k))) { toggleTodo(rt.r, rt.no, +m[1]); render(); return; }
    if ((m = /^pz-(\d)$/.exec(k))) { var o = data(); o.prize[rt.r + '|' + rt.no] = +m[1]; put(o); rt.msg = PRIZES[+m[1]] + '! 선생님께 보여 줘요'; render(); return; }
    if (k === 'away') { setAway(rt.r, rt.no, !isAway(rt.r, rt.no)); render(); return; }
    if (k === 'hub') { var r = rt.r, no = rt.no; close(); if (G.JMFlagHub) G.JMFlagHub.open(r, no); return; }
    if ((m = /^help-(\w+)-(\d)$/.exec(k))) { var sid = m[1], sc = +m[2]; putDay(rt.r, rt.no, function (v) { v.help = v.help || {}; if (v.help[sid] === sc) delete v.help[sid]; else v.help[sid] = sc; }); render(); return; }
    if (k === 'rec-done') { rt.rec = false; render(); return; }
  }

  function cancelHold() { if (holdT) { clearTimeout(holdT); holdT = 0; } var h = root && root.querySelector('.frt-holding'); if (h) h.classList.remove('frt-holding'); }
  function close() {
    cancelHold();
    if (root) { root.remove(); root = null; }
    if (onKey) { D.removeEventListener('keydown', onKey, true); onKey = null; }
    rt = null;
  }
  function open(r, no) {
    var f = F(), fs = FS(); if (!f || !fs || !r || !no || f.room() !== r) return false;
    close();
    try { if (B().closeModal && B().modalName && B().modalName()) B().closeModal(); } catch (e) {}
    try { fs.select(r, no); f.renderStrip(); } catch (e) {}
    var dd = day(r, no);
    rt = { r: r, no: no, lvl: level(r, no), step: 0, found: false, wrong: [], hi: 0, hiw: 0, msg: '', why: null, whenAns: '', rec: false };
    if (dd.y != null) rt.why = dd.y;
    if (dd.done) { rt.found = true; rt.step = steps().length - 1; } // 오늘 이미 했으면 별 화면부터(다시 하려면 「앞으로」)
    root = D.createElement('div'); root.className = 'frt-wrap'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '오늘 일과');
    root.addEventListener('click', function (e) {
      if (!rt) return;
      var h = e.target.closest && e.target.closest('[data-hold]');
      if (h) { if (held) { held = false; return; } rt.msg = '선생님 기록은 꾹 눌러야 열려요'; render(); return; }
      var b = e.target.closest && e.target.closest('[data-frt]'); if (!b || b.disabled) return;
      chime(); act(b.getAttribute('data-frt'));
    });
    root.addEventListener('pointerdown', function (e) {
      var b = e.target.closest && e.target.closest('[data-hold]'); if (!b) return;
      cancelHold(); held = false; b.classList.add('frt-holding');
      holdT = setTimeout(function () { holdT = 0; held = true; if (rt) { rt.rec = true; render(); } }, HOLD);
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) { root.addEventListener(ev, cancelHold); });
    root.addEventListener('keydown', function (e) { var b = e.target.closest && e.target.closest('[data-hold]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (rt) { rt.rec = true; render(); } } });
    (D.getElementById('ui') || D.body).appendChild(root);
    onKey = function (e) { if (e.key === 'Escape') { e.stopPropagation(); if (rt) act('back'); } };
    D.addEventListener('keydown', onKey, true);
    render();
    return true;
  }

  G.JMFlagRoutine = {
    open: open, close: close,
    doneToday: function (r, no) { return !!day(r, no).done; },
    mood: function (r, no, d) { return day(r, no, d).m || ''; },
    setMood: function (r, no, k) { if (MOODS[k]) { putDay(r, no, function (v) { if (v.m !== k) delete v.y; v.m = k; }); say(MOODS[k].t); } },
    WHY: WHY, why: function (r, no) { return day(r, no).y; }, setWhy: function (r, no, i) { putDay(r, no, function (v) { if (v.y === i) delete v.y; else v.y = i; }); },
    MOODS: Object.keys(MOODS),
    moodName: function (k) { return MOODS[k] ? MOODS[k].t : ''; },
    moodSet: function (r, no) { return MOOD_SET[level(r, no)]; },
    /** 이번 학기에 고른 마음 { 'YYYYMMDD': { m: 표정, y: 까닭 번호 } } */
    moodLog: function (r, no) { var d = data().d, out = {}, end = '|' + r + '|' + no, sem = semStart(nowD()); Object.keys(d).forEach(function (k) { if (k.slice(8) === end && k.slice(0, 8) >= sem && d[k].m) out[k.slice(0, 8)] = { m: d[k].m, y: d[k].y }; }); return out; },
    /** 칭찬 별 더하기·빼기(js/flag-teacher.js) → 5개가 되면 true, 0부터 다시 모아요 */
    addStar: function (r, no, n) { var o = data(), k = r + '|' + no, v = Math.max(0, stars(r, no) + n), full = v >= STAR_N; if (full || !v) delete o.star[k]; else o.star[k] = v; put(o); return full; },
    forget: function (r, no) { var o = data(), end = '|' + r + '|' + no; Object.keys(o.d).forEach(function (k) { if (k.slice(8) === end) delete o.d[k]; }); delete o.star[r + '|' + no]; delete o.prize[r + '|' + no]; put(o); },
    face: face,
    stars: stars
  };
})(window);
