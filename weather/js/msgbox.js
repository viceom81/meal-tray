/*
 * msgbox.js — 메시지함(예전 이름 건의함: 사용자 ↔ 관리자 메시지 + 개발자 노트). suggest.js 의 메시지함 창 안에 그려져요.
 *   ※ 화면에 보이는 이름만 「메시지함」으로 바꿨어요. 내부 이름(suggest·SuggestBox·localStorage·주소 파라미터·usage log 키)은 호환을 위해 그대로예요.
 * ------------------------------------------------------------
 * 사용자(교직원·학급): 이름(또는 반)을 한 번 정하면 이 기기의 무작위 열쇠(token)로 구분돼요(이름은 서버에서 열쇠와 짝지음).
 *   건의·메시지를 보내고, 관리자 답장은 「내 메시지함」에만 쌓여요. 내 대화만 볼 수 있어요(열쇠가 있는 기기만).
 * 관리자: 메시지함 창 아래쪽 작은 「관리자」 → 서버 PIN(시트 메뉴로 정한 비밀번호)으로 로그인 → 서버가 로그인 열쇠(atk)를 줘요. 이 기기는 그 열쇠를 받은 지 7일까지만 써요.
 *   · 이 기기에는 PIN 을 저장하지 않아요(열쇠만 localStorage, 받은 지 7일이 지나면 스스로 지워요). 「로그아웃」하면 서버에서도 열쇠를 지워요. 키패드(7189 같은 화면 잠금)는 서버와 상관없어요.
 *   · 관리자 화면은 서버가 열쇠를 확인해 줄 때만 자료가 와요. 열쇠가 없으면 서버는 아무 글도 주지 않아요.
 * 서버: Apps Script 웹 앱(weather/notices-backend/Code.gs 의 msg… 동작). 주소 = config.js suggestBox.msgApiUrl(공개돼도 되는 주소).
 *   주소가 없으면(배포 전) 「새 메시지함 준비 중」으로 보이고 패들렛 건의는 그대로 써요.
 * 시험: 주소에 ?mockmsg → 서버 없이 이 브라우저 안의 시험 서버(js/msgbox-mock.js, 시험용 PIN 은 화면에 나와요).
 * 폴링: 관리자 60초 · 사용자 3분 · 화면이 다시 보일 때(20초 이상 지났을 때). 바뀐 곳만 고쳐 그려서 깜빡이지 않아요.
 *   2026-12-07~: js/poll-plan.js 가 있으면 그 시각표(수업 시간대 10분 + 종 시각 + 열 때·만질 때, 밤·주말·방학 60분, 숨으면 60분)를 따라요. config pollPlan.mode 'legacy' = 위 예전 간격.
 *   창이 최소화·뒤에 있어도(document.hidden) 계속 확인해요 → 작업 표시줄 앱 아이콘 숫자(js/app-badge.js)가 갱신돼요(2026-12-03).
 * 개발자 노트: 관리자가 승인해 보낸 업데이트 노트(서버 noteList, 누구나 받음·반 구분 없음). 기기마다 읽음 표시는 localStorage(noteRead). 안 읽은 노트는 최근 14일 것만 세요.
 *   서버가 아직 note 동작을 모르면(재배포 전) 조용히 건너뛰고, 관리자가 보내려 할 때만 「서버 업데이트 필요」 안내를 보여요.
 * 소리: 새 글이 오면 기존 「버튼 소리」 설정을 따라 조용한 딩 한 번(JMBoard.chime).
 * 앱 의견(2026-12-07): 「개발자에게 의견 보내기」(js/feedback.js, 상황판·급식판·글자 짝꿍 등)로 온 글은 관리자 화면 「💬 앱 의견」 칸에 모여요.
 *   서버 msgAdminList 의 fb·fbUnread 칸(재배포 전 서버는 이 칸이 없어 「서버 업데이트 필요」 안내). 읽음·안 읽음·앱별 거르기·삭제(한 번 더 확인) → msgAdminFbAct.
 * 오픈채팅(2026-12-07): 사용자 홈 아래(패들렛 다음)에 「💬 지구별 LAB 오픈채팅으로 개발자에게 이야기하기」 + 안내 멘트 + 「앱 정보 복사」.
 *   링크·받는 방법은 js/feedback.js(JMFeedback.openchatUrl · config feedback). 설정이 server 면 안 보여요. 학교 안 메시지·관리자 받은편지함·「앱 의견」 칸은 그대로예요.
 * 둘러보기 모드(?tour=1): 개발자 노트 읽기만 서버에 물어요. 보내기·이름 등록·관리자 로그인은 막고 「둘러보기에서는 쓸 수 없어요」.
 */
