/*
 * app-badge.js — 앱 아이콘 숫자(작업 표시줄 배지) · 서울정문학교 상황판
 * ------------------------------------------------------------------------------------------
 * 메시지함(js/msgbox.js)이 계산한 「안 읽은 수」를 받아 세 군데에 보여 줘요.
 *   ① 설치 앱(Chrome·Edge 「앱으로 설치」, display-mode standalone): Badging API navigator.setAppBadge(n) → Windows 작업 표시줄 아이콘에 숫자.
 *      ※ 서비스 워커에서 setAppBadge 를 부르는 길은 일부러 쓰지 않아요: 시험(헤드리스 Chromium)에서 WorkerNavigator.setAppBadge 가
 *        화면 전체를 죽였고(Page crashed), 푸시가 없어 워커는 어차피 창이 열려 있을 때만 깨어나므로 얻는 것이 없어요(2026-12-03).
 *   ② 탭 제목 「(3) 정문학교 상황판 · 서울정문학교」 (설치 앱 창 제목에도 보여요)
 *   ③ 일반 브라우저 탭: 파비콘 오른쪽 위에 빨간 숫자 점(canvas). 설치 앱 창에서는 건드리지 않아요.
 * 숫자 = 관리자 기기: 서버 받은편지함 안 읽음(메시지함 관리자 로그인 열쇠가 있을 때) / 다른 기기: 내가 보낸 건의의 새 답장
 *        + 모든 기기: 안 읽은 개발자 노트(최근 14일).  0 이면 clearAppBadge.
 * 갱신: 메시지함이 앱이 열려 있는 동안(최소화·뒤에 있어도) 관리자 60초·다른 기기 3분마다 확인할 때.
 *   ※ 앱 창을 완전히 닫으면 갱신되지 않아요(Apps Script 서버는 푸시를 보낼 수 없어요). 다시 열면 4초 안에 맞춰져요.
 * 시험: 주소 ?badgedebug → 왼쪽 아래 진단 상자. 관리 화면 「화면 설정」의 「배지 시험(3 표시)」·「배지 지우기」.
 *   JMAppBadge.test(3) / JMAppBadge.clear() / JMAppBadge.info()
 */
