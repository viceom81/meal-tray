/**
 * 정문학교 상황판 — 반별 사용 통계 (Google Apps Script) · Stats.gs
 * ------------------------------------------------------------------------
 * 소식·시간표 웹 앱(Code.gs)과 완전히 따로 쓰는 파일이에요. Code.gs 는 한 줄도 고치지 않아요.
 * 이 파일(+ StatsEntry.gs)을 '새 Apps Script 프로젝트'에 붙이는 것을 권해요(DEPLOY.md 「반별 사용 통계」).
 *   (Code.gs 가 든 프로젝트에 같이 넣고 싶다면 StatsEntry.gs 는 넣지 말고, Code.gs 의 doGet/doPost 에서
 *    statDoGet_(p) / statDoPost_(body) 를 불러 주세요. 인증은 이 파일 안에서 끝나요.)
 *
 * 주소로 하는 일
 *   POST {action:'classStatPush', dev, cls, app, days:[{d,cls?,min,h,f,act,step,dl,v}]}   — 공개(비밀번호 없음)
 *        교실 상황판이 5~10분마다 '그날 합계'를 보내요. 같은 (날짜·반·기기)는 덮어써요(두 번 더해지지 않아요).
 *        받는 것은 숫자뿐이에요: 반 이름 모양 · 사용 분(시간대별) · 정해진 기능 이름별 열기 횟수 · 학습 활동 수.
 *        학생 이름·행사 내용·메시지·글자는 받지도 않고, 모양이 맞지 않으면 버려요.
 *   POST {action:'classStatGet', pin, from?, to?}                                          — 관리자 비밀번호 필요
 *        반×날짜로 합친 숫자를 돌려줘요. 비밀번호는 주소(URL)가 아니라 본문으로 보내서 기록에 남지 않아요.
 *        va·vw = 그날 앱 창으로 연 기기 수·브라우저(크롬·엣지·삼성 인터넷 탭)로 연 기기 수 — 교실 쪽이 app 끝에 -app/-web/-both 를 붙여 보내요.
 *   GET  ?action=statPing                                                                  — 공개, 배포 확인용(숫자 없음)
 *
 * 시트(저절로 만들어요): 탭 「반통계」 — 날짜 | 반 | 기기 | 사용분 | 시간대분(0~23시) | 기능열기(JSON) | 활동완료 | 활동단계 | 내려받기 | 방문 | 마지막기록 | 앱판
 *   한 줄 = 하루 × 반 × 기기 한 대.
 *
 * 안전장치(공개 쓰기): 한 기기 1시간 24번 · 전체 1분 120번 · 하루 새 줄 800개 · 본문 20KB · 날짜는 최근 31일~내일만 ·
 *   기능 이름은 정해진 목록만(그 밖은 'other') · 숫자 상한. 읽기는 관리자 비밀번호 8번 틀리면 15분 잠금(소식 웹 앱과 별개).
 *
 * 관리자 인증 연결 지점: statAuth_(body). 지금은 스크립트 속성 ADMIN_PIN 과 같은지 확인해요.
 *   건의함 팀이 관리자 토큰 방식을 만들면, 같은 프로젝트에 adminTokenOk_(token) 함수가 있을 때 body.token 도 받아요(없으면 PIN만).
 */

var STAT_SHEET_ID = '여기에_시트_ID';   // 저장소 사본에는 비워 둬요. 실제 배포본에만 시트 ID 를 적어요(시트 주소의 /d/ 와 /edit 사이 긴 글자).
var STAT_TZ = 'Asia/Seoul';
var STAT_SHEET = '반통계';
var STAT_HEADERS = ['날짜', '반', '기기', '사용분', '시간대분(0~23시)', '기능열기(JSON)', '활동완료', '활동단계', '내려받기', '방문', '마지막기록', '앱판'];
var STAT_FEATS = ['detail', 'hours', 'outfit', 'dust', 'meal', 'timetable', 'calendar', 'daily', 'worksheet', 'stats', 'classplate', 'settings', 'credits', 'bar', 'other'];
var STAT_DEV_HOUR_CAP = 24, STAT_MIN_CAP = 120, STAT_DAY_ROW_CAP = 800, STAT_BODY_MAX = 20000;
var STAT_FAIL_LIMIT = 8, STAT_FAIL_WINDOW_SEC = 900;
var STAT_MAX_DAYS_PER_PUSH = 14, STAT_KEEP_PAST_DAYS = 31, STAT_GET_MAX_DAYS = 200;

