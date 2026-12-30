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
 *   ※ 비밀번호가 들어가는 읽기는 주소 대신 본문으로도 받아요(2026-12-22): POST { action:'read', q:{ 위 GET 과 같은 칸들 }, dev }
 *     → 비밀번호가 주소·방문 기록에 남지 않아요. 화면은 POST { action:'msgCaps' } 로 「이 서버가 read 를 아는지」 먼저 묻고, 모르면 예전처럼 GET 으로 보내요.
 * 쓰기 (POST …/exec, 본문은 JSON 문자열, Content-Type: text/plain)
 * 우리 반 시간표 고치기 함께 쓰기(2026-12-02 추가, 예전 동작은 그대로) — 탭 「시간표수정」(저절로 만들어요)
 *   GET  ?action=ttGet&cls=초등-6-1&pin=교사또는관리자PIN   → { ok, cls, data:{overrides,places,manual}|null, at }
 *   POST { action:'ttSet', pin:교사또는관리자PIN, cls:'초등-6-1', data:{overrides,places,manual} }
 * 행사 자료(포스터·사진·영상 링크, 2026-12-02 추가) — 탭 「행사자료」(저절로 만들어요). 파일 자체는 학교 공유 드라이브에 두고 여기엔 링크만 적어요.
 *   GET  ?action=evtGet                          → 학생·모두 대상 + 오늘이 보이는 기간 안인 것만(공개)
 *   GET  ?action=evtGet&pin=교사또는관리자PIN      → + 교사 대상
 *   GET  ?action=evtGet&mode=admin&pin=관리자PIN   → 모든 줄(관리 화면용)
 *   POST { action:'evtSet', pin:관리자PIN, row:{id?,date,title,type,link,from,to,aud,ref} } / { action:'evtDelete', pin:관리자PIN, id }
 *   POST { action:'evtList', atk 또는 pin }      → 모든 줄(폰 관리자 앱용, 2026-12-05). evtSet·evtDelete 도 pin 대신 atk 를 받아요.
 *   링크는 드라이브 파일 ID(drive:…)·유튜브 ID(yt:…)·그림 주소(https, 열쇠 없는 것)로만 바꿔 저장해요.
 * 방문자 수(2026-12-02 추가, 비밀번호 없음·공개) — 탭 「방문」(기기·날짜 한 줄씩) + 「방문합계」(오늘·전체 숫자만, 저절로 만들어요)
 *   GET  ?action=visitHit&dev=기기번호   → { ok, v:1, today, total }  한 기기는 하루에 한 번만 세요(날짜는 서버가 한국 시간으로 정해요)
 *   GET  ?action=visitGet                → { ok, v:1, today, total }  숫자만
 *   기기번호는 기기가 만든 무작위 글자(이름·IP·쿠키 없음)예요. 이 탭에는 날짜·기기번호·기록 시각만 남아요.
 * 건의함 메시지(2026-12-03 추가; 화면 이름은 「메시지함」) — POST 전용 msg… 동작. 자세한 설명은 아래 「건의함 메시지」 절.
 * 개발자 노트(2026-12-03 추가) — POST 전용 note… 동작(noteSend 관리자 / noteList 누구나). 맨 아래 「개발자 노트」 절.
 * 선생님 프로그램 갤러리(2026-12-04 추가) — POST 전용 gallery… 동작(접수·승인·비공개·삭제·주의사항판). 맨 아래 「선생님 프로그램 갤러리」 절.
 * 앱 의견(2026-12-07 추가) — msgFeedback(누구나, 이름표 없이) · msgAdminFbAct(atk). 결과는 msgAdminList 의 fb 칸. 「앱 의견」 절. 탭 「앱의견」.
 * 상황판 원격 제어(2026-12-05 추가) — ctlGet(공개 읽기) · ctlSet(atk) · ctlNotify(atk, 메일 알림). 맨 아래 「상황판 원격 제어」·「메일 알림」 절.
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
var FAIL_LIMIT = 15, FAIL_WINDOW_SEC = 900; // 한 기기가 15분 동안 PIN을 15번 틀리면 그 기기만 15분 잠금
var FAIL_GLOBAL_LIMIT = 200; // 모든 기기를 합쳐 15분에 200번 틀리면(기계로 마구 넣는 경우) 잠깐 모두 막아요. 최근에 맞게 넣은 기기는 계속 돼요
var PIN_NEW_MIN = 8, PIN_NEW_MAX = 32; // 새로 정하거나 바꾸는 관리자 번호의 길이(2026-12-22). 이미 정해 둔 짧은 번호로 들어오는 것은 그대로 받아요(checkPin_ 은 길이를 보지 않아요)
var REQ_DEV_ = ''; // 이번 요청을 보낸 기기 표시(난수, doGet·doPost 가 채움). 틀린 횟수를 기기별로 세는 데만 써요

/* ───────────── 시트 메뉴 · 처음 설정 ───────────── */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('정문소식')
    .addItem('비밀번호(PIN) 설정', 'setup')
    .addItem('메시지 관리자 PIN 설정', 'msgSetup')
    .addItem('메시지 관리자 로그인 모두 끊기', 'msgRevokeAll')
    .addItem('갤러리 GitHub 토큰 넣기', 'galSetToken')
    .addItem('갤러리 GitHub 연결 확인', 'galCheckToken')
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
  var t = askPin_(ui, '교사용 비밀번호', '교실 상황판에서 「교사용」 소식을 볼 때 쓰는 비밀번호예요.\n숫자 4~12자리(6자리 이상 권장).', 4);
  if (t === null) return;
  var a = askPin_(ui, '관리자 비밀번호', '안내를 추가·고치·지울 때 쓰는 비밀번호예요.\n상황판 「관리」 화면에 들어갈 때 넣는 번호예요(서버가 확인해요).\n' + PIN_NEW_MIN + '~' + PIN_NEW_MAX + '자리로 정해 주세요. 숫자만 써도 되고 영어 글자를 섞어도 돼요(대문자·소문자를 구별해요).\n숫자만 쓰면 교실 화면의 숫자판으로 누를 수 있어요. 교사용과는 달라야 해요.', PIN_NEW_MIN, true);
  if (a === null) return;
  if (a === t) { ui.alert('관리자 비밀번호는 교사용과 달라야 해요. 다시 실행해 주세요.'); return; }
  PropertiesService.getScriptProperties().setProperties({ TEACHER_PIN: t, ADMIN_PIN: a });
  ensureSheet_();
  clearCache_();
  ui.alert('저장했어요.\n이제 [배포 → 새 배포 → 웹 앱]으로 배포하고, 나온 주소(…/exec)를 상황판 관리자 화면에 붙여 넣으세요.');
}

function askPin_(ui, title, msg, min, alnum) {
  min = min || 4;
  while (true) {
    var r = ui.prompt(title, msg, ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) return null;
    var v = String(r.getResponseText() || '').trim();
    if (alnum ? pinNewOk_(v, min) : (/^\d{4,12}$/.test(v) && v.length >= min)) return v;
    ui.alert(alnum ? '숫자나 영어 글자로 ' + min + '~' + PIN_NEW_MAX + '자리를 넣어 주세요(띄어쓰기·기호는 안 돼요).' : '숫자 ' + min + '~12자리로 넣어 주세요.');
  }
}
/** 새로 정하는 관리자 번호 검사: 숫자·영어 글자만, min(기본 8)~32자리. 번호 자체는 어디에도 기록하지 않아요. */
function pinNewOk_(v, min) {
  v = String(v == null ? '' : v);
  return /^[A-Za-z0-9]+$/.test(v) && v.length >= (min || PIN_NEW_MIN) && v.length <= PIN_NEW_MAX;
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
  REQ_DEV_ = devKey_(p.dev);
  try {
    return out_(getRoute_(p), cb);
  } catch (err) {
    return out_({ ok: false, error: err.code || 'server', message: String(err.message || err) }, cb);
  }
}

/** 읽기 한 곳(2026-12-22): 주소로 온 것(doGet)과 본문으로 온 것(doPost 의 action:'read')이 같은 길을 가요. 돌려주는 값은 예전 doGet 과 똑같아요. */
function getRoute_(p) {
  if (p.action === 'ttGet') return ttGet_(p);
  if (p.action === 'evtGet') return evtGet_(p);
  if (p.action === 'visitHit') return visitHit_(p);
  if (p.action === 'visitGet') return visitGet_();
  if (p.action === 'msgVisitPush') { var vq = galJson_(String(p.q || '').slice(0, 3000), {}); return msgRoute0_({ action: 'msgVisitPush', school: vq.school, dev: vq.dev, days: vq.days }); } // 학교별 방문 횟수: 본문 보내기가 막힌 기기의 다른 길(정문은 쓰지 않아요)
  if (p.action === 'ctlGet') return ctlRoute_({ action: 'ctlGet', rev: p.rev, school: p.school, srev: p.srev }); // 상황판 원격 제어 읽기(공개, 비밀 없는 값만). school·srev 는 허브(2026-12-07)
  var mode = String(p.mode || 'student');
  var conf = readSettings_();
  var opts = { course: normCourseList_(p.course || conf['학교과정필터'] || '전체')[0] || '전체', days: clampDays_(p.days || conf['표시일수']) };
  if (mode === 'student') return cachedList_('student', opts);
  if (mode === 'teacher') {
    var who = checkPin_(p.pin, ['TEACHER_PIN', 'ADMIN_PIN']);
    if (!who) return { ok: false, error: 'pin', message: '비밀번호가 맞지 않아요.' };
    return cachedList_('teacher', opts);
  }
  if (mode === 'admin') {
    if (!checkPin_(p.pin, ['ADMIN_PIN'])) return { ok: false, error: 'pin', message: '관리자 비밀번호가 맞지 않아요.' };
    var res = buildList_('admin', opts);
    res.sheetUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl() + '#gid=' + getSheet_().getSheetId();
    res.courses = COURSES; res.kinds = KINDS;
    return res;
  }
  return { ok: false, error: 'mode', message: 'mode 는 student, teacher, admin 중 하나예요.' };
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
  REQ_DEV_ = devKey_(body.dev);
  try {
    if (body.action === 'feedback') body.action = 'msgFeedback'; // 앱 의견의 다른 이름(2026-12-07) — PIN 확인으로 흘러가지 않게 맨 앞에서 바꿔요
    if (body.action === 'msgFeedback' && body.app === ERR_APP) return out_(errReport_(body)); // 코드 오류 자동 수집(2026-12-22): 「오류수집」 탭에 따로(파일 끝)
    if (/^(msg|note|gallery)/.test(String(body.action || ''))) return out_(msgRoute_(body));
    if (/^ctl/.test(String(body.action || ''))) return out_(ctlRoute_(body)); // 상황판 원격 제어·메일 알림(2026-12-05)
    if (/^hub/.test(String(body.action || ''))) return out_(hubRoute_(body)); // 통합 관리 허브(2026-12-07): 관리자 열쇠(atk) 필수
    if (body.action === 'ttSet') return out_(ttSet_(body));
    if (body.action === 'read') { // 비밀번호가 들어가는 읽기를 본문으로(2026-12-22): q 는 GET 주소에 붙이던 칸 그대로. 비밀번호 확인·틀린 횟수 세기는 getRoute_ 안에서 예전과 똑같이 해요
      var q = {}, src = body.q && typeof body.q === 'object' && !Array.isArray(body.q) ? body.q : {};
      Object.keys(src).slice(0, 20).forEach(function (k) { if (k !== 'callback' && src[k] != null && typeof src[k] !== 'object') q[k] = String(src[k]).slice(0, 200); });
      return out_(getRoute_(q));
    }
    if (!adminAuth_(body)) return out_({ ok: false, error: 'pin', message: '관리자 비밀번호가 맞지 않아요.' });
    if (body.action === 'adminList') return out_(adminListRes_()); // 폰 관리자 앱: 정문소식 전체 목록(atk 또는 PIN, 본문으로만)
    if (body.action === 'evtList') return out_(evtAdminRes_()); // 폰 관리자 앱: 행사 자료 전체 목록(atk 또는 PIN, 본문으로만, 2026-12-05)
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
      else throw userErr_('action', 'action 은 add, addMany, batchAdd, update, delete, evtSet, evtDelete, adminList, evtList 중 하나예요.');
      SpreadsheetApp.flush();
      clearCache_();
      return out_(res);
    } finally { lock.releaseLock(); }
  } catch (err) {
    return out_({ ok: false, error: err.code || 'server', message: String(err.message || err) });
  }
}

/** 정문소식·행사자료 관리 인증: 폰 관리자 앱의 로그인 열쇠(atk)가 있으면 그것으로, 없으면 기존처럼 ADMIN_PIN. (열쇠가 틀리면 PIN 으로 넘어가지 않고 'auth' 오류) */
function adminAuth_(b) {
  if (b && b.atk) { var h = msgAdmin_(b.atk); msgRenew_(h); return 'atk'; }
  return checkPin_(b && b.pin, ['ADMIN_PIN']);
}
function adminListRes_() {
  var res = buildList_('admin', { course: '전체', days: MAX_DAYS });
  res.sheetUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl() + '#gid=' + getSheet_().getSheetId();
  res.courses = COURSES; res.kinds = KINDS; res.max = { title: 100, text: MAX_TEXT, place: 100, dept: 30 };
  return res;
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

/** 기기 표시를 캐시 열쇠로 쓸 수 있게 다듬어요. 옛 화면(표시를 안 보냄)은 모두 'old' 한 칸을 같이 써요. */
function devKey_(d) { d = String(d == null ? '' : d); return /^[a-z0-9]{16,40}$/.test(d) ? d : 'old'; }

/** 틀린 횟수 문지기(2026-12-05): 기기별로 세요. 누가 일부러 틀려도 다른 선생님 기기는 잠기지 않아요.
 *  - 기기별: FAIL_LIMIT 번 틀리면 그 기기만 15분 잠금
 *  - 전체: FAIL_GLOBAL_LIMIT 번 틀리면 잠깐 모두 막되, 최근 6시간 안에 맞게 넣은 기기는 그대로 통과
 *  - 틀릴수록 답을 조금씩 늦게 줘요(기계로 빨리 넣지 못하게)
 *  ns: 'pin'(소식·시간표·통계) 또는 'msg'(메시지함 로그인) */
function failGate_(ns, limit) {
  limit = limit || FAIL_LIMIT;
  var cache = CacheService.getScriptCache(), dev = REQ_DEV_ || 'old';
  var got = cache.getAll([ns + 'fail:' + dev, ns + 'fail:all', ns + 'ok:' + dev]);
  var mine = +(got[ns + 'fail:' + dev] || 0), all = +(got[ns + 'fail:all'] || 0), trusted = !!got[ns + 'ok:' + dev];
  if (mine >= limit) throw userErr_('locked', '이 기기에서 비밀번호를 여러 번 틀려서 15분 동안 잠겼어요. 잠시 뒤에 다시 해 주세요.');
  if (all >= FAIL_GLOBAL_LIMIT) failAlert_(cache); // 전체 한도에 닿았어요 → 관리자에게 메일(하루 한 통, 실패해도 조용히)
  if (all >= FAIL_GLOBAL_LIMIT && !trusted) throw userErr_('locked', '비밀번호를 틀린 요청이 너무 많아서 잠깐 막았어요. 15분 뒤에 다시 해 주세요.');
  return { cache: cache, dev: dev, mine: mine, all: all, ns: ns };
}
function failMiss_(g) {
  try { g.cache.put(g.ns + 'fail:' + g.dev, String(g.mine + 1), FAIL_WINDOW_SEC); g.cache.put(g.ns + 'fail:all', String(g.all + 1), FAIL_WINDOW_SEC); } catch (e) {}
  if (g.all + 1 >= FAIL_GLOBAL_LIMIT) failAlert_(g.cache);
  try { Utilities.sleep(Math.min(3000, 300 * (g.mine + 1))); } catch (e) {}
}
/** 전체 한도(15분에 FAIL_GLOBAL_LIMIT 번 틀림)에 닿으면 관리자에게 알림 메일 한 통(2026-12-22).
 *  - 하루(한국 날짜)에 한 통만: 캐시 표시(6시간)로 먼저 거르고, 잠금 안에서 스크립트 속성 FAIL_ALERT_DAY 를 확인해요.
 *  - 받는 주소: 스크립트 속성 NOTIFY_EMAIL, 없으면 이 웹 앱을 배포한 계정(ntfTo_). 주소는 코드에 적지 않아요.
 *  - 메일에는 시각과 「틀린 요청이 많았다」는 사실만 넣어요. 넣은 번호·기기 표시·IP 는 넣지 않아요(서버도 번호를 기록하지 않아요).
 *  - 메일 알림 켜기/끄기(NOTIFY_ON)와 상관없이 보내요(보안 알림). 메일이 실패해도 비밀번호 확인은 그대로 돼요. */
function failAlert_(cache) {
  try {
    cache = cache || CacheService.getScriptCache();
    if (cache.get('failalert')) return;
    var day = Utilities.formatDate(new Date(), TZ, 'yyyyMMdd'), props = PropertiesService.getScriptProperties();
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(2000)) return;
    try {
      if (props.getProperty('FAIL_ALERT_DAY') === day) { try { cache.put('failalert', '1', 21600); } catch (e) {} return; }
      props.setProperty('FAIL_ALERT_DAY', day); // 먼저 적어요: 메일이 실패해도 같은 날 되풀이하지 않게
      try { cache.put('failalert', '1', 21600); } catch (e) {}
    } finally { lock.releaseLock(); }
    var to = ntfTo_(); if (!to) return;
    MailApp.sendEmail({
      to: to, name: '정문 상황판',
      subject: '[정문 상황판] 비밀번호를 틀린 요청이 너무 많아요(자동 잠금 작동)',
      body: ['선생님, 상황판 서버가 알려 드려요.', '',
        Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm') + ' 무렵, 15분 동안 비밀번호를 틀린 요청이 ' + FAIL_GLOBAL_LIMIT + '번을 넘었어요.',
        '누군가 번호를 마구 넣어 보고 있을 수 있어요. 서버가 15분 동안 새 기기의 시도를 막았고, 최근에 맞게 들어온 선생님 기기는 그대로 쓸 수 있어요.', '',
        '해 두면 좋은 일', '· 관리자 번호가 8자리보다 짧으면 시트 메뉴 [정문소식 → 비밀번호(PIN) 설정]에서 8자리 이상으로 바꿔요.',
        '· 걱정되면 시트 메뉴 [정문소식 → 메시지 관리자 로그인 모두 끊기]를 눌러 로그인된 기기를 모두 끊어요.', '',
        '(이 메일은 하루에 한 통만 보내요. 넣은 번호나 기기 정보는 서버에 남기지 않아서 메일에도 없어요.)'].join('\n')
    });
  } catch (e) {}
}
function failHit_(g) {
  try { if (g.mine) g.cache.remove(g.ns + 'fail:' + g.dev); if (g.dev !== 'old') g.cache.put(g.ns + 'ok:' + g.dev, '1', 21600); } catch (e) {}
}

function checkPin_(pin, keys) {
  var gate = failGate_('pin');
  var props = PropertiesService.getScriptProperties();
  var given = String(pin == null ? '' : pin).trim();
  var hasAny = false;
  for (var i = 0; i < keys.length; i++) {
    var want = props.getProperty(keys[i]);
    if (!want) continue;
    hasAny = true;
    if (given && safeEq_(given, want)) { failHit_(gate); return keys[i]; }
  }
  if (!hasAny) throw userErr_('nopin', '아직 비밀번호가 설정되지 않았어요. 시트 메뉴 [정문소식 → 비밀번호(PIN) 설정]을 먼저 해 주세요.');
  failMiss_(gate);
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
    return evtAdminRes_();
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

function evtAdminRes_() {
  var all = evtRows_().map(function (r) { var o = evtPublic_(r); o.by = r.by; o.at = r.at; return o; });
  all.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  return { ok: true, kind: 'evt', mode: 'admin', today: ymd_(new Date()), count: all.length, items: all, types: EVT_TYPES };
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


/* ───────────── 폰 관리자 앱 「통계」(읽기 전용, atk) — 2026-12-05 추가 ─────────────
 * POST { action:'msgAdminStats', atk, days:1|7|30, date?:'2026-12-24' } → 숫자만(이름·번호 단위 기록은 내보내지 않아요). 시트를 만들거나 고치지 않아요.
 *   visits : 방문합계 탭(오늘·전체·날짜별 기기 수)       cls/feat/daily : 반통계 탭(반별 사용 분·방문·활동, 기능별 열기 횟수, 날짜별)
 *   date   : 그날 하루만(2026-12-30 추가). 응답에 date 가 함께 가요. first = 방문을 세기 시작한 날
 *   gal    : 에이랩 접수 상태별 건수(대기·게시·반려·비공개)와 기간 안에 올라온 건수
 * 반통계 탭이 이 시트에 없으면(통계 웹 앱이 다른 시트를 쓰면) cls 는 비어 있어요 → 앱이 「아직 모인 통계가 없어요」로 보여 줘요. */
var ASTAT_SHEET = '반통계', ASTAT_SCAN = 8000;
function astatDay_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v == null ? '' : v).trim(); }
/** 하루 고르기: 'YYYY-MM-DD' 이고 오늘까지면 그 날짜, 비어 있으면 '' (msgAdminStats · hubVisits) */
function dayPick_(v, today) {
  if (v == null || v === '') return '';
  var d = hubYmd_(v); if (!d || d > today) throw userErr_('date', '날짜를 다시 골라 주세요(오늘까지만 볼 수 있어요).');
  return d;
}
/** 통계 줄 읽기: 기간은 끝에서 scan 줄, 하루(day)는 날짜 칸만 훑어 그날 줄이 있는 곳만 읽어요(오래된 날도 빠지지 않게) */
function dayRows_(sh, scan, cols, day) {
  var last = sh.getLastRow(), a = Math.max(2, last - scan + 1), z = last;
  if (last < 2) return [];
  if (day) {
    a = 0; sh.getRange(2, 1, last - 1, 1).getValues().forEach(function (r, i) { if (astatDay_(r[0]) === day) { a = a || i + 2; z = i + 2; } });
    if (!a) return [];
  }
  return sh.getRange(a, 1, z - a + 1, cols).getValues();
}
function msgAdminStats_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var days = parseInt(b.days, 10); days = days >= 30 ? 30 : days >= 7 ? 7 : 1;
  var ss = SpreadsheetApp.getActiveSpreadsheet(), now = Date.now();
  var today = Utilities.formatDate(new Date(now), TZ, 'yyyy-MM-dd'), from = Utilities.formatDate(new Date(now - (days - 1) * 86400000), TZ, 'yyyy-MM-dd');
  var day = dayPick_(b.date, today), to = day || today; if (day) { days = 1; from = day; }
  var out = { ok: true, v: 1, days: days, today: today, from: from, now: now };
  if (day) out.date = day;
  // 방문
  var vs = ss.getSheetByName(VISIT_SUM), vis = { has: false, today: 0, total: 0, sum: 0, days: [] };
  if (vs && vs.getLastRow() >= 2 && String(vs.getRange(2, 1).getValue()) === '전체') {
    vis.has = true; vis.total = Number(vs.getRange(2, 2).getValue()) || 0;
    var last = vs.getLastRow();
    if (last >= 5) {
      var f0 = day ? 5 : Math.max(5, last - 59), vals = vs.getRange(f0, 1, last - f0 + 1, 2).getValues();
      out.first = astatDay_(vs.getRange(5, 1).getValue());
      vals.forEach(function (r) { var d = astatDay_(r[0]), n = Number(r[1]) || 0; if (d === today) vis.today = n; if (d >= from && d <= to) { vis.days.push({ d: d, n: n }); vis.sum += n; } });
    }
  }
  out.visits = vis;
  // 반통계(집계만)
  var cs = ss.getSheetByName(ASTAT_SHEET), cls = {}, feat = {}, daily = {}, tot = { min: 0, v: 0, act: 0, dl: 0 }, hasCls = false;
  if (cs && cs.getLastRow() >= 2) {
    dayRows_(cs, ASTAT_SCAN, 10, day).forEach(function (r) {
      var d = astatDay_(r[0]); if (d < from || d > to) return;
      hasCls = true;
      var c = String(r[1]).trim() || '반미설정', m = Number(r[3]) || 0, v = Number(r[9]) || 0, a = Number(r[6]) || 0, dl = Number(r[8]) || 0;
      var o = cls[c] || (cls[c] = { c: c, min: 0, v: 0, act: 0 }); o.min += m; o.v += v; o.act += a;
      var dd = daily[d] || (daily[d] = { d: d, min: 0, v: 0 }); dd.min += m; dd.v += v;
      tot.min += m; tot.v += v; tot.act += a; tot.dl += dl;
      var f = {}; try { f = JSON.parse(r[5] || '{}') || {}; } catch (e) { f = {}; }
      Object.keys(f).forEach(function (k) { feat[k] = (feat[k] || 0) + (Number(f[k]) || 0); });
    });
  }
  out.cls = Object.keys(cls).map(function (k) { return cls[k]; }).sort(function (x, y) { return y.min - x.min; }).slice(0, 40);
  out.feat = feat; out.tot = tot; out.hasCls = hasCls;
  out.daily = Object.keys(daily).sort().map(function (k) { return daily[k]; });
  // 에이랩(접수 상태별 건수)
  var rows = galRows_(), g = { wait: 0, pub: 0, rej: 0, hide: 0, up: 0 };
  rows.forEach(function (o) {
    if (o.status === GAL_ST.wait) g.wait++; else if (o.status === GAL_ST.pub) g.pub++; else if (o.status === GAL_ST.rej) g.rej++; else if (o.status === GAL_ST.hide) g.hide++;
    var at = String(o.at || '').slice(0, 10); if (o.status !== GAL_ST.del && at >= from && (!day || at === day)) g.up++;
  });
  out.gal = g;
  return out;
}

/* ───────────── 건의함 메시지(사용자 ↔ 관리자) — 2026-12-03 추가 ─────────────
 * 탭: 「메시지」(글 한 줄씩) · 「메시지사용자」(기기 이름표) · 「메시지세션」(관리자 로그인 기기). 모두 저절로 만들어요. 손으로 지우지 마세요.
 * 모든 동작은 POST { action:'msg…', … } 로만 받아요(열쇠가 주소에 남지 않게). 읽기·관리는 열쇠(token)가 있어야 해요.
 *   사용자(교직원·학급): 기기가 만든 무작위 열쇠(token, 서버에는 해시만 저장)
 *     msgHello {token,name,kind:'staff'|'class'}   이름(반) 정하기·바꾸기
 *     msgSend  {token,text}                        관리자에게 건의·메시지 보내기(한도 있음)
 *     msgMine  {token,rev?}                        내 대화만(내 글 + 관리자 답장 + 전체 공지). rev 가 같으면 {same:true}
 *     msgRead  {token}                             내 건의함을 열어 봤다고 표시(관리자에게 「읽음」)
 *   관리자: msgLogin {pin,label} → 서버가 만든 로그인 열쇠(atk, 7일 · 2026-12-22 에 30일에서 줄임)를 줘요. PIN 은 저장되지 않아요.
 *     msgLogout {atk} · msgAdminPoll {atk,rev?} · msgAdminList {atk}
 *     msgAdminAct {atk,op:'read'|'unread'|'ack'|'archive'|'unarchive'|'delete',ids:[…]}
 *     msgAdminSend {atk,to:'uid'|'*',text,re?}     특정 사용자 또는 전체 공지
 * 관리자 PIN: 스크립트 속성 MSG_PIN(메뉴 「메시지 관리자 PIN 설정」, 새로 정할 때는 8자리 이상)이 있으면 그것, 없으면 ADMIN_PIN. */
var MSG_SHEET = '메시지', MSGU_SHEET = '메시지사용자', MSGS_SHEET = '메시지세션';
var MSG_HEADERS = ['id', 'uid', '방향', '시각', '내용', '관리자읽음', '확인', '사용자읽음', '보관', '삭제', '답장대상', '공지', '학교']; // 학교(13열, 2026-12-07 허브): 비면 jeongmun
var MSGU_HEADERS = ['uid', '해시', '이름', '종류', '만든때', '마지막', '학교']; // 학교(7열, 2026-12-07 허브): 비면 jeongmun
var MSGS_HEADERS = ['해시', '만든때', '만료', '기기이름'];
var MSG_MAX_USER = 500, MSG_MAX_ADMIN = 1000, MSG_NAME_MAX = 20;
var MSG_HOUR_CAP = 6, MSG_DAY_CAP = 20, MSG_MIN_CAP = 30, MSG_HELLO_HOUR = 10, MSG_HELLO_MIN = 20, MSG_USERS_CAP = 400;
var MSG_SESSION_DAYS = 7, MSG_LIST_CAP = 400, MSG_SCAN_CAP = 3000;
var MSG_LOGIN_FAIL_LIMIT = 8, MSG_LOGIN_FAIL_SEC = 900;
var MSG_BAD = ['시발', '씨발', '씨바', '시바', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '개새끼', '새끼야', '좆', '존나', '지랄', '꺼져', '섹스', '야동', '니애미', '느금마', '엿먹어'];


