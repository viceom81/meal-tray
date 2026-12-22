/*
 * late-load.js — 첫 화면에 필요 없는 코드를 「화면이 보인 뒤」에 받아요 (빌드 없이, 파일도 합치지 않아요)
 * -------------------------------------------------------------------------------------------
 * index.html 의 스크립트는 두 묶음이에요.
 *   「핵심」  <template id="jmLate"> 위에 있는 줄  → 지금처럼 첫 화면 전에 차례대로 받아요.
 *   「나중」  <template id="jmLate"> 안에 있는 줄  → 브라우저가 받지도 돌리지도 않고 두었다가,
 *            첫 화면 가림이 풀린 바로 뒤(js/smooth.js) 이 파일이 「적힌 순서 그대로」 넣어요(순서 보장: async=false).
 * 어느 묶음인지는 「그 줄이 template 위냐 안이냐」 하나로 정해져요. 태그 모양은 똑같아서 판 번호 도구(tools/bump-version.mjs)·
 * 새 판 미리 받기(js/smooth.js)·점검 도구가 예전처럼 읽어요.
 *
 * 「나중」 코드가 오기 전에 누르면: 그 누름을 잠깐 붙잡아 두었다가(0.3초 넘으면 아래 가운데 「여는 중…」) 다 온 뒤 같은 자리에 다시 눌러 줘요.
 *   → 하단 바·그림 속 물건·네온 간판·전광판처럼 어디를 눌러도 「아직 안 와서 아무 일도 안 일어남」이 없어요.
 * 코드에서 직접 부를 때:  JMLate.need(function () { … })  (다 왔으면 바로, 아니면 온 뒤에)  ·  JMLate.ready (Promise)  ·  JMLate.done (true/false)
 * 다 오면: window 에 'jm-late-ready', document 에 'jm-activities-ready'(활동 등록부를 기다리던 코드가 다시 등록해요).
 * 「나중」 줄에 넣으면 안 되는 파일: 첫 화면에 보이는 것을 그리는 파일, 「핵심」 파일이 읽자마자 쓰는 전역을 만드는 파일,
 *   DOMContentLoaded·load 만 기다렸다 시작하는 파일(그때는 이미 지나갔어요 → document.readyState 를 보게 고친 뒤에 넣어요).
 */
