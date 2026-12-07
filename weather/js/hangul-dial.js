/*
 * hangul-dial.js — 「글자 짝꿍」 다이얼 조작(자물쇠 숫자판처럼 돌려 자모 고르기) · 서울정문학교 상황판 · 바닐라 JS
 * ------------------------------------------------------------
 * 목업 mockup/hangul-flip.html(다이얼 시안)을 실제 활동에 옮긴 것. 활동(js/hangul-flip.js)은 설정 input==='dial' 이고 이 파일이 있으면
 * 조각 트레이 대신 이 다이얼 판(board)을 그려요. 정답·소리값은 js/hangul-logic.js(JMHangulLogic) 한 곳.
 *
 *   JMHangulDial.render(hostEl, {list, answer, start, magnet, role, label, onPick, onSettle, onConfirm, onMove, speak, compact, still}) → 다이얼 하나
 *       ㄱ에서 위로 밀면 ㄴㄷㄹㅁ… 순서로 돌고(끝 → 처음 순환), 위아래 이웃 글자는 흐리게. 놓으면 가장 가까운 글자에 스냅(자석 magnet 이면 정답 근처에서 정답으로).
 *       끌기(마우스·터치 pointer events) · 가볍게 쓸기(한 칸) · 세게 쓸기(관성) · 마우스 휠 · 키보드 ↑↓ · 이웃 글자 톡(한 칸) · ▲▼ 단추(board).
 *       가운데 틀에 멈춘 자모는 「후보」일 뿐 — 자동으로 정해지지 않아요(onConfirm = Enter/Space, board 의 「✓ 정해요」).
 *       → {el, step(d), goto(i, ms), index(), value(), lock(), setActive(on), showAns(on), hintDir(d), refit(), destroy()}
 *   JMHangulDial.board(hostEl, {syl, level, roles, todo, locked, hintSec, speak, ding, msg, onPreview, onRight, onWrong, onDone, onHint(도움 단계 l · 0 = 지움), demo, word, si, tempo, still})
 *       글자 하나의 다이얼 판: 목표 글자의 정석 틀 모양 + ▲ · ✓ 정해요 · ▼. 배치는 목표 글자(정답)로 처음부터 정해요(boardOrient):
 *       세로형·합성형 = 윗줄 자음·모음 + 아랫줄 받침 / 가로형(ㅗㅛㅜㅠㅡ) = 자음 위 · 모음 그 아래 · 받침 맨 아래(학생이 돌리는 후보와 상관없이 그대로).
 *       「정해요」: 맞으면 딩 + 자모 소리 · 초록 고정 · 다음 다이얼 열림 / 틀리면 빨강·X 없이 「다시 돌려 봐요」 + 방향(▲/▼) 힌트.
 *       시간 지연 도움 사다리(JMHangulLogic.hintDelays): ① 방향 단추(또는 정답이면 「정해요」) 반짝 → ② 다이얼에 방향 화살표·정답 자리 표시 → ③ 다이얼이 천천히 정답까지(정하는 건 학생).
 *       demo:true = 구경(쉬움 첫 낱말): 다이얼이 저절로 정답까지 돌고 「정해요」가 눌리는 장면.
 *   순수 계산(node 시험): listFor(수준, 역할, 정답) · fullList · startFor · magnetFor · snapIndex · dirTo · mod · rolesFor · answerFor · mapRoles · passSound
 *
 * 수준별 목록(합성 모음 ㅘ 등·겹받침 ㄺ 등은 다이얼에서 「한 항목」 — 조각 2개 합치기는 누르기 방식 전용):
 *   쉬움 = 짧은 후보 순서(정답 + 헷갈리는 3개, 가나다 순) · 정답 바로 아래에서 시작 · 자석 강하게(.78)
 *   보통 = 기본 자음 14 + 쌍자음 5 / 단모음 10 + ㅐㅒㅔㅖ · ㄱ(ㅏ)부터 · 자석 약하게(.4)
 *   어려움 = 전부(자음 19 · 모음 21 · 받침 「없음」+27) · 자석 없음
 *   (정답이 그 수준 목록에 없으면 — 교사 설정 「모든 글자」 등 — 제자리 순서에 끼워 넣어요)
 * 움직임: ?fx=lite(html.fx-lite) · html.mg-zoom · prefers-reduced-motion 에서는 관성·스냅 애니메이션 없이 즉시. 이름은 hd-(다이얼)·hdb-(판).
 */
