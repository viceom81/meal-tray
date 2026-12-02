/*
 * msgbox.js — 건의함 메시지(사용자 ↔ 관리자). suggest.js 의 건의함 창 안에 그려져요.
 * ------------------------------------------------------------
 * 사용자(교직원·학급): 이름(또는 반)을 한 번 정하면 이 기기의 무작위 열쇠(token)로 구분돼요(이름은 서버에서 열쇠와 짝지음).
 *   건의·메시지를 보내고, 관리자 답장은 「내 건의함」에만 쌓여요. 내 대화만 볼 수 있어요(열쇠가 있는 기기만).
 * 관리자: 건의함 창 아래쪽 작은 「관리자」 → 서버 PIN(시트 메뉴로 정한 비밀번호)으로 로그인 → 서버가 로그인 열쇠(atk, 30일)를 줘요.
 *   · 이 기기에는 PIN 을 저장하지 않아요(열쇠만 localStorage). 「로그아웃」하면 서버에서도 열쇠를 지워요. 키패드(7189 같은 화면 잠금)는 서버와 상관없어요.
 *   · 관리자 화면은 서버가 열쇠를 확인해 줄 때만 자료가 와요. 열쇠가 없으면 서버는 아무 글도 주지 않아요.
 * 서버: Apps Script 웹 앱(weather/notices-backend/Code.gs 의 msg… 동작). 주소 = config.js suggestBox.msgApiUrl(공개돼도 되는 주소).
 *   주소가 없으면(배포 전) 「새 건의함 준비 중」으로 보이고 패들렛 건의함은 그대로 써요.
 * 시험: 주소에 ?mockmsg → 서버 없이 이 브라우저 안의 시험 서버(js/msgbox-mock.js, 시험용 PIN 은 화면에 나와요).
 * 폴링: 관리자 60초 · 사용자 3분 · 화면이 다시 보일 때(20초 이상 지났을 때). 바뀐 곳만 고쳐 그려서 깜빡이지 않아요.
 * 소리: 새 글이 오면 기존 「버튼 소리」 설정을 따라 조용한 딩 한 번(JMBoard.chime).
 */
