/*
 * bell-set.js — 「시정표 설정」 창: 학교 기본 시정표를 선생님이 눈으로 확인하고, 고르고, 고쳐서 저장해요 (docs/bell-set.md)
 * ------------------------------------------------------------------------------------------------------------
 * 불러오는 곳: js/school.js 가 정문이 아닌 초등학교(level 'els')의 상황판에서만 css/bell-set.css 와 함께 불러와요(정문은 받지 않아요).
 * 처음 값: 학교 프로필의 bell(+허브 학교 설정). 프로필 bell.suggest 가 있으면 그 시정표를 「우리 교실」로 먼저 골라 둬요. 저장하기 전에는 교실 화면이 바뀌지 않아요.
 * 저장(이 기기에만): jm-weather.bell.set — 모양·검사·반영은 js/school.js(cleanBellSet · applyBellSet · saveBell). 학생·교사 정보는 없어요. 인터넷 요청 없음.
 * 여는 곳: 설정 메뉴 「시정표 설정」 · 특수학급 설정 창 위쪽 「시정표」 단추(js/flag-setup.js) · 「오늘 우리 교실」 안내(js/flag-today.js)
 * API: window.JMBellSet { open(), close(), status() → 'none'(확인 전)·'ok'·'stale'(학교 기본값이 바뀜)·''(쓸 수 없음), summary(), maxPeriod() }
 *      저장하면 window 에 'jm-bell-set' 이벤트를 보내요. 순수 함수는 .core (시험: node weather/test/school/bell-set.test.mjs)
 */
