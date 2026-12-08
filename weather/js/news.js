/*
 * news.js — '정문 소식' 전광판: 나이스(NEIS) 학사일정(SchoolSchedule) → 학생용 짧은 문장
 * ------------------------------------------------------------
 * - 인증키 없이(샘플 모드) 부르면 한 번에 5줄까지만 와요. 그래서 기간을 반으로 나눠 가며
 *   5줄 이하가 될 때까지 다시 불러요(급식판과 같은 open.neis.go.kr 직접 호출, 브라우저 CORS 허용).
 * - 나중에 키를 쓰려면: GitHub Actions 가 Secrets 의 키로 data/schedule.json 을 만들고,
 *   config.js 의 news.scheduleJsonUrl 에 그 경로를 적어요(저장소에 키를 적지 않음).
 * - 결과는 localStorage 에 6시간 보관해요.
 * News.load(today) → Promise<{ live:boolean, items:[문장...], events:[{ymd,name,kind}] }>
 */
(function (global) {
  'use strict';
  var CFG = (global.WEATHER_CONFIG && global.WEATHER_CONFIG.news) || {};
  var API = 'https://open.neis.go.kr/hub/SchoolSchedule';
  // 닫힌 실패(2026-12-08): 정문이 아닌 학교는 학교 코드가 없으면 정문 코드(B10/7010457)로 돌아가지 않아요 → 소식 칸은 「확인 못 함」(날짜 한 줄만)
  var SCX = global.JMSchool || null, STRICT = !!(SCX && SCX.strict);
  var ATPT = CFG.atpt || (STRICT ? '' : 'B10'), SCHUL = CFG.school || (STRICT ? '' : '7010457'), COURSE = CFG.course || '초등학교';
  function failSoft(code) { try { if (SCX && SCX.failSoft) SCX.failSoft('news', code, ['news']); } catch (e) {} }
  var DAYS = CFG.days || 30, MAX = CFG.maxItems || 4, TTL = (CFG.cacheHours || 6) * 3600000;
  var LS = 'jm-weather.news.v1';
  var WD = ['일', '월', '화', '수', '목', '금', '토'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function parse(s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function dayDiff(a, b) { return Math.round((parse(b) - parse(a)) / 86400000); }

  // 받침에 따라 이/가, 이에요/예요
  function batchim(w) { var c = String(w).trim().slice(-1).charCodeAt(0); if (c < 0xAC00 || c > 0xD7A3) return /[136780lmnr]$/i.test(w); return (c - 0xAC00) % 28 !== 0; }
  function iga(w) { return w + (batchim(w) ? '이' : '가'); }
  function ieyo(w) { return w + (batchim(w) ? '이에요' : '예요'); }

  // 나이스가 답을 안 하면(멈춤) 15초 뒤 실패로 → 보관해 둔 일정이나 날짜 한 줄로 넘어가요
  function timeout(p, ms) { return new Promise(function (ok, no) { var t = setTimeout(function () { no(new Error('timeout')); }, ms); p.then(function (v) { clearTimeout(t); ok(v); }, function (e) { clearTimeout(t); no(e); }); }); }
  window.JMTimeout = timeout; // 다른 파일도 같이 써요(app.js·dayopen.js·dress-up.js·thermo-activity.js …): 답이 없으면 끝없이 기다리지 않게
  // 금요일에 다음 주 월요일(3일 뒤) 행사: 「내일」이 아니라 「다음 주 월요일」이라고 말해요
  function nextMon(today, d) { return today.getDay() === 5 && d === 3; }

  function call(from, to, key, course) {
    var COURSE = course;
    var u = API + '?Type=json&pIndex=1&pSize=' + (key ? 100 : 5) + '&ATPT_OFCDC_SC_CODE=' + ATPT + '&SD_SCHUL_CODE=' + SCHUL +
      (COURSE ? '&SCHUL_CRSE_SC_NM=' + encodeURIComponent(COURSE) : '') + '&AA_FROM_YMD=' + from + '&AA_TO_YMD=' + to + (key ? '&KEY=' + encodeURIComponent(key) : '');
    return timeout(fetch(u, { cache: 'no-store' }), 15000).then(function (r) { if (!r.ok) throw new Error('NEIS ' + r.status); return r.json(); }).then(function (j) {
      var s = j.SchoolSchedule;
      if (!s) { var code = j.RESULT && j.RESULT.CODE; if (code === 'INFO-200') return { total: 0, rows: [] }; throw new Error('NEIS ' + (code || 'bad')); }
      return { total: +s[0].head[0].list_total_count || 0, rows: (s[1] && s[1].row) || [] };
    });
  }
  // 샘플 모드: 5줄보다 많으면 기간을 반으로 나눠 다시 부름
  function fetchRange(from, to, key, depth, course) {
    return call(from, to, key, course).then(function (r) {
      if (r.rows.length >= r.total || from === to || depth > 8) return r.rows;
      var span = dayDiff(from, to), mid = ymd(addDays(parse(from), Math.floor(span / 2)));
      var next = ymd(addDays(parse(mid), 1));
      return fetchRange(from, mid, key, depth + 1, course).then(function (a) { return fetchRange(next, to, key, depth + 1, course).then(function (b) { return a.concat(b); }); });
    });
  }

  // 날마다 있는 토요휴업일 같은 것은 빼고, 공휴일·방학·체험학습·행사·재량휴업은 남겨요
  function keep(row) {
    var n = String(row.EVENT_NM || '').trim();
    if (!n) return false;
    if (/토요휴업일/.test(n)) return false;
    if (/^(일요일|토요일)$/.test(n)) return false;
    return true;
  }
  function normalize(rows) {
    var seen = {}, out = [];
    rows.filter(keep).sort(function (a, b) { return a.AA_YMD < b.AA_YMD ? -1 : 1; }).forEach(function (r) {
      var name = String(r.EVENT_NM).trim();
      if (seen[name]) return; // 방학처럼 여러 날 이어지는 것은 첫날만
      seen[name] = true;
      out.push({ ymd: r.AA_YMD, name: name, kind: r.SBTR_DD_SC_NM || '' });
    });
    return out;
  }

  function todayLine(today) { return '오늘은 ' + (today.getMonth() + 1) + '월 ' + today.getDate() + '일 ' + WD[today.getDay()] + '요일이에요'; }
  // 행사 하나 → 문장(지난 행사는 null)
  function lineFor(e, today) {
    var d = dayDiff(ymd(today), e.ymd), off = /휴업|공휴/.test(e.kind) || /방학|휴일|절$|날$/.test(e.name);
    if (d < 0) return null;
    if (d === 0) return '오늘은 ' + ieyo(e.name);
    if (d === 1) return off ? '내일은 ' + ieyo(e.name) : '내일은 ' + iga(e.name) + ' 있어요';
    if (nextMon(today, d)) return off ? '다음 주 월요일은 ' + ieyo(e.name) : '다음 주 월요일에는 ' + iga(e.name) + ' 있어요';
    return (+e.ymd.slice(4, 6)) + '월 ' + (+e.ymd.slice(6, 8)) + '일 ' + ieyo(e.name);
  }
  function lines(events, today) {
    var out = [todayLine(today)];
    events.forEach(function (e) {
      if (out.length >= MAX + 1) return;
      var l = lineFor(e, today); if (l) out.push(l);
    });
    return out;
  }

  function readCache(t, course) {
    try { var c = JSON.parse(localStorage.getItem(LS) || 'null'); if (c && c.from === t && c.days === DAYS && (c.course || '') === course && Date.now() - c.at < TTL) return c; } catch (e) {}
    return null;
  }

  // opts.course: 나이스 학교급 이름(초등학교·중학교·고등학교·전공과, '' = 전체). 없으면 config.js 의 값
  function load(today, opts) {
    today = today || new Date();
    if (!ATPT || !SCHUL) return Promise.resolve({ live: false, closed: true, events: [], items: null }); // 학교 코드 없음(신고는 학교 설정 점검이 이미 보냈어요)
    var course = opts && opts.course != null ? opts.course : COURSE;
    var from = ymd(today), to = ymd(addDays(today, DAYS)), key = CFG.key || '';
    var cached = readCache(from, course);
    if (cached) return Promise.resolve({ live: true, cached: true, events: cached.events, items: lines(cached.events, today) });
    var src = CFG.scheduleJsonUrl
      ? timeout(fetch(CFG.scheduleJsonUrl, { cache: 'no-cache' }), 15000).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) { return j.rows || j; })
      : fetchRange(from, to, key, 0, course);
    return src.then(function (rows) {
      var ev = normalize(rows.filter(function (r) { return r.AA_YMD >= from && r.AA_YMD <= to; }));
      try { localStorage.setItem(LS, JSON.stringify({ at: Date.now(), from: from, days: DAYS, course: course, events: ev })); } catch (e) {}
      return { live: true, events: ev, items: lines(ev, today) };
    }).catch(function (e) {
      console.warn('[정문 소식] 학사일정을 못 받았어요(보관한 일정 또는 날짜 한 줄만):', e && e.message);
      try { var old = JSON.parse(localStorage.getItem(LS) || 'null'); if (old && old.events) return { live: true, stale: true, events: old.events, items: lines(old.events, today) }; } catch (x) {}
      failSoft('fetch');
      return { live: false, events: [], items: null };
    });
  }

  global.News = { load: load, lineFor: lineFor, nextMon: nextMon, todayLine: todayLine, _lines: lines, _normalize: normalize, iga: iga, ieyo: ieyo, ymd: ymd, dayDiff: dayDiff };
})(window);
