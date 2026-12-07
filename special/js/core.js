/* 특수학급 시간표 — 순수 로직(브라우저·node 공용). 화면 코드는 app.js.
   학생·학급 데이터 모델, 요일×교시 선택(패턴), 종합표 계산, 정원 검사, 지금·다음, 내보내기/가져오기.
   학생은 캐릭터 번호와 별칭만 가져요(사진 기능은 없어요).
   시험: node special/test/core.test.js */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JMSpecialCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var GEN = 'g';                       // 「일반학급」 (기본값. 저장하지 않아요)
  var DAYS = [1, 2, 3, 4, 5];          // 1=월 … 5=금
  var DAY_NAMES = ['월', '화', '수', '목', '금'];
  var MAX_CARDS = 6;                   // 특수학급 한 칸 묶음(카드)당 학생 수
  var MAX_PERIODS = 7;
  var DEFAULT_CAP = 6;                 // 한 학급이 한 교시에 받을 수 있는 인원(법 제27조: 초등 6명)
  var ALIAS_MAX = 8;
  var KIND = 'jm-special-settings';
  var CHARS = 10;                      // 캐릭터 가짓수(학교마다 10종 중 순서만 달라요)

  function isInt(n, a, b) { return typeof n === 'number' && isFinite(n) && Math.floor(n) === n && n >= a && n <= b; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ───────── 저장 칸 이름 ───────── */
  function storageKey(schoolId, name) { return 'jm.sp.' + String(schoolId || 'jeongmun') + '.' + name; }

  /* ───────── 글자 정리 ───────── */
  function cleanAlias(s) {
    s = String(s == null ? '' : s).replace(/[\u0000-\u001f<>"`]/g, '').replace(/\s+/g, ' ').trim();
    if (/^data:/i.test(s) || /^https?:/i.test(s)) return '';     // 그림·주소 글자는 별칭이 될 수 없어요
    return Array.from(s).slice(0, ALIAS_MAX).join('').trim();
  }
  function cleanClassName(s, fb) {
    s = String(s == null ? '' : s).replace(/[\u0000-\u001f<>"`]/g, '').replace(/\s+/g, ' ').trim();
    if (/^data:/i.test(s) || /^https?:/i.test(s)) s = '';
    s = Array.from(s).slice(0, 10).join('').trim();
    return s || fb || '';
  }

  /* ───────── 처음 상태 ───────── */
  function defaultState() {
    return {
      v: 1, periods: 6, seq: 0,
      classes: [{ id: 'sp1', name: '특수학급 1', cap: DEFAULT_CAP }, { id: 'sp2', name: '특수학급 2', cap: DEFAULT_CAP }],
      students: []
    };
  }
  function classById(st, id) { for (var i = 0; i < st.classes.length; i++) if (st.classes[i].id === id) return st.classes[i]; return null; }
  function studentById(st, id) { for (var i = 0; i < st.students.length; i++) if (st.students[i].id === id) return st.students[i]; return null; }
  function studentsOf(st, classId) { return st.students.filter(function (s) { return s.sc === classId; }); }
  function classIndex(st, id) { for (var i = 0; i < st.classes.length; i++) if (st.classes[i].id === id) return i; return -1; }

  /* ───────── 학급 ───────── */
  function renameClass(st, id, name) {
    var c = classById(st, id); if (!c) return false;
    c.name = cleanClassName(name, '특수학급 ' + (classIndex(st, id) + 1)); return true;
  }
  function setCap(st, id, cap) {
    var c = classById(st, id); if (!c || !isInt(+cap, 1, 12)) return false; c.cap = +cap; return true;
  }
  function setPeriods(st, n) { n = +n; if (n !== 6 && n !== 7) return false; st.periods = n; return true; }

  /* ───────── 학생 ───────── */
  function newId(st) {
    do { st.seq = (st.seq || 0) + 1; } while (studentById(st, 's' + st.seq));
    return 's' + st.seq;
  }
  /** 학생 추가. → { ok, student } | { ok:false, reason:'noclass'|'full' } */
  function addStudent(st, classId, alias) {
    if (!classById(st, classId)) return { ok: false, reason: 'noclass' };
    if (studentsOf(st, classId).length >= MAX_CARDS) return { ok: false, reason: 'full' };
    var a = cleanAlias(alias); // 비어 있으면 화면에서 원적학급 이름·「친구N」으로 보여요(displayName)
    var s = { id: newId(st), alias: a, sc: classId, ch: (st.students.length) % CHARS, home: null, pat: {} };
    st.students.push(s);
    return { ok: true, student: s };
  }
  function removeStudent(st, id) {
    var n = st.students.length;
    st.students = st.students.filter(function (s) { return s.id !== id; });
    return st.students.length < n;
  }
  function setAlias(st, id, alias) {
    var s = studentById(st, id); if (!s) return false;
    s.alias = cleanAlias(alias); return true; // 비워도 돼요(화면에는 displayName)
  }
  function setChar(st, id, ch) { var s = studentById(st, id); if (!s || !isInt(+ch, 0, CHARS - 1)) return false; s.ch = +ch; return true; }
  /** 원적학급(몇 학년 몇 반). null 이면 지움. */
  function setHome(st, id, grade, classNo) {
    var s = studentById(st, id); if (!s) return false;
    if (grade == null) { s.home = null; return true; }
    if (!isInt(+grade, 1, 6) || !isInt(+classNo, 1, 30)) return false;
    s.home = { grade: +grade, classNo: +classNo }; return true;
  }
  /** 화면·인쇄에 보일 이름: 별칭 > 원적학급(3학년 2반) > 「친구N」(학생 번호 s3 → 친구3) */
  function displayName(st, s) {
    if (!s) return '';
    if (s.alias) return s.alias;
    if (s.home) return s.home.grade + '학년 ' + s.home.classNo + '반';
    return '친구' + (+String(s.id).slice(1) || 1);
  }
  /** 실명처럼 보이는지 대략 알아봐요(한글 2~4글자 성+이름 꼴). 막지는 않고 안내만 하는 데 써요. */
  var SURN = '김이박최정강조윤장임한오서신권황안송류전홍고문양손배백허유남심노하곽성차주우구민나진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용';
  function looksLikeRealName(t) {
    t = String(t == null ? '' : t).trim();
    if (!/^[가-힣]{2,4}$/.test(t)) return false;
    if (/^친구/.test(t) || /[번반]$/.test(t)) return false;
    return SURN.indexOf(t.charAt(0)) >= 0;
  }
  function homeLabel(s) { return s && s.home ? s.home.grade + '학년 ' + s.home.classNo + '반' : ''; }

  /* ───────── 요일×교시 선택(패턴) ───────── */
  function pkey(day, period) { return day + '-' + period; }
  function validCell(st, day, period) { return isInt(+day, 1, 5) && isInt(+period, 1, MAX_PERIODS); }
  /** 그 칸의 위치: 'g'(일반학급) 또는 특수학급 id. 없는 학급이면 일반학급으로 봐요. */
  function cellOf(st, sid, day, period) {
    var s = studentById(st, sid); if (!s) return GEN;
    var v = s.pat[pkey(day, period)];
    return v && classById(st, v) ? v : GEN;
  }
  /** 한 칸 바꾸기. where = 'g' | 특수학급 id. 한 칸에는 하나만 있을 수 있어요(덮어씀). */
  function setCell(st, sid, day, period, where) {
    var s = studentById(st, sid); if (!s || !validCell(st, day, period)) return false;
    if (where !== GEN && !classById(st, where)) return false;
    var k = pkey(+day, +period);
    if (where === GEN) delete s.pat[k]; else s.pat[k] = where;
    return true;
  }
  function setRow(st, sid, period, where) { var n = 0; DAYS.forEach(function (d) { if (setCell(st, sid, d, period, where)) n++; }); return n; }
  function setCol(st, sid, day, where) { var n = 0; for (var p = 1; p <= st.periods; p++) if (setCell(st, sid, day, p, where)) n++; return n; }
  function clearPattern(st, sid) { var s = studentById(st, sid); if (!s) return false; s.pat = {}; return true; }
  /** 한 칸을 같은 선택이면 일반으로, 아니면 그 선택으로(붓 두 번 누르면 되돌리기) */
  function toggleCell(st, sid, day, period, where) {
    var cur = cellOf(st, sid, day, period);
    return setCell(st, sid, day, period, cur === where ? GEN : where);
  }
  /** 학생 한 주: m[day-1][period-1] = 'g' | 학급 id */
  function studentWeek(st, sid) {
    return DAYS.map(function (d) { var r = []; for (var p = 1; p <= st.periods; p++) r.push(cellOf(st, sid, d, p)); return r; });
  }
  function countSpecial(st, sid) {
    var s = studentById(st, sid); if (!s) return 0; var n = 0;
    DAYS.forEach(function (d) { for (var p = 1; p <= st.periods; p++) if (cellOf(st, sid, d, p) !== GEN) n++; });
    return n;
  }
  /** 위치 이름: 'g' → 「3학년 2반」(원적학급이 없으면 「일반학급」), 학급 id → 학급 이름 */
  function whereName(st, sid, where) {
    if (where === GEN) { var s = studentById(st, sid); return s && s.home ? homeLabel(s) : '일반학급'; }
    var c = classById(st, where); return c ? c.name : '일반학급';
  }
  /** 위치 모양 표시: 일반 square, 첫 특수 circle, 둘째 특수 triangle (색만으로 구분하지 않기 위해) */
  function shapeOf(st, where) {
    if (where === GEN) return 'square';
    var i = classIndex(st, where); return i === 0 ? 'circle' : i === 1 ? 'triangle' : 'diamond';
  }
  function shortName(st, where) {
    if (where === GEN) return '일반';
    var i = classIndex(st, where); return '특수' + (i + 1);
  }

  /* ───────── 학급 종합표 ───────── */
  /** 그 특수학급의 월~금 × 교시 표. → { classId, cap, periods, cells: cells[day-1][period-1] = { ids, count, over, free }, over: 초과 칸 수 } */
  function summary(st, classId) {
    var c = classById(st, classId); if (!c) return null;
    var cap = c.cap || DEFAULT_CAP, cells = [], over = 0;
    DAYS.forEach(function (d) {
      var row = [];
      for (var p = 1; p <= st.periods; p++) {
        var ids = st.students.filter(function (s) { return cellOf(st, s.id, d, p) === classId; }).map(function (s) { return s.id; });
        var isOver = ids.length > cap;
        if (isOver) over++;
        row.push({ day: d, period: p, ids: ids, count: ids.length, over: isOver, cap: cap });
      }
      cells.push(row);
    });
    return { classId: classId, name: c.name, cap: cap, periods: st.periods, cells: cells, over: over };
  }
  /** 모든 학급의 초과 칸 목록 [{classId, name, day, period, count, cap}] */
  function warnings(st) {
    var out = [];
    st.classes.forEach(function (c) {
      var sm = summary(st, c.id);
      sm.cells.forEach(function (row) { row.forEach(function (x) { if (x.over) out.push({ classId: c.id, name: c.name, day: x.day, period: x.period, count: x.count, cap: x.cap }); }); });
    });
    return out;
  }
  /** 한 칸에 같은 학생이 두 학급에 동시에 있는 일이 있는지(구조상 없어야 해요 — 시험·가져오기 점검용) */
  function conflicts(st) {
    var out = [];
    st.students.forEach(function (s) {
      DAYS.forEach(function (d) {
        for (var p = 1; p <= st.periods; p++) {
          var n = st.classes.filter(function (c) { return cellOf(st, s.id, d, p) === c.id; }).length;
          if (n > 1) out.push({ id: s.id, day: d, period: p });
        }
      });
    });
    return out;
  }
  function cardsFree(st, classId) { return Math.max(0, MAX_CARDS - studentsOf(st, classId).length); }

  /* ───────── 오늘 보기: 하루 줄 · 지금/다음 ─────────
     bell = [{ kind:'class'|'lunch'|…, period, label, startMin, endMin, start, end }] (시정표)
     opts.lastPeriod = 그날 마지막 교시(없으면 제한 없음) */
  function dayList(st, sid, day, bell, opts) {
    var last = opts && opts.lastPeriod > 0 ? opts.lastPeriod : MAX_PERIODS, out = [];
    (bell || []).forEach(function (r) {
      if (r.kind === 'class' && r.period && r.period <= Math.min(st.periods, last)) {
        var w = cellOf(st, sid, day, r.period);
        out.push({ kind: 'class', period: r.period, label: r.label, start: r.start, end: r.end, startMin: r.startMin, endMin: r.endMin, where: w });
      } else if (r.kind === 'lunch') {
        out.push({ kind: 'lunch', period: null, label: r.label, start: r.start, end: r.end, startMin: r.startMin, endMin: r.endMin, where: null });
      }
    });
    return out;
  }
  /** → { phase:'before'|'class'|'lunch'|'break'|'after'|'empty', now: row|null, next: row|null } (다음은 수업 줄만) */
  function findNowNext(list, nowMin) {
    list = list || [];
    if (!list.length) return { phase: 'empty', now: null, next: null };
    var cur = null, nxt = null, i;
    for (i = 0; i < list.length; i++) { if (nowMin >= list[i].startMin && nowMin < list[i].endMin) { cur = list[i]; break; } }
    for (i = 0; i < list.length; i++) { if (list[i].kind === 'class' && list[i].startMin > nowMin) { nxt = list[i]; break; } }
    var phase;
    if (cur) phase = cur.kind === 'lunch' ? 'lunch' : 'class';
    else if (nowMin < list[0].startMin) phase = 'before';
    else if (nowMin >= list[list.length - 1].endMin) phase = 'after';
    else phase = 'break';
    return { phase: phase, now: cur, next: nxt };
  }
  /** 오늘 수업이 끝났을 때: 다음 수업이 있는 날(주말은 건너뜀)의 첫 수업. → { day, offset, row } | null  (day: 1~5) */
  function nextDayFirst(st, sid, day, bellFor) {
    for (var o = 1; o <= 7; o++) {
      var d = ((day - 1 + o) % 7) + 1;                 // day 1=월 … 7=일
      if (d > 5) continue;
      var list = dayList(st, sid, d, bellFor(d), { lastPeriod: 0 }).filter(function (r) { return r.kind === 'class'; });
      if (list.length) return { day: d, offset: o, row: list[0] };
    }
    return null;
  }

  /* ───────── 옛 사진 저장 칸 ───────── */
  /** 예전 판이 남긴 사진 저장 칸 이름이면 true (앱을 열 때 한 번 지워요). 학교 앞말(jm.sch.<학교>:)이 붙어 있어도 잡아요. */
  function isLegacyPhotoKey(key) { return /(^|:)jm\.sp\.[^.:]+\.photo(\.|$)/.test(String(key == null ? '' : key)); }

  /* ───────── 정리(검사) · 내보내기 · 가져오기 ───────── */
  /** 어떤 값이든 올바른 상태로 정리. → { ok, state, dropped:{ students, cells }, error } */
  function normalize(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: '설정 글이 아니에요', state: null };
    var st = defaultState(), dropped = { students: 0, cells: 0 };
    st.periods = raw.periods === 7 ? 7 : 6;
    if (Array.isArray(raw.classes) && raw.classes.length) {
      var seen = {}, cl = [];
      raw.classes.forEach(function (c) {
        if (!c || typeof c !== 'object' || cl.length >= 4) return;
        var id = String(c.id == null ? '' : c.id);
        if (!/^[a-z0-9]{1,8}$/.test(id) || seen[id]) return;
        seen[id] = 1;
        cl.push({ id: id, name: cleanClassName(c.name, '특수학급 ' + (cl.length + 1)), cap: isInt(+c.cap, 1, 12) ? +c.cap : DEFAULT_CAP });
      });
      if (cl.length) st.classes = cl;
    }
    var ids = {}, perClass = {};
    (Array.isArray(raw.students) ? raw.students : []).forEach(function (s, i) {
      if (!s || typeof s !== 'object') { dropped.students++; return; }
      var id = String(s.id == null ? '' : s.id);
      if (!/^s[0-9]{1,6}$/.test(id) || ids[id]) { dropped.students++; return; }
      var sc = classById(st, s.sc) ? s.sc : st.classes[0].id;
      perClass[sc] = (perClass[sc] || 0);
      if (perClass[sc] >= MAX_CARDS) { dropped.students++; return; }
      perClass[sc]++; ids[id] = 1;
      var alias = cleanAlias(s.alias);
      var o = { id: id, alias: alias, sc: sc, ch: isInt(+s.ch, 0, CHARS - 1) ? +s.ch : 0, home: null, pat: {} };
      if (s.home && isInt(+s.home.grade, 1, 6) && isInt(+s.home.classNo, 1, 30)) o.home = { grade: +s.home.grade, classNo: +s.home.classNo };
      var pat = s.pat && typeof s.pat === 'object' && !Array.isArray(s.pat) ? s.pat : {};
      Object.keys(pat).forEach(function (k) {
        var m = /^([1-5])-([1-7])$/.exec(k);
        if (m && classById(st, pat[k])) o.pat[k] = pat[k]; else dropped.cells++;
      });
      st.students.push(o);
    });
    st.seq = st.students.reduce(function (m, s) { return Math.max(m, +s.id.slice(1)); }, 0);
    if (isInt(raw.seq, 0, 1e6)) st.seq = Math.max(st.seq, raw.seq);
    return { ok: true, state: st, dropped: dropped, error: '' };
  }
  /** 저장 글(JSON)에서 상태 읽기. 깨졌으면 처음 상태. */
  function parseStored(text) {
    if (text == null || text === '') return defaultState();
    try { var r = normalize(JSON.parse(text)); return r.ok ? r.state : defaultState(); } catch (e) { return defaultState(); }
  }
  function serialize(st) { return JSON.stringify(normalize(st).state); }

  /** 내보내기: 허용 목록(별칭·캐릭터·원적학급·선택·학급 설정)만 새로 만들어요. 사진 칸은 처음부터 없어요. */
  function exportSettings(st, meta) {
    var n = normalize(st); if (!n.ok) throw new Error('내보낼 설정이 없어요');
    var s = n.state;
    var out = {
      kind: KIND, v: 1, at: (meta && meta.at) || new Date().toISOString(), school: (meta && meta.school) || '',
      note: '별칭(또는 번호)·캐릭터·시간 선택만 들어 있어요.',
      periods: s.periods,
      classes: s.classes.map(function (c) { return { id: c.id, name: c.name, cap: c.cap }; }),
      students: s.students.map(function (x) { return { id: x.id, alias: x.alias, sc: x.sc, ch: x.ch, home: x.home ? { grade: x.home.grade, classNo: x.home.classNo } : null, pat: Object.assign({}, x.pat) }; })
    };
    return JSON.stringify(out, null, 1);
  }
  /** 가져오기: 글 → { ok, state, counts:{ students, cells }, dropped, error } (현재 설정은 호출한 쪽이 바꿔요) */
  function importSettings(text) {
    var j;
    try { j = JSON.parse(String(text == null ? '' : text)); } catch (e) { return { ok: false, error: '파일을 읽을 수 없어요(설정 파일이 아니에요)' }; }
    if (!j || typeof j !== 'object' || j.kind !== KIND) return { ok: false, error: '특수학급 시간표 설정 파일이 아니에요' };
    var r = normalize(j); if (!r.ok) return r;
    var cells = 0; r.state.students.forEach(function (s) { cells += Object.keys(s.pat).length; });
    return { ok: true, state: r.state, counts: { students: r.state.students.length, cells: cells }, dropped: r.dropped, error: '' };
  }

  return {
    GEN: GEN, DAYS: DAYS, DAY_NAMES: DAY_NAMES, MAX_CARDS: MAX_CARDS, MAX_PERIODS: MAX_PERIODS, DEFAULT_CAP: DEFAULT_CAP, ALIAS_MAX: ALIAS_MAX, CHARS: CHARS, KIND: KIND,
    storageKey: storageKey, cleanAlias: cleanAlias, cleanClassName: cleanClassName, clone: clone,
    defaultState: defaultState, classById: classById, studentById: studentById, studentsOf: studentsOf, classIndex: classIndex,
    renameClass: renameClass, setCap: setCap, setPeriods: setPeriods,
    displayName: displayName, looksLikeRealName: looksLikeRealName, addStudent: addStudent, removeStudent: removeStudent, setAlias: setAlias, setChar: setChar, setHome: setHome, homeLabel: homeLabel,
    cellOf: cellOf, setCell: setCell, setRow: setRow, setCol: setCol, clearPattern: clearPattern, toggleCell: toggleCell,
    studentWeek: studentWeek, countSpecial: countSpecial, whereName: whereName, shapeOf: shapeOf, shortName: shortName,
    summary: summary, warnings: warnings, conflicts: conflicts, cardsFree: cardsFree,
    dayList: dayList, findNowNext: findNowNext, nextDayFirst: nextDayFirst,
    isLegacyPhotoKey: isLegacyPhotoKey, normalize: normalize, parseStored: parseStored, serialize: serialize,
    exportSettings: exportSettings, importSettings: importSettings
  };
});
