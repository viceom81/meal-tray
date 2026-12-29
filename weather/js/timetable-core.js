/*
 * timetable-core.js — 서울정문학교 '우리 반 시간표' 핵심 모듈 (ES module, 외부 라이브러리 없음)
 * ------------------------------------------------------------------------------
 * 상황판(/weather/)과 시간표 페이지(/timetable/)가 함께 써요.
 *   import * as TT from '../weather/js/timetable-core.js';      // /timetable/ 에서
 *   import * as TT from './timetable-core.js';                    // /weather/js/ 안에서
 * 문서: /weather/TIMETABLE.md
 *
 * 하는 일
 *  1) 우리 반 설정(기기마다 localStorage): { course: 초등|중학|고등|전공과, grade, classNo, nickname }
 *     과정(course)은 상황판의 '과정' 설정(네온 간판 교시·정문 소식 필터, jm-weather.notices.course)과 같은 값을 써요.
 *  2) 반 목록: 나이스 classInfo (B10 / 7010457, 올해 학년도) — 7일 보관
 *  3) 시간표: 나이스 spsTimetable(열쇠 없이) — 한 번에 5줄만 오므로 교시(PERIO)별로 나눠 불러 한 주를 모아요.
 *     [기] 같은 앞말 떼기 · 같은 교시 겹친 줄 하나로 · 반·주마다 6시간 보관. 전공과는 나이스 자료가 없어 직접 입력.
 *  4) 시정표(config.js 의 bell) → 교시마다 시작·끝 시각, 지금 교시·다음 교시
 *  5) 과목 → 그림(아이콘 묶음 'new' | 'cards' 를 config 한 곳에서 바꿔요)
 *  6) 장소 카드: 학교 기본표(data/places_base.json) < 우리 반 과목 기본 < 요일·교시 < 날짜·교시 (뒤로 갈수록 우선)
 */

// ───────────────────────── 기본값 · 설정 ─────────────────────────
export const BASE = new URL('../', import.meta.url).href;            // …/weather/
// 여러 학교(js/school.js · schools/<id>.js): 프로필이 있으면 그 학교 코드·시간표 종류(level)를 써요. 없으면 정문.
const SP = (globalThis.JMSchool && globalThis.JMSchool.profile) || null;
// 닫힌 실패(2026-12-08): 정문이 아닌 학교는 학교 코드·시간표 종류가 프로필에 없으면 정문 값(B10/7010457, 특수학교)으로 돌아가지 않고 closed(나이스를 부르지 않음 → 「확인 못 함」).
const JS = globalThis.JMSchool || null;
const STRICT = !!(JS && JS.strict);
export const SCHOOL = (() => {
  if (JS && JS.ident && SP) {
    const r = JS.ident('timetable');
    if (!r.ok) return { atpt: '', code: '', name: SP.name || '', level: '', closed: true };
    return { atpt: r.atpt, code: r.code, name: SP.name || '', level: STRICT ? r.level : (SP.level || 'sps'), closed: STRICT && !r.level };
  }
  return SP && SP.code ? { atpt: SP.atpt || 'B10', code: SP.code, name: SP.name || '', level: SP.level || 'sps' } : { atpt: 'B10', code: '7010457', name: '서울정문학교', level: 'sps' };
})();
const failSoft = (code) => { try { if (JS && JS.failSoft) JS.failSoft('timetable', code, ['timetable']); } catch (e) { /* 신고가 안 가도 화면은 그대로 */ } };
// 나이스 시간표 이름: 특수학교 spsTimetable · 초등학교 elsTimetable · 중학교 misTimetable · 고등학교 hisTimetable
export const TT_ENDPOINT = { sps: 'spsTimetable', els: 'elsTimetable', mis: 'misTimetable', his: 'hisTimetable' }[SCHOOL.level] || 'spsTimetable';
const NEIS = 'https://open.neis.go.kr/hub/';
const LS = 'jm-weather.';
const K = {
  cls: LS + 'tt.class',
  sharedCourse: LS + 'notices.course',     // 상황판 설정 메뉴 '과정'(notices.js 와 같은 열쇠) — 하나로 맞춰요
  classList: LS + 'tt.classlist',
  classExtra: LS + 'tt.classextra',        // 선생님이 직접 더한 반 { ay, m: { '초등-1': [8] } }
  week: LS + 'tt.week.',
  ovr: LS + 'tt.ovr.',
  places: LS + 'tt.places.',
  manual: LS + 'tt.manual.',
  nudge: LS + 'tt.nudgeSkipped',
  user: LS + 'user.v1',                    // 사용자 종류(담임·교과) — js/class-user.js
  iconSet: LS + 'tt.iconSet',
  neisKey: LS + 'tt.neisKey'
};

const DEFAULT_TT_CFG = {
  iconSet: 'new',                                   // 'new'(새 그림) | 'cards'(코팅 카드 그림)
  iconSets: { new: 'img/subjects/', cards: 'img/subjects/cards/' },
  genericIcon: 'img/subjects/_generic.png',
  cacheHours: 6,
  classListDays: 7,
  placesBaseUrl: 'data/places_base.json',
  // 장소 카드 이름(고르기 목록 순서). 그림: img/places/<slug>.png (PLACES 표), 사진이 있으면 사진 먼저
  places: ['우리 반 교실', '운동놀이실', '강당', '음악실', '미술실', '급식실', '도서실', '컴퓨터실', '운동장(중정)', '종합놀이실', '체력단련실', '꿈터', '기초작업실', '초등교과실', '직업교과실', '가사실', '보건실', '과학실', '상상체험실', '치료실', '수영장', '체험학습(밖)'],
  placePhotos: 'img/places/photos/'   // 학교 사진(<slug>.jpg) — photos.json 에 적힌 것만 써요
};
function ttCfg() {
  const c = (globalThis.WEATHER_CONFIG && globalThis.WEATHER_CONFIG.timetable) || {};
  return Object.assign({}, DEFAULT_TT_CFG, c, { iconSets: Object.assign({}, DEFAULT_TT_CFG.iconSets, c.iconSets || {}) });
}

// 과정: 시간표 설정 이름 ↔ 나이스 이름 ↔ 상황판 '과정' 값(notices.js) ↔ 시정표 표
const ALL_COURSES = [
  { id: '초등', label: '초등', neis: '초등학교', shared: '초등', bell: 'elem', grades: [1, 2, 3, 4, 5, 6], sub: '1~6학년' },
  { id: '중학', label: '중학', neis: '중학교', shared: '중학', bell: 'mid', grades: [1, 2, 3], sub: '1~3학년' },
  { id: '고등', label: '고등', neis: '고등학교', shared: '고등', bell: 'mid', grades: [1, 2, 3], sub: '1~3학년' },
  { id: '전공과', label: '전공과', neis: '전공과', shared: '전공', bell: 'elem', grades: [1, 2], sub: '1~2학년', neisGrade: 7, manual: true }
];
// 학교 프로필의 courses(예: 초등학교 ['초등'])만 보여요. 없으면 정문 4과정.
export const COURSES = (SP && Array.isArray(SP.courses) && SP.courses.length) ? ALL_COURSES.filter((c) => SP.courses.indexOf(c.id) >= 0) : ALL_COURSES;
export function courseInfo(id) { return COURSES.find((c) => c.id === id) || null; }
// 상황판 '과정' 값(전체·초등·초저·중학·고등·전공) → 시간표 과정(전체는 null)
export function courseFromShared(v) { return { '초등': '초등', '초저': '초등', '중학': '중학', '고등': '고등', '전공': '전공과' }[v] || null; }

// 시험용으로 바꿔 끼울 수 있는 것: 시계 · fetch
let clock = () => new Date();
let fetchImpl = (u, o) => fetch(u, o);
export function setClock(fn) { clock = typeof fn === 'function' ? fn : () => new Date(); }
export function setFetch(fn) { fetchImpl = typeof fn === 'function' ? fn : (u, o) => fetch(u, o); }
export function now() { return clock(); }

