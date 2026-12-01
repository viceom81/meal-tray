/**
 * 정문 소식 — 학사 안내 백엔드 (Google Apps Script 웹 앱, 구글 시트에 붙여 씀)
 * ------------------------------------------------------------------------
 * 시트: 「정문소식_학사안내_관리」  탭: 안내 / 설정 / 사용법
 * 안내 탭 열(첫 줄 제목, 순서는 달라도 됨):
 *   id, 시작일, 종료일, 제목, 학생문구, 교사문구, 대상, 과정, 종류, 장소·시간, 담당부서, 표시, 입력자, 입력일시
 *
 * 비밀번호(PIN)는 이 코드에 적지 않아요. 시트 메뉴 [정문소식 → 비밀번호 설정]으로
 * 스크립트 속성(Script Properties)에 TEACHER_PIN, ADMIN_PIN 을 저장해요.
 *
 * 읽기 (GET  …/exec)
 *   ?mode=student[&course=초등][&days=40]       학생·모두 대상, 표시=Y, 기간 안 → 안전한 칸만
 *   ?mode=teacher&pin=교사PIN                    + 교사 대상(교사문구·제목·장소·시간)
 *   ?mode=admin&pin=관리자PIN                     모든 줄, 모든 칸 + 시트 주소
 *   &callback=함수이름                             JSONP(선택)
 * 쓰기 (POST …/exec, 본문은 JSON 문자열, Content-Type: text/plain)
 * 우리 반 시간표 고치기 함께 쓰기(2026-12-02 추가, 예전 동작은 그대로) — 탭 「시간표수정」(저절로 만들어요)
 *   GET  ?action=ttGet&cls=초등-6-1&pin=교사또는관리자PIN   → { ok, cls, data:{overrides,places,manual}|null, at }
 *   POST { action:'ttSet', pin:교사또는관리자PIN, cls:'초등-6-1', data:{overrides,places,manual} }
 *   { action:'add'|'update'|'delete'|'addMany'|'batchAdd', pin:관리자PIN, row:{…} | rows:[…] | id:'…', by:'입력자' }
 *   batchAdd: PDF 가져오기에서 고른 줄들. 이미 있는 안내(같은 날짜 겹침 + 같은 제목)는 건너뛰고 skipped 로 알려 줘요.
 */

var SHEET_NAME = '안내';
var SETTINGS_SHEET = '설정';
var TZ = 'Asia/Seoul';
var HEADERS = ['id', '시작일', '종료일', '제목', '학생문구', '교사문구', '대상', '과정', '종류', '장소·시간', '담당부서', '표시', '입력자', '입력일시'];
var FIELD = { // 시트 제목 → 코드 이름
  'id': 'id', '시작일': 'start', '종료일': 'end', '제목': 'title', '학생문구': 'student', '교사문구': 'teacher',
  '대상': 'target', '과정': 'course', '종류': 'kind', '장소·시간': 'place', '담당부서': 'dept', '표시': 'show',
  '입력자': 'by', '입력일시': 'at'
};
var COURSES = ['전체', '초등', '초저', '중학', '고등', '전공'];
var KINDS = ['월간', '주간', '일일', '공휴일']; // 시트 「종류」 칸 드롭다운과 같게
var TARGET_WORD = { student: 'student', teacher: 'teacher', both: 'both' }; // 시트 「대상」 드롭다운 값
var MAX_TEXT = 300;
var DEFAULT_DAYS = 40, MAX_DAYS = 120;
var FAIL_LIMIT = 15, FAIL_WINDOW_SEC = 900; // 15분 동안 PIN을 15번 틀리면 15분 잠금

/* ───────────── 시트 메뉴 · 처음 설정 ───────────── */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('정문소식')
    .addItem('비밀번호(PIN) 설정', 'setup')
    .addItem('안내 탭 제목 줄 점검', 'checkSheet')
    .addItem('웹 앱 시험(학생용 결과 보기)', 'testStudent')
    .addToUi();
}

