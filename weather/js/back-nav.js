/* back-nav.js — 뒤로가기 한 곳 (정문학교 상황판)
 *
 * 규칙(전자칠판·폰 모두 같아요)
 *   · ◀ 뒤로  = 창 안에서 한 단계 위로(예: 갤러리 프로그램 → 목록, 하루 열기 「바꾸기」 → 처음 화면). 하위 화면에서만 보여요.
 *   · ✕ 닫기  = 창을 닫고 상황판으로. (창마다 오른쪽 위 ✕ , 아래 가운데 「닫기」(modal-safe.js))
 *   · 폰의 뒤로 가기 키·브라우저 뒤로 가기도 같은 순서: 하위 화면 → 위 화면 → 창 닫기 → (창이 없으면) 원래 동작(앱 나가기).
 *   · 뒤로 가기를 눌러도 읽던 음성은 멈춰요. 뒤로 가기를 막아 갇히게 하지 않아요(창이 하나도 없으면 아무것도 가로채지 않아요).
 *
 * 어떻게 알아내나: 떠 있는 창과 닫는 법은 js/win.js(JMWin, 창 등록부)가 알려 주고, 창 안에 이미 있는 「한 단계 위로」 단추(UP)를 찾아서 대신 눌러 줘요.
 *   새 창은 JMWin.register({ name, root, close }) 한 줄. 새 하위 화면은 아래 UP 한 줄 또는 등록할 때 up 을 적어요.
 *
 * 공개: JMBack.back() · JMBack.close() · JMBack.top() · JMBack.depth() · JMBack.state() · JMBack.register(def) · JMBack.sync()
 * 끄기: config.js 에 backNav: false (또는 주소 뒤 ?backnav=off) — ◀ 단추와 뒤로 가기 가로채기를 모두 꺼요.
 */
(function (global) {
  'use strict';
  var doc = global.document;
  var WIN = global.JMWin;
  if (!doc || !WIN) return;
  var CFG = global.WEATHER_CONFIG || {};
  try { if (CFG.backNav === false || /[?&]backnav=off(&|$)/.test(global.location.search)) return; } catch (e) {}

  // ── 창 안의 「한 단계 위로」 단추: 앞쪽일수록 더 안쪽 화면(작은 창·확인 창)이에요 ──
  var UP = [
    '[data-act="panelclose"]', '[data-act="pclose"]', '[data-act="cardclose"]', '[data-act="askx"]',   // 선생님 설정·카드·물음 창
    '[data-do="pnlx"]', '[data-do="siteback"]', '[data-do="pickx"]', '[data-ga="rejcancel"]',         // 하루 열기(이름·주소·고르기)·갤러리 관리(거절 창)
    '[data-act="runclose"]',                                                                           // 에이랩: 프로그램 실행 → 상세
    '[data-act="back"]', '[data-a="back"]', '[data-act="toHome"]', '[data-act="notesBack"]', '[data-act="cancelCompose"]', // 목록으로·돌아가기
    '[data-do="done"]'                                                                                 // 하루 열기: 바꾸기 → 처음 화면
  ];

  var visIn = WIN.visIn;
  var btn = null, raf = 0, sentinel = false, ignorePops = 0, lastTop = null;

  // 한 창의 「위로」 동작: { label, run } 또는 null(= 맨 위 화면)
  function upOf(root) {
    var t = WIN.upOf(root);
    if (t) return { run: function () { if (typeof t === 'function') t(); else t.click(); } };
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
  function topEl() { var s = WIN.stack(); return s.length ? s[s.length - 1] : null; }

  function stopVoice() {
    try { if (global.speechSynthesis) global.speechSynthesis.cancel(); } catch (e) {}
    try { global.dispatchEvent(new CustomEvent('jm-back')); } catch (e) {}
  }

  // ── 동작 ──
  function back() {            // 한 단계: 하위 화면이면 위로, 아니면 창 닫기
    var t = topEl(); if (!t) return false;
    stopVoice();
    var u = upOf(t);
    if (u) u.run(); else WIN.closeEl(t);
    sched();
    return true;
  }
  function close() {           // 맨 위 창 닫기(하위 화면이어도 창째로)
    var t = topEl(); if (!t) return false;
    stopVoice(); WIN.closeEl(t); sched(); return true;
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
    var changed = WIN.sync(), n = WIN.stack().length;
    if (n && !sentinel) pushSentinel();
    else if (!n && sentinel) popSentinel();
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
    if (WIN.stack().length) {
      back();
      global.setTimeout(function () { sync(); if (WIN.stack().length && !sentinel) pushSentinel(); }, 60);
    }
  });
  // 예전 칸이 남은 채 다시 열렸으면(다른 쪽에서 돌아옴) 치워요 — 뒤로 가기가 한 번 헛돌지 않게
  try { if (global.history.state && global.history.state.jmBack) global.history.replaceState(null, '', global.location.href); } catch (e) {}

  WIN.onChange(sched);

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
    register: function (def) { if (def && (typeof def.root === 'string' || typeof def.root === 'function')) WIN.register(def); },   // 예전 이름(새 창은 JMWin.register). 요소를 바로 넘긴 활동은 예전처럼 활동이 스스로 처리해요
    state: function () { return { layers: WIN.stack().length, depth: depth(), sentinel: sentinel }; },
    _sel: { get LAYER() { return WIN.sel(); }, CLOSE: WIN.CLOSE, UP: UP }
  };
})(typeof window !== 'undefined' ? window : this);