function msgSetup() { // 시트 메뉴: 메시지 관리자 PIN
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('메시지 관리자 PIN', '메시지함(예전 이름 건의함) 메시지를 읽고 답장하고 개발자 노트를 보내는 관리자 PIN이에요(' + PIN_NEW_MIN + '~' + PIN_NEW_MAX + '자리, 숫자만 써도 되고 영어 글자를 섞어도 돼요).\n상황판 「관리」 비밀번호와 다르게 하세요.\n비우고 확인하면 PIN을 지우고 관리자 비밀번호(ADMIN_PIN)를 써요.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var v = String(r.getResponseText() || '').trim(), props = PropertiesService.getScriptProperties();
  if (!v) { props.deleteProperty('MSG_PIN'); msgRevokeAll(); ui.alert('MSG_PIN 을 지웠어요. 이제 관리자 비밀번호(ADMIN_PIN)로 로그인해요. 로그인 기기는 모두 끊었어요.'); return; }
  if (!pinNewOk_(v)) { ui.alert('숫자나 영어 글자로 ' + PIN_NEW_MIN + '~' + PIN_NEW_MAX + '자리를 넣어 주세요(띄어쓰기·기호는 안 돼요).'); return; }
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
function msgSh_() { return hubHead_(msgSheet_(MSG_SHEET, MSG_HEADERS, [1, 2, 3, 5, 9, 10, 11, 12, 13]), MSG_HEADERS); }
function msgUSh_() { return hubHead_(msgSheet_(MSGU_SHEET, MSGU_HEADERS, [1, 2, 3, 4, 7]), MSGU_HEADERS); }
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
  var res = msgRoute0_(b);
  // 학교 나누기(2026-12-07, docs/multischool-api.md 4-2): school 을 보낸 요청에는 같은 값을 돌려줘요(보드가 「서버가 학교를 안다」고 확인)
  if (res && res.ok && b && b.school != null && b.school !== '' && HUB_SCHOOL_RE.test(String(b.school)) && /^msg(Hello|Send|Mine|Read|Feedback)$/.test(String(b.action))) res.school = String(b.school);
  return res;
}
/** 사용자 찾기 + 학교 확인: school 을 보냈는데 그 기기가 다른 학교로 등록돼 있으면 없는 것으로 봐요(학교끼리 섞이지 않게). */
function msgUserIn_(b) {
  var u = msgUserBy_(b.token);
  if (u && b.school != null && b.school !== '' && u.school !== hubSchool_(b.school)) return null;
  return u;
}
function msgRoute0_(b) {
  try {
    var a = String(b.action);
    if (a === 'msgCaps') return { ok: true, caps: { read: 1, pinMin: PIN_NEW_MIN, sessDays: MSG_SESSION_DAYS } }; // 이 서버가 아는 것(비밀 없음, 누구나). 화면이 「read 를 본문으로 보내도 되나」 확인하는 데 써요(2026-12-22)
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
    if (a === 'msgAdminStats') return msgAdminStats_(b);
    if (a === 'msgVisitPush') return visPush_(b);        // 학교별 방문 횟수 보내기(누구나, 2026-12-29, 파일 끝). 정문은 쓰지 않아요
    if (a === 'msgFeedback') return msgFeedback_(b);      // 앱 의견 보내기(누구나, 2026-12-07)
    if (a === 'msgAdminFbAct') return msgAdminFbAct_(b);  // 앱 의견 읽음·지우기(관리자)
    if (a === 'noteSend') return noteSend_(b);
    if (a === 'noteList') return noteList_(b);
    if (/^gallery/.test(a)) return galRoute_(b);
    throw userErr_('action', '모르는 동작이에요.');
  } catch (err) {
    return { ok: false, error: err.code || 'server', message: String(err.message || err) };
  }
}

/* ── 사용자 ── */
function msgUserRows_() {
  var sh = msgUSh_(), last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 7).getValues().map(function (v, i) { return { r: i + 2, uid: String(v[0]), th: String(v[1]), name: String(v[2]), kind: String(v[3]), made: msgMs_(v[4]), last: msgMs_(v[5]), school: hubSchoolOf_(v[6]) }; });
}
function msgUserBy_(token) {
  var th = msgHash_(msgTok_(token)), cache = CacheService.getScriptCache();
  var rows = msgUserRows_();
  for (var i = 0; i < rows.length; i++) if (rows[i].th === th) return rows[i];
  return null;
}
function msgHello_(b) {
  var token = msgTok_(b.token), name = msgName_(b.name), kind = b.kind === 'class' ? 'class' : 'staff';
  var school = b.school == null || b.school === '' ? '' : hubSchool_(b.school); // 학교(허브, 2026-12-07): 안 보내면 그대로(새 기기는 jeongmun)
  if (msgOver_('msg:hm:' + msgBucket_('yyyyMMddHHmm'), MSG_HELLO_MIN, 90)) throw userErr_('busy', '지금 사람이 많아요. 잠시 뒤에 다시 해 주세요.');
  if (msgOver_('msg:hh:' + msgHash_(token).slice(0, 16) + ':' + msgBucket_('yyyyMMddHH'), MSG_HELLO_HOUR, 3700)) throw userErr_('rate', '이름을 너무 자주 바꿨어요. 잠시 뒤에 다시 해 주세요.');
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var u = msgUserBy_(token), sh = msgUSh_();
    if (u) { sh.getRange(u.r, 3, 1, 2).setValues([[name, kind]]); if (school) sh.getRange(u.r, 7).setValue(hubCell_(school)); }
    else {
      if (msgUserRows_().length >= MSG_USERS_CAP) throw userErr_('full', '등록할 수 있는 기기가 가득 찼어요. 선생님께 알려 주세요.');
      var th = msgHash_(token);
      sh.appendRow([th.slice(0, 12), th, name, kind, msgNow_(), msgNow_(), hubCell_(school)]);
    }
    msgBump_();
  } finally { lock.releaseLock(); }
  return { ok: true, name: name, kind: kind, rev: msgRev_() };
}
function msgRows_() {
  var sh = msgSh_(), last = sh.getLastRow();
  if (last < 2) return [];
  var from = Math.max(2, last - MSG_SCAN_CAP + 1);
  return sh.getRange(from, 1, last - from + 1, 13).getValues().map(function (v, i) {
    return { r: from + i, id: String(v[0]), uid: String(v[1]), dir: String(v[2]), t: msgMs_(v[3]), text: String(v[4]).replace(/^'(?=[=+\-@])/, ''), aRead: msgMs_(v[5]), ack: msgMs_(v[6]), uRead: msgMs_(v[7]), arch: String(v[8]) === 'Y', del: String(v[9]) === 'Y', re: String(v[10]), bc: String(v[11]) === 'Y', school: hubSchoolOf_(v[12]) };
  });
}
function msgNewId_() { return 'M' + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') + Math.floor(Math.random() * 46656).toString(36); }
function msgAppend_(o) {
  var id = msgNewId_();
  msgSh_().appendRow([id, o.uid, o.dir, msgNow_(), o.text, '', '', '', '', '', o.re || '', o.bc ? 'Y' : '', hubCell_(o.school)]);
  return id;
}
function msgSend_(b) {
  var token = msgTok_(b.token), text = msgText_(b.text, MSG_MAX_USER);
  if (msgBad_(text)) throw userErr_('bad', '이 말은 보낼 수 없어요. 다른 말로 써 주세요.');
  var u = msgUserIn_(b);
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
    id = msgAppend_({ uid: u.uid, dir: 'in', text: text, school: u.school });
    msgUSh_().getRange(u.r, 6).setValue(msgNow_());
    msgBump_();
  } finally { lock.releaseLock(); }
  try { cache.put(dk, '1', 600); } catch (e) {}
  ntfEvent_('msg'); // 선생님 메일 알림(숫자만, 10분 묶음 · 실패해도 접수는 그대로)
  return { ok: true, id: id, rev: msgRev_() };
}
function msgPubMsg_(m) { return { id: m.id, dir: m.dir, t: m.t, text: m.text, ack: m.ack || 0, uRead: m.uRead || 0, bc: m.bc ? 1 : 0, re: m.re }; }
function msgMine_(b) {
  var token = msgTok_(b.token);
  var rev = msgRev_();
  if (b.rev && String(b.rev) === rev) return { ok: true, same: true, rev: rev };
  var u = msgUserIn_(b);
  if (!u) return { ok: true, rev: rev, registered: false, msgs: [] };
  var list = msgRows_().filter(function (m) { return !m.del && ((m.uid === u.uid) || (m.bc && m.school === u.school && m.t >= u.made - 60000)); }).map(msgPubMsg_); // 전체 공지는 같은 학교 것만(둘 다 비면 jeongmun)
  list.sort(function (a, c) { return a.t - c.t; });
  if (list.length > 200) list = list.slice(list.length - 200);
  return { ok: true, rev: rev, registered: true, name: u.name, kind: u.kind, msgs: list };
}
function msgRead_(b) {
  msgTok_(b.token);
  var u = msgUserIn_(b);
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
  var gate = failGate_('msg', MSG_LOGIN_FAIL_LIMIT); // 기기별로 세요(checkPin_ 과 같은 문지기)
  var want = msgAdminPin_();
  if (!want) throw userErr_('nopin', '아직 비밀번호가 설정되지 않았어요. 시트 메뉴 [정문소식 → 비밀번호(PIN) 설정]을 먼저 해 주세요.');
  var given = String(b.pin == null ? '' : b.pin).trim();
  if (!given || !safeEq_(given, want)) {
    failMiss_(gate);
    return { ok: false, error: 'pin', message: '비밀번호가 맞지 않아요.' };
  }
  failHit_(gate);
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
  var exp = msgRenew_(h); // 쓸 때마다 열쇠 기간을 MSG_SESSION_DAYS(7일)로 늘려요(하루에 한 번만 시트에 써요). 비밀번호 확인은 로그인 때만 해요.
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
  var only = b.school == null || b.school === '' ? '' : hubSchool_(b.school); // 허브: 학교 하나만 보기(안 보내면 모두 — 폰 관리자 앱은 그대로)
  var users = {}, rows = msgRows_().filter(function (m) { return !m.del && (!only || m.school === only); });
  msgUserRows_().forEach(function (u) { users[u.uid] = { name: u.name, kind: u.kind, made: u.made, last: u.last, school: u.school }; });
  rows.sort(function (a, c) { return a.t - c.t; });
  if (rows.length > MSG_LIST_CAP) rows = rows.slice(rows.length - MSG_LIST_CAP);
  var unread = 0;
  var msgs = rows.map(function (m) {
    if (m.dir === 'in' && !m.aRead && !m.arch) unread++;
    return { id: m.id, uid: m.uid, dir: m.dir, t: m.t, text: m.text, aRead: m.aRead, ack: m.ack, uRead: m.uRead, arch: m.arch ? 1 : 0, re: m.re, bc: m.bc ? 1 : 0, school: m.school };
  });
  var fbl = { fb: [], fbUnread: 0 };
  try { fbl = fbAdminList_(only); } catch (e) {} // 앱 의견(2026-12-07): 실패해도 메시지 목록은 그대로
  return { ok: true, rev: msgRev_(), unread: unread, users: users, msgs: msgs, fb: fbl.fb, fbUnread: fbl.fbUnread, now: Date.now() };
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
  var bcSchool = b.school == null || b.school === '' ? HUB_DEFAULT : hubSchool_(b.school); // 전체 공지를 받을 학교(허브). 안 보내면 jeongmun
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  var id;
  try {
    var bc = to === '*', toSchool = bcSchool;
    if (!bc) {
      var tu = null; msgUserRows_().forEach(function (u) { if (u.uid === to) tu = u; });
      if (!tu) throw userErr_('to', '받는 사람을 찾지 못했어요.');
      toSchool = tu.school;
    }
    var re = /^M[0-9a-z]{6,30}$/.test(String(b.re || '')) ? String(b.re) : '';
    id = msgAppend_({ uid: bc ? '*' : to, dir: 'out', text: text, re: re, bc: bc, school: toSchool });
    if (re) { // 답장한 글은 확인·읽음으로 처리
      var sh = msgSh_(), now = msgNow_();
      msgRows_().forEach(function (m) { if (m.id === re && m.dir === 'in') { if (!m.aRead) sh.getRange(m.r, 6).setValue(now); } });
    }
    msgBump_();
  } finally { lock.releaseLock(); }
  return { ok: true, id: id, rev: msgRev_() };
}

/* ───────────── 앱 의견(개발자에게 의견 보내기) — 2026-12-07 추가 ─────────────
 * 상황판·급식판·글자 짝꿍(단독 도구) 등 어느 앱에서나 「개발자에게 의견 보내기」(weather/js/feedback.js)로 보낸 글을 받아요.
 * 이름표·열쇠 없이 누구나 보낼 수 있어서(학생 기기 포함) 받기만 하고, 읽기·관리는 메시지함 관리자 열쇠(atk)로만 해요.
 *   msgFeedback {app, kind:'bug'|'wish'|'praise'|'etc', title?, message, contact?, page?, ua?, ts?, dev?, website(허니팟, 비워야 함)}
 *     → {ok:true, id} · 허니팟이 차 있으면 저장하지 않고 {ok:true, id:''} (기계에게 막힌 줄 모르게)
 *     옛 이름 action:'feedback' 도 doPost 에서 같은 곳으로 보내요(재배포 뒤에만). 재배포 전 서버는 msgFeedback 을 몰라 {ok:false,error:'action'} → 기기에 잠시 저장했다가 다시 보내요.
 *   msgAdminList(·msgAdminPoll) 결과에 fb:[…](지우지 않은 최근 300개) · fbUnread 가 붙어요(메시지함 관리자 「앱 의견」 칸).
 *   msgAdminFbAct {atk, op:'read'|'unread'|'delete', ids:[…]}   삭제는 화면에서 선생님이 한 번 더 확인한 뒤에만 보내요(시트 「삭제」 칸에 Y, 줄은 남아요).
 * 막기: 내용 1000자 · 연락처 60자 · 같은 기기 1분 1번 · 같은 기기 하루 20번 · 모두 합쳐 1분 30번 · 하루 300번 · 같은 글 10분 안 다시 보내기 · 나쁜 말 · 허니팟.
 * 개인정보: 연락처는 선택(비워도 돼요). 기기 칸에는 기기 표시(난수)의 해시 앞 10자만 남겨요(같은 기기에서 온 글 묶어 보기용). IP·이름은 받지 않아요.
 * 시트 탭 「앱의견」(저절로 만들어요): 이 웹 앱이 붙은 시트(메시지·갤러리와 같은 시트)에 탭 하나만 더해요. */
var FB_SHEET = '앱의견';
var FB_HEADERS = ['id', '받은때', '앱', '종류', '제목', '내용', '연락처', '페이지', '기기정보', '기기시각', '기기', '읽음', '삭제', '학교']; // 학교(14열, 2026-12-07 허브): 비면 jeongmun
var FB_KINDS = { bug: '고장·불편', wish: '바라는 기능', praise: '칭찬', etc: '기타' };
var FB_MAX_TEXT = 1000, FB_MAX_CONTACT = 60, FB_MAX_APP = 30, FB_MAX_TITLE = 60, FB_MAX_PAGE = 200, FB_MAX_UA = 200;
var FB_DEV_DAY = 20, FB_ALL_MIN = 30, FB_ALL_DAY = 300, FB_LIST_CAP = 300, FB_SCAN_CAP = 2000;
function fbSh_() { return hubHead_(msgSheet_(FB_SHEET, FB_HEADERS, [1, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14]), FB_HEADERS); }
/** 한 줄짜리 짧은 칸 다듬기(앱 이름·제목·연락처·기기정보): 제어 문자·꺾쇠·따옴표 빼고, 맨 앞 수식 기호 막기. 비면 ''. */
function fbLine_(v, max) {
  var s = String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F\u200B-\u200F\u2028\u2029\uFEFF]/g, ' ').replace(/[<>"'`\\]/g, '').replace(/\s+/g, ' ').trim();
  if (s.length > max) s = s.slice(0, max);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
/** 페이지 주소: https://viceom81.github.io/ 아래 경로만(물음표·# 뒤는 버려요 — 열쇠·이름이 섞이지 않게). 아니면 ''. */
function fbPage_(v) {
  var s = String(v == null ? '' : v).trim().split(/[?#]/)[0];
  if (!/^https:\/\/viceom81\.github\.io\/[A-Za-z0-9._~\/%-]*$/.test(s) || /\.\./.test(s)) return '';
  return s.slice(0, FB_MAX_PAGE);
}
function fbValidate_(b) {
  var kind = Object.prototype.hasOwnProperty.call(FB_KINDS, String(b.kind)) ? String(b.kind) : 'etc';
  var app = fbLine_(b.app, FB_MAX_APP).replace(/^'/, '');
  if (!app) throw userErr_('app', '어느 앱에서 보낸 의견인지 몰라요.');
  var text = msgText_(b.message, FB_MAX_TEXT); // 비었으면 'empty', 1000자 넘으면 'long'
  var contact = fbLine_(b.contact, FB_MAX_CONTACT), title = fbLine_(b.title, FB_MAX_TITLE);
  if (msgBad_(text) || msgBad_(contact) || msgBad_(app)) throw userErr_('bad', '이 말은 보낼 수 없어요. 다른 말로 써 주세요.');
  var ts = Number(b.ts); if (!(ts > 1.6e12 && ts < 4.1e12)) ts = '';
  var school = HUB_SCHOOL_RE.test(String(b.school == null ? '' : b.school)) ? String(b.school) : HUB_DEFAULT; // 모르는 학교 글자는 jeongmun 으로(의견은 받아요)
  return { app: app, kind: kind, title: title, text: text, contact: contact, page: fbPage_(b.page), ua: fbLine_(b.ua, FB_MAX_UA), ts: ts, school: school };
}
function msgFeedback_(b) {
  if (String(b.website == null ? '' : b.website).trim()) return { ok: true, id: '' }; // 허니팟: 사람에게는 안 보이는 칸
  var v = fbValidate_(b), dev = REQ_DEV_ || devKey_(b.dev), dh = msgHash_('fb:' + dev).slice(0, 10), cache = CacheService.getScriptCache();
  if (cache.get('fb:m:' + dh)) throw userErr_('rate', '방금 보냈어요. 1분 뒤에 다시 보내 주세요.');
  if (msgOver_('fb:am:' + msgBucket_('yyyyMMddHHmm'), FB_ALL_MIN, 90)) throw userErr_('busy', '지금 보내는 사람이 많아요. 잠시 뒤에 다시 보내 주세요.');
  if (msgOver_('fb:ad:' + msgBucket_('yyyyMMdd'), FB_ALL_DAY, 90000)) throw userErr_('busy', '오늘은 의견을 더 받을 수 없어요. 내일 다시 보내 주세요.');
  if (msgOver_('fb:dd:' + dh + ':' + msgBucket_('yyyyMMdd'), FB_DEV_DAY, 90000)) throw userErr_('rate', '오늘은 이 기기에서 더 보낼 수 없어요(하루 ' + FB_DEV_DAY + '번). 내일 다시 보내 주세요.');
  var dk = 'fb:dup:' + msgHash_(v.app + '|' + v.text).slice(0, 16);
  if (cache.get(dk)) throw userErr_('dup', '같은 글을 방금 받았어요.');
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  var id = 'F' + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') + Math.floor(Math.random() * 46656).toString(36);
  try {
    fbSh_().appendRow([id, msgNow_(), v.app, v.kind, v.title, v.text, v.contact, v.page, v.ua, v.ts, dh, '', '', hubCell_(v.school)]);
    msgBump_(); // 메시지함 관리자 화면이 다음 확인 때 새로 받아요
  } finally { lock.releaseLock(); }
  try { cache.put('fb:m:' + dh, '1', 60); cache.put(dk, '1', 600); } catch (e) {}
  ntfEvent_('msg'); // 선생님 메일 알림(「새 메시지」 숫자에 더해요 · 내용은 메일에 넣지 않아요)
  return { ok: true, id: id };
}
function fbRows_() {
  var sh = fbSh_(), last = sh.getLastRow();
  if (last < 2) return [];
  var from = Math.max(2, last - FB_SCAN_CAP + 1);
  return sh.getRange(from, 1, last - from + 1, FB_HEADERS.length).getValues().map(function (v, i) {
    function u(x) { return String(x == null ? '' : x).replace(/^'(?=[=+\-@])/, ''); }
    return { r: from + i, id: String(v[0]), t: msgMs_(v[1]), app: u(v[2]), kind: String(v[3]), title: u(v[4]), text: u(v[5]), contact: u(v[6]), page: String(v[7]), ua: u(v[8]), ts: Number(v[9]) || 0, dev: String(v[10]), read: msgMs_(v[11]), del: String(v[12]) === 'Y', school: hubSchoolOf_(v[13]) };
  });
}
/** msgAdminList_ 에 붙는 앱 의견 목록(관리자만). 시트가 없으면 빈 목록(시트를 만들지 않아요). */
function fbAdminList_(only) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss.getSheetByName(FB_SHEET)) return { fb: [], fbUnread: 0 };
  var rows = fbRows_().filter(function (f) { return !f.del && (!only || f.school === only); });
  rows.sort(function (a, c) { return a.t - c.t; });
  if (rows.length > FB_LIST_CAP) rows = rows.slice(rows.length - FB_LIST_CAP);
  var un = 0;
  var fb = rows.map(function (f) { if (!f.read) un++; return { id: f.id, t: f.t, app: f.app, kind: f.kind, title: f.title, text: f.text, contact: f.contact, page: f.page, ua: f.ua, ts: f.ts, dev: f.dev, read: f.read, school: f.school }; });
  return { fb: fb, fbUnread: un };
}
function msgAdminFbAct_(b) {
  msgAdmin_(b.atk);
  var op = String(b.op), ids = Array.isArray(b.ids) ? b.ids.slice(0, 50).map(String) : [];
  if (['read', 'unread', 'delete'].indexOf(op) < 0) throw userErr_('op', '모르는 동작이에요.');
  if (!ids.length) throw userErr_('ids', '고를 글이 없어요.');
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  var n = 0;
  try {
    var sh = fbSh_(), now = msgNow_(), want = {};
    ids.forEach(function (i) { want[i] = 1; });
    fbRows_().forEach(function (f) {
      if (!want[f.id] || f.del) return;
      if (op === 'read' && !f.read) { sh.getRange(f.r, 12).setValue(now); n++; }
      else if (op === 'unread' && f.read) { sh.getRange(f.r, 12).setValue(''); n++; }
      else if (op === 'delete') { sh.getRange(f.r, 13).setValue('Y'); n++; }
    });
    if (n) msgBump_();
  } finally { lock.releaseLock(); }
  return { ok: true, n: n, rev: msgRev_() };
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


/* ───────────── 선생님 프로그램 갤러리(2026-12-04 추가) ─────────────
 * 교사가 만든 HTML 프로그램 1개를 접수 → 관리자가 미리보고 승인 → 별도 저장소(viceom81/jm-gallery)에 커밋 → 갤러리 창(js/gallery.js)에 나와요.
 * 모든 동작은 POST { action:'gallery…', … } 로만 받아요(열쇠·PIN 이 주소에 남지 않게). 관리자 열쇠(atk)는 메시지함 로그인(msgLogin)과 같아요.
 *   galleryRules  {}                          누구나: 현재 주의사항판 { version, hash, updated, rules, raw }
 *   galleryRules  {atk, rules, reconsent?}    관리자: 주의사항 고쳐 저장(판번호 +1). 저장한 원문(raw)의 sha256 이 rulesHash 예요(갤러리 창이 받은 rules.json 원문의 sha256 과 같아요)
 *   galleryUpload {name,token|tok,clientV,meta{title,desc,how,sources,subjects[],grades[],level[],tags[],authorShown,thumb,videoUrl?,videoTitle?,videoThumb?,manualUrl?,manualTitle?},html,bytes,sha256,rulesVersion,rulesHash,agreed[],checks{block[],warn[],detail[]}}
 *                  → {ok:true,id,status:'pending',message} | {ok:false,error:'name|agree|rules|block|size|limit|bad|server…',message,checks?}
 *                  meta.thumb: null | {kind:'preset',key} | {kind:'image',data:'data:image/jpeg|png|webp;base64,…'}. html 은 UTF-8 파일 바이트의 base64.
 *   galleryMine   {token}                     내가 올린 것의 상태(반려 사유 포함)
 *   ※ 2026-12-05: 올리기·내 작품 조회는 교사 비밀번호(PIN)를 받지 않아요(누구나 이름을 적어 올려요). 스팸은 기기·하루 한도, 같은 이름 대기 한도, 크기 제한, 자동점검, 동의 검사로 막고 승인은 관리자만 해요.
 *      「내 작품」은 기기 열쇠(token) 기준이라 이름이 남의 것과 같아도 본인 확인은 되지 않아요(이름은 적은 대로 기록돼요).
 *   galleryBlocklist {}                       누구나: 비공개·삭제된 id 목록 → {ok,ids:[…],likes:{id:수}}  likes = 학교 업무 홈의 「유용해요」 수(숫자만)
 *   galleryLikesPut {key,likes:{id:수}}       학교 업무 홈 서버만(2026-12-23): 「유용해요」 수를 통째로 바꿔 적어요. 누가 눌렀는지·댓글은 받지 않아요
 *   galleryList   {atk,rev?} · galleryGet {atk,id} · galleryApprove {atk,id} · galleryReject {atk,id,reason} · galleryHide {atk,id,hide} · galleryDelete {atk,id}   (관리자)
 *   관리자 수정(2026-12-05): galleryManageList/GetCode/History/EditMeta/EditCode/Restore/EditLink/Hide/Delete — 아래 「에이랩 관리자 수정」 절.
 * 저장소 모양: apps/<id>/app.html.txt(글자 파일로 저장 → 주소를 직접 열어도 실행 안 돼요) · apps/<id>/thumb.jpg|png|webp(선택) · index.json(마지막에 갱신) · rules.json
 * 시트 탭(저절로 만들어요): 「갤러리접수」 · 「갤러리파일」(승인 전 파일 본문 조각, 처리 뒤 지워요) · 「갤러리동의」 · 「주의사항판」(판마다 원문 전체)
 * GitHub 토큰은 스크립트 속성 GH_TOKEN 에만 둬요(시트 메뉴 「갤러리 GitHub 토큰 넣기」). 저장소 이름은 GAL_REPO 속성으로 바꿀 수 있어요(기본 viceom81/jm-gallery).
 * 바로 전시(2026-12-29): 자동 점검을 통과한 html 파일은 올리는 순간 저장소에 저장되고 전시돼요. 멈출 때는 스크립트 속성 GAL_FILE_AUTO 를 off 로(링크는 GAL_LINK_AUTO).
 * 이 절의 galRunChecks_·galRulesValidate_·galIndexEntry_ 는 시트·네트워크를 쓰지 않는 순수 함수예요(tools/gallery-server-test.js 가 시험해요). */
var GAL_SHEET = '갤러리접수', GALF_SHEET = '갤러리파일', GALC_SHEET = '갤러리동의', GALR_SHEET = '주의사항판';
var GAL_KEYS = ['id', 'at', 'name', 'dev', 'title', 'desc', 'how', 'subjects', 'grades', 'level', 'tags', 'sources', 'showName', 'bytes', 'sha', 'thumb', 'checks', 'cchecks', 'status', 'reason', 'by', 'byAt', 'commit', 'ver', 'rulesV', 'consentAt', 'video', 'manual', 'school', 'license', 'agreed', 'kind', 'url', 'repo'];
var GAL_HEADERS = ['id', '접수일시', '업로더이름', '기기열쇠', '제목', '설명', '사용법', '교과', '학년', '수준', '태그', '출처', '이름표시', '파일크기', 'sha256', '대표그림', '점검결과', '올린기기점검', '상태', '반려사유', '처리자', '처리일시', '커밋sha', '버전', '동의판', '동의일시', '사용법영상', '설명서', '학교', '라이선스', '동의항목', '종류', '링크', '저장소'];
var GALF_HEADERS = ['id', '종류', '순번', '자료'];
var GALC_HEADERS = ['일시', '이름', '기기열쇠', '앱id', '판번호', 'rules해시', '동의항목'];
var GALR_HEADERS = ['판번호', '일시', '수정자', '원문', 'sha256'];
var GAL_ST = { wait: '대기', pub: '게시', rej: '반려', hide: '비공개', del: '삭제', arc: '보관' };
var GALP_SHEET = '갤러리신고', GALP_HEADERS = ['일시', '작품id', '종류', '메모', '기기열쇠', '신고한학교', '처리'];
var GAL_REPORT_KINDS = ['copyright', 'privacy', 'other'], GAL_REPORT_DAY = 5, GAL_SCHOOL_DAY = 15;
var GAL_MEDIA_BAD_RE = 'data:(?:audio|video)/[a-z0-9.+-]+[;,]|data:application/(?:octet-stream|zip|pdf|ogg|mp4|x-[a-z0-9.+-]+)[;,]'; // 영상·소리·압축 파일을 data: 로 넣은 것(gallery-core.js MEDIA_BAD_RE 와 같아야 해요)
var GAL_CHUNK = 45000, GAL_PENDING_CAP = 100, GAL_NAME_PENDING_CAP = 10, GAL_ALL_DAY = 60, GAL_PRESETS = ['num', 'meal', 'bell', 'clock', 'coin', 'plant', 'shape', 'song'];

/** 처음 쓰는 주의사항판(판 1)의 원문. 갤러리 창이 상황판 쪽에 두는 gallery/rules.json 과 글자 하나까지 같아요(해시가 같아지게). */
var GAL_DEFAULT_RAW = "{\n  \"version\": 5,\n  \"updated\": \"2026-12-29\",\n  \"reconsent\": true,\n  \"killSwitch\": false,\n  \"reviewerName\": \"에이랩 담당\",\n  \"limits\": {\"maxBytes\":300000,\"maxTitle\":30,\"maxDesc\":120,\"maxHow\":300,\"maxSources\":100,\"maxThumbBytes\":150000,\"perDay\":5,\"perDaySchool\":15},\n  \"catalog\": {\"maxPrograms\":1000,\"pageSize\":24,\"archiveMonths\":6,\"perSchoolMax\":150},\n  \"storage\": {\"owner\":\"viceom81\",\"repoPrefix\":\"alab-programs\",\"yellowMB\":500,\"redMB\":800,\"switchMB\":900,\"limitMB\":1024,\"yellowNotify\":false},\n  \"links\": {\n    \"requireHttps\": true,\n    \"maxLen\": 300,\n    \"blockIp\": true,\n    \"blockShorteners\": true,\n    \"blockHosts\": [\"pastebin.com\",\"paste.ee\",\"hastebin.com\",\"transfer.sh\",\"anonfiles.com\",\"mega.nz\",\"mediafire.com\",\"discord.gg\",\"t.me\",\"wa.me\",\"kakao.to\"],\n    \"shorteners\": [\"bit.ly\",\"tinyurl.com\",\"t.co\",\"goo.gl\",\"is.gd\",\"cutt.ly\",\"ow.ly\",\"buff.ly\",\"rebrand.ly\",\"shorturl.at\",\"vo.la\",\"me2.do\",\"han.gl\",\"url.kr\"],\n    \"blockTlds\": [\"zip\",\"mov\",\"xyz\",\"top\",\"click\",\"work\",\"gq\",\"tk\",\"ml\",\"cf\",\"ga\"],\n    \"hint\": \"https:// 로 시작하는 공개 페이지만 올릴 수 있어요. 줄인 주소·파일 올리기 사이트·메신저 초대 주소는 안 돼요.\"\n  },\n  \"finalCheck\": \"위 주의사항을 모두 읽었고, 지켰어요.\",\n  \"items\": [\n    {\"id\":\"R-priv\",\"ic\":\"🚫\",\"title\":\"개인정보\",\"level\":\"must\",\"human\":true,\"text\":\"학생 이름·사진·얼굴·개인정보를 넣지 않았어요.\",\"detail\":\"학번, 목소리, 그림 속 이름표도 안 돼요.\",\"ask\":true,\"checks\":[\"C-pii\",\"C-store\"]},\n    {\"id\":\"R-copy\",\"ic\":\"©\",\"title\":\"그림·캐릭터·소리 저작권\",\"level\":\"must\",\"human\":true,\"text\":\"그림·캐릭터·음악·효과음은 직접 만들었거나 사용 허락(또는 상업 이용 허용 표시)을 확인한 것만 넣었어요.\",\"detail\":\"인터넷에서 가져온 그림, 만화·게임 캐릭터, 가요·유료 효과음은 안 돼요. AI가 만든 그림도 그 서비스의 이용 약관을 확인해요.\",\"ask\":true,\"checks\":[\"C-copy\",\"C-ext-res\"]},\n    {\"id\":\"R-font\",\"ic\":\"🔤\",\"title\":\"글꼴 저작권\",\"level\":\"must\",\"human\":true,\"ask\":true,\"for\":\"html\",\"text\":\"글꼴은 기기에 들어 있는 기본 글꼴이나 구글 폰트·눈누처럼 상업 이용이 허용된 글꼴만 썼어요.\",\"detail\":\"글꼴 파일을 파일 안에 넣었다면 그 글꼴의 라이선스 문서를 확인했어요.\",\"checks\":[\"C-font\"]},\n    {\"id\":\"R-send\",\"ic\":\"📡\",\"title\":\"외부 전송 금지\",\"level\":\"must\",\"text\":\"외부 사이트로 정보를 보내는 코드가 없어요.\",\"detail\":\"자동 점검에서도 확인해요.\",\"ask\":true,\"checks\":[\"C-ext-script\",\"C-net\",\"C-eval\",\"C-form\",\"C-frame\",\"C-nav\",\"C-parent\",\"C-obf\"],\"for\":\"html\"},\n    {\"id\":\"R-size\",\"ic\":\"📦\",\"title\":\"용량·형식\",\"level\":\"must\",\"text\":\"파일은 {maxKB} KB 이하의 HTML 파일 하나예요.\",\"detail\":\"그림은 작게 줄여서 파일 안에 넣어 주세요. 압축 파일·여러 파일은 안 돼요.\",\"checks\":[\"C-size\",\"C-type\"],\"for\":\"html\"},\n    {\"id\":\"R-media\",\"ic\":\"🎞\",\"title\":\"영상·소리 파일\",\"level\":\"must\",\"for\":\"html\",\"text\":\"영상·소리 같은 큰 파일은 HTML 안에 넣지 않았어요. 유튜브·구글 드라이브에 올리고 「사용법 영상」 링크로 알렸어요.\",\"detail\":\"자동 점검에서도 확인해요(영상·소리 파일이 들어 있으면 올릴 수 없어요).\",\"ask\":true,\"checks\":[\"C-media\"]},\n    {\"id\":\"R-share\",\"ic\":\"🤝\",\"title\":\"모든 학교에 전시\",\"level\":\"must\",\"ask\":true,\"text\":\"내가 올린 프로그램이 모든 학교의 에이랩에 전시되고, 학급·학교에서 자유롭게 쓰일 수 있다는 걸 알아요.\",\"detail\":\"HTML 파일도 링크도 올리면 바로 전시돼요. 자동 점검에서 의심되는 곳이 있으면 관리자가 살펴본 뒤에 전시돼요. 올린 학교 이름이 함께 보여요. 선생님 이름·연락처는 받지 않아요.\"},\n    {\"id\":\"R-fair\",\"ic\":\"⚖\",\"title\":\"한도 지키기\",\"level\":\"must\",\"ask\":true,\"text\":\"파일을 쪼개거나 계정·이름을 바꿔 여러 번 올려서 한도를 피하지 않았어요.\",\"detail\":\"학교마다 올릴 수 있는 개수와 하루 올리기 횟수가 정해져 있어요. 한도 안에서만 올려 주세요.\"},\n    {\"id\":\"R-link\",\"ic\":\"🔗\",\"title\":\"링크 올리기\",\"level\":\"must\",\"ask\":true,\"for\":\"link\",\"text\":\"내가 만들었거나 올려도 된다고 허락받은 https 페이지예요. 로그인·결제·개인정보 입력이 필요 없어요.\",\"detail\":\"링크는 올리면 바로 전시관에 걸려요. 관리자가 나중에 확인하고, 신고가 들어오거나 주소가 바뀌거나 사라지면 내려갈 수 있어요.\"},\n    {\"id\":\"R-review\",\"ic\":\"⏳\",\"title\":\"바로 전시·점검\",\"level\":\"must\",\"for\":\"html\",\"text\":\"올리면 바로 전시되고, 문제가 있으면 전시가 멈추거나 내려갈 수 있다는 걸 알아요.\",\"detail\":\"개인정보나 바깥 연결처럼 의심되는 곳이 있으면 관리자가 먼저 살펴봐요. 전시하지 못하면 이유를 알려 드려요. 고쳐서 다시 올릴 수 있어요.\"},\n    {\"id\":\"R-edit\",\"ic\":\"✏\",\"title\":\"수정·삭제 요청\",\"level\":\"info\",\"text\":\"수정·삭제는 에이랩 담당 선생님께 직접 말씀해 주세요.\",\"detail\":\"고치거나 내리고 싶은 프로그램이 있으면 알려 주세요.\"}\n  ],\n  \"licenses\": [\n    {\"id\":\"school-free\",\"label\":\"학급·학교에서 자유롭게 쓰기 허용\",\"detail\":\"다른 학교 선생님이 수업에 그대로 쓰거나 고쳐 써도 좋아요(되팔기는 안 돼요).\",\"default\":true}\n  ],\n  \"fontAllow\": {\n    \"generic\": [\"sans-serif\",\"serif\",\"monospace\",\"cursive\",\"fantasy\",\"system-ui\",\"ui-sans-serif\",\"ui-serif\",\"ui-monospace\",\"inherit\",\"initial\",\"unset\",\"emoji\"],\n    \"system\": {\"reason\":\"기기에 처음부터 들어 있는 글꼴이에요(파일에 들어 있지 않아 따로 퍼지지 않아요).\",\"names\":[\"Malgun Gothic\",\"맑은 고딕\",\"Apple SD Gothic Neo\",\"AppleGothic\",\"Segoe UI\",\"Arial\",\"Helvetica\",\"Helvetica Neue\",\"Times New Roman\",\"Georgia\",\"Verdana\",\"Tahoma\",\"Trebuchet MS\",\"Courier New\",\"Roboto\",\"Noto Sans CJK KR\",\"Noto Sans CJK JP\",\"Segoe UI Emoji\",\"Apple Color Emoji\",\"Noto Color Emoji\"]},\n    \"free\": {\"reason\":\"SIL 오픈 폰트 라이선스(OFL) 등으로 상업 이용·재배포가 허용된 글꼴이에요(구글 폰트·눈누 상업 이용 허용).\",\"names\":[\"Jua\",\"주아\",\"BM JUA\",\"Do Hyeon\",\"Black Han Sans\",\"Gaegu\",\"Gamja Flower\",\"Hi Melody\",\"Single Day\",\"Sunflower\",\"Poor Story\",\"Yeon Sung\",\"Cute Font\",\"East Sea Dokdo\",\"Song Myung\",\"Stylish\",\"Dongle\",\"Gowun Dodum\",\"Gowun Batang\",\"IBM Plex Sans KR\",\"Nanum Gothic\",\"Nanum Myeongjo\",\"Nanum Pen Script\",\"Nanum Brush Script\",\"Nanum Gothic Coding\",\"NanumGothic\",\"나눔고딕\",\"나눔명조\",\"Noto Sans KR\",\"Noto Serif KR\",\"Pretendard\",\"Pretendard Variable\"]},\n    \"hostsOk\": [\"fonts.googleapis.com\",\"fonts.gstatic.com\"],\n    \"hint\": \"이 글꼴은 상업 이용 허용이 확실하지 않아요. 허락을 확인했거나 허용 목록의 글꼴로 바꿔 주세요.\"\n  },\n  \"checks\": {\n    \"C-size\": {\"kind\":\"size\",\"label\":\"파일 크기\",\"severity\":\"block\",\"hint\":\"한도를 넘었어요. 그림·소리를 줄여 주세요.\"},\n    \"C-type\": {\"kind\":\"type\",\"label\":\"HTML 파일 하나\",\"severity\":\"block\",\"hint\":\"HTML 문서 하나만 올릴 수 있어요(압축 파일·여러 파일은 안 돼요).\"},\n    \"C-ext-script\": {\"label\":\"바깥 스크립트\",\"severity\":\"block\",\"pattern\":\"<script\\\\b[^>]*\\\\bsrc\\\\s*=\\\\s*[\\\"']?\\\\s*(?:https?:)?//|\\\\bimport\\\\s*\\\\(?\\\\s*[\\\"'](?:https?:)?//|\\\\bimportScripts\\\\s*\\\\(\",\"hint\":\"인터넷에서 프로그램을 불러올 수 없어요. 파일 안에 넣어 주세요.\"},\n    \"C-ext-res\": {\"label\":\"바깥 그림·글꼴\",\"severity\":\"warn\",\"pattern\":\"<(?:link|img|source|audio|video|track)\\\\b[^>]*\\\\b(?:href|src)\\\\s*=\\\\s*[\\\"']?\\\\s*(?:https?:)?//|url\\\\(\\\\s*[\\\"']?\\\\s*(?:https?:)?//|@import\\\\s+[\\\"'](?:https?:)?//\",\"hint\":\"격리된 창에서는 바깥 그림·글꼴이 안 보여요. 파일 안에 넣어 주세요.\"},\n    \"C-net\": {\"label\":\"인터넷 연결 코드\",\"severity\":\"warn\",\"pattern\":\"\\\\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\\\\b\",\"escalate\":{\"severity\":\"block\",\"ifAny\":\"[\\\"'`]\\\\s*(?:https?:)?//(?!www\\\\.w3\\\\.org/)[A-Za-z0-9]\"},\"hint\":\"인터넷으로 보내거나 받는 코드는 막혀요(바깥 주소가 있으면 올릴 수 없어요).\"},\n    \"C-eval\": {\"label\":\"글자를 코드로 실행\",\"severity\":\"block\",\"pattern\":\"\\\\beval\\\\s*\\\\(|\\\\bnew\\\\s+Function\\\\s*\\\\(|\\\\bFunction\\\\s*\\\\(\\\\s*[\\\"'`]|\\\\bset(?:Timeout|Interval)\\\\s*\\\\(\\\\s*[\\\"'`]\",\"hint\":\"eval·new Function·글자로 된 setTimeout 은 쓸 수 없어요.\"},\n    \"C-form\": {\"label\":\"입력 내용 전송\",\"severity\":\"block\",\"pattern\":\"<form\\\\b[^>]*\\\\b(?:action\\\\s*=\\\\s*[\\\"']?\\\\s*(?:https?:)?//|method\\\\s*=\\\\s*[\\\"']?post)\",\"hint\":\"form 으로 보내는 기능은 쓸 수 없어요.\"},\n    \"C-frame\": {\"label\":\"창 속의 창\",\"severity\":\"block\",\"pattern\":\"<(?:iframe|frame|frameset|object|embed)\\\\b\",\"hint\":\"iframe·object·embed 는 쓸 수 없어요.\"},\n    \"C-nav\": {\"label\":\"화면 이동·새 창\",\"severity\":\"warn\",\"pattern\":\"<meta\\\\b[^>]*http-equiv\\\\s*=\\\\s*[\\\"']?refresh|\\\\bwindow\\\\s*\\\\.\\\\s*open\\\\s*\\\\(|(?:^|[^.\\\\w$])open\\\\s*\\\\(\\\\s*[\\\"'`]|\\\\blocation\\\\s*(?:\\\\.\\\\s*(?:href|assign|replace))?\\\\s*(?:=[^=]|\\\\()\",\"hint\":\"다른 곳으로 이동하거나 새 창을 여는 코드는 격리된 창에서 막혀요.\"},\n    \"C-parent\": {\"label\":\"부모 창 접근\",\"severity\":\"warn\",\"pattern\":\"(?:^|[^.\\\\w$])(?:window\\\\s*\\\\.\\\\s*)?(?:top|parent|opener)\\\\s*[.\\\\[]\",\"hint\":\"상황판(부모 창)에는 닿을 수 없어요.\"},\n    \"C-store\": {\"label\":\"저장소·쿠키\",\"severity\":\"warn\",\"pattern\":\"\\\\bdocument\\\\s*\\\\.\\\\s*cookie\\\\b|\\\\bindexedDB\\\\b|\\\\blocalStorage\\\\b|\\\\bsessionStorage\\\\b\",\"hint\":\"격리된 창에서는 저장 기능이 동작하지 않아요(오류가 날 수 있어요).\"},\n    \"C-obf\": {\"label\":\"읽기 어려운 코드\",\"severity\":\"warn\",\"kind\":\"obf\",\"pattern\":\"(?:\\\\\\\\x[0-9a-fA-F]{2}){12,}|fromCharCode\\\\s*\\\\(\\\\s*(?:\\\\d+\\\\s*,\\\\s*){20,}\",\"longLine\":20000,\"hint\":\"일부러 읽기 어렵게 만든 코드처럼 보여요. 관리자가 한 번 더 살펴봐요.\"},\n    \"C-pii\": {\"label\":\"개인정보 모양\",\"severity\":\"warn\",\"pattern\":\"\\\\d{6}\\\\s?-\\\\s?[1-4]\\\\d{6}|01[016789][- .]?\\\\d{3,4}[- .]?\\\\d{4}|[A-Za-z0-9._%+-]{1,40}@[A-Za-z0-9-]{1,40}\\\\.[A-Za-z]{2,}|(?:^|[^가-힣])[가-힣]{3}\\\\s?학생|(?:이름|성명)\\\\s*[:：=]\\\\s*[\\\"']?[가-힣]{2,4}\",\"hint\":\"이름·전화번호·이메일처럼 보이는 글자가 있어요. 직접 확인해 주세요.\"},\n    \"C-copy\": {\"label\":\"출처 확인\",\"severity\":\"warn\",\"kind\":\"source\",\"minMedia\":30000,\"hint\":\"그림·소리 자료가 큰데 출처 칸이 비어 있어요. 출처를 적어 주세요.\"},\n    \"C-font\": {\"label\":\"글꼴 저작권\",\"severity\":\"warn\",\"kind\":\"font\",\"hint\":\"허용 목록에 없는 글꼴이에요. 상업 이용 허용이 확실한 글꼴인지 확인해 주세요(파일에 넣은 글꼴은 허락 확인이 꼭 필요해요).\"},\n    \"C-media\": {\"kind\":\"media\",\"label\":\"영상·소리 파일\",\"severity\":\"block\",\"hint\":\"영상·소리 파일은 HTML 안에 넣을 수 없어요. 유튜브·구글 드라이브에 올리고 링크로 알려 주세요.\"}\n  }\n}\n";
function galDefaultRules_() { return JSON.parse(GAL_DEFAULT_RAW); }

/* ── 순수 함수: 점검 · 규칙 검사 · index 항목 ── */
function galHex_(d) { return d.map(function (b) { return ((b < 0 ? b + 256 : b) + 256).toString(16).slice(1); }).join(''); }
function galSha_(bytesOrText) {
  // Apps Script 규칙: 바이트 배열이면 (알고리즘, byte[]) 만, 글자면 (알고리즘, string, Charset) — 바이트 배열에 Charset 을 같이 넘기면 「메소드 서명과 일치하지 않습니다」 오류예요.
  if (Array.isArray(bytesOrText)) return galHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytesOrText));
  return galHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(bytesOrText), Utilities.Charset.UTF_8));
}
function galLineOf_(text, idx) { var n = 1; for (var i = text.indexOf('\n'); i >= 0 && i < idx; i = text.indexOf('\n', i + 1)) n++; return n; }
function galSnip_(text, idx) { var a = Math.max(0, idx - 10), s = text.slice(a, a + 60).replace(/[\u0000-\u001F\u007F]+/g, ' ').replace(/\s+/g, ' ').trim(); return s.length > 40 ? s.slice(0, 40) : s; }
function galMask_(text) { // data: 주소의 긴 본문은 같은 길이의 'A' 로 덮어서 검사(줄 번호 그대로, 속도·헛걸림 줄이기)
  return text.replace(/data:[A-Za-z0-9.+\/-]+;base64,[A-Za-z0-9+\/=\s]{200,}/gi, function (m) { return m.replace(/[^\n]/g, 'A'); });
}
function galMediaBytes_(text) { var n = 0, re = /data:(?:image|audio|video)\/[A-Za-z0-9.+-]+;base64,([A-Za-z0-9+\/=]+)/gi, m; while ((m = re.exec(text)) !== null) n += Math.floor(m[1].length * 3 / 4); return n; }
function galImgMax_(text) { var mx = 0, re = /data:image\/[A-Za-z0-9.+-]+;base64,([A-Za-z0-9+\/=]+)/gi, m; while ((m = re.exec(text)) !== null) mx = Math.max(mx, Math.floor(m[1].length * 3 / 4)); return mx; }
function galRuleOf_(rules, id) { var its = rules.items || []; for (var i = 0; i < its.length; i++) if ((its[i].checks || []).indexOf(id) >= 0) return its[i].id; return ''; }
/** 글꼴 점검(C-font): 규칙 문서 fontAllow 의 허용 목록에 없는 글꼴·내장 글꼴 파일 → 경고. gallery-core.js fontHits 와 같은 규칙. */
function galFontSet_(fa) {
  var set = {}; fa = fa || {};
  (fa.generic || []).forEach(function (n) { set[String(n).toLowerCase()] = 1; });
  ['system', 'free'].forEach(function (k) { ((fa[k] && fa[k].names) || []).forEach(function (n) { set[String(n).toLowerCase()] = 1; }); });
  return set;
}
function galFamilies_(s) {
  var out = [], i = 0, j, c, name;
  while (i < s.length) {
    while (i < s.length && /\s/.test(s.charAt(i))) i++;
    if (i >= s.length) break;
    c = s.charAt(i);
    if (c === '"' || c === "'" || c === '`') { j = s.indexOf(c, i + 1); if (j < 0) { name = s.slice(i + 1); i = s.length; } else { name = s.slice(i + 1, j); i = j + 1; } }
    else { j = i; while (j < s.length && ',;}"\'`<\n'.indexOf(s.charAt(j)) < 0) j++; name = s.slice(i, j); i = j; }
    name = name.replace(/!important/i, '').replace(/\s+/g, ' ').trim();
    if (name && !/^var\(/i.test(name) && name.length <= 60) out.push(name);
    while (i < s.length && /\s/.test(s.charAt(i))) i++;
    if (s.charAt(i) === ',') i++; else break;
  }
  return out;
}
var GAL_FONT_SIZE_RE = /(?:\d+(?:\.\d+)?(?:px|pt|em|rem|%|vw|vh|vmin|vmax)|xx?-small|small|medium|large|x{1,2}-large)(?:\s*\/\s*[\d.]+(?:px|pt|em|rem|%)?)?\s+([^;}{]+)$/i;
function galFontHits_(text, fa) {
  var hits = [], set = galFontSet_(fa), seen = {}, t = galMask_(String(text || '')), m, re, guard;
  function add(idx, name, why) { var k = why + ':' + String(name).toLowerCase(); if (seen[k]) return; seen[k] = 1; if (hits.length < 40) hits.push({ idx: idx, name: name, why: why }); }
  function checkList(list, idx) { list.forEach(function (n) { if (!set[n.toLowerCase()]) add(idx, n, 'unknown'); }); }
  var faceNames = {};
  re = /@font-face\s*\{([^}]*)\}/gi; guard = 0;
  while ((m = re.exec(t)) && guard++ < 100) {
    var fm = /font-family\s*:\s*([^;}{<\n]{0,300})/i.exec(m[1]), nm = fm ? galFamilies_(fm[1])[0] || '' : '';
    if (nm) faceNames[nm.toLowerCase()] = 1;
    if (/url\s*\(/i.test(m[1])) add(m.index, nm || '이름 없음', 'file');
    else if (nm && !set[nm.toLowerCase()]) add(m.index, nm, 'unknown');
  }
  re = /font-family\s*:\s*([^;}{<\n]{0,300})/gi; guard = 0;
  while ((m = re.exec(t)) && guard++ < 400) checkList(galFamilies_(m[1]).filter(function (n) { return !faceNames[n.toLowerCase()]; }), m.index);
  re = /fontFamily\s*[:=]\s*(["'`])((?:(?!\1)[^\n])*)\1/g; guard = 0;
  while ((m = re.exec(t)) && guard++ < 200) checkList(galFamilies_(m[2]).filter(function (n) { return !faceNames[n.toLowerCase()]; }), m.index);
  re = /(?:^|[;{\s"'])font\s*:\s*([^;}{<\n]{0,300})/gi; guard = 0;
  while ((m = re.exec(t)) && guard++ < 200) { var sm = GAL_FONT_SIZE_RE.exec(m[1]); if (sm) checkList(galFamilies_(sm[1]).filter(function (n) { return !faceNames[n.toLowerCase()]; }), m.index); }
  re = /\.font\s*=\s*(["'`])((?:(?!\1)[^\n])*)\1/gi; guard = 0;
  while ((m = re.exec(t)) && guard++ < 100) { var cm = GAL_FONT_SIZE_RE.exec(m[2]); if (cm) checkList(galFamilies_(cm[1]).filter(function (n) { return !faceNames[n.toLowerCase()]; }), m.index); }
  re = /url\(\s*["']?\s*(?:https?:)?\/\/[^)"'\s]+\.(?:woff2?|ttf|otf|eot)(?:[?#][^)"'\s]*)?/gi; guard = 0;
  while ((m = re.exec(t)) && guard++ < 50) add(m.index, '글꼴 파일 주소', 'url');
  re = /https?:\/\/fonts\.googleapis\.com\/[^"'\s)>]*[?&]family=([^"'\s)>&]+(?:&family=[^"'\s)>&]+)*)/gi; guard = 0;
  while ((m = re.exec(t)) && guard++ < 20) {
    m[1].split(/&family=|\|/).forEach(function (f) { var n = decodeURIComponent(f.split(':')[0].replace(/\+/g, ' ')).trim(); if (n && !set[n.toLowerCase()]) add(m.index, n, 'unknown'); });
  }
  hits.sort(function (x, y) { return x.idx - y.idx; });
  return hits;
}

/** 파일 하나를 규칙대로 점검해요(갤러리 창 gallery-core.js 의 runChecks 와 같은 규칙).
 *  돌려주는 값: {v, bytes, block:[{id,n,line,snip,d}], warn:[…], pass:[id…]} — 등급은 escalate 까지 반영한 값이에요. */
function galRunChecks_(text, byteLen, rules, meta) {
  var defs = rules.checks || {}, lim = rules.limits || {}, masked = null, res = { v: rules.version, bytes: byteLen, block: [], warn: [], pass: [] };
  function mk() { if (masked == null) masked = galMask_(text); return masked; }
  Object.keys(defs).forEach(function (id) {
    var d = defs[id], hit = null, sev = d.severity;
    try {
      if (d.kind === 'size') { if (byteLen > Number(lim.maxBytes)) hit = { id: id, n: 1, d: Math.round(byteLen / 1024) + 'KB(한도 ' + Math.round(Number(lim.maxBytes) / 1024) + 'KB)' }; }
      else if (d.kind === 'type') {
        if (text.slice(0, 4) === 'PK\u0003\u0004' || /\u0000/.test(text.slice(0, 4096))) hit = { id: id, n: 1, d: '압축·바이너리 파일 같아요' };
        else if (!/<\s*(?:!doctype\s+html|html|head|body|script)\b/i.test(text)) hit = { id: id, n: 1, d: 'HTML 문서가 아니에요' };
      } else if (d.kind === 'font') {
        var fh = galFontHits_(text, rules.fontAllow);
        if (fh.length) hit = { id: id, n: fh.length, line: galLineOf_(text, fh[0].idx), snip: (fh[0].why === 'file' ? '글꼴 파일 ' : '글꼴 ') + String(fh[0].name).slice(0, 30) };
      } else if (d.kind === 'media') {
        var mre = new RegExp(GAL_MEDIA_BAD_RE, 'gi'), mm = mre.exec(text), mn = 0;
        if (mm) { var mfirst = galLineOf_(text, mm.index), msnip = galSnip_(text, mm.index); mn = 1; while (mre.exec(text) !== null && mn < 20) mn++; hit = { id: id, n: mn, line: mfirst, snip: msnip }; }
      } else if (d.kind === 'source') {
        var mb = galMediaBytes_(text);
        if (mb >= (Number(d.minMedia) || 30000) && !String((meta && meta.sources) || '').replace(/\s/g, '').length) hit = { id: id, n: 1, d: '그림·소리 자료 약 ' + Math.round(mb / 1024) + 'KB인데 출처가 비어 있어요' };
      } else {
        var n = 0, first = 0, snip = '';
        if (d.pattern) {
          var re = new RegExp(d.pattern, 'gmi'), m, t = mk(), guard = 0; // i: 대소문자 구분 없이(갤러리 창보다 조금 더 엄격해요)
          while ((m = re.exec(t)) !== null && guard++ < 200) {
            if (m[0] === '') { re.lastIndex++; continue; }
            if (!n) { first = galLineOf_(text, m.index); snip = galSnip_(text, m.index); }
            n++;
          }
        }
        if (d.kind === 'obf' && d.longLine) {
          var lines = text.replace(/data:[A-Za-z0-9.+\/-]+;base64,[A-Za-z0-9+\/=\s]{200,}/gi, function (m) { return 'data:' + m.replace(/[^\n]/g, ''); }).split('\n'); // 그림 데이터는 길이에서 빼요
          for (var i = 0; i < lines.length; i++) if (lines[i].length > d.longLine) { if (!n) { first = i + 1; snip = '아주 긴 한 줄'; } n++; break; }
        }
        if (n) {
          hit = { id: id, n: n, line: first, snip: snip };
          if (d.escalate && d.escalate.ifAny) { var er = new RegExp(d.escalate.ifAny); if (er.test(mk())) sev = d.escalate.severity || 'block'; }
        }
      }
    } catch (e) { hit = { id: id, n: 1, d: '점검을 돌리지 못했어요' }; }
    if (!hit) res.pass.push(id); else (sev === 'block' ? res.block : res.warn).push(hit);
  });
  return res;
}
/** 관리자가 고친 규칙이 올바른지 확인해요. 올바르면 null, 아니면 이유 글. prev 는 지금 판(지워지면 안 되는 항목 확인용). */
function galRulesValidate_(r, prev) {
  var LK_BAD = '';
  if (!r || typeof r !== 'object' || Array.isArray(r)) return '주의사항 형식이 맞지 않아요.';
  var L = r.limits || {};
  function intIn(v, lo, hi) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v >= lo && v <= hi; }
  if (!intIn(L.maxBytes, 10240, 3145728)) return '파일 크기 한도는 10KB~3MB 사이여야 해요.';
  if (!intIn(L.maxThumbBytes, 10000, 400000)) return '대표 그림 한도가 맞지 않아요.';
  if (!intIn(L.maxTitle, 5, 60)) return '제목 글자 수 한도는 5~60이어야 해요.';
  if (!intIn(L.maxDesc, 20, 300)) return '설명 글자 수 한도는 20~300이어야 해요.';
  if (!intIn(L.maxHow, 20, 800)) return '사용법 글자 수 한도는 20~800이어야 해요.';
  if (!intIn(L.maxSources, 20, 300)) return '출처 글자 수 한도는 20~300이어야 해요.';
  if (!intIn(L.perDay, 1, 20)) return '하루 올리기 횟수는 1~20이어야 해요.';
  if (L.perDaySchool != null && !intIn(L.perDaySchool, 1, 60)) return '학교별 하루 올리기 횟수는 1~60이어야 해요.';
  var CT = r.catalog, ST = r.storage, LK = r.links;
  if (CT != null) {
    if (typeof CT !== 'object' || Array.isArray(CT)) return '전시관 설정 형식이 맞지 않아요.';
    if (!intIn(CT.maxPrograms, 50, 5000)) return '전시 상한은 50~5000이어야 해요.';
    if (!intIn(CT.pageSize, 6, 100)) return '한 쪽에 보이는 개수는 6~100이어야 해요.';
    if (!intIn(CT.archiveMonths, 1, 60)) return '보관까지 개월 수는 1~60이어야 해요.';
    if (CT.perSchoolMax != null && !intIn(CT.perSchoolMax, 1, 1000)) return '학교별 올릴 수 있는 개수는 1~1000이어야 해요.';
  }
  if (ST != null) {
    if (typeof ST !== 'object' || Array.isArray(ST)) return '저장소 설정 형식이 맞지 않아요.';
    if (!/^[A-Za-z0-9-]{1,39}$/.test(String(ST.owner || ''))) return '저장소 주인 이름이 맞지 않아요.';
    if (!/^alab-programs$/.test(String(ST.repoPrefix || ''))) return '저장소 이름 앞부분은 alab-programs 로 정해져 있어요.';
    if (!intIn(ST.yellowMB, 50, 2000) || !intIn(ST.redMB, 50, 2000) || !intIn(ST.switchMB, 50, 2000) || !intIn(ST.limitMB, 100, 5000)) return '저장소 용량 기준(MB)이 맞지 않아요.';
    if (!(ST.yellowMB < ST.redMB && ST.redMB <= ST.switchMB && ST.switchMB < ST.limitMB)) return '용량 기준은 노랑 < 빨강 ≤ 다음 저장소로 넘어감 < 한도 순서여야 해요.';
  }
  if (LK != null) {
    if (typeof LK !== 'object' || Array.isArray(LK)) return '링크 규칙 형식이 맞지 않아요.';
    ['blockHosts', 'shorteners', 'blockTlds'].forEach(function (k) { if (LK[k] != null && (!Array.isArray(LK[k]) || LK[k].length > 200 || LK[k].some(function (x) { return typeof x !== 'string' || !/^[a-z0-9.-]{1,60}$/.test(x); }))) LK_BAD = k; });
    if (LK_BAD) return '링크 규칙의 ' + LK_BAD + ' 목록이 맞지 않아요(영문 소문자·숫자·점, 200개 이하).';
    if (LK.maxLen != null && !intIn(LK.maxLen, 50, 500)) return '링크 길이 한도는 50~500이어야 해요.';
  }
  var FA = r.fontAllow;
  if (FA != null) {
    if (typeof FA !== 'object' || Array.isArray(FA)) return '글꼴 허용 목록 형식이 맞지 않아요.';
    var fl = (FA.generic || []).concat((FA.system && FA.system.names) || [], (FA.free && FA.free.names) || []);
    if (fl.length > 300 || fl.some(function (n) { return typeof n !== 'string' || !n || n.length > 60; })) return '글꼴 허용 목록은 300개 이하, 이름은 1~60자예요.';
  }
  if (r.licenses != null) {
    if (!Array.isArray(r.licenses) || !r.licenses.length || r.licenses.length > 8) return '라이선스는 1~8개여야 해요.';
    for (var li = 0; li < r.licenses.length; li++) { var lc = r.licenses[li] || {}; if (!/^[a-z][a-z0-9-]{1,23}$/.test(String(lc.id)) || !String(lc.label || '').trim() || String(lc.label).length > 40) return (li + 1) + '번째 라이선스의 번호·이름이 맞지 않아요.'; }
  }
  if (r.finalCheck != null && (typeof r.finalCheck !== 'string' || !r.finalCheck.trim() || r.finalCheck.length > 100)) return '마지막 확인 문구는 1~100자예요.';
  if (!Array.isArray(r.items) || !r.items.length || r.items.length > 20) return '주의사항 항목은 1~20개여야 해요.';
  var ids = {}, owner = {};
  for (var i = 0; i < r.items.length; i++) {
    var it = r.items[i] || {};
    if (!/^R-[a-z]{2,12}$/.test(String(it.id))) return (i + 1) + '번째 항목의 번호(id)가 맞지 않아요.';
    if (ids[it.id]) return '항목 번호가 겹쳐요: ' + it.id;
    ids[it.id] = it;
    if (it.level !== 'must' && it.level !== 'info') return it.id + ': 등급은 must 또는 info 예요.';
    var t = String(it.title == null ? '' : it.title).trim(), x = String(it.text == null ? '' : it.text).trim();
    if (!t || t.length > 20) return it.id + ': 제목은 1~20자예요.';
    if (!x || x.length > 300) return it.id + ': 문구는 1~300자예요.';
    if (it.detail != null && (typeof it.detail !== 'string' || it.detail.length > 300)) return it.id + ': 자세한 안내는 300자까지예요.';
    if (it.checks != null && !Array.isArray(it.checks)) return it.id + ': checks 는 목록이어야 해요.';
    if (it['for'] != null && it['for'] !== 'html' && it['for'] !== 'link') return it.id + ': for 는 html 또는 link 예요.';
  }
  var C = r.checks;
  if (!C || typeof C !== 'object' || Array.isArray(C)) return '점검 규칙(checks)이 없어요.';
  var cids = Object.keys(C);
  if (cids.length > 40) return '점검은 40개까지예요.';
  for (var j = 0; j < cids.length; j++) {
    var cid = cids[j], d = C[cid] || {};
    if (!/^C-[a-z0-9-]{2,16}$/.test(cid)) return '점검 번호가 맞지 않아요: ' + cid;
    if (d.severity !== 'block' && d.severity !== 'warn') return cid + ': 등급은 block 또는 warn 이에요.';
    if (!d.label || String(d.label).length > 30) return cid + ': 이름은 1~30자예요.';
    if (d.kind != null && ['size', 'type', 'source', 'obf', 'font', 'media'].indexOf(d.kind) < 0) return cid + ': 모르는 종류(kind)예요.';
    if (d.pattern != null) {
      if (typeof d.pattern !== 'string' || !d.pattern || d.pattern.length > 600) return cid + ': 찾을 글(pattern)은 1~600자예요.';
      try { new RegExp(d.pattern, 'gm'); } catch (e) { return cid + ': 찾을 글 모양이 틀렸어요.'; }
    } else if (!d.kind) return cid + ': 찾을 글(pattern)이나 종류(kind)가 있어야 해요.';
    if (d.escalate != null) {
      if (typeof d.escalate !== 'object' || typeof d.escalate.ifAny !== 'string' || d.escalate.ifAny.length > 400 || (d.escalate.severity && d.escalate.severity !== 'block' && d.escalate.severity !== 'warn')) return cid + ': escalate 모양이 맞지 않아요.';
      try { new RegExp(d.escalate.ifAny); } catch (e2) { return cid + ': escalate 찾을 글 모양이 틀렸어요.'; }
    }
    if (d.hint != null && String(d.hint).length > 200) return cid + ': 안내 글(hint)은 200자까지예요.';
  }
  for (var q = 0; q < r.items.length; q++) { // 항목이 가리키는 점검은 모두 있어야 하고, 점검 하나는 한 항목에만 연결돼요
    var cl = r.items[q].checks || [];
    for (var w = 0; w < cl.length; w++) { if (!C[cl[w]]) return r.items[q].id + ': 없는 점검(' + cl[w] + ')을 가리켜요.'; if (owner[cl[w]]) return cl[w] + ': 두 항목에 연결돼 있어요.'; owner[cl[w]] = 1; }
  }
  for (var u = 0; u < cids.length; u++) if (!owner[cids[u]]) return cids[u] + ': 어느 주의사항에도 연결되지 않았어요.';
  if (prev) { // 꼭 확인(must) 항목과 막기(block) 점검은 지우거나 낮출 수 없어요
    for (var a = 0; a < (prev.items || []).length; a++) {
      var pi = prev.items[a];
      if (pi.level === 'must' && (!ids[pi.id] || ids[pi.id].level !== 'must')) return '「' + pi.title + '」(꼭 확인) 항목은 지우거나 낮출 수 없어요.';
    }
    var pk = Object.keys(prev.checks || {});
    for (var b = 0; b < pk.length; b++) {
      if (prev.checks[pk[b]].severity === 'block' && (!C[pk[b]] || C[pk[b]].severity !== 'block')) return '막기 점검(' + pk[b] + ')은 지우거나 낮출 수 없어요.';
    }
  }
  return null;
}
/** index.json 에 들어갈 앱 한 칸. row 는 galRowObj_ 모양, status 는 'published'|'hidden'. thumbPath 는 저장소 안 그림 경로('' 가능). */
function galIndexEntry_(row, rules, status, hash, thumbPath) {
  var chk = row.checks || {}, th = /^preset:/.test(row.thumb) ? row.thumb : (thumbPath || '');
  return {
    id: row.id, title: row.title, desc: row.desc, how: row.how,
    author: row.showName ? row.name : '', authorShown: !!row.showName,
    subjects: row.subjects, grades: row.grades, level: row.level, tags: row.tags,
    type: row.kind === 'link' ? 'link' : 'html', kind: row.kind === 'link' ? 'link' : 'html', repo: row.kind === 'link' ? '' : (row.repo || ''), url: row.kind === 'link' ? row.url : '',
    file: row.kind === 'link' ? '' : 'apps/' + row.id + '/app.html.txt', thumb: th,
    bytes: row.bytes, sha256: row.kind === 'link' ? '' : row.sha, version: 1,
    created: String(row.at).slice(0, 10), updated: String(row.at).slice(0, 10),
    status: status, sources: row.sources,
    checks: { warn: (chk.warn || []).map(function (h) { return h.id; }), block: (chk.block || []).map(function (h) { return h.id; }) },
    school: row.school || HUB_DEFAULT, license: row.license || 'school-free', // 올린 학교·라이선스(옛 칸은 비어 있어요 = 정문)
    approvedBy: '지구별 LAB 관리자', rules: { version: rules.version, hash: hash }
  };
}
/** 사용법 영상: 접수 줄(row.video)에 있으면 index.json 칸에 videoUrl·videoTitle 로 옮겨요(허용 호스트만 다시 확인). */
function galIndexVideo_(entry, row) {
  if (row && row.video && galmVideoUrlOk_(row.video.u)) { entry.videoUrl = row.video.u; if (row.video.t) entry.videoTitle = row.video.t; if (row.video.h) entry.videoThumb = row.video.h; }
  return entry;
}
/** 설명서 PDF: 접수 줄(row.manual)에 있으면 index.json 칸에 manualUrl·manualTitle 로 옮겨요(허용 호스트만 다시 확인). */
function galIndexManual_(entry, row) {
  if (row && row.manual && galmManualUrlOk_(row.manual.u)) { entry.manualUrl = row.manual.u; if (row.manual.t) entry.manualTitle = row.manual.t; }
  return entry;
}
function galJson_(s, dflt) { try { var v = JSON.parse(s); return v == null ? dflt : v; } catch (e) { return dflt; } }

/* ── 시트 ── */
var GAL_COLS_OK_ = false;
function galSh_() {
  var sh = msgSheet_(GAL_SHEET, GAL_HEADERS, GAL_KEYS.map(function (_, i) { return i + 1; }));
  if (!GAL_COLS_OK_) { galEnsureCols_(sh); GAL_COLS_OK_ = true; } // 옛 시트(26칸)에는 새 칸(사용법영상)을 한 번 덧붙여요
  return sh;
}
function galEnsureCols_(sh) {
  var n = GAL_KEYS.length;
  try {
    if (sh.getMaxColumns() < n) sh.insertColumnsAfter(sh.getMaxColumns(), n - sh.getMaxColumns());
    for (var c = 27; c <= n; c++) { // 27열(사용법영상)부터는 나중에 덧붙은 칸이라 머리글이 비어 있으면 채워요
      var hc = sh.getRange(1, c);
      if (!String(hc.getValue() || '')) { try { sh.getRange(1, c, sh.getMaxRows(), 1).setNumberFormat('@'); } catch (e) {} hc.setValue(GAL_HEADERS[c - 1]).setFontWeight('bold'); }
    }
  } catch (e) {}
}
function galFSh_() { return msgSheet_(GALF_SHEET, GALF_HEADERS, [1, 2, 3, 4]); }
function galCSh_() { return msgSheet_(GALC_SHEET, GALC_HEADERS, [1, 2, 3, 4, 5, 6, 7]); }
function galRSh_() { return msgSheet_(GALR_SHEET, GALR_HEADERS, [1, 2, 3, 4, 5]); }
function galNow_() { return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd'T'HH:mm:ssXXX"); }
function galRev_() { return PropertiesService.getScriptProperties().getProperty('GAL_REV') || '0'; }
function galBump_() { PropertiesService.getScriptProperties().setProperty('GAL_REV', Date.now() + '.' + Math.floor(Math.random() * 1000)); try { CacheService.getScriptCache().remove('gal:block'); } catch (e) {} }
function galRepo_() { return PropertiesService.getScriptProperties().getProperty('GAL_REPO') || 'viceom81/jm-gallery'; }
function galUnc_(s) { return String(s == null ? '' : s).replace(/^'(?=[=+\-@])/, ''); }
function galRowObj_(v, r) {
  var o = { r: r };
  GAL_KEYS.forEach(function (k, i) { o[k] = v[i] == null ? '' : String(v[i]); });
  ['title', 'desc', 'how', 'name', 'sources', 'reason'].forEach(function (k) { o[k] = galUnc_(o[k]); });
  o.subjects = galJson_(o.subjects, []); o.grades = galJson_(o.grades, []); o.level = galJson_(o.level, []); o.tags = galJson_(o.tags, []);
  o.school = hubSchoolOf_(o.school); o.license = /^[a-z][a-z0-9-]{1,23}$/.test(o.license) ? o.license : 'school-free'; o.agreed = String(o.agreed || '').split(',').filter(function (x) { return /^R-[a-z]{2,12}$/.test(x); }); // 학교(비면 정문)·라이선스·동의 항목
  o.kind = o.kind === 'link' ? 'link' : 'html'; o.url = o.kind === 'link' ? String(o.url || '') : ''; o.repo = /^(?:alab-programs(?:-[0-9]{1,2})?|jm-gallery)?$/.test(o.repo) ? o.repo : '';
  o.showName = o.showName === 'Y'; o.bytes = Number(o.bytes) || 0; // thumb: '' | 'preset:키' | 'image:jpg|png|webp'
  o.checks = galJson_(o.checks, { block: [], warn: [], pass: [] }); o.cchecks = galJson_(o.cchecks, null);
  var vd = galJson_(o.video, null); o.video = vd && typeof vd === 'object' && galmVideoUrlOk_(vd.u) ? { u: String(vd.u), t: String(vd.t || '').slice(0, 40), h: galmVideoThumbOk_(vd.h) ? String(vd.h) : '' } : null; // 사용법 영상(없으면 null)
  var md = galJson_(o.manual, null); o.manual = md && typeof md === 'object' && galmManualUrlOk_(md.u) ? { u: String(md.u), t: String(md.t || '').slice(0, 40) } : null; // 설명서 PDF(없으면 null)
  return o;
}
function galRows_() {
  var sh = galSh_(), last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, GAL_KEYS.length).getValues().map(function (v, i) { return galRowObj_(v, i + 2); }).filter(function (o) { return o.id; });
}
function galRowBy_(id) {
  var rows = galRows_();
  for (var i = 0; i < rows.length; i++) if (rows[i].id === id) return rows[i];
  return null;
}
function galSet_(row, fields) { // fields: {키: 값}
  var sh = galSh_();
  Object.keys(fields).forEach(function (k) {
    var c = GAL_KEYS.indexOf(k); if (c < 0) return;
    var v = fields[k]; if (typeof v === 'string') v = noteCell_(v);
    sh.getRange(row.r, c + 1).setValue(v);
  });
}
function galId_(rows) {
  var day = Utilities.formatDate(new Date(), TZ, 'yyyyMMdd'), mx = 0;
  rows.forEach(function (o) { var m = /^g-(\d{8})-(\d{3})$/.exec(o.id); if (m && m[1] === day) mx = Math.max(mx, Number(m[2])); });
  return 'g-' + day + '-' + ('00' + (mx + 1)).slice(-3);
}
function galFileGet_(id, kind) { // 조각을 이어 붙인 base64 (없으면 '')
  var sh = galFSh_(), last = sh.getLastRow();
  if (last < 2) return '';
  var parts = [];
  sh.getRange(2, 1, last - 1, 4).getValues().forEach(function (v) { if (String(v[0]) === id && String(v[1]) === kind) parts.push({ s: Number(v[2]) || 0, d: String(v[3]) }); });
  parts.sort(function (a, b) { return a.s - b.s; });
  return parts.map(function (p) { return p.d; }).join('');
}
function galFilePut_(id, kind, b64) {
  var rows = [];
  for (var i = 0, n = 0; i < b64.length; i += GAL_CHUNK, n++) rows.push([id, kind, n, b64.slice(i, i + GAL_CHUNK)]);
  if (!rows.length) return;
  var sh = galFSh_(), at = sh.getLastRow() + 1;
  sh.getRange(at, 1, rows.length, 4).setValues(rows);
}
function galFileDrop_(id) {
  var sh = galFSh_(), last = sh.getLastRow();
  for (var r = last; r >= 2; r--) if (String(sh.getRange(r, 1).getValue()) === id) sh.deleteRow(r);
}

/* ── 주의사항판: 시트에 원문(raw) 그대로 보관, 해시 = 원문의 sha256 ── */
function galRules_() { // {rules, raw, version, hash, fromSheet}
  var sh = galRSh_(), last = sh.getLastRow(), raw = '', rules = null;
  if (last >= 2) { raw = String(sh.getRange(last, 4).getValue()); rules = galJson_(raw, null); }
  var fromSheet = !!(rules && rules.version);
  if (!fromSheet) { raw = GAL_DEFAULT_RAW; rules = galDefaultRules_(); }
  return { rules: rules, raw: raw, version: rules.version, hash: galSha_(raw), fromSheet: fromSheet };
}
function galRulesPub_() { var R = galRules_(); return { ok: true, version: R.version, hash: R.hash, updated: R.rules.updated || '', rules: R.rules, raw: R.raw }; }
function galRulesSave_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var cur = galRules_(), r = b.rules;
  if (!r || typeof r !== 'object') throw userErr_('rules', '저장할 주의사항이 없어요.');
  r = JSON.parse(JSON.stringify(r));
  var bad = galRulesValidate_(r, cur.rules);
  if (bad) throw userErr_('rules', bad);
  r.version = cur.version + 1;
  r.updated = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  r.reconsent = b.reconsent === false ? false : true;
  var raw = JSON.stringify(r, null, 2) + '\n', hash = galSha_(raw);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { galRSh_().appendRow([r.version, galNow_(), '관리자', raw, hash]); galBump_(); } finally { lock.releaseLock(); }
  var gh = 'skip', tok = PropertiesService.getScriptProperties().getProperty('GH_TOKEN');
  if (tok) {
    try { galGhPut_(tok, 'rules.json', Utilities.base64Encode(raw, Utilities.Charset.UTF_8), '주의사항 판 ' + r.version); gh = 'ok'; }
    catch (e) { gh = 'err'; }
  }
  return { ok: true, version: r.version, hash: hash, rules: r, gh: gh };
}

/* ── GitHub Contents API (토큰은 스크립트 속성 GH_TOKEN 에만) ── */
function galGh_(tok, method, path, payload) {
  var url = 'https://api.github.com/repos/' + galRepo_() + '/contents/' + path.split('/').map(encodeURIComponent).join('/');
  var opt = { method: method, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'jm-gallery-server' } };
  if (payload) { opt.contentType = 'application/json'; opt.payload = JSON.stringify(payload); }
  var res = UrlFetchApp.fetch(url, opt), text = res.getContentText();
  return { code: res.getResponseCode(), json: galJson_(text, {}) };
}
function galGhFail_(g, what) {
  var c = g.code;
  if (c === 401 || c === 403) return userErr_('ghauth', '토큰이 만료됐거나 권한이 없을 수 있어요. weather/gallery/TOKEN_RENEW.md 대로 새로 만들어 넣어 주세요. (잠시 너무 많이 불러서 막힌 경우라면 조금 뒤에 다시 해 보세요.)');
  if (c === 404) return userErr_('ghrepo', 'GitHub 저장소(' + galRepo_() + ')를 찾지 못했어요. 저장소 이름과 토큰의 저장소 선택을 확인해 주세요.');
  if (c === 409 || c === 422) return userErr_('ghconflict', 'GitHub에서 파일이 겹쳤어요. 잠시 뒤에 다시 눌러 주세요.');
  return userErr_('github', 'GitHub에 ' + what + ' 중 문제가 생겼어요(번호 ' + c + '). 잠시 뒤에 다시 해 주세요.');
}
/** 파일 하나 만들기/덮어쓰기. 돌려주는 값: 커밋 sha */
function galGhPut_(tok, path, b64, message) {
  var g = galGh_(tok, 'GET', path), sha = '';
  if (g.code === 200 && g.json && g.json.sha) sha = g.json.sha;
  else if (g.code !== 404) throw galGhFail_(g, '파일을 확인하는');
  var body = { message: message, content: b64 }; if (sha) body.sha = sha;
  var p = galGh_(tok, 'PUT', path, body);
  if (p.code !== 200 && p.code !== 201) throw galGhFail_(p, '파일을 올리는');
  return (p.json.commit && p.json.commit.sha) || '';
}
function galGhDelete_(tok, path, message) {
  var g = galGh_(tok, 'GET', path);
  if (g.code === 404) return '';
  if (g.code !== 200 || !g.json.sha) throw galGhFail_(g, '파일을 확인하는');
  var d = galGh_(tok, 'DELETE', path, { message: message, sha: g.json.sha });
  if (d.code !== 200) throw galGhFail_(d, '파일을 지우는');
  return (d.json.commit && d.json.commit.sha) || '';
}
/** index.json 을 읽어 mutate(index) 로 고친 뒤 올려요(겹치면 3번까지 다시). 커밋 sha 를 돌려줘요. */
function galIndexUpdate_(tok, mutate, message) {
  var last = null;
  for (var t = 0; t < 3; t++) {
    var g = galGh_(tok, 'GET', 'index.json'), idx = { v: 1, updated: '', rulesVersion: 0, apps: [] }, sha = '';
    if (g.code === 200 && g.json.content) {
      sha = g.json.sha;
      idx = galJson_(Utilities.newBlob(Utilities.base64Decode(String(g.json.content).replace(/\s+/g, ''))).getDataAsString('UTF-8'), idx);
    } else if (g.code !== 404) throw galGhFail_(g, 'index.json 을 읽는');
    if (!Array.isArray(idx.apps)) idx.apps = [];
    mutate(idx);
    idx.v = 1; idx.updated = galNow_();
    var body = { message: message, content: Utilities.base64Encode(JSON.stringify(idx, null, 2) + '\n', Utilities.Charset.UTF_8) }; if (sha) body.sha = sha;
    var p = galGh_(tok, 'PUT', 'index.json', body);
    if (p.code === 200 || p.code === 201) return (p.json.commit && p.json.commit.sha) || '';
    last = p;
    if (p.code !== 409 && p.code !== 422) break;
  }
  throw galGhFail_(last, 'index.json 을 올리는');
}
function galToken_() {
  var tok = PropertiesService.getScriptProperties().getProperty('GH_TOKEN');
  if (!tok) throw userErr_('ghtoken', 'GitHub 토큰이 아직 없어요. 시트 메뉴 「정문소식 → 갤러리 GitHub 토큰 넣기」를 먼저 해 주세요.');
  return tok;
}

/* ── 시트 메뉴: 토큰 넣기·확인 ── */
function galSetToken() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('갤러리 GitHub 토큰', '저장소 ' + galRepo_() + ' 에 파일을 올릴 때 쓰는 토큰이에요(github_pat_ 로 시작).\n이 글자는 스크립트 속성에만 저장되고 시트·코드·화면에는 남지 않아요.\n비우고 확인하면 저장된 토큰을 지워요.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var v = String(r.getResponseText() || '').trim(), props = PropertiesService.getScriptProperties();
  if (!v) { props.deleteProperty('GH_TOKEN'); ui.alert('저장된 GitHub 토큰을 지웠어요.'); return; }
  if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(v)) { ui.alert('토큰 모양이 맞지 않아요. github_pat_ 로 시작하는 긴 글자를 통째로 붙여 넣어 주세요.'); return; }
  props.setProperty('GH_TOKEN', v);
  ui.alert('저장했어요. 이어서 「갤러리 GitHub 연결 확인」을 눌러 보세요.');
}
/** Apps Script 편집기에서 한 번 실행해 「외부 서비스 연결」 권한을 허락하는 데 써요(갤러리 새 버전을 올린 직후 1번). */
function galAuthorize() {
  var r = UrlFetchApp.fetch('https://api.github.com/zen', { muteHttpExceptions: true, headers: { 'User-Agent': 'jm-gallery-server' } });
  Logger.log('GitHub 연결 권한 확인 끝(응답 ' + r.getResponseCode() + '). 이제 이 창을 닫아도 돼요.');
}
function galCheckToken() {
  var ui = SpreadsheetApp.getUi(), tok = PropertiesService.getScriptProperties().getProperty('GH_TOKEN');
  if (!tok) { ui.alert('아직 토큰이 없어요. 「갤러리 GitHub 토큰 넣기」를 먼저 해 주세요.'); return; }
  var res = UrlFetchApp.fetch('https://api.github.com/repos/' + galRepo_(), { muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'jm-gallery-server' } });
  var c = res.getResponseCode(), j = galJson_(res.getContentText(), {}), h = res.getHeaders() || {}, exp = h['github-authentication-token-expiration'] || h['GitHub-Authentication-Token-Expiration'] || '';
  var msg;
  if (c === 200 && j.permissions && j.permissions.push) msg = '연결 좋아요! 저장소 ' + galRepo_() + ' 에 파일을 올릴 수 있어요.' + (exp ? '\n토큰 만료일: ' + exp : '');
  else if (c === 200) msg = '저장소는 보이지만 쓰기 권한이 없어요. 토큰의 「Contents」 권한을 Read and write 로 해 주세요.';
  else if (c === 401) msg = '토큰이 만료됐거나 권한이 없을 수 있어요. weather/gallery/TOKEN_RENEW.md 대로 새로 만들어 넣어 주세요.';
  else if (c === 404) msg = '저장소 ' + galRepo_() + ' 를 찾지 못했어요. 저장소 이름과, 토큰을 만들 때 고른 저장소를 확인해 주세요.';
  else msg = 'GitHub 응답 번호 ' + c + ' — 잠시 뒤에 다시 해 보세요.';
  ui.alert(msg);
}

/* ───────────── 여러 학교 공유·심사(2026-12-08 추가) ─────────────
 * 에이랩은 모든 학교가 한 목록을 같이 써요. 어느 학교에서 올렸는지(school)를 접수 줄과 index.json 칸에 적어 두고, 심사·내리기는 지구별 LAB 전체 관리자(허브)만 해요.
 *   학교 등록: 스크립트 속성 GAL_SCHOOLS(JSON 목록, 없으면 [jeongmun, baebong]) + 허브 「학교설정」 시트에 나온 학교. 등록되지 않은 학교의 올리기는 거절(error:'school').
 *   galleryReport        {name?,token,id,kind:'copyright'|'privacy'|'other',note?,school?}  누구나(기기별 하루 5건, 같은 기기 같은 작품은 1건) → 시트 「갤러리신고」
 *   galleryReports       {atk}              관리자: 처리 안 한 신고를 작품별로 묶어서
 *   galleryReportClear   {atk,id}           관리자: 그 작품의 신고를 「확인」 처리
 *   galleryAddSchool     {atk,school,remove?}  관리자: 올리기 허용 학교 더하기·빼기(정문은 못 빼요) → {schools}
 * 옛 상황판(school·license 를 안 보내는)은 정문·「학급·학교에서 자유롭게 쓰기 허용」으로 접수돼요. 시트의 옛 줄(학교 칸 비어 있음)은 정문으로 봐요. */
function galSchools_() {
  var v = galJson_(PropertiesService.getScriptProperties().getProperty('GAL_SCHOOLS'), null), out = [];
  (Array.isArray(v) ? v : ['jeongmun', 'baebong']).concat([HUB_DEFAULT]).forEach(function (x) { x = String(x); if (HUB_SCHOOL_RE.test(x) && out.indexOf(x) < 0) out.push(x); });
  return out;
}
function galSchoolKnown_(id) {
  if (/^s[a-z]\d{9}$/.test(id)) return true; // 주소 하나로 연결한 학교(나이스 학교 번호로 만든 이름). 따로 등록하지 않아도 올릴 수 있어요
  if (galSchools_().indexOf(id) >= 0) return true;
  try { // 허브에서 설정을 저장한 학교도 등록된 것으로 봐요(드문 경우만 시트를 읽어요)
    var sh = hubSh_(), last = sh.getLastRow();
    if (last >= 2) { var vals = sh.getRange(2, 1, last - 1, 1).getValues(); for (var i = 0; i < vals.length; i++) if (String(vals[i][0]) === id) return true; }
  } catch (e) {}
  return false;
}
function galSchoolIn_(v) { // 올리기 본문의 school: 비면 정문, 모양이 틀리거나 등록 안 됐으면 거절
  var s = String(v == null ? '' : v).trim();
  if (!s) return HUB_DEFAULT;
  if (!HUB_SCHOOL_RE.test(s)) throw userErr_('school', '학교 표시가 맞지 않아요.');
  if (!galSchoolKnown_(s)) throw userErr_('school', '이 학교는 아직 에이랩 올리기가 등록되지 않았어요. 지구별 LAB 관리자에게 알려 주세요.');
  return s;
}
function galLicenseIn_(v, rules) {
  var list = (Array.isArray(rules.licenses) && rules.licenses.length ? rules.licenses : [{ id: 'school-free', 'default': true }]), s = String(v == null ? '' : v).trim();
  if (!s) { var d = list.filter(function (x) { return x['default']; })[0] || list[0]; return String(d.id); }
  for (var i = 0; i < list.length; i++) if (String(list[i].id) === s) return s;
  throw userErr_('bad', '라이선스 선택이 맞지 않아요.');
}
function galAddSchool_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var id = hubSchool_(b.school), cur = galSchools_(), lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (b.remove === true) { if (id === HUB_DEFAULT) throw userErr_('school', '정문은 뺄 수 없어요.'); cur = cur.filter(function (x) { return x !== id; }); }
    else if (cur.indexOf(id) < 0) cur.push(id);
    PropertiesService.getScriptProperties().setProperty('GAL_SCHOOLS', JSON.stringify(cur));
    galBump_();
  } finally { lock.releaseLock(); }
  return { ok: true, schools: cur, rev: galRev_() };
}
function galpSh_() { return msgSheet_(GALP_SHEET, GALP_HEADERS, [1, 2, 3, 4, 5, 6, 7]); }
function galReport_(b) {
  var id = String(b.id == null ? '' : b.id), kind = String(b.kind == null ? '' : b.kind) || 'other'; // 종류를 안 보내는 화면(문제가 있어요 단추)은 「기타」
  if (!/^[A-Za-z0-9_-]{3,64}$/.test(id)) throw userErr_('bad', '작품 번호가 맞지 않아요.');
  if (GAL_REPORT_KINDS.indexOf(kind) < 0) throw userErr_('bad', '신고 종류를 골라 주세요.');
  var noteRaw = String(b.note == null ? '' : b.note).replace(/\n+/g, ' ').trim(), note = noteRaw ? noteLine_(noteRaw, 100) : ''; // 메모는 없어도 돼요
  var dev = msgHash_(msgTok_(b.token != null ? b.token : b.tok)).slice(0, 16), today = msgBucket_('yyyyMMdd');
  var sc = String(b.school == null ? '' : b.school).trim(); sc = HUB_SCHOOL_RE.test(sc) ? sc : HUB_DEFAULT;
  var title = '', down = false;
  if (msgOver_('gal:rp:' + dev + ':' + today, GAL_REPORT_DAY, 90000)) throw userErr_('limit', '오늘은 더 신고할 수 없어요. 내일 다시 알려 주세요.');
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var o = galRowBy_(id);
    if (!o || (o.status !== GAL_ST.pub && o.status !== GAL_ST.hide)) throw userErr_('none', '이 프로그램은 신고할 수 없어요(전시 중인 작품만 신고할 수 있어요).');
    var sh = galpSh_(), last = sh.getLastRow(), devs = {}; devs[dev] = 1; title = o.title;
    if (last >= 2) {
      var vals = sh.getRange(2, 1, last - 1, 7).getValues();
      for (var i = 0; i < vals.length; i++) if (String(vals[i][1]) === id && String(vals[i][4]) === dev && !String(vals[i][6])) return { ok: true, dup: true, message: '이미 알려 주셨어요. 관리자가 확인해요.' };
      vals.forEach(function (v) { if (String(v[1]) === id && !String(v[6])) devs[String(v[4])] = 1; });
    }
    sh.appendRow([galNow_(), id, kind, noteCell_(note), dev, sc, '']);
    if (o.status === GAL_ST.pub && o.by === GAL_AUTO_BY && Object.keys(devs).length >= GAL_REPORT_HIDE) { try { galHideRow_(o, true, '자동(신고)'); down = true; } catch (e) {} } // GitHub 오류여도 신고는 남아요
    galBump_();
  } finally { lock.releaseLock(); }
  ntfEvent_('rep', title);
  return { ok: true, hidden: down, message: down ? '알려 주셔서 고마워요. 확인할 때까지 전시를 내렸어요.' : '알려 주셔서 고마워요. 관리자가 확인해요.' };
}
/** 처리 안 한 신고를 작품별로 묶어요: [{id,title,school,status,n,kinds:{…},notes:[…],last}] (많은 순) */
function galReportList_(rows) {
  var sh = galpSh_(), last = sh.getLastRow(), by = {}, order = [];
  if (last < 2) return [];
  var byId = {}; (rows || galRows_()).forEach(function (o) { byId[o.id] = o; });
  sh.getRange(2, 1, last - 1, 7).getValues().forEach(function (v) {
    if (String(v[6]) || !String(v[1])) return;
    var id = String(v[1]), o = byId[id]; if (!o || o.status === GAL_ST.del) return;
    var g = by[id]; if (!g) { g = by[id] = { id: id, title: o.title, school: o.school, status: o.status, n: 0, kinds: {}, notes: [], last: '' }; order.push(id); }
    g.n++; var k = String(v[2]); g.kinds[k] = (g.kinds[k] || 0) + 1;
    var note = galUnc_(String(v[3] || '')); if (note && g.notes.length < 5) g.notes.push(note);
    var at = v[0] instanceof Date ? Utilities.formatDate(v[0], TZ, "yyyy-MM-dd'T'HH:mm:ssXXX") : String(v[0]); if (at > g.last) g.last = at;
  });
  return order.map(function (i) { return by[i]; }).sort(function (a, c) { return c.n - a.n || (a.last < c.last ? 1 : -1); });
}
function galReports_(b) { var h = msgAdmin_(b.atk); msgRenew_(h); return { ok: true, reports: galReportList_(null), rev: galRev_() }; }
function galReportClear_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var id = String(b.id == null ? '' : b.id), lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var sh = galpSh_(), last = sh.getLastRow();
    for (var r = 2; r <= last; r++) if (String(sh.getRange(r, 2).getValue()) === id && !String(sh.getRange(r, 7).getValue())) sh.getRange(r, 7).setValue('확인 ' + galNow_().slice(0, 10));
    galBump_();
  } finally { lock.releaseLock(); }
  return { ok: true, id: id, rev: galRev_() };
}
/** Apps Script 편집기에서 한 번 실행: 저장소의 새 주의사항(GAL_DEFAULT_RAW, 판 3 이상)을 「주의사항판」 시트에 올리고, 토큰이 있으면 저장소 rules.json 도 갱신해요.
 *  이미 시트의 판이 같거나 더 새것이면 아무것도 안 해요(관리자가 화면에서 고친 판은 지우지 않아요). */