// ───────────────────────── 작은 도움 함수 ─────────────────────────
const pad = (n) => (n < 10 ? '0' : '') + n;
export function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
export function parseYmd(s) { const m = /^(\d{4})(\d{2})(\d{2})$/.exec(String(s)); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
export function addDays(d, n) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
export function mondayOf(d) { const wd = d.getDay(); return addDays(d, wd === 0 ? -6 : 1 - wd); }
export function weekDates(d) { const m = mondayOf(d); return [0, 1, 2, 3, 4].map((i) => addDays(m, i)); }
export const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
export function dateLabel(d) { return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WEEKDAYS[d.getDay()] + '요일'; }
export function schoolYear(d) { return d.getMonth() < 2 ? d.getFullYear() - 1 : d.getFullYear(); } // 3월에 새 학년도
const toMin = (hhmm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '')); return m ? +m[1] * 60 + +m[2] : null; };
const fromMin = (m) => Math.floor(m / 60) + ':' + pad(m % 60);
function lsGet(k) { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } }
function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function lsRaw(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function emit(name, detail) {
  try { globalThis.dispatchEvent(new CustomEvent(name, { detail })); } catch (e) {}
  if (name === 'jm-tt-data') try { globalThis.dispatchEvent(new CustomEvent('jm-timetable-changed', { detail })); } catch (e) {} // 시간표가 바뀜(고치기·장소·직접 입력) → 열린 화면 새로 그리기
}

// ───────────────────────── 1) 우리 반 설정 ─────────────────────────
export function classKey(c) { return c ? c.course + '-' + c.grade + '-' + c.classNo : ''; }
export function sharedCourse() { const v = lsRaw(K.sharedCourse); return v || ((globalThis.WEATHER_CONFIG && globalThis.WEATHER_CONFIG.notices && globalThis.WEATHER_CONFIG.notices.course) || '초등'); }

/** 이 기기의 우리 반. 상황판 '과정'이 다른 학교급으로 바뀌었으면 null(다시 고르기) */
export function getClass() {
  const c = lsGet(K.cls);
  if (!c || !courseInfo(c.course) || !(c.grade > 0) || !(c.classNo > 0)) return null;
  const sc = courseFromShared(sharedCourse());
  if (sc && sc !== c.course) return null;
  return { course: c.course, grade: +c.grade, classNo: +c.classNo, nickname: c.nickname || '' };
}
/** 저장한 값(과정이 안 맞아도) — 설정 화면 기본값으로 */
export function getSavedClass() { const c = lsGet(K.cls); return c && courseInfo(c.course) ? c : null; }
/** 우리 반 저장 → 상황판 '과정'도 같이 바꿔요(초저는 초등으로 바꾸지 않고 그대로 둠). 'jm-tt-class' 이벤트 */
export function saveClass(c) {
  const ci = courseInfo(c && c.course); if (!ci) throw new Error('과정이 없어요');
  const rec = { course: ci.id, grade: +c.grade, classNo: +c.classNo, nickname: String(c.nickname || '').trim().slice(0, 12), savedAt: Date.now() };
  lsSet(K.cls, rec);
  // 사용자 종류(js/class-user.js 'jm-weather.user.v1')도 '담임'으로 — 교과 설정은 남겨 둬요(다시 고를 때 기본값). 시간표 페이지에서 저장해도 같아요.
  const u = lsGet(K.user); if (u && typeof u === 'object' && u.type !== 'homeroom') lsSet(K.user, Object.assign({}, u, { v: 1, type: 'homeroom', at: Date.now() }));
  const cur = sharedCourse();
  if (courseFromShared(cur) !== ci.id) {
    if (globalThis.Notices && Notices.setCourse) Notices.setCourse(ci.shared); else try { localStorage.setItem(K.sharedCourse, ci.shared); } catch (e) {}
  }
  emit('jm-tt-class', getClass());
  return getClass();
}
export function clearClass() { lsSet(K.cls, null); emit('jm-tt-class', null); }
/** 복도 반 이름표처럼: 초6-1 · 중1-2 · 고3-1 · 전공1-2 (전공과 표기는 이름표 팀 확인 뒤 여기 한 곳만 고치면 돼요) */
export const CLASS_PREFIX = { '초등': '초', '중학': '중', '고등': '고', '전공과': '전공' };
export function formatClassLabel(course, grade, classNo) {
  if (course && typeof course === 'object') { grade = course.grade; classNo = course.classNo; course = course.course; }
  return (CLASS_PREFIX[course] || '') + grade + '-' + classNo;
}
/** '6학년 1반'처럼 풀어 쓴 이름(음성 안내용) */
export function classSpoken(c) { return c ? (c.course === '전공과' ? '전공과 ' : c.course + ' ') + c.grade + '학년 ' + c.classNo + '반' : ''; }
export function classLabel(c, opts) {
  if (!c) return '우리 반';
  const base = formatClassLabel(c.course, c.grade, c.classNo);
  if (opts && opts.full) return c.nickname ? base + ' ' + c.nickname : base;
  return base;
}
export function onClassChange(cb) {
  const h = () => cb(getClass());
  globalThis.addEventListener('jm-tt-class', h);
  globalThis.addEventListener('storage', (e) => { if (!e.key || e.key === K.cls || e.key === K.sharedCourse) h(); });
  return () => globalThis.removeEventListener('jm-tt-class', h);
}
// 첫 화면 살짝 권하기(나중에를 누르면 다시 안 보여요. 시간표 버튼을 누르면 그때 설정 화면)
export function nudgeSkipped() { return !!lsGet(K.nudge); }
export function skipNudge() { lsSet(K.nudge, 1); }

// ───────────────────────── 나이스 부르기 ─────────────────────────
export function neisKey() { return lsRaw(K.neisKey) || (ttCfg().neisKey || ''); }
async function neis(endpoint, params) {
  if (SCHOOL.closed) throw Object.assign(new Error('학교 정보가 없어서 확인하지 못했어요'), { closed: true }); // 정문 코드로 나가지 않아요
  const key = neisKey();
  const q = Object.assign({ Type: 'json', pIndex: 1, pSize: key ? 1000 : 100, ATPT_OFCDC_SC_CODE: SCHOOL.atpt, SD_SCHUL_CODE: SCHOOL.code }, key ? { KEY: key } : {}, params);
  const url = NEIS + endpoint + '?' + Object.keys(q).filter((k) => q[k] != null && q[k] !== '').map((k) => k + '=' + encodeURIComponent(q[k])).join('&');
  const r = await fetchImpl(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error('NEIS HTTP ' + r.status);
  const j = await r.json();
  const block = j[endpoint];
  if (!block) {
    const code = j.RESULT && j.RESULT.CODE;
    if (code === 'INFO-200') return { total: 0, rows: [] };
    throw new Error('NEIS ' + (code || '?') + ' ' + ((j.RESULT && j.RESULT.MESSAGE) || ''));
  }
  const head = (block[0] && block[0].head) || [];
  const total = +((head[0] && head[0].list_total_count) || 0);
  const rows = (block[1] && block[1].row) || [];
  return { total, rows };
}

// ───────────────────────── 2) 반 목록 ─────────────────────────
// 나이스가 안 될 때 쓰는 기본값(2026학년도 classInfo, 2026-12-02 확인)
const CLASS_FALLBACK = (SP && SP.classFallback) || (!STRICT && SCHOOL.code === '7010457' ? {
  '초등': { 1: [1, 2], 2: [1, 2], 3: [1, 2], 4: [1, 2], 5: [1, 2], 6: [1, 2] },
  '중학': { 1: [1, 2, 3], 2: [1, 2], 3: [1, 2, 3] },
  '고등': { 1: [1, 2, 3], 2: [1, 2], 3: [1, 2, 3] },
  '전공과': { 1: [1, 2], 2: [1, 2] }
} : { '초등': { 1: [1], 2: [1], 3: [1], 4: [1], 5: [1], 6: [1] } });
// 전공과: 나이스 classInfo 는 GRADE 7 · 1~4반뿐 → 이름표 팀 가정(확인 필요): 1·2반 = 전공1-1·1-2, 3·4반 = 전공2-1·2-2
export const JEONGONG_MAP = { 1: [1, 1], 2: [1, 2], 3: [2, 1], 4: [2, 2] };
/** 나이스 줄 → 반 번호. 열쇠 없이는 앞 5줄만 오고 다음 쪽도 같은 5줄이라(2026-12-29 확인), 모두 몇 반인지(total)를 보고 뒤 번호를 채워요.
 *  겹친 줄이나 숫자가 아닌 반 이름이 섞였으면 total 이 반 수가 아닐 수 있어서 채우지 않아요. */
export function classNumbersOf(r) {
  const nums = [...new Set(r.rows.map((x) => +x.CLASS_NM).filter((n) => n > 0))].sort((a, b) => a - b);
  if (nums.length && nums.length === r.rows.length) while (nums.length < Math.min(r.total, 40)) nums.push(nums[nums.length - 1] + 1);
  return nums;
}
// 예전에 저장한 목록 가운데 딱 5반인 학년이 있으면 5줄에서 잘린 것일 수 있어서 한 번 새로 받아요(v:2 는 채워 넣은 목록)
const maybeCut = (c) => c.v !== 2 && Object.values(c.list || {}).some((m) => Object.values(m).some((a) => a.length === 5));
// ── 선생님이 직접 더한 반(나이스를 못 받았거나 나이스에 아직 없는 반). 이 기기에만, 학년도가 바뀌면 지워져요 ──
function extras() { const x = lsGet(K.classExtra); return x && x.ay === schoolYear(now()) && x.m ? x.m : {}; }
const baseList = () => { const c = lsGet(K.classList); return (c && c.list) || CLASS_FALLBACK; };
const baseNos = (course, grade) => (baseList()[course] || {})[grade] || [];
/** 직접 더한 반 가운데 나이스 목록에는 없는 가장 큰 번호(없으면 0) — 「더한 8반 빼기」에 써요 */
export function classExtraLast(course, grade) { const b = baseNos(course, grade); return Math.max(0, ...(extras()[course + '-' + grade] || []).filter((n) => b.indexOf(n) < 0)); }
/** 다음 번호의 반 하나 더하기 · off 이면 더한 반 가운데 마지막 하나 빼기 */
export function addClassNo(course, grade, off) {
  const m = Object.assign({}, extras()), k = course + '-' + grade, L = classNumbersNow(course, grade), last = classExtraLast(course, grade);
  const a = off ? (m[k] || []).filter((n) => n !== last) : (m[k] || []).concat(Math.min(40, (L[L.length - 1] || 0) + 1));
  if (a.length) m[k] = a; else delete m[k];
  lsSet(K.classExtra, Object.keys(m).length ? { ay: schoolYear(now()), m } : null);
}
function withExtra(list) { // 나중에 나이스에 같은 반이 생기면 하나로 합쳐져요
  const m = extras(), out = Object.assign({}, list);
  Object.keys(m).forEach((k) => {
    const [c, g] = k.split('-');
    out[c] = Object.assign({}, out[c], { [g]: [...new Set(((out[c] || {})[g] || []).concat(m[k]))].sort((a, b) => a - b) });
  });
  return out;
}
/** 지금 아는 반 번호(저장해 둔 나이스 목록 → 없으면 비상 목록) + 직접 더한 반. 인터넷을 부르지 않아요 */
export function classNumbersNow(course, grade) {
  return ((withExtra(baseList())[course] || {})[grade] || []).slice();
}
/** { 초등: {1:[1,2], …}, 중학: {...}, 고등: {...}, 전공과: {1:[…],2:[…]} , source:'neis'|'cache'|'fallback' } */
export async function getClassList(opts) {
  const o = opts || {}, d = now(), ay = schoolYear(d);
  const c = lsGet(K.classList);
  const fresh = c && c.ay === ay && Date.now() - c.at < ttCfg().classListDays * 864e5 && !maybeCut(c);
  if (fresh && !o.force) return Object.assign({ source: 'cache' }, withExtra(c.list));
  if (o.cacheOnly || SCHOOL.closed) return Object.assign({ source: c ? 'cache' : 'fallback' }, withExtra(c ? c.list : CLASS_FALLBACK));
  try {
    const list = {};
    const jobs = [];
    COURSES.forEach((ci) => {
      list[ci.id] = {};
      const grades = ci.neisGrade ? [ci.neisGrade] : ci.grades;
      grades.forEach((g) => jobs.push(neis('classInfo', { AY: ay, SCHUL_CRSE_SC_NM: ci.neis, GRADE: g }).then((r) => {
        const nums = classNumbersOf(r);
        if (ci.neisGrade) nums.forEach((n) => { const [jg, jn] = JEONGONG_MAP[n] || [1, n]; (list[ci.id][jg] = list[ci.id][jg] || []).push(jn); });
        else list[ci.id][g] = nums;
      })));
    });
    await Promise.all(jobs);
    const any = Object.values(list).some((m) => Object.values(m).some((a) => a.length));
    if (!any) throw new Error('반 목록이 비었어요');
    Object.keys(CLASS_FALLBACK).forEach((k) => { Object.keys(CLASS_FALLBACK[k]).forEach((g) => { if (!list[k][g] || !list[k][g].length) list[k][g] = CLASS_FALLBACK[k][g]; }); });
    lsSet(K.classList, { v: 2, ay, at: Date.now(), list });
    return Object.assign({ source: 'neis' }, withExtra(list));
  } catch (e) {
    console.warn('[시간표] 반 목록', e);
    return Object.assign({ source: c ? 'cache' : 'fallback' }, withExtra(c ? c.list : CLASS_FALLBACK));
  }
}

// ───────────────────────── 3) 시간표 받기 ─────────────────────────
export function cleanSubject(raw) { return String(raw || '').replace(/^\s*(\[[^\]]*\]\s*)+/, '').replace(/\s+/g, ' ').trim(); }

/** 나이스 줄들 → { 'YYYYMMDD': ['국어', '수학', …] }  (배열 칸 = 교시-1, 빈 교시는 '') — 겹친 줄은 첫 줄만 */
export function rowsToDays(rows) {
  const days = {};
  rows.forEach((r) => {
    const d = r.ALL_TI_YMD, p = +r.PERIO, s = cleanSubject(r.ITRT_CNTNT);
    if (!d || !(p > 0) || !s) return;
    const a = days[d] || (days[d] = []);
    if (!a[p - 1]) a[p - 1] = s;
  });
  Object.keys(days).forEach((d) => { const a = days[d]; for (let i = 0; i < a.length; i++) if (!a[i]) a[i] = ''; });
  return days;
}

/** 한 반의 한 주(월~금)를 나이스에서 모아요(열쇠 없음: 교시마다 한 번, 잘리면 날짜별로 다시) */
export async function fetchWeekFromNeis(cls, anyDay) {
  const ci = courseInfo(cls.course);
  if (!ci || ci.manual) return { days: {}, calls: 0 };
  const dates = weekDates(anyDay), from = ymd(dates[0]), to = ymd(dates[4]);
  const base = { SCHUL_CRSE_SC_NM: TT_ENDPOINT === 'spsTimetable' ? ci.neis : null, GRADE: cls.grade, CLASS_NM: cls.classNo, AY: schoolYear(dates[0]) };
  let calls = 0;
  const all = [];
  if (neisKey()) { // 열쇠가 있으면 한 번에
    const r = await neis(TT_ENDPOINT, Object.assign({ TI_FROM_YMD: from, TI_TO_YMD: to }, base)); calls++;
    return { days: rowsToDays(r.rows), calls };
  }
  async function period(p) {
    const r = await neis(TT_ENDPOINT, Object.assign({ TI_FROM_YMD: from, TI_TO_YMD: to, PERIO: p }, base)); calls++;
    all.push(...r.rows);
    if (r.total > r.rows.length) { // 5줄에서 잘림(겹친 줄 때문) → 빠진 날짜만 날짜별로
      const got = new Set(r.rows.map((x) => x.ALL_TI_YMD));
      const miss = dates.map(ymd).filter((d) => !got.has(d));
      const more = await Promise.all(miss.map((d) => neis(TT_ENDPOINT, Object.assign({ ALL_TI_YMD: d, PERIO: p }, base)).catch(() => ({ rows: [] }))));
      calls += miss.length; more.forEach((m) => all.push(...m.rows));
    }
    return r.total;
  }
  const totals = await Promise.all([1, 2, 3, 4, 5, 6].map(period));
  if (totals[5] > 0) { for (let p = 7; p <= 9; p++) { if (!(await period(p))) break; } } // 7교시가 생기면
  return { days: rowsToDays(all), calls };
}

/** 한 주 시간표(캐시 6시간). → { monday:'YYYYMMDD', days:{ymd:[과목…]}, source:'neis'|'cache'|'stale'|'manual'|'none', fetchedAt } */
export async function getWeek(cls, anyDay, opts) {
  const o = opts || {};
  cls = cls || getClass();
  const day = anyDay || now();
  const mon = ymd(mondayOf(day));
  if (!cls) return { monday: mon, days: {}, source: 'none' };
  if (courseInfo(cls.course).manual) return manualWeek(cls, day);
  const key = K.week + classKey(cls) + '.' + mon;
  const c = lsGet(key);
  const ttl = ttCfg().cacheHours * 3600e3;
  if (c && !o.force && Date.now() - c.at < ttl) return { monday: mon, days: c.days, source: 'cache', fetchedAt: c.at };
  if (o.cacheOnly) return c ? { monday: mon, days: c.days, source: 'stale', fetchedAt: c.at } : { monday: mon, days: {}, source: 'none' };
  try {
    const r = await fetchWeekFromNeis(cls, day);
    lsSet(key, { at: Date.now(), days: r.days });
    pruneWeekCache();
    return { monday: mon, days: r.days, source: 'neis', fetchedAt: Date.now(), calls: r.calls };
  } catch (e) {
    console.warn('[시간표] 나이스', e);
    if (!SCHOOL.closed) failSoft('fetch'); // 이 칸이 못 나올 때 신고(같은 고장은 1시간에 한 번 · 학교 코드가 없는 경우는 학교 설정 점검이 이미 신고)
    if (c) return { monday: mon, days: c.days, source: 'stale', fetchedAt: c.at, error: String(e.message || e) };
    return { monday: mon, days: {}, source: 'error', error: String(e.message || e) };
  }
}
function pruneWeekCache() { // 오래된 주(5주 넘은 것) 지우기
  try {
    const lim = ymd(addDays(mondayOf(now()), -35));
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.indexOf(K.week) === 0) { const m = /\.(\d{8})$/.exec(k); if (m && m[1] < lim) localStorage.removeItem(k); }
    }
  } catch (e) {}
}
export function clearWeekCache() { try { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && k.indexOf(K.week) === 0) localStorage.removeItem(k); } } catch (e) {} }