(function (global) {
  'use strict';
  var CFG = (global.WEATHER_CONFIG && WEATHER_CONFIG.suggestBox) || {};
  var MC = CFG.msg || {};
  var P = 'jm-weather.msg.';
  var Q = new URLSearchParams(location.search);
  var MOCK = Q.has('mockmsg');
  var OK_URL = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
  var ADMIN_POLL = (MC.adminPollSec || 60) * 1000, USER_POLL = (MC.userPollSec || 180) * 1000, FOCUS_GAP = 20000;
  var MAX_USER = 500, MAX_ADMIN = 1000;
  var S = {
    root: null, view: 'home', admin: false, atk: '', users: {}, msgs: [], rev: '', unread: 0, filter: 'unread', sel: null, compose: false,
    my: { msgs: [], rev: '', name: '', kind: 'staff', registered: false }, busy: false, offline: false, note: '', polling: 0, lastPoll: 0, pollT: 0,
    legacy: '', mounted: false, newFlash: 0, adminErr: ''
  };

  /* ───── 저장 ───── */
  function lsGet(k) { try { return localStorage.getItem(P + k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null || v === '') localStorage.removeItem(P + k); else localStorage.setItem(P + k, v); } catch (e) {} }
  function rnd(n) { var a = new Uint8Array(n), s = ''; (global.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.floor(Math.random() * 256); }); var cs = 'abcdefghijklmnopqrstuvwxyz0123456789'; for (var i = 0; i < n; i++) s += cs[a[i] % cs.length]; return s; }
  function token() { var t = lsGet('tok'); if (!/^[a-z0-9]{24,64}$/.test(t || '')) { t = rnd(32); lsSet('tok', t); } return t; }
  function loadAdmin() {
    var a = lsGet('atk'), exp = +lsGet('atkExp') || 0;
    if (a && exp > Date.now()) { S.atk = a; S.admin = true; } else { S.atk = ''; S.admin = false; if (a) { lsSet('atk', ''); lsSet('atkExp', ''); } }
  }
  function loadMy() { S.my.name = lsGet('name') || ''; S.my.kind = lsGet('kind') === 'class' ? 'class' : 'staff'; S.my.registered = !!S.my.name; }

  /* ───── 상황판 반(반 명패)을 건의함 반으로 자동 정하기 ─────
     반 명패가 쓰는 저장값(jm-weather.tt.class)을 읽어요. 반이 있고 이름·반을 손으로 정한 적이 없으면 「초6-1」로 자동 등록해요.
     반을 바꾸면 표시 반만 따라가요(token 은 그대로라 대화는 이어져요. 이름 변경은 반이 실제로 달라졌을 때만 서버에 한 번 보내요). */
  var PFX = { '초등': '초', '중학': '중', '고등': '고', '전공과': '전공' };
  function plateClass() {
    try {
      var c = JSON.parse(localStorage.getItem('jm-weather.tt.class') || 'null');
      if (c && PFX[c.course] && +c.grade > 0 && +c.classNo > 0) return PFX[c.course] + (+c.grade) + '-' + (+c.classNo);
    } catch (e) {}
    return '';
  }
  var autoBusy = false;
  function autoClass() {
    if (S.admin || autoBusy) return Promise.resolve();
    var lab = plateClass(); if (!lab) return Promise.resolve();
    if (S.my.registered && lsGet('auto') !== '1') return Promise.resolve();      // 손으로 정한 이름은 그대로
    if (S.my.registered && S.my.name === lab && S.my.kind === 'class' && lsGet('autoSynced') === lab) return Promise.resolve();
    S.my.name = lab; S.my.kind = 'class'; S.my.registered = true; lsSet('name', lab); lsSet('kind', 'class'); lsSet('auto', '1'); setBadge();
    if (S.root && S.view === 'home') render();
    if (!available()) return Promise.resolve();
    autoBusy = true;
    return api({ action: 'msgHello', token: token(), name: lab, kind: 'class' }).then(function () { lsSet('autoSynced', lab); S.my.rev = ''; }, function () {}).then(function () { autoBusy = false; if (S.root && S.view === 'home') updateHome(); });
  }

  /* ───── 보조 ───── */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nl(s) { return esc(s).replace(/\n/g, '<br>'); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function now() { return Date.now(); }
  function when(t) {
    if (!t) return '';
    var d = new Date(t), n = new Date(), diff = n - d;
    if (diff < 60000) return '방금';
    if (diff < 3600000) return Math.floor(diff / 60000) + '분 전';
    var hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (d.toDateString() === n.toDateString()) return '오늘 ' + hm;
    var y = new Date(n.getTime() - 86400000);
    if (d.toDateString() === y.toDateString()) return '어제 ' + hm;
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hm;
  }
  function full(t) { if (!t) return ''; var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function log(t, d) { try { global.UsageLog && UsageLog.log(t, d); } catch (e) {} }
  function chime() { try { global.JMBoard && JMBoard.chime && JMBoard.chime(); } catch (e) {} }
  function $(sel) { return S.root && S.root.querySelector(sel); }
  function withTimeout(p, ms) { return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(Object.assign(new Error('timeout'), { code: 'timeout' })); }, ms); })]); }

  /* ───── 서버 부르기 ───── */
  var mockP = null;
  function loadMock() {
    if (global.JMMsgMock) return Promise.resolve();
    if (mockP) return mockP;
    mockP = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'js/msgbox-mock.js' + (global.APP_V ? '?v=' + global.APP_V : ''); s.onload = ok; s.onerror = function () { no(new Error('mock')); }; document.head.appendChild(s); });
    return mockP;
  }
  function base() {
    if (MOCK) return 'mock';
    var u = String(CFG.msgApiUrl || '').trim();
    if (OK_URL.test(u)) return u;
    var n = global.Notices && Notices.apiUrl && Notices.apiUrl();
    return OK_URL.test(n || '') ? n : '';
  }
  function available() { return !!base(); }
  function call(body) {
    var b = base();
    if (!b) return Promise.reject(Object.assign(new Error('서버 없음'), { code: 'noapi' }));
    if (b === 'mock') return loadMock().then(function () { return JMMsgMock.call(body); });
    // text/plain 이라 사전 확인(preflight) 없이 가요. 열쇠는 주소가 아니라 본문에 담아요.
    return withTimeout(fetch(b, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }), 20000)
      .then(function (r) { if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { code: 'http' }); return r.json(); });
  }
  function fail(j) { var e = new Error((j && j.message) || '실패'); e.code = (j && j.error) || 'server'; return e; }
  function api(body) {
    return call(body).then(function (j) {
      S.offline = false;
      if (!j || j.ok !== true) {
        if (j && j.error === 'auth' && body.atk) { dropAdmin(); }
        throw fail(j);
      }
      return j;
    }, function (e) { if (e && (e.code === 'timeout' || e.code === 'http' || !e.code || e.name === 'TypeError')) S.offline = true; throw e; });
  }
  function friendly(e) {
    var c = e && e.code;
    if (c === 'noapi') return '건의함 서버가 아직 준비되지 않았어요.';
    if (S.offline || c === 'timeout' || c === 'http') return '지금은 연결이 안 돼요. 잠시 뒤에 다시 해 주세요.';
    return (e && e.message) || '잘 안 됐어요.';
  }

  /* ───── 배지·새 글 알림 ───── */
  function setBadge() {
    var n = 0, kind = '';
    if (S.admin) { n = S.unread; kind = 'admin'; }
    else if (S.my.registered) { n = newReplies().length; kind = 'user'; }
    try { global.SuggestBox && SuggestBox.setBadge && SuggestBox.setBadge(n, kind); } catch (e) {}
    appBadge(n);
  }
  /* 설치 앱(작업표시줄) 알림: Badging API 숫자 · 탭 제목 「(2) …」 · (관리자만, 선택) 조용한 알림 1건. 지원 안 되면 조용히 건너뛰어요.
     ※ 서비스워커·푸시가 없어서 앱(상황판)이 켜져 있는 동안 확인할 때만 동작해요(최소화·백그라운드는 가능, 완전히 닫으면 불가). */
  var TITLE0 = '', lastBadge = -1;
  function appBadge(n) {
    n = n > 0 ? n : 0;
    if (n === lastBadge) return; lastBadge = n;
    try {
      if (n > 0 && navigator.setAppBadge) navigator.setAppBadge(n).catch(function () {});
      else if (n === 0 && navigator.clearAppBadge) navigator.clearAppBadge().catch(function () {});
    } catch (e) {}
    try {
      if (!TITLE0) TITLE0 = document.title.replace(/^\(\d+\)\s*/, '');
      document.title = n > 0 ? '(' + n + ') ' + TITLE0 : TITLE0;
    } catch (e) {}
  }
  function notifyOn() { return lsGet('notify') !== '0'; }
  function notifySupported() { return typeof global.Notification === 'function'; }
  function notifyState() { return !notifySupported() ? 'none' : Notification.permission; }
  function osNotify(n) {
    if (!S.admin || !notifyOn() || notifyState() !== 'granted' || n < 1) return;
    if (!document.hidden && document.hasFocus()) return; // 보고 있을 때는 배지만
    try { new Notification('정문학교 상황판', { body: '새 메시지 ' + n + '개', tag: 'jm-msg', renotify: false, silent: true }); } catch (e) {}
  }
  function seenOut() { return +lsGet('seenOut') || 0; }
  function newReplies() { return S.my.msgs.filter(function (m) { return m.dir === 'out' && m.t > seenOut(); }); }
  function markMySeen() {
    var mx = 0; S.my.msgs.forEach(function (m) { if (m.dir === 'out' && m.t > mx) mx = m.t; });
    if (mx > seenOut()) { lsSet('seenOut', String(mx)); setBadge(); api({ action: 'msgRead', token: token() }).catch(function () {}); }
  }

  /* ───── 관리자 로그인·로그아웃 ───── */
  function dropAdmin() { S.admin = false; S.atk = ''; lsSet('atk', ''); lsSet('atkExp', ''); S.users = {}; S.msgs = []; S.rev = ''; S.unread = 0; S.sel = null; S.compose = false; if (S.view === 'admin') S.view = 'adminLogin'; setBadge(); }
  function adminLogin(pin) {
    return api({ action: 'msgLogin', pin: pin, label: '상황판' }).then(function (j) {
      lsSet('atk', j.atk); lsSet('atkExp', String(j.expires)); loadAdmin(); S.rev = ''; try { if (global.JMAdminMode) JMAdminMode.set(true, 'msg'); } catch (e) {} // 서버 로그인 성공 = 선생님 기기(표시용) return refreshAdmin(true);
    });
  }
  function adminLogout() {
    var atk = S.atk;
    dropAdmin(); S.view = 'home'; render();
    if (atk) call({ action: 'msgLogout', atk: atk }).catch(function () {});
  }

  /* ───── 가져오기 ───── */
  function applyAdmin(j) {
    if (j.same) { S.rev = j.rev || S.rev; return false; }
    var oldUnread = S.unread, firstLoad = !S.rev;
    S.users = j.users || {}; S.msgs = j.msgs || []; S.rev = j.rev; S.unread = j.unread || 0;
    if (!firstLoad && S.unread > oldUnread) { S.newFlash = now(); chime(); osNotify(S.unread); }
    return true;
  }
  function refreshAdmin(force) {
    if (!S.admin) return Promise.resolve();
    return api({ action: 'msgAdminPoll', atk: S.atk, rev: force ? '' : S.rev }).then(function (j) {
      if (j && +j.expires > Date.now()) lsSet('atkExp', String(j.expires)); // 서버가 열쇠 기간을 늘려 주면(쓸 때마다 30일) 따라가요 — 안 늘려 줘도 그대로 써요
      var ch = applyAdmin(j); setBadge(); if (ch) updateAdminView();
    });
  }
  function applyMine(j) {
    if (j.same) { S.my.rev = j.rev; return false; }
    var oldN = newReplies().length, first = !S.my.rev;
    S.my.rev = j.rev; S.my.msgs = j.msgs || [];
    if (j.registered === false && S.my.registered && !(j.msgs || []).length) { /* 서버가 모르는 기기(시트 초기화 등): 이름을 다시 등록해 줘요 */ api({ action: 'msgHello', token: token(), name: S.my.name, kind: S.my.kind }).catch(function () {}); }
    if (j.registered && j.name && j.name !== S.my.name) { S.my.name = j.name; lsSet('name', j.name); }
    if (!first && newReplies().length > oldN) chime();
    return true;
  }
  function refreshMine(force) {
    if (S.admin || !S.my.registered || !available()) return Promise.resolve();
    return api({ action: 'msgMine', token: token(), rev: force ? '' : S.my.rev }).then(function (j) {
      var ch = applyMine(j); setBadge();
      if (ch && S.view === 'thread') { updateThread(); markMySeen(); } else if (ch && S.view === 'home') updateHome();
    });
  }
  function poll(force) {
    var t = now();
    if (S.polling || (!force && t - S.lastPoll < 5000)) return;
    S.polling = 1; S.lastPoll = t;
    (S.admin ? refreshAdmin(false) : refreshMine(false)).catch(function () {}).then(function () { S.polling = 0; });
  }
  function schedule() {
    clearTimeout(S.pollT);
    if (!available() || (!S.admin && !S.my.registered)) { S.pollT = setTimeout(schedule, 30000); return; }
    S.pollT = setTimeout(function () { if (!document.hidden) poll(); schedule(); }, S.admin ? ADMIN_POLL : USER_POLL);
  }

  /* ───── 깜빡임 없는 목록 고치기(키별로 바뀐 칸만) ───── */
  function patch(box, items, tag) {
    if (!box) return;
    var cur = {}, kids = Array.prototype.slice.call(box.children);
    kids.forEach(function (c) { if (c.dataset && c.dataset.k) cur[c.dataset.k] = c; });
    items.forEach(function (it, i) {
      var el = cur[it.k];
      if (el) { delete cur[it.k]; if (el._h !== it.h) { el.innerHTML = it.h; el._h = it.h; } if (el.className !== it.c) el.className = it.c; }
      else { el = document.createElement(tag || 'div'); el.dataset.k = it.k; el.className = it.c; el.innerHTML = it.h; el._h = it.h; if (it.a) Object.keys(it.a).forEach(function (a) { el.setAttribute(a, it.a[a]); }); }
      var at = box.children[i]; if (at !== el) box.insertBefore(el, at || null);
    });
    Object.keys(cur).forEach(function (k) { cur[k].parentNode && cur[k].parentNode.removeChild(cur[k]); });
  }
  function setHtml(el, h) { if (el && el._h !== h) { el.innerHTML = h; el._h = h; } }

  /* ───── 화면: 공통 ───── */
  function mount(root, extra) {
    S.root = root; S.legacy = (extra && extra.legacy) || '';
    loadAdmin(); loadMy();
    if (S.admin) S.view = 'admin'; else S.view = S.my.registered ? 'home' : (available() ? 'home' : 'home');
    S.mounted = true;
    autoClass();
    root.onclick = onClick; root.onchange = onChange; root.oninput = onInput;
    render();
    poll(true); schedule();
  }
  function unmount() { S.mounted = false; if (S.root) { S.root.onclick = null; S.root.onchange = null; S.root.oninput = null; S.root.innerHTML = ''; } S.root = null; S.sel = null; S.compose = false; S.adminErr = ''; }
  function note(text, kind) { var n = $('#mbNote'); if (n) { n.textContent = text || ''; n.className = 'mb-note' + (kind ? ' ' + kind : ''); } }

  function render() {
    if (!S.root) return;
    S.root._h = null;
    var v = S.view, h = '';
    if (v === 'admin' && S.admin) h = adminShell();
    else if (v === 'adminLogin') h = loginHtml();
    else if (v === 'name') h = nameHtml();
    else if (v === 'thread') h = threadShell();
    else h = homeHtml();
    S.root.innerHTML = h;
    if (v === 'admin' && S.admin) updateAdminView();
    else if (v === 'thread') { updateThread(); markMySeen(); }
    else if (v === 'home') updateHome();
    var f = S.root.querySelector('[data-focus]'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
  }

  /* ───── 화면: 사용자 홈 ───── */
  function homeHtml() {
    var ready = available(), reg = S.my.registered;
    var h = '<div class="mb-home">';
    if (!ready) {
      h += '<div class="mb-soon"><b>📮 새 건의함은 곧 열려요</b><span>지금은 아래 「패들렛으로 쓰기」를 써 주세요.</span></div>';
    } else if (!reg) {
      h += '<div class="mb-hello"><p class="mb-big">선생님께 하고 싶은 말을<br>보내 보세요!</p><p class="mb-sub">먼저 <b>이름(또는 반)</b>을 한 번만 정하면 돼요. 답장도 여기로 와요.</p>' +
        '<button type="button" class="mb-btn main xl" data-act="toName">이름 정하기 ✏️</button></div>';
    } else {
      h += '<div class="mb-me"><span class="mb-who">' + (S.my.kind === 'class' ? esc(S.my.name) + ' <small>반으로 보내요</small>' : esc(S.my.name) + ' <small>선생님</small>') + '</span>' +
        '<button type="button" class="mb-btn ghost" data-act="toName">이름·반 바꾸기</button></div>' +
        '<div id="mbReplyBar"></div>' +
        '<label class="mb-lab" for="mbText">건의하거나 하고 싶은 말을 써 주세요</label>' +
        '<textarea id="mbText" class="mb-ta" rows="4" maxlength="' + MAX_USER + '" placeholder="여기에 써요 (' + MAX_USER + '자까지)" data-focus></textarea>' +
        '<div class="mb-row"><span id="mbCount" class="mb-count">0 / ' + MAX_USER + '</span><span id="mbNote" class="mb-note" role="status" aria-live="polite"></span>' +
        '<button type="button" id="mbSend" class="mb-btn main xl" data-act="send">보내기 ✉️</button></div>' +
        '<div class="mb-priv">내가 쓴 글과 답장은 <b>이 기기의 「내 건의함」</b>에서만 볼 수 있어요. 학생 칠판에서는 열기 전에 꼭 확인하세요.</div>';
    }
    h += '<div id="mbLegacy" class="mb-legacy">' + S.legacy + '</div>';
    h += '<div class="mb-foot">' + (ready ? '<button type="button" class="mb-link" data-act="toLogin">관리자</button>' : '') + '</div></div>';
    return h;
  }
  function updateHome() {
    var bar = $('#mbReplyBar'); if (!bar) return;
    var n = newReplies().length, tot = S.my.msgs.length;
    var h = tot || n ? '<button type="button" class="mb-btn open ' + (n ? 'has-new' : '') + '" data-act="toThread">📬 내 건의함 보기' + (n ? ' <i class="mb-pill">새 답장 ' + n + '</i>' : '') + '</button>' : '';
    setHtml(bar, h);
  }
  function nameHtml() {
    var kind = S.my.kind, nm = S.my.name || '';
    var cls = /^(초등|중학|고등|전공과) (\d)학년 (\d{1,2})반$/.exec(nm) || [];
    var lv = ['초등', '중학', '고등', '전공과'];
    function sel(id, vals, cur, suf) { return '<select id="' + id + '" class="mb-sel">' + vals.map(function (v) { return '<option value="' + v + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + v + suf + '</option>'; }).join('') + '</select>'; }
    var h = '<div class="mb-name"><p class="mb-big">누구라고 부를까요?</p>' +
      '<div class="mb-seg" role="radiogroup" aria-label="종류"><button type="button" class="mb-seg-b ' + (kind === 'staff' ? 'on' : '') + '" role="radio" aria-checked="' + (kind === 'staff') + '" data-act="kind" data-kind="staff">선생님(교직원)</button>' +
      '<button type="button" class="mb-seg-b ' + (kind === 'class' ? 'on' : '') + '" role="radio" aria-checked="' + (kind === 'class') + '" data-act="kind" data-kind="class">우리 반</button></div>';
    if (kind === 'class') {
      h += '<div class="mb-pick"><span>우리 반 고르기</span>' + sel('mbLv', lv, cls[1] || '초등', '') + sel('mbGr', [1, 2, 3, 4, 5, 6], cls[2] || 6, '학년') + sel('mbCl', [1, 2, 3, 4, 5, 6, 7, 8, 9], cls[3] || 1, '반') + '</div>' +
        '<p class="mb-sub">반 이름으로 보내요. 학생 이름은 쓰지 않아요.</p>';
    } else {
      h += '<label class="mb-lab" for="mbName">이름 (20자까지)</label><input id="mbName" class="mb-in" maxlength="20" value="' + esc(S.my.registered && kind === 'staff' ? nm : '') + '" placeholder="예: 김선생" autocomplete="off" data-focus>';
    }
    h += '<div class="mb-row"><span id="mbNote" class="mb-note" role="status" aria-live="polite"></span>' +
      '<button type="button" class="mb-btn ghost" data-act="toHome">취소</button><button type="button" class="mb-btn main xl" data-act="saveName">정했어요</button></div></div>';
    return h;
  }

  /* ───── 화면: 내 건의함(대화) ───── */
  function threadShell() {
    return '<div class="mb-thread-wrap"><div class="mb-me"><button type="button" class="mb-btn ghost" data-act="toHome">← 돌아가기</button><span class="mb-who">' + esc(S.my.name) + '의 건의함</span></div>' +
      '<div id="mbThread" class="mb-thread" aria-live="polite"></div>' +
      '<textarea id="mbText" class="mb-ta" rows="3" maxlength="' + MAX_USER + '" placeholder="또 하고 싶은 말이 있으면 써요" data-focus></textarea>' +
      '<div class="mb-row"><span id="mbCount" class="mb-count">0 / ' + MAX_USER + '</span><span id="mbNote" class="mb-note" role="status"></span><button type="button" id="mbSend" class="mb-btn main xl" data-act="send">보내기 ✉️</button></div></div>';
  }
  function bubble(m, mine, adminSide) {
    var cls = 'mb-b ' + (mine ? 'me' : 'them') + (m.bc ? ' bc' : '');
    var who = m.dir === 'out' ? (m.bc ? '📢 전체 공지' : '선생님') : '';
    var st = '';
    if (!adminSide && m.dir === 'in') st = m.ack ? '<em class="mb-ok">✅ 확인했어요 · ' + esc(when(m.ack)) + '</em>' : '<em class="mb-wait">보냈어요</em>';
    if (adminSide && m.dir === 'out' && !m.bc) st = m.uRead ? '<em class="mb-ok">읽음 · ' + esc(when(m.uRead)) + '</em>' : '<em class="mb-wait">안 읽음</em>';
    if (adminSide && m.dir === 'in') st = m.ack ? '<em class="mb-ok">확인 ' + esc(when(m.ack)) + '</em>' : '';
    return (who ? '<b class="mb-bw">' + who + '</b>' : '') + '<span class="mb-bt">' + nl(m.text) + '</span><small>' + esc(when(m.t)) + '</small>' + st;
  }
  function updateThread() {
    var box = $('#mbThread'); if (!box) return;
    var nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80, first = !box._init; box._init = 1;
    var items = S.my.msgs.map(function (m) { return { k: m.id, h: bubble(m, m.dir === 'in', false), c: 'mb-b ' + (m.dir === 'in' ? 'me' : 'them') + (m.bc ? ' bc' : '') }; });
    if (!items.length) { setHtml(box, '<p class="mb-empty">아직 글이 없어요.</p>'); box._empty = 1; return; }
    if (box._empty) { box.innerHTML = ''; box._h = null; box._empty = 0; }
    patch(box, items);
    if (first || nearBottom) box.scrollTop = box.scrollHeight;
  }

  /* ───── 화면: 관리자 로그인 ───── */
  function loginHtml() {
    var h = '<div class="mb-login"><p class="mb-big">관리자 로그인</p>' +
      '<p class="mb-sub">시트 메뉴 「정문소식 → 메시지 관리자 PIN 설정」으로 정한 비밀번호예요. 이 기기에는 저장하지 않고, 서버가 준 로그인 열쇠만 30일 동안 기억해요.' + (MOCK ? '<br><b>(시험용 서버 · PIN ' + esc(global.JMMsgMock ? JMMsgMock.PIN : '246810') + ')</b>' : '') + '</p>' +
      (available() ? '<input id="mbPin" class="mb-in pin" type="password" inputmode="numeric" autocomplete="off" spellcheck="false" maxlength="12" aria-label="관리자 PIN" data-focus>' +
        '<div class="mb-row"><span id="mbNote" class="mb-note" role="status" aria-live="polite">' + esc(S.adminErr) + '</span><button type="button" class="mb-btn ghost" data-act="toHome">취소</button><button type="button" id="mbLogin" class="mb-btn main xl" data-act="login">로그인</button></div>'
        : '<p class="mb-note err">건의함 서버가 아직 없어요(배포 전). DEPLOY.md 를 따라 주세요.</p><div class="mb-row"><button type="button" class="mb-btn ghost" data-act="toHome">돌아가기</button></div>') + '</div>';
    return h;
  }

  /* ───── 화면: 관리자 받은편지함 ───── */
  var FILTERS = [['unread', '안 읽음'], ['all', '전체'], ['sent', '보낸 글'], ['arch', '보관']];
  function adminShell() {
    return '<div class="mb-adm"><div class="mb-adm-top"><div class="mb-tabs" role="tablist" id="mbTabs"></div>' +
      '<button type="button" class="mb-btn main" data-act="compose">✏️ 새 메시지</button><span id="mbConn" class="mb-conn"></span>' +
      '<button type="button" id="mbNotif" class="mb-btn ghost" data-act="notify"></button><button type="button" class="mb-btn ghost" data-act="reload" aria-label="새로 고침">⟳</button><button type="button" class="mb-btn ghost" data-act="logout">로그아웃</button></div>' +
      '<div class="mb-cols"><div id="mbList" class="mb-list" role="list"></div><div id="mbDetail" class="mb-detail"></div></div></div>';
  }
  function userName(uid, m) { if (uid === '*') return '전체 공지'; var u = S.users[uid]; return u ? u.name : '(알 수 없음)'; }
  function visible(m) {
    var f = S.filter;
    if (f === 'arch') return !!m.arch;
    if (m.arch) return false;
    if (f === 'unread') return m.dir === 'in' && !m.aRead;
    if (f === 'sent') return m.dir === 'out';
    return true;
  }
  function counts() {
    var c = { unread: 0, all: 0, sent: 0, arch: 0 };
    S.msgs.forEach(function (m) { if (m.arch) c.arch++; else { c.all++; if (m.dir === 'in' && !m.aRead) c.unread++; if (m.dir === 'out') c.sent++; } });
    return c;
  }
  function updateAdminView() {
    if (S.view !== 'admin' || !S.root) return;
    var c = counts();
    setHtml($('#mbTabs'), FILTERS.map(function (f) { return '<button type="button" role="tab" class="mb-tab ' + (S.filter === f[0] ? 'on' : '') + '" aria-selected="' + (S.filter === f[0]) + '" data-act="filter" data-f="' + f[0] + '">' + f[1] + (c[f[0]] ? ' <i class="mb-cnt' + (f[0] === 'unread' ? ' hot' : '') + '">' + c[f[0]] + '</i>' : '') + '</button>'; }).join(''));
    var ns = notifyState();
    setHtml($('#mbNotif'), ns === 'none' ? '' : ns === 'denied' ? '🔕 알림 막힘(배지만)' : (notifyOn() && ns === 'granted' ? '🔔 알림 켬' : '🔕 알림 꺼짐'));
    setHtml($('#mbConn'), S.offline ? '연결 안 됨 · 마지막 자료를 보여 줘요' : '');
    var rows = S.msgs.filter(visible).sort(function (a, b) { return b.t - a.t; });
    var items = rows.map(function (m) {
      var unread = m.dir === 'in' && !m.aRead, name = m.dir === 'out' ? '→ ' + userName(m.uid) : userName(m.uid);
      var st = m.dir === 'in' ? (m.ack ? '<i class="mb-chip ok">확인</i>' : '') : (m.bc ? '<i class="mb-chip">공지</i>' : (m.uRead ? '<i class="mb-chip ok">읽음</i>' : '<i class="mb-chip">안 읽음</i>'));
      return { k: m.id, c: 'mb-row-i' + (unread ? ' unread' : '') + (S.sel && S.sel === m.id ? ' sel' : '') + (m.dir === 'out' ? ' out' : ''), a: { role: 'listitem', 'data-act': 'open', 'data-id': m.id, tabindex: '0' },
        h: (unread ? '<i class="mb-dot" aria-label="안 읽음"></i>' : '') + '<span class="mb-ri-n">' + esc(name) + '</span><span class="mb-ri-t">' + esc(when(m.t)) + '</span><span class="mb-ri-s">' + esc(m.text.replace(/\n/g, ' ').slice(0, 60)) + '</span>' + st };
    });
    var list = $('#mbList');
    if (!items.length) setHtml(list, '<p class="mb-empty">' + (S.filter === 'unread' ? '안 읽은 글이 없어요 👍' : '글이 없어요.') + '</p>'), list._empty = 1;
    else { if (list._empty) { list.innerHTML = ''; list._h = null; list._empty = 0; } patch(list, items); }
    updateDetail();
  }
  function msgById(id) { for (var i = 0; i < S.msgs.length; i++) if (S.msgs[i].id === id) return S.msgs[i]; return null; }
  function updateDetail() {
    var box = $('#mbDetail'); if (!box) return;
    if (S.compose) { if (box._mode !== 'compose') { box._mode = 'compose'; box._sel = null; box.innerHTML = composeHtml(); box._h = null; refreshComposeUsers(); var t = box.querySelector('textarea'); if (t) t.focus({ preventScroll: true }); } else refreshComposeUsers(); return; }
    var m = S.sel && msgById(S.sel);
    if (!m) { if (box._mode !== 'none') { box._mode = 'none'; box._sel = null; box.innerHTML = '<p class="mb-empty big">왼쪽에서 글을 눌러 열어 보세요.</p>'; box._h = null; } return; }
    if (box._mode !== 'msg' || box._sel !== m.id) {
      box._mode = 'msg'; box._sel = m.id;
      box.innerHTML = '<div id="mbDHead" class="mb-dhead"></div><div id="mbAdThread" class="mb-thread"></div>' +
        '<textarea id="mbReply" class="mb-ta" rows="3" maxlength="' + MAX_ADMIN + '" placeholder="답장을 써요"></textarea><div class="mb-row"><span id="mbNote" class="mb-note" role="status" aria-live="polite"></span><button type="button" class="mb-btn main xl" data-act="reply">답장 보내기 ✉️</button></div>';
      var th = box.querySelector('#mbAdThread'); th._init = 0; th.innerHTML = '';
    }
    var u = m.uid, who = userName(u);
    var isIn = m.dir === 'in';
    var btns = '';
    if (isIn) btns += '<button type="button" class="mb-btn ' + (m.ack ? 'done' : 'main') + '" data-act="ack" ' + (m.ack ? 'disabled' : '') + '>' + (m.ack ? '✅ 확인함 ' + esc(when(m.ack)) : '✅ 확인') + '</button>';
    if (isIn) btns += '<button type="button" class="mb-btn ghost" data-act="unread">안 읽음으로</button>';
    btns += m.arch ? '<button type="button" class="mb-btn ghost" data-act="unarch">보관 해제</button><button type="button" class="mb-btn danger" data-act="del">삭제</button>' : '<button type="button" class="mb-btn ghost" data-act="arch">📥 보관</button>';
    setHtml($('#mbDHead'), '<b class="mb-dwho">' + esc(who) + (S.users[u] ? ' <small>' + (S.users[u].kind === 'class' ? '우리 반' : '선생님') + '</small>' : '') + '</b><span class="mb-dwhen">' + esc(full(m.t)) + '</span><span class="mb-dbtns">' + btns + '</span>');
    var th = $('#mbAdThread');
    var near = th.scrollHeight - th.scrollTop - th.clientHeight < 80, first = !th._init; th._init = 1;
    var conv = S.msgs.filter(function (x) { return x.uid === u && !x.arch === !m.arch || x.id === m.id; }).sort(function (a, b) { return a.t - b.t; });
    patch(th, conv.map(function (x) { return { k: x.id, h: bubble(x, x.dir === 'out', true), c: 'mb-b ' + (x.dir === 'out' ? 'me' : 'them') + (x.bc ? ' bc' : '') + (x.id === m.id ? ' cur' : '') }; }));
    if (first || near) th.scrollTop = th.scrollHeight;
  }
  function composeHtml() {
    return '<div class="mb-dhead"><b class="mb-dwho">새 메시지 보내기</b><span class="mb-dbtns"><button type="button" class="mb-btn ghost" data-act="cancelCompose">닫기</button></span></div>' +
      '<label class="mb-lab" for="mbTo">받는 사람</label><select id="mbTo" class="mb-sel wide"></select>' +
      '<textarea id="mbReply" class="mb-ta" rows="5" maxlength="' + MAX_ADMIN + '" placeholder="보낼 말을 써요"></textarea>' +
      '<div class="mb-row"><span id="mbNote" class="mb-note" role="status" aria-live="polite"></span><button type="button" class="mb-btn main xl" data-act="sendNew">보내기 ✉️</button></div>';
  }
  function refreshComposeUsers() {
    var s = $('#mbTo'); if (!s) return;
    var uids = Object.keys(S.users).sort(function (a, b) { return S.users[a].name < S.users[b].name ? -1 : 1; });
    var cur = s.value, h = '<option value="*">📢 전체 공지(모든 사용자)</option>' + uids.map(function (u) { return '<option value="' + esc(u) + '">' + esc(S.users[u].name) + (S.users[u].kind === 'class' ? ' (반)' : '') + '</option>'; }).join('');
    if (s._h !== h) { s.innerHTML = h; s._h = h; if (cur && s.querySelector('option[value="' + cur.replace(/"/g, '') + '"]')) s.value = cur; }
  }

  /* ───── 동작 ───── */
  function busy(btn, on) { if (btn) btn.disabled = !!on; }
  function onInput(e) {
    var t = e.target;
    if (t.id === 'mbText') { var c = $('#mbCount'); if (c) c.textContent = t.value.length + ' / ' + MAX_USER; }
  }
  function onChange(e) { /* 이름 고르기 select 는 저장 때 읽어요 */ }
  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null; if (!el || !S.root.contains(el)) return;
    var a = el.getAttribute('data-act');
    var fn = ACT[a]; if (fn) fn(el, e);
  }
  function admOp(op, ids, after) {
    return api({ action: 'msgAdminAct', atk: S.atk, op: op, ids: ids }).then(function (j) { S.rev = ''; return refreshAdmin(true); }).then(after, function (e) { note(friendly(e), 'err'); });
  }
  function localPatch(id, f) { var m = msgById(id); if (m) { f(m); S.unread = S.msgs.filter(function (x) { return x.dir === 'in' && !x.aRead && !x.arch; }).length; setBadge(); updateAdminView(); } }
  var ACT = {
    toName: function () { S.view = 'name'; render(); },
    toHome: function () { S.view = S.admin ? 'admin' : 'home'; render(); if (!S.admin) poll(true); },
    toThread: function () { S.view = 'thread'; render(); },
    toLogin: function () { S.adminErr = ''; S.view = 'adminLogin'; render(); },
    kind: function (el) { S.my.kind = el.getAttribute('data-kind'); S.view = 'name'; render(); },
    saveName: function (el) {
      var name;
      if (S.my.kind === 'class') name = $('#mbLv').value + ' ' + $('#mbGr').value + '학년 ' + $('#mbCl').value + '반';
      else name = ($('#mbName').value || '').replace(/\s+/g, ' ').trim();
      if (!name) { note('이름을 써 주세요.', 'err'); return; }
      busy(el, true); note('저장하는 중…');
      api({ action: 'msgHello', token: token(), name: name, kind: S.my.kind }).then(function (j) {
        S.my.name = j.name; S.my.kind = j.kind; S.my.registered = true; lsSet('name', j.name); lsSet('kind', j.kind); lsSet('auto', ''); lsSet('autoSynced', ''); S.my.rev = '';
        S.view = 'home'; render(); poll(true); schedule(); setBadge();
      }, function (er) { busy(el, false); note(friendly(er), 'err'); });
    },
    send: function (el) {
      var ta = $('#mbText'), text = (ta.value || '').trim();
      if (!text) { note('글을 써 주세요.', 'err'); ta.focus(); return; }
      busy(el, true); note('보내는 중…');
      var sendIt = function () { return api({ action: 'msgSend', token: token(), text: text }); };
      sendIt().catch(function (er) { // 서버가 이 기기를 아직 모르면(자동 등록이 늦었거나 시트 초기화) 이름을 다시 등록하고 한 번 더
        if (er && er.code === 'nouser' && S.my.name) return api({ action: 'msgHello', token: token(), name: S.my.name, kind: S.my.kind }).then(sendIt);
        throw er;
      }).then(function () {
        ta.value = ''; var c = $('#mbCount'); if (c) c.textContent = '0 / ' + MAX_USER; busy(el, false);
        note('보냈어요! 선생님이 확인하면 여기에 표시돼요.', 'ok'); log('btn', 'suggest_msg_send');
        S.my.rev = ''; return refreshMine(true);
      }).catch(function (er) { busy(el, false); note(friendly(er), 'err'); });
    },
    login: function (el) {
      var pin = ($('#mbPin').value || '').trim();
      if (!pin) { note('비밀번호를 넣어 주세요.', 'err'); return; }
      busy(el, true); note('확인하는 중…');
      adminLogin(pin).then(function () { $('#mbPin') && ($('#mbPin').value = ''); S.view = 'admin'; render(); schedule(); }, function (er) { busy(el, false); var p = $('#mbPin'); if (p) { p.value = ''; p.focus(); } note(friendly(er), 'err'); });
    },
    notify: function () {
      if (notifyState() === 'denied' || !notifySupported()) return;
      if (notifyState() === 'granted') { lsSet('notify', notifyOn() ? '0' : '1'); updateAdminView(); return; }
      lsSet('notify', '1');
      try { var r = Notification.requestPermission(function () { updateAdminView(); }); if (r && r.then) r.then(function () { updateAdminView(); }); } catch (e) {}
    },
    logout: function () { adminLogout(); schedule(); },
    reload: function () { S.rev = ''; refreshAdmin(true).catch(function (e) { note(friendly(e), 'err'); }); },
    filter: function (el) { S.filter = el.getAttribute('data-f'); S.compose = false; updateAdminView(); },
    compose: function () { S.compose = true; S.sel = null; updateAdminView(); },
    cancelCompose: function () { S.compose = false; var b = $('#mbDetail'); if (b) b._mode = ''; updateAdminView(); },
    open: function (el) {
      var id = el.getAttribute('data-id'), m = msgById(id); if (!m) return;
      S.sel = id; S.compose = false;
      if (m.dir === 'in' && !m.aRead) { localPatch(id, function (x) { x.aRead = now(); }); api({ action: 'msgAdminAct', atk: S.atk, op: 'read', ids: [id] }).then(function (j) { S.rev = j.rev; }).catch(function () {}); }
      else updateAdminView();
    },
    ack: function () {
      var id = S.sel; if (!id) return;
      localPatch(id, function (x) { x.ack = now(); x.aRead = x.aRead || now(); });
      admOp('ack', [id]);
    },
    unread: function () { var id = S.sel; if (!id) return; localPatch(id, function (x) { x.aRead = 0; }); S.sel = null; admOp('unread', [id]); },
    arch: function () { var id = S.sel; if (!id) return; localPatch(id, function (x) { x.arch = 1; }); S.sel = null; admOp('archive', [id]); },
    unarch: function () { var id = S.sel; if (!id) return; localPatch(id, function (x) { x.arch = 0; }); S.sel = null; admOp('unarchive', [id]); },
    del: function () {
      var id = S.sel; if (!id) return;
      if (!global.confirm('이 글을 완전히 지울까요? (시트에서도 숨겨져요)')) return;
      S.msgs = S.msgs.filter(function (x) { return x.id !== id; }); S.sel = null; updateAdminView(); admOp('delete', [id]);
    },
    reply: function (el) {
      var m = msgById(S.sel), ta = $('#mbReply'), text = (ta.value || '').trim();
      if (!m) return; if (!text) { note('답장을 써 주세요.', 'err'); return; }
      busy(el, true); note('보내는 중…');
      api({ action: 'msgAdminSend', atk: S.atk, to: m.uid, text: text, re: m.dir === 'in' ? m.id : '' }).then(function () { ta.value = ''; busy(el, false); note('보냈어요.', 'ok'); S.rev = ''; return refreshAdmin(true); })
        .catch(function (er) { busy(el, false); note(friendly(er), 'err'); });
    },
    sendNew: function (el) {
      var to = $('#mbTo').value, ta = $('#mbReply'), text = (ta.value || '').trim();
      if (!text) { note('보낼 말을 써 주세요.', 'err'); return; }
      busy(el, true); note('보내는 중…');
      api({ action: 'msgAdminSend', atk: S.atk, to: to, text: text }).then(function (j) { ta.value = ''; busy(el, false); S.compose = false; var b = $('#mbDetail'); if (b) b._mode = ''; S.filter = 'sent'; S.sel = j.id; S.rev = ''; return refreshAdmin(true); })
        .catch(function (er) { busy(el, false); note(friendly(er), 'err'); });
    }
  };

  /* ───── 처음 ───── */
  function boot() {
    loadAdmin(); loadMy(); setBadge(); autoClass();
    global.addEventListener('jm-tt-class', function () { setTimeout(autoClass, 200); });
    // 화면이 다시 보이거나 창이 포커스를 받으면(20초 이상 지났을 때) 가볍게 확인
    function onFocus() { if (!document.hidden && now() - S.lastPoll > FOCUS_GAP && (S.admin || S.my.registered) && available()) poll(true); }
    document.addEventListener('visibilitychange', onFocus); global.addEventListener('focus', onFocus);
    if (available() && (S.admin || S.my.registered)) { setTimeout(function () { poll(true); }, 4000); schedule(); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  global.MsgBox = {
    mount: mount, unmount: unmount, available: available, isAdmin: function () { return S.admin; },
    badge: function () { return S.admin ? S.unread : newReplies().length; }, poll: function () { poll(true); },
    _state: S
  };
})(window);