/** 교사용·관리자용 비밀번호를 스크립트 속성에 저장해요(코드·시트에는 남지 않음). */
function setup() {
  var ui = null;
  try { ui = SpreadsheetApp.getUi(); } catch (e) { ui = null; }
  if (!ui) {
    throw new Error('시트 화면에서 [정문소식 → 비밀번호(PIN) 설정] 메뉴로 실행해 주세요. (메뉴가 안 보이면 시트를 새로고침)');
  }
  var t = askPin_(ui, '교사용 비밀번호', '교실 상황판에서 「교사용」 소식을 볼 때 쓰는 비밀번호예요.\n숫자 4~12자리(6자리 이상 권장).');
  if (t === null) return;
  var a = askPin_(ui, '관리자 비밀번호', '안내를 추가·고치·지울 때 쓰는 비밀번호예요.\n교사용과 다르게, 숫자 6~12자리.');
  if (a === null) return;
  if (a === t) { ui.alert('관리자 비밀번호는 교사용과 달라야 해요. 다시 실행해 주세요.'); return; }
  if (a.length < 6) { ui.alert('관리자 비밀번호는 6자리 이상이어야 해요. 다시 실행해 주세요.'); return; }
  PropertiesService.getScriptProperties().setProperties({ TEACHER_PIN: t, ADMIN_PIN: a });
  ensureSheet_();
  clearCache_();
  ui.alert('저장했어요.\n이제 [배포 → 새 배포 → 웹 앱]으로 배포하고, 나온 주소(…/exec)를 상황판 관리자 화면에 붙여 넣으세요.');
}

function askPin_(ui, title, msg) {
  while (true) {
    var r = ui.prompt(title, msg, ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) return null;
    var v = String(r.getResponseText() || '').trim();
    if (/^\d{4,12}$/.test(v)) return v;
    ui.alert('숫자 4~12자리로 넣어 주세요.');
  }
}

/** 안내 탭과 제목 줄이 있는지 확인하고, 빠진 제목은 오른쪽 끝에 붙여요. */
function checkSheet() {
  var info = ensureSheet_();
  var msg = '안내 탭 제목 줄을 확인했어요.' + (info.added.length ? '\n새로 붙인 제목: ' + info.added.join(', ') : '\n빠진 제목이 없어요.');
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { Logger.log(msg); }
}

function testStudent() {
  var out = buildList_('student', { course: '전체', days: DEFAULT_DAYS });
  var msg = '학생용으로 보이는 안내 ' + out.items.length + '개\n' + out.items.slice(0, 10).map(function (i) { return i.start + ' ' + i.text; }).join('\n');
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { Logger.log(msg); }
}

/* ───────────── 웹 앱: 읽기 ───────────── */

function doGet(e) {
  var p = (e && e.parameter) || {};
  var cb = p.callback;
  try {
    if (p.action === 'ttGet') return out_(ttGet_(p), cb);
    var mode = String(p.mode || 'student');
    var conf = readSettings_();
    var opts = { course: normCourseList_(p.course || conf['학교과정필터'] || '전체')[0] || '전체', days: clampDays_(p.days || conf['표시일수']) };
    if (mode === 'student') return out_(cachedList_('student', opts), cb);
    if (mode === 'teacher') {
      var who = checkPin_(p.pin, ['TEACHER_PIN', 'ADMIN_PIN']);
      if (!who) return out_({ ok: false, error: 'pin', message: '비밀번호가 맞지 않아요.' }, cb);
      return out_(cachedList_('teacher', opts), cb);
    }
    if (mode === 'admin') {
      if (!checkPin_(p.pin, ['ADMIN_PIN'])) return out_({ ok: false, error: 'pin', message: '관리자 비밀번호가 맞지 않아요.' }, cb);
      var res = buildList_('admin', opts);
      res.sheetUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl() + '#gid=' + getSheet_().getSheetId();
      res.courses = COURSES; res.kinds = KINDS;
      return out_(res, cb);
    }
    return out_({ ok: false, error: 'mode', message: 'mode 는 student, teacher, admin 중 하나예요.' }, cb);
  } catch (err) {
    return out_({ ok: false, error: err.code || 'server', message: String(err.message || err) }, cb);
  }
}

function cachedList_(mode, opts) {
  var cache = CacheService.getScriptCache();
  var key = 'list:' + gen_() + ':' + mode + ':' + opts.course + ':' + opts.days + ':' + ymd_(new Date());
  var hit = cache.get(key);
  if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  var res = buildList_(mode, opts);
  try { cache.put(key, JSON.stringify(res), 300); } catch (e) {} // 5분
  return res;
}

