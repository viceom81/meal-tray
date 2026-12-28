/*
 * structure-view.js — 「구조도 · 연결표」 화면(읽기 전용): window.JMHubStructureView
 * ------------------------------------------------------------------------------------------------
 * 자료는 「종합 점검」(health-view.js)이 이미 읽어 둔 것을 그대로 써요(새 요청 없음 · 서버 호출 없음 · 쓰기 없음).
 * 상태 계산·매핑표는 structure.js 머리말. 이 파일은 그리기만 해요(외부 CDN·이미지 없음, 모양은 인라인 SVG).
 *  #/structure         구조도: 위(지구별 LAB·서버) → 학교 칸들(서로 선 없음) → 학교별 연결선 → 공용 자료 창고
 *  #/structure/matrix  연결표: 행=학교, 열=창고, 칸=연결됨(상태 모양)/연결 안 함(빈 칸)/확인 못 함
 * 학교가 많으면: 정상 학교는 작은 칩으로 접고, 고장·주의·확인 못 함은 크게 펼쳐 앞에 둬요. 검색·상태 필터 있음.
 */
(function (g) {
  'use strict';
  var HV = g.JMHubHealthView, ST = g.JMHubStructure, H = g.JMHubHealth, FX = g.JMHubFix;
  var D = null;
  var V = { f: 'all', q: '', sel: null, expand: null, jump: 0, model: null, at: 0 };
  var bound = false, ro = null, lineRaf = 0;
  function scheduleLines() {
    if (lineRaf) return;
    lineRaf = (g.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(function () { lineRaf = 0; drawLines(); });
  }
  var LIM = { schoolsAll: 12, schoolsCards: 24, unitsAll: 8, serversAll: 6 };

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
    var it = [['list', '#/health', '목록'], ['map', '#/structure', '구조도'], ['matrix', '#/structure/matrix', '연결표'], ['data', '#/datacheck', '공공데이터'], ['where', '#/where', '어디에 있나']];
    return '<nav class="vsw" aria-label="보기 고르기">' + it.map(function (x) { return '<a href="' + x[1] + '" class="' + (x[0] === cur ? 'on' : '') + '"' + (x[0] === cur ? ' aria-current="page"' : '') + '>' + x[2] + '</a>'; }).join('') + '</nav>';
  }

  /* ───── 자료 ───── */
  function model() {
    var st = HV && HV.state && HV.state();
    if (!st || !st.at) return null;
    if (V.model && V.at === st.at) return V.model;
    var ctx = HV.ctx(); if (!ctx) return null;
    try { V.model = ST.build(ctx); V.at = st.at; } catch (e) { V.model = null; }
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
  function cell(k, st, label, extra) { return '<button type="button" class="cell st-' + st + '" data-k="' + esc(k) + '"' + (extra || '') + ' aria-label="' + esc(label + ' ' + ST.LABEL[st]) + '">' + icon(st, 15) + '<span>' + esc(label) + '</span></button>'; }
  function schoolCard(s, m) {
    var parts = s.parts.map(function (p) { return cell('school:' + s.id + ':' + p.key, p.state, p.label); }).join('');
    var lk = m.units.map(function (u) {
      var l = s.links[u.id]; if (!l || l.link === 'none') return '';
      return '<button type="button" class="cell lkc st-' + l.state + (l.link === 'unknown' ? ' lku' : '') + '" data-k="school:' + esc(s.id) + ':link:' + esc(u.id) + '" data-lk="' + esc(s.id) + '|' + esc(u.id) + '" data-st="' + l.state + '" aria-label="' + esc(u.name + ' 연결 ' + (l.link === 'unknown' ? '확인 못 함' : ST.LABEL[l.state])) + '">' + icon(l.state, 15) + '<span>' + esc(u.short) + (l.link === 'unknown' ? ' <small>연결 확인 못 함</small>' : '') + '</span></button>';
    }).join('');
    return '<article class="nd sc st-' + s.state + '" id="n-school-' + esc(s.id) + '" data-k="school:' + esc(s.id) + '" data-sid="' + esc(s.id) + '">' +
      '<header><button type="button" class="nh" data-k="school:' + esc(s.id) + '">' + icon(s.state, 20) + '<b>' + esc(s.name) + '</b></button><small>' + esc(s.id) + (s.isDefault ? ' · 기본' : '') + (s.tagline ? ' · ' + esc(s.tagline) : '') + '</small>' + tag(s.state) + '</header>' +
      '<div class="cells" aria-label="이 학교 칸">' + parts + '</div>' +
      '<div class="lkh">창고 연결 <small>(읽기만)</small></div><div class="cells lks">' + (lk || '<span class="nolk">연결된 창고가 없어요</span>') + '</div>' +
      (s.mix.length ? '<p class="mixw">' + icon('bad', 13) + ' 섞일 수 있는 설정: ' + esc(s.mix[0]) + '</p>' : '') + '</article>';
  }
  function chip(n, extra) { return '<button type="button" class="ch st-' + n.state + '" id="n-' + n.kind + '-' + esc(n.id) + '" data-k="' + n.kind + ':' + esc(n.id) + '" ' + (extra || '') + ' title="' + esc(n.name + ' — ' + ST.LABEL[n.state]) + '" aria-label="' + esc(n.name + ' ' + ST.LABEL[n.state]) + '">' + icon(n.state, 14) + '<span>' + esc(n.short || n.name) + '</span></button>'; }
  function schoolChip(s) { return chip(s, 'data-sid="' + esc(s.id) + '"'); }
  function unitCard(u, m) {
    var rd = u.readers.map(function (id) { var s = m.schools.filter(function (x) { return x.id === id; })[0]; return s ? s.short : id; });
    return '<article class="nd un st-' + u.state + '" id="n-unit-' + esc(u.id) + '" data-k="unit:' + esc(u.id) + '" data-uid="' + esc(u.id) + '">' +
      '<header><button type="button" class="nh" data-k="unit:' + esc(u.id) + '">' + icon(u.state, 20) + '<b>' + esc(u.name) + '</b></button>' + tag(u.state) + '</header>' +
      '<p class="us">' + (u.program ? '여러 학교가 같이 쓰는 상황판 프로그램' : u.repo ? '<code>' + esc(u.repo) + '</code>' : '<small>별도 저장소 없음(' + esc(u.statusLabel) + ')</small>') + '</p>' +
      '<div class="cells">' + (u.parts.map(function (p) { return cell('unit:' + u.id + ':' + p.key, p.state, p.label); }).join('') || (u.planned ? '<span class="nolk">아직 준비 중</span>' : '')) + '</div>' +
      '<p class="rd">연결한 학교 <b>' + rd.length + '</b>곳' + (rd.length && rd.length <= 4 ? ': ' + esc(rd.join(', ')) : '') + '</p></article>';
  }
  function unitChip(u) { return chip(u, 'data-uid="' + esc(u.id) + '"'); }
  function serverCard(s, m) {
    var mem = s.members.map(function (id) { var x = m.schools.filter(function (y) { return y.id === id; })[0]; return x ? x.short : id; });
    return '<article class="nd sv st-' + s.state + '" id="n-server-' + esc(s.id) + '" data-k="server:' + esc(s.id) + '" data-members="' + esc(s.members.join(' ')) + '">' +
      '<header><button type="button" class="nh" data-k="server:' + esc(s.id) + '">' + icon(s.state, 20) + '<b>' + esc(s.name) + '</b></button><small>…' + esc(s.tail) + '</small>' + tag(s.state) + '</header>' +
      '<p class="us">' + (s.shared ? '<b>' + esc(mem.join('·')) + '</b>이(가) 같이 써요 <small>(글은 학교 값으로 나뉘어요)</small>' : esc(mem.join('')) + ' 전용') + '</p></article>';
  }
  function fold(list, cardFn, chipFn, allLimit, cardCap) {
    var expandAll = V.expand === 'all' || (V.expand == null && list.length <= allLimit), cards = [], chips = [];
    list.forEach(function (n) { (expandAll || n.state !== 'ok' && cards.length < (cardCap || 999)) ? cards.push(n) : chips.push(n); });
    return { cards: cards, chips: chips, expandAll: expandAll };
  }

  function mapHtml(m) {
    var opt = { state: V.f, q: V.q }, sc = ST.sortNodes(ST.filterNodes(m.schools, opt)), un = ST.sortNodes(ST.filterNodes(m.units, opt)), sv = ST.sortNodes(ST.filterNodes(m.servers, opt));
    var showRule = ST.filterNodes([m.rule], opt).length, showRepo = ST.filterNodes([m.repo], opt).length, showLab = ST.filterNodes([m.lab], opt).length;
    var fs = fold(sc, schoolCard, schoolChip, LIM.schoolsAll, LIM.schoolsCards), fu = fold(un, unitCard, unitChip, LIM.unitsAll), fv = fold(sv, serverCard, chip, LIM.serversAll);
    var mixN = m.mixCount;
    var top = '<section class="zone z-top" aria-label="지구별 LAB과 서버"><div class="zbox z-lab">' + (showLab ? '<div class="nd lab st-' + m.lab.state + '" id="n-lab" data-k="lab:lab"><header><button type="button" class="nh" data-k="lab:lab">' + icon(m.lab.state, 20) + '<b>새 기능 보내기</b></button>' + tag(m.lab.state) + '</header><p class="us">' + (m.lab.now ? esc(m.lab.now) + (m.lab.wait ? '<br>' + esc(m.lab.wait) : '') : m.lab.state === 'plan' ? '아직 안 만들었어요' : '창고의 판을 읽지 못했어요') + '</p></div>' : '<p class="empty sm">필터에 맞는 칸이 없어요</p>') + '</div>' +
      '<div class="zbox z-srv"><h3>🖥️ 서버 <small>메시지 서버 등</small></h3>' + (sv.length ? '<div class="nds">' + fv.cards.map(function (n) { return serverCard(n, m); }).join('') + '</div>' + (fv.chips.length > 6 && V.f !== 'ok' ? '<p class="foot sm">' + icon('ok', 14) + ' 전용 서버 ' + fv.chips.length + '곳도 정상이에요(정상 필터로 보면 모두 나와요)</p>' : fv.chips.length ? '<div class="chips2">' + fv.chips.map(function (n) { return chip(n, 'data-members="' + esc(n.members.join(' ')) + '"'); }).join('') + '</div>' : '') : '<p class="empty sm">' + (m.servers.length ? '필터에 맞는 서버가 없어요' : '서버 연결을 확인한 학교가 없어요(확인 못 함)') + '</p>') + '</div></section>';
    var sch = '<section class="zone z-sch" aria-label="학교"><h3>🏫 학교 <b>' + sc.length + '</b>' + (sc.length !== m.schools.length ? '<small> / ' + m.schools.length + '곳</small>' : '곳') + '</h3>' +
      '<p class="iso ' + (mixN ? 'bad' : 'ok') + '">' + icon(mixN ? 'bad' : 'ok', 15) + (mixN ? ' 학교끼리 섞일 수 있는 설정이 ' + mixN + '건 있어요(해당 학교 칸에 표시)' : ' 학교끼리는 이어진 선이 없어요 — 섞일 길이 없어요(각 학교는 자기 설정·자기 저장칸만 써요)') + '</p>' +
      '<p class="foot sm" id="st-lnnote" hidden>연결선이 많아서 평소에는 그리지 않아요. 학교나 창고를 누르면 그 연결선만 그려요(칸 안의 「창고 연결」 목록은 그대로 보여요).</p>' +
      (showRule ? '<p class="rulep">' + chip(m.rule) + ' <small>학교 구분 규칙 시험</small></p>' : '') +
      (fs.cards.length ? '<div class="nds sc-cards">' + fs.cards.map(function (n) { return schoolCard(n, m); }).join('') + '</div>' : '') +
      (fs.chips.length ? '<h4 class="chh">' + (fs.cards.length ? '정상인 학교 ' : '') + fs.chips.length + '곳 <small>(작은 칩으로 접었어요 — 누르면 자세히)</small></h4><div class="chips2 sc-chips">' + fs.chips.map(schoolChip).join('') + '</div>' : '') +
      (!sc.length ? '<p class="empty">' + (m.schools.length ? '찾는 학교가 없어요. 검색어나 필터를 바꿔 보세요.' : '학교 목록을 읽지 못했어요(확인 못 함).') + '</p>' : '') +
      (sc.length > LIM.schoolsCards && fs.cards.length >= LIM.schoolsCards ? '<p class="foot">문제가 있는 학교가 많아 ' + LIM.schoolsCards + '곳만 크게 펼쳤어요. 나머지는 칩의 색·모양으로 구분해요.</p>' : '') + '</section>';
    var bus = '<div class="bus"><span>읽기만 ▶</span><small>학교는 창고에서 가져오기만 해요. 연결한 창고에만 선이 있어요.</small></div>';
    var uns = '<section class="zone z-un" aria-label="공용 자료 창고"><h3>📦 공용 자료 창고 <b>' + un.length + '</b>' + (un.length !== m.units.length ? '<small> / ' + m.units.length + '곳</small>' : '곳') + '</h3>' +
      (fu.cards.length ? '<div class="nds un-cards">' + fu.cards.map(function (n) { return unitCard(n, m); }).join('') + '</div>' : '') +
      (fu.chips.length ? '<div class="un-chips">' + fu.chips.map(unitChip).join('') + '</div>' : '') +
      (!un.length ? '<p class="empty sm">' + (m.units.length ? '필터에 맞는 창고가 없어요' : '창고 목록(data/units.json)을 읽지 못했거나 비어 있어요') + '</p>' : '') +
      (showRepo ? '<div class="repo">' + chip(m.repo) + '<small>저장소 전체 용량</small></div>' : '') +
      '<p class="foot sm">학교나 창고를 더해서 합치면 여기에도 저절로 나와요.</p></section>';
    return '<div class="st-map" id="st-map">' + top + '<div class="cols">' + '<div class="col-s">' + sch + '</div>' + '<div class="col-g">' + bus + '</div>' + '<div class="col-u">' + uns + '</div></div>' +
      '<svg class="st-lines" id="st-lines" aria-hidden="true"></svg></div>';
  }

  /* ───── 연결표 ───── */
  function matrixHtml(m) {
    var opt = { state: V.f, q: V.q }, sc = ST.sortNodes(ST.filterNodes(m.schools, opt)), un = ST.sortNodes(m.units), n = { linked: 0, none: 0, unknown: 0 };
    var head = '<tr><th class="corner" scope="col"><span>학교 \\ 창고</span></th>' + un.map(function (u) { return '<th scope="col" class="mxh st-' + u.state + '" id="m-col-' + esc(u.id) + '"><button type="button" data-k="unit:' + esc(u.id) + '" title="' + esc(u.name + ' — ' + ST.LABEL[u.state]) + '" aria-label="' + esc(u.name + ' ' + ST.LABEL[u.state]) + '">' + icon(u.state, 16) + '<span class="vt">' + esc(u.short) + '</span></button></th>'; }).join('') + '</tr>';
    var rows = sc.map(function (s) {
      return '<tr id="m-row-' + esc(s.id) + '" class="st-' + s.state + '" data-sid="' + esc(s.id) + '"><th scope="row" class="mxr"><button type="button" data-k="school:' + esc(s.id) + '" title="' + esc(s.name + ' — ' + ST.LABEL[s.state]) + '">' + icon(s.state, 15) + '<span>' + esc(s.short) + '</span></button></th>' + un.map(function (u) {
        var l = s.links[u.id], lab = s.name + ' × ' + u.name + ': ' + (l.link === 'none' ? '연결 안 함' : l.link === 'unknown' ? '연결 확인 못 함' : '연결됨 ' + ST.LABEL[l.state]);
        n[l.link]++;
        if (l.link === 'none') return '<td class="mxc none"><button type="button" data-k="school:' + esc(s.id) + ':link:' + esc(u.id) + '" aria-label="' + esc(lab) + '" title="' + esc(lab) + '"><i>·</i></button></td>';
        return '<td class="mxc st-' + l.state + '"><button type="button" data-k="school:' + esc(s.id) + ':link:' + esc(u.id) + '" data-uid="' + esc(u.id) + '" aria-label="' + esc(lab) + '" title="' + esc(lab) + '">' + icon(l.state, 17) + '</button></td>';
      }).join('') + '</tr>';
    }).join('');
    return '<div class="st-mx"><p class="sub">행 = 학교, 열 = 창고. 칸의 모양이 <b>연결된 창고의 상태</b>예요(빈 칸 · = 연결 안 함). 한 창고(열)가 고장 나면 그 열에서 연결한 학교의 칸만 ✕ 가 돼요. 상태 필터·검색은 학교(행)에 적용돼요.</p>' +
      (un.length ? '<div class="mxs" id="mxs" tabindex="0" aria-label="학교와 창고 연결표(스크롤)"><table class="mxt"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>' : '<p class="empty">창고가 없어요(data/units.json).</p>') +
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
      (c.unknown ? '<span class="dotsep">·</span><span class="sc unknown">' + icon('unknown', 18) + '확인 못 함 ' + c.unknown + '</span>' : '') + (c.plan ? '<span class="dotsep">·</span><span class="sc plan">' + icon('plan', 18) + '준비 중 ' + c.plan + '</span>' : '') + '</div>' +
      (pr.length ? '<div class="jumps"><button type="button" class="btn sm main" data-sact="next">문제 칸으로 ▶</button>' + jumps + (pr.length > 6 ? '<small>외 ' + (pr.length - 6) + '곳</small>' : '') + '</div>' : '<p class="sumok">고장·주의가 없어요. 모두 제자리예요.</p>') + FX.button(pr.map(function (p) { return fixItem(m, ST.explain(m, { kind: p.kind, id: p.id }), p); }), 'Claude에게 모두 맡기기', true) + '</div>';
  }
  function toolbarHtml(m) {
    var c = m.counts, tot = c.bad + c.warn + c.ok + c.unknown + c.plan;
    var fl = [['all', '전체', tot], ['bad', '고장', c.bad], ['warn', '주의', c.warn], ['unknown', '확인 못 함', c.unknown], ['ok', '정상', c.ok]];
    var many = m.schools.length > LIM.schoolsAll;
    return '<div class="stb"><label class="sq"><span class="vh">학교·창고 이름 찾기</span><input id="st-q" class="in" type="search" inputmode="search" placeholder="🔍 학교·창고 이름 찾기" value="' + esc(V.q) + '" autocomplete="off" enterkeyhint="search" maxlength="30"></label>' +
      '<div class="stf" role="group" aria-label="상태로 걸러 보기">' + fl.map(function (x) { return '<button type="button" class="fchip' + (V.f === x[0] ? ' on' : '') + '" data-sact="filter" data-f="' + x[0] + '" aria-pressed="' + (V.f === x[0]) + '">' + (x[0] !== 'all' ? icon(x[0], 13) : '') + x[1] + ' <b>' + x[2] + '</b></button>'; }).join('') + '</div>' +
      (mode() === 'map' ? '<button type="button" class="fchip" data-sact="expand" aria-pressed="' + (V.expand === 'all') + '">' + (V.expand === 'all' || (V.expand == null && !many) ? '문제만 펼치기' : '모두 펼치기') + '</button>' : '') + '</div>' +
      '<ul class="legend" aria-label="모양 설명">' + ['ok', 'warn', 'bad', 'unknown', 'plan'].map(function (s) { return '<li>' + icon(s, 14) + ST.LABEL[s] + '</li>'; }).join('') + '<li class="lgl"><i class="lgline" aria-hidden="true"></i>선 = 읽기 연결</li></ul>';
  }

  function panelHtml(m) {
    if (!V.sel) return '<div class="pn-empty"><b>칸을 눌러 보세요</b><p>무슨 뜻인지 · 지금 무엇이 문제인지 · 어떻게 하면 되는지를 쉬운 말로 알려 드려요.</p></div>';
    var sel = selOf(V.sel), x = ST.explain(m, sel);
    if (!x) return '<div class="pn-empty"><b>이 칸은 지금 없어요</b><p>필터나 자료가 바뀌었어요. 다른 칸을 눌러 보세요.</p></div>';
    var st = x.state, rel = '';
    var n = find(m, V.sel);
    if (sel.kind === 'school' && n && !sel.part) rel = '<h5>창고 연결</h5><div class="relc">' + m.units.map(function (u) { var l = n.links[u.id]; return l.link === 'none' ? '' : '<button type="button" class="ch st-' + l.state + '" data-k="school:' + esc(n.id) + ':link:' + esc(u.id) + '">' + icon(l.state, 13) + '<span>' + esc(u.short) + '</span></button>'; }).join('') + '</div>';
    if (sel.kind === 'unit' && n && !sel.part) rel = '<h5>연결한 학교 ' + n.readers.length + '곳</h5><div class="relc">' + (n.readers.map(function (id) { var s = find(m, 'school:' + id); return s ? '<button type="button" class="ch st-' + s.state + '" data-k="school:' + esc(id) + '">' + icon(s.state, 13) + '<span>' + esc(s.short) + '</span></button>' : ''; }).join('') || '<small>없음(또는 확인 못 함)</small>') + '</div>';
    if (sel.kind === 'server' && n) rel = '<h5>이 서버를 쓰는 학교</h5><div class="relc">' + n.members.map(function (id) { var s = find(m, 'school:' + id); return s ? '<button type="button" class="ch st-' + s.state + '" data-k="school:' + esc(id) + '">' + icon(s.state, 13) + '<span>' + esc(s.short) + '</span></button>' : ''; }).join('') + '</div>';
    var tg = st === 'none' ? '<span class="stg stg-none">연결 안 함</span>' : tag(st);
    return '<div class="pn-h">' + tg + '<h4>' + esc(x.title) + '</h4><button type="button" class="pn-x" data-sact="close" aria-label="설명 닫기">✕</button></div>' +
      '<h5>무슨 뜻인가요</h5><p>' + esc(x.meaning) + '</p><h5>지금 무엇이 문제인가요</h5><p class="pn-now st-' + st + '">' + esc(x.now) + '</p><h5>어떻게 하면 되나요</h5><p>' + esc(x.todo) + '</p>' +
      (st === 'bad' || st === 'warn' ? FX.button([fixItem(m, x, sel.part ? null : sel)]) + FX.NOTE : '') +
      (x.mix && x.mix.length ? '<h5>섞일 수 있는 설정</h5><ul>' + x.mix.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') + rel;
  }

  function html(d) {
    D = d || D; bind();
    var md = mode(), head = '<div class="page-head"><div><h2>🗺️ ' + (md === 'map' ? '구조도' : '연결표') + '</h2><p class="sub">읽기 전용 · 누가 누구와 이어져 있고, 어느 칸이 고장인지 한눈에</p></div><div class="acts">' + switcher(md) + '<button type="button" class="btn" data-sact="reload"' + (HV.loading() ? ' disabled' : '') + '>↻ 다시 확인</button></div></div>';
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

  /* ───── 선(학교 → 연결한 창고): 넓은 화면에서만, 펼친 학교 칸의 「창고 연결」 칸에서 ───── */
  var NS = 'http://www.w3.org/2000/svg';
  function drawLines() {
    var svg = $('st-lines'), map = $('st-map'); if (!svg || !map) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var mr = map.getBoundingClientRect();
    svg.setAttribute('width', Math.round(mr.width)); svg.setAttribute('height', Math.round(mr.height)); svg.setAttribute('viewBox', '0 0 ' + Math.round(mr.width) + ' ' + Math.round(mr.height));
    var cs = map.querySelectorAll('[data-lk]'), cu = map.querySelector('.col-u');
    if (!cu || !cs.length) return;
    var uR = cu.getBoundingClientRect(), sR = map.querySelector('.col-s').getBoundingClientRect();
    if (uR.left < sR.right + 40) return; // 한 줄 배치(폰·좁은 화면)에서는 선 대신 칸 이름으로 보여요
    var sel = V.sel ? selOf(V.sel) : null, cnt = {}, idx = {}, i;
    var heavy = cs.length > 24, note = $('st-lnnote');
    if (note) note.hidden = !heavy || !!(sel && (sel.kind === 'school' || sel.kind === 'unit'));
    if (heavy) { var keep = []; for (i = 0; i < cs.length; i++) { var q = cs[i].getAttribute('data-lk').split('|'); if (sel && ((sel.kind === 'school' && sel.id === q[0]) || (sel.kind === 'unit' && sel.id === q[1]))) keep.push(cs[i]); } cs = keep; if (!cs.length) return; }
    for (i = 0; i < cs.length; i++) { var uid0 = cs[i].getAttribute('data-lk').split('|')[1]; cnt[uid0] = (cnt[uid0] || 0) + 1; }
    for (i = 0; i < cs.length; i++) {
      var c = cs[i], p = c.getAttribute('data-lk').split('|'), sid = p[0], uid = p[1], st = c.getAttribute('data-st');
      var t = map.querySelector('[data-uid="' + uid + '"]'); if (!t) continue;
      var a = c.getBoundingClientRect(), b = t.getBoundingClientRect();
      if (!a.height || !b.height) continue;
      var k = idx[uid] = (idx[uid] || 0) + 1, span = Math.min(b.height - 24, cnt[uid] * 9), ty = b.top + (b.height - span) / 2 + (cnt[uid] > 1 ? (k - 1) * span / (cnt[uid] - 1) : span / 2);
      var x1 = a.right - mr.left, y1 = a.top + a.height / 2 - mr.top, x2 = b.left - mr.left - 3, y2 = ty - mr.top, dx = Math.max(30, (x2 - x1) * 0.55);
      var rel = !sel || (sel.kind === 'school' && sel.id === sid) || (sel.kind === 'unit' && sel.id === uid);
      var path = document.createElementNS(NS, 'path');
      path.setAttribute('d', 'M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' C' + (x1 + dx).toFixed(1) + ' ' + y1.toFixed(1) + ' ' + (x2 - dx).toFixed(1) + ' ' + y2.toFixed(1) + ' ' + x2.toFixed(1) + ' ' + y2.toFixed(1));
      path.setAttribute('class', 'ln ln-' + st + (rel ? '' : ' dim') + (sel && rel ? ' strong' : ''));
      svg.appendChild(path);
      var ah = document.createElementNS(NS, 'path'); ah.setAttribute('d', 'M' + (x2 - 7) + ' ' + (y2 - 4) + 'L' + (x2 + 1) + ' ' + y2 + 'L' + (x2 - 7) + ' ' + (y2 + 4)); ah.setAttribute('class', 'lna lna-' + st + (rel ? '' : ' dim')); svg.appendChild(ah);
      if (st !== 'ok' && st !== 'plan') { // 막힌 선·주의 선에는 가운데에 모양 표지(고장은 가위표)
        var mx = (x1 + x2) / 2 + (x2 - x1) * 0.0, my = (y1 + y2) / 2, g1 = document.createElementNS(NS, 'g');
        g1.setAttribute('transform', 'translate(' + (mx - 9).toFixed(1) + ' ' + (my - 9).toFixed(1) + ')'); g1.setAttribute('class', 'lnb' + (rel ? '' : ' dim'));
        g1.innerHTML = icon(st, 18).replace('<svg', '<svg x="0" y="0"');
        svg.appendChild(g1);
      }
    }
  }
  function applySel() {
    var root = $('st-root'); if (!root) return;
    var all = root.querySelectorAll('.sel, .rel'), i;
    for (i = 0; i < all.length; i++) { all[i].classList.remove('sel'); all[i].classList.remove('rel'); }
    var m = model(); if (!V.sel || !m) { drawLines(); return; }
    var sel = selOf(V.sel), els = root.querySelectorAll('[data-k]');
    for (i = 0; i < els.length; i++) if (els[i].getAttribute('data-k') === V.sel) els[i].classList.add('sel');
    function mark(q) { var l = root.querySelectorAll(q); for (var j = 0; j < l.length; j++) l[j].classList.add('rel'); }
    var n = find(m, 'school:' + sel.id);
    if (sel.kind === 'school' && n) Object.keys(n.links).forEach(function (u) { if (n.links[u].link === 'linked') mark('[data-uid="' + u + '"]:not([data-k^="school"])'); });
    if (sel.kind === 'unit') { var un = find(m, 'unit:' + sel.id); if (un) un.readers.forEach(function (id) { mark('[data-sid="' + id + '"]'); }); }
    if (sel.kind === 'server') { var sv = find(m, 'server:' + sel.id); if (sv) sv.members.forEach(function (id) { mark('[data-sid="' + id + '"]'); }); }
    drawLines();
  }
  function showPanel() { var m = model(), p = $('st-panel'); if (!m || !p) return; p.innerHTML = panelHtml(m); p.classList.toggle('open', !!V.sel); }
  function repaintMain() { var m = model(), el = $('st-main'); if (!m || !el) return; el.innerHTML = mode() === 'map' ? mapHtml(m) : matrixHtml(m); afterPaint(); }
  function repaintBar() { var m = model(); if (!m) return; var tb = $('st-tb'); if (tb) { var had = document.activeElement && document.activeElement.id === 'st-q'; tb.innerHTML = toolbarHtml(m); if (had) { var q = $('st-q'); q.focus(); try { q.setSelectionRange(q.value.length, q.value.length); } catch (e) {} } } }
  function afterPaint() {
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
        else if (a === 'expand') { var m0 = model(); var many = m0 && m0.schools.length > LIM.schoolsAll; V.expand = (V.expand === 'all' || (V.expand == null && !many)) ? 'problems' : 'all'; repaintBar(); repaintMain(); }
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
    g.addEventListener('resize', function () { if ($('st-map')) scheduleLines(); });
  }

  g.JMHubStructureView = {
    html: html,
    after: function (d) { D = d || D; if (!HV.state().started) HV.ensure(D); afterPaint(); },
    ensure: function (d) { D = d || D; bind(); if (!HV.state().started) HV.ensure(D); },
    switcher: switcher,
    icon: icon,
    reset: function () { V = { f: 'all', q: '', sel: null, expand: null, jump: 0, model: null, at: 0 }; },
    state: function () { return V; }
  };
})(window);