(function (global) {
  'use strict';
  var Q = new URLSearchParams(location.search);
  var DEBUG = Q.has('badgedebug');
  var TEST_HOLD = 3 * 60 * 1000; // 시험 숫자는 3분 동안 실제 값으로 덮지 않아요
  var B = {
    want: 0, detail: null, src: '', at: 0,        // 마지막으로 계산한 실제 값
    shown: -1, call: '', callAt: 0, err: '',      // 마지막으로 OS 에 넣은 값·결과
    testN: 0, testUntil: 0,
    title0: '', fav0: null, favN: -1
  };

  function supported() { return 'setAppBadge' in navigator; }
  function standalone() {
    try {
      if (global.matchMedia) {
        var m = ['standalone', 'window-controls-overlay', 'minimal-ui', 'fullscreen'];
        for (var i = 0; i < m.length; i++) if (matchMedia('(display-mode: ' + m[i] + ')').matches) return m[i];
      }
      if (navigator.standalone) return 'standalone';
    } catch (e) {}
    return 'browser';
  }
  function installed() { var d = standalone(); return d !== 'browser'; }
  function inFrame() { try { return global.top !== global.self; } catch (e) { return true; } }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hms(t) { if (!t) return '-'; var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
  function errText(e) { return e ? ((e.name || 'Error') + (e.message ? ': ' + e.message : '')) : ''; }

  /* ───── OS 배지 ───── */
  function osBadge(n) {
    B.shown = n; B.callAt = Date.now(); B.err = '';
    if (!supported()) { B.call = '지원 안 함(setAppBadge 없음)'; return; }
    try {
      var p = n > 0 ? navigator.setAppBadge(n) : (navigator.clearAppBadge ? navigator.clearAppBadge() : navigator.setAppBadge(0));
      B.call = (n > 0 ? 'setAppBadge(' + n + ')' : 'clearAppBadge()') + ' …';
      if (p && p.then) p.then(function () { B.call = (n > 0 ? 'setAppBadge(' + n + ')' : 'clearAppBadge()') + ' 성공'; },
        function (e) { B.err = errText(e); B.call = (n > 0 ? 'setAppBadge(' + n + ')' : 'clearAppBadge()') + ' 실패'; try { console.warn('[앱 배지]', e); } catch (x) {} });
    } catch (e) { B.err = errText(e); B.call = '호출 오류'; try { console.warn('[앱 배지]', e); } catch (x) {} }
  }

  /* ───── 탭 제목 「(N)」 ───── */
  function title(n) {
    try {
      var t = document.title || '';
      if (!B.title0 || t.replace(/^\(\d+\+?\)\s*/, '') !== B.title0) B.title0 = t.replace(/^\(\d+\+?\)\s*/, '');
      var nt = n > 0 ? '(' + (n > 99 ? '99+' : n) + ') ' + B.title0 : B.title0;
      if (document.title !== nt) document.title = nt;
    } catch (e) {}
  }

  /* ───── 파비콘 숫자 점(일반 탭만) ───── */
  var favImg = null, favReady = null;
  function favLinks() { return Array.prototype.slice.call(document.querySelectorAll('link[rel~="icon"]')); }
  function favicon(n) {
    if (installed()) n = 0;          // 설치 앱 창은 작업 표시줄 배지를 써요
    if (n === B.favN) return; B.favN = n;
    var links = favLinks(); if (!links.length) return;
    if (!B.fav0) B.fav0 = links.map(function (l) { return l.getAttribute('href'); });
    if (n <= 0) { links.forEach(function (l, i) { if (B.fav0[i] != null && l.getAttribute('href') !== B.fav0[i]) l.setAttribute('href', B.fav0[i]); }); return; }
    if (!favReady) favReady = new Promise(function (ok) { favImg = new Image(); favImg.onload = function () { ok(true); }; favImg.onerror = function () { ok(false); }; favImg.src = B.fav0[0] || 'img/icon/favicon-32.png'; });
    favReady.then(function (hasImg) {
      if (B.favN !== n) return;
      try {
        var c = document.createElement('canvas'), s = 64; c.width = c.height = s;
        var g = c.getContext('2d');
        if (hasImg) g.drawImage(favImg, 0, 0, s, s); else { g.fillStyle = '#2f6f9f'; g.fillRect(0, 0, s, s); }
        var lab = n > 9 ? '9+' : String(n), r = 19, cx = s - r, cy = r;
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = '#e5322d'; g.fill();
        g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke();
        g.fillStyle = '#fff'; g.font = 'bold ' + (lab.length > 1 ? 22 : 28) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(lab, cx, cy + 2);
        var url = c.toDataURL('image/png');
        favLinks().forEach(function (l) { l.setAttribute('href', url); });
      } catch (e) {}
    });
  }

  /* ───── 적용 ───── */
  function current() { return B.testUntil > Date.now() ? B.testN : B.want; }
  function apply(force) {
    var n = current();
    title(n); favicon(n);
    // OS 배지는 값이 같아도 확인할 때마다 다시 넣어요(한 번 실패하거나 다른 곳에서 지워져도 다음 확인 때 되살아나요)
    if (force || n !== B.shown || Date.now() - B.callAt > 50000) osBadge(n);
    if (DEBUG) paint();
  }
  /** 메시지함이 부르는 곳: n = 합계, detail = {admin, replies, notes, kind} */
  function set(n, detail, src) {
    n = Math.max(0, Math.floor(+n || 0));
    B.want = n; B.detail = detail || null; B.src = src || ''; B.at = Date.now();
    apply(false);
  }
  function test(n) { B.testN = n || 3; B.testUntil = Date.now() + TEST_HOLD; apply(true); return info(); }
  function clear() { B.testN = 0; B.testUntil = 0; B.shown = -1; osBadge(0); title(0); favicon(0); if (DEBUG) paint(); return info(); }
  function info() {
    var M = global.MsgBox && MsgBox.diag ? MsgBox.diag() : {};
    return {
      supported: supported(), clearSupported: 'clearAppBadge' in navigator, displayMode: standalone(), installed: installed(), inFrame: inFrame(),
      hidden: document.hidden, notification: typeof global.Notification === 'function' ? Notification.permission : 'none',
      want: B.want, detail: B.detail, at: B.at, shown: B.shown, call: B.call, callAt: B.callAt, err: B.err,
      test: B.testUntil > Date.now() ? B.testN : 0, msg: M
    };
  }

  /* ───── ?badgedebug 진단 상자 ───── */
  var box = null;
  function paint() {
    if (!DEBUG) return;
    if (!box) {
      box = document.createElement('div');
      box.id = 'jmBadgeDebug';
      box.setAttribute('role', 'status');
      box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483000;max-width:460px;padding:10px 12px;border-radius:10px;background:rgba(20,28,40,.92);color:#fff;font:13px/1.45 system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35);white-space:pre-wrap;pointer-events:auto';
      box.innerHTML = '<b style="font-size:14px">앱 아이콘 숫자 진단</b><div id="jmBdText" style="margin:6px 0"></div>' +
        '<button type="button" data-bd="3" style="font:inherit;color:#123;background:#fff;border:0;border-radius:6px;padding:4px 10px;margin-right:6px">배지 시험(3 표시)</button>' +
        '<button type="button" data-bd="0" style="font:inherit;color:#123;background:#fff;border:0;border-radius:6px;padding:4px 10px;margin-right:6px">지우기</button>' +
        '<button type="button" data-bd="poll" style="font:inherit;color:#123;background:#fff;border:0;border-radius:6px;padding:4px 10px">지금 확인</button>';
      box.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-bd]'); if (!b) return;
        var a = b.getAttribute('data-bd');
        if (a === '3') test(3); else if (a === '0') clear(); else if (global.MsgBox && MsgBox.poll) MsgBox.poll();
        paint();
      });
      (document.body || document.documentElement).appendChild(box);
    }
    var i = info(), d = i.detail || {}, m = i.msg || {};
    var lines = [
      'Badging API: ' + (i.supported ? '있음' : '없음') + (i.clearSupported ? '' : ' (clearAppBadge 없음)'),
      '창 모드: ' + i.displayMode + (i.installed ? ' (설치 앱 창 ✓)' : ' (일반 탭 → 파비콘·제목으로 대신)') + (i.inFrame ? ' · iframe 안!' : ''),
      '화면: ' + (i.hidden ? '숨김(최소화·뒤)' : '보임') + ' · 알림 권한: ' + i.notification,
      '메시지함 서버: ' + (m.api ? (m.api === 'mock' ? '시험 서버' : '있음') : '없음') + ' · 관리자 열쇠: ' + (m.admin ? '있음(만료 ' + (m.atkExp ? new Date(m.atkExp).toLocaleDateString() : '?') + ')' : '없음') + ' · 이름 등록: ' + (m.registered ? '예' : '아니요'),
      '계산 값: ' + i.want + '  [받은편지함 ' + (d.admin || 0) + ' · 새 답장 ' + (d.replies || 0) + ' · 개발자 노트 ' + (d.notes || 0) + ']  @' + hms(i.at),
      '마지막 확인: ' + hms(m.lastPoll) + ' · 다음 확인: ' + (m.nextPoll ? hms(m.nextPoll) : '-') + ' · 간격 ' + (m.every ? Math.round(m.every / 1000) + '초' : '-'),
      (!m.admin && global.JMAdminMode && JMAdminMode.on() ? '※ 관리자 기기인데 메시지함 관리자 열쇠가 없어요 → 메시지함 아래 「관리자」로 로그인하면 받은편지함 수가 더해져요.\n' : '') +
      'OS 배지: ' + (i.shown < 0 ? '-' : i.shown) + (i.test ? ' (시험 숫자 ' + i.test + ' 표시 중)' : '') + ' · ' + (i.call || '-') + ' @' + hms(i.callAt) + (i.err ? '\n오류: ' + i.err : '')
    ];
    var t = box.querySelector('#jmBdText'), s = lines.join('\n');
    if (t.textContent !== s) t.textContent = s;
  }

  /* ───── 관리 화면 버튼(「화면 설정」 탭의 data-badge-act) ───── */
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-badge-act]') : null; if (!b) return;
    var a = b.getAttribute('data-badge-act'), out = document.getElementById('cBadgeMsg');
    if (a === 'test') { test(3); if (out) out.textContent = installed() ? '작업 표시줄 아이콘에 3이 보이면 정상이에요. (3분 뒤 실제 숫자로 돌아가요)' : '일반 탭이에요: 탭 제목과 파비콘에 3이 보여요. 작업 표시줄 숫자는 설치 앱 창에서만 나와요.'; }
    else if (a === 'clear') { clear(); if (out) out.textContent = '지웠어요. 다음 확인 때 실제 숫자로 돌아가요.'; }
    if (out && !supported()) out.textContent += ' (이 브라우저는 앱 배지를 지원하지 않아요)';
  });

  function boot() {
    if (DEBUG) { paint(); setInterval(paint, 1000); }
    try { global.matchMedia && matchMedia('(display-mode: standalone)').addEventListener('change', function () { B.favN = -1; apply(true); }); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  global.JMAppBadge = { set: set, test: test, clear: clear, info: info, supported: supported, installed: installed, displayMode: standalone };
})(window);