function buildList_(mode, opts) {
  var rows = readRows_();
  var today = ymd_(new Date());
  var until = ymd_(addDays_(new Date(), opts.days));
  var items = [];
  rows.forEach(function (r) {
    if (mode === 'admin') { items.push(adminView_(r)); return; }
    if (!r.showOn || !r.start || !r.end) return;
    if (r.end < today || r.start > until) return;
    if (!courseMatch_(r.courses, opts.course)) return;
    var tg = r.targetKey;
    if (mode === 'student') {
      if (tg !== 'student' && tg !== 'both') return;
      var text = r.student || (tg === 'student' ? r.title : '');
      if (!text) return;
      items.push({ id: r.id, start: r.start, end: r.end, text: text, course: r.courses, kind: r.kind });
      return;
    }
    // teacher
    var it = { id: r.id, start: r.start, end: r.end, course: r.courses, kind: r.kind, target: tg };
    if (tg === 'student' || tg === 'both') it.text = r.student || (tg === 'student' ? r.title : '');
    if (tg === 'teacher' || tg === 'both') {
      it.teacherText = r.teacher || (tg === 'teacher' ? r.title : '');
      it.title = r.title; it.place = r.place; it.dept = r.dept;
    }
    if (!it.text && !it.teacherText) return;
    items.push(it);
  });
  items.sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : (a.end < b.end ? -1 : 1); });
  return { ok: true, mode: mode, today: today, until: until, course: opts.course, count: items.length, items: items, updated: new Date().toISOString() };
}

function adminView_(r) {
  return {
    id: r.id, start: r.start, end: r.end, title: r.title, student: r.student, teacher: r.teacher,
    target: r.targetKey, course: r.courses, kind: r.kind, place: r.place, dept: r.dept, show: r.showOn ? 'Y' : 'N',
    by: r.by, at: r.atText, row: r._row
  };
}

/* ───────────── 웹 앱: 쓰기 ───────────── */

function doPost(e) {
  var body = {};
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (err) { return out_({ ok: false, error: 'json', message: '보낸 자료(JSON)를 읽지 못했어요.' }); }
  try {
    if (body.action === 'ttSet') return out_(ttSet_(body));
    if (!checkPin_(body.pin, ['ADMIN_PIN'])) return out_({ ok: false, error: 'pin', message: '관리자 비밀번호가 맞지 않아요.' });
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      var by = cleanText_(body.by, 30) || '관리자 화면';
      var res;
      if (body.action === 'add') res = { ok: true, saved: [addRow_(body.row, by)] };
      else if (body.action === 'addMany') {
        var list = Array.isArray(body.rows) ? body.rows : [];
        if (!list.length) throw userErr_('rows', '저장할 줄이 없어요.');
        if (list.length > 100) throw userErr_('rows', '한 번에 100줄까지만 저장할 수 있어요.');
        var checked = list.map(function (r, i) { try { return validate_(r); } catch (x) { x.message = (i + 1) + '번째 줄: ' + x.message; throw x; } });
        res = { ok: true, saved: checked.map(function (v) { return writeNew_(v, by); }) };
      }
      else if (body.action === 'batchAdd') res = batchAdd_(body.rows, by);
      else if (body.action === 'update') res = { ok: true, saved: [updateRow_(body.row, by)] };
      else if (body.action === 'delete') res = { ok: true, deleted: deleteRow_(body.id) };
      else throw userErr_('action', 'action 은 add, addMany, batchAdd, update, delete 중 하나예요.');
      SpreadsheetApp.flush();
      clearCache_();
      return out_(res);
    } finally { lock.releaseLock(); }
  } catch (err) {
    return out_({ ok: false, error: err.code || 'server', message: String(err.message || err) });
  }
}

function addRow_(row, by) { return writeNew_(validate_(row), by); }