function galRulesUpgrade() {
  var cur = galRules_(), def = galDefaultRules_();
  if (cur.fromSheet && cur.version >= def.version) { Logger.log('이미 최신이에요(판 ' + cur.version + ').'); return; }
  var raw = GAL_DEFAULT_RAW, hash = galSha_(raw), lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { galRSh_().appendRow([def.version, galNow_(), '지구별 LAB 관리자', raw, hash]); galBump_(); } finally { lock.releaseLock(); }
  var tok = PropertiesService.getScriptProperties().getProperty('GH_TOKEN'), gh = 'skip';
  if (tok) { try { galGhPut_(tok, 'rules.json', Utilities.base64Encode(raw, Utilities.Charset.UTF_8), '주의사항 판 ' + def.version + '(여러 학교 공유)'); gh = 'ok'; } catch (e) { gh = 'err'; } }
  Logger.log('주의사항 판 ' + def.version + ' 을 올렸어요(저장소 rules.json: ' + gh + ').');
}

/* ── 라우터 ── */
function galRoute_(b) {
  var a = String(b.action);
  if (a === 'galleryRules') return b.atk ? galRulesSave_(b) : galRulesPub_();
  if (a === 'galleryUpload') return galUpload_(b);
  if (a === 'galleryMine') return galMine_(b);
  if (a === 'galleryBlocklist') return galBlocklist_();
  if (a === 'galleryLikesPut') return galLikesPut_(b);
  if (a === 'galleryList') return galList_(b);
  if (a === 'galleryGet') return galGet_(b);
  if (a === 'galleryApprove') return galApprove_(b);
  if (a === 'galleryReject') return galReject_(b);
  if (a === 'galleryHide') return galHide_(b);
  if (a === 'galleryDelete') return galDelete_(b);
  if (a === 'galleryReport') return galReport_(b);
  if (a === 'galleryReports') return galReports_(b);
  if (a === 'galleryReportClear') return galReportClear_(b);
  if (a === 'galleryAddSchool') return galAddSchool_(b);
  if (a === 'galleryManageList') return galmList_(b);
  if (a === 'galleryManageGetCode') return galmGetCode_(b);
  if (a === 'galleryManageHistory') return galmHistory_(b);
  if (a === 'galleryManageEditMeta') return galmEditMeta_(b);
  if (a === 'galleryManageEditCode') return galmEditCode_(b);
  if (a === 'galleryManageRestore') return galmRestore_(b);
  if (a === 'galleryManageEditLink') return galmEditLink_(b);
  if (a === 'galleryManageHide') return galmHide_(b);
  if (a === 'galleryManageDelete') return galmDelete_(b);
  throw userErr_('action', '모르는 동작이에요.');
}

