/* fx-lite.js — 「가벼운 화면 효과」 (2026-12-05)
   폴드7 펼친 화면 같은 크고 터치되는 화면에서 「에이랩」 같은 큰 창을 열면 창이 일부만 그려지고 흰/베이지 네모가 덮이는 문제(GPU 그리기 오류 의심)를 줄여요.
   · 켜지면 <html class="fx-lite"> — css/fx-lite.css 가 흐림 필터·will-change·거대한 그림자·창 열림 애니메이션을 가볍게 바꿔요.
   · 큰 창이 열려 있는 동안 <html class="modal-open"> — 뒤 장면의 끝없는 CSS 애니메이션을 멈추고, 하늘·비·눈 캔버스 그리기 고리(requestAnimationFrame)도 쉬어요. 닫으면 이어서 움직여요.
   스위치(우선순위): 주소 ?fx=lite(켬) ?fx=full(끔) ?fx=auto(기본으로, 저장 지움) → WEATHER_CONFIG.fxLite (true | false | 'auto') → 자동(터치 화면이면서 짧은 변 600px 이상).
   ?fx=lite / ?fx=full 은 이 기기(localStorage jm-fx)에 기억해요. 장면 파일은 건드리지 않아요. config.js 다음, scene.js·sky-anim.js 앞에 넣어 주세요. */
(function () {
  'use strict';
  var root = document.documentElement, KEY = 'jm-fx';
  function param() {
    var m = /[?&]fx=([a-z]+)/.exec(location.search), v = m && m[1];
    try {
      if (v === 'lite' || v === 'full') localStorage.setItem(KEY, v);
      else if (v === 'auto') localStorage.removeItem(KEY);
      else v = localStorage.getItem(KEY);
    } catch (e) {}
    return v === 'lite' || v === 'full' ? v : null;
  }
  function decide() {
    var p = param();
    if (p) return p === 'lite';
    var c = (window.WEATHER_CONFIG || {}).fxLite;
    if (c === true || c === false) return c;
    try {
      var coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
      return !!coarse && Math.min(window.innerWidth, window.innerHeight) >= 600;
    } catch (e) { return false; }
  }
  var lite = decide();
  window.JMFxLite = { lite: lite, paused: false };
  if (!lite) return;
  root.classList.add('fx-lite');

  /* ── 하늘·비·눈 캔버스 그리기 고리만 골라서 쉬게 하기 (scene.js·sky-anim.js 의 frame) ── */
  var rAF = window.requestAnimationFrame.bind(window), cAF = window.cancelAnimationFrame.bind(window);
  var held = {}, fake = 0, isSky = new WeakMap();
  function sky(cb) {
    var r = isSky.get(cb);
    if (r === undefined) {
      try { r = /clearRect\(0,\s*0,\s*W,\s*(H|SH)\)/.test(Function.prototype.toString.call(cb)); } catch (e) { r = false; }
      isSky.set(cb, r);
    }
    return r;
  }
  window.requestAnimationFrame = function (cb) {
    if (window.JMFxLite.paused && typeof cb === 'function' && sky(cb)) { var id = --fake; held[id] = cb; return id; }
    return rAF(cb);
  };
  window.cancelAnimationFrame = function (id) { if (id < 0) delete held[id]; else cAF(id); };
  function resumeHeld() { var k, h = held; held = {}; for (k in h) rAF(h[k]); }

  /* ── 큰 창이 열려 있나 ── */
  var SEL = '.gl-ov, .ga-ov, .jmth, .jmof, .jmdu, .jmwq, .sg-ov, .vid-ov, .evt-v, .tl-ov, .dn-ov, .cb-ov, #modal, #adm';
  function anyOpen() {
    var l = document.querySelectorAll(SEL), i, e;
    for (i = 0; i < l.length; i++) { e = l[i]; if (!e.hidden && e.getClientRects().length) return true; }
    return false;
  }
  var open = false, timer = 0;
  function sync() {
    timer = 0;
    var o = anyOpen();
    if (o === open) return;
    open = o;
    root.classList.toggle('modal-open', o);
    window.JMFxLite.paused = o;
    if (!o) resumeHeld();
  }
  function soon() { if (!timer) timer = setTimeout(sync, 80); }
  function watch() {
    if (!document.body) return;
    new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
    sync();
  }
  if (document.body) watch(); else document.addEventListener('DOMContentLoaded', watch);
})();
