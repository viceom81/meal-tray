/*
 * tt-steps-logic.js — 정문 「시간표 활동」 8단계(씨앗·새싹·풀잎·나무)의 단계 표와 계산 (화면 없음, node 로 시험해요) (ES module)
 *   화면은 js/tt-steps.js, 한 판의 틀(보기 카드·반짝 도움)은 js/cal-steps.js 의 Run, 지금 칸·한 줄은 js/tt-activity-logic.js 를 같이 써요.
 *   저장 칸은 3수준 때와 같은 jm.level.ttact = { level, steps:8, cards:1~3, days, bag, plan }. steps:8 이 없으면 3수준 때 고른 값이라 한 번만 옮겨요.
 */

export const KIT_ID = 'ttact', COUNT = 8;
export const GROUPS = [
  { id: 'seed', name: '씨앗', icon: '🌱', steps: [1, 2] },
  { id: 'sprout', name: '새싹', icon: '🌿', steps: [3, 4] },
  { id: 'leaf', name: '풀잎', icon: '🍀', steps: [5, 6] },
  { id: 'tree', name: '나무', icon: '🌳', steps: [7, 8] }
];
// free: 틀리는 일이 없는 단계(맞힌 수를 세지 않아요)
export const STEPS = [
  { n: 1, id: 'now', name: '지금 카드 찾기' },
  { n: 2, id: 'first', name: '먼저 · 다음' },
  { n: 3, id: 'order', name: '오늘 시간표 세우기' },
  { n: 4, id: 'place', name: '어디로 갈까' },
  { n: 5, id: 'bag', name: '무엇을 챙길까' },
  { n: 6, id: 'change', name: '시간표가 바뀌었어요' },
  { n: 7, id: 'clock', name: '시계와 시간표' },
  { n: 8, id: 'plan', name: '내 하루 계획', free: true }
];
const FROM3 = { 1: 1, 2: 3, 3: 7 };   // 쉬움 → 지금 카드 찾기 · 보통 → 시간표 세우기 · 어려움 → 시계와 시간표

export const clampStep = (n) => { n = Math.round(+n); return n >= 1 && n <= COUNT ? n : 0; };
export const groupOf = (n) => (clampStep(n) ? GROUPS[Math.ceil(n / 2) - 1] : null);
/** 묶음 단추: 하던 단계가 그 묶음이면 이어서, 아니면 묶음의 첫 단계 */
export function stepForGroup(g, cur) { const G = GROUPS[g - 1]; return !G ? 0 : G.steps.includes(cur) ? cur : G.steps[0]; }
/** 저장값을 8단계로 옮기기(두 번 옮기지 않아요). 맞힌 기록은 활동이 달라서 이어 쓰지 않아요 */
export function migrate(rec) {
  rec = rec && typeof rec === 'object' ? rec : {};
  if (rec.steps === COUNT) return rec;
  const { days, ...out } = rec;
  return { ...out, level: FROM3[rec.level] || 0, steps: COUNT };
}
function shuffle(a, rng) { const r = rng || Math.random, x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; }
const kl = () => globalThis.JMLevelKit.logic;
export const load = () => migrate(kl().loadRec(KIT_ID, globalThis.localStorage));
export function save(patch) { const r = Object.assign(load(), patch); kl().saveRec(KIT_ID, r, globalThis.localStorage); return r; }

// ───────── 낱말 ─────────
const bat = (w) => { const c = String(w || '').slice(-1).charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : 0; };
export const iga = (w) => w + (bat(w) ? '이' : '가');
export const ro = (w) => w + (bat(w) && bat(w) !== 8 ? '으로' : '로');
export const hm = (m) => Math.floor(m / 60) + '시' + (m % 60 ? ' ' + m % 60 + '분' : '');
/** 칸의 짧은 이름: 국어 / 1교시(과목을 모를 때) / 점심 */
export const nameOf = (b) => (b.kind === 'class' ? b.subject || b.period + '교시' : b.name || b.label || '');
export const tagOf = (b) => (b.kind === 'class' ? b.period + '교시' : { lunch: '점심', leave: '하교' }[b.kind] || '아침');
/** 연습하는 날을 부르는 말: 오늘 / 내일 / 월요일 / 다음 학교 가는 날 */
export function dayWord(today, date) {
  const d = Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 864e5);
  return d === 0 ? '오늘' : d === 1 ? '내일' : d > 1 && d < 7 ? '일월화수목금토'[date.getDay()] + '요일' : '다음 학교 가는 날';
}
/** 이 시각에 하기 좋은 단계(고르는 창에 표시만 해요): 아침 조회 → 시간표 세우기 · 하교 때와 그 뒤 → 내 하루 계획 */
export function tipStep(list, f) {
  if (f.mode === 'first') return 3;
  if (f.mode === 'tomorrow') return 8;
  const b = f.mode === 'now' && list[f.index];
  return b ? { arrive: 3, leave: 8 }[b.kind] || 1 : f.mode === 'next' ? 4 : 0;
}