/* ── 올리기(교사) ── */
function galList3_(v, maxN, maxLen, re) { // 짧은 글 목록 다듬기
  var out = [];
  (Array.isArray(v) ? v : []).forEach(function (x) {
    var s = String(x == null ? '' : x).replace(/[\u0000-\u001F<>&"'`=+@]/g, '').trim();
    if (s && s.length <= maxLen && (!re || re.test(s)) && out.indexOf(s) < 0 && out.length < maxN) out.push(s);
  });
  return out;
}
function galTxt_(v, max, label, required) { // 한 줄 글 다듬기: 줄바꿈 → 공백(사용법은 줄바꿈 유지)
  var s = String(v == null ? '' : v).trim();
  if (!s) { if (required) throw userErr_('bad', label + '을(를) 적어 주세요.'); return ''; }
  s = noteLine_(s.replace(/\n+/g, ' '), 2000);
  if (s.length > max) throw userErr_('bad', label + '은(는) ' + max + '자까지예요.');
  return s;
}
function galMeta_(m, lim) {
  m = m || {};
  var how = String(m.how == null ? '' : m.how).trim(), howOut = '';
  if (how) {
    var lines = how.split(/\n+/).map(function (x) { return x.trim(); }).filter(String).slice(0, 8);
    howOut = noteLine_(lines.join('\n'), 2000);
    if (howOut.length > lim.maxHow) throw userErr_('bad', '사용법은 ' + lim.maxHow + '자까지예요.');
  }
  return {
    title: galTxt_(m.title, lim.maxTitle, '제목', true), desc: galTxt_(m.desc, lim.maxDesc, '설명', false), how: howOut, sources: galTxt_(m.sources, lim.maxSources, '출처', false),
    subjects: galList3_(m.subjects, 4, 30, /^[a-z][a-z0-9_]*$/), grades: galList3_(m.grades, 6, 10), level: galList3_(m.level, 4, 12), tags: galList3_(m.tags, 8, 12),
    showName: m.authorShown === false ? false : true,
    video: (m.videoUrl === undefined && m.videoTitle === undefined && m.videoThumb === undefined) ? null : galmVideoClean_(m.videoUrl, m.videoTitle, m.videoThumb), // null = 건드리지 않음 · {url:'',title:''} = 지움
    manual: (m.manualUrl === undefined && m.manualTitle === undefined) ? null : galmManualClean_(m.manualUrl, m.manualTitle) // 설명서 PDF: 같은 규칙
  };
}
/* ── 링크(주소) 올리기 (type:'link') ───────────────────────────────────────────────
 * 화면(weather/js/gallery-link.js)의 problem() 과 같은 규칙이에요. 화면에서 걸러도 서버가 한 번 더 걸러요(화면은 믿지 않아요).
 * Apps Script 에는 URL 클래스가 없어서 주소를 손으로 풀어 봐요. 규칙 문서(rules.links)가 있으면 그 목록이 우선, 없으면 아래 기본값. */
var GAL_LINK_DEF = {
  maxLen: 300,
  shorteners: ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd', 'cutt.ly', 'ow.ly', 'buff.ly', 'rebrand.ly', 'shorturl.at', 'vo.la', 'me2.do', 'han.gl', 'url.kr', 'bitly.com', 'rb.gy', 'tiny.cc', 'lnkd.in', 'zrr.kr', 'vvd.bz'],
  blockHosts: ['pastebin.com', 'paste.ee', 'hastebin.com', 'transfer.sh', 'anonfiles.com', 'mega.nz', 'mediafire.com', 'discord.gg', 't.me', 'wa.me', 'kakao.to', 'open.kakao.com', 'line.me', 'invite.kakao.com'],
  blockTlds: ['zip', 'mov', 'xyz', 'top', 'click', 'work', 'gq', 'tk', 'ml', 'cf', 'ga'],
  badExt: ['exe', 'msi', 'bat', 'cmd', 'com', 'scr', 'pif', 'lnk', 'vbs', 'vbe', 'wsf', 'ps1', 'sh', 'bash', 'jar', 'apk', 'ipa', 'dmg', 'pkg', 'deb', 'rpm', 'iso', 'img', 'dll', 'sys', 'reg', 'hta', 'cpl', 'zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz', 'cab', 'alz', 'egg', 'js', 'mjs', 'swf'],
  askKeys: ['password', 'passwd', 'pwd', 'token', 'secret', 'apikey', 'api_key', 'access_token', 'auth', 'session', 'sid', 'key']
};
var GAL_HTML_ONLY_ = ['R-send', 'R-size', 'R-media', 'R-font']; // 규칙 항목에 for 칸이 없는 옛 판일 때, 링크에 해당하지 않는(html 파일 전용) 항목
/** 규칙 항목이 이 종류(html|link)에 해당하나 — 화면 JMGalleryLink.itemApplies 와 같아요. */
function galItemFor_(it, type) {
  if (!it) return false;
  if (it['for']) return it['for'] === (type === 'link' ? 'link' : 'html');
  return type === 'link' ? GAL_HTML_ONLY_.indexOf(it.id) < 0 : true;
}
function galLinkList_(rules, k) { var L = rules && rules.links; return L && Array.isArray(L[k]) ? L[k] : GAL_LINK_DEF[k]; }
function galLinkHostIn_(host, list) {
  host = String(host || '').toLowerCase().replace(/\.$/, '');
  return (list || []).some(function (h) { h = String(h).toLowerCase(); return host === h || host.slice(-h.length - 1) === '.' + h; });
}
function galLinkNorm_(u) { return String(u == null ? '' : u).replace(/[​-‍⁠﻿]/g, '').trim().replace(/^https:\/\//i, 'https://'); }
/** 문제가 있으면 쉬운 말 한 줄, 없으면 ''. */
function galLinkProblem_(u, rules) {
  var max = Number(rules && rules.links && rules.links.maxLen); if (!(max >= 50 && max <= 1000)) max = GAL_LINK_DEF.maxLen;
  u = galLinkNorm_(u);
  if (!u) return '주소를 넣어 주세요.';
  if (u.length > max) return '주소가 너무 길어요(' + max + '자까지).';
  if (/^(?:javascript|data|vbscript|file|blob|about|ftp|intent|mailto|tel|sms):/i.test(u)) return '이 주소는 쓸 수 없어요. https:// 로 시작하는 인터넷 페이지 주소만 넣어 주세요.';
  if (/[\s\u0000-\u001f\u007f\\<>"'`{}|^]/.test(u)) return '주소에 띄어쓰기나 특수 글자가 있어요.';
  if (/^http:\/\//i.test(u)) return 'http:// 주소는 안전하지 않아서 올릴 수 없어요. https:// 주소를 올려 주세요.';
  if (u.indexOf('https://') !== 0) return '주소는 https:// 로 시작해야 해요.';
  var m = /^https:\/\/([^\/?#]*)([^?#]*)(?:\?([^#]*))?(?:#.*)?$/.exec(u);
  if (!m || !m[1]) return '주소 모양이 맞지 않아요.';
  var auth = m[1], path = m[2] || '', query = m[3] || '';
  if (auth.indexOf('@') >= 0) return '주소에 아이디·비밀번호가 들어 있어요.';
  if (auth.charAt(0) === '[') return '숫자(IP) 주소는 올릴 수 없어요. 이름이 있는 주소를 써 주세요.';
  var host = auth, port = '', pm = /^(.*):(\d*)$/.exec(auth);
  if (pm) { host = pm[1]; port = pm[2]; }
  if (port && port !== '443') return '특수한 포트 번호가 있는 주소는 올릴 수 없어요.';
  host = host.toLowerCase().replace(/\.$/, '');
  if (host.indexOf(':') >= 0) return '숫자(IP) 주소는 올릴 수 없어요. 이름이 있는 주소를 써 주세요.';
  if (!/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)+$/.test(host)) return host.indexOf('.') < 0 ? '인터넷에 공개된 주소만 올릴 수 있어요.' : '주소 모양이 맞지 않아요.';
  if (host === 'localhost' || /\.(?:local|localhost|internal|lan|home|corp|intranet)$/.test(host)) return '인터넷에 공개된 주소만 올릴 수 있어요.';
  var tld = host.slice(host.lastIndexOf('.') + 1);
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || !/^[a-z]/.test(tld)) return '숫자(IP) 주소는 올릴 수 없어요. 이름이 있는 주소를 써 주세요.'; // 끝 마디가 글자로 시작하지 않으면 모두 숫자 주소(0x7f.1 · 2130706433 …)
  if (/(?:^|\.)xn--/.test(host)) return '이름이 특수 글자로 바뀐 주소는 올릴 수 없어요. 관리자에게 알려 주세요.';
  var LK = rules && rules.links;
  if ((!LK || LK.blockShorteners !== false) && galLinkHostIn_(host, galLinkList_(rules, 'shorteners'))) return '줄인 주소(bit.ly 같은 것)는 어디로 가는지 알 수 없어서 올릴 수 없어요. 원래 주소를 올려 주세요.';
  if (galLinkHostIn_(host, galLinkList_(rules, 'blockHosts'))) return '이 사이트의 주소는 올릴 수 없어요(파일 올리기·메신저 초대 주소).';
  if (galLinkList_(rules, 'blockTlds').indexOf(tld) >= 0) return '이 주소 끝(.' + tld + ')은 위험한 사이트가 많아서 올릴 수 없어요. 관리자에게 알려 주세요.';
  var em = /\.([A-Za-z0-9]{1,5})$/.exec(path.replace(/\/+$/, ''));
  if (em && GAL_LINK_DEF.badExt.indexOf(em[1].toLowerCase()) >= 0) return '파일을 바로 내려받는 주소(.' + em[1].toLowerCase() + ')는 올릴 수 없어요. 그 파일이 있는 설명 페이지 주소를 올려 주세요.';
  var q = query ? query.split('&') : [];
  for (var i = 0; i < q.length; i++) {
    var kv = q[i].split('='), k = '';
    try { k = decodeURIComponent((kv[0] || '').replace(/\+/g, ' ')).toLowerCase(); } catch (e) { k = String(kv[0] || '').toLowerCase(); }
    if (k && GAL_LINK_DEF.askKeys.indexOf(k) >= 0 && kv[1]) return '주소 뒤쪽에 비밀번호·열쇠처럼 보이는 부분(' + k + '=)이 있어요. 그 부분을 지운 주소를 올려 주세요.';
  }
  return '';
}
/** 같은 주소인지 보는 열쇠(www. 와 끝 / 와 # 뒤는 무시) */
function galLinkKey_(u) {
  var m = /^https:\/\/([^\/?#]*)([^?#]*)(\?[^#]*)?/.exec(galLinkNorm_(u));
  return m ? (m[1].toLowerCase().replace(/^www\./, '').replace(/:443$/, '') + m[2].replace(/\/+$/, '') + (m[3] || '')).slice(0, 300) : '';
}
/** 링크 접수용 「점검 결과」: 파일이 없으니 코드 점검은 없고, 제목·설명에 전화·이메일·주민번호 모양이 있으면 개인정보 주의(C-pii)만 남겨서 심사 때 보여요. */
function galLinkChecks_(meta, rules) {
  var t = String(meta.title || '') + ' ' + String(meta.desc || '') + ' ' + String(meta.how || ''), warn = [];
  if (/\d{6}\s?-\s?[1-4]\d{6}|01[016789][- .]?\d{3,4}[- .]?\d{4}|[A-Za-z0-9._%+-]{1,40}@[A-Za-z0-9-]{1,40}\.[A-Za-z]{2,}/.test(t)) warn.push({ id: 'C-pii', n: 1, d: '제목·설명에 전화번호·이메일처럼 보이는 글자가 있어요' });
  return { v: Number(rules && rules.version) || 0, bytes: 0, block: [], warn: warn, pass: [] };
}
/** 대표 그림: null → '' · preset → 'preset:키' · image(data URL) → {ext, b64}. 모양이 틀리면 userErr_. */
function galThumb_(t, lim) {
  if (t == null || t === '') return { spec: '', b64: '' };
  if (typeof t !== 'object') throw userErr_('bad', '대표 그림 모양이 맞지 않아요.');
  if (t.kind === 'preset') {
    if (GAL_PRESETS.indexOf(String(t.key)) < 0) throw userErr_('bad', '모르는 대표 그림이에요.');
    return { spec: 'preset:' + t.key, b64: '' };
  }
  if (t.kind !== 'image') throw userErr_('bad', '대표 그림 모양이 맞지 않아요.');
  var m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+\/]+={0,2})$/.exec(String(t.data == null ? '' : t.data).replace(/\s+/g, ''));
  if (!m) throw userErr_('bad', '대표 그림은 JPEG·PNG·WEBP 그림만 돼요.');
  if (m[2].length > Math.ceil(lim.maxThumbBytes * 4 / 3) + 8) throw userErr_('size', '대표 그림이 너무 커요(' + Math.round(lim.maxThumbBytes / 1000) + 'KB 이하).');
  var tb = Utilities.base64Decode(m[2]), k = function (i) { return tb[i] & 255; }, ok = false;
  if (m[1] === 'jpeg') ok = tb.length > 3 && k(0) === 0xFF && k(1) === 0xD8 && k(2) === 0xFF;
  else if (m[1] === 'png') ok = tb.length > 8 && k(0) === 0x89 && k(1) === 0x50 && k(2) === 0x4E && k(3) === 0x47;
  else ok = tb.length > 12 && k(0) === 0x52 && k(1) === 0x49 && k(2) === 0x46 && k(3) === 0x46 && k(8) === 0x57 && k(9) === 0x45 && k(10) === 0x42 && k(11) === 0x50;
  if (!ok) throw userErr_('bad', '대표 그림 파일이 깨졌어요.');
  var ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  return { spec: 'image:' + ext, b64: m[2] };
}
function galUpload_(b) {
  // 교사 PIN 은 받지 않아요(2026-12-05). 이름 필수·기기 한도·크기·자동점검·동의 검사로 막고, 게시는 관리자 승인으로만 돼요.
  var name = msgName_(b.name), token = msgTok_(b.token != null ? b.token : b.tok), dev = msgHash_(token).slice(0, 16), today = msgBucket_('yyyyMMdd');
  var school = galSchoolIn_(b.school); // 올린 학교(서버에서 검증: 모양 + 등록된 학교). 안 보내면(옛 상황판) 정문
  var R = galRules_(), rules = R.rules, lim = rules.limits;
  var license = galLicenseIn_(b.license, rules);
  var isLink = (b.type === 'link' || !!(b.meta && b.meta.type === 'link')); // 링크(주소) 올리기: 파일 없이 주소만(meta.url)
  var ks = 'gal:us:' + school + ':' + today;
  // 접수 한도는 「접수가 끝난 것」만 세요(점검에 걸려 고쳐 다시 올리는 것은 안 세요). 시도 횟수는 따로 넉넉하게 막아요.
  var cache = CacheService.getScriptCache(), kd = 'gal:ud:' + dev + ':' + today, ka = 'gal:all:' + today;
  if ((Number(cache.get(kd)) || 0) >= lim.perDay) throw userErr_('limit', '오늘은 더 올릴 수 없어요(한 기기에서 하루 ' + lim.perDay + '번까지예요). 내일 다시 올려 주세요.');
  if ((Number(cache.get(ks)) || 0) >= (Number(lim.perDaySchool) || GAL_SCHOOL_DAY)) throw userErr_('limit', '오늘 이 학교에서 올린 프로그램이 너무 많아요(하루 ' + (Number(lim.perDaySchool) || GAL_SCHOOL_DAY) + '개까지예요). 내일 다시 올려 주세요.');
  if ((Number(cache.get(ka)) || 0) >= GAL_ALL_DAY) throw userErr_('limit', '오늘 접수가 너무 많아요. 내일 다시 올려 주세요.');
  if (msgOver_('gal:try:' + dev + ':' + today, 60, 90000)) throw userErr_('limit', '오늘은 시도가 너무 많아요. 내일 다시 해 주세요.');
  if (rules.killSwitch === true) throw userErr_('closed', '갤러리 올리기가 잠시 멈춰 있어요.');
  // 동의: 지금 판과 같아야 하고(판번호), 시트에 원문이 있는 판이면 원문 해시도 같아야 해요. 꼭 확인(must) 항목이 모두 들어 있어야 해요
  if (Number(b.rulesVersion) !== R.version || (R.fromSheet && String(b.rulesHash || '') !== R.hash)) throw userErr_('rules', '주의사항이 새로 바뀌었어요. 다시 확인해 주세요.');
  var agreed = Array.isArray(b.agreed) ? b.agreed.map(String) : [], need = [];
  rules.items.forEach(function (it) { if (it.level === 'must' && galItemFor_(it, isLink ? 'link' : 'html')) need.push(it.id); });
  for (var i = 0; i < need.length; i++) if (agreed.indexOf(need[i]) < 0) throw userErr_('agree', '주의사항 「' + need[i] + '」에 동의 표시를 해 주세요.');
  var meta = galMeta_(b.meta, lim);
  var b64 = String(b.html == null ? '' : b.html).replace(/\s+/g, '');
  var linkUrl = '';
  if (isLink) { // 링크: 파일을 같이 보낼 수 없어요. 주소는 서버가 다시 검사해요
    if (b64) throw userErr_('bad', '링크에는 파일을 같이 올릴 수 없어요.');
    var lp = galLinkProblem_(b.meta && b.meta.url, rules); if (lp) throw userErr_('link', lp);
    linkUrl = galLinkNorm_(b.meta.url);
  } else if (!b64) throw userErr_('bad', '올릴 파일이 없어요.');
  if (b64.length > Math.ceil(lim.maxBytes * 4 / 3) + 8) throw userErr_('size', '파일이 너무 커요(' + Math.round(lim.maxBytes / 1024) + 'KB 이하만 돼요).');
  if (!isLink && !/^[A-Za-z0-9+\/]+={0,2}$/.test(b64)) throw userErr_('bad', '파일 자료 모양이 맞지 않아요.');
  var bytes = Utilities.base64Decode(b64), sha = galSha_(bytes);
  if ((b.bytes != null && Number(b.bytes) !== bytes.length) || (b.sha256 && String(b.sha256).toLowerCase() !== sha)) throw userErr_('bad', '파일이 보내는 동안 달라졌어요. 다시 올려 주세요.');
  var text = Utilities.newBlob(bytes).getDataAsString('UTF-8');
  var res = isLink ? galLinkChecks_(meta, rules) : galRunChecks_(text, bytes.length, rules, meta);
  if (res.block.length) return { ok: false, error: 'block', message: '자동 점검에서 걸린 곳이 있어요. 고친 뒤 다시 올려 주세요.', checks: res };
  var th = galThumb_(b.meta && b.meta.thumb, lim);
  var cc = b.checks && typeof b.checks === 'object' ? { block: galList3_(b.checks.block, 40, 20, /^C-[a-z0-9-]+$/), warn: galList3_(b.checks.warn, 40, 20, /^C-[a-z0-9-]+$/), v: R.version } : null;
  var id, waitN = null, pubNow = false, hold = [], lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var rows = galRows_(), pend = rows.filter(function (o) { return o.status === GAL_ST.wait; }).length; waitN = pend + 1;
    if (pend >= GAL_PENDING_CAP) throw userErr_('limit', '승인을 기다리는 프로그램이 너무 많아요. 관리자가 정리한 뒤 다시 올려 주세요.');
    var samePend = rows.filter(function (o) { return o.status === GAL_ST.wait && (o.name === name || o.name === noteCell_(name)); }).length;
    if (isLink && galLinkKey_(linkUrl) && rows.some(function (o) { return o.kind === 'link' && o.status !== GAL_ST.rej && o.status !== GAL_ST.del && galLinkKey_(o.url) === galLinkKey_(linkUrl); })) throw userErr_('dup', '이미 올라와 있거나 승인을 기다리는 링크예요.');
    if (samePend >= GAL_NAME_PENDING_CAP) throw userErr_('limit', '같은 이름으로 승인을 기다리는 프로그램이 너무 많아요(' + GAL_NAME_PENDING_CAP + '개). 관리자가 확인한 뒤 다시 올려 주세요.');
    id = galId_(rows);
    var at = galNow_(), checksJson = JSON.stringify(res);
    if (checksJson.length > 40000) checksJson = JSON.stringify({ v: res.v, bytes: res.bytes, block: [], warn: res.warn.slice(0, 40), pass: res.pass });
    var line = [id, at, noteCell_(name), dev, noteCell_(meta.title), noteCell_(meta.desc), noteCell_(meta.how), JSON.stringify(meta.subjects), JSON.stringify(meta.grades), JSON.stringify(meta.level), JSON.stringify(meta.tags),
      noteCell_(meta.sources), meta.showName ? 'Y' : 'N', bytes.length, sha, th.spec, checksJson, cc ? JSON.stringify(cc) : '', GAL_ST.wait, '', '', '', '', 1, R.version, at, (meta.video && meta.video.url) ? JSON.stringify({ u: meta.video.url, t: meta.video.title, h: meta.video.thumb || '' }) : '', (meta.manual && meta.manual.url) ? JSON.stringify({ u: meta.manual.url, t: meta.manual.title }) : '', school, license, agreed.filter(function (x) { return /^R-[a-z]{2,12}$/.test(x); }).join(',')].concat(isLink ? ['link', linkUrl] : []);
    galSh_().appendRow(line);
    if (!isLink) galFilePut_(id, 'html', b64);
    if (th.b64) galFilePut_(id, 'thumb', th.b64);
    galCSh_().appendRow([at, noteCell_(name), dev, id, R.version, String(b.rulesHash || R.hash), agreed.filter(function (x) { return /^R-[a-z]{2,12}$/.test(x); }).join(',')]);
    // 링크도 파일도: 바로 전시 + 사후 검토(안 되면 기존 승인 흐름)
    try {
      if (isLink) pubNow = galAutoPublishLink_(galRowBy_(id), R);
      else { hold = galFileHold_(text, res, meta, rules); pubNow = !hold.length && galAutoPublishFile_(galRowBy_(id), R, b64); }
    } catch (e) { pubNow = false; }
    galBump_();
    try { cache.put(kd, String((Number(cache.get(kd)) || 0) + 1), 90000); cache.put(ka, String((Number(cache.get(ka)) || 0) + 1), 90000); cache.put(ks, String((Number(cache.get(ks)) || 0) + 1), 90000); } catch (e) {}
  } finally { lock.releaseLock(); }
  ntfEvent_(pubNow ? 'pub' : 'gal', meta.title, pubNow ? waitN - 1 : waitN); // 선생님 메일 알림(제목 앞 40자·숫자만, 10분 묶음 · 실패해도 접수는 그대로). 바로 전시한 링크는 대기 수에 안 넣어요
  if (pubNow) return { ok: true, id: id, status: 'published', school: school, message: '올렸어요. 바로 전시관에 걸렸어요. 관리자가 나중에 한 번 더 확인하고, 문제가 있으면 내려요.', checks: res, rev: galRev_() };
  return { ok: true, id: id, status: 'pending', school: school, hold: hold, message: '올렸어요. ' + (hold.length ? '자동 점검에서 「' + hold.join('·') + '」이(가) 보여서, ' : '') + '지구별 LAB 관리자가 확인한 뒤에 모든 학교 에이랩에 나와요.', checks: res, rev: galRev_() };
}
/** html 파일 「즉시 공개 + 사후 검토」(2026-12-29): 바로 걸지 않고 사람이 먼저 볼 까닭 목록(빈 목록이면 바로 전시). 시트·네트워크를 쓰지 않아요.
 *  막기(block) 점검은 이 앞에서 이미 접수를 거절했어요. 그 밖의 주의(저장·글꼴·바깥 그림 등)는 격리 창이 막아 주므로 바로 걸고 점검 결과에만 남겨요.
 *  이름만 적힌 학생 이름이나 그림 속 얼굴은 기계가 알아보지 못해요 → 사진(JPEG·WEBP)이 든 파일은 사람이 먼저 봐요. */
var GAL_HOLD = { 'C-pii': '개인정보처럼 보이는 글자', 'C-obf': '읽기 어려운 코드', 'C-nav': '다른 화면으로 넘어가는 코드', 'C-copy': '출처가 비어 있는 그림' };
var GAL_PHOTO_MIN = 15000; // 이보다 작은 그림은 단추·아이콘으로 봐요
function galHasPhoto_(text) { var re = /data:image\/(?:jpe?g|webp|heic|avif);base64,([A-Za-z0-9+\/=]+)/gi, m; while ((m = re.exec(text)) !== null) if (m[1].length * 3 / 4 >= GAL_PHOTO_MIN) return true; return false; }
function galFileHold_(text, res, meta, rules) {
  var out = [], add = function (t) { if (t && out.indexOf(t) < 0) out.push(t); };
  (res.warn || []).forEach(function (x) { add(GAL_HOLD[x.id]); });
  if (galLinkChecks_(meta, rules).warn.length) add(GAL_HOLD['C-pii']);
  if (galHasPhoto_(text)) add('사진');
  if ((meta.tags || []).indexOf('링크') >= 0) add('링크 안내 카드'); // 링크를 파일로 바꿔 보낸 옛 화면: 주소 검사를 건너뛰지 못하게
  return out;
}
/** 접수 줄을 쓴 직후(잠금 안) 호출해요. 전시했으면 true. 스크립트 속성 GAL_FILE_AUTO 가 off 이거나 GitHub 오류면 「대기」로 남아 기존 승인 화면에서 처리해요. */
function galAutoPublishFile_(o, R, b64) {
  if (!o || o.kind === 'link' || o.status !== GAL_ST.wait || (o.checks.block || []).length) return false;
  if (String(PropertiesService.getScriptProperties().getProperty('GAL_FILE_AUTO') || '').toLowerCase() === 'off') return false;
  var tok = galToken_(), thumbPath = galThumbPath_(o), tb64 = thumbPath ? galFileGet_(o.id, 'thumb') : '';
  // 순서: 파일 → 대표 그림 → index.json(마지막). 중간에 실패하면 전시관에는 안 보이고 「대기」로 남아요
  galGhPut_(tok, 'apps/' + o.id + '/app.html.txt', b64, '프로그램 ' + o.id + ' 추가');
  if (tb64) galGhPut_(tok, thumbPath, tb64, '프로그램 ' + o.id + ' 대표 그림');
  var entry = galIndexManual_(galIndexVideo_(galIndexEntry_(o, R.rules, 'published', R.hash, tb64 ? thumbPath : ''), o), o);
  entry.checks = { warn: (o.checks.warn || []).map(function (x) { return x.id; }), block: [] }; entry.approvedBy = '자동(바로 전시 · 사후 검토)';
  var commit = galIndexUpdate_(tok, function (idx) {
    idx.rulesVersion = R.version;
    var pos = -1; idx.apps.forEach(function (a, i) { if (a.id === o.id) pos = i; });
    if (pos >= 0) idx.apps[pos] = entry; else idx.apps.push(entry);
  }, '프로그램 ' + o.id + ' 바로 전시(사후 검토)');
  galSet_(o, { status: GAL_ST.pub, by: GAL_AUTO_BY, byAt: galNow_(), commit: commit, reason: '' });
  galFileDrop_(o.id);
  return true;
}
var GAL_AUTO_BY = '자동(사후 검토)', GAL_REPORT_HIDE = 2; // 바로 걸린 작품은 서로 다른 기기 2대가 신고하면 저절로 내려가요(관리자가 다시 걸면 그 뒤로는 안 내려가요)
/** 링크 「즉시 공개 + 사후 검토」: 접수 줄을 쓴 직후(galUpload_ 의 잠금 안) 호출해요. 돌려주는 값: 지금 전시했으면 true.
 *  아래 중 하나라도 해당하면 전시하지 않고 줄을 「대기」로 그대로 둬요(화면에는 「관리자가 확인한 뒤 전시」로 안내 → 기존 승인 화면에서 처리):
 *   스크립트 속성 GAL_LINK_AUTO 가 off · 주소가 지금 규칙을 통과 못 함 · 제목·설명에 개인정보 모양(C-pii) 주의가 있음 · GitHub 토큰 없음/GitHub 오류.
 *  전시한 뒤에는 관리자가 「신고 건수」(galleryList 의 reports)를 보고 「내리기」(galleryHide)로 사후 검토해요. 내리면 GitHub index.json 의 status 가 hidden. */
function galAutoPublishLink_(o, R) {
  if (!o || o.kind !== 'link' || o.status !== GAL_ST.wait) return false;
  if (String(PropertiesService.getScriptProperties().getProperty('GAL_LINK_AUTO') || '').toLowerCase() === 'off') return false;
  if (galLinkProblem_(o.url, R.rules)) return false;                       // 화면을 믿지 않고 서버가 다시 검사
  if ((o.checks.warn || []).length || (o.checks.block || []).length) return false; // 개인정보 모양이 있으면 사람이 먼저 봐요
  var tok = galToken_(), thumbPath = galThumbPath_(o), tb64 = thumbPath ? galFileGet_(o.id, 'thumb') : '';
  if (tb64) galGhPut_(tok, thumbPath, tb64, '링크 ' + o.id + ' 대표 그림');
  var entry = galIndexManual_(galIndexVideo_(galIndexEntry_(o, R.rules, 'published', R.hash, tb64 ? thumbPath : ''), o), o);
  entry.checks = { warn: [], block: [] }; entry.approvedBy = '자동(바로 전시 · 사후 검토)';
  var commit = galIndexUpdate_(tok, function (idx) {
    idx.rulesVersion = R.version;
    var pos = -1; idx.apps.forEach(function (a, i) { if (a.id === o.id) pos = i; });
    if (pos >= 0) idx.apps[pos] = entry; else idx.apps.push(entry);
  }, '링크 ' + o.id + ' 바로 전시(사후 검토)');
  galSet_(o, { status: GAL_ST.pub, by: '자동(사후 검토)', byAt: galNow_(), commit: commit, reason: '' });
  galFileDrop_(o.id);
  return true;
}
function galMine_(b) {
  // 비밀번호 없이 기기 열쇠(token)로만 조회해요. 열쇠를 모르면 남의 목록은 볼 수 없지만, 이름이 같아도 본인 확인은 되지 않아요.
  var dev = msgHash_(msgTok_(b.token != null ? b.token : b.tok)).slice(0, 16);
  var list = galRows_().filter(function (o) { return o.dev === dev && o.status !== GAL_ST.del; }).map(function (o) {
    return { id: o.id, title: o.title, at: o.at, status: o.status, reason: o.status === GAL_ST.rej ? o.reason : '', warn: (o.checks.warn || []).length };
  });
  list.sort(function (a, c) { return a.at < c.at ? 1 : -1; });
  return { ok: true, items: list.slice(0, 50) };
}
function galBlocklist_() {
  var cache = CacheService.getScriptCache(), hit = cache.get('gal:block');
  if (hit) return { ok: true, ids: JSON.parse(hit), likes: galLikes_() };
  var ids = galRows_().filter(function (o) { return o.status === GAL_ST.hide || o.status === GAL_ST.del; }).map(function (o) { return o.id; });
  galmHideIds_().forEach(function (i) { if (ids.indexOf(i) < 0) ids.push(i); }); // 관리자가 숨긴·삭제한 카드(바깥 카드 포함)도 바로 안 보이게
  try { cache.put('gal:block', JSON.stringify(ids), 60); } catch (e) {}
  return { ok: true, ids: ids, likes: galLikes_() };
}
/* 「유용해요」 수(2026-12-23): 학교 업무 홈 서버가 숫자만 보내요. 보낸 쪽 확인은 열쇠의 지문(sha256)으로 해요 —
   열쇠는 업무 홈 안에서 무작위로 만들어져 여기에는 없고, 지문만으로는 열쇠를 되찾을 수 없어요. */
var GAL_LIKES_KEY_HASH = '148776ffd4ddb870fb6942559e917bf9464bf737a649c2406c153e27acedaa35';
function galLikes_() { return galLikesClean_(galJson_(PropertiesService.getScriptProperties().getProperty('GAL_LIKES') || '', {})); }
function galLikesClean_(o) {
  var out = {}, n = 0;
  if (!o || typeof o !== 'object' || Array.isArray(o)) return out;
  Object.keys(o).sort().forEach(function (k) {
    var v = Math.floor(Number(o[k]));
    if (n < 200 && /^[A-Za-z0-9_-]{3,32}$/.test(k) && k !== '__proto__' && v > 0 && v < 10000) { out[k] = v; n++; } // 스크립트 속성 한 칸(9KB)을 넘지 않게 200개까지
  });
  return out;
}
function galLikesPut_(b) {
  if (typeof b.key !== 'string' || b.key.length < 40 || b.key.length > 100 || msgHash_(b.key) !== GAL_LIKES_KEY_HASH) return { ok: false, error: 'key', message: '업무 홈에서 온 것이 아니에요.' };
  var likes = galLikesClean_(b.likes);
  PropertiesService.getScriptProperties().setProperty('GAL_LIKES', JSON.stringify(likes));
  return { ok: true, n: Object.keys(likes).length };
}

/* ── 관리자 ── */
function galPubRow_(o) {
  return { id: o.id, at: o.at, name: o.name, dev: o.dev.slice(0, 6), title: o.title, desc: o.desc, how: o.how, subjects: o.subjects, grades: o.grades, level: o.level, tags: o.tags, sources: o.sources, showName: o.showName,
    bytes: o.bytes, sha: o.sha.slice(0, 12), thumb: o.thumb, checks: o.checks, cchecks: o.cchecks, status: o.status, reason: o.reason, by: o.by, byAt: o.byAt, commit: o.commit ? o.commit.slice(0, 7) : '',
    school: o.school, license: o.license, agreed: o.agreed, type: o.kind === 'link' ? 'link' : 'html', kind: o.kind === 'link' ? 'link' : 'html', url: o.kind === 'link' ? o.url : '', consent: { at: o.consentAt, v: Number(o.rulesV) || 0 }, video: o.video ? { url: o.video.u, title: o.video.t, thumb: o.video.h } : null, manual: o.manual ? { url: o.manual.u, title: o.manual.t } : null };
}
function galList_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var rev = galRev_();
  if (b.rev && String(b.rev) === rev) return { ok: true, same: true, rev: rev };
  var rows = galRows_(), R = galRules_();
  var wait = rows.filter(function (o) { return o.status === GAL_ST.wait; });
  wait.sort(function (a, c) { return a.at < c.at ? -1 : 1; });
  var done = rows.filter(function (o) { return o.status !== GAL_ST.wait && o.status !== GAL_ST.del; });
  done.sort(function (a, c) { return (a.byAt || a.at) < (c.byAt || c.at) ? 1 : -1; });
  var reps = galReportList_(rows), rn = {}; reps.forEach(function (x) { rn[x.id] = x.n; });
  function pub(o) { var r = galPubRow_(o); r.reports = rn[o.id] || 0; return r; }
  return { ok: true, rev: rev, wait: wait.map(pub), done: done.slice(0, 40).map(pub), reports: reps, schools: galSchools_(), rules: { version: R.version, hash: R.hash },
    gh: { token: !!PropertiesService.getScriptProperties().getProperty('GH_TOKEN'), repo: galRepo_() }, now: Date.now() };
}
function galGet_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var o = galRowBy_(String(b.id || ''));
  if (!o) throw userErr_('none', '그 프로그램을 찾지 못했어요.');
  var html = galFileGet_(o.id, 'html');
  return { ok: true, id: o.id, html: html, thumb: /^image:/.test(o.thumb) ? galFileGet_(o.id, 'thumb') : '', thumbExt: /^image:/.test(o.thumb) ? o.thumb.slice(6) : '', gone: !html, bytes: o.bytes };
}
function galFindWait_(id, allow) {
  var o = galRowBy_(String(id || ''));
  if (!o) throw userErr_('none', '그 프로그램을 찾지 못했어요.');
  if (allow.indexOf(o.status) < 0) throw userErr_('state', '이미 처리된 프로그램이에요(지금 상태: ' + o.status + '). 목록을 새로 불러 주세요.');
  return o;
}
function galThumbPath_(o) { return /^image:(jpg|png|webp)$/.test(o.thumb) ? 'apps/' + o.id + '/thumb.' + o.thumb.slice(6) : ''; }
function galApprove_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var o = galFindWait_(b.id, [GAL_ST.wait]), tok = galToken_(), R = galRules_();
    var isLink = o.kind === 'link', b64 = '', again = { warn: [], block: [] };
    if (isLink) { // 링크: 파일이 없어요. 지금 규칙으로 주소를 다시 검사해요
      var lp = galLinkProblem_(o.url, R.rules); if (lp) throw userErr_('check', '지금 링크 규칙으로 다시 점검하니 막혀요(' + lp + '). 반려해 주세요.');
    } else {
      b64 = galFileGet_(o.id, 'html');
      if (!b64) throw userErr_('nofile', '올라온 파일 자료를 찾지 못했어요. 올린 선생님께 다시 올려 달라고 해 주세요.');
      var bytes = Utilities.base64Decode(b64);
      if (galSha_(bytes) !== o.sha) throw userErr_('sha', '파일이 접수 때와 달라요(자료가 깨졌어요). 반려하고 다시 올려 달라고 해 주세요.');
      var text = Utilities.newBlob(bytes).getDataAsString('UTF-8');
      again = galRunChecks_(text, bytes.length, R.rules, { sources: o.sources });
      if (again.block.length) throw userErr_('check', '지금 주의사항으로 다시 점검하니 막히는 곳이 있어요(' + again.block.map(function (x) { return x.id; }).join(', ') + '). 반려해 주세요.');
    }
    var thumbPath = galThumbPath_(o), tb64 = thumbPath ? galFileGet_(o.id, 'thumb') : '';
    // 순서: 파일 → 대표 그림 → index.json(마지막). 중간에 실패해도 index 에 안 올라가서 갤러리에는 안 보여요(다시 누르면 이어서 해요).
    if (!isLink) galGhPut_(tok, 'apps/' + o.id + '/app.html.txt', b64, '프로그램 ' + o.id + ' 추가');
    if (tb64) galGhPut_(tok, thumbPath, tb64, '프로그램 ' + o.id + ' 대표 그림');
    var entry = galIndexManual_(galIndexVideo_(galIndexEntry_(o, R.rules, 'published', R.hash, tb64 ? thumbPath : ''), o), o);
    entry.checks = { warn: again.warn.map(function (x) { return x.id; }), block: [] };
    var commit = galIndexUpdate_(tok, function (idx) {
      idx.rulesVersion = R.version;
      var pos = -1; idx.apps.forEach(function (a, i) { if (a.id === o.id) pos = i; });
      if (pos >= 0) idx.apps[pos] = entry; else idx.apps.push(entry);
    }, '프로그램 ' + o.id + ' 갤러리에 올림');
    galSet_(o, { status: GAL_ST.pub, by: '관리자', byAt: galNow_(), commit: commit, reason: '' });
    galFileDrop_(o.id);
    galBump_();
    return { ok: true, id: o.id, status: GAL_ST.pub, commit: commit.slice(0, 7), rev: galRev_() };
  } finally { lock.releaseLock(); }
}
function galReject_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var reason = noteLine_(String(b.reason == null ? '' : b.reason).replace(/\n+/g, ' '), 100);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var o = galFindWait_(b.id, [GAL_ST.wait]);
    galSet_(o, { status: GAL_ST.rej, reason: reason, by: '관리자', byAt: galNow_() });
    galFileDrop_(o.id); galBump_();
  } finally { lock.releaseLock(); }
  return { ok: true, id: String(b.id), status: GAL_ST.rej, rev: galRev_() };
}
function galHideRow_(o, hide, by) { // 잠금 안에서 불러요
  var commit = galIndexUpdate_(galToken_(), function (idx) {
    var hit = false;
    idx.apps.forEach(function (a) { if (a.id === o.id) { a.status = hide ? 'hidden' : 'published'; hit = true; } });
    if (!hit && !hide) { var R = galRules_(); idx.apps.push(galIndexEntry_(o, R.rules, 'published', R.hash, galThumbPath_(o))); }
  }, '프로그램 ' + o.id + (hide ? ' 비공개' : ' 다시 공개'));
  galSet_(o, { status: hide ? GAL_ST.hide : GAL_ST.pub, by: by, byAt: galNow_(), commit: commit });
  try { CacheService.getScriptCache().remove('gal:block'); } catch (e) {} // 내린 목록을 바로 새로 만들게
}
function galHide_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var hide = b.hide !== false;
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var o = galFindWait_(b.id, hide ? [GAL_ST.pub] : [GAL_ST.hide]);
    galHideRow_(o, hide, '관리자');
    galBump_();
  } finally { lock.releaseLock(); }
  return { ok: true, id: String(b.id), status: hide ? GAL_ST.hide : GAL_ST.pub, rev: galRev_() };
}
function galDelete_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var o = galFindWait_(b.id, [GAL_ST.wait, GAL_ST.rej, GAL_ST.pub, GAL_ST.hide]), commit = '';
    if (o.status === GAL_ST.pub || o.status === GAL_ST.hide) {
      var tok = galToken_();
      commit = galIndexUpdate_(tok, function (idx) { idx.apps = idx.apps.filter(function (a) { return a.id !== o.id; }); }, '프로그램 ' + o.id + ' 삭제');
      galGhDelete_(tok, 'apps/' + o.id + '/app.html.txt', '프로그램 ' + o.id + ' 파일 삭제');
      if (galThumbPath_(o)) galGhDelete_(tok, galThumbPath_(o), '프로그램 ' + o.id + ' 대표 그림 삭제');
    }
    galSet_(o, { status: GAL_ST.del, by: '관리자', byAt: galNow_(), commit: commit || o.commit });
    galFileDrop_(o.id); galBump_();
  } finally { lock.releaseLock(); }
  return { ok: true, id: String(b.id), status: GAL_ST.del, rev: galRev_() };
}