// ── 전공과: 나이스 시간표가 없어서 선생님이 직접 넣어요(지금은 이 기기에만) ──
// 저장 모양: { days: { 1: ['직업준비', …], 2: […], … 5: […] }, updatedAt }   (1=월 … 5=금)
// TODO(관리자 백엔드): 정문 소식 Apps Script(notices-backend)에 'timetable' 시트를 두고 setManualBackend 로 연결하면
//      학교 전체 기기가 같은 전공과 시간표를 받아요. load/save 가 Promise 를 돌려주면 돼요.
let manualBackend = null;
export function setManualBackend(b) { manualBackend = b && typeof b.load === 'function' ? b : null; }
export function getManual(cls) { const m = lsGet(K.manual + classKey(cls)); return m && m.days ? m : { days: {}, updatedAt: 0 }; }
export async function saveManual(cls, days) {
  const clean = {};
  [1, 2, 3, 4, 5].forEach((w) => { const a = (days && days[w]) || []; clean[w] = a.map((s) => cleanSubject(s)); while (clean[w].length && !clean[w][clean[w].length - 1]) clean[w].pop(); });
  const rec = { days: clean, updatedAt: Date.now() };
  lsSet(K.manual + classKey(cls), rec);
  if (manualBackend && manualBackend.save) { try { await manualBackend.save(cls, rec); } catch (e) { console.warn('[시간표] 전공과 저장(백엔드)', e); } }
  emit('jm-tt-data', { cls });
  return rec;
}
async function manualWeek(cls, day) {
  let m = getManual(cls);
  if (manualBackend) { try { const r = await manualBackend.load(cls); if (r && r.days) { m = r; lsSet(K.manual + classKey(cls), r); } } catch (e) {} }
  const days = {};
  weekDates(day).forEach((d, i) => { const a = m.days[i + 1]; if (a && a.some(Boolean)) days[ymd(d)] = a.slice(); });
  return { monday: ymd(mondayOf(day)), days, source: 'manual', fetchedAt: m.updatedAt };
}

