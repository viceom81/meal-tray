/* win.js — 창 등록부(JMWin). 어떤 창이 있는지·맨 위 창이 무엇인지·어떻게 닫는지를 한 곳에서 알아요. back-nav.js·modal-safe.js 보다 먼저 불러요.
 *
 * 새 창 만들기 = 등록 한 줄:  JMWin.register({ name: '내 창', root: '.my-win', close: '.my-x' });
 *   root   창의 바깥 상자: 고르개(글자) · 요소 · 요소를 돌려주는 함수. 숨길 때 hidden 속성을 쓰는 창은 '.my-win:not([hidden])'
 *   close  닫는 법: 닫기 단추 고르개 또는 함수(el). 안 적으면 창 안의 [data-close]·[data-act="close"]·.m-x 같은 흔한 닫기 단추를 찾아 눌러요
 *   up     (선택) 함수(el) → 「한 단계 위로」 단추나 함수, 없으면 null
 *   bottom (선택) false = 화면 아래 가운데 「닫기」를 안 보여요(관리 화면·전체 화면 영상)
 *   back   (선택) false = 뒤로 가기가 다루지 않아요(활동이 스스로 처리)
 * 등록하면 기기 뒤로 가기 · 「◀ 뒤로」 · 아래 가운데 「닫기」 · 닫은 뒤 원래 단추로 포커스 돌려주기가 저절로 돼요. (ESC 는 예전처럼 창마다 스스로 처리해요)
 *
 * 공개: JMWin.register(def) → 등록 취소 함수 · top() · close() · closeEl(el) · stack() · sel(걸러내기) · defs() */
