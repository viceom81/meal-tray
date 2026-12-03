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
 * 행사 자료(포스터·사진·영상 링크, 2026-12-02 추가) — 탭 「행사자료」(저절로 만들어요). 파일 자체는 학교 공유 드라이브에 두고 여기엔 링크만 적어요.
 *   GET  ?action=evtGet                          → 학생·모두 대상 + 오늘이 보이는 기간 안인 것만(공개)
 *   GET  ?action=evtGet&pin=교사또는관리자PIN      → + 교사 대상
 *   GET  ?action=evtGet&mode=admin&pin=관리자PIN   → 모든 줄(관리 화면용)
 *   POST { action:'evtSet', pin:관리자PIN, row:{id?,date,title,type,link,from,to,aud,ref} } / { action:'evtDelete', pin:관리자PIN, id }
 *   링크는 드라이브 파일 ID(drive:…)·유튜브 ID(yt:…)·그림 주소(https, 열쇠 없는 것)로만 바꿔 저장해요.
 * 방문자 수(2026-12-02 추가, 비밀번호 없음·공개) — 탭 「방문」(기기·날짜 한 줄씩) + 「방문합계」(오늘·전체 숫자만, 저절로 만들어요)
 *   GET  ?action=visitHit&dev=기기번호   → { ok, v:1, today, total }  한 기기는 하루에 한 번만 세요(날짜는 서버가 한국 시간으로 정해요)
 *   GET  ?action=visitGet                → { ok, v:1, today, total }  숫자만
 *   기기번호는 기기가 만든 무작위 글자(이름·IP·쿠키 없음)예요. 이 탭에는 날짜·기기번호·기록 시각만 남아요.
 * 건의함 메시지(2026-12-03 추가; 화면 이름은 「메시지함」) — POST 전용 msg… 동작. 자세한 설명은 아래 「건의함 메시지」 절.
 * 개발자 노트(2026-12-03 추가) — POST 전용 note… 동작(noteSend 관리자 / noteList 누구나). 맨 아래 「개발자 노트」 절.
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
    .addItem('메시지 관리자 PIN 설정', 'msgSetup')
    .addItem('메시지 관리자 로그인 모두 끊기', 'msgRevokeAll')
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
  var a = askPin_(ui, '관리자 비밀번호', '안내를 추가·고치·지울 때 쓰는 비밀번호예요.\n상황판 「관리」 화면에 들어갈 때 넣는 숫자(선생님이 정한 4자리)와 똑같이 넣어 주세요. 교사용과는 달라야 해요.');
  if (a === null) return;
  if (a === t) { ui.alert('관리자 비밀번호는 교사용과 달라야 해요. 다시 실행해 주세요.'); return; }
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
    if (p.action === 'evtGet') return out_(evtGet_(p), cb);
    if (p.action === 'visitHit') return out_(visitHit_(p), cb);
    if (p.action === 'visitGet') return out_(visitGet_(), cb);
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
    if (/^(msg|note)/.test(String(body.action || ''))) return out_(msgRoute_(body));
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
      else if (body.action === 'evtSet') res = { ok: true, saved: [evtSet_(body.row, by)] };
      else if (body.action === 'evtDelete') res = { ok: true, deleted: evtDelete_(body.id) };
      else throw userErr_('action', 'action 은 add, addMany, batchAdd, update, delete, evtSet, evtDelete 중 하나예요.');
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


/* ───────────── 행사 자료(포스터·사진·영상 링크) ─────────────
 * 시트 탭 「행사자료」 열: id, 행사일, 제목, 종류, 링크, 보이기시작, 보이기끝, 대상, 행사이름, 입력자, 입력일시
 * 사진·포스터 파일은 학교 구글 워크스페이스 공유 드라이브에 두고(「링크가 있는 모든 사용자: 뷰어」), 여기엔 링크만 둬요.
 * 공개(evtGet)에는 학생·모두 대상이고 오늘이 보이는 기간 안인 줄만 나가요. 교사 대상은 교사·관리자 비밀번호가 있을 때만. */
var EVT_SHEET = '행사자료';
var EVT_HEADERS = ['id', '행사일', '제목', '종류', '링크', '보이기시작', '보이기끝', '대상', '행사이름', '입력자', '입력일시'];
var EVT_TYPES = ['포스터', '사진', '영상', '문서'];
var EVT_MAX_PUBLIC = 40;
var EVT_QUERY_OK = { w: 1, h: 1, width: 1, height: 1, size: 1, sz: 1, format: 1, fit: 1, q: 1, quality: 1 };

