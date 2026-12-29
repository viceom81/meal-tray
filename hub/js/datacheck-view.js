/*
 * datacheck-view.js — 「공공데이터 점검」 화면(읽기 전용): window.JMHubDataCheckView   (#/datacheck)
 * ------------------------------------------------------------------------------------------------
 * 자료는 「종합 점검」(health-view.js)이 이미 읽어 둔 것(학교 설정 파일 + data/datacheck.json)을 그대로 써요.
 * 이 파일은 새 요청도, 서버 호출도, 쓰기도 없어요. 주소로 연결한 학교의 나이스 번호·이름은 health-view.js 가 확인해 줘요. 상태 계산·점검 항목표는 datacheck.js 머리말.
 * 행 = 학교, 열 = 종류 8가지. 칸을 누르면 「어떻게 잘못 연결됐는지」를 쉬운 말로 보여 줘요.
 * 학교가 많으면: 정상 학교는 작은 칩으로 접고 이상·주의·확인 못 함을 앞에 두고 펼쳐요. 검색·상태·종류 필터 있음.
 */
(function (g) {
  'use strict';
  var HV = g.JMHubHealthView, DC = g.JMHubDataCheck, SV = g.JMHubStructureView, H = g.JMHubHealth;
  var D = null;
  var V = { f: 'all', q: '', kind: 'all', sel: null, expand: null, jump: 0, model: null, at: 0 };
  var bound = false, LIM = { all: 12 };

  function esc(s) { return D && D.esc ? D.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function icon(st, px) { return SV && SV.icon ? SV.icon(st === 'off' ? 'plan' : st, px) : ''; }
  function tag(st) { return '<span class="stg stg-' + (st === 'off' ? 'plan' : st) + '">' + icon(st, 13) + esc(DC.LABEL[st]) + '</span>'; }
  function model() {
    var st = HV && HV.state && HV.state();
    if (!st || !st.at) return null;
    if (V.model && V.at === HV.rev()) return V.model;
    var ctx = HV.ctx(); if (!ctx) return null;
    try { V.model = DC.build({ entries: ctx.entries, links: ctx.links, linkLive: ctx.linkLive, defaultId: ctx.defaultId, dc: ctx.datacheck, cfg: ctx.cfg, now: ctx.now, sharedUrl: ctx.sharedUrl, net: ctx.net }); V.at = HV.rev(); } catch (e) { V.model = null; }
    return V.model;
  }
  function school(m, id) { return m.schools.filter(function (s) { return s.id === id; })[0] || null; }
  function selOf(k) { var p = String(k || '').split(':'); return { id: p[0], kind: p[1] || '' }; }
  function day(iso) { var d = new Date(iso); if (!isFinite(d)) return ''; var p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }

  /* ───── 표 ───── */
  function cellHtml(s, k) {
    var c = s.cells[k.id], key = s.id + ':' + k.id, st = c.state, lab = s.name + ' ' + k.label + ' ' + DC.LABEL[st] + (c.short ? ' — ' + c.short : '');
    var body = st === 'off' ? '<i class="dcoff" aria-hidden="true">—</i>' : icon(st, 18) + (c.short && st !== 'ok' ? '<span class="dcl">' + esc(c.short) + '</span>' : '');
    return '<td class="dcc st-' + st + (V.sel === key ? ' sel' : '') + '"><button type="button" data-k="' + esc(key) + '" aria-label="' + esc(lab) + '" title="' + esc(lab) + '">' + body + '</button></td>';
  }
  function rowHtml(s, m) {
    return '<tr id="dc-row-' + esc(s.id) + '" class="st-' + s.state + '" data-sid="' + esc(s.id) + '"><th scope="row" class="dcr"><button type="button" data-k="' + esc(s.id) + '" class="' + (V.sel === s.id ? 'sel' : '') + '" title="' + esc(s.name + ' — ' + DC.LABEL[s.state]) + '">' + icon(s.state, 16) + '<span><b>' + esc(s.short) + '</b><small>' + esc(s.id) + (s.isDefault ? ' · 기본' : '') + (s.fallback.length ? ' · 정문 값으로 되돌아갈 길' : '') + '</small></span></button></th>' + m.kinds.map(function (k) { return cellHtml(s, k); }).join('') + '</tr>';
  }
  function headHtml(m) {
    return '<tr><th class="corner" scope="col"><span>학교 \\ 종류</span></th>' + m.kinds.map(function (k) {
      var pk = m.perKind[k.id], pr = pk.bad + pk.warn;
      return '<th scope="col" class="dch' + (V.kind === k.id ? ' on' : '') + '"><button type="button" data-dact="kind" data-kind="' + k.id + '" title="' + esc(k.label + ' — 이 종류만 보기') + '"><span class="dck" aria-hidden="true">' + k.ico + '</span><b>' + esc(k.label) + '</b><small class="' + (pk.bad ? 'bad' : pr ? 'warn' : pk.unknown ? 'unk' : 'ok') + '">' + (pk.bad ? '이상 ' + pk.bad : pr ? '주의 ' + pk.warn : pk.unknown ? '확인 못 함 ' + pk.unknown : '정상') + '</small></button></th>';
    }).join('') + '</tr>';
  }
  function visible(m) {
    var sc = DC.sortSchools(DC.filterSchools(m.schools, { state: V.f, q: V.q, kind: V.kind }));
    var many = m.schools.length > LIM.all;
    var all = V.expand === 'all' || (V.expand == null && !many) || V.f !== 'all' || (V.q && sc.length <= LIM.all);
    return { sc: sc, rows: all ? sc : sc.filter(function (s) { return s.state !== 'ok'; }), chips: all ? [] : sc.filter(function (s) { return s.state === 'ok'; }), all: all, many: many };
  }
  function mainHtml(m) {
    var v = visible(m);
    var table = v.rows.length ? '<div class="dcs" id="dcs" tabindex="0" aria-label="학교와 공공데이터 종류 점검표(스크롤)"><table class="dct"><thead>' + headHtml(m) + '</thead><tbody>' + v.rows.map(function (s) { return rowHtml(s, m); }).join('') + '</tbody></table></div>' : '';
    var chips = v.chips.length ? '<h4 class="chh">정상인 학교 ' + v.chips.length + '곳 <small>(작은 칩으로 접었어요 — 누르면 자세히)</small></h4><div class="chips2 dc-chips">' + v.chips.map(function (s) { return '<button type="button" class="ch st-ok' + (V.sel === s.id ? ' sel' : '') + '" data-k="' + esc(s.id) + '" title="' + esc(s.name + ' — 정상') + '" aria-label="' + esc(s.name + ' 정상') + '">' + icon('ok', 14) + '<span>' + esc(s.short) + '</span></button>'; }).join('') + '</div>' : '';
    var none = !v.sc.length ? '<p class="empty">' + (m.schools.length ? '찾는 학교가 없어요. 검색어나 필터를 바꿔 보세요.' : '학교 목록을 읽지 못했어요(확인 못 함).') + '</p>' : '';
    var head = '<h3 class="dch3">🏫 학교 <b>' + v.sc.length + '</b>' + (v.sc.length !== m.schools.length ? '<small> / ' + m.schools.length + '곳</small>' : '곳') + '</h3>';
    return head + table + chips + none;
  }
  function summaryHtml(m) {
    var c = m.counts, pr = m.problems;
    var jumps = pr.slice(0, 6).map(function (p) { return '<button type="button" class="jb st-' + p.state + '" data-dact="jump" data-k="' + esc(p.id) + '">' + icon(p.state, 14) + '<span>' + esc(p.name) + '</span></button>'; }).join('');
    return '<div class="sumbar ' + (c.bad ? 'has-bad' : c.warn ? 'has-warn' : 'all-ok') + '" role="status" aria-live="polite"><div class="sumtxt"><span class="sc bad">' + icon('bad', 20) + '<b>이상 ' + c.bad + '</b></span><span class="dotsep">·</span><span class="sc warn">' + icon('warn', 20) + '<b>주의 ' + c.warn + '</b></span><span class="dotsep">·</span><span class="sc ok">' + icon('ok', 20) + '<b>정상 ' + c.ok + '</b></span>' +
      (c.unknown ? '<span class="dotsep">·</span><span class="sc unknown">' + icon('unknown', 18) + '확인 못 함 ' + c.unknown + '</span>' : '') + '<small class="sumu">학교 ' + m.schools.length + '곳 기준' + (HV.state().houses.length ? ' (연습용 시범학교는 빼고 세요)' : '') + '</small></div>' +
      (pr.length ? '<div class="jumps"><button type="button" class="btn sm main" data-dact="next">문제 칸으로 ▶</button>' + jumps + (pr.length > 6 ? '<small>외 ' + (pr.length - 6) + '곳</small>' : '') + '</div>' : '<p class="sumok">이상·주의가 없어요. 모든 학교가 제 자료에 연결돼 있어요.</p>') + '</div>';
  }
  function toolbarHtml(m) {
    var c = m.counts, tot = m.schools.length, fl = [['all', '전체', tot], ['bad', '이상', c.bad], ['warn', '주의', c.warn], ['unknown', '확인 못 함', c.unknown], ['ok', '정상', c.ok]];
    var many = m.schools.length > LIM.all, expandAll = V.expand === 'all' || (V.expand == null && !many);
    return '<div class="stb"><label class="sq"><span class="vh">학교 이름 찾기</span><input id="dc-q" class="in" type="search" inputmode="search" placeholder="🔍 학교 이름 찾기" value="' + esc(V.q) + '" autocomplete="off" enterkeyhint="search" maxlength="30"></label>' +
      '<div class="stf" role="group" aria-label="상태로 걸러 보기">' + fl.map(function (x) { return '<button type="button" class="fchip' + (V.f === x[0] ? ' on' : '') + '" data-dact="filter" data-f="' + x[0] + '" aria-pressed="' + (V.f === x[0]) + '">' + (x[0] !== 'all' ? icon(x[0], 13) : '') + x[1] + ' <b>' + x[2] + '</b></button>'; }).join('') + '</div>' +
      '<label class="dcsel"><span class="vh">종류로 걸러 보기</span><select id="dc-kind" class="in">' + '<option value="all"' + (V.kind === 'all' ? ' selected' : '') + '>종류: 전체</option>' + m.kinds.map(function (k) { return '<option value="' + k.id + '"' + (V.kind === k.id ? ' selected' : '') + '>' + esc(k.ico + ' ' + k.label) + '</option>'; }).join('') + '</select></label>' +
      (many ? '<button type="button" class="fchip" data-dact="expand" aria-pressed="' + (V.expand === 'all') + '">' + (expandAll ? '문제만 펼치기' : '정상도 모두 펼치기') + '</button>' : '') + '</div>' +
      '<ul class="legend" aria-label="모양 설명">' + ['ok', 'warn', 'bad', 'unknown', 'off'].map(function (s) { return '<li>' + icon(s, 14) + DC.LABEL[s] + '</li>'; }).join('') + '</ul>';
  }

  /* ───── 설명 칸 ───── */
  function issuesHtml(list) {
    return '<ul class="dcis">' + list.map(function (x) { return '<li class="st-' + x.sev + '"><span class="dcw">' + (x.layer === 'live' ? '실제 연결 점검' : '설정 점검') + '</span>' + esc(x.text) + '</li>'; }).join('') + '</ul>';
  }
  function panelHtml(m) {
    if (!V.sel) return '<div class="pn-empty"><b>칸을 눌러 보세요</b><p>어떤 점검인지 · 어떻게 잘못 연결됐는지 · 어떻게 고치면 되는지를 쉬운 말로 알려 드려요.</p></div>';
    var sel = selOf(V.sel), x = DC.explain(m, sel);
    if (!x) return '<div class="pn-empty"><b>이 칸은 지금 없어요</b><p>필터나 자료가 바뀌었어요. 다른 칸을 눌러 보세요.</p></div>';
    var head = '<div class="pn-h">' + tag(x.state) + '<h4>' + esc(x.title) + '</h4><button type="button" class="pn-x" data-dact="close" aria-label="설명 닫기">✕</button></div>';
    if (x.school) {
      var s = school(m, sel.id);
      return head + '<h5>무슨 뜻인가요</h5><p>' + esc(x.meaning) + '</p><h5>지금 무엇이 문제인가요</h5><p class="pn-now st-' + x.state + '">' + esc(x.now) + '</p><h5>어떻게 하면 되나요</h5><p>' + esc(x.todo) + '</p>' +
        '<h5>종류별 상태</h5><div class="relc">' + m.kinds.map(function (k) { var c = s.cells[k.id]; return '<button type="button" class="ch st-' + (c.state === 'off' ? 'plan' : c.state) + '" data-k="' + esc(s.id + ':' + k.id) + '">' + icon(c.state, 13) + '<span>' + esc(k.label) + '</span></button>'; }).join('') + '</div>' +
        (x.fallback ? '<h5>정문 값으로 되돌아갈 길</h5><p class="pn-now st-bad">' + esc(x.fallback) + '</p>' : '');
    }
    var iss = x.issues.length ? issuesHtml(x.issues) : '<p class="pn-now st-' + x.state + '">' + esc(x.now) + '</p>';
    var todos = []; x.issues.forEach(function (i) { if (i.todo && todos.indexOf(i.todo) < 0) todos.push(i.todo); });
    var emptyFb = x.issues.some(function (i) { return i.code === 'empty' && i.layer === 'cfg'; });
    return head + '<h5>무슨 점검인가요</h5><p>' + esc(x.meaning) + '</p><h5>' + (x.issues.length ? '어떻게 잘못 연결됐나요' : '지금 상태') + '</h5>' + iss +
      (x.notes.length ? '<ul class="dcnote">' + x.notes.map(function (n) { return '<li>' + esc(n.text) + '</li>'; }).join('') + '</ul>' : '') +
      '<h5>어떻게 하면 되나요</h5>' + (todos.length > 1 ? '<ul>' + todos.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '<p>' + esc(todos[0] || x.todo) + '</p>') +
      (x.state === 'bad' || x.state === 'warn' ? g.JMHubFix.button([{ title: x.title, state: DC.LABEL[x.state], now: x.issues.map(function (i) { return i.text; }).join(' / ') || x.now, todo: todos.join(' / ') }]) + g.JMHubFix.NOTE : '') +
      (x.when.length ? '<h5>점검한 때</h5><ul class="dcwhen">' + x.when.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') +
      (x.fallback ? '<h5>' + (emptyFb ? '정문 값으로 되돌아가는 길(지금 열려 있어요)' : '참고: 코드 안 정문 비상 기본값') + '</h5><p class="' + (emptyFb ? 'pn-now st-bad' : 'dcfb') + '">' + esc(x.fallback) + '</p>' : '') +
      '<details class="dchow"><summary>이 칸은 무엇을 검사하나요</summary><p><b>설정 점검</b> — ' + esc(x.cfgCheck) + '</p><p><b>실제 연결 점검</b> — ' + esc(x.liveCheck) + '</p></details>';
  }
  function legendHtml(m) {
    return '<details class="how dcwhat"><summary>어떤 값으로 무엇을 검사하나요(종류별)</summary><div class="dcsw"><table class="dcwt"><thead><tr><th>종류</th><th>설정 점검(항상 · 인터넷 없이)</th><th>실제 연결 점검(정기 점검 도구가 인터넷으로)</th></tr></thead><tbody>' + m.kinds.map(function (k) { return '<tr><th scope="row">' + k.ico + ' ' + esc(k.label) + '<small>' + esc(k.fields) + '</small></th><td>' + esc(k.cfgCheck) + '</td><td>' + esc(k.liveCheck) + '</td></tr>'; }).join('') + '</tbody></table></div><p class="sub">칸 상태는 두 점검 중 더 나쁜 쪽이에요. 인터넷 점검이 막히거나 실패하면 「확인 못 함」으로 두고 고장이라고 단정하지 않아요. 점검 결과가 10일보다 오래되면 정상도 「주의」로 올려요.</p></details>';
  }

  function html(d) {
    D = d || D; bind();
    var head = '<div class="page-head"><div><h2>🔌 공공데이터 점검</h2><p class="sub">읽기 전용 · 학교마다 급식·시간표·날씨 같은 공공데이터가 제 학교 것으로 연결됐는지</p></div><div class="acts">' + (SV ? SV.switcher('data') : '') + '<button type="button" class="btn" data-dact="reload"' + (HV.loading() ? ' disabled' : '') + '>↻ 다시 확인</button></div></div>';
    var m = model();
    if (!m) return head + '<div class="empty"><span class="spin" aria-hidden="true"></span> 점검 자료를 읽는 중…</div>';
    var st = HV.state(), none = !st.entries.some(function (e) { return e.p; }), inf = m.info;
    var banner = none ? '<div class="banner bad" role="status"><b>학교 설정 파일을 하나도 못 읽었어요</b> — 인터넷이 없거나 파일이 아직 없어요. 모든 칸이 「확인 못 함」으로 보여요. <button type="button" class="btn sm" data-dact="reload">다시 시도</button></div>'
      : !inf.has ? '<div class="banner warn" role="status"><b>설정 점검만 반영했어요</b> — 인터넷으로 확인하는 점검 자료(data/datacheck.json)가 아직 없어요. 정기 점검(GitHub Actions 「허브 종합 점검 자료」)이 한 번 돌면 실제 연결 점검이 더해져요.</div>'
      : inf.mode === 'offline' ? '<div class="banner warn" role="status"><b>마지막 점검은 인터넷 없이 돌았어요</b> — 실제 연결은 「확인 못 함」이에요. 설정 점검은 지금 읽은 값이에요.</div>'
      : inf.stale ? '<div class="banner warn" role="status"><b>실제 연결 점검 자료가 ' + inf.age + '일 지났어요</b> — 정기 점검이 멈췄을 수 있어요. 인터넷 점검에서 온 정상은 「마지막 성공 내용」이라 주의로 올려 두었어요.</div>' : '';
    var meta = inf.has ? '실제 연결 점검 ' + esc(day(inf.generatedAt)) + (inf.age ? ' (' + inf.age + '일 전)' : ' (오늘)') : '실제 연결 점검 자료 없음(설정 점검만)';
    return head + banner + '<div id="dc-root" class="st dc">' + '<div id="dc-sum">' + summaryHtml(m) + '</div><div id="dc-tb">' + toolbarHtml(m) + '</div><p class="foot hmeta">' + meta + ' · 설정 점검 ' + esc(new Date(st.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })) + ' 기준</p>' +
      '<div class="st-wrap"><div class="st-main" id="dc-main">' + mainHtml(m) + '</div><aside class="st-panel' + (V.sel ? ' open' : '') + '" id="dc-panel" aria-live="polite" aria-label="칸 설명">' + panelHtml(m) + '</aside></div>' + legendHtml(m) +
      '<p class="foot">이 화면은 읽기만 해요(저장·반영 단추 없음). 점검 항목표는 <code>hub/js/datacheck.js</code> 맨 위에, 자료 만드는 곳은 <code>tools/hub-health/datacheck.mjs</code> 에 있어요.</p></div>';
  }

  /* ───── 다시 그리기 ───── */
  function repaintMain() { var m = model(), el = $('dc-main'); if (m && el) el.innerHTML = mainHtml(m); }
  function repaintBar() { var m = model(); if (!m) return; var tb = $('dc-tb'); if (tb) { var had = document.activeElement && document.activeElement.id === 'dc-q'; tb.innerHTML = toolbarHtml(m); if (had) { var q = $('dc-q'); q.focus(); try { q.setSelectionRange(q.value.length, q.value.length); } catch (e) {} } } }
  function showPanel() { var m = model(), p = $('dc-panel'); if (!m || !p) return; p.innerHTML = panelHtml(m); p.classList.toggle('open', !!V.sel); }
  function select(k, scroll) {
    var m = model(); if (!m) return;
    V.sel = k || null; repaintMain(); showPanel();
    if (k && scroll) { var t = $('dc-row-' + selOf(k).id); if (t && t.scrollIntoView) t.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  }
  function firstProblemKind(m, id) { var s = school(m, id); if (!s) return ''; var order = ['bad', 'warn', 'unknown']; for (var i = 0; i < order.length; i++) for (var j = 0; j < m.kinds.length; j++) if (s.cells[m.kinds[j].id].state === order[i]) return m.kinds[j].id; return ''; }
  function jump(id) {
    var m = model(); if (!m) return;
    var vis = !!$('dc-row-' + id);
    if (!vis) { V.f = 'all'; V.q = ''; V.kind = 'all'; repaintBar(); repaintMain(); }
    var fk = firstProblemKind(m, id); select(id + (fk ? ':' + fk : ''), true);
  }

  function bind() {
    if (bound) return; bound = true;
    document.addEventListener('click', function (e) {
      var root = $('dc-root'), tgt = e.target; if (!root || !root.contains(tgt)) { var rl = tgt.closest && tgt.closest('[data-dact="reload"]'); if (rl && $('view') && $('view').contains(rl) && !rl.disabled && DCV_active()) { V.model = null; HV.reload().then(function () { if (D) D.render(); }); if (D) D.render(); e.preventDefault(); } return; }
      var ac = tgt.closest && tgt.closest('[data-dact]');
      if (ac && root.contains(ac)) {
        var a = ac.getAttribute('data-dact'); if (ac.disabled) return;
        if (a === 'reload') { V.model = null; HV.reload().then(function () { if (D) D.render(); }); if (D) D.render(); }
        else if (a === 'filter') { V.f = ac.getAttribute('data-f'); repaintBar(); repaintMain(); }
        else if (a === 'kind') { V.kind = V.kind === ac.getAttribute('data-kind') ? 'all' : ac.getAttribute('data-kind'); repaintBar(); repaintMain(); }
        else if (a === 'expand') { var m0 = model(), many = m0 && m0.schools.length > LIM.all; V.expand = (V.expand === 'all' || (V.expand == null && !many)) ? 'problems' : 'all'; repaintBar(); repaintMain(); }
        else if (a === 'close') { V.sel = null; repaintMain(); showPanel(); }
        else if (a === 'jump') jump(ac.getAttribute('data-k'));
        else if (a === 'next') { var m = model(); if (m && m.problems.length) { var p = m.problems[V.jump % m.problems.length]; V.jump++; jump(p.id); } }
        e.preventDefault(); return;
      }
      var kb = tgt.closest('[data-k]');
      if (kb && root.contains(kb)) { var k = kb.getAttribute('data-k'); select(V.sel === k ? null : k, false); }
    });
    document.addEventListener('input', function (e) { if (e.target && e.target.id === 'dc-q') { V.q = e.target.value; repaintMain(); } });
    document.addEventListener('change', function (e) { if (e.target && e.target.id === 'dc-kind') { V.kind = e.target.value; repaintBar(); repaintMain(); } });
  }
  function DCV_active() { return /^#\/datacheck/.test(location.hash); }

  g.JMHubDataCheckView = {
    html: html,
    after: function (d) { D = d || D; if (!HV.state().started) HV.ensure(D); },
    ensure: function (d) { D = d || D; bind(); if (!HV.state().started) HV.ensure(D); },
    reset: function () { V = { f: 'all', q: '', kind: 'all', sel: null, expand: null, jump: 0, model: null, at: 0 }; },
    state: function () { return V; }
  };
})(window);
