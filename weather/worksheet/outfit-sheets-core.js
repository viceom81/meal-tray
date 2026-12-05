/*
 * outfit-sheets-core.js — 「옷차림 학습지 세트」 만드는 규칙 (화면 없음, node 로 시험)
 * ------------------------------------------------------------
 * 12종 학습지 × 6단계. 모든 정답은 상황판 옷 규칙(js/outfit-kit.js JMOutfitKit.plan = 정이·무니·옷차림 창과 같은 계산)에서 나와요.
 * 기온 숫자는 여기 두지 않아요. 4칸 낱말(추워요·쌀쌀해요·따뜻해요·더워요)은 js/temp-bands.js 그대로.
 * 옷 그림은 옷차림 창이 쓰는 그림(img/outfit, img/icons)만 써요(JMOutfitKit.iconUrl).
 */
import { normalizeBoard, mockBoard } from './worksheet.js';

/** 6단계 */
export const LEVELS = [
  { n: 0, name: '같은 그림 찾기', how: '보고 똑같은 것을 찾아요', skill: '그림 눈으로 맞추기(상징 일치)', motor: '동그라미·색칠' },
  { n: 1, name: '짝 찾기', how: '날씨(온도)와 옷을 짝지어요', skill: '날씨 그림과 옷 그림 잇기', motor: '선 긋기' },
  { n: 2, name: '나누기', how: '두 갈래로 나눠요', skill: '추워요/더워요, 비/해로 분류', motor: '오려 붙이기' },
  { n: 3, name: '골라 입기', how: '날씨에 맞는 옷을 골라요', skill: '4가지 느낌과 옷 연결', motor: '동그라미·오려 붙이기' },
  { n: 4, name: '챙기기·입히기', how: '여러 가지를 함께 생각해요', skill: '입을 것 여러 개·챙길 것 가리기', motor: '붙이기·○×' },
  { n: 5, name: '이유 말하기·쓰기', how: '왜 그런지 말하거나 써요', skill: '“○○니까 ○○을 입어요” 문장', motor: '따라 쓰기·쓰기' }
];

/** 학습지 12종 */
export const SHEETS = [
  { id: 'same',    level: 0, name: '같은 옷을 찾아요',        type: '동그라미',   cut: false, today: false },
  { id: 'color',   level: 0, name: '옷 색칠하고 이름 써요',    type: '색칠·따라 쓰기', cut: false, today: true },
  { id: 'line',    level: 1, name: '온도와 옷을 이어요',        type: '선 잇기',    cut: false, today: false },
  { id: 'sort2',   level: 2, name: '추워요? 더워요?',          type: '오려 붙이기', cut: true,  today: false },
  { id: 'sortwx',  level: 2, name: '비 오는 날? 해 뜨는 날?',   type: '오려 붙이기', cut: true,  today: false },
  { id: 'thermo',  level: 3, name: '온도계를 보고 골라요',      type: '동그라미',   cut: false, today: false },
  { id: 'sort4',   level: 3, name: '네 가지 느낌 나누기',       type: '오려 붙이기', cut: true,  today: false },
  { id: 'today',   level: 3, name: '오늘 뭐 입을까요?',        type: '동그라미',   cut: false, today: true },
  { id: 'dress',   level: 4, name: '정이·무니처럼 입어요',      type: '오려 붙이기', cut: true,  today: true },
  { id: 'bag',     level: 4, name: '나갈 때 챙겨요? 안 챙겨요?', type: '○ ×',       cut: false, today: true },
  { id: 'reason',  level: 5, name: '왜 이 옷을 입을까요?',      type: '고르기·말하기·쓰기', cut: false, today: true },
  { id: 'diary',   level: 5, name: '오늘의 옷차림 일기',        type: '일기',       cut: false, today: true }
];

