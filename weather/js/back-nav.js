/* back-nav.js — 뒤로가기 한 곳 (정문학교 상황판)
 *
 * 규칙(전자칠판·폰 모두 같아요)
 *   · ◀ 뒤로  = 창 안에서 한 단계 위로(예: 갤러리 프로그램 → 목록, 하루 열기 「바꾸기」 → 처음 화면). 하위 화면에서만 보여요.
 *   · ✕ 닫기  = 창을 닫고 상황판으로. (창마다 오른쪽 위 ✕ , 아래 가운데 「닫기」(modal-safe.js))
 *   · 폰의 뒤로 가기 키·브라우저 뒤로 가기도 같은 순서: 하위 화면 → 위 화면 → 창 닫기 → (창이 없으면) 원래 동작(앱 나가기).
 *   · 뒤로 가기를 눌러도 읽던 음성은 멈춰요. 뒤로 가기를 막아 갇히게 하지 않아요(창이 하나도 없으면 아무것도 가로채지 않아요).
 *
 * 어떻게 알아내나: 창 쪽 파일은 건드리지 않고, 화면에 떠 있는 창(LAYER)과 창 안에 이미 있는 「한 단계 위로」 단추(UP)를 찾아서 대신 눌러 줘요.
 *   새 창이나 새 하위 화면이 생기면 아래 LAYER·UP 한 줄만 보태면 돼요. 창이 직접 알려 주려면 JMBack.register({ root, up }).
 *
 * 공개: JMBack.back() · JMBack.close() · JMBack.top() · JMBack.depth() · JMBack.state() · JMBack.register(def) · JMBack.sync()
 * 끄기: config.js 에 backNav: false (또는 주소 뒤 ?backnav=off) — ◀ 단추와 뒤로 가기 가로채기를 모두 꺼요.
 */
