/*
 * core.js — 「지구별 LAB 통합 관리」 순수 함수(화면·서버 없이 node 에서 시험): window.JMHubCore
 * ------------------------------------------------------------------------------------------------
 * · 나이스 학교 검색(schoolInfo, 키 없이) 결과 읽기 → parseSchoolInfo
 * · 새 학교 프로필 초안(docs/multischool-api.md 3장 모양) → profileDraft · profileJs · indexWith · manifestFor
 * · 기능 목록(약속 문서 4장) · 실제 켜짐 계산(프로필 < 허브 덮어쓰기) → FEATURES · effectiveFeatures
 * · 시정표·쉬는 날·공지 검사(서버 Code.gs hubClean_ 과 같은 규칙, 화면에서 먼저 알려 주기용) → checkBell · checkOffDays · checkNotice
 * · 모아서 보내기 원격 묶음 만들기 → buildCtl
 * 시험: node hub/test/core.test.mjs
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.JMHubCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var SCHOOL_RE = /^[a-z][a-z0-9-]{1,23}$/;
  var NEIS = 'https://open.neis.go.kr/hub/schoolInfo';

  /* 시도교육청 코드(나이스) */
  var ATPT = [
    ['', '전국'], ['B10', '서울'], ['C10', '부산'], ['D10', '대구'], ['E10', '인천'], ['F10', '광주'], ['G10', '대전'], ['H10', '울산'], ['I10', '세종'],
    ['J10', '경기'], ['K10', '강원'], ['M10', '충북'], ['N10', '충남'], ['P10', '전북'], ['Q10', '전남'], ['R10', '경북'], ['S10', '경남'], ['T10', '제주']
  ];

  /* 기능 목록(약속 문서 4장). jm = 정문 전용(정문이 아닌 학교는 프로필에 없으면 끔) */
  var FEATURES = [
    ['weather', '날씨', '🌤️'], ['dust', '미세먼지', '😷'], ['meal', '오늘의 급식', '🍚'], ['tray', '급식판 차리기', '🍱'], ['trayPhotoGen', '급식 사진 새로 만들기(비용)', '🖼️'],
    ['calendar', '큰 달력·학사일정', '📅'], ['timetable', '우리 반 시간표', '🗓️'], ['dayopen', '하루 열기', '🌅'], ['daily', '하루 일과', '📋'],
    ['gallery', '에이랩 보기', '🧪'], ['galleryUpload', '에이랩 올리기', '⬆️'], ['msgbox', '메시지함', '💬'], ['remote', '원격 제어(허브 연동)', '📡'],
    ['stats', '반별 사용 통계', '📊'], ['visitors', '방문자 수', '👣'], ['jmNews', '정문 소식', '📰', 1], ['eventBroadcast', '행사 방송·특별 안내판', '📺', 1],
    ['suggest', '건의함(패들렛)', '📮', 1], ['hangul', '글자 짝꿍', '🔤'], ['worksheets', '학습지', '📝'], ['mascot', '정이·무니', '🐣', 1],
    ['busPhrase', '하교 「버스를 타요」', '🚌', 1], ['devnote', '개발자 노트', '🛠️']
  ].map(function (r) { return { id: r[0], label: r[1], icon: r[2], jm: !!r[3] }; });
  var FEATURE_IDX = {}; FEATURES.forEach(function (f, i) { FEATURE_IDX[f.id] = i; });

  /* 원격 제어 허용 값(Code.gs ctlPatch_ 와 같게) */
  var BREAK = [['recess', '쉬는 시간 안내창'], ['song', '동요'], ['studyready', '공부 준비'], ['breaktodo', '할 일'], ['lunch', '점심 영상']];
  var BELL_KINDS = [['class', '수업'], ['arrive', '등교'], ['break', '쉬는 시간'], ['lunch', '점심'], ['leave', '하교']];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function str(v) { return v == null ? '' : String(v); }
  function line(v, max) { // 서버 hubLine_ 과 같은 다듬기
    var s = str(v).replace(/[\u0000-\u001F\u007F\u200B-\u200F\u2028\u2029\uFEFF]/g, ' ').replace(/[<>"`\\]/g, '').replace(/\s+/g, ' ').trim();
    return max && s.length > max ? s.slice(0, max) : s;
  }
  function hm(v) { var m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(str(v)); return m ? +m[1] * 60 + +m[2] : -1; }
  function ymd(v) { var s = str(v); return /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s) ? s : ''; }
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }

  /* ───── 나이스 학교 검색 ───── */
  function searchUrl(name, atpt) {
    var q = 'Type=json&pIndex=1&pSize=5&SCHUL_NM=' + encodeURIComponent(line(name, 30));
    if (atpt && /^[A-Z]\d{2}$/.test(atpt)) q += '&ATPT_OFCDC_SC_CODE=' + atpt;
    return NEIS + '?' + q;
  }
  /** 나이스 응답 → { ok, rows:[…], total, error, message } (데이터 없음 = ok + 빈 목록) */
  function parseSchoolInfo(j) {
    if (!j || typeof j !== 'object') return { ok: false, rows: [], total: 0, error: 'shape', message: '나이스 답을 읽지 못했어요.' };
    if (j.RESULT && j.RESULT.CODE) {
      if (j.RESULT.CODE === 'INFO-200') return { ok: true, rows: [], total: 0 };
      return { ok: false, rows: [], total: 0, error: j.RESULT.CODE, message: line(j.RESULT.MESSAGE, 80) || '나이스 오류' };
    }
    var arr = j.schoolInfo;
    if (!Array.isArray(arr)) return { ok: false, rows: [], total: 0, error: 'shape', message: '나이스 답 모양이 달라요.' };
    var head = (arr[0] && arr[0].head) || [], total = 0, code = '';
    head.forEach(function (h) { if (h.list_total_count != null) total = +h.list_total_count || 0; if (h.RESULT) code = h.RESULT.CODE; });
    if (code && code !== 'INFO-000') return { ok: false, rows: [], total: 0, error: code, message: '나이스 오류(' + code + ')' };
    var rows = ((arr[1] && arr[1].row) || []).map(function (r) {
      return {
        atpt: str(r.ATPT_OFCDC_SC_CODE), atptName: line(r.ATPT_OFCDC_SC_NM, 30), code: str(r.SD_SCHUL_CODE), name: line(r.SCHUL_NM, 40), eng: line(r.ENG_SCHUL_NM, 80),
        kind: line(r.SCHUL_KND_SC_NM, 20), region: line(r.LCTN_SC_NM, 20), office: line(r.JU_ORG_NM, 40), found: line(r.FOND_SC_NM, 10),
        zip: line(r.ORG_RDNZC, 10), addr: line(r.ORG_RDNMA, 80), addr2: line(r.ORG_RDNDA, 80), homepage: line(r.HMPG_ADRES, 100), day: line(r.DGHT_SC_NM, 10)
      };
    }).filter(function (r) { return /^[A-Z]\d{2}$/.test(r.atpt) && /^\d{7}$/.test(r.code) && r.name; });
    return { ok: true, rows: rows, total: total || rows.length };
  }

  /* ───── 프로필 초안 ───── */
  function levelOf(kind) { kind = str(kind); return /특수/.test(kind) ? 'sps' : /초등/.test(kind) ? 'els' : /중학/.test(kind) ? 'mis' : /고등/.test(kind) ? 'his' : 'els'; }
  var COURSES = { els: ['초등'], mis: ['중학'], his: ['고등'], sps: ['초등', '중학', '고등', '전공과'] };
  /** 「서울배봉초등학교」 → 「배봉초」, 「인천○○중학교」 → 「○○중」 */
  function shortName(name) {
    function cut(x) { return x.replace(/초등학교$/, '초').replace(/중학교$/, '중').replace(/고등학교$/, '고').replace(/특수학교$/, '학교'); }
    var s = cut(str(name).replace(/^(서울|부산|대구|인천|광주|대전|울산|세종)(특별시|광역시|특별자치시)?/, '')); // 특별·광역시 앞말만 떼요(「경기과학고」는 그대로)
    return s.length >= 2 ? s : (cut(str(name)) || str(name)); // 「서울초등학교」 → 「서울초」
  }
  /** 영문 이름 「Seoul Baebong Elementary School」 → baebong (안 되면 'school' + 코드 끝 4자리) */
  function suggestId(row) {
    var e = str(row && row.eng).toLowerCase().replace(/[^a-z\s-]/g, ' ');
    var words = e.split(/\s+/).filter(function (w) { return w && !/^(seoul|busan|daegu|incheon|gwangju|daejeon|ulsan|sejong|gyeonggi|gangwon|chungbuk|chungnam|jeonbuk|jeonnam|gyeongbuk|gyeongnam|jeju|metropolitan|special|city|elementary|middle|high|girls|boys|school|of|the|national|public|primary|for|and|arts|science)$/.test(w); });
    var id = words.join('-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
    if (!SCHOOL_RE.test(id)) id = 'school' + str(row && row.code).slice(-4);
    return id;
  }
  /** 주소 → 학습지 장소 글자(「서울 동대문구」)와 측정소(「동대문구」) */
  function placeOf(addr) {
    var t = str(addr).split(/\s+/), a = t[0] || '', b = t[1] || '';
    a = a.replace(/(특별시|광역시|특별자치시|특별자치도|도)$/, '').replace(/^(경상|전라|충청)(남|북)$/, function (_, x, y) { return { 경상: '경', 전라: '전', 충청: '충' }[x] + y; });
    return { place: (a + ' ' + b).trim(), air: /(구|시|군)$/.test(b) ? b : '' };
  }
  function defaultBell(level) {
    var len = level === 'his' ? 50 : level === 'mis' ? 45 : 40, rows = [{ from: '08:40', to: '09:00', label: '등교', kind: 'arrive' }], t = 9 * 60;
    function f(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
    for (var i = 1; i <= 6; i++) {
      if (i === 5) { rows.push({ from: f(t), to: f(t + 50), label: '점심시간', kind: 'lunch' }); t += 50; }
      rows.push({ from: f(t), to: f(t + len), label: i + '교시' }); t += len + 10;
    }
    t -= 10;
    rows.push({ from: f(t), to: f(t + 10), label: '하교', kind: 'leave', say: '오늘 수업이 끝났어요. 집에 갈 준비를 해요' });
    return { courseTable: { '전체': 'elem', '초등': 'elem' }, courseLabel: { '전체': '', '초등': '' }, tables: { elem: rows } };
  }
  var DRAFT_FEATURES = { weather: true, dust: true, meal: true, tray: true, trayPhotoGen: false, calendar: true, timetable: true, dayopen: true, daily: true, gallery: true, galleryUpload: false,
    msgbox: false, remote: false, stats: false, visitors: false, jmNews: false, eventBroadcast: false, suggest: false, hangul: true, worksheets: true, mascot: false, busPhrase: false, devnote: false };
  /** 나이스 행 + 고친 값(opts) → 프로필 초안(약속 문서 3장 순서). 좌표·시정표 등은 check 에 「확인 필요」로 남겨요. */
  function profileDraft(row, opts) {
    opts = opts || {}; row = row || {};
    var level = opts.level || levelOf(row.kind), pl = placeOf(row.addr), id = opts.id || suggestId(row), short = line(opts.short, 12) || shortName(row.name);
    var bell = defaultBell(level);
    if (level !== 'els') { bell.courseTable = { '전체': 'elem' }; bell.courseLabel = { '전체': '' }; }
    return {
      id: id, v: 1, name: line(row.name, 40), short: short, boardName: short + ' 상황판', appShort: short + ' 상황판',
      atpt: row.atpt, code: row.code, level: level, courses: (COURSES[level] || ['초등']).slice(),
      address: line(row.addr, 80), place: line(opts.place, 20) || pl.place,
      lat: null, lon: null, kma: { nx: null, ny: null }, airStation: line(opts.airStation, 20) || pl.air,
      bell: bell, offDays: [], character: 'neutral',
      scene: { json: '', img: {}, horizon: null, sky: null, ground: null, credit: '' },
      features: clone(DRAFT_FEATURES),
      servers: { msgApiUrl: str(opts.msgApiUrl), statsUrl: '', visitorsUrl: '', controlUrl: '', galleryBase: 'https://viceom81.github.io/jm-gallery/', galleryBackend: '' },
      storagePrefix: 'jm.sch.' + id + ':', manifest: 'schools/' + id + '/manifest.webmanifest',
      icon: 'img/icon/favicon-32.png', appleIcon: 'img/icon/apple-touch-icon.png', classFallback: null, // 학교 아이콘이 생기면 schools/<id>/icon/… 로
      theme: { accent: '#2E7D32', boardBg: '#d7ead2' }, openchatUrl: str(opts.openchatUrl) || 'https://open.kakao.com/o/sm3JMk0i', msgboxSchool: id,
      specialClass: { name: '', note: '특수학급 이름·반은 확인 필요' },
      check: ['lat', 'lon', 'bell', 'airStation', 'offDays', 'specialClass']
    };
  }
  function profileJs(p) {
    return '/* 학교 프로필: ' + p.name + ' (' + p.id + ') — docs/multischool-api.md\n' +
      ' * ※ 같은 내용의 JSON 사본: schools/' + p.id + '.json (허브가 읽어요). 고치면 둘 다 고쳐요(test/school/school.test.mjs 가 같은지 확인).\n' +
      ' * ※ 공개 저장소: 학생·교사 이름, 비밀번호·PIN·관리 번호, 연락처를 적지 않아요.\n' +
      ' * ※ 통합 관리(hub/) 「새 학교 추가」로 만든 초안이에요. 「check」 목록의 값은 확인해서 고쳐요. */\n' +
      '(window.JM_SCHOOLS = window.JM_SCHOOLS || {})[' + JSON.stringify(p.id) + '] = ' + JSON.stringify(p, null, 2) + ';\n';
  }
  function profileJson(p) { return JSON.stringify(p, null, 2) + '\n'; }
  /** index.json 에 새 학교를 더한 전체 내용(이미 있으면 바꿔 끼움) */
  function indexWith(index, p) {
    var ix = clone(index && typeof index === 'object' ? index : {}) || {};
    if (!ix.v) ix.v = 1; if (!ix['default']) ix['default'] = 'jeongmun';
    var list = Array.isArray(ix.schools) ? ix.schools.filter(function (s) { return s && s.id !== p.id; }) : [];
    list.push({ id: p.id, name: p.name, short: p.short, boardName: p.boardName, profile: 'weather/schools/' + p.id + '.json', board: 'weather/?school=' + p.id });
    ix.schools = list;
    return { v: ix.v, 'default': ix['default'], schools: ix.schools };
  }
  /** 학교별 설치 이름(weather/schools/<id>/manifest.webmanifest 위치 기준 경로) */
  function manifestFor(p) {
    return JSON.stringify({
      id: '../../?school=' + p.id, name: p.boardName, short_name: p.appShort || p.boardName, description: p.name + ' 교실 전자칠판용 상황판',
      lang: 'ko', start_url: '../../?school=' + p.id, scope: '../../../', display: 'standalone', orientation: 'landscape',
      background_color: '#fff6e0', theme_color: (p.theme && p.theme.accent) || '#2f6f9f',
      icons: [
        { src: '../../img/icon/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '../../img/icon/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '../../img/icon/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
        { src: '../../img/icon/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
      ]
    }, null, 2) + '\n';
  }
  /** 초안 검사: 고칠 것 목록(빈 배열이면 OK) */
  function checkDraft(p, knownIds) {
    var e = [];
    if (!SCHOOL_RE.test(str(p.id))) e.push('학교 표시(id)는 영문 소문자로 시작, 영문 소문자·숫자·- 2~24자예요.');
    if ((knownIds || []).indexOf(p.id) >= 0) e.push('이미 있는 학교 표시예요: ' + p.id);
    if (!/^[A-Z]\d{2}$/.test(str(p.atpt)) || !/^\d{7}$/.test(str(p.code))) e.push('나이스 교육청·학교 코드가 맞지 않아요.');
    if (!line(p.name)) e.push('학교 이름이 비었어요.');
    if (!line(p.short)) e.push('짧은 이름이 비었어요.');
    return e;
  }

  /* ───── 기능·시정표 ───── */
  /** 약속 문서 4장 규칙: 프로필에 없는 이름은 켬, 단 정문 전용은 캐릭터가 jeongmun 이 아니면 끔. 허브 덮어쓰기가 이겨요. */
  function featureDefault(profile, id) {
    var f = (profile && profile.features) || {};
    if (typeof f[id] === 'boolean') return f[id];
    var i = FEATURE_IDX[id];
    if (i != null && FEATURES[i].jm && profile && profile.character !== 'jeongmun') return false;
    return true;
  }
  function featureIds(profile, over) {
    var ids = FEATURES.map(function (f) { return f.id; });
    [(profile && profile.features) || {}, over || {}].forEach(function (o) { Object.keys(o).forEach(function (k) { if (ids.indexOf(k) < 0) ids.push(k); }); });
    return ids;
  }
  function effectiveFeatures(profile, over) {
    var out = {}; over = over || {};
    featureIds(profile, over).forEach(function (k) { out[k] = typeof over[k] === 'boolean' ? over[k] : featureDefault(profile, k); });
    return out;
  }
  function featureMeta(id) { var i = FEATURE_IDX[id]; return i == null ? { id: id, label: id, icon: '🔧', jm: false } : FEATURES[i]; }

  function checkBell(bell) {
    var e = [];
    if (!bell || !bell.tables || typeof bell.tables !== 'object') return ['시정표가 비었어요.'];
    var names = Object.keys(bell.tables);
    if (!names.length || names.length > 4) e.push('시정표는 1~4개예요.');
    names.forEach(function (nm) {
      if (!/^[a-z][a-z0-9_]{0,15}$/.test(nm)) e.push('시정표 이름이 맞지 않아요: ' + nm);
      var rows = bell.tables[nm] || [], prev = -1;
      if (!rows.length || rows.length > 16) e.push(nm + ': 1~16줄이에요.');
      rows.forEach(function (r, i) {
        var a = hm(r.from), b = hm(r.to), at = nm + ' ' + (i + 1) + '번째 줄: ';
        if (a < 0 || b < 0) { e.push(at + '시각은 09:00 모양이에요.'); return; }
        if (b <= a) e.push(at + '끝 시각이 시작보다 늦어야 해요.');
        if (a < prev) e.push(at + '앞줄과 시각이 겹쳐요.');
        prev = Math.max(prev, b);
        if (!line(r.label, 20)) e.push(at + '이름(예: 1교시)을 적어 주세요.');
      });
    });
    return e;
  }
  /** 화면 편집값 → 서버로 보낼 시정표(빈 종류·말 빼기) */
  function cleanBell(bell) {
    var out = { tables: {} };
    Object.keys((bell && bell.tables) || {}).forEach(function (nm) {
      out.tables[nm] = (bell.tables[nm] || []).map(function (r) {
        var o = { from: str(r.from), to: str(r.to), label: line(r.label, 20) };
        if (r.kind && r.kind !== 'class') o.kind = r.kind;
        var say = line(r.say, 60); if (say) o.say = say;
        return o;
      });
    });
    return out;
  }
  function checkOffDays(list) {
    var e = [];
    if (!Array.isArray(list)) return ['쉬는 날 목록 모양이 틀렸어요.'];
    if (list.length > 40) e.push('쉬는 날은 40개까지예요.');
    list.forEach(function (d, i) {
      var a = ymd(d[0]), b = ymd(d[1] || d[0]);
      if (!a || !b) e.push((i + 1) + '번째: 날짜를 골라 주세요.');
      else if (b < a) e.push((i + 1) + '번째: 끝 날짜가 시작보다 앞이에요.');
    });
    return e;
  }
  function cleanOffDays(list) {
    return (list || []).map(function (d) { var a = ymd(d[0]), b = ymd(d[1] || d[0]) || a, lb = line(d[2], 20); return lb ? [a, b, lb] : [a, b]; })
      .filter(function (d) { return d[0]; }).sort(function (x, y) { return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0; });
  }
  function checkNotice(n) {
    if (!n) return [];
    var e = [];
    if (!line(n.text, 120)) e.push('공지 글을 적어 주세요.');
    if (str(n.text).length > 120) e.push('공지는 120자까지예요.');
    if (n.until && !ymd(n.until)) e.push('끝나는 날 모양이 틀렸어요.');
    return e;
  }

  /* ───── 모아서 보내기 ───── */
  /** 화면 고른 값 → ctlSet 모양 묶음(null 이면 원격은 안 보냄). v = { reload:'none'|'soft'|'hard', master, voice: 'keep'|'follow'|'on'|'off', volume: 'keep'|'follow'|숫자, wins:{키:'keep'|'follow'|'on'|'off'} } */
  function buildCtl(v, now) {
    v = v || {}; var c = {}, n = Math.max(1, Math.floor(now || Date.now()));
    if (v.reload === 'soft') c.reloadNonce = n; else if (v.reload === 'hard') c.hardReload = n;
    function tri(x) { return x === 'on' ? true : x === 'off' ? false : x === 'follow' ? null : undefined; }
    var s = {};
    ['master', 'voice'].forEach(function (k) { var t = tri(v[k]); if (t !== undefined) s[k] = t; });
    if (v.volume === 'follow') s.volume = null; else if (typeof v.volume === 'number' && v.volume >= 0 && v.volume <= 100) s.volume = Math.round(v.volume);
    if (Object.keys(s).length) c.sound = s;
    var w = {};
    BREAK.forEach(function (b) { var t = tri(v.wins && v.wins[b[0]]); if (t !== undefined) w[b[0]] = t; });
    if (Object.keys(w).length) c.breakWins = w;
    return Object.keys(c).length ? c : null;
  }
  /** 사람이 읽는 요약 줄들 */
  function describeCtl(c) {
    var L = []; if (!c) return L;
    if (c.reloadNonce) L.push('🔄 새로고침(열린 창이 닫힌 뒤)');
    if (c.hardReload) L.push('⚡ 강제 다시 열기');
    var on = function (x) { return x === true ? '켬' : x === false ? '끔' : '기기 설정 따르기'; };
    if (c.sound) { if ('master' in c.sound) L.push('🔊 소리 ' + on(c.sound.master)); if ('voice' in c.sound) L.push('🗣️ 음성 안내 ' + on(c.sound.voice)); if ('volume' in c.sound) L.push('🎚️ 크기 ' + (c.sound.volume == null ? '기기 설정 따르기' : c.sound.volume)); }
    if (c.breakWins) BREAK.forEach(function (b) { if (b[0] in c.breakWins) L.push('🪟 ' + b[1] + ' ' + on(c.breakWins[b[0]])); });
    return L;
  }

  /* ───── 표시 ───── */
  function ago(t, now) {
    if (!t) return '';
    var s = Math.max(0, Math.round(((now || Date.now()) - t) / 1000));
    if (s < 60) return '방금'; if (s < 3600) return Math.floor(s / 60) + '분 전'; if (s < 86400) return Math.floor(s / 3600) + '시간 전';
    return Math.floor(s / 86400) + '일 전';
  }
  function seenText(seen, now) {
    if (!seen || !seen.last) return '아직 확인 기록 없음';
    var n = seen.n24 || 0;
    return (n ? '기기 ' + n + '대 · ' : '') + '마지막 확인 ' + ago(seen.last, now);
  }
  /** 학교 상태 점: ok(1시간 안) · old(24시간 안) · none */
  function seenLevel(seen, now) { if (!seen || !seen.last) return 'none'; var d = (now || Date.now()) - seen.last; return d < 3600000 ? 'ok' : d < 86400000 ? 'old' : 'none'; }
  /** 정문처럼 프로필 bell 이 null 이면 config.js 기본 시정표 */
  function effectiveBell(profile, over, cfgBell) {
    if (over && over.tables) return { from: 'hub', bell: clone(over) };
    if (profile && profile.bell && profile.bell.tables) return { from: 'profile', bell: clone(profile.bell) };
    if (cfgBell && cfgBell.tables) return { from: 'config', bell: { tables: clone(cfgBell.tables) } };
    return { from: 'none', bell: { tables: { elem: [] } } };
  }
  /** 카톡·문자로 보낼 「공유 주소」(링크 미리보기에 학교 이름·그림이 맞게 나오는 주소). 미리보기 수집기는 자바스크립트를 안 돌려서
   *  weather/?school=<id> 는 늘 정문 제목으로 나와요 → index.json 의 share(학교 입구 페이지, 예: "baebong/")가 있으면 그것,
   *  없으면 정문(기본 학교)은 "weather/", 그 밖은 null(입구 페이지가 아직 없음). root = 저장소 맨 위 절대 주소(예: https://…/meal-tray/) */
  function shareUrl(entry, root, defId) {
    var id = entry && entry.id, sh = str(entry && entry.share).replace(/^\.\//, '');
    var rel = /^[a-z0-9][a-z0-9-]*\/$/.test(sh) ? sh : (id && id === (defId || 'jeongmun') ? 'weather/' : '');
    if (!rel || !/^https:\/\/[^/]+\/(.*\/)?$/.test(str(root))) return null;
    return root + rel;
  }
  function boardUrl(base, id, tour) { return base + '?school=' + encodeURIComponent(id) + (tour ? '&tour=1' : ''); }

  return {
    SCHOOL_RE: SCHOOL_RE, ATPT: ATPT, FEATURES: FEATURES, BREAK: BREAK, BELL_KINDS: BELL_KINDS, DRAFT_FEATURES: DRAFT_FEATURES,
    line: line, hm: hm, ymd: ymd, clone: clone,
    searchUrl: searchUrl, parseSchoolInfo: parseSchoolInfo,
    levelOf: levelOf, shortName: shortName, suggestId: suggestId, placeOf: placeOf, defaultBell: defaultBell,
    profileDraft: profileDraft, profileJs: profileJs, profileJson: profileJson, indexWith: indexWith, manifestFor: manifestFor, checkDraft: checkDraft,
    featureDefault: featureDefault, featureIds: featureIds, effectiveFeatures: effectiveFeatures, featureMeta: featureMeta,
    checkBell: checkBell, cleanBell: cleanBell, checkOffDays: checkOffDays, cleanOffDays: cleanOffDays, checkNotice: checkNotice,
    buildCtl: buildCtl, describeCtl: describeCtl, ago: ago, seenText: seenText, seenLevel: seenLevel, effectiveBell: effectiveBell, boardUrl: boardUrl, shareUrl: shareUrl
  };
});
