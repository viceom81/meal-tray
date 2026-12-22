/*
 * class-stats-view.js — 관리자 「통계」 확장 보기: 반별 매일·누적 통계 · 서울정문학교 상황판
 * ------------------------------------------------------------------------------------------
 * 어디서 열리나: 정이·무니 바 「통계」 → 오른쪽 위 자물쇠(관리자 비밀번호 4자리) → 이 화면.
 *   (관리 화면 「사용 통계」 탭에서도 같은 화면이 열려요.) 관리자 확인 전에는 반별 숫자를 받지도, 그리지도 않아요.
 * 자료: 반통계 웹 앱(notices-backend/Stats.gs)의 classStatGet — config.js 의 statApiUrl. 시험: ?mockstats(가짜 서버).
 * 보여 주는 것: 요약 카드(오늘 활동 반·총 사용·가장 많이 쓴 반/기능·직전 기록일 대비) · 반×날짜 히트맵 ·
 *   반 상세(날마다 사용 분·학습 활동, 누적, 기능별 비율, 요일×시간대, 최근 기록, 연속 사용) · 기간/지표/반 고르기 · 일별↔누적 · CSV.
 * 비밀번호는 이 화면의 메모리에만 있어요(저장 안 함). 화면을 닫거나 10분 만지지 않으면 지워요.
 * 깜빡임 없이: 값이 바뀐 칸·글자만 고쳐요(전체를 다시 그리지 않아요). 60초마다 조용히 새로 받아요.
 * 서버가 없거나 연결이 안 되면 「서버 연결 전이에요」만 보여 주고, 이 기기 통계는 그대로 쓸 수 있어요.
 * 「외부인 둘러보기」 줄(서버 반 이름 초6-15, js/class-user.js TOUR_CLS): 둘러보기 모드 방문 수(같은 브라우저·같은 날 1명). 사용 분·기능은 0이에요.
 *   표·그래프에는 한 줄로 보이고, 요약 카드의 반 수·순위에서는 빼고 「오늘 입장 횟수」 칸에 「외부인 둘러보기 N명」으로 따로 적어요.
 */