/* ───────────── 들어오는 요청 ───────────── */

function statDoGet_(p) {
  p = p || {};
  if (p.action === 'statPing') return { ok: true, v: 1, kind: 'classStats', today: statToday_() };
  return null; // 이 파일이 맡는 요청이 아님
}

function statDoPost_(body) {
  if (!body || typeof body !== 'object') return null;
  if (body.action === 'classStatPush') return statPush_(body);
  if (body.action === 'classStatGet') return statGet_(body);
  return null;
}

function statErr_(code, msg) { var e = new Error(msg); e.code = code; return e; }
function statFail_(err) { return { ok: false, error: String(err && err.code || 'server'), message: String(err && err.message || err) }; }

/* ───────────── 날짜 · 시트 ───────────── */

function statToday_() { return Utilities.formatDate(new Date(), STAT_TZ, 'yyyy-MM-dd'); }
function statDayStr_(v) { return v instanceof Date ? Utilities.formatDate(v, STAT_TZ, 'yyyy-MM-dd') : String(v == null ? '' : v).trim(); }
function statYmdToIso_(s) { s = String(s || ''); return /^\d{8}$/.test(s) ? s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8) : ''; }
function statIsoToYmd_(s) { return String(s).replace(/-/g, ''); }
function statAddDays_(iso, n) {
  var p = iso.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
  return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
}
function statSheet_() {
  var ss = SpreadsheetApp.openById(STAT_SHEET_ID), sh = ss.getSheetByName(STAT_SHEET);
  if (!sh) {
    sh = ss.insertSheet(STAT_SHEET);
    sh.getRange(1, 1, 1, STAT_HEADERS.length).setValues([STAT_HEADERS]).setFontWeight('bold');
    try { sh.getRange('A:C').setNumberFormat('@'); sh.getRange('K:L').setNumberFormat('@'); } catch (e) {}
    try { sh.setFrozenRows(1); } catch (e) {}
  }
  return sh;
}

/* ───────────── 검증(숫자·정해진 이름만) ───────────── */

function statInt_(v, max) { v = Math.round(Number(v)); if (!isFinite(v) || v < 0) return 0; return Math.min(v, max); }
/** 반 이름: 초6-1 · 중2-3 · 고1-2 · 전공1-1 모양만. 반을 안 정한 기기는 '반미설정'. */
function statClsOk_(c) {
  c = String(c == null ? '' : c).trim();
  if (c === '반미설정') return c;
  var m = /^(초|중|고|전공)([1-6])-(\d{1,2})$/.exec(c);
  if (!m) return '';
  if (m[1] !== '초' && +m[2] > 3) return '';
  if (+m[3] < 1 || +m[3] > 15) return '';
  return c;
}
function statDevOk_(d) { d = String(d == null ? '' : d).trim().toLowerCase(); return /^[a-z0-9]{8,24}$/.test(d) ? d : ''; }
/** 하루 한 칸을 정리해요. 모양이 맞지 않으면 null. */
function statCleanDay_(o, defCls, today) {
  if (!o || typeof o !== 'object') return null;
  var iso = statYmdToIso_(o.d);
  if (!iso || iso > statAddDays_(today, 1) || iso < statAddDays_(today, -STAT_KEEP_PAST_DAYS)) return null;
  var cls = statClsOk_(o.cls != null && o.cls !== '' ? o.cls : defCls);
  if (!cls) return null;
  var h = [], hs = 0, i;
  var hin = Object.prototype.toString.call(o.h) === '[object Array]' ? o.h : [];
  for (i = 0; i < 24; i++) { var x = statInt_(hin[i], 60); h.push(x); hs += x; }
  var f = {}, fin = (o.f && typeof o.f === 'object') ? o.f : {}, fk = Object.keys(fin).slice(0, 40);
  fk.forEach(function (k) {
    var key = STAT_FEATS.indexOf(k) >= 0 ? k : 'other', n = statInt_(fin[k], 5000);
    if (n > 0) f[key] = Math.min(5000, (f[key] || 0) + n);
  });
  var min = statInt_(o.min, 1440);
  if (!min && hs) min = Math.min(1440, hs);
  return { iso: iso, cls: cls, min: min, h: h, f: f, act: statInt_(o.act, 5000), step: statInt_(o.step, 5000), dl: statInt_(o.dl, 5000), v: statInt_(o.v, 5000) };
}