/** PDF 가져오기: 한꺼번에 검사(하나라도 틀리면 아무것도 안 씀) → 겹치는 줄은 건너뛰고 나머지를 한 번에 써요. */
function batchAdd_(list, by) {
  list = Array.isArray(list) ? list : [];
  if (!list.length) throw userErr_('rows', '저장할 줄이 없어요.');
  if (list.length > 200) throw userErr_('rows', '한 번에 200줄까지만 저장할 수 있어요.');
  var checked = list.map(function (r, i) { try { return validate_(r); } catch (x) { x.message = (i + 1) + '번째 줄: ' + x.message; throw x; } });
  var have = readRows_().map(function (r) { return { s: r.start, e: r.end || r.start, k: titleKey_(r.title) }; });
  var sh = getSheet_(), map = headerMap_(sh), width = sh.getLastColumn(), lines = [], saved = [], skipped = [];
  checked.forEach(function (v, i) {
    var k = titleKey_(v.title);
    var dup = have.some(function (h) { return h.s <= v.end && h.e >= v.start && h.k && k && (h.k === k || (k.length >= 3 && h.k.indexOf(k) >= 0) || (h.k.length >= 3 && k.indexOf(h.k) >= 0)); });
    if (dup) { skipped.push({ index: i, start: v.start, title: v.title }); return; }
    v.id = newId_() + i.toString(36);
    var line = new Array(width).fill('');
    putValues_(line, map, v, by);
    lines.push(line); saved.push(v.id);
    have.push({ s: v.start, e: v.end, k: k });
  });
  if (lines.length) sh.getRange(sh.getLastRow() + 1, 1, lines.length, width).setValues(lines);
  return { ok: true, saved: saved, skipped: skipped };
}
function titleKey_(s) { return String(s || '').replace(/원크숍|워크샵/g, '워크숍').replace(/\([^)]*\)/g, '').replace(/[\s·.,!?~'"\-]/g, ''); }

function writeNew_(v, by) {
  var sh = getSheet_(), map = headerMap_(sh);
  v.id = newId_();
  var line = new Array(sh.getLastColumn()).fill('');
  putValues_(line, map, v, by);
  sh.appendRow(line);
  return v.id;
}

function updateRow_(row, by) {
  if (!row || !row.id) throw userErr_('id', '고칠 줄의 id 가 없어요.');
  var v = validate_(row);
  var sh = getSheet_(), map = headerMap_(sh), r = findRow_(sh, map, row.id);
  if (!r) throw userErr_('id', '그 안내를 찾지 못했어요(이미 지워졌을 수 있어요).');
  var width = sh.getLastColumn();
  var line = sh.getRange(r, 1, 1, width).getValues()[0];
  v.id = String(row.id);
  putValues_(line, map, v, by);
  sh.getRange(r, 1, 1, width).setValues([line]);
  return v.id;
}

function deleteRow_(id) {
  if (!id) throw userErr_('id', '지울 줄의 id 가 없어요.');
  var sh = getSheet_(), map = headerMap_(sh), r = findRow_(sh, map, id);
  if (!r) throw userErr_('id', '그 안내를 찾지 못했어요.');
  sh.deleteRow(r);
  return String(id);
}

function putValues_(line, map, v, by) {
  function set(name, val) { var c = map[name]; if (c != null) line[c] = val; }
  set('id', v.id);
  set('시작일', toDate_(v.start)); set('종료일', toDate_(v.end));
  set('제목', v.title); set('학생문구', v.student); set('교사문구', v.teacher);
  set('대상', TARGET_WORD[v.target]); set('과정', v.course.join(','));
  set('종류', v.kind); set('장소·시간', v.place); set('담당부서', v.dept);
  set('표시', v.show); set('입력자', by); set('입력일시', new Date());
}

/** 들어온 한 줄을 검사하고 고른 값으로 바꿔요. 틀리면 알기 쉬운 말로 알려 줘요. */
function validate_(row) {
  if (!row || typeof row !== 'object') throw userErr_('row', '안내 내용이 비었어요.');
  var start = normDate_(row.start), end = normDate_(row.end || row.start);
  if (!start) throw userErr_('start', '시작일을 날짜로 넣어 주세요(예: 2026-12-03).');
  if (!end) throw userErr_('end', '종료일을 날짜로 넣어 주세요.');
  if (end < start) throw userErr_('end', '종료일이 시작일보다 앞이에요.');
  var target = normTarget_(row.target);
  if (!target) throw userErr_('target', '대상은 학생, 교사, 모두 중 하나예요.');
  var course = normCourseList_(row.course || '전체');
  if (!course.length) throw userErr_('course', '과정은 ' + COURSES.join('·') + ' 중에서 골라요.');
  if (course.length > 1) throw userErr_('course', '과정은 하나만 골라요(여러 과정이면 「전체」).');
  var kind = String(row.kind || '월간').trim();
  if (KINDS.indexOf(kind) < 0) throw userErr_('kind', '종류는 ' + KINDS.join('·') + ' 중 하나예요.');
  var v = {
    start: start, end: end, target: target, course: course, kind: kind,
    title: cleanText_(row.title, 100), student: cleanText_(row.student, MAX_TEXT), teacher: cleanText_(row.teacher, MAX_TEXT),
    place: cleanText_(row.place, 100), dept: cleanText_(row.dept, 30), show: normShow_(row.show == null ? 'Y' : row.show) ? 'Y' : 'N'
  };
  if (!v.title && !v.student && !v.teacher) throw userErr_('title', '제목이나 문구를 하나는 적어 주세요.');
  if (!v.title) v.title = v.student || v.teacher;
  if (target === 'student' && !v.student) v.student = v.title;
  if (target === 'teacher' && !v.teacher) v.teacher = v.title;
  if (target === 'teacher') v.student = ''; // 교사 대상 안내가 학생 화면에 새어 나가지 않게
  if (target === 'both' && !v.student) throw userErr_('student', '대상이 「모두」이면 학생문구를 적어 주세요.');
  return v;
}

/* ───────────── 시트 읽기 ───────────── */

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) { ensureSheet_(); sh = ss.getSheetByName(SHEET_NAME); }
  return sh;
}

function ensureSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME, 0);
  var added = [];
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sh.setFrozenRows(1);
    added = HEADERS.slice();
  } else {
    var map = headerMap_(sh);
    HEADERS.forEach(function (h) {
      if (map[h] == null) { sh.getRange(1, sh.getLastColumn() + 1).setValue(h); added.push(h); }
    });
  }
  return { sheet: sh, added: added };
}

function headerKey_(s) { return String(s || '').replace(/\s+/g, '').replace(/[·・‧ㆍ\/]/g, '·').toLowerCase(); }

function headerMap_(sh) {
  var width = Math.max(1, sh.getLastColumn());
  var head = sh.getRange(1, 1, 1, width).getValues()[0];
  var map = {};
  var want = {}; HEADERS.forEach(function (h) { want[headerKey_(h)] = h; });
  want[headerKey_('장소/시간')] = '장소·시간'; want[headerKey_('장소시간')] = '장소·시간';
  head.forEach(function (h, i) { var k = want[headerKey_(h)]; if (k && map[k] == null) map[k] = i; });
  return map;
}

function readRows_() {
  var sh = getSheet_(), map = headerMap_(sh);
  var n = sh.getLastRow() - 1;
  if (n < 1) return [];
  var vals = sh.getRange(2, 1, n, sh.getLastColumn()).getValues();
  var out = [];
  vals.forEach(function (line, i) {
    var r = { _row: i + 2 };
    Object.keys(map).forEach(function (h) { r[FIELD[h]] = line[map[h]]; });
    r.id = String(r.id == null ? '' : r.id).trim();
    if (!r.id && !r.title && !r.student && !r.teacher) return; // 빈 줄
    if (!r.id) r.id = 'row' + (i + 2);
    r.start = normDate_(r.start); r.end = normDate_(r.end) || r.start;
    r.title = String(r.title || '').trim(); r.student = String(r.student || '').trim(); r.teacher = String(r.teacher || '').trim();
    r.place = String(r.place || '').trim(); r.dept = String(r.dept || '').trim(); r.by = String(r.by || '').trim();
    r.targetKey = normTarget_(r.target) || 'teacher'; // 대상이 비었거나 모르는 값이면 학생 화면에 내보내지 않아요
    r.courses = normCourseList_(r.course || '전체'); if (!r.courses.length) r.courses = ['전체'];
    r.kind = String(r.kind || '').trim() || '기타';
    r.showOn = normShow_(r.show);
    r.atText = r.at instanceof Date ? Utilities.formatDate(r.at, TZ, 'yyyy-MM-dd HH:mm') : String(r.at || '');
    out.push(r);
  });
  return out;
}