// ───────── 단계마다의 문제 ─────────
/** 이름이 겹치지 않는 칸 번호들(같은 과목이 두 번 있는 날도 정답은 하나). must 는 꼭 남겨요 */
export function uniq(list, must, skip) {
  const seen = new Set((skip || []).map((i) => nameOf(list[i]))), out = [];
  if (must != null) { seen.add(nameOf(list[must])); out.push(must); }
  list.forEach((b, i) => { const k = nameOf(b); if (!seen.has(k)) { seen.add(k); out.push(i); } });
  return out;
}
/** 1단계: 지금 칸부터 이어지는 세 칸(하루 끝이면 남은 만큼) */
export const nowRounds = (n, index) => [0, 1, 2].map((k) => Math.max(0, index) + k).filter((i) => i < n);
/** 2단계: 시작 칸(다음 칸이 꼭 있어야 해요) */
export const firstStart = (n, index) => Math.max(0, Math.min(index, n - 2));
/** 3단계: 비울 칸 — 보기 1장 2칸 · 2장 3칸 · 3장 5칸(수업 칸부터) */
export function missing(list, cards, rng) {
  const k = { 1: 2, 2: 3, 3: 5 }[cards] || 3, all = list.map((_, i) => i), cls = all.filter((i) => list[i].kind === 'class');
  return shuffle(cls.length >= k ? cls : all, rng).slice(0, k).sort((a, b) => a - b);
}
const HOME = '우리 반 교실', DINING = '급식실', EXTRA = [HOME, '도서실', '음악실', DINING, '운동놀이실'];
/** 4단계: 갈 곳. 선생님이 정한 장소가 먼저, 두 곳이 안 되면 교실·급식실을 더해요. → [{ i, place, others[] }] */
export function placeRounds(list, from, rng) {
  const at = (b) => b.place || (b.kind === 'class' ? HOME : b.kind === 'lunch' ? DINING : '');
  let out = [];
  const add = (i) => { if (out.length < 3 && !out.some((r) => r.place === at(list[i]))) out.push({ i, place: at(list[i]) }); };
  const order = list.map((_, i) => i).filter((i) => at(list[i])), turn = order.filter((i) => i >= from).concat(order.filter((i) => i < from));
  turn.filter((i) => list[i].place).forEach(add); if (out.length < 2) turn.filter((i) => !list[i].place).forEach(add);
  out = out.sort((a, b) => a.i - b.i);
  const pool = [...new Set(order.map((i) => at(list[i])).concat(EXTRA))];
  return out.map((r) => ({ ...r, others: shuffle(pool.filter((p) => p !== r.place), rng) }));
}
/** 5단계: 준비물. 처음 값은 아래 표, 선생님이 바꾸면 이 기기에만(rec.bag[과목]) */
export const ITEMS = { shoes: '운동화', bottle: '물통', crayons: '색연필', scissors: '가위', apron: '앞치마', towel: '수건', drum: '악기', book: '책', pencil: '필통', swim: '수영 가방' };
const BAG = { pe: ['shoes', 'bottle'], movement: ['shoes', 'bottle'], arts_sports: ['shoes', 'bottle'], art: ['crayons', 'apron'], joyful_life: ['crayons', 'scissors'], music: ['drum', 'book'],
  practical_arts: ['apron', 'towel'], food_service: ['apron', 'towel'], farm: ['apron', 'towel'], basic_work_skills: ['apron', 'towel'], work_prep: ['apron', 'towel'], work_independence: ['apron', 'towel'] };
