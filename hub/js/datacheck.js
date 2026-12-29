/*
 * datacheck.js — 「공공데이터 점검」 순수 함수(화면·서버 없이 node 에서 시험): window.JMHubDataCheck
 * ------------------------------------------------------------------------------------------------
 * 학교마다 상황판이 불러오는 공공데이터(급식·시간표·학사일정·학교 소식·날씨·미세먼지)와 급식 사진·서버가
 * 「그 학교 것」으로 제대로 연결됐는지 보는 표를 만들어요. 행 = 학교, 열 = 종류 8가지. 읽기만 해요(쓰기·요청 없음).
 *
 * 칸 상태: ok 정상 · warn 주의 · bad 이상 · unknown 확인 못 함 · off 쓰지 않음(학교 설정에서 그 기능을 꺼 둠, 세지 않아요)
 * 심각도: bad > warn > unknown > ok > off
 *
 * 점검 두 층(칸 상태 = 두 층 중 가장 나쁜 것)
 *  ① 설정 점검(항상 가능 · 오프라인): 학교 설정 파일(weather/schools/<id>.json)의 값만 읽어 검사해요.
 *  ② 실제 연결 점검(인터넷이 있는 수집 도구가 한 일): hub/data/datacheck.json 에 학교별·종류별 결과만 들어 있어요. 이 화면은 그 파일만 읽어요.
 *     · 파일이 아예 없으면 ② 는 건너뛰고 ① 만으로 칸 상태를 정해요(위에 「설정 점검만 반영」 안내가 떠요).
 *     · 파일은 있는데 그 학교·종류 결과가 없거나, 그 사이 설정이 바뀌었으면(sig 가 다름) 「확인 못 함」이에요.
 *     · 수집이 실패·차단·시간 초과면 「확인 못 함」(고장으로 단정하지 않아요).
 *     · 결과가 staleDays(10일)보다 오래됐으면 정상을 「주의」로 올려요(마지막 성공 내용).
 *
 * ── 종류별 점검 항목(어떤 값으로 무엇을 검사하나) ─────────────────────────────────────────────
 *  종류        설정 점검(오프라인)                                                    실제 연결 점검(수집 도구)
 *  급식        교육청 코드·학교 코드: 비어 있음 / 형식(영문1+숫자2 · 숫자7) /          나이스 학교기본정보·급식 응답의 학교 이름이 설정 이름과 같은가 ·
 *              다른 학교와 같은 값(정문과 같으면 복사 실수) · 정문 비상 기본값        그 코드의 학교가 있는가 · 최근 두 달 자료가 비어 있지 않은가
 *  시간표      위와 같은 코드 + 학교급(els·mis·his·sps)이 시간표 종류를 정할 수 있나   나이스 시간표 응답 이름 · 나이스 학교 종류가 설정 학교급과 같은가 · 비어 있지 않은가
 *  학사일정    코드 점검(위와 같음)                                                    나이스 학사일정 응답 이름 · 앞뒤 석 달 자료가 비어 있지 않은가
 *  학교 소식   코드 점검(위와 같음, 소식도 나이스 학사일정을 써요)                      학사일정과 같은 응답
 *  날씨        위도·경도: 비어 있음 / 우리나라 범위 / 다른 학교와 같은 좌표 /          날씨 서버가 같은 좌표를 되돌려 주는가 · 값이 비어 있지 않은가 ·
 *              기상청 격자(nx·ny)가 좌표와 맞는가 · 지역 이름이 주소와 맞는가           나이스 주소를 지도에서 찾은 곳과 좌표 거리 · 설정 주소와 나이스 주소가 같은가
 *  미세먼지    위와 같은 좌표 + 에어코리아 측정소 이름이 학교 구와 같은가              먼지 서버가 같은 좌표를 되돌려 주는가 · 값이 비어 있지 않은가
 *  급식 사진   사진 폴더(trayPhotos.base): 형식 · 다른 학교와 같은 폴더               (수집 도구가 저장소 파일을 읽어) 폴더가 있는가 · 이름 목록의 사진이 다 있는가
 *  서버        메시지함 서버 주소: 형식 · 비어 있음 · 다른 학교와 같은 서버(참고만) ·     (인터넷 점검 없음 — 서버를 건드리지 않아요)
 *              정문의 통계·방문자·원격·갤러리 서버를 빌려 씀
 *
 * 시험: node hub/test/datacheck.test.mjs
 */
