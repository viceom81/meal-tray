// node weather/test/break/phase.test.mjs — 쉬는 시간 할 일 창의 시각 계산·설정 규칙(실제 시정표 config.js · bell.js · recess.js 의 breaksOf · 엉덩이 쿵 song-break.js · 공부 시간 준비 study-ready.js 와 함께)
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const noop = () => {};
function makeWin(saved) {
  const store = {}; if (saved) for (const k of Object.keys(saved)) store[k] = JSON.stringify(saved[k]);
  const el = { addEventListener: noop, appendChild: noop };
  const win = {
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    sessionStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    location: { search: '' }, addEventListener: noop, setInterval: noop, setTimeout: noop, clearInterval: noop, clearTimeout: noop,
    document: { readyState: 'complete', getElementById: () => null, addEventListener: noop, querySelector: () => null, body: el },
    CustomEvent: class {}, URLSearchParams, Date, Math, JSON, console,
  };
  win.window = win; win.globalThis = win; win.__store = store;
  vm.createContext(win);
  const dir = new URL('../../js/', import.meta.url);
  for (const f of ['config.js', 'bell.js', 'recess.js', 'song-break.js', 'study-ready.js', 'break-todo.js']) vm.runInContext(readFileSync(new URL(f, dir), 'utf8'), win, { filename: f });
  return win;
}
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const win = makeWin();
const T = win.JMBreakTodo, K = win.JMSong, S = win.JMStudyReady, R = win.JMRecess;
const list = T.usable(R.breaksOf(new Date(2026, 11, 2))); // 수요일
console.log('쉬는 시간', list.map((b) => b.from + '-' + b.to).join(' '));
ok(list.length === 4 && list[0].from === 580 && list[3].to === 830, '수업→수업 쉬는 시간 4개 ' + JSON.stringify(list.map((b) => [b.from, b.to])));
const m = (h, mi, s = 0) => h * 60 + mi + s / 60;
const at = (h, mi, s = 0, end = 2) => T.phaseAt(m(h, mi, s), list, end);
const d = T.prefs(); ok(d.on === true && d.end === 2 && d.cards.map((c) => c.id).join() === 'toilet,water,play' && d.cards[1].title === '물 마셔요', '기본값 켜짐·끝 2분 전·카드 3장 ' + JSON.stringify(d));
ok(d.cards.every((c) => c.say === '') && T.sayText(d.cards[0]) === '화장실에 가요', '말할 문장 기본은 카드 글씨 그대로');
// 쉬는 시간 09:40-09:50 → 보이는 구간 [09:40, 09:48)
ok(at(9, 39, 59) === null, '쉬는 시간 시작 전(09:39:59)엔 안 떠요');
const a = at(9, 40, 0); ok(a && a.left === 480 && a.total === 480, '시작 즉시(09:40:00) 떠요 ' + JSON.stringify(a));
ok(at(9, 47, 59) && at(9, 47, 59).left === 1, '09:47:59 까지 보여요');
ok(at(9, 48, 0) === null && at(9, 49, 0) === null && at(9, 50, 0) === null, '끝 2분 전(09:48:00)에 사라져요');
ok(at(9, 48, 0, 1) && at(9, 48, 0, 1).left === 60 && at(9, 49, 0, 1) === null && at(9, 50, 0, 0) === null && at(9, 49, 59, 0), 'end 1·0 (설정 바꿈)');
ok(at(9, 40, 0, 10) === null && at(9, 40, 0, 9) && at(9, 41, 0, 9) === null, 'end 가 쉬는 시간 길이 이상이면 안 떠요');
ok(at(10, 30, 0) && at(10, 37, 59) && !at(10, 38, 0), '10:30-10:40 → 10:30~10:38');
ok(at(12, 50, 0) && !at(12, 48, 0) && !at(12, 58, 0), '12:50-13:00 → 12:50~12:58');
ok(at(13, 40, 0) && !at(13, 48, 0), '13:40-13:50 → 13:40~13:48');
// 점심 앞뒤·등교·하교는 안 떠요
ok([[11, 20], [11, 25], [11, 30], [12, 5], [12, 10], [12, 12]].every(([h, mi]) => at(h, mi) === null), '점심 앞뒤에는 안 떠요');
ok([[8, 40], [8, 55], [9, 0], [14, 30], [14, 35], [14, 45]].every(([h, mi]) => at(h, mi) === null), '등교·조회, 하교 앞뒤는 안 떠요');
// 엉덩이 쿵(lead 2)·공부 시간 준비(lead 1)와의 겹침: 0초
ok(K.prefs().lead === 2 && S.prefs().lead === 1, '엉덩이 쿵 2분 전 · 공부 시간 준비 1분 전(기본)');
ok(at(9, 47, 59) && !K.phaseAt(m(9, 47, 59), list, 2, 5), '09:47:59 할 일 창만');
ok(!at(9, 48) && K.phaseAt(m(9, 48), list, 2, 5), '09:48 할 일 창 사라지고 엉덩이 쿵');
let todo = 0, withSong = 0, withReady = 0, songOnly = 0;
for (let s = 0; s < 24 * 3600; s += 1) {
  const mm = s / 60, x = !!T.phaseAt(mm, list, 2), y = !!K.phaseAt(mm, list, 2, 5), z = !!S.phaseAt(mm, list, 1, 5);
  if (x) todo++; if (x && y) withSong++; if (x && z) withReady++; if (y && !x) songOnly++;
}
ok(todo === 4 * 8 * 60 && withSong === 0 && withReady === 0 && songOnly === 4 * 7 * 60, '하루 합계: 할 일 창 ' + todo + '초(4×8분) · 쿵과 겹침 ' + withSong + ' · 준비와 겹침 ' + withReady + ' · 쿵 ' + songOnly + '초');
// 쿵 창이 사라진 바로 다음 순간(쉬는 시간이 끝나고 다음 쉬는 시간 시작)까지 빈틈 없이 이어지는지: 09:40~09:55 사이 매초 할 일·쿵 중 하나는 보여요
let gap = 0; for (let s = m(9, 40) * 60; s < m(9, 55) * 60; s++) { const mm = s / 60; if (!T.phaseAt(mm, list, 2) && !K.phaseAt(mm, list, 2, 5)) gap++; }
ok(gap === 0, '09:40~09:55 사이 빈틈 ' + gap + '초');
// 주말·휴업일은 breaksOf 가 비어요(JMBoard.offDay 흉내)
win.JMBoard = { offDay: (dd) => (dd.getDay() === 0 || dd.getDay() === 6 ? '주말' : '') };
ok(T.usable(R.breaksOf(new Date(2026, 11, 5))).length === 0 && T.phaseAt(m(9, 40), T.usable(R.breaksOf(new Date(2026, 11, 6))), 2) === null, '토·일엔 안 떠요');
// 설정 저장 규칙
let w = makeWin(null); ok(w.__store['jm-weather.breaktodo'] === undefined && w.JMBreakTodo.prefs().cards[2].title === '놀아요', '새 기기 기본 · 저장 안 함');
w = makeWin({ 'jm-weather.breaktodo': { v: 1, on: true, end: '', cards: [{ title: '', say: '', src: '' }, { title: '  ', say: ' ', src: '' }, { title: '', say: '', src: '' }] } });
ok(w.JMBreakTodo.prefs().end === 2 && w.JMBreakTodo.prefs().cards.every((c, i) => c.title === ['화장실에 가요', '물 마셔요', '놀아요'][i] && c.say === '' && c.src === ''), '빈 값이 config 를 덮어쓰지 않아요');
w = makeWin({ 'jm-weather.breaktodo': { v: 1, on: false, end: 3, cards: [{ title: '화장실', say: '쉬는 시간이에요. 화장실에 가요.', src: 'https://example.com/a.mp4' }, { title: '', say: '<b>물</b>', src: 'javascript:alert(1)' }, { title: '', say: '', src: 'img/x.png' }] } });
const p3 = w.JMBreakTodo.prefs();
ok(p3.on === false && p3.end === 3 && p3.cards[0].title === '화장실' && p3.cards[0].say === '쉬는 시간이에요. 화장실에 가요.' && w.JMBreakTodo.sayText(p3.cards[0]) === p3.cards[0].say && p3.cards[0].src === 'https://example.com/a.mp4' && p3.cards[1].src === '' && p3.cards[1].say === 'b물/b' && p3.cards[2].src === 'img/x.png', '기기 저장값 적용 · 위험 주소·꺾쇠 무시 ' + JSON.stringify(p3));
w = makeWin({ 'jm-weather.breaktodo': { v: 1, end: 99 } }); ok(w.JMBreakTodo.prefs().end === 10, '범위 보정(0~10)');
w = makeWin({ 'jm-weather.breaktodo': { v: 1, end: -3 } }); ok(w.JMBreakTodo.prefs().end === 0, '범위 보정(음수 → 0)');
w = makeWin(null); w.JMBreakTodo.setPrefs({ end: 3, cards: [{ title: '화장실에 가요', say: '', src: '' }, { title: '물 마셔요', say: '물을 마셔요.', src: '' }, { title: '', say: '', src: '' }] });
const sv = JSON.parse(w.__store['jm-weather.breaktodo']); ok(sv.end === 3 && sv.cards[0].title === '' && sv.cards[1].say === '물을 마셔요.' && sv.cards[2].title === '' && sv.cards[2].say === '', '저장 모양(config 와 같은 값은 안 남겨요) ' + JSON.stringify(sv));
// 주소 점검 · 기본 경로
const c = T.checkSrc;
ok(c('').ok && c('https://a.com/x.mp4').kind === 'video' && c('img/break/a.png').kind === 'image', '주소 종류');
ok(!c('javascript:alert(1)').ok && !c('data:image/png;base64,AA').ok && !c('http://a.com/x.mp4').ok && !c('//a.com/x.mp4').ok && !c('https://youtu.be/abcdefghijk').ok, '위험·지원 안 하는 주소 거절');
const md = T.media({ id: 'water', src: '' });
ok(md.video.indexOf('img/break/water.mp4') === 0 && md.poster.indexOf('img/break/water.jpg') === 0 && md.still.indexOf('img/break/still_water.png') === 0 && T.media({ id: 'play', src: 'https://a.com/z.png' }).video === '', '기본 영상·포스터·정지 그림 경로 / 그림 주소는 영상 없음');
// 말하기: 화면 없는(node) 환경에선 speechSynthesis 가 없어 말풍선만
ok(T.say('놀아요') === false && T.speech.why === 'no-speech', '음성 엔진이 없으면 말풍선만 ' + JSON.stringify(T.speech));
console.log(fails ? fails + '건 실패' : '모두 통과');
process.exit(fails ? 1 : 0);