/* ───────────── 에이랩 관리자 수정 (2026-12-05 추가) ─────────────
 * 관리자(atk 열쇠)만. 프로그램 카드의 글·그림·숨김·삭제와, 올린 프로그램의 코드(HTML)를 고쳐요. 저장은 모두 이 서버가 GitHub 토큰으로 해요(토큰·PIN 은 화면에 없어요).
 *   galleryManageList     {atk}                     → {apps:[index.json 의 모든 칸(숨긴 것 포함)], links:[links.json 의 모든 카드], limits, repo}  (GitHub 에서 바로 읽어서 Pages 지연이 없어요)
 *   galleryManageGetCode  {atk,id,hist?}            → {html(base64), sha, bytes, version}  hist = 옛 버전 파일 이름(history 폴더 안)
 *   galleryManageHistory  {atk,id}                  → {items:[{name,at,ver,bytes}]}  최신순
 *   galleryManageEditMeta {atk,id,meta{title,desc,how,sources,subjects,grades,level,tags,authorShown,videoUrl?,videoTitle?,videoThumb?,manualUrl?,manualTitle?},thumb?}  thumb: 없으면 그대로 · null → 그림 없음 · {kind:'preset',key} · {kind:'image',data}
 *   galleryManageEditCode {atk,id,html(base64),baseSha}  baseSha = 편집기가 불러온 파일의 sha256(다른 곳에서 먼저 고쳤으면 stale). 자동 점검(막기)에 걸리면 저장 안 해요. 저장 전 현재 파일을 apps/<id>/history/ 에 백업.
 *   galleryManageRestore  {atk,id,name}             옛 버전으로 되돌리기(되돌리기 전 현재 파일도 백업 → 새 버전 번호)
 *   galleryManageEditLink {atk,id,link{title,desc,author,authorShown,subjects,grades,level,tags,url,videoUrl?,videoTitle?,videoThumb?,manualUrl?,manualTitle?},thumb?}  url 은 https://viceom81.github.io/ 로 시작하는 것만
 *   galleryManageHide     {atk,id,hide}             올린 프로그램·바깥 카드 모두. 숨겨도 관리자 목록에는 남아요(index.json·links.json 의 status:'hidden').
 *   galleryManageDelete   {atk,id}                  올린 프로그램(파일·그림 포함)·바깥 카드 삭제
 * 감사 기록: 시트 「갤러리수정기록」에 일시·처리자(로그인 이름표)·동작·대상·요약(바뀐 칸 이름·크기만, 내용·비밀번호는 안 남겨요)·커밋을 한 줄씩. 숨김 목록은 스크립트 속성 GAL_HIDE_IDS 에도 두어 galleryBlocklist 가 바로 반영해요.
 * galm…_ 중 시트·네트워크를 쓰지 않는 함수(galmUrlOk_·galmLinkClean_·galmApplyMeta_·galmHistName_·galmHistParse_)는 tools/gallery-manage-test.js 가 시험해요. */