// ───────────────────────── 4) 시정표 ─────────────────────────
// 정본은 config.js 의 WEATHER_CONFIG.bell. config.js 가 없는 페이지를 위해 같은 값을 여기에도 둬요.
const BELL_FALLBACK = {
  elem: [['08:40', '09:00', '등교·조회', 'arrive'], ['09:00', '09:40', '1교시'], ['09:50', '10:30', '2교시'], ['10:40', '11:20', '3교시'], ['11:20', '12:10', '점심시간', 'lunch'], ['12:10', '12:50', '4교시'], ['13:00', '13:40', '5교시'], ['13:50', '14:30', '6교시'], ['14:30', '14:40', '하교 지도', 'leave']],
  mid: [['08:40', '09:00', '등교·조회', 'arrive'], ['09:00', '09:40', '1교시'], ['09:50', '10:30', '2교시'], ['10:40', '11:20', '3교시'], ['11:30', '12:10', '4교시'], ['12:10', '13:00', '점심시간', 'lunch'], ['13:00', '13:40', '5교시'], ['13:50', '14:30', '6교시'], ['14:30', '14:40', '하교 지도', 'leave']]
};
/** 과정의 시정표 → [{ kind:'arrive'|'class'|'lunch'|'leave', period, label, start:'9:00', end:'9:40', startMin, endMin }] */
export function bellTable(course, date) { // date 를 주면 요일마다 마지막 교시가 다른 학교(bell.dayLast · special)는 그날 하교까지만(js/bell.js 의 cutDay 와 같은 규칙)
  const ci = courseInfo(course) || COURSES[0];
  const B = globalThis.WEATHER_CONFIG && globalThis.WEATHER_CONFIG.bell;
  let src, t = '';
  if (B && B.tables) {
    t = (B.courseTable || {})[ci.shared] || ci.bell;
    if (B.room && B.tables[B.room]) t = B.room; // 선생님이 「시정표 설정」에서 이 교실 시정표를 골랐으면 그것(정문이 아닌 학교만, docs/bell-set.md)
    else if (B.gradeGroup) { const c = getClass(); if (c && c.course === ci.id && B.gradeGroup[c.grade]) t = B.gradeGroup[c.grade]; } // 학년군마다 점심 자리가 다른 학교(배봉초): 우리 반 학년으로
    src = (B.tables[t] || []).map((r) => [r.from, r.to, r.label, r.kind]);
  }
  if (!src || !src.length) src = BELL_FALLBACK[ci.bell];
  const rows = src.map(([f, t, label, kind]) => {
    const s = toMin(f), e = toMin(t), m = /^(\d+)교시$/.exec(label || '');
    return { kind: kind || 'class', period: m ? +m[1] : null, label, startMin: s, endMin: e, start: fromMin(s), end: fromMin(e) };
  }).filter((r) => r.startMin != null && r.endMin > r.startMin).sort((a, b) => a.startMin - b.startMin);
  if (!date || !B || !B.dayLast) return rows;
  const sp = (B.special || {})[ymd(date).replace(/-/g, '')], last = sp && sp.last ? sp.last : ((B.dayLast[t] || {})[date.getDay()] || 0);
  const endR = last && rows.find((r) => r.kind === 'class' && r.period === last); if (!endR) return rows;
  const out = rows.filter((r) => r.kind !== 'leave' && (r.endMin <= endR.endMin || (r.kind === 'lunch' && r.startMin === endR.endMin)));
  const s = Math.max(...out.map((r) => r.endMin)), e = s + ((B.leave || {}).min || 10);
  return out.concat({ kind: 'leave', period: null, label: (B.leave || {}).label || '하교', startMin: s, endMin: e, start: fromMin(s), end: fromMin(e) });
}

// ───────────────────────── 5) 과목 → 그림 ─────────────────────────
// 이름(나이스, [기] 뗀 값) → 그림 이름(slug). 그림 파일: <iconSets[iconSet]><slug>.png
export const SUBJECTS = {
  // 그림 팀 mapping.json(2026-12-02, 나이스 35과목 + 별칭) 그대로
  '국어': 'korean', '수학': 'math', '사회': 'social', '과학': 'science', '체육': 'pe', '음악': 'music', '미술': 'art', '실과': 'practical_arts',
  '자립생활': 'independent_living', '의사소통': 'communication', '바른생활': 'right_life', '슬기로운생활': 'wise_life', '즐거운생활': 'joyful_life', '진로와 직업': 'career',
  '정보통신활용': 'informatics', '생활영어': 'english', '자율·자치활동': 'creative_activities', '자율활동': 'creative_activities', '동아리활동': 'club',
  '진로활동': 'career_activities', '봉사활동': 'volunteer', '진로탐색활동': 'career_explore', '주제선택활동': 'topic_choice', '예술·체육활동': 'arts_sports', '신체활동': 'movement',
  '보건': 'health', '여가활동': 'leisure', '여가활용': 'leisure', '직업준비': 'work_prep', '직업과 자립': 'work_independence', '기초작업기술Ⅰ': 'basic_work_skills',
  '재활': 'rehab', '외식서비스': 'food_service', '농생명': 'farm', '사무지원': 'office', '영어': 'english', '정보': 'informatics', '창의적 체험활동': 'creative_activities',
  '창체': 'creative_activities', '자율': 'creative_activities', '동아리': 'club', '봉사': 'volunteer', '진로': 'career_activities', '일상생활활동': 'daily_living',
  '일상생활': 'daily_living', '건강': 'health', '보건/건강': 'health', '안전': 'safety', '안전한 생활': 'safety', '도덕': 'moral', '생활': 'moral', '재활/치료': 'rehab',
  '치료': 'rehab', '치료지원': 'rehab', '기초작업기술': 'basic_work_skills', '기초작업기술Ⅱ': 'basic_work_skills', '여가': 'leisure', '공부': 'study',
  // 나이스에 없는 칸(시정표·학급 활동) — 그림은 2026-12-02 최종(식판·스쿨버스·교문·기지개)
  '점심시간': 'lunch', '점심': 'lunch', '쉬는 시간': 'rest', '등교·조회': 'morning', '하교 지도': 'home', '하교': 'home', '방과후': 'after'
};
// 창체(초록 테두리) — 시안 메모: 파랑=과목, 빨강=장소, 연두=창체·방과후
const GREEN = new Set(['creative_activities', 'club', 'career_activities', 'volunteer', 'career_explore', 'topic_choice', 'arts_sports', 'after']);
const DEFAULT_SLUG = 'study'; // mapping.json 의 _default
export function subjectSlug(name) {
  const n = cleanSubject(name);
  if (SUBJECTS[n]) return SUBJECTS[n];
  const k = Object.keys(SUBJECTS).find((s) => n.replace(/\s/g, '') === s.replace(/\s/g, ''));
  return k ? SUBJECTS[k] : DEFAULT_SLUG;
}
/** 과목 그림 묶음: 기기 설정(setIconSet) > WEATHER_CONFIG.subjectIconSet(숨은 스위치) > timetable.iconSet > 'new'(새로 그린 그림, 기본) */
export function iconSet() {
  const v = lsRaw(K.iconSet), cfg = ttCfg(), sets = cfg.iconSets, top = globalThis.WEATHER_CONFIG && globalThis.WEATHER_CONFIG.subjectIconSet;
  return v && sets[v] ? v : (top && sets[top] ? top : (sets[cfg.iconSet] ? cfg.iconSet : 'new'));
}
export function setIconSet(v) { try { if (v) localStorage.setItem(K.iconSet, v); else localStorage.removeItem(K.iconSet); } catch (e) {} emit('jm-tt-data', {}); }
/** 과목 그림 주소 { src, fallback, slug, border:'blue'|'green' } — 그림이 없으면 <img onerror> 에서 fallback(일반 그림)으로 */
export function subjectIcon(name, set) {
  const cfg = ttCfg(), slug = subjectSlug(name), s = set || iconSet();
  const dir = cfg.iconSets[s] || cfg.iconSets.new;
  const newDir = cfg.iconSets.new;
  return {
    slug,
    src: new URL(dir + slug + '.png', BASE).href,
    alt: s !== 'new' ? new URL(newDir + slug + '.png', BASE).href : null, // 카드 그림이 없으면 새 그림으로
    fallback: new URL(cfg.genericIcon, BASE).href,
    border: GREEN.has(slug) ? 'green' : 'blue'
  };
}
/** <img> 에 붙일 onerror 처리(카드 → 새 그림 → 일반 그림) */
export function iconOnError(img) {
  const a = img.dataset.alt, f = img.dataset.fallback;
  if (a && img.src !== a && !img.dataset.triedAlt) { img.dataset.triedAlt = '1'; img.src = a; return; }
  if (f && img.src !== f) { img.src = f; img.onerror = null; }
}