(function (global) {
  'use strict';
  // 학기 범위(개학~종업식): 학교 프로필 schoolYear.term 에서 읽어요(weather/schools/<id>.js·.json — 새 학기마다 거기만 고쳐요, docs/new-school-year.md).
  // 프로필에 없거나 낡았으면(끝난 지 45일이 넘었거나 시작이 60일보다 더 남음) 오늘 날짜로 어림해요: 1학기 3/1~8/15 · 2학기 8/16~다음 해 2월 말.
  function termOf(today, t) {
    var re = /^\d{8}$/, y = +String(today).slice(0, 4), md = String(today).slice(4);
    function shift(k, n) { var d = new Date(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8) + n); return d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2); }
    if (t && re.test(t.from) && re.test(t.to) && t.from <= t.to && today >= shift(t.from, -60) && today <= shift(t.to, 45)) return { from: t.from, to: t.to, src: 'profile' };
    if (md >= '0301' && md <= '0815') return { from: y + '0301', to: y + '0815', src: 'guess' };
    var y0 = md < '0301' ? y - 1 : y, leap = ((y0 + 1) % 4 === 0 && (y0 + 1) % 100 !== 0) || (y0 + 1) % 400 === 0;
    return { from: y0 + '0816', to: (y0 + 1) + (leap ? '0229' : '0228'), src: 'guess' };
  }
  var TERM = (function () {
    var n = new Date(), today = n.getFullYear() + ('0' + (n.getMonth() + 1)).slice(-2) + ('0' + n.getDate()).slice(-2), t = null;
    try { t = global.JMSchool && global.JMSchool.get ? global.JMSchool.get('schoolYear.term', null) : null; } catch (e) { t = null; }
    return termOf(today, t);
  })();
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var SEQ = ['#cce3fd', '#b6d5f8', '#9dc8f7', '#84b9f3', '#6aabf1', '#519ced', '#338ced', '#257de0', '#2370cd', '#1b64be', '#1757ac', '#0f4a96', '#0e3d7e'];
  var PERIODS = [['today', '오늘'], ['week', '이번 주'], ['month', '이번 달'], ['term', '학기 전체']];
  var MODES = [['day', '일별'], ['cum', '누적']];
  var METRICS = [['min', '사용 분'], ['f', '기능 열기'], ['act', '학습 활동'], ['v', '방문(입장)']];
  var UNIT = { min: '분', f: '번', act: '번', v: '회' };
  var MNAME = { min: '사용 분', f: '기능 열기', act: '학습 활동(완료)', v: '방문(입장 횟수)' };
  // 보기: 표(열지도) · 그래프 4가지. 고른 보기는 이 기기에 기억해요(jm-weather.statsview).
  var VIEWS = [['heat', '표'], ['school', '학교 전체'], ['line', '꺾은선'], ['bar', '막대'], ['stack', '쌓은 막대'], ['rank', '반 비교']];
  var VNAME = { heat: '표', school: '학교 전체', line: '꺾은선', bar: '막대', stack: '쌓은 막대', rank: '반 비교' };
  // 학교 전체: 반이 아니라 지표마다 선 하나(위 칸 = 횟수 지표 셋, 아래 칸 = 사용 분 — 단위가 달라 한 눈금에 섞지 않아요)
  var SCHOOL = [['v', '방문(입장)', 0], ['f', '기능 열기', 1], ['act', '학습 활동', 2], ['min', '사용 분', 6]];
  var PREF_KEY = 'jm-weather.statsview';
  var REFRESH_MS = 60000, IDLE_MS = 10 * 60 * 1000;

  var S = { root: null, pin: '', data: null, period: 'today', mode: 'day', metric: 'min', view: 'heat', hide: {}, shide: {}, rhide: {}, tot: false, lm: 'v', metricPicked: false, chart: null, sel: {}, cls: null, fetchedAt: 0, err: '', timer: 0, idle: 0, tries: 0, wait: 0, host: null, busy: false, structSig: '', chipSig: '', mounted: false };

  // ───────── 작은 도구 ─────────
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function pd(s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function md(d) { return (d.getMonth() + 1) + '/' + d.getDate(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmtMin(m) { m = Math.round(m); if (m < 60) return m + '분'; var h = Math.floor(m / 60), r = m % 60; return h + '시간' + (r ? ' ' + r + '분' : ''); }
  function fmtN(n) { n = Math.round(n); return n.toLocaleString('ko-KR'); }
  function fmtVal(v, metric) { return metric === 'min' ? fmtMin(v) : fmtN(v) + (metric === 'v' ? '회' : '번'); }
  // 그래프 글자: 짧게(선 끝·막대 위) = 127분 · 3회 / 길게(툴팁) = 2시간 7분
  function fmtFor(metric) { return function (v, short) { v = Math.round(v || 0); if (metric === 'min') return fmtN(v) + '분' + (!short && v >= 60 ? ' (' + fmtMin(v) + ')' : ''); return fmtN(v) + UNIT[metric]; }; }
  function loadPrefs() {
    try { var o = JSON.parse(localStorage.getItem(PREF_KEY) || '{}') || {}; if (VNAME[o.view]) S.view = o.view; S.tot = !!o.tot; if (UNIT[o.lm]) S.lm = o.lm; (o.sh || []).forEach(function (k) { if (UNIT[k]) S.shide[k] = 1; }); (o.rh || []).forEach(function (k) { if (k === 0 || k === 1) S.rhide[k] = 1; }); } catch (e) {}
    if (S.view === 'line') S.metric = S.lm;
  }
  function savePrefs() { try { localStorage.setItem(PREF_KEY, JSON.stringify({ view: S.view, tot: S.tot ? 1 : 0, lm: S.lm, sh: Object.keys(S.shide), rh: Object.keys(S.rhide).map(Number) })); } catch (e) {} }
  function H(tag, attrs, html) { var e = document.createElement(tag); if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] != null && attrs[k] !== false) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]); }); if (html != null) e.innerHTML = html; return e; }
  function setText(el, t) { if (el && el.textContent !== t) el.textContent = t; }
  function setHidden(el, v) { if (el && el.hidden !== v) el.hidden = v; }
  function setCls(el, c) { if (el && el.className !== c) el.className = c; }
  function setHtml(el, h) { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } }
  function Q(sel, root) { return (root || S.root).querySelector(sel); }
  function QA(sel, root) { return Array.prototype.slice.call((root || S.root).querySelectorAll(sel)); }
  function featNames() { return (global.JMClassStatsSync && JMClassStatsSync.FEAT_NAMES) || {}; }
  function fname(k) { return featNames()[k] || k; }
  function isMock() { return !!(global.JMClassStatsApi && JMClassStatsApi.isMock); }

  // ───────── 자료 가공 ─────────
  // 교과 선생님 자리(10~15반, js/class-user.js)는 「교과 음악」으로 보여요
  function dispCls(c) { try { return global.JMClassUser ? JMClassUser.displayCls(c) : c; } catch (e) { return c; } }
  function clsKey(c) { var m = /^(초|중|고|전공)(\d+)-(\d+)$/.exec(c); if (!m) return [9, 99, 99, c]; return [{ '초': 0, '중': 1, '고': 2, '전공': 3 }[m[1]], +m[2], +m[3], c]; }
  function clsCmp(a, b) { var x = clsKey(a), y = clsKey(b); for (var i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; }
  function process(j) {
    var by = {}, has = {}, names = {};
    (j.rows || []).forEach(function (r) { if (!r || !r.c || !/^\d{8}$/.test(r.d || '')) return; r.c = dispCls(r.c); (by[r.c] || (by[r.c] = {}))[r.d] = r; has[r.d] = 1; names[r.c] = 1; });
    var via = (j.rows || []).some(function (r) { return r && (+r.va > 0 || +r.vw > 0); }); // 서버(Stats.gs)가 접속 방식(va·vw)을 주는지
    return { by: by, has: has, via: via, classes: Object.keys(names).sort(clsCmp), today: /^\d{8}$/.test(j.today || '') ? j.today : ymd(new Date()), now: j.now || '' };
  }
  function nowHour(D) { var m = /(\d{2}):(\d{2})$/.exec(D.now || ''); return m ? +m[1] : 23; }
  function metricOf(r, metric) {
    if (!r) return 0;
    if (metric === 'min') return +r.m || 0;
    if (metric === 'act') return +r.a || 0;
    if (metric === 'v') return +r.v || 0;
    var t = 0; Object.keys(r.f || {}).forEach(function (k) { if (k !== 'bar') t += +r.f[k] || 0; }); return t;
  }
  function selected(D) { var keys = Object.keys(S.sel); var list = D.classes.filter(function (c) { return !keys.length || S.sel[c]; }); return list; }
  function sumOver(D, c, days, metric) { var t = 0, by = D.by[c]; if (!by) return 0; days.forEach(function (d) { t += metricOf(by[d], metric); }); return t; }
  function termDays(D) { var out = [], t = pd(D.today), a = pd(TERM.from); for (var d = a; ymd(d) <= D.today && ymd(d) <= TERM.to; d = addDays(d, 1)) out.push(ymd(d)); if (!out.length) out.push(D.today); return out; }
  function rangeDays(from, to) { var out = []; for (var d = from; ymd(d) <= ymd(to); d = addDays(d, 1)) out.push(ymd(d)); return out; }
  // 기간 → 열(히트맵·막대의 칸), 합계에 쓰는 날, 시간대·비율에 쓰는 날. 기록이 없는 토·일은 숨겨요.
  function period(D) {
    var t = pd(D.today), cols = [], sumDays, patDays, label, colLabel, p = S.period;
    function dayCol(k) { var d = pd(k); return { key: k, days: [k], label: String(d.getDate()), sub: WD[d.getDay()], wk: d.getDay() === 0 || d.getDay() === 6, today: k === D.today, title: md(d) + '(' + WD[d.getDay()] + ')' }; }
    function visible(c) { return !c.wk || D.has[c.key]; }
    if (p === 'today') {
      var last14 = rangeDays(addDays(t, -13), t); cols = last14.map(dayCol).filter(visible); sumDays = [D.today]; patDays = last14;
      label = '오늘 ' + md(t) + ' · 칸은 최근 14일'; colLabel = '오늘';
    } else if (p === 'week') {
      var mon = addDays(t, -((t.getDay() + 6) % 7)); cols = rangeDays(mon, addDays(mon, 6)).map(dayCol).filter(visible);
      sumDays = rangeDays(mon, t); patDays = sumDays; label = '이번 주 ' + md(mon) + '~' + md(addDays(mon, 6)); colLabel = '이번 주';
    } else if (p === 'month') {
      var f = new Date(t.getFullYear(), t.getMonth(), 1), l = new Date(t.getFullYear(), t.getMonth() + 1, 0);
      cols = rangeDays(f, l).map(dayCol).filter(visible); sumDays = rangeDays(f, t); patDays = sumDays; label = (t.getMonth() + 1) + '월 ' + md(f) + '~' + md(l); colLabel = '이번 달';
    } else {
      var a = pd(TERM.from), e = pd(TERM.to), end = t < e ? t : e; sumDays = termDays(D); patDays = sumDays;
      var mon0 = addDays(a, -((a.getDay() + 6) % 7));
      for (var w = mon0; w <= end; w = addDays(w, 7)) {
        var days = rangeDays(w, addDays(w, 6)).filter(function (k) { return k >= TERM.from && k <= TERM.to; });
        cols.push({ key: ymd(w), days: days, label: md(w), sub: '주', wk: false, today: days.indexOf(D.today) >= 0, title: md(w) + ' 주' });
      }
      label = '학기 전체 ' + md(a) + '~' + md(e) + ' · 칸은 한 주'; colLabel = '학기';
    }
    return { cols: cols, sumDays: sumDays, patDays: patDays, label: label, colLabel: colLabel };
  }
  // 칸 값: 일별 = 그 칸의 합 · 누적 = 학기 시작부터 그 칸 끝날까지
  function cellValue(D, c, col) {
    if (S.mode === 'day') return sumOver(D, c, col.days, S.metric);
    var upto = col.days[col.days.length - 1], t = 0, by = D.by[c] || {};
    Object.keys(by).forEach(function (k) { if (k >= TERM.from && k <= upto) t += metricOf(by[k], S.metric); });
    return t;
  }
  // 입장(방문) 횟수: 칸 값과 같은 기준(일별 = 그 칸의 합 · 누적 = 학기 시작부터)으로 따로 세요
  function cellVisits(D, c, col) {
    if (S.mode === 'day') return sumOver(D, c, col.days, 'v');
    var upto = col.days[col.days.length - 1], t = 0, by = D.by[c] || {};
    Object.keys(by).forEach(function (k) { if (k >= TERM.from && k <= upto) t += metricOf(by[k], 'v'); });
    return t;
  }
  function termTotal(D, c, metric) { return sumOver(D, c, termDays(D), metric); }
  function colorOf(v, max) {
    if (!(v > 0) || !(max > 0)) return { bg: '', fg: '' };
    var i = Math.min(SEQ.length - 1, Math.max(0, Math.round(v / max * (SEQ.length - 1))));
    return { bg: SEQ[i], fg: i >= 6 ? '#ffffff' : '#10243e' };
  }

  // ───────── 서버 ─────────
  function fetchData() {
    var Api = global.JMClassStatsApi;
    if (!Api || !Api.url()) return Promise.reject(Object.assign(new Error('반별 통계 서버 주소가 없어요.'), { code: 'noapi' }));
    return Api.call({ action: 'classStatGet', pin: S.pin, from: TERM.from, to: ymd(new Date(Date.now() + 864e5)) }).then(function (j) {
      if (!j || !j.ok) throw Object.assign(new Error((j && j.message) || '통계를 받지 못했어요.'), { code: (j && j.error) || 'server' });
      return j;
    });
  }

  // ───────── 틀 ─────────
  var LOCK_SVG = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  function seg(k, label, items) {
    return '<div class="cs-seg" role="radiogroup" aria-label="' + label + '" data-k="' + k + '">' + items.map(function (it) { return '<button type="button" role="radio" class="cs-sb" data-k="' + k + '" data-v="' + it[0] + '" aria-checked="false">' + it[1] + '</button>'; }).join('') + '</div>';
  }
  function skeleton() {
    return '<div class="cs-pad" hidden><div class="cs-padbox" role="dialog" aria-label="관리자 비밀번호" tabindex="-1"><p class="cs-pt">관리자 비밀번호</p><p class="cs-ps">반별 통계는 관리자만 볼 수 있어요</p>' +
      '<div class="cs-dots" aria-hidden="true"><i></i><i></i><i></i><i></i></div><p class="cs-pm" role="alert"></p><div class="cs-keys">' +
      '123456789'.split('').map(function (n) { return '<button type="button" class="cs-key" data-n="' + n + '">' + n + '</button>'; }).join('') +
      '<button type="button" class="cs-key sm" data-a="pad-back" aria-label="한 칸 지우기">지움</button><button type="button" class="cs-key" data-n="0">0</button><button type="button" class="cs-key sm" data-a="pad-cancel">그만</button></div></div></div>' +
      '<div class="cs-offline" hidden><div class="cs-obox"><b class="cs-ot">서버 연결 전이에요</b><span class="cs-os"></span><div class="cs-oact"><button type="button" class="cs-btn" data-a="retry">다시 해 보기</button><button type="button" class="cs-btn" data-a="device">이 기기 통계 보기</button></div></div></div>' +
      '<div class="cs-view" hidden>' +
      '<div class="cs-ctl">' + seg('period', '기간', PERIODS) + seg('mode', '보기', MODES) + seg('metric', '지표', METRICS) +
      '<div class="cs-ctl-r"><button type="button" class="cs-btn" data-a="refresh">새로 받기</button><button type="button" class="cs-btn" data-a="cs-csv">CSV로 내보내기</button></div></div>' +
      '<div class="cs-row2"><div class="cs-chips" role="group" aria-label="반 고르기"></div><span class="cs-upd" role="status"></span></div>' +
      '<div class="cs-list"><div class="cs-empty" hidden><b>서버는 정상이에요 · 자료 0건 (아직 보낸 반이 없어요)</b><span>비밀번호와 서버 연결은 맞아요. 교실 기기가 새 버전(상황판을 새로고침하거나 다시 켜기)을 받고 5~10분 지나면 이곳에 모여요. (설정의 「반별 사용 통계 보내기」가 켜져 있어야 해요)</span></div><div class="cs-sum"></div><section class="cs-card cs-heatcard"><div class="cs-hh"><div class="cs-htw"><h3 class="cs-ht"></h3><span class="cs-hs"></span></div><div class="cs-vbar">' + seg('view', '보기', VIEWS) + '<button type="button" class="cs-btn cs-png" data-a="cs-png" hidden>그림 저장(PNG)</button></div></div><div class="cs-ssum" hidden></div><div class="cs-clegend" role="group" aria-label="선·막대 켜고 끄기" hidden></div><div class="cs-scroll"><table class="cs-heat"></table></div><div class="cs-chart" hidden><div class="cs-cv"></div></div><div class="cs-legend"></div></section></div>' +
      '<div class="cs-detail" hidden></div></div>';
  }
  function build(host) {
    S.host = host;
    var root = H('div', { class: 'cs-root', 'data-state': 'none' }, skeleton());
    host.appendChild(root); S.root = root; S.mounted = true;
    root.addEventListener('click', onClick);
    root.addEventListener('keydown', onKey);
    loadPrefs();
    var rz = 0; global.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (S.data && S.root && S.root.getAttribute('data-state') === 'view') { var cv = Q('.cs-cv'); if (cv) cv._h = null; render(); } }, 200); });
    ['pointerdown', 'keydown'].forEach(function (ev) { root.addEventListener(ev, touch, true); });
  }
  function show(state) {
    S.root.setAttribute('data-state', state);
    ['pad', 'offline', 'view'].forEach(function (k) { Q('.cs-' + k).hidden = k !== state; });
  }
  function touch() { clearTimeout(S.idle); if (S.pin) S.idle = setTimeout(function () { lock('안 만지는 동안 잠갔어요.'); }, IDLE_MS); }

  // ───────── 비밀번호 칸 ─────────
  var padBuf = '';
  function padDots() { QA('.cs-dots i').forEach(function (d, i) { d.classList.toggle('on', i < padBuf.length); }); }
  function padMsg(t) { setText(Q('.cs-pm'), t || ''); }
  function openPad(msg) { padBuf = ''; padDots(); padMsg(msg || ''); show('pad'); var pb = Q('.cs-padbox'); if (pb) setTimeout(function () { pb.focus({ preventScroll: true }); }, 30); }
  function padKey(n) {
    if (Date.now() < S.wait) { padMsg('조금 뒤에 다시 눌러 주세요 (' + Math.ceil((S.wait - Date.now()) / 1000) + '초)'); return; }
    if (padBuf.length >= 4) return; padBuf += n; padDots(); padMsg('');
    if (padBuf.length === 4) { var pin = padBuf; setTimeout(function () { submitPin(pin); }, 120); }
  }
  function submitPin(pin) {
    padMsg('확인하는 중…'); S.pin = pin;
    load(true).then(function () { S.tries = 0; padBuf = ''; padDots(); }, function (e) {
      S.pin = ''; padBuf = ''; padDots();
      var c = e && e.code;
      if (c === 'pin' || c === 'locked' || c === 'nopin') {
        S.tries++; if (S.tries >= 3 && c === 'pin') { S.wait = Date.now() + 30000; S.tries = 0; }
        padMsg((e.message || '비밀번호가 맞지 않아요.') + (S.wait > Date.now() ? ' 30초 뒤에 다시 해 주세요.' : ''));
        log('blocked:' + c);
      } else offline(e);
    });
  }
  function log(t) { try { if (global.JMClassStatsMock) JMClassStatsMock.log.push({ ui: t }); } catch (e) {} }

  // ───────── 서버 없음 · 연결 실패 ─────────
  function offlineMsg(e) {
    var c = e && e.code, m = e && e.message ? String(e.message) : '';
    if (c === 'noapi') return ['주소 미설정', '반별 통계 서버를 연결하면 모든 반의 매일·누적 기록이 한곳에 모여요. 지금은 이 기기의 통계만 볼 수 있어요. (선생님: config.js 의 statApiUrl 에 웹 앱 /exec 주소를 넣어요. notices-backend/DEPLOY.md 「반별 사용 통계」)'];
    if (c === 'html') return ['서버 응답 오류 (JSON 이 아닌 답)', '웹 앱이 자료 대신 다른 화면을 돌려줬어요. 보통 배포의 「액세스 권한」이 「모든 사용자」가 아니거나, 주소가 옛 배포·다른 프로젝트일 때예요. (선생님: 배포 관리에서 액세스를 「모든 사용자」로 두고 새 버전 배포)'];
    if (c === 'http') return ['서버 응답 오류 (' + m + ')', '웹 앱 주소가 맞는지, 배포가 살아 있는지 확인해 주세요.'];
    if (c === 'timeout') return ['서버 응답 오류 (30초 넘게 답이 없어요)', '잠시 뒤에 「다시 해 보기」를 눌러 주세요. 계속되면 웹 앱 배포를 확인해요.'];
    if (c === 'net') return ['서버에 닿지 않았어요', '이 기기의 인터넷(또는 학교 차단)을 확인하고 다시 해 보세요. 이 기기의 통계는 그대로 볼 수 있어요.'];
    // 서버가 { ok:false, error, message } 로 답한 경우: 서버의 안내를 그대로 보여 줘요(시트 권한·시트 ID 오류 등)
    return ['서버 응답 오류', (m || '서버가 오류로 답했어요.') + (c && c !== 'server' ? ' (' + c + ')' : '') + ' — 선생님: Apps Script 「실행 내역」에서 같은 시각의 오류를 확인해요(시트 ID·권한 승인).'];
  }
  function offline(e) {
    clearInterval(S.timer); S.data = null;
    var noapi = !global.JMClassStatsApi || !JMClassStatsApi.url();
    var mm = offlineMsg(noapi ? { code: 'noapi' } : e);
    setText(Q('.cs-ot'), mm[0]); setText(Q('.cs-os'), mm[1]);
    Q('[data-a=retry]').hidden = noapi;
    show('offline');
  }

  // ───────── 불러오기 ─────────
  function load(first) {
    if (S.busy) return Promise.resolve();
    S.busy = true;
    return fetchData().then(function (j) {
      S.busy = false; S.err = ''; S.fetchedAt = Date.now();
      S.data = process(j);
      if (first) { try { if (global.JMAdminMode) JMAdminMode.set(true, 'stats'); } catch (e) {} S.root.classList.remove('cs-fresh'); show('view'); S.structSig = ''; S.chipSig = ''; startTimer(); touch(); }
      render();
    }, function (e) {
      S.busy = false;
      if (first) throw e;
      var c = e && e.code;
      if (c === 'pin' || c === 'locked') { lock('다시 비밀번호가 필요해요.'); return; }
      S.err = '연결이 끊겼어요. 마지막으로 받은 값을 보여 줘요.'; renderStatus();
    });
  }
  function startTimer() { clearInterval(S.timer); S.timer = setInterval(function () { if (!document.hidden && S.pin) load(false); else renderStatus(); }, REFRESH_MS); }
  function renderStatus() {
    if (!S.root || !S.data) return;
    var ago = Math.max(0, Math.round((Date.now() - S.fetchedAt) / 60000));
    var nrow = 0, lastT = ''; Object.keys(S.data.by).forEach(function (c) { Object.keys(S.data.by[c]).forEach(function (d) { nrow++; var tt = S.data.by[c][d].t || ''; if (tt > lastT) lastT = tt; }); });
    var t = (isMock() ? '연습 자료(가짜 서버) · ' : '') + (S.err ? S.err : (ago < 1 ? '서버 응답 정상 · 방금 받았어요' : '서버 응답 정상 · ' + ago + '분 전에 받았어요')) + ' · 자료 ' + nrow + '건' + (lastT ? ' · 마지막 기록 ' + lastT.slice(5) : '');
    var el = Q('.cs-upd'); setText(el, t); if (el.classList.contains('bad') !== !!S.err) el.classList.toggle('bad', !!S.err);
  }

  // ───────── 그리기 ─────────
  function render() {
    var D = S.data; if (!D || !S.root) return;
    renderControls(D); renderStatus();
    var detail = S.cls && D.classes.indexOf(S.cls) >= 0;
    setHidden(Q('.cs-list'), !!detail); setHidden(Q('.cs-detail'), !detail);
    var empty = !D.classes.length;
    setHidden(Q('.cs-empty'), !empty); setHidden(Q('.cs-sum'), empty || (S.view === 'school' && !detail)); // 학교 전체 보기는 요약 줄이 합계를 대신해요(그래프가 한 화면에 들어가게) setHidden(Q('.cs-heatcard'), empty);
    var chartOn = S.view !== 'heat';
    setHidden(Q('.cs-scroll'), chartOn); setHidden(Q('.cs-chart'), !chartOn); setHidden(Q('.cs-png'), !chartOn); setHidden(Q('.cs-clegend'), !chartOn); setHidden(Q('.cs-ssum'), S.view !== 'school');
    if (detail) renderDetail(D, S.cls); else if (!empty) { renderSummary(D); if (chartOn) renderChart(D); else renderHeat(D); }
  }
  function renderControls(D) {
    QA('.cs-sb').forEach(function (b) { var on = S[b.dataset.k] === b.dataset.v; if (b.classList.contains('on') !== on) { b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); } });
    var keys = Object.keys(S.sel), sig = D.classes.join(',') + '|' + keys.sort().join(',');
    var box = Q('.cs-chips');
    if (S.chipSig.split('|')[0] !== D.classes.join(',')) {
      box.innerHTML = '<button type="button" class="cs-chip all" data-c="" aria-pressed="false">모든 반</button>' + D.classes.map(function (c) { return '<button type="button" class="cs-chip" data-c="' + esc(c) + '" aria-pressed="false">' + esc(c) + '</button>'; }).join('');
    }
    QA('.cs-chip', box).forEach(function (b) { var on = b.dataset.c ? !!S.sel[b.dataset.c] : !keys.length; if (b.classList.contains('on') !== on) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); } });
    S.chipSig = sig;
  }

  // 요약 카드 네 장(오늘 기준 · 고른 반만)
  function renderSummary(D) {
    // 「외부인 둘러보기」(둘러보기 모드 방문, js/tour.js)는 반이 아니라서 요약의 반 수·순위에서 빼고, 입장 칸에 따로 적어요
    var TN = (global.JMClassUser && JMClassUser.TOUR_NAME) || '외부인 둘러보기';
    var list = selected(D).filter(function (c) { return c !== TN; }), box = Q('.cs-sum');
    var guestToday = selected(D).indexOf(TN) >= 0 ? metricOf((D.by[TN] || {})[D.today], 'v') : 0;
    if (!box.firstChild) box.innerHTML = [0, 1, 2, 3, 4].map(function (i) { return '<div class="cs-tile" data-i="' + i + '"><div class="cs-tl"></div><div class="cs-tv"></div><div class="cs-ts"></div><div class="cs-td"></div></div>'; }).join('');
    var today = D.today, hr = nowHour(D), pk = '', k;
    // 직전 기록일(오늘보다 앞선 날 중 고른 반의 기록이 있는 가장 최근 날)
    Object.keys(D.has).sort().forEach(function (d) { if (d < today && list.some(function (c) { return D.by[c] && D.by[c][d]; })) pk = d; });
    var act = list.filter(function (c) { return metricOf((D.by[c] || {})[today], 'min') > 0; });
    var tot = 0, byC = [], featT = {};
    list.forEach(function (c) { var r = (D.by[c] || {})[today], m = metricOf(r, 'min'); tot += m; if (m > 0) byC.push([c, m]); if (r) Object.keys(r.f || {}).forEach(function (f) { if (f !== 'bar') featT[f] = (featT[f] || 0) + (+r.f[f] || 0); }); });
    byC.sort(function (a, b) { return b[1] - a[1]; });
    var feats = Object.keys(featT).map(function (f) { return [f, featT[f]]; }).filter(function (x) { return x[1] > 0; }).sort(function (a, b) { return b[1] - a[1]; });
    var prevSame = 0; if (pk) list.forEach(function (c) { var r = (D.by[c] || {})[pk]; if (r) (r.h || []).forEach(function (x, h) { if (h <= hr) prevSame += +x || 0; }); });
    var prevAll = 0; if (pk) list.forEach(function (c) { prevAll += metricOf((D.by[c] || {})[pk], 'min'); });
    var none = !tot && !act.length;
    var absent = list.filter(function (c) { return act.indexOf(c) < 0; });
    function tile(i, label, val, sub, delta, dcls) {
      var t = Q('.cs-tile[data-i="' + i + '"]', box);
      setText(t.children[0], label); setText(t.children[1], val); setText(t.children[2], sub); setText(t.children[3], delta || ''); setCls(t.children[3], 'cs-td ' + (dcls || ''));
    }
    tile(0, '오늘 활동한 반', act.length + ' / ' + list.length + '반', none ? '오늘 기록이 아직 없어요' : (absent.length ? '아직 안 켠 반: ' + absent.slice(0, 4).join(', ') + (absent.length > 4 ? ' 외 ' + (absent.length - 4) : '') : '모든 반이 켰어요'), '', '');
    var d1 = '', dc = 'same';
    if (!pk) d1 = '비교할 이전 기록이 없어요';
    else if (!prevSame) d1 = '직전 기록일(' + md(pd(pk)) + ')에는 이 시각까지 기록이 없어요';
    else { var diff = tot - prevSame, pct = Math.round(diff / prevSame * 100); dc = diff > 0 ? 'up' : diff < 0 ? 'down' : 'same'; d1 = (diff > 0 ? '▲ 늘었어요 +' + diff + '분 (+' + pct + '%)' : diff < 0 ? '▼ 줄었어요 ' + diff + '분 (' + pct + '%)' : '＝ 같아요') + ' · ' + md(pd(pk)) + ' 같은 시각 대비'; }
    tile(1, '오늘 총 사용', none ? '—' : fmtMin(tot), pk ? '직전 기록일 ' + md(pd(pk)) + ' 하루 전체 ' + fmtMin(prevAll) : '', d1, dc);
    tile(2, '오늘 가장 많이 쓴 반', byC.length ? byC[0][0] + ' ' + fmtMin(byC[0][1]) : '—', byC[1] ? '2위 ' + byC[1][0] + ' ' + fmtMin(byC[1][1]) + (byC[2] ? ' · 3위 ' + byC[2][0] + ' ' + fmtMin(byC[2][1]) : '') : '', '', '');
    var vtot = 0, vby = [], vprev = 0;
    list.forEach(function (c) { var n = metricOf((D.by[c] || {})[today], 'v'); vtot += n; if (n > 0) vby.push([c, n]); if (pk) vprev += metricOf((D.by[c] || {})[pk], 'v'); });
    vby.sort(function (a, b) { return b[1] - a[1]; });
    tile(4, '오늘 입장 횟수', vtot ? fmtN(vtot) + '회' : '—', vby.length ? '가장 많은 반 ' + vby[0][0] + ' ' + vby[0][1] + '회' + (vby[1] ? ' · 2위 ' + vby[1][0] + ' ' + vby[1][1] + '회' : '') + ' · 입장한 반 ' + vby.length + '반' + (guestToday ? ' · 외부인 둘러보기 ' + guestToday + '명' : '') : (guestToday ? '외부인 둘러보기 ' + guestToday + '명' : '오늘 입장 기록이 아직 없어요'), pk ? '직전 기록일(' + md(pd(pk)) + ') ' + fmtN(vprev) + '회' : '', 'same');
    tile(3, '오늘 가장 많이 쓴 기능', feats.length ? fname(feats[0][0]) + ' ' + fmtN(feats[0][1]) + '번' : '—', feats[1] ? '2위 ' + fname(feats[1][0]) + ' ' + fmtN(feats[1][1]) + '번' + (feats[2] ? ' · 3위 ' + fname(feats[2][0]) + ' ' + fmtN(feats[2][1]) + '번' : '') : '', '', '');
  }

  // 히트맵(구조는 한 번 만들고 값이 바뀐 칸만 고쳐요)
  function renderHeat(D) {
    var list = selected(D), P = period(D), table = Q('.cs-heat');
    var sig = [S.period, list.join(','), P.cols.map(function (c) { return c.key; }).join(','), D.today].join('|');
    if (sig !== S.structSig) {
      S.structSig = sig;
      var head = '<thead><tr><th class="cs-cn corner" scope="col">반</th>' + P.cols.map(function (c) { return '<th scope="col" class="cs-dh' + (c.wk ? ' wk' : '') + (c.today ? ' today' : '') + '" data-d="' + c.key + '"><b>' + esc(c.label) + '</b><i>' + esc(c.sub) + '</i></th>'; }).join('') + '<th scope="col" class="cs-dh sum"><b>' + esc(P.colLabel === '학기' ? '학기 합계' : P.colLabel + ' 합계') + '</b></th>' + (S.period === 'term' ? '' : '<th scope="col" class="cs-dh term"><b>학기 누적</b></th>') + '</tr></thead>';
      var body = '<tbody>' + list.map(function (c) { return '<tr data-c="' + esc(c) + '"><th scope="row" class="cs-cn"><button type="button" class="cs-cb" data-open="' + esc(c) + '" aria-label="' + esc(c) + ' 자세히 보기">' + esc(c) + '<span aria-hidden="true">›</span></button></th>' + P.cols.map(function (col) { return '<td class="cs-c' + (col.wk ? ' wk' : '') + (col.today ? ' today' : '') + '" data-d="' + col.key + '" data-open="' + esc(c) + '"></td>'; }).join('') + '<td class="cs-c sum" data-open="' + esc(c) + '"></td>' + (S.period === 'term' ? '' : '<td class="cs-c term" data-open="' + esc(c) + '"></td>') + '</tr>'; }).join('') +
        '<tr class="all" data-c=""><th scope="row" class="cs-cn all">모든 반 합</th>' + P.cols.map(function (col) { return '<td class="cs-c all" data-d="' + col.key + '"></td>'; }).join('') + '<td class="cs-c all sum"></td>' + (S.period === 'term' ? '' : '<td class="cs-c all term"></td>') + '</tr></tbody>';
      table.innerHTML = head + body; table._h = null; QA('.cs-c', table).forEach(function (td) { td._v = null; });
    }
    var max = 0, vals = {}, tr;
    list.forEach(function (c) { var row = vals[c] = {}; P.cols.forEach(function (col) { var v = cellValue(D, c, col); row[col.key] = v; if (v > max) max = v; }); });
    var colTot = {}, allSum = 0, allTerm = 0;
    list.forEach(function (c) { P.cols.forEach(function (col) { colTot[col.key] = (colTot[col.key] || 0) + vals[c][col.key]; }); });
    var maxTot = 0; P.cols.forEach(function (col) { if ((colTot[col.key] || 0) > maxTot) maxTot = colTot[col.key] || 0; });
    var mx = S.metric, un = UNIT[mx], sumMax = 0, termMax = 0, sums = {}, terms = {};
    list.forEach(function (c) { sums[c] = sumOver(D, c, P.sumDays, mx); terms[c] = termTotal(D, c, mx); sumMax = Math.max(sumMax, sums[c]); termMax = Math.max(termMax, terms[c]); allSum += sums[c]; allTerm += terms[c]; });
    function put(td, v, m2, ariaName, future, vis) {
      var showV = mx !== 'v' && vis > 0;
      var key = v + '|' + m2 + '|' + (future ? 1 : 0) + '|' + (showV ? vis : 0) + '|' + mx; if (td._v === key) return; td._v = key;
      td.classList.toggle('future', !!future);
      var col = colorOf(v, m2), txt = v > 0 ? fmtN(v) : (future ? '' : '·');
      var html = esc(txt) + (showV ? '<small class="cs-vis">' + fmtN(vis) + '회</small>' : '');
      if (td._html !== html) { td._html = html; td.innerHTML = html; }
      td.style.backgroundColor = col.bg; td.style.color = col.fg || ''; td.classList.toggle('zero', !(v > 0));
      td.classList.toggle('hasvis', showV);
      td.setAttribute('aria-label', ariaName + ' ' + (v > 0 ? fmtVal(v, S.metric) : '기록 없음') + (showV ? ' · 입장 ' + fmtN(vis) + '회' : ''));
    }
    var vv = {}, colVis = {}, sumV = {}, termV = {}, allSumV = 0, allTermV = 0;
    list.forEach(function (c) {
      var row = vv[c] = {}; P.cols.forEach(function (col) { var n = cellVisits(D, c, col); row[col.key] = n; colVis[col.key] = (colVis[col.key] || 0) + n; });
      sumV[c] = sumOver(D, c, P.sumDays, 'v'); termV[c] = termTotal(D, c, 'v'); allSumV += sumV[c]; allTermV += termV[c];
    });
    QA('tbody tr', table).forEach(function (row) {
      var c = row.dataset.c, isAll = !c;
      QA('.cs-c', row).forEach(function (td) {
        var d = td.dataset.d, v, m2, nm, vis = 0;
        if (d) { vis = isAll ? (colVis[d] || 0) : vv[c][d]; v = isAll ? (colTot[d] || 0) : vals[c][d]; m2 = isAll ? maxTot : max; nm = (isAll ? '모든 반' : c) + ' ' + d.slice(4, 6) + '월 ' + d.slice(6) + '일'; if (S.period === 'term') nm = (isAll ? '모든 반' : c) + ' ' + md(pd(d)) + ' 주'; }
        else if (td.classList.contains('sum')) { vis = isAll ? allSumV : sumV[c]; v = isAll ? allSum : sums[c]; m2 = isAll ? allSum : sumMax; nm = (isAll ? '모든 반' : c) + ' ' + P.colLabel + ' 합계'; }
        else { vis = isAll ? allTermV : termV[c]; v = isAll ? allTerm : terms[c]; m2 = isAll ? allTerm : termMax; nm = (isAll ? '모든 반' : c) + ' 학기 누적'; }
        put(td, v, m2, nm, !!d && d > D.today, vis);
      });
    });
    setText(Q('.cs-ht'), MNAME[mx] + ' · ' + (S.mode === 'cum' ? '누적(학기 시작부터 그날까지)' : '일별'));
    setText(Q('.cs-hs'), P.label + ' · 단위 ' + un + (S.mode === 'cum' ? ' · 칸 = 학기 시작부터 쌓은 값' : '') + ' · 토·일은 기록이 없으면 숨겨요');
    var leg = Q('.cs-legend'), lh = '<span class="cs-scale"><span>적음</span><i class="cs-bar"></i><span>많음 (한 칸 최대 ' + fmtVal(max, mx) + ')</span></span><span class="cs-hint">반 이름이나 칸을 누르면 그 반을 자세히 봐요</span>' + (mx === 'v' ? '' : '<span class="cs-hint">칸 아래 작은 숫자 = 입장 횟수(회)</span>') + '<span class="cs-hint">입장 = 상황판 화면을 켜거나 새로고침해 연 횟수(기기마다 셈)</span>';
    if (!list.length) lh = '<span>이 조건에 맞는 반이 없어요</span>'; setHtml(leg, lh);
    if (!list.length && table.firstChild) { table.innerHTML = ''; S.structSig = ''; }
  }

  // ───────── 그래프(꺾은선 · 막대 · 쌓은 막대 · 반 비교) ─────────
  // x 칸은 표와 같아요(기록 없는 토·일 숨김). 빈 칸 규칙:
  //   · 어느 반도 기록이 없는 날(쉬는 날·서버 연결 전)과 아직 오지 않은 날 → 값 없음(선이 끊기고 막대 없음)
  //   · 다른 반은 기록이 있는데 이 반만 없는 날 → 0(그날 안 켠 것)
  //   · 누적: 첫 기록 전 날만 비우고, 그 뒤로는 쌓인 값을 이어 그려요
  function chartCols(D, P) {
    var first = Object.keys(D.has).sort()[0] || D.today;
    return P.cols.map(function (col) {
      var fut = col.days[0] > D.today, any = col.days.some(function (k) { return D.has[k]; });
      var nod = S.mode === 'cum' ? col.days[col.days.length - 1] < first : !any;
      return { label: col.label, sub: col.sub, title: col.title, today: col.today, future: fut, nodata: !fut && nod, skip: fut || nod, col: col };
    });
  }
  function valueFor(D, c, col, metric) {
    if (S.mode === 'day') return sumOver(D, c, col.days, metric);
    var upto = col.days[col.days.length - 1], t = 0, by = D.by[c] || {};
    Object.keys(by).forEach(function (k) { if (k >= TERM.from && k <= upto) t += metricOf(by[k], metric); });
    return t;
  }
  function classVals(D, c, cc, metric) { return cc.map(function (x) { return x.skip ? null : valueFor(D, c, x.col, metric); }); }
  function idxOf(D, c) { return D.classes.indexOf(c); }
  function clsColor(D, c) { return global.JMClassStatsChart.colorAt(idxOf(D, c)); }
  function totName(D) { return selected(D).length === D.classes.length ? '모든 반 합' : '고른 반 합'; }
  function chartBox(box, minH, maxH) {
    var list = Q('.cs-list'), lr = list.getBoundingClientRect(), br = box.getBoundingClientRect(), k = (lr.height / (list.offsetHeight || 1)) || 1;
    var top = (br.top - lr.top) / k + list.scrollTop, legH = Q('.cs-legend').offsetHeight || 40;
    return Math.max(minH, Math.min(maxH, Math.round(list.clientHeight - top - legH - 40)));
  }
  function renderChart(D) {
    var C = global.JMClassStatsChart, box = Q('.cs-chart'), cv = Q('.cs-cv'); if (!C || !box) return;
    var list = selected(D), P = period(D), mx = S.metric, un = UNIT[mx], cc = chartCols(D, P), fmt = fmtFor(mx), cum = S.mode === 'cum';
    var W = Math.round(box.clientWidth); if (W < 300) { requestAnimationFrame(function () { if (Q('.cs-chart').clientWidth >= 300) renderChart(S.data); }); return; }
    var vis = list.filter(function (c) { return !S.hide[c]; }), out = null, legend = [], tn = totName(D);
    function ser(c, metric) { return { id: c, name: c, color: clsColor(D, c), shape: idxOf(D, c), vals: classVals(D, c, cc, metric || mx) }; }
    function totVals(metric) { return cc.map(function (x) { if (x.skip) return null; var t = 0; list.forEach(function (c) { t += valueFor(D, c, x.col, metric || mx); }); return t; }); }
    var what = MNAME[mx] + ' · ' + (cum ? '누적(학기 시작부터)' : '일별');
    if (S.view === 'line') {
      var sr = vis.map(function (c) { return ser(c); });
      if (S.tot && list.length > 1) sr.push({ id: '__tot', name: tn, color: C.TOTAL, total: true, vals: totVals() });
      legend = sr.map(function (x) { return { name: x.name, color: x.color, shape: x.shape, total: x.total, kind: 'line' }; });
      if (sr.length) out = C.line({ w: W, h: chartBox(box, 400, 700), cols: cc, panels: [{ unit: un, fmt: fmt, series: sr }], endLabels: true, label: what + ' 꺾은선 그래프 · 반별 선 ' + sr.length + '개' });
    } else if (S.view === 'bar') {
      var one = vis.length === 1, btn = vis.length === list.length ? tn : '켠 반 합';
      function visVals() { return cc.map(function (x) { if (x.skip) return null; var t = 0; vis.forEach(function (c) { t += valueFor(D, c, x.col, mx); }); return t; }); }
      if (vis.length) out = C.bars({ w: W, h: chartBox(box, 400, 700), cols: cc, series: [{ name: one ? vis[0] : btn, color: one ? clsColor(D, vis[0]) : C.TOTAL, shape: one ? idxOf(D, vis[0]) : 0, vals: one ? classVals(D, vis[0], cc, mx) : visVals() }], unit: un, fmt: fmt, label: what + ' 막대 그래프 · ' + (one ? vis[0] : btn), totalName: btn });
      legend = vis.length ? [{ name: one ? vis[0] : btn, color: one ? clsColor(D, vis[0]) : C.TOTAL, kind: 'rect' }] : [];
    } else if (S.view === 'stack') {
      var ss = vis.map(function (c) { return ser(c); });
      legend = ss.map(function (x) { return { name: x.name, color: x.color, shape: x.shape, kind: 'rect' }; });
      if (ss.length) out = C.bars({ w: W, h: chartBox(box, 400, 700), cols: cc, series: ss, stack: true, unit: un, fmt: fmt, label: what + ' 쌓은 막대 그래프 · 반 ' + ss.length + '개', totalName: vis.length === list.length ? tn : '켠 반 합' });
    } else if (S.view === 'school') {
      var allSel = list.length === D.classes.length, cumS = cum;
      var sch = SCHOOL.map(function (m) { return { id: m[0], name: m[1], color: C.colorAt(m[2]), shape: m[2], fmt: fmtFor(m[0]), vals: totVals(m[0]) }; });
      var topS = sch.slice(0, 3).filter(function (x) { return !S.shide[x.id]; }), botS = sch.slice(3).filter(function (x) { return !S.shide[x.id]; }), pans = [];
      if (topS.length) pans.push({ title: '횟수(방문·기능 열기·학습 활동)', unit: '회·번', fmt: fmtFor('v'), series: topS });
      if (botS.length) pans.push({ title: '사용 분', unit: '분', fmt: fmtFor('min'), series: botS });
      legend = topS.concat(botS).map(function (x) { return { name: x.name, color: x.color, shape: x.shape, kind: 'line' }; });
      var scope = allSel ? '학교 전체(모든 반 합)' : '고른 반 합계(' + list.join(', ') + ')';
      what = scope + ' · ' + (cumS ? '누적(학기 시작부터)' : '일별');
      if (pans.length) out = C.line({ w: W, h: chartBox(box, 460, 760), cols: cc, panels: pans, endLabels: true, label: what + ' 지표별 꺾은선' });
      // 요약 줄: 기간 합계 + 하루 평균(기록 있는 날)
      var sDays = cumS ? termDays(D) : P.sumDays, aDays = (cumS ? termDays(D) : (S.period === 'today' ? P.patDays : P.sumDays)).filter(function (k) { return D.has[k]; });
      var tot4 = {}, avg4 = {};
      SCHOOL.forEach(function (m) { var t = 0, a = 0; list.forEach(function (c) { t += sumOver(D, c, sDays, m[0]); a += sumOver(D, c, aDays, m[0]); }); tot4[m[0]] = t; avg4[m[0]] = aDays.length ? a / aDays.length : 0; });
      function f4(o4, k) { return k === 'min' ? fmtMin(o4[k]) : fmtN(o4[k]) + UNIT[k]; }
      var sumLbl = cumS ? '학기 누적' : P.colLabel + ' 합계', avgLbl = (S.period === 'today' && !cumS ? '최근 14일 ' : '') + '하루 평균(기록 있는 ' + aDays.length + '일)';
      setHtml(Q('.cs-ssum'), '<div class="cs-srow"><span class="cs-sl">' + esc(sumLbl) + '</span>' + SCHOOL.map(function (m) { return '<span class="cs-si"><i>' + esc(m[1]) + '</i><b>' + esc(f4(tot4, m[0])) + '</b></span>'; }).join('') + '</div>' +
        '<div class="cs-srow"><span class="cs-sl">' + esc(avgLbl) + '</span>' + SCHOOL.map(function (m) { return '<span class="cs-si"><i>' + esc(m[1]) + '</i><b>' + esc(m[0] === 'min' ? fmtMin(avg4[m[0]]) : (Math.round(avg4[m[0]] * 10) / 10).toLocaleString('ko-KR') + UNIT[m[0]]) + '</b></span>'; }).join('') + '</div>');
    } else {
      // 반 비교: 고른 기간의 합계(누적이면 학기 누적). 왼쪽 = 고른 지표(순서 기준), 오른쪽 = 짝 지표(사용 분 ↔ 입장 횟수)
      var m2 = mx === 'v' ? 'min' : 'v', tot = function (c, m) { return cum ? termTotal(D, c, m) : sumOver(D, c, P.sumDays, m); };
      var rows = list.map(function (c) { return { name: c, color: clsColor(D, c), shape: idxOf(D, c), vals: [tot(c, mx), tot(c, m2)] }; }).sort(function (a, b) { return b.vals[0] - a.vals[0] || b.vals[1] - a.vals[1]; });
      var span = cum ? '학기 누적' : P.colLabel + ' 합계';
      var avail = chartBox(box, 300, 900), rowH = Math.max(46, Math.min(66, Math.floor((avail - 80) / Math.max(1, rows.length))));
      var rp = [{ title: MNAME[mx] + ' · ' + span, tip: MNAME[mx], unit: un, fmt: fmtFor(mx) }, { title: MNAME[m2] + ' · ' + span, tip: MNAME[m2], unit: UNIT[m2], fmt: fmtFor(m2) }];
      var keep = [0, 1].filter(function (k) { return !S.rhide[k]; });
      if (keep.length === 1) rows.sort(function (a, b) { return b.vals[keep[0]] - a.vals[keep[0]]; });
      var rows2 = rows.map(function (r) { return { name: r.name, color: r.color, shape: r.shape, vals: keep.map(function (k) { return r.vals[k]; }) }; });
      legend = keep.map(function (k) { return { name: rp[k].tip, color: '#5b6672', kind: 'rect' }; });
      if (rows2.length && keep.length) out = C.rank({ w: W, rowH: rowH, rows: rows2, panels: keep.map(function (k) { return rp[k]; }), label: '반 비교 · ' + span + ' · ' + rp[keep[0]].tip + ' 많은 순' });
    }
    // 반 켜고 끄기(꺾은선·쌓은 막대)
    var lg = Q('.cs-clegend');
    function lgBtn(a, attr, val, off, key, name) { return '<button type="button" class="cs-lg' + (off ? ' off' : '') + '" data-a="' + a + '" ' + attr + '="' + esc(val) + '" aria-pressed="' + (off ? 'false' : 'true') + '">' + key + '<span>' + esc(name) + '</span></button>'; }
    if (S.view === 'school') {
      setHtml(lg, SCHOOL.map(function (m, k) { return (k === 3 ? '<span class="cs-lgsep" aria-hidden="true"></span>' : '') + lgBtn('cs-stog', 'data-m', m[0], !!S.shide[m[0]], C.keySvg({ color: C.colorAt(m[2]), shape: m[2] }, 'line'), m[1] + ' (' + (m[0] === 'min' ? '분' : UNIT[m[0]]) + ')'); }).join('') + '<span class="cs-lgh">이름을 누르면 선을 켜고 꺼요 · 위 칸 = 횟수, 아래 칸 = 사용 분(눈금 따로)</span>');
    } else if (S.view === 'rank') {
      var m2r = mx === 'v' ? 'min' : 'v';
      setHtml(lg, [mx, m2r].map(function (m, k) { return lgBtn('cs-rtog', 'data-i', k, !!S.rhide[k], '<svg class="csx-key" viewBox="0 0 44 26" width="44" height="26" aria-hidden="true"><rect x="4" y="7" width="36" height="12" rx="4" fill="#5b6672"/></svg>', MNAME[m]); }).join('') + '<span class="cs-lgh">이름을 누르면 그 지표 막대를 켜고 꺼요(위 「지표」에서 고른 것이 왼쪽·순서 기준)</span>');
    } else {
      var kind = S.view === 'line' ? 'line' : 'rect';
      var lh = list.map(function (c) { var off = !!S.hide[c]; return '<button type="button" class="cs-lg' + (off ? ' off' : '') + '" data-a="cs-tog" data-c="' + esc(c) + '" aria-pressed="' + (off ? 'false' : 'true') + '">' + C.keySvg({ color: clsColor(D, c), shape: idxOf(D, c) }, kind) + '<span>' + esc(c) + '</span></button>'; }).join('');
      if (S.view === 'line' && list.length > 1) lh += '<button type="button" class="cs-lg tot' + (S.tot ? '' : ' off') + '" data-a="cs-tog" data-c="__tot" aria-pressed="' + (S.tot ? 'true' : 'false') + '">' + C.keySvg({ color: C.TOTAL, total: true }, 'line') + '<span>' + esc(tn) + ' (굵은 선)</span></button>';
      lh += '<span class="cs-lgh">이름을 누르면 ' + (S.view === 'line' ? '선' : S.view === 'bar' ? '그 반을 합계에 넣고 빼요' : '막대') + (S.view === 'bar' ? '' : '을 켜고 꺼요') + '</span>';
      setHtml(lg, lh);
    }
    var sub = P.label + ' · 단위 ' + un + ' · 토·일은 기록이 없으면 숨겨요';
    if (S.view === 'school') sub = P.label + ' · 위 칸 단위 회·번, 아래 칸 단위 분 · 토·일은 기록이 없으면 숨겨요';
    setText(Q('.cs-ht'), S.view === 'rank' ? '반 비교 · ' + (cum ? '학기 누적' : P.colLabel + ' 합계') : what);
    setText(Q('.cs-hs'), S.view === 'rank' ? (cum ? '학기 시작부터 오늘까지' : P.label) + ' · ' + (S.rhide[0] ? MNAME[mx === 'v' ? 'min' : 'v'] + ' 많은 순' : MNAME[mx] + ' 많은 순' + (S.rhide[1] ? '' : ' · 오른쪽은 ' + MNAME[mx === 'v' ? 'min' : 'v'])) : sub);
    var notes = {
      line: ['선이 끊긴 곳 = 어느 반도 기록이 없는 날(쉬는 날·서버 연결 전)', '그날 안 켠 반은 0', '선 위를 누르거나 손가락을 대면 그날 값을 모두 보여 줘요', '입장 = 상황판 화면을 켜거나 새로고침해 연 횟수'],
      school: ['선 = 고른 반을 모두 더한 값(반미설정 포함)', '선이 끊긴 곳 = 어느 반도 기록이 없는 날', '누르거나 손가락을 대면 그날 지표별 값', '입장 = 상황판 화면을 켜거나 새로고침해 연 횟수'],
      bar: [list.length === 1 ? '막대 = ' + list[0] + '의 날마다 값' : '막대 = 고른 반을 모두 더한 값(반 하나만 고르면 그 반)', '막대 위 숫자 = 가장 큰 날과 마지막 날', '막대를 누르면 값을 보여 줘요'],
      stack: ['아래부터 반 이름 순서로 쌓았어요', '막대 위 숫자 = 켠 반의 합', '막대를 누르면 반마다 값을 보여 줘요'],
      rank: ['두 지표는 눈금이 따로예요(줄 순서는 같아요)', '줄을 누르면 두 값을 함께 보여 줘요', '입장 = 상황판 화면을 켜거나 새로고침해 연 횟수']
    }[S.view] || [];
    setHtml(Q('.cs-legend'), out ? notes.map(function (t) { return '<span class="cs-hint">' + esc(t) + '</span>'; }).join('') : '<span>' + (list.length ? '켠 ' + (S.view === 'school' || S.view === 'rank' ? '지표' : '반') + '가 없어요. 위에서 이름을 눌러 켜 주세요.' : '이 조건에 맞는 반이 없어요') + '</span>');
    if (!out) { cv.innerHTML = ''; cv._h = null; S.chart = null; C.hide(box); return; }
    if (cv._h !== out.svg) { cv._h = out.svg; cv.innerHTML = out.svg; C.bind(box, out.geo); }
    // 요약 줄·범례를 채운 뒤 높이가 달라졌으면 한 번만 다시 재서 그려요(그래프 아래가 잘리지 않게)
    if (!S.reMeasure) { var lb = Q('.cs-list').getBoundingClientRect(), gb = Q('.cs-legend').getBoundingClientRect(); if (gb.bottom > lb.bottom + 2) { S.reMeasure = true; cv._h = null; renderChart(D); S.reMeasure = false; return; } }
    S.chart = { svg: out.svg, w: out.geo.w, h: out.geo.h, legend: legend, title: Q('.cs-ht').textContent + ' · ' + VNAME[S.view], sub: Q('.cs-hs').textContent };
  }
  function savePng() {
    var C = global.JMClassStatsChart; if (!C || !S.chart) return Promise.resolve('');
    var pn = (PERIODS.filter(function (p) { return p[0] === S.period; })[0] || [])[1] || '';
    var name = '상황판_반별통계_' + VNAME[S.view].replace(/\s/g, '') + '_' + (S.view === 'school' ? '' : MNAME[S.metric].replace(/\(.*\)/, '').replace(/\s/g, '') + '_') + pn.replace(/\s/g, '') + '_' + (S.data ? S.data.today : ymd(new Date())) + (isMock() ? '_연습자료' : '') + '.png';
    return C.savePng(S.chart.svg, { w: S.chart.w, h: S.chart.h, title: S.chart.title, sub: S.chart.sub, legend: S.chart.legend, foot: '서울정문학교 상황판 · 반별 통계' + (isMock() ? ' · 연습 자료(가짜 서버)' : ''), name: name });
  }

  // ───────── 반 상세 ─────────
  function svgBars(o) {
    var W = o.w, Ht = o.h, L = 86, R = 18, T = 30, B = 62, pw = W - L - R, ph = Ht - T - B, n = o.items.length, max = 0;
    o.items.forEach(function (it) { if (it.v > max) max = it.v; });
    var steps = o.min ? [5, 10, 15, 30, 60, 120, 180, 300, 600, 1200, 3000] : [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
    var step = steps[steps.length - 1]; for (var i = 0; i < steps.length; i++) if (Math.max(max, o.min ? 10 : 4) / steps[i] <= 4) { step = steps[i]; break; }
    var top = Math.ceil(Math.max(max, 1) / step) * step, y = function (v) { return T + ph - v / top * ph; };
    var s = '<svg viewBox="0 0 ' + W + ' ' + Ht + '" class="cs-svg" role="img" aria-label="' + esc(o.label) + '">';
    for (var v = 0; v <= top + 1e-9; v += step) s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="' + (v === 0 ? '#c2c2c2' : '#e7e7e7') + '"/><text x="' + (L - 12) + '" y="' + (y(v) + 7) + '" text-anchor="end" class="cs-tk">' + (o.min && v ? fmtMin(v) : fmtN(v)) + '</text>';
    var slot = pw / Math.max(1, n), bw = Math.max(6, Math.min(34, slot - 8)), pts = [];
    o.items.forEach(function (it, k) {
      var x = L + slot * k + (slot - bw) / 2, cx = x + bw / 2, hgt = it.v / top * ph;
      if (o.line) { if (!it.future) pts.push([cx, y(it.v)]); }
      else if (hgt > 0) s += '<rect x="' + x + '" y="' + (T + ph - hgt) + '" width="' + bw + '" height="' + hgt + '" rx="4" fill="' + o.color + '"><title>' + esc(it.title + ' ' + (o.min ? fmtMin(it.v) : fmtN(it.v) + '번')) + '</title></rect>';
      s += '<text x="' + cx + '" y="' + (T + ph + 28) + '" text-anchor="middle" class="cs-tk' + (it.today ? ' strong' : '') + '">' + esc(it.label) + '</text><text x="' + cx + '" y="' + (T + ph + 50) + '" text-anchor="middle" class="cs-tk sm">' + esc(it.sub) + '</text>';
      if (!o.line && it.v > 0 && (it.today || it.v === max)) s += '<text x="' + cx + '" y="' + (T + ph - hgt - 10) + '" text-anchor="middle" class="cs-val">' + (o.min ? fmtMin(it.v) : fmtN(it.v)) + '</text>';
    });
    if (o.line && pts.length) {
      s += '<path d="M' + pts[0][0] + ',' + (T + ph) + ' ' + pts.map(function (p) { return 'L' + p[0] + ',' + p[1]; }).join(' ') + ' L' + pts[pts.length - 1][0] + ',' + (T + ph) + 'Z" fill="' + o.color + '" opacity="0.14"/><polyline fill="none" stroke="' + o.color + '" stroke-width="4" stroke-linejoin="round" points="' + pts.map(function (p) { return p[0] + ',' + p[1]; }).join(' ') + '"/>';
      var lp = pts[pts.length - 1], lv = o.items.filter(function (x) { return !x.future; }).slice(-1)[0].v;
      s += '<circle cx="' + lp[0] + '" cy="' + lp[1] + '" r="7" fill="' + o.color + '"/><text x="' + Math.min(lp[0], W - R - 4) + '" y="' + (lp[1] - 16) + '" text-anchor="end" class="cs-val">' + (o.min ? fmtMin(lv) : fmtN(lv)) + '</text>';
    }
    return s + '</svg>';
  }
  function rangeOfRows(D, c, days, f) { return days.map(function (k) { return f((D.by[c] || {})[k]); }); }
  function streak(D, c) {
    var n = 0, d = pd(D.today), by = D.by[c] || {};
    for (var i = 0; i < 200 && ymd(d) >= TERM.from; i++, d = addDays(d, -1)) {
      var k = ymd(d), r = by[k], wk = d.getDay() === 0 || d.getDay() === 6;
      if (metricOf(r, 'min') > 0 || metricOf(r, 'v') > 0) n++;
      else if (k === D.today || wk || !D.has[k]) continue; // 오늘 아직 안 켠 것·토일·모든 반이 쉰 날은 끊지 않아요
      else break;
    }
    return n;
  }
  function lastSeen(D, c) {
    var by = D.by[c] || {}, ks = Object.keys(by).sort(), t = '', d = '';
    for (var i = ks.length - 1; i >= 0; i--) if (by[ks[i]].t) { t = by[ks[i]].t; d = ks[i]; break; }
    if (!t) return ['—', ''];
    var tm = t.slice(-5), day = t.slice(0, 10).replace(/-/g, '');
    var diff = Math.round((pd(D.today) - pd(day)) / 864e5);
    var when = diff === 0 ? '오늘' : diff === 1 ? '어제' : md(pd(day)) + '(' + WD[pd(day).getDay()] + ')';
    return [when + ' ' + tm, diff > 1 ? diff + '일 전' : ''];
  }
  // 접속 방식: 오늘(없으면 기간) 앱 창으로 연 기기 · 브라우저 탭으로 연 기기 수(같은 기기가 둘 다 쓰면 양쪽에 1). 서버가 안 주면 ''
  function viaText(D, by, P) {
    if (!D.via) return '';
    var r = by[D.today], a = 0, w = 0, lab = '오늘';
    if (r && (+r.va || +r.vw)) { a = +r.va || 0; w = +r.vw || 0; }
    else { lab = P.colLabel; P.sumDays.forEach(function (k) { var x = by[k]; if (x) { a += +x.va || 0; w += +x.vw || 0; } }); if (!a && !w) return ''; }
    var u = lab === '오늘' ? '대' : '';
    return lab + ' 앱 ' + a + u + ' · 브라우저 ' + w + u + (u ? '' : ' (기기×날)');
  }
  function renderDetail(D, c) {
    var box = Q('.cs-detail'), P = period(D), list = selected(D), idx = list.indexOf(c);
    var by = D.by[c] || {}, today = D.today, mx = S.metric;
    var sumMin = sumOver(D, c, P.sumDays, 'min'), tdMin = metricOf(by[today], 'min'), tdAct = metricOf(by[today], 'act');
    var used = P.sumDays.filter(function (k) { return metricOf(by[k], 'min') > 0; }).length;
    var termUsed = termDays(D).filter(function (k) { return metricOf(by[k], 'min') > 0; });
    var st = streak(D, c), ls = lastSeen(D, c);
    var tiles = [
      ['오늘 사용', tdMin ? fmtMin(tdMin) : '아직 없어요', '학습 활동 완료 ' + tdAct + '번'],
      ['입장 횟수', '오늘 ' + fmtN(metricOf(by[today], 'v')) + '회', '학기 ' + fmtN(termTotal(D, c, 'v')) + '회 · ' + P.colLabel + (P.colLabel === '학기' ? '' : ' ' + fmtN(sumOver(D, c, P.sumDays, 'v')) + '회') + ' · 켠/새로고침한 횟수'],
      [P.colLabel === '학기' ? '학기 합계' : P.colLabel + ' 합계', fmtMin(sumMin), used + '일 사용 · 쓴 날 평균 ' + (used ? fmtMin(sumMin / used) : '—')],
      ['학기 누적', fmtMin(termTotal(D, c, 'min')), termUsed.length + '일 사용 · 활동 완료 ' + fmtN(termTotal(D, c, 'act')) + '번'],
      ['연속 사용', st + '일', '수업일 기준(토·일·쉬는 날은 건너뛰어요)'],
      ['최근 기록', ls[0], viaText(D, by, P) || ls[1] || '기록은 5~10분 간격으로 도착해요']
    ];
    var items = P.cols.map(function (col) { return { label: col.label, sub: col.sub, today: col.today, title: col.title, col: col }; });
    function series(metric) {
      var run = 0, all = termDays(D);
      return items.map(function (it) {
        var v = S.mode === 'cum' ? cellValueFor(D, c, it.col, metric) : sumOver(D, c, it.col.days, metric);
        return { label: it.label, sub: it.sub, today: it.today, title: it.title, v: v, future: it.col.days[0] > D.today };
      });
    }
    function cellValueFor(D2, c2, col, metric) { var upto = col.days[col.days.length - 1], t = 0; Object.keys(D2.by[c2] || {}).forEach(function (k) { if (k >= TERM.from && k <= upto) t += metricOf(D2.by[c2][k], metric); }); return t; }
    var cum = S.mode === 'cum', W = 920, HH = 330;
    // 이 반의 사용 분 · 입장 횟수 꺾은선(두 칸, x 는 같이 · 눈금은 따로 — 한 그림에 두 눈금을 겹치지 않아요)
    var C = global.JMClassStatsChart, dcc = chartCols(D, P), dl = null;
    if (C) {
      var col0 = clsColor(D, c), sh0 = idxOf(D, c);
      dl = C.line({ w: 1640, h: 470, cols: dcc, endValue: true, area: true, label: c + ' ' + (cum ? '누적' : '날마다') + ' 사용 분과 입장 횟수 꺾은선',
        panels: [{ title: (cum ? '누적 ' : '') + '사용 분', unit: '분', fmt: fmtFor('min'), series: [{ id: 'min', name: '사용 분', color: col0, shape: sh0, vals: classVals(D, c, dcc, 'min') }] },
          { title: (cum ? '누적 ' : '') + '입장 횟수', unit: '회', fmt: fmtFor('v'), series: [{ id: 'v', name: '입장 횟수', color: col0, shape: sh0, vals: classVals(D, c, dcc, 'v') }] }] });
    }
    var ch1 = svgBars({ w: W, h: HH, items: series('min'), min: true, color: '#257de0', line: cum, label: c + ' ' + (cum ? '누적' : '날마다') + ' 사용 분' });
    var ch2 = svgBars({ w: W, h: HH, items: series('act'), min: false, color: '#00b894', line: cum, label: c + ' ' + (cum ? '누적' : '날마다') + ' 학습 활동(완료)' });
    // 기능별 비율
    var ft = {}, ftot = 0; P.patDays.forEach(function (k) { var r = by[k]; if (r) Object.keys(r.f || {}).forEach(function (f) { if (f !== 'bar') { ft[f] = (ft[f] || 0) + (+r.f[f] || 0); ftot += +r.f[f] || 0; } }); });
    var fr = Object.keys(ft).map(function (k) { return [k, ft[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
    var top = fr.slice(0, 7), rest = fr.slice(7).reduce(function (a, x) { return a + x[1]; }, 0); if (rest) top.push(['other', rest]);
    var fmax = top.length ? top[0][1] : 1;
    var fhtml = top.length ? top.map(function (x) { var pct = Math.round(x[1] / ftot * 100); return '<div class="cs-fr"><span class="cs-fn">' + esc(fname(x[0])) + '</span><span class="cs-ft"><i style="width:' + Math.max(2, Math.round(x[1] / fmax * 100)) + '%"></i></span><b>' + pct + '%</b><span class="cs-fc">' + fmtN(x[1]) + '번</span></div>'; }).join('') : '<p class="cs-none">이 기간 기능 열기 기록이 없어요</p>';
    // 요일 × 시간대(평균 분)
    var cell = {}, cnt = {}, hmax = 0;
    P.patDays.forEach(function (k) { var r = by[k]; if (!r || !(metricOf(r, 'min') > 0)) return; var wd = pd(k).getDay(); cnt[wd] = (cnt[wd] || 0) + 1; (r.h || []).forEach(function (m, h) { cell[wd + ':' + h] = (cell[wd + ':' + h] || 0) + (+m || 0); }); });
    var wds = [1, 2, 3, 4, 5].concat([6, 0].filter(function (w) { return cnt[w]; })), hrs = [8, 9, 10, 11, 12, 13, 14, 15, 16];
    wds.forEach(function (w) { hrs.forEach(function (h) { var v = (cell[w + ':' + h] || 0) / (cnt[w] || 1); if (v > hmax) hmax = v; }); });
    var phtml = '<table class="cs-pat"><thead><tr><th></th>' + hrs.map(function (h) { return '<th>' + h + '시</th>'; }).join('') + '</tr></thead><tbody>' + wds.map(function (w) {
      return '<tr><th>' + WD[w] + '요일</th>' + hrs.map(function (h) { var v = (cell[w + ':' + h] || 0) / (cnt[w] || 1), col = colorOf(v, hmax); return '<td style="background:' + col.bg + ';color:' + (col.fg || '') + '" aria-label="' + WD[w] + '요일 ' + h + '시 평균 ' + Math.round(v) + '분">' + (v >= 0.5 ? Math.round(v) : '') + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table>';
    var head = '<div class="cs-dhead"><button type="button" class="cs-btn" data-a="back">← 모든 반</button><div class="cs-dnav"><button type="button" class="cs-btn sq" data-a="prev" aria-label="앞 반"' + (idx <= 0 ? ' disabled' : '') + '>‹</button><h2 class="cs-dtitle">' + esc(c) + '</h2><button type="button" class="cs-btn sq" data-a="next" aria-label="다음 반"' + (idx < 0 || idx >= list.length - 1 ? ' disabled' : '') + '>›</button></div><span class="cs-dsub">' + esc(P.label) + ' · ' + (cum ? '누적' : '일별') + '</span></div>';
    var html = head + '<div class="cs-dtiles">' + tiles.map(function (t) { return '<div class="cs-tile"><div class="cs-tl">' + esc(t[0]) + '</div><div class="cs-tv">' + esc(t[1]) + '</div><div class="cs-ts">' + esc(t[2]) + '</div></div>'; }).join('') + '</div>' +
      (dl ? '<section class="cs-card cs-dlcard"><h3>' + (cum ? '누적 사용 분 · 입장 횟수' : '날마다 사용 분 · 입장 횟수') + '</h3><p class="cs-sub">' + esc(P.label) + ' · 위 = 사용 분, 아래 = 입장 횟수(눈금 따로) · 선이 끊긴 곳 = 어느 반도 기록이 없는 날 · 누르면 그날 값</p><div class="cs-dline">' + dl.svg + '</div></section>' : '') +
      '<div class="cs-d2"><section class="cs-card"><h3>' + (cum ? '누적 사용 분' : '날마다 사용 분') + '</h3><p class="cs-sub">막대 위 숫자 = 가장 많이 쓴 날과 오늘</p>' + ch1 + '</section><section class="cs-card"><h3>' + (cum ? '누적 학습 활동' : '날마다 학습 활동') + '(완료)</h3><p class="cs-sub">달력·옷 입히기·날씨 고르기 등을 끝까지 한 횟수</p>' + ch2 + '</section></div>' +
      '<div class="cs-d2"><section class="cs-card"><h3>기능별 비율</h3><p class="cs-sub">' + (S.period === 'today' ? '최근 14일' : esc(P.label)) + ' · 정이·무니 메뉴 열기는 뺐어요</p>' + fhtml + '</section><section class="cs-card"><h3>요일 · 시간대 패턴</h3><p class="cs-sub">' + (S.period === 'today' ? '최근 14일' : esc(P.label)) + ' · 칸 = 그 요일·시각 평균 사용 분</p>' + phtml + '</section></div>';
    if (box._h !== html) { var sc = box.scrollTop; box._h = html; box.innerHTML = html; box.scrollTop = sc; var dh = Q('.cs-dline', box); if (dh && dl) C.bind(dh, dl.geo); }
  }

  // ───────── CSV ─────────
  function csvCell(v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function exportCsv() {
    var D = S.data; if (!D) return '';
    var P = period(D), list = selected(D), days = {};
    P.cols.forEach(function (c) { c.days.forEach(function (k) { days[k] = 1; }); }); P.sumDays.forEach(function (k) { days[k] = 1; });
    var fk = ['detail', 'hours', 'outfit', 'dust', 'meal', 'timetable', 'calendar', 'daily', 'worksheet', 'stats', 'classplate', 'settings', 'credits', 'other'];
    var rows = [['날짜', '요일', '반', '사용 분', '기능 열기(메뉴 제외)', '학습 활동(완료)', '학습 활동(단계)', '내려받기', '방문(켠 횟수)', '정이·무니 메뉴 열기'].concat(fk.map(fname)).concat(['기록한 기기 수', '앱으로 연 기기', '브라우저로 연 기기', '마지막 기록'])];
    Object.keys(days).sort().forEach(function (k) {
      list.forEach(function (c) {
        var r = (D.by[c] || {})[k]; if (!r) return;
        rows.push([k.slice(0, 4) + '-' + k.slice(4, 6) + '-' + k.slice(6), WD[pd(k).getDay()], c, r.m || 0, metricOf(r, 'f'), r.a || 0, r.s || 0, r.dl || 0, r.v || 0, (r.f && r.f.bar) || 0].concat(fk.map(function (f) { return (r.f && r.f[f]) || 0; })).concat([r.n || 1, D.via ? (+r.va || 0) : '', D.via ? (+r.vw || 0) : '', r.t || '']));
      });
    });
    return '﻿' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
  }
  function downloadCsv() {
    var txt = exportCsv(); if (!txt) return '';
    var pn = (PERIODS.filter(function (p) { return p[0] === S.period; })[0] || [])[1] || '';
    var name = '상황판_사용기록_반별_' + pn.replace(/\s/g, '') + '_' + (S.data ? S.data.today : ymd(new Date())) + (isMock() ? '_연습자료' : '') + '.csv';
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    return name;
  }

  // ───────── 누르기 · 키보드 ─────────
  function onClick(e) {
    var t = e.target.closest('button, td[data-open]'); if (!t || !S.root.contains(t)) return;
    if (t.dataset.n != null && t.classList.contains('cs-key')) { padKey(t.dataset.n); return; }
    if (t.classList.contains('cs-sb')) {
      var k = t.dataset.k, v = t.dataset.v; S[k] = v;
      if (k === 'view') { if (v === 'line' && !S.metricPicked) S.metric = S.lm; savePrefs(); } // 꺾은선의 기본 지표 = 방문(입장 횟수)
      if (k === 'metric') { S.metricPicked = true; if (S.view === 'line') { S.lm = v; savePrefs(); } }
      render(); return;
    }
    if (t.dataset.a === 'cs-stog') { var sm = t.dataset.m; if (S.shide[sm]) delete S.shide[sm]; else S.shide[sm] = 1; savePrefs(); render(); return; }
    if (t.dataset.a === 'cs-rtog') { var ri = +t.dataset.i; if (S.rhide[ri]) delete S.rhide[ri]; else S.rhide[ri] = 1; savePrefs(); render(); return; }
    if (t.dataset.a === 'cs-tog') { var tc = t.dataset.c; if (tc === '__tot') { S.tot = !S.tot; savePrefs(); } else if (S.hide[tc]) delete S.hide[tc]; else S.hide[tc] = 1; render(); return; }
    if (t.dataset.a === 'cs-png') { t.disabled = true; savePng().then(function (n) { t.disabled = false; if (n) setText(Q('.cs-upd'), '그림을 저장했어요: ' + n); }, function () { t.disabled = false; setText(Q('.cs-upd'), '그림 저장이 안 됐어요. 이 브라우저에서는 화면 캡처를 써 주세요.'); }); return; }
    if (t.classList.contains('cs-chip')) {
      var c = t.dataset.c; if (!c) S.sel = {}; else { if (S.sel[c]) delete S.sel[c]; else S.sel[c] = 1; }
      if (S.cls && Object.keys(S.sel).length && !S.sel[S.cls]) S.cls = null;
      render(); return;
    }
    if (t.dataset.open) { S.cls = t.dataset.open; render(); var d = Q('.cs-detail'); if (d) d.scrollTop = 0; return; }
    var a = t.dataset.a;
    if (a === 'pad-back') { padBuf = padBuf.slice(0, -1); padDots(); return; }
    if (a === 'pad-cancel') { if (S.host && S.onCancel) S.onCancel(); return; }
    if (a === 'refresh') { t.disabled = true; load(false).then(function () { t.disabled = false; }); return; }
    if (a === 'cs-csv') { var n = downloadCsv(); setText(Q('.cs-upd'), '내려받았어요: ' + n); return; }
    if (a === 'back') { S.cls = null; render(); return; }
    if (a === 'prev' || a === 'next') { var l = selected(S.data), i = l.indexOf(S.cls) + (a === 'prev' ? -1 : 1); if (l[i]) { S.cls = l[i]; render(); } return; }
    if (a === 'retry') { padBuf = ''; if (S.pin) { load(true).catch(offline); } else openPad(''); return; }
    if (a === 'device') { if (S.onCancel) S.onCancel(); return; }
  }
  function onKey(e) {
    if (S.root.getAttribute('data-state') === 'pad') {
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); padKey(e.key); }
      else if (e.key === 'Backspace') { e.preventDefault(); padBuf = padBuf.slice(0, -1); padDots(); }
    }
  }

  // 「이 기기 통계」로 잠깐 돌아갈 때: 화면·갱신만 멈추고, 인증(메모리의 비밀번호)은 10분 무조작 전까지 그대로 둬요
  function pause() { clearInterval(S.timer); if (S.root && S.root.getAttribute('data-state') === 'view') touch(); }
  // ───────── 바깥에서 쓰는 길 ─────────
  function lock(msg) {
    S.pin = ''; S.data = null; S.cls = null; S.sel = {}; clearInterval(S.timer); clearTimeout(S.idle); S.structSig = ''; S.chipSig = ''; padBuf = '';
    S.hide = {}; S.chart = null; S.metricPicked = false; if (S.view === 'line') S.metric = S.lm;
    if (S.root) { var cv0 = Q('.cs-cv'); if (cv0) { cv0.innerHTML = ''; cv0._h = null; } Q('.cs-sum').textContent = ''; Q('.cs-heat').innerHTML = ''; Q('.cs-detail').innerHTML = ''; Q('.cs-detail')._h = null; Q('.cs-chips').textContent = ''; Q('.cs-legend')._h = null; if (msg !== false) openPad(typeof msg === 'string' ? msg : ''); }
  }
  /** 통계 화면 안에서: host 칸에 비밀번호 칸 → 반별 보기. onCancel: 「이 기기 통계」로 돌아갈 때 */
  function enter(host, o) {
    o = o || {};
    if (!S.mounted || S.host !== host) { if (S.root && S.root.parentNode) S.root.parentNode.removeChild(S.root); build(host); }
    S.onCancel = o.onCancel || null;
    if (S.pin && S.data) { show('view'); render(); startTimer(); return; }
    if (!global.JMClassStatsApi || !JMClassStatsApi.url()) { offline(); return; } // 서버가 없으면 비밀번호부터 묻지 않아요
    openPad('');
  }
  /** 이미 관리자 비밀번호로 들어온 화면(관리 화면 탭)에서: 비밀번호를 바로 받아 보여 줘요 */
  function mount(host, o) {
    o = o || {};
    if (global.JMTour && JMTour.on) return; // 둘러보기: 관리 화면 탭도 열리지 않지만 한 번 더
    if (!S.mounted || S.host !== host) { if (S.root && S.root.parentNode) S.root.parentNode.removeChild(S.root); build(host); }
    S.onCancel = null;
    if (!global.JMClassStatsApi || !JMClassStatsApi.url()) { offline(); return; }
    if (!o.pin && S.pin && S.data) { show('view'); render(); startTimer(); touch(); return; } // 이 탭에서 이미 인증했고 10분 안 지났으면 다시 묻지 않아요(비밀번호는 메모리에만)
    if (!o.pin) { openPad(''); return; }
    S.pin = String(o.pin);
    load(true).catch(function (e) { S.pin = ''; if (e && (e.code === 'pin' || e.code === 'locked' || e.code === 'nopin')) openPad(e.message || ''); else offline(e); });
  }
  // 통계 화면(stats-view.js)이 만들어질 때 한 번 불러요: 오른쪽 위 「관리자 보기」 단추와 반별 보기 자리를 붙여요.
  function attach(el) {
    var acts = el.querySelector('.st-acts'), btn = H('button', { type: 'button', class: 'st-btn st-lock', 'data-a': 'cs-admin', 'aria-pressed': 'false', 'aria-label': '관리자 보기: 반별 통계' }, LOCK_SVG + '<span>관리자 보기</span>');
    acts.insertBefore(btn, acts.firstChild);
    var host = H('div', { class: 'cs-host', hidden: true }); el.insertBefore(host, el.querySelector('.st-confirm'));
    function setMode(on) {
      el.classList.toggle('st-admin', on); host.hidden = !on; btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.querySelector('span').textContent = on ? '이 기기 통계' : '관리자 보기';
      var cl = el.querySelector('.st-cls'); if (on && cl) cl.textContent = '반별 통계 · 관리자';
      if (on) enter(host, { onCancel: function () { setMode(false); } });
      else { pause(); var b2 = el.querySelector('[data-a=close]'); if (global.JMStats && JMStats.render) JMStats.render(); }
    }
    btn.addEventListener('click', function () {
      if (global.JMTour && JMTour.on) { if (JMTour.deny) JMTour.deny('반별 통계(관리자 보기)'); return; } // 둘러보기: 관리자 비밀번호·반별 숫자 없음
      setMode(!el.classList.contains('st-admin')); btn.focus({ preventScroll: true });
    });
    S.leave = function () { if (el.classList.contains('st-admin')) { el.classList.remove('st-admin'); host.hidden = true; btn.setAttribute('aria-pressed', 'false'); btn.querySelector('span').textContent = '관리자 보기'; } };
    if (new URLSearchParams(location.search).get('stats') === 'admin' && !(global.JMTour && JMTour.on)) setTimeout(function () { setMode(true); }, 1500);
  }
  function onClose() { lock(false); S.onCancel = null; if (S.leave) S.leave(); }
  function active() { return !!(S.root && S.root.getAttribute('data-state') && S.root.getAttribute('data-state') !== 'none' && S.root.offsetParent !== null); }

  global.JMClassStats = { _termOf: termOf, _term: TERM,
    attach: attach, enter: enter, mount: mount, lock: lock, onClose: onClose, active: active, LOCK_SVG: LOCK_SVG,
    _state: function () { return { pin: !!S.pin, data: !!S.data, state: S.root && S.root.getAttribute('data-state'), period: S.period, mode: S.mode, metric: S.metric, view: S.view, tot: S.tot, hide: Object.keys(S.hide), shide: Object.keys(S.shide), rhide: Object.keys(S.rhide), cls: S.cls }; },
    _png: savePng,
    _csv: exportCsv
  };
})(window);
