// node tray/test/photo-library.test.js — 공용 급식 사진 창고: 이름 정리·별칭 찾기·목록 형식·저장소 파일 일치
const fs = require('fs'), path = require('path'), assert = require('assert'), cp = require('child_process');
const root = path.join(__dirname, '..', '..');
const LIB = require('../js/photo-library.js');
const HL = require('../../weather/js/hangul-logic.js');
const index = JSON.parse(fs.readFileSync(path.join(root, 'tray', 'data', 'meal-photo-index.json'), 'utf8'));
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };

// 1) 이름 정리: hangul-logic.js normalizeMenu 와 같은 규칙 + 앞 꾸밈말 제거
const raw = ['돼지고기김치볶음밥1.5.6.9.10.', '*친환경현미밥', '우유(백색)2.', '배추김치(완)9.', '요구르트/바나나', '배추 김치 (9)',
  '임연수카레구이(5.6)', '@카레라이스', '포기김치<br/>깍두기', '유기농 친환경 쌀밥', '수제등심돈까스(1.2.5.6.10.12.13)', '[고]치즈떡볶이', '(완)배추김치'];
raw.forEach(s => eq(LIB.splitMenu(s), HL.normalizeMenu(s), '정리 규칙 다름: ' + s));
raw.forEach(s => eq(LIB.fallbackNormalize(s), HL.normalizeMenu(s), '대체 정리 코드가 다름: ' + s));
eq(LIB.keyOf('*친환경현미밥'), '현미밥'); eq(LIB.keyOf('유기농 친환경 쌀밥'), '쌀밥'); eq(LIB.keyOf('배추 김치 (9)'), '배추김치');
eq(LIB.keyOf('수제등심돈까스(1.2.5)'), '수제등심돈까스', '「수제」는 지우지 않음'); eq(LIB.keyOf('한우'), '한우', '꾸밈말만 남으면 그대로');
eq(LIB.keyOf(''), ''); eq(LIB.keyOf(null), '');

// 1-1) 파이썬 쪽(tools/meal_photo_lib.py)도 같은 결과
try {
  const py = cp.execFileSync('python3', ['-I', '-c', 'import sys,json;sys.path.insert(0,sys.argv[1]);import meal_photo_lib as L;print(json.dumps([[L.split_menu(s),L.key_of(s)] for s in json.loads(sys.argv[2])],ensure_ascii=False))',
    path.join(root, 'tools'), JSON.stringify(raw)], { encoding: 'utf8' });
  JSON.parse(py).forEach(([a, k], i) => { eq(a, HL.normalizeMenu(raw[i]), '파이썬 정리 다름: ' + raw[i]); eq(k, LIB.keyOf(raw[i]), '파이썬 열쇠 다름: ' + raw[i]); });
} catch (e) { if (e.code === 'ENOENT') console.log('python3 없음 — 파이썬 비교 건너뜀'); else throw e; }

// 2) 목록 형식
eq(LIB.validate(index), [], '목록 형식 문제');
ok(index.drive && index.drive.folderId && index.drive.account === 'viceom81@gmail.com', '드라이브 폴더 정보');
ok(index.sources['정문_생성'] && index.sources['배봉_게시판'], '출처 자리(정문_생성·배봉_게시판)');

// 3) 저장소 사진과 목록이 같음(드라이브에 올린 것 = 저장소 photos/ 전부)
const photos = JSON.parse(fs.readFileSync(path.join(root, 'photos.json'), 'utf8')).sort();
const lib = LIB.create(index);
eq(lib.names(), photos, '목록 메뉴 = photos.json');
photos.forEach(p => {
  const f = lib.find(p); ok(f && f.via === 'exact' && f.name === p, '정확히 찾기: ' + p);
  ok(fs.existsSync(path.join(root, f.orig)) && fs.existsSync(path.join(root, f.food)), '파일 있음: ' + p);
  ok(f.photo.drive && f.photo.drive.id, '드라이브 id: ' + p);
});

// 4) 별칭·나이스 원문으로 찾기(학교 구분 없음)
const cases = { '포기김치(9)': '배추김치', '김치': '배추김치', '배추김치(완)9.': '배추김치', '*친환경현미밥': '현미밥', '귤': '감귤', '멜론': '메론',
  '돈가스(1.5)': '수제등심돈까스', '요거트': '요플레', '코울슬로': '양배추코울슬로', '육계장': '육개장', '흰쌀밥': '칼슘강화쌀밥', '유기농 귤': '감귤' };
Object.keys(cases).forEach(k => { const f = lib.find(k); ok(f && f.name === cases[k], '별칭 찾기: ' + k + ' → ' + (f && f.name)); });
eq(lib.find('포기김치').via, 'alias'); eq(lib.find('없는메뉴'), null); eq(lib.find(''), null);
eq(lib.url('포기김치', '../'), '../photos_food/' + encodeURIComponent('배추김치') + '.png', '주소 = 기존 앱과 같은 photos_food 경로');
eq(lib.url('없는메뉴', '../'), null);
const set = lib.nameSet(); ok(set['배추김치'] && set['포기김치'] && !set['없는메뉴'], 'nameSet 에 별칭 포함');

// 5) 대표·후보 규칙: 후보(candidate)는 대표로 안 쓰고, 한 메뉴에 여러 장이면 main 1장
const t = JSON.parse(JSON.stringify(index));
t.menus['배추김치'].photos.push({ source: '배봉_게시판', school: '서울배봉초등학교', generated: 'photo', status: 'candidate', main: false, repo: { orig: 'photos_extra/배봉_게시판/배추김치_20261207_s3.png' }, drive: {} });
eq(LIB.validate(t), [], '후보 사진 추가해도 형식 통과');
eq(LIB.create(t).find('배추김치').photo.source, '정문_생성', '대표는 그대로');
t.menus['배추김치'].photos[1].main = true; ok(LIB.validate(t).length >= 2, '후보가 대표면 잡아냄(대표 2장·후보 대표)');
const t2 = { version: 1, sources: index.sources, aliases: {}, menus: { '깍두기': { photos: [{ source: '배봉_게시판', generated: 'photo', status: 'candidate', main: false, repo: { orig: 'x.png' } }] } } };
eq(LIB.create(t2).find('깍두기'), null, '후보만 있으면 없음으로 봄');
ok(LIB.validate({ version: 1, sources: {}, aliases: { '김치': '배추김치' }, menus: {} }).some(m => /별칭/.test(m)), '없는 메뉴를 가리키는 별칭 잡아냄');

// 6) 앱이 쓰는 이름(급식판 core.clean 결과)도 그대로 찾힘
const C = require('../js/core.js');
['임연수카레구이(5.6)', '배추김치(9)', '*단무지', '@카레라이스'].forEach(s => { const c = C.clean(s); if (photos.includes(c)) ok(lib.find(c).name === c, 'core.clean 이름: ' + c); });

console.log('photo-library 시험 통과: ' + n + '개');