// ───────────────────────── 6) 장소 카드 ─────────────────────────
// 층: 학교 기본표(data/places_base.json) < 우리 반 과목 기본(subjects) < 요일·교시(slots 'w3p2') < 날짜·교시(dates '20261202p2')
// 기본은 아무 장소도 없어요.
// 장소 표(그림 팀 places.json + 사진 팀 places.json, 2026-12-02) — slug = 사진·그림 파일 이름
// 이 학교는 따로 체육관이 없어서 '체육관'은 운동놀이실로, '운동장'은 운동장(중정)으로 가요
export const PLACES = [
  { slug: 'classroom', label: '우리 반 교실', aliases: ['교실', '우리 반', '우리반 교실'] },
  { slug: 'motor_play_room', label: '운동놀이실', aliases: ['체육관', '놀이실', '볼풀'] },
  { slug: 'auditorium', label: '강당', aliases: ['다목적실'] },
  { slug: 'music_room', label: '음악실', aliases: [] },
  { slug: 'art_room', label: '미술실', aliases: [] },
  { slug: 'cafeteria', label: '급식실', aliases: ['식당'] },
  { slug: 'library', label: '도서실', aliases: ['도서관'] },
  { slug: 'computer_room', label: '컴퓨터실', aliases: ['정보실'] },
  { slug: 'courtyard', label: '운동장(중정)', aliases: ['운동장', '중정', '학교 마당', '바깥 놀이', '놀이터'] },
  { slug: 'play_room', label: '종합놀이실', aliases: [] },
  { slug: 'fitness_room', label: '체력단련실', aliases: ['헬스장', '체력실'] },
  { slug: 'dream_cafe', label: '꿈터', aliases: ['직업실습실', '카페', '꿈터 카페'] },
  { slug: 'basic_work_room', label: '기초작업실', aliases: ['작업실'] },
  { slug: 'elem_subject_room', label: '초등교과실', aliases: ['교과실'] },
  { slug: 'vocational_room', label: '직업교과실', aliases: [] },
  { slug: 'home_ec_room', label: '가사실', aliases: ['조리실', '요리실'] },
  { slug: 'health_room', label: '보건실', aliases: [] },
  { slug: 'science_room', label: '과학실', aliases: [] },
  { slug: 'imagination_room', label: '상상체험실', aliases: ['상상체험교실', '실감형 체험교실', 'VR실'] },
  { slug: 'therapy_room', label: '치료실', aliases: ['언어치료실', '감각통합실', '작업치료실', '음악치료실', '미술치료실'] },
  { slug: 'swimming_pool', label: '수영장', aliases: ['생존수영'] },
  { slug: 'outing', label: '체험학습(밖)', aliases: ['현장체험', '현장체험학습', '체험학습', '체험', '산행', '바깥'] }
];
export function placeList() { return ttCfg().places.slice(); }
export function placeSlug(name) { const n = String(name || '').trim(); const p = PLACES.find((x) => x.label === n || x.slug === n) || PLACES.find((x) => x.aliases.indexOf(n) >= 0); return p ? p.slug : ''; }
/** 대표 이름(별칭 → 이름, 모르는 장소는 그대로) */
export function placeLabel(name) { const sl = placeSlug(name); const p = sl && PLACES.find((x) => x.slug === sl); return p ? p.label : String(name || ''); }
let photoSet = null;
/** 학교 장소 사진 목록(img/places/photos/photos.json: { places: { gym: {photo, photoWide, icon} } }) — 없으면 그림만 */
export function loadPlacePhotos() {
  if (photoSet) return Promise.resolve(photoSet);
  const url = new URL(ttCfg().placePhotos + 'photos.json', BASE).href;
  return fetchImpl(url + '?v=' + (globalThis.APP_V || Date.now()), { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((j) => { photoSet = (j && j.places) || {}; return photoSet; });
}
/** 장소 카드 그림 { slug, label, src(사진 있으면 사진 400×400, 없으면 그림), photo, photoWide, icon, alt, fallback } — 모르는 장소는 null
 *  카드: 빨간 테두리(#FF0000) + 사진/그림 + 아래 이름 */
export function placeIcon(name) {
  const slug = placeSlug(name); if (!slug) return null;
  const icon = new URL('img/places/' + slug + '.png', BASE).href;
  const e = photoSet && photoSet[slug];
  const dir = ttCfg().placePhotos;
  const photo = e && e.photo ? new URL(dir + e.photo, BASE).href : null;
  return { slug, label: placeLabel(name), src: photo || icon, photo, photoWide: e && e.photoWide ? new URL(dir + e.photoWide, BASE).href : null, icon, alt: photo ? icon : null, fallback: icon };
}
let baseTable = null, basePromise = null;
export function loadPlacesBase(force) {
  if (baseTable && !force) return Promise.resolve(baseTable);
  if (basePromise && !force) return basePromise;
  const url = new URL(ttCfg().placesBaseUrl, BASE).href;
  basePromise = fetchImpl(url + (url.indexOf('?') < 0 ? '?' : '&') + 'v=' + (globalThis.APP_V || Date.now()), { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : { rows: [] })).catch(() => ({ rows: [] }))
    .then((j) => { baseTable = Array.isArray(j.rows) ? j.rows : []; return baseTable; });
  return basePromise;
}
export function setPlacesBase(rows) { baseTable = Array.isArray(rows) ? rows : []; basePromise = Promise.resolve(baseTable); }
function baseMatch(cls, date, period, subject) {
  if (!baseTable || !cls) return '';
  const wd = date ? date.getDay() : null, wdName = wd != null ? WEEKDAYS[wd] : null;
  let best = null, bestScore = -1;
  baseTable.forEach((r) => {
    const any = (v) => v == null || v === '' || v === '*' || v === '전체';
    let score = 0;
    if (!any(r.course)) { if (courseFromShared(r.course) !== cls.course && r.course !== cls.course) return; score++; }
    if (!any(r.grade)) { if (+r.grade !== cls.grade) return; score++; }
    if (!any(r.classNo)) { if (+r.classNo !== cls.classNo) return; score++; }
    if (!any(r.weekday)) { if (!(r.weekday === wd || r.weekday === wdName || +r.weekday === wd)) return; score += 2; }
    if (!any(r.period)) { if (+r.period !== period) return; score += 2; }
    if (!any(r.subject)) { if (cleanSubject(r.subject) !== cleanSubject(subject)) return; score += 2; }
    if (!r.place) return;
    if (score >= bestScore) { best = r; bestScore = score; }
  });
  return best ? String(best.place) : '';
}
/** 학교 기본표에서만 찾기(반 설정 무시) */
export function basePlace(cls, date, period, subject) { return baseMatch(cls, date, period, cleanSubject(subject)); }
export function getClassPlaces(cls) { const p = lsGet(K.places + classKey(cls)) || {}; return { subjects: p.subjects || {}, slots: p.slots || {}, dates: p.dates || {} }; }
function saveClassPlaces(cls, p) { lsSet(K.places + classKey(cls), p); emit('jm-tt-data', { cls }); }
/** 우리 반 과목 기본 장소(place 가 ''/null 이면 지움) */
export function setSubjectPlace(cls, subject, place) { const p = getClassPlaces(cls); const s = cleanSubject(subject); if (place) p.subjects[s] = place; else delete p.subjects[s]; saveClassPlaces(cls, p); }
/** 요일(1=월…5=금)·교시 장소. place 가 '-' 면 '이 칸은 장소 없음'(아래 층을 가려요), ''/null 이면 지움 */
export function setSlotPlace(cls, weekday, period, place) { const p = getClassPlaces(cls); const k = 'w' + weekday + 'p' + period; if (place) p.slots[k] = place; else delete p.slots[k]; saveClassPlaces(cls, p); }
/** 특정 날짜·교시 장소(그날만). 지난 날짜는 저장할 때 정리해요 */
export function setDatePlace(cls, date, period, place) {
  const p = getClassPlaces(cls); const k = (typeof date === 'string' ? date : ymd(date)) + 'p' + period;
  if (place) p.dates[k] = place; else delete p.dates[k];
  const lim = ymd(addDays(now(), -7)); Object.keys(p.dates).forEach((x) => { if (x.slice(0, 8) < lim) delete p.dates[x]; });
  saveClassPlaces(cls, p);
}
/** 장소 정하기: 날짜·교시 > 요일·교시 > 과목 기본 > 학교 기본표 > 없음. → { place, from:'date'|'slot'|'subject'|'base'|'' } */
export function placeFor(cls, date, period, subject) {
  if (!cls) return { place: '', from: '' };
  const p = getClassPlaces(cls), d = date ? ymd(date) : '', wd = date ? date.getDay() : 0;
  const pick = (v, from) => (v === '-' ? { place: '', from } : { place: v, from });
  if (d && p.dates[d + 'p' + period]) return pick(p.dates[d + 'p' + period], 'date');
  if (wd && p.slots['w' + wd + 'p' + period]) return pick(p.slots['w' + wd + 'p' + period], 'slot');
  const s = cleanSubject(subject);
  if (s && p.subjects[s]) return pick(p.subjects[s], 'subject');
  const b = baseMatch(cls, date, period, s);
  return b ? { place: b, from: 'base' } : { place: '', from: '' };
}

// ───────────────────────── 하루 보기 · 지금 교시 ─────────────────────────
/** 하루 줄 만들기: 시정표 + 과목 → [{ kind:'class'|'lunch'|'arrive'|'leave', period, label, subject, icon, place, placeFrom, start, end, startMin, endMin }] */
export function buildDay(cls, date, subjects, opts) {
  const o = opts || {};
  const T = bellTable(cls ? cls.course : '초등');
  const cells = o.noOverrides ? (subjects || []).map((x) => (typeof x === 'object' && x ? x : { subject: cleanSubject(x), source: o.source || 'neis', neis: cleanSubject(x) })) : mergeCells(cls, date, subjects, o.source || (cls && courseInfo(cls.course) && courseInfo(cls.course).manual ? 'manual' : 'neis'));
  const list = cells.map((c) => (c && !c.removed ? c.subject : ''));
  let last = 0; cells.forEach((c, i) => { if (c && (c.subject || (o.includeRemoved && c.removed))) last = i + 1; });
  const classRow = (cl, d, r) => cellRow(cl, d, r, cells[r.period - 1], o);
  const rows = [];
  let lastClass = null;
  T.forEach((r) => {
    if (r.kind === 'class') {
      lastClass = r;
      if (!r.period || r.period > last) return;
      const row = classRow(cls, date, r);
      if (row.subject || (o.includeRemoved && row.removed)) rows.push(row);
    } else if (r.kind === 'lunch') {
      if (!last) return;
      rows.push(Object.assign({}, r, { subject: '점심', icon: subjectIcon('점심시간'), place: o.lunchPlace != null ? o.lunchPlace : (placeFor(cls, date, 0, '점심').place || ''), placeFrom: '' }));
    } else if (o.withEdges && last) rows.push(Object.assign({}, r, { subject: r.label, icon: subjectIcon(r.label), place: '' }));
  });
  // 시정표보다 교시가 많으면(7교시 등) 마지막 교시 뒤로 50분 간격으로 붙여요
  if (lastClass && last > lastClass.period) {
    for (let p = lastClass.period + 1; p <= last; p++) {
      const s0 = lastClass.endMin + 10 + (p - lastClass.period - 1) * 50;
      const r = { kind: 'class', period: p, label: p + '교시', startMin: s0, endMin: s0 + 40, start: fromMin(s0), end: fromMin(s0 + 40) };
      const leave = rows.findIndex((x) => x.kind === 'leave'); const row = classRow(cls, date, r);
      if (!row.subject && !(o.includeRemoved && row.removed)) continue;
      if (leave >= 0) rows.splice(leave, 0, row); else rows.push(row);
    }
  }
  return rows;
}
function cellRow(cls, date, r, c, o) {
  c = c || { subject: '', source: '', neis: '' };
  const s = c.removed ? '' : (c.subject || '');
  let pl = s ? placeFor(cls, date, r.period, s) : { place: '', from: '' };
  if (s && c.place) pl = { place: c.place === '-' ? '' : c.place, from: c.source }; // 고친 칸에 적은 장소가 가장 먼저
  if (pl.place) pl.place = placeLabel(pl.place);
  return Object.assign({}, r, {
    subject: s, icon: s ? subjectIcon(s) : null, place: pl.place, placeFrom: pl.from, placeIcon: pl.place ? placeIcon(pl.place) : null,
    source: c.source || '', neisSubject: c.neis || '', edited: c.source === 'weekly' || c.source === 'date', removed: !!c.removed, note: c.note || ''
  });
}
/** 각 줄의 상태 'past'|'now'|'next'|'later' 를 붙여 돌려줘요(시각 now 기준, 날짜가 오늘이 아니면 모두 'later' 또는 'past') */
export function markRows(rows, at, date) {
  const t = at || now();
  const sameDay = !date || ymd(date) === ymd(t);
  const m = t.getHours() * 60 + t.getMinutes();
  let nextDone = false;
  return rows.map((r) => {
    let st;
    if (!sameDay) st = date && ymd(date) < ymd(t) ? 'past' : 'later';
    else if (m >= r.endMin) st = 'past';
    else if (m >= r.startMin) st = 'now';
    else if (!nextDone) { st = 'next'; nextDone = true; }
    else st = 'later';
    if (st === 'now') nextDone = false; // '지금' 바로 뒤 줄이 '다음'
    return Object.assign({}, r, { state: st });
  });
}
/** 지금 진행 중인 줄(수업·점심). 쉬는 시간·수업 전후면 null */
export function currentPeriod(rows, at) { const t = at || now(), m = t.getHours() * 60 + t.getMinutes(); return (rows || []).find((r) => (r.kind === 'class' || r.kind === 'lunch') && m >= r.startMin && m < r.endMin) || null; }
/** 다음에 시작할 수업 줄(점심 제외) */
export function nextPeriod(rows, at) { const t = at || now(), m = t.getHours() * 60 + t.getMinutes(); return (rows || []).find((r) => r.kind === 'class' && r.startMin > m) || null; }
/** 하루 상태: 'before'(첫 줄 전) | 'class' | 'lunch' | 'break' | 'after' | 'empty' */
export function dayPhase(rows, at) {
  if (!rows || !rows.length) return 'empty';
  const t = at || now(), m = t.getHours() * 60 + t.getMinutes();
  const cur = currentPeriod(rows, t);
  if (cur) return cur.kind === 'lunch' ? 'lunch' : 'class';
  if (m < rows[0].startMin) return 'before';
  if (m >= rows[rows.length - 1].endMin) return 'after';
  return 'break';
}

/**
 * 하루 시간표 한 번에(상황판 팝업·페이지 공통).
 * opts.isOffDay(date) → 쉬는 날 이름(''이면 수업일). 상황판은 Bell.isOffDay(학사일정 반영)를 넘겨요. 없으면 주말만.
 * → { cls, date, ymd, off, rows, empty, source, stale }
 */
export async function getDay(cls, date, opts) {
  const o = opts || {};
  cls = cls || getClass();
  const d = date || now();
  const off = offName(d, o);
  if (!cls) return { cls: null, date: d, ymd: ymd(d), off, rows: [], empty: true, source: 'none' };
  await Promise.all([loadPlacesBase(), loadPlacePhotos()]);
  if (off && !hasDateOverrides(cls, d)) return { cls, date: d, ymd: ymd(d), off, rows: [], empty: true, source: 'off' };
  const w = await getWeek(cls, d, o);
  const subjects = w.days[ymd(d)] || [];
  const rows = buildDay(cls, d, subjects, o);
  return { cls, date: d, ymd: ymd(d), off: '', rows, empty: !rows.length, source: w.source, stale: w.source === 'stale' || w.source === 'error', error: w.error };
}
function offName(d, o) { if (o.isOffDay) { try { return o.isOffDay(d) || ''; } catch (e) {} } const wd = d.getDay(); return wd === 0 || wd === 6 ? '주말' : ''; }
/** 다음 수업일(내일부터 최대 21일) → getDay 결과(없으면 null) */
export async function nextSchoolDay(cls, from, opts) {
  const o = opts || {};
  for (let i = 1; i <= 21; i++) {
    const d = addDays(from || now(), i);
    if (offName(d, o)) continue;
    const r = await getDay(cls, d, o);
    if (!r.empty) return r;
  }
  return null;
}
// ───────────────────────── 교과 선생님: 「오늘 내 수업」 ─────────────────────────
// 교과 선생님 설정(js/class-user.js: { course, subject, grades:[…] })으로, 고른 과정·학년의 반마다 나이스 시간표(반·주 6시간 캐시)를
// 받아 그 교과가 든 교시를 거꾸로 찾아요. 반마다 부르기가 필요해서 한 번에 두 반씩만 불러요(캐시가 있으면 부르지 않아요).
/** 과목 이름이 같은지(띄어쓰기 무시, 그림이 같은 별칭도 같은 과목: 진로와 직업 = 진로와직업, 정보 = 정보통신활용) */
export function subjectMatch(a, b) {
  const n = (s) => cleanSubject(s).replace(/\s/g, '');
  if (!n(a) || !n(b)) return false;
  if (n(a) === n(b)) return true;
  const sa = subjectSlug(a), sb = subjectSlug(b);
  return sa !== DEFAULT_SLUG && sa === sb;
}
/** 교과 선생님의 반 목록 → [{course, grade, classNo}] (반 목록은 getClassList 캐시·기본값) */
export async function subjectClasses(subj, opts) {
  const ci = subj && courseInfo(subj.course); if (!ci) return [];
  const list = await getClassList(opts && opts.cacheOnly ? { cacheOnly: true } : {});
  const out = [];
  (subj.grades || []).forEach((g) => ((list[ci.id] && list[ci.id][g]) || []).forEach((n) => out.push({ course: ci.id, grade: +g, classNo: +n, nickname: '' })));
  return out;
}
/**
 * 하루 「내 수업」 → { date, ymd, off, lessons:[{ period, start, end, startMin, endMin, subject, icon, cls, label, state? }], classes, errors, stale, empty }
 * opts: { isOffDay, cacheOnly }
 */
export async function myLessons(subj, date, opts) {
  const o = opts || {}, d = date || now();
  const classes = await subjectClasses(subj, o);
  const off = offName(d, o);
  const base = { date: d, ymd: ymd(d), off, lessons: [], classes, errors: 0, stale: 0, empty: true };
  if (!classes.length || off) return base;
  const out = [];
  let i = 0;
  async function worker() {
    while (i < classes.length) {
      const c = classes[i++];
      const w = await getWeek(c, d, o);
      if (w.source === 'error') base.errors++;
      if (w.source === 'stale') base.stale++;
      buildDay(c, d, w.days[ymd(d)] || [], { noOverrides: true }).forEach((r) => {
        if (r.kind === 'class' && subjectMatch(r.subject, subj.subject)) out.push(Object.assign({}, r, { cls: c, label: formatClassLabel(c) }));
      });
    }
  }
  await Promise.all([worker(), worker()]);
  out.sort((a, b) => a.startMin - b.startMin || a.label.localeCompare(b.label));
  base.lessons = out; base.empty = !out.length;
  return base;
}
/** 다음 수업 있는 날(내일부터 최대 14일) → myLessons 결과 | null */
export async function nextLessonDay(subj, from, opts) {
  const o = opts || {};
  for (let k = 1; k <= 14; k++) {
    const d = addDays(from || now(), k);
    if (offName(d, o)) continue;
    const r = await myLessons(subj, d, o);
    if (r.lessons.length) return r;
  }
  return null;
}
/** 이 기기에 받아 둔 시간표(캐시)에서 그 과정의 과목 이름을 모아요(많이 나온 순) — 교과 고르기 목록용 */
export function cachedSubjects(course) {
  const ci = courseInfo(course); if (!ci) return [];
  const cnt = {};
  try {
    for (let k = 0; k < localStorage.length; k++) {
      const key = localStorage.key(k);
      if (!key || key.indexOf(K.week + ci.id + '-') !== 0) continue;
      const v = lsGet(key); if (!v || !v.days) continue;
      Object.keys(v.days).forEach((d) => (v.days[d] || []).forEach((s) => { s = cleanSubject(s); if (s) cnt[s] = (cnt[s] || 0) + 1; }));
    }
  } catch (e) {}
  if (ci.manual) { try { for (let k = 0; k < localStorage.length; k++) { const key = localStorage.key(k); if (key && key.indexOf(K.manual + ci.id + '-') === 0) { const m = lsGet(key); Object.values((m && m.days) || {}).forEach((a) => (a || []).forEach((s) => { s = cleanSubject(s); if (s) cnt[s] = (cnt[s] || 0) + 1; })); } } } catch (e) {} }
  return Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || a.localeCompare(b));
}
/** 한 주(월~금) 보기 → [{ date, ymd, off, rows }] (페이지용) */
export async function getWeekView(cls, anyDay, opts) {
  const o = opts || {};
  cls = cls || getClass();
  await Promise.all([loadPlacesBase(), loadPlacePhotos()]);
  const w = await getWeek(cls, anyDay || now(), o);
  return {
    cls, monday: w.monday, source: w.source,
    days: weekDates(anyDay || now()).map((d) => { const off = hasDateOverrides(cls, d) ? '' : offName(d, o); return { date: d, ymd: ymd(d), off, rows: off ? [] : buildDay(cls, d, w.days[ymd(d)] || [], o) }; })
  };
}
/** 지금 줄(캐시만 보는 동기 함수) → { cls, row } | null  (row: 수업·점심 줄) */
export function currentRowSync(at) {
  const cls = getClass(); if (!cls) return null;
  const t = at || now();
  let days;
  if (courseInfo(cls.course).manual) { const m = getManual(cls); const a = m.days[t.getDay()]; days = a ? { [ymd(t)]: a } : {}; }
  else { const c = lsGet(K.week + classKey(cls) + '.' + ymd(mondayOf(t))); days = c ? c.days : null; }
  if (!days) return null;
  const row = currentPeriod(buildDay(cls, t, days[ymd(t)] || []), t);
  return row ? { cls, row } : null;
}
/** 상황판 네온 간판용 짧은 글: '초등 2교시 · 국어' (반이 없거나 자료가 없으면 null) — 동기(캐시만) */
export function neonLabelSync(at, courseLabel) {
  const cls = getClass(); if (!cls) return null;
  const t = at || now();
  const mon = ymd(mondayOf(t));
  let days;
  if (courseInfo(cls.course).manual) { const m = getManual(cls); const a = m.days[t.getDay()]; days = a ? { [ymd(t)]: a } : {}; }
  else { const c = lsGet(K.week + classKey(cls) + '.' + mon); days = c ? c.days : null; }
  if (!days) return null;
  const rows = buildDay(cls, t, days[ymd(t)] || []);
  const cur = currentPeriod(rows, t);
  if (!cur || cur.kind !== 'class' || !cur.subject) return null;
  return (courseLabel ? courseLabel + ' ' : '') + cur.period + '교시 · ' + cur.subject;
}
/** 음성 안내 문장 */
export function speechFor(day, at) {
  if (!day || !day.rows || !day.rows.length) return '';
  const cls = day.rows.filter((r) => r.kind === 'class' && r.subject);
  let s = (day.ymd === ymd(at || now()) ? '오늘' : dateLabel(day.date) + '에는') + ' ' + cls.map((r) => r.period + '교시 ' + r.subject).join(', ') + ' 공부를 해요.';
  const cur = currentPeriod(day.rows, at);
  if (day.ymd === ymd(at || now()) && cur) s += ' 지금은 ' + (cur.kind === 'lunch' ? '점심시간이에요.' : cur.subject + ' 시간이에요.');
  return s;
}

// ───────────────────────── 7) 시간표 고치기(덮어쓰기 층) ─────────────────────────
// 나이스와 실제가 다를 때 선생님이 고쳐요. 순서: 그날만(date) > 매주(weekly) > 나이스(neis)·직접 입력(manual)
// 저장(반마다, 이 기기): { weekly: { 'w3p2': {subject, place?, note?, remove?} }, dates: { '20261202p2': {…} }, updatedAt }
//   remove:true = 그 칸 수업 없음(예: 하교·행사로 빠짐) · 나이스보다 뒤 교시(7교시 등)를 넣으면 교시가 늘어요
//   place 는 그 칸에만 쓰는 장소('-' = 장소 없음). 고친 칸의 원래 나이스 과목은 row.neisSubject 로 남아요(되돌리기용)
export function parseClassKey(k) {
  if (k && typeof k === 'object') return k.course ? { course: k.course, grade: +k.grade, classNo: +k.classNo, nickname: k.nickname || '' } : null;
  const m = /^(초등|중학|고등|전공과)-(\d+)-(\d+)$/.exec(String(k || ''));
  return m ? { course: m[1], grade: +m[2], classNo: +m[3], nickname: '' } : null;
}
function ckey(c) { const x = parseClassKey(c) || getClass(); return x ? classKey(x) : ''; }
function getOvr(c) { const v = lsGet(K.ovr + ckey(c)); return { weekly: (v && v.weekly) || {}, dates: (v && v.dates) || {}, updatedAt: (v && v.updatedAt) || 0 }; }
function putOvr(c, v, quiet) {
  const lim = ymd(addDays(now(), -14)); Object.keys(v.dates).forEach((k) => { if (k.slice(0, 8) < lim) delete v.dates[k]; }); // 2주 지난 '그날만'은 정리
  v.updatedAt = Date.now();
  lsSet(K.ovr + ckey(c), Object.keys(v.weekly).length || Object.keys(v.dates).length ? v : null);
  if (!quiet) { emit('jm-tt-data', { cls: parseClassKey(c), overrides: true }); autoPush(c); }
}
function hasDateOverrides(c, d) { const v = getOvr(c), y = ymd(d); return Object.keys(v.dates).some((k) => k.slice(0, 8) === y && !v.dates[k].remove); }
/** 나이스(또는 직접 입력) 과목 배열 + 덮어쓰기 → 칸 배열 [{ subject, source:'neis'|'manual'|'weekly'|'date', neis, note, place, removed }] */
export function mergeCells(c, date, base, baseSource) {
  const cells = (base || []).map((x) => { const sub = cleanSubject(typeof x === 'object' && x ? x.subject : x); return { subject: sub, source: sub ? (baseSource || 'neis') : '', neis: sub }; });
  if (!date || !c) return cells;
  const v = getOvr(c), wd = date.getDay(), y = ymd(date);
  const apply = (p, ov, src) => {
    const i = p - 1; while (cells.length <= i) cells.push({ subject: '', source: '', neis: '' });
    const cur = cells[i];
    cells[i] = { subject: ov.remove ? '' : cleanSubject(ov.subject || cur.subject), source: src, neis: cur.neis, note: ov.note || '', place: ov.place || '', removed: !!ov.remove };
  };
  Object.keys(v.weekly).forEach((k) => { const m = /^w(\d)p(\d+)$/.exec(k); if (m && +m[1] === wd) apply(+m[2], v.weekly[k], 'weekly'); });
  Object.keys(v.dates).forEach((k) => { const m = /^(\d{8})p(\d+)$/.exec(k); if (m && m[1] === y) apply(+m[2], v.dates[k], 'date'); });
  return cells;
}
/**
 * 고치기 저장. { classKey, scope:'weekly'|'date', weekday(1~5)|date('YYYYMMDD'|Date), period, subject, place?, note?, remove? }
 * subject 는 과목 목록(subjectChoices) 또는 아무 글(새 과목은 기본 그림)
 */
export function setOverride(o) {
  const c = o.classKey || o.cls || getClass(); if (!ckey(c)) throw new Error('반이 없어요');
  const p = +o.period; if (!(p >= 1 && p <= 9)) throw new Error('교시는 1~9');
  const v = getOvr(c);
  const rec = {}; if (o.remove) rec.remove = true; else { rec.subject = cleanSubject(o.subject).slice(0, 20); if (!rec.subject) throw new Error('과목을 적어 주세요'); }
  if (o.place) rec.place = String(o.place).slice(0, 20); if (o.note) rec.note = String(o.note).slice(0, 60);
  if (o.scope === 'date') { const d = typeof o.date === 'string' ? o.date : ymd(o.date); if (!/^\d{8}$/.test(d)) throw new Error('날짜(YYYYMMDD)'); v.dates[d + 'p' + p] = rec; }
  else { const w = +o.weekday; if (!(w >= 1 && w <= 5)) throw new Error('요일은 1(월)~5(금)'); v.weekly['w' + w + 'p' + p] = rec; }
  putOvr(c, v);
  return rec;
}
/** 고친 칸 지우기(= 나이스대로 되돌리기). scope 를 빼면 그 칸의 매주·그날 둘 다(date 가 있을 때) */
export function clearOverride(o) {
  const c = o.classKey || o.cls || getClass(); const v = getOvr(c); const p = +o.period;
  const d = o.date ? (typeof o.date === 'string' ? o.date : ymd(o.date)) : null;
  const w = o.weekday != null ? +o.weekday : (d ? parseYmd(d).getDay() : null);
  if ((o.scope === 'date' || !o.scope) && d) delete v.dates[d + 'p' + p];
  if ((o.scope === 'weekly' || !o.scope) && w != null) delete v.weekly['w' + w + 'p' + p];
  putOvr(c, v);
}
export function clearAllOverrides(c) { putOvr(c || getClass(), { weekly: {}, dates: {} }); }
/** 고친 칸 목록 → [{ scope, weekday?, date?, period, subject?, place?, note?, remove? }] */
export function listOverrides(c) {
  const v = getOvr(c || getClass()), out = [];
  Object.keys(v.weekly).forEach((k) => { const m = /^w(\d)p(\d+)$/.exec(k); if (m) out.push(Object.assign({ scope: 'weekly', weekday: +m[1], period: +m[2] }, v.weekly[k])); });
  Object.keys(v.dates).sort().forEach((k) => { const m = /^(\d{8})p(\d+)$/.exec(k); if (m) out.push(Object.assign({ scope: 'date', date: m[1], period: +m[2] }, v.dates[k])); });
  return out.sort((a, b) => (a.scope === b.scope ? 0 : a.scope === 'weekly' ? -1 : 1) || (a.weekday || 0) - (b.weekday || 0) || String(a.date || '').localeCompare(String(b.date || '')) || a.period - b.period);
}
/** 과목 고르기 목록(그림 표의 모든 과목, 같은 그림의 별칭은 대표 이름 하나) + 자유 글 가능 */
export function subjectChoices() {
  const seen = new Set(), out = [];
  Object.keys(SUBJECTS).forEach((n) => { const sl = SUBJECTS[n]; if (['lunch', 'rest', 'morning', 'home', 'after'].indexOf(sl) >= 0) return; if (seen.has(sl)) return; seen.add(sl); out.push({ name: n, slug: sl, icon: subjectIcon(n) }); });
  return out;
}
/**
 * 기간의 합친 시간표(페이지·학습지·PPT 공통). classKey: '초등-6-1' 또는 {course,grade,classNo} 또는 null(이 기기 반)
 * range: { from, to } (Date 또는 'YYYYMMDD', 기본 이번 주 월~금), opts: { isOffDay, includeRemoved(기본 true) }
 * → { cls, days:[{ date, ymd, off, rows }] }  rows[i].source = 'neis'|'manual'|'weekly'|'date', neisSubject, edited, removed, note
 */
export async function getTimetable(classKeyOrCls, range, opts) {
  const o = Object.assign({ includeRemoved: true }, opts || {});
  const cls = parseClassKey(classKeyOrCls) || getClass(); if (!cls) return { cls: null, days: [] };
  const toD = (x) => (x instanceof Date ? x : parseYmd(x));
  const r = range || {}, wk = weekDates(now());
  const from = r.from ? toD(r.from) : wk[0], to = r.to ? toD(r.to) : wk[4];
  await Promise.all([loadPlacesBase(), loadPlacePhotos()]);
  const days = [], weeks = {};
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (d.getDay() === 0 || d.getDay() === 6) { if (!hasDateOverrides(cls, d)) continue; }
    const mon = ymd(mondayOf(d));
    if (!weeks[mon]) weeks[mon] = await getWeek(cls, d, o);
    const off = hasDateOverrides(cls, d) ? '' : offName(d, o);
    days.push({ date: d, ymd: ymd(d), off, source: weeks[mon].source, rows: off ? [] : buildDay(cls, d, weeks[mon].days[ymd(d)] || [], o) });
  }
  return { cls, days };
}