(function (global) {
  'use strict';
  var doc = global.document;
  if (!doc) return;
  var CFG = global.WEATHER_CONFIG || {};
  try { if (CFG.backNav === false || /[?&]backnav=off(&|$)/.test(global.location.search)) return; } catch (e) {}

  // ── 화면에 떠 있는 「창」(맨 위 한 겹) ──
  var LAYER = [
    '#modal:not([hidden])', '#stats:not([hidden])', '#adm:not([hidden])',
    '.sg-ov:not([hidden]):not(#doMark)',
    '.jmth', '.jmof', '.jmwq', '.jmcal', '.jmdu', '.vid-ov', '.evt-v', '.ttu-wrap.fixed', '.ttu-wrap.ttu-wizard', '#songFs', '#lunchFs'
  ].join(',');

  // ── 창을 닫는 단추(위에서부터 먼저 찾아요) ──
  var CLOSE = [
    '[data-act="close"]', '[data-do="close"]', '[data-a="close"]', '[data-ga="close"]', '[data-close]', '[data-sg-x]',
    '.m-x', '.gl-x', '.tl-x', '.st-x', '.ttu-x', '.sng-fx', '.lnc-fx', '.vid-x', '.evt-v-x'
  ].join(',');

  // ── 창 안의 「한 단계 위로」 단추: 앞쪽일수록 더 안쪽 화면(작은 창·확인 창)이에요 ──
  var UP = [
    '[data-act="panelclose"]', '[data-act="pclose"]', '[data-act="cardclose"]', '[data-act="askx"]',   // 선생님 설정·카드·물음 창
    '[data-do="pnlx"]', '[data-do="siteback"]', '[data-do="pickx"]', '[data-ga="rejcancel"]',         // 하루 열기(이름·주소·고르기)·갤러리 관리(거절 창)
    '[data-act="runclose"]',                                                                           // 에이랩: 프로그램 실행 → 상세
    '[data-act="back"]', '[data-a="back"]', '[data-act="toHome"]', '[data-act="notesBack"]', '[data-act="cancelCompose"]', // 목록으로·돌아가기
    '[data-do="done"]'                                                                                 // 하루 열기: 바꾸기 → 처음 화면
  ];

  var extra = [];                // JMBack.register 로 보탠 정의 { root, up(el) → 단추|함수|null, close(el) }
  var stack = [];                // 열린 창(오래된 것 → 맨 위)
  var btn = null, raf = 0, sentinel = false, ignorePops = 0, lastTop = null;

  function vis(el) {
    if (!el || !el.getClientRects || !el.getClientRects().length) return false;
    try { return global.getComputedStyle(el).visibility !== 'hidden'; } catch (e) { return true; }
  }
  function visIn(root, sel) {
    var list = root.querySelectorAll(sel), i;
    for (i = 0; i < list.length; i++) if (vis(list[i]) && !list[i].disabled) return list[i];
    return null;
  }
  function layers() {
    var out = [], seen = [], list, i;
    try { list = doc.querySelectorAll(LAYER); } catch (e) { list = []; }
    for (i = 0; i < list.length; i++) if (vis(list[i])) out.push(list[i]);
    extra.forEach(function (d) {
      var r; try { r = typeof d.root === 'function' ? d.root() : doc.querySelector(d.root); } catch (e) { r = null; }
      if (r && vis(r) && out.indexOf(r) < 0) out.push(r);
    });
    out.forEach(function (el) { if (seen.indexOf(el) < 0) seen.push(el); });
    return seen;
  }
  function defFor(root) {
    var i, d;
    for (i = 0; i < extra.length; i++) {
      d = extra[i];
      try { if (typeof d.root === 'function' ? d.root() === root : root.matches(d.root)) return d; } catch (e) {}
    }
    return null;
  }

  // 한 창의 「위로」 동작: { label, run } 또는 null(= 맨 위 화면)
  function upOf(root) {
    var d = defFor(root), t;
    if (d && d.up) { try { t = d.up(root); } catch (e) { t = null; } if (t) return { run: function () { if (typeof t === 'function') t(); else t.click(); } }; }
    var el = null, k;
    for (k = 0; k < UP.length && !el; k++) el = visIn(root, UP[k]);   // 목록 앞쪽(더 안쪽 화면)부터
    if (el) return { run: function () { el.click(); } };
    // 에이랩 「올리기」 탭 → 전시관
    var upTab = root.querySelector('.gl-tab.on[data-t="upload"]'), shelf = upTab && root.querySelector('.gl-tab[data-t="shelf"]');
    if (shelf) return { run: function () { shelf.click(); } };
    // 온도계 활동 「그림 놀이」 → 처음 화면
    if (root.classList && root.classList.contains('jmth') && root.querySelector('.th-photo')) {
      var rp = visIn(root, '[data-act="replay"]');
      if (rp) return { run: function () { rp.click(); } };
    }
    return null;
  }
  function closeOf(root) {
    var d = defFor(root);
    return function () {
      if (d && d.close) { try { if (d.close(root) !== false) return; } catch (e) {} }
      if (root.id === 'modal') { try { if (global.JMBoard && JMBoard.closeModal) { JMBoard.closeModal(); return; } } catch (e) {} }
      var c = visIn(root, CLOSE);
      if (c) { c.click(); return; }
      try { root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); } catch (e) {}
      try { doc.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); } catch (e) {}
    };
  }
  function topEl() { return stack.length ? stack[stack.length - 1] : null; }

  function stopVoice() {
    try { if (global.speechSynthesis) global.speechSynthesis.cancel(); } catch (e) {}
    try { global.dispatchEvent(new CustomEvent('jm-back')); } catch (e) {}
  }

  // ── 동작 ──
  function back() {            // 한 단계: 하위 화면이면 위로, 아니면 창 닫기
    var t = topEl(); if (!t) return false;
    stopVoice();
    var u = upOf(t);
    if (u) u.run(); else closeOf(t)();
    sched();
    return true;
  }
  function close() {           // 맨 위 창 닫기(하위 화면이어도 창째로)
    var t = topEl(); if (!t) return false;
    stopVoice(); closeOf(t)(); sched(); return true;
  }
  function depth() { var t = topEl(); return t && upOf(t) ? 1 : 0; }

  // ── ◀ 뒤로 단추 ──
  function ensureBtn() {
    if (btn) return btn;
    btn = doc.createElement('button');
    btn.type = 'button'; btn.className = 'bn-back'; btn.hidden = true; btn.id = 'jmBack';
    btn.setAttribute('aria-label', '뒤로 — 한 단계 위로'); btn.setAttribute('data-no-shot', '');
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>뒤로</span>';
    btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); back(); });
    (doc.body || doc.documentElement).appendChild(btn);
    return btn;
  }
  function paint() {
    var on = !!(topEl() && upOf(topEl()));
    if (on || btn) { var b = ensureBtn(); if (b.hidden === on) b.hidden = !on; }
  }

  // ── 열린 창 목록 맞추기 + 기록(history) 한 칸 ──
  function sync() {
    raf = 0;
    var now = layers(), i, changed = false;
    for (i = stack.length - 1; i >= 0; i--) if (now.indexOf(stack[i]) < 0) { stack.splice(i, 1); changed = true; }
    for (i = 0; i < now.length; i++) if (stack.indexOf(now[i]) < 0) { stack.push(now[i]); changed = true; }
    if (stack.length && !sentinel) pushSentinel();
    else if (!stack.length && sentinel) popSentinel();
    var top = topEl();
    if (changed || top !== lastTop) { lastTop = top; paint(); } else paint();
  }
  function sched() { if (!raf) raf = global.requestAnimationFrame ? global.requestAnimationFrame(sync) : global.setTimeout(sync, 16); }

  function pushSentinel() {          // 창이 처음 열릴 때: 폰 뒤로 가기 키가 먼저 이 칸을 쓰게 해요
    try { global.history.pushState({ jmBack: 1 }, '', global.location.href); sentinel = true; } catch (e) {}
  }
  function popSentinel() {           // 창이 다른 방법(✕ 등)으로 닫혔을 때: 남은 칸을 치워요
    sentinel = false;
    try { if (global.history.state && global.history.state.jmBack) { ignorePops++; global.history.back(); } } catch (e) {}
  }
  global.addEventListener('popstate', function () {
    if (ignorePops > 0) { ignorePops--; return; }
    if (!sentinel) return;           // 우리 칸이 아니면 원래 동작(앱 나가기 포함)에 맡겨요
    sentinel = false;                // 방금 우리 칸이 쓰였어요
    sync();
    if (stack.length) {
      back();
      global.setTimeout(function () { sync(); if (stack.length && !sentinel) pushSentinel(); }, 60);
    }
  });
  // 예전 칸이 남은 채 다시 열렸으면(다른 쪽에서 돌아옴) 치워요 — 뒤로 가기가 한 번 헛돌지 않게
  try { if (global.history.state && global.history.state.jmBack) global.history.replaceState(null, '', global.location.href); } catch (e) {}

  // 키보드 Esc 는 창마다 이미 한 단계씩 처리해요(따로 가로채지 않아요)

  var mo = null;
  function start() {
    if (mo) return;
    ensureBtn();
    try {
      mo = new MutationObserver(sched);
      mo.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
    } catch (e) {}
    global.addEventListener('resize', sched);
    sched();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();

  global.JMBack = {
    back: back, close: close, depth: depth, sync: sync,
    top: function () { sync(); return topEl(); },   // 맨 위에 떠 있는 창(없으면 null) — 아래 가운데 「닫기」(js/modal-safe.js)가 써요
    register: function (def) { if (def && def.root) { extra.push(def); sched(); } },
    state: function () { return { layers: stack.length, depth: depth(), sentinel: sentinel }; },
    _sel: { LAYER: LAYER, CLOSE: CLOSE, UP: UP }
  };
})(typeof window !== 'undefined' ? window : this);