(function (root, factory) {
  var api = factory(root.JMHubHealth || (typeof require === 'function' ? require('./health.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.JMHubDataCheck = api;
})(typeof self !== 'undefined' ? self : this, function (H) {
  'use strict';
  var ORD = { bad: 4, warn: 3, unknown: 2, ok: 1, off: 0 };
  var LABEL = { ok: '정상', warn: '주의', bad: '이상', unknown: '확인 못 함', off: '쓰지 않음' };
  /* 코드 안에 들어 있는 「정문 비상 기본값」 — 학교 설정 값이 비면 이 값으로 되돌아가요(시험이 정문 설정 파일과 같은지 지켜 봐요) */
  var JM = { atpt: 'B10', code: '7010457', lat: 37.4616, lon: 126.9164, station: '관악구' };
  var LEVEL_KIND = { els: '초등학교', mis: '중학교', his: '고등학교', sps: '특수학교' };
  var SERVER_RE = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;
  var BORROW = [['statsUrl', '반별 통계 서버'], ['visitorsUrl', '방문자 수 서버'], ['controlUrl', '원격 제어 서버'], ['galleryBackend', '갤러리 올리기 서버']];
  var NEIS_KINDS = ['meal', 'timetable', 'calendar', 'news'];

  var KINDS = [
    { id: 'meal', label: '급식', ico: '🍱', feat: 'meal', thing: '급식', live: true, fields: '교육청 코드·학교 코드',
      meaning: '나이스(교육청 자료)에서 이 학교의 오늘 급식 메뉴를 받아와요. 교육청 코드와 학교 코드가 학교마다 달라야 그 학교 급식이 나와요.',
      cfgCheck: '교육청·학교 코드: 비어 있음, 형식, 다른 학교와 같은 값, 정문 비상값으로 되돌아가는지',
      liveCheck: '나이스 응답의 학교 이름이 설정의 학교 이름과 같은지, 그 코드의 학교가 있는지, 최근 두 달 급식이 비어 있지 않은지',
      fallback: '급식 화면(index.html·tray/js/core.js)은 코드가 비면 정문 값(교육청 B10 · 학교 7010457)으로 급식을 받아요.' },
    { id: 'timetable', label: '시간표', ico: '🗓️', feat: 'timetable', thing: '시간표', live: true, fields: '교육청 코드·학교 코드·학교급',
      meaning: '나이스에서 반별 시간표와 반 목록을 받아와요. 학교 코드와 학교급(초등·중·고·특수)이 맞아야 그 학교 시간표가 나와요.',
      cfgCheck: '교육청·학교 코드(위와 같음), 학교급이 시간표 종류를 정할 수 있는지',
      liveCheck: '나이스 응답의 학교 이름, 나이스의 학교 종류가 설정의 학교급과 같은지, 자료가 비어 있지 않은지',
      fallback: '시간표(weather/js/timetable-core.js)는 학교 코드가 비면 정문 값과 정문 반 목록으로 되돌아가고, 학교급이 이상하면 특수학교 시간표를 불러요.' },
    { id: 'calendar', label: '학사일정', ico: '📅', feat: 'calendar', thing: '학사일정', live: true, fields: '교육청 코드·학교 코드',
      meaning: '나이스에서 학교 행사·휴업일(학사일정)을 받아 달력에 보여 줘요. 학교 코드가 맞아야 그 학교 달력이 나와요.',
      cfgCheck: '교육청·학교 코드(위와 같음)',
      liveCheck: '나이스 학사일정 응답의 학교 이름, 앞뒤 석 달 자료가 비어 있지 않은지',
      fallback: '달력(calendar/js/data.js)은 학교 코드가 비면 정문 값으로 학사일정을 받아요.' },
    { id: 'news', label: '학교 소식', ico: '📢', feat: null, thing: '소식', live: true, fields: '교육청 코드·학교 코드',
      meaning: '전광판의 「학교 소식」은 나이스 학사일정에서 앞으로 있을 행사를 짧은 문장으로 바꿔 보여 줘요. 학교 코드가 맞아야 그 학교 소식이 나와요.',
      cfgCheck: '교육청·학교 코드(위와 같음)',
      liveCheck: '학사일정과 같은 응답(학교 이름·자료 있음)',
      fallback: '상황판 설정(weather/js/config.js)의 소식 기본값이 정문 코드예요. 학교 설정에 코드가 없으면 그 정문 값이 그대로 남아요.' },
    { id: 'weather', label: '날씨', ico: '⛅', feat: 'weather', thing: '날씨', live: true, fields: '위도·경도',
      meaning: '학교의 위도·경도로 날씨 예보를 받아와요. 좌표가 학교 주소에서 멀면 다른 동네 날씨가 나와요.',
      cfgCheck: '위도·경도: 비어 있음, 우리나라 범위, 다른 학교와 같은 좌표, 기상청 격자가 좌표와 맞는지, 지역 이름이 주소와 맞는지',
      liveCheck: '날씨 서버가 같은 좌표를 되돌려 주는지, 값이 비어 있지 않은지, 나이스 주소를 지도에서 찾은 곳과의 거리, 설정 주소와 나이스 주소가 같은지',
      fallback: '날씨(weather/js/api/config.js)는 위도·경도가 없으면 정문 위치(37.4616, 126.9164)로 날씨를 받아요.' },
    { id: 'dust', label: '미세먼지', ico: '😷', feat: 'dust', thing: '미세먼지', live: true, fields: '위도·경도·에어코리아 측정소',
      meaning: '학교의 좌표로 미세먼지 값을 받아와요. 에어코리아 측정소 이름은 앞으로 실측값으로 바꿀 때 쓰는 값이에요.',
      cfgCheck: '위도·경도(날씨와 같음), 에어코리아 측정소 이름이 학교가 있는 구와 같은지',
      liveCheck: '먼지 서버가 같은 좌표를 되돌려 주는지, 값이 비어 있지 않은지',
      fallback: '미세먼지는 날씨와 같은 위치 기본값(정문)을 쓰고, 에어코리아 측정소 기본값은 정문의 「관악구」예요.' },
    { id: 'photo', label: '급식 사진', ico: '📷', feat: 'tray', thing: '급식 사진', live: true, fields: '급식 사진 폴더(trayPhotos)',
      meaning: '급식판 그림에 쓰는 음식 사진 폴더예요. 학교 전용 폴더가 없으면 정문의 음식 사진을 같이 써요.',
      cfgCheck: '사진 폴더 이름의 형식, 다른 학교와 같은 폴더인지',
      liveCheck: '수집 도구가 저장소 파일을 읽어 폴더가 있는지, 이름 목록의 사진 파일이 다 있는지',
      fallback: '급식판(tray/js/core.js)은 학교 사진 폴더 설정이 없으면 정문의 음식 사진(photos_food/)을 써요.' },
    { id: 'server', label: '서버', ico: '🖥️', feat: null, thing: '서버', live: false, fields: '서버 주소',
      meaning: '메시지함·통계 같은 글을 모으는 서버예요. 학교마다 따로 쓰면 좋고, 같이 쓰면 글은 학교 값으로 나뉘지만 서버가 멈출 때 같이 멈춰요.',
      cfgCheck: '메시지함 서버 주소의 모양·비어 있음, 다른 학교와 같은 서버(참고), 정문의 통계·방문자·원격·갤러리 서버를 빌려 쓰는지',
      liveCheck: '인터넷으로는 점검하지 않아요(서버를 건드리지 않으려고)',
      fallback: '' }
  ];
  var KIND = {}; KINDS.forEach(function (k) { KIND[k.id] = k; });

  function str(v) { return v == null ? '' : String(v).trim(); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function worst(list) { var w = null; (list || []).forEach(function (s) { if (!s) return; if (w == null || ORD[s] > ORD[w]) w = s; }); return w; }
  function nameOf(e) { return (e.p && (e.p.short || e.p.name)) || e.short || e.name || e.id; }
  function featOn(p, feat) { if (!feat) return true; var f = p && p.features; return !(f && typeof f === 'object' && f[feat] === false); }
  /* 받침에 따라 이/가 · 과/와 (한글이 아닌 글자로 끝나면 둘 다 적어요) */
  function hasBatchim(w) { var c = String(w).charCodeAt(String(w).length - 1); return c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 !== 0 : null; }
  function iga(w) { var b = hasBatchim(w); return b == null ? '이(가)' : b ? '이' : '가'; }
  function wagwa(w) { var b = hasBatchim(w); return b == null ? '와(과)' : b ? '과' : '와'; }
  function mask(u) { return H && H.tail ? H.tail(u) : ''; }

  /* 칸 점검에 쓴 설정 값의 「서명」(sig): 수집 도구가 결과에 같이 적어 두고, 화면이 지금 설정과 견줘 그 뒤에 설정이 바뀌었는지 알아요 */
  function sigOf(kind, p) {
    p = p || {};
    if (NEIS_KINDS.indexOf(kind) >= 0) return [str(p.atpt), str(p.code)].concat(kind === 'timetable' ? [str(p.level)] : []).join('|');
    if (kind === 'weather') return [p.lat, p.lon, str(p.address)].join('|');
    if (kind === 'dust') return [p.lat, p.lon].join('|');
    if (kind === 'photo') { var t = p.trayPhotos || {}; return [str(t.base), str(t.ext), str(t.names)].join('|'); }
    return '';
  }

  /* 기상청 격자(LCC 공식식, weather/js/weather-data.js 와 같은 식) */
  function latLonToGrid(lat, lon) {
    var RE = 6371.00877, GRID = 5.0, SLAT1 = 30.0, SLAT2 = 60.0, OLON = 126.0, OLAT = 38.0, XO = 43, YO = 136;
    var D = Math.PI / 180, re = RE / GRID, s1 = SLAT1 * D, s2 = SLAT2 * D, olon = OLON * D, olat = OLAT * D;
    var sn = Math.log(Math.cos(s1) / Math.cos(s2)) / Math.log(Math.tan(Math.PI / 4 + s2 / 2) / Math.tan(Math.PI / 4 + s1 / 2));
    var sf = Math.pow(Math.tan(Math.PI / 4 + s1 / 2), sn) * Math.cos(s1) / sn;
    var ro = re * sf / Math.pow(Math.tan(Math.PI / 4 + olat / 2), sn);
    var ra = re * sf / Math.pow(Math.tan(Math.PI / 4 + lat * D / 2), sn);
    var th = lon * D - olon;
    if (th > Math.PI) th -= 2 * Math.PI; if (th < -Math.PI) th += 2 * Math.PI;
    th *= sn;
    return { nx: Math.floor(ra * Math.sin(th) + XO + 0.5), ny: Math.floor(ro - ra * Math.cos(th) + YO + 0.5) };
  }
  function km(a, b, c, d) { var R = 6371, r = Math.PI / 180, dl = (c - a) * r, dn = (d - b) * r, x = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a * r) * Math.cos(c * r) * Math.sin(dn / 2) * Math.sin(dn / 2); return 2 * R * Math.asin(Math.sqrt(x)); }

  /* ───── ① 설정 점검 ───── */
  function iss(sev, code, short, text, todo, facts) { return { layer: 'cfg', sev: sev, code: code, short: short, text: text, todo: todo || '', facts: facts || {} }; }
  function fixWhere(kind, e, extra) {
    var k = KIND[kind];
    if (e.link) return '왼쪽 메뉴 「학교」에서 ' + nameOf(e) + ' 「관리」를 눌러 고쳐 주세요. 어려우면 Claude 에게 맡겨 주세요.';
    return 'Claude 에게 「' + nameOf(e) + ' ' + k.label + ' 설정 고치기」를 맡겨 주세요. 고칠 곳은 학교 설정 파일(weather/schools/' + e.id + '.json)의 ' + k.fields + ' 칸이에요.' + (extra || '');
  }
  function otherNames(ids, entriesById) { return ids.map(function (i) { return entriesById[i] ? nameOf(entriesById[i]) : i; }).join('·'); }

  function cfgIndexes(entries) {
    var ix = { code: {}, coord: [], photo: {}, msg: {} };
    entries.forEach(function (e) {
      var p = e.p; if (!p) return;
      var a = str(p.atpt), c = str(p.code); if (a && c) (ix.code[a + '/' + c] = ix.code[a + '/' + c] || []).push(e.id);
      if (!e.link && isNum(p.lat) && isNum(p.lon)) ix.coord.push({ id: e.id, lat: p.lat, lon: p.lon });
      var b = str(p.trayPhotos && p.trayPhotos.base); if (b) (ix.photo[b] = ix.photo[b] || []).push(e.id);
      var u = str(p.servers && p.servers.msgApiUrl); if (u) (ix.msg[u] = ix.msg[u] || []).push(e.id);
    });
    return ix;
  }

  function neisIssues(kind, e, ctx) {
    var p = e.p, k = KIND[kind], out = [], isDef = e.id === ctx.def, atpt = str(p.atpt), code = str(p.code), miss = [];
    if (!atpt) miss.push('교육청 코드'); if (!code) miss.push('학교 코드');
    if (miss.length) {
      out.push(isDef
        ? iss('warn', 'empty', '비어 있음', miss.join('·') + '가 비어 있어요. 지금은 코드 안 비상값이 정문 값이라 맞게 나오지만, 비워 두면 안 돼요.', fixWhere(kind, e), { missing: miss })
        : iss('bad', 'empty', '비어 있음', miss.join('·') + '가 비어 있어요 — 비어 있으면 코드 안 비상값(정문: 교육청 ' + JM.atpt + ' · 학교 ' + JM.code + ')으로 되돌아가서 정문 ' + k.thing + iga(k.thing) + ' 나와요.', fixWhere(kind, e), { missing: miss }));
    }
    if (atpt && !/^[A-Z]\d{2}$/.test(atpt)) out.push(iss('bad', 'format-atpt', '형식 이상', '교육청 코드(' + atpt + ')가 보통 모양(영문 1자 + 숫자 2자, 예: B10)이 아니에요.', fixWhere(kind, e), { atpt: atpt }));
    if (code && !/^\d{7}$/.test(code)) out.push(iss('bad', 'format-code', '형식 이상', '학교 코드(' + code + ')가 숫자 7자리(예: 7010457)가 아니에요.', fixWhere(kind, e), { code: code }));
    if (atpt && code) {
      var others = (ctx.ix.code[atpt + '/' + code] || []).filter(function (i) { return i !== e.id; });
      if (others.length) {
        if (!isDef && others.indexOf(ctx.def) >= 0) out.push(iss('bad', 'same-as-default', '정문과 같음', '이 학교가 쓰는 학교 코드(' + code + ')가 정문과 같아요 — 정문 ' + k.thing + iga(k.thing) + ' 나올 수 있어요(복사 실수일 수 있어요).', fixWhere(kind, e), { code: code, with: others }));
        else out.push(iss('bad', 'dup', '다른 학교와 같음', '이 학교의 학교 코드(' + code + ')가 ' + otherNames(others, ctx.byId) + wagwa(otherNames(others, ctx.byId)) + ' 같아요 — 같은 학교를 두 번 올렸거나 복사 실수일 수 있어요.', fixWhere(kind, e), { code: code, with: others }));
      }
    }
    if (kind === 'timetable') {
      if (!LEVEL_KIND[str(p.level)]) out.push(iss('bad', 'level', '학교급 이상', '학교급(' + (str(p.level) || '비어 있음') + ')으로는 시간표 종류(초등·중·고·특수)를 정할 수 없어요 — 특수학교 시간표를 불러서 다른 학교 시간표가 나올 수 있어요.', fixWhere(kind, e, ' 학교급은 els(초등)·mis(중)·his(고)·sps(특수) 중 하나예요.'), { level: str(p.level) }));
      if (!isDef && !p.classFallback) out.push(iss('note', 'no-class-fallback', '', '나이스에서 반 목록을 못 받을 때 쓸 비상 반 목록이 이 학교 설정에 없어서 「초등 1~6학년 각 1반」으로 나와요(참고).', '', {}));
    }
    return out;
  }

  function coordIssues(kind, e, ctx) {
    var p = e.p, k = KIND[kind], out = [], isDef = e.id === ctx.def;
    if (e.link) return isNum(p.lat) && isNum(p.lon) ? out : [iss('warn', 'empty', '위치 없음', '날씨 위치(시·군·구)가 정해지지 않았어요.', fixWhere(kind, e), {})]; // 시·군·구 가운데 위치라 같은 구 학교끼리는 같아도 돼요
    if (!isNum(p.lat) || !isNum(p.lon)) {
      out.push(isDef
        ? iss('warn', 'empty', '비어 있음', '학교 위치(위도·경도)가 비어 있어요. 지금은 코드 안 비상값이 정문 위치라 맞게 나오지만, 비워 두면 안 돼요.', fixWhere(kind, e), {})
        : iss('bad', 'empty', '비어 있음', '학교 위치(위도·경도)가 비어 있어요 — 비어 있으면 코드 안 비상값(정문 위치 ' + JM.lat + ', ' + JM.lon + ')으로 되돌아가서 정문 ' + k.thing + iga(k.thing) + ' 나와요.', fixWhere(kind, e), {}));
      return out;
    }
    if (p.lat < 33 || p.lat > 38.7 || p.lon < 124.5 || p.lon > 131.9) out.push(iss('bad', 'out-of-range', '위치 이상', '위치(' + p.lat + ', ' + p.lon + ')가 우리나라 밖이에요 — 위도와 경도가 바뀌었거나 숫자가 틀렸을 수 있어요.', fixWhere(kind, e), { lat: p.lat, lon: p.lon }));
    var near = ctx.ix.coord.filter(function (c) { return c.id !== e.id && Math.abs(c.lat - p.lat) < 0.0003 && Math.abs(c.lon - p.lon) < 0.0003; }).map(function (c) { return c.id; });
    if (near.length) {
      if (!isDef && near.indexOf(ctx.def) >= 0) out.push(iss('bad', 'same-as-default', '정문과 같음', '이 학교의 위치가 정문과 같아요 — 정문 ' + k.thing + iga(k.thing) + ' 나와요(복사 실수일 수 있어요).', fixWhere(kind, e), { with: near }));
      else out.push(iss('bad', 'dup', '다른 학교와 같음', '이 학교의 위치가 ' + otherNames(near, ctx.byId) + wagwa(otherNames(near, ctx.byId)) + ' 같아요 — 같은 곳을 두 번 적었거나 복사 실수일 수 있어요.', fixWhere(kind, e), { with: near }));
    }
    return out;
  }

  function weatherIssues(e, ctx) {
    var p = e.p, out = coordIssues('weather', e, ctx);
    if (isNum(p.lat) && isNum(p.lon) && p.kma && (p.kma.nx != null || p.kma.ny != null)) {
      var nx = p.kma.nx, ny = p.kma.ny;
      if (!(Number.isInteger(nx) && Number.isInteger(ny))) out.push(iss('bad', 'grid-format', '격자 이상', '기상청 격자 번호(' + nx + ', ' + ny + ')가 정수 두 개가 아니에요.', fixWhere('weather', e, ' 격자 칸을 비우면 좌표로 저절로 계산돼요.'), {}));
      else {
        var g = latLonToGrid(p.lat, p.lon);
        if (Math.abs(g.nx - nx) > 1 || Math.abs(g.ny - ny) > 1) out.push(iss('warn', 'grid', '격자 다름', '기상청 격자 번호(' + nx + ', ' + ny + ')가 위치에서 계산한 값(' + g.nx + ', ' + g.ny + ')과 달라요 — 격자가 다른 학교 것일 수 있어요.', fixWhere('weather', e, ' 격자 칸을 비우면 좌표로 저절로 계산돼요.'), { nx: nx, ny: ny, calcNx: g.nx, calcNy: g.ny }));
      }
    }
    var place = str(p.place), addr = str(p.address), words = place.split(/\s+/).filter(Boolean), dist = words.length ? words[words.length - 1] : '';
    if (dist && addr && addr.indexOf(dist) < 0) out.push(iss('warn', 'place', '지역 다름', '설정의 지역 이름(' + place + ')이 학교 주소(' + addr + ')에 들어 있지 않아요 — 주소나 지역 이름 중 하나가 다른 학교 것일 수 있어요.', fixWhere('weather', e, ' 지역 이름과 주소도 같이 확인해요.'), { place: place }));
    return out;
  }

  function dustIssues(e, ctx) {
    var p = e.p, out = coordIssues('dust', e, ctx), st = str(p.airStation), where = str(p.address) + ' ' + str(p.place);
    if (e.link) return out;
    if (!st) out.push(iss('warn', 'station-empty', '측정소 비어 있음', '에어코리아 측정소 이름이 비어 있어요. 지금은 좌표로 받아서 화면은 괜찮지만, 에어코리아 실측값으로 바꾸면 정문 측정소(' + JM.station + ')로 되돌아가요.', fixWhere('dust', e), {}));
    else if (/[구군시]$/.test(st) && where.indexOf(st) < 0) {
      if (st === JM.station && e.id !== ctx.def) out.push(iss('bad', 'station-same', '정문 측정소', '측정소 이름이 정문의 「' + st + '」 그대로예요 — 이 학교가 있는 곳(' + (str(p.place) || str(p.address)) + ')과 달라요. 지금은 좌표로 받아서 화면엔 영향이 없지만, 에어코리아 실측값으로 바꾸면 정문 동네 값이 나와요.', fixWhere('dust', e), { station: st }));
      else out.push(iss('warn', 'station-differs', '측정소 다름', '측정소 이름(' + st + ')이 이 학교가 있는 곳(' + (str(p.place) || str(p.address)) + ')과 달라요. 지금은 좌표로 받아서 화면엔 영향이 없지만, 에어코리아 실측값으로 바꾸면 다른 동네 값이 나와요.', fixWhere('dust', e), { station: st }));
    }
    return out;
  }

  function photoIssues(e, ctx) {
    var p = e.p, out = [], tp = p.trayPhotos;
    if (!tp || typeof tp !== 'object') {
      if (e.id !== ctx.def) out.push(iss('note', 'shared-photos', '', '이 학교 전용 사진 폴더가 없어서 정문의 음식 사진을 같이 써요(참고 — 학교 전용 사진을 만들면 trayPhotos 를 적어요).', '', {}));
      return out;
    }
    var base = str(tp.base);
    if (!base) { out.push(iss('warn', 'empty', '비어 있음', '급식 사진 폴더 이름이 비어 있어요 — 이 학교 전용 사진을 못 찾고 정문 사진을 써요.', fixWhere('photo', e), {})); return out; }
    if (/\.\.|^[a-z][a-z0-9+.-]*:|^\//i.test(base)) out.push(iss('bad', 'path', '형식 이상', '사진 폴더 이름(' + base + ')이 저장소 밖을 가리키는 모양이에요 — 폴더 이름만 적어야 해요(예: photos_baebong/).', fixWhere('photo', e), { base: base }));
    else if (!/\/$/.test(base)) out.push(iss('warn', 'slash', '형식 이상', '사진 폴더 이름(' + base + ')이 / 로 끝나지 않아요 — 사진 파일 주소가 틀리게 이어질 수 있어요.', fixWhere('photo', e), { base: base }));
    if (e.link) { out.push(iss('note', 'shared-photos', '', '새 학교들이 같이 쓰는 공용 음식 그림을 써요. 없는 메뉴는 정문 음식 그림에서 찾아요.', '', {})); return out; }
    var others = (ctx.ix.photo[base] || []).filter(function (i) { return i !== e.id; });
    if (others.length) out.push(iss('bad', 'dup', '다른 학교와 같음', '사진 폴더(' + base + ')가 ' + otherNames(others, ctx.byId) + wagwa(otherNames(others, ctx.byId)) + ' 같아요 — 그 학교 사진이 나올 수 있어요(복사 실수일 수 있어요).', fixWhere('photo', e), { base: base, with: others }));
    return out;
  }

  function serverIssues(e, ctx) {
    var p = e.p, out = [], S = p.servers || {}, u = str(S.msgApiUrl), isDef = e.id === ctx.def, msgOn = featOn(p, 'msgbox');
    if (msgOn) {
      if (!u) { if (!(isDef && ctx.sharedUrl)) out.push(iss('warn', 'empty', '비어 있음', '메시지함을 켜 두었는데 서버 주소가 비어 있어요 — 메시지함이 동작하지 않아요.', fixWhere('server', e), {})); }
      else {
        if (!SERVER_RE.test(u)) out.push(iss('warn', 'url-format', '주소 이상', '서버 주소(' + mask(u) + ')가 보통 모양(구글 서버 주소)이 아니에요.', fixWhere('server', e), { tail: mask(u) }));
        var w = (ctx.ix.msg[u] || []).filter(function (i) { return i !== e.id; });
        if (w.length) out.push(iss('note', 'shared', '', '다른 학교 ' + w.length + '곳과 같은 서버(' + mask(u) + ')를 써요. 글은 학교마다 나뉘어 섞이지 않아요. 학교가 한도에 가까워지면 구조도의 「메시지 서버」 칸이 주의로 바뀌어요.', '', { with: w, tail: mask(u) }));
      }
    }
    if (!isDef && ctx.defP && ctx.defP.servers) BORROW.forEach(function (b) {
      var du = str(ctx.defP.servers[b[0]]); if (du && str(S[b[0]]) === du) out.push(iss('bad', 'borrow', '정문 서버 빌림', '정문의 ' + b[1] + '(' + mask(du) + ')를 같이 쓰고 있어요 — 정문 자료와 섞일 수 있어요.', fixWhere('server', e), { which: b[0], tail: mask(du) }));
    });
    return out;
  }

  /** 주소로 연결한 학교(app.js healthLinks) → 점검할 줄. 사진은 새 학교 공용 그림, 서버는 같이 쓰는 메시지 서버예요 */
  /** configCheck → { [id]: { [kind]: { state, issues } } }  (entries = [{id,p,err,...}]) */
  function linkEntry(x, sharedUrl) {
    return { id: x.id, name: x.name, short: x.short, link: true, p: { id: x.id, name: x.name, short: x.short, atpt: x.atpt, code: x.code, level: x.lane === 'school' ? 'sps' : 'els', classFallback: {}, lat: x.lat, lon: x.lon, place: x.place, address: x.place, airStation: x.gu, features: {}, trayPhotos: { base: 'photos_shared/' }, servers: { msgApiUrl: sharedUrl || '' } } };
  }
  function configCheck(entries, defaultId, opt) {
    entries = entries || []; opt = opt || {};
    var byId = {}, defE = null; entries.forEach(function (e) { byId[e.id] = e; if (e.id === defaultId) defE = e; });
    var ctx = { def: defaultId, ix: cfgIndexes(entries), byId: byId, defP: defE && defE.p, sharedUrl: opt.sharedUrl || '' };
    var out = {};
    entries.forEach(function (e) {
      out[e.id] = {};
      KINDS.forEach(function (k) {
        if (!e.p) { out[e.id][k.id] = { state: 'unknown', issues: [{ layer: 'cfg', sev: 'unknown', code: 'noprofile', short: '확인 못 함', text: '학교 설정 파일을 읽지 못해서 점검하지 못했어요(고장이라는 뜻은 아니에요).', todo: '인터넷을 확인하고 위쪽 「다시 확인」을 눌러 보세요. 그래도 같으면 Claude 에게 알려 주세요.', facts: {} }] }; return; }
        if (!featOn(e.p, k.feat)) { out[e.id][k.id] = { state: 'off', issues: [] }; return; }
        var is = NEIS_KINDS.indexOf(k.id) >= 0 ? neisIssues(k.id, e, ctx) : k.id === 'weather' ? weatherIssues(e, ctx) : k.id === 'dust' ? dustIssues(e, ctx) : k.id === 'photo' ? photoIssues(e, ctx) : serverIssues(e, ctx);
        var st = is.some(function (x) { return x.sev === 'bad'; }) ? 'bad' : is.some(function (x) { return x.sev === 'warn'; }) ? 'warn' : 'ok';
        out[e.id][k.id] = { state: st, issues: is };
      });
    });
    return out;
  }

  /* ───── ② 실제 연결 점검 결과 → 쉬운 말 ───── */
  var LIVE_TXT = {
    'ok': null,
    'name-differs': function (f) { return { short: '이름 다름', text: '나이스에서 이 학교 코드로 찾은 학교 이름은 「' + f.neisName + '」인데, 설정의 학교 이름은 「' + f.setName + '」이에요 — 코드가 다른 학교 것일 수 있어요.' }; },
    'code-unknown': function (f) { return { short: '코드 없음', text: '나이스에 이 코드(교육청 ' + f.atpt + ' · 학교 ' + f.code + ')로 등록된 학교가 없어요 — 코드가 틀렸을 수 있어요.' }; },
    'level-differs': function (f) { return { short: '학교급 다름', text: '나이스에는 이 학교가 「' + f.neisKind + '」로 되어 있는데 설정의 학교급은 「' + f.setKind + '」이에요 — 시간표를 못 받을 수 있어요.' }; },
    'empty': function (f, kind) { return { short: '자료 비어 있음', text: ({ meal: '최근 두 달 사이 나이스 급식 자료가 하나도 없어요', timetable: '최근 두 달 사이 나이스 시간표 자료가 하나도 없어요', calendar: '앞뒤 석 달 사이 나이스 학사일정이 하나도 없어요', news: '앞뒤 석 달 사이 나이스 학사일정이 하나도 없어요(소식이 비어 있게 돼요)', weather: '날씨 서버가 이 위치의 값을 비워서 보냈어요', dust: '먼지 서버가 이 위치의 값을 비워서 보냈어요', photo: '급식 사진 폴더에 사진이 하나도 없어요' }[kind] || '자료가 비어 있어요') + ' — 방학이 길었거나 코드·위치가 틀렸을 수 있어요.' }; },
    'address-differs': function (f) { return { short: '주소 다름', text: '나이스에 적힌 학교 주소(' + f.neisAddress + ')와 설정의 주소(' + f.setAddress + ')가 달라요 — 다른 학교 설정일 수 있어요.' }; },
    'coord-echo': function (f) { return { short: '좌표 안 맞음', text: '위치(' + f.lat + ', ' + f.lon + ')로 물었는데 서버가 다른 위치(' + f.echoLat + ', ' + f.echoLon + ')의 값을 돌려줬어요 — 좌표가 같은 곳으로 전달되지 않았어요.' }; },
    'far-from-address': function (f) { return { short: '주소와 멀어요', text: '설정의 위치가 나이스에 적힌 주소를 지도에서 찾은 곳에서 약 ' + f.km + 'km 떨어져 있어요 — 좌표가 다른 동네일 수 있어요.' }; },
    'photo-no-folder': function (f) { return { short: '폴더 없음', text: '사진 폴더(' + f.base + ')가 저장소에 없어요 — 이 학교 급식 사진이 안 나와요.' }; },
    'photo-empty-folder': function (f) { return { short: '사진 없음', text: '사진 폴더(' + f.base + ')에 사진이 하나도 없어요.' }; },
    'photo-no-names': function (f) { return { short: '목록 없음', text: '사진 이름 목록(' + f.names + ')이 저장소에 없어요 — 어떤 사진이 있는지 알 수 없어요.' }; },
    'photo-missing': function (f) { return { short: '사진 일부 없음', text: '이름 목록 ' + f.total + '개 중 ' + f.missing + '개는 사진 파일이 없어요(예: ' + (f.examples || []).slice(0, 3).join(', ') + ').' }; },
    'unreachable': function () { return { short: '확인 못 함', text: '인터넷에서 확인하지 못했어요(막혔거나 시간이 오래 걸렸어요) — 고장이라는 뜻은 아니에요.' }; },
    'limited': function () { return { short: '확인 못 함', text: '공공데이터 쪽이 요청이 많다며 잠시 막았어요 — 고장이라는 뜻은 아니에요. 다음 점검 때 다시 봐요.' }; },
    'bad-response': function () { return { short: '확인 못 함', text: '응답 모양이 예상과 달라 읽지 못했어요 — 고장이라는 뜻은 아니에요.' }; },
    'skipped': function () { return { short: '확인 못 함', text: '설정 값이 비어 있어서 인터넷 확인을 건너뛰었어요(설정 점검 결과를 먼저 봐요).' }; },
    'offline': function () { return { short: '확인 못 함', text: '이번 점검은 인터넷 없이 돌려서 실제 연결은 확인하지 못했어요.' }; },
    'not-yet': function () { return { short: '확인 못 함', text: '이 학교는 아직 인터넷 점검을 한 적이 없어요(새 학교이거나 점검이 아직 안 돌았어요). 다음 정기 점검 때 채워져요.' }; },
    'config-changed': function () { return { short: '확인 못 함', text: '마지막 인터넷 점검 뒤에 이 학교 설정이 바뀌었어요. 다음 정기 점검 때 다시 확인해요.' }; },
    'stale': function (f) { return { short: '점검 오래됨', text: '마지막 인터넷 점검이 ' + f.days + '일 전이에요(그때는 정상이었어요). 정기 점검이 멈췄을 수 있어요.' }; }
  };
  var LIVE_TODO = {
    'name-differs': '학교 코드를 나이스 학교 검색(통합 관리 「학교 더하기」)에서 다시 찾아 확인해요. Claude 에게 이 학교 코드 점검을 맡기세요.',
    'code-unknown': '학교 코드를 나이스 학교 검색(통합 관리 「학교 더하기」)에서 다시 찾아 확인해요. Claude 에게 맡기세요.',
    'level-differs': 'Claude 에게 「이 학교 학교급 고치기」를 맡겨 주세요(els 초등 · mis 중 · his 고 · sps 특수).',
    'empty': '방학 중이면 괜찮아요. 아니라면 Claude 에게 이 학교의 코드·위치 점검을 맡겨 주세요.',
    'address-differs': 'Claude 에게 「이 학교 주소·코드 맞춰 보기」를 맡겨 주세요.',
    'coord-echo': 'Claude 에게 「이 학교 위도·경도 고치기」를 맡겨 주세요.',
    'far-from-address': 'Claude 에게 「이 학교 위도·경도를 주소에 맞게 고치기」를 맡겨 주세요(주소를 지도에서 못 찾아서 틀린 판단일 수도 있어요).',
    'photo-no-folder': 'Claude 에게 「이 학교 급식 사진 폴더 점검」을 맡겨 주세요.', 'photo-empty-folder': 'Claude 에게 「이 학교 급식 사진 폴더 점검」을 맡겨 주세요.',
    'photo-no-names': 'Claude 에게 「이 학교 급식 사진 이름 목록 만들기」를 맡겨 주세요.', 'photo-missing': 'Claude 에게 「이 학교 급식 사진 빠진 것 채우기」를 맡겨 주세요.',
    'stale': 'GitHub Actions 「허브 종합 점검 자료」를 한 번 손으로 돌려 보세요(Claude 에게 맡겨도 돼요).'
  };
  var UNK_CODES = ['unreachable', 'limited', 'bad-response', 'skipped', 'offline', 'not-yet', 'config-changed'];
  function liveItem(it, kind) {
    var f = LIVE_TXT[it.code]; var t = f ? f(it.facts || {}, kind) : { short: it.state === 'ok' ? '' : LABEL[it.state] || '', text: it.state === 'ok' ? '' : '자세한 이유를 알 수 없어요(' + (it.code || '?') + ').' };
    return { layer: 'live', sev: it.state, code: it.code, short: t.short, text: t.text, todo: LIVE_TODO[it.code] || (UNK_CODES.indexOf(it.code) >= 0 ? '인터넷 점검은 다음 정기 점검 때 다시 해요. 급하면 GitHub Actions 「허브 종합 점검 자료」를 손으로 돌려 보세요.' : ''), facts: it.facts || {} };
  }
  function liveFor(dc, id, kind, p, now, staleDays) {
    if (!dc || !KIND[kind].live) return null;
    var rec = dc.schools && dc.schools[id] && dc.schools[id][kind];
    if (!rec || !p) return { state: 'unknown', items: [{ state: 'unknown', code: 'not-yet' }], at: null, lastOk: null };
    if (rec.sig !== sigOf(kind, p)) return { state: 'unknown', items: [{ state: 'unknown', code: 'config-changed' }], at: rec.at || null, lastOk: rec.lastOk || null };
    var items = (rec.items || []).filter(function (x) { return x && ORD[x.state] != null; });
    var st = ORD[rec.state] != null ? rec.state : (worst(items.map(function (x) { return x.state; })) || 'unknown');
    if (st === 'ok') items = [];
    var at = rec.at || dc.generatedAt || null, age = H.ageDays(at, now);
    if (st === 'ok' && age != null && age > staleDays) { st = 'warn'; items = [{ state: 'warn', code: 'stale', facts: { days: age } }]; }
    if (st === 'unknown' && !items.length) items = [{ state: 'unknown', code: 'unreachable' }];
    return { state: st, items: items, at: at, lastOk: rec.lastOk || null };
  }

  /** 주소로 연결한 학교의 실제 연결: 화면이 나이스에 학교 번호·이름만 물어본 결과(health-view.js checkLinks). 날씨·먼지·사진은 묻지 않아요 */
  function linkLive(r, kind) {
    if (!r || r.state === 'wait' || NEIS_KINDS.indexOf(kind) < 0) return null;
    var its = (r.items || []).filter(function (x) { return x.code !== 'level-differs' || kind === 'timetable'; });
    return { state: its.length ? worst(its.map(function (x) { return x.state; })) : 'ok', items: its, at: r.at, lastOk: null };
  }

  /**
   * links·linkLive 는 주소로 연결한 학교(저절로 늘어요)
   * ctx = { entries, defaultId, dc(점검 자료 or null), cfg(health-config), now, sharedUrl, net:{datacheck:bool} }
   * → { kinds, schools:[{id,name,short,isDefault,state,cells:{kind:cell},fallback:[kind…],search}], counts, cellCounts, perKind, problems, info }
   *   cell = { state, cfg:{state,issues}, live:{state,items,at,lastOk}|null, issues:[…쉬운 말…], notes:[…], short }
   */
  function build(ctx) {
    var LV = ctx.linkLive || {}, entries = (ctx.entries || []).concat((ctx.links || []).map(function (x) { return linkEntry(x, ctx.sharedUrl); })), def = ctx.defaultId || 'jeongmun', dc = ctx.dc && ctx.dc.v === 1 && ctx.dc.generatedAt ? ctx.dc : null, /* generatedAt 이 없는 파일 = 아직 한 번도 안 돌린 빈 틀 → 없는 것으로 봐요 */ now = ctx.now, stale = (ctx.cfg && ctx.cfg.staleDays) || 10;
    var cfg = configCheck(entries, def, { sharedUrl: ctx.sharedUrl });
    var age = dc ? H.ageDays(dc.generatedAt, now) : null;
    var perKind = {}; KINDS.forEach(function (k) { perKind[k.id] = { bad: 0, warn: 0, unknown: 0, ok: 0, off: 0 }; });
    var cellCounts = { bad: 0, warn: 0, unknown: 0, ok: 0, off: 0 };
    var schools = entries.map(function (e) {
      var cells = {}, fallback = [], sts = [];
      KINDS.forEach(function (k) {
        var c = cfg[e.id][k.id], lv = c.state === 'off' ? null : e.link ? linkLive(LV[e.id], k.id) : liveFor(dc, e.id, k.id, e.p, now, stale);
        var all = c.issues.map(function (x) { return x; });
        if (lv) lv.items.forEach(function (it) { all.push(liveItem(it, k.id)); });
        var states = [c.state]; if (lv) states.push(lv.state);
        var st = c.state === 'off' ? 'off' : worst(states);
        var shown = all.filter(function (x) { return x.sev !== 'note' && x.sev !== 'ok'; }).sort(function (a, b) { return ORD[b.sev] - ORD[a.sev]; });
        var notes = all.filter(function (x) { return x.sev === 'note'; });
        cells[k.id] = { kind: k.id, state: st, cfg: c, live: lv, issues: shown, notes: notes, short: shown.length ? shown[0].short : '' };
        if (c.issues.some(function (x) { return x.code === 'empty' && x.sev === 'bad'; })) fallback.push(k.id);
        perKind[k.id][st]++; cellCounts[st]++; sts.push(st);
      });
      var state = worst(sts.filter(function (s) { return s !== 'off'; })) || 'ok';
      var nm = (e.p && e.p.name) || e.name || e.id, sh = (e.p && e.p.short) || e.short || e.id;
      return { id: e.id, link: !!e.link, name: nm, short: sh, isDefault: e.id === def, state: state, cells: cells, fallback: fallback, search: (nm + ' ' + sh + ' ' + e.id).toLowerCase() };
    });
    var counts = { bad: 0, warn: 0, unknown: 0, ok: 0 }; schools.forEach(function (s) { counts[s.state]++; });
    var problems = schools.filter(function (s) { return s.state === 'bad' || s.state === 'warn'; }).map(function (s) { return { id: s.id, name: s.name, state: s.state, kinds: KINDS.filter(function (k) { var st = s.cells[k.id].state; return st === 'bad' || st === 'warn'; }).map(function (k) { return k.id; }) }; });
    problems.sort(function (a, b) { return ORD[b.state] - ORD[a.state] || a.name.localeCompare(b.name, 'ko'); });
    var hasLive = !!dc;
    return { kinds: KINDS, schools: schools, counts: counts, cellCounts: cellCounts, perKind: perKind, problems: problems, hasLive: hasLive,
      info: { has: hasLive, generatedAt: dc ? dc.generatedAt : null, age: age, stale: age != null && age > stale, mode: dc && dc.mode || '', net: ctx.net } };
  }

  function sortSchools(list) { return list.slice().sort(function (a, b) { return (ORD[b.state] - ORD[a.state]) || String(a.name).localeCompare(String(b.name), 'ko'); }); }
  /** opt = { state:'all'|'bad'|'warn'|'unknown'|'ok', q:'', kind:'all'|<종류> } — kind 가 있으면 그 종류 칸이 그 상태인 학교만 */
  function filterSchools(list, opt) {
    var q = str(opt && opt.q).toLowerCase(), st = (opt && opt.state) || 'all', kd = (opt && opt.kind) || 'all';
    return list.filter(function (s) {
      if (q && s.search.indexOf(q) < 0) return false;
      if (st === 'all') return kd === 'all' || s.cells[kd].state !== 'off';
      if (kd !== 'all') return s.cells[kd].state === st;
      return s.state === st;
    });
  }
  function summaryText(c) { return '이상 ' + c.bad + ' · 주의 ' + c.warn + ' · 정상 ' + c.ok + (c.unknown ? ' · 확인 못 함 ' + c.unknown : ''); }

  /** sel = { id, kind? } → 설명 { title, state, meaning, issues, now, todo, fallback, when } */
  function explain(model, sel) {
    if (!model || !sel) return null;
    var s = model.schools.filter(function (x) { return x.id === sel.id; })[0]; if (!s) return null;
    if (!sel.kind) {
      var bits = KINDS.filter(function (k) { var st = s.cells[k.id].state; return st !== 'ok' && st !== 'off'; }).map(function (k) { return k.label + ' ' + LABEL[s.cells[k.id].state]; });
      return { school: true, title: s.name, state: s.state, meaning: '학교 한 곳의 공공데이터 연결 8가지(급식·시간표·학사일정·학교 소식·날씨·미세먼지·급식 사진·서버)를 한꺼번에 본 거예요.',
        now: s.state === 'ok' ? '모든 칸이 정상이에요.' : bits.join(' · '), todo: s.state === 'ok' ? '할 일 없어요.' : '아래 칸 중 색이 다른 것을 눌러 어떻게 잘못 연결됐는지 보세요.', fallback: s.fallback.length ? '이 학교는 설정이 비어서 정문 값으로 되돌아갈 길이 열려 있어요: ' + s.fallback.map(function (k) { return KIND[k].label; }).join(', ') : '' };
    }
    var k = KIND[sel.kind], c = s.cells[sel.kind]; if (!k || !c) return null;
    var when = [];
    if (c.state !== 'off') {
      if (s.link) when.push('설정 점검: 통합 관리에 등록된 이 학교 정보 기준이에요.', NEIS_KINDS.indexOf(k.id) < 0 ? '실제 연결 점검: 이 칸은 인터넷으로 확인하지 않아요.' : c.live ? '실제 연결 점검: 이 화면을 열 때 나이스에서 학교 번호와 이름이 맞는지 봤어요. 자료가 비었는지는 보지 않아요.' : '실제 연결 점검: 나이스에 물어보는 중이거나 아직 묻지 않았어요.');
      else when.push('설정 점검: 지금 이 화면이 읽은 학교 설정 파일 기준이에요.');
      if (s.link) { /* 위에서 적었어요 */ }
      else if (k.live) when.push(!model.hasLive ? '실제 연결 점검: 아직 점검 자료(data/datacheck.json)가 없어요. 인터넷이 있는 정기 점검이 한 번 돌면 채워져요.' : c.live && c.live.at ? '실제 연결 점검: ' + c.live.at.slice(0, 16).replace('T', ' ') + '(UTC) 기준이에요.' + (c.live.state === 'unknown' && c.live.lastOk ? ' 마지막으로 정상이던 때: ' + c.live.lastOk.slice(0, 10) + '.' : '') : '실제 연결 점검: 이 칸은 아직 점검한 적이 없어요.');
      else when.push('실제 연결 점검: 이 종류는 인터넷 점검을 하지 않아요.');
    }
    var now = c.state === 'off' ? '이 학교는 설정에서 ' + k.label + ' 기능을 꺼 두었어요. 점검하지 않아요.' : c.issues.length ? '' : c.state === 'ok' ? '문제 없어요. ' + (k.live ? (c.live ? '설정도, 실제 연결도 이 학교 것으로 맞아요.' : '설정은 맞아요. 실제 연결은 아직 점검 전이에요.') : '설정이 이 학교 것으로 맞게 적혀 있어요.') : '';
    return { school: false, title: s.name + ' × ' + k.label, state: c.state, kindLabel: k.label, meaning: k.meaning, issues: c.issues, notes: c.notes, now: now,
      todo: c.state === 'ok' || c.state === 'off' ? '할 일 없어요.' : (c.issues[0] && c.issues[0].todo) || 'Claude 에게 이 칸을 알려 주고 고쳐 달라고 하세요.', fallback: k.fallback, cfgCheck: k.cfgCheck, liveCheck: k.liveCheck, when: when };
  }

  return { KINDS: KINDS, KIND: KIND, ORD: ORD, LABEL: LABEL, JM: JM, LEVEL_KIND: LEVEL_KIND, NEIS_KINDS: NEIS_KINDS, sigOf: sigOf, latLonToGrid: latLonToGrid, km: km, configCheck: configCheck, liveItem: liveItem, liveFor: liveFor,
    build: build, sortSchools: sortSchools, filterSchools: filterSchools, summaryText: summaryText, explain: explain, worst: worst };
});
