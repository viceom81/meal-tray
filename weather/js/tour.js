/*
 * tour.js — 「둘러보기 모드」 화면 · 외부인 방문 1회 · 둘러보기 주소 · 서울정문학교 상황판
 * ------------------------------------------------------------------------------------------
 * 저장 막기는 js/tour-guard.js(페이지 맨 앞)가 해요. 이 파일은 상황판에서만:
 *   - 위쪽 가운데 작은 띠: 「둘러보기 중 · 바꾼 것은 저장되지 않아요 · 끝내기」
 *   - JMTour.deny('관리 화면') → 「둘러보기에서는 쓸 수 없어요」 짧은 안내(막은 곳: 관리 화면 · 개발자 · 메시지함 보내기/관리자 ·
 *     교사용 소식 비밀번호 · 반별 통계 관리자 보기 · 서버 쓰기). 각 파일은 window.JMTour.on 을 보고 막아요.
 *   - 외부인 방문: 둘러보기 탭마다 반별 통계 서버(Stats.gs, 고치지 않음)에 「외부인 둘러보기」 자리(초6-15, js/class-user.js TOUR_CLS)로
 *     방문 1만 보내요(사용 분·기능 0). 같은 브라우저·같은 날은 1명: 진짜 저장소에 'jm-tour.visit' = 「날짜:무작위 기기 번호」 한 칸만 남겨요.
 *     서버는 (날짜·반·기기)를 덮어쓰므로 같은 기기 번호로 다시 보내도 1명이에요. 반별 통계 보내기·방문자 수·사용 기록 저장은 둘러보기에서 하지 않아요.
 *     시험: ?mockstats(가짜 서버). 연습·점검 주소(?date= 등)·자동 점검 도구에서는 보내지 않아요(?mockstats 일 때만 보내요).
 *   - JMTour.shareUrl() · JMTour.qrSvg(): 선생님이 개발자 탭에서 「둘러보기 주소 복사」·QR 로 써요(둘러보기가 아닐 때도 있어요).
 */
