/*
 * meal-link.js — 「오늘의 급식」 앱(../, 급식판 학습지)을 상황판 안 창(iframe)으로 여는 한 가지 길 · 서울정문학교 상황판
 * ------------------------------------------------------------------------------------------------------------
 * 왜: 예전에는 하단 바 「급식」·학습 모음 급식 카드가 같은 탭으로 가서(location.href) 상황판을 떠났어요 → 열어 둔 창·하루 열기 진행이 사라졌어요.
 *     급식판 차리기(js/tray-link.js)·하루 열기의 급식 칸은 이미 안 창이라 같은 급식인데 방식이 둘이었어요 → 이 파일 하나로 통일해요.
 * 모양: 급식판 차리기와 같은 .sg-ov.tl-ov 창(css/tray-link.css) · 위쪽 큰 「상황판으로」 닫기 단추 · Esc · 바깥 어두운 곳은 안 닫혀요.
 *   앱 안의 「상황판으로 돌아가기」(../weather/) 링크를 누르면 안 창만 닫아요(상황판 안에 상황판이 또 뜨지 않게).
 * 막히면: 급식 앱이 안 창을 막거나(빈 화면·오류) 8초 안에 안 뜨면 창 안에 안내 + 「새 창으로 열기」 단추(새 창은 사용자가 누를 때만 열어 팝업 차단을 피해요).
 *   창 자체를 못 만들면(점심 영상·동요 전체 화면 중) 열지 않고 false 를 돌려줘요(부르는 쪽이 새 창 폴백).
 * 끄기: config.js 의 meal.frame: false (또는 주소 뒤 ?mealframe=off) → 처음부터 새 창 + 안내(예전처럼 같은 탭으로 가지는 않아요).
 * 첫 화면(2026-12-22): 학생용 「오늘 급식 한 장」(../?view=today — 큰 날짜·식판 한 장·단추 3개). 교사용 주간 학습지 도구는 그 안의 「학습지 만들기」 단추, 또는 JMMeal.open({ sheet: true })(학습지 총모음의 「급식 학습지 · PPT」 카드).
 * 날씨 학습지(2026-12-22): 「오늘의 날씨 학습지」(worksheet/worksheet.html)도 새 탭 대신 같은 창 틀로 열어요 — JMSheetFrame.open(). 머리에 큰 「인쇄」 단추(학습지 안의 인쇄하기를 대신 눌러요).
 *   옷차림·공기 학습지처럼 PDF 를 바로 내려받게 하지 못한 까닭: 그 둘은 그림판(canvas)에 그려 PDF 로 묶지만, 날씨 학습지는 인쇄용 문서(HTML·CSS, 단계·그림·오려 붙이기·정답 설정)라 같은 방식으로 만들 수 없어요.
 * 쓰는 곳: JMMeal.open() — bundle.js(급식 카드 3곳) · app.js(하단 바 「급식」 link) · dayopen.js(하루 열기 급식 칸).
 * 사용 기록: popup:meal (열 때 1번) — 반별 통계 「급식」으로 합쳐져요(class-stats-sync.js 의 popup:tray 와 같은 줄).
 */