(function (global) {
  'use strict';
  var doc = global.document;
  if (!doc) return;

  // ── 창을 닫는 흔한 단추(위에서부터 먼저 찾아요) ──
  var CLOSE = [
    '[data-act="close"]', '[data-do="close"]', '[data-a="close"]', '[data-ga="close"]', '[data-close]', '[data-sg-x]',
    '.m-x', '.gl-x', '.tl-x', '.st-x', '.ttu-x', '.sng-fx', '.lnc-fx', '.vid-x', '.evt-v-x'
  ].join(',');
  var ACT_X = '.lk-x, .wa-x, .fsu-x, [data-a="close"], [data-act="close"]';

  // ── 원래 있던 창(기본 등록) — 예전 back-nav.js LAYER 와 modal-safe.js EXTRA·NO_BIG 목록 그대로 ──
  var base = [
    { name: '큰 창(날씨·달력·옷차림 …)', root: '#modal:not([hidden])', close: function () { try { if (global.JMBoard && JMBoard.closeModal) { JMBoard.closeModal(); return true; } } catch (e) {} return false; } },
    { name: '통계', root: '#stats:not([hidden])' },
    { name: '관리 화면', root: '#adm:not([hidden])', bottom: false },
    { name: '메시지함·에이랩·급식 등(sg-ov)', root: '.sg-ov:not([hidden]):not(#doMark)' },
    { name: '온도계 활동', root: '.jmth' }, { name: '옷차림 활동', root: '.jmof' }, { name: '날씨 고르기', root: '.jmwq' }, { name: '달력 활동', root: '.jmcal' }, { name: '옷 입혀 봐요', root: '.jmdu' },
    { name: '영상', root: '.vid-ov', bottom: false }, { name: '행사 자료', root: '.evt-v', bottom: false },
    { name: '시간표 설정', root: '.ttu-wrap.fixed' }, { name: '반 고르기 마법사', root: '.ttu-wrap.ttu-wizard' },
    { name: '동요 전체 화면', root: '#songFs', bottom: false }, { name: '점심 영상 전체 화면', root: '#lunchFs', bottom: false },
    // 화면에 붙는 활동 창: 뒤로 가기는 활동이 스스로 맡고, 아래 가운데 「닫기」만 써요
    { name: '단계 활동', root: '.lk-root', back: false, close: ACT_X }, { name: '바람 공부', root: '.wa-root', back: false, close: ACT_X },
    { name: '미세먼지 고르기', root: '.da-pick', back: false, close: ACT_X }, { name: '특수학급 교실 정하기', root: '.fsu-wrap', back: false, close: ACT_X }
  ];
  var extra = [];      // JMWin.register 로 보탠 창
  var stack = [];      // 열린 창 { el, opener } (오래된 것 → 맨 위)
  var subs = [];       // 목록이 바뀌면 알려 줄 곳(back-nav)

  function vis(el) {
    if (!el || !el.getClientRects || !el.getClientRects().length) return false;
    try { return global.getComputedStyle(el).visibility !== 'hidden'; } catch (e) { return true; }
  }
  function visIn(root, sel) {
    var list = root.querySelectorAll(sel), i;
    for (i = 0; i < list.length; i++) if (vis(list[i]) && !list[i].disabled) return list[i];
    return null;
  }
  function rootOf(d) { try { return typeof d.root === 'function' ? d.root() : typeof d.root === 'string' ? doc.querySelector(d.root) : d.root; } catch (e) { return null; } }
  function matches(d, el) { try { return typeof d.root === 'string' ? el.matches(d.root) : rootOf(d) === el; } catch (e) { return false; } }
  function defsFor(el) { return extra.concat(base).filter(function (d) { return matches(d, el); }); }   // 새로 등록한 것이 먼저
  // 고르개로 등록된 창을 한 줄로: sel({ back: false }) = 뒤로 가기 밖의 창, sel({ bottom: false }) = 아래 「닫기」가 없는 창, sel() = 뒤로 가기가 다루는 창
  function sel(f) {
    f = f || {};
    return base.concat(extra).filter(function (d) {
      if (typeof d.root !== 'string') return false;
      if (f.bottom === false) return d.bottom === false;
      return f.back === false ? d.back === false : d.back !== false;
    }).map(function (d) { return d.root; }).join(',');
  }

  function open() {     // 지금 떠 있는 창(고르개 창은 화면 차례, 그다음 함수·요소로 등록한 창)
    var out = [], list, i;
    try { list = doc.querySelectorAll(sel()); } catch (e) { list = []; }
    for (i = 0; i < list.length; i++) if (vis(list[i])) out.push(list[i]);
    extra.forEach(function (d) {
      if (typeof d.root === 'string' || d.back === false) return;
      var r = rootOf(d); if (r && vis(r) && out.indexOf(r) < 0) out.push(r);
    });
    return out;
  }

  // ── 닫은 뒤 원래 단추로 포커스 돌려주기 ── (창이 스스로 포커스를 옮겼으면 건드리지 않아요)
  var last = null, lastAt = 0;
  doc.addEventListener('click', function (e) {
    if (!e.isTrusted || !e.target.closest) return;
    var b = e.target.closest('button, a[href], [role="button"], [tabindex]');
    if (b) { last = b; lastAt = Date.now(); }
  }, true);
  function alive(b) { return !!b && b.isConnected && !b.disabled; }
  function lost() {
    var a = doc.activeElement;
    return !a || a === doc.body || a === doc.documentElement || !vis(a) || (a.matches && a.matches('.ms-close, .bn-back'));
  }
  function giveBack(b) {
    global.setTimeout(function () {   // 창 뒤 단추가 다시 보이게 된 다음에
      var t = top();
      if (!alive(b) || !vis(b) || !lost() || (t && !t.contains(b))) return;
      try { b.focus({ preventScroll: true }); } catch (e) {}
    }, 80);
  }

  function sync() {    // 열린 창 목록 맞추기 → 바뀌었으면 true
    var now = open(), i, gone = [], added = false, heir = null;
    for (i = stack.length - 1; i >= 0; i--) if (now.indexOf(stack[i].el) < 0) gone.push(stack.splice(i, 1)[0]);
    gone.forEach(function (g) {
      heir = g.opener || heir;
      if (!g.el.isConnected) extra = extra.filter(function (d) { return d.root !== g.el; });   // 요소로 등록한 창이 사라졌으면 등록도 지워요
    });
    now.forEach(function (el) {
      if (stack.some(function (s) { return s.el === el; })) return;
      var b = Date.now() - lastAt < 8000 && last && !el.contains(last) ? last : null;
      if (gone.length && !(alive(b) && vis(b))) b = heir;    // 창에서 다른 창으로 바뀐 때: 처음 단추를 물려받아요
      stack.push({ el: el, opener: b }); added = true;
    });
    if (gone.length && !added && heir) giveBack(heir);
    return added || gone.length > 0;
  }
  function topEl() { return stack.length ? stack[stack.length - 1].el : null; }
  function top() { sync(); return topEl(); }

  function run(close, el) {   // 등록된 닫는 법 한 가지 → 닫았으면 true
    if (typeof close === 'function') { try { return close(el) !== false; } catch (e) { return false; } }
    if (typeof close === 'string') { var c = visIn(el, close); if (c) { c.click(); return true; } }
    return false;
  }
  function closeEl(el) {
    if (!el) return false;
    var ds = defsFor(el), i;
    for (i = 0; i < ds.length; i++) if (ds[i].close && run(ds[i].close, el)) return true;
    if (run(CLOSE, el)) return true;
    try { el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); } catch (e) {}
    try { doc.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); } catch (e) {}
    return true;
  }

  function register(def) {
    if (!def || !def.root) return function () {};
    extra.push(def); subs.forEach(function (f) { try { f(); } catch (e) {} });
    return function () { extra = extra.filter(function (d) { return d !== def; }); subs.forEach(function (f) { try { f(); } catch (e) {} }); };
  }

  global.JMWin = {
    register: register, top: top, close: function () { return closeEl(top()); }, closeEl: closeEl, sync: sync, sel: sel,
    stack: function () { return stack.map(function (s) { return s.el; }); },
    defs: function () { return base.concat(extra); },
    // 한 창에 등록된 「한 단계 위로」(없으면 null)
    upOf: function (el) { var ds = defsFor(el), i, t = null; for (i = 0; i < ds.length && !t; i++) if (ds[i].up) { try { t = ds[i].up(el); } catch (e) { t = null; } } return t || null; },
    onChange: function (f) { subs.push(f); },
    CLOSE: CLOSE, vis: vis, visIn: visIn
  };
})(typeof window !== 'undefined' ? window : this);
