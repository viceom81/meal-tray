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
export const onClassChange = cb => { TT.onClassChange(cb); addEventListener('jm-tt-data', () => cb(TT.getClass(), 'data')); };
export const bellTable = course => TT.bellTable(course);
export const currentPeriod = (rows, at) => TT.currentPeriod(rows, at);
export const iconOnError = img => TT.iconOnError(img);
export const lunchIcon = () => TT.subjectIcon('점심시간');

// 한 주 → 페이지 모양 { mon, days:[{ymd, off, items:[…], lunch}], source, any }
export async function weekView(cls, monYmd) {
  const v = await TT.getWeekView(cls, TT.parseYmd(monYmd));
  return v;
}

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