export const S4_ORDER = ['cold', 'cool', 'warm', 'hot'];
/** 학습지에서 쓰는 3상황: 추움·보통·더움 (쌀쌀해요는 4번째 칸으로 더해요) */
export const SITUATION3 = ['cold', 'warm', 'hot'];
// 4칸 대표 기온(정수). 숫자는 경계 안쪽 값일 뿐이고, 구간 판단은 temp-bands 가 해요(시험에서 4칸과 맞는지 확인).
const REP_TEMP = { cold: 3, cool: 13, warm: 19, hot: 30 };
const WX_ICON = { clear: 'clear', mostly_cloudy: 'mostly_cloudy', cloudy: 'cloudy', rain: 'rain', snow: 'snow' };

const G = () => globalThis;
const TB = () => G().JMTempBands;
const K = () => G().JMOutfitKit;
const CAT = i => (K().CATS.find(c => c.items.includes(i)) || {}).id;

export function labelOf(k) { return K().labelOf(k); }
/** 옷 그림 주소(worksheet/ 폴더 기준) */
export function itemSrc(k, who = 'j') { return '../' + K().iconUrl(k, who).replace(/\?.*$/, ''); }
export function catName(id) { return ({ top: '윗옷', bottom: '바지', outer: '겉옷', acc: '몸에 해요', wx: '날씨 물건' })[id] || ''; }
export function eul(w) { const c = w.charCodeAt(w.length - 1); if (c < 0xAC00 || c > 0xD7A3) return '을'; return (c - 0xAC00) % 28 ? '을' : '를'; }
const rot = (a, k) => a.length ? a.map((_, i) => a[(i + k) % a.length]) : a;
const uniq = a => a.filter((x, i) => a.indexOf(x) === i);

/* ── 시나리오(오늘 또는 고른 상황) ── */
// 고른 상황은 요일·계절과 상관없이 늘 같은 옷이 되도록 상황마다 정해 둔 날짜(계절)로 계산해요. 오늘 자료는 진짜 오늘 날짜 그대로.
const CANON_TIME = { cold: '2026-01-15T12:00:00+09:00', cool: '2026-10-20T12:00:00+09:00', warm: '2026-04-20T12:00:00+09:00', hot: '2026-07-20T12:00:00+09:00' };
function boardAt(s4, { state = 'clear', temp, dust = 1, heavy = false } = {}) {
  const b = normalizeBoard(mockBoard({ state, temp: temp ?? REP_TEMP[s4], dust }), { time: CANON_TIME[s4] });
  if (heavy) { b.env = { ...b.env, rainRate: 8, wmo: 65 }; b.outfit = { ...b.outfit, plan: K().plan(b.env, dust, true) }; }
  return b;
}
function neutral(s4, over = {}) { return boardAt(s4, over).outfit.plan; }
let _N = null;
/** 상황마다 비·미세먼지 없는 기본 옷 계획 4개(분류 정답 풀의 기준) */
export function neutralPlans() {
  if (!_N) { _N = {}; for (const s of S4_ORDER) _N[s] = neutral(s); }
  return _N;
}
export function resetCache() { _N = null; }

/** 오늘 자료(normalizeBoard 결과)에서 시나리오 */
export function scenarioFromBoard(board) {
  const o = board.outfit, plan = o.plan;
  return finish({ mode: 'today', board, plan, temp: board.temp, wxKey: board.weather.key, wxWord: board.weather.word, dust: board.dust.grade || 1,
    rain: board.weather.key === 'rain' || (plan.info && (plan.info.rain || plan.info.snow)) });
}
/** 고른 상황(추워요~더워요, 비·미세먼지) 시나리오 */
export function scenarioFixed(s4, { rain = false, dust = 1 } = {}) {
  const board = boardAt(s4, { state: rain ? 'rain' : 'clear', dust });
  const sc = scenarioFromBoard(board); sc.mode = 'fixed'; return sc;
}

function finish(sc) {
  const tb = TB(), plan = sc.plan, s4 = tb.s4OfBand(plan.band);
  sc.s4 = s4 ? s4.id : null; sc.word = s4 ? s4.word : ''; sc.say = plan.say; sc.s4info = s4;
  sc.because = (tb.WORDS && tb.WORDS[plan.band] && tb.WORDS[plan.band].because) || (sc.word + '니까');
  sc.items = plan.items.slice();
  sc.shown = plan.shown.slice();
  sc.peopleKey = tb.peopleKeyOf ? tb.peopleKeyOf(plan) : (sc.s4 === 'warm' ? 'mild' : sc.s4);
  sc.wxIcon = WX_ICON[sc.wxKey] || 'clear';
  return sc;
}

