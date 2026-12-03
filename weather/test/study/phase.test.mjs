// node weather/test/study/phase.test.mjs — 공부 시간 준비 창의 시각 계산·설정 규칙(실제 시정표 config.js · bell.js · recess.js 의 breaksOf · 엉덩이 쿵 song-break.js 와 함께)
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const noop = () => {};
function makeWin(saved) {
  const store = {}; if (saved) for (const k of Object.keys(saved)) store[k] = JSON.stringify(saved[k]);
  const el = { addEventListener: noop, appendChild: noop };
  const win = {
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    sessionStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    location: { search: '' }, addEventListener: noop, setInterval: noop, setTimeout: noop, clearInterval: noop,
    document: { readyState: 'complete', getElementById: () => null, addEventListener: noop, querySelector: () => null, body: el },
    CustomEvent: class {}, URLSearchParams, Date, Math, JSON, console,
  };
  win.window = win; win.globalThis = win; win.__store = store;
  vm.createContext(win);
  const dir = new URL('../../js/', import.meta.url);
  for (const f of ['config.js', 'bell.js', 'recess.js', 'song-break.js', 'study-ready.js']) vm.runInContext(readFileSync(new URL(f, dir), 'utf8'), win, { filename: f });
  return win;
}
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const win = makeWin();
const S = win.JMStudyReady, K = win.JMSong, R = win.JMRecess;
const list = S.usable(R.breaksOf(new Date(2026, 11, 2))); // 수요일
console.log('쉬는 시간', list.map((b) => b.from + '-' + b.to).join(' '));
ok(list.length === 4 && list[0].from === 580 && list[3].to === 830, '수업→수업 쉬는 시간 4개 ' + JSON.stringify(list.map((b) => [b.from, b.to])));
const m = (h, mi, s = 0) => h * 60 + mi + s / 60;
const at = (h, mi, s = 0, lead = 1, after = 5) => S.phaseAt(m(h, mi, s), list, lead, after);
const dflt = S.prefs(); ok(dflt.on === true && dflt.lead === 1 && dflt.after === 5, '기본값 켜짐·1분 전·5분 뒤 ' + JSON.stringify(dflt));
// 쉬는 시간 09:40-09:50 → 보이는 구간 [09:49, 09:55)
ok(at(9, 40) === null && at(9, 48, 59) === null && at(9, 48, 59.99) === null, '끝 1분 전 이전(09:48:59)에는 안 떠요');
const a = at(9, 49, 0); ok(a && a.phase === 'ready' && a.toStart === 60 && a.total === 360, '1분 전 경계 09:49:00 에 ready ' + JSON.stringify(a));
ok(at(9, 49, 59).phase === 'ready' && at(9, 49, 59).toStart === 1, '09:49:59 도 ready');
ok(at(9, 50, 0).phase === 'late' && at(9, 54, 59).phase === 'late', '수업 시작 뒤 5분 안은 late');
ok(at(9, 55, 0) === null && at(9, 54, 59).left === 1, '수업 시작+5분(09:55:00)에 사라짐');
ok(at(9, 49, 0, 2).total === 420 && at(9, 48, 0, 2).phase === 'ready' && at(9, 47, 59, 2) === null, 'lead 2분(설정 바꿈)');
ok(at(9, 49, 59, 0) === null && at(9, 50, 0, 0).phase === 'late', 'lead 0 이면 수업 시작부터');
ok(at(9, 50, 0, 1, 0) === null && at(9, 49, 59, 1, 0).phase === 'ready', 'after 0 이면 수업 시작에 사라짐');
ok(at(9, 39, 59, 10) === null && at(9, 40, 0, 10).phase === 'ready', 'lead 10 은 쉬는 시간 시작부터(그보다 앞서진 않아요)');
ok(at(10, 39, 0).phase === 'ready' && at(10, 45, 0) === null, '10:30-10:40 → 10:39~10:45');
ok(at(12, 59, 0).phase === 'ready' && at(13, 5, 0) === null && at(12, 58, 59) === null, '12:50-13:00 → 12:59~13:05');
ok(at(13, 49, 0).phase === 'ready' && at(13, 55, 0) === null, '13:40-13:50 → 13:49~13:55');
// 점심 앞뒤·등교·하교는 안 떠요
ok(at(11, 19, 0) === null && at(11, 20, 0) === null && at(11, 25, 0) === null && at(12, 9, 0) === null && at(12, 10, 0) === null && at(12, 14, 0) === null, '점심 앞뒤에는 안 떠요');
ok(at(8, 59, 0) === null && at(9, 0, 0) === null && at(14, 29, 0) === null && at(14, 39, 0) === null && at(14, 35, 0) === null, '등교·조회, 하교 지도 앞뒤는 안 떠요');
// 엉덩이 쿵 창(lead 2, after 5)과의 동시 표시 구간
const song = (h, mi, s = 0) => K.phaseAt(m(h, mi, s), list, K.prefs().lead, K.prefs().after);
ok(K.prefs().lead === 2 && K.prefs().after === 5, '엉덩이 쿵 기본 2분 전 · 5분 뒤');
ok(song(9, 48) && !at(9, 48), '09:48 쿵 창만');
ok(song(9, 49) && at(9, 49), '09:49 둘 다');
ok(song(9, 54, 59) && at(9, 54, 59), '09:54:59 둘 다(끝은 같이)');
ok(!song(9, 55) && !at(9, 55), '09:55 둘 다 사라짐');
let onlySong = 0, both = 0, onlyReady = 0;
for (let s = 0; s < 24 * 3600; s += 1) { const mm = s / 60, x = !!K.phaseAt(mm, list, 2, 5), y = !!S.phaseAt(mm, list, 1, 5); if (x && y) both++; else if (x) onlySong++; else if (y) onlyReady++; }
ok(onlyReady === 0 && onlySong === 4 * 60 && both === 4 * 6 * 60, '하루 합계: 쿵만 ' + onlySong + '초(4×1분) · 둘 다 ' + both + '초(4×6분) · 이 창만 ' + onlyReady);
// 주말 · 휴업일은 breaksOf 가 비어요(JMBoard.offDay 흉내)
win.JMBoard = { offDay: (d) => (d.getDay() === 0 || d.getDay() === 6 ? '주말' : '') };
ok(R.breaksOf(new Date(2026, 11, 5)).length === 0 && S.usable(R.breaksOf(new Date(2026, 11, 5))).length === 0, '토요일엔 쉬는 시간 목록이 비어요');
// 설정 저장 규칙: 새 기기는 저장 안 건드림, 빈 값은 config 를 덮어쓰지 않음, 기기에서 바꾼 값은 따름
let w = makeWin(null); ok(w.__store['jm-weather.studyready'] === undefined && w.JMStudyReady.prefs().cards[1].title === '선생님을 보세요', '새 기기 기본 · 저장 안 함');
w = makeWin({ 'jm-weather.studyready': { v: 1, on: true, lead: 1, after: 5, cards: [{ title: '', src: '' }, { title: '  ', src: '' }, { title: '', src: '' }] } });
ok(w.JMStudyReady.prefs().cards.every((c, i) => c.title === ['자리에 앉아요', '선생님을 보세요', '책을 펴요'][i] && c.src === ''), '빈 값이 config 를 덮어쓰지 않아요');
w = makeWin({ 'jm-weather.studyready': { v: 1, on: false, lead: 3, after: 8, cards: [{ title: '앉아요', src: 'https://example.com/a.mp4' }, { title: '', src: 'javascript:alert(1)' }, { title: '', src: 'img/x.png' }] } });
const p3 = w.JMStudyReady.prefs();
ok(p3.on === false && p3.lead === 3 && p3.after === 8 && p3.cards[0].title === '앉아요' && p3.cards[0].src === 'https://example.com/a.mp4' && p3.cards[1].src === '' && p3.cards[2].src === 'img/x.png', '기기 저장값 적용 · 위험 주소 무시 ' + JSON.stringify(p3));
w = makeWin({ 'jm-weather.studyready': { v: 1, lead: 99, after: -4 } }); ok(w.JMStudyReady.prefs().lead === 10 && w.JMStudyReady.prefs().after === 0, '범위 보정(0~10 · 0~30)');
// 저장 때 config 와 같은 값은 따로 안 남겨요
w = makeWin(null); w.JMStudyReady.setPrefs({ lead: 2, cards: [{ title: '자리에 앉아요', src: '' }, { title: '눈 맞춰요', src: '' }, { title: '', src: '' }] });
const sv = JSON.parse(w.__store['jm-weather.studyready']); ok(sv.lead === 2 && sv.cards[0].title === '' && sv.cards[1].title === '눈 맞춰요' && sv.cards[2].title === '', '저장 모양 ' + JSON.stringify(sv));
// 주소 점검
const c = S.checkSrc;
ok(c('').ok && c('https://a.com/x.mp4').kind === 'video' && c('https://a.com/x.webm?y=1').kind === 'video' && c('img/ready/a.png').kind === 'image' && c('https://a.com/x.jpg').kind === 'image', '주소 종류');
ok(!c('javascript:alert(1)').ok && !c('data:image/png;base64,AA').ok && !c('http://a.com/x.mp4').ok && !c('//a.com/x.mp4').ok && !c('https://www.youtube.com/watch?v=abcdefghijk').ok && !c('a b.png').ok, '위험·지원 안 하는 주소 거절');
ok(S.media({ id: 'seat', src: '' }).video.indexOf('img/ready/seat.mp4') === 0 && S.media({ id: 'seat', src: '' }).still.indexOf('img/ready/still_seat.png') === 0 && S.media({ id: 'look', src: 'https://a.com/z.png' }).video === '', '기본 영상·정지 그림 경로 / 그림 주소는 영상 없음');
ok(S.media({ id: 'look', src: '' }).poster.indexOf('img/ready/look.jpg') === 0 && S.media({ id: 'look', src: 'https://a.com/v.mp4' }).poster === '' && S.media({ id: 'look', src: 'https://a.com/z.png' }).poster === '', '기본 카드는 포스터 JPG 먼저 / 사용자 주소면 포스터 없음');
console.log(fails ? fails + '건 실패' : '모두 통과');
process.exit(fails ? 1 : 0);
