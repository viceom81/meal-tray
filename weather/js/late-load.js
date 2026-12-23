/*
 * late-load.js — 첫 화면에 필요 없는 코드를 「화면이 보인 뒤」에 받아요 (빌드 없이, 파일도 합치지 않아요)
 * -------------------------------------------------------------------------------------------
 * index.html 의 스크립트는 두 묶음이에요.
 *   「핵심」  <template id="jmLate"> 위에 있는 줄  → 지금처럼 첫 화면 전에 차례대로 받아요.
 *   「나중」  <template id="jmLate"> 안에 있는 줄  → 브라우저가 받지도 돌리지도 않고 두었다가,
 *            첫 화면 가림이 풀린 바로 뒤(js/smooth.js) 이 파일이 「적힌 순서 그대로」 넣어요(앞 파일이 끝나야 다음 파일).
 * 어느 묶음인지는 「그 줄이 template 위냐 안이냐」 하나로 정해져요. 태그 모양은 똑같아서 판 번호 도구(tools/bump-version.mjs)·
 * 새 판 미리 받기(js/smooth.js)·점검 도구가 예전처럼 읽어요.
 *
 * 「나중」 코드가 오기 전에 누르면: 그 누름을 잠깐 붙잡아 두었다가(0.3초 넘으면 아래 가운데 「여는 중…」) 다 온 뒤 같은 자리에 다시 눌러 줘요.
 *   → 하단 바·그림 속 물건·네온 간판·전광판처럼 어디를 눌러도 「아직 안 와서 아무 일도 안 일어남」이 없어요.
 * 코드에서 직접 부를 때:  JMLate.need(function () { … })  (다 왔으면 바로, 아니면 온 뒤에)  ·  JMLate.ready (Promise)  ·  JMLate.done (true/false)
 * 다 오면: window 에 'jm-late-ready', document 에 'jm-activities-ready'(활동 등록부를 기다리던 코드가 다시 등록해요).
 * 못 받은 파일이 있으면: 1·3초 뒤 두 번 더 → 그래도 안 되면 그 파일만 건너뛰고 「일부 기능을 못 불러왔어요 · 눌러서 다시 열기」를 보여요.
 * 되돌리기(나눠 받기 끄기): js/config.js 의 lateLoad: false → 예전처럼 첫 화면 전에 모두 받아요(기기 하나만 잠깐: 주소 뒤 ?late=off).
 * 「나중」 줄에 넣으면 안 되는 파일: 첫 화면에 보이는 것을 그리는 파일, 「핵심」 파일이 읽자마자 쓰는 전역을 만드는 파일,
 *   DOMContentLoaded·load 만 기다렸다 시작하는 파일(그때는 이미 지나갔어요 → document.readyState 를 보게 고친 뒤에 넣어요).
 */
