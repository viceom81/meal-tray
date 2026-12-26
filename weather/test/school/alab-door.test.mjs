// 「에이랩」 입구가 배봉초 첫 화면(왼쪽 유리문)에 보이는지: node weather/test/school/alab-door.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ROOT = new URL('../../', import.meta.url).pathname, read = (f) => readFileSync(ROOT + f, 'utf8');
const c = { window: {} }; vm.runInNewContext(read('schools/baebong.js'), c);
const p = c.window.JM_SCHOOLS.baebong;
assert.equal(p.features.gallery, true, '배봉: 에이랩 켜짐');
assert.ok(!p.scene.layout.hideGalleryDoor, '배봉: 에이랩 문을 숨기지 않음');
const own = read('css/baebong-plate.css').split('\n').filter((l) => l.includes('#geEntry'));
assert.ok(own.length >= 6, '배봉 문패 모양이 있음');
assert.ok(own.every((l) => l.includes('html[data-school="baebong"]')), '문패 모양은 배봉에만 적용(정문 그대로)');
assert.match(read('js/gallery-entry.js'), /JMSchool && !JMSchool\.isDefault/, '유리문 빛·「눌러요」는 정문에 더하지 않음');
console.log('alab-door: 5 통과');
