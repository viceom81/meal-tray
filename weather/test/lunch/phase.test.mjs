// node weather/test/lunch/phase.test.mjs — 점심시간 남은 시간·후반 영상 창 시각 계산(실제 시정표 config.js · bell.js 사용)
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
for (const f of ['config.js', 'bell.js', 'lunch-break.js']) vm.runInContext(readFileSync(new URL(f, dir), 'utf8'), win, { filename: f });
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const J = win.JMLunch, m = (h, mi, s = 0) => h * 60 + mi + s / 60;
const day = new Date(2026, 11, 2);
const el1 = J.lunchOf(day, '초등'), mid = J.lunchOf(day, '중학');
console.log('초등 점심', JSON.stringify(el1.map((b) => [b.from, b.to])), '중학', JSON.stringify(mid.map((b) => [b.from, b.to])));
ok(el1.length === 1 && el1[0].from === 680 && el1[0].to === 730, '초등 점심 11:20~12:10(50분)');
ok(mid.length === 1 && mid[0].from === 730 && mid[0].to === 780, '중고등 점심 12:10~13:00');
const at = (h, mi, s = 0, last = 20) => J.phaseAt(m(h, mi, s), el1, last);
ok(at(11, 19, 59) === null && at(12, 10, 0) === null, '점심 앞뒤에는 없음');
let a = at(11, 20, 0); ok(a.phase === 'first' && a.left === 3000 && a.toSecond === 1800, 'first 시작 ' + JSON.stringify(a));
ok(at(11, 49, 59).phase === 'first' && at(11, 49, 59).toSecond === 1, '후반 직전은 first');
a = at(11, 50, 0); ok(a.phase === 'second' && a.left === 1200, 'second 11:50 ' + JSON.stringify(a));
a = at(11, 55, 0); ok(a.phase === 'second' && a.left === 900 && J.leftText(a.left) === '15분', '11:55 → 15분'); ok(at(11, 44, 0).phase === 'first', '11:44는 전반');
ok(at(12, 9, 59).left === 1 && at(12, 9, 59).phase === 'second', '마지막 1초');
ok(at(11, 30, 0, 40).phase === 'second' && at(11, 29, 59, 40).phase === 'first', 'last=40이면 11:30부터');
ok(at(11, 25, 0, 45).phase === 'second' && at(11, 24, 59, 45).phase === 'first' && J.phaseAt(m(11, 20), el1, 60).phase === 'second', 'last가 점심 길이 이상이면 처음부터');
ok(J.leftText(3000) === '50분' && J.leftText(1801) === '31분' && J.leftText(301) === '6분' && J.leftText(300) === '5분 0초' && J.leftText(272) === '4분 32초' && J.leftText(45) === '45초' && J.leftText(0) === '0초', 'leftText');
// 쉬는 날은 점심 구간 없음(JMBoard.offDay)
win.JMBoard = { offDay: (d) => (d.getDay() === 0 || d.getDay() === 6 ? '주말' : '') };
ok(J.lunchOf(new Date(2026, 11, 5), '초등').length === 0 && J.lunchOf(new Date(2026, 11, 4), '초등').length === 1, '토요일 없음 · 금요일 있음');
// 쉬는 시간 동요와 겹치지 않음: 동요 창이 뜨는 모든 구간(쉬는 시간 -lead ~ +after)이 점심과 안 겹치는지(기본 1분 전·5분 뒤, 최대 10분 전·30분 뒤)
vm.runInContext(readFileSync(new URL('recess.js', dir), 'utf8').replace(/^/, ''), Object.assign(win, { }), { filename: 'recess.js' });
vm.runInContext(readFileSync(new URL('song-break.js', dir), 'utf8'), win, { filename: 'song-break.js' });
// (recess.js 는 시험에서 초등 표만 읽어요) 초등: 동요 창이 가장 길게 뜨는 설정(10분 전·30분 뒤)에도 점심과 안 겹쳐요
{
  const lunch = J.lunchOf(day, '초등')[0];
  const br = win.JMSong.usable(win.JMRecess.breaksOf(day));
  const over = br.filter((b) => b.from - 10 < lunch.to && b.to + 30 > lunch.from);
  ok(!over.length, '초등 동요 창(최대 설정)과 점심이 겹침: ' + JSON.stringify(over.map((b) => [b.from, b.to])));
  // 중고등: 시정표에서 수업→수업 틈을 직접 구해 같은 점검
  const T = win.Bell.table('중학'), L2 = J.lunchOf(day, '중학')[0], gaps = [];
  for (let i = 0; i + 1 < T.length; i++) if (T[i].kind === 'class' && T[i + 1].kind === 'class' && T[i + 1].from > T[i].to) gaps.push([T[i].to, T[i + 1].from]);
  ok(gaps.length === 4 && !gaps.some((g) => g[0] - 10 < L2.to && g[1] + 30 > L2.from), '중고등 동요 창(최대 설정)과 점심이 겹침 ' + JSON.stringify(gaps));
}
// 목록 정리: 중복·잘못된 ID 제거
const cl = J.cleanList([{ id: 'jaEt8qwrahY', title: 'a', cat: 'brush' }, { id: 'jaEt8qwrahY' }, { id: 'bad' }, { id: 'https://youtu.be/dQw4w9WgXcQ', cat: 'zzz' }]);
ok(cl.length === 2 && cl[1].cat === 'brush', 'cleanList ' + JSON.stringify(cl));
ok(J.checkUrl('https://www.youtube.com/playlist?list=PL1').ok === false && J.checkUrl('').ok === false && J.checkUrl('https://youtu.be/dQw4w9WgXcQ').id === 'dQw4w9WgXcQ', 'checkUrl');
// 빈 값이 config 를 덮어쓰지 않음
J.setPrefs({ videos: [] }); ok(J.videos().length === 6, '빈 목록 → config 6개 유지');
J.setPrefs({ videos: [{ id: 'dQw4w9WgXcQ', title: 'x', cat: 'hands' }] }); ok(J.videos().length === 1 && JSON.parse(store['jm-weather.lunch']).videos.length === 1, '기기 목록 저장');
J.setPrefs({ videos: J.defaults().videos }); ok(JSON.parse(store['jm-weather.lunch']).videos.length === 0, 'config 와 같으면 저장 안 함(따라가기)');
store['jm-weather.lunch'] = JSON.stringify({ v: 1, on: true, videos: [] }); 
// 영상 창 표시 판단(닫힘 → 칩으로 다시 열기)
const W = (o) => J.winWanted(Object.assign({ on: true, hasVideos: true, phase: 'second', early: false, done: false, playing: false, blocked: false }, o));
ok(W({}) && !W({ phase: 'first' }), '후반엔 뜨고 전반엔 안 뜸');
ok(!W({ done: true }), '× 로 닫으면 숨음');
ok(W({ done: false }), '칩으로 닫음 상태를 풀면 다시 뜸');
ok(W({ phase: 'first', early: true }) && !W({ phase: 'first', early: true, done: true }), '전반에도 칩으로 미리 열 수 있고, 거기서 ×로 닫으면 숨음');
ok(!W({ playing: true }) && !W({ blocked: true }) && !W({ blocked: true, early: true }), '재생 중·다른 창/행사 방송/동요 창에 가려지면 숨음(우선순위 유지)');
ok(!W({ on: false }) && !W({ hasVideos: false }), '영상 창 끔·영상 없음이면 안 뜸');
ok(J.chipText({ phase: 'first', secondFrom: 710 }, false) === '이따가 양치·청결 영상 · 11:50' && J.chipText({ phase: 'second' }, false) === '양치·청결 영상 열기' && J.chipText({ phase: 'second' }, true) === '양치·청결 영상 보는 중', 'chipText');
ok(J.defaults().last === 20, 'config 기본 후반 길이 20');
J.setPrefs({ last: 20 }); ok(JSON.parse(store['jm-weather.lunch']).last === null, '기본값이면 저장 안 함(config 따라감)');
J.setPrefs({ last: 25 }); ok(JSON.parse(store['jm-weather.lunch']).last === 25, '바꾼 값은 기기 저장');
J.setPrefs({ last: 20 });
console.log(fails ? fails + '건 실패' : '모두 통과'); process.exit(fails ? 1 : 0);