(function (global) {
  'use strict';
  var doc = document, html = doc.documentElement;
  var state = 0;            // 0 기다림 · 1 받는 중 · 2 끝
  var okFn, failed = [], total = 0, t0 = 0, t1 = 0;
  var ready = new Promise(function (ok) { okFn = ok; });
  var API = { ready: ready, done: false, need: need, start: start, off: off, plain: plain, failed: failed, info: function () { return { state: state, total: total, failed: failed.slice(), ms: t1 ? t1 - t0 : null }; } };

  function tags() {
    var t = doc.getElementById('jmLate');
    try { return t && t.content ? Array.prototype.slice.call(t.content.querySelectorAll('script[src]')) : []; } catch (e) { return []; }
  }
  function make(from) { // template 안의 줄과 똑같은 속성으로 진짜 script 를 만들어요
    var s = doc.createElement('script'), a = from.attributes;
    for (var i = 0; i < a.length; i++) { try { s.setAttribute(a[i].name, a[i].value); } catch (e) {} }
    s.async = false;
    return s;
  }
  function finish() {
    if (state === 2) return;
    state = 2; t1 = Date.now(); API.done = true;
    try { okFn(); } catch (e) {}
    try { doc.dispatchEvent(new CustomEvent('jm-activities-ready')); } catch (e) {}
    try { global.dispatchEvent(new CustomEvent('jm-late-ready', { detail: { failed: failed.slice() } })); } catch (e) {}
    release();
    if (failed.length) sorry();
  }
  // 차례로 실행해요(받기는 미리 나란히). 못 받으면 1·3초 뒤 두 번 더 받아 보고, 그래도 안 되면 적어 두고 다음 파일로 가요 → 하나 때문에 모두 멈추지 않아요.
  var WAITS = [1000, 3000];
  function start() {
    if (state) return;
    if (!doc.getElementById('jmLate') && doc.readyState === 'loading') { doc.addEventListener('DOMContentLoaded', start); return; } // 아직 그 줄까지 못 읽었어요
    state = 1; t0 = Date.now();
    var list = tags(), host = doc.body || doc.head, i = 0;
    total = list.length;
    // 미리 받기: 모두 무사히 오면 한꺼번에 넣어요(async=false 라 적힌 순서대로 돌아요). 하나라도 못 받으면 예전처럼 하나씩(다시 받기 포함)
    // 하나씩 넣으면 파일마다 화면 한 장을 그릴 때까지 기다려서, 느린 PC 에서는 50개에 수십 초가 걸렸어요
    var left = list.length, bad = false, gone = false;
    function got() { if (gone) return; if (bad || !left) { gone = true; if (bad) oneByOne(); else together(); } }
    list.forEach(function (from) {
      var l = doc.createElement('link'); l.rel = 'preload'; l.as = 'script'; l.href = from.getAttribute('src');
      l.onload = function () { left--; got(); }; l.onerror = function () { bad = true; got(); };
      doc.head.appendChild(l);
    });
    if (!list.length) got();
    setTimeout(function () { if (!gone) { bad = true; got(); } }, 15000); // 신호가 안 오는 브라우저·아주 느린 무선
    function together() {
      var n = list.length; if (!n) { finish(); return; }
      var f = doc.createDocumentFragment(), one = function () { if (!--n) finish(); };
      list.forEach(function (from) { var s = make(from); s.onload = one; s.onerror = function () { failed.push(from.getAttribute('src')); one(); }; f.appendChild(s); });
      host.appendChild(f);
    }
    function oneByOne() { (function next() {
      if (i >= list.length) { finish(); return; }
      var from = list[i++], n = 0;
      (function go() {
        var s = make(from);
        s.onload = next;
        s.onerror = function () {
          if (s.parentNode) s.parentNode.removeChild(s);
          if (n < WAITS.length) { setTimeout(go, WAITS[n++]); return; }
          failed.push(from.getAttribute('src')); next();
        };
        host.appendChild(s);
      })();
    })(); }
  }
  // 되돌리기 스위치(js/config.js lateLoad:false · 주소 뒤 ?late=off): index.html 의 template 바로 아래 줄이 물어봐요. true 면 그 자리에서 예전처럼 모두 받아요
  function off() {
    try { if (/[?&]late=off(&|$)/.test(location.search)) return true; } catch (e) {}
    return !!(global.WEATHER_CONFIG && global.WEATHER_CONFIG.lateLoad === false);
  }
  function plain() { state = 1; t0 = Date.now(); total = tags().length; if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', finish); else finish(); }
  // 끝내 못 받은 파일이 있을 때: 작은 안내 + 1분마다 다시 받아 보고, 받아지면 조용할 때 한 번 다시 열어요(뒤 파일이 앞 파일 없이 돌았을 수 있어서 화면째 다시 여는 것이 안전해요)
  function sorry() {
    var KEY = 'jm_late_retry', b = doc.createElement('button');
    b.type = 'button'; b.id = 'jmLateFail'; b.textContent = '일부 기능을 못 불러왔어요 · 눌러서 다시 열기';
    b.style.cssText = TIP_CSS + ';border:0;cursor:pointer;min-height:46px';
    b.addEventListener('click', function () { location.reload(); });
    if (doc.body) doc.body.appendChild(b);
    setTimeout(function () { b.style.opacity = '.75'; }, 15000);
    var last = 0; try { last = +sessionStorage.getItem(KEY) || 0; } catch (e) {}
    var iv = setInterval(function () {
      if (doc.hidden || Date.now() - last < 10 * 60000) return; // 다시 열기는 10분에 한 번까지
      Promise.all(failed.map(function (u) { return fetch(u, { cache: 'reload' }).then(function (r) { return r.ok; }, function () { return false; }); })).then(function (r) {
        var B = global.JMBoard, busy = B && B.busy ? B.busy() : '';
        if (busy || (B && B.idle && B.idle() < 20000) || r.some(function (x) { return !x; })) return;
        clearInterval(iv); try { sessionStorage.setItem(KEY, String(Date.now())); } catch (e) {}
        location.reload();
      });
    }, 60000);
  }
  function need(fn) {
    if (state === 2) { if (fn) { try { fn(); } catch (e) { setTimeout(function () { throw e; }, 0); } } return ready; }
    if (fn) ready.then(fn);
    start();
    return ready;
  }

  /* ───── 언제 받기 시작하나: 첫 화면 가림(html.jm-boot · jm-soft-vt)이 풀린 바로 뒤 ───── */
  function hidden() { return html.classList.contains('jm-boot') || html.classList.contains('jm-soft-vt'); }
  // 느린 무선: 배경 그림보다 「나중」 코드를 먼저 받으면 그림이 늦어져요 → 그림이 올 때까지(길어야 6초) 기다려요. 누르면(need) 기다리지 않고 바로 받아요
  function soon() {
    if (state) return;
    var im = doc.querySelector('#envPlates img, #bgLayer img');
    if (doc.readyState !== 'loading' && im && im.complete && im.naturalWidth) { start(); return; }
    if (!soonEnd) soonEnd = setTimeout(start, 6000);
    setTimeout(soon, 120);
  }
  var soonEnd = 0;
  function afterPaint() { var raf = global.requestAnimationFrame || function (f) { return setTimeout(f, 16); }; raf(function () { raf(function () { if (!soonEnd) setTimeout(soon, 30); }); }); setTimeout(function () { if (!soonEnd) soon(); }, 600); /* 숨은 탭은 rAF 가 안 돌아요 */ }
  var sawHidden = hidden();
  try {
    var mo = new MutationObserver(function () {
      if (hidden()) { sawHidden = true; return; }
      if (sawHidden) { mo.disconnect(); afterPaint(); }
    });
    mo.observe(html, { attributes: true, attributeFilter: ['class'] });
  } catch (e) {}
  // 안전장치: 가림 신호를 못 봐도 받아요
  var late = function () { setTimeout(function () { if (!hidden() || state) soon(); else setTimeout(soon, 3000); }, 1200); };
  if (doc.readyState === 'complete') late(); else global.addEventListener('load', late);
  doc.addEventListener('DOMContentLoaded', function () { setTimeout(start, 8000); }); // 그림이 끝내 안 와도

  /* ───── 「나중」 코드가 오기 전의 누름 붙잡기 ───── */
  var held = null, tipT = 0, tip = null, giveT = 0, replaying = false;
  var TIP_CSS = 'position:fixed;left:50%;bottom:7vh;transform:translateX(-50%);z-index:2147483000;padding:.5em 1.2em;border-radius:999px;background:rgba(24,44,66,.9);color:#fff;font:400 clamp(20px,1.7vw,32px)/1.3 "Jua","Noto Sans KR","Malgun Gothic",sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.25)';
  // 붙잡지 않는 것: 파일 고르기·내려받기 링크(늦게 다시 누르면 브라우저가 막을 수 있어요) · 「핵심」 코드만으로 되는 소리·설정·메뉴 펴기 단추(기다릴 까닭이 없어요)
  function pass(t) { try { return !!(t.closest && t.closest('input[type="file"], a[download], #spk, .dk-snd, #mascot, .dk-more, #barHandle, #sndClose, #sndMenu [role="switch"], #sndAll, #sndVol, #jmLateFail')); } catch (e) { return false; } }
  function showTip() {
    if (tip || state === 2 || !doc.body) return;
    tip = doc.createElement('div'); tip.id = 'jmLateTip'; tip.setAttribute('role', 'status'); tip.setAttribute('aria-live', 'polite');
    tip.textContent = '여는 중…';
    tip.style.cssText = TIP_CSS + ';pointer-events:none';
    doc.body.appendChild(tip);
  }
  function hideTip() { clearTimeout(tipT); tipT = 0; if (tip && tip.parentNode) tip.parentNode.removeChild(tip); tip = null; }
  // 기다리는 사이 단추가 새로 그려졌으면(메뉴 바 등) 같은 이름표의 새 단추를 찾아요
  function nameOf(t) {
    try {
      var e = t.closest('[data-id],[data-dk],[id]'); if (!e) return '';
      var k = e.hasAttribute('data-id') ? 'data-id' : e.hasAttribute('data-dk') ? 'data-dk' : 'id';
      return '[' + k + '="' + String(e.getAttribute(k)).replace(/["\\]/g, '\\$&') + '"]';
    } catch (x) { return ''; }
  }
  function release() {
    clearTimeout(giveT); giveT = 0; hideTip();
    var h = held; held = null; if (!h) return;
    var to = h.target && h.target.isConnected ? h.target : (h.name && doc.querySelector(h.name)); if (!to) return;
    replaying = true;
    try {
      var E = h.pointer && global.PointerEvent ? global.PointerEvent : global.MouseEvent;
      to.dispatchEvent(new E('click', h.init));
    } catch (e) { try { to.click(); } catch (e2) {} }
    replaying = false;
  }
  function onClick(e) {
    if (state === 2 || replaying) return;
    var t = e.target; if (!t || t.nodeType !== 1 || pass(t)) return;
    e.stopImmediatePropagation(); e.preventDefault();
    held = { // 여러 번 눌러도 마지막 한 번만 다시 눌러요
      target: t, name: nameOf(t), pointer: !!(global.PointerEvent && e instanceof global.PointerEvent),
      init: { bubbles: true, cancelable: true, composed: true, view: global, detail: e.detail, screenX: e.screenX, screenY: e.screenY, clientX: e.clientX, clientY: e.clientY,
        ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey, button: e.button, buttons: e.buttons,
        pointerId: e.pointerId || 0, pointerType: e.pointerType || '', isPrimary: e.isPrimary !== false }
    };
    if (!tipT && !tip) tipT = setTimeout(showTip, 300);
    if (!giveT) giveT = setTimeout(function () { giveT = 0; if (state !== 2) { global.removeEventListener('click', onClick, true); release(); } }, 45000); // 아주 느릴 때: 누름을 그냥 돌려줘요(화면이 멈춘 듯 보이지 않게)
    need();
  }
  global.addEventListener('click', onClick, true);
  ready.then(function () { global.removeEventListener('click', onClick, true); });

  global.JMLate = API;
})(window);
