/*
 * app-install.js — 정이·무니 하단 바 「앱 설치」: 바탕화면에 학교 마크 아이콘 앱 만들기 · 서울정문학교
 * ----------------------------------------------------------------------------
 * - 상황판은 설치형 웹앱(manifest.webmanifest)이에요. 설치하면 바탕화면·시작 메뉴에 학교 마크 아이콘이 생기고, 누르면 앱처럼 창으로 열려요.
 * - 크롬·엣지가 설치 신호(beforeinstallprompt)를 주면 「앱으로 설치」 단추 → 설치 확인 창(윈도우에서 '바탕화면 바로가기' 체크가 나오면 체크)
 * - 이미 앱으로 열려 있으면(display-mode: standalone) '이미 설치됐어요'
 * - 설치 신호가 없으면(학교 PC 정책·다른 브라우저): 바로가기 파일(install/jeongmun-board.url) 받기 + 크롬 메뉴 3단계 + 안내 페이지·주소 복사·QR
 * - 실행 파일(.bat/.ps1 등)은 만들지 않아요. 창은 JMBoard.openModal(공용 창)로 열어요.
 * - 사용 기록: btn:btn_install(바 버튼, 자동) · popup:install(창, 자동) · btn:install_go(설치 단추) · install:done(설치 끝) · btn:install_file(파일 받기)
 */