(function (root, factory) {
  var isNode = typeof module === 'object' && module.exports;
  var L = isNode ? require('./hangul-logic.js') : root.JMHangulLogic;
  var api = factory(L, isNode ? null : root);
  if (isNode) module.exports = api; else root.JMHangulDial = api;
})(typeof self !== 'undefined' ? self : this, function (L, global) {
  'use strict';
  var NONE = L ? L.NONE : '없음';
  /* 다이얼이 도는 순서(가나다 순서를 지키고 쌍자음·이중모음·겹받침은 뒤에) */
  var C_BASIC = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ', C_DBL = 'ㄲㄸㅃㅆㅉ';
  var V_BASIC = 'ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ', V_MID = 'ㅐㅒㅔㅖ', V_CMP = 'ㅘㅙㅚㅝㅞㅟㅢ';
  var F_ONE = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ', F_DBL = 'ㄲㅆ', F_CMP = 'ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ';
  var ORDER = { c: (C_BASIC + C_DBL).split(''), v: (V_BASIC + V_MID + V_CMP).split(''), f: [NONE].concat((F_ONE + F_DBL + F_CMP).split('')) };
  var ROLE_NM = { c: '자음', v: '모음', f: '받침' };
  var MAG = { easy: 0.78, normal: 0.4, hard: 0 };
  /* 겹받침·받침의 헷갈리는 짝(쉬움 짧은 목록용 — 자음·모음은 JMHangulLogic.DIS) */
  var F_DIS = { 'ㄳ': ['ㄱ', 'ㅅ', 'ㄺ'], 'ㄵ': ['ㄴ', 'ㅈ', 'ㄶ'], 'ㄶ': ['ㄴ', 'ㅎ', 'ㄵ'], 'ㄺ': ['ㄹ', 'ㄱ', 'ㄻ'], 'ㄻ': ['ㄹ', 'ㅁ', 'ㄺ'], 'ㄼ': ['ㄹ', 'ㅂ', 'ㄺ'],
    'ㄽ': ['ㄹ', 'ㅅ', 'ㄼ'], 'ㄾ': ['ㄹ', 'ㅌ', 'ㄽ'], 'ㄿ': ['ㄹ', 'ㅍ', 'ㄾ'], 'ㅀ': ['ㄹ', 'ㅎ', 'ㄶ'], 'ㅄ': ['ㅂ', 'ㅅ', 'ㄳ'] };

  function mod(a, n) { return n ? ((a % n) + n) % n : 0; }
  function lvId(x) { var l = L && L.level ? L.level(x) : null; return l ? l.id : (x === 'normal' || x === 'hard' ? x : 'easy'); }
  function gIdx(role, j) { var i = (ORDER[role] || []).indexOf(j); return i < 0 ? 999 : i; }
  function sortRole(role, arr) { return arr.slice().sort(function (a, b) { return gIdx(role, a) - gIdx(role, b); }); }

  /** 그 수준의 다이얼 전체 순서(정답과 상관없이) */
  function fullList(levelId, role) {
    var id = lvId(levelId);
    if (role === 'c') return (id === 'easy' ? C_BASIC : C_BASIC + C_DBL).split('');
    if (role === 'v') return (id === 'easy' ? V_BASIC : id === 'normal' ? V_BASIC + V_MID : V_BASIC + V_MID + V_CMP).split('');
    if (role === 'f') return id === 'hard' ? ORDER.f.slice() : (id === 'easy' ? F_ONE : F_ONE + F_DBL).split('');
    return [];
  }
  /** 다이얼 목록: 쉬움 = 짧은 후보(정답 + 헷갈리는 3개, 가나다 순), 보통·어려움 = 수준 전체. 정답은 늘 정확히 한 번 들어 있어요.
   *  opts.short(true/false) 로 쉬움 방식을 바꿀 수 있어요. */
  function listFor(levelId, role, answer, opts) {
    opts = opts || {};
    if (role === 'v2') role = 'v'; if (role === 'f2') role = 'f';
    var id = lvId(levelId), short = opts.short != null ? !!opts.short : id === 'easy', full = fullList(id, role);
    if (!short) { var out = full.slice(); if (answer && out.indexOf(answer) < 0) { out.push(answer); out = sortRole(role, out); } return out; }
    var dis = role === 'f' ? (F_DIS[answer] || (L && L.DIS[answer]) || []) : ((L && L.DIS[answer]) || []);
    var pick = [answer];
    dis.forEach(function (d) { if (pick.length < 4 && d !== answer && pick.indexOf(d) < 0 && gIdx(role, d) < 999 && (role !== 'f' || d !== NONE)) pick.push(d); });
    for (var i = 0; pick.length < 4 && i < full.length; i++) if (pick.indexOf(full[i]) < 0) pick.push(full[i]);
    return sortRole(role, pick);
  }
  /** 시작 칸: 쉬움 = 정답 바로 아래 칸(위로 한 번 밀면 정답), 보통·어려움 = 맨 앞(ㄱ·ㅏ·없음)부터, 정답이 맨 앞이면 그다음 칸 */
  function startFor(levelId, list, ansIdx) {
    var n = list.length; if (n < 2) return 0;
    if (lvId(levelId) === 'easy') return mod(ansIdx - 1, n);
    return ansIdx === 0 ? 1 : 0;
  }
  function magnetFor(levelId) { return MAG[lvId(levelId)] || 0; }
  /** 놓은 자리 pos(실수) → 멈출 칸(정수, 순환 전 값). 자석 magnet>0 이면 정답(ans)에서 magnet 칸 안쪽일 때 정답으로 */
  function snapIndex(pos, n, ans, magnet) {
    var b = Math.round(pos);
    if (magnet > 0 && ans >= 0 && n > 0) { var a = ans + n * Math.round((pos - ans) / n); if (Math.abs(pos - a) < magnet) return a; }
    return b;
  }
  /** 정답 쪽으로 가는 짧은 방향: +1(위로 밀기 ▲) · -1(아래로 ▼) · 0(이미 정답) */
  function dirTo(idx, ans, n) { var fw = mod(ans - idx, n); if (!fw) return 0; return fw <= n - fw ? 1 : -1; }
  /** 다이얼 판의 역할: 자음·모음(+받침 — 받침이 있거나 어려움). 합성 모음·겹받침은 한 칸 */
  function rolesFor(s, levelId) { return ['c', 'v'].concat(s && (s.f || lvId(levelId) === 'hard') ? ['f'] : []); }
  /** 다이얼 판 배치: 'h' 가로형(자음 위·모음 아래 세로로 쌓기) · 'v' 세로형·합성형(자음·모음 옆으로). 목표 글자 s 로만 정해요 */
  function boardOrient(s) { return s && s.o === 'h' ? 'h' : 'v'; }
  function answerFor(s, r) { return r === 'c' ? s.c : r === 'v' || r === 'v2' ? s.v : (s.f || NONE); }
  /** 조각 방식의 칸 목록(v2·f2 포함) → 다이얼 역할(v2→v, f2→f, 겹치지 않게) */
  function mapRoles(roles) { var out = []; (roles || []).forEach(function (r) { var k = r === 'v2' ? 'v' : r === 'f2' ? 'f' : r; if (out.indexOf(k) < 0) out.push(k); }); return out; }
  /** 지날 때 들려줄 소리값: 자음 그·느·드 · 모음 아·야 · 받침 윽·은 · 소리 없는 ㅇ 은 '' · 없음은 「없음」 */
  function passSound(j, r) { if (j === NONE) return '없음'; return L ? L.sndOf(j, r === 'f' ? 'f' : r) : j; }
  function judge(answer, cand) { return !!answer && answer === cand; }

  var api = { ORDER: ORDER, MAG: MAG, NONE: NONE, fullList: fullList, listFor: listFor, startFor: startFor, magnetFor: magnetFor, snapIndex: snapIndex, dirTo: dirTo, mod: mod,
    rolesFor: rolesFor, boardOrient: boardOrient, answerFor: answerFor, mapRoles: mapRoles, passSound: passSound, judge: judge };
  if (!global || !global.document) return api;

  /* ═════════ 화면 ═════════ */
  var doc = global.document;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function reduced() {
    try { var cl = doc.documentElement.classList; if (cl.contains('fx-lite') || cl.contains('mg-zoom')) return true; return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function easeIO(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function now() { return global.performance && global.performance.now ? global.performance.now() : Date.now(); }
  var ARW = '<svg class="hd-arw" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CHK = '<svg class="hf-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function lab(j) { return j === NONE ? '없음' : j; }

  /** 다이얼 하나 */
  function render(host, cfg) {
    cfg = cfg || {};
    var list = (cfg.list || []).slice(), n = list.length, ans = cfg.answer != null ? list.indexOf(cfg.answer) : (cfg.ansIdx != null ? cfg.ansIdx : -1);
    var role = cfg.role || 'c', still = function () { return cfg.still != null ? !!cfg.still : reduced(); };
    var pos = cfg.start != null ? +cfg.start : (ans >= 0 ? startFor('normal', list, ans) : 0), last = Math.round(pos), raf = 0, tgt = null, drag = null, dead = false, active = cfg.active !== false, locked = false, showA = !!cfg.showAns;
    var SPAN = cfg.compact ? 1 : 2;   // 보이는 이웃 수(위아래)
    var el = doc.createElement('div');
    el.className = 'hd hd-' + role + (cfg.compact ? ' hd-compact' : '');
    el.setAttribute('role', 'spinbutton'); el.setAttribute('aria-label', cfg.label || (ROLE_NM[role] || '') + ' 다이얼');
    el.setAttribute('aria-valuemin', '0'); el.setAttribute('aria-valuemax', String(Math.max(0, n - 1)));
    var it = ''; for (var k = -SPAN - 1; k <= SPAN + 1; k++) it += '<span class="hd-i" aria-hidden="true"></span>';
    el.innerHTML = '<div class="hd-win"><i class="hd-fr" aria-hidden="true"></i><div class="hd-tk">' + it + '</div><span class="hd-hint" aria-hidden="true">' + ARW + '</span></div>';
    host.appendChild(el);
    var win = el.querySelector('.hd-win'), items = Array.prototype.slice.call(el.querySelectorAll('.hd-i')), ih = 40;
    function on() { return !dead && !locked && active; }
    function refit() { var h = win.clientHeight || 120; ih = cfg.compact ? h * 0.5 : h / 3; el.style.setProperty('--ih', ih.toFixed(1) + 'px'); render1(); }
    function render1() {
      var c = Math.round(pos);
      items.forEach(function (x, q) {
        var d = q - SPAN - 1, ix = mod(c + d, n), j = list[ix], dist = Math.abs(c + d - pos);
        if (x._j !== j) { x._j = j; x.textContent = lab(j); x.classList.toggle('hd-nn', j === NONE); }
        var an = showA && ix === ans; if (x._a !== an) { x._a = an; x.classList.toggle('hd-ans', an); }
        x.style.transform = 'translateY(' + ((c + d - pos) * 100).toFixed(2) + '%) scale(' + (1 - 0.18 * Math.min(dist, 1.3)).toFixed(3) + ')';
        x.style.opacity = locked && dist > 0.5 ? 0 : Math.max(0, 1 - dist * (cfg.compact ? 0.55 : 0.6)).toFixed(3);
      });
      var ci = mod(c, n);
      el.setAttribute('aria-valuenow', String(ci));
      var snd = passSound(list[ci], role);
      el.setAttribute('aria-valuetext', lab(list[ci]) + (snd && snd !== '없음' ? ' (' + snd + ')' : ''));
      if (c !== last) { last = c; if (cfg.onPick && !dead) cfg.onPick(list[ci], ci, D); }
    }
    function stop() { if (raf) { global.cancelAnimationFrame(raf); raf = 0; } }
    function settled() { tgt = null; if (cfg.onSettle && !dead) cfg.onSettle(list[mod(Math.round(pos), n)], mod(Math.round(pos), n), D); }
    function animTo(target, dur, fn) {
      stop(); tgt = target;
      if (still() || !dur) { pos = target; render1(); settled(); return; }
      var p0 = pos, t0 = now();
      (function tick() {
        if (dead) return;
        var t = Math.min(1, (now() - t0) / dur); pos = p0 + (target - p0) * fn(t); render1();
        if (t < 1) raf = global.requestAnimationFrame(tick); else { raf = 0; pos = target; render1(); settled(); }
      })();
    }
    function snap(p) { return snapIndex(p, n, ans, cfg.magnet || 0); }
    function stepFrom(d) {
      if (!on()) return;
      var base = raf && tgt !== null ? tgt : Math.round(pos);
      if (cfg.onMove) cfg.onMove(D);
      animTo(base + d, (cfg.magnet || 0) > 0.7 ? 320 : 240, easeOut);
    }
    function pd(e) {
      if (!on() || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault(); stop(); tgt = null;
      drag = { id: e.pointerId, y0: e.clientY, p0: pos, r0: Math.round(pos), t0: e.timeStamp, s: [{ y: e.clientY, t: e.timeStamp }], mv: false };
      try { win.setPointerCapture(e.pointerId); } catch (x) {}
      win.classList.add('hd-drag'); try { el.focus({ preventScroll: true }); } catch (x) {}
    }
    function pm(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dy = drag.y0 - e.clientY;
      if (!drag.mv && Math.abs(dy) > 6) { drag.mv = true; if (cfg.onMove) cfg.onMove(D); }
      if (!drag.mv) return;
      pos = still() ? drag.p0 + Math.round(dy / ih) : drag.p0 + dy / ih; render1();
      drag.s.push({ y: e.clientY, t: e.timeStamp }); if (drag.s.length > 6) drag.s.shift();
    }
    function pu(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dd = drag; drag = null; win.classList.remove('hd-drag');
      if (e.type === 'pointercancel') { animTo(snap(pos), 0); return; }
      if (!dd.mv) {   // 톡: 위·아래 이웃 글자를 누르면 그 글자가 가운데로(한 칸)
        var r = win.getBoundingClientRect(), f = (e.clientY - r.top) / (r.height || 1), edge = cfg.compact ? 0.25 : 1 / 3;
        if (f < edge) stepFrom(-1); else if (f > 1 - edge) stepFrom(1);
        return;
      }
      var s = dd.s, a = s[0], b = s[s.length - 1], dt = Math.max(1, b.t - a.t), v = (a.y - b.y) / ih / dt, disp = dd.y0 - b.y, dur = e.timeStamp - dd.t0, target;
      if (still()) target = snap(pos);
      else if (Math.abs(disp) < ih * 0.9 && dur < 380 && Math.abs(disp) > 10) target = dd.r0 + (disp > 0 ? 1 : -1);   // 가볍게 쓸면 한 칸
      else target = snap(pos + Math.max(-6, Math.min(6, v * 170)));                                                    // 세게 쓸면 관성
      animTo(target, Math.min(620, (220 + Math.abs(target - pos) * 80) * ((cfg.magnet || 0) > 0.7 ? 1.3 : 1)), easeOut);
    }
    win.addEventListener('pointerdown', pd); win.addEventListener('pointermove', pm); win.addEventListener('pointerup', pu); win.addEventListener('pointercancel', pu);
    var wacc = 0, wt = 0;
    win.addEventListener('wheel', function (e) {
      if (!on()) return; e.preventDefault();
      if (e.timeStamp - wt > 250) wacc = 0; wt = e.timeStamp; wacc += e.deltaY;
      if (Math.abs(wacc) >= 30) { var d = wacc > 0 ? 1 : -1; wacc = 0; stepFrom(d); }
    }, { passive: false });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowUp') { e.preventDefault(); stepFrom(1); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); stepFrom(-1); }
      else if ((e.key === 'Enter' || e.key === ' ') && cfg.onConfirm && on()) { e.preventDefault(); cfg.onConfirm(D); }
    });
    var D = {
      el: el, n: n, list: list, ans: ans, role: role,
      step: stepFrom,
      index: function () { return mod(Math.round(raf && tgt !== null ? tgt : pos), n); },
      value: function () { return list[D.index()]; },
      settle: function () { if (raf && tgt !== null) { stop(); pos = tgt; tgt = null; render1(); } return D.value(); },   // 도는 중이면 멈출 칸으로 바로
      goto: function (ix, dur) { var b = Math.round(pos), fw = mod(ix - b, n), bw = n - fw, d = fw <= bw ? fw : -bw; if (!d) { settled(); return; } animTo(b + d, dur, easeIO); },
      lock: function () { locked = true; stop(); drag = null; pos = Math.round(pos); el.classList.add('hd-lock'); el.classList.remove('hd-on', 'hd-h2', 'hd-dn'); el.setAttribute('aria-disabled', 'true'); el.tabIndex = -1; render1(); },
      setActive: function (v) { active = !!v; el.classList.toggle('hd-on', active && !locked); el.classList.toggle('hd-wait', !active && !locked); el.tabIndex = active && !locked ? 0 : -1; el.setAttribute('aria-disabled', active && !locked ? 'false' : 'true'); },
      showAns: function (v) { showA = !!v; items.forEach(function (x) { x._a = null; }); render1(); },
      hintDir: function (d) { el.classList.toggle('hd-h2', !!d); el.classList.toggle('hd-dn', d < 0); },
      refit: refit,
      isLocked: function () { return locked; },
      destroy: function () { dead = true; stop(); if (ro) ro.disconnect(); if (el.parentNode) el.parentNode.removeChild(el); }
    };
    var ro = global.ResizeObserver ? new global.ResizeObserver(function () { refit(); }) : null; if (ro) ro.observe(win);
    D.setActive(active); refit();
    return D;
  }

  /* ── 다이얼 판(글자 하나) ── */
  function prompt(r, s, lv) {
    if (r === 'c') return '자음 다이얼을 돌려요. 가운데 글자가 맞으면 「정해요」';
    if (r === 'v') return s && s.cmpV ? '모음 다이얼을 돌려요(' + esc(s.v) + ' 같은 모음도 하나로 있어요)' : '모음 다이얼을 돌려요';
    return lv === 'hard' && !(s && s.f) ? '받침 다이얼이에요. 받침이 없으면 「없음」에서 「정해요」' : (s && s.dblF ? '받침 다이얼을 돌려요(겹받침도 하나로 있어요)' : '받침 다이얼을 돌려요');
  }
  function board(host, o) {
    o = o || {};
    var s = o.syl, lv = lvId(o.level), roles = o.roles || rolesFor(s, lv), todo = (o.todo || roles).filter(function (r) { return roles.indexOf(r) >= 0; }), tempo = +o.tempo > 0 ? +o.tempo : 1;
    var stillF = function () { return o.still != null ? !!o.still : reduced(); };
    var B = { dials: {}, cur: null, busy: false, timers: [], ht: [], rec: null, dead: false, lastSay: 0, saidJ: null, demo: !!o.demo, help: 0 };
    var hasF = roles.indexOf('f') >= 0;
    var root = doc.createElement('div'); root.className = 'hdb hdb-o' + boardOrient(s) + (hasF ? ' hdb-hasf' : '') + (o.compact ? ' hdb-compact' : '');
    function cell(r) { return '<div class="hdb-cell hdb-' + r + '" data-r="' + r + '"><span class="hdb-lab"><i class="hdb-mk"></i>' + ROLE_NM[r] + '</span><div class="hdb-host"></div></div>'; }
    root.innerHTML = '<div class="hdb-blk"><div class="hdb-r1">' + cell('c') + cell('v') + '</div>' + (hasF ? '<div class="hdb-r2">' + cell('f') + '</div>' : '') + '</div>' +
      '<div class="hdb-ctl"><button type="button" class="hf-btn hdb-step hdb-up" data-hd="up" aria-label="한 칸 위로 돌리기">▲</button>' +
      '<button type="button" class="hf-btn hf-pri hf-big hdb-ok" data-hd="ok" aria-label="이 글자로 정해요">' + CHK + '<span> 정해요</span></button>' +
      '<button type="button" class="hf-btn hdb-step hdb-dn" data-hd="dn" aria-label="한 칸 아래로 돌리기">▼</button></div>';
    host.appendChild(root);
    function q(sel) { return root.querySelector(sel); }
    function later(fn, ms) { var t = setTimeout(function () { if (!B.dead) fn(); }, Math.max(0, ms * tempo)); B.timers.push(t); return t; }
    function say(t) { if (t && o.speak) { try { o.speak(t); } catch (e) {} } }
    function ding() { if (o.ding) { try { o.ding(); } catch (e) {} } }
    function msg(h, c) { if (o.msg) o.msg(h, c); }
    function preview(r, j, state) { if (o.onPreview) { try { o.onPreview(r, j, state); } catch (e) {} } }

    roles.forEach(function (r) {
      var ansJ = answerFor(s, r), lst = listFor(lv, r, ansJ, { short: o.short }), ai = lst.indexOf(ansJ), isTodo = todo.indexOf(r) >= 0;
      var d = render(q('.hdb-' + r + ' .hdb-host'), {
        list: lst, answer: ansJ, role: r, start: isTodo ? startFor(lv, lst, ai) : ai, magnet: magnetFor(lv), active: false, still: o.still, showAns: lv === 'easy' && !B.demo,
        label: ROLE_NM[r] + ' 다이얼',
        onPick: function (j) { if (B.cur !== r || B.dead) return; preview(r, j, 'try'); if (!B.demo) passSay(j, r); },
        onSettle: function (j) { if (B.cur !== r || B.dead) return; preview(r, j, 'try'); if (B.demo) return; if (B.saidJ !== j) { B.saidJ = j; B.lastSay = now(); say(passSound(j, r)); } settleMsg(j, r); arm(false); },
        onMove: function () { if (B.cur !== r || B.demo) return; clearHint(); },
        onConfirm: function () { if (B.cur === r && !B.demo) confirm(); }
      });
      B.dials[r] = d;
      if (!isTodo) { d.lock(); preview(r, ansJ, 'lock'); }
    });
    function passSay(j, r) {   // 지날 때마다 소리값 — 아주 빨리 돌 때는 건너뛰고 멈추면 들려줘요
      var t = now(); if (t - B.lastSay < 230) return;
      B.lastSay = t; B.saidJ = j; say(passSound(j, r));
    }
    function settleMsg(j, r) {
      if (r === 'c' && j === 'ㅇ') msg('ㅇ은 소리가 없는 자음이에요. 맞으면 「정해요」를 눌러요');
      else if (j === NONE) msg('받침 「없음」이에요. 맞으면 「정해요」를 눌러요');
      else msg('가운데 <b>' + esc(j) + '</b>' + (passSound(j, r) ? ' (' + esc(passSound(j, r)) + ')' : '') + ' — 맞으면 「정해요」를 눌러요');
    }
    function setCtl(dis) { [].forEach.call(root.querySelectorAll('[data-hd]'), function (b) { b.disabled = !!dis; }); }
    function next() {
      B.cur = todo.filter(function (r) { return !B.dials[r].isLocked(); })[0] || null;
      roles.forEach(function (r) { var d = B.dials[r]; if (!d.isLocked()) d.setActive(r === B.cur); root.querySelector('.hdb-' + r).classList.toggle('hdb-cur', r === B.cur); });
      if (!B.cur) return false;
      var d = B.dials[B.cur];
      B.rec = { w: o.word || '', si: o.si != null ? o.si : 0, r: B.cur, j: answerFor(s, B.cur), wrong: 0, help: 0 };
      B.saidJ = null; preview(B.cur, d.value(), 'try');
      if (B.demo) { setCtl(true); msg('구경해요. 다이얼이 돌아가요'); later(demoTurn, 900); return true; }
      setCtl(false); msg(prompt(B.cur, s, lv));
      if (!o.noFocus) try { d.el.focus({ preventScroll: true }); } catch (e) {}
      arm(false); return true;
    }
    /* ── 도움 사다리 ── */
    function clearHintUI() {
      [].forEach.call(root.querySelectorAll('.hf-hint'), function (b) { b.classList.remove('hf-hint'); });
      roles.forEach(function (r) { B.dials[r].hintDir(0); });
      if (o.onHint) { try { o.onHint(0); } catch (e) {} }   // 도움 표시 지움(활동 쪽 그림 「글자 보기」 안내도)
    }
    function clearHint() { B.ht.forEach(clearTimeout); B.ht = []; clearHintUI(); }
    function arm(boost, keepUI) {
      B.ht.forEach(clearTimeout); B.ht = []; if (!keepUI) clearHintUI();
      if (B.dead || B.demo || !B.cur || B.busy) return;
      var del = L.hintDelays(lv, o.hintSec, boost);
      B.ht = del.map(function (t, i) { return setTimeout(function () { if (!B.dead && !B.busy && B.cur) hint(i + 1); }, Math.max(0, t * tempo)); });
    }
    function hint(l) {
      var d = B.dials[B.cur]; if (!d) return;
      if (B.rec) B.rec.help = Math.max(B.rec.help, l);
      if (o.onHint) { try { o.onHint(l); } catch (e) {} }   // 활동 쪽: 1단계부터 그림 테두리가 은은하게(「그림을 누르면 글자가 보여요」)
      var dir = dirTo(d.index(), d.ans, d.n);
      if (!dir) { q('.hdb-ok').classList.add('hf-hint'); if (l >= 2) msg('맞아요? 「정해요」를 눌러요', 'soft'); return; }
      q(dir > 0 ? '.hdb-up' : '.hdb-dn').classList.add('hf-hint');
      if (l >= 2) { d.hintDir(dir); d.showAns(true); msg('이쪽으로 돌려요 ' + (dir > 0 ? '▲' : '▼'), 'soft'); }
      if (l >= 3) d.goto(d.ans, stillF() ? 0 : 2000);   // 마지막 도움: 다이얼이 천천히 정답까지(그래도 「정해요」는 학생이)
    }
    /* ── 정해요 ── */
    function confirm() {
      if (B.dead || B.busy || !B.cur) return;
      var r = B.cur, d = B.dials[r], j = d.settle();
      clearHint();
      if (judge(answerFor(s, r), j)) accept(r, j);
      else {
        B.rec.wrong++; if (o.onWrong) { try { o.onWrong(r, j, B.rec); } catch (e) {} }
        var dir = dirTo(d.index(), d.ans, d.n);   // 빨강·X 없이: 「다시 돌려 봐요」 + 방향 힌트(▲/▼ 반짝)
        msg('다시 돌려 봐요 ' + (dir > 0 ? '▲' : '▼'), 'soft');
        if (dir) q(dir > 0 ? '.hdb-up' : '.hdb-dn').classList.add('hf-hint');
        arm(true, true);   // 틀린 뒤 도움은 빨리(1.2초) — 방금 켠 방향 힌트는 그대로
      }
    }
    function accept(r, j) {
      var d = B.dials[r]; B.busy = true; d.lock(); setCtl(true);
      preview(r, j, 'lock'); ding(); later(function () { say(passSound(j, r) === '없음' ? '받침이 없어요' : passSound(j, r)); }, 140);   // 딩 + 자모 소리
      root.querySelector('.hdb-' + r).classList.remove('hdb-cur');
      msg('맞아요', 'ok');
      var rec = B.rec; B.rec = null;
      if (o.onRight) { try { o.onRight(r, j, rec); } catch (e) {} }
      later(function () {
        B.busy = false;
        if (!next()) { setCtl(true); msg('모두 정했어요', 'ok'); later(function () { if (o.onDone) o.onDone(); }, 700); }
      }, 900);
    }
    /* ── 구경(쉬움 첫 낱말): 다이얼이 저절로 돌고 「정해요」가 눌려요 ── */
    function demoTurn() {
      var r = B.cur; if (!r) return; var d = B.dials[r], dist = Math.abs(dirTo(d.index(), d.ans, d.n)) ? Math.min(mod(d.ans - d.index(), d.n), mod(d.index() - d.ans, d.n)) : 0;
      d.goto(d.ans, stillF() ? 0 : Math.min(2800, 1400 + dist * 380));
      later(function () {
        var ok = q('.hdb-ok'); ok.classList.add('hdb-press'); msg(CHK + ' 정해요');
        later(function () { ok.classList.remove('hdb-press'); accept(r, d.settle()); }, 700);
      }, (stillF() ? 300 : Math.min(2800, 1400 + dist * 380)) + 1100);
    }
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hd]'); if (!b || b.disabled || B.dead || B.demo) return;
      var a = b.dataset.hd, d = B.cur && B.dials[B.cur];
      if (a === 'ok') confirm();
      else if (d && (a === 'up' || a === 'dn')) { b.classList.remove('hf-hint'); d.step(a === 'up' ? 1 : -1); }
    });
    var api2 = {
      root: root, state: B, dials: B.dials, confirm: confirm,
      current: function () { return B.cur; },
      destroy: function () { if (B.dead) return; B.dead = true; B.timers.forEach(clearTimeout); clearHint(); roles.forEach(function (r) { B.dials[r].destroy(); }); if (root.parentNode) root.parentNode.removeChild(root); }
    };
    next();
    return api2;
  }

  api.render = render; api.board = board; api.prompt = prompt;
  return api;
});
