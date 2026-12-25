// 날씨 고르기·미세먼지 고르기 수준별 점검: node weather/test/levels/levels.test.mjs
//  수준별 문항에 정답이 늘 들어 있는지 · 보기 수(2·3·4) · 기온·바람 낱말이 JMTempBands·JMWindLogic 과 같은지 · 저장 키 jm.level.<id>
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const G = globalThis, noop = () => {}, store = {};
G.window = G;
G.location = { search: '', href: 'http://localhost/weather/' };
G.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const el = () => ({ style: {}, setAttribute: noop, appendChild: noop, addEventListener: noop, classList: { add: noop, remove: noop, toggle: noop } });
G.document = { readyState: 'complete', currentScript: null, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener: noop, dispatchEvent: noop, createElement: el, head: el(), body: el() };
G.addEventListener = noop;
G.CustomEvent = class { constructor(n, o) { this.type = n; this.detail = o && o.detail; } };
const JS = new URL('../../js/', import.meta.url);
for (const f of ['config.js', 'temp-bands.js', 'wind-logic.js', 'level-kit.js', 'weather-quiz.js', 'dust-activity.js']) vm.runInThisContext(readFileSync(new URL(f, JS), 'utf8'), { filename: f });
const TB = G.JMTempBands, WL = G.JMWindLogic, Q = G.JMWeatherQuiz, D = G.JMDustAct;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// ── 날씨 고르기 ──
ok(JSON.stringify(Q.LEVELS.map((l) => [l.num, l.name, l.n])) === '[[1,"쉬움",2],[2,"보통",3],[3,"어려움",4]]', '수준 3개: 쉬움 2장 · 보통 3장 · 어려움 4장');
ok(Q.LEVEL_KEY === 'jm.level.wquiz', '저장 키 jm.level.wquiz');
ok(Q.levelNum('hard') === 3 && Q.levelNum('2') === 2 && Q.levelNum(1) === 1 && Q.levelNum('x') === 0 && Q.levelNum(null) === 0, 'levelNum');
const WXIDS = Q.WX.map((w) => w.id);
for (let lv = 1; lv <= 3; lv++) {
  const want = Q.LEVELS[lv - 1].n;
  for (const wx of WXIDS) for (let t = -20; t <= 40; t++) for (const wd of WL.BANDS.map((b) => b.id)) {
    const T = { wx, tp: TB.simple4(t).id, wd };
    for (const topic of ['weather', 'temp', 'both']) {
      const qs = Q.planQs(lv, topic, T);
      const kinds = lv === 3 ? ['wx', 'tp', 'wd'] : topic === 'temp' ? ['tp'] : topic === 'both' ? ['wx', 'tp'] : ['wx'];
      ok(JSON.stringify(qs.map((q) => q.kind)) === JSON.stringify(kinds), `수준${lv} ${topic} 문제 종류 ${qs.map((q) => q.kind)}`);
      for (const q of qs) {
        ok(q.choices.length === want, `수준${lv} ${q.kind} 보기 ${q.choices.length}장`);
        ok(q.choices.some((c) => c.id === q.ans), `수준${lv} ${q.kind} 보기에 정답(${q.ans}) 들어 있음`);
        ok(new Set(q.choices.map((c) => c.id)).size === q.choices.length, '보기 중복 없음');
        if (q.kind === 'tp') {   // 기온 낱말 = JMTempBands 4칸 낱말 그대로, 정답 낱말 = 오늘 기온의 simple4
          q.choices.forEach((c) => ok(TB.s4(c.id) && TB.s4(c.id).word === c.word && c.svg === TB.s4(c.id).svg, `기온 보기 ${c.id} 낱말 ${c.word} = JMTempBands`));
          const a = q.choices.find((c) => c.id === q.ans); ok(a.word === TB.simple4(t).word, `기온 ${t}° 정답 낱말 ${a.word} = ${TB.simple4(t).word}`);
        }
        if (q.kind === 'wd') {   // 바람 낱말 = JMWindLogic 단계 낱말 그대로
          q.choices.forEach((c) => { const b = WL.BANDS.find((x) => x.id === c.id); ok(b && b.word === c.word && b.say === c.say, `바람 보기 ${c.id} 낱말 ${c.word} = JMWindLogic`); });
        }
        if (q.kind === 'wx') q.choices.forEach((c) => ok(Q.WX.find((w) => w.id === c.id).word === c.word, '날씨 낱말'));
      }
    }
  }
}
// 어려움: 바람을 모르면 바람 문제만 빠져요(기온·날씨는 그대로)
ok(JSON.stringify(Q.planQs(3, 'weather', { wx: 'clear', tp: 'hot', wd: null }).map((q) => q.kind)) === '["wx","tp"]', '풍속 모르면 어려움은 날씨+기온');
ok(Q.windId(0.5) === 'none' && Q.windId(2) === 'soft' && Q.windId(5) === 'strong' && Q.windId(10) === 'gale' && Q.windId(null) === null, '풍속 → 바람 단계 = JMWindLogic');
// 쉬움 2장: 기온 보기에서 정답과 가장 다른 낱말이 함께 나와요
// 바람이 많이 부는 날(windy)은 쉬움·보통에도 바람 문제가 붙어요(기온만 고른 날은 빼고)
{ const W = { wx: 'clear', tp: 'cold', wd: 'strong', windy: true }, k = (l, t) => Q.planQs(l, t, W).map((q) => q.kind).join();
  ok(k(1, 'weather') === 'wx,wd' && k(2, 'both') === 'wx,tp,wd' && k(1, 'temp') === 'tp' && k(3, 'weather') === 'wx,tp,wd', '바람 부는 날 문제 종류'); }
