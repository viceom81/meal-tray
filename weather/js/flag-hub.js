/*
 * flag-hub.js — 특수학급이 있는 학교 전용 「학생 학습 화면」(친구 캐릭터를 누르면 열려요)
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js 가 같은 폴더에서 함께 불러와요(정문은 받지 않아요). js/flag-student.js 의 tap() 이 이 화면을 먼저 열어요.
 * 메뉴: 오늘 시간표 · 이번 주 시간표 · 급식 · 오늘 할 일 · 하루 열기 · 원반 다녀올게요. 설정은 「선생님」 단추를 꾹 눌러야 열려요.
 * 저장(이 기기에만): jm-weather.flag.hub = { s:{"교실|번호":{todo:[글…], lvl:1|2|3}}, done:{"YYYYMMDD|교실|번호":[번호…]} }
 *   학생 이름은 어디에도 쓰지 않아요(캐릭터·별칭은 기존 저장을 그대로 읽어요). 인터넷 요청은 새로 없어요(기존 JMTT.core.getWeek 만).
 * 수준: 1 함께해요(단추 3) · 2 골라요(단추 5) · 3 스스로 해요(단추 6, 기본) — docs/special-level-design.md
 * 움직임: 아바타가 살랑거리는 정도만(1초에 3번 넘게 바뀌지 않아요, prefers-reduced-motion 이면 멈춰요).
 * API: window.JMFlagHub { open(room, no) → true|false, close() }
 */
