// 글자 짝꿍 낱말 공급자(B팀) 점검: node weather/test/hangul-hooks/hangul-domains.test.mjs
// 급식 정리(긴 메뉴 그대로·알레르기 번호 지우기·사진 연결·이번 주·없을 때 기본) · 요일(오늘 먼저) · 과목(오늘 시간표 먼저, 그림) · 날씨·공기·계절
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const D = require('../../js/hangul-domains.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const words = (l) => l.map((x) => x.word);

// ① 급식 메뉴 정리: 괄호(알레르기 번호)·기호·태그를 지우고 한글만, 긴 이름은 자르지 않아요
eq(D.cleanMenu('돼지고기김치볶음밥(5.9.10)'), ['돼지고기김치볶음밥'], '긴 메뉴 그대로');
eq(D.cleanMenu('<b>@쌀밥</b>'), ['쌀밥']);
eq(D.cleanMenu('*우유 1.2'), ['우유']);
eq(D.cleanMenu('사과/배'), ['사과'], '/ 앞만');
eq(D.cleanMenu('123'), [], '한글 없음');
eq(D.cleanMenu(null), []);
// ② 하루 급식(급식판 차리기 저장 모양) → 밥·국·반찬 순
eq(D.dayMenus({ ymd: '20261207', rice: '돼지고기김치볶음밥', soup: '계란국', small: ['깍두기', '감귤'] }), ['돼지고기김치볶음밥', '계란국', '깍두기', '감귤']);
eq(D.dayMenus(null), []);
// ③ 오늘 → 이번 주 → 기본, 사진 연결, 오늘 표시
const mon = new Date(2026, 11, 7, 12); // 2026-12-07 월요일
eq(D.weekYmds(mon), ['20261207', '20261208', '20261209', '20261210', '20261211']);
eq(D.weekYmds(new Date(2026, 11, 6, 12))[0], '20261130', '일요일은 그 앞 주 월요일부터');
const cache = {
  '20261207': { ymd: '20261207', rice: '돼지고기김치볶음밥', soup: '계란국', small: ['깍두기', '감귤'] },
  '20261208': { ymd: '20261208', rice: '귀리밥', soup: '계란국', small: ['닭강정'] },
  '20261201': { ymd: '20261201', rice: '지난주밥', soup: null, small: [] }
};
const ps = { '감귤': 1, '계란국': 1, '닭강정': 1 };
const mw = D.mealWords(cache, mon, { photoSet: ps, photoBase: 'P/' });
eq(words(mw), ['돼지고기김치볶음밥', '계란국', '깍두기', '감귤', '귀리밥', '닭강정'], '오늘 먼저, 이번 주 다른 날, 같은 낱말 한 번, 지난주 빼기');
ok(mw.every((x) => x.source === 'meal'), '출처 meal');
ok(mw[0].today && !mw[4].today, '오늘 표시');
eq(mw[1].pic, 'P/' + encodeURIComponent('계란국') + '.png', '사진 있는 메뉴는 pic');
eq(mw[1].img, mw[1].pic, 'img 도 같은 주소');
ok(!mw[0].pic, '사진 없는 메뉴는 pic 없음');
ok(mw[0].word.length > 8, '8글자 넘는 급식 낱말도 그대로 넘겨요');
eq(words(D.mealWords({}, mon, {})), D.MEAL_BASIC, '급식 자료가 없으면 기본 급식 낱말');
eq(words(D.mealWords(null, mon)), D.MEAL_BASIC);
eq(words(D.mealWords({}, mon, { todayDay: { rice: '카레라이스', soup: '미역국', small: [] } })), ['카레라이스', '미역국'], '급식판 앱 시험 메뉴(todayDay)');
// ④ 요일·날짜·행사: 오늘 요일이 맨 앞, 일곱 요일 모두, 행사 이름은 띄어쓰기로 나눠요
const dw = D.dayWords(mon, { events: ['꿈나무 타자왕', '현장체험학습', '1학기'] });
eq(dw[0].word, '월요일'); ok(dw[0].today, '오늘 요일 표시');
['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일', '오늘', '어제', '내일', '십이월'].forEach((w) => ok(words(dw).includes(w), '요일 낱말 ' + w));
ok(words(dw).includes('꿈나무 타자왕') && words(dw).includes('현장체험학습') && words(dw).includes('학기'), '행사 낱말(띄어쓰기 그대로, 숫자 빼기)');
eq(words(D.eventWords(['가', '아주아주아주아주긴행사이름입니다요오'])), [], '한 글자·16글자 넘는 행사는 빼요');
eq(dw.find((x) => x.word === '십이월').say, '12월', '달 이름은 숫자로 읽어 줘요');
eq(dw.find((x) => x.word === '꿈나무 타자왕').source, 'event');
eq(D.dayWords(new Date(2026, 11, 6, 12))[0].word, '일요일');
// ⑤ 과목: 오늘 시간표 먼저([기] 앞머리 떼기·띄어쓰기 붙이기), 기본 과목, 그림
const sw = D.subjectWords(['[기]국어', '실과', '진로와 직업', '의사소통'], { iconBase: 'S/' });
eq(words(sw).slice(0, 4), ['국어', '실과', '진로와직업', '의사소통']);
ok(sw.slice(0, 4).every((x) => x.today), '오늘 과목 표시');
['수학', '음악', '체육', '미술', '등교', '점심', '하교'].forEach((w) => ok(words(sw).includes(w), '기본 과목 ' + w));
eq(sw.find((x) => x.word === '실과').pic, 'S/practical_arts.png');
eq(sw.find((x) => x.word === '하교').pic, 'S/home.png');
eq(D.subjectWords([], { slugOf: (n) => (n === '국어' ? 'kor2' : null), iconBase: '' }).find((x) => x.word === '국어').pic, 'kor2.png', '상황판 시간표 그림 이름(slugOf) 우선');
ok(words(D.subjectWords(null)).length === 10, '시간표가 없으면 기본 10개');
// ⑥ 날씨: 지금 하늘·온도 낱말(JMTempBands 4칸 그대로)·바람·옷 이름
const ww = D.weatherWords({ state: 'cloudy', tempWord: '추워요', windy: true, s4words: ['더워요', '따뜻해요', '쌀쌀해요', '추워요'], clothes: [{ word: '패딩', pic: 'p.png' }] });
eq(words(ww).slice(0, 3), ['흐림', '추워요', '바람']);
['맑음', '비', '눈', '구름', '안개', '더워요', '따뜻해요', '쌀쌀해요', '패딩'].forEach((w) => ok(words(ww).includes(w), '날씨 낱말 ' + w));
ok(!words(ww).includes('추위'), '「추위」 대신 학생이 쓰는 「추워요」');
ok(ww[0].pic && /kma_03_cloudy\.png$/.test(ww[0].pic), '하늘 그림은 기상청 아이콘');
eq(words(D.weatherWords({ state: 'snow' }))[0], '눈');
eq(words(D.weatherWords({}))[0], '맑음', '자료 없으면 기본 낱말만');
// ⑦ 공기: 오늘 등급 먼저
eq(words(D.dustWords(3)).slice(0, 2), ['나쁨', '미세먼지']);
ok(words(D.dustWords(null)).includes('마스크'));
eq(words(D.dustWords(null))[0], '미세먼지');
// ⑧ 계절·기념일
eq(D.seasonOf(new Date(2026, 11, 6)).w, '겨울'); eq(D.seasonOf(new Date(2026, 3, 6)).w, '봄'); eq(D.seasonOf(new Date(2026, 7, 6)).w, '여름'); eq(D.seasonOf(new Date(2026, 9, 6)).w, '가을'); eq(D.seasonOf(new Date(2026, 1, 6)).w, '겨울');
const sn = D.seasonWords(new Date(2026, 11, 24), { special: '성탄절' });
eq(words(sn).slice(0, 2), ['성탄절', '겨울']);
ok(words(sn).includes('눈사람') && words(sn).includes('봄'), '계절 낱말');
// ⑨ 학교 낱말·공급자 이름
['정이', '무니', '서울정문학교', '선생님', '친구'].forEach((w) => ok(words(D.schoolWords()).includes(w), '학교 낱말 ' + w));
eq(D.names().sort(), ['day', 'dust', 'meal', 'outfit', 'school', 'season', 'subject', 'weather']);
ok(Object.keys(D.TITLES).length === 8, '제목 8개');
// ⑩ 모든 항목: id·word·source 가 있고 같은 공급자 안에서 낱말이 겹치지 않아요
[mw, dw, sw, ww, D.dustWords(2), sn, D.schoolWords()].forEach((l, i) => { ok(l.every((x) => x.id && x.word && x.source), '항목 모양 ' + i); eq(new Set(words(l)).size, l.length, '겹침 없음 ' + i); });
// ⑪ A팀 normalizeMenu 가 있으면 그것을 써요(문자열·배열 둘 다)
globalThis.JMHangulLogic = { normalizeMenu: (s) => s.replace(/[^가-힣 ]/g, '').trim() };
eq(D.cleanMenu('김치 볶음밥(1)'), ['김치', '볶음밥'], '문자열 결과는 띄어쓰기로');
globalThis.JMHangulLogic = { normalizeMenu: () => ['돼지고기김치볶음밥'] };
eq(D.cleanMenu('아무거나'), ['돼지고기김치볶음밥'], '배열 결과');
globalThis.JMHangulLogic = { normalizeMenu: () => { throw new Error('x'); } };
eq(D.cleanMenu('계란국(1)'), ['계란국'], '오류면 우리 정리');
delete globalThis.JMHangulLogic;
// ⑫ A팀 진짜 normalizeMenu·낱말 항목(JMHangulWords.item)과 함께: 우리 낱말이 하나도 버려지지 않아요
const RL = require('../../js/hangul-logic.js'), RW = require('../../js/hangul-words.js');
globalThis.JMHangulLogic = RL;
if (typeof RL.normalizeMenu === 'function') {
  eq(D.cleanMenu('돼지고기김치볶음밥1.5.6.9.10.'), ['돼지고기김치볶음밥'], 'A팀 정리: 알레르기 번호');
  eq(D.cleanMenu('요구르트/바나나'), ['요구르트', '바나나'], 'A팀 정리: / 는 둘로');
  const all = [D.mealWords(cache, mon, { photoSet: ps }), D.dayWords(mon, { events: ['꿈나무 타자왕'] }), D.subjectWords(['진로와 직업']), D.weatherWords({ state: 'rain', tempWord: '쌀쌀해요', windy: true, s4words: ['더워요', '따뜻해요', '쌀쌀해요', '추워요'], clothes: [{ word: '패딩' }, { word: '목도리' }] }), D.dustWords(4), D.seasonWords(mon, { special: '성탄절' }), D.schoolWords()];
  all.forEach((l, i) => l.forEach((x) => ok(RW.item(x, x.source) && RW.item(x, x.source).word.replace(/\s/g, '') === x.word.replace(/\s/g, ''), '글자 짝꿍이 받는 낱말 ' + i + ' ' + x.word)));
} else console.log('(A팀 normalizeMenu 없음 — 함께 점검은 건너뜀)');
delete globalThis.JMHangulLogic;
console.log('hangul-domains 점검 통과:', n);