(function (global) {
  'use strict';
  var deferred = null, installed = false, logged = false;
  function done() { installed = true; if (!logged) { logged = true; log('install', 'done'); } } // 승인과 appinstalled 가 둘 다 와도 한 번만 세요
  var PAGE = new URL('install/', location.href).href;           // 동료용 안내 페이지
  var FILE = 'install/jeongmun-board.url';
  var ICON = 'img/icon/icon-192.png';

  function log(t, d) { try { global.UsageLog && UsageLog.log(t, d); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function B() { return global.JMBoard || {}; }
  function standalone() {
    try { if (global.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: window-controls-overlay)').matches)) return true; } catch (e) {}
    return global.navigator && navigator.standalone === true;
  }
  function isAndroid() { return /Android/i.test(navigator.userAgent || ''); }
  function isPhone() { return (isAndroid() || /iPhone|iPod/.test(navigator.userAgent || '')); }   // 폰(아이패드·PC 는 따로)
  function isIos() { return /iPad|iPhone|iPod/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }

  // 설치 신호는 일찍 오기도 하니 스크립트가 켜지자마자 붙잡아 둬요(창을 열 때 쓰려고)
  global.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; refresh(); });
  global.addEventListener('appinstalled', function () { deferred = null; done(); refresh(); });

  function qrSvg(text) {
    try {
      var q = global.qrcode(0, 'M'); q.addData(text); q.make();
      var n = q.getModuleCount(), m = 3, size = n + m * 2, d = '';
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
      return '<svg viewBox="0 0 ' + size + ' ' + size + '" shape-rendering="crispEdges" role="img" aria-label="안내 페이지 QR 코드"><rect width="' + size + '" height="' + size + '" fill="#FFF"/><path d="' + d + '" fill="#111"/></svg>';
    } catch (e) { return ''; }
  }

  function head() {
    return '<div class="m-head"><span class="m-title">앱으로 설치</span><button type="button" class="m-x" data-close aria-label="닫기">' + (B().X || '×') + '</button></div>';
  }
  function hero(lead, sub) {
    return '<div class="inst-hero"><span class="inst-ico"><img src="' + esc(ICON) + '" alt="" draggable="false"><i class="inst-plus" aria-hidden="true">＋</i></span>' +
      '<div class="inst-say"><p class="inst-lead">' + lead + '</p><p class="inst-sub">' + sub + '</p></div></div>';
  }
  var STEPS3 = '<ol class="inst-steps">' +
    '<li><b>상황판 주소 줄 오른쪽 끝</b>의 <b>⋮</b>(점 세 개)를 눌러요.<small>엣지는 <b>…</b> → <b>앱</b> → <b>이 사이트를 앱으로 설치</b></small></li>' +
    '<li><b>저장 및 공유 → 바로가기 만들기</b>를 눌러요.</li>' +
    '<li><b>창으로 열기</b>에 체크하고 <b>만들기</b>를 누르면 바탕화면에 학교 마크 아이콘이 생겨요.</li></ol>';

  var STEPS_AND = '<ol class="inst-steps">' +
    '<li><b>크롬</b>으로 상황판을 열어요.<small>삼성 인터넷은 <b>≡</b> → <b>현재 페이지 추가</b> → <b>홈 화면</b></small></li>' +
    '<li>오른쪽 위 <b>⋮</b> → <b>앱 설치</b>(없으면 <b>홈 화면에 추가</b>)를 눌러요.</li>' +
    '<li><b>설치</b>를 누르면 홈 화면에 <b>학교 마크 아이콘</b>이 생겨요.</li></ol>';
  var STEPS_IOS = '<ol class="inst-steps">' +
    '<li><b>사파리</b>로 상황판을 열어요.<small>다른 앱 안(카톡·쿨메신저)에서 연 화면은 안 될 수 있어요. 주소를 복사해서 사파리에 붙여 넣어요.</small></li>' +
    '<li>아래쪽 <b>공유(□↑)</b>를 눌러요.<small>아이패드는 주소 줄 옆 위쪽에 있어요.</small></li>' +
    '<li>아래로 밀어 <b>홈 화면에 추가</b> → <b>추가</b>를 누르면 홈 화면에 <b>학교 마크 아이콘</b>이 생겨요.</li></ol>';
  var PHONE_NOTE = '<p class="inst-note">앱으로 열면 <b>가로 화면</b>이 가장 커요. 소리는 <b>화면을 한 번 눌러야</b> 나와요(폰이 막아 둬요). 오래 켜 둘 때는 설정의 <b>화면 항상 켜기</b>를 켜요.</p>';
  function phoneOther() { // 폰: 파일 받기·QR 대신 주소 복사만
    return '<div class="inst-other open"><div class="inst-row">' +
      '<button type="button" class="inst-btn" data-inst-copy>주소 복사</button>' +
      '<a class="inst-btn ghost" href="' + esc(PAGE) + '" target="_blank" rel="noopener">안내 페이지</a><span class="inst-ok" aria-live="polite"></span></div></div>';
  }

  function bodyHtml() {
    if (standalone() || installed) {
      return hero('이미 설치됐어요 ✅', '지금 앱으로 열려 있어요. ' + ((isPhone() || isIos()) ? '홈 화면' : '바탕화면(또는 시작 메뉴)') + '의 <b>학교 마크 아이콘</b>을 누르면 이 상황판이 열려요.') +
        '<p class="inst-note">다른 컴퓨터에도 만들려면 그 컴퓨터에서 상황판을 열고 「앱 설치」를 눌러요.</p>';
    }
    if (isPhone() || isIos()) { // 휴대폰·아이패드: 홈 화면에 추가
      if (deferred) {
        return hero('홈 화면에 앱이 생겨요', '설치하면 <b>홈 화면</b>에 학교 마크 아이콘이 생기고, 누르면 인터넷 창 없이 <b>앱처럼</b> 열려요.') +
          '<button type="button" class="inst-go" data-inst-go>앱으로 설치</button>' + PHONE_NOTE + phoneOther();
      }
      return hero('홈 화면에 앱으로 만들어요', isIos() ? '아이폰·아이패드는 아래 <b>세 단계</b>로 홈 화면에 만들어요.' : '아래 <b>세 단계</b>로 홈 화면에 만들어요.') +
        (isIos() ? STEPS_IOS : STEPS_AND) + PHONE_NOTE + phoneOther();
    }
    if (deferred) {
      return hero('바탕화면에 아이콘이 생겨요', '설치하면 <b>바탕화면</b>과 <b>시작 메뉴</b>에 학교 마크 아이콘이 생기고, 누르면 인터넷 창 없이 <b>앱처럼</b> 열려요.') +
        '<button type="button" class="inst-go" data-inst-go>앱으로 설치</button>' +
        '<p class="inst-note">확인 창이 뜨면 <b>설치</b>를 눌러요. 「바탕화면 바로가기」 칸이 보이면 <b>체크</b>하세요.</p>' + other(false);
    }
    return hero('바탕화면에 아이콘으로 만들어요', isIos()
      ? '아이패드·아이폰은 아래쪽 <b>공유(□↑)</b> → <b>홈 화면에 추가</b>를 눌러요. 홈 화면에 학교 마크 아이콘이 생겨요.'
      : '이 컴퓨터는 설치 단추가 바로 안 떠요. 아래 <b>세 단계</b>로 만들거나, <b>바로가기 파일</b>을 받아 바탕화면에 두세요.') +
      (isIos() ? '' : STEPS3) + other(true);
  }
  function other(open) { // 파일 받기·안내 페이지·주소 복사·QR
    return '<div class="inst-other' + (open ? ' open' : '') + '"><div class="inst-row">' +
      '<a class="inst-btn" href="' + esc(FILE) + '" download="정문학교 상황판.url" data-inst-file>바로가기 파일 받기</a>' +
      '<a class="inst-btn ghost" href="' + esc(PAGE) + '" target="_blank" rel="noopener">안내 페이지</a>' +
      '<button type="button" class="inst-btn ghost" data-inst-copy>주소 복사</button><span class="inst-ok" aria-live="polite"></span></div>' +
      '<div class="inst-qrrow"><span class="inst-qr">' + qrSvg(PAGE) + '</span><p>다른 선생님께는 이 <b>안내 페이지</b>만 보내면 돼요.<br>받은 파일은 바탕화면에 끌어다 놓고 두 번 눌러요. <small>(윈도우가 “열겠습니까?” 하고 물으면 <b>열기</b>)</small></p></div></div>';
  }

  var box = null;
  function mount() {
    box = document.getElementById('modalBox'); if (!box || !box.classList.contains('inst-box')) return;
    var host = box.querySelector('.inst-body'); host.innerHTML = bodyHtml();
    var go = host.querySelector('[data-inst-go]');
    if (go) go.addEventListener('click', function () {
      log('btn', 'install_go');
      var d = deferred; if (!d) return;
      try { d.prompt(); d.userChoice.then(function (r) { deferred = null; if (r && r.outcome === 'accepted') done(); mount(); }, function () { mount(); }); } catch (e) { deferred = null; mount(); }
    });
    var f = host.querySelector('[data-inst-file]'); if (f) f.addEventListener('click', function () { log('btn', 'install_file'); });
    var cp = host.querySelector('[data-inst-copy]');
    if (cp) cp.addEventListener('click', function () {
      var ok = host.querySelector('.inst-ok'), say = function (t) { if (ok) ok.textContent = t; };
      var done = function () { say('복사했어요!'); };
      try { navigator.clipboard.writeText(PAGE).then(done, function () { fallbackCopy(done, say); }); } catch (e) { fallbackCopy(done, say); }
    });
  }
  function fallbackCopy(done, say) {
    try { var t = document.createElement('textarea'); t.value = PAGE; t.style.cssText = 'position:fixed;left:-999px'; document.body.appendChild(t); t.select(); var ok = document.execCommand('copy'); document.body.removeChild(t); ok ? done() : say('주소를 눌러 복사해 주세요'); } catch (e) { say('주소를 눌러 복사해 주세요'); }
  }
  function refresh() { if (box && document.getElementById('modal') && !document.getElementById('modal').hidden && B().modalName && B().modalName() === 'install') mount(); }

  function open() {
    if (!B().openModal) return;
    B().openModal(head() + '<div class="inst-body"></div>', { name: 'install', cls: 'inst-box', width: 1180, label: '앱으로 설치' });
    mount();
  }
  global.JMInstall = { open: open, canPrompt: function () { return !!deferred; } };
})(window);