(function (global) {
  'use strict';
  var CFG = (global.WEATHER_CONFIG && WEATHER_CONFIG.meal) || {};
  var SRC = '../?from=board&view=today', SRC_SHEET = '../?from=board', HOME = /\/weather\/?(index\.html)?$/, WAIT = 8000;
  var SRC_WS = 'worksheet/worksheet.html';
  var ov = null, opener = null, t = 0, loaded = false, src = SRC, ws = false;

  function B() { return global.JMBoard || {}; }
  function log(type, detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }
  function mascot() { return B().bubbleImg ? B().bubbleImg() : 'img/mascot/mascot_idle.png'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function isOpen() { return !!(ov && !ov.hidden); }
  function frameOn() {
    if (CFG.frame === false) return false;
    try { if (/[?&]mealframe=off(&|$)/.test(global.location.search)) return false; } catch (e) {}
    return true;
  }
  var X = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  function build() {
    ov = document.createElement('div'); ov.id = 'mealOv'; ov.className = 'sg-ov tl-ov ml-meal'; ov.hidden = true;
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '오늘의 급식');
    ov.innerHTML = '<div class="tl-back"></div><div class="tl-box"><div class="tl-head"><img class="tl-mas" alt=""><b class="tl-title">오늘의 급식</b>' +
      '<button type="button" class="ml-print" data-ml="print" hidden><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 9V4h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><path d="M7 14h10v6H7z"/></svg><span>인쇄</span></button>' +
      '<button type="button" class="tl-x" data-ml="close" aria-label="상황판으로 돌아가기">' + X + '<span>상황판으로</span></button></div>' +
      '<div class="tl-body"><p class="tl-wait">급식판을 펴는 중이에요…</p>' +
      '<div class="ml-blk" hidden><b></b><span></span><button type="button" class="ml-go" data-ml="tab">새 창으로 열기</button></div></div></div>';
    ov.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-ml]'); if (!b) return;
      if (b.dataset.ml === 'close') close();
      else if (b.dataset.ml === 'tab') { newWin(); }
      else if (b.dataset.ml === 'print') { printSheet(); }
    });
    (document.getElementById('ui') || document.body).appendChild(ov);
  }
  function block(why) {
    if (!ov) return;
    var bl = ov.querySelector('.ml-blk'), f = ov.querySelector('iframe');
    if (f) { f.src = 'about:blank'; f.remove(); }
    ov.querySelector('.tl-wait').hidden = true;
    bl.querySelector('b').textContent = ws ? '학습지를 상황판 안에서 열 수 없어요' : why === 'off' ? '급식은 새 창에서 열어요' : '급식을 상황판 안에서 열 수 없어요';
    ov.querySelector('.ml-print').hidden = true;
    bl.querySelector('span').textContent = '아래 단추를 누르면 새 창이 열려요. 다 보면 그 창을 닫고 여기로 돌아와 「상황판으로」를 눌러요.';
    bl.hidden = false;
  }
  function newWin() {
    var w = null; try { w = global.open(src, ws ? 'jm-worksheet' : 'jm-meal-page'); } catch (e) {}
    if (!ws) log('btn', 'meal_newwin');
    if (ov && w) { var bl = ov.querySelector('.ml-blk'); bl.querySelector('b').textContent = '새 창에서 열었어요'; bl.querySelector('.ml-go').textContent = '새 창으로 다시 열기'; }
    return !!w;
  }
  function onLoad(e) {
    var f = e.target; if (!isOpen() || !f.isConnected) return;
    var blank = false;
    try {
      var w = f.contentWindow, d = f.contentDocument;
      if (w && HOME.test(w.location.pathname)) { close(); return; }
      if (!d) blank = true;
      else {
        blank = d.URL === 'about:blank' || !d.body || (!d.body.children.length && !d.body.textContent.trim());
        if (!blank) w.document.addEventListener('click', function (ev) {
          var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null; if (!a) return;
          var u = new URL(a.getAttribute('href'), w.location.href);
          if (u.origin === location.origin && HOME.test(u.pathname)) { ev.preventDefault(); ev.stopImmediatePropagation(); close(); }
        }, true);
      }
    } catch (x) { blank = false; } // 다른 출처면 속을 못 봐요 → 뜬 것으로 봐요
    loaded = true; clearTimeout(t);
    if (blank) block('blank'); else ov.querySelector('.tl-wait').hidden = true;
  }
  function printSheet() { // 학습지 안의 「인쇄하기」(그림이 다 뜬 뒤 인쇄)를 대신 눌러요 — 안 되면 그 창을 그대로 인쇄
    var f = ov && ov.querySelector('iframe'); if (!f) return;
    try { var pb = f.contentDocument.getElementById('printBtn'); if (pb) { pb.click(); return; } } catch (e) {}
    try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {}
  }
  global.addEventListener('message', function (e) { // 학습지 안의 「닫기」
    try { if (e.origin === location.origin && e.data && e.data.type === 'worksheet:close' && isOpen() && ws) close(); } catch (x) {}
  });
  function open(o) {
    if (isOpen()) return true;
    ws = !!(o && o.ws);
    src = ws ? SRC_WS : (o && o.sheet) ? SRC_SHEET : SRC;
    if (src === SRC) try { // 점검용 날짜(?date=)로 보는 중이면 급식도 그 날짜로(평소에는 주소가 그대로예요)
      var bn = B().now ? B().now() : null, rn = new Date(), ymd = function (d) { return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
      if (bn && ymd(bn) !== ymd(rn)) src = SRC + '&date=' + ymd(bn);
    } catch (e) {}
    if (document.querySelector('#lunchFs, #songFs, .vid-ov')) return false; // 전체 화면 영상·동요 중에는 열지 않아요
    try { if (B().modalName && B().modalName() && B().closeModal) B().closeModal(); } catch (e) {} // 학습 모음 창은 닫고 열어요
    opener = document.activeElement;
    if (!ov) build();
    var im = ov.querySelector('.tl-mas'), s = mascot(); if (im && im.getAttribute('src') !== s) im.setAttribute('src', s);
    var ttl = ws ? '오늘의 날씨 학습지' : '오늘의 급식';
    ov.setAttribute('aria-label', ttl); ov.querySelector('.tl-title').textContent = ttl;
    ov.querySelector('.tl-wait').textContent = ws ? '학습지를 펴는 중이에요…' : '급식판을 펴는 중이에요…';
    ov.querySelector('.ml-print').hidden = !ws;
    ov.querySelector('.ml-blk').hidden = true; ov.querySelector('.tl-wait').hidden = false; loaded = false;
    var old = ov.querySelector('iframe'); if (old) old.remove();
    if (ws || frameOn()) { // 급식 창 끄기(meal.frame:false)는 급식에만
      var f = document.createElement('iframe'); f.className = 'tl-frame'; f.title = ttl; f.setAttribute('allow', 'autoplay; fullscreen');
      f.addEventListener('load', onLoad); f.src = src;
      ov.querySelector('.tl-body').insertBefore(f, ov.querySelector('.ml-blk'));
      clearTimeout(t); t = setTimeout(function () { if (isOpen() && !loaded) block('slow'); }, WAIT);
    } else block('off');
    ov.hidden = false;
    if (!ws) log('popup', 'meal');
    try { if (B().duck) B().duck(true); } catch (e) {}
    document.addEventListener('keydown', onKey, true);
    var x = ov.querySelector('.tl-x'); if (x) try { x.focus({ preventScroll: true }); } catch (e) {}
    return true;
  }
  function close() {
    if (!isOpen()) return;
    clearTimeout(t);
    var f = ov.querySelector('iframe'); if (f) { f.src = 'about:blank'; f.remove(); }
    try { if (global.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    ov.hidden = true;
    document.removeEventListener('keydown', onKey, true);
    try { if (B().duck) B().duck(false); } catch (e) {}
    try { if (opener && opener.focus && document.contains(opener)) opener.focus({ preventScroll: true }); } catch (e) {}
    opener = null;
  }
  function onKey(e) { if (e.key === 'Escape' && isOpen()) { e.stopPropagation(); close(); } }

  global.JMSheetFrame = { open: function () { return open({ ws: true }); }, close: close, isOpen: function () { return isOpen() && ws; } };
  global.JMMeal = { open: open, close: close, isOpen: isOpen, src: SRC, frameOn: frameOn };
})(window);
