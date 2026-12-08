/*
 * install.js — 「앱으로 설치」 (홈 화면에 두면 앱처럼 한 번에 열려요)
 * · 설치 이벤트(beforeinstallprompt: 안드로이드 크롬·PC 크롬/엣지)가 있으면 한 번 눌러 설치
 * · 아이폰/아이패드 사파리는 이벤트가 없어서 「공유 → 홈 화면에 추가」 안내 팝업
 * · 카카오톡·쿨메신저 같은 안 브라우저는 「크롬/사파리로 열어 주세요」 안내
 * · 이미 설치해서 연 화면(standalone)에서는 단추를 숨겨요. 로그인·열쇠 저장 방식과는 상관없어요.
 * · 설치 이벤트는 페이지 맨 위(head)에서 받아 두었다가 단추를 누르는 순간 바로 설치 창을 띄워요(브라우저 허락 없이 몰래 설치는 못 해요).
 * · 결과(설치함/취소/이미 설치됨)는 단추 아래 글과 알림으로 보여줘요. 바깥으로 나가는 요청은 없어요.
 */
(function (g) {
  'use strict';
  var ev = null, onChange = null, dlg = null, lastFocus = null, status = '', related = false;
  var N = g.navigator || {}, UA = N.userAgent || '';

  function kind() {
    if (/KAKAOTALK|COOLMESSENGER|COOL ?MSG|NAVER\(inapp|; wv\)|FBAN|FBAV|Instagram|Line\//i.test(UA)) return 'inapp';
    var ios = /iPhone|iPad|iPod/.test(UA) || (N.platform === 'MacIntel' && N.maxTouchPoints > 1);
    if (ios) return /CriOS|FxiOS|EdgiOS|OPiOS/.test(UA) ? 'ios-other' : 'ios';
    return ev ? 'prompt' : 'manual';
  }
  function standalone() {
    try { if (g.matchMedia && g.matchMedia('(display-mode: standalone)').matches) return true; } catch (e) {}
    return N.standalone === true;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var SVG_IOS = '<svg viewBox="0 0 270 70" width="270" height="70" role="img" aria-label="사파리 아래 공유 단추, 그다음 홈 화면에 추가" focusable="false">' +
    '<rect x="2" y="12" width="64" height="46" rx="12" fill="#DDF0FB" stroke="#1F6FA5" stroke-width="3"/>' +
    '<path d="M34 46V22M34 22l-9 9M34 22l9 9M24 36h-4v14h28V36h-4" fill="none" stroke="#1F6FA5" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M78 35h24m-8-8l8 8-8 8" fill="none" stroke="#B85F10" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<rect x="112" y="12" width="156" height="46" rx="12" fill="#FFE1C2" stroke="#F08A24" stroke-width="3"/>' +
    '<rect x="122" y="22" width="26" height="26" rx="7" fill="#fff" stroke="#F08A24" stroke-width="3"/><path d="M135 28v14M128 35h14" stroke="#F08A24" stroke-width="3.5" stroke-linecap="round"/>' +
    '<text x="156" y="40" font-size="14" fill="#3A3330" font-family="sans-serif">홈 화면에 추가</text></svg>';
  var SVG_MENU = '<svg viewBox="0 0 270 70" width="270" height="70" role="img" aria-label="브라우저 오른쪽 위 점 세 개 메뉴, 그다음 홈 화면에 추가 또는 앱 설치" focusable="false">' +
    '<rect x="2" y="12" width="64" height="46" rx="12" fill="#DDF0FB" stroke="#1F6FA5" stroke-width="3"/>' +
    '<circle cx="34" cy="26" r="4" fill="#1F6FA5"/><circle cx="34" cy="35" r="4" fill="#1F6FA5"/><circle cx="34" cy="44" r="4" fill="#1F6FA5"/>' +
    '<path d="M78 35h24m-8-8l8 8-8 8" fill="none" stroke="#B85F10" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<rect x="112" y="12" width="156" height="46" rx="12" fill="#FFE1C2" stroke="#F08A24" stroke-width="3"/>' +
    '<text x="124" y="30" font-size="14" fill="#3A3330" font-family="sans-serif">홈 화면에 추가</text><text x="124" y="48" font-size="14" fill="#3A3330" font-family="sans-serif">또는 앱 설치</text></svg>';

  function guide(k) {
    if (k === 'inapp') return { t: '크롬·사파리로 열어 주세요', svg: '', steps: ['지금 보는 곳(카카오톡·쿨메신저 등)은 설치를 막아요.', '오른쪽 위 ⋮ 또는 공유 단추 → 「다른 브라우저로 열기」(안드로이드는 크롬, 아이폰은 사파리)를 눌러 주세요.', '열린 뒤 「앱으로 설치」를 다시 눌러요.'] };
    if (k === 'ios') return { t: '홈 화면에 추가해요', svg: SVG_IOS, steps: ['사파리 아래(아이패드는 위) 「공유」 단추를 눌러요.', '「홈 화면에 추가」를 눌러요.', '오른쪽 위 「추가」를 누르면 끝!'] };
    if (k === 'ios-other') return { t: '사파리로 열어 주세요', svg: SVG_IOS, steps: ['아이폰·아이패드는 사파리에서만 홈 화면에 추가할 수 있어요.', '이 주소를 사파리로 연 뒤 「공유 → 홈 화면에 추가」를 눌러요.'] };
    if (/Android/i.test(UA)) return { t: '메뉴에서 설치해요', svg: SVG_MENU, steps: ['크롬 오른쪽 위 ⋮ → 「앱 설치」(또는 「홈 화면에 추가」)를 눌러요.', '뜬 창에서 「설치」를 누르면 홈 화면에 「LAB 관리」가 생겨요.', '조금 기다려도 안 보이면 새로고침한 뒤 「앱으로 설치」를 다시 눌러 보세요.'] };
    return { t: '브라우저에서 설치해요', svg: SVG_MENU, steps: ['PC 크롬·엣지: 주소창 오른쪽 끝 설치 아이콘(모니터에 화살표) 또는 ⋮(엣지는 …) 메뉴 → 「앱 설치」/「LAB 관리 설치」를 눌러요.', '설치 창에서 「바탕화면 바로가기 만들기」를 켜고 「설치」를 누르면 바탕화면에 아이콘이 생겨요.', '이미 설치했다면 바탕화면이나 시작 메뉴의 「LAB 관리」를 열어요. 안 보이면 새로고침한 뒤 다시 눌러 보세요.'] };
  }
  function close() { if (!dlg) return; dlg.parentNode && dlg.parentNode.removeChild(dlg); dlg = null; document.removeEventListener('keydown', onKey); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  function onKey(e) { if (e.key === 'Escape') close(); }
  function open(k) {
    close(); lastFocus = document.activeElement;
    var G = guide(k);
    dlg = document.createElement('div');
    dlg.className = 'dlg inst-dlg'; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-labelledby', 'instTtl');
    dlg.innerHTML = '<div class="dlg-back" data-inst="close"></div><div class="dlg-box"><h3 id="instTtl">📲 ' + esc(G.t) + '</h3><p class="inst-lead">홈 화면에 두면 앱처럼 한 번에 열려요.</p>' +
      (G.svg ? '<div class="inst-svg">' + G.svg + '</div>' : '') + '<ol class="inst-steps">' + G.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' +
      '<div class="dlg-btns"><button type="button" class="btn main" data-inst="close">알겠어요</button></div></div>';
    dlg.addEventListener('click', function (e) { if (e.target.getAttribute && e.target.getAttribute('data-inst') === 'close') close(); });
    document.body.appendChild(dlg);
    document.addEventListener('keydown', onKey);
    var b = dlg.querySelector('button'); if (b) b.focus();
  }
  function click() {
    var k = kind();
    if (k === 'prompt' && ev) {
      var e = ev; ev = null;
      try { e.prompt(); } catch (x) { status = ''; open('manual'); changed(); return; }
      status = 'asking';
      Promise.resolve(e.userChoice).then(function (r) {
        if (status === 'installed') return;
        status = r && r.outcome === 'accepted' ? 'accepted' : 'dismissed'; changed();
      }, function () { status = ''; changed(); });
      changed();
    } else if (status === 'installed' || status === 'accepted') changed();
    else open(k);
  }
  function changed() { if (onChange) onChange(status); }
  /* 단추 아래 글: 지금 어떤 상태인지 + 설치 창에서 할 일 */
  function noteHtml() {
    if (standalone()) return '';
    var m, k = kind();
    if (status === 'installed' || status === 'accepted') m = '✅ 설치했어요. 바탕화면·시작 메뉴·홈 화면의 「LAB 관리」를 열어요.';
    else if (status === 'asking') m = '설치 창이 떴어요. 「설치」를 눌러 주세요.';
    else if (status === 'dismissed') m = '설치를 취소했어요. 다시 하려면 새로고침한 뒤 「앱으로 설치」를 눌러요.';
    else if (related) m = '✅ 이미 설치돼 있어요. 바탕화면·시작 메뉴·홈 화면의 「LAB 관리」를 열어요.';
    else if (k === 'prompt') m = '누르면 설치 창이 바로 떠요. 창에서 「바탕화면 바로가기 만들기」를 켜고 「설치」를 눌러요(Windows).';
    else if (k === 'manual') m = '자동 설치 창이 아직 없어요. 누르면 브라우저 메뉴에서 설치하는 방법을 보여줘요.';
    else m = '누르면 설치 방법을 보여줘요.';
    return '<p class="sub inst-note" role="status" aria-live="polite" data-inst-note="' + (status || k) + '">' + esc(m) + '</p>';
  }
  /* 크롬·엣지: 이미 설치했는지 이 기기에서만 물어봐요(manifest 의 related_applications 와 맞음) */
  try { if (N.getInstalledRelatedApps) N.getInstalledRelatedApps().then(function (a) { if (a && a.length) { related = true; changed(); } }, function () {}); } catch (e0) {}

  g.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ev = e; changed(); });
  g.addEventListener('appinstalled', function () { ev = null; status = 'installed'; changed(); });

  g.JMInstall = {
    /* 화면 위쪽 단추 글(설치해서 연 화면이면 빈 글) */
    btnHtml: function (cls) { return standalone() ? '' : '<button type="button" class="btn ' + (cls || '') + ' inst-btn" data-act="install" title="홈 화면에 두면 앱처럼 한 번에 열려요">📲 앱으로 설치</button>'; },
    click: click, noteHtml: noteHtml, status: function () { return status; }, kind: kind, standalone: standalone, close: close,
    onChange: function (fn) { onChange = fn; }
  };
})(window);
