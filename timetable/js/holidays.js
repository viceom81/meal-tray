// holidays.js — 쉬는 날(방학·공휴일·휴업일): 나이스 학사일정(SchoolSchedule)을 '보고 있는 주'에 맞춰 달마다 받아 둬요.
// - 달마다 이 브라우저에 보관(이번 달·앞으로: 12시간, 지난 달: 7일)
// - 방학: '…방학'(방학식 빼고)으로 시작한 날부터 다음 '개학·개학식·시업식·입학식' 전날까지 평일을 모두 쉬는 날로
// - 하루짜리: 공휴일·휴업일(재량휴업일 등)·대체공휴일·개교기념일 (…식 으로 끝나는 행사는 수업하는 날)
import { TT } from './core.js';
import { ymd, toDate, addDays } from './util.js';

const API = 'https://open.neis.go.kr/hub/SchoolSchedule';
const LS = 'jm-weather.tt.sched.';
const months = new Map();   // 'course|YYYYMM' → Promise<rows>
let events = new Map();     // ymd → [{name, kind}]
let offMap = new Map();     // ymd → 쉬는 날 이름
let courseNeis = '';

const pad = n => String(n).padStart(2, '0');
const ymOf = s => s.slice(0, 6);
const ymAdd = (ym, n) => { const d = new Date(+ym.slice(0, 4), +ym.slice(4, 6) - 1 + n, 1); return d.getFullYear() + pad(d.getMonth() + 1); };
const lastDay = ym => new Date(+ym.slice(0, 4), +ym.slice(4, 6), 0).getDate();

async function call(from, to, course) {
  if (TT.SCHOOL.closed) throw new Error('school-closed'); // 학교 코드를 못 읽은 학교: 정문 값으로 돌아가지 않고 요청하지 않아요
  const q = { Type: 'json', pIndex: 1, pSize: 100, ATPT_OFCDC_SC_CODE: TT.SCHOOL.atpt, SD_SCHUL_CODE: TT.SCHOOL.code, AA_FROM_YMD: from, AA_TO_YMD: to };
  if (course) q.SCHUL_CRSE_SC_NM = course;
  const key = TT.neisKey ? TT.neisKey() : ''; if (key) q.KEY = key;
  const url = API + '?' + Object.keys(q).map(k => k + '=' + encodeURIComponent(q[k])).join('&');
  const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error('NEIS ' + r.status);
  const j = await r.json(), s = j.SchoolSchedule;
  if (!s) { if (j.RESULT && j.RESULT.CODE === 'INFO-200') return { total: 0, rows: [] }; throw new Error('NEIS ' + ((j.RESULT && j.RESULT.CODE) || '?')); }
  return { total: +s[0].head[0].list_total_count || 0, rows: (s[1] && s[1].row) || [] };
}
// 열쇠 없는(샘플) 모드는 5줄까지만 와서, 많으면 기간을 반으로 나눠 다시 불러요
async function range(from, to, course, depth = 0) {
  const r = await call(from, to, course);
  if (r.rows.length >= r.total || from === to || depth > 8) return r.rows;
  const span = Math.round((toDate(to) - toDate(from)) / 864e5);
  const mid = addDays(from, Math.floor(span / 2)), next = addDays(mid, 1);
  return (await range(from, mid, course, depth + 1)).concat(await range(next, to, course, depth + 1));
}
function loadMonth(ym, course) {
  const k = course + '|' + ym;
  if (months.has(k)) return months.get(k);
  const p = (async () => {
    const now = ymd(TT.now()), past = ym < ymOf(now);
    try { const c = JSON.parse(localStorage.getItem(LS + k) || 'null'); if (c && Date.now() - c.at < (past ? 7 * 864e5 : 12 * 3600e3)) return c.rows; } catch (e) {}
    const from = ym + '01', to = ym + pad(lastDay(ym));
    let rows = await range(from, to, course);
    if (!rows.length && course) rows = await range(from, to, ''); // 그 과정 일정이 없으면 학교 전체
    rows = rows.map(r => ({ ymd: r.AA_YMD, name: String(r.EVENT_NM || '').trim(), kind: r.SBTR_DD_SC_NM || '' })).filter(r => r.name && !/토요휴업일/.test(r.name));
    try { localStorage.setItem(LS + k, JSON.stringify({ at: Date.now(), rows })); } catch (e) {}
    return rows;
  })().catch(e => { months.delete(k); throw e; });
  months.set(k, p);
  return p;
}

