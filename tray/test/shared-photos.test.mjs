// 새 학교 공용 급식 그림(tray/photos_shared)과 별칭표가 서로 맞는지. 실행: node tray/test/shared-photos.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { HOUSES } from '../../tools/store/schools.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rd = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const C = createRequire(import.meta.url)(path.join(root, 'tray/js/core.js'));
const names = rd('tray/data/shared/photo-names.json'), al = rd('tray/data/shared/photo-alias.json').aliases, man = rd('tray/data/shared/photo-alias-manual.json');
const food = Object.fromEntries(rd('photos_food.json').map((n) => [n, true])), own = Object.fromEntries(names.map((n) => [n, 'photos_shared/' + n]));
const files = fs.readdirSync(path.join(root, 'tray/photos_shared')).map((f) => f.normalize('NFC'));
assert.deepEqual(files.sort(), names.map((n) => n + '.webp').sort(), '그림 파일과 이름 목록이 같다');
for (const f of files) assert.ok(fs.statSync(path.join(root, 'tray/photos_shared', f)).size < 90e3, '가벼운 그림: ' + f);
for (const [a, t] of Object.entries(al)) { assert.ok(food[t] || own[t], '별칭이 가리키는 그림이 있다: ' + a); assert.ok(!food[a] && !own[a], '그림이 있는 이름은 별칭이 아니다: ' + a); }
for (const n of man.not) assert.ok(!al[n], '잇지 않기로 한 이름: ' + n);
const pic = (n) => decodeURIComponent(C.resolvePhoto(n, food, own, al) || '');
assert.equal(pic('친환경보리밥'), '../photos_food/찰보리밥.png');
assert.equal(pic('무항생제달걀찜'), 'photos_shared/달걀찜');
assert.equal(pic('배추김치'), '../photos_food/배추김치.png');
for (const h of HOUSES) { assert.equal(h.trayPhotos.base, 'photos_shared/', h.id + ' 가 공용 그림을 쓴다'); assert.ok(!/baebong/.test(JSON.stringify(h.trayPhotos))); }
assert.ok(!/photos_shared/.test(fs.readFileSync(path.join(root, 'weather/schools/jeongmun.json'), 'utf8') + fs.readFileSync(path.join(root, 'weather/schools/baebong.json'), 'utf8')), '정문·배봉초는 그대로');
console.log(`새 학교 급식 그림 ${names.length}장, 별칭 ${Object.keys(al).length}개 통과`);