function findRow_(sh, map, id) {
  var c = map['id']; if (c == null) return 0;
  var n = sh.getLastRow() - 1; if (n < 1) return 0;
  var ids = sh.getRange(2, c + 1, n, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]).trim() === String(id)) return i + 2;
  if (/^row\d+$/.test(String(id))) { var r = +String(id).slice(3); if (r >= 2 && r <= n + 1) return r; }
  return 0;
}

/* ───────────── 값 고르기 ───────────── */

function normTarget_(v) {
  var s = String(v == null ? '' : v).trim().toLowerCase();
  if (!s) return '';
  var st = /학생|student/.test(s), te = /교사|교직원|선생|teacher|staff/.test(s);
  if (/both|모두|전체|공통|all/.test(s) || (st && te)) return 'both';
  if (te) return 'teacher';
  if (st) return 'student';
  return '';
}

function normCourseList_(v) {
  var parts = Array.isArray(v) ? v : String(v == null ? '' : v).split(/[,，、\/\s]+/);
  var out = [];
  parts.forEach(function (p) {
    p = String(p).trim(); if (!p) return;
    var c = p === '초등학교' ? '초등' : p === '중학교' ? '중학' : p === '고등학교' ? '고등' : p === '전공과' ? '전공' : p === '초등저학년' || p === '저학년' ? '초저' : p;
    if (COURSES.indexOf(c) >= 0 && out.indexOf(c) < 0) out.push(c);
  });
  if (out.indexOf('전체') >= 0) return ['전체'];
  return out;
}

/** 교실 과정에 보여 줄지(설정 탭 설명과 같게): 전체 안내는 어디서나, 초등·초저 교실은 초등·초저 안내, 「전체」로 보는 기기는 모두 */
function courseMatch_(itemCourses, view) {
  if (!view || view === '전체') return true;
  if (itemCourses.indexOf('전체') >= 0 || itemCourses.indexOf(view) >= 0) return true;
  if ((view === '초등' || view === '초저') && (itemCourses.indexOf('초등') >= 0 || itemCourses.indexOf('초저') >= 0)) return true;
  return false;
}

/** 설정 탭(key | value)을 읽어요. 쓰는 값: 표시일수, 학교과정필터 */
function readSettings_() {
  var out = {};
  try {
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS_SHEET);
    if (!sh || sh.getLastRow() < 2) return out;
    sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) { var k = String(r[0] || '').trim(); if (k) out[k] = String(r[1] == null ? '' : r[1]).trim(); });
  } catch (e) {}
  return out;
}

function normShow_(v) {
  if (v === true) return true;
  var s = String(v == null ? '' : v).trim().toLowerCase();
  return s === 'y' || s === 'yes' || s === 'o' || s === 'true' || s === '예' || s === '표시' || s === '○' || s === 'ㅇ' || s === '1';
}

function normDate_(v) {
  if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, TZ, 'yyyyMMdd');
  var s = String(v == null ? '' : v).trim();
  if (!s) return '';
  var m = /^(\d{4})[-.\/년\s]*(\d{1,2})[-.\/월\s]*(\d{1,2})/.exec(s) || /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  if (!m) return '';
  var y = +m[1], mo = +m[2], d = +m[3];
  var dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return '';
  return y + pad_(mo) + pad_(d);
}

function toDate_(ymd) { return new Date(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6, 8)); }
function pad_(n) { return (n < 10 ? '0' : '') + n; }
function ymd_(d) { return Utilities.formatDate(d, TZ, 'yyyyMMdd'); }
function addDays_(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
function clampDays_(v) { var n = parseInt(v, 10); if (!(n > 0)) n = DEFAULT_DAYS; return Math.min(MAX_DAYS, n); }

function cleanText_(v, max) {
  var s = String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/\s+/g, ' ').trim();
  s = s.replace(/^[-*•·]+\s*/, '');      // 붙여 넣은 글머리표 떼기
  if (/^[=+@]/.test(s)) s = "'" + s;      // 시트 수식으로 바뀌지 않게
  if (s.length > max) throw userErr_('text', '글이 너무 길어요(' + max + '자까지): ' + s.slice(0, 20) + '…');
  return s;
}

function newId_() {
  return 'N' + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') + Math.floor(Math.random() * 1296).toString(36);
}

function userErr_(code, msg) { var e = new Error(msg); e.code = code; return e; }

/* ───────────── 비밀번호 확인(틀린 횟수 제한) ───────────── */