(function (G) {
  'use strict';
  var D = G.document;
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var K_HUB = 'jm-weather.flag.hub';
  var PRESETS = ['인사하기', '자리에 앉기', '준비물 꺼내기', '오늘 활동하기', '정리하기', '인사하고 헤어지기'];
  var LVL = { 1: '함께해요', 2: '골라요', 3: '스스로 해요' };

  function F() { return G.JMFlag || null; }
  function FS() { return G.JMFlagStudent || null; }
  function T() { return G.JMTT && G.JMTT.core; }
  function B() { return G.JMBoard || {}; }
  function TB() { return G.JMFlagTextbook || null; }
  function chime() { try { if (B().chime) B().chime(); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function nowD() { try { var t = T(); if (t && t.now) return t.now(); } catch (e) {} return B().now ? B().now() : new Date(); }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function course() { try { var t = T(); return (t.COURSES && t.COURSES[0] && t.COURSES[0].id) || '초등'; } catch (e) { return '초등'; } }
  function rd(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function wr(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  // ───── 저장 ─────
  function hubData() { var h = rd(K_HUB) || {}; return { s: h.s || {}, done: h.done || {} }; }
  function putHub(h) {
    var lim = ymd(new Date(nowD().getFullYear(), nowD().getMonth(), nowD().getDate() - 14));
    Object.keys(h.done).forEach(function (k) { if (k.slice(0, 8) < lim) delete h.done[k]; });
    var empty = !Object.keys(h.s).length && !Object.keys(h.done).length;
    wr(K_HUB, empty ? null : h);
  }
  function skey(r, no) { return r + '|' + no; }
  function sset(r, no) { var o = hubData().s[skey(r, no)] || {}; return { todo: (o.todo || []).filter(function (x) { return typeof x === 'string' && x; }).slice(0, 8), lvl: o.lvl >= 1 && o.lvl <= 3 ? o.lvl : 3 }; }
  function putSet(r, no, v) {
    var h = hubData(); h.s[skey(r, no)] = { todo: v.todo.slice(0, 8), lvl: v.lvl };
    if (!v.todo.length && v.lvl === 3) delete h.s[skey(r, no)];
    putHub(h);
  }
  function doneList(r, no) { var d = hubData().done[ymd(nowD()) + '|' + skey(r, no)]; return Array.isArray(d) ? d : []; }
  function toggleDone(r, no, i) {
    var h = hubData(), k = ymd(nowD()) + '|' + skey(r, no), a = (h.done[k] || []).slice(), j = a.indexOf(i);
    if (j >= 0) a.splice(j, 1); else a.push(i);
    if (a.length) h.done[k] = a; else delete h.done[k];
    putHub(h);
  }

  // ───── 상태 ─────
  var root = null, onKey = null, hub = null; // hub = { r, no, view, wk, day:null|{cells,off}, week:null, tdraft }
  var lpTimer = 0;

  function clsObj(s) { return { course: course(), grade: s.g, classNo: s.c, nickname: '' }; }
  function periodNow() {
    try { var t = T(), rows = t.bellTable(course()), at = nowD(); return { rows: rows, cur: t.currentPeriod(rows, at), next: t.nextPeriod(rows, at), phase: t.dayPhase(rows, at) }; }
    catch (e) { return { rows: [], cur: null, next: null, phase: 'empty' }; }
  }
  function isSchoolDay(d) { return d.getDay() >= 1 && d.getDay() <= 5; }

  function load(kind) {
    var f = F(), t = T(); if (!hub || !f || !t) return;
    var s = f.stu(hub.r, hub.no); if (!s || !t.getWeek || !t.mergeCells) { hub.day = hub.day || { cells: null }; render(); return; }
    var key = hub.r + hub.no + kind + (hub.wk || 0); hub.lkey = key;
    var base = nowD(), anchor = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 7 * (kind === 'week' ? (hub.wk || 0) : 0));
    t.getWeek(clsObj(s), anchor, {}).then(function (w) {
      if (!hub || hub.lkey !== key) return;
      var days = (w && w.days) || {}, cs = clsObj(s);
      if (kind === 'day') {
        hub.day = { cells: isSchoolDay(base) ? t.mergeCells(cs, base, days[ymd(base)] || [], 'neis') : [], off: !isSchoolDay(base) };
      } else {
        var dow = anchor.getDay(), mon = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - ((dow + 6) % 7)), cols = [];
        for (var i = 0; i < 5; i++) {
          var d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i);
          cols.push({ d: i + 1, date: d, md: (d.getMonth() + 1) + '/' + d.getDate(), today: ymd(d) === ymd(base), cells: t.mergeCells(cs, d, days[ymd(d)] || [], 'neis') });
        }
        hub.week = { cols: cols };
      }
      render();
    }, function () { if (hub && hub.lkey === key) { if (kind === 'day') hub.day = { cells: [], err: true }; render(); } });
  }

  function cardOf(sub, g, size) {
    var tb = TB(); if (!tb || !sub) return '<span class="fhb-plain">' + esc(sub || '') + '</span>';
    return tb.card(sub, g, { size: size || 'sm' });
  }
  function cellSub(c) { return !c || c.removed ? '' : (typeof c === 'string' ? c : (c.subject || '')); }
  function placeOf(p) {
    var fs = FS(); if (!hub) return { sp: false };
    var v = fs && fs.visit ? fs.visit(hub.r, hub.no) : {}, dow = nowD().getDay();
    return { sp: (v[dow] || []).indexOf(p) >= 0 };
  }
  function badge(sp) { return sp ? '<span class="fhb-bd fhb-sp"><i aria-hidden="true">●</i> 특수학급</span>' : '<span class="fhb-bd fhb-gn"><i aria-hidden="true">■</i> 우리 반</span>'; }

  // ───── 화면 ─────
  function header(f, fs) {
    var nm = fs.label(hub.r, hub.no), s = f.stu(hub.r, hub.no), d = nowD();
    return '<div class="fhb-top"><div class="fhb-av">' + fs.charHtml(hub.r, hub.no) + '</div>' +
      '<div class="fhb-hi"><div class="fhb-hello">안녕, ' + esc(nm) + '!</div><div class="fhb-sub">' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DAYS[d.getDay()] + '요일' + (s ? ' · 원반 ' + s.g + '학년 ' + s.c + '반' : '') + '</div></div>' +
      '<button type="button" class="fhb-x" data-fhb="close" aria-label="닫기">✕</button></div>';
  }

  function heroHtml(f, s) {
    if (!s) return '<div class="fhb-now fhb-now-empty"><b>원반이 아직 없어요</b><span>선생님께 원반을 정해 달라고 말해요.</span></div>';
    if (!hub.day) return '<div class="fhb-now fhb-now-empty"><b>시간표를 불러오고 있어요…</b></div>';
    if (hub.day.off) return '<div class="fhb-now fhb-now-empty"><b>오늘은 학교 가는 날이 아니에요</b><span>이번 주 시간표를 볼 수 있어요.</span></div>';
    var cells = hub.day.cells || [], pn = periodNow(), cp = pn.cur && pn.cur.kind === 'class' ? pn.cur.period : 0;
    var np = pn.next ? pn.next.period : 0, g = s.g;
    if (!cells.some(cellSub)) return '<div class="fhb-now fhb-now-empty"><b>오늘 시간표가 비어 있어요</b><span>선생님께 알려요.</span></div>';
    var label, p = cp;
    if (cp) label = '지금 · ' + cp + '교시';
    else if (pn.cur && pn.cur.kind === 'lunch') { label = '점심시간'; p = 0; }
    else if (pn.phase === 'after') { label = '오늘 수업이 끝났어요'; p = 0; }
    else { label = pn.phase === 'before' ? '곧 시작해요' : '쉬는 시간'; p = np; if (p) label += ' · 다음 ' + p + '교시'; }
    var sub = p ? cellSub(cells[p - 1]) : '', sp = p ? placeOf(p).sp : false;
    var nx = np && np !== p ? cellSub(cells[np - 1]) : '';
    var nextCell = cp && np ? cellSub(cells[np - 1]) : '';
    var pct = (pn.cur && pn.cur.kind === 'class') ? Math.max(4, Math.min(100, Math.round((nowD().getHours() * 60 + nowD().getMinutes() - pn.cur.startMin) * 100 / Math.max(1, pn.cur.endMin - pn.cur.startMin)))) : 0;
    return '<div class="fhb-now"><div class="fhb-nowcard">' + (sub ? cardOf(sub, g, 'lg') : '<span class="fhb-plain">' + (label === '점심시간' ? '🍚' : '') + '</span>') + '</div>' +
      '<div class="fhb-nowtx"><div class="fhb-lab">' + esc(label) + '</div>' +
      '<div class="fhb-big">' + esc(sub || (label === '점심시간' ? '맛있게 먹어요' : '')) + '</div>' +
      (sub ? badge(sp) + (sp ? '<span class="fhb-room">' + esc(hub.r) + '</span>' : '') : '') +
      (pct ? '<div class="fhb-bar" role="img" aria-label="수업 진행 ' + pct + '퍼센트"><b style="width:' + pct + '%"></b></div>' : '') +
      (nextCell ? '<div class="fhb-next">다음은 ▶ ' + np + '교시 ' + esc(nextCell) + '</div>' : '') + '</div></div>';
  }

  function todoPreview(f) {
    var set = sset(hub.r, hub.no), dn = doneList(hub.r, hub.no);
    if (!set.todo.length) return '<div class="fhb-todo"><div class="fhb-lab">오늘 특수학급에서 할 일</div><p class="fhb-none">선생님이 할 일을 정하면 여기에 나와요.</p></div>';
    return '<div class="fhb-todo"><div class="fhb-lab">오늘 특수학급에서 할 일 <small>' + dn.length + '/' + set.todo.length + '</small></div>' +
      set.todo.slice(0, 2).map(function (t, i) { var on = dn.indexOf(i) >= 0; return '<button type="button" class="fhb-item' + (on ? ' fhb-on' : '') + '" data-fhb="td-' + i + '" aria-pressed="' + on + '" aria-label="' + esc(t) + (on ? ', 했어요' : ', 누르면 했어요 표시') + '"><span class="fhb-ck" aria-hidden="true">' + (on ? '✓' : '') + '</span>' + esc(t) + '</button>'; }).join('') +
      (set.todo.length > 2 ? '<button type="button" class="fhb-more" data-fhb="v-todo">모두 보기 (' + set.todo.length + ')</button>' : '') + '</div>';
  }

  function homeHtml(f, fs) {
    var s = f.stu(hub.r, hub.no), lvl = sset(hub.r, hub.no).lvl;
    var all = [
      ['v-day', '📅', '오늘 시간표', '#9CC7F5', 1], ['v-todo', '⭐', '오늘 할 일', '#FFD98A', 1], ['meal', '🍚', '급식', '#FFB3A7', 1],
      ['v-week', '🗓️', '이번 주 시간표', '#9FDCB4', 2], ['dayopen', '🌤️', '하루 열기', '#C9B3F5', 2], ['away', '🚪', awayOn() ? '원반에서 돌아왔어요' : '원반 다녀올게요', '#B8C4D0', 3]
    ];
    var btns = all.filter(function (b) { return lvl >= 3 || (lvl === 2 && b[4] <= 2) || (lvl === 1 && b[4] <= 1); });
    var grid = btns.map(function (b) {
      return '<button type="button" class="fhb-btn" style="--s:' + b[3] + '" data-fhb="' + b[0] + '" aria-label="' + esc(b[2]) + '"><span class="fhb-ic" aria-hidden="true">' + b[1] + '</span><span class="fhb-bt">' + esc(b[2]) + '</span></button>';
    }).join('');
    return header(f, fs) + heroHtml(f, s) + '<div class="fhb-grid fhb-g' + btns.length + '">' + grid + '</div>' + todoPreview(f);
  }

  function dayView(f, fs) {
    var s = f.stu(hub.r, hub.no), cells = (hub.day && hub.day.cells) || [], pn = periodNow(), cp = pn.cur && pn.cur.kind === 'class' ? pn.cur.period : 0, rows = '';
    var n = Math.max(6, cells.length);
    for (var p = 1; p <= n; p++) {
      var sub = cellSub(cells[p - 1]); if (!sub && p > 6) continue;
      rows += '<div class="fhb-row' + (p === cp ? ' fhb-cur' : '') + '"><span class="fhb-pn">' + p + '교시</span>' +
        '<span class="fhb-rc">' + (sub ? cardOf(sub, s ? s.g : 0, 'sm') : '<span class="fhb-plain fhb-emp">수업이 없어요</span>') + '</span>' + (sub ? badge(placeOf(p).sp) : '') + (p === cp ? '<span class="fhb-nowtag">지금</span>' : '') + '</div>';
    }
    return sub2('오늘 시간표', (hub.day && hub.day.off) ? '<p class="fhb-none">오늘은 학교 가는 날이 아니에요.</p>' : (hub.day ? '<div class="fhb-list">' + rows + '</div>' : '<p class="fhb-none">불러오고 있어요…</p>'));
  }

  function weekView(f, fs) {
    var s = f.stu(hub.r, hub.no), w = hub.week, h = '';
    if (!w) h = '<p class="fhb-none">불러오고 있어요…</p>';
    else {
      var maxP = 6; w.cols.forEach(function (c) { if (c.cells.length > maxP) maxP = Math.min(9, c.cells.length); });
      var vis = FS().visit(hub.r, hub.no);
      h = '<div class="fhb-wtw"><table class="fhb-wt"><thead><tr><th></th>' + w.cols.map(function (c) { return '<th class="' + (c.today ? 'fhb-today' : '') + '">' + DAYS[c.d] + '<small>' + c.md + '</small></th>'; }).join('') + '</tr></thead><tbody>';
      for (var p = 1; p <= maxP; p++) {
        h += '<tr><th>' + p + '</th>' + w.cols.map(function (c) {
          var sub = cellSub(c.cells[p - 1]), sp = (vis[c.d] || []).indexOf(p) >= 0;
          return '<td class="' + (sp ? 'fhb-wsp' : '') + '">' + (sub ? cardOf(sub, s ? s.g : 0, 'sm') + (sp ? '<span class="fhb-wtag">● 특수</span>' : '') : '') + '</td>';
        }).join('') + '</tr>';
      }
      h += '</tbody></table></div>';
    }
    var wk = hub.wk || 0;
    return sub2('이번 주 시간표', '<div class="fhb-wk"><button type="button" class="fhb-chip' + (wk === 0 ? ' fhb-on' : '') + '" data-fhb="wk-0">이번 주</button><button type="button" class="fhb-chip' + (wk === 1 ? ' fhb-on' : '') + '" data-fhb="wk-1">다음 주</button></div>' + h);
  }

  function todoView(f) {
    var set = sset(hub.r, hub.no), dn = doneList(hub.r, hub.no), all = set.todo.length && dn.length >= set.todo.length;
    var items = set.todo.map(function (t, i) { var on = dn.indexOf(i) >= 0; return '<button type="button" class="fhb-item fhb-bigitem' + (on ? ' fhb-on' : '') + '" data-fhb="td-' + i + '" aria-pressed="' + on + '"><span class="fhb-ck" aria-hidden="true">' + (on ? '✓' : '') + '</span>' + esc(t) + '</button>'; }).join('');
    return sub2('오늘 특수학급에서 할 일', (items || '<p class="fhb-none">선생님이 할 일을 정하면 여기에 나와요.</p>') + (all ? '<div class="fhb-cheer" role="status">모두 했어요! 정말 잘했어요 👏</div>' : ''));
  }

  function teacherView(f) {
    var set = hub.tdraft || sset(hub.r, hub.no);
    var list = set.todo.map(function (t, i) { return '<div class="fhb-trow"><input class="fhb-tin" data-i="' + i + '" type="text" maxlength="24" value="' + esc(t) + '" aria-label="할 일 ' + (i + 1) + '"><button type="button" class="fhb-del" data-fhb="tdel-' + i + '" aria-label="할 일 ' + (i + 1) + ' 지우기">×</button></div>'; }).join('');
    var pre = PRESETS.map(function (t, i) { return '<button type="button" class="fhb-chip" data-fhb="tpre-' + i + '">' + esc(t) + '</button>'; }).join('');
    var lv = [1, 2, 3].map(function (n) { return '<button type="button" class="fhb-chip' + (set.lvl === n ? ' fhb-on' : '') + '" data-fhb="lvl-' + n + '" aria-pressed="' + (set.lvl === n) + '">' + n + ' ' + LVL[n] + '</button>'; }).join('');
    return sub2('선생님 설정', '<div class="fhb-tcard"><b>수준</b> <small>단추 수가 달라져요(1: 3개 · 2: 5개 · 3: 6개)</small><div class="fhb-wk">' + lv + '</div></div>' +
      '<div class="fhb-tcard"><b>오늘 할 일</b> <small>(최대 8개 · 실명은 쓰지 마세요)</small>' + list +
      '<div class="fhb-trow"><input id="fhbNew" class="fhb-tin" type="text" maxlength="24" placeholder="할 일 쓰기" aria-label="새 할 일"><button type="button" class="fhb-chip fhb-on" data-fhb="tadd">더하기</button></div>' +
      '<div class="fhb-wk">' + pre + '</div></div>' +
      '<div class="fhb-tbtns"><button type="button" class="fhb-chip fhb-on" data-fhb="tsave">저장하고 돌아가기</button><button type="button" class="fhb-chip" data-fhb="tsetup">캐릭터·별칭·원반 설정 열기</button></div>');
  }

  function sub2(title, body) {
    return '<div class="fhb-subhead"><button type="button" class="fhb-back" data-fhb="home" aria-label="처음 화면으로">◀ 처음으로</button><b>' + esc(title) + '</b>' +
      '<button type="button" class="fhb-x" data-fhb="close" aria-label="닫기">✕</button></div><div class="fhb-subbody">' + body + '</div>';
  }

  function others(f, fs) {
    var n = f.count(hub.r), h = '';
    for (var i = 1; i <= n; i++) h += '<button type="button" class="fhb-oth' + (i === hub.no ? ' fhb-on' : '') + '" data-fhb="who-' + i + '" aria-label="' + esc(fs.label(hub.r, i)) + (i === hub.no ? ', 지금 화면' : '로 바꾸기') + '"' + (i === hub.no ? ' aria-current="true"' : '') + '>' + fs.charHtml(hub.r, i) + '</button>';
    return '<div class="fhb-foot"><div class="fhb-others" role="group" aria-label="다른 친구">' + h + '</div>' +
      '<button type="button" class="fhb-lock" data-fhb="lock" aria-label="선생님 설정, 꾹 눌러서 열어요">🔒 선생님 <small>(꾹 누르기)</small></button></div>';
  }

  function render() {
    var f = F(), fs = FS(); if (!root || !hub || !f || !fs) return;
    if (!f.room() || f.room() !== hub.r) { close(); return; }
    var body = hub.view === 'day' ? dayView(f, fs) : hub.view === 'week' ? weekView(f, fs) : hub.view === 'todo' ? todoView(f) : hub.view === 'teacher' ? teacherView(f) : homeHtml(f, fs);
    root.innerHTML = '<div class="fhb-in">' + body + (hub.view === 'home' ? others(f, fs) : '') + '</div>';
    var lock = root.querySelector('[data-fhb="lock"]');
    if (lock) {
      var start = function (e) { clearTimeout(lpTimer); lpTimer = setTimeout(function () { hub.view = 'teacher'; hub.tdraft = null; render(); }, 900); };
      var stop = function () { clearTimeout(lpTimer); };
      ['pointerdown'].forEach(function (ev) { lock.addEventListener(ev, start); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { lock.addEventListener(ev, stop); });
      lock.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hub.view = 'teacher'; hub.tdraft = null; render(); } });
    }
    var ni = root.querySelector('#fhbNew'); if (ni) ni.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); act('tadd'); } });
    var first = root.querySelector('.fhb-back, .fhb-btn'); if (first && hub.focus !== false) try { first.focus({ preventScroll: true }); } catch (e) {}
  }

  function awayOn() {
    var a = rd(F().KEYS.away), d = nowD(), t = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    return !!(hub && a && a[hub.r] && a[hub.r][hub.no] === t);
  }
  function setAway(on) {
    var k = F().KEYS.away, a = rd(k) || {}, rs = a[hub.r] || {}, d = nowD(), t = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    if (on) rs[hub.no] = t; else delete rs[hub.no];
    if (Object.keys(rs).length) a[hub.r] = rs; else delete a[hub.r];
    wr(k, Object.keys(a).length ? a : null);
    try { F().renderStrip(); } catch (e) {}
  }
  function readDraft() {
    var set = hub.tdraft || sset(hub.r, hub.no);
    root.querySelectorAll('.fhb-tin[data-i]').forEach(function (inp) { var i = +inp.getAttribute('data-i'); if (set.todo[i] != null) set.todo[i] = inp.value.trim().slice(0, 24); });
    hub.tdraft = set; return set;
  }

  function act(k) {
    var f = F(), fs = FS(), m; if (!hub || !f) return;
    if (k === 'close') { close(); return; }
    if (k === 'home') { hub.view = 'home'; hub.tdraft = null; render(); return; }
    if (k === 'v-day') { hub.view = 'day'; render(); return; }
    if (k === 'v-todo') { hub.view = 'todo'; render(); return; }
    if (k === 'v-week') { hub.view = 'week'; hub.wk = 0; hub.week = null; render(); load('week'); return; }
    if ((m = /^wk-(\d)$/.exec(k))) { hub.wk = +m[1]; hub.week = null; render(); load('week'); return; }
    if ((m = /^td-(\d+)$/.exec(k))) { toggleDone(hub.r, hub.no, +m[1]); hub.focus = false; render(); hub.focus = true; return; }
    if ((m = /^who-(\d+)$/.exec(k))) { var no = +m[1]; if (no !== hub.no) { fs.select(hub.r, no); try { f.renderStrip(); } catch (e) {} hub = { r: hub.r, no: no, view: 'home', wk: 0, day: null, week: null }; render(); load('day'); } return; }
    if (k === 'away') { setAway(!awayOn()); render(); return; }
    if (k === 'meal') { close(); setTimeout(function () { try { if (G.JMMeal) G.JMMeal.open(); } catch (e) {} }, 60); return; }
    if (k === 'dayopen') { fs.select(hub.r, hub.no); close(); setTimeout(function () { try { if (G.JMDayOpen) G.JMDayOpen.open(); } catch (e) {} }, 60); return; }
    // 선생님 설정
    if (/^(tdel-\d+|tadd|tpre-\d+|lvl-\d|tsave|tsetup)$/.test(k) && hub.view === 'teacher') {
      var set = readDraft();
      if ((m = /^tdel-(\d+)$/.exec(k))) { set.todo.splice(+m[1], 1); render(); return; }
      if (k === 'tadd') { var ni = root.querySelector('#fhbNew'), v = ni ? ni.value.trim() : ''; if (v && set.todo.length < 8) set.todo.push(v.slice(0, 24)); render(); return; }
      if ((m = /^tpre-(\d+)$/.exec(k))) { if (set.todo.length < 8) set.todo.push(PRESETS[+m[1]]); render(); return; }
      if ((m = /^lvl-(\d)$/.exec(k))) { set.lvl = +m[1]; render(); return; }
      if (k === 'tsave' || k === 'tsetup') {
        set.todo = set.todo.filter(Boolean); putSet(hub.r, hub.no, set); hub.tdraft = null;
        if (k === 'tsetup' && G.JMFlagSetup) { var r0 = hub.r, n0 = hub.no; close(); G.JMFlagSetup.open({ tab: 'student', no: n0 }); return; }
        hub.view = 'home'; render(); return;
      }
    }
  }

  function close() {
    clearTimeout(lpTimer);
    if (root) { root.remove(); root = null; }
    if (onKey) { D.removeEventListener('keydown', onKey, true); onKey = null; }
    hub = null;
  }

  function open(r, no) {
    var f = F(), fs = FS(); if (!f || !fs || !r || !f.rooms().length) return false;
    close();
    try { if (B().closeModal && B().modalName && B().modalName()) B().closeModal(); } catch (e) {}
    hub = { r: r, no: no, view: 'home', wk: 0, day: null, week: null, tdraft: null, focus: true };
    root = D.createElement('div'); root.className = 'fhb-wrap'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '학생 학습 화면');
    root.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-fhb]'); if (!b) return; var key = b.getAttribute('data-fhb'); if (key === 'lock') return; chime(); act(key); });
    (D.getElementById('ui') || D.body).appendChild(root);
    onKey = function (e) { if (e.key === 'Escape') { e.stopPropagation(); if (hub && hub.view !== 'home') { hub.view = 'home'; hub.tdraft = null; render(); } else close(); } };
    D.addEventListener('keydown', onKey, true);
    render(); load('day');
    return true;
  }

  G.JMFlagHub = { open: open, close: close };
})(window);