export function bagOf(slug, subject, mine) {
  const m = mine && Array.isArray(mine[subject]) ? mine[subject].filter((k) => ITEMS[k]).slice(0, 2) : [];
  return m.length ? m : BAG[slug] || ['book', 'pencil'];
}
/** 수업 세 개(준비물이 서로 다른 수업부터). → [{ i, need[] }] */
export function bagRounds(list, mine) {
  const all = uniq(list).filter((i) => list[i].kind === 'class').map((i) => ({ i, need: bagOf(list[i].icon && list[i].icon.slug, list[i].subject, mine) })), seen = new Set();
  const fresh = all.filter((r) => { const k = r.need[0]; return !seen.has(k) && seen.add(k); });
  return fresh.concat(all.filter((r) => !fresh.includes(r))).slice(0, 3).sort((a, b) => a.i - b.i);
}
/** 6단계: 진짜 바뀐 수업(그날만 고친 칸)이 있으면 그것부터, 없으면 연습. → [{ i, from, to, why, real }] · to/from = 과목 이름 */
export function changes(list, n, rng) {
  const cls = list.map((_, i) => i).filter((i) => list[i].kind === 'class' && list[i].subject);
  const real = cls.filter((i) => list[i].was && list[i].was !== list[i].subject).map((i) => ({ i, from: list[i].was, to: list[i].subject, real: true, why: tagOf(list[i]) + ' ' + iga(list[i].was) + ' ' + ro(list[i].subject) + ' 바뀌었어요' }));
  if (real.length) return real.slice(0, 3);
  const pool = shuffle(cls, rng), out = [], sub = (i) => list[i].subject;
  const fun = pool.find((i) => !/여가/.test(sub(i)));
  if (fun != null) out.push({ i: fun, from: sub(fun), to: '여가활동', why: '좋아하는 놀이 시간이 생겼어요' });
  const free = () => pool.filter((i) => !out.some((c) => c.i === i));
  const a = free()[0], b = a == null ? null : cls.find((i) => sub(i) !== sub(a));
  if (b != null) out.push({ i: a, from: sub(a), to: sub(b), why: iga(sub(a)) + ' ' + ro(sub(b)) + ' 바뀌었어요' });
  const rest = free(), c = rest.find((i) => sub(i) === '체육') ?? rest[0], d = c == null ? null : cls.find((i) => sub(i) !== sub(c));
  if (d != null) out.push({ i: c, from: sub(c), to: sub(d), why: sub(c) + ' 수업을 못 하게 됐어요. 다음에 해요' });
  return out.slice(0, n);
}
/** 7단계: 시작 20분 전부터 돌릴 수업 두 개 */
export function clockRounds(list, index) {
  const c = list.map((_, i) => i).filter((i) => i > 0 && (list[i].kind === 'class' || list[i].kind === 'lunch')), k = Math.max(0, Math.min(c.findIndex((i) => i >= index), c.length - 2));
  return c.slice(k, k + 2).map((i) => ({ i, goal: list[i].startMin, start: list[i].startMin - 20 }));
}
/** 그 시각에 하고 있는 칸(쉬는 시간이면 -1) */
export const blockAt = (list, m) => list.findIndex((b) => m >= b.startMin && m < b.endMin);
/** 8단계: 하루 계획의 때와 할 일 */
export const SLOTS = [['am', '아침 활동'], ['brk', '쉬는 시간'], ['lunch', '점심시간'], ['home', '집에서']];
export const TODO = [['read', '책 읽기'], ['draw', '그림 그리기'], ['move', '몸 풀기'], ['song', '음악 듣기']];
/** 저장해 둔 계획: 오늘 것이면 「했어요」 확인, 연습하는 날 것이면 이어서 고치기, 지난 것은 버려요 */
export function planState(plan, today, work) {
  const put = {}, ok = {}, use = plan && (plan.date === today || plan.date === work);
  if (use) SLOTS.forEach(([s]) => { if (TODO.some(([t]) => t === (plan.put || {})[s])) { put[s] = plan.put[s]; if (plan.ok && plan.ok[s]) ok[s] = 1; } });
  return { date: work, put, ok, check: !!use && plan.date === today && Object.keys(put).length > 0 };
}
