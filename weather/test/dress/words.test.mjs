// node weather/test/dress/words.test.mjs — 「오늘 뭐 입을까?」 말: 옷마다 입는 동사 · 벗는 동사 · 이름 조사 · 캐릭터 그림 manifest
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';
const noop = () => {};
const win = {
  localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
  location: { search: '' }, addEventListener: noop, setInterval: noop, setTimeout: noop, clearInterval: noop, clearTimeout: noop,
  document: { readyState: 'loading', getElementById: () => null, addEventListener: noop, querySelector: () => null, createElement: () => ({ style: {}, appendChild: noop, setAttribute: noop }), head: { appendChild: noop } },
  CustomEvent: class {}, URLSearchParams, Date, Math, JSON, console, encodeURIComponent,
};
win.window = win; win.globalThis = win;
vm.createContext(win);
const dir = new URL('../../js/', import.meta.url);
for (const f of ['config.js', 'temp-bands.js', 'mascot-outfit.js', 'outfit-kit.js', 'dress-rules.js', 'dress-art.js', 'dress-up.js']) vm.runInContext(readFileSync(new URL(f, dir), 'utf8'), win, { filename: f });
const U = win.JMDressUp, R = win.JMDressRules;
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };
// 1) 입는 동사
const ON = { longsleeve: '입어요', tshirt: '입어요', pants: '입어요', shorts: '입어요', cardigan: '입어요', windbreaker: '입어요', hoodie: '입어요', sweatshirt: '입어요', coat: '입어요', longpadding: '입어요', padding: '입어요', raincoat: '입어요', vest: '입어요',
  boots: '신어요', winterboots: '신어요', sandals: '신어요', socks: '신어요', longsocks: '신어요', sneakers: '신어요', fingergloves: '껴요',
  sunhat: '써요', beanie: '써요', umbrella: '써요', mask: '써요', sunglasses: '써요', gloves: '껴요', scarf: '둘러요', scarf_thin: '둘러요' };