(function (global) {
  'use strict';
  var doc = document, html = doc.documentElement;
  var state = 0;            // 0 기다림 · 1 받는 중 · 2 끝
  var okFn, failed = [], total = 0, t0 = 0, t1 = 0;
  var ready = new Promise(function (ok) { okFn = ok; });
  var API = { ready: ready, done: false, need: need, start: start, failed: failed, info: function () { return { state: state, total: total, failed: failed.slice(), ms: t1 ? t1 - t0 : null }; } };

  function tags() {
    var t = doc.getElementById('jmLate');
    try { return t && t.content ? Array.prototype.slice.call(t.content.querySelectorAll('script[src]')) : []; } catch (e) { return []; }
  }
  function make(from) { // template 안의 줄과 똑같은 속성으로 진짜 script 를 만들어요
    var s = doc.createElement('script'), a = from.attributes;
    for (var i = 0; i < a.length; i++) { try { s.setAttribute(a[i].name, a[i].value); } catch (e) {} }
    s.async = false; // 넣은 순서대로 실행(먼저 받아져도 앞 파일을 기다려요)
    return s;
  }
  function finish() {
    if (state === 2) return;
    state = 2; t1 = Date.now(); API.done = true;
    try { okFn(); } catch (e) {}
    try { doc.dispatchEvent(new CustomEvent('jm-activities-ready')); } catch (e) {}
    try { global.dispatchEvent(new CustomEvent('jm-late-ready', { detail: { failed: failed.slice() } })); } catch (e) {}
    release();
  }
  function retry(list) { // 못 받은 파일은 끝에 한 번만 더(차례로)
    var i = 0;
    (function one() {
      if (i >= list.length) { finish(); return; }
      var from = list[i++], s = make(from);
      s.onload = function () { var k = failed.indexOf(from.getAttribute('src')); if (k >= 0) failed.splice(k, 1); one(); };
      s.onerror = one;
      (doc.body || doc.head).appendChild(s);
    })();
  }
  function start() {
    if (state) return;
    if (!doc.getElementById('jmLate') && doc.readyState === 'loading') { doc.addEventListener('DOMContentLoaded', start); return; } // 아직 그 줄까지 못 읽었어요
    state = 1; t0 = Date.now();
    var list = tags(), left = list.length, bad = [];
    total = left;
    if (!left) { finish(); return; }
    var host = doc.body || doc.head;
    list.forEach(function (from) {
      var s = make(from);
      var end = function () { if (--left <= 0) { if (bad.length) setTimeout(function () { retry(bad); }, 1500); else finish(); } };
      s.onload = end;
      s.onerror = function () { bad.push(from); failed.push(from.getAttribute('src')); end(); };
      host.appendChild(s);
    });
  }
  function need(fn) {
    if (state === 2) { if (fn) { try { fn(); } catch (e) { setTimeout(function () { throw e; }, 0); } } return ready; }
    if (fn) ready.then(fn);
    start();
    return ready;
  }

  /* ───── 언제 받기 시작하나: 첫 화면 가림(html.jm-boot · jm-soft-vt)이 풀린 바로 뒤 ───── */
  function hidden() { return html.classList.contains('jm-boot') || html.classList.contains('jm-soft-vt'); }
  function afterPaint() { var raf = global.requestAnimationFrame || function (f) { return setTimeout(f, 16); }; raf(function () { raf(function () { setTimeout(start, 30); }); }); setTimeout(start, 600); /* 숨은 탭은 rAF 가 안 돌아요 */ }
  var sawHidden = hidden();
  try {
    var mo = new MutationObserver(function () {
      if (hidden()) { sawHidden = true; return; }
      if (sawHidden) { mo.disconnect(); afterPaint(); }
    });
    mo.observe(html, { attributes: true, attributeFilter: ['class'] });
  } catch (e) {}
  // 안전장치: 가림 신호를 못 봐도 받아요
  var late = function () { setTimeout(function () { if (!hidden() || state) start(); else setTimeout(start, 3000); }, 1200); };
  if (doc.readyState === 'complete') late(); else global.addEventListener('load', late);
  doc.addEventListener('DOMContentLoaded', function () { setTimeout(start, 8000); });

  /* ───── 「나중」 코드가 오기 전의 누름 붙잡기 ───── */
  var held = null, tipT = 0, tip = null, giveT = 0, replaying = false;
  function pass(t) { // 붙잡지 않는 것: 파일 고르기·내려받기 링크(늦게 다시 누르면 브라우저가 막을 수 있어요)
    try { return !!(t.closest && t.closest('input[type="file"], a[download]')); } catch (e) { return false; }
  }
  function showTip() {
    if (tip || state === 2 || !doc.body) return;
    tip = doc.createElement('div'); tip.id = 'jmLateTip'; tip.setAttribute('role', 'status'); tip.setAttribute('aria-live', 'polite');
    tip.textContent = '여는 중…';
    tip.style.cssText = 'position:fixed;left:50%;bottom:7vh;transform:translateX(-50%);z-index:2147483000;padding:.5em 1.2em;border-radius:999px;background:rgba(24,44,66,.9);color:#fff;font:400 clamp(20px,1.7vw,32px)/1.3 "Jua","Noto Sans KR","Malgun Gothic",sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.25);pointer-events:none';
    doc.body.appendChild(tip);
  }
  function hideTip() { clearTimeout(tipT); tipT = 0; if (tip && tip.parentNode) tip.parentNode.removeChild(tip); tip = null; }
  function release() {
    clearTimeout(giveT); giveT = 0; hideTip();
    var h = held; held = null;
    if (!h || !h.target || !h.target.isConnected) return;
    replaying = true;
    try {
      var E = h.pointer && global.PointerEvent ? global.PointerEvent : global.MouseEvent;
      h.target.dispatchEvent(new E('click', h.init));
    } catch (e) { try { h.target.click(); } catch (e2) {} }
    replaying = false;
  }
  function onClick(e) {
    if (state === 2 || replaying) return;
    var t = e.target; if (!t || t.nodeType !== 1 || pass(t)) return;
    e.stopImmediatePropagation(); e.preventDefault();
    held = { // 여러 번 눌러도 마지막 한 번만 다시 눌러요
      target: t, pointer: !!(global.PointerEvent && e instanceof global.PointerEvent),
      init: { bubbles: true, cancelable: true, composed: true, view: global, detail: e.detail, screenX: e.screenX, screenY: e.screenY, clientX: e.clientX, clientY: e.clientY,
        ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey, button: e.button, buttons: e.buttons,
        pointerId: e.pointerId || 0, pointerType: e.pointerType || '', isPrimary: e.isPrimary !== false }
    };
    if (!tipT && !tip) tipT = setTimeout(showTip, 300);
    if (!giveT) giveT = setTimeout(function () { giveT = 0; if (state !== 2) { global.removeEventListener('click', onClick, true); release(); } }, 15000); // 끝내 안 오면 누름을 그냥 돌려줘요(화면이 멈춘 듯 보이지 않게)
    need();
  }
  global.addEventListener('click', onClick, true);
  ready.then(function () { global.removeEventListener('click', onClick, true); });

  global.JMLate = API;
})(window);
