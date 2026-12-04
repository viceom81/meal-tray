/*
 * shim.js — 「정문 관리자」 앱의 로그인 보관·서버 부르기, 그리고 기존 승인 창(../js/gallery-admin.js)이 기대하는 이웃(JMAdminMode·MsgBox.note·JMBoard)의 얇은 대역.
 * ------------------------------------------------------------------------------------------------
 * ※ 관리자 PIN 은 어디에도 저장하지 않아요(코드·주석·로그·저장소 모두). PIN 은 로그인할 때 서버에 한 번 보내고 곧바로 입력칸을 비워요.
 *   서버가 돌려준 「로그인 열쇠(atk, 서버가 30일 뒤 만료)」만 기기에 둬요.
 *     · 기본: 이 탭의 sessionStorage 에만(앱을 완전히 닫으면 사라져요)
 *     · 「이 기기에서 기억」을 고른 때만: localStorage 에도(만료까지)
 *   잠금(로그아웃)하면 두 곳 모두 지우고 서버에도 「열쇠 폐기」를 보내요.
 * 서버는 기존 메시지함 웹 앱(config.js 의 suggestBox.msgApiUrl) 하나만 써요. 서버 코드는 바꾸지 않아요.
 * 시험: 주소 뒤에 ?mock → 서버 없이 이 브라우저 안의 시험 서버(../js/msgbox-mock.js · ../js/gallery-admin-mock.js)를 써요(시험용 자료).
 */
