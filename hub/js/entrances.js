/*
 * entrances.js — 「학교별 입구」 순수 함수(화면 없음, node 시험 가능). 쓰는 곳: hub/gate/gate.js
 * ------------------------------------------------------------------------------------------
 * 학교 목록·기능은 저장소 파일 weather/schools/index.json · <id>.json 이 정본이에요(여기에 학교를 따로 적지 않아요).
 * 학교 추가 = index.json 에 한 줄 + <id>.json (docs/school-isolation.md 3장). 이 파일은 고칠 필요가 없어요.
 *
 * 입구 규칙
 *  - 모든 링크에 ?school=<id> 를 명시해요(정문도 ?school=jeongmun — 이 탭에 남은 다른 학교 값에 끌려가지 않게. docs/school-isolation.md 1장).
 *  - 상황판 입구는 index.json 의 board 값(같은 사이트 안 상대 주소)을 쓰고, 없으면 weather/?school=<id>.
 *  - 직접 열리는 도구(DIRECT)만 링크로 만들어요. 급식·급식판·달력·시간표 페이지는 「상황판 거쳐 오기」 문이 있어
 *    직접 주소로 오면 학교 값 없이 정문 상황판으로 보내요 → 링크 대신 「상황판 안에서 열려요」 안내 칸(VIA_BOARD)으로만 보여 줘요.
 *  - 한 학교의 자료가 틀려도(프로필 없음·모양 오류) 그 학교 카드만 줄어들고 다른 학교 카드는 그대로예요.
 */
(function (root) {
  'use strict';
  var SCHOOL_RE = /^[a-z][a-z0-9-]{1,23}$/;
  var DEFAULT_ID = 'jeongmun';
  // 직접 열리는 도구: [기능 이름, 이름, 아이콘, 사이트 안 주소, 조건(프로필 → bool)]
  var DIRECT = [
    ['specialClass', '특수학급 시간표', '🧩', 'special/', function (p) { return !!(p && p.specialClass); }]
  ];
  // 상황판을 거쳐야 열리는 기능(안내 칸): [기능 이름, 이름, 아이콘]
  var VIA_BOARD = [
    ['meal', '오늘의 급식', '🍚'], ['tray', '급식판 차리기', '🍱'], ['calendar', '큰 달력', '📅'], ['timetable', '우리 반 시간표', '🗓️']
  ];

  function str(v) { return v == null ? '' : String(v); }
  function isId(id) { return SCHOOL_RE.test(str(id)); }
  /** 같은 사이트 안 상대 주소만 허용(../ 나 http: 나 // 는 거부) */
  function safeRel(p) { p = str(p).replace(/^\.\//, ''); return /^[A-Za-z0-9][A-Za-z0-9_\-\/.]*(\?[A-Za-z0-9_=&\-]*)?$/.test(p) && p.indexOf('..') < 0 ? p : ''; }
  function withSchool(rel, id) { var h = rel.indexOf('?') < 0 ? '?' : '&'; return rel + h + 'school=' + encodeURIComponent(id); }
  /** 프로필 경로 검증(index.json 의 profile 값) */
  function profilePath(entry) {
    var p = safeRel(entry && entry.profile);
    return /^weather\/schools\/[a-z0-9-]+\.json$/.test(p) ? p : 'weather/schools/' + entry.id + '.json';
  }
  /** 기능 켜짐: 프로필 features 에 값이 있으면 그 값, 없으면 켜짐(school.js Core.has 와 같은 기본값 — 이 기능들은 정문 전용이 아님) */
  function on(profile, name) {
    var f = profile && profile.features;
    return f && Object.prototype.hasOwnProperty.call(f, name) ? !!f[name] : true;
  }
  /** index.json → 알려진 학교 목록(id 모양이 틀린 줄·중복은 건너뜀). 순서는 index.json 그대로. */
  function schools(index) {
    var out = [], seen = {};
    ((index && index.schools) || []).forEach(function (s) {
      if (!s || !isId(s.id) || seen[s.id]) return;
      seen[s.id] = 1; out.push(s);
    });
    return out;
  }
  /** 학교 한 곳의 입구 카드 자료. base = 저장소 맨 위까지의 상대 길이(예: '../../'). profile 이 없으면 null 허용. */
  function card(entry, profile, base, defId) {
    base = base || '';
    var id = entry.id, p = profile && profile.id === id ? profile : null;
    var board = safeRel(entry.board) || ('weather/?school=' + id);
    if (!/(^|[?&])school=/.test(board)) board = withSchool(board, id);
    var links = [{ key: 'board', label: str(entry.boardName || (p && p.boardName)) || '상황판', icon: '🖥️', href: base + board, main: true }];
    var via = [];
    if (p) {
      DIRECT.forEach(function (d) { if (d[4](p)) links.push({ key: d[0], label: d[1], icon: d[2], href: base + withSchool(d[3], id) }); });
      VIA_BOARD.forEach(function (v) { if (on(p, v[0])) via.push({ key: v[0], label: v[1], icon: v[2] }); });
    }
    return {
      id: id, name: str(entry.name || (p && p.name)) || id, short: str(entry.short || (p && p.short)) || id,
      isDefault: id === (defId || DEFAULT_ID), mascot: !!(p && p.character === 'jeongmun'),
      profileOk: !!p, links: links, via: via
    };
  }
  var api = { SCHOOL_RE: SCHOOL_RE, DEFAULT_ID: DEFAULT_ID, DIRECT: DIRECT, VIA_BOARD: VIA_BOARD, isId: isId, safeRel: safeRel, withSchool: withSchool, profilePath: profilePath, on: on, schools: schools, card: card };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.JMEntrances = api;
})(typeof window !== 'undefined' ? window : globalThis);
