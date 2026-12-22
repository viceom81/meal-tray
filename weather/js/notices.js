/*
 * notices.js — '정문 소식' 선생님 안내(구글 시트 + Apps Script 웹 앱) 받기 · 학사일정과 합치기
 * ------------------------------------------------------------
 * ※ 이 저장소는 공개예요. 교사용 안내·이름·비밀번호는 여기에 절대 적지 않아요.
 *   안내는 학교 구글 시트에만 있고, 웹 앱이 비밀번호를 확인한 뒤에만 교사용 줄을 내보내요.
 * - 웹 앱 주소: config.js 의 notices.apiUrl, 또는 관리자 화면에서 넣으면 그 기기(localStorage)에만 저장
 * - 주소가 없으면 아무것도 부르지 않고 학사일정만 보여요(오류 없음).
 * - 보기: 학생용(기본) / 교사용(교사 비밀번호를 한 번 넣으면 그 기기에 기억), 과정(전체·초등·초저·중학·고등·전공)
 * - 받은 안내는 30분 동안 브라우저에 보관해요.
 */
(function (global) {
  'use strict';
  var CFG = (global.WEATHER_CONFIG && global.WEATHER_CONFIG.notices) || {};
  var LS = 'jm-weather.notices.';
  var COURSES = ['전체', '초등', '초저', '중학', '고등', '전공'];
  var NEIS_COURSE = { '전체': '', '초등': '초등학교', '초저': '초등학교', '중학': '중학교', '고등': '고등학교', '전공': '전공과' };
  var WD = ['일', '월', '화', '수', '목', '금', '토'];

  function lsGet(k, d) { try { var v = localStorage.getItem(LS + k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { if (v == null || v === '') localStorage.removeItem(LS + k); else localStorage.setItem(LS + k, v); } catch (e) {} }

  // 웹 앱 주소는 https 만(시험용으로 이 컴퓨터 주소 http://127.0.0.1·localhost 는 허용)
  function validUrl(u) {
    u = String(u || '').trim();
    return /^https:\/\/[^\s"'<>]+$/.test(u) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/[^\s"'<>]*$/.test(u) ? u : '';
  }
  // 교사용 비밀번호는 이 탭이 열려 있는 동안만(sessionStorage) 기억해요. 예전에 기기(localStorage)에 남긴 값은 한 번 옮기고 지워요.
  function tpinGet() {
    var v = ''; try { v = sessionStorage.getItem(LS + 'tpin') || ''; } catch (e) {}
    var old = lsGet('tpin', ''); if (old) { lsSet('tpin', ''); if (!v) { v = old; tpinSet(v); } }
    return v;
  }
  function tpinSet(v) { try { if (v) sessionStorage.setItem(LS + 'tpin', v); else sessionStorage.removeItem(LS + 'tpin'); } catch (e) {} lsSet('tpin', ''); }
  // 기기 표시(아무 뜻 없는 난수): 서버가 「비밀번호 틀린 횟수」를 기기별로 세는 데만 써요(다른 기기가 틀려도 이 기기는 안 잠기게)
  function devId() {
    var d = lsGet('dev', '');
    if (!/^[a-z0-9]{16,40}$/.test(d)) {
      d = ''; try { var a = new Uint8Array(12); crypto.getRandomValues(a); for (var i = 0; i < a.length; i++) d += (a[i] < 16 ? '0' : '') + a[i].toString(16); } catch (e) { d = ''; }
      if (!d) d = (Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + '0000000000000000').slice(0, 24);
      lsSet('dev', d);
    }
    return d;
  }
  function apiUrl() { return validUrl(lsGet('api', '')) || validUrl(CFG.apiUrl); }
  function setApiUrl(u) { var v = validUrl(u); lsSet('api', v); clearCache(); return v; }

  function view() {
    var m = lsGet('mode', 'student'), c = lsGet('course', CFG.course || '초등');
    if (COURSES.indexOf(c) < 0) c = '초등';
    if (m === 'teacher' && !tpinGet()) m = 'student';
    return { mode: m === 'teacher' ? 'teacher' : 'student', course: c };
  }
  function setCourse(c) { if (COURSES.indexOf(c) >= 0) { lsSet('course', c); clearCache(); } }
  function setStudent() { lsSet('mode', 'student'); tpinSet(''); clearCache(); }
  function setTeacher(pin) { lsSet('mode', 'teacher'); tpinSet(pin); clearCache(); }
  function maxItems() { var n = parseInt(lsGet('max', ''), 10) || CFG.maxItems || 6; return Math.max(1, Math.min(12, n)); }
  function setMaxItems(n) { n = parseInt(n, 10); lsSet('max', n > 0 ? String(Math.min(12, n)) : ''); }
  var TTL = (CFG.cacheMinutes || 30) * 60000, DAYS = CFG.days || 40;

  // ── 웹 앱 부르기: fetch(Apps Script 는 googleusercontent 로 넘겨 주고 CORS 를 허용해요) → 안 되면 JSONP ──
  //    비밀번호가 없는 읽기(학생용 소식 등)는 예전 그대로 GET 이에요. 비밀번호가 있는 읽기만 아래 pinGet 으로 가요.
  function qs(o) { return Object.keys(o).filter(function (k) { return o[k] != null && o[k] !== ''; }).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(o[k]); }).join('&'); }
  function jsonp(url, ms) {
    return new Promise(function (ok, no) {
      var name = '__jmNotice' + Date.now() + Math.floor(Math.random() * 1000), s = document.createElement('script'), t;
      function done() { clearTimeout(t); try { delete global[name]; } catch (e) { global[name] = undefined; } if (s.parentNode) s.parentNode.removeChild(s); }
      global[name] = function (j) { done(); ok(j); };
      s.onerror = function () { done(); no(new Error('jsonp')); };
      t = setTimeout(function () { done(); no(new Error('timeout')); }, ms || 15000);
      s.src = url + (url.indexOf('?') < 0 ? '?' : '&') + 'callback=' + name;
      document.head.appendChild(s);
    });
  }
  function withTimeout(p, ms) { return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(new Error('timeout')); }, ms); })]); }
  function urlGet(u, params) {
    var url = u + (u.indexOf('?') < 0 ? '?' : '&') + qs(params);
    return withTimeout(fetch(url, { cache: 'no-store', redirect: 'follow' }), 15000)
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .catch(function (e) { if (e && e.code) throw e; return jsonp(url, 15000); });
  }
  // 본문으로 보내기: text/plain → 브라우저 사전 확인(preflight) 없이 보내져요. Apps Script 는 e.postData.contents 로 받아요.
  //   Apps Script 웹 앱은 302 로 googleusercontent 에 넘겨 주고 거기서 CORS 를 허용해서(redirect:'follow') 답을 읽을 수 있어요
  //   (시트 저장·메시지함이 이미 이 방식으로 답을 읽어요. 답을 못 읽는 no-cors 는 쓰지 않아요).
  function rawPost(u, body, ms) {
    return withTimeout(fetch(u, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }), ms || 30000)
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  /* 비밀번호가 들어가는 읽기는 주소(GET) 대신 본문(POST)으로(2026-12-22) — 주소에 실으면 방문 기록·서버 기록에 번호가 남을 수 있어요.
     ① 먼저 번호 없이 「이 서버가 본문 읽기(read)를 아는지」 물어요: POST { action:'msgCaps' } (주소마다 한 번, 6시간 기억 · 이 탭의 기억에만).
     ② 안다 → POST { action:'read', q:{…}, dev }.  ③ 모른다(다시 배포하기 전의 옛 서버)·물어보기가 실패했다 → 예전처럼 GET 한 번.
     옛 서버는 read 를 몰라서 「비밀번호가 틀렸다」로 세어 버리기 때문에, 번호를 실은 POST 를 무턱대고 먼저 보내지 않아요(잠금이 걸릴 수 있어서). */
  var CAPS = {}, CAPS_MS = 6 * 3600000;
  function readCaps(u) {
    var c = CAPS[u];
    if (c && Date.now() - c.at < CAPS_MS) return c.p;
    c = CAPS[u] = { at: Date.now(), p: null };
    c.p = rawPost(u, { action: 'msgCaps' }, 8000).then(function (j) { return !!(j && j.ok === true && j.caps && j.caps.read); },
      function () { if (CAPS[u] === c) delete CAPS[u]; return false; }); // 연결 실패는 기억하지 않아요(다음에 다시 물어요)
    return c.p;
  }
  function pinGet(u, params) {
    return readCaps(u).then(function (ok) {
      if (!ok) return urlGet(u, params);
      return rawPost(u, { action: 'read', q: params, dev: params.dev }, 20000).then(function (j) {
        if (j && j.ok === false && j.error === 'action') { delete CAPS[u]; return urlGet(u, params); } // 서버가 옛 판으로 되돌아갔을 때
        return j; // 답이 왔으면(맞든 틀리든) 그대로 — 틀렸다고 GET 으로 한 번 더 보내면 틀린 횟수가 두 번 세어져요
      }, function () { return urlGet(u, params); });
    });
  }
  function get(params, base) {
    var u = validUrl(base) || apiUrl();
    if (!u) return Promise.reject(Object.assign(new Error('소식 웹 앱 주소가 아직 없어요.'), { code: 'noapi' }));
    if (params && params.pin && !params.dev) params = Object.assign({}, params, { dev: devId() });
    if (params && params.pin) return pinGet(u, params);
    return urlGet(u, params);
  }
  function post(body, base) {
    var u = validUrl(base) || apiUrl();
    if (!u) return Promise.reject(Object.assign(new Error('소식 웹 앱 주소가 아직 없어요.'), { code: 'noapi' }));
    if (body && body.pin && !body.dev) body = Object.assign({}, body, { dev: devId() });
    return rawPost(u, body, 30000);
  }

  // ── 받은 안내 보관(30분) ──
  function cacheKey(v) { return apiUrl() + '|' + v.mode + '|' + v.course; }
  function readCache(k, any) { try { var c = JSON.parse(lsGet('cache', 'null')); if (c && c.key === k && (any || Date.now() - c.at < TTL)) return c.data; } catch (e) {} return null; }
  function clearCache() { lsSet('cache', ''); }

  // ── 저장소에 적어 둔 학생용 행사 안내(config.js notices.staticItems) ──
  // 웹 앱 주소가 없어도(또는 시트에 아직 없어도) 전광판에 나와요. 학생에게 보여도 되는 문장만 적어요(교사용·담당자 이름 없음).
  // { start:'YYYYMMDD', end?, title, body, ahead? } — ahead: 며칠 전부터 보일지(기본 7). 날짜가 지나면 저절로 빠져요.
  function staticItems(today) {
    var t = ymd(today || new Date());
    return (CFG.staticItems || []).map(function (e) {
      var end = e.end || e.start, d = e.start <= t ? 0 : diff(t, e.start);
      if (end < t || d > (e.ahead == null ? 7 : e.ahead)) return null;
      return { start: e.start, end: end, title: e.title, text: (d <= 0 ? '오늘 ' : '') + e.body, static: true };
    }).filter(Boolean);
  }
  function withStatic(r, today) {
    var have = (r.items || []).map(function (it) { return key(it.title || it.text); });
    var HE = global.JMSchoolEvents; // 이름이 조금 달라도(지진교육 ↔ 특수학교 찾아가는 지진교육) 같은 날 같은 행사면 시트 쪽만
    var add = staticItems(today).filter(function (it) {
      if (HE && (r.items || []).some(function (x) { return x && (x.end || x.start) >= it.start && x.start <= it.end && (HE.same(x.title || x.text, it.title) || HE.same(x.text, it.title)); })) return false;
      return !have.some(function (h) { return h && (h.indexOf(key(it.title)) >= 0 || key(it.title).indexOf(h) >= 0); });
    });
    if (add.length) r.items = (r.items || []).concat(add);
    // 오늘의 특별 안내판(js/today-board.js)이 걸려 있는 동안의 한 줄: 맨 앞에 넣어서 같은 행사 줄(시트·저장소) 대신 이 줄이 보여요
    var TB = global.JMTodayBoard, tb = [];
    try { tb = TB && TB.ledItems ? TB.ledItems(today) : []; } catch (e) { tb = []; }
    if (tb.length) {
      r.items = tb.concat((r.items || []).filter(function (x) { return !(x && x.static && HE && tb.some(function (y) { return HE.same(x.title || x.text, y.title); })); }));
    }
    return r;
  }

  // 안내 불러오기 → { configured, mode, course, items:[…] }
  function load(today) { return loadRaw().then(function (r) { return withStatic(r, today || new Date()); }); }
  function loadRaw() {
    var v = view(), base = { configured: !!apiUrl(), mode: v.mode, course: v.course, items: [] };
    if (!base.configured) return Promise.resolve(base);
    var k = cacheKey(v), hit = readCache(k);
    if (hit) return Promise.resolve(Object.assign(base, { items: hit, cached: true }));
    var p = { mode: v.mode, course: v.course, days: DAYS };
    if (v.mode === 'teacher') p.pin = tpinGet();
    return get(p).then(function (j) {
      if (j && j.ok === false && j.error === 'pin' && v.mode === 'teacher') { // 비밀번호가 바뀌었으면 학생용으로
        setStudent(); return loadRaw().then(function (r) { r.pinReset = true; return r; });
      }
      if (!j || j.ok === false || !Array.isArray(j.items)) throw new Error((j && j.message) || '안내 형식이 달라요');
      var items = j.items.filter(function (it) { return it && /^\d{8}$/.test(it.start || ''); });
      try { localStorage.setItem(LS + 'cache', JSON.stringify({ key: k, at: Date.now(), data: items })); } catch (e) {}
      return Object.assign(base, { items: items });
    }).catch(function (e) {
      console.warn('[정문 소식] 선생님 안내를 받지 못했어요(학사일정만 보여요):', e && e.message);
      var old = readCache(k, true);
      return Object.assign(base, { items: old || [], stale: !!old, error: e && e.message });
    });
  }

  // 교사 비밀번호 확인(맞으면 그 기기에 기억)
  function verifyTeacher(pin) {
    return get({ mode: 'teacher', pin: pin, days: 1 }).then(function (j) {
      if (j && j.ok) { setTeacher(pin); return { ok: true }; }
      return { ok: false, message: (j && j.message) || '비밀번호가 맞지 않아요.' };
    });
  }

  // ── 학사일정 + 선생님 안내 합치기: 오늘 → 내일 → 며칠 뒤 순서, 겹치면 하나만 ──
  function key(s) { return String(s || '').replace(/[\s·.,!?~()\[\]'"-]/g, ''); }
  function pd(s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
  function ymd(d) { return d.getFullYear() + (d.getMonth() < 9 ? '0' : '') + (d.getMonth() + 1) + (d.getDate() < 10 ? '0' : '') + d.getDate(); }
  function diff(a, b) { return Math.round((pd(b) - pd(a)) / 86400000); }
  function shortDate(s) { var d = pd(s); return (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ')'; }
  function studentLine(text, d, start) {
    if (d <= 0 || /^(오늘|이번 ?주)/.test(text)) return text;
    if (d === 1) return /^내일/.test(text) ? text : '내일 ' + text;
    var m = pd(start);
    if (d === 3 && m.getDay() === 1) return /^다음 ?주/.test(text) ? text : '다음 주 월요일 ' + text.replace(/^내일 ?/, ''); // 금요일 → 다음 주 월요일
    return (m.getMonth() + 1) + '월 ' + m.getDate() + '일 ' + WD[m.getDay()] + '요일 ' + text;
  }

  /**
   * merge(neisEvents, noticeItems, today, opts) → [{ text, teacher:boolean }]
   * neisEvents: News 의 events([{ymd,name,kind}]), noticeItems: load().items, opts: { mode, max }
   */
  function merge(events, items, today, opts) {
    opts = opts || {};
    var t = ymd(today), max = opts.max || maxItems(), teacherMode = opts.mode === 'teacher';
    var rows = [], noticeKeys = [];
    (items || []).forEach(function (it, i) {
      var end = it.end || it.start;
      if (end < t) return;
      var d = it.start <= t ? 0 : diff(t, it.start);
      var kText = key(it.text), kTitle = key(it.title);
      noticeKeys.push({ s: it.start, e: end, keys: [kText, kTitle].filter(Boolean), title: it.title || '' });
      if (it.text) rows.push({ d: d, o: 1, i: i, text: studentLine(it.text, d, it.start), teacher: false });
      if (teacherMode && it.teacherText) {
        var kp = key(it.place).replace(/[,，]/g, ''), kt = key(it.teacherText).replace(/[,，]/g, '');
        var extra = it.place && kt.indexOf(kp) < 0 ? ' · ' + it.place : ''; // 문구 안에 이미 있으면 덧붙이지 않아요
        rows.push({ d: d, o: 2, i: i, text: (d <= 0 ? '오늘 ' : shortDate(it.start) + ' ') + it.teacherText + extra, teacher: true });
      }
    });
    (events || []).forEach(function (e, i) {
      var line = global.News && global.News.lineFor ? global.News.lineFor(e, today) : null;
      if (!line) return;
      var ke = key(e.name);
      var HE = global.JMSchoolEvents;
      var dup = noticeKeys.some(function (n) { return e.ymd >= n.s && e.ymd <= n.e && (n.keys.some(function (k) { return k && (k.indexOf(ke) >= 0 || ke.indexOf(k) >= 0); }) || (HE && n.title && HE.same(n.title, e.name))); });
      if (dup) return; // 선생님이 따로 적은 안내가 있으면 그것만
      rows.push({ d: diff(t, e.ymd), o: 0, i: i, text: line, teacher: false });
    });
    rows.sort(function (a, b) { return a.d - b.d || a.o - b.o || a.i - b.i; });
    var seen = {}, out = [{ text: global.News && global.News.todayLine ? global.News.todayLine(today) : '오늘은 ' + (today.getMonth() + 1) + '월 ' + today.getDate() + '일이에요', teacher: false }];
    rows.forEach(function (r) {
      if (out.length >= max + 1) return;
      var k = (r.teacher ? 'T' : 'S') + key(r.text); if (seen[k]) return; seen[k] = true;
      out.push({ text: r.text, teacher: r.teacher });
    });
    return out;
  }

  global.Notices = {
    COURSES: COURSES, NEIS_COURSE: NEIS_COURSE,
    devId: devId, teacherPin: tpinGet, apiUrl: apiUrl, setApiUrl: setApiUrl, validUrl: validUrl,
    view: view, setCourse: setCourse, setStudent: setStudent, verifyTeacher: verifyTeacher,
    maxItems: maxItems, setMaxItems: setMaxItems, days: DAYS,
    load: load, merge: merge, staticItems: staticItems, get: get, post: post, clearCache: clearCache
  };
})(window);
