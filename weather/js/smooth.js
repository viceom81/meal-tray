/*
 * smooth.js — 새로 고침·자동 업데이트가 '깜빡임 없이' 일어나게 하는 도우미 · 서울정문학교
 * -------------------------------------------------------------------------------------------
 * ① 새 버전 미리 받기: JMSmooth.preload(새 index.html 글, 판 번호) — 새 판의 js·css 를 브라우저 캐시에 먼저 받아 둬요(전환이 빨라져 빈 화면이 안 생겨요).
 * ② 부드러운 전환: JMSmooth.go(주소) — 크롬·엣지의 '문서 간 보기 전환'(View Transition)이 되면 옛 화면 그림을 새 화면이 다 준비될 때까지 붙잡아 두었다가
 *    0.3초 겹쳐 바꿔요(깜빡임 없음). 안 되는 브라우저는 0.3초 사라졌다 같은 배경색에서 0.3초 나타나요. 열린 창·시간 시험 주소(?time 등)는 주소 그대로 이어져요.
 * ③ 앱이 준비되면 app.js 가 JMSmooth.ready() 를 불러요(못 불러도 2.5초 — 새 판으로 건너온 직후는 6.5초 — 뒤 스스로 풀어요).
 * 첫 화면(F5·처음 켤 때)도 같은 방법으로, 마지막 장면 평균 색 위에서 0.4초 부드럽게 나타나요.
 */
