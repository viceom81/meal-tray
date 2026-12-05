// 교사 전용 문(js/admin-gate.js) 점검: node weather/test/gate/gate.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

function fresh(cfg, search, adminOn) {
  const cls = new Set(), handlers = {};
  globalThis.window = globalThis;
  globalThis.WEATHER_CONFIG = cfg;
  globalThis.location = { search: search || '' };
  globalThis.document = { readyState: 'complete', addEventListener() {}, removeEventListener() {}, getElementById() { return null; }, body: { appendChild() {} }, documentElement: { classList: { toggle(c, on) { on ? cls.add(c) : cls.delete(c); } } } };
  globalThis.addEventListener = (t, f) => { handlers[t] = f; };
  let on = !!adminOn; globalThis.JMAdminMode = { on: () => on };
  delete globalThis.JMAdminGate;
  delete require.cache[require.resolve('../../js/admin-gate.js')];
  require('../../js/admin-gate.js');
  return { G: globalThis.JMAdminGate, cls, setAdmin(v) { on = v; handlers['jm-admin-mode'] && handlers['jm-admin-mode'](); } };
}

// 기본: 문 켜짐, 학생 기기 → 잠금
let t = fresh({ adminGate: true }, '', false);
ok(t.G.active() && !t.G.allowed(), '학생 기기: 문 켜짐·허용 안 됨');
ok(t.cls.has('jm-gate-lock'), '학생 기기: jm-gate-lock 클래스');
// 선생님 기기로 바뀌면 풀림(이벤트 따라감)
t.setAdmin(true);
ok(t.G.allowed() && !t.cls.has('jm-gate-lock'), '선생님 기기: 허용·클래스 꺼짐');
t.setAdmin(false);
ok(!t.G.allowed() && t.cls.has('jm-gate-lock'), '선생님 기기 끄면 다시 잠김');
// adminGate:false → 예전처럼 모두 보임
t = fresh({ adminGate: false }, '', false);
ok(!t.G.active() && t.G.allowed() && !t.cls.has('jm-gate-lock'), 'adminGate:false 폴백');
// ?admin=off 폴백
t = fresh({ adminGate: true }, '?x=1&admin=off', false);
ok(!t.G.active() && t.G.allowed(), '?admin=off 폴백');
t = fresh({ adminGate: true }, '?admin=offline', false);
ok(t.G.active(), '?admin=offline 은 폴백이 아니에요');
// 설정이 없으면(adminGate 미지정) 켜짐
t = fresh({}, '', false);
ok(t.G.active(), 'adminGate 미지정 = 켜짐');
// ask: 허용이면 바로 cb
let hit = 0; t = fresh({ adminGate: false }, '', false); t.G.ask(() => hit++); ok(hit === 1, '허용이면 확인 없이 실행');
console.log('gate.test.mjs: ' + n + ' checks passed');
