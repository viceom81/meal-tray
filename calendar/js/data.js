/*
 * data.js — 오늘의 달력 자료: 나이스 학사일정(SchoolSchedule) · 우리 반(학부·학년) · 쉬는 날 · 다가오는 일
 * ------------------------------------------------------------
 * window.JMCalData
 *   load(today, { force }) → Promise<Info>
 *     Info = { source: 'live'|'cache'|'stale'|'none', cls, course, events:[Ev], days:{ymd:[Ev]}, off:{ymd:'이름'} }
 *     Ev   = { name, kind, type, start:'YYYYMMDD', end:'YYYYMMDD', off:bool, from:'neis'|'class'|'base' }
 *   upcoming(info, today, n, maxDays) → [Ev + { dday, ongoing, badge, short, say }]
 *   eventsOn(info, date) · offName(info, date) · classInfo() · settings() · saveSettings(s)
 *
 * - 열쇠 없이(샘플 모드) 부르면 나이스는 한 번에 5줄만 줘요 → 기간을 반으로 나눠 가며 모두 받아요(시간표 페이지와 같은 방식).
 * - 달마다 이 브라우저에 보관해요(이번 달·앞으로 30분, 지난 달 7일 — 못 받으면 마지막 성공 값). 상황판 시간표의 학사일정 보관과 따로예요(학년 정보까지 담아요).
 * - 우리 반: 상황판·시간표가 쓰는 설정(jm-weather.tt.class)을 그대로 읽어요 → 과정(초·중·고·전공과)으로 받고,
 *   학년 표시(1~6학년 행사 여부)가 있으면 '우리 학년 행사만' 보여 줘요(쉬는 날은 모두에게 보여요).
 * - 방학: 시작한 날부터 다음 개학(식)·시업식·입학식 전날까지(시간표 페이지와 같은 규칙).
 * - 나이스를 못 받고 보관한 것도 없으면, 달력에 정해진 공휴일만 보여 줘요(지어낸 행사는 보여 주지 않아요).
 * 학생 이름·교사 안내는 여기 없어요. 우리 반 일정(생일 등)은 교사가 넣으면 이 브라우저에만 저장돼요.
 */