for (const id of ['hot', 'warm', 'cool', 'cold']) { const q = Q.planQs(1, 'temp', { tp: id })[0]; ok(q.choices.length === 2 && q.choices.some((c) => c.id === id), '쉬움 기온 ' + id); }

// 기온·바람 보기는 줄·기호가 아니라 날씨 장면(js/wx-scene.js): 보기마다 장면이 다르고, 바람 장면의 풍속은 그 단계 안에 있어요
{ const tp = Q.TP.map((t) => Q.sceneSpec('tp', t.id, 'winter')), wd = WL.BANDS.map((b) => Q.sceneSpec('wd', b.id, 'autumn'));
  ok(new Set(tp.map((s) => s.season)).size === 4 && tp.every((s) => Q.windId(s.ms) === 'none'), '기온 장면 4장: 계절이 모두 다르고 바람은 없어요');
  WL.BANDS.forEach((b, i) => ok(wd[i].season === 'autumn' && Q.windId(wd[i].ms) === b.id, '바람 장면 ' + b.id)); ok(Q.sceneSpec('wd', 'x') === null && Q.sceneSpec('tp', 'x') === null, '모르는 보기는 장면 없음'); }

// ── 미세먼지 고르기 ──
ok(D.LEVELS.length === 3 && D.LEVELS.map((l) => l.name).join() === '쉬움,보통,어려움', '수준 3개');
ok(D.BAD_GRADE === 3 && JSON.stringify(D.WORD) === '{"1":"좋음","2":"보통","3":"나쁨","4":"매우나쁨"}', '등급 낱말 = 상황판(좋음·보통·나쁨·매우나쁨)');
const faceFile = (g) => readFileSync(new URL('../../' + D.FACE[g], import.meta.url)).length > 0;
for (let g = 1; g <= 4; g++) {
  ok(faceFile(g), `얼굴 그림 파일 ${g}`);
  // 쉬움: 좋음/나쁨 2칸, 정답은 3등급 이상이면 나쁨
  const e = D.plan(1, g);
  ok(e.options.length === 2 && e.options.map((o) => o.label).join() === '좋음,나쁨', `쉬움 ${g}등급 보기 좋음·나쁨`);
  ok(e.options.some((o) => o.id === e.answer) && e.answer === (g >= 3 ? 'bad' : 'good'), `쉬움 ${g}등급 정답 ${e.answer}`);
  e.options.forEach((o) => ok(o.face && D.FACE[o.face], '쉬움 보기에 얼굴 그림'));
  // 보통: 4등급 얼굴 4장, 정답 = 오늘 등급
  const m = D.plan(2, g);
  ok(m.options.length === 4 && m.options.map((o) => o.label).join() === '좋음,보통,나쁨,매우나쁨' && m.answer === String(g) && m.options.some((o) => o.id === m.answer), `보통 ${g}등급`);
  // 어려움: 마스크·창문·놀이 세 종류, 정답은 한 개
  for (let c = 0; c < 3; c++) {
    const h = D.plan(3, g, c);
    ok(h.options.length === 2 && h.options.filter((o) => o.id === h.answer).length === 1, `어려움 ${g}등급 ${h.kind} 정답 한 개`);
    const bad = g >= 3;
    const exp = { mask: bad ? 'maskon' : 'maskoff', window: bad ? 'winshut' : 'winopen', play: bad ? 'inside' : 'outside' }[h.kind];
    ok(h.answer === exp, `어려움 ${g}등급 ${h.kind} 정답 ${h.answer}`);
    h.options.forEach((o) => ok(o.label && o.say && o.art, '행동 보기: 낱말·읽기·그림'));
  }
}
ok(D.plan(3, 1, 0).kind === 'mask' && D.plan(3, 1, 1).kind === 'window' && D.plan(3, 1, 2).kind === 'play' && D.plan(3, 1, 3).kind === 'mask', '어려움은 마스크 → 환기 → 놀이 차례');
ok(D.plan(1, 9) === null && D.plan(2, 0) === null, '이상한 등급은 문제 없음');
// 판정은 틀의 judge 한 곳과 같아요
const K = G.JMLevelKit.logic;
for (let lv = 1; lv <= 3; lv++) for (let g = 1; g <= 4; g++) { const q = D.plan(lv, g, 1); const spec = {}; ok(K.judge(spec, q, q.answer) && q.options.filter((o) => K.judge(spec, q, o.id)).length === 1, `틀 판정 수준${lv} ${g}`); }
// 저장 키: 틀과 같은 모양
ok(K.storageKey('dustact') === 'jm.level.dustact' && K.storageKey('wquiz') === 'jm.level.wquiz', '저장 키 jm.level.<id>');
// 오늘 공기 읽기: 상황판이 이미 가진 값만
ok(D.read({ WEATHER_BOARD: { dust: { overall: 3 } } }) === 3 && D.read({ WS_BOARD: { dust: { pm10: { grade: 2 }, pm25: { grade: 4 } } } }) === 4 && D.read({}) === null, '오늘 공기 읽기');
console.log(`levels.test: 확인 ${n}개 모두 통과`);