(function (global) {
  'use strict';
  var CFG = (global.WEATHER_CONFIG && WEATHER_CONFIG.suggestBox) || {};
  var MC = CFG.msg || {};
  var P = 'jm-weather.msg.';
  var Q = new URLSearchParams(location.search);
  var MOCK = Q.has('mockmsg') || Q.has('mocknote') || CFG.msgApiUrl === 'mock'; // ?mocknote 도 시험 서버를 써요(개발자 노트 시험, ?mocknote=old 는 「옛 서버」 흉내)
  var OK_URL = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
  var ADMIN_POLL = (MC.adminPollSec || 60) * 1000, USER_POLL = (MC.userPollSec || 180) * 1000, FOCUS_GAP = 20000;
  var MAX_USER = 500, MAX_ADMIN = 1000;
  // 학교 나누기(docs/multischool-api.md 4-2): 정문이 아닌 학교는 모든 요청에 school 을 붙여요. 서버가 같은 값을 돌려주기 전에는
  //   보내기·이름 등록을 하지 않고 「○○ 메시지함 준비 중」으로만 보여요(정문 받은편지함에 섞이지 않게). 정문은 SCH = '' → 예전과 똑같아요.
  var SCH = String(CFG.school || '').trim();
  var SCH_ECHO = /^msg(Hello|Send|Mine|Read|Feedback)$/;
  // 조용한 메시지함(프로필 msgboxQuiet — 주소 하나로 연결한 학교들): 학교가 많아져도 서버 하루 한도를 넘지 않게, 글을 한 번이라도 보낸 기기만 서버에 물어요.
  //   확인은 상황판을 열 때 · 메시지함을 열 때 · 하루 세 번(poll-plan 'msgq')뿐이에요. 반 이름은 이 기기에만 적어 두고, 글을 보낼 때 서버에 등록해요. 셈은 docs/new-school.md
  var QUIET = !!(SCH && CFG.quiet), QUIET_GAP = 3 * 3600000;
  function joined() { return lsGet('joined') === '1'; }
  var schOk = SCH ? null : true, schProbe = null;
  function schName() { try { return (global.JMSchool && JMSchool.profile && JMSchool.profile.short) || '우리 학교'; } catch (e) { return '우리 학교'; } }
  var S = {
    root: null, view: 'home', admin: false, atk: '', users: {}, msgs: [], rev: '', unread: 0, filter: 'unread', sel: null, compose: false,
    my: { msgs: [], rev: '', name: '', kind: 'staff', registered: false }, busy: false, offline: false, note: '', polling: 0, lastPoll: 0, pollT: 0,
    legacy: '', mounted: false, newFlash: 0, adminErr: '',
    notes: [], nrev: '', nsel: null, noteOld: false, noteLoaded: false, nbusy: 0,
    fb: [], fbUnread: 0, fbOld: false, fbApp: '' // 앱 의견(관리자)
  };

  /* ───── 저장 ───── */
  function lsGet(k) { try { return localStorage.getItem(P + k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null || v === '') localStorage.removeItem(P + k); else localStorage.setItem(P + k, v); } catch (e) {} }
  function rnd(n) { var a = new Uint8Array(n), s = ''; (global.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.floor(Math.random() * 256); }); var cs = 'abcdefghijklmnopqrstuvwxyz0123456789'; for (var i = 0; i < n; i++) s += cs[a[i] % cs.length]; return s; }
  function token() { var t = lsGet('tok'); if (!/^[a-z0-9]{24,64}$/.test(t || '')) { t = rnd(32); lsSet('tok', t); } return t; }
  /* 관리자 로그인 열쇠(atk)는 이 기기에 7일만 둬요(2026-12-22, 예전 30일). 같은 주소(viceom81.github.io)의 다른 앱도 이 저장소를 볼 수 있어서 오래 두지 않아요.
     - 받은 시각(atkAt)을 같이 적고, 받은 지 7일이 지나면 스스로 지워요(서버에도 「지워 달라」고 알려요) → 다시 로그인.
     - 서버가 기간을 늘려 줘도(atkExp) 받은 지 7일을 넘기지 않아요.
     - 예전에 저장된 열쇠(받은 시각 없음)는 처음 본 지금을 받은 시각으로 적어요 → 그대로 쓰다가 늦어도 7일 뒤에 끝나요. */
  var ATK_DAYS = 7, ATK_MS = ATK_DAYS * 86400000;
  function loadAdmin() {
    var a = lsGet('atk'), exp = +lsGet('atkExp') || 0, at = +lsGet('atkAt') || 0, t = Date.now();
    if (a && (!at || at > t)) { at = t; lsSet('atkAt', String(at)); }
    if (a && exp > t && t - at < ATK_MS) { S.atk = a; S.admin = true; return; }
    var had = S.admin;
    S.atk = ''; S.admin = false;
    if (a) {
      lsSet('atk', ''); lsSet('atkExp', ''); lsSet('atkAt', '');
      if (exp > t) { S.adminErr = '로그인한 지 ' + ATK_DAYS + '일이 지나서 로그아웃했어요. 비밀번호를 다시 넣어 주세요.'; try { call({ action: 'msgLogout', atk: a }).catch(function () {}); } catch (e) {} } // 서버에 남은 열쇠도 지워요
    }
    if (had) { dropAdmin(); if (S.root) render(); }
  }
  function adminEvt() { try { global.dispatchEvent(new CustomEvent('jm-msg-admin', { detail: { on: S.admin } })); } catch (e) {} }
  function loadMy() { S.my.name = lsGet('name') || ''; S.my.kind = lsGet('kind') === 'class' ? 'class' : 'staff'; S.my.registered = !!S.my.name; }

  /* ───── 상황판 반(반 명패)을 메시지함 반으로 자동 정하기 ─────
     사용자(js/class-user.js)가 있으면 그 이름: 담임은 「초6-1」, 교과 선생님은 「교과 음악」. 없으면 반 명패가 쓰는 저장값(jm-weather.tt.class)을 읽어요.
     'jm-class-change' 하나로 바로 따라가요. 반이 있고 이름·반을 손으로 정한 적이 없으면 「초6-1」로 자동 등록해요.
     반을 바꾸면 표시 반만 따라가요(token 은 그대로라 대화는 이어져요. 이름 변경은 반이 실제로 달라졌을 때만 서버에 한 번 보내요). */
  var PFX = { '초등': '초', '중학': '중', '고등': '고', '전공과': '전공' };
  function plateClass() {
    try { if (global.JMClassUser) return JMClassUser.msgName() || ''; } catch (e) {}
    try {
      var c = JSON.parse(localStorage.getItem('jm-weather.tt.class') || 'null');
      if (c && PFX[c.course] && +c.grade > 0 && +c.classNo > 0) return PFX[c.course] + (+c.grade) + '-' + (+c.classNo);
    } catch (e) {}
    return '';
  }
  var autoBusy = false;
  /** 깃발에서 「반에서 나가기」(js/flag-unset.js): 반에서 자동으로 정해진 이름만 지워요(손으로 정한 이름·대화 token 은 그대로). 서버에 이미 등록된 이름은 그대로예요. */
  function forgetAuto() { if (lsGet('auto') !== '1') return false; ['name', 'kind', 'auto', 'autoSynced'].forEach(function (k) { lsSet(k, null); }); loadMy(); setBadge(); if (S.root && S.view === 'home') render(); return true; }
  function tour() { return !!(global.JMTour && JMTour.on); }
  function autoClass() {
    if (S.admin || autoBusy || tour()) return Promise.resolve(); // 둘러보기: 서버에 이름 등록 안 해요
    var lab = plateClass(); if (!lab) return Promise.resolve();
    if (S.my.registered && lsGet('auto') !== '1') return Promise.resolve();      // 손으로 정한 이름은 그대로
    if (S.my.registered && S.my.name === lab && S.my.kind === 'class' && lsGet('autoSynced') === lab) return Promise.resolve();
    var kind = global.JMClassUser ? JMClassUser.msgKind() : 'class';
    if (S.my.registered && S.my.name === lab && S.my.kind === kind && lsGet('autoSynced') === lab) return Promise.resolve();
    S.my.name = lab; S.my.kind = kind; S.my.registered = true; lsSet('name', lab); lsSet('kind', kind); lsSet('auto', '1'); setBadge();
    if (S.root && S.view === 'home') render();
    if (!available() || (QUIET && !joined())) return Promise.resolve();
    autoBusy = true;
    return api({ action: 'msgHello', token: token(), name: lab, kind: kind }).then(function () { lsSet('autoSynced', lab); S.my.rev = ''; }, function () {}).then(function () { autoBusy = false; if (S.root && S.view === 'home') updateHome(); });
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
  function available() { return !!base() && schOk !== false; }
  // 둘러보기 모드: 서버에는 읽기(개발자 노트 목록)만. 보내기·이름 등록·관리자 로그인·읽음 표시는 막아요.
  var TOUR_READ = { noteList: 1 };
  function call(body) {
    if (tour() && !(body && TOUR_READ[body.action])) return Promise.reject(Object.assign(new Error('둘러보기에서는 쓸 수 없어요.'), { code: 'tour' }));
    var b = base();
    if (!b) return Promise.reject(Object.assign(new Error('서버 없음'), { code: 'noapi' }));
    if (SCH) {
      if (body && body.action === 'noteList' && global.JMSchool && !JMSchool.has('devnote')) return Promise.reject(Object.assign(new Error('개발자 노트 없음'), { code: 'noapi' }));
      body = Object.assign({}, body, { school: SCH });
    }
    if (b === 'mock') return loadMock().then(function () { return JMMsgMock.call(body); }).then(function (j) { if (SCH && j && j.ok && SCH_ECHO.test(body.action) && !Q.has('mockschool-old')) j.school = SCH; return j; }); // 시험 서버는 학교를 아는 서버처럼(?mockschool-old = 옛 서버 흉내)
    // text/plain 이라 사전 확인(preflight) 없이 가요. 열쇠는 주소가 아니라 본문에 담아요.
    return withTimeout(fetch(b, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }), 20000)
      .then(function (r) { if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { code: 'http' }); return r.json(); });
  }
  function fail(j) { var e = new Error((j && j.message) || '실패'); e.code = (j && j.error) || 'server'; return e; }
  function schoolProbe() {
    if (!SCH || schOk !== null) return Promise.resolve(schOk);
    if (!schProbe) schProbe = call({ action: 'msgMine', token: token() }).then(function (j) {
      schOk = !!(j && j.ok && j.school === SCH); schProbe = null;
      if (!schOk) { setBadge(); if (S.root && S.view === 'home') render(); }
      return schOk;
    }, function (e) { schProbe = null; throw e; });
    return schProbe;
  }
  function api(body) {
    if (SCH && schOk !== true && !(body && body.action === 'msgMine') && !(body && body.action === 'noteList')) {
      return schoolProbe().then(function (ok) { if (!ok) throw Object.assign(new Error(schName() + ' 메시지함 준비 중'), { code: 'noschool' }); return api(body); });
    }
    return call(body).then(function (j) {
      S.offline = false;
      if (!j || j.ok !== true) {
        if (j && j.error === 'auth' && body.atk) { dropAdmin(); }
        throw fail(j);
      }
      if (SCH && SCH_ECHO.test(body.action)) {
        if (j.school !== SCH) { schOk = false; setBadge(); throw Object.assign(new Error(schName() + ' 메시지함 준비 중'), { code: 'noschool' }); }
        schOk = true;
      }
      if (QUIET && !joined() && /^msg(Hello|Send)$/.test(body.action)) { lsSet('joined', '1'); schedule(); }
      return j;
    }, function (e) { if (e && (e.code === 'timeout' || e.code === 'http' || !e.code || e.name === 'TypeError')) S.offline = true; throw e; });
  }
  function friendly(e) {
    var c = e && e.code;
    if (c === 'noapi') return '메시지함 서버가 아직 준비되지 않았어요.';
    if (c === 'noschool') return schName() + ' 메시지함은 준비 중이에요.';
    if (c === 'tour') return '둘러보기에서는 메시지를 보낼 수 없어요(구경만 할 수 있어요).';
    if (S.offline || c === 'timeout' || c === 'http') return '지금은 연결이 안 돼요. 잠시 뒤에 다시 해 주세요.';
    return (e && e.message) || '잘 안 됐어요.';
  }

  /* ───── 배지·새 글 알림 ───── */
  function setBadge() {
    var n = 0, kind = '', ad = 0, rp = 0;
    if (S.admin) { n = ad = S.unread + (S.fbUnread || 0); kind = 'admin'; }
    else if (S.my.registered) { n = rp = newReplies().length; kind = 'user'; }
    var nn = unreadNotes().length; // 안 읽은 개발자 노트도 같은 배지·앱 아이콘 숫자에 더해요
    if (nn) { kind = n ? 'mix' : 'note'; n += nn; }
    try { global.SuggestBox && SuggestBox.setBadge && SuggestBox.setBadge(n, kind); } catch (e) {}
    appBadge(n, { admin: ad, replies: rp, notes: nn, kind: kind });
  }
  /* 설치 앱(작업표시줄) 알림: Badging API 숫자 · 탭 제목 「(2) …」 · 일반 탭 파비콘 숫자 → js/app-badge.js(JMAppBadge)가 맡아요(?badgedebug 진단).
     · (관리자만, 선택) 조용한 알림 1건은 아래 osNotify.
     ※ 푸시가 없어서 앱(상황판)이 켜져 있는 동안 확인할 때만 동작해요(최소화·백그라운드는 가능, 완전히 닫으면 불가). */
  var TITLE0 = '', lastBadge = -1;
  function appBadge(n, detail) {
    n = n > 0 ? n : 0;
    if (global.JMAppBadge) { try { JMAppBadge.set(n, detail, 'msgbox'); } catch (e) {} return; }
    if (n === lastBadge) return; lastBadge = n; // (app-badge.js 를 못 불렀을 때만 쓰는 옛 길)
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
  function osNotify(n, what, anyDevice) { // 메시지는 관리자 기기만, 개발자 노트는 알림 권한을 허락한 어느 기기든(같은 tag 라 합쳐져요)
    if ((!S.admin && !anyDevice) || !notifyOn() || notifyState() !== 'granted' || n < 1) return;
    if (!document.hidden && document.hasFocus()) return; // 보고 있을 때는 배지만
    try { new Notification('정문학교 상황판', { body: (what || '새 메시지') + ' ' + n + '개', tag: 'jm-msg', renotify: false, silent: true }); } catch (e) {}
  }
  function seenOut() { return +lsGet('seenOut') || 0; }
  function newReplies() { return S.my.msgs.filter(function (m) { return m.dir === 'out' && m.t > seenOut(); }); }
  function markMySeen() {
    var mx = 0; S.my.msgs.forEach(function (m) { if (m.dir === 'out' && m.t > mx) mx = m.t; });
    if (mx > seenOut()) { lsSet('seenOut', String(mx)); setBadge(); api({ action: 'msgRead', token: token() }).catch(function () {}); }
  }

  /* ───── 관리자 로그인·로그아웃 ───── */
  function dropAdmin() { S.admin = false; S.atk = ''; S.weak = false; lsSet('atk', ''); lsSet('atkExp', ''); lsSet('atkAt', ''); adminEvt(); S.users = {}; S.msgs = []; S.rev = ''; S.unread = 0; S.fb = []; S.fbUnread = 0; S.sel = null; S.compose = false; if (S.view === 'admin') S.view = 'adminLogin'; setBadge(); }
  function adminLogin(pin) {
    return api({ action: 'msgLogin', pin: pin, label: '상황판', dev: (global.Notices && Notices.devId) ? Notices.devId() : '' }).then(function (j) {
      lsSet('atk', j.atk); lsSet('atkExp', String(j.expires)); lsSet('atkAt', String(Date.now())); loadAdmin(); S.rev = '';
      S.weak = String(pin == null ? '' : pin).length < 8; adminEvt(); // 번호가 8자리보다 짧으면 받은편지함 위에 안내 한 번(이 탭의 기억에만, 번호·길이는 저장하지 않아요)
      try { if (global.JMAdminMode) JMAdminMode.set(true, 'msg'); } catch (e) {} // 서버 로그인 성공 = 선생님 기기(표시용)
      return refreshAdmin(true).catch(function () {}); // (같은 줄 주석에 가려져 빠져 있던 첫 목록 가져오기를 되살림)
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
    var oldUnread = S.unread + S.fbUnread, firstLoad = !S.rev;
    S.users = j.users || {}; S.msgs = j.msgs || []; S.rev = j.rev; S.unread = j.unread || 0;
    S.fbOld = !Array.isArray(j.fb); S.fb = S.fbOld ? [] : j.fb.filter(function (f) { return f && f.id; }); S.fbUnread = S.fbOld ? 0 : (+j.fbUnread || 0);
    if (!firstLoad && S.unread + S.fbUnread > oldUnread) { S.newFlash = now(); chime(); osNotify(S.unread + S.fbUnread); }
    return true;
  }
  function refreshAdmin(force) {
    if (!S.admin) return Promise.resolve();
    return api({ action: 'msgAdminPoll', atk: S.atk, rev: force ? '' : S.rev }).then(function (j) {
      if (j && +j.expires > Date.now()) lsSet('atkExp', String(j.expires)); // 서버가 열쇠 기간을 늘려 주면 따라가요 — 그래도 이 기기는 받은 지 7일(loadAdmin)을 넘기지 않아요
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
    if (S.admin || !S.my.registered || !available() || (QUIET && !joined())) return Promise.resolve();
    return api({ action: 'msgMine', token: token(), rev: force ? '' : S.my.rev }).then(function (j) {
      var ch = applyMine(j); setBadge();
      if (ch && S.view === 'thread') { updateThread(); markMySeen(); } else if (ch && S.view === 'home') updateHome();
    });
  }

  /* ───── 개발자 노트(받기·읽음·보내기) ───── */
  var NOTE_FRESH_DAYS = 14, IMG_OK = /^devnotes\/img\/[A-Za-z0-9][A-Za-z0-9._-]{0,60}\.(jpg|jpeg|png|webp)$/;
  function noteReadIds() { try { var a = JSON.parse(lsGet('noteRead') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function noteMarkRead(id) { var a = noteReadIds(); if (a.indexOf(id) < 0) { a.push(id); lsSet('noteRead', JSON.stringify(a.slice(-100))); } }
  function unreadNotes() { var lim = now() - NOTE_FRESH_DAYS * 86400000, ids = noteReadIds(); return S.notes.filter(function (n) { return n.t > lim && ids.indexOf(n.id) < 0; }); }
  function noteById(id) { for (var i = 0; i < S.notes.length; i++) if (S.notes[i].id === id) return S.notes[i]; return null; }
  function cleanNote(n) {
    n = n || {};
    return { id: String(n.id || ''), date: String(n.date || ''), title: String(n.title || ''), t: +n.t || 0, ver: String(n.ver || ''),
      lines: (Array.isArray(n.lines) ? n.lines : []).map(String).filter(function (x) { return x.trim(); }),
      images: (Array.isArray(n.images) ? n.images : []).map(String).filter(function (u) { return IMG_OK.test(u); }) };
  }
  function dateLabel(d) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? (+m[2]) + '월 ' + (+m[3]) + '일' : ''; }
  function mascotSrc() { try { return global.JMBoard && JMBoard.bubbleImg ? JMBoard.bubbleImg() : 'img/mascot/mascot_idle.png'; } catch (e) { return 'img/mascot/mascot_idle.png'; } }
  /* 노트 한 장의 모습: 사용자 화면과 관리자 승인 팝업 미리보기가 같은 것을 써요. */
  function noteHtml(n) {
    var imgs = (n.images || []).filter(function (u) { return IMG_OK.test(u); }).map(function (u) { return '<img class="mb-nimg" src="' + esc(u) + '" alt="' + esc(n.title) + ' 그림" loading="lazy">'; }).join('');
    return '<article class="mb-ncard"><header class="mb-nhead"><img class="mb-nmas" src="' + esc(mascotSrc()) + '" alt=""><div><small>' + esc(dateLabel(n.date)) + ' · 개발자 노트</small><h3>' + esc(n.title) + '</h3></div></header>' +
      (imgs ? '<div class="mb-nimgs n' + (n.images || []).length + '">' + imgs + '</div>' : '') +
      '<ul class="mb-nlines">' + (n.lines || []).map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>' +
      '<p class="mb-nfoot">To. 선생님들께 · 상황판 개발자 드림</p></article>';
  }
  function noteView(el, n) {
    if (!el) return;
    el.innerHTML = noteHtml(n);
    Array.prototype.forEach.call(el.querySelectorAll('img.mb-nimg'), function (im) { im.onerror = function () { im.style.display = 'none'; }; });
    el.querySelector('.mb-nmas') && (el.querySelector('.mb-nmas').onerror = function () { this.style.display = 'none'; });
  }
  function noteOldErr(e) { return !!e && (e.code === 'pin' || e.code === 'action'); } // 옛 서버는 note 동작을 몰라 「pin」 오류를 돌려줘요
  function refreshNotes(force) {
    if (!available() || S.noteOld) return Promise.resolve();
    return api({ action: 'noteList', rev: force ? '' : S.nrev }).then(function (j) {
      if (j.same) { S.nrev = j.rev || S.nrev; return; }
      var before = unreadNotes().length, first = !S.noteLoaded;
      S.notes = (j.notes || []).map(cleanNote).filter(function (x) { return x.id; }).sort(function (x, y) { return x.date < y.date ? 1 : x.date > y.date ? -1 : x.t - y.t; }); /* 날짜 새것이 위, 같은 날은 보낸 순서대로 */ S.nrev = j.rev || ''; S.noteLoaded = true;
      var n = unreadNotes().length;
      setBadge();
      if (!first && n > before) { chime(); osNotify(n - before, '새 개발자 노트', true); }
      if (S.view === 'notes') updateNotes(); else if (S.view === 'home') updateHome(); else if (S.view === 'admin') updateAdminView();
    }, function (e) { if (noteOldErr(e)) S.noteOld = true; /* 연결 오류는 다음 확인 때 다시 */ });
  }
  function draftCount() { try { return global.JMAdminMode && JMAdminMode.on() && global.JMDevNote && JMDevNote.count ? JMDevNote.count() : 0; } catch (e) { return 0; } }
  global.addEventListener('jm-gallery-admin-count', function () { if (S.view === 'admin') updateAdminView(); });
  global.addEventListener('jm-devnote-count', function () { if (S.view === 'admin') updateAdminView(); else if (S.view === 'notes') updateNotes(); });
  function adminKey() { loadAdmin(); return S.admin ? S.atk : ''; }
  /* 관리자 승인 팝업에서 「보내기」: 관리자 열쇠(atk)로 서버에 저장. 같은 id 는 서버가 한 번만 받아요(dup:true). */
  function noteSend(note) {
    if (!available()) return Promise.reject(Object.assign(new Error('메시지함 서버가 아직 준비되지 않았어요.'), { code: 'noapi' }));
    loadAdmin();
    if (!S.admin) return Promise.reject(Object.assign(new Error('관리자 로그인이 필요해요.'), { code: 'auth' }));
    return api({ action: 'noteSend', atk: S.atk, note: note }).then(function (j) {
      noteMarkRead(note.id); S.nrev = '';
      return refreshNotes(true).then(function () { return j; }, function () { return j; });
    }, function (e) {
      if (noteOldErr(e)) { S.noteOld = true; throw Object.assign(new Error('서버가 아직 개발자 노트를 몰라요. 시트의 Apps Script(Code.gs)를 새 버전으로 다시 배포해 주세요(DEPLOY.md).'), { code: 'noteold' }); }
      throw e;
    });
  }

  function poll(force) {
    var t = now();
    if (S.polling || (!force && t - S.lastPoll < 5000)) return;
    if (S.admin) loadAdmin(); // 켜 둔 채로 7일이 지났으면 여기서 로그아웃돼요
    S.polling = 1; S.lastPoll = t;
    Promise.all([(S.admin ? refreshAdmin(false) : refreshMine(false)).catch(function () {}), refreshNotes(force).catch(function () {})]).then(function () { S.polling = 0; });
  }
  function schedule() {
    clearTimeout(S.pollT);
    if (!available()) { S.pollT = setTimeout(schedule, 30000); S.nextPoll = 0; return; }
    var calm = QUIET && !S.admin; if (calm && !joined()) { S.every = 0; S.nextPoll = 0; return; }
    var every = S.admin ? ADMIN_POLL : calm ? QUIET_GAP : USER_POLL;
    if (global.JMPollPlan) { every = JMPollPlan.next(calm ? 'msgq' : 'msg', every); if (every == null) { S.every = 0; S.nextPoll = 0; return; } } // 서버 확인 시각표(js/poll-plan.js): 수업 10분+종 시각·만질 때·밤 60분
    S.every = every; S.nextPoll = now() + every;
    // 창이 최소화·뒤에 있어도 확인해요(예전에는 document.hidden 이면 건너뛰어 작업 표시줄 숫자가 멈춰 있었어요)
    S.pollT = setTimeout(function () { poll(); schedule(); }, every);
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
    else if (v === 'notes') h = notesShell();
    else h = homeHtml();
    S.root.innerHTML = h;
    if (v === 'admin' && S.admin) updateAdminView();
    else if (v === 'thread') { updateThread(); markMySeen(); }
    else if (v === 'notes') updateNotes();
    else if (v === 'home') updateHome();
    var f = S.root.querySelector('[data-focus]'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
  }

  /* ───── 화면: 사용자 홈 ───── */
  function homeHtml() {
    var ready = available(), reg = S.my.registered;
    var h = '<div class="mb-home">';
    if (!ready && SCH) {
      h += '<div class="mb-soon mb-school-soon"><b>📮 ' + esc(schName()) + ' 메시지함 준비 중</b><span>' + (schOk === null && base() ? '메시지함 서버를 확인하고 있어요…' : '곧 열려요. 개발자에게 할 말은 아래 오픈채팅으로 보내 주세요.') + '</span></div>';
    } else if (!ready) {
      h += '<div class="mb-soon"><b>📮 새 메시지함은 곧 열려요</b><span>지금은 아래 「패들렛으로 쓰기」를 써 주세요.</span></div>';
    } else if (!reg) {
      h += '<div class="mb-hello"><p class="mb-big">' + (QUIET ? '지구별 LAB' : '선생님') + '께 하고 싶은 말을<br>보내 보세요!</p><p class="mb-sub">먼저 <b>이름(또는 반)</b>을 한 번만 정하면 돼요. 답장도 여기로 와요.</p>' +
        '<button type="button" class="mb-btn main xl" data-act="toName">이름 정하기 ✏️</button></div><div id="mbNoteBar"></div>';
    } else {
      h += '<div class="mb-me"><span class="mb-who">' + (S.my.kind === 'class' ? esc(S.my.name) + ' <small>반으로 보내요</small>' : esc(S.my.name) + ' <small>선생님</small>') + '</span>' +
        '<button type="button" class="mb-btn ghost" data-act="toName">이름·반 바꾸기</button></div>' +
        '<div id="mbReplyBar"></div><div id="mbNoteBar"></div>' +
        '<label class="mb-lab" for="mbText">건의하거나 하고 싶은 말을 써 주세요</label>' +
        '<textarea id="mbText" class="mb-ta" rows="4" maxlength="' + MAX_USER + '" placeholder="여기에 써요 (' + MAX_USER + '자까지)" data-focus></textarea>' +
        '<div class="mb-row"><span id="mbCount" class="mb-count">0 / ' + MAX_USER + '</span><span id="mbNote" class="mb-note" role="status" aria-live="polite"></span>' +
        '<button type="button" id="mbSend" class="mb-btn main xl" data-act="send">보내기 ✉️</button></div>' +
        '<div class="mb-priv">내가 쓴 글과 답장은 <b>이 기기의 「내 메시지함」</b>에서만 볼 수 있어요. 학생 칠판에서는 열기 전에 꼭 확인하세요.' + (QUIET ? ' 글은 상황판을 만든 지구별 LAB에게 가요. <b>학생 이름은 쓰지 마세요.</b>' : '') + '</div>';
    }
    h += '<div id="mbLegacy" class="mb-legacy">' + S.legacy + '</div>';
    h += ocHtml();
    h += '<div class="mb-foot">' + (ready ? '<button type="button" class="mb-link" data-act="toLogin">관리자</button>' : '') + '</div></div>';
    return h;
  }
  /* 개발자에게 이야기하기: 카카오톡 1:1 오픈채팅 「지구별 LAB」(config feedback.openchatUrl · js/feedback.js). 학교 안 메시지와 따로예요. */
  function ocUrl() { try { return global.JMFeedback && JMFeedback.openchatUrl ? JMFeedback.openchatUrl() : ''; } catch (e) { return ''; } }
  function ocHtml() {
    if (!ocUrl()) return ''; // 오픈채팅으로 안 받으면(설정 server) 그리지 않아요
    var txt = JMFeedback.guideText ? JMFeedback.guideText('프로그램') : '';
    return '<div class="mb-oc" role="group" aria-label="개발자에게 이야기하기">' +
      '<div class="mb-oc-top"><button type="button" class="mb-btn oc" data-act="openchat">💬 지구별 LAB 오픈채팅으로 개발자에게 이야기하기 ↗</button>' +
      '<button type="button" class="mb-btn ghost mb-oc-cp" data-act="ocCopy">📋 앱 정보 복사</button></div>' +
      '<p class="mb-oc-txt">' + esc(txt) + ' <small>' + (QUIET ? '(여기에 바로 쓰는 메시지는 위에서 써요)' : '(학교 안 선생님께 보내는 메시지는 위에서 써요)') + '</small></p>' +
      '<p id="mbOcNote" class="mb-note" role="status" aria-live="polite"></p></div>';
  }
  function ocNote(t, kind) { var n = $('#mbOcNote'); if (n) { n.textContent = t || ''; n.className = 'mb-note' + (kind ? ' ' + kind : ''); } }
  function updateHome() {
    var bar = $('#mbReplyBar');
    if (bar) {
      var n = newReplies().length, tot = S.my.msgs.length;
      var h = tot || n ? '<button type="button" class="mb-btn open ' + (n ? 'has-new' : '') + '" data-act="toThread">📬 내 메시지함 보기' + (n ? ' <i class="mb-pill">새 답장 ' + n + '</i>' : '') + '</button>' : '';
      setHtml(bar, h);
    }
    var nb = $('#mbNoteBar');
    if (nb) { var u = unreadNotes().length; setHtml(nb, S.notes.length ? '<button type="button" class="mb-btn open note ' + (u ? 'has-new' : '') + '" data-act="toNotes">📝 개발자 노트 보기' + (u ? ' <i class="mb-pill">새 노트 ' + u + '</i>' : '') + '</button>' : ''); }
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

  /* ───── 화면: 내 메시지함(대화) ───── */
  function threadShell() {
    return '<div class="mb-thread-wrap"><div class="mb-me"><button type="button" class="mb-btn ghost" data-act="toHome">← 돌아가기</button><span class="mb-who">' + esc(S.my.name) + '의 메시지함</span></div>' +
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

  /* ───── 화면: 개발자 노트(받은 노트 목록 + 읽기) ───── */
  function notesShell() {
    return '<div class="mb-notes"><div class="mb-me"><button type="button" class="mb-btn ghost" data-act="notesBack">← 돌아가기</button><span class="mb-who">📝 개발자 노트 <small>상황판에 새로 생긴 것을 알려 드려요</small></span><span id="mbDraftBtn"></span></div>' +
      '<div class="mb-cols mb-ncols"><div id="mbNList" class="mb-list mb-nlist" role="list"></div><div id="mbNDetail" class="mb-detail mb-ndetail"></div></div></div>';
  }
  function updateNotes() {
    if (S.view !== 'notes' || !S.root) return;
    var ids = noteReadIds(), cur = S.nsel && noteById(S.nsel);
    if (!cur && S.notes.length) { cur = S.notes.filter(function (n) { return ids.indexOf(n.id) < 0; })[0] || S.notes[0]; S.nsel = cur.id; } // 안 읽은 것 중 가장 새것, 없으면 가장 새것
    if (cur && ids.indexOf(cur.id) < 0) { noteMarkRead(cur.id); ids = noteReadIds(); setBadge(); }
    var list = $('#mbNList'), box = $('#mbNDetail');
    var items = S.notes.map(function (n) {
      var un = ids.indexOf(n.id) < 0 && n.t > now() - NOTE_FRESH_DAYS * 86400000;
      return { k: n.id, c: 'mb-row-i mb-nrow' + (un ? ' unread' : '') + (n.id === S.nsel ? ' sel' : ''), a: { role: 'listitem', 'data-act': 'noteOpen', 'data-id': n.id, tabindex: '0' },
        h: (un ? '<i class="mb-dot" aria-label="안 읽음"></i>' : '') + '<span class="mb-ri-n">' + esc(n.title) + '</span><span class="mb-ri-t">' + esc(dateLabel(n.date)) + '</span><span class="mb-ri-s">' + esc((n.lines[0] || '').slice(0, 50)) + '</span>' + (un ? '<i class="mb-chip new">새 노트</i>' : '') };
    });
    if (!items.length) { setHtml(list, '<p class="mb-empty">' + (S.noteOld ? '개발자 노트는 서버를 새로 올린 뒤부터 보여요.' : '아직 노트가 없어요.') + '</p>'); list._empty = 1; }
    else { if (list._empty) { list.innerHTML = ''; list._h = null; list._empty = 0; } patch(list, items); }
    if (cur) { if (box._k !== cur.id) { box._k = cur.id; box._h = null; noteView(box, cur); box.scrollTop = 0; } }
    else if (box._k !== '-') { box._k = '-'; box._h = null; box.innerHTML = '<p class="mb-empty big">📝<br>아직 받은 노트가 없어요.</p>'; }
    var db = $('#mbDraftBtn'), dn = global.JMDevNote && JMDevNote.count ? JMDevNote.count() : 0;
    setHtml(db, S.admin && dn ? '<button type="button" class="mb-btn main" data-act="draftOpen">✍️ 보낼 초안 ' + dn + '건 확인</button>' : '');
  }

  /* ───── 화면: 관리자 로그인 ───── */
  function loginHtml() {
    var h = '<div class="mb-login"><p class="mb-big">관리자 로그인</p>' +
      '<p class="mb-sub">시트 메뉴 「정문소식 → 메시지 관리자 PIN 설정」으로 정한 비밀번호예요. 이 기기에는 저장하지 않고, 서버가 준 로그인 열쇠만 ' + ATK_DAYS + '일 동안 기억해요(그 뒤에는 다시 로그인). 새로 정하는 비밀번호는 8자리 이상이에요.' + (MOCK ? '<br><b>(시험용 서버 · PIN ' + esc(global.JMMsgMock ? JMMsgMock.PIN : '246810') + ')</b>' : '') + '</p>' +
      (available() ? '<input id="mbPin" class="mb-in pin" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="32" aria-label="관리자 PIN" data-focus>' +
        '<div class="mb-row"><span id="mbNote" class="mb-note" role="status" aria-live="polite">' + esc(S.adminErr) + '</span><button type="button" class="mb-btn ghost" data-act="toHome">취소</button><button type="button" id="mbLogin" class="mb-btn main xl" data-act="login">로그인</button></div>'
        : '<p class="mb-note err">메시지함 서버가 아직 없어요(배포 전). DEPLOY.md 를 따라 주세요.</p><div class="mb-row"><button type="button" class="mb-btn ghost" data-act="toHome">돌아가기</button></div>') + '</div>';
    return h;
  }

  /* ───── 화면: 관리자 받은편지함 ───── */
  var FILTERS = [['unread', '안 읽음'], ['all', '전체'], ['sent', '보낸 글'], ['arch', '보관'], ['fb', '💬 앱 의견']];
  function adminShell() {
    return '<div class="mb-adm"><div class="mb-adm-top"><div class="mb-tabs" role="tablist" id="mbTabs"></div>' +
      '<button type="button" class="mb-btn main" data-act="compose">✏️ 새 메시지</button><span id="mbConn" class="mb-conn"></span>' +
      '<button type="button" id="mbNoteBtn" class="mb-btn ghost" data-act="toNotes"></button><button type="button" id="mbNotif" class="mb-btn ghost" data-act="notify"></button><button type="button" class="mb-btn ghost" data-act="reload" aria-label="새로 고침">⟳</button><button type="button" id="mbPhoneBtn" class="mb-btn ghost" data-act="phoneApp" aria-expanded="' + (S.phoneOpen ? 'true' : 'false') + '" aria-label="폰 관리자 앱 QR 보기">📱 폰 앱</button><button type="button" class="mb-btn ghost" data-act="logout" title="이 기기에 남은 관리자 로그인(열쇠)을 지워요">이 기기에서 로그아웃</button></div>' +
      (S.weak ? '<div id="mbWeak" role="alert" style="display:flex;align-items:center;gap:12px;margin:8px 0;padding:10px 16px;border:3px solid #B3261E;border-radius:14px;background:#FFF1EF;color:#7A1A14;line-height:1.4"><b style="flex:none">⚠ 번호가 짧아요</b><span style="flex:1;min-width:0">지금 쓰는 관리자 비밀번호가 8자리보다 짧아요. 8자리 이상으로 바꿔 주세요(숫자만 써도 되고 영어 글자를 섞어도 돼요). 바꾸는 곳: 구글 시트 메뉴 [정문소식 → 메시지 관리자 PIN 설정] 또는 [비밀번호(PIN) 설정]</span><button type="button" class="mb-btn main" data-act="weakOk">알겠어요</button></div>' : '') +
      '<div id="mbPhoneRow" class="mb-phone-row"' + (S.phoneOpen ? '' : ' hidden') + '>' + (S.phoneOpen ? phoneHtml() : '') + '</div>' +
      '<div id="mbGalChip" class="mb-dchip-row mb-gal-row"></div>' +
      '<div id="mbDraftChip" class="mb-dchip-row"></div>' +
      '<div id="mbFbBar" class="mb-fbbar" hidden></div>' +
      '<div class="mb-cols"><div id="mbList" class="mb-list" role="list"></div><div id="mbDetail" class="mb-detail"></div></div></div>';
  }
  /* 폰 「정문 관리자」 앱 열기·설치 안내(관리자 화면에서만): QR 은 lib/qrcode.js(MIT, 외부 호출 없이 그림으로 직접) */
  var ADMIN_APP = (global.WEATHER_CONFIG && WEATHER_CONFIG.control && WEATHER_CONFIG.control.adminAppUrl) || 'https://viceom81.github.io/meal-tray/weather/admin/';
  function qrSvg(text) {
    try {
      var q = global.qrcode(0, 'M'); q.addData(text); q.make();
      var n = q.getModuleCount(), m = 3, size = n + m * 2, d = '';
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
      return '<svg viewBox="0 0 ' + size + ' ' + size + '" shape-rendering="crispEdges" role="img" aria-label="폰 관리자 앱 주소 QR 코드"><rect width="' + size + '" height="' + size + '" fill="#FFF"/><path d="' + d + '" fill="#111"/></svg>';
    } catch (e) { return ''; }
  }
  function phoneHtml() {
    var qr = qrSvg(ADMIN_APP);
    return '<div class="mb-phone">' + (qr ? '<span class="mb-phone-qr">' + qr + '</span>' : '') +
      '<div class="mb-phone-tx"><b>📱 폰 「정문 관리자」 앱</b><span class="mb-phone-url">' + esc(ADMIN_APP.replace(/^https:\/\//, '')) + '</span>' +
      '<ol><li>폰 카메라로 QR 을 찍어 크롬으로 열어요.</li><li>크롬 메뉴 <b>⋮</b> → <b>홈 화면에 추가</b>(또는 앱 설치)를 눌러요.</li><li>같은 관리자 비밀번호로 들어가요. 메시지·에이랩 승인·전광판·상황판 원격 조절을 폰에서 해요.</li></ol>' +
      '<a class="mb-btn main" href="' + esc(ADMIN_APP) + '" target="_blank" rel="noopener">이 기기에서 열기 ↗</a></div></div>';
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
    var c = { unread: 0, all: 0, sent: 0, arch: 0, fb: S.fbUnread || 0 };
    S.msgs.forEach(function (m) { if (m.arch) c.arch++; else { c.all++; if (m.dir === 'in' && !m.aRead) c.unread++; if (m.dir === 'out') c.sent++; } });
    return c;
  }
  function updateAdminView() {
    if (S.view !== 'admin' || !S.root) return;
    var c = counts();
    setHtml($('#mbTabs'), FILTERS.map(function (f) { return '<button type="button" role="tab" class="mb-tab ' + (S.filter === f[0] ? 'on' : '') + '" aria-selected="' + (S.filter === f[0]) + '" data-act="filter" data-f="' + f[0] + '">' + f[1] + (c[f[0]] ? ' <i class="mb-cnt' + (f[0] === 'unread' || f[0] === 'fb' ? ' hot' : '') + '">' + c[f[0]] + '</i>' : '') + '</button>'; }).join(''));
    // 에이랩 승인 대기 띠(맨 위): 승인 창(gallery-admin.js)이 불러와진 관리자 모드 기기에서만, 가볍게 건수를 확인해요
    var gh = global.JMGalleryAdmin && JMGalleryAdmin.chipHtml ? JMGalleryAdmin.chipHtml('mb') : '';
    setHtml($('#mbGalChip'), gh);
    try { if (gh && JMGalleryAdmin.peek) JMGalleryAdmin.peek(false); } catch (e) {}
    var dn0 = draftCount(); // 보낼 개발자 노트 초안(관리자 모드일 때만, 0건이면 숨김)
    setHtml($('#mbDraftChip'), S.admin && dn0 ? '<button type="button" class="mb-dchip" data-act="draftOpen">✍️ 보낼 초안 ' + dn0 + '건 <small>눌러서 확인하고 보내기</small></button>' : '');
    if (!S._dnAsk && global.JMDevNote && JMDevNote.reload && !JMDevNote.loaded()) { S._dnAsk = 1; JMDevNote.reload().catch(function () {}); }
    var un = unreadNotes().length;
    setHtml($('#mbNoteBtn'), '📝 노트' + (un ? ' <i class="mb-cnt hot">' + un + '</i>' : ''));
    var ns = notifyState();
    setHtml($('#mbNotif'), ns === 'none' ? '' : ns === 'denied' ? '🔕 알림 막힘(배지만)' : (notifyOn() && ns === 'granted' ? '🔔 알림 켬' : '🔕 알림 꺼짐'));
    setHtml($('#mbConn'), S.offline ? '연결 안 됨 · 마지막 자료를 보여 줘요' : '');
    var fbBar = $('#mbFbBar'); if (fbBar) fbBar.hidden = S.filter !== 'fb';
    if (S.filter === 'fb') { updateFbView(); return; }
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
    if (S.filter === 'fb') { updateFbDetail(box); return; }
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
  /* ───── 화면: 앱 의견(개발자에게 의견 보내기로 온 글, 관리자만) ───── */
  var FB_KIND = { bug: ['🛠️', '고장·불편'], wish: ['💡', '바라는 기능'], praise: ['👍', '칭찬'], etc: ['💬', '기타'] };
  function fbKind(k) { return FB_KIND[k] || FB_KIND.etc; }
  function fbById(id) { for (var i = 0; i < S.fb.length; i++) if (S.fb[i].id === id) return S.fb[i]; return null; }
  function fbApps() { var o = {}; S.fb.forEach(function (f) { o[f.app] = (o[f.app] || 0) + (f.read ? 0 : 1); }); return o; }
  /* 받는 방법 안내(config feedback.mode): 오픈채팅으로 받는 중이면 새 글은 카카오톡에서 확인 */
  function fbModeNote() {
    var m = ''; try { m = global.JMFeedback && global.JMFeedback.mode ? global.JMFeedback.mode() : ''; } catch (e) { m = ''; }
    if (m === 'openchat') return '<p class="mb-fbmode" role="note">💬 지금은 오픈채팅으로 의견을 받아요. 새 의견은 카카오톡 오픈채팅방에서 확인해 주세요. <small>(예전에 온 글·기기에 남았던 글은 여기에 보여요)</small></p>';
    if (m === 'both') return '<p class="mb-fbmode" role="note">💬 오픈채팅과 여기, 두 곳으로 의견을 받아요. <small>(카카오톡 오픈채팅방도 확인해 주세요)</small></p>';
    return '';
  }
  function updateFbView() {
    var apps = fbApps(), names = Object.keys(apps).sort();
    if (S.fbApp && !(S.fbApp in apps)) S.fbApp = '';
    setHtml($('#mbFbBar'), fbModeNote() + (S.fbOld ? '' : '<span class="mb-fbl">앱별로 보기</span>' + [''].concat(names).map(function (a) {
      return '<button type="button" class="mb-tab sm ' + (S.fbApp === a ? 'on' : '') + '" aria-pressed="' + (S.fbApp === a) + '" data-act="fbApp" data-app="' + esc(a) + '">' + (a ? esc(a) : '모든 앱') + (a && apps[a] ? ' <i class="mb-cnt hot">' + apps[a] + '</i>' : '') + '</button>';
    }).join('')));
    var rows = S.fb.filter(function (f) { return !S.fbApp || f.app === S.fbApp; }).sort(function (a, b) { return b.t - a.t; });
    var list = $('#mbList');
    if (S.fbOld || !rows.length) {
      setHtml(list, '<p class="mb-empty">' + (S.fbOld ? '서버를 새 버전으로 올리면(DEPLOY.md 「앱 의견」) 여기에 「개발자에게 의견 보내기」로 온 글이 모여요.' : '아직 온 의견이 없어요.') + '</p>'); list._empty = 1;
    } else {
      if (list._empty) { list.innerHTML = ''; list._h = null; list._empty = 0; }
      patch(list, rows.map(function (f) {
        var k = fbKind(f.kind);
        return { k: 'fb-' + f.id, c: 'mb-row-i mb-fbrow' + (f.read ? '' : ' unread') + (S.sel === f.id ? ' sel' : ''), a: { role: 'listitem', 'data-act': 'fbOpen', 'data-id': f.id, tabindex: '0' },
          h: (f.read ? '' : '<i class="mb-dot" aria-label="안 읽음"></i>') + '<span class="mb-ri-n">' + k[0] + ' ' + esc(f.app) + '</span><span class="mb-ri-t">' + esc(when(f.t)) + '</span><span class="mb-ri-s">' + esc(String(f.text || '').replace(/\n/g, ' ').slice(0, 60)) + '</span><i class="mb-chip fbk-' + esc(f.kind) + '">' + k[1] + '</i>' };
      }));
    }
    updateDetail();
  }
  function updateFbDetail(box) {
    var f = S.sel && fbById(S.sel);
    if (!f) { if (box._mode !== 'fbnone') { box._mode = 'fbnone'; box._sel = null; box.innerHTML = '<p class="mb-empty big">💬<br>왼쪽에서 의견을 눌러 열어 보세요.<br><small>학생·교직원이 앱 안 「개발자에게 의견 보내기」로 보낸 글이에요. 답장은 따로 연락해 주세요.</small></p>'; box._h = null; } return; }
    var k = fbKind(f.kind);
    var meta = [['앱', f.app + (f.title ? ' · ' + f.title : '')], ['종류', k[0] + ' ' + k[1]], ['받은 때', full(f.t)], ['연락받을 방법', f.contact || '(비움)'], ['페이지', f.page || ''], ['기기', f.ua ? String(f.ua).slice(0, 120) : ''], ['기기 표시', f.dev ? f.dev + ' (같은 기기에서 온 글 묶어 보기용)' : '']];
    var h = '<div class="mb-dhead"><b class="mb-dwho">' + k[0] + ' ' + esc(f.app) + ' <small>' + esc(k[1]) + '</small></b><span class="mb-dwhen">' + esc(full(f.t)) + '</span><span class="mb-dbtns">' +
      (f.read ? '<button type="button" class="mb-btn ghost" data-act="fbUnread">안 읽음으로</button>' : '<button type="button" class="mb-btn main" data-act="fbRead">✅ 읽음</button>') +
      '<button type="button" class="mb-btn danger" data-act="fbDel">삭제</button></span></div>' +
      '<div class="mb-fbtext">' + nl(f.text) + '</div>' +
      '<dl class="mb-fbmeta">' + meta.filter(function (m) { return m[1]; }).map(function (m) { return '<dt>' + esc(m[0]) + '</dt><dd>' + esc(m[1]) + '</dd>'; }).join('') + '</dl>' +
      '<p id="mbNote" class="mb-note" role="status" aria-live="polite"></p>';
    var key = f.id + '|' + (f.read ? 1 : 0);
    if (box._mode !== 'fb' || box._sel !== key) { box._mode = 'fb'; box._sel = key; box.innerHTML = h; box._h = null; }
  }
  function fbOp(op, ids) {
    return api({ action: 'msgAdminFbAct', atk: S.atk, op: op, ids: ids }).then(function (j) { S.rev = ''; return refreshAdmin(true); }).catch(function (e) { note(friendly(e), 'err'); });
  }
  function fbPatch(id, f) { var x = fbById(id); if (x) { f(x); S.fbUnread = S.fb.filter(function (y) { return !y.read; }).length; setBadge(); updateAdminView(); } }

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
    openchat: function () {
      log('btn', 'msg_openchat');
      var ok = global.JMFeedback && JMFeedback.openChat ? JMFeedback.openChat(ocUrl()) : false;
      ocNote(ok ? '오픈채팅방을 새 창으로 열었어요. 「앱 정보 복사」를 눌러 붙여 넣으면 어느 화면인지 알 수 있어요.' : '오픈채팅방을 열지 못했어요. 잠시 뒤에 다시 해 주세요.', ok ? '' : 'err');
    },
    ocCopy: function () {
      var F = global.JMFeedback; if (!F || !F.copyText) return;
      var t = F.copyText({ app: (SCH ? schName() : '정문학교') + ' 상황판', title: '메시지함' });
      var done = function (r) { ocNote(r ? '복사했어요. 오픈채팅방 글 칸에 붙여 넣어 주세요.' : '복사하지 못했어요. 「[' + (SCH ? schName() : '정문학교') + ' 상황판] 메시지함」이라고 적어 주세요.', r ? '' : 'err'); };
      try { if (navigator.clipboard && navigator.clipboard.writeText && global.isSecureContext !== false) { navigator.clipboard.writeText(t).then(function () { done(true); }, function () { done(false); }); return; } } catch (e) {}
      done(false);
    },
    toNotes: function () { S.view = 'notes'; S.nsel = null; render(); refreshNotes(true).catch(function () {}); },
    notesBack: function () { S.view = S.admin ? 'admin' : 'home'; render(); },
    noteOpen: function (el) { S.nsel = el.getAttribute('data-id'); updateNotes(); },
    draftOpen: function () { try { JMDevNote.open(); } catch (e) {} },
    phoneApp: function () { S.phoneOpen = !S.phoneOpen; var row = $('#mbPhoneRow'), b = $('#mbPhoneBtn'); if (row) { row.hidden = !S.phoneOpen; row.innerHTML = S.phoneOpen ? phoneHtml() : ''; } if (b) b.setAttribute('aria-expanded', S.phoneOpen ? 'true' : 'false'); },
    gaChip: function () { try { JMGalleryAdmin.chipClick(); } catch (e) {} },
    toLogin: function () { if (tour()) { if (JMTour.deny) JMTour.deny('메시지함 관리자'); note('둘러보기에서는 관리자로 들어갈 수 없어요.', 'err'); return; } S.adminErr = ''; S.view = 'adminLogin'; render(); },
    kind: function (el) { S.my.kind = el.getAttribute('data-kind'); S.view = 'name'; render(); },
    saveName: function (el) {
      var name;
      if (tour()) { if (JMTour.deny) JMTour.deny('메시지함 이름 정하기'); note(friendly({ code: 'tour' }), 'err'); return; }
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
      if (tour()) { if (JMTour.deny) JMTour.deny('메시지 보내기'); note(friendly({ code: 'tour' }), 'err'); return; }
      if (!text) { note('글을 써 주세요.', 'err'); ta.focus(); return; }
      busy(el, true); note('보내는 중…');
      var sendIt = function () { return api({ action: 'msgSend', token: token(), text: text }); };
      sendIt().catch(function (er) { // 서버가 이 기기를 아직 모르면(자동 등록이 늦었거나 시트 초기화) 이름을 다시 등록하고 한 번 더
        if (er && er.code === 'nouser' && S.my.name) return api({ action: 'msgHello', token: token(), name: S.my.name, kind: S.my.kind }).then(sendIt);
        throw er;
      }).then(function () {
        ta.value = ''; var c = $('#mbCount'); if (c) c.textContent = '0 / ' + MAX_USER; busy(el, false);
        note('보냈어요! ' + (QUIET ? '지구별 LAB이' : '선생님이') + ' 확인하면 여기에 표시돼요.', 'ok'); log('btn', 'suggest_msg_send');
        S.my.rev = ''; return refreshMine(true);
      }).catch(function (er) { busy(el, false); note(friendly(er), 'err'); });
    },
    login: function (el) {
      var pin = ($('#mbPin').value || '').trim();
      if (tour()) { if ($('#mbPin')) $('#mbPin').value = ''; if (JMTour.deny) JMTour.deny('메시지함 관리자'); return; }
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
    weakOk: function () { S.weak = false; var w = $('#mbWeak'); if (w && w.parentNode) w.parentNode.removeChild(w); },
    reload: function () { S.rev = ''; refreshAdmin(true).catch(function (e) { note(friendly(e), 'err'); }); },
    filter: function (el) { var f = el.getAttribute('data-f'); if ((f === 'fb') !== (S.filter === 'fb')) S.sel = null; S.filter = f; S.compose = false; updateAdminView(); },
    fbApp: function (el) { S.fbApp = el.getAttribute('data-app') || ''; S.sel = null; updateAdminView(); },
    fbOpen: function (el) {
      var id = el.getAttribute('data-id'), f = fbById(id); if (!f) return;
      S.sel = id; S.compose = false;
      if (!f.read) { fbPatch(id, function (x) { x.read = now(); }); api({ action: 'msgAdminFbAct', atk: S.atk, op: 'read', ids: [id] }).then(function (j) { S.rev = j.rev || S.rev; }).catch(function () {}); }
      else updateAdminView();
    },
    fbRead: function () { var id = S.sel; if (!id) return; fbPatch(id, function (x) { x.read = now(); }); fbOp('read', [id]); },
    fbUnread: function () { var id = S.sel; if (!id) return; fbPatch(id, function (x) { x.read = 0; }); S.sel = null; fbOp('unread', [id]); },
    fbDel: function () {
      var id = S.sel, f = fbById(id); if (!f) return;
      if (!global.confirm('이 의견을 지울까요?\n「' + String(f.text || '').slice(0, 40) + '」\n(목록에서 사라지고, 시트에는 「삭제」 표시만 남아요)')) return;
      S.fb = S.fb.filter(function (x) { return x.id !== id; }); S.fbUnread = S.fb.filter(function (y) { return !y.read; }).length; S.sel = null; setBadge(); updateAdminView(); fbOp('delete', [id]);
    },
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
  var dnP = null;
  function loadDevNote() {
    try { if (dnP || !global.JMAdminMode || !JMAdminMode.on()) return; } catch (e) { return; }
    dnP = new Promise(function (ok, no) { var sc = document.createElement('script'); sc.src = 'js/devnote-admin.js' + (global.APP_V ? '?v=' + global.APP_V : ''); sc.onload = ok; sc.onerror = function () { dnP = null; no(new Error('devnote')); }; document.head.appendChild(sc); });
    dnP.then(function () { try { JMDevNote.reload(); } catch (e) {} }, function () {});
  }
  // 선생님 프로그램 갤러리 승인 팝업·관리 화면 「갤러리」 탭(js/gallery-admin.js, css 는 그 파일이 스스로 불러와요): 관리자 모드 기기(또는 ?mockgalleryadmin 시험)에서만 불러와요
  var gaP = null;
  function loadGalleryAdmin() {
    try { if (gaP) return; if (!(/[?&]mockgalleryadmin(=|&|$)/.test(location.search) || (global.JMAdminMode && JMAdminMode.on()))) return; } catch (e) { return; }
    gaP = new Promise(function (ok, no) { var sc = document.createElement('script'); sc.src = 'js/gallery-admin.js' + (global.APP_V ? '?v=' + global.APP_V : ''); sc.onload = ok; sc.onerror = function () { gaP = null; no(new Error('gallery-admin')); }; document.head.appendChild(sc); });
    gaP.then(function () {}, function () {});
  }
  function boot() {
    loadAdmin(); loadMy(); setBadge();
    if (QUIET) autoClass(); else if (SCH) { if (base() && !tour()) schoolProbe().catch(function () {}).then(function () { autoClass(); if (S.root && S.view === 'home') render(); }); } else autoClass();
    global.addEventListener('jm-class-change', function () { setTimeout(autoClass, 200); }); // 담임·교과 저장(시간표의 jm-tt-class 도 여기로 모여요)
    if (!global.JMClassUser) global.addEventListener('jm-tt-class', function () { setTimeout(autoClass, 200); });
    // 화면이 다시 보이거나 창이 포커스를 받으면(20초 이상 지났을 때) 가볍게 확인
    var gap = function (ms) { return QUIET && !S.admin ? QUIET_GAP : ms; };
    function onFocus() { if (!document.hidden && now() - S.lastPoll > gap(FOCUS_GAP) && available()) poll(true); }
    document.addEventListener('visibilitychange', onFocus); global.addEventListener('focus', onFocus);
    if (global.JMPollPlan) JMPollPlan.onWake('msg', function (why) { if (!available()) return; if (why !== 'config' && now() - S.lastPoll > gap(15000)) poll(true); schedule(); }); // 만질 때·다시 보일 때 바로 한 번
    if (available()) { setTimeout(function () { if (!QUIET || !S.lastPoll) poll(true); }, 4000); schedule(); }
    // 관리자 모드 기기에서만 업데이트 노트 초안 승인 팝업(js/devnote-admin.js)을 불러와요(일반 기기는 이 파일도 초안도 받지 않아요)
    loadDevNote(); global.addEventListener('jm-admin-mode', loadDevNote);
    loadGalleryAdmin(); global.addEventListener('jm-admin-mode', loadGalleryAdmin);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  global.MsgBox = {
    mount: mount, unmount: unmount, available: available, forgetAuto: forgetAuto, isAdmin: function () { return S.admin; },
    signOut: function () { loadAdmin(); if (S.admin) { adminLogout(); schedule(); } }, // 관리 화면 「이 기기에서 로그아웃」(admin.js): 열쇠를 이 기기와 서버에서 지워요
    badge: function () { return (S.admin ? S.unread + (S.fbUnread || 0) : newReplies().length) + unreadNotes().length; }, poll: function () { poll(true); },
    diag: function () { return { api: base() === 'mock' ? 'mock' : (base() ? 'server' : ''), admin: S.admin, atkExp: +lsGet('atkExp') || 0, registered: S.my.registered, lastPoll: S.lastPoll, nextPoll: S.nextPoll || 0, every: S.every || 0, offline: S.offline, noteOld: S.noteOld }; },
    // 개발자 노트: 승인 팝업(devnote-admin.js)이 쓰는 문
    note: { recheck: function () { S.noteOld = false; S.nrev = ''; return refreshNotes(true); }, send: noteSend, refresh: function () { return refreshNotes(true); }, list: function () { return S.notes.slice(); }, loaded: function () { return S.noteLoaded; }, old: function () { return S.noteOld; },
      adminKey: adminKey, login: function (pin) { return adminLogin(pin).then(function () { schedule(); setBadge(); }); }, view: noteView, html: noteHtml, friendly: friendly },
    _state: S
  };
})(window);