/* ── 풀: 어느 쪽에만 맞는 옷 ── */
const nb = i => CAT(i) !== 'bottom' && i !== 'scarf_thin';   // 바지류·스카프(목도리와 헷갈려요)는 분류·고르기 그림에서 빼요
/** 그 칸을 대표하는 옷 하나: 그 칸에만 맞는 옷 → 없으면 그 칸 옷 중 첫째 */
export function repItem(s4) {
  const P = neutralPlans();
  return onlyFor(s4)[0] || onlyFor(s4, 'items')[0] || P[s4].shown.find(nb) || P[s4].items.find(nb);
}
/** s4 하나에만 맞는 옷(다른 3칸의 옷에는 없는 옷). 그림 있는 날씨 물건 제외 */
export function onlyFor(s4, from = 'shown') {
  const P = neutralPlans(), me = P[s4][from].filter(nb);
  return me.filter(i => S4_ORDER.every(o => o === s4 || !P[o].items.includes(i)));
}
/** 두 갈래 분류용: a 쪽에는 있고 b 쪽 어느 상황에도 없는 옷 */
export function onlyAmong(A, B) {
  const P = neutralPlans();
  const ia = uniq(A.flatMap(s => P[s].items)).filter(nb), ib = uniq(B.flatMap(s => P[s].items));
  return ia.filter(i => !ib.includes(i));
}
export function rainPools() {
  const items = (s4, o) => boardAt(s4, o).outfit.plan.items;
  const dry = items('warm'), wet = items('warm', { state: 'rain', heavy: true }), wetL = items('warm', { state: 'rain' });
  const hotDry = items('hot'), hotWet = items('hot', { state: 'rain', heavy: true });
  const rain = uniq(wet.concat(wetL)).filter(i => !dry.includes(i) && !hotDry.includes(i) && nb(i));
  const sun = hotDry.filter(i => !hotWet.includes(i) && !wet.includes(i) && nb(i) && i !== 'fan' && ['acc', 'wx'].includes(CAT(i)));   // 부채 그림은 돋보기처럼 보여서 빼요
  return { rain, sun };
}

/** 안 맞는 옷(틀린 보기): 오늘 옷·옆 구간 옷·바지류·헷갈리는 것 빼고, 반대쪽 옷에서 */
const WRONG_SKIP = ['vest', 'drink', 'handwarmer', 'scarf_thin', 'trench', 'cardigan', 'windbreaker', 'jumper', 'coat', 'pants', 'shorts', 'fan'];
export function wrongPool(sc) {
  const P = neutralPlans(), i = S4_ORDER.indexOf(sc.s4);
  const near = new Set(sc.items);
  for (const j of [i - 1, i, i + 1]) if (S4_ORDER[j]) P[S4_ORDER[j]].items.forEach(x => near.add(x));
  const far = i <= 1 ? ['hot', 'warm'] : ['cold', 'cool'];
  let pool = uniq(far.flatMap(s => P[s].items.concat(P[s].shown))).filter(x => !near.has(x) && !WRONG_SKIP.includes(x));
  // 상황판 옷 계획에 따로 나오지 않는 것(귀마개·장화)도 반대쪽·비 안 오는 날 틀린 보기로 써요(오늘 옷이 아닐 때만)
  if (i >= 2) pool.push('earmuffs');
  if (!sc.rain) pool.push('umbrella');
  if (!sc.rain && !sc.items.includes('winterboots')) pool.push('boots');
  if (!sc.rain && sc.dust < 3) pool.push('mask');
  pool = uniq(pool).filter(x => !sc.items.includes(x));
  return pool;
}
const mixOrder = (n, k) => { const base = [1, 3, 0, 2, 5, 4, 6, 7, 8, 9]; return base.filter(x => x < n).slice(0, n).map((x, i, a) => a[(i + k) % a.length]); };
const shuffle = (a, k = 0) => mixOrder(a.length, k).map(i => a[i]);

