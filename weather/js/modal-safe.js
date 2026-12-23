/* modal-safe.js — 창 아래 가운데 「닫기」 + 선생님 톱니 꾹 누르기(창 쪽 파일은 건드리지 않아요)
   ① 아래 가운데 「닫기」 — 오른쪽 위 ✕ 에 손이 닿지 않아도(키 작은 학생·휠체어) 닫을 수 있는 두 번째 길이에요. 늘 같은 자리에 나와요.
      · 큰 화면(전자칠판·노트북): 창이 열려 있는 동안 화면 맨 아래 가운데에 큰 「✕ 닫기」(무대 기준 높이 72px · 폭 260px, 세로 92% 자리).
        창은 그만큼(무대 기준 88px, css/close-kit.css 의 html.ms-big 규칙) 위로 줄어서 단추가 내용을 가리지 않아요.
        맨 위 창은 js/win.js(창 등록부)와 js/back-nav.js(JMBack.top / JMBack.close)가 알려 줘요. 설정 창(#sndMenu)도 같은 단추로 닫아요.
        나오지 않는 곳: 관리 화면(선생님 전용), 전체 화면 영상(영상 조작 줄을 가리지 않게).
        끄기: config.js 에 bottomClose: false 또는 주소 뒤 ?bottomclose=off (예전처럼 작은 터치 화면에서만 나와요)
      · 폰·태블릿처럼 작은 터치 화면: 예전 그대로 큰 창(온도계 활동·옷 입기·갤러리 …)에서만 작은 「닫기」.
        선생님 설정처럼 「닫기」 글자 단추가 이미 보이는 동안에는 나오지 않아요(닫기가 둘로 보이지 않게).
   ② 선생님 톱니(옷 입기·옷 입혀 봐요·날씨 고르기)는 온도계 활동과 같이 「꾹 누르기」로 열어요. 짧게 누르면 안내만 나와요. */