var GALM_SHEET = '갤러리수정기록', GALM_HEADERS = ['일시', '처리자', '동작', '대상', '요약', '커밋sha'];
var GALM_KEEP = 30, GALM_LINK_PREFIX = 'https://viceom81.github.io/', GALM_HIDE_PROP = 'GAL_HIDE_IDS';
// 교과·업무 갈래·학교급 이름은 상황판 js/gallery-core.js 의 SUBJECTS·WORKS·GRADES 와 같아야 해요(시험 weather/test/gallery/levels.test.mjs 가 맞춰 봐요). 뒤의 초1~2·중고 등은 옛 자료 글자
var GALM_SUBJ = ['korean', 'math', 'right_life', 'wise_life', 'joyful_life', 'social', 'science', 'practical_arts', 'career', 'pe', 'music', 'art', 'informatics', 'english', 'health', 'creative_activities', 'daily_living', 'study',
  'biz_training', 'biz_class', 'biz_school', 'biz_data', 'biz_docs', 'biz_etc'];
var GALM_GRADE = ['초', '중', '고·전공', '전학년', '초1~2', '초3~4', '초5~6', '중고'];
function galmSh_() { return msgSheet_(GALM_SHEET, GALM_HEADERS, [1, 2, 3, 4, 5, 6]); }
function galmId_(v) {
  var id = String(v == null ? '' : v);
  if (!/^[A-Za-z0-9_-]{3,64}$/.test(id)) throw userErr_('bad', '프로그램 번호 모양이 맞지 않아요.');
  return id;
}
function galmUrlOk_(u) {
  if (typeof u !== 'string' || u.length > 300 || u.indexOf(GALM_LINK_PREFIX) !== 0 || /[\s\u0000-\u001f\\<>"'`]/.test(u)) return false;
  var rest = u.slice(GALM_LINK_PREFIX.length);
  return !/^[:@]/.test(rest) && !/^[^\/?#]*[@:]/.test(rest); // 사용자·포트 흉내 막기(https://viceom81.github.io@evil.com 은 접두사부터 달라요)
}
/** 사용법 영상 주소(선택): https 이고 호스트가 아래 허용 목록일 때만. 사용자·포트·공백·따옴표·꺾쇠는 거절(순수 함수 — 시험: tools/gallery-manage-test.js) */
var GALM_VIDEO_HOSTS = ['drive.google.com', 'youtube.com', 'www.youtube.com', 'youtu.be', 'viceom81.github.io'];
function galmVideoUrlOk_(u) {
  if (typeof u !== 'string' || u.length < 12 || u.length > 300 || /[\s\u0000-\u001f\\<>"'`]/.test(u)) return false;
  var m = /^https:\/\/([^\/?#:@]+)(?:[\/?#].*)?$/.exec(u);
  return !!m && GALM_VIDEO_HOSTS.indexOf(m[1].toLowerCase()) >= 0;
}
var GALM_VIDEO_THUMB_HOSTS = GALM_VIDEO_HOSTS.concat(['i.ytimg.com', 'img.youtube.com']);
function galmVideoThumbOk_(u) {
  if (typeof u !== 'string' || u.length < 12 || u.length > 300 || /[\s\u0000-\u001f\\<>"'`]/.test(u)) return false;
  var m = /^https:\/\/([^\/?#:@]+)(?:[\/?#].*)?$/.exec(u);
  return !!m && GALM_VIDEO_THUMB_HOSTS.indexOf(m[1].toLowerCase()) >= 0;
}
function galmVideoHost_(u) { var m = /^https:\/\/([^\/?#:@]+)/.exec(String(u || '')); return m ? m[1].toLowerCase() : ''; }
/** 영상 주소·이름 → {url, title}. 주소가 비면 {url:'',title:''}(지움). 허용 밖 주소는 userErr_('video') */
function galmVideoClean_(url, title, thumb) {
  var u = String(url == null ? '' : url).trim(), t = String(thumb == null ? '' : thumb).trim();
  if (!u) return { url: '', title: '', thumb: '' };
  if (!galmVideoUrlOk_(u)) throw userErr_('video', '사용법 영상 주소는 구글 드라이브·유튜브 주소(https://로 시작)만 쓸 수 있어요.');
  if (t && !galmVideoThumbOk_(t)) throw userErr_('video', '영상 대표 이미지 주소는 https:// 로 시작하는 구글 드라이브·유튜브·viceom81.github.io 주소만 쓸 수 있어요.');
  return { url: u, title: galTxt_(title, 40, '영상 이름', false), thumb: t };
}
/** 순수 함수: 칸(entry)에 영상 고침(v = galmVideoClean_ 결과, null 이면 그대로)을 적용하고 바뀐 칸 이름('videoUrl','videoTitle','videoThumb') 목록을 돌려줘요. 주소를 비우면 세 칸을 모두 지워요. */
function galmApplyVideo_(entry, v) {
  var changed = [];
  if (!v) return changed;
  var K = ['videoUrl', 'videoTitle', 'videoThumb'];
  if (!v.url) { K.forEach(function (k) { if (entry[k] !== undefined) { delete entry[k]; changed.push(k); } }); return changed; }
  var vals = { videoUrl: v.url, videoTitle: v.title || '', videoThumb: v.thumb || '' };
  K.forEach(function (k) {
    if (vals[k]) { if (entry[k] !== vals[k]) { entry[k] = vals[k]; changed.push(k); } }
    else if (entry[k] !== undefined) { delete entry[k]; changed.push(k); }
  });
  return changed;
}
/** 설명서 PDF 주소(선택): https 이고 호스트가 drive.google.com · docs.google.com · viceom81.github.io · raw.githubusercontent.com(이 호스트는 /viceom81/ 경로만, '..'·%2e 없음)일 때만. 순수 함수 */
var GALM_MANUAL_HOSTS = ['drive.google.com', 'docs.google.com', 'viceom81.github.io', 'raw.githubusercontent.com'];
function galmManualUrlOk_(u) {
  if (typeof u !== 'string' || u.length < 12 || u.length > 300 || /[\s\u0000-\u001f\\<>"'`]/.test(u)) return false;
  var m = /^https:\/\/([^\/?#:@]+)(?:[\/?#].*)?$/.exec(u);
  if (!m || GALM_MANUAL_HOSTS.indexOf(m[1].toLowerCase()) < 0) return false;
  if (m[1].toLowerCase() === 'raw.githubusercontent.com') {
    var path = /^https:\/\/[^\/?#]+([^?#]*)/.exec(u)[1];
    if (!/^\/viceom81\/[^\/]/i.test(path) || /(^|\/)\.\.?(\/|$)|%2e|%2f|%5c/i.test(path)) return false;
  }
  return true;
}
/** 설명서 주소·이름 → {url, title}. 주소가 비면 {url:'',title:''}(지움). 허용 밖 주소는 userErr_('manual') */
function galmManualClean_(url, title) {
  var u = String(url == null ? '' : url).trim();
  if (!u) return { url: '', title: '' };
  if (!galmManualUrlOk_(u)) throw userErr_('manual', '설명서 주소는 구글 드라이브·구글 문서·viceom81.github.io 주소(https://로 시작)만 쓸 수 있어요.');
  return { url: u, title: galTxt_(title, 40, '설명서 이름', false) };
}
/** 순수 함수: 칸(entry)에 설명서 고침(v = galmManualClean_ 결과, null 이면 그대로)을 적용하고 바뀐 칸 이름('manualUrl','manualTitle') 목록을 돌려줘요. 주소를 비우면 두 칸을 모두 지워요. */
function galmApplyManual_(entry, v) {
  var changed = [];
  if (!v) return changed;
  if (!v.url) { ['manualUrl', 'manualTitle'].forEach(function (k) { if (entry[k] !== undefined) { delete entry[k]; changed.push(k); } }); return changed; }
  var vals = { manualUrl: v.url, manualTitle: v.title || '' };
  Object.keys(vals).forEach(function (k) {
    if (vals[k]) { if (entry[k] !== vals[k]) { entry[k] = vals[k]; changed.push(k); } }
    else if (entry[k] !== undefined) { delete entry[k]; changed.push(k); }
  });
  return changed;
}
function galmWho_(h) { // 로그인 이름표(없으면 「관리자」)
  try {
    var sh = msgSSh_(), last = sh.getLastRow();
    if (last >= 2) { var v = sh.getRange(2, 1, last - 1, 4).getValues(); for (var i = 0; i < v.length; i++) if (String(v[i][0]) === h && String(v[i][3] || '')) return galUnc_(String(v[i][3])).slice(0, 30); }
  } catch (e) {}
  return '관리자';
}
function galmLog_(h, op, id, summary, commit) {
  try { galmSh_().appendRow([galNow_(), noteCell_(galmWho_(h)), op, noteCell_(String(id)), noteCell_(String(summary).slice(0, 300)), commit ? String(commit).slice(0, 7) : '']); } catch (e) {}
}
/** 시트·GitHub 와 상관없는 순수 함수: 바깥 카드 한 줄을 검사·다듬어요. prev 는 지금 카드(id·thumb·status 를 이어받아요). 틀리면 userErr_ */
function galmLinkClean_(l, prev) {
  l = l || {}; prev = prev || {};
  if (!galmUrlOk_(String(l.url == null ? '' : l.url))) throw userErr_('url', '주소는 https://viceom81.github.io/ 로 시작하는 것만 쓸 수 있어요.');
  var subs = galList3_(l.subjects, 3, 30, /^[a-z][a-z0-9_]*$/).filter(function (s) { return GALM_SUBJ.indexOf(s) >= 0; });
  var grs = galList3_(l.grades, 4, 10).filter(function (g) { return GALM_GRADE.indexOf(g) >= 0; });
  var out = {
    id: prev.id, title: galTxt_(l.title, 30, '제목', true), desc: galTxt_(l.desc, 120, '설명', false), author: galTxt_(l.author, 30, '만든 사람', false),
    subjects: subs.length ? subs : ['study'], grades: grs.length ? grs : ['전학년'], level: galList3_(l.level, 4, 12), tags: galList3_(l.tags, 8, 12),
    thumb: String(prev.thumb || ''), url: String(l.url), status: prev.status === 'hidden' ? 'hidden' : 'published'
  };
  if (l.authorShown === false) out.authorShown = false;
  if (l.manualUrl !== undefined || l.manualTitle !== undefined) { var mv = galmManualClean_(l.manualUrl, l.manualTitle); out.manualUrl = mv.url; out.manualTitle = mv.title; } // 없으면(undefined) 기존 설명서 칸을 그대로 둬요
  if (l.videoUrl !== undefined || l.videoTitle !== undefined || l.videoThumb !== undefined) { var vv = galmVideoClean_(l.videoUrl, l.videoTitle, l.videoThumb); out.videoUrl = vv.url; out.videoTitle = vv.title; out.videoThumb = vv.thumb; } // 없으면(undefined) 기존 영상 칸을 그대로 둬요
  return out;
}
/** 순수 함수: index.json 칸(entry)에 글 고침(meta = galMeta_ 결과)을 적용. authorName 은 이름 표시를 켤 때 쓸 이름(시트 접수 줄에 있으면). 바뀐 칸 이름 목록을 돌려줘요. */
function galmApplyMeta_(entry, meta, authorName) {
  var changed = [];
  function put(k, v) { if (JSON.stringify(entry[k]) !== JSON.stringify(v)) { entry[k] = v; changed.push(k); } }
  put('title', meta.title); put('desc', meta.desc); put('how', meta.how); put('sources', meta.sources);
  put('subjects', meta.subjects); put('grades', meta.grades); put('level', meta.level); put('tags', meta.tags);
  if (meta.showName) { if (entry.authorShown === false || !entry.author) { put('author', String(entry.author || authorName || '선생님')); put('authorShown', true); } }
  else { put('author', ''); put('authorShown', false); }
  return changed;
}
function galmHistName_(stamp, ver) { return stamp + '-v' + ver + '.html.txt'; }
function galmHistParse_(name) {
  var m = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})-v(\d{1,5})\.html\.txt$/.exec(String(name));
  return m ? { at: m[1] + '-' + m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5], ver: Number(m[7]) } : null;
}
function galmStamp_() { return Utilities.formatDate(new Date(), TZ, 'yyyyMMdd-HHmmss'); }
function galmDec_(b64) { return Utilities.newBlob(Utilities.base64Decode(String(b64).replace(/\s+/g, ''))).getDataAsString('UTF-8'); }

/* ── GitHub 도우미 ── */
function galmGetFile_(tok, path) { // → {b64, sha} | null
  var g = galGh_(tok, 'GET', path);
  if (g.code === 404) return null;
  if (g.code !== 200 || !g.json || !g.json.sha) throw galGhFail_(g, '파일을 읽는');
  return { b64: String(g.json.content || '').replace(/\s+/g, ''), sha: g.json.sha };
}
function galmReadJson_(tok, path, dflt) {
  var f = galmGetFile_(tok, path);
  return f ? galJson_(galmDec_(f.b64), dflt) : dflt;
}
/** index.json·links.json 처럼 한 JSON 파일을 읽어 mutate(obj) 로 고쳐 올려요(겹치면 3번까지 다시). mutate 가 throw 하면 그대로 올라가요. 커밋 sha 를 돌려줘요. */
function galmJsonUpdate_(tok, path, dflt, mutate, message) {
  var last = null;
  for (var t = 0; t < 3; t++) {
    var f = galmGetFile_(tok, path), obj = f ? galJson_(galmDec_(f.b64), dflt) : dflt;
    if (!obj || typeof obj !== 'object') obj = dflt;
    mutate(obj);
    obj.updated = galNow_();
    var body = { message: message, content: Utilities.base64Encode(JSON.stringify(obj, null, 2) + '\n', Utilities.Charset.UTF_8) }; if (f) body.sha = f.sha;
    var p = galGh_(tok, 'PUT', path, body);
    if (p.code === 200 || p.code === 201) return (p.json.commit && p.json.commit.sha) || '';
    last = p;
    if (p.code !== 409 && p.code !== 422) break;
  }
  throw galGhFail_(last, path + ' 을 올리는');
}
function galmFindApp_(idx, id) {
  var list = (idx && Array.isArray(idx.apps)) ? idx.apps : [];
  for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === id) return list[i];
  return null;
}
function galmFindLink_(lk, id) {
  var list = (lk && Array.isArray(lk.links)) ? lk.links : [];
  for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === id) return list[i];
  return null;
}
function galmHideSet_(id, hide) { // 바로 반영되는 숨김 목록(스크립트 속성). 갤러리 창이 galleryBlocklist 로 읽어요
  var p = PropertiesService.getScriptProperties(), cur = galJson_(p.getProperty(GALM_HIDE_PROP), []), out = [];
  if (!Array.isArray(cur)) cur = [];
  cur.forEach(function (x) { if (x !== id && out.length < 300) out.push(x); });
  if (hide) out.push(id);
  p.setProperty(GALM_HIDE_PROP, JSON.stringify(out));
}
function galmHideIds_() { var v = galJson_(PropertiesService.getScriptProperties().getProperty(GALM_HIDE_PROP), []); return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string'; }) : []; }
function galmThumbPutApp_(tok, id, th, entry, oldThumb) { // → 새 thumb 값('' | 'preset:키' | 'apps/<id>/thumb.ext'). 이전 그림 파일이 필요 없어지면 지워요
  var val = th.spec === '' ? '' : /^preset:/.test(th.spec) ? th.spec : 'apps/' + id + '/thumb.' + th.spec.slice(6);
  if (th.b64) galGhPut_(tok, val, th.b64, '프로그램 ' + id + ' 대표 그림 고침');
  if (/^apps\/[A-Za-z0-9_-]+\/thumb\.(jpg|png|webp)$/.test(String(oldThumb || '')) && oldThumb !== val) { try { galGhDelete_(tok, oldThumb, '프로그램 ' + id + ' 이전 대표 그림 삭제'); } catch (e) {} }
  return val;
}
function galmSheetSync_(id, fields) { var row = galRowBy_(id); if (row) galSet_(row, fields); return row; }

/* ── 동작 ── */
function galmList_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var tok = galToken_(), R = galRules_();
  var idx = galmReadJson_(tok, 'index.json', { apps: [] }), lk = galmReadJson_(tok, 'links.json', { links: [] });
  return { ok: true, apps: (idx.apps || []).slice(0, 300), links: (lk.links || []).slice(0, 300), limits: R.rules.limits, repo: galRepo_(), hidden: galmHideIds_(), v: 1 };
}
function galmGetCode_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var id = galmId_(b.id), tok = galToken_(), path = 'apps/' + id + '/app.html.txt';
  if (b.hist != null) { if (!galmHistParse_(b.hist)) throw userErr_('bad', '옛 버전 이름이 맞지 않아요.'); path = 'apps/' + id + '/history/' + b.hist; }
  var f = galmGetFile_(tok, path);
  if (!f) throw userErr_('none', '파일을 찾지 못했어요.');
  var bytes = Utilities.base64Decode(f.b64);
  return { ok: true, id: id, html: f.b64, sha: galSha_(bytes), bytes: bytes.length };
}
function galmHistory_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var id = galmId_(b.id), tok = galToken_(), g = galGh_(tok, 'GET', 'apps/' + id + '/history');
  if (g.code === 404) return { ok: true, items: [] };
  if (g.code !== 200 || !Array.isArray(g.json)) throw galGhFail_(g, '이전 버전 목록을 읽는');
  var items = [];
  g.json.forEach(function (x) { var p = x && galmHistParse_(x.name); if (p) items.push({ name: x.name, at: p.at, ver: p.ver, bytes: Number(x.size) || 0 }); });
  items.sort(function (a, c) { return a.name < c.name ? 1 : -1; });
  return { ok: true, items: items.slice(0, GALM_KEEP) };
}
function galmEditMeta_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var id = galmId_(b.id), R = galRules_(), lim = R.rules.limits, meta = galMeta_(b.meta, lim);
  var th = (b.thumb === undefined) ? null : (b.thumb === null ? { spec: '', b64: '' } : galThumb_(b.thumb, lim));
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var tok = galToken_(), idx = galmReadJson_(tok, 'index.json', { apps: [] }), cur = galmFindApp_(idx, id);
    if (!cur) throw userErr_('none', '그 프로그램을 찾지 못했어요. 목록을 새로 불러 주세요.');
    var row = galRowBy_(id), changed = [], newThumb = cur.thumb;
    if (th) { newThumb = galmThumbPutApp_(tok, id, th, cur, cur.thumb); }
    var commit = galmJsonUpdate_(tok, 'index.json', { v: 1, apps: [] }, function (o) {
      var e = galmFindApp_(o, id); if (!e) throw userErr_('none', '그 프로그램을 찾지 못했어요. 목록을 새로 불러 주세요.');
      changed = galmApplyMeta_(e, meta, row ? row.name : '').concat(galmApplyVideo_(e, meta.video), galmApplyManual_(e, meta.manual));
      if (th && e.thumb !== newThumb) { e.thumb = newThumb; changed.push('thumb'); }
      e.updated = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
      o.v = 1;
    }, '프로그램 ' + id + ' 정보 고침');
    if (row) galSet_(row, { title: meta.title, desc: meta.desc, how: meta.how, sources: meta.sources, subjects: JSON.stringify(meta.subjects), grades: JSON.stringify(meta.grades), level: JSON.stringify(meta.level), tags: JSON.stringify(meta.tags), showName: meta.showName ? 'Y' : 'N', video: meta.video ? (meta.video.url ? JSON.stringify({ u: meta.video.url, t: meta.video.title, h: meta.video.thumb || '' }) : '') : row.video ? JSON.stringify(row.video) : '', manual: meta.manual ? (meta.manual.url ? JSON.stringify({ u: meta.manual.url, t: meta.manual.title }) : '') : row.manual ? JSON.stringify(row.manual) : '', thumb: !th ? row.thumb : (/^preset:/.test(newThumb) ? newThumb : newThumb ? 'image:' + newThumb.split('.').pop() : ''), commit: commit });
    galmLog_(h, '정보 수정', id, (changed.join(',') || '바뀐 곳 없음') + (meta.video ? (meta.video.url ? ' [영상 ' + galmVideoHost_(meta.video.url) + ']' : ' [영상 지움]') : '') + (meta.manual ? (meta.manual.url ? ' [설명서 ' + galmVideoHost_(meta.manual.url) + ']' : ' [설명서 지움]') : ''), commit);
    galBump_();
    return { ok: true, id: id, changed: changed, commit: commit.slice(0, 7), rev: galRev_(), video: 1, manual: 1 };
  } finally { lock.releaseLock(); }
}
/** 코드 한 벌 쓰기(수정·되돌리기 공통). entry 는 index.json 칸, 점검(res)은 호출한 쪽에서 끝냈어요. baseSha(편집기가 불러온 파일의 sha256)가 있으면 저장소의 실제 파일과 같아야 해요. */
function galmWriteCode_(tok, h, id, entry, b64, bytes, res, op, note, baseSha) {
  var sha = galSha_(bytes), cur = galmGetFile_(tok, 'apps/' + id + '/app.html.txt');
  if (!cur) throw userErr_('none', '저장소에서 프로그램 파일을 찾지 못했어요.');
  var curSha = galSha_(Utilities.base64Decode(cur.b64));
  if (baseSha != null && (!/^[0-9a-f]{64}$/i.test(String(baseSha)) || String(baseSha).toLowerCase() !== curSha)) throw userErr_('stale', '다른 곳에서 먼저 고쳐졌어요. 「다시 불러오기」를 한 뒤 고쳐 주세요.');
  if (sha === curSha) throw userErr_('same', '지금 버전과 같아서 바뀐 곳이 없어요.');
  var backup = 'apps/' + id + '/history/' + galmHistName_(galmStamp_(), Number(entry.version) || 1);
  galGhPut_(tok, backup, cur.b64, '프로그램 ' + id + ' 고치기 전 백업');
  galGhPut_(tok, 'apps/' + id + '/app.html.txt', b64, '프로그램 ' + id + ' ' + note);
  var ver = (Number(entry.version) || 1) + 1;
  var commit = galmJsonUpdate_(tok, 'index.json', { v: 1, apps: [] }, function (o) {
    var e = galmFindApp_(o, id); if (!e) throw userErr_('none', '그 프로그램을 찾지 못했어요.');
    e.bytes = bytes.length; e.sha256 = sha; e.version = ver; e.updated = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
    e.checks = { warn: res.warn.map(function (x) { return x.id; }), block: [] }; o.v = 1;
  }, '프로그램 ' + id + ' ' + note);
  galmSheetSync_(id, { bytes: bytes.length, sha: sha, ver: ver, commit: commit });
  try { // 오래된 백업 정리(실패해도 저장은 그대로)
    var l = galGh_(tok, 'GET', 'apps/' + id + '/history');
    if (l.code === 200 && Array.isArray(l.json)) {
      var names = l.json.map(function (x) { return x && x.name; }).filter(function (n) { return galmHistParse_(n); }).sort();
      while (names.length > GALM_KEEP) galGhDelete_(tok, 'apps/' + id + '/history/' + names.shift(), '오래된 백업 정리');
    }
  } catch (e) {}
  galmLog_(h, op, id, 'v' + (ver - 1) + ' → v' + ver + ' · ' + bytes.length + ' B (고치기 전 ' + Math.floor(cur.b64.length * 3 / 4) + ' B)', commit);
  return { commit: commit, ver: ver, sha: sha, bytes: bytes.length, backup: backup.split('/').pop() };
}
function galmCodeInput_(b64raw, lim) {
  var b64 = String(b64raw == null ? '' : b64raw).replace(/\s+/g, '');
  if (!b64) throw userErr_('bad', '저장할 코드가 없어요.');
  if (b64.length > Math.ceil(lim.maxBytes * 4 / 3) + 8) throw userErr_('size', '코드가 너무 커요(' + Math.round(lim.maxBytes / 1024) + 'KB 이하만 돼요).');
  if (!/^[A-Za-z0-9+\/]+={0,2}$/.test(b64)) throw userErr_('bad', '코드 자료 모양이 맞지 않아요.');
  var bytes = Utilities.base64Decode(b64);
  if (bytes.length > lim.maxBytes) throw userErr_('size', '코드가 너무 커요(' + Math.round(lim.maxBytes / 1024) + 'KB 이하만 돼요).');
  return { b64: b64, bytes: bytes, text: Utilities.newBlob(bytes).getDataAsString('UTF-8') };
}
function galmEditCode_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var id = galmId_(b.id), R = galRules_(), inp = galmCodeInput_(b.html, R.rules.limits);
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var tok = galToken_(), idx = galmReadJson_(tok, 'index.json', { apps: [] }), cur = galmFindApp_(idx, id);
    if (!cur) throw userErr_('none', '그 프로그램을 찾지 못했어요. 목록을 새로 불러 주세요.');
    if (cur.type === 'link' || cur.kind === 'link') throw userErr_('link', '링크 작품은 코드를 고칠 수 없어요.');
    var res = galRunChecks_(inp.text, inp.bytes.length, R.rules, { sources: cur.sources });
    if (res.block.length) return { ok: false, error: 'block', message: '자동 점검에서 걸린 곳이 있어요. 고친 뒤 다시 저장해 주세요.', checks: res };
    var w = galmWriteCode_(tok, h, id, cur, inp.b64, inp.bytes, res, '코드 수정', '코드 고침', String(b.baseSha == null ? '' : b.baseSha));
    galBump_();
    return { ok: true, id: id, version: w.ver, sha: w.sha, bytes: w.bytes, backup: w.backup, commit: w.commit.slice(0, 7), checks: res, rev: galRev_() };
  } finally { lock.releaseLock(); }
}
function galmRestore_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var id = galmId_(b.id), name = String(b.name == null ? '' : b.name), R = galRules_();
  if (!galmHistParse_(name)) throw userErr_('bad', '옛 버전 이름이 맞지 않아요.');
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var tok = galToken_(), idx = galmReadJson_(tok, 'index.json', { apps: [] }), cur = galmFindApp_(idx, id);
    if (!cur) throw userErr_('none', '그 프로그램을 찾지 못했어요. 목록을 새로 불러 주세요.');
    if (cur.type === 'link' || cur.kind === 'link') throw userErr_('link', '링크 작품은 옛 버전이 없어요.');
    var f = galmGetFile_(tok, 'apps/' + id + '/history/' + name);
    if (!f) throw userErr_('none', '그 옛 버전 파일을 찾지 못했어요.');
    var inp = galmCodeInput_(f.b64, R.rules.limits);
    var res = galRunChecks_(inp.text, inp.bytes.length, R.rules, { sources: cur.sources });
    if (res.block.length) return { ok: false, error: 'block', message: '지금 주의사항으로는 막히는 코드예요. 되돌릴 수 없어요.', checks: res };
    var w = galmWriteCode_(tok, h, id, cur, inp.b64, inp.bytes, res, '옛 버전 되돌리기', '옛 버전(' + name.replace('.html.txt', '') + ')으로 되돌림', null);
    galBump_();
    return { ok: true, id: id, version: w.ver, sha: w.sha, bytes: w.bytes, backup: w.backup, commit: w.commit.slice(0, 7), checks: res, rev: galRev_() };
  } finally { lock.releaseLock(); }
}
function galmEditLink_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var id = galmId_(b.id), R = galRules_(), lim = R.rules.limits;
  var th = (b.thumb === undefined) ? null : (b.thumb === null ? { spec: '', b64: '' } : galThumb_(b.thumb, lim));
  if (th && /^preset:/.test(th.spec)) throw userErr_('bad', '바깥 카드는 기본 그림 대신 그림 파일을 올려 주세요.');
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var tok = galToken_(), lk = galmReadJson_(tok, 'links.json', { links: [] }), cur = galmFindLink_(lk, id);
    if (!cur) throw userErr_('none', '그 카드를 찾지 못했어요. 목록을 새로 불러 주세요.');
    var clean = galmLinkClean_(b.link, cur), changed = [];
    if (th) {
      var oldT = String(cur.thumb || '');
      clean.thumb = th.spec === '' ? '' : 'link-thumbs/' + id + '.' + th.spec.slice(6);
      if (th.b64) galGhPut_(tok, clean.thumb, th.b64, '카드 ' + id + ' 그림 고침');
      if (/^link-thumbs\/[A-Za-z0-9._-]+$/.test(oldT) && oldT !== clean.thumb) { var used = (lk.links || []).some(function (x) { return x && x.id !== id && x.thumb === oldT; }); if (!used) { try { galGhDelete_(tok, oldT, '카드 ' + id + ' 이전 그림 삭제'); } catch (e) {} } }
    }
    var commit = galmJsonUpdate_(tok, 'links.json', { v: 1, links: [] }, function (o) {
      var e = galmFindLink_(o, id); if (!e) throw userErr_('none', '그 카드를 찾지 못했어요.');
      var before = JSON.stringify(e); changed = [];
      Object.keys(clean).forEach(function (k) { if (k === 'videoUrl' || k === 'videoTitle' || k === 'videoThumb' || k === 'manualUrl' || k === 'manualTitle') return; if (JSON.stringify(e[k]) !== JSON.stringify(clean[k])) changed.push(k); });
      if (clean.videoUrl !== undefined) changed = changed.concat(galmApplyVideo_(e, { url: clean.videoUrl, title: clean.videoTitle, thumb: clean.videoThumb })); // 영상 칸은 따로(비우면 지워요)
      if (clean.manualUrl !== undefined) changed = changed.concat(galmApplyManual_(e, { url: clean.manualUrl, title: clean.manualTitle })); // 설명서 칸도 따로(비우면 지워요)
      ['subject', 'grade'].forEach(function (k) { delete e[k]; }); // 예전 한 칸짜리 이름은 지워요(subjects·grades 로 바꿔 써요)
      Object.keys(clean).forEach(function (k) { if (['videoUrl', 'videoTitle', 'videoThumb', 'manualUrl', 'manualTitle'].indexOf(k) < 0) e[k] = clean[k]; });
      if (clean.authorShown === undefined) delete e.authorShown;
      o.v = 1;
    }, '카드 ' + id + ' 고침');
    galmLog_(h, '바깥 카드 수정', id, (changed.join(',') || '바뀐 곳 없음') + (clean.videoUrl !== undefined ? (clean.videoUrl ? ' [영상 ' + galmVideoHost_(clean.videoUrl) + ']' : ' [영상 지움]') : '') + (clean.manualUrl !== undefined ? (clean.manualUrl ? ' [설명서 ' + galmVideoHost_(clean.manualUrl) + ']' : ' [설명서 지움]') : ''), commit);
    return { ok: true, id: id, changed: changed, commit: commit.slice(0, 7), video: 1, manual: 1 };
  } finally { lock.releaseLock(); }
}
function galmHide_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var id = galmId_(b.id), hide = b.hide !== false;
  var lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    var tok = galToken_(), idx = galmReadJson_(tok, 'index.json', { apps: [] }), isApp = !!galmFindApp_(idx, id), commit = '', kind = '업로드';
    if (isApp) {
      commit = galmJsonUpdate_(tok, 'index.json', { v: 1, apps: [] }, function (o) { var e = galmFindApp_(o, id); if (!e) throw userErr_('none', '그 프로그램을 찾지 못했어요.'); e.status = hide ? 'hidden' : 'published'; o.v = 1; }, '프로그램 ' + id + (hide ? ' 숨김' : ' 다시 보이기'));
      var row = galRowBy_(id);
      if (row && (row.status === GAL_ST.pub || row.status === GAL_ST.hide)) galSet_(row, { status: hide ? GAL_ST.hide : GAL_ST.pub, by: '관리자', byAt: galNow_(), commit: commit });
    } else {
      kind = '바깥 카드';
      var lk = galmReadJson_(tok, 'links.json', { links: [] });
      if (!galmFindLink_(lk, id)) throw userErr_('none', '그 카드를 찾지 못했어요. 목록을 새로 불러 주세요.');
      commit = galmJsonUpdate_(tok, 'links.json', { v: 1, links: [] }, function (o) { var e = galmFindLink_(o, id); if (!e) throw userErr_('none', '그 카드를 찾지 못했어요.'); e.status = hide ? 'hidden' : 'published'; o.v = 1; }, '카드 ' + id + (hide ? ' 숨김' : ' 다시 보이기'));
    }
    galmHideSet_(id, hide); galBump_();
    galmLog_(h, hide ? '숨기기' : '나타내기', id, kind, commit);
    return { ok: true, id: id, hidden: hide, commit: commit.slice(0, 7), rev: galRev_() };
  } finally { lock.releaseLock(); }
}
function galmDelete_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var id = galmId_(b.id);
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var tok = galToken_(), idx = galmReadJson_(tok, 'index.json', { apps: [] }), cur = galmFindApp_(idx, id), commit = '', kind = '업로드';
    if (cur) {
      commit = galmJsonUpdate_(tok, 'index.json', { v: 1, apps: [] }, function (o) { o.apps = (o.apps || []).filter(function (a) { return a.id !== id; }); o.v = 1; }, '프로그램 ' + id + ' 삭제');
      galGhDelete_(tok, 'apps/' + id + '/app.html.txt', '프로그램 ' + id + ' 파일 삭제');
      if (/^apps\/[A-Za-z0-9_-]+\/thumb\.(jpg|png|webp)$/.test(String(cur.thumb || ''))) { try { galGhDelete_(tok, cur.thumb, '프로그램 ' + id + ' 대표 그림 삭제'); } catch (e) {} }
      try { var l = galGh_(tok, 'GET', 'apps/' + id + '/history'); if (l.code === 200 && Array.isArray(l.json)) l.json.forEach(function (x) { if (x && galmHistParse_(x.name)) galGhDelete_(tok, 'apps/' + id + '/history/' + x.name, '프로그램 ' + id + ' 백업 삭제'); }); } catch (e2) {}
      var row = galRowBy_(id); if (row) galSet_(row, { status: GAL_ST.del, by: '관리자', byAt: galNow_(), commit: commit });
      galFileDrop_(id);
    } else {
      kind = '바깥 카드';
      var lk = galmReadJson_(tok, 'links.json', { links: [] }), lc = galmFindLink_(lk, id);
      if (!lc) throw userErr_('none', '그 카드를 찾지 못했어요. 목록을 새로 불러 주세요.');
      commit = galmJsonUpdate_(tok, 'links.json', { v: 1, links: [] }, function (o) { o.links = (o.links || []).filter(function (a) { return a.id !== id; }); o.v = 1; }, '카드 ' + id + ' 삭제');
      var t = String(lc.thumb || '');
      if (/^link-thumbs\/[A-Za-z0-9._-]+$/.test(t) && !(lk.links || []).some(function (x) { return x && x.id !== id && x.thumb === t; })) { try { galGhDelete_(tok, t, '카드 ' + id + ' 그림 삭제'); } catch (e3) {} }
    }
    galmHideSet_(id, true); galBump_(); // 삭제한 번호도 차단 목록에 남겨 Pages 지연 동안 안 보이게
    galmLog_(h, '삭제', id, kind, commit);
    return { ok: true, id: id, deleted: true, commit: commit.slice(0, 7), rev: galRev_() };
  } finally { lock.releaseLock(); }
}

