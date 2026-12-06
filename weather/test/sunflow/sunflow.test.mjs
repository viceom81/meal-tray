// node weather/test/sunflow/sunflow.test.mjs — 해 → 날씨 자세히 ↔ 활동 흐름 상태 기계(js/sun-flow.js step) 시험
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const G = globalThis; G.window = G;
vm.runInThisContext(readFileSync(new URL('../../js/sun-flow.js', import.meta.url), 'utf8'), { filename: 'sun-flow.js' });
const F = G.JMSunFlow; let n = 0; const fails = [];
const ok = (c, m) => { n++; if (!c) { fails.push(m); console.log('FAIL', m); } };
const run = (s, evs) => { let fx = []; for (const e of evs) { const r = F.step(s, e); s = r.state; fx = fx.concat(r.fx.map(f => f.do)); } return { s, fx }; };
let r = run(F.initial(), [{ type: 'open', tab: 'now' }]);
ok(r.s.view === 'weather' && r.s.tab === 'now', '해 → 날씨 자세히');
// 해 → 자세히 → 칸 → 활동 → 뒤로 → 자세히 → 닫기
r = run(F.initial(), [{ type: 'open' }, { type: 'tab', tab: 'more' }, { type: 'go', kind: 'wind', from: 'cell' }]);
ok(r.s.view === 'act' && r.s.act === 'wind' && r.s.ret === 'more' && r.fx.join() === 'openAct', '칸 → 활동(돌아올 탭 기억)');
let b = F.step(r.s, { type: 'back' });
ok(b.state.view === 'weather' && b.state.tab === 'more' && b.fx.map(f => f.do).join() === 'closeAct,reopenWeather', '뒤로 1 = 활동 닫고 보던 탭으로');
b = F.step(b.state, { type: 'back' });
ok(b.state.view === 'closed' && b.fx[0].do === 'closeAll', '뒤로 2 = 닫기');
ok(F.step(b.state, { type: 'back' }).fx.length === 0, '닫힌 뒤 뒤로는 아무것도 안 함');
// 공부 탭 → 활동 → 활동(바 단추) → ☼
r = run(F.initial(), [{ type: 'open' }, { type: 'tab', tab: 'study' }, { type: 'go', kind: 'thermo', from: 'study' }, { type: 'go', kind: 'dust', from: 'dock' }]);
ok(r.s.act === 'dust' && r.s.ret === 'study' && r.fx.join() === 'openAct,closeAct,openAct', '활동 사이 바로 이동(돌아올 곳 그대로)');
let w = F.step(r.s, { type: 'weather' });
ok(w.state.view === 'weather' && w.state.tab === 'study', '☼ → 날씨(공부 탭)');
// ✕ = 전체 닫기
ok(F.step(r.s, { type: 'close' }).state.view === 'closed' && F.step(r.s, { type: 'close' }).fx.map(f => f.do).join() === 'closeAct,closeAll', '✕ 한 번 전체 닫기');
// 알약 온도계(직접): ◀ = 전체 닫기, ☼ = 날씨
r = run(F.initial(), [{ type: 'adopt', kind: 'thermo' }]);
ok(r.s.view === 'act' && r.s.from === 'direct', '직접 열린 활동도 틀');
ok(F.step(r.s, { type: 'back' }).state.view === 'closed', '직접 열린 활동 ◀ = 닫기');
ok(F.step(r.s, { type: 'weather' }).state.view === 'weather', '직접 열린 활동 ☼ = 날씨');
// 활동이 스스로 닫히면 날씨로 · 날씨 창이 따로 닫히면 틀도 닫힘
r = run(F.initial(), [{ type: 'open' }, { type: 'go', kind: 'quiz' }, { type: 'actEnded' }]);
ok(r.s.view === 'weather' && r.fx.includes('reopenWeather'), '활동 스스로 끝 → 날씨');
ok(run(F.initial(), [{ type: 'open' }, { type: 'modalEnded' }]).s.view === 'closed', '날씨 창 닫힘 → 틀 닫힘');
ok(run(F.initial(), [{ type: 'go', kind: 'wind' }]).s.view === 'closed', '틀이 없을 때 go 는 무시');
console.log(fails.length ? 'FAIL ' + fails.length : 'OK ' + n); process.exit(fails.length ? 1 : 0);
