// 글자 짝꿍 단독 앱 — 낱말 검증 · 꾸러미 저장/불러오기 · 내보내기 형식 · 가져오기 점검: node hangul/test/store.test.mjs
//   + 엔진 연결 약속: 엔진(../weather/js/hangul-words.js)이 pic 에 사진 주소(blob:·data:·경로)를 받으면 <img> 로 그려요 · 15글자 낱말도 엔진 wordOk 통과
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const S = require('../js/store.js');
const L = require('../../weather/js/hangul-logic.js');
const Wd = require('../../weather/js/hangul-words.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };

/* ── 낱말 검증 ── */
let c = S.checkWord('사과'); ok(c.ok && c.word === '사과' && !c.fixed, '사과 통과');
c = S.checkWord('돼지고기김치볶음밥'); ok(c.ok && c.word.length === 9, '9글자 긴 낱말 통과');
c = S.checkWord('  김치 볶음밥 '); ok(c.ok && c.word === '김치볶음밥' && c.say === '김치 볶음밥', '띄어쓰기는 빼고 읽는 소리는 띄어 읽기');
c = S.checkWord('우유(백색)2.'); ok(c.ok && c.word === '우유' && c.fixed && /우유/.test(c.msg), '괄호·숫자·기호 정리(normalizeMenu 류): ' + c.msg);
c = S.checkWord('apple사과!!'); ok(c.ok && c.word === '사과' && c.fixed, '영어·기호는 빼요');
c = S.checkWord(''); ok(!c.ok && /써 주세요/.test(c.msg), '빈 칸은 안 돼요');
c = S.checkWord('   '); ok(!c.ok, '띄어쓰기만도 안 돼요');
c = S.checkWord('apple'); ok(!c.ok && /한글/.test(c.msg), '한글 없으면 안 돼요');
c = S.checkWord('ㅅㅏ과'); ok(!c.ok && /낱자/.test(c.msg), '낱자(ㅅ ㅏ)는 고쳐 달라고 해요');
c = S.checkWord('가나다라마바사아자차카타파하가'); ok(c.ok && c.word.length === 15, '15글자까지 통과');
c = S.checkWord('가나다라마바사아자차카타파하가나'); ok(!c.ok && /15글자/.test(c.msg), '16글자는 안 돼요: ' + c.msg);
c = S.checkWord('사과', { have: ['사과', '배'] }); ok(!c.ok && /벌써/.test(c.msg), '같은 꾸러미에 같은 낱말은 안 돼요');
c = S.checkWord('사과', { have: ['사과', '배'], self: '사과' }); ok(c.ok, '자기 자신을 고칠 때는 통과');
c = S.checkWord('사과'); ok(c.ok && c.word === '사과', '풀어 쓴 한글(NFD)도 완성 글자로');
['사과', '돼지고기김치볶음밥', '가나다라마바사아자차카타파하가', '꽃', '닭갈비'].forEach(w => ok(L.wordOk(S.checkWord(w).word), '엔진 wordOk 통과: ' + w));

/* ── 꾸러미 목록 ── */
let list = S.empty();
const p1 = S.addPack(list, '과일'); ok(p1 && p1.name === '과일', '꾸러미 만들기');
const p2 = S.addPack(list, '과일'); ok(p2.name === '과일 (2)', '같은 이름은 (2)');
let r = S.addWord(list, p1.id, '사과', { photo: true }); ok(r.ok && r.word.photo, '사진 낱말 넣기');
r = S.addWord(list, p1.id, '돼지고기김치볶음밥'); ok(r.ok && !r.word.photo, '사진 없는 낱말 넣기');
r = S.addWord(list, p1.id, '사과'); ok(!r.ok, '같은 낱말 거절');
r = S.addWord(list, p1.id, 'abc'); ok(!r.ok, '한글 아닌 낱말 거절');
const wid = list.packs[0].words[1].id;
r = S.updateWord(list, p1.id, wid, '김치볶음밥'); ok(r.ok && list.packs[0].words[1].word === '김치볶음밥', '낱말 고치기');
r = S.updateWord(list, p1.id, wid, '사과'); ok(!r.ok, '고칠 때도 같은 낱말 거절');
ok(S.moveWord(list, p1.id, wid, -1) && list.packs[0].words[0].id === wid, '낱말 순서 바꾸기');
ok(!S.moveWord(list, p1.id, wid, -1), '맨 앞에서 더 앞으로는 안 돼요');
S.renamePack(list, p2.id, '채소'); eq(list.packs.map(p => p.name), ['과일', '채소'], '이름 바꾸기');
ok(S.movePack(list, p2.id, -1) && list.packs[0].id === p2.id, '꾸러미 순서 바꾸기');
// 저장 → 불러오기(같은 내용)
const text = S.dump(list), back = S.load(text);
eq(back, JSON.parse(text), '저장한 글을 다시 불러오면 같아요');
// 깨진 값 정리
eq(S.load('나쁜 값'), S.empty(), '깨진 글 → 빈 목록');
eq(S.load(null), S.empty(), 'null → 빈 목록');
const dirty = S.load(JSON.stringify({ packs: [{ id: 'a', name: '<b>x</b>', words: [{ word: '사과' }, { word: '사과' }, { word: 'abc' }, null, { word: '배', photo: 1 }] }, { id: 'a', name: '중복 id' }, 'x'] }));
ok(dirty.packs.length === 1 && dirty.packs[0].words.length === 2 && dirty.packs[0].words[1].photo === true, '중복·잘못된 낱말·중복 꾸러미 id 정리');
ok(!/[<>]/.test(dirty.packs[0].name), '꾸러미 이름에서 꺾쇠 빼기');
// 지우기 → 사진 id 돌려주기
const ids = S.removePack(list, p1.id); ok(ids.length === 1 && list.packs.length === 1, '꾸러미 지우기 → 사진 낱말 id(IndexedDB 에서 함께 지움)');
ok(S.removeWord(back, back.packs[1].id, back.packs[1].words[0].id) && back.packs[1].words.length === 1, '낱말 지우기');

/* ── 내보내기 형식 ── */
list = S.empty(); const pk = S.addPack(list, '우리 반');
S.addWord(list, pk.id, '사과', { photo: true }); S.addWord(list, pk.id, '김치 볶음밥'); S.addWord(list, pk.id, '돼지고기김치볶음밥', { photo: true });
const PH = 'data:image/webp;base64,UklGRhIAAABXRUJQVlA4TAYAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
const doc = S.exportDoc(list, [pk.id], id => (list.packs[0].words.find(w => w.id === id).word === '사과' ? PH : null));
ok(doc.format === 'jm-hangul-pack' && doc.v === 1 && doc.app === '글자 짝꿍' && typeof doc.exported === 'string', '내보내기 머리(format·v·app·exported)');
eq(doc.packs.length, 1, '꾸러미 1개');
eq(doc.packs[0].words, [{ word: '사과', photo: PH }, { word: '김치볶음밥', say: '김치 볶음밥' }, { word: '돼지고기김치볶음밥' }], '낱말·사진(dataURL)·읽는 소리 — 사진을 못 읽으면 낱말만');
ok(!JSON.stringify(doc).includes('"id"'), '내보내기에 기기 안 id 는 넣지 않아요');
ok(S.sizeOf(JSON.stringify(doc)) > 0 && S.WARN_BYTES >= 1024 * 1024, '크기 계산 · 경고 기준');

/* ── 가져오기 ── */
let L2 = S.empty(); S.addPack(L2, '우리 반');
let im = S.importDoc(JSON.stringify(doc), L2);
ok(!im.error && im.added.length === 1 && L2.packs.length === 2, '가져오기: 새 꾸러미로 더해요');
eq(L2.packs[1].name, '우리 반 (2)', '같은 이름이면 (2)');
eq(L2.packs[1].words.map(w => [w.word, w.photo, w.say]), [['사과', true, '사과'], ['김치볶음밥', false, '김치 볶음밥'], ['돼지고기김치볶음밥', false, '돼지고기김치볶음밥']], '낱말·사진 표시·읽는 소리');
ok(im.added[0].photos.length === 1 && im.added[0].photos[0].dataUrl === PH && im.added[0].photos[0].id === L2.packs[1].words[0].id, '사진은 새 낱말 id 로(IndexedDB 에 넣을 것)');
// 나쁜 파일
ok(S.importDoc('{없음', S.empty()).error, 'JSON 아님 → 오류');
ok(S.importDoc(JSON.stringify({ format: 'other', packs: [] }), S.empty()).error, '다른 형식 → 오류');
ok(/새 판/.test(S.importDoc(JSON.stringify({ format: 'jm-hangul-pack', v: 9, packs: [] }), S.empty()).error), '더 새 판 → 오류');
const evil = { format: 'jm-hangul-pack', v: 1, packs: [{ name: '<script>', words: [{ word: '사과', photo: 'javascript:alert(1)' }, { word: 'abc' }, { word: '배', photo: 'data:text/html;base64,PGI+' }, '포도', { word: '사과' }] }] };
let L3 = S.empty(); im = S.importDoc(evil, L3);
ok(!im.error && L3.packs[0].words.map(w => w.word).join() === '사과,배,포도', '나쁜 사진은 버리고 낱말만, 한글 아닌·같은 낱말은 빼요');
ok(L3.packs[0].words.every(w => !w.photo) && im.added[0].photos.length === 0, '이미지 dataURL 이 아니면 사진 없음');
ok(im.skipped.length === 4 && !/[<>]/.test(L3.packs[0].name), '빠진 것 목록 4개 · 이름 꺾쇠 제거');
// 돌려 보기: 내보낸 것을 가져와 다시 내보내면 같은 낱말
const again = S.exportDoc(L2, [L2.packs[1].id], id => (id === L2.packs[1].words[0].id ? PH : null));
eq(again.packs[0].words, doc.packs[0].words, '내보내기 → 가져오기 → 내보내기 = 같은 내용');

/* ── 엔진 연결 약속(사진 주소를 그림 자리에) ── */
const it = Wd.item({ id: 'w-1', word: '사과', pic: 'blob:https://viceom81.github.io/1234-5678', source: 'custom' });
ok(it && it.pic.startsWith('blob:') && it.source === 'custom', '엔진 item 이 사진 주소를 pic 로 받아요');
ok(/^<img src="blob:/.test(Wd.pic(it)), '엔진 pic() 이 <img> 로 그려요');
ok(/^<img src="data:image\/webp/.test(Wd.pic(Wd.item({ id: 'w-2', word: '포도', pic: PH }))), 'dataURL 도 <img>');
ok(/<svg/.test(Wd.pic(Wd.item({ id: 'w-3', word: '김치볶음밥', source: 'custom' }))), '사진 없으면 글자 카드(SVG)');
const plan = L.planWord('easy', '돼지고기김치볶음밥', false, { scope: 'level' });
ok(plan.long && plan.build.length >= 1, '긴 낱말은 엔진이 덩어리로(쉬움은 핵심 덩어리만)');

console.log('store.test.mjs: ' + n + '개 통과');