/* ───────────── 상황판 원격 제어(2026-12-05 추가) ─────────────
 * 폰 관리자 앱에서 바꾼 몇 가지 설정을 전자칠판(보드)이 1~5분마다 읽어 적용해요. 보드 쪽은 weather/js/remote-ctl.js.
 *   ctlGet {rev?}           누구나(열쇠 없음, GET ?action=ctlGet&rev= 도 돼요). 학생에게 보여도 되는 값만(허용 목록). 보드가 보낸 rev 가 지금과 같으면 {ok:true, same:true}만.
 *                           시트를 읽지 않아요: 캐시(6시간) → 없으면 스크립트 속성 CTL_STATE 한 번.
 *   ctlSet {atk, set:{…}, by?}  관리자 열쇠(atk) 필수. 허용 키·값 범위만 받고, 모르는 키나 범위 밖 값이 하나라도 있으면 통째로 거절해요.
 *                           rev +1, 시트 「상황판제어」(처음 쓸 때 만들어요)에 rev·시각·바꾼 사람·키·값을 한 줄씩 남겨요.
 *   ctlNotify {atk, op:'get'|'set'|'test', on?}  메일 알림 상태·켜기/끄기·시험 메일(아래 「메일 알림」 절).
 * 값(null = 「기기 설정 따르기」 — 보드는 그 기기에 저장된 설정을 그대로 써요):
 *   reloadNonce: 정수|null   바뀌면 보드가 안전하게 새로고침(열린 창이 닫힌 뒤). 보드가 켜질 때 받은 값으로는 새로고침하지 않아요.
 *   hardReload:  정수|null   바뀌면 캐시를 건너뛰고 다시 열기(강제 재시작)
 *   sound:     { master: 참/거짓|null, voice: 참/거짓|null, volume: 0~100 정수|null }
 *   breakWins: { recess(쉬는 시간 안내창), song(동요), studyready(공부 준비), breaktodo(할 일), lunch(점심 영상) : 참/거짓|null }
 * 비밀번호·링크·교사용 글·학생 정보는 이 저장소에 넣을 수 없어요(허용 목록에 없는 키는 거절). */
var CTL_SHEET = '상황판제어', CTL_HEADERS = ['rev', '시각', '수정자', '키', '값'];
var CTL_HEADERS6 = CTL_HEADERS.concat(['학교']); // 학교(6열, 2026-12-07 허브): 정문이 아닌 학교를 처음 바꿀 때 머리글을 덧붙여요. 비면 jeongmun
var CTL_BREAK = ['recess', 'song', 'studyready', 'breaktodo', 'lunch'], CTL_SOUND = ['master', 'voice', 'volume'];
var CTL_NONCE_MAX = 9007199254740991, CTL_CACHE = 'ctl:v1';
function ctlEmpty_() { return { reloadNonce: null, hardReload: null, sound: { master: null, voice: null, volume: null }, breakWins: { recess: null, song: null, studyready: null, breaktodo: null, lunch: null } }; }
function ctlIsNonce_(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v >= 1 && v <= CTL_NONCE_MAX; }
function ctlIsVol_(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v >= 0 && v <= 100; }
/** 저장된 값을 다시 허용 모양으로(틀린 칸은 null). */
function ctlClean_(c) {
  var o = ctlEmpty_(); c = c && typeof c === 'object' ? c : {};
  if (ctlIsNonce_(c.reloadNonce)) o.reloadNonce = c.reloadNonce;
  if (ctlIsNonce_(c.hardReload)) o.hardReload = c.hardReload;
  var s = c.sound && typeof c.sound === 'object' ? c.sound : {};
  if (typeof s.master === 'boolean') o.sound.master = s.master;
  if (typeof s.voice === 'boolean') o.sound.voice = s.voice;
  if (ctlIsVol_(s.volume)) o.sound.volume = s.volume;
  var w = c.breakWins && typeof c.breakWins === 'object' ? c.breakWins : {};
  CTL_BREAK.forEach(function (k) { if (typeof w[k] === 'boolean') o.breakWins[k] = w[k]; });
  return o;
}
/** 바꿀 값(set)을 엄격하게 검사해서 새 상태를 돌려줘요. 하나라도 틀리면 userErr_. */
function ctlPatch_(cur, set) {
  if (!set || typeof set !== 'object' || Array.isArray(set)) throw userErr_('empty', '바꿀 설정이 없어요.');
  if (JSON.stringify(set).length > 1500) throw userErr_('range', '설정이 너무 길어요.');
  var o = ctlClean_(JSON.parse(JSON.stringify(cur || {}))), keys = Object.keys(set);
  if (!keys.length) throw userErr_('empty', '바꿀 설정이 없어요.');
  keys.forEach(function (k) {
    var v = set[k];
    if (k === 'reloadNonce' || k === 'hardReload') {
      if (v !== null && !ctlIsNonce_(v)) throw userErr_('range', k + ' 값은 숫자(1 이상 정수)나 null 이어야 해요.');
      o[k] = v;
    } else if (k === 'sound' || k === 'breakWins') {
      if (!v || typeof v !== 'object' || Array.isArray(v)) throw userErr_('range', k + ' 는 묶음({…})이어야 해요.');
      var allow = k === 'sound' ? CTL_SOUND : CTL_BREAK, sub = Object.keys(v);
      if (!sub.length) throw userErr_('empty', '바꿀 설정이 없어요.');
      sub.forEach(function (s) {
        if (allow.indexOf(s) < 0) throw userErr_('key', '바꿀 수 없는 설정이에요: ' + k + '.' + s);
        var x = v[s];
        if (x !== null && (s === 'volume' ? !ctlIsVol_(x) : typeof x !== 'boolean')) throw userErr_('range', k + '.' + s + (s === 'volume' ? ' 값은 0~100 정수나 null 이어야 해요.' : ' 값은 참/거짓이나 null 이어야 해요.'));
        o[k][s] = x;
      });
    } else throw userErr_('key', '바꿀 수 없는 설정이에요: ' + String(k).slice(0, 30));
  });
  return o;
}
/* 학교별 저장(2026-12-07 허브): jeongmun 은 예전 그대로 스크립트 속성 CTL_STATE · 캐시 ctl:v1, 다른 학교는 CTL_STATE__<학교> · ctl:v1:<학교>. */
function ctlPropKey_(sc) { return !sc || sc === HUB_DEFAULT ? 'CTL_STATE' : 'CTL_STATE__' + sc; }
function ctlCacheKey_(sc) { return !sc || sc === HUB_DEFAULT ? CTL_CACHE : CTL_CACHE + ':' + sc; }
function ctlStored_(sc) { // 시트가 아니라 스크립트 속성에서(잠금 안에서 새로 읽을 때)
  var st = galJson_(PropertiesService.getScriptProperties().getProperty(ctlPropKey_(sc)) || '', null);
  if (!st || typeof st !== 'object') st = { rev: 0, at: 0, c: null };
  return { rev: Number(st.rev) || 0, at: Number(st.at) || 0, c: ctlClean_(st.c) };
}
function ctlLoad_(sc) {
  var cache = CacheService.getScriptCache(), hit = cache.get(ctlCacheKey_(sc));
  if (hit) { var j = galJson_(hit, null); if (j && j.c) return j; }
  var st = ctlStored_(sc);
  try { cache.put(ctlCacheKey_(sc), JSON.stringify(st), 21600); } catch (e) {}
  return st;
}
/** 보드 읽기. school 을 안 보내면(지금 정문 보드) 예전과 똑같이 답해요.
 *  school 을 보내면(허브 이후 보드) 그 학교의 원격 값 + 학교 설정 덩어리 school:{id, rev(=srev), at, replace:true, features, bell, offDays, notice}(없는 키는 null)를 같이 줘요.
 *  → 보드는 그대로 JMSchool.applyRemote(j.school) (docs/multischool-api.md 4-1). 다음 확인 때 rev 와 srev(=j.school.rev)를 보내고, 둘 다 같으면 {same:true}. */
function ctlGet_(p) {
  var hasSchool = p && p.school != null && p.school !== '';
  var sc = hasSchool ? hubSchool_(p.school) : HUB_DEFAULT;
  var st = ctlLoad_(sc);
  try { ntfMaybeFlush_(); } catch (e) {} // 보드가 자주 부르니, 10분 묶음으로 미뤄 둔 알림 메일이 있으면 이때 보내요(가벼운 캐시 확인 한 번)
  hubSeen_(sc); // 허브 「최근 확인」(캐시만, 1분에 한 번 정도 씀)
  var same = p && p.rev != null && p.rev !== '' && String(p.rev) === String(st.rev);
  if (!hasSchool) return same ? { ok: true, same: true } : { ok: true, rev: st.rev, at: st.at, c: st.c };
  var pub = hubPubLoad_(sc);
  if (same && (p.srev == null || p.srev === '' || String(p.srev) === String(pub.srev))) return { ok: true, same: true };
  return { ok: true, rev: st.rev, at: st.at, c: st.c, school: hubPubOut_(sc, pub) };
}
function ctlSheet_() { return msgSheet_(CTL_SHEET, CTL_HEADERS, [3, 4, 5]); }
/** 원격 값 바꾸기(잠금 안에서 불러요). 하나라도 틀리면 userErr_ — 아무것도 안 써요. */
function ctlApply_(sc, set, by) {
  var st = ctlStored_(sc), c = ctlPatch_(st.c, set), now = Date.now();
  var ns = { rev: st.rev + 1, at: now, c: c };
  PropertiesService.getScriptProperties().setProperty(ctlPropKey_(sc), JSON.stringify(ns));
  try { CacheService.getScriptCache().put(ctlCacheKey_(sc), JSON.stringify(ns), 21600); } catch (e) {}
  var sh = ctlSheet_(), when = new Date(now), other = sc && sc !== HUB_DEFAULT;
  if (other) hubHead_(sh, CTL_HEADERS6);
  Object.keys(set).forEach(function (k) { var row = [ns.rev, when, by, k, JSON.stringify(set[k])]; if (other) row.push(sc); sh.appendRow(row); });
  return ns;
}
function ctlBy_(b, h, dflt) { return (String(b.by == null ? '' : b.by).replace(/[<>&"'`=+@\u0000-\u001F]/g, '').trim().slice(0, 20) || dflt) + ' #' + h.slice(0, 6); }
function ctlSet_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var sc = b.school == null || b.school === '' ? HUB_DEFAULT : hubSchool_(b.school); // 폰 관리자 앱(학교 안 보냄) = jeongmun
  if (msgOver_('ctl:set:' + msgBucket_('yyyyMMddHHmm'), 30, 90)) throw userErr_('busy', '너무 자주 바꿨어요. 잠시 뒤에 다시 해 주세요.');
  var by = ctlBy_(b, h, '관리자 앱');
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  var ns;
  try { ns = ctlApply_(sc, b.set, by); } finally { lock.releaseLock(); }
  return { ok: true, rev: ns.rev, at: ns.at, c: ns.c, by: by };
}
function ctlRoute_(b) {
  try {
    var a = String(b.action);
    if (a === 'ctlGet') return ctlGet_(b);
    if (a === 'ctlSet') return ctlSet_(b);
    if (a === 'ctlNotify') return ntfAdmin_(b);
    throw userErr_('action', '모르는 동작이에요.');
  } catch (err) {
    return { ok: false, error: err.code || 'server', message: String(err.message || err) };
  }
}

/* ───────────── 메일 알림(2026-12-05 추가) ─────────────
 * 에이랩 새 접수(galUpload_ 성공)·메시지함 새 글(msgSend_ 성공) 때 선생님 메일로 알려 줘요. MailApp.sendEmail 사용.
 *   받는 주소: 스크립트 속성 NOTIFY_EMAIL, 비어 있으면 이 스크립트를 배포한 계정(Session.getEffectiveUser().getEmail()).
 *   켜기/끄기: 스크립트 속성 NOTIFY_ON('0' 이면 끔, 없거나 '1' 이면 켬) — 폰 관리자 앱 설정에서 바꿔요(ctlNotify, atk).
 *   묶음: 마지막 메일 뒤 10분 안의 접수는 숫자만 모아 두었다가, 10분이 지난 뒤 첫 접수(또는 보드의 ctlGet) 때 한 통에 모아 보내요. 시간 트리거는 쓰지 않아요.
 *   하루 50통을 넘으면 그날은 멈춰요(쌓인 숫자는 다음 날 첫 메일에 들어가요).
 *   메일에는 숫자·프로그램 제목(앞 40자)·관리자 앱 주소만 넣어요. 메시지 내용·이름·연락처·기기 번호는 넣지 않아요.
 *   메일이 실패해도 접수는 그대로 성공해요(모든 곳을 try/catch). 처음 한 번은 편집기에서 galNotifyAuthorize() 를 실행해 권한을 허락해야 해요(DEPLOY.md). */
var NTF_GAP_MS = 600000, NTF_DAY_CAP = 50, NTF_ADMIN_URL = 'https://viceom81.github.io/meal-tray/weather/admin/';
function ntfOn_() { return (PropertiesService.getScriptProperties().getProperty('NOTIFY_ON') || '1') !== '0'; }
function ntfTo_() {
  var p = String(PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL') || '').trim();
  if (/^[^\s@<>,;]{1,64}@[^\s@<>,;]{1,190}\.[A-Za-z]{2,}$/.test(p)) return p;
  try { return String(Session.getEffectiveUser().getEmail() || ''); } catch (e) { return ''; }
}
function ntfMask_(e) { var m = /^([^@]{0,2})[^@]*(@.+)$/.exec(e || ''); return m ? m[1] + '***' + m[2] : ''; }
function ntfState_() {
  var s = galJson_(PropertiesService.getScriptProperties().getProperty('NOTIFY_STATE') || '', null) || {};
  return { gal: Number(s.gal) || 0, pub: Number(s.pub) || 0, rep: Number(s.rep) || 0, msg: Number(s.msg) || 0, titles: Array.isArray(s.titles) ? s.titles.slice(0, 5) : [], wait: s.wait == null ? null : Number(s.wait) || 0,
    last: Number(s.last) || 0, day: String(s.day || ''), dayN: Number(s.dayN) || 0, err: String(s.err || ''), sentAt: Number(s.sentAt) || 0 };
}
function ntfSave_(s) { PropertiesService.getScriptProperties().setProperty('NOTIFY_STATE', JSON.stringify(s)); }
function ntfTitle_(t) { return galUnc_(t).replace(/[\u0000-\u001F\u007F]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40); }
function ntfBody_(s, test) {
  var L = [];
  if (test) L.push('선생님, 정문 상황판 메일 알림 시험 메일이에요. 이 메일이 보이면 알림이 잘 켜진 거예요.', '');
  else L.push('선생님, 정문 상황판에 확인할 것이 있어요.', '');
  L.push('· 에이랩 승인 대기 ' + s.gal + '건' + (s.wait != null && s.wait > s.gal ? ' (지금 기다리는 것 모두 ' + s.wait + '건)' : ''));
  if (s.pub) L.push('· 에이랩에 바로 걸린 새 작품 ' + s.pub + '건 (열어 보고 이상하면 관리자 앱에서 「전시 내리기」를 눌러요)');
  if (s.rep) L.push('· 에이랩 신고 ' + s.rep + '건 (서로 다른 기기 2대가 신고한 작품은 저절로 내려가 있어요)');
  s.titles.forEach(function (t) { L.push('    - ' + t); });
  L.push('· 새 메시지 ' + s.msg + '건', '', '관리자 앱에서 확인해요: ' + NTF_ADMIN_URL, '', '(이 메일은 10분에 한 통까지만 모아서 보내요. 끄려면 관리자 앱 → 설정 → 메일 알림을 꺼요.)');
  return L.join('\n');
}
function ntfSubject_(s, test) { return '[정문 상황판] ' + (test ? '시험 메일 · ' : '') + (s.pub ? '에이랩 새 작품 ' + s.pub + '건 · ' : '') + (s.rep ? '신고 ' + s.rep + '건 · ' : '') + '에이랩 승인 대기 ' + s.gal + '건 · 새 메시지 ' + s.msg + '건'; }
/** 잠금 안에서 불러요. 보낼 때가 됐으면 보내고 결과('sent'|'wait'|'cap'|'noto'|'fail'|'none'|'off')를 돌려줘요. */
function ntfTry_(s) {
  var cache = CacheService.getScriptCache(), now = Date.now();
  if (!(s.gal || s.msg || s.pub || s.rep)) { try { cache.remove('ntf:due'); } catch (e) {} return 'none'; }
  if (!ntfOn_()) return 'off';
  if (now - s.last < NTF_GAP_MS) { try { cache.put('ntf:due', String(s.last + NTF_GAP_MS), 21600); } catch (e) {} ntfSave_(s); return 'wait'; }
  var today = Utilities.formatDate(new Date(), TZ, 'yyyyMMdd');
  if (s.day !== today) { s.day = today; s.dayN = 0; }
  if (s.dayN >= NTF_DAY_CAP) { s.err = 'cap'; ntfSave_(s); try { cache.remove('ntf:due'); } catch (e) {} return 'cap'; }
  var to = ntfTo_();
  s.last = now; // 실패해도 10분은 쉬어요(같은 오류로 계속 부르지 않게)
  if (!to) { s.err = 'noto'; ntfSave_(s); return 'noto'; }
  s.dayN++;
  var res = 'sent';
  try {
    MailApp.sendEmail({ to: to, subject: ntfSubject_(s, false), body: ntfBody_(s, false), name: '정문 상황판' });
    s.gal = 0; s.msg = 0; s.pub = 0; s.rep = 0; s.titles = []; s.wait = null; s.err = ''; s.sentAt = now;
  } catch (e) { s.err = String((e && e.message) || e).slice(0, 120); res = 'fail'; }
  ntfSave_(s);
  try { if (res === 'sent') cache.remove('ntf:due'); else cache.put('ntf:due', String(s.last + NTF_GAP_MS), 21600); } catch (e) {}
  return res;
}
/** 접수 성공 뒤에 불러요(접수 잠금을 푼 다음). 어떤 오류도 밖으로 내보내지 않아요. */
function ntfEvent_(kind, title, waitN) {
  try {
    if (!ntfOn_()) return 'off';
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(5000)) return 'busy';
    try {
      var s = ntfState_();
      if (kind === 'gal' || kind === 'pub' || kind === 'rep') { s[kind]++; var t = ntfTitle_(title); if (t && s.titles.length < 5) s.titles.push(t); if (waitN != null) s.wait = Number(waitN) || 0; }
      else s.msg++;
      ntfSave_(s);
      return ntfTry_(s);
    } finally { lock.releaseLock(); }
  } catch (e) { return 'fail'; }
}
function ntfMaybeFlush_() {
  var due = Number(CacheService.getScriptCache().get('ntf:due')) || 0;
  if (!due || Date.now() < due) return '';
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(500)) return '';
  try { return ntfTry_(ntfState_()); } finally { lock.releaseLock(); }
}
function ntfSendTest_(s) {
  var today = Utilities.formatDate(new Date(), TZ, 'yyyyMMdd');
  if (s.day !== today) { s.day = today; s.dayN = 0; }
  if (s.dayN >= NTF_DAY_CAP) throw userErr_('limit', '오늘은 메일을 너무 많이 보냈어요(하루 ' + NTF_DAY_CAP + '통). 내일 다시 해 주세요.');
  var to = ntfTo_();
  if (!to) throw userErr_('noto', '받을 메일 주소를 찾지 못했어요. 스크립트 속성 NOTIFY_EMAIL 에 주소를 넣어 주세요.');
  s.dayN++;
  try { MailApp.sendEmail({ to: to, subject: ntfSubject_(s, true), body: ntfBody_(s, true), name: '정문 상황판' }); s.err = ''; ntfSave_(s); }
  catch (e) {
    s.err = String((e && e.message) || e).slice(0, 120); ntfSave_(s);
    throw userErr_('mail', '메일을 보내지 못했어요. Apps Script 편집기에서 galNotifyAuthorize 를 한 번 실행해 권한을 허락해 주세요.');
  }
  return to;
}
function ntfAdmin_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var op = String(b.op || 'get'), props = PropertiesService.getScriptProperties(), sentTo = '';
  if (op === 'set') {
    if (typeof b.on !== 'boolean') throw userErr_('range', 'on 은 참/거짓이어야 해요.');
    props.setProperty('NOTIFY_ON', b.on ? '1' : '0');
  } else if (op === 'test') {
    if (msgOver_('ntf:test:' + msgBucket_('yyyyMMddHH'), 5, 3700)) throw userErr_('rate', '시험 메일은 한 시간에 5번까지예요.');
    var lock = LockService.getScriptLock(); lock.waitLock(10000);
    try { sentTo = ntfSendTest_(ntfState_()); } finally { lock.releaseLock(); }
  } else if (op !== 'get') throw userErr_('op', '모르는 동작이에요.');
  var s = ntfState_(), to = ntfTo_();
  return { ok: true, on: ntfOn_(), to: ntfMask_(to), hasTo: !!to, own: !String(props.getProperty('NOTIFY_EMAIL') || '').trim(), pending: { gal: s.gal, msg: s.msg }, today: s.day === Utilities.formatDate(new Date(), TZ, 'yyyyMMdd') ? s.dayN : 0,
    cap: NTF_DAY_CAP, gapMin: NTF_GAP_MS / 60000, sentAt: s.sentAt, err: s.err === 'cap' ? '오늘 보낼 수 있는 메일 수를 다 썼어요.' : s.err === 'noto' ? '받을 메일 주소가 없어요.' : s.err ? '마지막 메일이 실패했어요(권한 확인 필요).' : '', tested: op === 'test' ? ntfMask_(sentTo) : '' };
}
/** Apps Script 편집기에서 한 번 실행하세요: 메일 보내기 권한 창이 뜨고, 허락하면 시험 메일 1통이 가요(알림도 켜져요). */
function galNotifyAuthorize() {
  var props = PropertiesService.getScriptProperties();
  props.setProperty('NOTIFY_ON', '1');
  var to = ntfTo_();
  if (!to) { Logger.log('받을 메일 주소를 찾지 못했어요. 프로젝트 설정 → 스크립트 속성에 NOTIFY_EMAIL 을 넣어 주세요.'); return; }
  var s = ntfState_();
  MailApp.sendEmail({ to: to, subject: '[정문 상황판] 메일 알림이 켜졌어요', body: ntfBody_({ gal: s.gal, msg: s.msg, titles: [], wait: null }, true), name: '정문 상황판' });
  Logger.log('시험 메일을 ' + ntfMask_(to) + ' 로 보냈어요. 남은 하루 메일 수: ' + MailApp.getRemainingDailyQuota());
}

/* ───────────── 통합 관리 허브(2026-12-07 추가) ─────────────
 * 「지구별 LAB 통합 관리」(meal-tray/hub/)에서 여러 학교 상황판을 한 곳에서 관리해요. 모든 동작은 POST, 관리자 열쇠(atk = msgLogin 으로 받은 것) 필수.
 *   hubList {atk, schools?:[id…]}        학교마다 요약: 설정 판(srev)·바꾼 키·공지·안정판 메모·최근 확인(기기 수·마지막 시각)·원격 rev·메시지/의견 안 읽음
 *   hubGet  {atk, school}                 그 학교 설정 전체(관리자용 stable·memo 포함) + 원격 값 + 최근 확인
 *   hubSet  {atk, school, set:{키: 값|null}, by?}   허용 키만, 하나라도 틀리면 통째로 거절. null = 그 키를 지워 저장소 기본값(학교 프로필 파일)으로 돌아가요.
 *   hubSend {atk, schools:[id…], ctl?:{…ctlSet 과 같은 모양}, notice?:{text,until}|null, msg?:'메시지함 전체 공지', by?}   「모아서 보내기」: 여러 학교에 한 번에(먼저 모두 검사한 뒤 씀)
 * 허용 키(학교설정):
 *   features {기능이름: 참/거짓}   상황판 기능 켜고 끄기(학교 프로필 features 를 덮어씀). 이름은 영문·숫자 32자, 60개까지
 *   bell     {tables:{이름:[{from:'09:00',to:'09:40',label:'1교시',kind?,say?}]}}   시정표(표 4개·줄 16개까지, 시각은 앞줄과 겹치지 않게)
 *   offDays  [['2026-12-24','2027-03-01','겨울방학'?] …]   방학·쉬는 날(40개까지)
 *   notice   {text:'…', until:'2026-12-31'|''}   상황판 공지 한 줄(120자)
 *   stable   {ver:'20261207-171'|'', note:'…'}  안정판 메모(관리자만, 보드에 안 보내요)
 *   memo     '…'                                 학교 메모(관리자만, 300자)
 * 저장: 시트 탭 「학교설정」(school | key | value(JSON) | updatedAt) 이 원본. 보드에 보낼 값(features·bell·offDays·notice)은
 *   스크립트 속성 HUB_PUB__<학교> 에 한 덩어리로 같이 적고(srev +1) 캐시 6시간 — 보드의 ctlGet 은 시트를 읽지 않아요.
 *   시트를 손으로 고쳤으면 편집기에서 hubRebuildAll() 을 한 번 실행해요.
 * 학교 표시: 영문 소문자로 시작, 영문 소문자·숫자·- 2~24자(예: jeongmun, baebong). 메시지·사용자·앱의견·상황판제어 탭의 「학교」 칸이 비면 jeongmun 이에요(예전 줄 그대로 동작).
 * 최근 확인: 보드가 ctlGet 을 부를 때 캐시에만 적어요(1분에 한 번 정도, 기기 표시는 해시 8자). 학생 정보·IP 는 없어요. */
var HUB_V = 1, HUB_DEFAULT = 'jeongmun', HUB_SCHOOL_RE = /^[a-z][a-z0-9-]{1,23}$/;
var HUB_SHEET = '학교설정', HUB_HEADERS = ['school', 'key', 'value', 'updatedAt'];
var HUB_KEYS = ['features', 'bell', 'offDays', 'notice', 'stable', 'memo'], HUB_PUBLIC = ['features', 'bell', 'offDays', 'notice'];
var HUB_BELL_KINDS = ['class', 'arrive', 'lunch', 'leave', 'break'];
var HUB_HEAD_OK_ = {};

function hubSchool_(v) {
  var s = String(v == null ? '' : v).trim();
  if (!HUB_SCHOOL_RE.test(s)) throw userErr_('school', '학교 표시가 맞지 않아요(영문 소문자·숫자 2~24자, 예: baebong).');
  return s;
}
function hubSchoolOf_(cell) { var s = String(cell == null ? '' : cell).trim(); return HUB_SCHOOL_RE.test(s) ? s : HUB_DEFAULT; }
function hubCell_(sc) { return !sc || sc === HUB_DEFAULT ? '' : String(sc); }
/** 예전 시트에 새로 덧붙인 칸(학교)의 머리글이 비어 있으면 채워요(한 실행에 한 번). */
function hubHead_(sh, headers) {
  try {
    var nm = (sh.getName ? sh.getName() : '') || headers.join('|');
    if (HUB_HEAD_OK_[nm]) return sh;
    HUB_HEAD_OK_[nm] = 1;
    if (sh.getLastRow() < 1) return sh;
    var n = headers.length;
    if (sh.getMaxColumns && sh.getMaxColumns() < n) sh.insertColumnsAfter(sh.getMaxColumns(), n - sh.getMaxColumns());
    var row = sh.getRange(1, 1, 1, n).getValues()[0];
    for (var c = 0; c < n; c++) if (!String(row[c] == null ? '' : row[c])) {
      try { sh.getRange(1, c + 1, sh.getMaxRows(), 1).setNumberFormat('@'); } catch (e) {}
      sh.getRange(1, c + 1).setValue(headers[c]).setFontWeight('bold');
    }
  } catch (e) {}
  return sh;
}
function hubSh_() { return msgSheet_(HUB_SHEET, HUB_HEADERS, [1, 2, 3]); }
function hubLine_(v, max) { // 한 줄 글: 제어 문자·꺾쇠·따옴표·역슬래시 빼고 공백 정리
  var s = String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F\u200B-\u200F\u2028\u2029\uFEFF]/g, ' ').replace(/[<>"`\\]/g, '').replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, max) : s;
}
function hubYmd_(v) { var s = String(v == null ? '' : v); return /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s) ? s : ''; }
function hubHm_(v) { var m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(v == null ? '' : v)); return m ? +m[1] * 60 + +m[2] : -1; }
function hubObj_(v) { return v && typeof v === 'object' && !Array.isArray(v); }

