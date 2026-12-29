/*
 * api.js — 「지구별 LAB 통합 관리」 로그인 보관·서버 부르기: window.JMHubApi
 * ------------------------------------------------------------------------------------------------
 * 서버: 기존 메시지함 Apps Script 웹 앱 하나(../weather/js/config.js 의 suggestBox.msgApiUrl). 허브 동작 hubList·hubGet·hubSet·hubSend + 기존 msg… 동작.
 * ※ PIN 은 어디에도 저장하지 않아요(코드·로그·저장소). 로그인할 때 한 번 서버에 보내고 입력칸을 비워요.
 *   서버가 준 로그인 열쇠(atk)만 기기에 둬요 — 「이 기기 기억(30일)」을 고르면 localStorage(만료 시각까지, 최대 30일), 아니면 이 탭(sessionStorage)만.
 *   로그아웃하면 두 곳 모두 지우고 서버에도 열쇠 폐기(msgLogout)를 보내요.
 * 열쇠·PIN 은 주소(URL)에 넣지 않고 본문(POST)에만 담아요. 서버 답은 이 앱이 저장하지 않아요(서비스 워커도 보관 안 함).
 * 시험: 주소 ?mock → 이 브라우저 안의 가짜 서버(js/mock.js, 진짜 자료 아님). ?mock=old → 「서버 업데이트 전」 흉내.
 */