/* ── 학습지 모델 ── */
const nChoice = few => (few ? 3 : 4);

export function buildSheet(id, sc, opts = {}) {
  const few = opts.choices !== 'many';
  const spec = SHEETS.find(s => s.id === id), P = neutralPlans();
  const base = { id, spec, level: LEVELS[spec.level], sc, few };
  const wrong = wrongPool(sc);
  const need = (arr, n, from) => arr.concat(from.filter(x => !arr.includes(x))).slice(0, n);

  if (id === 'same') {
    // 오늘 옷(없으면 4칸 대표 옷)에서 3개를 보여 주고 같은 것 찾기
    const src = uniq(sc.shown.concat(sc.items.filter(nb), wrong)).slice(0, 3);
    const targets = need(src, 3, uniq(S4_ORDER.flatMap(s => P[s].shown)));
    const rows = targets.map((t, r) => {
      const others = uniq(wrong.concat(uniq(S4_ORDER.flatMap(s => P[s].shown)))).filter(x => x !== t && !(wrongSame(x, t)));
      const picks = rot(others, r * 2).slice(0, nChoice(few) - 1);
      const arr = picks.slice(); arr.splice([1, 2, 0][r % 3] % (arr.length + 1), 0, t);
      return { target: t, choices: arr.map(k => ({ key: k, ok: k === t })) };
    });
    return { ...base, rows };
  }
  if (id === 'color') {
    const items = need(sc.shown.filter(nb), few ? 3 : 4, sc.items.filter(nb).concat(wrong));
    return { ...base, items, trace: few };
  }
  if (id === 'line') {
    const sit = few ? SITUATION3 : S4_ORDER;
    const used = [];
    const L = sit.map(s => {
      const cand = onlyFor(s).concat(onlyFor(s, 'items'), P[s].shown.filter(nb)).filter(x => !used.includes(x));
      if (!cand.length) throw new Error('선 잇기 짝이 없어요: ' + s);
      const it = cand[0]; used.push(it); return { s4: s, word: TB().s4(s).word, item: it };
    });
    const perm = sit.length === 3 ? [1, 2, 0] : [2, 0, 3, 1];     // 오른쪽에 섞어 놓는 순서(왼쪽 i 의 짝은 오른쪽 perm 에서 i 의 자리)
    const right = perm.map(i => L[i].item);
    const links = L.map((l, i) => ({ from: i, to: right.indexOf(l.item) }));
    return { ...base, left: L, right, links };
  }
  if (id === 'sort2') {
    const cold = onlyAmong(['cold'], ['warm', 'hot']), hot = onlyAmong(['hot'], ['cold', 'cool']);
    const n = few ? 2 : 3;
    const cs = cold.slice(0, n), hs = hot.slice(0, n);
    return { ...base, zones: [{ s4: 'cold', word: '추워요', items: cs }, { s4: 'hot', word: '더워요', items: hs }],
      cards: shuffle(cs.concat(hs).map(k => ({ key: k, zone: cs.includes(k) ? 'cold' : 'hot' })), 1) };
  }
  if (id === 'sortwx') {
    const R = rainPools(), n = few ? 2 : 3;
    const rs = R.rain.slice(0, n), ss = R.sun.slice(0, n);
    return { ...base, zones: [{ key: 'rain', word: '비 와요', wx: 'rain', items: rs }, { key: 'sun', word: '해가 떠요', wx: 'clear', items: ss }],
      cards: shuffle(rs.concat(ss).map(k => ({ key: k, zone: rs.includes(k) ? 'rain' : 'sun' })), 2) };
  }
  if (id === 'thermo') {
    const sit = few ? SITUATION3 : S4_ORDER;
    const rows = sit.map((s, r) => {
      const ok = repItem(s);
      const others = uniq(S4_ORDER.filter(o => o !== s).flatMap(o => onlyFor(o))).filter(x => !P[s].items.includes(x) && x !== ok);
      const picks = rot(others, r).slice(0, 2);
      const arr = picks.slice(); arr.splice((r + 1) % 3, 0, ok);
      return { s4: s, word: TB().s4(s).word, choices: arr.map(k => ({ key: k, ok: k === ok })) };
    });
    return { ...base, rows };
  }
  if (id === 'sort4') {
    const per = few ? 1 : 2;
    const zones = S4_ORDER.map(s => ({ s4: s, word: TB().s4(s).word, items: uniq(onlyFor(s).concat([repItem(s)])).slice(0, per) }));
    return { ...base, zones, cards: shuffle(zones.flatMap(z => z.items.map(k => ({ key: k, zone: z.s4 }))), 3) };
  }
  if (id === 'today') {
    const okN = Math.min(sc.shown.length, few ? 2 : 3), total = few ? 4 : 6;
    const ok = sc.shown.slice(0, okN), no = wrong.slice(0, total - ok.length);
    return { ...base, choices: shuffle(ok.concat(no), 0).map(k => ({ key: k, ok: ok.includes(k) })), correct: sc.shown.slice(), skipped: sc.shown.slice(okN) };
  }
  if (id === 'dress') {
    const slots = sc.shown.slice(0, 4).map(k => ({ key: k, cat: CAT(k) }));
    const no = wrong.slice(0, few ? 2 : 3);
    return { ...base, slots, cards: shuffle(slots.map(s => ({ key: s.key, ok: true })).concat(no.map(k => ({ key: k, ok: false }))), 2), body: sc.items.filter(i => !sc.shown.includes(i)) };
  }
  if (id === 'bag') {
    const gear = sc.items.filter(i => ['acc', 'wx'].includes(CAT(i)));
    const okN = Math.min(gear.length, 3), total = few ? 4 : 5;
    const ok = gear.slice(0, okN);
    const no = uniq(wrong.filter(x => ['acc', 'wx'].includes(CAT(x)))).slice(0, total - ok.length);
    return { ...base, rows: shuffle(ok.concat(no), 1).map(k => ({ key: k, ok: ok.includes(k) })), extraOk: gear.slice(okN) };
  }
  if (id === 'reason') {
    const opp = sc.s4 === 'cold' || sc.s4 === 'cool' ? 'hot' : 'cold';
    const feel = shuffle([{ s4: sc.s4, ok: true }, { s4: opp, ok: false }].concat(few ? [] : [{ s4: S4_ORDER.find(s => s !== sc.s4 && s !== opp), ok: false }]), 1)
      .map(f => ({ ...f, word: TB().s4(f.s4).word }));
    const ok = sc.shown[0] || sc.items[0], no = wrong.slice(0, 2);
    const wear = shuffle([ok].concat(no), 2).map(k => ({ key: k, ok: k === ok }));
    return { ...base, feel, wear, sentence: { because: sc.because, item: ok, eul: eul(labelOf(ok)) }, trace: few };
  }
  if (id === 'diary') {
    const mine = uniq(sc.items.filter(nb).concat(wrong)).slice(0, 8);
    return { ...base, wxChoices: ['clear', 'mostly_cloudy', 'cloudy', 'rain', 'snow'], feelChoices: S4_ORDER.map(s => ({ s4: s, word: TB().s4(s).word, ok: s === sc.s4 })), mine: shuffle(mine, 1), correctItems: sc.shown.slice() };
  }
  throw new Error('모르는 학습지: ' + id);
}
function wrongSame(a, b) { return a === b; }

