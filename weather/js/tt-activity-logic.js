/*
 * tt-activity-logic.js — 「시간표 활동」의 순수 계산(화면 없음, node 로 시험해요) (ES module)
 * 하루 일과(js/day-schedule.js 의 blocks) 한 줄을 재료로, 4단계 문제를 만들고 맞는지 판정해요.
 *   단계 1 「지금은?」  지금(또는 곧 올) 칸을 눌러요
 *   단계 2 「다음은?」  지금 칸을 보고 다음 칸을 둘 중에서 골라요
 *   단계 3 「순서대로」 오늘 일과를 처음부터 차례로 놓아요
 *   단계 4 「오전·점심·오후」 칸 하나를 보고 어느 때인지 골라요
 * 재료(material): 'day' = 하루 일과(등교·조회·교시·점심·하교) · 'tt' = 시간표(교시·점심만)
 */
export const LEVELS = [
  { n: 1, id: 'now', name: '지금은?', icon: '👆', desc: '지금 하는 시간을 눌러요' },
  { n: 2, id: 'next', name: '다음은?', icon: '➡️', desc: '다음에 오는 시간을 골라요' },
  { n: 3, id: 'order', name: '순서대로', icon: '🔢', desc: '오늘 일과를 차례대로 놓아요' },
  { n: 4, id: 'part', name: '오전·점심·오후', icon: '🌤️', desc: '어느 때인지 골라요' }
];
export const MATERIALS = [{ id: 'tt', name: '시간표' }, { id: 'day', name: '하루 일과' }];
export const PARTS = [{ id: 'am', name: '오전', icon: '🌅' }, { id: 'noon', name: '점심', icon: '🍚' }, { id: 'pm', name: '오후', icon: '🌇' }];
export const WD = ['일', '월', '화', '수', '목', '금', '토'];

const hasBat = (w) => { const c = String(w || '').slice(-1).charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0; };
export const iy = (w) => w + (hasBat(w) ? '이에요' : '예요');
export const eun = (w) => w + (hasBat(w) ? '은' : '는');
export const clampLevel = (n) => { n = Math.round(+n); return n >= 1 && n <= 4 ? n : 1; };
export const dateText = (d) => (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WD[d.getDay()] + '요일';

/** 칸 이름: 3교시 국어 / 점심 / 등교·조회 / 하교 */
export function nameOf(b) {
  if (!b) return '';
  if (b.kind === 'class') return b.period + '교시' + (b.subject ? ' ' + b.subject : '');
  return b.name || b.label || '';
}
/** 소리로 읽을 이름(교시와 과목 사이에 쉼표) */
export function spokenOf(b) {
  if (!b) return '';
  if (b.kind === 'class') return b.period + '교시' + (b.subject ? ', ' + b.subject : '');
  return b.name || b.label || '';
}

/** 재료에 맞게 칸을 골라요(원래 순서 그대로) */
export function material(blocks, mat) {
  const list = (blocks || []).filter((b) => b && (mat === 'tt' ? (b.kind === 'class' || b.kind === 'lunch') : true));
  return list;
}

/**
 * 지금 어디인지: phase 는 day-schedule.js compute() 와 같은 낱말('off'|'before'|'now'|'break'|'after').
 * 연습 대상(칸 번호)과 말투를 정해요. list 는 material() 로 거른 칸들이고 times 는 그 칸들의 시작·끝 분.
 *   mode: 'now'(지금 칸) | 'next'(쉬는 시간 → 다음 칸) | 'first'(수업 전 → 첫 칸) | 'tomorrow'(수업 끝) | 'nextday'(쉬는 날)
 */
export function focusFor(list, at, off) {
  const n = list.length;
  if (!n) return { mode: 'none', index: -1 };
  if (off) return { mode: 'nextday', index: 0 };
  const m = at.getHours() * 60 + at.getMinutes();
  const i = list.findIndex((b) => m >= b.startMin && m < b.endMin);
  if (i >= 0) return { mode: 'now', index: i };
  if (m < list[0].startMin) return { mode: 'first', index: 0 };
  if (m >= list[n - 1].endMin) return { mode: 'tomorrow', index: 0 };
  let k = 0; list.forEach((b, j) => { if (m >= b.endMin) k = j + 1; });
  return { mode: 'next', index: Math.min(k, n - 1) };
}

/** 맨 위 한 줄: 「오늘 12월 5일 토요일 · 지금 3교시 국어」 */
export function stimulusLine(f, list, at, practiceDate) {
  const today = '오늘 ' + dateText(at);
  const b = list[f.index];
  if (f.mode === 'nextday') return today + ' · 쉬는 날 → 다음 학교 가는 날 ' + dateText(practiceDate);
  if (f.mode === 'now') return today + ' · 지금 ' + nameOf(b);
  if (f.mode === 'next') return today + ' · 쉬는 시간 · 다음은 ' + nameOf(b);
  if (f.mode === 'first') return today + ' · 첫 시간은 ' + nameOf(b);
  if (f.mode === 'tomorrow') return today + ' · 수업이 끝났어요';
  return today;
}

/** 오전/점심/오후: 점심 칸 앞은 오전, 뒤는 오후. 점심 칸이 없으면 12시 기준 */
export function partOf(list, i) {
  const b = list[i]; if (!b) return 'am';
  if (b.kind === 'lunch') return 'noon';
  const li = list.findIndex((x) => x.kind === 'lunch');
  if (li >= 0) return i < li ? 'am' : 'pm';
  if (b.kind === 'leave') return 'pm';
  return b.startMin < 12 * 60 ? 'am' : 'pm';
}

export function shuffle(a, rng) {
  const r = rng || Math.random, x = a.slice();
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = x[i]; x[i] = x[j]; x[j] = t; }
  return x;
}

