/* fx-lite.js — 「가벼운 화면 효과」 + 「큰 창 그리기 지킴이」 (2026-12-05, 12-06 보강)
   폴드7 펼친 화면 같은 크고 터치되는 화면에서 「날씨 자세히」·「에이랩」 같은 큰 창을 열면 창이 일부만 그려지고 뒤 장면(학교 건물·전광판·하단 바)이 덮이는 문제(GPU 타일 그리기 오류 의심)를 줄여요.
   원인 추정: 폭이 좁은 화면(세로 폰·폴드 펼침, 가로/세로 1.5 미만)은 창이 열리면 무대(1920×1080, 장면 그림 2880×1200 · 2592 높이 · 흐림 필터 · 섞기 · 끝없는 애니메이션 여러 장)를 1.5배 안팎으로 확대해요(js/mobile.js zoomBox → app.js fit()).
   확대된 무대를 통째로 다시 그리다 GPU 타일이 모자라면 창 아래쪽 조각이 비어요 → 확대된 동안엔 뒤 장면을 아예 그리지 않아요(창이 화면을 가득 채우니 어차피 안 보여요).
   · mg-narrow(폭 좁은 화면) · mg-open(큰 창 열림) · mg-zoom(창에 맞춰 무대 확대 중: 장면 층 숨김·흐림 필터 끔·창 열림 애니메이션은 opacity 만) — 켜짐/꺼짐은 자동이고 전자칠판·PC(가로로 넓은 화면)에는 아무 영향이 없어요.
   · bg-rest(큰 창이나 영상이 떠 있음) · vid-full(화면을 꽉 덮는 영상) — 모든 기기: 뒤 장면의 움직임을 멈추고, 꽉 덮인 동안엔 그리지 않아요(2026-12-23, 영상 끊김).
   · 켜지면 <html class="fx-lite"> — css/fx-lite.css 가 흐림 필터·will-change·거대한 그림자·창 열림 애니메이션을 가볍게 바꿔요.
   · 큰 창이 열려 있는 동안 <html class="modal-open"> — 뒤 장면의 끝없는 CSS 애니메이션을 멈추고, 하늘·비·눈 캔버스 그리기 고리(requestAnimationFrame)도 쉬어요. 닫으면 이어서 움직여요.
   · 자동 감지: 창이 열리고 2프레임 뒤(와 0.7초 뒤) 창 상자가 화면 안에서 의도한 높이의 90% 미만이거나 잘려 있으면 fx-lite 를 자동으로 켜고 다시 그려요(한 번만). 이 기기(localStorage jm.fx)에 'lite'로 기억해요.
     ※ 그리기만 틀어지는 증상은 자바스크립트가 크기로는 알 수 없어서, 이 감지는 크기가 틀어진 경우만 잡아요. 그리기 오류 쪽은 위 mg-zoom 이 미리 막아 줘요.
   스위치(우선순위): 주소 ?fx=lite(켬) ?fx=full(끔) ?fx=auto(기본으로, 저장 지움) → WEATHER_CONFIG.fxLite (true | false | 'auto') → 자동 기억(jm.fx) → 자동(터치 화면이면서 짧은 변 600px 이상).
   ?fx=lite / ?fx=full 은 이 기기(localStorage jm-fx)에 기억해요. 장면 파일은 건드리지 않아요. config.js 다음, scene.js·sky-anim.js 앞에 넣어 주세요. */
