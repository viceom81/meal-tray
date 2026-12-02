/**
 * 정문학교 상황판 — 방문자 수 전용 웹 앱 (Google Apps Script, 별도 프로젝트)
 * ------------------------------------------------------------------------
 * 왜 따로 있나요?  이 주소(…/exec)는 공개 저장소(config.js)에 적어 두는 주소예요.
 *   그래서 소식·시간표·행사·비밀번호를 다루는 기존 웹 앱(Code.gs)과 완전히 나눴어요.
 *   이 웹 앱은 '숫자 읽기'와 '방문 1 늘리기' 두 가지만 해요. 다른 탭은 읽지도 쓰지도 않아요.
 *
 * 주소로 하는 일(비밀번호 없음·공개)
 *   GET  ?action=visitGet                 → { ok, v:1, today, total }
 *   GET  ?action=visitHit&dev=기기번호     → { ok, v:1, today, total }   입장 1회 = +1
 *   &callback=함수이름                      JSONP(선택)
 * 세는 규칙: 상황판을 새로 연 것(입장) 1번 = +1. 같은 탭에서 새로고침·자동 새 판 반영, 같은 기기의 30분 안 재방문은
 *   상황판(브라우저) 쪽에서 세지 않고 보내지 않아요. 서버는 안전장치만 둬요(한 기기 1시간 6번, 전체 1분 150번, 하루 5000번).
 * 시트: 선생님 구글 시트 「정문소식_학사안내_관리」의 탭 「방문」(날짜·기기·기록시각 한 줄씩) + 「방문합계」(전체·오늘 숫자)
 *   — 탭이 없으면 저절로 만들고, 이미 있는 숫자 위에 이어서 더해요(이전 기기×날 집계와 이어져요).
 * 기기번호는 기기가 만든 무작위 글자예요. 이름·IP·쿠키는 받지도 남기지도 않아요.
 *
 * 설치(처음 한 번): script.google.com → 새 프로젝트 → 이 코드를 붙여 넣고 아래 SHEET_ID 를 시트 주소의 긴 글자로 바꾸세요
 *   → 배포 → 새 배포 → 웹 앱(실행: 나, 액세스: 모든 사용자) → 나온 …/exec 주소를 config.js 의 visitApiUrl 에 적어요.
 */

var SHEET_ID = '여기에_시트_ID';   // 저장소 사본에는 비워 둬요. 실제 배포본에만 시트 ID 를 적어요.
var TZ = 'Asia/Seoul';
var VISIT_SHEET = '방문', VISIT_SUM = '방문합계';
var VISIT_HEADERS = ['날짜', '기기', '기록시각'];
var VISIT_DAY_CAP = 5000;     // 하루에 새로 쓰는 줄 상한(넘으면 더 세지 않고 숫자만 알려 줘요)
var VISIT_MIN_CAP = 150;      // 1분에 새로 쓰는 줄 상한(전체)
var VISIT_DEV_HOUR_CAP = 6;   // 한 기기가 1시간에 셀 수 있는 횟수

function doGet(e) {
  var p = (e && e.parameter) || {};
  var cb = p.callback;
  try {
    if (p.action === 'visitHit') return out_(visitHit_(p), cb);
    if (p.action === 'visitGet') return out_(visitGet_(), cb);
    return out_({ ok: false, error: 'action', message: 'visitGet 또는 visitHit 만 쓸 수 있어요.' }, cb);
  } catch (err) {
    return out_({ ok: false, error: String(err && err.code || 'error'), message: String(err && err.message || err) }, cb);
  }
}

function out_(obj, callback) {
  var json = JSON.stringify(obj);
  if (callback && /^[A-Za-z_$][\w$.]{0,60}$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + json + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}
function userErr_(code, msg) { var e = new Error(msg); e.code = code; return e; }

function ss_() { return SpreadsheetApp.openById(SHEET_ID); }
function visitDay_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v == null ? '' : v).trim(); }
function visitToday_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function visitSheet_(name, headers) {
  var ss = ss_(), sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    try { sh.getRange('A:B').setNumberFormat('@'); } catch (e) {}
    try { sh.setFrozenRows(1); } catch (e) {}
  }
  return sh;
}
/** 방문합계 탭: 2행 = 전체(B열), 5행부터 날짜 | 그날 입장 수 */
function visitSumRead_() {
  var sh = visitSheet_(VISIT_SUM, ['날짜', '입장 수']);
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
  var cache = CacheService.getScriptCache(), now = new Date(), today = visitToday_();
  var hKey = 'visit:rate:' + dev + ':' + Utilities.formatDate(now, TZ, 'yyyyMMddHH');
  var hn = Number(cache.get(hKey)) || 0;
  if (hn >= VISIT_DEV_HOUR_CAP) return visitGet_();
  try { cache.put(hKey, String(hn + 1), 3700); } catch (e) {}
  var mKey = 'visit:min:' + Utilities.formatDate(now, TZ, 'yyyyMMddHHmm'), mn = Number(cache.get(mKey)) || 0;
  if (mn >= VISIT_MIN_CAP) return visitGet_();
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sh = visitSheet_(VISIT_SHEET, VISIT_HEADERS), sum = visitSumRead_();
    var dKey = 'visit:day:' + today, dn = Number(cache.get(dKey)) || 0;
    if (dn >= VISIT_DAY_CAP) return visitNumbers_(sum);
    sh.appendRow([today, dev, Utilities.formatDate(now, TZ, 'HH:mm:ss')]);
    try { cache.put(mKey, String(mn + 1), 90); cache.put(dKey, String(dn + 1), 21600); } catch (e) {}
    // 합계: 전체 +1, 오늘 줄 +1(없으면 새로)
    sum.getRange(2, 2).setValue((Number(sum.getRange(2, 2).getValue()) || 0) + 1);
    var sl = sum.getLastRow();
    if (sl >= 5 && visitDay_(sum.getRange(sl, 1).getValue()) === today) sum.getRange(sl, 2).setValue((Number(sum.getRange(sl, 2).getValue()) || 0) + 1);
    else sum.getRange(Math.max(5, sl + 1), 1, 1, 2).setValues([[today, 1]]);
    SpreadsheetApp.flush();
    try { cache.remove('visit:get:' + today); } catch (e) {}
    return visitNumbers_(sum);
  } finally { lock.releaseLock(); }
}

/** 편집기에서 ▶ 실행해 보는 시험용(시트 권한 승인도 이때 한 번 받아요). 숫자는 늘리지 않아요. */
function testVisitGet() { Logger.log(JSON.stringify(visitGet_())); }
