/* modal-safe.js — 두 가지 작은 안전장치(창 쪽 파일은 건드리지 않아요)
   ① 폰·태블릿처럼 작은 터치 화면에서만: 큰 창(온도계 활동·옷 입기·갤러리 …)이 열려 있는 동안 창 아래쪽에 작은 「닫기」 단추를 하나 더 보여 줘요.
      오른쪽 위 ✕ 가 폰 앱이 띄운 떠 있는 띠에 가려져도 닫을 수 있게 하는 두 번째 길이에요. 전자칠판 같은 큰 화면에서는 나오지 않아요.
      선생님 설정처럼 「닫기」 글자 단추가 이미 보이는 동안에도 나오지 않아요(닫기가 둘로 보이지 않게).
   ② 선생님 톱니(옷 입기·옷 입혀 봐요·날씨 고르기)는 온도계 활동과 같이 「꾹 누르기」로 열어요. 짧게 누르면 안내만 나와요. */
(function () {
  'use strict';
  var ROOTS = '.jmth, .jmof, .jmdu, .gl-ov, .ga-ov';
  var CLOSERS = '[data-act="close"], .gl-x, [data-ga="close"]';
  var TEXT_CLOSE = '[data-act="panelclose"], [data-act="setclose"], [data-act="settings-close"]';   // 글자 「닫기」가 이미 있는 속 창
  var btn = null;
  function smallTouch() {
    try {
      var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      var short = Math.min(window.innerWidth, window.innerHeight);
      return !!coarse && short <= 920;   // 폰(세로·가로)·폴드 펼침·작은 태블릿까지. 전자칠판(1080 이상)은 빼요
    } catch (e) { return false; }
  }
  function visible(el) { return !!el && el.getClientRects().length > 0; }
  function openRoot() {
    var list = document.querySelectorAll(ROOTS), i, r;
    for (i = list.length - 1; i >= 0; i--) {
      r = list[i];
      if (!r.hidden && r.getClientRects().length && r.querySelector(CLOSERS)) return r;
    }
    return null;
  }
  function hasTextClose(r) {
    var l = r.querySelectorAll(TEXT_CLOSE), i;
    for (i = 0; i < l.length; i++) if (visible(l[i])) return true;
    l = r.querySelectorAll('button');
    for (i = 0; i < l.length; i++) if (l[i] !== btn && visible(l[i]) && /^\s*(닫기|✕ 닫기|닫기 ×)\s*$/.test(l[i].textContent || '')) return true;
    return false;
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
  function sync() {
    raf = 0;
    var r = smallTouch() ? openRoot() : null, on = !!r && !hasTextClose(r);
    if (on || btn) ensure().hidden = !on;
    if (btn && on) lift();
  }
  // 폰 세로 화면 아래의 안내 띠(#mobHint)가 보이면 「닫기」는 그 띠 바로 위로 올려요(띠를 가리지 않게).
  // 가로로 든 폰: 아래 줄 단추(앞 단계·다음 단계 …)와 겹치지 않는 빈 자리를 골라요(왼쪽 아래 → 왼쪽 가운데 → 오른쪽 가운데 → 아래 가운데)
  function lift() {
    var h = document.getElementById('mobHint'), r = h && !h.hidden && h.getClientRects().length ? h.getBoundingClientRect() : null;
    btn.style.bottom = r && r.height ? Math.round(window.innerHeight - r.top + 8) + 'px' : '';
    btn.style.left = btn.style.top = btn.style.transform = '';
    if (!(window.matchMedia && window.matchMedia('(orientation: landscape) and (max-height: 560px)').matches)) return;
    var root = openRoot(); if (!root) return;
    var w = btn.offsetWidth || 84, hh = btn.offsetHeight || 36, W = window.innerWidth, H = window.innerHeight, m = 6;
    var cand = [[m, H - hh - m], [m, (H - hh) / 2], [W - w - m, (H - hh) / 2], [(W - w) / 2, H - hh - m]];
    var things = root.querySelectorAll('button, .th-flag, .th-banner, .th-card, .th-wrap, .th-zoomcol, .th-q, .th-demo, .th-target');
    function free(x, y) {
      for (var i = 0; i < things.length; i++) {
        var t = things[i]; if (t === btn || !t.getClientRects().length) continue;
        var q = t.getBoundingClientRect(); if (!q.width || !q.height) continue;
        if (x < q.right && q.left < x + w && y < q.bottom && q.top < y + hh) return false;
      }
      return true;
    }
    for (var k = 0; k < cand.length; k++) if (free(cand[k][0], cand[k][1])) { btn.style.left = Math.round(cand[k][0]) + 'px'; btn.style.top = Math.round(cand[k][1]) + 'px'; btn.style.bottom = 'auto'; btn.style.transform = 'none'; return; }
  }
  function sched() { if (!raf) raf = requestAnimationFrame(sync); }
  new MutationObserver(sched).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('resize', sched);
  sched();

  // ② 선생님 톱니 꾹 누르기(0.7초) — 짧게 누르면 「선생님은 톱니를 꾹 눌러요」
  var GEARS = '.of-gear, .du-gear, .wq-gear';
  var HOLD = 700, heldAt = 0, timer = 0, pass = null, tip = null, tipT = 0;
  function showTip(g) {
    if (!tip) { tip = document.createElement('div'); tip.className = 'ms-tip'; tip.setAttribute('role', 'status'); tip.textContent = '선생님은 톱니를 꾹 눌러요'; document.body.appendChild(tip); }
    var r = g.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(window.innerWidth - 8, r.left)) + 'px'; tip.style.top = (r.bottom + 8) + 'px';
    tip.hidden = false; clearTimeout(tipT); tipT = setTimeout(function () { tip.hidden = true; }, 2200);
  }
  function stop() { if (timer) { clearTimeout(timer); timer = 0; } }
  document.addEventListener('pointerdown', function (e) {
    var g = e.target.closest && e.target.closest(GEARS); if (!g) return;
    stop();
    timer = setTimeout(function () { timer = 0; pass = g; heldAt = Date.now(); if (tip) tip.hidden = true; g.click(); }, HOLD);
  }, true);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { document.addEventListener(n, stop, true); });
  document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest(GEARS)) e.preventDefault(); }, true);
  document.addEventListener('click', function (e) {
    var g = e.target.closest && e.target.closest(GEARS); if (!g) return;
    if (pass === g) { pass = null; return; }            // 꾹 누른 뒤 우리가 보낸 누름 → 통과
    if (Date.now() - heldAt < 1200) { e.preventDefault(); e.stopPropagation(); return; }   // 꾹 누른 손을 뗄 때 따라오는 누름은 버려요
    if (e.detail === 0 && !e.isTrusted) return;          // 다른 코드가 직접 부른 누름은 그대로
    if (e.detail === 0) return;                          // 글쇠판(Enter)으로는 바로 열려요
    e.preventDefault(); e.stopPropagation(); showTip(g);
  }, true);
})();