// ── 다른 기기로 옮기기(파일·QR 글) ──
/** 이 기기의 시간표 설정(고치기·장소·전공과 입력)을 JSON 글로. classKey 를 주면 그 반만 */
export function exportOverrides(c) {
  const keys = c ? [ckey(c)] : allClassKeys();
  const data = {};
  keys.forEach((k) => { const o = lsGet(K.ovr + k), p = lsGet(K.places + k), m = lsGet(K.manual + k); if (o || p || m) data[k] = { overrides: o || undefined, places: p || undefined, manual: m || undefined }; });
  return JSON.stringify({ kind: 'jm-timetable-settings', v: 1, school: SCHOOL.code, at: new Date().toISOString(), classes: data });
}
/** exportOverrides 글 받아 넣기 → 넣은 반 수. opts.replace=true 면 그 반 설정을 통째로 바꿔요(기본: 칸마다 합치기) */
export function importOverrides(json, opts) {
  const j = typeof json === 'string' ? JSON.parse(json) : json;
  if (!j || j.kind !== 'jm-timetable-settings' || !j.classes) throw new Error('시간표 설정 파일이 아니에요');
  let n = 0;
  Object.keys(j.classes).forEach((k) => {
    if (!parseClassKey(k)) return; const x = j.classes[k]; n++;
    if (x.overrides) { const cur = opts && opts.replace ? { weekly: {}, dates: {} } : getOvr(k); Object.assign(cur.weekly, x.overrides.weekly || {}); Object.assign(cur.dates, x.overrides.dates || {}); putOvr(k, cur, true); }
    if (x.places) { const cur = opts && opts.replace ? {} : (lsGet(K.places + k) || {}); ['subjects', 'slots', 'dates'].forEach((f) => { cur[f] = Object.assign({}, cur[f] || {}, x.places[f] || {}); }); lsSet(K.places + k, cur); }
    if (x.manual && x.manual.days) lsSet(K.manual + k, x.manual);
  });
  emit('jm-tt-data', { imported: n });
  return n;
}
function allClassKeys() {
  const out = new Set();
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i) || ''; [K.ovr, K.places, K.manual].forEach((pre) => { if (k.indexOf(pre) === 0) out.add(k.slice(pre.length)); }); } } catch (e) {}
  return [...out].filter((k) => parseClassKey(k));
}

