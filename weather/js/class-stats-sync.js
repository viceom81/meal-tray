/*
 * class-stats-sync.js — 반별 사용 통계 '보내기'(교실 상황판 → 반통계 웹 앱) + 서버 부르는 길(JMClassStatsApi)
 * ------------------------------------------------------------------------------------------------
 * 무엇을 보내나(숫자뿐): 이 기기의 반 이름(초6-1 …) · 그날 켜져 보이던 분(0~23시) · 기능별 열기 횟수(정해진 이름) ·
 *   학습 활동 완료·단계 수 · 내려받기 수 · 상황판 켠 횟수.
 *   학생 이름·행사 내용·메시지·입력한 글자·IP는 보내지 않아요. 기능 이름은 아래 FEAT 표의 정해진 것만 나가요(나머지는 other).
 * 소급: 새 버전을 처음 받은 기기는 이 기기에 남은 최근 31일 기록(서버가 받는 범위)을 14일씩 나눠 한 번에 올려요(서버가 덮어쓰기라 여러 번 보내도 안전).
 * 어떻게: 사용 기록(UsageLog, 이 기기에 저장)을 읽기만 해요(고치지 않아요). '그날 합계'를 통째로 보내고 서버가 같은
 *   (날짜·반·기기)를 덮어쓰기 때문에 두 번 더해지지 않아요. 5~10분마다(기기마다 조금씩 다르게) 바뀐 날만 묶어서 한 번에.
 *   실패하면 서버가 받았다고 알려 줄 때까지 '안 보낸 날'로 남아(사용 기록이 이 기기에 저장돼 있어서 그게 곧 대기열) 다음 때 다시 보내고,
 *   실패가 이어지면 간격을 늘려요(최대 1시간). 기기당 하루 150번까지.
 * 끄기: 설정(소리) 메뉴 「반별 사용 통계 보내기」. 꺼 두면 아무것도 보내지 않아요.
 * 주소: config.js 의 statApiUrl(반별 통계 웹 앱). 비어 있으면 아무것도 하지 않고 오류도 없어요.
 * 안 보내는 경우: 연습·점검 주소(?stats=demo ?date= ?time= ?envmock= ?state= ?phase= ?env=), 자동 점검 도구(navigator.webdriver).
 * 교과 선생님: 사용 기록의 반 이름 「교과 음악(초)」은 서버가 받는 「초6-1」 모양 자리(쓰지 않는 10~15반)로 바꿔 보내요(JMClassUser.serverCls).
 *   통계 화면(class-stats-view.js)이 「교과 음악」으로 되돌려 보여 줘요. 서버(Stats.gs)는 그대로예요.
 * 시험: ?mockstats → 서버 대신 이 화면 안의 가짜 서버(js/class-stats-mock.js)를 써요. 실제 서버로는 아무것도 보내지 않아요.
 * 둘러보기 모드(?tour=1, js/tour-guard.js): 반별 통계는 보내지 않아요(skip 'tour'). 대신 js/tour.js 가 「외부인 둘러보기」 방문 1만 보내요.
 */
