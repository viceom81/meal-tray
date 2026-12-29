/* 새 학교들의 「앱 설치」 창. 창고로 옮길 때 weather/js/app-install.js 자리에 들어가요(build.mjs 의 PATCH). 정문·배봉초의 지금 주소는 원래 것을 써요.
 * 상황판은 학교 집(house.html) 안의 창이라 설치는 집이 해요: 집이 jm-app 소식(주소·아이콘·설치할 수 있는지)을 주고, 여기서 「설치」를 누르면 jm-app-install 로 알려요. */
(function (global) {
  'use strict';
  var app = {}, copied = '';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var B = function () { return global.JMBoard || {}; }, UA = navigator.userAgent || '';
  var ios = /iPad|iPhone|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), phone = ios || /Android/i.test(UA);
  var log = function (t, d) { try { global.UsageLog && UsageLog.log(t, d); } catch (e) {} };
  function qr(text) {
    try {
      var q = global.qrcode(0, 'M'); q.addData(text); q.make(); var n = q.getModuleCount(), d = '';
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + 3) + ' ' + (r + 3) + 'h1v1h-1z';
      return '<svg viewBox="0 0 ' + (n + 6) + ' ' + (n + 6) + '" shape-rendering="crispEdges" role="img" aria-label="상황판 주소 QR 코드"><path d="M0 0h' + (n + 6) + 'v' + (n + 6) + 'H0z" fill="#FFF"/><path d="' + d + '" fill="#111"/></svg>';
    } catch (e) { return ''; }
  }
  var steps = function (a) { return '<ol class="inst-steps">' + a.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>'; };
  function body() {
    var name = esc(app.short || '우리 학교'), where = phone ? '홈 화면' : '바탕화면';
    var hero = function (lead, sub) { return '<div class="inst-hero"><span class="inst-ico" style="background:#FFF">' + (app.icon ? '<img src="' + esc(app.icon) + '" alt="" draggable="false" style="width:100%;height:100%;border-radius:34px">' : '') + '<i class="inst-plus" aria-hidden="true">＋</i></span><div class="inst-say"><p class="inst-lead">' + lead + '</p><p class="inst-sub">' + sub + '</p></div></div>'; };
    if (app.on) return hero('지금 앱으로 열려 있어요', where + '의 <b>' + name + '</b> 아이콘을 누르면 이 상황판이 열려요.') + more();
    if (app.done) return hero('설치했어요', where + '의 <b>' + name + '</b> 아이콘을 누르면 이 상황판이 열려요.') + more();
    if (app.can) return hero(where + '에 아이콘이 생겨요', '설치하면 <b>' + name + '</b> 아이콘이 생기고, 누르면 바로 우리 학교 상황판이 열려요.') + '<button type="button" class="inst-go" data-inst-go>앱으로 설치</button>' + more();
    return hero(where + '에 아이콘으로 만들어요', '아래 순서대로 누르면 <b>' + name + '</b> 아이콘이 생겨요.') + (ios
      ? steps(['<b>사파리</b>로 상황판을 열어요.<small>카톡에서 연 화면은 안 될 수 있어요. 주소를 복사해서 사파리에 붙여 넣어요.</small>', '<b>공유(□↑)</b>를 눌러요.', '<b>홈 화면에 추가</b> → <b>추가</b>를 눌러요.'])
      : phone ? steps(['<b>크롬</b>으로 상황판을 열어요.', '오른쪽 위 <b>⋮</b> → <b>홈 화면에 추가</b>를 눌러요.', '<b>설치</b>를 눌러요.'])
        : steps(['주소 줄 오른쪽 끝의 <b>⋮</b>(점 세 개)를 눌러요.<small>엣지는 <b>…</b> → <b>앱</b> → <b>이 사이트를 앱으로 설치</b></small>', '<b>전송, 저장, 공유</b> → <b>페이지를 앱으로 설치</b>를 눌러요.', '<b>설치</b>를 눌러요.<small>이 메뉴가 없으면 <b>별표(☆)</b>를 눌러 즐겨찾기에 넣어요.</small>'])) + more();
  }
  function more() { // 주소를 모르면(집이 옛 판이면) 단추를 보이지 않아요
    if (!app.link) return '';
    return '<div class="inst-other open"><div class="inst-row">' + '<button type="button" class="inst-btn ghost" data-inst-copy>주소 복사</button><span class="inst-ok" aria-live="polite">' + copied + '</span></div>' +
      (phone ? '' : '<div class="inst-qrrow"><span class="inst-qr" style="width:230px;height:230px">' + qr(app.link) + '</span><p>다른 기기에서는 이 QR이나 주소로 열어요. 우리 학교로 바로 맞춰져요.</p></div>') + '</div>';
  }
  function copy(text) {
    var say = function (t) { copied = t; mount(); };
    var old = function () { try { var t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;left:-999px'; document.body.appendChild(t); t.select(); var ok = document.execCommand('copy'); t.remove(); say(ok ? '복사했어요!' : '복사하지 못했어요'); } catch (e) { say('복사하지 못했어요'); } };
    try { navigator.clipboard.writeText(text).then(function () { say('복사했어요!'); }, old); } catch (e) { old(); }
  }
  function mount() {
    var host = document.querySelector('#modalBox.inst-box .inst-body'); if (!host) return; host.innerHTML = body();
    var on = function (k, f) { var b = host.querySelector('[data-inst-' + k + ']'); if (b) b.onclick = f; };
    on('go', function () { log('btn', 'install_go'); global.parent.postMessage({ type: 'jm-app-install' }, '*'); });
    on('copy', function () { copy(app.link); });
  }
  global.addEventListener('message', function (e) {
    if (global.parent === global || e.source !== global.parent || !e.data || e.data.type !== 'jm-app') return;
    if (e.data.done && !app.done) log('install', 'done');
    app = e.data; if (!/^https?:\/\//.test(app.link || '')) app.link = ''; if (!/^https?:\/\//.test(app.icon || '')) app.icon = ''; mount();
  });
  global.JMInstall = {
    open: function () {
      if (!B().openModal) return; copied = '';
      B().openModal('<div class="m-head"><span class="m-title">앱으로 설치</span><button type="button" class="m-x" data-close aria-label="닫기">' + (B().X || '×') + '</button></div><div class="inst-body"></div>', { name: 'install', cls: 'inst-box', width: 1180, label: '앱으로 설치' }); mount();
    }, canPrompt: function () { return !!app.can; }
  };
})(window);