/** 링크 → { ok, canon:'drive:ID'|'yt:ID'|'https://…그림', kind, msg }  (상황판 js/event-media.js 의 parseLink 와 같은 규칙) */
function evtParseLink_(raw) {
  var s = String(raw == null ? '' : raw).trim(), m;
  function bad(msg) { return { ok: false, msg: msg }; }
  if (!s) return bad('링크를 넣어 주세요.');
  if (s.length > 500) return bad('링크가 너무 길어요.');
  if (/\s/.test(s)) return bad('링크 안에 띄어쓰기가 있어요. 주소만 붙여 넣어 주세요.');
  if ((m = /^drive:([\w-]{10,120})$/.exec(s))) return { ok: true, canon: s, kind: 'drive' };
  if ((m = /^yt:([\w-]{11})$/.exec(s))) return { ok: true, canon: s, kind: 'yt' };
  if (!/^https?:/i.test(s) && /^[\w-]{20,120}$/.test(s)) return { ok: true, canon: 'drive:' + s, kind: 'drive' };
  if (!/^https:\/\//i.test(s)) return bad('https:// 로 시작하는 링크나 드라이브 파일 ID를 넣어 주세요.');
  var u = /^https:\/\/([A-Za-z0-9.-]+)(?::443)?(\/[^?#]*)?(\?[^#]*)?(#.*)?$/i.exec(s);
  if (!u || u[1].indexOf('.') < 0) return bad('링크 모양이 맞지 않아요.');
  var host = u[1].toLowerCase(), path = u[2] || '/', query = u[3] || '';
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return bad('컴퓨터 번호(IP) 주소는 받지 않아요.');
  var q = {}; query.replace(/^\?/, '').split('&').forEach(function (kv) { if (!kv) return; var i = kv.indexOf('='); var k = i < 0 ? kv : kv.slice(0, i); var v = i < 0 ? '' : kv.slice(i + 1); try { v = decodeURIComponent(v); } catch (e) {} q[k] = v; });
  if (host === 'drive.google.com' || host === 'docs.google.com' || host === 'drive.usercontent.google.com' || /^lh\d\.googleusercontent\.com$/.test(host)) {
    if (/\/folders?\//.test(path) || /\/drive\/(u\/\d+\/)?folders/.test(path)) return bad('폴더 링크는 쓸 수 없어요. 폴더 안 파일 하나의 공유 링크를 넣어 주세요.');
    if ((m = /\/(?:file|document|presentation|spreadsheets)\/d\/([\w-]{10,120})/.exec(path)) || (host !== 'docs.google.com' && (m = /^\/d\/([\w-]{10,120})/.exec(path)))) return { ok: true, canon: 'drive:' + m[1], kind: 'drive' };
    if (q.id && /^[\w-]{10,120}$/.test(q.id)) return { ok: true, canon: 'drive:' + q.id, kind: 'drive' };
    return bad('드라이브 링크에서 파일을 찾지 못했어요. 파일을 열고 「공유 → 링크 복사」로 받은 주소를 넣어 주세요.');
  }
  if (host === 'youtu.be' || host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com' || host === 'www.youtube-nocookie.com' || host === 'youtube-nocookie.com') {
    var id = '';
    if (host === 'youtu.be') id = path.slice(1).split('/')[0];
    else if (/^\/(embed|shorts|live|v)\//.test(path)) id = path.split('/')[2];
    else if (path === '/watch') id = q.v || '';
    if (/^[\w-]{11}$/.test(id)) return { ok: true, canon: 'yt:' + id, kind: 'yt' };
    return bad('유튜브 링크에서 영상을 찾지 못했어요. 영상 하나의 주소(https://youtu.be/…)를 넣어 주세요.');
  }
  if (!/\.(png|jpe?g|gif|webp|avif|svg)$/i.test(path)) return bad('그림 파일 주소(.png, .jpg …)나 드라이브·유튜브 링크만 쓸 수 있어요.');
  var keep = [];
  for (var k in q) {
    if (!Object.prototype.hasOwnProperty.call(q, k)) continue;
    if (!EVT_QUERY_OK[k.toLowerCase()] || !/^[\w.,-]{0,12}$/.test(q[k])) return bad('이 주소 뒤쪽에 열쇠(토큰·키) 같은 값이 들어 있어 받지 않아요. 드라이브에 올려 공유 링크를 쓰거나, 뒤쪽 「?…」을 뺀 그림 주소를 넣어 주세요.');
    keep.push(k + '=' + q[k]);
  }
  if (/[@]/.test(path) || /%40/.test(path)) return bad('주소에 계정 정보처럼 보이는 글자가 있어 받지 않아요.');
  return { ok: true, canon: 'https://' + host + path + (keep.length ? '?' + keep.join('&') : ''), kind: 'img' };
}

function evtSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(EVT_SHEET);
  if (!sh) { sh = ss.insertSheet(EVT_SHEET); sh.getRange(1, 1, 1, EVT_HEADERS.length).setValues([EVT_HEADERS]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
function evtMap_(sh) {
  var head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0], map = {};
  head.forEach(function (h, i) { var k = String(h || '').replace(/\s+/g, ''); if (EVT_HEADERS.indexOf(k) >= 0 && map[k] == null) map[k] = i; });
  EVT_HEADERS.forEach(function (h) { if (map[h] == null) { sh.getRange(1, sh.getLastColumn() + 1).setValue(h); map[h] = sh.getLastColumn() - 1; } });
  return map;
}
function evtRows_() {
  var sh = evtSheet_(), map = evtMap_(sh), n = sh.getLastRow() - 1, out = [];
  if (n < 1) return out;
  sh.getRange(2, 1, n, sh.getLastColumn()).getValues().forEach(function (line, i) {
    function g(h) { return line[map[h]]; }
    var id = String(g('id') == null ? '' : g('id')).trim();
    var date = normDate_(g('행사일')); if (!date) return;
    var lk = evtParseLink_(g('링크')); if (!lk.ok) return; // 틀린 링크 줄은 내보내지 않아요
    var type = String(g('종류') || '').trim(); if (EVT_TYPES.indexOf(type) < 0) type = lk.kind === 'yt' ? '영상' : '포스터';
    var aud = normTarget_(g('대상')) || 'teacher';           // 비었거나 모르는 값이면 교사용(학생 화면에 안 나가요)
    var from = normDate_(g('보이기시작')) || ymd_(addDays_(toDate_(date), -7)), to = normDate_(g('보이기끝')) || date;
    out.push({ _row: i + 2, id: id || 'row' + (i + 2), date: date, title: String(g('제목') || '').trim().slice(0, 100), type: type, link: lk.canon,
      from: from, to: to < from ? from : to, aud: aud, ref: String(g('행사이름') || '').trim().slice(0, 100),
      by: String(g('입력자') || '').trim(), at: g('입력일시') instanceof Date ? Utilities.formatDate(g('입력일시'), TZ, 'yyyy-MM-dd HH:mm') : String(g('입력일시') || '') });
  });
  return out;
}
function evtPublic_(r) { return { id: r.id, date: r.date, title: r.title, type: r.type, link: r.link, from: r.from, to: r.to, aud: r.aud, ref: r.ref }; }

function evtGet_(p) {
  var today = ymd_(new Date()), mode = String(p.mode || 'student'), teacher = false;
  if (mode === 'admin') {
    if (!checkPin_(p.pin, ['ADMIN_PIN'])) return { ok: false, error: 'pin', message: '관리자 비밀번호가 맞지 않아요.' };
    var all = evtRows_().map(function (r) { var o = evtPublic_(r); o.by = r.by; o.at = r.at; return o; });
    all.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    return { ok: true, kind: 'evt', mode: 'admin', today: today, count: all.length, items: all };
  }
  if (p.pin) {
    if (!checkPin_(p.pin, ['TEACHER_PIN', 'ADMIN_PIN'])) return { ok: false, error: 'pin', message: '비밀번호가 맞지 않아요.' };
    teacher = true;
  }
  var cache = CacheService.getScriptCache(), key = 'evt:' + gen_() + ':' + (teacher ? 'T' : 'S') + ':' + today;
  if (!teacher) { var hit = cache.get(key); if (hit) { try { return JSON.parse(hit); } catch (e) {} } }
  var items = evtRows_().filter(function (r) {
    if (r.from > today || r.to < today) return false;
    return r.aud === 'student' || r.aud === 'both' || (teacher && r.aud === 'teacher');
  }).map(evtPublic_);
  items.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  var res = { ok: true, kind: 'evt', mode: teacher ? 'teacher' : 'student', today: today, count: Math.min(items.length, EVT_MAX_PUBLIC), items: items.slice(0, EVT_MAX_PUBLIC) };
  if (!teacher) { try { cache.put(key, JSON.stringify(res), 300); } catch (e) {} }
  return res;
}

function evtValidate_(row) {
  if (!row || typeof row !== 'object') throw userErr_('row', '행사 자료 내용이 비었어요.');
  var date = normDate_(row.date); if (!date) throw userErr_('date', '행사 날짜를 날짜로 넣어 주세요(예: 2026-12-04).');
  var lk = evtParseLink_(row.link); if (!lk.ok) throw userErr_('link', lk.msg);
  var type = String(row.type || '').trim(); if (EVT_TYPES.indexOf(type) < 0) throw userErr_('type', '종류는 ' + EVT_TYPES.join('·') + ' 중 하나예요.');
  var aud = normTarget_(row.aud); if (!aud) throw userErr_('aud', '대상은 학생, 교사, 모두 중 하나예요.');
  var from = normDate_(row.from) || ymd_(addDays_(toDate_(date), -7)), to = normDate_(row.to) || date;
  if (to < from) throw userErr_('to', '보이는 기간의 끝이 시작보다 앞이에요.');
  if ((toDate_(to) - toDate_(from)) / 86400000 > 120) throw userErr_('to', '보이는 기간은 120일까지만 정할 수 있어요.');
  var title = cleanText_(row.title, 100), ref = cleanText_(row.ref, 100);
  if (!title && !ref) throw userErr_('title', '제목이나 행사 이름을 하나는 적어 주세요.');
  return { date: date, title: title, type: type, link: lk.canon, from: from, to: to, aud: aud, ref: ref };
}
function evtWrite_(line, map, v, id, by) {
  function set(h, val) { line[map[h]] = val; }
  set('id', id); set('행사일', toDate_(v.date)); set('제목', v.title); set('종류', v.type); set('링크', v.link);
  set('보이기시작', toDate_(v.from)); set('보이기끝', toDate_(v.to)); set('대상', v.aud); set('행사이름', v.ref); set('입력자', by); set('입력일시', new Date());
}
function evtSet_(row, by) {
  var v = evtValidate_(row), sh = evtSheet_(), map = evtMap_(sh), width = sh.getLastColumn();
  if (row.id) {
    var r = evtFind_(sh, map, row.id);
    if (!r) throw userErr_('id', '그 행사 자료를 찾지 못했어요(이미 지워졌을 수 있어요).');
    var line = sh.getRange(r, 1, 1, width).getValues()[0];
    evtWrite_(line, map, v, String(row.id), by);
    sh.getRange(r, 1, 1, width).setValues([line]);
    return String(row.id);
  }
  var id = 'E' + newId_().slice(1), nl = new Array(width).fill('');
  evtWrite_(nl, map, v, id, by);
  sh.appendRow(nl);
  return id;
}
function evtFind_(sh, map, id) {
  var n = sh.getLastRow() - 1; if (n < 1) return 0;
  var ids = sh.getRange(2, map['id'] + 1, n, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]).trim() === String(id)) return i + 2;
  if (/^row\d+$/.test(String(id))) { var r = +String(id).slice(3); if (r >= 2 && r <= n + 1) return r; }
  return 0;
}
function evtDelete_(id) {
  if (!id) throw userErr_('id', '지울 행사 자료의 id 가 없어요.');
  var sh = evtSheet_(), map = evtMap_(sh), r = evtFind_(sh, map, id);
  if (!r) throw userErr_('id', '그 행사 자료를 찾지 못했어요.');
  sh.deleteRow(r);
  return String(id);
}


/* ───────────── 방문자 수(공개, 비밀번호 없음) ─────────────
 * 센다: 한 기기(무작위 번호)가 하루(한국 시간)에 상황판을 연 것 = 1방문. 같은 기기가 그날 다시 열어도 늘지 않아요.
 * 오늘 = 오늘 온 기기 수, 전체 = 세기 시작한 뒤 (기기×날) 합계. 이름·IP·쿠키는 받지도 남기지도 않아요. */
var VISIT_SHEET = '방문', VISIT_SUM = '방문합계';
var VISIT_HEADERS = ['날짜', '기기', '기록시각'];
var VISIT_DAY_CAP = 3000;     // 하루 새 기기 상한(넘으면 더 세지 않고 숫자만 알려 줘요)
var VISIT_MIN_CAP = 150;      // 1분에 새로 쓰는 줄 상한(전체)
var VISIT_DEV_HOUR_CAP = 30;  // 한 기기가 1시간에 부를 수 있는 횟수

function visitDay_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v == null ? '' : v).trim(); }
function visitToday_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function visitSheet_(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    try { sh.getRange('A:B').setNumberFormat('@'); } catch (e) {}
    try { sh.setFrozenRows(1); } catch (e) {}
  }
  return sh;
}
/** 방문합계 탭: 2행 = 전체(B열), 5행부터 날짜 | 그날 기기 수 */
function visitSumRead_() {
  var sh = visitSheet_(VISIT_SUM, ['날짜', '기기 수']);
  if (String(sh.getRange(2, 1).getValue()) !== '전체') {
    sh.getRange(2, 1, 1, 2).setValues([['전체', 0]]);
    sh.getRange(3, 1, 1, 2).setValues([['세기 시작', visitToday_()]]);
    sh.getRange(4, 1, 1, 2).setValues([['', '']]);
  }
  return sh;
}
function visitNumbers_(sh) {
  var today = visitToday_(), total = Number(sh.getRange(2, 2).getValue()) || 0, n = 0, last = sh.getLastRow();
  if (last >= 5) {
    var from = Math.max(5, last - 2), vals = sh.getRange(from, 1, last - from + 1, 2).getValues();
    for (var i = vals.length - 1; i >= 0; i--) if (visitDay_(vals[i][0]) === today) { n = Number(vals[i][1]) || 0; break; }
  }
  return { ok: true, v: 1, today: n, total: total };
}
function visitGet_() {
  var cache = CacheService.getScriptCache(), key = 'visit:get:' + visitToday_(), hit = cache.get(key);
  if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  var res = visitNumbers_(visitSumRead_());
  try { cache.put(key, JSON.stringify(res), 60); } catch (e) {}
  return res;
}
function visitHit_(p) {
  var dev = String(p.dev || '').trim().toLowerCase();
  if (!/^[a-z0-9]{8,24}$/.test(dev)) throw userErr_('dev', '기기 번호 모양이 맞지 않아요.');
  var cache = CacheService.getScriptCache(), today = visitToday_();
  var seenKey = 'visit:seen:' + today + ':' + dev;
  if (cache.get(seenKey)) return visitGet_();                       // 오늘 이미 센 기기: 시트를 열지 않아요
  var hKey = 'visit:rate:' + dev + ':' + Utilities.formatDate(new Date(), TZ, 'yyyyMMddHH');
  var hn = Number(cache.get(hKey)) || 0;
  if (hn >= VISIT_DEV_HOUR_CAP) return visitGet_();
  try { cache.put(hKey, String(hn + 1), 3700); } catch (e) {}
  var mKey = 'visit:min:' + Utilities.formatDate(new Date(), TZ, 'yyyyMMddHHmm'), mn = Number(cache.get(mKey)) || 0;
  if (mn >= VISIT_MIN_CAP) return visitGet_();
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sh = visitSheet_(VISIT_SHEET, VISIT_HEADERS), sum = visitSumRead_();
    var last = sh.getLastRow(), dup = false, todayRows = 0;
    if (last >= 2) { // 줄은 날짜 순으로 쌓이니 맨 아래에서 오늘 줄만 거꾸로 훑어요
      var step = 500, to = last;
      while (to >= 2 && !dup) {
        var from = Math.max(2, to - step + 1), vals = sh.getRange(from, 1, to - from + 1, 2).getValues(), stop = false;
        for (var i = vals.length - 1; i >= 0; i--) {
          if (visitDay_(vals[i][0]) !== today) { stop = true; break; }
          todayRows++;
          if (String(vals[i][1]) === dev) { dup = true; break; }
        }
        if (stop) break;
        to = from - 1;
      }
    }
    if (!dup) {
      if (todayRows >= VISIT_DAY_CAP) return visitNumbers_(sum);
      sh.appendRow([today, dev, Utilities.formatDate(new Date(), TZ, 'HH:mm:ss')]);
      try { cache.put(mKey, String(mn + 1), 90); } catch (e) {}
      // 합계: 전체 +1, 오늘 줄 +1(없으면 새로)
      sum.getRange(2, 2).setValue((Number(sum.getRange(2, 2).getValue()) || 0) + 1);
      var sl = sum.getLastRow();
      if (sl >= 5 && visitDay_(sum.getRange(sl, 1).getValue()) === today) sum.getRange(sl, 2).setValue((Number(sum.getRange(sl, 2).getValue()) || 0) + 1);
      else sum.getRange(Math.max(5, sl + 1), 1, 1, 2).setValues([[today, 1]]);
      SpreadsheetApp.flush();
    }
    try { cache.put(seenKey, '1', 21600); cache.remove('visit:get:' + today); } catch (e) {}
    return visitNumbers_(sum);
  } finally { lock.releaseLock(); }
}