/* ───────────── 보내기(공개 쓰기) ───────────── */

function statPush_(body) {
  var dev = statDevOk_(body.dev);
  if (!dev) throw statErr_('dev', '기기 번호 모양이 맞지 않아요.');
  var days = Object.prototype.toString.call(body.days) === '[object Array]' ? body.days.slice(0, STAT_MAX_DAYS_PER_PUSH) : [];
  if (!days.length) return { ok: true, v: 1, saved: 0, skipped: 0, okDays: [] };
  var cache = CacheService.getScriptCache(), now = new Date(), today = statToday_();
  var hKey = 'stat:rate:' + dev + ':' + Utilities.formatDate(now, STAT_TZ, 'yyyyMMddHH'), hn = Number(cache.get(hKey)) || 0;
  if (hn >= STAT_DEV_HOUR_CAP) return { ok: true, v: 1, limited: true, saved: 0, skipped: days.length, okDays: [] };
  var mKey = 'stat:min:' + Utilities.formatDate(now, STAT_TZ, 'yyyyMMddHHmm'), mn = Number(cache.get(mKey)) || 0;
  if (mn >= STAT_MIN_CAP) return { ok: true, v: 1, limited: true, saved: 0, skipped: days.length, okDays: [] };
  try { cache.put(hKey, String(hn + 1), 3700); cache.put(mKey, String(mn + 1), 90); } catch (e) {}
  var defCls = body.cls, app = String(body.app == null ? '' : body.app).replace(/[^0-9A-Za-z\-]/g, '').slice(0, 20);
  var clean = [], skipped = 0;
  days.forEach(function (o) { var c = statCleanDay_(o, defCls, today); if (c) clean.push(c); else skipped++; });
  if (!clean.length) return { ok: true, v: 1, saved: 0, skipped: skipped, okDays: [] };

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sh = statSheet_(), last = sh.getLastRow(), index = {}, r;
    if (last >= 2) {
      var keys = sh.getRange(2, 1, last - 1, 3).getValues();
      for (r = 0; r < keys.length; r++) index[statDayStr_(keys[r][0]) + '|' + String(keys[r][1]).trim() + '|' + String(keys[r][2]).trim()] = r + 2;
    }
    var stamp = Utilities.formatDate(now, STAT_TZ, 'yyyy-MM-dd HH:mm'), saved = 0, okDays = [];
    var rkey = 'stat:rows:' + today, rows = Number(cache.get(rkey)) || 0;
    clean.forEach(function (c) {
      var k = c.iso + '|' + c.cls + '|' + dev, row = index[k];
      var vals = [c.iso, c.cls, dev, c.min, c.h.join(','), JSON.stringify(c.f), c.act, c.step, c.dl, c.v, stamp, app];
      if (row) { sh.getRange(row, 1, 1, vals.length).setValues([vals]); saved++; okDays.push(statIsoToYmd_(c.iso)); return; }
      if (rows >= STAT_DAY_ROW_CAP) { skipped++; return; }
      sh.appendRow(vals); index[k] = sh.getLastRow(); rows++; saved++; okDays.push(statIsoToYmd_(c.iso));
    });
    try { cache.put(rkey, String(rows), 21600); } catch (e) {}
    SpreadsheetApp.flush();
    return { ok: true, v: 1, saved: saved, skipped: skipped, okDays: okDays };
  } finally { lock.releaseLock(); }
}

/* ───────────── 관리자 인증 ───────────── */