/** 키 하나 검사·다듬기. null 은 「지우기」. 틀리면 userErr_. */
function hubClean_(key, v) {
  if (v === null) return null;
  if (key === 'features') {
    if (!hubObj_(v)) throw userErr_('range', 'features 는 {기능: 참/거짓} 묶음이어야 해요.');
    var f = {}, ks = Object.keys(v);
    if (ks.length > 60) throw userErr_('range', '기능은 60개까지예요.');
    ks.forEach(function (k) {
      if (!/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(k)) throw userErr_('key', '기능 이름이 맞지 않아요: ' + String(k).slice(0, 20));
      if (v[k] === null) return;
      if (typeof v[k] !== 'boolean') throw userErr_('range', '기능 ' + k + ' 값은 참/거짓이어야 해요.');
      f[k] = v[k];
    });
    return Object.keys(f).length ? f : null;
  }
  if (key === 'bell') {
    if (!hubObj_(v) || !hubObj_(v.tables)) throw userErr_('range', '시정표는 {tables:{이름:[…]}} 모양이어야 해요.');
    var names = Object.keys(v.tables), out = {};
    if (!names.length || names.length > 4) throw userErr_('range', '시정표는 1~4개예요.');
    names.forEach(function (nm) {
      if (!/^[a-z][a-z0-9_]{0,15}$/.test(nm)) throw userErr_('key', '시정표 이름이 맞지 않아요: ' + String(nm).slice(0, 16));
      var rows = v.tables[nm];
      if (!Array.isArray(rows) || !rows.length || rows.length > 16) throw userErr_('range', '시정표 ' + nm + ' 는 1~16줄이에요.');
      var prev = -1;
      out[nm] = rows.map(function (r, i) {
        if (!hubObj_(r)) throw userErr_('range', nm + ' ' + (i + 1) + '번째 줄 모양이 틀렸어요.');
        var a = hubHm_(r.from), b = hubHm_(r.to);
        if (a < 0 || b < 0) throw userErr_('time', nm + ' ' + (i + 1) + '번째 줄: 시각은 09:00 모양이에요.');
        if (b <= a) throw userErr_('time', nm + ' ' + (i + 1) + '번째 줄: 끝 시각이 시작보다 늦어야 해요.');
        if (a < prev) throw userErr_('time', nm + ' ' + (i + 1) + '번째 줄: 앞줄과 시각이 겹쳐요.');
        prev = b;
        var label = hubLine_(r.label, 20); if (!label) throw userErr_('empty', nm + ' ' + (i + 1) + '번째 줄: 이름(예: 1교시)을 적어 주세요.');
        var o = { from: String(r.from), to: String(r.to), label: label };
        if (r.kind != null && r.kind !== '' && r.kind !== 'class') { if (HUB_BELL_KINDS.indexOf(r.kind) < 0) throw userErr_('range', nm + ' ' + (i + 1) + '번째 줄: 종류가 맞지 않아요.'); o.kind = r.kind; }
        var say = hubLine_(r.say, 60); if (say) o.say = say;
        return o;
      });
    });
    return { tables: out };
  }
  if (key === 'offDays') {
    if (!Array.isArray(v)) throw userErr_('range', '쉬는 날은 [[시작, 끝, 이름?] …] 목록이어야 해요.');
    if (v.length > 40) throw userErr_('range', '쉬는 날은 40개까지예요.');
    var list = v.map(function (d, i) {
      if (!Array.isArray(d)) throw userErr_('range', (i + 1) + '번째 쉬는 날 모양이 틀렸어요.');
      var a = hubYmd_(d[0]), b = hubYmd_(d[1] == null || d[1] === '' ? d[0] : d[1]);
      if (!a || !b) throw userErr_('date', (i + 1) + '번째 쉬는 날: 날짜는 2026-12-24 모양이에요.');
      if (b < a) throw userErr_('date', (i + 1) + '번째 쉬는 날: 끝 날짜가 시작보다 앞이에요.');
      var lb = hubLine_(d[2], 20);
      return lb ? [a, b, lb] : [a, b];
    });
    list.sort(function (x, y) { return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0; });
    return list.length ? list : null;
  }
  if (key === 'notice') {
    if (!hubObj_(v)) throw userErr_('range', '공지는 {text, until} 모양이어야 해요.');
    var text = hubLine_(v.text, 120);
    if (!text) throw userErr_('empty', '공지 글을 적어 주세요.');
    if (msgBad_(text)) throw userErr_('bad', '이 말은 보낼 수 없어요.');
    var until = v.until == null || v.until === '' ? '' : hubYmd_(v.until);
    if (v.until && !until) throw userErr_('date', '공지 끝나는 날은 2026-12-31 모양이에요.');
    return { text: text, until: until };
  }
  if (key === 'stable') {
    if (!hubObj_(v)) throw userErr_('range', '안정판 메모는 {ver, note} 모양이어야 해요.');
    var ver = String(v.ver == null ? '' : v.ver);
    if (ver && !/^\d{8}-\d{1,4}$/.test(ver)) throw userErr_('range', '배포 번호는 20261207-171 모양이에요.');
    return { ver: ver, note: hubLine_(v.note, 200) };
  }
  if (key === 'memo') {
    var m = hubLine_(v, 300);
    return m || null;
  }
  throw userErr_('key', '바꿀 수 없는 설정이에요: ' + String(key).slice(0, 30));
}
function hubCleanSet_(set) {
  if (!hubObj_(set)) throw userErr_('empty', '바꿀 설정이 없어요.');
  var keys = Object.keys(set), out = {};
  if (!keys.length) throw userErr_('empty', '바꿀 설정이 없어요.');
  keys.forEach(function (k) {
    if (HUB_KEYS.indexOf(k) < 0) throw userErr_('key', '바꿀 수 없는 설정이에요: ' + String(k).slice(0, 30));
    var c = hubClean_(k, set[k]);
    if (c !== null && JSON.stringify(c).length > 6000) throw userErr_('range', k + ' 설정이 너무 길어요.');
    out[k] = c;
  });
  return out;
}

/* ── 시트 「학교설정」 ── */
function hubRowsAll_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(HUB_SHEET);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().map(function (v, i) {
    var raw = String(v[2] == null ? '' : v[2]).replace(/^'(?=[=+\-@])/, '');
    return { r: i + 2, school: String(v[0]).trim(), key: String(v[1]).trim(), value: galJson_(raw, null), at: msgMs_(v[3]) };
  }).filter(function (x) { return HUB_SCHOOL_RE.test(x.school) && HUB_KEYS.indexOf(x.key) >= 0 && x.value !== null; });
}
function hubMap_(rows, sc) { var o = {}, at = {}; rows.forEach(function (x) { if (x.school === sc) { o[x.key] = x.value; at[x.key] = x.at; } }); return { set: o, at: at }; }
/** 잠금 안에서 불러요: 시트에 쓰고(지우기·고치기·더하기) 보드용 덩어리를 다시 만들어요. */
function hubWrite_(sc, clean) {
  var sh = hubSh_(), rows = hubRowsAll_(), now = new Date(), del = [], pubChanged = false;
  Object.keys(clean).forEach(function (k) {
    var v = clean[k], hit = null;
    rows.forEach(function (x) { if (x.school === sc && x.key === k) { if (!hit) hit = x; else del.push(x.r); } }); // 같은 키가 두 줄이면 뒤 줄은 지워요
    if (HUB_PUBLIC.indexOf(k) >= 0) pubChanged = true;
    if (v === null) { if (hit) del.push(hit.r); return; }
    var cell = JSON.stringify(v); if (/^[=+\-@]/.test(cell)) cell = "'" + cell;
    if (hit) sh.getRange(hit.r, 3, 1, 2).setValues([[cell, now]]);
    else sh.appendRow([sc, k, cell, now]);
  });
  del.sort(function (a, b) { return b - a; }).forEach(function (r, i, arr) { if (i === 0 || arr[i - 1] !== r) sh.deleteRow(r); });
  return pubChanged ? hubRebuildPub_(sc) : hubPubLoad_(sc);
}
function hubPubKey_(sc) { return 'HUB_PUB__' + sc; }
function hubPubEmpty_() { return { srev: 0, at: 0, s: {} }; }
function hubPubLoad_(sc) {
  var cache = CacheService.getScriptCache(), ck = 'hub:pub:' + sc, hit = cache.get(ck);
  if (hit) { var j = galJson_(hit, null); if (j && j.s) return j; }
  var st = galJson_(PropertiesService.getScriptProperties().getProperty(hubPubKey_(sc)) || '', null);
  if (!st || !hubObj_(st.s)) st = hubPubEmpty_();
  st = { srev: Number(st.srev) || 0, at: Number(st.at) || 0, s: st.s };
  try { cache.put(ck, JSON.stringify(st), 21600); } catch (e) {}
  return st;
}
/** 보드에 보낼 덩어리(JMSchool.applyRemote 모양). replace:true = 허브에서 지운 기능은 프로필 값으로 돌아가요. */
function hubPubOut_(sc, pub) {
  var o = { id: sc, rev: pub.srev, at: pub.at, replace: true };
  HUB_PUBLIC.forEach(function (k) { o[k] = pub.s[k] == null ? null : pub.s[k]; });
  return o;
}
function hubRebuildPub_(sc) {
  var props = PropertiesService.getScriptProperties();
  var prev = galJson_(props.getProperty(hubPubKey_(sc)) || '', null) || {};
  var m = hubMap_(hubRowsAll_(), sc).set, s = {};
  HUB_PUBLIC.forEach(function (k) { if (m[k] != null) s[k] = m[k]; });
  var st = { srev: (Number(prev.srev) || 0) + 1, at: Date.now(), s: s };
  var raw = JSON.stringify(st);
  if (raw.length > 8500) throw userErr_('range', '이 학교 설정이 너무 커요(시정표·쉬는 날을 줄여 주세요).');
  props.setProperty(hubPubKey_(sc), raw);
  try { CacheService.getScriptCache().put('hub:pub:' + sc, raw, 21600); } catch (e) {}
  return st;
}
/** 편집기에서 실행: 시트 「학교설정」을 손으로 고친 뒤 보드용 덩어리를 모든 학교에 다시 만들어요. */
function hubRebuildAll() {
  var seen = {}; hubRowsAll_().forEach(function (x) { seen[x.school] = 1; });
  var props = PropertiesService.getScriptProperties().getProperties ? PropertiesService.getScriptProperties().getProperties() : {};
  Object.keys(props).forEach(function (k) { if (/^HUB_PUB__/.test(k)) seen[k.slice(9)] = 1; });
  Object.keys(seen).forEach(function (sc) { if (HUB_SCHOOL_RE.test(sc)) hubRebuildPub_(sc); });
  return Object.keys(seen);
}

/* ── 최근 확인(캐시만) ── */
function hubSeen_(sc) {
  try {
    var cache = CacheService.getScriptCache(), k = 'hub:seen:' + sc, now = Date.now();
    var j = galJson_(cache.get(k) || '', null); if (!j || !hubObj_(j.d)) j = { t: 0, d: {} };
    var dev = REQ_DEV_ && REQ_DEV_ !== 'old' ? REQ_DEV_ : '';
    var dh = dev ? msgHash_('seen:' + dev).slice(0, 8) : '';
    if (now - (Number(j.t) || 0) < 60000 && (!dh || Number(j.d[dh]) > now - 300000)) return; // 1분 안에 적었고 이 기기도 5분 안에 적었으면 그대로
    j.t = now; if (dh) j.d[dh] = now;
    var ks = Object.keys(j.d).filter(function (x) { return Number(j.d[x]) > now - 86400000; });
    ks.sort(function (a, b) { return j.d[b] - j.d[a]; });
    var d = {}; ks.slice(0, 80).forEach(function (x) { d[x] = j.d[x]; }); j.d = d;
    cache.put(k, JSON.stringify(j), 21600);
  } catch (e) {}
}
function hubSeenGet_(sc) {
  var j = galJson_(CacheService.getScriptCache().get('hub:seen:' + sc) || '', null), now = Date.now();
  if (!j || !hubObj_(j.d)) return { last: 0, n1h: 0, n24: 0 };
  var v = Object.keys(j.d).map(function (x) { return Number(j.d[x]) || 0; });
  return { last: Number(j.t) || 0, n1h: v.filter(function (t) { return t > now - 3600000; }).length, n24: v.filter(function (t) { return t > now - 86400000; }).length };
}

/* ── 동작 ── */
function hubIds_(list, rows) {
  var out = [HUB_DEFAULT], add = function (s) { if (HUB_SCHOOL_RE.test(s) && out.indexOf(s) < 0 && out.length < 40) out.push(s); };
  (Array.isArray(list) ? list.slice(0, 30) : []).forEach(function (s) { add(String(s)); });
  (rows || []).forEach(function (x) { add(x.school); });
  return out;
}
function hubList_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var rows = hubRowsAll_(), ids = hubIds_(b.schools, rows), msg = {}, fb = {};
  try { msgRows_().forEach(function (m) { if (m.del || m.dir !== 'in') return; var o = msg[m.school] || (msg[m.school] = { total: 0, unread: 0 }); o.total++; if (!m.aRead && !m.arch) o.unread++; }); } catch (e) {}
  try { if (SpreadsheetApp.getActiveSpreadsheet().getSheetByName(FB_SHEET)) fbRows_().forEach(function (f) { if (f.del) return; var o = fb[f.school] || (fb[f.school] = { total: 0, unread: 0 }); o.total++; if (!f.read) o.unread++; }); } catch (e) {}
  var schools = ids.map(function (sc) {
    var m = hubMap_(rows, sc), pub = hubPubLoad_(sc), ctl = ctlStored_(sc);
    return { id: sc, srev: pub.srev, at: pub.at, keys: Object.keys(m.set), notice: m.set.notice || null, stable: m.set.stable || null, memo: m.set.memo || '',
      seen: hubSeenGet_(sc), ctl: { rev: ctl.rev, at: ctl.at }, msg: msg[sc] || { total: 0, unread: 0 }, fb: fb[sc] || { total: 0, unread: 0 } };
  });
  return { ok: true, v: HUB_V, schools: schools, now: Date.now() };
}
function hubOne_(sc) {
  var m = hubMap_(hubRowsAll_(), sc), pub = hubPubLoad_(sc), ctl = ctlStored_(sc);
  return { ok: true, v: HUB_V, school: sc, srev: pub.srev, at: pub.at, set: m.set, upd: m.at, ctl: ctl, seen: hubSeenGet_(sc), now: Date.now() };
}
function hubGet_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  return hubOne_(hubSchool_(b.school));
}
function hubSet_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var sc = hubSchool_(b.school), clean = hubCleanSet_(b.set);
  if (msgOver_('hub:set:' + msgBucket_('yyyyMMddHHmm'), 30, 90)) throw userErr_('busy', '너무 자주 바꿨어요. 잠시 뒤에 다시 해 주세요.');
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try { hubWrite_(sc, clean); } finally { lock.releaseLock(); }
  return hubOne_(sc);
}
function hubSend_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var list = Array.isArray(b.schools) ? b.schools.slice(0, 31) : [];
  if (!list.length) throw userErr_('school', '받을 학교를 골라 주세요.');
  if (list.length > 30) throw userErr_('school', '한 번에 30개 학교까지예요.');
  var schools = []; list.forEach(function (s) { s = hubSchool_(s); if (schools.indexOf(s) < 0) schools.push(s); });
  var hasCtl = b.ctl != null, hasNotice = Object.prototype.hasOwnProperty.call(b, 'notice'), hasMsg = b.msg != null && String(b.msg).trim() !== '';
  if (!hasCtl && !hasNotice && !hasMsg) throw userErr_('empty', '보낼 것이 없어요.');
  // 먼저 모두 검사(하나라도 틀리면 아무 학교에도 안 써요)
  if (hasCtl) ctlPatch_(ctlEmpty_(), b.ctl);
  var notice = hasNotice ? hubClean_('notice', b.notice) : undefined;
  var text = hasMsg ? msgText_(b.msg, MSG_MAX_ADMIN) : '';
  if (hasMsg && msgBad_(text)) throw userErr_('bad', '이 말은 보낼 수 없어요.');
  if (msgOver_('hub:set:' + msgBucket_('yyyyMMddHHmm'), 30, 90)) throw userErr_('busy', '너무 자주 보냈어요. 잠시 뒤에 다시 해 주세요.');
  var by = ctlBy_(b, h, '통합 관리');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  var res = [];
  try {
    schools.forEach(function (sc) {
      var r = { school: sc };
      if (hasCtl) { var ns = ctlApply_(sc, b.ctl, by); r.rev = ns.rev; }
      if (hasNotice) { var pub = hubWrite_(sc, { notice: notice }); r.srev = pub.srev; }
      if (hasMsg) { r.msgId = msgAppend_({ uid: '*', dir: 'out', text: text, bc: true, school: sc }); }
      res.push(r);
    });
    if (hasMsg) msgBump_();
  } finally { lock.releaseLock(); }
  return { ok: true, v: HUB_V, sent: res, by: by, now: Date.now() };
}
function hubRoute_(b) {
  try {
    var a = String(b.action);
    if (a === 'hubList') return hubList_(b);
    if (a === 'hubGet') return hubGet_(b);
    if (a === 'hubSet') return hubSet_(b);
    if (a === 'hubSend') return hubSend_(b);
    if (a === 'hubVisits') return hubVisits_(b); // 학교별 방문 횟수(파일 끝)
    throw userErr_('action', '모르는 동작이에요.');
  } catch (err) {
    return { ok: false, error: err.code || 'server', message: String(err.message || err) };
  }
}

/* ───────────── 코드 오류 자동 수집(2026-12-22 추가) ─────────────
 * 교실 화면(weather/js/error-report.js)이 잡은 코드 오류를 시트 탭 「오류수집」에 한 줄씩 쌓아요.
 *   보내는 모양은 앱 의견(msgFeedback)과 같고 app 이 '오류수집' 이에요. 이 절이 없는 옛 서버에서는 「앱의견」 탭에 쌓였어요(그 줄들은 그대로 둬요).
 * 받는 것: 오류 글 · 파일:줄 · 판 번호 · 학교 id · 화면 크기 · 기기 종류. 이름·반·주소 뒤 값은 받지 않아요(와도 버려요).
 * 막기: 같은 기기 하루 10건 · 모두 합쳐 하루 200건 · 같은 기기 같은 오류는 6시간에 1번(화면 쪽은 하루 1번). 넘으면 조용히 ok 로 답해요(화면이 다시 보내지 않게).
 * 메일 알림·메시지함 숫자는 건드리지 않아요. 보는 법: 소식 시트의 「오류수집」 탭(최근 것이 아래). */
var ERR_APP = '오류수집', ERR_SHEET = '오류수집';
var ERR_HEADERS = ['받은때', '학교', '판', '위치', '오류', '화면', '기기종류', '기기'];
var ERR_DEV_DAY = 10, ERR_ALL_DAY = 200;
function errReport_(b) {
  try {
    if (String(b.website == null ? '' : b.website).trim()) return { ok: true, id: '' }; // 허니팟
    var e = b.err && typeof b.err === 'object' ? b.err : {};
    var m = fbLine_(e.m, 160), f = String(e.f == null ? '' : e.f), l = Math.floor(Number(e.l)) || 0;
    if (!m || !/^\/[A-Za-z0-9._~\/%-]{1,160}$/.test(f) || /\.\./.test(f)) return { ok: false, error: 'shape', message: '오류 기록 모양이 맞지 않아요.' };
    var ver = /^[0-9A-Za-z._-]{1,24}$/.test(String(e.v)) ? String(e.v) : '', scr = /^\d{1,5}x\d{1,5}$/.test(String(e.s)) ? String(e.s) : '', kind = /^(phone|tablet|pc|unknown)$/.test(String(e.k)) ? String(e.k) : 'unknown';
    var school = HUB_SCHOOL_RE.test(String(b.school == null ? '' : b.school)) ? String(b.school) : HUB_DEFAULT;
    var dh = msgHash_('err:' + (REQ_DEV_ || devKey_(b.dev))).slice(0, 10), day = msgBucket_('yyyyMMdd'), cache = CacheService.getScriptCache();
    var dk = 'er:dup:' + dh + ':' + day + ':' + msgHash_(f + ':' + l + '|' + m).slice(0, 12);
    if (cache.get(dk)) return { ok: true, id: '', dup: true };
    if (msgOver_('er:ad:' + day, ERR_ALL_DAY, 90000) || msgOver_('er:dd:' + dh + ':' + day, ERR_DEV_DAY, 90000)) return { ok: true, id: '', capped: true };
    var lock = LockService.getScriptLock(); lock.waitLock(15000);
    try { msgSheet_(ERR_SHEET, ERR_HEADERS, [2, 3, 4, 5, 6, 7, 8]).appendRow([msgNow_(), school, ver, f + ':' + l, m, scr, kind, dh]); }
    finally { lock.releaseLock(); }
    try { cache.put(dk, '1', 21600); } catch (x) {}
    return { ok: true, id: 'E' + day };
  } catch (err) {
    return { ok: false, error: err.code || 'server', message: String(err.message || err) };
  }
}

/* ───────────── 학교별 방문 횟수(2026-12-29 추가) ─────────────
 * 정문이 아닌 학교의 상황판(weather/js/school-visits.js)이 「그날 합계」를 보내면 학교마다 따로 된 탭 「방문_<학교>」에 적어요.
 *   한 줄 = 하루 × 기기 한 대. 같은 날·같은 기기는 덮어써서 두 번 더해지지 않아요. 학교끼리 탭이 달라 섞이지 않아요.
 * 받는 것(숫자뿐): 연 횟수(시간대별) · 켜 둔 분 · 정해진 기능 이름별 연 횟수 · 학습 활동 수 · 반(특수학교만, 「초6-1」 모양).
 *   특수학급은 학교 단위로만 세요: 반·교실 이름은 와도 버려요. 학생 이름·별칭·글은 받지 않아요.
 * 목록에 있는 학교만 받아요(「학교설정」 탭에 줄이 있거나 VIS_FIXED). 정문(jeongmun)은 받지 않아요: 정문 숫자는 예전 탭(방문합계·반통계)을 읽기만 해요.
 *   msgVisitPush {school, dev, days:[{d:'20261229', c?, h:[24], m, f:{}, a}]}   누구나 → {ok, okDays:['20261229']}
 *   hubVisits {atk, days:1|7|30, date?:'2026-12-24'}   관리자 열쇠 → {ok, today, from, schools:[{id, since, last, tot, daily, h, hm, wd, cls, feat}]}
 *   본문 보내기(POST)가 막힌 기기는 GET ?action=msgVisitPush&q={school,dev,days} 로도 보내요.
 * 막기: 한 기기 1시간 20번 · 전체 1분 120번 · 학교마다 하루 새 줄 120개 · 날짜는 최근 14일~오늘. */
var VIS_PRE = '방문_', VIS_FIXED = ['baebong'], VIS_KEEP = 14, VIS_SCAN = 6000;
var VIS_HEADERS = ['날짜', '기기', '반', '방문', '시간대방문(0~23시)', '켜둔분', '기능열기(JSON)', '활동', '마지막기록'];
var VIS_FEATS = ['detail', 'hours', 'outfit', 'dust', 'meal', 'timetable', 'calendar', 'daily', 'worksheet', 'stats', 'classplate', 'settings', 'credits', 'bar', 'other'];
function visInt_(v, max) { v = Math.round(Number(v)); return isFinite(v) && v > 0 ? Math.min(v, max) : 0; }
function visDay_(t) { return Utilities.formatDate(new Date(t), TZ, 'yyyy-MM-dd'); }
function visCls_(c) { var m = /^(초|중|고|전공)([1-6])-(\d{1,2})$/.exec(String(c == null ? '' : c).trim()); return m && (m[1] === '초' || +m[2] <= 3) && +m[3] >= 1 && +m[3] <= 15 ? m[0] : ''; }
/** 목록에 있는 학교인지(6시간 기억해서 시트를 자주 열지 않아요) */
function visKnown_(sc) {
  if (sc === HUB_DEFAULT) return false;
  if (VIS_FIXED.indexOf(sc) >= 0) return true;
  var cache = CacheService.getScriptCache(), k = 'vis:known:' + sc, hit = cache.get(k);
  if (hit) return hit === '1';
  var yes = hubRowsAll_().some(function (x) { return x.school === sc; });
  try { cache.put(k, yes ? '1' : '0', yes ? 21600 : 900); } catch (e) {}
  return yes;
}
function visClean_(o, today) {
  if (!hubObj_(o)) return null;
  var m = /^(20\d\d)(\d\d)(\d\d)$/.exec(String(o.d)), iso = m ? hubYmd_(m[1] + '-' + m[2] + '-' + m[3]) : '';
  if (!iso || iso > today || iso < visDay_(Date.now() - VIS_KEEP * 86400000)) return null;
  var h = [], v = 0, f = {}, hin = Array.isArray(o.h) ? o.h : [], fin = hubObj_(o.f) ? o.f : {};
  for (var i = 0; i < 24; i++) { var n = visInt_(hin[i], 60); h.push(n); v += n; }
  Object.keys(fin).slice(0, 40).forEach(function (k) { var key = VIS_FEATS.indexOf(k) >= 0 ? k : 'other', x = visInt_(fin[k], 2000); if (x) f[key] = Math.min(2000, (f[key] || 0) + x); });
  return { d: m[0], iso: iso, c: visCls_(o.c), v: v, h: h, m: visInt_(o.m, 1440), f: f, a: visInt_(o.a, 2000) };
}
function visPush_(b) {
  var sc = hubSchool_(b.school), dev = String(b.dev == null ? '' : b.dev);
  if (!/^[a-z0-9]{16,40}$/.test(dev)) throw userErr_('dev', '기기 표시 모양이 맞지 않아요.');
  if (!visKnown_(sc)) return { ok: true, skip: 'school', okDays: [] };
  if (msgOver_('vis:d:' + msgHash_(dev).slice(0, 12) + ':' + msgBucket_('yyyyMMddHH'), 20, 3700) || msgOver_('vis:m:' + msgBucket_('yyyyMMddHHmm'), 120, 90)) return { ok: true, limited: true, okDays: [] };
  var today = visDay_(Date.now()), days = (Array.isArray(b.days) ? b.days.slice(0, VIS_KEEP + 1) : []).map(function (o) { return visClean_(o, today); }).filter(Boolean);
  if (!days.length) return { ok: true, okDays: [] };
  var dh = msgHash_('vis:' + dev).slice(0, 12), okDays = [], lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var sh = msgSheet_(VIS_PRE + sc, VIS_HEADERS, [1, 2, 3, 5]), last = sh.getLastRow(), at = {}, news = {}, from = Math.max(2, last - VIS_SCAN + 1);
    if (last >= 2) sh.getRange(from, 1, last - from + 1, 2).getValues().forEach(function (r, i) { var d = astatDay_(r[0]); at[d + '|' + r[1]] = from + i; news[d] = (news[d] || 0) + 1; });
    days.forEach(function (o) {
      var k = o.iso + '|' + dh, row = [o.iso, dh, o.c, o.v, o.h.join(','), o.m, JSON.stringify(o.f), o.a, msgNow_()];
      if (at[k]) sh.getRange(at[k], 1, 1, row.length).setValues([row]);
      else if ((news[o.iso] || 0) < 120) { sh.appendRow(row); at[k] = sh.getLastRow(); news[o.iso] = (news[o.iso] || 0) + 1; }
      else return;
      okDays.push(o.d);
    });
  } finally { lock.releaseLock(); }
  return { ok: true, okDays: okDays };
}
function visEmpty_(id) { var z = function (n) { var a = []; while (a.length < n) a.push(0); return a; }; return { id: id, since: '', last: 0, tot: { v: 0, n: 0, min: 0, act: 0 }, daily: {}, h: z(24), hm: z(24), wd: z(7), cls: {}, feat: {} }; }
function visAdd_(o, d, dev, c, v, min, act, fjson) {
  o.tot.v += v; o.tot.min += min; o.tot.act += act; o.dev = o.dev || {}; o.dev[dev] = 1;
  var y = o.daily[d] || (o.daily[d] = { d: d, v: 0, n: 0 }); y.v += v; y.n++;
  o.wd[new Date(d + 'T12:00:00Z').getUTCDay()] += v;
  if (c) { var k = o.cls[c] || (o.cls[c] = { c: c, v: 0, min: 0, act: 0, dev: {} }); k.v += v; k.min += min; k.act += act; k.dev[dev] = 1; }
  var f = galJson_(String(fjson || '{}'), {}); if (hubObj_(f)) Object.keys(f).forEach(function (x) { o.feat[x] = (o.feat[x] || 0) + (Number(f[x]) || 0); });
}
function visDone_(o) {
  o.tot.n = Object.keys(o.dev || {}).length; delete o.dev;
  o.daily = Object.keys(o.daily).sort().map(function (k) { return o.daily[k]; });
  o.cls = Object.keys(o.cls).map(function (k) { var c = o.cls[k]; return { c: c.c, v: c.v, min: c.min, act: c.act, n: Object.keys(c.dev).length }; }).sort(function (x, y) { return y.v - x.v; }).slice(0, 80);
  return o;
}
function visHours_(cell, into) { String(cell == null ? '' : cell).split(',').forEach(function (x, i) { if (i < 24) into[i] += Number(x) || 0; }); }
function visSchool_(ss, name, id, from, to, day) {
  var sh = ss.getSheetByName(name), o = visEmpty_(id), last = sh ? sh.getLastRow() : 0;
  if (last >= 2) {
    o.since = astatDay_(sh.getRange(2, 1).getValue());
    dayRows_(sh, VIS_SCAN, VIS_HEADERS.length, day).forEach(function (r) {
      var d = astatDay_(r[0]); o.last = Math.max(o.last, msgMs_(r[8]) || 0);
      if (d < from || d > to) return;
      visAdd_(o, d, String(r[1]), String(r[2] || ''), Number(r[3]) || 0, Number(r[5]) || 0, Number(r[7]) || 0, r[6]); visHours_(r[4], o.h);
    });
  }
  return visDone_(o);
}
/** 정문: 예전 탭을 읽기만 해요. 날마다 숫자는 「방문합계」(30분 안에 다시 연 것은 안 셈), 반별·시간대는 「반통계」(연 횟수·켜 둔 분) */
function visJeongmun_(ss, from, to, day) {
  var o = visEmpty_(HUB_DEFAULT), cs = ss.getSheetByName(ASTAT_SHEET), vs = ss.getSheetByName(VISIT_SUM), last = cs ? cs.getLastRow() : 0;
  if (last >= 2) {
    dayRows_(cs, ASTAT_SCAN, 10, day).forEach(function (r) {
      var d = astatDay_(r[0]), c = String(r[1]).trim(); if (d < from || d > to || c === '초6-15') return; // 초6-15 = 외부인 둘러보기
      visAdd_(o, d, String(r[2]), c, Number(r[9]) || 0, Number(r[3]) || 0, Number(r[6]) || 0, r[5]); visHours_(r[4], o.hm);
    });
  }
  visDone_(o); o.old = true;
  if (vs && vs.getLastRow() >= 5) { // 날마다·요일·합계는 방문자 수로 바꿔요(상황판 왼쪽 아래 숫자와 같게)
    var l2 = vs.getLastRow(), f0 = day ? 5 : Math.max(5, l2 - 59), n = {}; o.daily.forEach(function (x) { n[x.d] = x.n; });
    o.daily = []; o.tot.v = 0; o.wd = [0, 0, 0, 0, 0, 0, 0];
    vs.getRange(f0, 1, l2 - f0 + 1, 2).getValues().forEach(function (r) { var d = astatDay_(r[0]), v = Number(r[1]) || 0; if (!hubYmd_(d) || d < from || d > to) return; o.daily.push({ d: d, v: v, n: n[d] || 0 }); o.tot.v += v; o.wd[new Date(d + 'T12:00:00Z').getUTCDay()] += v; });
    o.since = astatDay_(vs.getRange(5, 1).getValue());
  }
  return o;
}
function hubVisits_(b) {
  var h = msgAdmin_(b.atk); msgRenew_(h);
  var days = parseInt(b.days, 10); days = days >= 30 ? 30 : days >= 7 ? 7 : 1;
  var now = Date.now(), today = visDay_(now), from = visDay_(now - (days - 1) * 86400000), ss = SpreadsheetApp.getActiveSpreadsheet(), ids = VIS_FIXED.slice();
  var day = dayPick_(b.date, today), to = day || today; if (day) { days = 1; from = day; }
  hubRowsAll_().forEach(function (x) { if (x.school !== HUB_DEFAULT && ids.indexOf(x.school) < 0 && ids.length < 60) ids.push(x.school); });
  var out = { ok: true, v: 1, days: days, today: today, from: from, now: now, schools: [visJeongmun_(ss, from, to, day)].concat(ids.map(function (id) { return visSchool_(ss, VIS_PRE + id, id, from, to, day); })) };
  if (day) out.date = day;
  return out;
}