(function () {
  'use strict';
  var ROOTS = '.jmth, .jmof, .jmdu, .gl-ov, .ga-ov';
  var CLOSERS = '[data-act="close"], .gl-x, [data-ga="close"], .m-x';
  var BOXES = '#modal:not([hidden]) > #modalBox';   // 세로로 든 폰: 달력·날씨 같은 보통 창에도 아래에 「닫기」를 띄우고, 창의 ✕ 는 머리 줄을 가리지 않게 작게(html.ms-pill)
  function upright() { return window.innerWidth < 760 && window.innerHeight > window.innerWidth; }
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
    var list = document.querySelectorAll(smallTouch() && upright() && !document.documentElement.classList.contains('sf-on') ? ROOTS + ', ' + BOXES : ROOTS), i, r;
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
  // ── 큰 화면: 모든 창에 같은 자리의 큰 「닫기」 ──
  var BIG_OFF = false;
  try { BIG_OFF = (window.WEATHER_CONFIG || {}).bottomClose === false || /[?&]bottomclose=off(&|$)/.test(location.search); } catch (e) {}
  function winSel(f) { return (window.JMWin && JMWin.sel(f)) || '.jm-none'; }   // 창 목록은 js/win.js 한 곳에(bottom:false = 아래 「닫기」 없음, back:false = 화면에 붙는 활동 창)
  var NO_BIG_ANY = '.dse-ov, .dn-ov, .ga-ov, .gl-run.fs, #adm:not([hidden]), .jfb-ov';   // 선생님 전용 큰 창(하루 묶음 고치기·개발자 노트·에이랩 심사)·에이랩 전체 화면 실행·의견 보내기 작은 창(안에 「닫기」가 있어요)이 떠 있는 동안에도 안 나와요
  function bigMode() { return !BIG_OFF && !smallTouch(); }
  function sndOpen() { var m = document.getElementById('sndMenu'); return !!m && !m.hidden && visible(m); }
  function anyVisible(sel) { var l = document.querySelectorAll(sel), i; for (i = l.length - 1; i >= 0; i--) if (!l[i].hidden && visible(l[i])) return l[i]; return null; }
  function sfX() { return document.documentElement.classList.contains('sf-on') ? anyVisible('.sf-bar .sf-x') : null; }   // 날씨·활동 틀: 위쪽 바의 ✕(모두 닫기)와 같은 동작
  function bigTarget() {   // 'snd' | 창 요소 | null
    if (anyVisible(NO_BIG_ANY)) return null;
    var x = anyVisible(winSel({ back: false })); if (x) return x;
    var t = null; try { t = window.JMBack && JMBack.top ? JMBack.top() : null; } catch (e) { t = null; }
    if (t) { try { if (t.matches(winSel({ bottom: false }))) return null; } catch (e) {} return t; }
    return sndOpen() ? 'snd' : null;
  }
  function closeBig(t) {
    if (t === 'snd') { var sc = document.getElementById('sndClose'); if (sc) sc.click(); return; }
    var sx = sfX(); if (sx) { sx.click(); return; }
    try { if (t.matches(winSel({ back: false }))) { JMWin.closeEl(t); return; } } catch (e) {}
    try { JMBack.close(); } catch (e) {}
  }
  function placeBig() {    // 무대(1920×1080을 줄인 것)의 아래 가운데 — 무대 배율만큼 같이 줄고 늘어요
    var st = document.getElementById('stage'), r = st && st.getBoundingClientRect(), s = r && r.width ? r.width / (st.offsetWidth || 1920) : 1;
    btn.style.setProperty('--ms-s', s.toFixed(4));
    btn.style.left = Math.round(r && r.width ? r.left + r.width / 2 : window.innerWidth / 2) + 'px';
    btn.style.bottom = Math.max(4, Math.round((r && r.height ? window.innerHeight - r.bottom : 0) + 8 * s)) + 'px';
    btn.style.top = ''; btn.style.transform = '';
  }
  var strip = null;
  function paintStrip(t) {   // 맨 위 창이 아래 띠를 덮지 않으면(활동 창) 띠를 그 창 바탕색으로 채워요. 덮고 있으면 투명한 채 숨겨요.
    var st = document.getElementById('stage'), sr = st && st.getBoundingClientRect(), need = false, bg = '';
    if (t && t !== 'snd' && sr && sr.height) {
      var s = sr.width / (st.offsetWidth || 1920) || 1, r = t.getBoundingClientRect();
      if (r.height > 200 * s && r.bottom < sr.bottom - 40 * s) { need = true; try { bg = getComputedStyle(t).backgroundColor; } catch (e) {} if (!bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') bg = 'rgba(25, 45, 75, .45)'; }
      if (need) {
        if (!strip) { strip = document.createElement('div'); strip.className = 'ms-strip'; strip.setAttribute('aria-hidden', 'true'); strip.setAttribute('data-no-shot', ''); document.body.insertBefore(strip, btn); }
        strip.style.top = Math.round(r.bottom) + 'px'; strip.style.background = bg;
      }
    }
    if (strip && strip.hidden === need) strip.hidden = !need;
  }
  function ensure() {
    if (btn) return btn;
    btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'ms-close'; btn.textContent = '✕ 닫기'; btn.hidden = true;
    btn.setAttribute('data-no-shot', '');
    btn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (btn.classList.contains('big')) {
        var t = bigTarget(); if (t) closeBig(t);
        sched(); return;
      }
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
    var big = bigMode();
    document.documentElement.classList.toggle('ms-big', big);
    if (big) document.documentElement.classList.remove('ms-pill');
    if (big) { var st0 = document.getElementById('stage'), r0 = st0 && st0.getBoundingClientRect(), s0 = r0 && r0.width ? r0.width / (st0.offsetWidth || 1920) : 1, v = Math.round(88 * s0) + 'px'; if (document.documentElement.style.getPropertyValue('--ms-room-v') !== v) document.documentElement.style.setProperty('--ms-room-v', v); }
    if (big) {
      var t = bigTarget(), show = !!t;
      if (show || btn) { ensure(); if (!btn.classList.contains('big')) btn.classList.add('big'); /* 이미 있는 이름을 또 넣어도 감시자가 불려서 매 순간 다시 도는 일이 있었어요(2026-12-23) */ if (btn.hidden === show) btn.hidden = !show; if (show) placeBig(); paintStrip(show ? t : null); }
      document.documentElement.classList.toggle('ms-on', show);
      return;
    }
    document.documentElement.classList.remove('ms-on');
    if (strip) strip.hidden = true;
    if (btn && btn.classList.contains('big')) btn.classList.remove('big');
    var r = smallTouch() ? openRoot() : null, on = !!r && !hasTextClose(r);
    var list = r ? boxes(r) : [], hint = hintUnder(r, list);
    if (!on) document.documentElement.classList.remove('ms-pill');
    if (!on && !btn) return;
    ensure();
    if (on) { if (btn.hidden) btn.hidden = false; if (!lift(r, list, hint) && seenX(r)) on = false; }   // 크기를 재려면 먼저 보여야 해요
    if (btn.hidden === on) btn.hidden = !on;
    document.documentElement.classList.toggle('ms-pill', on && r.id === 'modalBox');
  }
  // 작은 터치 화면에서 떠 있는 두 가지(「가로로 돌리면」 안내 띠 #mobHint · 「닫기」)는 활동 창의 단추·그림을 가리지 않아요(2026-12-23).
  //  · 안내 띠: 창의 단추를 덮게 되면 그 창이 열려 있는 동안만 숨겨요(.mh-under). 빈 자리면 그대로 보여요.
  //  · 「닫기」: 비어 있는 자리에만 놓아요. 빈 자리가 하나도 없으면 숨겨요 — 창 오른쪽 위 ✕ 가 보일 때만요(닫을 길은 늘 하나 이상).
  var THINGS = 'button, a[href], [role="button"], .th-flag, .th-banner, .th-card, .th-wrap, .th-zoomcol, .th-q, .th-demo, .th-target';
  function boxes(root) {   // 창 밖으로 잘려 안 보이는 부분(굴려야 나오는 카드)은 세지 않아요
    var l = root.querySelectorAll(THINGS), out = [], i, q, c = root.id === 'modalBox' ? root.getBoundingClientRect() : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
    for (i = 0; i < l.length; i++) {
      if (l[i] === btn || !l[i].getClientRects().length) continue;
      q = l[i].getBoundingClientRect(); q = { left: Math.max(q.left, c.left), top: Math.max(q.top, c.top), right: Math.min(q.right, c.right), bottom: Math.min(q.bottom, c.bottom) };
      if (q.right - q.left > 0 && q.bottom - q.top > 0 && getComputedStyle(l[i]).visibility !== 'hidden') out.push(q);
    }
    return out;
  }
  function clear(list, x, y, w, h) {
    for (var i = 0; i < list.length; i++) { var q = list[i]; if (x < q.right && q.left < x + w && y < q.bottom && q.top < y + h) return false; }
    return true;
  }
  function hintUnder(root, list) {
    var h = document.getElementById('mobHint'); if (!h) return null;
    var was = h.classList.contains('mh-under'), r, hide = false;
    if (root && !h.hidden) {
      if (was) h.classList.remove('mh-under');
      r = h.getBoundingClientRect(); hide = !!r.height && !clear(list, r.left, r.top, r.width, r.height);
      if (was || hide) h.classList.toggle('mh-under', hide);
    } else if (was) h.classList.remove('mh-under');
    return root && !hide && r && r.height ? r : null;
  }
  function lift(root, list, hint) {   // 놓을 자리가 있으면 true
    var W = window.innerWidth, H = window.innerHeight, m = 6, w = btn.offsetWidth || 96, hh = btn.offsetHeight || 40;
    var low = hint ? hint.top - 8 : H - m, land = W > H;
    var cand = land ? [[m, low - hh], [m, (H - hh) / 2], [W - w - m, (H - hh) / 2], [(W - w) / 2, low - hh]] : [[(W - w) / 2, low - hh], [m, low - hh], [W - w - m, low - hh]];
    for (var k = 0; k < cand.length; k++) if (clear(list, cand[k][0], cand[k][1], w, hh)) {
      btn.style.left = Math.round(cand[k][0]) + 'px'; btn.style.top = Math.round(cand[k][1]) + 'px'; btn.style.bottom = 'auto'; btn.style.transform = 'none'; return true;
    }
    btn.style.left = btn.style.top = btn.style.bottom = btn.style.transform = '';
    return false;
  }
  function seenX(root) {   // 창의 ✕ 가 화면 안에 눌리는 크기로 보이나
    var l = root.querySelectorAll(CLOSERS), i, q;
    for (i = 0; i < l.length; i++) { q = l[i].getBoundingClientRect(); if (q.width >= 24 && q.height >= 24 && q.top >= 0 && q.left >= 0 && q.right <= window.innerWidth + 1 && q.bottom <= window.innerHeight + 1) return true; }
    return false;
  }
  function sched() { if (!raf) raf = requestAnimationFrame(sync); }
  new MutationObserver(sched).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
  window.addEventListener('resize', sched);
  try { document.documentElement.classList.toggle('ms-big', bigMode()); } catch (e) {}   // 첫 그림부터 창 자리 규칙(css/close-kit.css)이 맞게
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