// ── 여러 기기 함께 쓰기(선택): 정문 소식 Apps Script 웹 앱의 ttGet / ttSet (교사·관리자 비밀번호) ──
// 웹 앱 주소·교사 비밀번호는 상황판 설정(notices.js)이 이 기기에 저장한 값을 같이 써요. 웹 앱을 다시 배포한 뒤에만 동작(DEPLOY.md).
let syncCfg = null;
/** 함께 쓰기 켜기: setSync({ url, pin, auto:true }) — url/pin 을 빼면 상황판 설정 값. setSync(null) = 끄기 */
export function setSync(cfg) { syncCfg = cfg ? Object.assign({ auto: true }, cfg) : null; }
function syncUrlPin() {
  const url = (syncCfg && syncCfg.url) || lsRaw(LS + 'notices.api') || (globalThis.WEATHER_CONFIG && globalThis.WEATHER_CONFIG.notices && globalThis.WEATHER_CONFIG.notices.apiUrl) || '';
  const NVp = globalThis.Notices && globalThis.Notices.teacherPin; // 교사용 비밀번호는 탭이 열린 동안만 기억(notices.js)
  const pin = (syncCfg && syncCfg.pin) || (NVp ? NVp() : lsRaw(LS + 'notices.tpin')) || '';
  return /^https:\/\//.test(url) && pin ? { url, pin } : null;
}
function classBundle(k) { return { overrides: lsGet(K.ovr + k) || null, places: lsGet(K.places + k) || null, manual: lsGet(K.manual + k) || null }; }
/** 웹 앱에서 받아 이 기기에 넣기(웹 앱 쪽이 더 새것일 때만) → { ok, updated } */
export async function syncPull(c) {
  const up = syncUrlPin(); if (!up) return { ok: false, error: 'nosync' };
  const k = ckey(c);
  // 상황판 안에서는 Notices.get 이 비밀번호를 주소 대신 본문(POST)으로 보내요(옛 서버면 예전처럼 GET, js/notices.js pinGet). 그 밖(시험·다른 페이지)은 예전 그대로예요.
  const NVg = globalThis.Notices && globalThis.Notices.get;
  let j;
  if (typeof NVg === 'function') j = await NVg({ action: 'ttGet', cls: k, pin: up.pin }, up.url);
  else {
    const r = await fetchImpl(up.url + (up.url.indexOf('?') < 0 ? '?' : '&') + 'action=ttGet&cls=' + encodeURIComponent(k) + '&pin=' + encodeURIComponent(up.pin), { cache: 'no-cache' });
    j = await r.json();
  }
  if (!j || !j.ok) return { ok: false, error: (j && j.error) || 'server', message: j && j.message };
  const remote = j.data || {}, localAt = getOvr(k).updatedAt || 0;
  if (remote.overrides && (remote.overrides.updatedAt || 0) > localAt) { lsSet(K.ovr + k, remote.overrides); if (remote.places) lsSet(K.places + k, remote.places); if (remote.manual) lsSet(K.manual + k, remote.manual); emit('jm-tt-data', { synced: k }); return { ok: true, updated: true }; }
  return { ok: true, updated: false };
}
/** 이 기기 설정을 웹 앱에 올리기 */
export async function syncPush(c) {
  const up = syncUrlPin(); if (!up) return { ok: false, error: 'nosync' };
  const k = ckey(c);
  const r = await fetchImpl(up.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'ttSet', pin: up.pin, cls: k, data: classBundle(k) }) });
  const j = await r.json().catch(() => ({ ok: false }));
  return j && j.ok ? { ok: true } : { ok: false, error: (j && j.error) || 'server', message: j && j.message };
}
function autoPush(c) { if (syncCfg && syncCfg.auto && syncUrlPin()) syncPush(c).catch((e) => console.warn('[시간표] 함께 쓰기', e)); }
/** 시간표가 바뀔 때(고치기·장소·직접 입력·가져오기) 부르기 → 해제 함수 */
export function onTimetableChange(cb) { const h = (e) => cb(e && e.detail); globalThis.addEventListener('jm-timetable-changed', h); return () => globalThis.removeEventListener('jm-timetable-changed', h); }