/* ───────────── 건의함 메시지(사용자 ↔ 관리자) — 2026-12-03 추가 ─────────────
 * 탭: 「메시지」(글 한 줄씩) · 「메시지사용자」(기기 이름표) · 「메시지세션」(관리자 로그인 기기). 모두 저절로 만들어요. 손으로 지우지 마세요.
 * 모든 동작은 POST { action:'msg…', … } 로만 받아요(열쇠가 주소에 남지 않게). 읽기·관리는 열쇠(token)가 있어야 해요.
 *   사용자(교직원·학급): 기기가 만든 무작위 열쇠(token, 서버에는 해시만 저장)
 *     msgHello {token,name,kind:'staff'|'class'}   이름(반) 정하기·바꾸기
 *     msgSend  {token,text}                        관리자에게 건의·메시지 보내기(한도 있음)
 *     msgMine  {token,rev?}                        내 대화만(내 글 + 관리자 답장 + 전체 공지). rev 가 같으면 {same:true}
 *     msgRead  {token}                             내 건의함을 열어 봤다고 표시(관리자에게 「읽음」)
 *   관리자: msgLogin {pin,label} → 서버가 만든 로그인 열쇠(atk, 30일)를 줘요. PIN 은 저장되지 않아요.
 *     msgLogout {atk} · msgAdminPoll {atk,rev?} · msgAdminList {atk}
 *     msgAdminAct {atk,op:'read'|'unread'|'ack'|'archive'|'unarchive'|'delete',ids:[…]}
 *     msgAdminSend {atk,to:'uid'|'*',text,re?}     특정 사용자 또는 전체 공지
 * 관리자 PIN: 스크립트 속성 MSG_PIN(메뉴 「메시지 관리자 PIN 설정」, 6자리 이상 권장)이 있으면 그것, 없으면 ADMIN_PIN. */
