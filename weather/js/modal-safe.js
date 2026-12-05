/* modal-safe.js — 큰 창(온도계 활동·옷 입기·갤러리 …)이 열려 있는 동안, 오른쪽 위 ✕ 가 폰 앱이 띄운 떠 있는 띠(「…」·소리 단추)에
   가려져도 닫을 수 있게 화면 아래 가운데에 「닫기」 단추를 하나 더 보여 줘요. 창이 닫히면 단추도 사라져요.
   (창 쪽 파일은 건드리지 않고, 열린 창 안의 닫기 단추를 대신 눌러 줘요) */
(function () {
  'use strict';
  var ROOTS = '.jmth, .jmof, .jmdu, .gl-ov, .ga-ov';
  var CLOSERS = '[data-act="close"], .gl-x, [data-ga="close"]';
  var btn = null;
  function openRoot() {
    var list = document.querySelectorAll(ROOTS), i, r;
    for (i = list.length - 1; i >= 0; i--) {
      r = list[i];
      if (!r.hidden && r.getClientRects().length && r.querySelector(CLOSERS)) return r;
    }
    return null;
  }
  function ensure() {
    if (btn) return btn;
    btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'ms-close'; btn.textContent = '✕ 닫기'; btn.hidden = true;
    btn.setAttribute('data-no-shot', '');
    btn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var r = openRoot(), c = r && r.querySelector(CLOSERS);
      if (c) c.click();
      sync();
    });
    document.body.appendChild(btn);
    return btn;
  }
  var raf = 0;
  function sync() { raf = 0; var on = !!openRoot(); if (on || btn) ensure().hidden = !on; }
  function sched() { if (!raf) raf = requestAnimationFrame(sync); }
  new MutationObserver(sched).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  sched();
})();