(function (global) {
  'use strict';
  var KEY = 'jm-weather.cstat.v1';
  var Q = new URLSearchParams(location.search);
  var MOCK = Q.has('mockstats');
  var DAY_CAP = 150, KEEP_DAYS = 31, PUSH_DAYS = 14, FIRST_MS = 90 * 1000, MAX_BACKOFF = 60;
  var timer = null, busy = false;

  // 기능 이름표(정해진 것만 서버로 나가요). 사용 기록 코드 → 짧은 영문 이름
  var FEAT = { 'popup:detail': 'detail', 'popup:hours': 'hours', 'popup:timetable': 'timetable', 'popup:dust': 'dust', 'popup:outfit': 'outfit', 'popup:calendar': 'calendar',
    'btn:btn_meal': 'meal', 'popup:tray': 'meal', 'btn:btn_worksheet': 'worksheet', 'btn:btn_daily': 'daily', 'popup:classplate': 'classplate', 'popup:settings': 'settings', 'popup:credits': 'credits', 'popup:stats': 'stats', 'bar:open': 'bar' };
  var SKIP_POPUP = { 'popup:soon': 1, 'popup:admin': 1, 'popup:led': 1, 'popup:popup': 1 };
  var FEAT_NAMES = { detail: '날씨', hours: '시간대별 날씨', outfit: '옷차림', dust: '미세먼지', meal: '급식', timetable: '시간표', calendar: '달력', daily: '하루 일과', worksheet: '학습지', stats: '통계', classplate: '반 명패', settings: '설정', credits: '출처', bar: '정이·무니 메뉴', other: '그 밖' };

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function srv(c) { try { return global.JMClassUser ? JMClassUser.serverCls(c) : c; } catch (e) { return c; } } // 「교과 음악(초)」 → 서버가 받는 모양
  function okId(s) { return /^[a-z0-9]{8,24}$/.test(String(s || '')) ? String(s) : ''; }

  // ───────── 저장(이 기기) ─────────
  function load() { try { var j = JSON.parse(lsGet(KEY) || 'null'); if (j && typeof j === 'object') return j; } catch (e) {} return {}; }
  function save(st) { lsSet(KEY, JSON.stringify(st)); }
  function enabled() { return load().off !== 1; }
  function setEnabled(on) { var st = load(); if (on) delete st.off; else st.off = 1; save(st); renderRow(); schedule(true); }
  function deviceId(st) {
    if (okId(st.dev)) return st.dev;
    var id = okId(lsGet('jm-weather.visit.dev'));
    if (!id) { try { var u = JSON.parse(lsGet('jm-weather.usage.v1') || 'null'); id = okId(u && u.dev); } catch (e) { id = ''; } }
    if (!id) id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    st.dev = okId(id) || ('d' + Math.random().toString(36).slice(2, 12)); return st.dev;
  }
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

  // ───────── 서버 부르기(보내기·읽기 공통) ─────────
  function apiUrl() {
    if (MOCK) return 'mock://class-stats';
    var u = String((global.WEATHER_CONFIG && WEATHER_CONFIG.statApiUrl) || '').trim();
    return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u) ? u : '';
  }
  var mockReady = null;
  function loadMock() {
    if (global.JMClassStatsMock) return Promise.resolve();
    if (mockReady) return mockReady;
    mockReady = new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = 'js/class-stats-mock.js' + (global.APP_V ? '?v=' + global.APP_V : '');
      s.onload = function () { ok(); }; s.onerror = function () { no(new Error('mock')); }; document.head.appendChild(s);
    });
    return mockReady;
  }
  function withTimeout(p, ms) { return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(new Error('timeout')); }, ms); })]); }
  // 본문(POST, text/plain → 브라우저 사전 확인 없이)으로 보내요. 비밀번호가 주소에 남지 않게 읽기도 POST 예요.
  function call(body) {
    var u = apiUrl();
    if (!u) return Promise.reject(Object.assign(new Error('반별 통계 웹 앱 주소가 아직 없어요.'), { code: 'noapi' }));
    if (MOCK) return loadMock().then(function () { return global.JMClassStatsMock.handle(body); });
    // 실패 종류를 code 로 구분해요: timeout(30초 무응답) · net(인터넷·주소 차단) · http(웹 앱이 오류 번호로 답함) · html(JSON 이 아닌 쪽이 옴: 배포 권한·로그인 화면 등)
    function bad(code, msg) { return Object.assign(new Error(msg), { code: code }); }
    return withTimeout(fetch(u, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }), 30000)
      .then(function (r) {
        if (!r.ok) throw bad('http', 'HTTP ' + r.status);
        return r.text().then(function (t) { try { return JSON.parse(t); } catch (e) { throw bad('html', 'JSON 이 아닌 답이 왔어요'); } });
      }, function (e) { throw (e && e.message === 'timeout') ? bad('timeout', '30초 안에 답이 없어요') : bad('net', (e && e.message) || '연결 실패'); });
  }

  // ───────── 그날 합계 만들기(숫자만) ─────────
  function isAct(k) { return /^([a-z]+_)?activity(:|$)/.test(k) || k === 'weather_quiz:done'; }
  function isDone(k) { return /(:|_)done$/.test(k); }
  function buildDay(key, o, cls) {
    var h = [], tot = 0, i, s = o.s || [];
    for (i = 0; i < 24; i++) { var m = Math.min(60, Math.round((s[i] || 0) / 60)); h.push(m); tot += (s[i] || 0); }
    var f = {}, act = 0, step = 0, dl = 0, v = 0, c = o.c || {};
    Object.keys(c).forEach(function (k) {
      var n = +c[k] || 0; if (n <= 0) return;
      if (FEAT[k]) f[FEAT[k]] = (f[FEAT[k]] || 0) + n;
      else if (k.indexOf('popup:') === 0 && !SKIP_POPUP[k]) f.other = (f.other || 0) + n;
      if (isAct(k)) { if (isDone(k)) act += n; else step += n; }
      else if (k.indexOf('download:') === 0) dl += n;
      else if (k === 'board:open') v += n;
    });
    while (h.length && !h[h.length - 1]) h.pop();
    return { d: key, cls: srv(o.k || cls), min: Math.round(tot / 60), h: h, f: f, act: act, step: step, dl: dl, v: v };
  }
  function collect() {
    var UL = global.UsageLog; if (!UL || UL.isDemo) return [];
    var st = UL.data(), now = new Date(), lim = new Date(now.getFullYear(), now.getMonth(), now.getDate() - KEEP_DAYS), cut = ymd(lim), cls = UL.classLabel() || '반미설정', out = [];
    Object.keys(st.days || {}).sort().forEach(function (k) {
      if (k < cut) return;
      var d = buildDay(k, st.days[k], cls);
      var fsum = 0; Object.keys(d.f).forEach(function (x) { fsum += d.f[x]; });
      if (d.min > 0 || fsum > 0 || d.v > 0 || d.act > 0) out.push(d);
    });
    return out;
  }
  function pending(days, st) { var acked = st.acked || {}; return days.filter(function (d) { return acked[d.d] !== hash(JSON.stringify(d)); }); }

  // ───────── 보내기 ─────────
  function skipReason() {
    if (global.JMTour && JMTour.on) return 'tour';   // 둘러보기: 반별 통계 보내기 없음(외부인 방문은 js/tour.js)
    if (!apiUrl()) return 'noapi';
    if (!enabled()) return 'off';
    if (MOCK) return '';
    if (Q.get('stats') === 'demo' || (global.UsageLog && UsageLog.isDemo)) return 'demo';
    var ks = ['date', 'time', 'envmock', 'state', 'phase', 'env', 'admin', 'day'];
    for (var i = 0; i < ks.length; i++) if (Q.has(ks[i])) return 'test';
    if (navigator.webdriver) return 'webdriver';
    return '';
  }
  function status() {
    var st = load(), r = skipReason(), days = [];
    try { days = pending(collect(), st); } catch (e) {}
    return { enabled: enabled(), url: !!apiUrl(), skip: r, pendingDays: days.length, lastOk: st.lastOk || 0, fails: st.fails || 0, sentToday: (st.cap && st.cap.d === ymd(new Date())) ? st.cap.n : 0 };
  }
  function flush(force) {
    if (busy) return Promise.resolve({ skipped: 'busy' });
    var r = skipReason(); if (r) return Promise.resolve({ skipped: r });
    var st = load(), today = ymd(new Date());
    if (!st.cap || st.cap.d !== today) st.cap = { d: today, n: 0 };
    if (!force && st.cap.n >= DAY_CAP) return Promise.resolve({ skipped: 'cap' });
    var dev = deviceId(st), days = pending(collect(), st);
    if (!days.length) { save(st); return Promise.resolve({ skipped: 'nothing' }); }
    busy = true; st.cap.n++; save(st);
    var all = days; days = all.slice(0, PUSH_DAYS); // 서버가 한 번에 14일까지 받아요: 오래된 날부터 나눠 보내요
    var body = { action: 'classStatPush', dev: dev, cls: srv((global.UsageLog && UsageLog.classLabel()) || '반미설정'), app: global.APP_V || '', days: days };
    return call(body).then(function (j) {
      var s2 = load(); s2.acked = s2.acked || {};
      if (!j || !j.ok) throw new Error((j && j.message) || '웹 앱이 받지 못했어요.');
      if (j.limited) { s2.fails = Math.min(6, (s2.fails || 0) + 1); save(s2); return { limited: true }; }
      var ok = {}; (j.okDays || []).forEach(function (d) { ok[d] = 1; });
      days.forEach(function (d) { if (ok[d.d]) s2.acked[d.d] = hash(JSON.stringify(d)); });
      Object.keys(s2.acked).forEach(function (k) { if (k < ymd(new Date(Date.now() - 40 * 864e5))) delete s2.acked[k]; });
      s2.fails = 0; s2.lastOk = Date.now(); save(s2);
      return { saved: j.saved || 0, days: days.length };
    }).catch(function (e) { var s3 = load(); s3.fails = Math.min(6, (s3.fails || 0) + 1); save(s3); return { error: (e && e.message) || String(e) }; })
      .then(function (res) {
        busy = false; emit();
        if (res && res.saved != null && all.length > days.length && days.length) { // 남은 날이 있으면 이어서 보내요(소급 전송)
          return flush(force).then(function (r2) { return (r2 && r2.saved != null) ? { saved: res.saved + r2.saved, days: res.days + (r2.days || 0) } : res; });
        }
        return res;
      });
  }
  // 다음 보내기: 5~10분(기기마다 다르게) × 실패 횟수만큼 늘림(최대 1시간)
  function interval(st) { var base = 5 + (parseInt(hash(deviceId(st)), 36) % 6); return Math.min(MAX_BACKOFF, base * Math.pow(2, st.fails || 0)) * 60 * 1000; }
  function schedule(first) {
    clearTimeout(timer);
    var sr = skipReason(); if (sr === 'noapi' || sr === 'tour' || !enabled()) return;
    var st = load(), ms = first === true && !busy ? FIRST_MS : interval(st);
    if (first !== true && global.JMPollPlan) { ms = JMPollPlan.next('stats', ms); if (ms == null) { timer = 0; return; } } // 밤·주말·방학 60분, 숨어 있으면 멈춤(js/poll-plan.js)
    timer = setTimeout(function () { flush().then(function () { schedule(false); }); }, ms);
  }
  var listeners = [];
  function emit() { listeners.forEach(function (f) { try { f(); } catch (e) {} }); }

  // ───────── 설정(소리) 메뉴에 끄고 켜는 줄 ─────────
  var row = null;
  function renderRow() {
    if (!row) return; var on = enabled();
    row.classList.toggle('on', on); row.setAttribute('aria-checked', on ? 'true' : 'false');
  }
  function addRow() {
    if (!apiUrl()) return; // 서버 주소가 없으면 보여 줄 것이 없어요
    var anchor = document.getElementById('visRow'); if (!anchor || document.getElementById('csRow')) return;
    row = document.createElement('button'); row.type = 'button'; row.id = 'csRow'; row.className = 'snd-row on'; row.setAttribute('role', 'switch'); row.setAttribute('aria-checked', 'true');
    row.innerHTML = '<span>반별 사용 통계 보내기 <small>(숫자만)</small></span><i class="sw" aria-hidden="true"></i>';
    row.addEventListener('click', function () { setEnabled(!enabled()); });
    anchor.parentNode.insertBefore(row, anchor.nextSibling);
    renderRow();
  }

  function init() {
    addRow();
    var sr = skipReason(); if (sr !== 'noapi' && sr !== 'tour') schedule(true);
    if (global.JMPollPlan) JMPollPlan.onWake('stats', function (why) { if (busy) return; var r = skipReason(); if (r !== 'noapi' && r !== 'tour') schedule(false); }); // 다시 보일 때·설정 바뀔 때 다시 잡기
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  global.JMClassStatsApi = { url: apiUrl, call: call, isMock: MOCK, loadMock: loadMock };
  global.JMClassStatsSync = { flush: function () { return flush(true); }, status: status, collect: collect, enabled: enabled, setEnabled: setEnabled, onChange: function (f) { listeners.push(f); }, FEAT_NAMES: FEAT_NAMES, KEY: KEY };
})(window);