/** 교사용 안내(쪽 아래 말) — 목표·방법·말걸기·정답 */
export function guideFor(id, m) {
  const L = m.level, sc = m.sc, W = k => labelOf(k);
  const ans = {
    same: () => m.rows.map((r, i) => `${i + 1}번 ${W(r.target)}`).join(' · '),
    color: () => m.items.map(W).join(' · ') + ' (정답 없음 · 색칠·쓰기 확인)',
    line: () => m.left.map(l => `${l.word}→${W(l.item)}`).join(' · '),
    sort2: () => m.zones.map(z => `${z.word}: ${z.items.map(W).join('·')}`).join(' / '),
    sortwx: () => m.zones.map(z => `${z.word}: ${z.items.map(W).join('·')}`).join(' / '),
    thermo: () => m.rows.map(r => `${r.word}: ${W(r.choices.find(c => c.ok).key)}`).join(' · '),
    sort4: () => m.zones.map(z => `${z.word}: ${z.items.map(W).join('·')}`).join(' / '),
    today: () => '오늘(' + sc.word + ') 입을 것: ' + m.correct.map(W).join(' · '),
    dress: () => '붙일 것: ' + m.slots.map(s => W(s.key)).join(' · '),
    bag: () => '챙겨요 ○: ' + (m.rows.filter(r => r.ok).map(r => W(r.key)).join(' · ') || '없음(모두 ×)'),
    reason: () => `${sc.because} ${W(m.sentence.item)}${m.sentence.eul} 입어요`,
    diary: () => `오늘 날씨 ${sc.wxWord}, ${sc.word}, 입을 것: ${m.correctItems.map(W).join(' · ')}`
  }[id]();
  const HOW = {
    same: ['왼쪽 그림과 똑같은 옷에 동그라미', '“이거랑 똑같은 건 어디 있어요?” 하고 손가락으로 짚어 보게 해요. 틀리면 그림을 겹쳐 보여 줘요.'],
    color: ['옷을 칠하고 이름을 따라 써요', '“이건 뭐예요?” 하고 말해 보게 한 뒤 칠해요. 읽기가 어려우면 그림 카드만 짚어도 돼요.'],
    line: ['온도계 그림과 알맞은 옷을 선으로 이어요', '“추우면 뭘 입어요?”처럼 한 번에 하나씩 물어요. 선 긋기가 어려우면 스티커나 손가락 짚기로 바꿔요.'],
    sort2: ['아래 옷을 오려 추워요/더워요 칸에 붙여요', '“이 옷은 추울 때? 더울 때?” 하고 두 가지 중 고르게 해요. 붙이기 전에 말로 먼저 골라요.'],
    sortwx: ['비 오는 날·해 뜨는 날에 쓰는 것을 나눠 붙여요', '“비 오면 필요한 건?” 하고 물어요. 우산·장화처럼 손에 드는 것부터 시작해요.'],
    thermo: ['온도계(추위 정도)를 보고 알맞은 옷에 동그라미', '빨간 눈금이 높으면 더운 것, 낮으면 추운 것임을 짚으며 말해 줘요.'],
    sort4: ['네 가지 느낌(추워요~더워요)에 맞는 옷을 붙여요', '먼저 추워요·더워요 두 칸만 하고, 쌀쌀해요·따뜻해요는 천천히 늘려요.'],
    today: ['오늘 날씨를 보고 입을 옷을 모두 골라요', '창밖이나 상황판을 같이 보고 “오늘은 어때요?”부터 물어요. 정답이 둘 이상일 수 있어요.'],
    dress: ['그림 속 정이·무니처럼 칸마다 옷을 붙여요', '그림을 보고 “이 옷 어디 있어요?” 하며 같은 옷을 찾게 해요. 틀린 옷 카드는 남겨요.'],
    bag: ['오늘 챙길 것은 ○, 안 챙길 것은 ×에 동그라미', '“비 와요, 우산 챙겨요?”처럼 이유와 함께 물어요. 모두 ×인 날도 있어요.'],
    reason: ['오늘 날씨 느낌과 옷을 고르고 문장을 말하거나 써요', '“추우니까 패딩을 입어요”를 선생님이 먼저 말하고 따라 하게 해요. 쓰기가 어려우면 말하기만 해요.'],
    diary: ['날짜·날씨·내가 입은 옷을 기록해요', '입은 옷은 그날의 실제 옷에 표시해요. 이름·사진은 쓰지 않아요.']
  }[id];
  return { level: `${L.n}단계 ${L.name}`, goal: HOW[0], tip: HOW[1], answer: ans, skill: L.skill, motor: L.motor };
}
