/*
 * tt-level-logic.js — 「시간표 활동」 공통 수준 틀(쉬움·보통·어려움) 문항 계산 (화면 없음, node 로 시험해요) (ES module)
 * 틀: js/level-kit.js JMLevelKit · 저장 키 jm.level.ttact · 화면 연결 js/tt-level.js
 *   쉬움   = 지금 수업 그림 고르기(보기 2장)                         ← 옛 1단계 「지금은?」
 *   보통   = 오늘 시간표 순서 맞추기(맨 처음 → 다음 → … 한 칸씩)      ← 옛 3단계 「순서대로」
 *   어려움 = 다음 수업 고르기 · 시작 시각 읽기 · 오전/점심/오후(돌아가며)  ← 옛 2단계 「다음은?」 + 4단계 「오전·점심·오후」
 * 칸 이름·과목 이름은 하루 일과/시간표 자료(tt-activity-logic.js nameOf/spokenOf)를 그대로 써요. 정답은 judge 한 곳.
 * 재료·한 줄·집중 칸(지금/다음/첫 칸)은 tt-activity-logic.js(material · focusFor · stimulusLine)를 그대로 써요.
 */
import * as L from './tt-activity-logic.js';

export const KIT_ID = 'ttact';
export const LEGACY_KEY = 'jm.level.timetable';
export const LEVELS = [
  { n: 1, id: 'easy', name: '쉬움 · 지금 수업', icon: '🌱', short: '쉬움', desc: '지금 수업 그림을 골라요', cards: 2 },
  { n: 2, id: 'normal', name: '보통 · 순서', icon: '🌿', short: '보통', desc: '오늘 시간표 순서를 맞춰요', cards: 3 },
  { n: 3, id: 'hard', name: '어려움 · 다음 수업', icon: '🌳', short: '어려움', desc: '다음 수업과 시간을 읽어요', cards: 3 }
];
/** 옛 4단계(jm.level.timetable) → 새 3수준 (한 번만 이어받아요) */
export const LEGACY_MAP = { 1: 1, 2: 3, 3: 2, 4: 3 };
export const clampLevel = (n) => { n = Math.round(+n); return n >= 1 && n <= 3 ? n : 0; };
export const KINDS3 = ['next', 'time', 'part'];

const pad = (n) => (n < 10 ? '0' : '') + n;
export const fmtTime = (min) => Math.floor(min / 60) + ':' + pad(min % 60);
export const sayTime = (min) => { const h = Math.floor(min / 60), m = min % 60; return h + '시' + (m ? ' ' + m + '분' : ''); };

function pickOthers(n, avoid, count, r) {
  const c = []; for (let i = 0; i < n; i++) if (!avoid.includes(i)) c.push(i);
  const out = [];
  while (out.length < count && c.length) out.push(c.splice(Math.floor(r() * c.length), 1)[0]);
  return out;
}
const blockOpt = (list, i) => ({ id: 'b' + i, block: i, label: L.nameOf(list[i]), say: L.spokenOf(list[i]) });

/** 문제 하나. st = { pos, k } (보통: 놓은 칸 수 · 어려움: 몇 번째 문제) — 맞힌 뒤에 advance() 로 올려요 */
export function buildQuestion(level, list, f, st, rng) {
  const n = list.length, r = rng || Math.random; level = clampLevel(level) || 1; st = st || { pos: 0, k: 0 };
  if (n < 2) return { level, kind: 'none', options: [], answer: '', prompt: '시간표를 먼저 확인해 주세요' };
  if (level === 1) {
    const t = Math.min(Math.max(f.index, 0), n - 1), o = pickOthers(n, [t], 1, r)[0];
    const opts = L.shuffle([t, o], r).map((i) => blockOpt(list, i));
    return { level, kind: 'now', target: t, answer: 'b' + t, prompt: L.askNow(f, list), options: opts };
  }
  if (level === 2) {
    const pos = ((st.pos % n) + n) % n, others = pickOthers(n, [pos], Math.min(2, n - 1), r);
    const opts = L.shuffle([pos].concat(others), r).map((i) => blockOpt(list, i));
    return { level, kind: 'order', pos, total: n, answer: 'b' + pos, prompt: pos === 0 ? '맨 처음은 무엇일까요?' : '다음은 무엇일까요?', options: opts,
      slots: list.map((b, i) => ({ i, done: i < pos, now: i === pos, label: i < pos ? L.nameOf(b) : '' })) };
  }
  // 어려움: 다음 수업 · 시작 시각 · 오전/점심/오후 를 돌아가며
  const kind = KINDS3[(st.k || 0) % 3], round = Math.floor((st.k || 0) / 3);
  const s0 = f.mode === 'now' ? f.index : f.mode === 'next' ? Math.max(0, f.index - 1) : 0, s = Math.min(s0, n - 2);
  if (kind === 'next') {
    const c = s + (round % (n - 1 - s)), a = c + 1, others = pickOthers(n, [c, a], 2, r);
    const opts = L.shuffle([a].concat(others), r).map((i) => blockOpt(list, i));
    if (opts.length < 2) opts.push(blockOpt(list, c));
    for (const o of opts) o.time = fmtTime(list[o.block].startMin);
    return { level, kind, cur: c, target: a, answer: 'b' + a, prompt: '지금은 ' + L.nameOf(list[c]) + '. 다음은?', options: opts };
  }
  if (kind === 'time') {
    const t = (s + 1 + round) % n, tm = list[t].startMin, set = [tm];
    L.shuffle(list.map((b) => b.startMin), r).forEach((m) => { if (set.length < 3 && !set.includes(m) && typeof m === 'number') set.push(m); });
    for (const d of [10, -10, 20, -20, 30, -30, 60]) if (set.length < 3 && tm + d > 0 && !set.includes(tm + d)) set.push(tm + d);
    const opts = L.shuffle(set, r).map((m) => ({ id: 't' + m, time: fmtTime(m), label: fmtTime(m), say: sayTime(m) }));
    return { level, kind, cur: t, target: t, answer: 't' + tm, prompt: L.eun(L.nameOf(list[t])) + ' 몇 시에 시작할까요?', options: opts };
  }
  const t = (2 * round + 1) % n, ans = L.partOf(list, t);
  return { level, kind: 'part', cur: t, target: t, answer: ans, prompt: L.eun(L.nameOf(list[t])) + ' 언제일까요?',
    options: L.PARTS.map((p) => ({ id: p.id, part: p.id, label: p.name, say: p.name, icon: p.icon })) };
}
/** 맞힌 뒤 한 칸 올려요: 보통은 놓은 칸 수(끝나면 처음부터), 어려움은 문제 번호 */
export function advance(st, level, n) {
  st = st || { pos: 0, k: 0 };
  if (clampLevel(level) === 2) { st.pos = n > 0 ? (st.pos + 1) % n : 0; } else if (clampLevel(level) === 3) st.k = (st.k || 0) + 1;
  return st;
}
/** 정답 판정 한 곳 */
export const judge = (q, id) => !!q && q.kind !== 'none' && String(id) === String(q.answer);
/** 시험용 */
export const startOfLevel = (st) => { st.pos = 0; st.k = 0; return st; };