var MSG_SHEET = '메시지', MSGU_SHEET = '메시지사용자', MSGS_SHEET = '메시지세션';
var MSG_HEADERS = ['id', 'uid', '방향', '시각', '내용', '관리자읽음', '확인', '사용자읽음', '보관', '삭제', '답장대상', '공지'];
var MSGU_HEADERS = ['uid', '해시', '이름', '종류', '만든때', '마지막'];
var MSGS_HEADERS = ['해시', '만든때', '만료', '기기이름'];
var MSG_MAX_USER = 500, MSG_MAX_ADMIN = 1000, MSG_NAME_MAX = 20;
var MSG_HOUR_CAP = 6, MSG_DAY_CAP = 20, MSG_MIN_CAP = 30, MSG_HELLO_HOUR = 10, MSG_HELLO_MIN = 20, MSG_USERS_CAP = 400;
var MSG_SESSION_DAYS = 30, MSG_LIST_CAP = 400, MSG_SCAN_CAP = 3000;
var MSG_LOGIN_FAIL_LIMIT = 8, MSG_LOGIN_FAIL_SEC = 900;
var MSG_BAD = ['시발', '씨발', '씨바', '시바', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '개새끼', '새끼야', '좆', '존나', '지랄', '꺼져', '섹스', '야동', '니애미', '느금마', '엿먹어'];


