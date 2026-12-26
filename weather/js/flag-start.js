/*
 * flag-start.js — 특수학급이 있는 학교 전용 「이 시간 공부」: 교실에 오면 처음 보는 판
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js (정문은 받지 않아요). 그리는 곳: 「오늘 우리 교실」(js/flag-today.js)의 첫 화면.
 * 친구마다 한 줄(1~3명은 큰 카드): 누가 왔나 → 오늘 기분과 이유 → 이 시간 공부(단계) → 끝나면 하고 싶은 것.
 *   단계를 누르면 ✓ 하나, ✓ 를 누르면 하나 취소. 모두 ✓ 면 고른 보상을 보여 주고, 바로 열거나(프로그램·주소) 남은 시간 그림과 함께 놀아요.
 * 선생님(꾹): 「단계 정하기」에서 교시마다 친구별 단계 수(1~8)·단계 이름·보상 6칸·보상 시간을 정해요.
 *   교시마다 「친구마다 따로 / 다 같이」를 골라요. 「다 같이」는 주제 하나와 단계 한 벌을 함께 쓰고, 보상은 같이 하나 또는 각자 골라요.
 * 저장(이 기기에만): jm-weather.flag.start = { m: 보상 분, s: { "방|번호|과목": { n: 단계 수, t: [단계 이름] },
 *     "방|0|요일-교시": { on: 다 같이 1, h: 주제, n, t, own: 보상 각자 1 } }, (친구 번호 0 = 다 같이)
 *   d: { "YYYYMMDD|방|번호|교시": { c: ✓ 수, z: 보상 칸, got: 1 } } } — d 는 그날만. 별칭은 저장하지 않아요. 보상 칸은 jm-weather.flag.slots 의 「방|R」.
 *   마음·이유는 js/flag-routine.js 와 같은 자리. 인터넷 요청은 새로 없어요.
 * API: window.JMFlagStart { people(r), html(r, 목록), act(열쇠, ctx), setup({ back }), forget(r, no) }
 */