/** 다른 칸 하나(정답과 겹치지 않게) */
function other(n, notIdx, rng, avoid) {
  const c = []; for (let i = 0; i < n; i++) if (i !== notIdx && !(avoid || []).includes(i)) c.push(i);
  if (!c.length) return -1;
  return c[Math.floor((rng || Math.random)() * c.length)];
}

/**
 * 한 단계의 문제 묶음(라운드들). 각 라운드는 { type, say(질문 말), answer(칸 번호들) … }.
 * list 의 칸 번호(index)로만 말해서 화면과 판정이 어긋나지 않아요.
 */
export function buildRounds(level, list, f, rng) {
  const n = list.length; if (n < 2) return [];
  const r = rng || Math.random;
  if (level === 1) {
    // 지금(또는 곧 올) 칸 하나를 눌러요. 쉬는 날·수업 끝에는 「첫 시간」을 눌러요.
    return [{ type: 'pick', target: f.index, q: askNow(f, list) }];
  }
  if (level === 2) {
    const start = f.mode === 'now' ? f.index : f.mode === 'next' ? Math.max(0, f.index - 1) : 0;
    const s = Math.min(start, n - 2), out = [];
    for (let c = s; c <= n - 2 && out.length < 3; c++) {
      const ans = c + 1, wrong = other(n, ans, r, [c]);
      const opts = shuffle([ans, wrong >= 0 ? wrong : c], r);
      out.push({ type: 'choose', cur: c, answer: ans, options: opts, q: '지금은 ' + nameOf(list[c]) + '. 다음은?' });
    }
    return out;
  }
  if (level === 3) {
    return [{ type: 'order', order: list.map((_, i) => i), pool: shuffle(list.map((_, i) => i), r), q: '일과 순서대로 눌러 봐요' }];
  }
  const idx = shuffle(list.map((_, i) => i), r).slice(0, Math.min(5, n));
  return idx.map((i) => ({ type: 'part', target: i, answer: partOf(list, i), q: eun(nameOf(list[i])) + ' 언제일까요?' }));
}
export function askNow(f, list) {
  if (f.mode === 'now') return '지금은 어느 시간일까요?';
  if (f.mode === 'next') return '다음은 어느 시간일까요?';
  if (f.mode === 'first') return '오늘 첫 시간은 어느 시간일까요?';
  return '학교 가는 날의 첫 시간은 어느 시간일까요?';
}
/** 질문을 소리 내어 읽을 문장(받침에 맞게) */
export function questionSpeech(rd, list) {
  if (rd.type === 'choose') return '지금은 ' + spokenOf(list[rd.cur]) + '. 다음은 어느 것일까요?';
  if (rd.type === 'part') return spokenOf(list[rd.target]) + ', 오전일까요, 점심일까요, 오후일까요?';
  return rd.q;
}
/** 시범(보세요): 정답을 먼저 말해 줘요 */
export function demoSpeech(level, rd, list, f) {
  if (level === 1) { const b = list[rd.target]; return (f.mode === 'now' ? '지금은 ' : f.mode === 'next' ? '다음은 ' : '첫 시간은 ') + iy(spokenOf(b)) + '.'; }
  if (level === 2) return '지금은 ' + spokenOf(list[rd.cur]) + '. 다음은 ' + iy(spokenOf(list[rd.answer])) + '.';
  if (level === 3) return '처음은 ' + iy(spokenOf(list[0])) + '. 다음은 ' + iy(spokenOf(list[1])) + '.';
  return eun(spokenOf(list[rd.target])) + ' ' + iy(PARTS.find((p) => p.id === rd.answer).name) + '.';
}

/** 순서 놓기 판정: 지금까지 놓은 수(placed)가 곧 다음 정답 칸 번호 */
export function orderOk(placed, pick, order) { return order[placed] === pick; }