(function (global) {
  'use strict';
  var T = global.JMTour = global.JMTour || { on: false };
  var Q = new URLSearchParams(location.search);
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }

  // ───── 공유 주소 · QR(선생님용, 둘러보기가 아닐 때도) ─────
  T.shareUrl = function () { var u = new URL('./', location.href); return u.href.split('?')[0].split('#')[0] + '?tour=1'; };
  T.qrSvg = function (text) {
    try {
      var qr = global.qrcode(0, 'M'); qr.addData(text || T.shareUrl()); qr.make();
      var n = qr.getModuleCount(), m = 3, size = n + m * 2, d = '';
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (qr.isDark(r, c)) d += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
      return '<svg viewBox="0 0 ' + size + ' ' + size + '" shape-rendering="crispEdges" role="img" aria-label="둘러보기 주소 QR 코드"><rect width="' + size + '" height="' + size + '" fill="#FFF"/><path d="' + d + '" fill="#111"/></svg>';
    } catch (e) { return ''; }
  };
  T.copy = function (text) {
    text = text || T.shareUrl();
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallback(); });
    return Promise.resolve(fallback());
    function fallback() { try { var ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; } }
  };

  if (!T.on) { T.deny = function () { return false; }; return; }

  // ───── 안내(막힌 곳) ─────
  var toastEl = null, toastT = 0;
  T.deny = function (what) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'tour-toast'; toastEl.setAttribute('role', 'status'); toastEl.setAttribute('aria-live', 'polite'); document.body.appendChild(toastEl); }
    toastEl.innerHTML = '<b>둘러보기에서는 쓸 수 없어요</b>' + (what ? '<span>' + esc(what) + '</span>' : '');
    toastEl.classList.remove('show'); void toastEl.offsetWidth; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('show'); }, 2800);
    try { if (global.JMBoard && JMBoard.chime) JMBoard.chime(); } catch (e) {}
    return true;
  };
  T.msg = '둘러보기에서는 쓸 수 없어요.';

  // ───── 위쪽 띠 ─────
  function band() {
    if (document.getElementById('tourBand')) return;
    var b = document.createElement('div'); b.id = 'tourBand'; b.className = 'tour-band'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', '둘러보기 안내'); b.setAttribute('data-no-shot', '');
    b.innerHTML = '<span class="tb-dot" aria-hidden="true"></span><b>둘러보기 중</b><span class="tb-sep" aria-hidden="true">·</span><span class="tb-txt">바꾼 것은 저장되지 않아요</span>' +
      '<button type="button" class="tb-end" id="tourEnd">끝내기</button>';
    document.body.appendChild(b);
    b.querySelector('#tourEnd').addEventListener('click', function () { confirmEnd(); });
    document.documentElement.classList.add('jm-tour');
  }
  function confirmEnd() {
    var c = document.getElementById('tourConfirm');
    if (c) { c.hidden = false; return; }
    c = document.createElement('div'); c.id = 'tourConfirm'; c.className = 'tour-confirm'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-modal', 'true'); c.setAttribute('aria-label', '둘러보기 끝내기');
    c.innerHTML = '<div class="tc-box"><p class="tc-h">둘러보기를 끝낼까요?</p><p class="tc-s">둘러보며 바꾼 것은 모두 지워져요.</p><div class="tc-btns"><button type="button" class="tc-no">계속 둘러보기</button><button type="button" class="tc-yes">끝내기</button></div></div>';
    document.body.appendChild(c);
    c.addEventListener('click', function (e) {
      if (e.target.closest('.tc-yes')) { T.end(); return; }
      if (e.target.closest('.tc-no') || e.target === c) c.hidden = true;
    });
    setTimeout(function () { var y = c.querySelector('.tc-no'); if (y) y.focus(); }, 30);
  }

  // ───── 외부인 방문 1회(세션당, 같은 브라우저·같은 날 1명) ─────
  var TOUR_CLS = (global.JMClassUser && JMClassUser.TOUR_CLS) || '초6-15';
  function skipVisit() {
    var Api = global.JMClassStatsApi;
    if (!Api || !Api.url()) return 'noapi';
    if (Api.isMock) return '';
    var ks = ['date', 'time', 'envmock', 'state', 'phase', 'env', 'admin', 'day', 'stats'];
    for (var i = 0; i < ks.length; i++) if (Q.has(ks[i])) return 'test';
    if (navigator.webdriver) return 'webdriver';
    return '';
  }
  var visitState = { sent: 0, skip: '', last: null };
  function sendVisit(tries) {
    var r = skipVisit(); visitState.skip = r; if (r) return;
    var today = ymd(new Date()), mk = String(T.mark.get() || ''), m = /^(\d{8}):([a-z0-9]{8,24})(:1)?$/.exec(mk);
    if (m && m[1] === today && m[3]) { visitState.skip = 'counted'; return; }   // 오늘 이 브라우저는 이미 1명으로 셌어요
    var dev = m && m[1] === today ? m[2] : ('t' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-5)).slice(0, 20);
    T.mark.set(today + ':' + dev);
    var body = { action: 'classStatPush', dev: dev, cls: TOUR_CLS, app: global.APP_V || '', days: [{ d: today, cls: TOUR_CLS, min: 0, h: [], f: {}, act: 0, step: 0, dl: 0, v: 1 }] };
    visitState.sent++;
    JMClassStatsApi.call(body).then(function (j) {
      visitState.last = j;
      if (j && j.ok && (j.okDays || []).indexOf(today) >= 0) T.mark.set(today + ':' + dev + ':1');
      else if (j && j.limited && (tries || 0) < 2) setTimeout(function () { sendVisit((tries || 0) + 1); }, 5 * 60 * 1000);
    }, function () { if ((tries || 0) < 2) setTimeout(function () { sendVisit((tries || 0) + 1); }, 3 * 60 * 1000); });
  }
  T.visit = function () { return { sent: visitState.sent, skip: visitState.skip, mark: T.mark.get(), last: visitState.last }; };

  function init() {
    band();
    // 세션당 1번: 같은 탭에서 새로고침해도 다시 보내지 않아요(보관함의 ss 에 표시)
    setTimeout(function () {
      var done = false; try { done = sessionStorage.getItem('jm-tour.visitSent') === '1'; } catch (e) {}
      if (done) { visitState.skip = 'session'; return; }
      try { sessionStorage.setItem('jm-tour.visitSent', '1'); } catch (e) {}
      sendVisit(0);
    }, 2500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