(function (G) {
  'use strict';
  var KT = G.JMFlagKit, A = G.JMFlagActs, SL = G.JMFlagSlots; if (!KT || !A || !SL) return;
  var D = G.document, esc = KT.esc, K = 'jm-weather.flag.start', MAX = 8, DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  function RT() { return G.JMFlagRoutine; }
  var NAMES = [['듣기', 'listen'], ['읽기', 'story'], ['쓰기', 'write'], ['말하기', 'talk'], ['세기', 'count'], ['문제 풀기', 'math'], ['만들기', 'rblock'], ['그리기', 'rdraw'], ['몸으로 하기', 'move'], ['같이 하기', 'pair'], ['놀이', 'rtoy'], ['정리하기', 'tidy']];
  var TOPICS = ['만들기', '요리', '주제 공부', '놀이', '몸 놀이', '생일잔치'];
  var WHY_IC = ['pair', 'story', 'body', 'home', 'dots'];
  var CK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var GIFT = '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="16" y="44" width="68" height="44" rx="8" fill="#F28BA6"/><rect x="10" y="30" width="80" height="20" rx="7" fill="#EC6C8D"/><path d="M50 30v58" stroke="#FFD34D" stroke-width="11"/><path d="M50 30c-8-22-30-20-26-6 2 7 14 7 26 6zM50 30c8-22 30-20 26-6-2 7-14 7-26 6z" fill="none" stroke="#FFC230" stroke-width="7" stroke-linejoin="round"/></svg>';

  // ───── 저장 ─────
  function y8(d) { return KT.ymd(d).replace(/-/g, ''); }
  function data() { var o = KT.rd(K) || {}; return { s: o.s || {}, d: o.d || {}, m: [3, 5, 10].indexOf(o.m) >= 0 ? o.m : 5 }; }
  function put(o) {
    var t = y8(KT.realNow()), v = y8(KT.now()); Object.keys(o.d).forEach(function (k) { var y = k.slice(0, 8); if (y !== t && y !== v) delete o.d[k]; });
    KT.wr(K, Object.keys(o.s).length || Object.keys(o.d).length || o.m !== 5 ? o : null);
  }
  function plan(r, no, sub) { var v = data().s[r + '|' + no + '|' + (sub || '')] || {}, n = v.n >= 1 && v.n <= MAX ? v.n : 3; return { n: n, t: (v.t || []).slice(0, n) }; }
  function putPlan(r, no, sub, v) { var o = data(); o.s[r + '|' + no + '|' + (sub || '')] = v; put(o); }
  function rkey(r, no, p) { return y8(KT.now()) + '|' + r + '|' + no + '|' + p; }
  function rec(r, no, p) { return data().d[rkey(r, no, p)] || {}; }
  function putRec(r, no, p, fn) { var o = data(), k = rkey(r, no, p), v = o.d[k] || {}; fn(v); o.d[k] = v; put(o); }
  function forget(r, no) { var o = data(), a = r + '|' + no + '|'; Object.keys(o.s).forEach(function (k) { if (k.indexOf(a) === 0) delete o.s[k]; }); Object.keys(o.d).forEach(function (k) { if (k.slice(9).indexOf(a) === 0) delete o.d[k]; }); put(o); }
  function gkey(p) { return KT.now().getDay() + '-' + p; }
  function group(r, p) { var k = gkey(p), v = data().s[r + '|0|' + k] || {}, q = plan(r, 0, k); return { on: !!v.on, h: v.h || '', own: !!v.own, n: q.n, t: q.t }; } // 다 같이 하는 수업
  function planAt(r, no, p) { return no ? plan(r, no, subj(r, no, p)) : group(r, p); }
  function who0(r, p) { var a = []; for (var i = 1; i <= KT.count(r); i++) if (!KT.off(r, i) && KT.visitsOn(r, i, KT.now()).indexOf(p) >= 0) a.push(i); return a; }
  function chars(r, no, p) { return no ? KT.charH(r, no) : '<span class="fst-all">' + who0(r, p).slice(0, 6).map(function (i) { return '<span>' + KT.charH(r, i) + '</span>'; }).join('') + '</span>'; }
  function subj(r, no, p) { return G.JMFlagDayTT.subject(r, no, p); }

  /** 지금 이 교실에 있는 친구, 없으면 바로 다음에 오는 친구 [{ no, p, s, soon }] · 오늘 올 친구가 없으면 [] */
  function people(r) {
    var at = KT.now(), now = KT.mins(at), here = [], come = [];
    for (var no = 1; no <= KT.count(r); no++) {
      if (KT.off(r, no)) continue;
      var s = KT.stateOf(r, no, at); if (['here', 'go', 'soon', 'later'].indexOf(s.k) < 0) continue;
      var v = KT.visitsOn(r, no, at), row = KT.rows(r, no, at).filter(function (x) { return x.period && v.indexOf(x.period) >= 0 && x.e > now; })[0]; if (!row) continue;
      (s.k === 'here' || s.k === 'go' ? here : come).push({ no: no, p: row.period, s: s, soon: !(s.k === 'here' || s.k === 'go') });
    }
    if (here.length) return here;
    var first = Math.min.apply(null, come.map(function (x) { return x.s.stay.s; }));
    return come.filter(function (x) { return x.s.stay.s === first; });
  }

  // ───── 판 그리기 ─────
  function face(k) { return '<span class="fbd-face">' + RT().face(k) + '</span>'; }
  function stepIc(t) { var x = NAMES.filter(function (q) { return q[0] === t; })[0]; return x ? A.icon(x[1]) : ''; }
  function stepsH(nm, id, pl, c, hot) {
    var st = '';
    for (var i = 0; i < pl.n; i++) {
      var on = i < c, t = pl.t[i] || '', ic = t ? stepIc(t) : '';
      st += '<button type="button" class="fst-s' + (on ? ' fst-ok' : '') + (i === c && hot ? ' fst-nx' : '') + '" data-ftd="fst-s-' + id + '-' + i + '" aria-pressed="' + on + '" aria-label="' + esc(nm) + ' ' + (i + 1) + '단계' + (t ? ' ' + esc(t) : '') + (on ? ', 했어요' : '') + '"><span class="fst-c">' + (ic || '<b>' + (i + 1) + '</b>') + (on ? '<i>' + CK + '</i>' : '') + '</span>' + (t ? '<small>' + esc(t) + '</small>' : '') + '</button>';
    }
    return '<div class="fst-steps" style="--n:' + pl.n + '">' + st + '</div>';
  }
  function workH(p, title, ic, pl, c, steps) { return '<div class="fst-work"><em>' + p + '교시 공부</em><h3>' + ic + '<span>' + esc(title) + '</span><small>' + (c >= pl.n ? '모두 했어요!' : pl.n + '개 중 ' + c + '개 했어요') + '</small></h3>' + steps + '</div>'; }
  function whoH(r, x) {
    var nm = KT.label(r, x.no);
    return '<button type="button" class="fst-who" data-ftd="stu-' + x.no + '" aria-label="' + esc(nm) + ' 화면 열기"><span class="fst-ch">' + KT.charH(r, x.no) + '</span><span class="fst-nm">' + (KT.view().guest ? '' : '<b>' + esc(nm) + '</b>') + '<small>' + (x.soon ? KT.hm(x.s.stay.s) + '에 와요' : KT.hm(x.s.stay.e) + '까지') + '</small></span></button>';
  }
  function moodH(r, x) {
    var no = x.no, v = KT.view(), hide = v.guest || v.nomood, m = RT().mood(r, no), y = RT().why(r, no);
    return '<button type="button" class="fst-mood' + (m ? '' : ' fst-turn') + '" data-ftd="fst-m-' + no + '-' + x.p + '" aria-label="' + esc(KT.label(r, no)) + ' 오늘 기분' + (m && !hide ? ', ' + RT().moodName(m) : m ? ', 골랐어요' : ', 눌러서 골라요') + '"><em>오늘 기분</em>' +
      (!m ? '<span class="fbd-face fbd-nof"></span><b>눌러서 골라요</b>' : hide ? '<span class="fst-hid">' + CK + '</span><b>골랐어요</b>' : face(m) + '<b>' + RT().moodName(m) + (y != null ? '<small><span class="fst-yi">' + A.icon(WHY_IC[y]) + '</span>' + esc(RT().WHY[y]) + '</small>' : '') + '</b>') + '</button>';
  }
  function prizeH(r, no, p, full, ready) { // ready: 마음을 골랐으면 보상 고를 차례
    var q = rec(r, no, p), z = q.z == null ? null : SL.info(r, 'R', q.z);
    return '<button type="button" class="fst-prize' + ((!z && ready) || (full && !q.got) ? ' fst-turn' : '') + (full && z ? ' fst-open' : '') + '" data-ftd="fst-z-' + no + '-' + p + '" aria-label="' + (no ? esc(KT.label(r, no)) + ' ' : '다 같이 ') + '끝나면 ' + (z ? esc(z.n) : '하고 싶은 것 고르기') + '"><em>끝나면</em><span class="fst-zi">' + (z ? z.ic : GIFT) + '</span><b>' + (z ? esc(z.n) : '무엇을 할까요?') + (z && full ? '<small>' + (play[r + '|' + no] ? '노는 중' : q.got ? '다 했어요 ★' : '눌러서 시작') + '</small>' : '') + '</b></button>';
  }
  function lane(r, x) {
    var no = x.no, sub = subj(r, no, x.p), pl = planAt(r, no, x.p), q = rec(r, no, x.p), c = Math.min(q.c || 0, pl.n), m = !!RT().mood(r, no);
    return '<section class="fst-ln fbd-t' + KT.theme(r, no) + '" aria-label="' + esc(KT.label(r, no)) + '">' + whoH(r, x) + moodH(r, x) +
      workH(x.p, sub || '공부', sub ? G.JMFlagDayTT.icon(sub) : '', pl, c, stepsH(KT.label(r, no), no + '-' + x.p, pl, c, m && q.z != null)) + prizeH(r, no, x.p, c >= pl.n, m) + '</section>';
  }
  function together(r, l, g) { // 다 같이: 위에 주제와 단계 한 벌, 아래에 친구마다 마음(과 보상)
    var p = l[0].p, q = rec(r, 0, p), c = Math.min(q.c || 0, g.n), full = c >= g.n, moods = l.every(function (x) { return RT().mood(r, x.no); });
    return '<div class="fbd fst fst-tg fst-t' + Math.min(l.length, 8) + (g.own ? ' fst-own' : '') + '" style="--l:' + l.length + '"><section class="fst-top">' + workH(p, g.h || '다 같이 공부', '', g, c, stepsH('다 같이', '0-' + p, g, c, true)) + (g.own ? '' : prizeH(r, 0, p, full, moods)) + '</section>' +
      '<div class="fst-kids">' + l.map(function (x) { return '<section class="fst-kid fbd-t' + KT.theme(r, x.no) + '" aria-label="' + esc(KT.label(r, x.no)) + '">' + whoH(r, x) + moodH(r, x) + (g.own ? prizeH(r, x.no, p, full, !!RT().mood(r, x.no)) : '') + '</section>'; }).join('') + '</div></div>';
  }
  function html(r, l) {
    var g = group(r, l[0].p); if (g.on) return together(r, l, g);
    return '<div class="fbd fst fst-n' + Math.min(l.length, 8) + (l.length > 3 ? ' fst-rows' : l.length > 1 ? ' fst-cols' : '') + '" style="--l:' + l.length + '">' + l.map(function (x) { return lane(r, x); }).join('') + '</div>';
  }

  // ───── 작은 창 ─────
  function sheet(cls, name, draw, act) {
    var ov = D.createElement('div'); ov.className = 'fbd fbd-ov fst-ov ' + cls; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', name);
    var S = { el: ov, end: function () { ov.remove(); D.removeEventListener('keydown', key, true); if (S.onEnd) S.onEnd(); }, paint: function () { ov.innerHTML = '<div class="fbd-dl">' + draw() + '</div>'; } };
    function key(e) { if (e.key === 'Escape') { e.stopImmediatePropagation(); S.end(); } }
    ov.addEventListener('click', function (e) { if (e.target === ov) { S.end(); return; } var b = e.target.closest('[data-s]'); if (!b) return; KT.chime(); var k = b.getAttribute('data-s'); if (k === 'x') S.end(); else act(k); });
    D.addEventListener('keydown', key, true); (D.getElementById('ui') || D.body).appendChild(ov); S.paint();
    var f = ov.querySelector('[data-s]:not([data-back])'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
    return S;
  }
  function head(r, no, t) { return '<header>' + (no ? '<span class="fst-hc">' + KT.charH(r, no) + '</span>' : '') + '<h3>' + t + '</h3><span class="fbd-sp"></span><button type="button" class="fbd-pill" data-back data-s="x">닫기</button></header>'; }
  function big(k, on, ic, t) { return '<button type="button" class="fst-b' + (on ? ' fbd-on' : '') + '" data-s="' + k + '" aria-pressed="' + !!on + '"><span>' + ic + '</span><b>' + esc(t) + '</b></button>'; }

  function moodSheet(r, no, paint) {
    var why = false, guest = KT.view().guest, S = sheet('fst-mo', '오늘 기분', function () {
      var cur = RT().mood(r, no), y = RT().why(r, no);
      if (why) return head(r, no, '왜 그런 기분이에요?') + '<div class="fst-pick">' + '<span class="fst-now">' + face(cur) + '<b>' + RT().moodName(cur) + '</b></span>' + RT().WHY.map(function (w, i) { return KT.level(r, no) === 1 && i % 2 ? '' : big('y' + i, y === i, A.icon(WHY_IC[i]), w); }).join('') + '</div>';
      return head(r, no, '오늘 기분은 어때요?') + '<div class="fst-pick">' + RT().moodSet(r, no).map(function (k) { return big('m' + k, !guest && k === cur, RT().face(k), RT().moodName(k)); }).join('') + '</div>';
    }, function (k) {
      if (k[0] === 'm') { RT().setMood(r, no, k.slice(1)); why = true; S.paint(); paint(); return; }
      var i = +k.slice(1); if (RT().why(r, no) !== i) RT().setWhy(r, no, i); S.end(); paint();
    });
  }
  function prizeSheet(r, no, p, paint, then) {
    var lv = no ? KT.level(r, no) : 3, l = []; for (var i = 0; i < SL.N; i++) if (SL.info(r, 'R', i)) l.push(i); l = l.slice(0, lv === 1 ? 2 : lv === 2 ? 4 : 6);
    if (!l.length) { KT.toast('「단계 정하기」에서 보상을 먼저 넣어 주세요'); return; }
    var S = sheet('fst-pz', '끝나고 하고 싶은 것', function () {
      var z = rec(r, no, p).z; return head(r, no, '공부를 다 하면 무엇을 할까요?') + '<div class="fst-pick">' + l.map(function (i) { var x = SL.info(r, 'R', i); return big('z' + i, z === i, x.ic, x.n); }).join('') + '</div>';
    }, function (k) { putRec(r, no, p, function (v) { v.z = +k.slice(1); }); S.end(); paint(); if (then) then(); });
  }

  // ───── 다 했어요 → 보상 ─────
  var play = {}, tick = 0; // 노는 중: "방|번호" → { end, all, p }
  function beat(paint) {
    if (tick) return;
    tick = setInterval(function () {
      Object.keys(play).forEach(function (k) {
        var w = play[k]; if (w.sheet) w.sheet.paint(); if (Date.now() < w.end) return;
        var a = k.split('|'); delete play[k]; putRec(a[0], +a[1], w.p, function (v) { v.got = 1; });
        KT.chime(); KT.say('시간이 다 됐어요'); if (w.sheet) w.sheet.end(); KT.toast((!+a[1] ? '우리 교실' : esc(KT.label(a[0], +a[1]))) + ' · 노는 시간이 끝났어요'); paint();
      });
      if (!Object.keys(play).length) { clearInterval(tick); tick = 0; }
    }, 1000);
  }
  function pie(f) { var a = 2 * Math.PI * Math.max(.0001, Math.min(.9999, f)), x = 50 + 44 * Math.sin(a), y = 50 - 44 * Math.cos(a); return '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="#fff" stroke="#E3E6EC" stroke-width="4"/><path d="M50 50V6A44 44 0 ' + (f > .5 ? 1 : 0) + ' 1 ' + x.toFixed(2) + ' ' + y.toFixed(2) + 'z" fill="#FF8FA8"/></svg>'; }
  function reward(r, no, p, ctx) {
    var id = r + '|' + no, z = rec(r, no, p).z, x = SL.info(r, 'R', z); if (!x) { prizeSheet(r, no, p, ctx.paint, function () { reward(r, no, p, ctx); }); return; }
    var S = sheet('fst-rw', '보상', function () {
      var w = play[id], left = w ? Math.max(0, w.end - Date.now()) : 0, st = '';
      if (!w) for (var i = 0; i < 9; i++) st += '<i style="left:' + (4 + i * 11.5) + '%;animation-delay:' + (i * .37 % 2).toFixed(2) + 's">★</i>';
      return '<div class="fst-fall" aria-hidden="true">' + st + '</div>' + head(r, no, w ? esc(x.n) : '모두 했어요! 정말 잘했어요') +
        '<div class="fst-show">' + (w ? '<span class="fst-pie">' + pie(left / w.all) + '<b>' + (left > 60000 ? Math.ceil(left / 60000) + '분' : Math.ceil(left / 1000) + '초') + '</b></span>' : '<span class="fst-hop">' + chars(r, no, p) + '</span>') + '<span class="fst-gift">' + x.ic + '<b>' + esc(x.n) + '</b></span></div>' +
        '<footer class="fbd-pf">' + (w ? '<button type="button" class="fbd-pill fst-go" data-s="stop">그만할래요</button>' : '<button type="button" class="fbd-pill" data-s="other">다른 것 고르기</button><button type="button" class="fbd-pill fbd-on fst-go" data-s="go">시작하기</button>') + '</footer>';
    }, function (k) {
      if (k === 'other') { S.end(); prizeSheet(r, no, p, ctx.paint, function () { reward(r, no, p, ctx); }); return; }
      if (k === 'stop') { delete play[id]; putRec(r, no, p, function (v) { v.got = 1; }); S.end(); ctx.paint(); return; }
      if (!x.rw) { putRec(r, no, p, function (v) { v.got = 1; }); S.end(); ctx.leave(); SL.run({ r: r, no: no, key: 'R', i: z, back: ctx.back, todo: ctx.back }); return; } // 프로그램·주소는 바로 열어요
      var all = data().m * 60000; play[id] = { end: Date.now() + all, all: all, p: p, sheet: S }; S.paint(); ctx.paint(); beat(function () { if (D.querySelector('.ftd-wrap')) ctx.paint(); });
    });
    if (play[id]) play[id].sheet = S;
    S.onEnd = function () { if (play[id]) play[id].sheet = null; };
  }

  /** 판에서 누른 것. ctx = { r, paint(), leave(), back() } */
  function act(k, ctx) {
    var m = /^fst-([msz])-(\d+)-(\d+)(?:-(\d+))?$/.exec(k); if (!m) return;
    var r = ctx.r, no = +m[2], p = +m[3], g = group(r, p), src = g.on && no ? 0 : no, n = planAt(r, src, p).n, q = rec(r, no, p), c = Math.min(rec(r, src, p).c || 0, n); // 다 같이 하면 ✓ 는 함께 세요
    if (m[1] === 'm') moodSheet(r, no, ctx.paint);
    else if (m[1] === 'z') { if (c >= n && q.z != null) reward(r, no, p, ctx); else prizeSheet(r, no, p, ctx.paint, c >= n ? function () { reward(r, no, p, ctx); } : null); }
    else {
      var up = +m[4] >= c; putRec(r, no, p, function (v) { v.c = c + (up ? 1 : -1); if (!up) delete v.got; }); if (!up) delete play[r + '|' + no]; ctx.paint();
      if (up && c + 1 >= n) { KT.say('모두 했어요! 정말 잘했어요'); if (g.on && g.own) KT.toast('모두 했어요! 친구마다 고른 것을 눌러요'); else reward(r, no, p, ctx); }
    }
  }

  // ───── 단계 정하기(선생님) ─────
  function setup(o) {
    var r = KT.room(), at = KT.now(), P = G.JMBellSet && G.JMBellSet.maxPeriod ? G.JMBellSet.maxPeriod() : 6, l0 = people(r), p = l0[0] ? l0[0].p : 0;
    function who(q) { return who0(r, q); }
    function sk(no) { return no ? subj(r, no, p) : gkey(p); }
    function save(no, fn) { var o = data(), k = r + '|' + no + '|' + sk(no), v = o.s[k] || { n: 3, t: [] }; fn(v); o.s[k] = v; put(o); }
    for (var i = 1; !p && i <= P; i++) if (who(i).length) p = i; p = p || 1;
    var S = KT.screen({ title: '단계 정하기', back: o.back, cls: 'fbd fst-set', onAct: function (k) {
      var m, no, v;
      if ((m = /^p-(\d+)$/.exec(k))) p = +m[1];
      else if ((m = /^min-(\d+)$/.exec(k))) { v = data(); v.m = +m[1]; put(v); }
      else if ((m = /^slot-(\d)$/.exec(k))) { SL.pick({ r: r, no: 0, key: 'R', i: +m[1], name: '보상 ', done: paint }); return; }
      else if ((m = /^([-+=])(\d+)$/.exec(k))) {
        no = +m[2]; v = planAt(r, no, p);
        if (m[1] === '=') { who(p).forEach(function (x) { putPlan(r, x, subj(r, x, p), { n: v.n, t: v.t.slice() }); }); KT.toast('모두 똑같이 맞췄어요'); }
        else save(no, function (w) { w.n = Math.max(1, Math.min(MAX, v.n + (m[1] === '+' ? 1 : -1))); });
      } else if (k === 'solo' || k === 'all') save(0, function (w) { if (k === 'all') w.on = 1; else delete w.on; });
      else if (k === 'own' || k === 'one') save(0, function (w) { if (k === 'own') w.own = 1; else delete w.own; });
      else if ((m = /^h-(\d)$/.exec(k))) save(0, function (w) { w.h = TOPICS[+m[1]]; });
      else if ((m = /^t(\d+)-(\d)$/.exec(k))) { nameSheet(+m[1], +m[2]); return; }
      paint(k);
    } });
    function nameSheet(no, i) {
      var v = planAt(r, no, p);
      function set(t) { for (var q = 0; q < v.n; q++) v.t[q] = v.t[q] || ''; v.t[i] = t; save(no, function (w) { w.t = v.t; }); N.end(); paint(); }
      var N = sheet('fst-name', '단계 이름', function () {
        return head(r, no, (i + 1) + '단계에서 무엇을 하나요?') + '<div class="fst-pick">' + NAMES.map(function (x, q) { return big('n' + q, v.t[i] === x[0], A.icon(x[1]), x[0]); }).join('') + '</div><form class="fbd-own"><input maxlength="10" autocomplete="off" placeholder="직접 쓰기" aria-label="단계 이름 직접 쓰기"><button type="submit" class="fbd-pill">쓰기</button><button type="button" class="fbd-pill" data-s="none">숫자만 보이기</button></form>';
      }, function (k) { set(k === 'none' ? '' : NAMES[+k.slice(1)][0]); });
      N.el.addEventListener('submit', function (e) { e.preventDefault(); var t = N.el.querySelector('input').value.replace(/[<>]/g, '').trim().slice(0, 10); if (t) set(t); });
    }
    function paint(focus) {
      var l = who(p), min = data().m;
      S.tools('<div class="fbd-seg" role="group" aria-label="몇 교시">' + Array.apply(null, Array(P)).map(function (_, i) { return '<button type="button" class="fbd-gb' + (p === i + 1 ? ' fbd-on' : '') + '" data-k="p-' + (i + 1) + '" aria-pressed="' + (p === i + 1) + '">' + (i + 1) + '교시</button>'; }).join('') + '</div>');
      var g = group(r, p);
      function num(no, v) { return '<div class="fst-num"><button type="button" data-k="-' + no + '" aria-label="단계 줄이기"' + (v.n <= 1 ? ' disabled' : '') + '>−</button><b>' + v.n + '</b><button type="button" data-k="+' + no + '" aria-label="단계 늘리기"' + (v.n >= MAX ? ' disabled' : '') + '>+</button></div>'; }
      function names(no, v) { var h = ''; for (var i = 0; i < v.n; i++) h += '<button type="button" class="fst-tn" data-k="t' + no + '-' + i + '" aria-label="' + (i + 1) + '단계 이름 바꾸기">' + '<b>' + (i + 1) + '</b>' + (stepIc(v.t[i]) ? '<span>' + stepIc(v.t[i]) + '</span>' : '') + (v.t[i] ? esc(v.t[i]) : '이름 넣기') + '</button>'; return '<div class="fst-tns">' + h + '</div>'; }
      function seg(l) { return '<div class="fbd-seg" role="group">' + l.map(function (x) { return '<button type="button" class="fbd-gb' + (x[2] ? ' fbd-on' : '') + '" data-k="' + x[0] + '" aria-pressed="' + !!x[2] + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
      var solo = l.map(function (no) {
        var v = planAt(r, no, p);
        return '<div class="fst-row"><span class="fst-rc">' + KT.charH(r, no) + '</span><div class="fst-rn"><b>' + esc(KT.label(r, no)) + '</b><small>' + esc(subj(r, no, p) || '과목 없음') + '</small></div>' + num(no, v) + names(no, v) + (l.length > 1 ? '<button type="button" class="fbd-pill fst-same" data-k="=' + no + '">모두 이렇게</button>' : '') + '</div>';
      }).join('');
      var all = '<div class="fst-gp"><label><b>주제</b><input class="fst-h" maxlength="14" autocomplete="off" placeholder="예: 겨울 카드 만들기" value="' + esc(g.h) + '"></label><div class="fst-tns">' + TOPICS.map(function (t, i) { return '<button type="button" class="fst-tn fst-tp" data-k="h-' + i + '">' + t + '</button>'; }).join('') + '</div>' +
        '<div class="fst-gl"><b>단계</b>' + num(0, g) + '</div>' + names(0, g) + '<div class="fst-gl"><b>끝나면 하는 것</b>' + seg([['one', '같이 하나', !g.own], ['own', '각자 고르기', g.own]]) + '</div></div>';
      S.body.innerHTML = '<div class="fst-sg"><section class="fst-list"><div class="fst-how"><b>' + p + '교시는 어떻게 해요?</b>' + seg([['solo', '친구마다 따로', !g.on], ['all', '다 같이', g.on]]) + '</div>' + (!l.length ? '<p class="fbd-none">' + DAYS[at.getDay()] + '요일 ' + p + '교시에는 오는 친구가 없어요.</p>' : g.on ? all : solo) + '<p class="fst-tip">' + (g.on ? '다음 주 같은 시간에도 이대로 나와요.' : '같은 과목 시간에는 다음에도 이대로 나와요.') + '</p></section>' +
        '<section class="fbd-c fst-rwd"><h3>끝나면 할 수 있는 것</h3><div class="fbd-mine fbd-edit">' + SL.html({ r: r, no: 0, key: 'R', n: SL.N, sub: '', ed: true, attr: 'data-k' }) + '</div><div class="fst-min"><b>노는 시간</b><div class="fbd-seg" role="group" aria-label="노는 시간">' + [3, 5, 10].map(function (x) { return '<button type="button" class="fbd-gb' + (min === x ? ' fbd-on' : '') + '" data-k="min-' + x + '" aria-pressed="' + (min === x) + '">' + x + '분</button>'; }).join('') + '</div></div></section></div>';
      var f = focus && S.el.querySelector('[data-k="' + focus + '"]'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
    }
    S.el.addEventListener('change', function (e) { if (e.target.classList.contains('fst-h')) { var t = e.target.value.replace(/[<>]/g, '').trim().slice(0, 14); save(0, function (w) { w.h = t; }); } });
    paint(); return true;
  }
  G.JMFlagStart = { people: people, html: html, act: act, setup: setup, forget: forget };
})(window);