(function (g) {
  'use strict';
  var P = 'jm-hub.';
  var Q = new URLSearchParams(location.search);
  var MOCK = Q.has('mock');
  var OK_URL = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
  var DAYS = 30, DAY = 86400000;
  var S = { atk: '', exp: 0, remember: true };

  function ls(k) { try { return localStorage.getItem(P + k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null || v === '') localStorage.removeItem(P + k); else localStorage.setItem(P + k, v); } catch (e) {} }
  function ss(k) { try { return sessionStorage.getItem(P + k); } catch (e) { return null; } }
  function ssSet(k, v) { try { if (v == null || v === '') sessionStorage.removeItem(P + k); else sessionStorage.setItem(P + k, v); } catch (e) {} }
  function keyOk(a) { return /^[A-Za-z0-9]{24,128}$/.test(a || ''); }
  /** 이 기기 표시(무작위, 틀린 PIN 횟수를 기기별로 세는 데만 서버가 써요) */
  function dev() {
    var d = ls('dev');
    if (!/^[a-z0-9]{20,40}$/.test(d || '')) { d = ''; var a = new Uint8Array(16); (g.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 256; }); for (var i = 0; i < a.length; i++) d += (a[i] % 36).toString(36); d = 'hub' + d; lsSet('dev', d); }
    return d;
  }
  function load() {
    var a = ss('atk'), e = +ss('exp') || 0, rem = false;
    if (!(keyOk(a) && e > Date.now())) { a = ls('atk'); e = +ls('exp') || 0; rem = true; }
    if (keyOk(a) && e > Date.now()) { S.atk = a; S.exp = e; S.remember = rem || ls('atk') === a; }
    else { clearKeys(); S.atk = ''; S.exp = 0; }
  }
  function clearKeys() { ssSet('atk', ''); ssSet('exp', ''); lsSet('atk', ''); lsSet('exp', ''); }
  function save() {
    clearKeys();
    ssSet('atk', S.atk); ssSet('exp', String(S.exp));
    if (S.remember) { lsSet('atk', S.atk); lsSet('exp', String(S.exp)); }
  }
  function emit(on) { try { g.dispatchEvent(new CustomEvent('jm-hub-auth', { detail: { on: on } })); } catch (e) {} }
  function drop() { S.atk = ''; S.exp = 0; clearKeys(); emit(false); }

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
    if (g.JMHubMock) return Promise.resolve();
    if (mockP) return mockP;
    mockP = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'js/mock.js?v=' + (g.HUB_V || ''); s.onload = ok; s.onerror = function () { mockP = null; no(perr('mock', '시험 서버를 못 불러왔어요.')); }; document.head.appendChild(s); });
    return mockP;
  }
  function raw(body) {
    var b = base();
    if (!b) return Promise.reject(perr('noapi', '서버 주소가 없어요.'));
    body.dev = dev();
    if (b === 'mock') return loadMock().then(function () { return JMHubMock.call(JSON.parse(JSON.stringify(body))); });
    return withTimeout(fetch(b, { method: 'POST', redirect: 'follow', cache: 'no-store', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }), 25000)
      .then(function (r) { if (!r.ok) throw perr('http', 'HTTP ' + r.status); return r.json(); });
  }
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
  /** 관리자 동작(열쇠 필요). 서버가 열쇠 기간을 늘려 주면 기기 쪽 만료도 늘려요(최대 30일). */
  function call(body) {
    if (!S.atk) return Promise.reject(perr('auth', '관리자 로그인이 필요해요.'));
    body.atk = S.atk;
    return api(body).then(function (j) {
      if (j && +j.expires > S.exp) { S.exp = Math.min(+j.expires, Date.now() + DAYS * DAY); save(); }
      return j;
    });
  }
  function login(pin, remember) {
    pin = String(pin == null ? '' : pin).trim();
    if (!pin) return Promise.reject(perr('empty', '비밀번호를 넣어 주세요.'));
    var body = { action: 'msgLogin', pin: pin, label: '통합 관리' };
    pin = '';
    return api(body).then(function (j) {
      body.pin = '';
      if (!keyOk(j.atk)) throw perr('server', '서버 답이 이상해요.');
      S.atk = j.atk; S.exp = Math.min(+j.expires || Infinity, Date.now() + DAYS * DAY); S.remember = !!remember; save();
      emit(true);
      return true;
    }, function (e) { body.pin = ''; throw e; });
  }
  function logout() {
    var a = S.atk; drop();
    if (a) return raw({ action: 'msgLogout', atk: a }).then(function () {}, function () {});
    return Promise.resolve();
  }
  /** 공개 읽기(열쇠 없음): 원격 값 확인(읽기 전용 모드에서 정문 원격 상태 보기) */
  function pub(body) { return api(body); }
  function friendly(e) {
    var c = e && e.code;
    if (c === 'noapi') return '서버 주소가 없어요(config.js 의 메시지함 서버).';
    if (c === 'locked') return '틀린 횟수가 많아 15분 동안 잠겼어요. 잠시 뒤에 해 주세요.';
    if (c === 'pin') return '비밀번호가 맞지 않아요.';
    if (c === 'nopin') return '서버에 비밀번호가 아직 없어요. 시트 메뉴에서 먼저 정해 주세요.';
    if (c === 'auth') return '로그인이 풀렸어요. 비밀번호를 다시 넣어 주세요.';
    if (c === 'action') return '서버가 아직 이 기능을 몰라요(Apps Script 새 버전 배포 필요).';
    if (c === 'busy' || c === 'rate') return (e && e.message) || '잠시 뒤에 다시 해 주세요.';
    if (c === 'timeout' || c === 'http' || (e && e.name === 'TypeError')) return '지금은 연결이 안 돼요. 인터넷을 확인해 주세요.';
    return (e && e.message) || '잘 안 됐어요.';
  }

  load();
  g.JMHubApi = {
    mock: MOCK, mockOld: MOCK && Q.get('mock') === 'old',
    loggedIn: function () { return !!S.atk; }, key: function () { return S.atk; }, expires: function () { return S.exp; }, remembered: function () { return S.remember; },
    available: function () { return !!base(); }, login: login, logout: logout, call: call, pub: pub, friendly: friendly, reload: load,
    prime: function () { return MOCK ? loadMock() : Promise.resolve(); }, mockPin: function () { return MOCK && g.JMHubMock ? g.JMHubMock.PIN : ''; }
  };
})(window);