function msgSetup() { // 시트 메뉴: 메시지 관리자 PIN
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('메시지 관리자 PIN', '메시지함(예전 이름 건의함) 메시지를 읽고 답장하고 개발자 노트를 보내는 관리자 PIN이에요(숫자 6~12자리).\n상황판 「관리」 4자리 비밀번호와 다르게 하세요(공개 저장소의 잠금은 4자리라 알아낼 수 있어요).\n비우고 확인하면 PIN을 지우고 관리자 비밀번호(ADMIN_PIN)를 써요.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var v = String(r.getResponseText() || '').trim(), props = PropertiesService.getScriptProperties();
  if (!v) { props.deleteProperty('MSG_PIN'); msgRevokeAll(); ui.alert('MSG_PIN 을 지웠어요. 이제 관리자 비밀번호(ADMIN_PIN)로 로그인해요. 로그인 기기는 모두 끊었어요.'); return; }
  if (!/^\d{6,12}$/.test(v)) { ui.alert('숫자 6~12자리로 넣어 주세요.'); return; }
  props.setProperty('MSG_PIN', v);
  msgRevokeAll();
  ui.alert('저장했어요. 로그인되어 있던 기기는 모두 끊었어요(다시 PIN으로 로그인).');
}
/** 모든 관리자 로그인 열쇠를 지워요(메뉴에서도 실행 가능). */
function msgRevokeAll() {
  var props = PropertiesService.getScriptProperties();
  props.setProperty('MSG_SESS_GEN', String(Date.now()));
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(MSGS_SHEET);
  if (sh && sh.getLastRow() >= 2) sh.deleteRows(2, sh.getLastRow() - 1);
}

function msgSheet_(name, headers, textCols) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    try { sh.setFrozenRows(1); } catch (e) {}
    (textCols || []).forEach(function (c) { try { sh.getRange(1, c, sh.getMaxRows(), 1).setNumberFormat('@'); } catch (e) {} });
  }
  return sh;
}
function msgSh_() { return msgSheet_(MSG_SHEET, MSG_HEADERS, [1, 2, 3, 5, 9, 10, 11, 12]); }
function msgUSh_() { return msgSheet_(MSGU_SHEET, MSGU_HEADERS, [1, 2, 3, 4]); }
function msgSSh_() { return msgSheet_(MSGS_SHEET, MSGS_HEADERS, [1, 4]); }

function msgHash_(s) {
  var d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'jm-msg:' + String(s), Utilities.Charset.UTF_8);
  return d.map(function (b) { return ((b < 0 ? b + 256 : b) + 256).toString(16).slice(1); }).join('');
}
function msgTok_(t, min) {
  t = String(t == null ? '' : t);
  if (!/^[A-Za-z0-9]{24,64}$/.test(t) || t.length < (min || 24)) throw userErr_('token', '열쇠 모양이 맞지 않아요.');
  return t;
}
function msgMs_(v) { return v instanceof Date ? v.getTime() : (Number(v) || 0); }
function msgNow_() { return new Date(); }

/** 슬라이딩이 아닌 칸막이(시간대) 카운터. 넘으면 true(막아요). */
function msgOver_(key, cap, ttl) {
  var cache = CacheService.getScriptCache(), n = Number(cache.get(key)) || 0;
  if (n >= cap) return true;
  try { cache.put(key, String(n + 1), ttl); } catch (e) {}
  return false;
}
function msgBucket_(fmt) { return Utilities.formatDate(new Date(), TZ, fmt); }

