/*
 * class-stats-view.js — 관리자 「통계」 확장 보기: 반별 매일·누적 통계 · 서울정문학교 상황판
 * ------------------------------------------------------------------------------------------
 * 어디서 열리나: 정이·무니 바 「통계」 → 오른쪽 위 자물쇠(관리자 비밀번호 4자리) → 이 화면.
 *   (관리 화면 「사용 통계」 탭에서도 같은 화면이 열려요.) 관리자 확인 전에는 반별 숫자를 받지도, 그리지도 않아요.
 * 자료: 반통계 웹 앱(notices-backend/Stats.gs)의 classStatGet — config.js 의 statApiUrl. 시험: ?mockstats(가짜 서버).
 * 보여 주는 것(2026-12-29 새 짜임 — 한 화면에 한 가지씩):
 *   ① 한 줄: 기간 · 반 고르기(눌러 펼침) · 더 보기(누적, 자세한 그래프, 새로 받기, CSV·그림 저장)
 *   ② 숫자 카드 네 장(방문·사용 시간·기능 열기·학습 활동) = 지표 고르는 단추. 누른 카드가 아래 그래프에 나와요.
 *   ③ 그래프 한 장: 날마다(막대) · 반 비교 · 표. 반을 누르면 같은 화면이 그 반 것으로 바뀌고, 많이 쓴 기능·요일×시간대가 더 나와요.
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
  // 지표 네 가지(숫자 카드 차례). MSAY = 제목 옆에 적는 쉬운 뜻
  var METRICS = [['v', '방문'], ['min', '사용 시간'], ['f', '기능 열기'], ['act', '학습 활동']];
  var UNIT = { min: '분', f: '번', act: '번', v: '회' };
  var MNAME = { min: '사용 시간', f: '기능 열기', act: '학습 활동', v: '방문' };
  var MSAY = { v: '상황판을 켜거나 새로 연 횟수예요', min: '상황판을 켜 두고 쓴 시간이에요', f: '날씨·급식·시간표 같은 메뉴를 연 횟수예요', act: '달력·옷 입기 같은 활동을 끝까지 한 횟수예요' };
  // 보기: 앞의 셋은 늘 보이는 단추, 뒤의 셋(MOREV)은 「더 보기」 안. 고른 보기는 이 기기에 기억해요(jm-weather.statsview).
  var VIEWS = [['bar', '날마다'], ['rank', '반 비교'], ['heat', '표']];
  var MOREV = [['school', '네 가지 한꺼번에'], ['line', '반마다 선으로'], ['stack', '반마다 쌓아서']];
  var VNAME = { heat: '표', school: '네 가지 한꺼번에', line: '반마다 선', bar: '날마다', stack: '반마다 쌓기', rank: '반 비교' };
  var BLUE = '#257de0', BLUE_DARK = '#1757ac', BLUE_SOFT = '#6aabf1';
  // 네 가지 한꺼번에: 반이 아니라 지표마다 선 하나(위 칸 = 횟수 지표 셋, 아래 칸 = 사용 시간 — 단위가 달라 한 눈금에 섞지 않아요)
  var SCHOOL = [['v', '방문', 0], ['f', '기능 열기', 1], ['act', '학습 활동', 2], ['min', '사용 시간', 6]];
  var PREF_KEY = 'jm-weather.statsview';
  var REFRESH_MS = 60000, IDLE_MS = 10 * 60 * 1000;

  var S = { root: null, pin: '', data: null, period: 'today', mode: 'day', metric: 'v', view: 'bar', pop: '', hide: {}, shide: {}, tot: false, chart: null, sel: {}, cls: null, fetchedAt: 0, err: '', timer: 0, idle: 0, tries: 0, wait: 0, host: null, busy: false, structSig: '', chipSig: '', mounted: false };

  // ───────── 작은 도구 ─────────
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function pd(s) { return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function md(d) { return (d.getMonth() + 1) + '/' + d.getDate(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmtMin(m) { m = Math.round(m); if (m < 60) return m + '분'; var h = Math.floor(m / 60), r = m % 60; return fmtN(h) + '시간' + (r ? ' ' + r + '분' : ''); }
  function fmtN(n) { n = Math.round(n); return n.toLocaleString('ko-KR'); }
  function fmtVal(v, metric) { return metric === 'min' ? fmtMin(v) : fmtN(v) + (metric === 'v' ? '회' : '번'); }
  // 그래프 글자: 짧게(선 끝·막대 위) = 127분 · 3회 / 길게(툴팁) = 2시간 7분
  function fmtFor(metric) { return function (v, short) { v = Math.round(v || 0); if (metric === 'min') return fmtN(v) + '분' + (!short && v >= 60 ? ' (' + fmtMin(v) + ')' : ''); return fmtN(v) + UNIT[metric]; }; }
  // v:2 = 새 짜임(2026-12-29)에서 적은 값. 그 전에 적어 둔 보기는 따르지 않고 새 첫 화면(날마다)으로 열어요
  function loadPrefs() {
    try { var o = JSON.parse(localStorage.getItem(PREF_KEY) || '{}') || {}; if (o.v !== 2) return; if (VNAME[o.view]) S.view = o.view; if (UNIT[o.mx]) S.metric = o.mx; S.tot = !!o.tot; (o.sh || []).forEach(function (k) { if (UNIT[k]) S.shide[k] = 1; }); } catch (e) {}
  }
  function savePrefs() { try { localStorage.setItem(PREF_KEY, JSON.stringify({ v: 2, view: S.view, mx: S.metric, tot: S.tot ? 1 : 0, sh: Object.keys(S.shide) })); } catch (e) {} }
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
  // 지금 화면이 다루는 반: 한 반을 열었으면 그 반만, 아니면 고른 반
  function detailOn(D) { return !!S.cls && D.classes.indexOf(S.cls) >= 0; }
  function scope(D) { return detailOn(D) ? [S.cls] : selected(D); }
  function viewNow(D) { return detailOn(D) ? 'bar' : S.view; }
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
      label = '최근 14일'; colLabel = '오늘';
    } else if (p === 'week') {
      var mon = addDays(t, -((t.getDay() + 6) % 7)); cols = rangeDays(mon, addDays(mon, 6)).map(dayCol).filter(visible);
      sumDays = rangeDays(mon, t); patDays = sumDays; label = '이번 주 ' + md(mon) + '~' + md(addDays(mon, 6)); colLabel = '이번 주';
    } else if (p === 'month') {
      var f = new Date(t.getFullYear(), t.getMonth(), 1), l = new Date(t.getFullYear(), t.getMonth() + 1, 0);
      cols = rangeDays(f, l).map(dayCol).filter(visible); sumDays = rangeDays(f, t); patDays = sumDays; label = (t.getMonth() + 1) + '월'; colLabel = '이번 달';
    } else {
      var a = pd(TERM.from), e = pd(TERM.to), end = t < e ? t : e; sumDays = termDays(D); patDays = sumDays;
      var mon0 = addDays(a, -((a.getDay() + 6) % 7));
      for (var w = mon0; w <= end; w = addDays(w, 7)) {
        var days = rangeDays(w, addDays(w, 6)).filter(function (k) { return k >= TERM.from && k <= TERM.to; });
        cols.push({ key: ymd(w), days: days, label: md(w), sub: '', wk: false, today: days.indexOf(D.today) >= 0, title: md(w) + ' 주' });
      }
      label = '이번 학기 · 한 주씩'; colLabel = '학기';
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
      '<div class="cs-ctl">' + seg('period', '기간', PERIODS) +
      '<div class="cs-popw"><button type="button" class="cs-btn cs-pick" data-a="pop" data-p="cls" aria-expanded="false"><span class="cs-pickt">모든 반</span><i aria-hidden="true">▾</i></button><div class="cs-pop cs-chips" data-p="cls" role="group" aria-label="반 고르기" hidden></div></div>' +
      '<div class="cs-ctl-r"><span class="cs-upd" role="status"></span><div class="cs-popw"><button type="button" class="cs-btn cs-more" data-a="pop" data-p="more" aria-expanded="false"><span>더 보기</span><i aria-hidden="true">▾</i></button>' +
      '<div class="cs-pop cs-menu" data-p="more" role="group" aria-label="더 보기" hidden><p class="cs-mt">숫자 세는 법</p>' + seg('mode', '숫자 세는 법', [['day', '날마다 따로'], ['cum', '쌓아서(누적)']]) +
      '<p class="cs-mt">자세한 그래프</p>' + seg('view', '자세한 그래프', MOREV) +
      '<p class="cs-mt">자료</p><div class="cs-mrow"><button type="button" class="cs-btn" data-a="refresh">새로 받기</button><button type="button" class="cs-btn" data-a="cs-csv">CSV로 내보내기</button><button type="button" class="cs-btn cs-png" data-a="cs-png" hidden>그림 저장(PNG)</button></div><p class="cs-info"></p></div></div></div></div>' +
      '<div class="cs-list"><div class="cs-empty" hidden><b>서버는 정상이에요 · 자료 0건 (아직 보낸 반이 없어요)</b><span>비밀번호와 서버 연결은 맞아요. 교실 기기가 새 버전(상황판을 새로고침하거나 다시 켜기)을 받고 5~10분 지나면 이곳에 모여요. (설정의 「반별 사용 통계 보내기」가 켜져 있어야 해요)</span></div>' +
      '<div class="cs-dhead" hidden><button type="button" class="cs-btn" data-a="back">← 모든 반</button><div class="cs-dnav"><button type="button" class="cs-btn sq" data-a="prev" aria-label="앞 반">‹</button><h2 class="cs-dtitle"></h2><button type="button" class="cs-btn sq" data-a="next" aria-label="다음 반">›</button></div></div>' +
      '<div class="cs-sum" role="radiogroup" aria-label="무엇을 볼까요">' + METRICS.map(function (m) { return '<button type="button" role="radio" class="cs-tile cs-sb" data-k="metric" data-v="' + m[0] + '" aria-checked="false"><span class="cs-tl">' + m[1] + '</span><span class="cs-tv"></span><span class="cs-ts"></span></button>'; }).join('') + '</div>' +
      '<p class="cs-brief" hidden></p>' +
      '<section class="cs-card cs-heatcard"><div class="cs-hh"><div class="cs-htw"><h3 class="cs-ht"></h3><span class="cs-hs"></span></div><div class="cs-vbar">' + seg('view', '보기', VIEWS) + '</div></div><div class="cs-clegend" role="group" aria-label="선·막대 켜고 끄기" hidden></div><div class="cs-scroll"><table class="cs-heat"></table></div><div class="cs-ranks" hidden></div><div class="cs-chart" hidden><div class="cs-cv"></div></div><div class="cs-legend"></div></section>' +
      '<div class="cs-detail" hidden></div></div></div>';
  }
  function build(host) {
    S.host = host;
    var root = H('div', { class: 'cs-root', 'data-state': 'none' }, skeleton());
    host.appendChild(root); S.root = root; S.mounted = true;
    root.addEventListener('click', onClick);
    document.addEventListener('pointerdown', function (e) { if (S.pop && !(e.target.closest && e.target.closest('.cs-popw'))) setPop(''); });
    // Esc: 펼친 칸이 있으면 그 칸만 접어요(통계 창은 그대로). 창을 닫는 다른 Esc 보다 먼저 받아요
    global.addEventListener('keydown', function (e) { if (S.pop && e.key === 'Escape' && active()) { e.preventDefault(); e.stopImmediatePropagation(); var pb = Q('[data-a=pop][data-p=' + S.pop + ']'); setPop(''); if (pb) pb.focus({ preventScroll: true }); } }, true);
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
    var el = Q('.cs-upd'); setText(el, (isMock() ? '연습 자료 · ' : '') + (S.err || (ago < 1 ? '방금 받았어요' : ago + '분 전에 받았어요')));
    if (el.classList.contains('bad') !== !!S.err) el.classList.toggle('bad', !!S.err);
    setText(Q('.cs-info'), (S.err ? '' : '서버 응답 정상 · ') + '자료 ' + nrow + '건' + (lastT ? ' · 마지막 기록 ' + lastT.slice(5) : ''));
  }

  // ───────── 그리기 ─────────
  function render() {
    var D = S.data; if (!D || !S.root) return;
    renderControls(D); renderStatus();
    var detail = detailOn(D), empty = !D.classes.length, v = viewNow(D), chartOn = v !== 'heat' && v !== 'rank';
    setHidden(Q('.cs-empty'), !empty); ['.cs-sum', '.cs-heatcard'].forEach(function (q) { setHidden(Q(q), empty); });
    var st = S.root.closest('.st'); if (st) st.classList.toggle('cs-sub', detail); // 반 하나를 열면 왼쪽 위에 「뒤로」(back-nav.js)가 떠요: 제목이 가려지지 않게 비켜요
    setHidden(Q('.cs-dhead'), !detail); setHidden(Q('.cs-detail'), !detail); setHidden(Q('.cs-vbar'), detail);
    setHidden(Q('.cs-scroll'), v !== 'heat'); setHidden(Q('.cs-ranks'), v !== 'rank'); setHidden(Q('.cs-chart'), !chartOn); setHidden(Q('.cs-png'), v === 'heat');
    setHidden(Q('.cs-clegend'), !(v === 'line' || v === 'stack' || v === 'school'));
    if (empty) { setHidden(Q('.cs-brief'), true); return; }
    renderTiles(D); renderBrief(D);
    if (detail) renderDetail(D, S.cls);
    if (v === 'heat') renderHeat(D); else renderChart(D);
  }
  // 펼침 칸(반 고르기 · 더 보기)
  function setPop(k) {
    S.pop = k; if (!S.root) return;
    QA('.cs-pop').forEach(function (p) { setHidden(p, p.dataset.p !== k); });
    QA('[data-a=pop]').forEach(function (b) { b.setAttribute('aria-expanded', b.dataset.p === k ? 'true' : 'false'); });
  }
  var LV = [['초', '초등'], ['중', '중학교'], ['고', '고등'], ['전공', '전공과'], ['', '그 밖']];
  function renderControls(D) {
    QA('.cs-sb').forEach(function (b) { var on = S[b.dataset.k] === b.dataset.v; if (b.classList.contains('on') !== on) { b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); } });
    var keys = Object.keys(S.sel).sort(clsCmp), box = Q('.cs-chips');
    if (S.chipSig !== D.classes.join(',')) {
      S.chipSig = D.classes.join(',');
      var by = {}; D.classes.forEach(function (c) { var m = /^(초|중|고|전공)\d+-\d+$/.exec(c), g = m ? m[1] : ''; (by[g] || (by[g] = [])).push(c); });
      box.innerHTML = '<div class="cs-crow"><button type="button" class="cs-chip all" data-c="" aria-pressed="false">모든 반</button><span class="cs-lgh">여러 반을 함께 고를 수 있어요</span></div>' +
        LV.filter(function (g) { return by[g[0]]; }).map(function (g) { return '<div class="cs-crow"><b>' + g[1] + '</b><div>' + by[g[0]].map(function (c) { return '<button type="button" class="cs-chip" data-c="' + esc(c) + '" aria-pressed="false">' + esc(c) + '</button>'; }).join('') + '</div></div>'; }).join('');
    }
    QA('.cs-chip', box).forEach(function (b) { var on = b.dataset.c ? !!S.sel[b.dataset.c] : !keys.length; if (b.classList.contains('on') !== on) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); } });
    setText(Q('.cs-pickt'), !keys.length ? '모든 반' : keys[0] + (keys.length > 1 ? ' 외 ' + (keys.length - 1) + '반' : ''));
    Q('.cs-pick').classList.toggle('on', !!keys.length);
    Q('.cs-more').classList.toggle('on', S.mode === 'cum' || (!detailOn(D) && MOREV.some(function (v) { return v[0] === S.view; })));
  }

  // 숫자 카드 네 장: 고른 기간의 합계 + 하루 평균(기록 있는 날). 누르면 그 지표를 아래에 그려요
  function renderTiles(D) {
    var P = period(D), list = scope(D), cum = S.mode === 'cum';
    var days = cum ? termDays(D) : P.sumDays, avgIn = cum ? termDays(D) : (S.period === 'today' ? P.patDays : P.sumDays);
    var ad = avgIn.filter(function (k) { return list.some(function (c) { return D.by[c] && D.by[c][k]; }); });
    var head = cum ? '학기 누적 ' : P.colLabel + ' ';
    METRICS.forEach(function (m) {
      var t = 0, a = 0, k = m[0], el = Q('.cs-tile[data-v=' + k + ']');
      list.forEach(function (c) { t += sumOver(D, c, days, k); a += sumOver(D, c, ad, k); });
      a = ad.length ? a / ad.length : 0;
      setText(el.children[0], head + m[1]); setText(el.children[1], fmtVal(t, k));
      setText(el.children[2], ad.length ? '하루 평균 ' + (k === 'min' ? fmtMin(a) : (Math.round(a * 10) / 10).toLocaleString('ko-KR') + UNIT[k]) : '기록이 없어요');
      el.title = '하루 평균 = ' + (S.period === 'today' && !cum ? '최근 14일 중 ' : '') + '기록 있는 ' + ad.length + '일의 평균';
    });
  }
  // 한 줄 이야기: 켠 반 · 가장 많이 쓴 반 · 가장 많이 쓴 기능 (고른 기간)
  function renderBrief(D) {
    var box = Q('.cs-brief'); if (detailOn(D)) { setHidden(box, true); return; }
    // 「외부인 둘러보기」(둘러보기 모드 방문, js/tour.js)는 반이 아니라서 반 수·순위에서 빼고 따로 적어요
    var TN = (global.JMClassUser && JMClassUser.TOUR_NAME) || '외부인 둘러보기', P = period(D), days = P.sumDays;
    var all = selected(D), list = all.filter(function (c) { return c !== TN; }), byC = [], off = [], feat = {}, tot = 0, out = [];
    list.forEach(function (c) {
      var m = sumOver(D, c, days, 'min'); tot += m; if (m > 0) byC.push([c, m]); else off.push(c);
      days.forEach(function (k) { var r = (D.by[c] || {})[k]; if (r) Object.keys(r.f || {}).forEach(function (f) { if (f !== 'bar') feat[f] = (feat[f] || 0) + (+r.f[f] || 0); }); });
    });
    byC.sort(function (a, b) { return b[1] - a[1]; });
    var fs = Object.keys(feat).filter(function (f) { return feat[f] > 0; }).sort(function (a, b) { return feat[b] - feat[a]; });
    if (!byC.length) out.push([P.colLabel, '아직 사용 기록이 없어요']);
    else {
      if (list.length > 1) { out.push(['켠 반', list.length + '반 중 ' + byC.length + '반', off.length ? '안 켠 반: ' + off.join(', ') : '']); out.push(['가장 많이 쓴 반', byC[0][0] + ' ' + fmtMin(byC[0][1])]); }
      if (fs.length) out.push(['가장 많이 쓴 기능', fname(fs[0]) + ' ' + fmtN(feat[fs[0]]) + '번']);
    }
    if (S.period === 'today' && tot) {
      // 직전 기록일(오늘보다 앞선 날 중 고른 반의 기록이 있는 가장 최근 날)의 같은 시각까지와 견줘요
      var hr = nowHour(D), pk = '', prev = 0;
      Object.keys(D.has).sort().forEach(function (d) { if (d < D.today && list.some(function (c) { return D.by[c] && D.by[c][d]; })) pk = d; });
      if (pk) list.forEach(function (c) { var r = (D.by[c] || {})[pk]; if (r) (r.h || []).forEach(function (x, h) { if (h <= hr) prev += +x || 0; }); });
      if (prev) out.push([md(pd(pk)) + ' 같은 시각보다', tot === prev ? '같아요' : fmtMin(Math.abs(tot - prev)) + (tot > prev ? ' 더 썼어요' : ' 덜 썼어요')]);
    }
    var g = all.indexOf(TN) >= 0 ? sumOver(D, TN, days, 'v') : 0; if (g) out.push([TN, fmtN(g) + '명']);
    setHtml(box, out.map(function (x) { return '<span' + (x[2] ? ' title="' + esc(x[2]) + '"' : '') + '>' + esc(x[0]) + ' <b>' + esc(x[1]) + '</b></span>'; }).join('')); setHidden(box, !out.length);
  }

  function setTitle(P, name) {
    var cum = S.mode === 'cum', rank = S.view === 'rank' && !detailOn(S.data);
    setText(Q('.cs-ht'), (name || MNAME[S.metric]) + ' · ' + (rank ? (cum ? '학기 누적' : P.colLabel) : P.label) + (cum && !rank ? ' · 쌓은 값' : ''));
    setText(Q('.cs-hs'), name ? '' : MSAY[S.metric]);
  }
  // 히트맵(구조는 한 번 만들고 값이 바뀐 칸만 고쳐요)
  function renderHeat(D) {
    var list = selected(D), P = period(D), table = Q('.cs-heat');
    var sig = [S.period, list.join(','), P.cols.map(function (c) { return c.key; }).join(','), D.today].join('|');
    if (sig !== S.structSig) {
      S.structSig = sig;
      var head = '<thead><tr><th class="cs-cn corner" scope="col">반</th>' + P.cols.map(function (c) { return '<th scope="col" class="cs-dh' + (c.wk ? ' wk' : '') + (c.today ? ' today' : '') + '" data-d="' + c.key + '"><b>' + esc(c.label) + '</b><i>' + esc(c.sub) + '</i></th>'; }).join('') + (S.period === 'today' ? '' : '<th scope="col" class="cs-dh sum"><b>' + esc(P.colLabel + ' 합계') + '</b></th>') + (S.period === 'term' ? '' : '<th scope="col" class="cs-dh term"><b>학기 누적</b></th>') + '</tr></thead>';
      var body = '<tbody>' + list.map(function (c) { return '<tr data-c="' + esc(c) + '"><th scope="row" class="cs-cn"><button type="button" class="cs-cb" data-open="' + esc(c) + '" aria-label="' + esc(c) + ' 자세히 보기">' + esc(c) + '<span aria-hidden="true">›</span></button></th>' + P.cols.map(function (col) { return '<td class="cs-c' + (col.wk ? ' wk' : '') + (col.today ? ' today' : '') + '" data-d="' + col.key + '" data-open="' + esc(c) + '"></td>'; }).join('') + (S.period === 'today' ? '' : '<td class="cs-c sum" data-open="' + esc(c) + '"></td>') + (S.period === 'term' ? '' : '<td class="cs-c term" data-open="' + esc(c) + '"></td>') + '</tr>'; }).join('') +
        '<tr class="all" data-c=""><th scope="row" class="cs-cn all">모든 반 합</th>' + P.cols.map(function (col) { return '<td class="cs-c all" data-d="' + col.key + '"></td>'; }).join('') + (S.period === 'today' ? '' : '<td class="cs-c all sum"></td>') + (S.period === 'term' ? '' : '<td class="cs-c all term"></td>') + '</tr></tbody>';
      table.innerHTML = head + body; table._h = null; QA('.cs-c', table).forEach(function (td) { td._v = null; });
    }
    var max = 0, vals = {}, tr;
    list.forEach(function (c) { var row = vals[c] = {}; P.cols.forEach(function (col) { var v = cellValue(D, c, col); row[col.key] = v; if (v > max) max = v; }); });
    var colTot = {}, allSum = 0, allTerm = 0;
    list.forEach(function (c) { P.cols.forEach(function (col) { colTot[col.key] = (colTot[col.key] || 0) + vals[c][col.key]; }); });
    var maxTot = 0; P.cols.forEach(function (col) { if ((colTot[col.key] || 0) > maxTot) maxTot = colTot[col.key] || 0; });
    var mx = S.metric, sums = {}, terms = {};
    list.forEach(function (c) { sums[c] = sumOver(D, c, P.sumDays, mx); terms[c] = termTotal(D, c, mx); allSum += sums[c]; allTerm += terms[c]; });
    function put(td, v, m2, ariaName, future) {
      var key = v + '|' + m2 + '|' + (future ? 1 : 0) + '|' + mx; if (td._v === key) return; td._v = key;
      td.classList.toggle('future', !!future);
      var col = colorOf(v, m2), txt = v > 0 ? fmtN(v) : (future ? '' : '·');
      setText(td, txt);
      td.style.backgroundColor = col.bg; td.style.color = col.fg || ''; td.classList.toggle('zero', !(v > 0));
      td.setAttribute('aria-label', ariaName + ' ' + (v > 0 ? fmtVal(v, S.metric) : '기록 없음'));
    }
    QA('tbody tr', table).forEach(function (row) {
      var c = row.dataset.c, isAll = !c;
      QA('.cs-c', row).forEach(function (td) {
        var d = td.dataset.d, v, m2, nm;
        if (d) { v = isAll ? (colTot[d] || 0) : vals[c][d]; m2 = isAll ? maxTot : max; nm = (isAll ? '모든 반' : c) + ' ' + d.slice(4, 6) + '월 ' + d.slice(6) + '일'; if (S.period === 'term') nm = (isAll ? '모든 반' : c) + ' ' + md(pd(d)) + ' 주'; }
        else if (td.classList.contains('sum')) { v = isAll ? allSum : sums[c]; m2 = 0; nm = (isAll ? '모든 반' : c) + ' ' + P.colLabel + ' 합계'; }
        else { v = isAll ? allTerm : terms[c]; m2 = 0; nm = (isAll ? '모든 반' : c) + ' 학기 누적'; }
        put(td, v, m2, nm, !!d && d > D.today);
      });
    });
    setTitle(P);
    setHtml(Q('.cs-legend'), list.length ? '<span class="cs-hint">진할수록 많아요 · ' + (mx === 'min' ? '숫자는 분이에요 · ' : '') + '반 이름을 누르면 그 반만 자세히 보여요</span>' : '<span>이 조건에 맞는 반이 없어요</span>');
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
  function totName(D) { return detailOn(D) ? S.cls : selected(D).length === D.classes.length ? '모든 반 합' : '고른 반 합'; }
  function chartBox(box, minH, maxH) {
    var list = Q('.cs-list'), lr = list.getBoundingClientRect(), br = box.getBoundingClientRect(), k = (lr.height / (list.offsetHeight || 1)) || 1;
    var top = (br.top - lr.top) / k + list.scrollTop, legH = Q('.cs-legend').offsetHeight;
    return Math.max(minH, Math.min(maxH, Math.round(list.clientHeight - top - legH - 34)));
  }
  // 사용 시간이 길면(가장 큰 값이 5시간 넘으면) 눈금을 분 대신 시간으로 그려요(값은 60으로 나누고, 글자는 다시 「○시간 ○분」)
  function scaler(metric, lists) {
    var max = 0; lists.forEach(function (a) { a.forEach(function (v) { if (v > max) max = v; }); });
    if (metric !== 'min' || max < 300) return { unit: UNIT[metric], fmt: fmtFor(metric), conv: function (a) { return a; } };
    return { unit: '시간', conv: function (a) { return a.map(function (v) { return v == null ? null : v / 60; }); },
      fmt: function (v, short) { var m = v * 60; return short && m >= 60 ? (v < 10 ? Math.round(v * 10) / 10 : fmtN(v)) + '시간' : fmtMin(m); } };
  }
  function renderChart(D) {
    var C = global.JMClassStatsChart, box = Q('.cs-chart'), cv = Q('.cs-cv'); if (!C || !box) return;
    var list = scope(D), view = viewNow(D), P = period(D), mx = S.metric, cc = chartCols(D, P), sc, cum = S.mode === 'cum';
    if (view === 'rank') { renderRank(D, P, list); return; }
    var W = Math.round(box.clientWidth); if (W < 300) { requestAnimationFrame(function () { if (Q('.cs-chart').clientWidth >= 300) renderChart(S.data); }); return; }
    var vis = list.filter(function (c) { return !S.hide[c]; }), out = null, legend = [], tn = totName(D);
    function ser(c, metric) { return { id: c, name: c, color: clsColor(D, c), shape: idxOf(D, c), vals: classVals(D, c, cc, metric || mx) }; }
    function totVals(metric) { return cc.map(function (x) { if (x.skip) return null; var t = 0; list.forEach(function (c) { t += valueFor(D, c, x.col, metric || mx); }); return t; }); }
    var what = MNAME[mx] + ' · ' + (cum ? '누적(학기 시작부터)' : '날마다');
    if (view === 'line') {
      var sr = vis.map(function (c) { return ser(c); });
      if (S.tot && list.length > 1) sr.push({ id: '__tot', name: tn, color: C.TOTAL, total: true, vals: totVals() });
      legend = sr.map(function (x) { return { name: x.name, color: x.color, shape: x.shape, total: x.total, kind: 'line' }; });
      sc = scaler(mx, sr.map(function (x) { return x.vals; })); sr.forEach(function (x) { x.vals = sc.conv(x.vals); });
      if (sr.length) out = C.line({ w: W, h: chartBox(box, 360, 700), cols: cc, panels: [{ unit: sc.unit, fmt: sc.fmt, series: sr }], endLabels: true, label: what + ' 꺾은선 그래프 · 반별 선 ' + sr.length + '개' });
    } else if (view === 'bar') {
      // 날마다: 고른 반을 모두 더한 막대 하나(「오늘」이면 오늘 막대만 진하게)
      var bv = totVals(); sc = scaler(mx, [bv]);
      if (list.length) out = C.bars({ w: W, h: detailOn(D) ? 380 : chartBox(box, 360, 700), cols: cc, series: [{ name: tn, color: BLUE, shape: 0, vals: sc.conv(bv) }],
        colorOf: S.period === 'today' ? function (c) { return c.today ? BLUE_DARK : BLUE_SOFT; } : null, unit: sc.unit, fmt: sc.fmt, label: what + ' 막대 그래프 · ' + tn, totalName: tn });
    } else if (view === 'stack') {
      var ss = vis.map(function (c) { return ser(c); });
      legend = ss.map(function (x) { return { name: x.name, color: x.color, shape: x.shape, kind: 'rect' }; });
      sc = scaler(mx, [cc.map(function (x, i) { return ss.reduce(function (a, q) { return a + (q.vals[i] || 0); }, 0); })]); ss.forEach(function (x) { x.vals = sc.conv(x.vals); });
      if (ss.length) out = C.bars({ w: W, h: chartBox(box, 360, 700), cols: cc, series: ss, stack: true, unit: sc.unit, fmt: sc.fmt, label: what + ' 쌓은 막대 그래프 · 반 ' + ss.length + '개', totalName: vis.length === list.length ? tn : '켠 반 합' });
    } else if (view === 'school') {
      var allSel = list.length === D.classes.length;
      var sch = SCHOOL.map(function (m) { return { id: m[0], name: m[1], color: C.colorAt(m[2]), shape: m[2], fmt: fmtFor(m[0]), vals: totVals(m[0]) }; });
      var topS = sch.slice(0, 3).filter(function (x) { return !S.shide[x.id]; }), botS = sch.slice(3).filter(function (x) { return !S.shide[x.id]; }), pans = [];
      if (topS.length) pans.push({ title: '횟수', unit: '회·번', fmt: fmtFor('v'), series: topS });
      sc = scaler('min', botS.map(function (x) { return x.vals; })); botS.forEach(function (x) { x.vals = sc.conv(x.vals); x.fmt = sc.fmt; });
      if (botS.length) pans.push({ title: '사용 시간', unit: sc.unit, fmt: sc.fmt, series: botS });
      legend = topS.concat(botS).map(function (x) { return { name: x.name, color: x.color, shape: x.shape, kind: 'line' }; });
      var who = allSel ? '학교 전체(모든 반 합)' : '고른 반 합계(' + list.join(', ') + ')';
      what = who + ' · ' + (cum ? '누적(학기 시작부터)' : '날마다');
      if (pans.length) out = C.line({ w: W, h: chartBox(box, 300, 760), cols: cc, panels: pans, endLabels: true, label: what + ' 지표별 꺾은선' });
    }
    // 반 켜고 끄기(꺾은선·쌓은 막대)
    var lg = Q('.cs-clegend');
    function lgBtn(a, attr, val, off, key, name) { return '<button type="button" class="cs-lg' + (off ? ' off' : '') + '" data-a="' + a + '" ' + attr + '="' + esc(val) + '" aria-pressed="' + (off ? 'false' : 'true') + '">' + key + '<span>' + esc(name) + '</span></button>'; }
    if (view === 'school') {
      setHtml(lg, SCHOOL.map(function (m, k) { return (k === 3 ? '<span class="cs-lgsep" aria-hidden="true"></span>' : '') + lgBtn('cs-stog', 'data-m', m[0], !!S.shide[m[0]], C.keySvg({ color: C.colorAt(m[2]), shape: m[2] }, 'line'), m[1] + ''); }).join('') + '<span class="cs-lgh">이름을 누르면 선을 켜고 꺼요</span>');
    } else if (view !== 'bar') {
      var kind = view === 'line' ? 'line' : 'rect';
      var lh = list.map(function (c) { var off = !!S.hide[c]; return '<button type="button" class="cs-lg' + (off ? ' off' : '') + '" data-a="cs-tog" data-c="' + esc(c) + '" aria-pressed="' + (off ? 'false' : 'true') + '">' + C.keySvg({ color: clsColor(D, c), shape: idxOf(D, c) }, kind) + '<span>' + esc(c) + '</span></button>'; }).join('');
      if (view === 'line' && list.length > 1) lh += '<button type="button" class="cs-lg tot' + (S.tot ? '' : ' off') + '" data-a="cs-tog" data-c="__tot" aria-pressed="' + (S.tot ? 'true' : 'false') + '">' + C.keySvg({ color: C.TOTAL, total: true }, 'line') + '<span>' + esc(tn) + ' (굵은 선)</span></button>';
      lh += '<span class="cs-lgh">이름을 누르면 켜고 꺼요</span>';
      setHtml(lg, lh);
    }
    setTitle(P, view === 'school' ? '네 가지 한꺼번에' : '');
    setHtml(Q('.cs-legend'), out ? '' : '<span>' + (list.length ? '모두 꺼져 있어요. 위에서 이름을 눌러 켜 주세요.' : '이 조건에 맞는 반이 없어요') + '</span>');
    if (!out) { cv.innerHTML = ''; cv._h = null; S.chart = null; C.hide(box); return; }
    if (cv._h !== out.svg) { cv._h = out.svg; cv.innerHTML = out.svg; C.bind(box, out.geo); }
    // 요약 줄·범례를 채운 뒤 높이가 달라졌으면 한 번만 다시 재서 그려요(그래프 아래가 잘리지 않게)
    if (!S.reMeasure) { var lb = Q('.cs-list').getBoundingClientRect(), gb = Q('.cs-legend').getBoundingClientRect(); if (gb.bottom > lb.bottom + 2) { S.reMeasure = true; cv._h = null; renderChart(D); S.reMeasure = false; return; } }
    S.chart = { svg: out.svg, w: out.geo.w, h: out.geo.h, legend: legend, title: Q('.cs-ht').textContent + ' · ' + VNAME[view], sub: Q('.cs-hs').textContent };
  }
  // 반 비교: 많은 순서로 한 줄씩(반이 많으면 두세 단). 줄을 누르면 그 반을 열어요. 기록 없는 반은 아래에 모아 적어요
  function renderRank(D, P, list) {
    var C = global.JMClassStatsChart, mx = S.metric, cum = S.mode === 'cum', box = Q('.cs-ranks');
    var rows = list.map(function (c) { return { name: c, color: BLUE, shape: 0, vals: [cum ? termTotal(D, c, mx) : sumOver(D, c, P.sumDays, mx)] }; });
    var none = rows.filter(function (r) { return !(r.vals[0] > 0); }).map(function (r) { return r.name; });
    rows = rows.filter(function (r) { return r.vals[0] > 0; }).sort(function (a, b) { return b.vals[0] - a.vals[0]; });
    var max = rows.length ? rows[0].vals[0] : 1, nc = rows.length > 16 ? 3 : rows.length > 8 ? 2 : 1;
    setTitle(P);
    box.classList.toggle('multi', nc > 1); box.style.gridTemplateRows = nc > 1 ? 'repeat(' + Math.ceil(rows.length / nc) + ', auto)' : '';
    setHtml(box, rows.map(function (r, i) { return '<button type="button" class="cs-rk" data-open="' + esc(r.name) + '"><i>' + (i + 1) + '</i><b>' + esc(r.name) + '</b><span class="cs-rt"><u style="width:calc((100% - 148px) * ' + (r.vals[0] / max).toFixed(3) + ')"></u><em>' + esc(fmtVal(r.vals[0], mx)) + '</em></span></button>'; }).join(''));
    setHtml(Q('.cs-legend'), rows.length ? '<span class="cs-hint">반을 누르면 자세히 보여요</span>' + (none.length ? '<span>기록 없는 반: ' + esc(none.join(', ')) + '</span>' : '') : '<span>' + (list.length ? '이 기간에는 기록이 없어요' : '이 조건에 맞는 반이 없어요') + '</span>');
    var o = rows.length && C ? C.rank({ w: 1500, rows: rows, panels: [{ title: MNAME[mx], unit: UNIT[mx], fmt: function (v) { return fmtVal(v, mx); } }], label: '반 비교' }) : null; // 그림 저장(PNG)용
    S.chart = o ? { svg: o.svg, w: o.geo.w, h: o.geo.h, legend: [], title: Q('.cs-ht').textContent + ' · 반 비교', sub: Q('.cs-hs').textContent } : null;
  }
  function savePng() {
    var C = global.JMClassStatsChart; if (!C || !S.chart) return Promise.resolve('');
    var pn = (PERIODS.filter(function (p) { return p[0] === S.period; })[0] || [])[1] || '';
    var name = '상황판_반별통계_' + VNAME[viewNow(S.data)].replace(/\s/g, '') + '_' + (viewNow(S.data) === 'school' ? '' : MNAME[S.metric].replace(/\(.*\)/, '').replace(/\s/g, '') + '_') + pn.replace(/\s/g, '') + '_' + (S.data ? S.data.today : ymd(new Date())) + (isMock() ? '_연습자료' : '') + '.png';
    return C.savePng(S.chart.svg, { w: S.chart.w, h: S.chart.h, title: S.chart.title, sub: S.chart.sub, legend: S.chart.legend, foot: '서울정문학교 상황판 · 반별 통계' + (isMock() ? ' · 연습 자료(가짜 서버)' : ''), name: name });
  }

  // ───────── 반 상세 ─────────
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
    var box = Q('.cs-detail'), P = period(D), l = selected(D), idx = l.indexOf(c), by = D.by[c] || {}, ls = lastSeen(D, c), via = viaText(D, by, P);
    setText(Q('.cs-dtitle'), c); Q('.cs-dhead [data-a=prev]').disabled = idx <= 0; Q('.cs-dhead [data-a=next]').disabled = idx < 0 || idx >= l.length - 1;
    // 기능별 비율
    var ft = {}, ftot = 0; P.patDays.forEach(function (k) { var r = by[k]; if (r) Object.keys(r.f || {}).forEach(function (f) { if (f !== 'bar') { ft[f] = (ft[f] || 0) + (+r.f[f] || 0); ftot += +r.f[f] || 0; } }); });
    var fr = Object.keys(ft).map(function (k) { return [k, ft[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
    var top = fr.slice(0, 5), rest = fr.slice(5).reduce(function (a, x) { return a + x[1]; }, 0); if (rest) top.push(['other', rest]);
    var fmax = top.length ? top[0][1] : 1;
    var fhtml = top.length ? top.map(function (x) { var pct = Math.round(x[1] / ftot * 100); return '<div class="cs-fr"><span class="cs-fn">' + esc(fname(x[0])) + '</span><span class="cs-ft"><i style="width:' + Math.max(2, Math.round(x[1] / fmax * 100)) + '%"></i></span><b>' + pct + '%</b><span class="cs-fc">' + fmtN(x[1]) + '번</span></div>'; }).join('') : '<p class="cs-none">이 기간에는 기록이 없어요</p>';
    // 요일 × 시간대(평균 분)
    var cell = {}, cnt = {}, hmax = 0;
    P.patDays.forEach(function (k) { var r = by[k]; if (!r || !(metricOf(r, 'min') > 0)) return; var wd = pd(k).getDay(); cnt[wd] = (cnt[wd] || 0) + 1; (r.h || []).forEach(function (m, h) { cell[wd + ':' + h] = (cell[wd + ':' + h] || 0) + (+m || 0); }); });
    var wds = [1, 2, 3, 4, 5].concat([6, 0].filter(function (w) { return cnt[w]; })), hrs = [8, 9, 10, 11, 12, 13, 14, 15, 16];
    wds.forEach(function (w) { hrs.forEach(function (h) { var v = (cell[w + ':' + h] || 0) / (cnt[w] || 1); if (v > hmax) hmax = v; }); });
    var phtml = '<table class="cs-pat"><thead><tr><th></th>' + hrs.map(function (h) { return '<th>' + h + '시</th>'; }).join('') + '</tr></thead><tbody>' + wds.map(function (w) {
      return '<tr><th>' + WD[w] + '요일</th>' + hrs.map(function (h) { var v = (cell[w + ':' + h] || 0) / (cnt[w] || 1), col = colorOf(v, hmax); return '<td style="background:' + col.bg + ';color:' + (col.fg || '') + '" aria-label="' + WD[w] + '요일 ' + h + '시 평균 ' + Math.round(v) + '분">' + (v >= 0.5 ? Math.round(v) : '') + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table>';
    var span = S.period === 'today' ? '최근 14일' : P.label;
    var html = '<p class="cs-brief"><span>최근 기록 <b>' + esc(ls[0]) + '</b>' + (ls[1] ? ' (' + esc(ls[1]) + ')' : '') + '</span><span>수업일 연속 사용 <b>' + streak(D, c) + '일</b></span>' + (via ? '<span>' + esc(via) + '</span>' : '') + '</p>' +
      '<div class="cs-d2"><section class="cs-card"><h3>많이 쓴 기능</h3><p class="cs-sub">' + esc(span) + '</p>' + fhtml + '</section><section class="cs-card"><h3>언제 쓰나요</h3><p class="cs-sub">' + esc(span) + ' · 그 요일·시각에 쓴 평균 분</p>' + phtml + '</section></div>';
    setHtml(box, html);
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
      if (k === 'view' || k === 'metric') savePrefs();
      if (k === 'view') S.cls = null; // 다른 보기를 고르면 모든 반으로 돌아와요
      if (k === 'view' || k === 'mode') setPop('');
      render(); return;
    }
    if (t.dataset.a === 'pop') { setPop(S.pop === t.dataset.p ? '' : t.dataset.p); return; }
    if (t.dataset.a === 'cs-stog') { var sm = t.dataset.m; if (S.shide[sm]) delete S.shide[sm]; else S.shide[sm] = 1; savePrefs(); render(); return; }
    if (t.dataset.a === 'cs-tog') { var tc = t.dataset.c; if (tc === '__tot') { S.tot = !S.tot; savePrefs(); } else if (S.hide[tc]) delete S.hide[tc]; else S.hide[tc] = 1; render(); return; }
    if (t.dataset.a === 'cs-png') { setPop(''); t.disabled = true; savePng().then(function (n) { t.disabled = false; if (n) setText(Q('.cs-upd'), '그림을 저장했어요: ' + n); }, function () { t.disabled = false; setText(Q('.cs-upd'), '그림 저장이 안 됐어요. 이 브라우저에서는 화면 캡처를 써 주세요.'); }); return; }
    if (t.classList.contains('cs-chip')) {
      var c = t.dataset.c; if (!c) { S.sel = {}; setPop(''); } else { if (S.sel[c]) delete S.sel[c]; else S.sel[c] = 1; }
      S.cls = null;
      render(); return;
    }
    if (t.dataset.open) { S.cls = t.dataset.open; Q('.cs-list').scrollTop = 0; render(); return; }
    var a = t.dataset.a;
    if (a === 'pad-back') { padBuf = padBuf.slice(0, -1); padDots(); return; }
    if (a === 'pad-cancel') { if (S.host && S.onCancel) S.onCancel(); return; }
    if (a === 'refresh') { setPop(''); t.disabled = true; load(false).then(function () { t.disabled = false; }); return; }
    if (a === 'cs-csv') { setPop(''); var n = downloadCsv(); setText(Q('.cs-upd'), '내려받았어요: ' + n); return; }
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
    S.hide = {}; S.chart = null; setPop('');
    if (S.root) { var cv0 = Q('.cs-cv'); if (cv0) { cv0.innerHTML = ''; cv0._h = null; } QA('.cs-tile .cs-tv, .cs-tile .cs-ts, .cs-dtitle').forEach(function (x) { x.textContent = ''; }); ['.cs-brief', '.cs-ranks'].forEach(function (q) { setHtml(Q(q), ''); }); Q('.cs-heat').innerHTML = ''; Q('.cs-detail').innerHTML = ''; Q('.cs-detail')._h = null; Q('.cs-chips').textContent = ''; Q('.cs-legend')._h = null; if (msg !== false) openPad(typeof msg === 'string' ? msg : ''); }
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
    _state: function () { return { pin: !!S.pin, data: !!S.data, state: S.root && S.root.getAttribute('data-state'), period: S.period, mode: S.mode, metric: S.metric, view: S.view, tot: S.tot, hide: Object.keys(S.hide), shide: Object.keys(S.shide), cls: S.cls }; },
    _png: savePng,
    _csv: exportCsv
  };
})(window);