for (const [k, v] of Object.entries(ON)) ok(U.verbOf(k, true) === v, k + ' 입기 ' + U.verbOf(k, true) + ' ≠ ' + v);
// 2) 벗는 동사: 모두 벗어요(장갑·모자도), 우산만 접어요
for (const k of Object.keys(ON)) ok(U.verbOf(k, false) === (k === 'umbrella' ? '접어요' : '벗어요'), k + ' 벗기 ' + U.verbOf(k, false));
// 3) 이름 조사
ok(U.nameGa('율이') === '율이가' && U.nameNeun('율이') === '율이는' && U.nameReul('율이') === '율이를', '율이가/율이는/율이를');
ok(U.nameGa('별이') === '별이가' && U.nameNeun('별이') === '별이는' && U.nameReul('별이') === '별이를', '별이가/별이는/별이를');
ok(U.nameGa('도담') === '도담이가', '받침 있는 이름은 「이」를 붙여 불러요');
ok(U.nameGa('정이') === '정이가' && U.nameGa('무니') === '무니가', '정이가 · 무니가');
ok(U.ALL_CHARS.map((c) => c.name).join(',') === '율이,별이,정이,무니', '캐릭터 4종 ' + U.ALL_CHARS.map((c) => c.name));
// 율이·별이(v3 그림)를 켰어요: config.js dressUp.kids = true → 율이 · 별이 · 정이 · 무니 4명
ok(win.WEATHER_CONFIG.dressUp && win.WEATHER_CONFIG.dressUp.kids === true && U.KIDS_ON && U.CHARS.map((c) => c.name).join(',') === '율이,별이,정이,무니', '율이·별이·정이·무니 ' + U.CHARS.map((c) => c.name));
// 정이·무니 칸의 옷은 모두 그 친구 그림(옷 층 · 우산 · 소품)이 있어요 — 없는 옷은 목록에서 빠져요
const K = win.JMOutfitKit, ART = win.JMDressArt, P = R.mockPlan('rain');
for (const k of R.availFor('mascot')) ok(k === 'umbrella' || K.layersOf(k, P).length > 0 || ART.prop(k, 'j'), '정이·무니 그림 있음 ' + k);
for (const k of R.availFor('mascot')) ok(!!K.iconUrl(k, 'j') && !!K.iconUrl(k, 'm'), '정이·무니 아이콘 ' + k);
// 4) 칸에 나오는 모든 옷에 동사가 있어요(기본은 입어요)
for (const k of R.ALL) ok(typeof U.verbOf(k, true) === 'string' && U.verbOf(k, true).endsWith('요'), k + ' 동사');
// 5) manifest(있을 때만): 율이·별이 그림이 칸의 옷을 모두 그려요(소품 제외) · z 순서 주의점
const MANU = new URL('../../img/dressup/chars/manifest.json', import.meta.url);
const man = existsSync(MANU) ? JSON.parse(readFileSync(MANU, 'utf8')) : { layers: [] };
if (!man.layers.length) console.log('(율이·별이 그림이 아직 없어요 — manifest 시험은 건너뛰어요)');
else {
const Z = Object.fromEntries(man.layers.map((L) => [L.id, L.z]));
const LAYER_OF = { boots: 'rainboots', winterboots: 'furboots' };
const PROPS = ['fan', 'drink', 'handwarmer', 'vest'];
for (const k of R.availFor('svg')) if (!PROPS.includes(k) && k !== 'scarf_thin') ok(Z[LAYER_OF[k] || k] != null, k + ' 그림 층');
ok(Z.gloves > Z.umbrella, '장갑이 우산(손가락) 위');
ok(Z.pants > Z.shorts, '긴바지가 반바지 위');
for (const w of ['boy', 'girl']) for (const L of man.layers) ok(!L.files[w] || readFileSync(new URL('../../img/dressup/chars/' + L.files[w], import.meta.url), 'utf8').includes('viewBox="0 0 580 960"'), w + ' ' + L.id + ' viewBox');
}
// 5-1) v3 그림 manifest(characters 키 yul · byeol)도 읽어요 — boy · girl 과 같은 자리로
{ const m = { viewBox: '0 0 580 960', characters: { yul: { name: '율이', base: 'yul/base.svg', faces: { smile: 'yul/face_smile.svg' } }, byeol: { name: '별이', base: 'byeol/base.svg', faces: {} } },
    layers: [{ id: 'pants', z: 21, files: { yul: 'yul/pants.svg', byeol: 'byeol/pants.svg' }, bbox: { yul: [1, 2, 3, 4] } }] };
  const nm = U.normManifest(m, 'D/');
  ok(nm.boy && nm.boy.base === 'D/yul/base.svg' && nm.boy.layer.pants.src === 'D/yul/pants.svg' && nm.boy.layer.pants.bbox[3] === 4 && nm.girl.layer.pants.src === 'D/byeol/pants.svg', 'v3 manifest(yul · byeol) 읽기'); }
// 7) 옷 크게 보기 카드 말: 「패딩이에요. 아주 추운 날 입어요.」「장화예요. 비가 많이 오는 날 신어요.」 · 다 입은 뒤 「패딩을 입었어요!」 · 벗으면 「벗었어요」, 우산은 「접었어요」
ok(U.iyeyo('패딩') + '. ' + U.descOf('padding') === '패딩이에요. 아주 추운 날 입어요.', '패딩 카드 말 ' + U.descOf('padding'));
ok(U.iyeyo('장화') + '. ' + U.descOf('boots') === '장화예요. 비가 많이 오는 날 신어요.', '장화 카드 말 ' + U.descOf('boots'));
for (const k of R.ALL) { const d = U.descOf(k); ok(U.CLUE[k] && d.endsWith(U.verbOf(k, true) + '.'), k + ' 카드 설명(날씨 단서 + 동사) ' + d); }
ok(U.pastOf('padding', true) === '입었어요' && U.pastOf('boots', true) === '신었어요' && U.pastOf('gloves', true) === '꼈어요' && U.pastOf('scarf', true) === '둘렀어요' && U.pastOf('sunhat', true) === '썼어요', '다 입은 뒤 말');
for (const k of Object.keys(ON)) ok(U.pastOf(k, false) === (k === 'umbrella' ? '접었어요' : '벗었어요'), k + ' 벗은 뒤 말 ' + U.pastOf(k, false));
// 헷갈리는 옷 짝: 선생님이 말한 다섯 짝이 있어요
const has = (a, b) => U.PAIRS.some((P) => (P[0] === a && P[1] === b) || (P[0] === b && P[1] === a));
ok(has('longsleeve', 'knit') && has('padding', 'longpadding') && has('gloves', 'fingergloves') && has('socks', 'longsocks') && has('cardigan', 'windbreaker') && has('boots', 'winterboots') && has('sunhat', 'beanie') && has('scarf', 'scarf_thin'), '헷갈리는 옷 짝');
for (const P of U.PAIRS) ok(/요\.$/.test(P[2]), '다른 점 문장 ' + P[2]);
// 입히는 동작: 칸의 모든 옷에 동작 종류가 있어요
for (const k of R.ALL) ok(['top', 'bottom', 'feet', 'hat', 'face', 'hand', 'wrap', 'umb'].includes(U.MOTION[k]), k + ' 입히는 동작 ' + U.MOTION[k]);
// 정이·무니 크게 보기 그림: 칸에 나오는 옷(우산은 SVG)마다 그림·좌표가 있어요
{ const CJ = JSON.parse(readFileSync(new URL('../../img/dressup/cards/cards.json', import.meta.url), 'utf8')).items;
  for (const k of R.availFor('mascot')) if (k !== 'umbrella') for (const w of ['j', 'm']) {
    const c = CJ[k] && CJ[k][w]; ok(c && c.crop.length === 4 && c.box.length === 4 && existsSync(new URL('../../img/dressup/cards/' + k + '_' + w + '.webp', import.meta.url)), '크게 보기 그림 ' + k + '_' + w);
  } }