/** 글 다듬기: 제어 문자 제거, 줄바꿈은 2줄까지, HTML 꺾쇠는 전각으로, 시트 수식 막기. */
function msgText_(v, max) {
  var s = String(v == null ? '' : v).replace(/\r/g, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u200B-\u200F\u2028\u2029\uFEFF]/g, '');
  s = s.replace(/[ \t\u00A0]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  s = s.replace(/</g, '＜').replace(/>/g, '＞').replace(/&/g, '＆').replace(/"/g, '“').replace(/'/g, '’');
  if (!s) throw userErr_('empty', '글을 적어 주세요.');
  if (s.length > max) throw userErr_('long', '글이 너무 길어요(' + max + '자까지).');
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}
function msgName_(v) {
  var s = String(v == null ? '' : v).replace(/[\u0000-\u001F\u200B-\u200F]/g, '').replace(/\s+/g, ' ').trim();
  s = s.replace(/[<>&"'`=+@]/g, '');
  if (!s) throw userErr_('name', '이름(또는 반)을 적어 주세요.');
  if (s.length > MSG_NAME_MAX) throw userErr_('name', '이름은 ' + MSG_NAME_MAX + '자까지예요.');
  if (msgBad_(s)) throw userErr_('bad', '다른 이름으로 적어 주세요.');
  return s;
}
function msgBad_(s) {
  var t = String(s).toLowerCase().replace(/[\s.\-_*~!?,·]/g, '');
  for (var i = 0; i < MSG_BAD.length; i++) if (t.indexOf(MSG_BAD[i]) >= 0) return true;
  return false;
}

function msgRev_() { return PropertiesService.getScriptProperties().getProperty('MSG_REV') || '0'; }
function msgBump_() { PropertiesService.getScriptProperties().setProperty('MSG_REV', Date.now() + '.' + Math.floor(Math.random() * 1000)); }

function msgRoute_(b) {
  try {
    var a = String(b.action);
    if (a === 'msgHello') return msgHello_(b);
    if (a === 'msgSend') return msgSend_(b);
    if (a === 'msgMine') return msgMine_(b);
    if (a === 'msgRead') return msgRead_(b);
    if (a === 'msgLogin') return msgLogin_(b);
    if (a === 'msgLogout') return msgLogout_(b);
    if (a === 'msgAdminPoll') return msgAdminPoll_(b);
    if (a === 'msgAdminList') return msgAdminList_(b);
    if (a === 'msgAdminAct') return msgAdminAct_(b);
    if (a === 'msgAdminSend') return msgAdminSend_(b);
    if (a === 'noteSend') return noteSend_(b);
    if (a === 'noteList') return noteList_(b);
    throw userErr_('action', '모르는 동작이에요.');
  } catch (err) {
    return { ok: false, error: err.code || 'server', message: String(err.message || err) };
  }
}

/* ── 사용자 ── */
function msgUserRows_() {
  var sh = msgUSh_(), last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 6).getValues().map(function (v, i) { return { r: i + 2, uid: String(v[0]), th: String(v[1]), name: String(v[2]), kind: String(v[3]), made: msgMs_(v[4]), last: msgMs_(v[5]) }; });
}
function msgUserBy_(token) {
  var th = msgHash_(msgTok_(token)), cache = CacheService.getScriptCache();
  var rows = msgUserRows_();
  for (var i = 0; i < rows.length; i++) if (rows[i].th === th) return rows[i];
  return null;
}
function msgHello_(b) {
  var token = msgTok_(b.token), name = msgName_(b.name), kind = b.kind === 'class' ? 'class' : 'staff';
  if (msgOver_('msg:hm:' + msgBucket_('yyyyMMddHHmm'), MSG_HELLO_MIN, 90)) throw userErr_('busy', '지금 사람이 많아요. 잠시 뒤에 다시 해 주세요.');
  if (msgOver_('msg:hh:' + msgHash_(token).slice(0, 16) + ':' + msgBucket_('yyyyMMddHH'), MSG_HELLO_HOUR, 3700)) throw userErr_('rate', '이름을 너무 자주 바꿨어요. 잠시 뒤에 다시 해 주세요.');
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var u = msgUserBy_(token), sh = msgUSh_();
    if (u) { sh.getRange(u.r, 3, 1, 2).setValues([[name, kind]]); }
    else {
      if (msgUserRows_().length >= MSG_USERS_CAP) throw userErr_('full', '등록할 수 있는 기기가 가득 찼어요. 선생님께 알려 주세요.');
      var th = msgHash_(token);
      sh.appendRow([th.slice(0, 12), th, name, kind, msgNow_(), msgNow_()]);
    }
    msgBump_();
  } finally { lock.releaseLock(); }
  return { ok: true, name: name, kind: kind, rev: msgRev_() };
}
function msgRows_() {
  var sh = msgSh_(), last = sh.getLastRow();
  if (last < 2) return [];
  var from = Math.max(2, last - MSG_SCAN_CAP + 1);
  return sh.getRange(from, 1, last - from + 1, 12).getValues().map(function (v, i) {
    return { r: from + i, id: String(v[0]), uid: String(v[1]), dir: String(v[2]), t: msgMs_(v[3]), text: String(v[4]).replace(/^'(?=[=+\-@])/, ''), aRead: msgMs_(v[5]), ack: msgMs_(v[6]), uRead: msgMs_(v[7]), arch: String(v[8]) === 'Y', del: String(v[9]) === 'Y', re: String(v[10]), bc: String(v[11]) === 'Y' };
  });
}
function msgNewId_() { return 'M' + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') + Math.floor(Math.random() * 46656).toString(36); }
function msgAppend_(o) {
  var id = msgNewId_();
  msgSh_().appendRow([id, o.uid, o.dir, msgNow_(), o.text, '', '', '', '', '', o.re || '', o.bc ? 'Y' : '']);
  return id;
}
function msgSend_(b) {
  var token = msgTok_(b.token), text = msgText_(b.text, MSG_MAX_USER);
  if (msgBad_(text)) throw userErr_('bad', '이 말은 보낼 수 없어요. 다른 말로 써 주세요.');
  var u = msgUserBy_(token);
  if (!u) throw userErr_('nouser', '먼저 이름(또는 반)을 정해 주세요.');
  var key = u.uid;
  if (msgOver_('msg:gm:' + msgBucket_('yyyyMMddHHmm'), MSG_MIN_CAP, 90)) throw userErr_('busy', '지금 보내는 사람이 많아요. 잠시 뒤에 다시 해 주세요.');
  if (msgOver_('msg:uh:' + key + ':' + msgBucket_('yyyyMMddHH'), MSG_HOUR_CAP, 3700)) throw userErr_('rate', '한 시간에 ' + MSG_HOUR_CAP + '번까지 보낼 수 있어요. 조금 뒤에 다시 보내 주세요.');
  if (msgOver_('msg:ud:' + key + ':' + msgBucket_('yyyyMMdd'), MSG_DAY_CAP, 90000)) throw userErr_('rate', '오늘은 더 보낼 수 없어요(하루 ' + MSG_DAY_CAP + '번). 내일 다시 보내 주세요.');
  var cache = CacheService.getScriptCache(), dk = 'msg:dup:' + key + ':' + msgHash_(text).slice(0, 16);
  if (cache.get(dk)) throw userErr_('dup', '같은 글을 방금 보냈어요.');
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  var id;
  try {
    id = msgAppend_({ uid: u.uid, dir: 'in', text: text });
    msgUSh_().getRange(u.r, 6).setValue(msgNow_());
    msgBump_();
  } finally { lock.releaseLock(); }
  try { cache.put(dk, '1', 600); } catch (e) {}
  return { ok: true, id: id, rev: msgRev_() };
}
function msgPubMsg_(m) { return { id: m.id, dir: m.dir, t: m.t, text: m.text, ack: m.ack || 0, uRead: m.uRead || 0, bc: m.bc ? 1 : 0, re: m.re }; }
function msgMine_(b) {
  var token = msgTok_(b.token);
  var rev = msgRev_();
  if (b.rev && String(b.rev) === rev) return { ok: true, same: true, rev: rev };
  var u = msgUserBy_(token);
  if (!u) return { ok: true, rev: rev, registered: false, msgs: [] };
  var list = msgRows_().filter(function (m) { return !m.del && ((m.uid === u.uid) || (m.bc && m.t >= u.made - 60000)); }).map(msgPubMsg_);
  list.sort(function (a, c) { return a.t - c.t; });
  if (list.length > 200) list = list.slice(list.length - 200);
  return { ok: true, rev: rev, registered: true, name: u.name, kind: u.kind, msgs: list };
}
function msgRead_(b) {
  var u = msgUserBy_(msgTok_(b.token));
  if (!u) return { ok: true, n: 0 };
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  var n = 0;
  try {
    var sh = msgSh_(), now = msgNow_();
    msgRows_().forEach(function (m) { if (m.uid === u.uid && m.dir === 'out' && !m.uRead && !m.del) { sh.getRange(m.r, 8).setValue(now); n++; } });
    if (n) msgBump_();
  } finally { lock.releaseLock(); }
  return { ok: true, n: n };
}

/* ── 관리자 ── */
function msgAdminPin_() {
  var p = PropertiesService.getScriptProperties();
  return p.getProperty('MSG_PIN') || p.getProperty('ADMIN_PIN') || '';
}
function msgLogin_(b) {
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('msg:loginfail')) || 0;
  if (fails >= MSG_LOGIN_FAIL_LIMIT) throw userErr_('locked', '틀린 횟수가 많아 15분 동안 잠겼어요.');
  var want = msgAdminPin_();
  if (!want) throw userErr_('nopin', '아직 비밀번호가 설정되지 않았어요. 시트 메뉴 [정문소식 → 비밀번호(PIN) 설정]을 먼저 해 주세요.');
  var given = String(b.pin == null ? '' : b.pin).trim();
  if (!given || !safeEq_(given, want)) {
    try { cache.put('msg:loginfail', String(fails + 1), MSG_LOGIN_FAIL_SEC); } catch (e) {}
    return { ok: false, error: 'pin', message: '비밀번호가 맞지 않아요.' };
  }
  try { cache.remove('msg:loginfail'); } catch (e) {}
  var atk = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  var exp = new Date(Date.now() + MSG_SESSION_DAYS * 86400000);
  var label = String(b.label || '').replace(/[<>&"'=+@\u0000-\u001F]/g, '').slice(0, 30);
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var sh = msgSSh_(), last = sh.getLastRow(), now = Date.now();
    if (last >= 2) { // 만료된 줄 정리
      var vals = sh.getRange(2, 1, last - 1, 3).getValues();
      for (var i = vals.length - 1; i >= 0; i--) if (msgMs_(vals[i][2]) < now) sh.deleteRow(i + 2);
    }
    sh.appendRow([msgHash_(atk), msgNow_(), exp, label]);
  } finally { lock.releaseLock(); }
  return { ok: true, atk: atk, expires: exp.getTime(), days: MSG_SESSION_DAYS, rev: msgRev_() };
}
function msgAdmin_(atk) {
  atk = String(atk == null ? '' : atk);
  if (!/^[A-Za-z0-9]{40,64}$/.test(atk)) throw userErr_('auth', '관리자 로그인이 필요해요.');
  var h = msgHash_(atk), cache = CacheService.getScriptCache(), props = PropertiesService.getScriptProperties();
  var ck = 'msg:s:' + (props.getProperty('MSG_SESS_GEN') || '0') + ':' + h;
  if (cache.get(ck)) return h;
  var sh = msgSSh_(), last = sh.getLastRow();
  if (last >= 2) {
    var vals = sh.getRange(2, 1, last - 1, 3).getValues(), now = Date.now();
    for (var i = 0; i < vals.length; i++) if (String(vals[i][0]) === h && msgMs_(vals[i][2]) > now) { try { cache.put(ck, '1', 120); } catch (e) {} return h; }
  }
  throw userErr_('auth', '관리자 로그인이 필요해요(다시 로그인해 주세요).');
}
function msgLogout_(b) {
  var h = msgAdmin_(b.atk), lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var sh = msgSSh_(), last = sh.getLastRow();
    for (var r = last; r >= 2; r--) if (String(sh.getRange(r, 1).getValue()) === h) sh.deleteRow(r);
    var props = PropertiesService.getScriptProperties();
    CacheService.getScriptCache().remove('msg:s:' + (props.getProperty('MSG_SESS_GEN') || '0') + ':' + h);
  } finally { lock.releaseLock(); }
  return { ok: true };
}
function msgAdminPoll_(b) {
  var h = msgAdmin_(b.atk);
  var exp = msgRenew_(h); // 쓸 때마다 열쇠 기간을 30일로 늘려요(하루에 한 번만 시트에 써요). 비밀번호 확인은 로그인 때만 해요.
  var rev = msgRev_(), out;
  if (b.rev && String(b.rev) === rev) out = { ok: true, same: true, rev: rev };
  else out = msgAdminList_(b);
  if (exp) out.expires = exp;
  return out;
}
function msgRenew_(h) {
  var cache = CacheService.getScriptCache(), props = PropertiesService.getScriptProperties();
  var ck = 'msg:r:' + (props.getProperty('MSG_SESS_GEN') || '0') + ':' + h;
  if (cache.get(ck)) return 0;
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var sh = msgSSh_(), last = sh.getLastRow(), now = Date.now();
    if (last >= 2) {
      var vals = sh.getRange(2, 1, last - 1, 3).getValues();
      for (var i = 0; i < vals.length; i++) if (String(vals[i][0]) === h && msgMs_(vals[i][2]) > now) {
        var exp = new Date(now + MSG_SESSION_DAYS * 86400000);
        sh.getRange(i + 2, 3).setValue(exp);
        try { cache.put(ck, '1', 21600); } catch (e) {}
        return exp.getTime();
      }
    }
  } finally { lock.releaseLock(); }
  return 0;
}
function msgAdminList_(b) {
  msgAdmin_(b.atk);
  var users = {}, rows = msgRows_().filter(function (m) { return !m.del; });
  msgUserRows_().forEach(function (u) { users[u.uid] = { name: u.name, kind: u.kind, made: u.made, last: u.last }; });
  rows.sort(function (a, c) { return a.t - c.t; });
  if (rows.length > MSG_LIST_CAP) rows = rows.slice(rows.length - MSG_LIST_CAP);
  var unread = 0;
  var msgs = rows.map(function (m) {
    if (m.dir === 'in' && !m.aRead && !m.arch) unread++;
    return { id: m.id, uid: m.uid, dir: m.dir, t: m.t, text: m.text, aRead: m.aRead, ack: m.ack, uRead: m.uRead, arch: m.arch ? 1 : 0, re: m.re, bc: m.bc ? 1 : 0 };
  });
  return { ok: true, rev: msgRev_(), unread: unread, users: users, msgs: msgs, now: Date.now() };
}
function msgAdminAct_(b) {
  msgAdmin_(b.atk);
  var op = String(b.op), ids = Array.isArray(b.ids) ? b.ids.slice(0, 50).map(String) : [];
  if (['read', 'unread', 'ack', 'archive', 'unarchive', 'delete'].indexOf(op) < 0) throw userErr_('op', '모르는 동작이에요.');
  if (!ids.length) throw userErr_('ids', '고를 글이 없어요.');
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  var n = 0;
  try {
    var sh = msgSh_(), now = msgNow_(), want = {};
    ids.forEach(function (i) { want[i] = 1; });
    msgRows_().forEach(function (m) {
      if (!want[m.id] || m.del) return;
      if (op === 'read' && m.dir === 'in' && !m.aRead) { sh.getRange(m.r, 6).setValue(now); n++; }
      else if (op === 'unread' && m.dir === 'in') { sh.getRange(m.r, 6).setValue(''); n++; }
      else if (op === 'ack' && m.dir === 'in') { if (!m.aRead) sh.getRange(m.r, 6).setValue(now); if (!m.ack) { sh.getRange(m.r, 7).setValue(now); n++; } }
      else if (op === 'archive') { sh.getRange(m.r, 9).setValue('Y'); n++; }
      else if (op === 'unarchive') { sh.getRange(m.r, 9).setValue(''); n++; }
      else if (op === 'delete') { sh.getRange(m.r, 10).setValue('Y'); n++; }
    });
    if (n) msgBump_();
  } finally { lock.releaseLock(); }
  return { ok: true, n: n, rev: msgRev_() };
}
function msgAdminSend_(b) {
  msgAdmin_(b.atk);
  var text = msgText_(b.text, MSG_MAX_ADMIN), to = String(b.to || '');
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  var id;
  try {
    var bc = to === '*';
    if (!bc) {
      var ok = msgUserRows_().some(function (u) { return u.uid === to; });
      if (!ok) throw userErr_('to', '받는 사람을 찾지 못했어요.');
    }
    var re = /^M[0-9a-z]{6,30}$/.test(String(b.re || '')) ? String(b.re) : '';
    id = msgAppend_({ uid: bc ? '*' : to, dir: 'out', text: text, re: re, bc: bc });
    if (re) { // 답장한 글은 확인·읽음으로 처리
      var sh = msgSh_(), now = msgNow_();
      msgRows_().forEach(function (m) { if (m.id === re && m.dir === 'in') { if (!m.aRead) sh.getRange(m.r, 6).setValue(now); } });
    }
    msgBump_();
  } finally { lock.releaseLock(); }
  return { ok: true, id: id, rev: msgRev_() };
}

/* ───────────── 개발자 노트(2026-12-03 추가) ─────────────
 * 선생님(관리자)이 승인한 「업데이트 노트」를 모든 기기의 메시지함 「개발자 노트」 구역에 보여 줘요.
 *   noteSend {atk, note:{id,date,title,lines[],images[],ver}}  관리자 열쇠(atk) 필수. 같은 id 는 한 번만 저장(멱등, dup:true 로 알려 줘요)
 *   noteList {rev?}                                              누구나(열쇠 없음). 최신 40개. rev 가 같으면 {same:true}
 * 시트 탭 「개발자노트」: id | 날짜 | 제목 | 본문(줄바꿈) | 이미지(줄바꿈, 저장소 경로) | 버전 | 발송시각. 이미지는 큰 자료를 넣지 않고 저장소(GitHub Pages) 경로만 적어요.
 * 서버를 다시 배포하기 전에는 이 동작을 몰라 「pin」 오류가 돌아오는데, 화면은 「서버 업데이트 필요」 안내만 보여 줘요. */
var NOTE_SHEET = '개발자노트';
var NOTE_HEADERS = ['id', '날짜', '제목', '본문', '이미지', '버전', '발송시각'];
var NOTE_MAX_TITLE = 40, NOTE_MAX_LINE = 120, NOTE_MAX_LINES = 8, NOTE_MAX_IMG = 2, NOTE_LIST_CAP = 40, NOTE_DAY_CAP = 20;
function noteSh_() { return msgSheet_(NOTE_SHEET, NOTE_HEADERS, [1, 2, 3, 4, 5, 6]); }
function noteRev_() { return PropertiesService.getScriptProperties().getProperty('NOTE_REV') || '0'; }
function noteBump_() { PropertiesService.getScriptProperties().setProperty('NOTE_REV', Date.now() + '.' + Math.floor(Math.random() * 1000)); }
function noteLine_(v, max) { // 글 다듬기(msgText_)에서 시트 수식 막음용 맨 앞 작은따옴표는 빼요(칸 단위로 다시 붙여요)
  return msgText_(v, max).replace(/^'(?=[=+\-@])/, '');
}
function noteClean_(n) {
  n = n || {};
  var id = String(n.id == null ? '' : n.id);
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,48}$/.test(id)) throw userErr_('id', '노트 번호(id) 모양이 맞지 않아요.');
  var date = String(n.date == null ? '' : n.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw userErr_('date', '날짜는 2026-12-03 모양이어야 해요.');
  var title = noteLine_(String(n.title == null ? '' : n.title).replace(/\n+/g, ' '), NOTE_MAX_TITLE);
  var src = Array.isArray(n.lines) ? n.lines : [];
  var lines = [];
  src.forEach(function (l) { if (String(l == null ? '' : l).trim()) lines.push(noteLine_(l, NOTE_MAX_LINE)); });
  if (!lines.length) throw userErr_('empty', '본문을 적어 주세요.');
  if (lines.length > NOTE_MAX_LINES) throw userErr_('long', '본문은 ' + NOTE_MAX_LINES + '줄까지예요.');
  var imgs = [];
  (Array.isArray(n.images) ? n.images : []).forEach(function (u) {
    u = String(u == null ? '' : u);
    if (!/^devnotes\/img\/[A-Za-z0-9][A-Za-z0-9._-]{0,60}\.(jpg|jpeg|png|webp)$/.test(u)) throw userErr_('image', '그림 경로가 맞지 않아요(devnotes/img/…).');
    imgs.push(u);
  });
  if (imgs.length > NOTE_MAX_IMG) throw userErr_('image', '그림은 ' + NOTE_MAX_IMG + '장까지예요.');
  var ver = String(n.ver == null ? '' : n.ver);
  if (ver && !/^\d{8}-\d{1,4}$/.test(ver)) ver = '';
  return { id: id, date: date, title: title, lines: lines, images: imgs, ver: ver };
}
function noteCell_(s) { return /^[=+\-@]/.test(s) ? "'" + s : s; }
function noteSend_(b) {
  var h = msgAdmin_(b.atk);
  msgRenew_(h);
  var n = noteClean_(b.note);
  if (msgOver_('note:d:' + msgBucket_('yyyyMMdd'), NOTE_DAY_CAP, 90000)) throw userErr_('rate', '오늘은 노트를 더 보낼 수 없어요(하루 ' + NOTE_DAY_CAP + '건).');
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var sh = noteSh_(), last = sh.getLastRow();
    if (last >= 2) {
      var ids = sh.getRange(2, 1, last - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === n.id) return { ok: true, dup: true, id: n.id, rev: noteRev_() }; // 이미 보냈어요
    }
    sh.appendRow([n.id, n.date, noteCell_(n.title), noteCell_(n.lines.join('\n')), n.images.join('\n'), n.ver, msgNow_()]);
    noteBump_();
  } finally { lock.releaseLock(); }
  return { ok: true, id: n.id, rev: noteRev_() };
}
function noteList_(b) {
  var rev = noteRev_();
  if (b && b.rev && String(b.rev) === rev) return { ok: true, same: true, rev: rev };
  if (msgOver_('note:lm:' + msgBucket_('yyyyMMddHHmm'), 300, 90)) throw userErr_('busy', '지금 사람이 많아요. 잠시 뒤에 다시 해 주세요.');
  var sh = noteSh_(), last = sh.getLastRow(), list = [];
  if (last >= 2) {
    var from = Math.max(2, last - NOTE_LIST_CAP + 1);
    sh.getRange(from, 1, last - from + 1, 7).getValues().forEach(function (v) {
      if (!String(v[0])) return;
      var d = v[1] instanceof Date ? Utilities.formatDate(v[1], TZ, 'yyyy-MM-dd') : String(v[1]);
      list.push({ id: String(v[0]), date: d, title: String(v[2]).replace(/^'(?=[=+\-@])/, ''), lines: String(v[3]).replace(/^'(?=[=+\-@])/, '').split('\n'), images: String(v[4]).split('\n').filter(String), ver: String(v[5]), t: msgMs_(v[6]) });
    });
  }
  list.sort(function (a, c) { return c.t - a.t; });
  return { ok: true, rev: rev, notes: list };
}