function statSafeEq_(a, b) {
  a = String(a); b = String(b);
  var diff = a.length ^ b.length;
  for (var i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i % (a.length || 1)) || 0) ^ (b.charCodeAt(i % (b.length || 1)) || 0);
  return diff === 0;
}
/** 관리자인지 확인. 아니면 오류를 던져요(잠금·비밀번호 없음·틀림). */
function statAuth_(body) {
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('statpinfail')) || 0;
  if (fails >= STAT_FAIL_LIMIT) throw statErr_('locked', '비밀번호를 여러 번 틀려서 15분 동안 잠겼어요. 잠시 뒤에 다시 해 주세요.');
  // (연결 지점) 다른 팀의 관리자 토큰 확인 함수가 있으면 그것도 받아요.
  if (body.token && typeof adminTokenOk_ === 'function') {
    var ok = false; try { ok = !!adminTokenOk_(String(body.token)); } catch (e) { ok = false; }
    if (ok) return 'token';
  }
  var want = PropertiesService.getScriptProperties().getProperty('ADMIN_PIN');
  if (!want) throw statErr_('nopin', '아직 관리자 비밀번호가 설정되지 않았어요. 프로젝트 설정 → 스크립트 속성에 ADMIN_PIN 을 넣어 주세요(DEPLOY.md).');
  var given = String(body.pin == null ? '' : body.pin).trim();
  if (given && statSafeEq_(given, want)) return 'pin';
  try { cache.put('statpinfail', String(fails + 1), STAT_FAIL_WINDOW_SEC); } catch (e) {}
  throw statErr_('pin', '관리자 비밀번호가 맞지 않아요.');
}

/* ───────────── 읽기(관리자) ───────────── */

function statGet_(body) {
  statAuth_(body);
  var today = statToday_();
  var to = statYmdToIso_(body.to) || today, from = statYmdToIso_(body.from) || statAddDays_(to, -139);
  if (from > to) { var t = from; from = to; to = t; }
  if (from < statAddDays_(to, -(STAT_GET_MAX_DAYS - 1))) from = statAddDays_(to, -(STAT_GET_MAX_DAYS - 1));
  var sh = statSheet_(), last = sh.getLastRow(), agg = {}, order = [];
  if (last >= 2) {
    var vals = sh.getRange(2, 1, last - 1, STAT_HEADERS.length).getValues();
    vals.forEach(function (r) {
      var iso = statDayStr_(r[0]); if (iso < from || iso > to) return;
      var cls = String(r[1]).trim(), k = iso + '|' + cls, a = agg[k];
      if (!a) { a = agg[k] = { d: statIsoToYmd_(iso), c: cls, m: 0, h: [], f: {}, a: 0, s: 0, dl: 0, v: 0, n: 0, t: '', va: 0, vw: 0 }; for (var i = 0; i < 24; i++) a.h.push(0); order.push(k); }
      a.m += Number(r[3]) || 0;
      String(r[4]).split(',').forEach(function (x, i) { if (i < 24) a.h[i] += Number(x) || 0; });
      var f = {}; try { f = JSON.parse(r[5] || '{}') || {}; } catch (e) { f = {}; }
      Object.keys(f).forEach(function (fk) { a.f[fk] = (a.f[fk] || 0) + (Number(f[fk]) || 0); });
      a.a += Number(r[6]) || 0; a.s += Number(r[7]) || 0; a.dl += Number(r[8]) || 0; a.v += Number(r[9]) || 0; a.n += 1;
      // 접속 방식(앱판 칸 끝 -app / -web / -both, 2026-12-07~): 그날 앱으로 연 기기 수 va · 브라우저로 연 기기 수 vw (둘 다면 양쪽에 1)
      var vm = /-(app|web|both)$/.exec(String(r[11] == null ? '' : r[11]));
      if (vm) { if (vm[1] !== 'web') a.va += 1; if (vm[1] !== 'app') a.vw += 1; }
      var ts = String(r[10] == null ? '' : (r[10] instanceof Date ? Utilities.formatDate(r[10], STAT_TZ, 'yyyy-MM-dd HH:mm') : r[10])).trim();
      if (ts > a.t) a.t = ts;
    });
  }
  var rows = order.map(function (k) { var a = agg[k]; while (a.h.length && !a.h[a.h.length - 1]) a.h.pop(); return a; });
  rows.sort(function (x, y) { return x.d < y.d ? -1 : x.d > y.d ? 1 : (x.c < y.c ? -1 : 1); });
  return { ok: true, v: 1, today: statIsoToYmd_(today), now: Utilities.formatDate(new Date(), STAT_TZ, 'yyyy-MM-dd HH:mm'), from: statIsoToYmd_(from), to: statIsoToYmd_(to), rows: rows };
}

/** 편집기에서 ▶ 실행해 보는 시험용(시트 권한 승인도 이때 한 번 받아요). 시트에 시험 줄을 하나 남기지 않아요. */
function testStatSheet() { var sh = statSheet_(); Logger.log('반통계 탭 줄 수: ' + sh.getLastRow()); }
