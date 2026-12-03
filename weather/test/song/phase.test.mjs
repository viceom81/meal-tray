// node weather/test/song/phase.test.mjs — 쉬는 시간 동요 준비 창의 시각 계산(실제 시정표 config.js · bell.js · recess.js 의 breaksOf 사용)
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const noop = () => {};
const store = {};
const el = { addEventListener: noop, appendChild: noop };
const win = {
  localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
  location: { search: '' }, addEventListener: noop, setInterval: noop, setTimeout: noop, clearInterval: noop,
  document: { readyState: 'complete', getElementById: () => null, addEventListener: noop, querySelector: () => null, body: el },
  CustomEvent: class {}, URLSearchParams, Date, Math, JSON, console,
};
win.window = win; win.globalThis = win;
vm.createContext(win);
const dir = new URL('../../js/', import.meta.url);
for (const f of ['config.js', 'bell.js', 'recess.js', 'song-break.js']) vm.runInContext(readFileSync(new URL(f, dir), 'utf8'), win, { filename: f });
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const S = win.JMSong, R = win.JMRecess;
const day = new Date(2026, 11, 2); // 수요일
const list = S.usable(R.breaksOf(day));
console.log('쉬는 시간', list.map((b) => b.from + '-' + b.to).join(' '));
// 초등 시정표: 수업→수업 쉬는 시간 = 09:40-09:50 · 10:30-10:40 · 12:50-13:00 · 13:40-13:50 (점심 앞뒤·등교·하교는 틈이 없어 제외)
ok(list.length === 4 && list[0].from === 580 && list[3].to === 830, 'list ' + JSON.stringify(list.map((b) => [b.from, b.to])));
const m = (h, mi, s = 0) => h * 60 + mi + s / 60;
const at = (h, mi, s, lead = 1, after = 5) => S.phaseAt(m(h, mi, s), list, lead, after);
ok(at(9, 38, 59) === null, '1분 1초 전에는 안 떠요');
const a = at(9, 39, 0); ok(a && a.phase === 'ready' && a.toStart === 60, 'ready 09:39 ' + JSON.stringify(a));
ok(at(9, 39, 30).toStart === 30, 'countdown');
ok(at(9, 40, 0).phase === 'break' && at(9, 49, 59).phase === 'break', 'break');
ok(at(9, 50, 0).phase === 'late' && at(9, 54, 59).phase === 'late', '수업 시작 뒤 5분 안은 late');
ok(at(9, 55, 0) === null, '종료+5분에 사라짐');
ok(at(9, 54, 59).left === 1, 'left 초');
ok(at(9, 39, 0, 3).phase === 'ready' && at(9, 37, 0, 3).toStart === 180 && at(9, 36, 59, 3) === null, 'lead 3분');
ok(at(9, 50, 0, 1, 0) === null, 'after 0분이면 수업 시작에 사라져요');
ok(at(9, 59, 0, 1, 30).phase === 'late' && at(10, 19, 0, 1, 30).brk.from === 580 && at(10, 20, 0, 1, 30) === null, 'after 30분')
ok(at(10, 29, 30, 1, 40).brk.from === 630, '창이 겹치면 더 늦은(새) 쉬는 시간이 우선')
ok(at(11, 19, 0) === null && at(11, 25, 0) === null, '점심시간 앞뒤에는 안 떠요');
ok(at(12, 10, 0) === null, '점심 끝 4교시 시작 때는 안 떠요');
ok(at(12, 49, 0).phase === 'ready' && at(12, 55, 0).phase === 'break', '4교시 뒤 쉬는 시간');
ok(at(14, 29, 0) === null && at(14, 35, 0) === null, '하교 지도 앞뒤는 안 떠요');
ok(at(8, 30, 0) === null && at(8, 55, 0) === null, '등교·조회는 안 떠요');
// 주말: breaksOf 가 비어 있어야 해요(JMBoard.offDay 가 없으면 시정표만 보므로 offDay 를 흉내)
win.JMBoard = { offDay: (d) => (d.getDay() === 0 || d.getDay() === 6 ? '주말' : '') };
ok(R.breaksOf(new Date(2026, 11, 5)).length === 0, '토요일은 빈 목록');
ok(R.breaksOf(day).length > 0, '평일은 있음');
// 주소 점검
ok(S.ytId('https://www.youtube.com/watch?v=WjfObtZL4ks') === 'WjfObtZL4ks' && S.ytId('https://youtu.be/WjfObtZL4ks?t=3') === 'WjfObtZL4ks' && S.ytId('https://www.youtube.com/shorts/WjfObtZL4ks') === 'WjfObtZL4ks', 'ytId');
ok(S.checkUrl('https://www.youtube.com/playlist?list=PL123').ok === false, '재생목록 거절');
ok(S.checkUrl('javascript:alert(1)').ok === false && S.checkUrl('data:video/mp4;base64,AAAA').ok === false && S.checkUrl('http://x.test/a.mp4').ok === false, '위험·http 주소 거절');
ok(S.checkUrl('https://x.test/a.mp4').kind === 'video' && S.checkUrl('test/song/demo.webm').kind === 'video' && S.checkUrl('').ok === true, '직접 주소·상대 경로·빈칸');
console.log(fails ? fails + ' 실패' : '모두 통과');
process.exit(fails ? 1 : 0);
