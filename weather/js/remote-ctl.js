/*
 * remote-ctl.js — 폰 「정문 관리자」 앱에서 전자칠판을 원격으로 조절해요(1단계) · 서울정문학교 상황판
 * ------------------------------------------------------------------------------------------------
 * 서버: Apps Script 웹 앱(weather/notices-backend/Code.gs 「상황판 원격 제어」 절) 동작 ctlGet(공개, 열쇠 없음, 비밀 없는 값만).
 *   주소 = config.js control.apiUrl, 비어 있으면 suggestBox.msgApiUrl(메시지함 웹 앱).
 * 읽기 주기(2026-12-07~): js/poll-plan.js(JMPollPlan)가 정해요 — 평일 수업 시간대 10분마다 + 종 시각(하루 약 14번) + 열 때·화면을 만질 때(바로 한 번 + 10분 동안 3분)·다시 보일 때,
 *   밤·주말·방학 60분, 숨어 있으면 멈춤. config pollPlan.mode 'legacy' 이거나 poll-plan.js 가 없으면 아래 예전 주기 그대로예요.
 * 예전 주기: 오늘 시정표의 수업 시간(첫 교시 20분 전 ~ 마지막 교시 30분 뒤, 쉬는 날 제외)에는 60초, 그 밖에는 5분마다.
 *   기기마다 매번 0~20초를 더해 흩어 불러요(여러 칠판이 한꺼번에 부르지 않게). 화면이 숨어 있으면 부르지 않아요. 둘러보기(?tour)에서는 쓰지 않아요.
 *   보낼 때 마지막 rev 를 함께 보내서, 바뀐 게 없으면 서버는 {same:true}만 돌려줘요.
 * 실패해도 화면은 그대로: 마지막으로 받은 정상 값(localStorage 'jm-weather.ctl.last')을 계속 써요. 받은 값은 여기서 허용 목록·범위로 다시 검사해요.
 * 적용 순서: config.js 기본값 < 이 기기 설정 < 서버 설정. 서버 값이 null 이면 「기기 설정 따르기」(그 항목은 이 기기 설정 그대로).
 *   소리(app.js 설정 메뉴 · 공부 준비 · 할 일 · 행사 방송): JMCtl.sound(기기 설정) → master·voice·volume 을 서버 값으로 덮어써요.
 *   쉬는 시간 창(recess · song · studyready · breaktodo · lunch): JMCtl.on(키, 기기 값). 서버가 정한 항목은 기기 설정 화면에 「관리자가 정함」으로 보여요(JMCtl.mark).
 *   값이 바뀌면 'jm-ctl-change' 신호를 보내요(각 창이 다시 그려요).
 * 새로고침 신호: reloadNonce 가 바뀌면 app.js 의 JMBoard.ctlReload('soft') — 새 판 받기(vcBusy)와 같은 규칙으로 열린 창이 닫힌 뒤 새로고침.
 *   hardReload 가 바뀌면 JMBoard.ctlReload('hard') — 화면 파일을 캐시 없이 다시 받아 둔 뒤 다시 열기.
 *   이 화면이 켜진 뒤 처음 받은 값으로는 새로고침하지 않아요(무한 새로고침 막기). 한 번 처리한 값은 'jm-weather.ctl.done' 에 적어 두어 같은 값으로 두 번 새로고침하지 않아요.
 * 시험: ?mockctl → 서버 대신 이 브라우저 안의 시험 서버(js/msgbox-mock.js, 폰 앱 ?mock 과 같은 저장소). ?mockctl=fast → 1.5초마다 읽기(흩어짐 없음).
 *   JMCtl.state() · JMCtl.pollNow() · JMCtl.why() 로 상태를 볼 수 있어요.
 */
