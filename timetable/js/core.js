// core.js — 상황판의 시간표 코어(../weather/js/timetable-core.js)를 이 페이지에 이어 줘요.
// 시간표 받기(나이스)·우리 반 설정·시정표·과목 그림·장소·전공과 입력은 모두 코어가 해요. 여기서는 모양만 맞춰요.
import * as TT from '../../weather/js/timetable-core.js';
export { TT };

let UI = null; // 상황판과 같은 설정 화면(weather/js/timetable-ui.js) — 있으면 그것을 써요
export async function loadUI() {
  if (UI !== null) return UI;
  try { UI = await import('../../weather/js/timetable-ui.js?v=' + (window.TT_V || '1')); } catch (e) { UI = false; }
  return UI;
}
function uiFn(...names) {
  if (!UI) return null;
  const objs = [UI, UI.default, UI.TimetableUI].filter(Boolean);
  for (const o of objs) for (const n of names) if (typeof o[n] === 'function') return o[n].bind(o);
  return null;
}

export const getClass = () => TT.getClass();
export const classLabel = (c, o) => TT.classLabel(c, o);
export const onClassChange = cb => { TT.onClassChange(cb); addEventListener('jm-tt-data', () => cb(TT.getClass(), 'data')); addEventListener('jm-timetable-changed', () => cb(TT.getClass(), 'data')); };
export const bellTable = course => TT.bellTable(course);
export const currentPeriod = (rows, at) => TT.currentPeriod(rows, at);
export const iconOnError = img => TT.iconOnError(img);
export const lunchIcon = () => TT.subjectIcon('점심시간');

// 한 주 → 페이지 모양 { mon, days:[{ymd, off, items:[…], lunch}], source, any }
export async function weekView(cls, monYmd, isOffDay) {
  const o = isOffDay ? { isOffDay } : {};
  if (typeof TT.getTimetable === 'function') { // 나이스 + 선생님이 고친 칸을 합친 시간표
    const mon = TT.parseYmd(monYmd), fri = TT.addDays(mon, 4);
    const w = await TT.getWeek(cls, mon, { cacheOnly: false });
    const v = await TT.getTimetable(cls, { from: mon, to: fri }, Object.assign({ includeRemoved: true }, o));
    return { cls, monday: monYmd, source: w.source, error: w.error, days: v.days };
  }
  return await TT.getWeekView(cls, TT.parseYmd(monYmd), o);
}
// 반 이름: '초6-1' 모양(코어의 formatClassLabel 이 있으면 그것)
const INIT = { '초등': '초', '중학': '중', '고등': '고', '전공과': '전공' };
export function shortLabel(c) {
  if (!c) return '';
  if (typeof TT.formatClassLabel === 'function') { try { const v = TT.formatClassLabel(c); if (v) return v; } catch (e) {} }
  return (INIT[c.course] || c.course) + c.grade + '-' + c.classNo;
}
// 장소 그림(코어에 placeIcon 이 있으면)
export function placeIcon(place) {
  const f = TT.placeIcon || TT.placeIconFor;
  if (typeof f !== 'function') return null;
  try { const r = f(place); return r ? (typeof r === 'string' ? { src: r } : r) : null; } catch (e) { return null; }
}
// 쉬는 날(방학·공휴일·휴업일): 상황판과 같은 나이스 학사일정(news.js News.load) + bell.js Bell.isOffDay
let holiday = { events: [], live: false, p: null };
export function loadHolidays(cls) {
  if (holiday.p) return holiday.p;
  if (!window.News || !window.Bell) { holiday.p = Promise.resolve(holiday); return holiday.p; }
  const ci = cls && TT.courseInfo(cls.course);
  holiday.p = window.News.load(TT.now(), ci ? { course: ci.neis } : undefined).then(r => { holiday.events = (r && r.live && r.events) || []; holiday.live = !!(r && r.live); return holiday; }).catch(() => holiday);
  return holiday.p;
}
export function resetHolidays() { holiday = { events: [], live: false, p: null }; }
export function isOffDay(d) { return window.Bell ? window.Bell.isOffDay(d, holiday.events, []) : ((d.getDay() === 0 || d.getDay() === 6) ? '주말' : ''); }

// 설정 화면: 상황판의 마법사가 있으면 그것, 없으면 이 페이지의 간단한 반 고르기
export async function openClassSetup(onDone, mode) {
  await loadUI();
  const f = mode === 'manual' ? uiFn('openManualEditor', 'openManual', 'openSetup', 'openClassSetup', 'openWizard')
    : uiFn('openSetup', 'openClassSetup', 'openWizard', 'openSettings', 'open');
  if (f) {
    try { const r = f({ mode, onDone: c => onDone(c || TT.getClass()), onSave: c => onDone(c || TT.getClass()) }); if (r && r.then) r.then(c => onDone(c || TT.getClass())).catch(() => {}); return; } catch (e) { console.warn('[시간표 페이지] 설정 화면', e); }
  }
  const m = await import('./setup-lite.js');
  m.openLiteSetup(TT, onDone, mode);
}
