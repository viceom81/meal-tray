/*
 * error-report.js — 교실 화면에서 난 코드 오류를 자동으로 모아요(2026-12-22)
 *
 * 무엇을: window 의 error · unhandledrejection 을 잡아 「앱 의견」 접수 경로(소식 웹 앱 msgFeedback — 고장 신고(js/school.js reportFail)와 같은 길)로 보내요.
 *   지금 배포된 서버가 받는 모양 그대로예요(app '오류수집' · kind 'bug' · title · message · page · ua · ts · dev · school).
 *   새 서버(Code.gs errReport_)는 app 이 '오류수집' 인 글을 시트 탭 「오류수집」에 따로 쌓아요(메일 알림 없음). 옛 서버는 「앱의견」 탭에 쌓아요(메시지함 관리자 화면 「앱 의견」에 보여요).
 * 보내는 것(이것뿐): 오류 글 · 파일:줄 · 판 번호(APP_V) · 학교 id · 화면 크기 · 기기 종류(phone/tablet/pc).
 * 안 보내는 것: 반 이름 · 별칭 · 주소 뒤 물음표 값 · localStorage 내용 · 호출 순서 전체(stack) · 브라우저 정보 원문.
 * 폭주 막기: 같은 오류는 기기당 하루 1번 · 기기당 하루 10건 · 한 번 연 화면(세션)당 5건 · 서버 규칙(같은 기기 1분 1번)에 맞춰 61초 간격.
 * 버리는 것: 다른 출처 스크립트의 「Script error.」 · 확장 프로그램 · 우리 사이트 파일이 아닌 곳에서 난 오류 · 인터넷 끊김류(Failed to fetch 등).
 * 끄기: 설정의 「반별 사용 통계 보내기」를 끄면 오류도 보내지 않아요. 둘러보기(?tour) · 점검용 주소(?date= ?time= ?state= …) · 자동 조작 브라우저에서도 안 보내요.
 * 실패해도 조용히: 보내기가 안 되면 아무 표시 없이 넘어가요(화면 동작에 영향 없음).
 * 시험: node weather/test/errreport/errreport.test.mjs
 */