(function (root) {
  'use strict';
  var DAYS = ['월', '화', '수', '목', '금'], NMIN = 1, NMAX = 8, GMAX = 4;

  /* ───────── 순수 함수 ───────── */
  function mins(h) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(h || '')); return m ? +m[1] * 60 + +m[2] : null; }
  function hhmm(m) { m = Math.max(0, Math.min(1439, m)); var h = Math.floor(m / 60), x = m % 60; return (h < 10 ? '0' : '') + h + ':' + (x < 10 ? '0' : '') + x; }
  function short(h) { return String(h || '').replace(/^0/, ''); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function isClass(r) { return !r.kind || r.kind === 'class'; }
  function classes(rows) { return rows.filter(isClass); }
  function lunchOf(rows) { return rows.filter(function (r) { return r.kind === 'lunch'; })[0] || null; }

  var Core = {
    mins: mins, hhmm: hhmm, NMAX: NMAX,
    /** [1,2,3] → 「1~3학년」, 없으면 「특수학급 전용」 */
    gradeName: function (gs) {
      gs = (gs || []).slice().sort();
      if (!gs.length) return '특수학급 전용';
      if (gs.length === 6) return '전 학년';
      var run = gs[gs.length - 1] - gs[0] === gs.length - 1;
      return (gs.length > 1 && run ? gs[0] + '~' + gs[gs.length - 1] : gs.join('·')) + '학년';
    },
    /** 학교 기본값 표시(기본값이 나중에 바뀌었는지 보려고) */
    sig: function (bell) {
      var s = JSON.stringify([bell && bell.tables, bell && bell.gradeGroup, bell && bell.dayLast]), h = 5381;
      for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
      return h.toString(36);
    },
    /** 학교 기본 시정표(bell) → 창에서 고칠 초안 { room, groups } */
    fromBase: function (bell) {
      bell = bell || {};
      var T = bell.tables || {}, names = Object.keys(T), CT = bell.courseTable || {}, GG = bell.gradeGroup, groups = [];
      function first(t) { return T[t] ? t : names[0]; }
      function add(id, grades) {
        var n = 0, rows = (T[id] || []).filter(function (r) { return r.kind !== 'leave' && mins(r.from) != null && mins(r.to) != null; })
          .sort(function (a, b) { return mins(a.from) - mins(b.from); })
          .map(function (r) { var o = { from: hhmm(mins(r.from)), to: hhmm(mins(r.to)), label: r.label }; if (r.kind && r.kind !== 'class') o.kind = r.kind; else o.label = ++n + '교시'; return o; });
        if (!n) return;
        var last = {}, DL = (bell.dayLast || {})[id] || {};
        for (var d = 1; d <= 5; d++) last[d] = Math.min(n, +DL[d] || n);
        groups.push({ id: id, grades: grades, rows: rows, last: last });
      }
      if (GG && Object.keys(GG).some(function (g) { return T[GG[g]]; })) {
        names.forEach(function (t) { add(t, [1, 2, 3, 4, 5, 6].filter(function (g) { return GG[g] === t; })); });
      } else if (names.length) add(first(CT['초등'] || CT['전체']), [1, 2, 3, 4, 5, 6]);
      if (!groups.length) groups.push(Core.group('all', [1, 2, 3, 4, 5, 6], Core.build({ n: 6, lunchAfter: 4, arrive: 530, start: 540, len: 40, gap: 10, lunch: 50 })));
      var want = [bell.suggest, CT['초등'], groups[0].id].filter(function (t) { return groups.some(function (g) { return g.id === t; }); })[0];
      return { room: want, groups: groups };
    },
    group: function (id, grades, rows) { var n = classes(rows).length; return { id: id, grades: grades, rows: rows, last: { 1: n, 2: n, 3: n, 4: n, 5: n } }; },
    /** 빠르게 맞추기 값(분) → 표. 점심 앞뒤에는 쉬는 시간을 따로 두지 않아요(초등 시정표 관례) */
    build: function (q) {
      var rows = [], t = q.start;
      if (q.arrive != null && q.arrive < q.start) rows.push({ from: hhmm(q.arrive), to: hhmm(q.start), label: '등교', kind: 'arrive' });
      for (var i = 1; i <= q.n; i++) {
        rows.push({ from: hhmm(t), to: hhmm(t + q.len), label: i + '교시' }); t += q.len;
        if (i === q.lunchAfter) { rows.push({ from: hhmm(t), to: hhmm(t + q.lunch), label: '점심시간', kind: 'lunch' }); t += q.lunch; } else t += q.gap;
      }
      return rows;
    },
    /** 표 → 빠르게 맞추기 값 */
    quick: function (rows) {
      var c = classes(rows), L = lunchOf(rows), a = rows.filter(function (r) { return r.kind === 'arrive'; })[0], gap = 10, i;
      for (i = 0; i + 1 < rows.length; i++) if (isClass(rows[i]) && isClass(rows[i + 1])) { gap = mins(rows[i + 1].from) - mins(rows[i].to); break; }
      return { n: c.length, start: mins(c[0].from), len: mins(c[0].to) - mins(c[0].from), gap: gap, lunch: L ? mins(L.to) - mins(L.from) : 50,
        lunchAfter: L ? c.filter(function (r) { return mins(r.from) < mins(L.from); }).length : 0, arrive: a ? mins(a.from) : null };
    },
    /** i번째 줄의 from/to 를 값으로. push 면 바뀐 만큼 뒤 시간도 같이 밀어요 */
    setTime: function (rows, i, f, val, push) {
      var out = clone(rows), d = mins(val) - mins(rows[i][f]);
      if (mins(val) == null || !d) return out;
      out[i][f] = hhmm(mins(val));
      if (push) out.forEach(function (r, k) { if (k > i) { r.from = hhmm(mins(r.from) + d); r.to = hhmm(mins(r.to) + d); } else if (k === i && f === 'from') r.to = hhmm(mins(r.to) + d); });
      return out;
    },
    /** 빠르게 맞추기 한 칸 바꾸기: 손으로 고친 다른 시간은 되도록 그대로 둬요 */
    setQuick: function (g, k, v) {
      var o = clone(g), rows = o.rows, q = Core.quick(rows), n0 = q.n, i, li, last;
      if (k === 'start') { i = rows.indexOf(classes(rows)[0]); var ar = i > 0 && rows[i - 1].kind === 'arrive' ? i - 1 : -1; o.rows = Core.setTime(rows, i, 'from', hhmm(v), true); if (ar >= 0) o.rows[ar].to = hhmm(v); }
      else if (k === 'lunch' && q.lunchAfter) { li = rows.indexOf(lunchOf(rows)); o.rows = Core.setTime(rows, li, 'to', hhmm(mins(rows[li].from) + v), true); }
      else if (k === 'n') {
        if (v < n0) { var c = 0; o.rows = rows.filter(function (r) { if (isClass(r)) return ++c <= v; return r.kind !== 'lunch' || q.lunchAfter <= v; }); }
        for (i = n0 + 1; i <= v; i++) { last = o.rows[o.rows.length - 1]; var t = mins(last.to) + (isClass(last) ? q.gap : 0); o.rows.push({ from: hhmm(t), to: hhmm(t + q.len), label: i + '교시' }); }
        for (i = 1; i <= 5; i++) o.last[i] = o.last[i] === n0 ? v : Math.min(v, o.last[i]);
      } else { q[k] = v; o.rows = Core.build(q); }
      return o;
    },
    /** 저장 전 확인: 고칠 것이 있으면 [{ g, i, text }] */
    check: function (draft) {
      var out = [];
      draft.groups.forEach(function (g) {
        var prev = null, nm = Core.gradeName(g.grades);
        g.rows.forEach(function (r, i) {
          var a = mins(r.from), b = mins(r.to);
          if (a == null || b == null) out.push({ g: g.id, i: i, text: nm + ' 「' + r.label + '」 시각이 비어 있어요' });
          else if (b <= a) out.push({ g: g.id, i: i, text: nm + ' 「' + r.label + '」 끝 시각이 시작보다 늦어야 해요' });
          else if (prev != null && a < prev) out.push({ g: g.id, i: i, text: nm + ' 「' + r.label + '」이 앞 시간과 겹쳐요' });
          if (b != null) prev = Math.max(prev || 0, b);
        });
      });
      return out;
    },
    /** 학년 하나를 그 시정표로 옮기기(학년은 한 시정표에만) — 이미 있으면 빼지 않아요 */
    moveGrade: function (draft, id, gr) { draft.groups.forEach(function (g) { g.grades = g.grades.filter(function (x) { return x !== gr; }); if (g.id === id) { g.grades.push(gr); g.grades.sort(); } }); return draft; },
    /** 시정표 지우기: 그 학년들은 남은 첫 시정표로 */
    removeGroup: function (draft, id) {
      if (draft.groups.length < 2) return draft;
      var gone = draft.groups.filter(function (g) { return g.id === id; })[0];
      draft.groups = draft.groups.filter(function (g) { return g.id !== id; });
      draft.groups[0].grades = draft.groups[0].grades.concat(gone.grades).sort();
      if (draft.room === id) draft.room = draft.groups[0].id;
      return draft;
    }
  };
  if (typeof module === 'object' && module.exports) { module.exports = Core; return; }

  var G = root, D = G.document, S = G.JMSchool;
  if (!S || S.isDefault || !S.bellInfo) return;

  /* ───────── 상태 ───────── */
  function chime() { try { if (G.JMBoard && G.JMBoard.chime) G.JMBoard.chime(); } catch (e) {} }
  var esc = G.JMUtil.esc; // 공용 함수(js/util.js)
  function status() { var x = S.bellInfo(); return !x ? '' : (!x.set ? 'none' : (x.set.base === Core.sig(x.base) ? 'ok' : 'stale')); }
  function liveRows() { try { return G.Bell ? (G.WEATHER_CONFIG.bell.tables[G.WEATHER_CONFIG.bell.courseTable['초등']] || []) : []; } catch (e) { return []; } }
  function lunchText(rows) { var L = lunchOf(rows); return L ? '점심 ' + short(L.from) + '~' + short(L.to) : '점심 없음'; }
  /** 지금 교실 화면이 쓰는 시정표 한 줄 */
  function summary() {
    var x = S.bellInfo(); if (!x) return '';
    if (x.set) { var g = x.set.groups.filter(function (y) { return y.id === x.set.room; })[0]; return Core.gradeName(g.grades) + ' · ' + lunchText(g.rows); }
    return lunchText(liveRows());
  }
  function maxPeriod() { return classes(liveRows()).filter(function (r) { return r.kind !== 'leave'; }).length || 6; }
  function savedText(t) { var d = new Date(t); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일에 확인했어요'; }

  var wrap = null, st = null; // st = { draft, sel, push, dirty, ask, base, own, saved }
  function cur() { return st.draft.groups.filter(function (g) { return g.id === st.sel; })[0]; }

  /* ───────── 그리기 ───────── */
  var X_SVG = '<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="#1C3554" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
  function btn(k, txt, cls, aria, attr) { return '<button type="button" class="bst-b ' + (cls || '') + '" data-bst="' + k + '"' + (aria ? ' aria-label="' + esc(aria) + '"' : '') + (attr || '') + '>' + txt + '</button>'; }
  function stepper(k, name, val, unit, lo, hi) {
    return '<div class="bst-q"><span>' + name + '</span><div class="bst-step">' + btn('q-' + k + '-dn', '−', '', name + ' 줄이기', lo ? ' disabled' : '') + '<b>' + val + '<small>' + unit + '</small></b>' + btn('q-' + k + '-up', '+', '', name + ' 늘리기', hi ? ' disabled' : '') + '</div></div>';
  }
  function renderGroups() {
    return st.draft.groups.map(function (g) {
      var on = g.id === st.sel, my = g.id === st.draft.room, nm = Core.gradeName(g.grades), q = Core.quick(g.rows);
      return '<div class="bst-g' + (on ? ' bst-on' : '') + (my ? ' bst-my' : '') + '">' +
        '<button type="button" class="bst-gsel" data-bst="sel-' + g.id + '" aria-pressed="' + on + '" aria-label="' + esc(nm) + ' 시정표 보고 고치기"><b>' + esc(nm) + '</b><span>' + (q.lunchAfter ? q.lunchAfter + '교시 뒤 ' : '') + lunchText(g.rows) + '</span></button>' +
        btn('room-' + g.id, my ? '✓ 우리 교실' : '우리 교실로 쓰기', 'bst-use', nm + (my ? ', 우리 교실이 쓰는 시정표' : ' 시정표를 우리 교실에 쓰기'), ' aria-pressed="' + my + '"') + '</div>';
    }).join('') + (st.draft.groups.length < GMAX ? btn('add', '+ 시정표 더하기', 'bst-add', '지금 보는 시정표를 복사해서 하나 더 만들기') : '');
  }
  function renderQuick(g) {
    var q = Core.quick(g.rows), la = '';
    for (var i = 0; i <= q.n; i++) if (!i || i >= 2) la += '<option value="' + i + '"' + (i === q.lunchAfter ? ' selected' : '') + '>' + (i ? i + '교시 뒤' : '점심 없음') + '</option>';
    return stepper('n', '교시 수', q.n, '교시', q.n <= NMIN, q.n >= NMAX) +
      '<label class="bst-q"><span>점심 자리</span><select data-bstq="lunchAfter">' + la + '</select></label>' +
      stepper('start', '1교시 시작', short(hhmm(q.start)), '') +
      stepper('len', '수업', q.len, '분', q.len <= 20, q.len >= 90) + stepper('gap', '쉬는 시간', q.gap, '분', q.gap <= 0, q.gap >= 40) +
      (q.lunchAfter ? stepper('lunch', '점심시간', q.lunch, '분', q.lunch <= 20, q.lunch >= 90) : '');
  }
  function renderGrades(g) {
    var h = ''; for (var i = 1; i <= 6; i++) { var on = g.grades.indexOf(i) >= 0; h += btn('gr-' + i, i + '학년', 'bst-pill' + (on ? ' bst-on' : ''), i + '학년' + (on ? ', 이 시정표를 써요' : ', 이 시정표로 옮기기'), ' aria-pressed="' + on + '"'); }
    return h;
  }
  function renderLast(g) {
    var n = classes(g.rows).length;
    return DAYS.map(function (d, i) {
      var o = ''; for (var p = 1; p <= n; p++) o += '<option value="' + p + '"' + (g.last[i + 1] === p ? ' selected' : '') + '>' + p + '교시</option>';
      return '<label class="bst-day"><span>' + d + '</span><select data-bstlast="' + (i + 1) + '" aria-label="' + d + '요일 마지막 교시">' + o + '</select></label>';
    }).join('');
  }
  function gapRow(a, b) { var m = b - a; return m > 0 ? '<tr class="bst-gap"><th scope="row">쉬는 시간</th><td>' + short(hhmm(a)) + '</td><td>' + short(hhmm(b)) + '</td><td>' + m + '분</td></tr>' : ''; }
  // 시각은 「시 : 분」 고르기 두 칸(전자칠판에서 자판 없이, 학교 시정표처럼 13:00 모양으로)
  function pick(i, f, u, val, aria) {
    var h = '', list = [], x; for (x = u === 'h' ? 7 : 0; x <= (u === 'h' ? 18 : 55); x += u === 'h' ? 1 : 5) list.push(x);
    if (list.indexOf(val) < 0) { list.push(val); list.sort(function (a, b) { return a - b; }); }
    list.forEach(function (y) { h += '<option value="' + y + '"' + (y === val ? ' selected' : '') + '>' + (u === 'm' && y < 10 ? '0' : '') + y + '</option>'; });
    return '<select data-bsti="' + i + '" data-bstf="' + f + '" data-bstu="' + u + '" aria-label="' + esc(aria) + '">' + h + '</select>';
  }
  function renderTable(g, errs) {
    var h = '<table class="bst-t"><thead><tr><th scope="col">구분</th><th scope="col">시작</th><th scope="col">끝</th><th scope="col">시간</th></tr></thead><tbody>', prev = null;
    g.rows.forEach(function (r, i) {
      var a = mins(r.from), b = mins(r.to), bad = errs.some(function (e) { return e.g === g.id && e.i === i; }), nm = r.kind === 'arrive' ? '학생 등교' : r.label;
      if (prev != null) h += gapRow(prev, a);
      function inp(f, t) { var m = mins(r[f]); return '<span class="bst-hm">' + pick(i, f, 'h', Math.floor(m / 60), nm + ' ' + t + ' 시') + '<b>:</b>' + pick(i, f, 'm', m % 60, nm + ' ' + t + ' 분') + '</span>'; }
      h += '<tr class="' + (r.kind === 'lunch' ? 'bst-lunch' : (r.kind === 'arrive' ? 'bst-arr' : 'bst-cls')) + (bad ? ' bst-bad' : '') + '"><th scope="row">' + esc(nm) + '</th><td>' + inp('from', '시작') + '</td><td>' + inp('to', '끝') + '</td><td>' + (b - a) + '분</td></tr>';
      prev = b;
    });
    return h + '</tbody></table>';
  }
  function render() {
    if (!wrap || !st) return;
    var g = cur(), errs = Core.check(st.draft), mine = st.draft.groups.filter(function (x) { return x.id === st.draft.room; })[0], sc = wrap.querySelector('.bst-tw'), top = sc ? sc.scrollTop : 0;
    // 다시 그린 뒤에도 방금 누른 칸에 그대로 있게
    var ae = D.activeElement, act = ae && wrap.contains(ae) ? ['data-bst', 'data-bstq', 'data-bstlast', 'data-bstpush', 'data-bsti', 'data-bstf', 'data-bstu'].filter(function (n) { return ae.hasAttribute(n); }).map(function (n) { return '[' + n + '="' + ae.getAttribute(n) + '"]'; }).join('') : '';
    var stat = st.dirty ? '● 고치는 중(아직 저장 안 함)' : (st.stat === 'ok' ? '✓ ' + savedText(st.saved) : (st.stat === 'stale' ? '● 학교 기본 시정표가 바뀌었어요. 다시 확인해 주세요' : '● 아직 확인 전이에요'));
    var intro = st.stat === 'none' ? (st.own ? '학교 시정표를 미리 채워 두었어요. ' : '초등학교에서 많이 쓰는 시정표를 넣어 두었어요. ') + '맞는지 보고, 다르면 고친 뒤 아래 단추로 저장해요.' : '고친 뒤 아래 단추로 저장하면 교실 화면이 바로 따라와요.';
    wrap.innerHTML =
      '<div class="bst-top"><div class="bst-title"><b>시정표 설정</b><span>' + esc(S.profile.name) + '</span></div><span class="bst-stat' + (!st.dirty && st.stat === 'ok' ? ' bst-ok' : '') + '" role="status">' + stat + '</span>' +
        '<button type="button" class="bst-x" data-bst="close" aria-label="닫기">' + X_SVG + '</button></div>' +
      '<p class="bst-intro">' + intro + '</p>' +
      '<div class="bst-body"><div class="bst-left">' +
        '<section class="bst-card"><h3><i>1</i>우리 교실은 어느 시정표인가요?</h3><div class="bst-gs">' + renderGroups() + '</div></section>' +
        '<section class="bst-card"><h3><i>2</i>「' + esc(Core.gradeName(g.grades)) + '」 빠르게 맞추기</h3><div class="bst-qs">' + renderQuick(g) + '</div></section>' +
        '<section class="bst-card"><h3><i>3</i>이 시정표를 쓰는 학년</h3><div class="bst-grs">' + renderGrades(g) + '</div>' +
          '<h3 class="bst-h2"><i>4</i>요일마다 마지막 교시</h3><div class="bst-days">' + renderLast(g) + '</div></section>' +
      '</div><section class="bst-card bst-right"><div class="bst-th"><h3>' + esc(Core.gradeName(g.grades)) + ' 시정표</h3>' +
        '<label class="bst-push"><input type="checkbox" data-bstpush' + (st.push ? ' checked' : '') + '>시각을 고치면 뒤 시간도 같이 밀기</label>' +
        (st.draft.groups.length > 1 ? btn('del', '이 시정표 지우기', 'bst-quiet') : '') + '</div>' +
        '<div class="bst-tw">' + renderTable(g, errs) + '</div><p class="bst-msg' + (errs.length ? ' bst-err' : '') + '" role="status">' + (errs.length ? esc(errs[0].text) : '우리 교실은 <b>' + esc(Core.gradeName(mine.grades)) + '</b> 시정표(' + lunchText(mine.rows) + ')로 움직여요') + '</p></section></div>' +
      '<div class="bst-foot">' + btn('base', '학교 기본값 다시 불러오기', 'bst-quiet') +
        btn('save', '확인했어요 · 저장하기', 'bst-main', '', errs.length ? ' disabled' : '') + '</div>' +
      (st.ask ? '<div class="bst-ov" role="alertdialog" aria-modal="true" aria-label="저장하지 않고 닫을까요?"><div class="bst-box"><b>고친 것을 저장하지 않았어요</b><p>그냥 닫으면 교실 화면은 지금 그대로예요.</p><div>' + btn('stay', '계속 고치기', 'bst-main') + btn('leave', '저장하지 않고 닫기', 'bst-quiet') + '</div></div></div>' : '');
    sc = wrap.querySelector('.bst-tw'); if (sc) sc.scrollTop = top;
    var f = st.ask ? wrap.querySelector('[data-bst="stay"]') : (act && wrap.querySelector(act));
    if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
  }

  /* ───────── 동작 ───────── */
  var STEP = { n: 1, start: 5, len: 5, gap: 5, lunch: 5 };
  function replace(g) { st.draft.groups = st.draft.groups.map(function (x) { return x.id === g.id ? g : x; }); st.dirty = true; }
  function act(k) {
    var m;
    if (k === 'close') { if (st.dirty) { st.ask = true; render(); } else close(); return; }
    if (k === 'stay') { st.ask = false; render(); return; }
    if (k === 'leave') { close(); return; }
    if (k === 'save') {
      if (Core.check(st.draft).length) return;
      var ok = S.saveBell({ v: 1, at: Date.now(), base: Core.sig(st.base), room: st.draft.room, groups: st.draft.groups });
      if (!ok) { var p = wrap.querySelector('.bst-msg'); if (p) { p.className = 'bst-msg bst-err'; p.textContent = '저장하지 못했어요. 이 기기의 저장 공간을 확인해 주세요.'; } return; }
      paintMenu(); close();
      try { G.dispatchEvent(new CustomEvent('jm-bell-set')); } catch (e) {}
      return;
    }
    if (k === 'base') { st.draft = Core.fromBase(st.base); st.sel = st.draft.room; st.dirty = true; render(); return; }
    if (k === 'add') {
      var id, i = 1; do { id = 'my' + i++; } while (st.draft.groups.some(function (g) { return g.id === id; }));
      var c = clone(cur()); c.id = id; c.grades = []; st.draft.groups.push(c); st.sel = id; st.dirty = true; render(); return;
    }
    if (k === 'del') { Core.removeGroup(st.draft, st.sel); st.sel = st.draft.room; st.dirty = true; render(); return; }
    if ((m = /^sel-(\w+)$/.exec(k))) { st.sel = m[1]; render(); return; }
    if ((m = /^room-(\w+)$/.exec(k))) { if (st.draft.room !== m[1]) st.dirty = true; st.draft.room = st.sel = m[1]; render(); return; }
    if ((m = /^gr-(\d)$/.exec(k))) { if (cur().grades.indexOf(+m[1]) < 0) { Core.moveGrade(st.draft, st.sel, +m[1]); st.dirty = true; render(); } return; }
    if ((m = /^q-(\w+)-(up|dn)$/.exec(k))) { var g0 = cur(); replace(Core.setQuick(g0, m[1], Core.quick(g0.rows)[m[1]] + (m[2] === 'up' ? 1 : -1) * STEP[m[1]])); render(); }
  }
  function onKey(e) { if (e.key === 'Escape' && wrap) { e.stopImmediatePropagation(); if (st.ask) act('stay'); else act('close'); } }

  function close() { if (wrap) { wrap.remove(); wrap = null; } st = null; G.removeEventListener('keydown', onKey, true); }
  function open() {
    var x = S.bellInfo(); if (!x) return false;
    close();
    var d = x.set ? { room: x.set.room, groups: clone(x.set.groups) } : Core.fromBase(x.base);
    st = { draft: d, sel: d.room, push: true, dirty: false, ask: false, base: x.base, own: x.own, stat: status(), saved: x.set ? x.set.at : 0 };
    wrap = D.createElement('div'); wrap.className = 'bst-wrap'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', '시정표 설정');
    wrap.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-bst]'); if (!b || b.disabled) return; chime(); act(b.getAttribute('data-bst')); });
    wrap.addEventListener('change', function (e) {
      var t = e.target, v = +t.value, g;
      if (t.hasAttribute('data-bsti')) { // 시·분 고르기
        g = cur(); var i = +t.getAttribute('data-bsti'), f = t.getAttribute('data-bstf'), old = mins(g.rows[i][f]);
        g.rows = Core.setTime(g.rows, i, f, hhmm(t.getAttribute('data-bstu') === 'h' ? v * 60 + old % 60 : Math.floor(old / 60) * 60 + v), st.push); st.dirty = true; render(); return;
      }
      if (t.hasAttribute('data-bstpush')) { st.push = t.checked; return; }
      if (t.hasAttribute('data-bstq')) { replace(Core.setQuick(cur(), t.getAttribute('data-bstq'), v)); render(); return; }
      if (t.hasAttribute('data-bstlast')) { g = cur(); g.last[t.getAttribute('data-bstlast')] = v; st.dirty = true; render(); }
    });
    (D.getElementById('ui') || D.body).appendChild(wrap);
    G.addEventListener('keydown', onKey, true);
    render();
    var f = wrap.querySelector('.bst-x'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
    return true;
  }

  /* ───────── 설정 메뉴 한 줄 ───────── */
  function paintMenu() {
    var row = D.getElementById('bstRow'), s = status();
    D.documentElement.classList.toggle('jm-bell-set', s === 'ok' || s === 'stale'); // 저장한 뒤에는 옛 「학년군」 고르기를 숨겨요(시정표 창에서 골라요)
    if (row) row.querySelector('small').textContent = s === 'ok' ? '(' + summary() + ')' : (s === 'stale' ? '(다시 확인해 주세요)' : '(아직 확인 전)');
  }
  function menu() {
    var at = D.querySelector('#sndMenu .nv-course'); if (!at || D.getElementById('bstRow')) return;
    var b = D.createElement('button'); b.type = 'button'; b.id = 'bstRow'; b.className = 'snd-row'; b.setAttribute('aria-haspopup', 'dialog');
    b.innerHTML = '<span>🔔 시정표 설정 <small></small></span><i aria-hidden="true">›</i>';
    b.addEventListener('click', function () {
      var go = function () { var x = D.getElementById('sndClose'); if (x) x.click(); open(); };
      if (G.JMAdminGate) G.JMAdminGate.ask(go); else go();
    });
    at.parentNode.insertBefore(b, at.nextSibling); paintMenu();
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', menu); else menu();
  G.addEventListener('jm-school-change', function () { paintMenu(); });

  // 아래 가운데 공용 「닫기」(js/modal-safe.js)도 이 창의 ✕ 와 같은 동작(고친 것이 있으면 먼저 물어봐요)
  function reg() { if (G.JMWin) G.JMWin.register({ name: '시정표 설정', root: '.bst-wrap', back: false, close: '.bst-x' }); }
  if (G.JMWin || D.readyState === 'complete') reg(); else D.addEventListener('DOMContentLoaded', reg);

  G.JMBellSet = { open: open, close: close, status: status, summary: summary, maxPeriod: maxPeriod, core: Core };
})(typeof window !== 'undefined' ? window : this);