(function (global) {
  'use strict';
  var W = global.WEATHER_CONFIG || {}, C = W.control || {};
  var Q = new URLSearchParams(location.search);
  var MOCK = Q.has('mockctl'), FAST = Q.get('mockctl') === 'fast';
  var OK_URL = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
  var LS_LAST = 'jm-weather.ctl.last', LS_DONE = 'jm-weather.ctl.done';
  var BREAK = ['recess', 'song', 'studyready', 'breaktodo', 'lunch'];
  var NONCE_MAX = 9007199254740991;
  var S = { rev: null, at: 0, c: empty(), got: false, base: false, lastOk: 0, lastTry: 0, fails: 0, err: '', t: 0, busy: false, polls: 0 };

  function empty() { return { reloadNonce: null, hardReload: null, sound: { master: null, voice: null, volume: null }, breakWins: { recess: null, song: null, studyready: null, breaktodo: null, lunch: null } }; }
  function isNonce(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v >= 1 && v <= NONCE_MAX; }
  function isVol(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v >= 0 && v <= 100; }
  /** 서버가 준 값을 허용 모양으로만(틀린 칸은 null = 기기 설정 따르기). */
  function clean(c) {
    var o = empty(); c = c && typeof c === 'object' ? c : {};
    if (isNonce(c.reloadNonce)) o.reloadNonce = c.reloadNonce;
    if (isNonce(c.hardReload)) o.hardReload = c.hardReload;
    var s = c.sound && typeof c.sound === 'object' ? c.sound : {};
    if (typeof s.master === 'boolean') o.sound.master = s.master;
    if (typeof s.voice === 'boolean') o.sound.voice = s.voice;
    if (isVol(s.volume)) o.sound.volume = s.volume;
    var w = c.breakWins && typeof c.breakWins === 'object' ? c.breakWins : {};
    BREAK.forEach(function (k) { if (typeof w[k] === 'boolean') o.breakWins[k] = w[k]; });
    return o;
  }
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function tour() { try { return !!(global.JMTour && JMTour.on); } catch (e) { return false; } }
  function enabled() { return C.enabled !== false && !tour(); }
  // 여러 학교(docs/multischool-api.md 4-1): 정문이 아닌 학교는 원격 제어를 꺼 둬도 ctlGet 에 school 을 붙여 「학교 설정」만 받아요 → JMSchool.applyRemote
  var SCH = (global.JMSchool && !JMSchool.isDefault) ? JMSchool.id : '';
  function pollOn() { return (enabled() || !!SCH) && !tour(); }
  // 허브 「최근 확인 기기 수」용 무작위 표시(이 기기에만, 학교 앞말 저장소). 이름·반과 상관없어요
  function devTag() { try { var k = 'jm-weather.ctl.dev', v = localStorage.getItem(k); if (!/^[a-z0-9]{12}$/.test(v || '')) { v = Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-6); v = (v + '000000000000').slice(0, 12).replace(/[^a-z0-9]/g, '0'); localStorage.setItem(k, v); } return v; } catch (e) { return ''; } }

  /* ───── 마지막 정상 값(켜자마자 적용) ───── */
  (function boot() {
    var j = lsGet(LS_LAST);
    if (j && typeof j === 'object' && j.c) { S.c = clean(j.c); S.rev = j.rev == null ? null : j.rev; S.at = +j.at || 0; }
  })();
  function settingsSig(c) { return JSON.stringify([c.sound, c.breakWins]); }

  /* ───── 겹쳐 쓰기 ───── */
  function on(key, dev) { var v = S.c.breakWins[key]; return typeof v === 'boolean' && enabled() ? v : dev; }
  function val(path) {
    if (!enabled()) return null;
    var p = String(path).split('.'), o = S.c; for (var i = 0; i < p.length; i++) { if (o == null) return null; o = o[p[i]]; }
    return o === undefined ? null : o;
  }
  function fixed(path) { return val(path) !== null; }
  /** 소리 설정 겹쳐 쓰기: 기기 설정(soundPrefs 모양, volume 0~1)을 받아 서버가 정한 master·voice·volume 만 바꾼 새 묶음을 돌려줘요. */
  function sound(p) {
    var o = {}, k; p = p || {};
    for (k in p) if (Object.prototype.hasOwnProperty.call(p, k)) o[k] = p[k];
    if (!enabled()) return o;
    var s = S.c.sound;
    if (typeof s.master === 'boolean') o.master = s.master;
    if (typeof s.voice === 'boolean') o.voice = s.voice;
    if (isVol(s.volume)) o.volume = s.volume / 100;
    return o;
  }
  /** 기기 설정 화면의 켜기/끄기 칸에 「관리자가 정함」 표시. input: 체크박스(또는 role=switch 단추), textEl: 「켜짐/꺼짐」 글(없어도 돼요). */
  function mark(input, key, textEl) {
    if (!input) return false;
    var v = on(key, null), fx = typeof v === 'boolean';
    var host = input.closest ? (input.closest('label') || input.parentNode) : input.parentNode;
    var b = host && host.querySelector ? host.querySelector('.ctl-fixed') : null;
    input.disabled = fx;
    if (fx) {
      if ('checked' in input && input.type === 'checkbox') input.checked = v;
      else { input.classList.toggle('on', v); input.setAttribute('aria-checked', v ? 'true' : 'false'); }
      if (textEl) textEl.textContent = v ? '켜짐' : '꺼짐';
      if (!b && host) { b = document.createElement('i'); b.className = 'ctl-fixed'; host.appendChild(b); }
      if (b) b.textContent = '🔒 관리자가 정함';
      input.title = '폰 관리자 앱에서 정했어요(관리자 앱에서 「기기 설정 따르기」로 바꾸면 여기서 고칠 수 있어요)';
    } else {
      if (b) b.remove();
      input.removeAttribute('title');
    }
    return fx;
  }

  /* ───── 서버 ───── */
  function base() {
    if (MOCK) return 'mock';
    var u = String(C.apiUrl || '').trim() || String((W.suggestBox && W.suggestBox.msgApiUrl) || '').trim();
    return OK_URL.test(u) ? u : '';
  }
  var mockP = null;
  function loadMock() {
    if (global.JMMsgMock) return Promise.resolve();
    if (mockP) return mockP;
    mockP = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'js/msgbox-mock.js'; s.onload = ok; s.onerror = function () { mockP = null; no(new Error('mock')); }; document.head.appendChild(s); });
    return mockP;
  }
  function call(body) {
    var b = base();
    if (!b) return Promise.reject(new Error('noapi'));
    if (b === 'mock') return loadMock().then(function () { return JMMsgMock.call(body); });
    var to = new Promise(function (_, no) { setTimeout(function () { no(new Error('timeout')); }, 15000); });
    return Promise.race([fetch(b, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }), to]);
  }

  /* ───── 읽기 주기 ───── */
  function nowD() { try { return global.JMBoard && JMBoard.now ? JMBoard.now() : new Date(); } catch (e) { return new Date(); } }
  function schoolHours() {
    try {
      if (!global.Bell) return false;
      var d = nowD(), course = global.Notices && Notices.view ? Notices.view().course : ((W.notices && W.notices.course) || '초등');
      if (global.JMBoard && JMBoard.offDay && JMBoard.offDay(d)) return false;
      var T = Bell.table(course); if (!T.length) return false;
      var m = d.getHours() * 60 + d.getMinutes();
      return m >= T[0].from - 20 && m < T[T.length - 1].to + 30;
    } catch (e) { return false; }
  }
  function every() { if (FAST) return 1500; return schoolHours() ? 60000 : 300000; }
  function PP() { return !FAST && global.JMPollPlan && JMPollPlan.cfg().mode !== 'legacy' ? JMPollPlan : null; }
  function jitter() { return FAST || PP() ? 0 : Math.floor(Math.random() * 20000); } // 시각표는 종 시각 뒤 0~60초로 따로 흩어요
  /** 다음 읽기까지(ms), null = 기다리기(숨어 있음 · 밤에 「열 때·만질 때만」) */
  function nextMs() {
    var own = every() * (S.fails ? Math.min(4, 1 + S.fails) : 1);
    if (FAST || !global.JMPollPlan) return own + jitter();
    var n = JMPollPlan.next('remote', own, { fails: S.fails });
    return n == null ? null : n + jitter();
  }
  function schedule(ms) {
    clearTimeout(S.t);
    if (!pollOn() || !base()) return;
    S.t = setTimeout(tick, Math.max(500, ms)); S.nextAt = Date.now() + Math.max(500, ms);
  }
  function tick() {
    if (document.hidden) { var h = PP() ? JMPollPlan.next('remote', every()) : every(); if (h != null) schedule(h); return; } // 숨어 있으면 다시 보일 때(visibilitychange · onWake)
    poll().then(function () { var n = nextMs(); if (n == null) { clearTimeout(S.t); S.t = 0; } else schedule(n); });
  }
  function poll() {
    if (S.busy || !pollOn()) return Promise.resolve();
    S.busy = true; S.lastTry = Date.now(); S.polls++;
    var body = { action: 'ctlGet' }; if (S.got && S.rev != null) body.rev = S.rev; // 처음 한 번은 rev 없이(서버의 지금 값으로 기준을 잡아요)
    if (SCH) { body.school = SCH; if (S.srev != null) body.srev = S.srev; body.dev = devTag(); }
    return call(body).then(function (j) {
      S.busy = false;
      if (!j || j.ok !== true) throw new Error((j && j.error) || 'server');
      S.fails = 0; S.err = ''; S.lastOk = Date.now();
      if (SCH && j.school && typeof j.school === 'object') { try { JMSchool.applyRemote(j.school); } catch (e) {} if (j.school.rev != null) S.srev = j.school.rev; S.schoolOk = true; }
      if (!enabled()) return; // 원격 제어를 끈 학교: 학교 설정만
      if (SCH && !S.schoolOk) return; // 학교를 모르는 옛 서버의 원격 값(정문 것)은 다른 학교에 쓰지 않아요 — 서버가 school 을 돌려준 뒤부터
      if (j.same) { if (!S.base) take(S.c, S.rev, S.at); return; }
      if (j.rev == null || !j.c) throw new Error('shape');
      take(clean(j.c), j.rev, +j.at || 0);
    }).catch(function (e) { S.busy = false; S.fails = Math.min(S.fails + 1, 6); S.err = String((e && e.message) || e).slice(0, 60); }); // 실패: 화면·값은 그대로(마지막 정상 값)
  }
  function take(c, rev, at) {
    var first = !S.base, prevSig = settingsSig(S.c);
    S.c = c; S.rev = rev; S.at = at; S.got = true;
    lsSet(LS_LAST, { rev: rev, at: at, c: c, t: Date.now() });
    var done = lsGet(LS_DONE) || {};
    if (first) { // 켜진 뒤 처음 받은 신호는 「이미 처리함」으로 적어 두고 새로고침하지 않아요
      S.base = true; lsSet(LS_DONE, { n: c.reloadNonce, h: c.hardReload, t: Date.now() });
    }
    if (settingsSig(c) !== prevSig) { emit(); if (!first) flash(); }
    if (first) return;
    if (c.hardReload !== null && c.hardReload !== done.h) { lsSet(LS_DONE, { n: c.reloadNonce, h: c.hardReload, t: Date.now() }); reload('hard', c.hardReload); }
    else if (c.reloadNonce !== null && c.reloadNonce !== done.n) { lsSet(LS_DONE, { n: c.reloadNonce, h: done.h == null ? c.hardReload : done.h, t: Date.now() }); reload('soft', c.reloadNonce); }
  }
  /* 반영 표시: 오른쪽 위 작은 알약 2.5초(누를 수 없음, 화면을 가리지 않게) */
  function flash() {
    try {
      var el = document.getElementById('ctlFlash');
      if (!el) { el = document.createElement('div'); el.id = 'ctlFlash'; el.setAttribute('role', 'status'); el.style.cssText = 'position:fixed;top:10px;right:12px;z-index:99990;pointer-events:none;padding:6px 14px;border-radius:999px;background:rgba(20,40,70,.78);color:#fff;font:600 15px/1.3 sans-serif;opacity:0;transition:opacity .3s'; document.body.appendChild(el); }
      el.textContent = '✓ 새 설정이 반영됐어요'; el.style.opacity = '1';
      clearTimeout(S.flT); S.flT = setTimeout(function () { el.style.opacity = '0'; }, 2500);
    } catch (e) {}
  }
  function emit() { try { global.dispatchEvent(new CustomEvent('jm-ctl-change', { detail: { rev: S.rev } })); } catch (e) {} }
  function reload(kind, n) {
    S.reloads = (S.reloads || 0) + 1;
    try { if (global.UsageLog && UsageLog.log) UsageLog.log('btn', kind === 'hard' ? 'ctl_hard_reload' : 'ctl_reload'); } catch (e) {}
    if (global.JMBoard && JMBoard.ctlReload) JMBoard.ctlReload(kind, n);
    else location.reload();
  }

  /* ───── 시작 ───── */
  function start() {
    if (!pollOn() || !base()) return;
    schedule(FAST ? 300 : 2000 + (PP() ? Math.floor(Math.random() * 3000) : jitter())); // 열 때 바로 한 번
    if (global.JMPollPlan) JMPollPlan.onWake('remote', function (why) { // 만질 때·다시 보일 때: 15초 넘었으면 바로 한 번 / 설정 바뀜: 다시 계산
      if (!pollOn() || !base() || FAST || document.hidden) return;
      var gap = Date.now() - S.lastTry;
      if (why !== 'config' && gap >= 15000) { schedule(300 + Math.floor(Math.random() * 1500)); return; }
      var n = nextMs(); if (n == null) { clearTimeout(S.t); S.t = 0; } else schedule(Math.max(500, n - (why === 'config' ? 0 : gap)));
    });
    document.addEventListener('visibilitychange', function () { if (PP()) return; if (!document.hidden && Date.now() - S.lastTry > every()) schedule(1000 + jitter() / 4); });
    global.addEventListener('online', function () { schedule(1000 + jitter() / 4); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);

  global.JMCtl = {
    on: on, val: val, fixed: fixed, sound: sound, mark: mark, clean: clean,
    state: function () { return { rev: S.rev, at: S.at, c: JSON.parse(JSON.stringify(S.c)), got: S.got, base: S.base, lastOk: S.lastOk, fails: S.fails, err: S.err, polls: S.polls, reloads: S.reloads || 0, every: every(), next: S.t ? S.nextAt || 0 : 0, api: base() ? (MOCK ? 'mock' : 'server') : '' }; },
    pollNow: function () { return poll(); },
    why: function () { return !base() ? 'noapi' : !enabled() ? 'off' : S.err || (S.got ? 'ok' : 'wait'); }
  };
})(window);