const isCeremony = n => /식$/.test(n);                       // 방학식·종업식·개학식… = 수업하는 날
const isVacation = n => /방학/.test(n) && !isCeremony(n);
const isReopen = n => /개학|시업식|입학식/.test(n);
const isDayOff = (n, k) => !isCeremony(n) && (/휴업|공휴/.test(k) || /휴업|휴일|공휴|대체|개교기념|방학/.test(n));

function rebuild() {
  offMap = new Map();
  const days = [...events.keys()].sort();
  days.forEach(d => events.get(d).forEach(e => { if (isDayOff(e.name, e.kind) && !offMap.has(d)) offMap.set(d, e.name); }));
  // 방학: 시작한 날부터 다음 개학(식) 전날까지
  days.forEach(d => events.get(d).forEach(e => {
    if (!isVacation(e.name)) return;
    const end = days.find(x => x > d && events.get(x).some(v => isReopen(v.name)));
    const stop = end || addDays(d, 70); // 개학을 못 찾으면 70일까지만
    const label = e.name.replace(/\s*(시작|첫날)$/, '');
    for (let x = d; x < stop; x = addDays(x, 1)) { const wd = toDate(x).getDay(); if (wd && wd < 6 && !offMap.has(x)) offMap.set(x, label); }
  }));
}

/** 보고 있는 주에 필요한 달(앞뒤 달 포함)을 받아 두기. 방학이 이어지면 개학이 보일 때까지 2달 더 */
export async function ensureWeek(monYmd, cls) {
  const ci = cls && TT.courseInfo(cls.course);
  const course = ci ? ci.neis : '';
  if (course !== courseNeis) { courseNeis = course; events = new Map(); offMap = new Map(); }
  const ym0 = ymOf(monYmd), ym1 = ymOf(addDays(monYmd, 4));
  const want = [...new Set([ymAdd(ym0, -1), ym0, ym1, ymAdd(ym1, 1)])];
  const take = rows => rows.forEach(r => { const a = events.get(r.ymd) || []; if (!a.some(x => x.name === r.name)) a.push({ name: r.name, kind: r.kind }); events.set(r.ymd, a); });
  const res = await Promise.allSettled(want.map(m => loadMonth(m, course)));
  res.forEach(r => { if (r.status === 'fulfilled') take(r.value); });
  // 방학 중인데 개학이 아직 안 보이면 뒤로 두 달까지 더
  const sorted = () => [...events.keys()].sort();
  const openVac = () => { const ds = sorted(); const st = ds.filter(d => d <= addDays(monYmd, 4) && events.get(d).some(e => isVacation(e.name))).pop(); return st && !ds.some(x => x > st && events.get(x).some(v => isReopen(v.name))); };
  for (let i = 2; i <= 3 && openVac(); i++) { try { take(await loadMonth(ymAdd(ym1, i), course)); } catch (e) { break; } }
  rebuild();
  return res.some(r => r.status === 'fulfilled');
}
/** 코어의 isOffDay(date) 모양: 쉬는 날 이름(수업일이면 '') */
export function isOffDay(d) {
  const wd = d.getDay(); if (wd === 0 || wd === 6) return '주말';
  return offMap.get(ymd(d)) || '';
}
export function _debug() { return { events: Object.fromEntries(events), off: Object.fromEntries(offMap) }; }
