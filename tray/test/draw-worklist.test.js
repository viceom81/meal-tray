// node tray/test/draw-worklist.test.js — 새로 그릴 메뉴 작업 목록(tray/data/menu-draw-worklist.json) 형식·일관성·도구 결과 일치
const fs = require('fs'), path = require('path'), assert = require('assert'), cp = require('child_process');
const root = path.join(__dirname, '..', '..');
const W = JSON.parse(fs.readFileSync(path.join(root, 'tray/data/menu-draw-worklist.json'), 'utf8'));
const LIB = require('../js/photo-library.js');
const lib = LIB.create(JSON.parse(fs.readFileSync(path.join(root, 'tray/data/meal-photo-index.json'), 'utf8')));
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const fresh = W.items.filter(i => i.tier === 'new'), chk = W.items.filter(i => i.tier === 'check');
ok(W.version === 1 && fresh.length === W.stats.new.menus && chk.length === W.stats.check.menus, '개수가 통계와 같음');
ok(fresh.every((i, k) => i.rank === k + 1), '순위는 1부터 빠짐없이');
ok(fresh.every((i, k) => k === 0 || fresh[k - 1].count >= i.count), '등장 횟수 많은 순');
ok(W.items.every(i => i.status === 'todo' && i.file === i.name + '.webp' && /^[가-힣]+$/.test(i.name)), '상태 todo·파일 이름 규칙(한글만 + .webp)');
ok(new Set(W.items.map(i => i.name)).size === W.items.length, '이름 중복 없음');
ok(W.items.every(i => !lib.has(i.name)), '창고(별칭 포함)에 이미 그림 있는 이름은 목록에 없음');
ok(W.items.every(i => i.count === i.jeongmun + i.baebong && ['정문', '배봉', '정문+배봉'].includes(i.schools)), '학교별 횟수 합');
ok(chk.every(i => i.candidate && lib.has(i.candidate) && i.batch === null && i.rank === null), '확인 필요는 후보 그림이 창고에 있고 묶음·순위 없음');
const bat = Object.fromEntries(W.batches.map(b => [b.id, b]));
ok(W.batches.every(b => b.names.length >= 1 && b.names.length <= 10), '묶음은 10개 이하');
ok(W.batches.filter(b => b.id !== 'T0').filter(b => b.names.length < 8).length <= 4, '8개 미만 묶음은 파도마다 꼬리 하나뿐');
ok(fresh.every(i => bat[i.batch] && bat[i.batch].names.includes(i.name)), '모든 새 메뉴가 묶음 하나에 들어 있음');
ok(W.batches.reduce((s, b) => s + b.names.length, 0) === fresh.length, '묶음 합 = 새 메뉴 수');
ok(bat.T0.names.length === 10 && bat.T0.names.every(x => fresh.find(i => i.name === x).category === '후식·과일'), '시험 묶음 T0 = 과일 10종');
ok(fresh.filter(i => i.wave > 0).every(i => i.wave === (i.rank <= 100 ? 1 : i.rank <= 200 ? 2 : i.rank <= 300 ? 3 : 4)), '파도는 100/200/300 선');
// 도구로 다시 만든 것과 같음(정문 메뉴 자료·배봉 메뉴·창고가 바뀌었는데 목록을 안 고친 경우를 잡음)
try { cp.execFileSync(process.execPath, [path.join(root, 'tools/build-draw-worklist.mjs'), '--check'], { stdio: 'pipe' }); ok(true, '도구 결과와 같음'); }
catch (e) { assert.fail('tools/build-draw-worklist.mjs --check 불일치: ' + String(e.stdout || e.message)); }
console.log('draw-worklist 시험 통과: ' + n + '개');