// 옷 색 고르기: 색 10가지 · 그림이 있는 옷만 · 가운데 밝기가 고른 색이 되고 어두운 자리는 더 어둡게, 투명한 자리는 그대로
ok(U.COLORS.length === 16 && U.HUE.length === 16 && U.COLORS.every((c) => U.HUE.includes(c[1])) && U.COLORS.every((c) => /^#[0-9A-F]{6}$/.test(c[2]) && c[1].endsWith('색')) && new Set(U.COLORS.map((c) => c[2])).size === 16, '색 16가지');
{ const mk = (v) => { const q = new Uint8ClampedArray(120 * 120 * 4); for (let i = 0; i < q.length; i += 4) { q[i] = v[0]; q[i + 1] = v[1]; q[i + 2] = v[2]; q[i + 3] = i < 480 ? 0 : 255; } return q; };
  for (const v of [[59, 118, 214], [244, 244, 242], [53, 54, 60], [246, 201, 49]]) for (const [p] of U.PATTERNS.slice(1)) { const q = mk(v); U.patternPixels(q, 120, p); let far = 0; for (let i = 480; i < q.length; i += 4) far = Math.max(far, Math.abs(q[i] - v[0]) + Math.abs(q[i + 1] - v[1]) + Math.abs(q[i + 2] - v[2])); ok(far > 90 && q[0] === v[0] && q[3] === 0, '무늬가 또렷해요 ' + p + ' ' + v + ' ' + far); } }
for (const k of U.DYE) ok(R.ALL.includes(k) && man.layers.some((L) => L.id === ({ boots: 'rainboots', winterboots: 'furboots' }[k] || k)), '색 고르는 옷 그림 ' + k);
ok(!U.DYE.includes('vest') && !U.DYE.includes('umbrella'), '안전조끼는 색을 바꾸지 않아요(눈에 띄어야 해요)');
{ const q = new Uint8ClampedArray([100, 100, 100, 255, 100, 100, 100, 255, 50, 50, 50, 255, 9, 9, 9, 0]); U.dyePixels(q, '#3B76D6');
  ok(q[0] === 0x3B && q[1] === 0x76 && q[2] === 0xD6 && q[8] < q[0] && q[10] < q[2] && q[12] === 9 && q[15] === 0, '물들이기 ' + [...q]); }
// 6) 외부 그림·CDN 없음
for (const f of ['dress-up.js', 'dress-art.js', 'dress-rules.js']) ok(!/https?:\/\//.test(readFileSync(new URL(f, dir), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '').replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '')), f + ' 외부 주소 없음');
console.log(fails ? '실패 ' + fails + ' / ' + n : '모두 통과 (' + n + ')');
process.exit(fails ? 1 : 0);