function checkPin_(pin, keys) {
  var cache = CacheService.getScriptCache();
  var fails = +(cache.get('pinfail') || 0);
  if (fails >= FAIL_LIMIT) throw userErr_('locked', '비밀번호를 여러 번 틀려서 15분 동안 잠겼어요. 잠시 뒤에 다시 해 주세요.');
  var props = PropertiesService.getScriptProperties();
  var given = String(pin == null ? '' : pin).trim();
  var hasAny = false;
  for (var i = 0; i < keys.length; i++) {
    var want = props.getProperty(keys[i]);
    if (!want) continue;
    hasAny = true;
    if (given && safeEq_(given, want)) return keys[i];
  }
  if (!hasAny) throw userErr_('nopin', '아직 비밀번호가 설정되지 않았어요. 시트 메뉴 [정문소식 → 비밀번호(PIN) 설정]을 먼저 해 주세요.');
  cache.put('pinfail', String(fails + 1), FAIL_WINDOW_SEC);
  return '';
}

function safeEq_(a, b) {
  a = String(a); b = String(b);
  var diff = a.length ^ b.length;
  for (var i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i % (a.length || 1)) || 0) ^ (b.charCodeAt(i % (b.length || 1)) || 0);
  return diff === 0;
}

/* ───────────── 캐시 · 출력 ───────────── */

function gen_() { return PropertiesService.getScriptProperties().getProperty('GEN') || '0'; }
function clearCache_() { PropertiesService.getScriptProperties().setProperty('GEN', String(Date.now())); }

/** 시트를 손으로 고쳐도 5분 안에 반영돼요. 바로 반영하려면 이 함수를 실행하세요. */
function refreshNow() { clearCache_(); }

function out_(obj, callback) {
  var json = JSON.stringify(obj);
  if (callback && /^[A-Za-z_$][\w$.]{0,60}$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + json + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

/* ───────────── 우리 반 시간표 고치기(교사 비밀번호) ───────────── */
var TT_SHEET = '시간표수정';
var TT_HEADERS = ['반', '자료', '고친때', '고친사람'];
function ttSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(TT_SHEET);
  if (!sh) { sh = ss.insertSheet(TT_SHEET); sh.getRange(1, 1, 1, TT_HEADERS.length).setValues([TT_HEADERS]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
function ttClass_(v) { var m = /^(초등|중학|고등|전공과)-(\d{1,2})-(\d{1,2})$/.exec(String(v || '')); if (!m) throw userErr_('cls', '반 이름(예: 초등-6-1)이 맞지 않아요.'); return m[0]; }
function ttFind_(sh, cls) { var last = sh.getLastRow(); if (last < 2) return 0; var keys = sh.getRange(2, 1, last - 1, 1).getValues(); for (var i = 0; i < keys.length; i++) if (String(keys[i][0]) === cls) return i + 2; return 0; }
function ttGet_(p) {
  if (!checkPin_(p.pin, ['TEACHER_PIN', 'ADMIN_PIN'])) return { ok: false, error: 'pin', message: '비밀번호가 맞지 않아요.' };
  var cls = ttClass_(p.cls), sh = ttSheet_(), r = ttFind_(sh, cls);
  if (!r) return { ok: true, cls: cls, data: null };
  var row = sh.getRange(r, 1, 1, 4).getValues()[0], data = null;
  try { data = JSON.parse(row[1] || 'null'); } catch (e) { data = null; }
  return { ok: true, cls: cls, data: data, at: row[2] ? new Date(row[2]).toISOString() : '' };
}
function ttSet_(b) {
  var who = checkPin_(b.pin, ['TEACHER_PIN', 'ADMIN_PIN']);
  if (!who) return { ok: false, error: 'pin', message: '비밀번호가 맞지 않아요.' };
  var cls = ttClass_(b.cls), json = JSON.stringify(b.data || {});
  if (json.length > 45000) throw userErr_('size', '시간표 자료가 너무 커요.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = ttSheet_(), r = ttFind_(sh, cls) || sh.getLastRow() + 1;
    sh.getRange(r, 1, 1, 4).setValues([[cls, json, new Date(), who === 'ADMIN_PIN' ? '관리자' : '교사']]);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return { ok: true, cls: cls };
}