(function (global) {
  'use strict';
  var doc = document, html = doc.documentElement, SS = 'jm_soft', BG = 'jm_bg', done = false;
  var REDUCE = false; try { REDUCE = global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var DUR = REDUCE ? 0 : 320;
  function canVT() { return !!(global.CSSViewTransitionRule || (global.PageRevealEvent && global.PageSwapEvent)); }

  // 지금 장면의 평균 색(배경판 그림을 1×1 로 줄여 읽어요) — 못 읽으면 ''
  function sceneColor() {
    try {
      var im = null, c0 = doc.querySelectorAll('#envPlates img, #bgLayer img');
      for (var i = 0; i < c0.length; i++) { var o = c0[i]; if (o.complete && o.naturalWidth > 300 && +getComputedStyle(o).opacity > 0.5 && o.offsetParent !== null) { im = o; break; } }
      if (!im) return '';
      var c = doc.createElement('canvas'); c.width = c.height = 1; var x = c.getContext('2d'); x.drawImage(im, 0, 0, 1, 1);
      var p = x.getImageData(0, 0, 1, 1).data; return 'rgb(' + p[0] + ',' + p[1] + ',' + p[2] + ')';
    } catch (e) { return ''; }
  }

  // ---- 새 판 미리 받기 ----
  function preload(text, ver) {
    var urls = [], seen = {}, m, re = /(?:src=|href=|":)["']([^"']+\?v=[^"']+)["']/g; // ": 는 모듈 주소표(importmap)
    while ((m = re.exec(text || ''))) { if (!seen[m[1]] && !/^https?:/.test(m[1])) { seen[m[1]] = 1; urls.push(m[1]); } }
    ['img/scene/scene.json', 'bar/bar_spec.json', 'img/mascot/mascot_rect.json', 'img/people/people.json'].forEach(function (u) { urls.push(u + '?v=' + ver); });
    var base = global.location.pathname.replace(/[^\/]*$/, ''), i = 0, ok = 0, run = function () {
      if (i >= urls.length) return Promise.resolve(ok);
      var u = urls[i++];
      return fetch(base + u, { cache: 'default' }).then(function (r) { if (r.ok) { ok++; return r.arrayBuffer(); } }, function () {}).then(run, run);
    };
    return Promise.all([run(), run(), run()]).then(function () { return ok; }); // 3개씩 나란히
  }

  // ---- 옛 화면에서: 새 주소로 부드럽게 건너가기 ----
  function go(url, state) {
    var vt = canVT() && !REDUCE ? 1 : 0, rec = { t: Date.now(), vt: vt, bg: sceneColor() };
    if (state) for (var k in state) rec[k] = state[k];
    try { sessionStorage.setItem(SS, JSON.stringify(rec)); if (rec.bg) localStorage.setItem(BG, rec.bg); } catch (e) {}
    if (vt) { location.replace(url); return; }
    if (rec.bg) html.style.background = rec.bg; // 사라지는 동안 뒤에 보이는 색 = 장면 평균 색
    html.classList.add('jm-leaving'); // 0.3초 사라진 뒤 이동
    setTimeout(function () { location.replace(url); }, DUR + 30);
  }
  // 상황판이 아닌 다른 페이지(급식판·학습지 …)로 갈 때는 '문서 간 보기 전환'을 건너뛰어요 — 그쪽은 전환을 받지 않아 「Transition was aborted」 오류만 남았어요
  try {
    global.addEventListener('pageswap', function (e) {
      var vt = e.viewTransition; if (!vt) return;
      ['ready', 'finished', 'updateCallbackDone'].forEach(function (k) { try { if (vt[k] && vt[k].catch) vt[k].catch(function () {}); } catch (x) {} });
      try {
        var to = e.activation && e.activation.entry && e.activation.entry.url, tp = to ? new URL(to, location.href).pathname : '';
        if (tp && tp !== location.pathname) vt.skipTransition();
      } catch (x) {}
    });
  } catch (e) {}
  function restored() { try { var r = JSON.parse(sessionStorage.getItem(SS) || 'null'); return r && Date.now() - r.t < 30000 ? r : null; } catch (e) { return null; } }
  function clearRestored() { try { sessionStorage.removeItem(SS); } catch (e) {} }

  // ---- 새 화면에서: 준비되면 풀기 ----
  function release() {
    if (done) return; done = true;
    var vt = global.__jmvt;
    setTimeout(function () { var bg = sceneColor(); if (bg) try { localStorage.setItem(BG, bg); } catch (e) {} }, 5000); // 다음에 켤 때 쓸 바탕색은 화면이 뜬 뒤 한가할 때 재요
    var fin = function () { html.classList.remove('jm-soft', 'jm-soft-vt', 'jm-boot'); };
    if (vt && html.classList.contains('jm-soft-vt')) {
      try {
        document.getAnimations().forEach(function (a) { var pe = a.effect && a.effect.pseudoElement; if (pe && pe.indexOf('::view-transition') === 0) a.cancel(); });
        var o = { duration: DUR, easing: 'ease', fill: 'forwards' };
        html.animate({ opacity: [1, 0] }, Object.assign({ pseudoElement: '::view-transition-old(root)' }, o));
        html.animate({ opacity: [0, 1] }, Object.assign({ pseudoElement: '::view-transition-new(root)' }, o));
        vt.finished.then(fin, fin); setTimeout(fin, DUR + 1500);
        return;
      } catch (e) { try { vt.skipTransition(); } catch (e2) {} }
    }
    html.classList.remove('jm-boot', 'jm-soft', 'jm-soft-vt'); // 보기 전환이 건너뛰어진 때(vt 없음)도 꼭 풀어요 — 남아 있으면 js/late-load.js 가 「아직 가려짐」으로 알고 나중 코드를 8초 넘게 미뤄요 · body 투명도 transition 으로 0.4초 나타나요
  }
  function ready() { if (done) return; var n = 0; (function w() { // 배경판 그림이 풀리고 두 프레임 지난 뒤
      var im = doc.querySelector('#envPlates img, #bgLayer img');
      if ((im && im.complete && im.naturalWidth) || ++n > 25) requestAnimationFrame(function () { requestAnimationFrame(release); }); else setTimeout(w, 80);
    })(); }
  // 안전장치: 앱이 준비 신호를 못 보내도 스스로 풀어요. 첫 화면은 2.5초(날씨를 기다리지 않게 됐어요 — app.js reveal), 새 판으로 건너온 직후는 옛 화면 그림을 붙잡고 있으니 6.5초
  setTimeout(release, restored() ? 6500 : 2500);
  global.JMSmooth = { preload: preload, go: go, restored: restored, clearRestored: clearRestored, ready: ready, release: release, canVT: canVT, sceneColor: sceneColor };
})(window);