(function () {
  'use strict';
  var root = document.documentElement, KEY = 'jm-fx', AUTOKEY = 'jm.fx';
  function param() {
    var m = /[?&]fx=([a-z]+)/.exec(location.search), v = m && m[1];
    try {
      if (v === 'lite' || v === 'full') localStorage.setItem(KEY, v);
      else if (v === 'auto') { localStorage.removeItem(KEY); localStorage.removeItem(AUTOKEY); }
      else v = localStorage.getItem(KEY);
    } catch (e) {}
    return v === 'lite' || v === 'full' ? v : null;
  }
  function coarse() { try { return !!(window.matchMedia && matchMedia('(pointer: coarse)').matches); } catch (e) { return false; } }
  function decide() {
    var p = param();
    if (p) return p === 'lite';
    var c = (window.WEATHER_CONFIG || {}).fxLite;
    if (c === true || c === false) return c;
    try { if (localStorage.getItem(AUTOKEY) === 'lite') return true; } catch (e) {}
    return coarse() && Math.min(window.innerWidth, window.innerHeight) >= 600;
  }
  function forcedFull() { var m = /[?&]fx=full/.test(location.search); try { return m || localStorage.getItem(KEY) === 'full' || (window.WEATHER_CONFIG || {}).fxLite === false; } catch (e) { return m; } }
  var lite = decide();
  window.JMFxLite = { lite: lite, paused: false, auto: false, check: null, narrow: false, zoom: false };
  if (lite) root.classList.add('fx-lite');
  function isNarrow() { return window.innerWidth / Math.max(1, window.innerHeight) < 1.5; }   // js/mobile.js narrow() 와 같은 기준

  /* ── 하늘·비·눈 캔버스 그리기 고리만 골라서 쉬게 하기 (scene.js·sky-anim.js 의 frame) — 쉬어야 할 때(paused)만 가로채요 ── */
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
  var SEL = '.gl-ov, .ga-ov, .jmth, .jmof, .jmdu, .jmwq, .sg-ov, .vid-ov, .evt-v, .tl-ov, .dn-ov, .cb-ov, .xp-root, #modal, #adm';
  // 영상이 나오는 동안: 어떤 기기에서도 뒤 상황판은 쉬어요(영상 풀기와 뒤 장면 그리기가 그림 칩을 나눠 써서 영상이 끊겼어요). FULL 은 화면을 꽉 덮는 영상 → 뒤 무대를 아예 안 그려요
  var FULL = '#lunchFs, #songFs', VID = FULL + ', .vid-ov, iframe[src*="youtube"], .pv-frame video';
  function shown(sel) { var l = document.querySelectorAll(sel), i; for (i = 0; i < l.length; i++) if (!l[i].hidden && l[i].getClientRects().length) return true; return false; }
  var BOXES = '#modal > #modalBox, .sg-ov > .gl-box, #adm > .adm-box';
  function anyOpen() {
    var l = document.querySelectorAll(SEL), i, e;
    for (i = 0; i < l.length; i++) { e = l[i]; if (!e.hidden && e.getClientRects().length) return true; }
    return false;
  }
  function openBox() {
    var l = document.querySelectorAll(BOXES), i, e;
    for (i = l.length - 1; i >= 0; i--) { e = l[i]; if (e.offsetWidth > 300 && e.getClientRects().length && !(e.parentNode && e.parentNode.hidden)) return e; }
    return null;
  }
  function zooming() { try { return !!(window.JMMobile && JMMobile.zoomBox && JMMobile.zoomBox()); } catch (e) { return false; } }

  /* ── 다시 그리기: 창 껍데기를 한 번 숨겼다 보여 줘요(같은 순간이라 깜빡이지 않고, 눈에 안 보이는 그리기 판을 새로 잡아요). 초점은 되돌려요 ── */
  function repaint() {
    var m = document.getElementById('modal'), box = openBox(), host = box && box.closest ? (box.closest('.sg-ov, #adm') || m) : m;
    if (!host || host.hidden) return;
    var a = document.activeElement, keep = host.style.visibility;
    try { host.style.visibility = 'hidden'; void host.offsetHeight; } finally { host.style.visibility = keep; }
    if (a && a !== document.body && a.focus && host.contains(a)) { try { a.focus({ preventScroll: true }); } catch (e) {} }
  }

  /* ── 자동 감지(한 번): 창 상자가 화면 안에서 의도 높이의 90% 미만이거나 안쪽이 잘렸으면 fx-lite 를 켜요 ── */
  var autoDone = false;
  function problem() {
    var box = openBox(); if (!box) return '';
    var st = document.getElementById('stage'), vv = window.visualViewport, vw = vv ? vv.width : window.innerWidth, vh = vv ? vv.height : window.innerHeight;
    var k = st ? st.getBoundingClientRect().width / 1920 : 1; if (!(k > 0)) return '';
    var r = box.getBoundingClientRect(), want = Math.min(box.offsetHeight * k, vh), seen = Math.min(r.bottom, vh) - Math.max(r.top, 0);
    if (seen < want * 0.9) return 'height ' + Math.round(seen) + '/' + Math.round(want);
    if (r.right < 40 || r.left > vw - 40) return 'offscreen';
    var cs = getComputedStyle(box), oy = cs.overflowY;
    if ((oy === 'hidden' || oy === 'clip') && box.scrollHeight > box.clientHeight + 8) return 'clipped ' + box.scrollHeight + '>' + box.clientHeight;
    return '';
  }
  function check() {
    var why = problem();
    window.JMFxLite.lastProblem = why;
    if (!why) return false;
    repaint();
    if (!autoDone) {
      autoDone = true; window.JMFxLite.auto = true;
      if (!lite && !forcedFull()) {
        lite = true; window.JMFxLite.lite = true; root.classList.add('fx-lite');
        if (coarse()) { try { localStorage.setItem(AUTOKEY, 'lite'); } catch (e) {} }
        sync(true);
      }
    }
    return true;
  }
  window.JMFxLite.check = check;
  window.JMFxLite.sync = function () { sync(); };

  var open = false, timer = 0, st0 = '', t1 = 0, t2 = 0, t3 = 0;
  function sync(force) {
    timer = 0;
    var o = anyOpen(), nar = isNarrow(), opened = o && !open;
    if (!o) root.classList.remove('hf-behind');   // 창 속 글자 짝꿍(급식판)이 창과 함께 사라졌을 때
    var rest = root.classList.contains('hf-cover') || root.classList.contains('hf-behind') || root.classList.contains('sf-on');   // 글자 짝꿍(js/hangul-flip.js restBoard)이나 날씨 창·날씨 학습(js/sun-flow.js)이 화면을 덮은 동안: 어떤 기기에서도 뒤 상황판은 쉬어요
    var vid = shown(VID), full = vid && shown(FULL);
    var zm = o && nar && zooming(), key = [o, nar, zm, lite, rest, vid, full].join(), changed = key !== st0;
    window.JMFxLite.narrow = nar; window.JMFxLite.zoom = zm;
    if (changed || force === true) {
      st0 = key;
      root.classList.toggle('mg-narrow', nar);
      root.classList.toggle('mg-open', o && nar);
      root.classList.toggle('mg-zoom', zm);
      root.classList.toggle('modal-open', o && (lite || nar));
      root.classList.toggle('bg-rest', o || vid);      // 큰 창·영상 뒤 장면은 잠깐 멈춰요(PC·전자칠판도 — 창 여닫기와 영상이 부드러워져요). 모양은 그대로예요
      root.classList.toggle('vid-full', full);
      window.JMFxLite.paused = rest || o || vid;
      if (!window.JMFxLite.paused) resumeHeld();
    }
    if (o !== open) {
      open = o;
      clearTimeout(t2); clearTimeout(t3);
      if (o) {
        rAF(function () { rAF(function () { if (anyOpen()) check(); }); });
        t2 = setTimeout(function () { if (anyOpen()) { if (!check()) repaint(); } }, 700);   // 무대 확대(zoomCheck 80ms·420ms)가 끝난 뒤 한 번 더
      }
    } else if (o && changed && force !== true) {
      clearTimeout(t3); t3 = setTimeout(function () { if (anyOpen()) { repaint(); check(); } }, 500);   // 접힘·펼침·회전·주소창 크기 변화 뒤
    }
  }
  function soon() { if (!timer) timer = setTimeout(sync, 80); }
  function watch() {
    if (!document.body) return;
    new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
    window.addEventListener('resize', soon); window.addEventListener('orientationchange', soon);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', soon);
    sync();
  }
  if (document.body) watch(); else document.addEventListener('DOMContentLoaded', watch);
})();