(function (global) {
  'use strict';
  var API = 'https://open.neis.go.kr/hub/SchoolSchedule';
  var SCP = (global.JMSchool && global.JMSchool.profile) || null; // 여러 학교(../weather/js/school.js): 상황판과 같은 학교
  // 닫힌 실패(2026-12-08): 정문이 아닌 학교는 학교 코드가 없으면 정문 코드(B10/7010457)로 돌아가지 않아요 → closed(나이스를 부르지 않고 공휴일만, 신고는 학교 설정 점검이 보내요)
  var JS = global.JMSchool || null;
  var SCHOOL = JS && JS.ident && SCP ? (function () { var r = JS.ident('calendar'); return r.ok ? { atpt: r.atpt, code: r.code, name: SCP.name || '', level: SCP.level } : { atpt: '', code: '', name: SCP.name || '', level: SCP.level, closed: true }; })()
    : SCP && SCP.code ? { atpt: SCP.atpt || 'B10', code: SCP.code, name: SCP.name || '', level: SCP.level } : { atpt: 'B10', code: '7010457', name: '서울정문학교' };
  function failSoft(code) { try { if (JS && JS.failSoft && !SCHOOL.closed) JS.failSoft('calendar', code, ['calendar']); } catch (e) {} }
  var LS = 'jm-weather.cal.';
  var K_SCHED = LS + 'sched.', K_SET = LS + 'settings.v1';
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var COURSE_NEIS = { '초등': '초등학교', '초저': '초등학교', '중학': '중학교', '고등': '고등학교', '전공과': '전공과', '전공': '전공과', '전체': '' };
  var GRADE_F = ['ONE_GRADE_EVENT_YN', 'TW_GRADE_EVENT_YN', 'THREE_GRADE_EVENT_YN', 'FR_GRADE_EVENT_YN', 'FIV_GRADE_EVENT_YN', 'SIX_GRADE_EVENT_YN'];
  var DEFAULTS = { level: 'easy', steps: { month: true, date: true, weekday: true, yttm: true, cal: true, events: true }, autoNext: true, gradeOnly: true, lineMode: 'always', classEvents: [] };

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function parseYmd(s) { s = String(s).replace(/-/g, ''); return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function addYmd(s, n) { return ymd(addDays(parseYmd(s), n)); }
  function dayDiff(a, b) { return Math.round((parseYmd(b) - parseYmd(a)) / 86400000); } // b - a
  function ymAdd(ym, n) { var d = new Date(+ym.slice(0, 4), +ym.slice(4, 6) - 1 + n, 1); return d.getFullYear() + pad(d.getMonth() + 1); }
  function lastDay(ym) { return new Date(+ym.slice(0, 4), +ym.slice(4, 6), 0).getDate(); }
  function lsGet(k) { try { var v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } }
  function lsRaw(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  // ===== 교사 설정(이 브라우저에만) =====
  function settings() {
    var s = lsGet(K_SET) || {}, o = JSON.parse(JSON.stringify(DEFAULTS));
    Object.keys(s).forEach(function (k) { if (k === 'steps') Object.assign(o.steps, s.steps || {}); else o[k] = s[k]; });
    if (!Array.isArray(o.classEvents)) o.classEvents = [];
    return o;
  }
  function saveSettings(s) { lsSet(K_SET, s); }

  // ===== 우리 반(상황판·시간표 설정을 그대로) =====
  function classInfo() {
    var c = lsGet('jm-weather.tt.class');
    var shared = lsRaw('jm-weather.notices.course') || ((global.WEATHER_CONFIG && global.WEATHER_CONFIG.notices && global.WEATHER_CONFIG.notices.course) || '초등');
    if (c && COURSE_NEIS[c.course] != null && +c.grade > 0) {
      var label = (c.course === '전공과' ? '전공' : c.course.charAt(0)) + c.grade + '-' + c.classNo;
      return { course: c.course, grade: +c.grade, classNo: +c.classNo, neis: COURSE_NEIS[c.course], label: label };
    }
    var n = COURSE_NEIS[shared]; if (n == null) n = '초등학교';
    return { course: shared, grade: 0, classNo: 0, neis: n, label: '' };
  }

  // ===== 행사 종류(그림 고르기) =====
  function classify(name, kind) {
    var n = String(name || '');
    if (/생일/.test(n)) return 'birthday';
    if (/성탄|크리스마스/.test(n)) return 'christmas';
    if (/설날|추석|명절|한가위|구정/.test(n)) return 'festival';
    if (/방학식|개학식|개학|종업식|졸업|입학|시업식|수료|개교기념식/.test(n)) return 'ceremony';
    if (/방학/.test(n)) return 'vacation';
    if (/체험|현장|견학|소풍|수학여행|수련|캠프|나들이/.test(n)) return 'fieldtrip';
    if (/공연|음악회|발표회|학예회|축제|하모니|연주|합창|전시/.test(n)) return 'show';
    if (/운동회|체육대회|체육한마당|스포츠/.test(n)) return 'sports';
    if (kind === '공휴일' || /절$|신정|대체|선거|공휴|현충일|한글날/.test(n)) return 'holiday';
    if (kind === '휴업일' || /휴업|재량|휴일|개교기념/.test(n)) return 'closure';
    return 'event';
  }
  var isCeremony = function (n) { return /식$/.test(n); };
  var isVacation = function (n) { return /방학/.test(n) && !isCeremony(n); };
  var isReopen = function (n) { return /개학|시업식|입학식/.test(n); };
  function isOff(n, k) { return !isCeremony(n) && (/휴업|공휴/.test(k || '') || /휴업|휴일|공휴|대체|개교기념|방학|설날|추석|성탄|신정|절$|현충일|한글날/.test(n)); }

  // ===== 나이스 =====
  function call(from, to, course) {
    if (SCHOOL.closed) return Promise.reject(Object.assign(new Error('학교 정보 없음'), { closed: true })); // 정문 코드로 나가지 않아요
    var key = lsRaw('jm-weather.tt.neisKey') || '';
    if (SCHOOL.level && SCHOOL.level !== 'sps') course = ''; // 일반 학교(초·중·고)는 과정 나누기 없이
    var q = 'Type=json&pIndex=1&pSize=' + (key ? 1000 : 5) + '&ATPT_OFCDC_SC_CODE=' + SCHOOL.atpt + '&SD_SCHUL_CODE=' + SCHOOL.code +
      '&AA_FROM_YMD=' + from + '&AA_TO_YMD=' + to + (course ? '&SCHUL_CRSE_SC_NM=' + encodeURIComponent(course) : '') + (key ? '&KEY=' + encodeURIComponent(key) : '');
    var ac = global.AbortController ? new AbortController() : null, t = ac ? setTimeout(function () { ac.abort(); }, 12000) : 0;
    return fetch(API + '?' + q, ac ? { cache: 'no-cache', signal: ac.signal } : { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('NEIS ' + r.status); return r.json();
    }).then(function (j) {
      clearTimeout(t);
      var s = j.SchoolSchedule;
      if (!s) { var c = j.RESULT && j.RESULT.CODE; if (c === 'INFO-200') return { total: 0, rows: [] }; throw new Error('NEIS ' + (c || '?')); }
      return { total: +s[0].head[0].list_total_count || 0, rows: (s[1] && s[1].row) || [] };
    }, function (e) { clearTimeout(t); throw e; });
  }
  function range(from, to, course, depth) {
    return call(from, to, course).then(function (r) {
      if (r.rows.length >= r.total || from === to || depth > 8) return r.rows;
      var mid = addYmd(from, Math.floor(dayDiff(from, to) / 2)), next = addYmd(mid, 1);
      return range(from, mid, course, depth + 1).then(function (a) { return range(next, to, course, depth + 1).then(function (b) { return a.concat(b); }); });
    });
  }
  function slim(r) {
    var g = GRADE_F.map(function (f) { var v = String(r[f] || '').toUpperCase(); return v === 'Y' ? 'Y' : v === 'N' ? 'N' : '*'; }).join('');
    return { d: r.AA_YMD, n: String(r.EVENT_NM || '').replace(/\s+/g, ' ').trim(), k: r.SBTR_DD_SC_NM || '', g: g };
  }
  var months = {};
  function loadMonth(ym, course, force) {
    var key = course + '|' + ym;
    if (!force && months[key]) return months[key];
    var p = new Promise(function (res, rej) {
      var past = ym < ymd(new Date()).slice(0, 6);
      var c = lsGet(K_SCHED + key);
      if (!force && c && Date.now() - c.at < (past ? 7 * 864e5 : 30 * 60e3)) { res({ rows: c.rows, src: 'cache' }); return; }
      var from = ym + '01', to = ym + pad(lastDay(ym));
      range(from, to, course, 0).then(function (rows) {
        if (!rows.length && course) return range(from, to, '', 0); // 그 과정 일정이 없으면 학교 전체
        return rows;
      }).then(function (rows) {
        rows = rows.map(slim).filter(function (r) { return r.n && !/토요휴업일/.test(r.n) && !/^(일요일|토요일)$/.test(r.n); });
        lsSet(K_SCHED + key, { at: Date.now(), rows: rows });
        res({ rows: rows, src: 'live' });
      }).catch(function (e) {
        if (c && c.rows) res({ rows: c.rows, src: 'stale' }); else { failSoft('fetch'); rej(e); }
      });
    });
    p.catch(function () { delete months[key]; });
    months[key] = p;
    return p;
  }

  // ===== 나이스를 못 받았을 때: 정해진 공휴일만 =====
  // 출처: 한국천문연구원(KASI) 월력요람 · 음양력 대조(astro.kasi.re.kr/life/post/calendarData) — 2028~2035는 월력요항 발표 전이라
  //       음력→양력 환산(설날=음력 1/1, 추석=음력 8/15)과 대체공휴일 규정(일요일·다른 공휴일과 겹치면 다음 첫 평일)으로 계산한 값이에요.
  //       나이스 자료가 있으면 그쪽이 우선이고, 월력요항이 발표되면 이 표를 확인해 고쳐요. (연휴 = 전날·당일·다음날, 대체공휴일은 끝에 붙여요)
  //       2026 추석 연휴(9/24~26)의 토요일은 대체공휴일 대상이 아니라서 9/28은 넣지 않아요(이전 값 정정).
  var LUNAR = { // 음력 공휴일(양력 날짜) — 해마다 여기에 더해요
    2026: [['20260216', '20260218', '설날'], ['20260924', '20260926', '추석']],
    2027: [['20270206', '20270209', '설날'], ['20270914', '20270916', '추석']],
    2028: [['20280126', '20280128', '설날'], ['20281002', '20281005', '추석']], // 추석이 개천절(10/3)과 겹쳐 10/5 대체
    2029: [['20290212', '20290214', '설날'], ['20290921', '20290924', '추석']], // 추석 다음 날이 일요일 → 9/24 대체
    2030: [['20300202', '20300205', '설날'], ['20300911', '20300913', '추석']], // 설날이 일요일 → 2/5 대체
    2031: [['20310122', '20310124', '설날'], ['20310930', '20311002', '추석']],
    2032: [['20320210', '20320212', '설날'], ['20320918', '20320921', '추석']], // 추석이 일요일 → 9/21 대체
    2033: [['20330130', '20330202', '설날'], ['20330907', '20330909', '추석']], // 설날이 일요일 → 2/2 대체
    2034: [['20340218', '20340221', '설날'], ['20340926', '20340928', '추석']], // 설날 다음 날이 일요일 → 2/21 대체
    2035: [['20350207', '20350209', '설날'], ['20350915', '20350918', '추석']]  // 추석 다음 날이 일요일 → 9/18 대체
  };

  function baseHolidays(ym) {
    var y = +ym.slice(0, 4), m = ym.slice(4, 6), out = [];
    [['0101', '신정'], ['0301', '삼일절'], ['0505', '어린이날'], ['0606', '현충일'], ['0815', '광복절'], ['1003', '개천절'], ['1009', '한글날'], ['1225', '성탄절']].forEach(function (h) {
      if (h[0].slice(0, 2) === m) out.push({ d: y + h[0], n: h[1], k: '공휴일', g: '******' });
    });
    (LUNAR[y] || []).forEach(function (l) {
      for (var d = l[0]; d <= l[1]; d = addYmd(d, 1)) if (d.slice(0, 6) === ym) out.push({ d: d, n: l[2], k: '공휴일', g: '******' });
    });
    return out;
  }

  // ===== 줄 → 행사 =====
  function build(rows, cls, set) {
    var byDay = {}, seen = {};
    rows.forEach(function (r) {
      var k = r.d + '|' + r.n; if (seen[k]) return; seen[k] = 1;
      var off = isOff(r.n, r.k);
      if (set.gradeOnly && cls.grade >= 1 && cls.grade <= 6 && !off && r.g && r.g.indexOf('Y') >= 0 && r.g.charAt(cls.grade - 1) === 'N') return; // 다른 학년 행사
      (byDay[r.d] = byDay[r.d] || []).push(r);
    });
    var dates = Object.keys(byDay).sort();
    // 방학 기간
    var vac = [], vacDays = {};
    dates.forEach(function (d) {
      byDay[d].forEach(function (r) {
        if (!isVacation(r.n) || vacDays[d]) return;
        var reopen = dates.filter(function (x) { return x > d && byDay[x].some(function (v) { return isReopen(v.n); }); })[0];
        var listed = dates.filter(function (x) { return x >= d && byDay[x].some(function (v) { return v.n === r.n; }); });
        var end = reopen ? addYmd(reopen, -1) : listed[listed.length - 1];
        if (!reopen && listed.length > 1) { // 날마다 적혀 있으면: 주말만 비는 동안 이어진 것까지
          end = d; for (var i = 1; i < listed.length; i++) { if (dayDiff(end, listed[i]) <= 3) end = listed[i]; else break; }
        }
        var label = r.n.replace(/\s*(시작|첫날)$/, '');
        for (var x = d; x <= end; x = addYmd(x, 1)) vacDays[x] = label;
        vac.push({ name: label, kind: r.k, type: 'vacation', start: d, end: end, off: true, from: 'neis' });
      });
    });
    // 다른 행사: 같은 이름이 날마다(주말만 비고) 이어지면 하나로
    var evs = [], open = {};
    dates.forEach(function (d) {
      byDay[d].forEach(function (r) {
        if (isVacation(r.n) && vacDays[d]) return;
        var o = open[r.n];
        if (o && dayDiff(o.end, d) >= 1 && dayDiff(o.end, d) <= 3 && gapIsWeekend(o.end, d)) { o.end = d; return; }
        o = { name: r.n, kind: r.k, type: classify(r.n, r.k), start: d, end: d, off: isOff(r.n, r.k), from: r.from || 'neis' };
        open[r.n] = o; evs.push(o);
      });
    });
    return { events: vac.concat(evs).sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : (a.off ? -1 : 1); }), vacDays: vacDays };
  }
  function gapIsWeekend(a, b) { for (var x = addYmd(a, 1); x < b; x = addYmd(x, 1)) { var w = parseYmd(x).getDay(); if (w !== 0 && w !== 6) return false; } return true; }

  function classEvents(list, today) {
    var t = today || new Date(), out = [];
    (list || []).forEach(function (x) {
      if (!x || !x.date || !x.name) return;
      var d = parseYmd(x.date); if (isNaN(d)) return;
      if (x.yearly) { d = new Date(t.getFullYear(), d.getMonth(), d.getDate()); if (ymd(d) < ymd(addDays(t, -40))) d = new Date(t.getFullYear() + 1, d.getMonth(), d.getDate()); }
      out.push({ name: x.name, kind: '', type: x.type || classify(x.name, ''), start: ymd(d), end: ymd(d), off: x.type === 'closure', from: 'class' });
    });
    return out;
  }

  function finish(rows, cls, set, today, source) {
    var b = build(rows, cls, set);
    var events = b.events.concat(classEvents(set.classEvents, today)).sort(function (a, c) { return a.start < c.start ? -1 : a.start > c.start ? 1 : 0; });
    var days = {}, off = {};
    events.forEach(function (e) {
      for (var x = e.start; x <= e.end; x = addYmd(x, 1)) {
        var w = parseYmd(x).getDay();
        if (e.type === 'vacation' && (w === 0 || w === 6)) continue; // 방학 주말은 칸을 비워 둬요
        (days[x] = days[x] || []).push(e);
        if (e.off && !off[x]) off[x] = e.name;
      }
    });
    return { source: source, cls: cls, course: cls.neis, events: events, days: days, off: off, today: ymd(today) };
  }

  /** 지난달 · 이번 달 · 다음 두 달(다가오는 일 60일)을 받아요 */
  function load(today, opt) {
    opt = opt || {}; today = today || new Date();
    var ym = ymd(today).slice(0, 6);
    return loadWant(today, [ymAdd(ym, -1), ym, ymAdd(ym, 1), ymAdd(ym, 2)], opt);
  }
  /** 달력판(큰 달력)용: 보고 있는 달 ym('YYYYMM')의 앞뒤 한 달씩 — 방학처럼 달을 넘는 일정도 이어 보여요 */
  function month(ym, opt) { return loadWant(parseYmd(ym + '01'), [ymAdd(ym, -1), ym, ymAdd(ym, 1)], opt || {}); }
  function loadWant(today, want, opt) {
    var cls = classInfo(), set = settings();
    if (typeof fetch !== 'function') return Promise.resolve(finish([].concat.apply([], want.map(baseHolidays)), cls, set, today, 'none'));
    return Promise.all(want.map(function (m) {
      return loadMonth(m, cls.neis, opt.force).then(function (r) { return r; }, function (e) { return { rows: null, src: 'fail', err: e }; });
    })).then(function (res) {
      var ok = res.filter(function (r) { return r.rows; });
      var rows = [];
      res.forEach(function (r, i) { rows = rows.concat(r.rows || baseHolidays(want[i])); });
      var src = !ok.length ? 'none' : res.some(function (r) { return r.src === 'fail' || r.src === 'stale'; }) ? 'stale' : res.every(function (r) { return r.src === 'cache'; }) ? 'cache' : 'live';
      if (!ok.length && global.console) console.warn('[오늘의 달력] 학사일정을 못 받아 공휴일만 보여요:', res[0].err && res[0].err.message);
      return finish(rows, cls, set, today, src);
    });
  }

  // ===== 말 만들기 =====
  function batchim(w) {
    var s = String(w).replace(/[\s)\]」』'"!.?]+$/, ''), c = s.charCodeAt(s.length - 1);
    if (c >= 0xAC00 && c <= 0xD7A3) return (c - 0xAC00) % 28 !== 0;
    return /[013678]$/.test(s);
  }
  function ieyo(w) { return w + (batchim(w) ? '이에요' : '예요'); }
  function iga(w) { return w + (batchim(w) ? '이' : '가'); }
  function eunNeun(w) { return w + (batchim(w) ? '은' : '는'); }
  function badgeOf(dd, d) { return dd <= 0 ? '오늘' : dd === 1 ? '내일' : md(d); }
  function md(d) { return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
  function mdw(d) { return md(d) + ' ' + DAYS[d.getDay()] + '요일'; }
  /** 질문 화면 맨 위 한 줄: { m:'12월', d:'5일', w:'토요일', text:'오늘 12월 5일 토요일', say:'오늘은 12월 5일 토요일이에요.' } */
  function dateLine(d) {
    var m = (d.getMonth() + 1) + '월', dd = d.getDate() + '일', w = DAYS[d.getDay()] + '요일';
    return { m: m, d: dd, w: w, text: '오늘 ' + m + ' ' + dd + ' ' + w, say: '오늘은 ' + m + ' ' + dd + ' ' + w + '이에요.' };
  }

  function upcoming(info, today, n, maxDays) {
    var t = ymd(today || new Date()), lim = addYmd(t, maxDays || 60), names = {};
    return (info && info.events || []).filter(function (e) {
      if (e.end < t || e.start > lim) return false;
      if (names[e.name]) return false; names[e.name] = 1; return true;
    }).slice(0, n || 4).map(function (e) {
      var dd = dayDiff(t, e.start);
      var sd = parseYmd(e.start), b = badgeOf(dd, sd), say, short;
      if (dd < 0) { short = '지금은 ' + e.name; say = '지금은 ' + ieyo(e.name) + '.'; }
      else if (e.type === 'vacation') { short = b + ' ' + e.name; say = (dd === 0 ? '오늘부터 ' : dd === 1 ? '내일부터 ' : b + '부터 ') + iga(e.name) + (dd <= 1 ? '이에요.' : ' 시작돼요.'); if (dd <= 1) say = (dd === 0 ? '오늘부터 ' : '내일부터 ') + ieyo(e.name) + '.'; }
      else if (e.off) { short = b + ' ' + e.name; say = (dd === 0 ? '오늘은 ' : dd === 1 ? '내일은 ' : b + ' ') + ieyo(e.name) + '.'; }
      else { short = b + ' ' + e.name; say = (dd === 0 ? '오늘은 ' : dd === 1 ? '내일은 ' : b + '에 ') + iga(e.name) + ' 있어요.'; }
      return Object.assign({}, e, { dday: Math.max(0, dd), ongoing: dd < 0, badge: dd < 0 ? '지금' : b, short: short, say: say });
    });
  }
  function eventsOn(info, d) { return (info && info.days[ymd(d)]) || []; }
  function offName(info, d) { var w = d.getDay(); if (w === 0 || w === 6) return '주말'; return (info && info.off[ymd(d)]) || ''; }
  /** 이 날 설명 한 줄: '12월 25일 금요일은 성탄절이에요.' */
  function dayLine(info, d) {
    var ev = eventsOn(info, d), base = mdw(d);
    if (!ev.length) return ieyo(base) + '.';
    var e = ev[0];
    return eunNeun(base) + ' ' + (e.off ? ieyo(e.name) : iga(e.name) + ' 있는 날이에요') + '.';
  }

  global.JMCalData = {
    SCHOOL: SCHOOL, DAYS: DAYS, load: load, month: month, upcoming: upcoming, eventsOn: eventsOn, offName: offName, dayLine: dayLine,
    classInfo: classInfo, settings: settings, saveSettings: saveSettings, classify: classify, baseHolidays: baseHolidays,
    ymd: ymd, parseYmd: parseYmd, addDays: addDays, dayDiff: dayDiff, md: md, mdw: mdw, dateLine: dateLine, ieyo: ieyo, iga: iga, eunNeun: eunNeun, badgeOf: badgeOf,
    _build: build, _clearMem: function () { months = {}; }
  };
})(window);