(function (g) {
  'use strict';
  var P = 'jm-admin-app.';
  var Q = new URLSearchParams(location.search);
  var MOCK = Q.has('mock');
  var OK_URL = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
  var S = { atk: '', exp: 0, remember: false };

  function ls(k) { try { return localStorage.getItem(P + k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null || v === '') localStorage.removeItem(P + k); else localStorage.setItem(P + k, v); } catch (e) {} }
  function ss(k) { try { return sessionStorage.getItem(P + k); } catch (e) { return null; } }
  function ssSet(k, v) { try { if (v == null || v === '') sessionStorage.removeItem(P + k); else sessionStorage.setItem(P + k, v); } catch (e) {} }
  function KEYOK(a) { return /^[A-Za-z0-9_-]{16,128}$/.test(a || ''); }

  function load() {
    var a = ss('atk'), e = +ss('exp') || 0;
    if (!(KEYOK(a) && e > Date.now())) { a = ls('atk'); e = +ls('exp') || 0; }
    if (KEYOK(a) && e > Date.now()) { S.atk = a; S.exp = e; S.remember = ls('atk') === a; }
    else { clearKeys(); S.atk = ''; S.exp = 0; S.remember = false; }
  }
  function clearKeys() { ssSet('atk', ''); ssSet('exp', ''); lsSet('atk', ''); lsSet('exp', ''); }
  function save() {
    clearKeys();
    ssSet('atk', S.atk); ssSet('exp', String(S.exp)); // 이 탭 안에서는 항상 sessionStorage 에
    if (S.remember) { lsSet('atk', S.atk); lsSet('exp', String(S.exp)); } // 「이 기기에서 기억」을 고른 때만 localStorage 에도
  }
  function drop() { S.atk = ''; S.exp = 0; clearKeys(); try { g.dispatchEvent(new CustomEvent('jm-admin-auth', { detail: { on: false } })); } catch (e) {} }

  /* ───── 서버 ───── */
  function base() {
    if (MOCK) return 'mock';
    var c = g.WEATHER_CONFIG && WEATHER_CONFIG.suggestBox && String(WEATHER_CONFIG.suggestBox.msgApiUrl || '').trim();
    return OK_URL.test(c || '') ? c : '';
  }
  function perr(code, message) { var e = new Error(message); e.code = code; return e; }
  function withTimeout(p, ms) { return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(perr('timeout', '서버가 늦게 답해요.')); }, ms); })]); }
  var mockP = null;
  function loadMock() {
    if (g.JMMsgMock) return Promise.resolve();
    if (mockP) return mockP;
    mockP = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = '../js/msgbox-mock.js'; s.onload = ok; s.onerror = function () { mockP = null; no(new Error('mock')); }; document.head.appendChild(s); });
    return mockP;
  }
  function raw(body) {
    var b = base();
    if (!b) return Promise.reject(perr('noapi', '메시지함 서버 주소가 없어요.'));
    if (b === 'mock') return loadMock().then(function () { return JMMsgMock.call(body); });
    // text/plain 이라 사전 확인(preflight) 없이 가요. 열쇠·PIN 은 주소가 아니라 본문에만 담아요.
    return withTimeout(fetch(b, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }), 20000)
      .then(function (r) { if (!r.ok) throw perr('http', 'HTTP ' + r.status); return r.json(); });
  }
  /** 서버 부르기: ok:true 가 아니면 오류로 던져요(오류 글에 보낸 내용은 넣지 않아요). 열쇠가 거절되면 열쇠를 지우고 'jm-admin-auth' 알림을 보내요. */
  function api(body) {
    return raw(body).then(function (j) {
      if (!j || j.ok !== true) {
        var e = perr((j && j.error) || 'server', (j && j.message) || '실패했어요.');
        if (e.code === 'auth' && body && body.atk) drop();
        throw e;
      }
      return j;
    });
  }
  function adminApi(body) {
    if (!S.atk) return Promise.reject(perr('auth', '관리자 로그인이 필요해요.'));
    body.atk = S.atk;
    return api(body).then(function (j) {
      if (j && +j.expires > S.exp) { S.exp = +j.expires; save(); }
      return j;
    });
  }
  function login(pin, remember) {
    pin = String(pin == null ? '' : pin).trim();
    if (!pin) return Promise.reject(perr('empty', '비밀번호를 넣어 주세요.'));
    var body = { action: 'msgLogin', pin: pin, label: '관리자 앱' };
    pin = '';
    return api(body).then(function (j) {
      body.pin = '';
      if (!KEYOK(j.atk)) throw perr('server', '서버 답이 이상해요.');
      S.atk = j.atk; S.exp = +j.expires || (Date.now() + 29 * 86400000); S.remember = !!remember; save();
      try { g.dispatchEvent(new CustomEvent('jm-admin-auth', { detail: { on: true } })); } catch (e) {}
      return true;
    }, function (e) { body.pin = ''; throw e; });
  }
  function logout() {
    var a = S.atk; drop();
    if (a) return raw({ action: 'msgLogout', atk: a }).then(function () {}, function () {});
    return Promise.resolve();
  }
  function friendly(e) {
    var c = e && e.code;
    if (c === 'noapi') return '메시지함 서버가 아직 준비되지 않았어요.';
    if (c === 'locked') return '틀린 횟수가 많아 15분 동안 잠겼어요. 잠시 뒤에 해 주세요.';
    if (c === 'pin') return '비밀번호가 맞지 않아요.';
    if (c === 'nopin') return '서버에 비밀번호가 아직 없어요. 시트 메뉴에서 먼저 정해 주세요.';
    if (c === 'auth') return '로그인이 풀렸어요. 비밀번호를 다시 넣어 주세요.';
    if (c === 'timeout' || c === 'http' || (e && e.name === 'TypeError')) return '지금은 연결이 안 돼요. 인터넷을 확인해 주세요.';
    return (e && e.message) || '잘 안 됐어요.';
  }

  load();
  g.JMAdminAuth = {
    mock: MOCK, loggedIn: function () { return !!S.atk; }, key: function () { return S.atk; }, remembered: function () { return S.remember; }, expires: function () { return S.exp; },
    login: login, logout: logout, api: adminApi, friendly: friendly, available: function () { return !!base(); }, reload: load,
    prime: function () { return MOCK ? loadMock() : Promise.resolve(); }, mockPin: function () { return MOCK && g.JMMsgMock ? g.JMMsgMock.PIN : ''; }
  };

  /* ───── 기존 승인 창(gallery-admin.js)이 기대하는 것들의 대역 ───── */
  g.JMAdminMode = { on: function () { return !!S.atk; }, set: function () { return !!S.atk; }, off: function () {}, name: function () { return ''; } };
  g.MsgBox = { note: { adminKey: function () { return S.atk; }, login: function (pin) { return login(pin, S.remember); }, friendly: friendly } };
  g.JMBoard = { bubbleImg: function () { return '../img/mascot/mascot_idle.png'; } };
})(window);
