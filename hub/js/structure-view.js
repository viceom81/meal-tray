/*
 * structure-view.js — 「구조도 · 연결표」 화면(읽기 전용): window.JMHubStructureView
 * ------------------------------------------------------------------------------------------------
 * 자료는 「종합 점검」(health-view.js)이 이미 읽어 둔 것을 그대로 써요(새 요청 없음 · 서버 호출 없음 · 쓰기 없음).
 * 상태 계산·매핑표는 structure.js 머리말. 이 파일은 그리기만 해요(외부 CDN·이미지 없음, 모양은 인라인 SVG).
 *  #/structure         구조도: 위(새 기능 보내기·자료 창고) → 학교 갈래(깃허브 페이지·특수학교 페이지·특수학급 페이지) → 서버. 선은 갈래마다 하나
 *  #/structure/matrix  연결표: 행=학교, 열=창고, 칸=연결됨(상태 모양)/연결 안 함(빈 칸)/확인 못 함
 * 학교가 늘면: 갈래 안에 칸이 저절로 생기고, 한 화면에 들어오게 칸 크기를 줄여요(fit). 고장·주의는 갈래 맨 앞. 검색·상태 필터 있음.
 */
(function (g) {
  'use strict';
  var HV = g.JMHubHealthView, ST = g.JMHubStructure, H = g.JMHubHealth, FX = g.JMHubFix;
  var D = null;
  var V = { f: 'all', q: '', sel: null, jump: 0, model: null, at: 0 };
  var bound = false, ro = null, lineRaf = 0;
  function scheduleLines() {
    if (lineRaf) return;
    lineRaf = (g.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(function () { lineRaf = 0; drawLines(); });
  }

  function esc(s) { return D && D.esc ? D.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function mode() { return /^#\/structure\/matrix/.test(location.hash) ? 'matrix' : 'map'; }

  /* ───── 모양: 색 + 모양 + 글자(색을 못 봐도 구분) ───── */
  var COL = { ok: '#2E8B57', warn: '#B87400', bad: '#C0392B', unknown: '#6B6478', plan: '#A89A8C' };
  function icon(st, px) {
    px = px || 16;
    var c = COL[st] || COL.unknown, a = 'width="' + px + '" height="' + px + '" viewBox="0 0 20 20" class="ic ic-' + st + '" aria-hidden="true" focusable="false"';
    if (st === 'ok') return '<svg ' + a + '><circle cx="10" cy="10" r="9" fill="#DDF3E6" stroke="' + c + '" stroke-width="1.2"/><path d="M5.5 10.4l3 3 6-6.6" fill="none" stroke="' + c + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    if (st === 'warn') return '<svg ' + a + '><path d="M10 1.8L19 17.6H1z" fill="#FFF0C9" stroke="' + c + '" stroke-width="1.3" stroke-linejoin="round"/><path d="M10 7.6v4.6" stroke="' + c + '" stroke-width="2.2" stroke-linecap="round"/><circle cx="10" cy="14.9" r="1.2" fill="' + c + '"/></svg>';
    if (st === 'bad') return '<svg ' + a + '><rect x="1.5" y="1.5" width="17" height="17" rx="4" fill="' + c + '"/><path d="M6.3 6.3l7.4 7.4M13.7 6.3l-7.4 7.4" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>';
    if (st === 'unknown') return '<svg ' + a + '><circle cx="10" cy="10" r="8.6" fill="#F4F1F8" stroke="' + c + '" stroke-width="1.3" stroke-dasharray="2.6 2.4"/><path d="M7.6 8c0-1.5 1.1-2.4 2.5-2.4 1.5 0 2.4.9 2.4 2.1 0 1.8-2.4 1.9-2.4 3.7" fill="none" stroke="' + c + '" stroke-width="1.8" stroke-linecap="round"/><circle cx="10.1" cy="14.6" r="1.1" fill="' + c + '"/></svg>';
    return '<svg ' + a + '><circle cx="10" cy="10" r="8.6" fill="none" stroke="' + c + '" stroke-width="1" stroke-dasharray="1 3" stroke-linecap="round" opacity=".8"/><circle cx="6" cy="10" r="1.2" fill="' + c + '"/><circle cx="10" cy="10" r="1.2" fill="' + c + '"/><circle cx="14" cy="10" r="1.2" fill="' + c + '"/></svg>';
  }
  function tag(st) { return '<span class="stg stg-' + st + '">' + icon(st, 13) + esc(ST.LABEL[st]) + '</span>'; }

  /* ───── 보기 전환(종합 점검 화면에서도 같이 써요) ───── */
  function switcher(cur) {
    var it = [['list', '#/health', '목록'], ['map', '#/structure', '구조도'], ['matrix', '#/structure/matrix', '연결표'], ['data', '#/datacheck', '공공데이터']];
    return '<nav class="vsw" aria-label="보기 고르기">' + it.map(function (x) { return '<a href="' + x[1] + '" class="' + (x[0] === cur ? 'on' : '') + '"' + (x[0] === cur ? ' aria-current="page"' : '') + '>' + x[2] + '</a>'; }).join('') + '</nav>';
  }

  /* ───── 자료 ───── */
  function model() {
    var st = HV && HV.state && HV.state();
    if (!st || !st.at) return null;
    if (V.model && V.at === HV.rev()) return V.model;
    var ctx = HV.ctx(); if (!ctx) return null;
    try { V.model = ST.build(ctx); V.at = HV.rev(); } catch (e) { V.model = null; }
    return V.model;
  }
  function allNodes(m) { return m.schools.concat(m.units, m.servers, [m.rule, m.repo, m.lab]); }
  function find(m, k) {
    var p = String(k || '').split(':'), kind = p[0], id = p[1];
    var l = kind === 'school' ? m.schools : kind === 'unit' ? m.units : kind === 'server' ? m.servers : null;
    if (l) return l.filter(function (n) { return n.id === id; })[0] || null;
    return kind === 'rule' ? m.rule : kind === 'repo' ? m.repo : kind === 'lab' ? m.lab : null;
  }
  function selOf(k) { var p = String(k || '').split(':'); return { kind: p[0], id: p[1], part: p.length > 2 ? p.slice(2).join(':') : '' }; }

  /* ───── 그리기: 칸 ───── */
  var LANE = { own: '🏫', school: '🏫', class: '🎒' };
  function tile(s) {
    var note = s.practice ? '연습용' : s.waiting ? '설정 기다림' : s.isDefault ? '기본' : '';
    return '<button type="button" class="tl st-' + s.state + '" id="n-school-' + esc(s.id) + '" data-k="school:' + esc(s.id) + '" data-sid="' + esc(s.id) + '" title="' + esc(s.name + ' — ' + ST.LABEL[s.state]) + '" aria-label="' + esc(s.name + ' ' + ST.LABEL[s.state] + (note ? ' ' + note : '')) + '">' + icon(s.state, 16) + '<span><b>' + esc(s.short) + '</b>' + (note ? '<small>' + note + '</small>' : '') + '</span></button>';
  }
  function chip(n) { return '<button type="button" class="ch st-' + n.state + '" id="n-' + n.kind + '-' + esc(n.id) + '" data-k="' + n.kind + ':' + esc(n.id) + '" title="' + esc(n.name + ' — ' + ST.LABEL[n.state]) + '" aria-label="' + esc(n.name + ' ' + ST.LABEL[n.state]) + '">' + icon(n.state, 14) + '<span>' + esc(n.short || n.name) + '</span></button>'; }
  function box(n, cls, sub, attr) {
    return '<button type="button" class="nd bx ' + cls + ' st-' + n.state + '" id="n-' + n.kind + '-' + esc(n.id) + '" data-k="' + n.kind + ':' + esc(n.id) + '" ' + (attr || '') + ' aria-label="' + esc(n.name + ' ' + ST.LABEL[n.state]) + '">' + icon(n.state, 18) + '<span><b>' + esc(n.kind === 'lab' ? n.short : n.name) + '</b><small>' + sub + '</small></span></button>';
  }
  function groupBox(gp, list, m) {
    var all = gp.members.length, bad = list.filter(function (s) { return s.state === 'bad' || s.state === 'warn'; }).length;
    return '<section class="gp" id="n-group-' + gp.id + '" data-gid="' + gp.id + '" style="flex-grow:' + Math.max(4, Math.min(40, list.length)) + '" aria-label="' + esc(gp.name + ' ' + all + '곳') + '"><h3><span aria-hidden="true">' + LANE[gp.id] + '</span> ' + esc(gp.name) + ' <b>' + (list.length === all ? ST.countText(gp.real, gp.practice) : list.length + '/' + all + '곳') + '</b>' + (bad ? ' <em>확인할 곳 ' + bad + '</em>' : '') + '</h3><p class="gpp">' + esc(gp.pages) + '</p><div class="tls">' + list.map(tile).join('') + '</div></section>';
  }

  /** 위에서 아래로: 프로그램·자료 → 학교 갈래 → 서버. 선은 갈래마다 하나라 학교가 늘어도 그대로예요. 학교 칸 크기는 fit() 이 화면에 맞춰요 */
  function mapHtml(m) {
    var opt = { state: V.f, q: V.q }, only = function (n) { return ST.filterNodes([n], opt).length; };
    var sc = ST.sortNodes(ST.filterNodes(m.schools, opt)), hit = {};
    if (V.q) sc.forEach(function (s) { Object.keys(s.links).forEach(function (u) { if (s.links[u].link === 'linked') hit['unit:' + u] = 1; }); m.servers.forEach(function (v) { if (v.members.indexOf(s.id) >= 0) hit['server:' + v.id] = 1; }); }); // 학교를 찾으면 그 학교가 쓰는 창고·서버도 남겨요
    var keep = function (n) { return only(n) || (V.f === 'all' && hit[n.kind + ':' + n.id]); };
    var un = ST.sortNodes(m.units.filter(keep)), sv = ST.sortNodes(m.servers.filter(keep)), own = sv.filter(function (n) { return !n.shared && n.state === 'ok'; }), show = own.length > 6 ? sv.filter(function (n) { return own.indexOf(n) < 0; }) : sv;
    var L = m.lab, src = (L.state !== 'plan' && only(L) ? box(L, 'send', L.now ? esc(L.now) + (L.wait ? '<br>' + esc(L.wait) : '') : '창고의 판을 읽지 못했어요') : '') +
      un.map(function (u) { return box(u, 'un', (u.what ? esc(u.what) + '<br>' : '') + '학교 ' + ST.countText(u.real, u.practice) + '이 써요', 'data-uid="' + esc(u.id) + '"'); }).join('');
    var gps = m.groups.map(function (gp) { return { g: gp, l: sc.filter(function (s) { return s.group === gp.id; }) }; }).filter(function (x) { return x.l.length; });
    var srv = show.map(function (s) { return box(s, 'sv', s.shared ? '학교 ' + s.members.length + '곳이 같이 써요 · ' + s.max + '곳까지' : '한 학교만 써요', 'data-members="' + esc(s.members.join(' ')) + '"'); }).join('') + (show.length < sv.length ? '<p class="foot sm">' + icon('ok', 14) + ' 전용 서버 ' + own.length + '곳은 모두 정상이에요</p>' : '');
    return '<div class="stm" id="st-map">' +
      '<section class="rw rw-src" aria-label="프로그램과 자료 창고">' + (src || '<p class="empty sm">필터에 맞는 창고가 없어요</p>') + '</section>' +
      '<section class="rw rw-sch" aria-label="학교">' + (gps.map(function (x) { return groupBox(x.g, x.l, m); }).join('') || '<p class="empty">' + (m.schools.length ? '찾는 학교가 없어요. 검색어나 필터를 바꿔 보세요.' : '학교 목록을 읽지 못했어요(확인 못 함).') + '</p>') + '</section>' +
      '<section class="rw rw-srv" aria-label="서버와 점검">' + (srv || (m.servers.length ? '' : '<p class="foot sm">서버 연결을 확인한 학교가 없어요(확인 못 함)</p>')) +
      '<div class="chk2">' + (only(m.rule) ? chip(m.rule) : '') + (only(m.repo) ? chip(m.repo) : '') + '<p class="iso ' + (m.mixCount ? 'bad' : 'ok') + '">' + icon(m.mixCount ? 'bad' : 'ok', 15) + (m.mixCount ? ' 학교끼리 섞일 수 있는 설정 ' + m.mixCount + '건' : ' 학교끼리 겹치는 설정이 없어요') + '</p></div></section>' +
      '<svg class="st-lines" id="st-lines" aria-hidden="true"></svg></div>';
  }

  /** 학교 칸 크기를 화면에 맞춰요: 큰 칸(d0)부터 넣어 보고 넘치면 한 단계씩 작게(d3 까지) */
  function fit() {
    var map = $('st-map'), m = model(); if (!map || !m) return;
    var n = m.schools.length, top = map.getBoundingClientRect().top + (g.pageYOffset || 0), room = g.innerHeight - top - 12, wide = wideMap(), most = n <= 8 ? 1 : n <= 30 ? 2 : 3, d;
    for (d = wide ? 0 : n <= 8 ? 0 : n <= 30 ? 1 : 2; d <= 3; d++) { map.className = 'stm d' + d; if (!wide || d >= most || map.offsetHeight <= room) break; }
  }
  function wideMap() { return g.innerWidth >= 1100; }

  /* ───── 연결표 ───── */
  /** 학교가 많으면 표를 옆으로 나란히 잘라 한 화면에 넣어요. 몇 토막으로 자를지 */
  function mxBlocks(rows, cols) {
    if (!wideMap() || cols > 6) return 1; // 폰·창고가 많은 표는 한 장(스크롤)
    var w = g.innerWidth - 260 - 56 - (g.innerWidth >= 1500 ? 374 : 0), fitCols = Math.max(1, Math.floor((w + 12) / (150 + 62 * cols + 14))), fitRows = Math.max(8, Math.floor((g.innerHeight - (g.innerHeight <= 860 ? 350 : 420)) / 30));
    return Math.max(1, Math.min(fitCols, Math.ceil(rows / fitRows)));
  }
  function matrixHtml(m) {
    var opt = { state: V.f, q: V.q }, sc = ST.sortNodes(ST.filterNodes(m.schools, opt)), un = ST.sortNodes(m.units), n = { linked: 0, none: 0, unknown: 0 };
    var blocks = mxBlocks(sc.length, un.length); V.mxb = blocks;
    var headOf = function (first) { return '<tr><th class="corner" scope="col"><span>학교 \\ 창고</span></th>' + un.map(function (u) { return '<th scope="col" class="mxh st-' + u.state + '"' + (first ? ' id="m-col-' + esc(u.id) + '"' : '') + '><button type="button" data-k="unit:' + esc(u.id) + '" title="' + esc(u.name + ' — ' + ST.LABEL[u.state]) + '" aria-label="' + esc(u.name + ' ' + ST.LABEL[u.state]) + '">' + icon(u.state, 16) + '<span class="vt">' + esc(u.short) + '</span></button></th>'; }).join('') + '</tr>'; };
    var rows = sc.map(function (s) {
      return '<tr id="m-row-' + esc(s.id) + '" class="st-' + s.state + '" data-sid="' + esc(s.id) + '"><th scope="row" class="mxr"><button type="button" data-k="school:' + esc(s.id) + '" title="' + esc(s.name + ' — ' + ST.LABEL[s.state]) + '">' + icon(s.state, 15) + '<span>' + esc(s.short) + '</span></button></th>' + un.map(function (u) {
        var l = s.links[u.id], lab = s.name + ' × ' + u.name + ': ' + (l.link === 'none' ? '연결 안 함' : l.link === 'unknown' ? '연결 확인 못 함' : '연결됨 ' + ST.LABEL[l.state]);
        n[l.link]++;
        if (l.link === 'none') return '<td class="mxc none"><button type="button" data-k="school:' + esc(s.id) + ':link:' + esc(u.id) + '" aria-label="' + esc(lab) + '" title="' + esc(lab) + '"><i>·</i></button></td>';
        return '<td class="mxc st-' + l.state + '"><button type="button" data-k="school:' + esc(s.id) + ':link:' + esc(u.id) + '" data-uid="' + esc(u.id) + '" aria-label="' + esc(lab) + '" title="' + esc(lab) + '">' + icon(l.state, 17) + '</button></td>';
      }).join('') + '</tr>';
    });
    var per = Math.max(1, Math.ceil(rows.length / blocks)), tables = '';
    for (var bi = 0; bi < blocks; bi++) tables += '<table class="mxt' + (un.length <= 6 ? ' few' : '') + '"><thead>' + headOf(!bi) + '</thead><tbody>' + rows.slice(bi * per, (bi + 1) * per).join('') + '</tbody></table>';
    return '<div class="st-mx"><p class="sub">칸의 모양은 <b>그 학교가 쓰는 창고의 상태</b>예요. 점(·)은 안 쓰는 창고예요.</p>' +
      (un.length ? '<div class="mxs" id="mxs" tabindex="0" aria-label="학교와 창고 연결표(스크롤)">' + tables + '</div>' : '<p class="empty">창고가 없어요(data/units.json).</p>') +
      (!sc.length ? '<p class="empty">' + (m.schools.length ? '찾는 학교가 없어요. 검색어나 필터를 바꿔 보세요.' : '학교 목록을 읽지 못했어요(확인 못 함).') + '</p>' : '') +
      '<p class="foot">표시 중인 칸: 연결됨 ' + n.linked + ' · 연결 안 함 ' + n.none + ' · 연결 확인 못 함 ' + n.unknown + '</p></div>';
  }

  /** 맡길 글: 학교 칸이면 문제 조각의 까닭까지 */
  function fixItem(m, x, p) {
    var n = p && p.kind === 'school' ? find(m, 'school:' + p.id) : null, now = n ? n.parts.filter(function (y) { return (y.state === 'bad' || y.state === 'warn') && y.rollup !== false; }).map(function (y) { return y.label + ': ' + y.now; }).join(' / ') : '';
    return { title: x.title, state: ST.LABEL[x.state], now: now || x.now, todo: now ? '' : x.todo };
  }

  /* ───── 위쪽: 요약줄 · 문제 바로가기 · 필터 ───── */
  function summaryHtml(m) {
    var c = m.counts, pr = m.problems, jumps = pr.slice(0, 6).map(function (p) { return '<button type="button" class="jb st-' + p.state + '" data-sact="jump" data-k="' + p.kind + ':' + esc(p.id) + '">' + icon(p.state, 14) + '<span>' + esc(p.name) + '</span></button>'; }).join('');
        return '<div class="sumbar ' + (c.bad ? 'has-bad' : c.warn ? 'has-warn' : 'all-ok') + '" role="status" aria-live="polite"><div class="sumtxt"><span class="sc bad">' + icon('bad', 20) + '<b>고장 ' + c.bad + '</b></span><span class="dotsep">·</span><span class="sc warn">' + icon('warn', 20) + '<b>주의 ' + c.warn + '</b></span><span class="dotsep">·</span><span class="sc ok">' + icon('ok', 20) + '<b>정상 ' + c.ok + '</b></span>' +
      (c.unknown ? '<span class="dotsep">·</span><span class="sc unknown">' + icon('unknown', 18) + '확인 못 함 ' + c.unknown + '</span>' : '') + (c.plan ? '<span class="dotsep">·</span><span class="sc plan">' + icon('plan', 18) + ST.LABEL.plan + ' ' + c.plan + '</span>' : '') + '</div>' +
      (pr.length ? '<div class="jumps"><button type="button" class="btn sm main" data-sact="next">문제 칸으로 ▶</button>' + jumps + (pr.length > 6 ? '<small>외 ' + (pr.length - 6) + '곳</small>' : '') + '</div>' : '<p class="sumok">고장·주의가 없어요. 모두 제자리예요.</p>') + FX.button(pr.map(function (p) { return fixItem(m, ST.explain(m, { kind: p.kind, id: p.id }), p); }), 'Claude에게 모두 맡기기', true) + '</div>';
  }
  function toolbarHtml(m) {
    var c = m.counts, tot = c.bad + c.warn + c.ok + c.unknown + c.plan;
    var fl = [['all', '전체', tot], ['bad', '고장', c.bad], ['warn', '주의', c.warn], ['unknown', '확인 못 함', c.unknown], ['ok', '정상', c.ok]];
    return '<div class="stb"><label class="sq"><span class="vh">학교·창고 이름 찾기</span><input id="st-q" class="in" type="search" inputmode="search" placeholder="🔍 학교·창고 이름 찾기" value="' + esc(V.q) + '" autocomplete="off" enterkeyhint="search" maxlength="30"></label>' +
      '<div class="stf" role="group" aria-label="상태로 걸러 보기">' + fl.map(function (x) { return '<button type="button" class="fchip' + (V.f === x[0] ? ' on' : '') + '" data-sact="filter" data-f="' + x[0] + '" aria-pressed="' + (V.f === x[0]) + '">' + (x[0] !== 'all' ? icon(x[0], 13) : '') + x[1] + ' <b>' + x[2] + '</b></button>'; }).join('') + '</div>' +
      '</div>';
  }
  function legendHtml(map, m) { var wait = m && m.schools.some(function (s) { return s.parts.some(function (p) { return p.state === 'plan'; }); }); return '<ul class="legend" aria-label="모양 설명">' + ['ok', 'warn', 'bad', 'unknown'].concat(wait ? ['plan'] : []).map(function (s) { return '<li>' + icon(s, 14) + ST.LABEL[s] + '</li>'; }).join('') + (map ? '<li class="lgl"><i class="lgline" aria-hidden="true"></i>이어진 길</li>' : '') + '</ul>'; }

  function panelHtml(m) {
    if (!V.sel) return '<div class="pn-empty"><b>칸을 눌러 보세요</b><p>무슨 뜻인지 · 지금 무엇이 문제인지 · 어떻게 하면 되는지를 쉬운 말로 알려 드려요. 학교를 누르면 그 학교가 쓰는 창고와 서버로 선이 이어져요.</p></div>' + legendHtml(mode() === 'map', m);
    var sel = selOf(V.sel), x = ST.explain(m, sel);
    if (!x) return '<div class="pn-empty"><b>이 칸은 지금 없어요</b><p>필터나 자료가 바뀌었어요. 다른 칸을 눌러 보세요.</p></div>';
    var st = x.state, rel = '';
    var n = find(m, V.sel);
    if (sel.kind === 'school' && n && !sel.part) rel = '<h5>이 학교의 칸</h5><div class="relc">' + n.parts.map(function (p) { return '<button type="button" class="ch st-' + p.state + '" data-k="school:' + esc(n.id) + ':' + p.key + '">' + icon(p.state, 13) + '<span>' + esc(p.label) + '</span></button>'; }).join('') + '</div><h5>창고 연결</h5><div class="relc">' + m.units.map(function (u) { var l = n.links[u.id]; return l.link === 'none' ? '' : '<button type="button" class="ch st-' + l.state + '" data-k="school:' + esc(n.id) + ':link:' + esc(u.id) + '">' + icon(l.state, 13) + '<span>' + esc(u.short) + '</span></button>'; }).join('') + '</div>';
    if (sel.kind === 'unit' && n && !sel.part) rel = (n.parts.length ? '<h5>이 창고의 칸</h5><div class="relc">' + n.parts.map(function (p) { return '<button type="button" class="ch st-' + p.state + '" data-k="unit:' + esc(n.id) + ':' + p.key + '">' + icon(p.state, 13) + '<span>' + esc(p.label) + '</span></button>'; }).join('') + '</div>' : '') + '<h5>연결한 학교 ' + n.readers.length + '곳</h5><div class="relc">' + (n.readers.map(function (id) { var s = find(m, 'school:' + id); return s ? '<button type="button" class="ch st-' + s.state + '" data-k="school:' + esc(id) + '">' + icon(s.state, 13) + '<span>' + esc(s.short) + '</span></button>' : ''; }).join('') || '<small>없음(또는 확인 못 함)</small>') + '</div>';
    if (sel.kind === 'server' && n) rel = '<h5>이 서버를 쓰는 학교</h5><div class="relc">' + n.members.map(function (id) { var s = find(m, 'school:' + id); return s ? '<button type="button" class="ch st-' + s.state + '" data-k="school:' + esc(id) + '">' + icon(s.state, 13) + '<span>' + esc(s.short) + '</span></button>' : ''; }).join('') + '</div>';
    if (sel.part && n) rel = '<div class="relc"><button type="button" class="ch st-' + n.state + '" data-k="' + sel.kind + ':' + esc(n.id) + '">◀ <span>' + esc(n.short) + '</span></button></div>';
    if (sel.kind === 'school' && n && !sel.part) rel += '<div class="card-acts">' + (n.house ? '' : '<a class="btn sm" href="#/s/' + esc(n.id) + '">이 학교 관리</a>') + (/^https:/.test(n.url || '') ? '<a class="btn sm" href="' + esc(n.url) + '" target="_blank" rel="noopener">상황판 열기</a>' : '') + '</div>';
    var tg = st === 'none' ? '<span class="stg stg-none">연결 안 함</span>' : tag(st);
    return '<div class="pn-h">' + tg + '<h4>' + esc(x.title) + '</h4><button type="button" class="pn-x" data-sact="close" aria-label="설명 닫기">✕</button></div>' +
      '<h5>무슨 뜻인가요</h5><p>' + esc(x.meaning) + '</p><h5>지금 무엇이 문제인가요</h5><p class="pn-now st-' + st + '">' + esc(x.now) + '</p><h5>어떻게 하면 되나요</h5><p>' + esc(x.todo) + '</p>' +
      (st === 'bad' || st === 'warn' ? FX.button([fixItem(m, x, sel.part ? null : sel)]) + FX.NOTE : '') +
      (x.mix && x.mix.length ? '<h5>섞일 수 있는 설정</h5><ul>' + x.mix.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') + rel;
  }

  function html(d) {
    D = d || D; bind();
    var md = mode(), head = '<div class="page-head"><div><h2>🗺️ ' + (md === 'map' ? '구조도' : '연결표') + '</h2><p class="sub">읽기 전용 · 지금 실제로 있는 것만 보여요. 계획은 나오지 않아요</p></div><div class="acts">' + switcher(md) + '<button type="button" class="btn" data-sact="reload"' + (HV.loading() ? ' disabled' : '') + '>↻ 다시 확인</button></div></div>';
    var m = model();
    if (!m) return head + '<div class="empty"><span class="spin" aria-hidden="true"></span> 점검 자료를 읽는 중…</div>';
    var st = HV.state(), none = !st.snap && !st.entries.some(function (e) { return e.p; });
    var banner = none ? '<div class="banner bad" role="status"><b>점검 자료를 하나도 못 읽었어요</b> — 인터넷이 없거나 파일이 아직 없어요. 모든 칸이 「확인 못 함」으로 보여요. <button type="button" class="btn sm" data-sact="reload">다시 시도</button></div>'
      : !st.snap ? '<div class="banner warn" role="status"><b>정기 점검 자료(data/health.json)가 없어요</b> — 사이트 응답·용량·시험 칸은 「확인 못 함」이에요. 학교 설정·정문 파일은 지금 직접 읽었어요.</div>'
      : m.snapInfo.stale ? '<div class="banner warn" role="status"><b>점검 자료가 ' + m.snapInfo.age + '일 지났어요</b> — 정기 점검이 멈췄을 수 있어요. 점검 자료에서 온 칸은 「마지막 성공 내용」이라 주의로 올려 두었어요.</div>' : '';
    return head + banner + '<div id="st-root" class="st st-' + md + '">' + '<div id="st-sum">' + summaryHtml(m) + '</div><div id="st-tb">' + toolbarHtml(m) + '</div>' +
      '<div class="st-wrap"><div class="st-main" id="st-main">' + (md === 'map' ? mapHtml(m) : matrixHtml(m)) + '</div><aside class="st-panel' + (V.sel ? ' open' : '') + '" id="st-panel" aria-live="polite" aria-label="칸 설명">' + panelHtml(m) + '</aside></div>' +
      '<p class="foot">이 화면은 읽기만 해요(저장·반영 단추 없음). 상태 계산표는 <code>hub/js/structure.js</code> 맨 위에 있어요.</p></div>';
  }

  /* ───── 선: 창고 → 갈래 → 서버(갈래마다 하나). 학교를 누르면 그 학교의 선만 따로 그려요. 넓은 화면에서만 ───── */
  var NS = 'http://www.w3.org/2000/svg';
  function drawLines() {
    var svg = $('st-lines'), map = $('st-map'), m = model(); if (!svg || !map || !m) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var mr = map.getBoundingClientRect(), W = Math.round(mr.width), HH = Math.round(mr.height);
    svg.setAttribute('width', W); svg.setAttribute('height', HH); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + HH);
    if (!wideMap()) return; // 폰·좁은 화면은 위아래로 쌓여서 선 대신 「몇 곳이 써요」 글로 보여요
    var sel = V.sel ? selOf(V.sel) : null, one = sel && sel.kind === 'school' ? find(m, 'school:' + sel.id) : null, L = [];
    var R = function (id) { var e = $(id); return e ? e.getBoundingClientRect() : null; };
    function add(from, to, st, on, fx, tx, warnMark) { if (from && to) L.push({ a: from, b: to, st: st, on: on, fx: fx, tx: tx, mark: warnMark }); }
    var gs = m.groups.filter(function (x) { return $('n-group-' + x.id); }), us = m.units.filter(function (u) { return $('n-unit-' + u.id); }), vs = m.servers.filter(function (v) { return $('n-server-' + v.id); });
    var many = us.length > 8;
    gs.forEach(function (gp, gi) {
      us.forEach(function (u, ui) { var k = gp.links[u.id], hot = sel && sel.kind === 'unit' && sel.id === u.id; if (k && (!many || hot)) add(R('n-unit-' + u.id), R('n-group-' + gp.id), k.state, !sel || hot, (gi + 1) / (gs.length + 1), (ui + 1) / (us.length + 1), true); });
      vs.forEach(function (v) { var hot = sel && sel.kind === 'server' && sel.id === v.id; if ((v.shared || hot) && v.members.some(function (id) { return gp.members.indexOf(id) >= 0; })) add(R('n-group-' + gp.id), R('n-server-' + v.id), v.state, !sel || hot, .5, (gi + 1) / (gs.length + 1), false); });
    });
    if (one && $('n-school-' + one.id)) {
      var t = R('n-school-' + one.id);
      us.forEach(function (u) { var l = one.links[u.id]; if (l && l.link === 'linked') add(R('n-unit-' + u.id), t, l.state, true, .5, .5, true); });
      vs.forEach(function (v) { if (v.members.indexOf(one.id) >= 0) add(t, R('n-server-' + v.id), v.state, true, .5, .5, false); });
    }
    L.forEach(function (l) {
      var x1 = l.a.left + l.a.width * l.fx - mr.left, y1 = l.a.bottom - mr.top, x2 = l.b.left + l.b.width * l.tx - mr.left, y2 = l.b.top - mr.top - 2, dy = Math.max(14, (y2 - y1) * .55), dim = l.on ? '' : ' dim', p = document.createElementNS(NS, 'path');
      p.setAttribute('d', 'M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' C' + x1.toFixed(1) + ' ' + (y1 + dy).toFixed(1) + ' ' + x2.toFixed(1) + ' ' + (y2 - dy).toFixed(1) + ' ' + x2.toFixed(1) + ' ' + y2.toFixed(1));
      p.setAttribute('class', 'ln ln-' + l.st + dim + (sel && l.on ? ' strong' : '')); svg.appendChild(p);
      var h = document.createElementNS(NS, 'path'); h.setAttribute('d', 'M' + (x2 - 4) + ' ' + (y2 - 6) + 'L' + x2 + ' ' + (y2 + 1) + 'L' + (x2 + 4) + ' ' + (y2 - 6)); h.setAttribute('class', 'lna lna-' + l.st + dim); svg.appendChild(h);
      if (l.mark && l.st !== 'ok' && l.st !== 'plan') { // 막힌 선·주의 선에는 가운데에 모양 표지
        var b1 = document.createElementNS(NS, 'g'); b1.setAttribute('transform', 'translate(' + ((x1 + x2) / 2 - 9).toFixed(1) + ' ' + ((y1 + y2) / 2 - 9).toFixed(1) + ')'); b1.setAttribute('class', 'lnb' + dim);
        b1.innerHTML = icon(l.st, 18).replace('<svg', '<svg x="0" y="0"'); svg.appendChild(b1);
      }
    });
  }
  function applySel() {
    var root = $('st-root'); if (!root) return;
    var all = root.querySelectorAll('.sel, .rel'), i;
    for (i = 0; i < all.length; i++) { all[i].classList.remove('sel'); all[i].classList.remove('rel'); }
    var m = model(); if (!V.sel || !m) { drawLines(); return; }
    var sel = selOf(V.sel), els = root.querySelectorAll('[data-k]');
    for (i = 0; i < els.length; i++) if (els[i].getAttribute('data-k') === V.sel) els[i].classList.add('sel');
    function mark(q) { var l = root.querySelectorAll(q); for (var j = 0; j < l.length; j++) l[j].classList.add('rel'); }
    var n = find(m, 'school:' + sel.id), me = $('n-' + sel.kind + '-' + sel.id); if (me && sel.part) me.classList.add('sel');
    if (sel.kind === 'school') m.servers.forEach(function (v) { if (v.members.indexOf(sel.id) >= 0) mark('#n-server-' + v.id); });
    if (sel.kind === 'school' && n) Object.keys(n.links).forEach(function (u) { if (n.links[u].link === 'linked') mark('[data-uid="' + u + '"]:not([data-k^="school"])'); });
    if (sel.kind === 'unit') { var un = find(m, 'unit:' + sel.id); if (un) un.readers.forEach(function (id) { mark('[data-sid="' + id + '"]'); }); }
    if (sel.kind === 'server') { var sv = find(m, 'server:' + sel.id); if (sv) sv.members.forEach(function (id) { mark('[data-sid="' + id + '"]'); }); }
    drawLines();
  }
  function showPanel() { var m = model(), p = $('st-panel'); if (!m || !p) return; p.innerHTML = panelHtml(m); p.classList.toggle('open', !!V.sel); }
  function repaintMain() { var m = model(), el = $('st-main'); if (!m || !el) return; el.innerHTML = mode() === 'map' ? mapHtml(m) : matrixHtml(m); afterPaint(); }
  function repaintBar() { var m = model(); if (!m) return; var tb = $('st-tb'); if (tb) { var had = document.activeElement && document.activeElement.id === 'st-q'; tb.innerHTML = toolbarHtml(m); if (had) { var q = $('st-q'); q.focus(); try { q.setSelectionRange(q.value.length, q.value.length); } catch (e) {} } } }
  function afterPaint() {
    fit();
    applySel();
    var map = $('st-map');
    if (g.ResizeObserver && map) { if (ro) ro.disconnect(); ro = new g.ResizeObserver(function () { scheduleLines(); }); ro.observe(map); }
  }

  function select(k, scroll) {
    var m = model(); if (!m) return;
    V.sel = k || null; showPanel(); applySel();
    if (k && scroll) {
      var s = selOf(k), id = mode() === 'matrix' && (s.kind === 'school' || s.kind === 'unit') ? (s.kind === 'school' ? 'm-row-' : 'm-col-') + s.id : 'n-' + s.kind + '-' + s.id;
      var t = $(id) || document.querySelector('[data-k="' + k + '"]');
      if (t && t.scrollIntoView) t.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    }
  }
  function jump(k) {
    var m = model(); if (!m) return;
    var s = selOf(k);
    if ((s.kind === 'server' || s.kind === 'rule' || s.kind === 'repo' || s.kind === 'lab') && mode() !== 'map') { location.hash = '#/structure'; V.sel = k; return; }
    var n = find(m, k), vis = !!$('n-' + s.kind + '-' + s.id) || !!$('m-row-' + s.id) || !!$('m-col-' + s.id);
    if (n && !vis) { V.f = 'all'; V.q = ''; repaintBar(); repaintMain(); }
    select(k, true);
  }

  function bind() {
    if (bound) return; bound = true;
    document.addEventListener('click', function (e) {
      var root = $('st-root'), tgt = e.target;
      var ac = tgt.closest && tgt.closest('[data-sact]');
      if (ac && (root && root.contains(ac) || ac.closest('#view'))) {
        var a = ac.getAttribute('data-sact');
        if (ac.disabled) return;
        if (a === 'reload') { V.model = null; HV.reload().then(function () { if (D) D.render(); }); if (D) D.render(); }
        else if (a === 'filter') { V.f = ac.getAttribute('data-f'); repaintBar(); repaintMain(); }
        else if (a === 'close') { V.sel = null; showPanel(); applySel(); }
        else if (a === 'jump') jump(ac.getAttribute('data-k'));
        else if (a === 'next') { var m = model(); if (m && m.problems.length) { var p = m.problems[V.jump % m.problems.length]; V.jump++; jump(p.kind + ':' + p.id); } }
        e.preventDefault(); return;
      }
      if (!root || !root.contains(tgt)) return;
      var kb = tgt.closest('[data-k]');
      if (kb && root.contains(kb)) { var k = kb.getAttribute('data-k'); select(V.sel === k ? null : k, false); }
    });
    document.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'st-q') { V.q = e.target.value; var m = model(); if (m) { var el = $('st-main'); if (el) { el.innerHTML = mode() === 'map' ? mapHtml(m) : matrixHtml(m); afterPaint(); } } }
    });
    g.addEventListener('resize', function () { if ($('st-map')) { fit(); scheduleLines(); } else if ($('mxs')) { var m = model(); if (m && mxBlocks(ST.filterNodes(m.schools, { state: V.f, q: V.q }).length, m.units.length) !== V.mxb) repaintMain(); } });
  }

  g.JMHubStructureView = {
    html: html,
    after: function (d) { D = d || D; if (!HV.state().started) HV.ensure(D); afterPaint(); },
    ensure: function (d) { D = d || D; bind(); if (!HV.state().started) HV.ensure(D); },
    switcher: switcher,
    icon: icon,
    reset: function () { V = { f: 'all', q: '', sel: null, jump: 0, model: null, at: 0 }; },
    state: function () { return V; }
  };
})(window);