(function (root) {
  'use strict';
  var APP = '오류수집', DAY_CAP = 10, SESSION_CAP = 5, GAP = 61000, KEY = 'jm.err.thr', DEV_KEY = 'jm.fail.dev', STAT_KEY = 'jm-weather.cstat.v1';
  var TEST_KEYS = ['date', 'time', 'envmock', 'state', 'phase', 'env', 'admin', 'day', 'tour', 'guest', 'stats', 'mockgallery'];
  var NOISE = /Failed to fetch|NetworkError|Load failed|network error|AbortError|The operation was aborted|ResizeObserver loop|Loading chunk|인터넷/i;

  var Core = {
    APP: APP, DAY_CAP: DAY_CAP, SESSION_CAP: SESSION_CAP,
    /** 오류 글 다듬기: 주소는 물음표 앞까지만, 「3학년 2반」 같은 반 표시는 가리고, 160자까지 */
    cleanMsg: function (m) {
      var s = String(m == null ? '' : m).replace(/[\u0000-\u001F\u007F]/g, ' ');
      s = s.replace(/(https?:\/\/[^\s?#'")]+)[?#][^\s'")]*/g, '$1').replace(/\d+\s*학년\s*\d+\s*반/g, '(반)').replace(/\s+/g, ' ').trim();
      return s.slice(0, 160);
    },
    /** 파일 주소 → 우리 사이트 안 경로만(물음표 뒤 버림). 우리 사이트가 아니면 ''(= 버려요) */
    cleanFile: function (url, origin) {
      var u = String(url || '');
      if (!origin || u.indexOf(origin + '/') !== 0) return '';
      u = u.slice(origin.length).split(/[?#]/)[0];
      return /^\/[A-Za-z0-9._~\/%-]{1,160}$/.test(u) ? u : '';
    },
    /** 호출 순서 글(stack)에서 우리 사이트 첫 위치만 뽑아요 → { file, line } 또는 null */
    fromStack: function (stack, origin) {
      var re = /(https?:\/\/[^\s)]+?):(\d+):\d+/g, m, s = String(stack || '');
      while ((m = re.exec(s))) { var f = Core.cleanFile(m[1], origin); if (f) return { file: f, line: +m[2] || 0 }; }
      return null;
    },
    /** 이벤트 → { msg, file, line } 또는 null(버림) */
    pick: function (ev, origin) {
      ev = ev || {};
      var msg, file = '', line = 0, at;
      if (ev.type === 'unhandledrejection') {
        var r = ev.reason;
        if (!r || typeof r !== 'object' || !r.stack) return null; // 어디서 났는지 모르는 약속 실패는 버려요
        msg = (r.name ? r.name + ': ' : '') + (r.message || '');
        at = Core.fromStack(r.stack, origin); if (!at) return null;
        file = at.file; line = at.line;
      } else {
        msg = ev.message || (ev.error && ev.error.message) || '';
        if (!msg || /^Script error\.?$/i.test(String(msg).trim())) return null; // 다른 출처 스크립트: 내용을 알 수 없어요
        file = Core.cleanFile(ev.filename, origin); line = +ev.lineno || 0;
        if (!file) { at = Core.fromStack(ev.error && ev.error.stack, origin); if (!at) return null; file = at.file; line = at.line; } // 확장 프로그램·바깥 스크립트
      }
      msg = Core.cleanMsg(msg);
      if (!msg || NOISE.test(msg)) return null;
      return { msg: msg, file: file, line: line };
    },
    /** 짧은 지문(같은 오류 묶기용) */
    hash: function (s) { var h = 5381, i; s = String(s); for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); },
    /** 하루 한도: thr = { d:'YYYY-M-D', n, k:{지문:1} } → { ok, thr, why } */
    allow: function (thr, key, day) {
      thr = thr && typeof thr === 'object' ? thr : {};
      if (thr.d !== day || !thr.k || typeof thr.k !== 'object') thr = { d: day, n: 0, k: {} };
      if (thr.k[key]) return { ok: false, thr: thr, why: 'same' };
      if ((thr.n || 0) >= DAY_CAP) return { ok: false, thr: thr, why: 'day-cap' };
      thr.k[key] = 1; thr.n = (thr.n || 0) + 1;
      return { ok: true, thr: thr, why: '' };
    },
    /** 보내지 않는 까닭(없으면 '') */
    skipFor: function (o) {
      o = o || {};
      if (o.tour) return 'tour';
      if (!o.api) return 'noapi';
      if (o.statsOff) return 'off';
      if (o.webdriver) return 'webdriver';
      var q = o.query, i;
      if (q) for (i = 0; i < TEST_KEYS.length; i++) if (q.has(TEST_KEYS[i])) return 'test';
      return '';
    },
    deviceKind: function (ua) { ua = String(ua || ''); if (/iPad|Tablet|Android(?!.*Mobi)/i.test(ua)) return 'tablet'; if (/Mobi|iPhone|Android/i.test(ua)) return 'phone'; return ua ? 'pc' : 'unknown'; },
    /** 서버로 보낼 본문(지금 서버의 msgFeedback 모양 그대로 + 새 서버가 읽는 err 묶음. 옛 서버는 err 를 그냥 지나쳐요) */
    body: function (o) {
      o = o || {};
      var school = /^[a-z][a-z0-9_-]{0,23}$/.test(String(o.school || '')) ? String(o.school) : '';
      var ver = /^[0-9A-Za-z._-]{1,24}$/.test(String(o.ver || '')) ? String(o.ver) : '?';
      var scr = (+o.w || 0) + 'x' + (+o.h || 0), dev = Core.deviceKind(o.ua);
      var where = o.file + ':' + (+o.line || 0);
      var msg = ['오류(자동 수집)', '글: ' + o.msg, '위치: ' + where, '판: ' + ver, '학교: ' + (school || '(기본)'), '화면: ' + scr, '기기: ' + dev].join('\n');
      return { action: 'msgFeedback', app: APP, kind: 'bug', title: ('[오류] ' + where).slice(0, 60), message: msg, contact: '', page: String(o.page || '').split(/[?#]/)[0].slice(0, 200), ua: dev, ts: +o.now || Date.now(), dev: o.dev || '', school: school || undefined, website: '',
        err: { m: o.msg, f: o.file, l: +o.line || 0, v: ver, s: scr, k: dev } };
    }
  };

  if (typeof module !== 'undefined' && module.exports) { module.exports = Core; return; }
  var W = root;
  if (!W || !W.addEventListener || W.JMErrorReport) return;

  var sent = 0, queue = [], timer = 0, lastAt = 0;
  function lsGet(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { W.localStorage.setItem(k, v); } catch (e) {} }
  function json(k) { try { return JSON.parse(lsGet(k) || 'null'); } catch (e) { return null; } }
  function api() {
    try {
      var u = String((W.JMSchool && W.JMSchool.get && W.JMSchool.get('servers.msgApiUrl', '')) || '').trim();
      return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u) ? u : '';
    } catch (e) { return ''; }
  }
  function statsOff() { var st = json(STAT_KEY); return !!(st && st.off === 1); } // 설정 「반별 사용 통계 보내기」가 꺼져 있으면 오류도 안 보내요
  function devId() {
    var d = lsGet(DEV_KEY);
    if (!/^[a-z0-9]{16,40}$/.test(d || '')) {
      var cs = 'abcdefghijklmnopqrstuvwxyz0123456789', a = [], k;
      try { var u = new Uint8Array(24); W.crypto.getRandomValues(u); for (k = 0; k < 24; k++) a.push(cs[u[k] % 36]); } catch (e) { a = []; for (k = 0; k < 24; k++) a.push(cs[Math.floor(Math.random() * 36)]); }
      d = a.join(''); lsSet(DEV_KEY, d);
    }
    return d;
  }
  function skip() {
    var q = null; try { q = new URLSearchParams(W.location.search); } catch (e) {}
    return Core.skipFor({ tour: !!(W.JMTour && W.JMTour.on) || !!(W.JMSchool && W.JMSchool.invalid), api: api(), statsOff: statsOff(), webdriver: !!(W.navigator && W.navigator.webdriver), query: q });
  }
  function pump() {
    try {
      clearTimeout(timer); timer = 0;
      if (!queue.length) return;
      if (W.navigator && W.navigator.onLine === false) { queue = []; return; } // 인터넷이 끊겼으면 버려요(다음에 또 나면 그때 가요)
      var wait = GAP - (Date.now() - lastAt);
      if (wait > 0) { timer = setTimeout(pump, wait + 200); return; }
      var u = api(), b = queue.shift(); if (!u) { queue = []; return; }
      lastAt = Date.now();
      W.fetch(u, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(b) }).then(function () {}, function () {}); // 답은 보지 않아요(실패해도 조용히)
      if (queue.length) timer = setTimeout(pump, GAP + 200);
    } catch (e) {}
  }
  function handle(ev) {
    try {
      if (sent >= SESSION_CAP) return 'session-cap';
      var p = Core.pick(ev, W.location.origin); if (!p) return 'drop';
      var why = skip(); if (why) return why;
      var d = new Date(Date.now() + 9 * 3600000), day = d.getUTCFullYear() + '-' + (d.getUTCMonth() + 1) + '-' + d.getUTCDate();
      var r = Core.allow(json(KEY), Core.hash(p.file + ':' + p.line + '|' + p.msg), day);
      if (!r.ok) return r.why;
      lsSet(KEY, JSON.stringify(r.thr));
      sent++;
      queue.push(Core.body({ msg: p.msg, file: p.file, line: p.line, ver: W.APP_V, school: W.JMSchool && W.JMSchool.id, w: W.innerWidth, h: W.innerHeight, ua: W.navigator && W.navigator.userAgent, page: W.location.origin + W.location.pathname, now: Date.now(), dev: devId() }));
      pump();
      return '';
    } catch (e) { return 'error'; }
  }
  W.addEventListener('error', function (ev) { handle(ev); });
  W.addEventListener('unhandledrejection', function (ev) { handle(ev); });
  W.JMErrorReport = { _core: Core, _handle: handle, _skip: skip };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
