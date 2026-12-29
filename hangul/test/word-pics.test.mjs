// 낱말 그림(js/word-pics.js)·도움 정도(js/help.js): node hangul/test/word-pics.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const R = new URL('../../', import.meta.url), read = f => fs.readFileSync(new URL(f, R), 'utf8');
const win = { localStorage: { getItem: () => null, setItem() {} }, document: undefined };
win.window = win; win.console = console;
const ctx = vm.createContext(win);
['weather/js/util.js', 'hangul/js/hangul-engine.js', 'hangul/js/curriculum-words.js', 'weather/js/hangul-logic.js', 'weather/js/hangul-words.js', 'weather/js/hangul-domains.js', 'hangul/js/word-pics.js', 'hangul/js/help.js'].forEach(f => vm.runInContext(read(f), ctx));
const { HangulWordPics: W, HangulHelp: H, JMHangulDomains: D, CurriculumWords: CW } = win;
const kma = n => 'https://x/weather/img/kma/' + n, plain = v => JSON.parse(JSON.stringify(v));

test('상황판·교과서 낱말은 모두 맞는 그림이 있어요(「소리를 들어요」 카드가 아님)', () => {
  const all = CW.ALL_CURRICULUM_WORDS.concat(D.dustWords(1), D.schoolWords(), D.subjectWords([]), D.weatherWords({ state: 'thunder', s4words: ['더워요', '따뜻해요', '쌀쌀해요', '추워요'] }), D.MEAL_BASIC.map(word => ({ word, source: 'meal' })));
  for (let m = 0; m < 12; m++) all.push(...D.dayWords(new Date(2026, m, 15)), ...D.seasonWords(new Date(2026, m, 15)));
  assert.deepEqual([...new Set(all.filter(x => W.resolve(x).kind === 'listen').map(x => x.word))], []);
});
test('상황판이 준 어긋난 그림(털모자 더워요·우산 비)보다 맞는 그림이 먼저', () => {
  for (const [word, pic] of [['더워요', 'https://x/weather/img/people/person_hot.png'], ['비', kma('kma_04_rain.png')], ['여름', 'https://x/weather/img/season/summer.png']]) assert.equal(W.resolve({ word, pic, source: 'weather' }).by, 'draw');
  assert.equal(new Set(['더워요', '따뜻해요', '쌀쌀해요', '추워요'].map(w => W.PICS[w])).size, 4);
});
test('「눈」: 날씨에서는 내리는 눈, 교과서에서는 얼굴의 눈', () => {
  assert.equal(W.resolve({ word: '눈', source: 'weather' }).val, W.PICS['눈#']); assert.equal(W.resolve({ word: '눈', sourceLabel: 'weather' }).val, W.PICS['눈#']);
  assert.equal(W.resolve({ word: '눈', photo: kma('kma_07_snow.png') }).val, W.PICS['눈#']); assert.ok(decodeURIComponent(W.resolve({ word: '눈' }).val).endsWith('img/words/눈.webp'));
});
test('선생님 사진·급식 사진이 먼저, 가운데만 같은 말은 쓰지 않아요', () => {
  assert.equal(W.resolve({ word: '컵', photo: 'data:image/png;base64,AA' }).by, 'photo'); assert.equal(W.resolve({ word: '김치', pic: '../photos_food/x.png', source: 'meal' }).by, 'photo');
  assert.equal(W.resolve({ word: '초코우유' }).by, 'tail'); assert.equal(W.resolve({ word: '사과자두' }).kind, 'listen'); assert.equal(CW.emojiFor('사과자두'), '🔤');
  assert.equal(W.resolve({ word: '겨울방학식', source: 'event' }).val, W.PICS['행사*']);
});
test('진짜 사진: 목록·파일·출처(CREDITS.md)가 서로 맞고, 한 장 60KB 아래예요', () => {
  const credits = read('hangul/img/words/CREDITS.md'), words = Object.keys(W.PHOTOS); assert.ok(words.length >= 100);
  for (const w of words) { assert.ok(fs.statSync(new URL('hangul/' + W.PHOTOS[w], R)).size < 60000, w); assert.ok(credits.includes(`| ${w}.webp |`), w); }
  assert.equal(credits.split('\n').filter(l => /^\| \S+\.webp/.test(l)).length, words.length);
});
test('진짜 사진이 그림보다 먼저, 학습지 인쇄(draw)와 사진을 못 받았을 때는 그림', () => {
  assert.equal(W.resolve({ word: '컵' }).by, 'real'); assert.equal(W.resolve({ word: '컵', draw: 1 }).by, 'draw'); assert.equal(W.resolve({ word: '컵', photo: 'data:image/png;base64,AA' }).by, 'photo');
  assert.equal(W.resolve({ word: '엄마' }).kind, 'emoji');
});
test('그림 파일이 실제로 있어요', () => { for (const u of Object.values(W.IMGS)) assert.ok(fs.existsSync(new URL('hangul/' + u, R)), u); });

test('도움: 정하지 않으면 예전과 같아요(6초 뒤 반짝, 3.5초 뒤 흐리게, ① 만 글자 비춤)', () => {
  assert.deepEqual(plain(H.plan(null, 6, 5)), { glow: 6000, dim: 9500, say: false });
  assert.equal(H.ghostOn(null, 1), true); assert.equal(H.ghostOn(null, 3), false); assert.equal(H.clean(null).tiles, 4); assert.equal(H.presetOf(null, 9), 'normal');
});
test('도움: 많이는 바로 · 없음은 끝까지 안 도와요 · 틀린 횟수가 차면 바로', () => {
  assert.deepEqual(plain(H.plan(H.PRESETS.much.help, 6, 0)), { glow: 0, dim: 0, say: true });
  assert.equal(H.plan(H.PRESETS.none.help, 6, 9).glow, null); assert.equal(H.ghostOn(H.PRESETS.none.help, 1), false);
  assert.equal(H.plan({ when: 'off', wrong: 2 }, 6, 1).glow, null); assert.equal(H.plan({ when: 'off', wrong: 2 }, 6, 2).glow, 0);
  assert.deepEqual(plain(H.clean({ ghost: 'x', tiles: 99, wrong: '1' })), plain(H.PRESETS.normal.help)); assert.equal(H.clampSec(99), 20); assert.equal(H.clampSec(1), 3);
});
