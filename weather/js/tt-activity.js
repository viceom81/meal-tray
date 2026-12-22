/*
 * tt-activity.js — 「시간표 활동」 (상황판 안 창, ES module) — 하루 일과를 재료로 4단계
 *   단계 1 지금은?(지금 칸 누르기) · 2 다음은?(둘 중 고르기) · 3 순서대로(차례로 놓기) · 4 오전·점심·오후(고르기)
 *   재료 전환 한 번: 「시간표」(교시·점심) ↔ 「하루 일과」(등교·조회·교시·점심·하교) — 선생님이 누르면 같은 단계가 다른 재료로 바뀌어요.
 *   쉬는 날(토·일·공휴일)에는 「다음 학교 가는 날」 시간표로 연습해요. 시간표가 비어 있으면 교시만으로 연습해요.
 * 모양은 온도계 활동(단계 틀)을 따라요: 맨 위 한 줄 자극(+읽기) · 보세요→이제 해 봐요 · 틀려도 감점 없이 도움이 늘어요 ·
 *   아래 줄 [◀ 앞 단계][단계 ▾][▶ 다시 보기][다음 단계 ▶]. (js/level-kit.js 가 아직 이 저장소에 없어서 같은 모양을 따라 만들었어요 — 합쳐지면 옮겨 타요.)
 * 저장: 이 기기에만 jm.level.timetable = { level, mat, days:{날짜:{n,ind}} } (이름·사진 없음).
 * 공개는 window.JMTimetable (js/timetable-board.js): openActivity({level, material}) · open('view'|'activity'|'day')
 */
import * as TT from './timetable-core.js';
import * as L from './tt-activity-logic.js';
import { tabsHTML, bindTabs, ensureCss } from './tt-tabs.js';

const HERE = new URL(import.meta.url);
const VQ = HERE.searchParams.get('v') ? '?v=' + HERE.searchParams.get('v') : '';
const B = () => window.JMBoard || {};
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const RAINBOW = { 1: '#FF3B3B', 2: '#FF8A00', 3: '#D9A400', 4: '#2FA84F', 5: '#2E8BE6', 6: '#7B4FD6', 7: '#C2185B', 8: '#5A5A5A' };
const RB_INK = { 1: '#1A1A1A', 2: '#1A1A1A', 3: '#1A1A1A', 4: '#1A1A1A', 5: '#1A1A1A' };   // 교시 색 딱지 위 글자: 밝은 색(1~5교시)은 짙은 글자, 나머지는 흰 글자 — 대비 4.5:1 이상
const X_SVG = '<svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="#404040" stroke-width="3.4" stroke-linecap="round"/></svg>';
export const LEVEL_KEY = 'jm.level.timetable';
const NAME = 'ttactivity';

// ───────── 저장(이 기기 전용) ─────────
function loadRec() { try { const v = JSON.parse(localStorage.getItem(LEVEL_KEY) || 'null'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } }
function saveRec(r) { try { localStorage.setItem(LEVEL_KEY, JSON.stringify(r)); } catch (e) {} }
function addResult(ind) {
  const r = loadRec(); r.days = r.days || {};
  const k = TT.ymd(TT.now()), d = r.days[k] || { n: 0, ind: 0 }; d.n++; if (ind) d.ind++; r.days[k] = d;
  const keys = Object.keys(r.days).sort(); while (keys.length > 14) delete r.days[keys.shift()];
  saveRec(r);
}

// ───────── 재료 ─────────
let dayModP = null;
function dayMod() {
  if (window.JMDay) return Promise.resolve(window.JMDay);
  if (!dayModP) dayModP = import('./day-schedule.js' + VQ).then(() => window.JMDay);
  return dayModP;
}
const ttOpts = () => ({ isOffDay: (d) => (B().offDay ? B().offDay(d) : (d.getDay() % 6 === 0 ? '주말' : '')) });
/** 오늘(또는 쉬는 날이면 다음 학교 가는 날)의 하루 일과 칸들 */
export async function loadMaterial() {
  const JD = await dayMod(), at = TT.now(), cls = TT.getClass();
  let D = await JD.load(at), off = !!D.off, date = at, note = '';
  if (off && cls) {
    let nx = null; try { nx = await TT.nextSchoolDay(cls, at, ttOpts()); } catch (e) { nx = null; }
    if (!nx) { // 나이스에 다음 주 시간표가 아직 없어도 「다음 학교 가는 날」 날짜는 알려 줘요(쉬는 날이 아닌 첫 날)
      for (let k = 1; k <= 21 && !nx; k++) { const d = TT.addDays(at, k); if (!(ttOpts().isOffDay(d))) nx = { date: d }; }
    }
    if (nx) { date = nx.date; D = await JD.load(nx.date); }
  }
  if (!cls) note = '우리 반을 정하면 우리 반 시간표로 연습해요. 지금은 교시만 보여요.';
  else if (!D.known) note = '시간표가 아직 없어서 교시만 연습해요.';
  else if (D.stale) note = '인터넷이 안 돼서 저장해 둔 시간표로 해요.';
  return { D, off, date, at, note, cls };
}

// ───────── 상태 ─────────
let A = null;
const alive = () => A && !A.closed && B().modalName && B().modalName() === NAME && $('modalBox');
function later(fn, ms) { const tok = A; const t = setTimeout(() => { if (A === tok && alive()) fn(); }, ms); A.timers.push(t); return t; }
function say(t) { if (t && B().speak) B().speak(t); }
function ding() { if (B().chime) B().chime(); }

function setList() {
  A.list = L.material(A.D.blocks, A.mat);
  A.f = L.focusFor(A.list, A.at, A.off);
}
function startLevel(level, o) {
  o = o || {};
  A.level = L.clampLevel(level);
  A.at = TT.now(); setList();
  A.rounds = L.buildRounds(A.level, A.list, A.f);
  A.ri = 0; A.misses = 0; A.solved = false; A.finished = false; A.placed = []; A.dead = []; A.wrongIdx = null;
  A.demo = o.demo !== false; A.practice = false;
  A.timers.forEach(clearTimeout); A.timers = [];
  const r = loadRec(); r.level = A.level; r.mat = A.mat; saveRec(r);
  render();
  if (A.demo) beginDemo();
}
function cur() { return A.rounds[A.ri]; }
function beginDemo() {
  const rd = cur(); if (!rd) return;
  const s = L.demoSpeech(A.level, rd, A.list, A.f);
  A.demoText = s; say('보세요. ' + s);
  later(endDemo, 4800);
}
function endDemo() { if (!A.demo) return; A.demo = false; render(); const rd = cur(); if (rd) say('이제 해 봐요. ' + L.questionSpeech(rd, A.list)); }

// ───────── 그리기 ─────────
const nm = (b) => (b.kind === 'class' ? (b.subject || (b.period + '교시')) : b.name);
function cardHTML(i, o) {
  o = o || {}; const b = A.list[i];
  const no = b.kind === 'class' ? '<span class="tta-no" style="background:' + (RAINBOW[b.period] || '#5A5A5A') + ';color:' + (RB_INK[b.period] || '#FFF') + '">' + b.period + '교시</span>' : '<span class="tta-no kind">' + (b.kind === 'lunch' ? '점심' : b.kind === 'leave' ? '하교' : '등교') + '</span>';
  const ic = b.icon ? '<img src="' + esc(b.icon.src) + '" data-alt="' + esc(b.icon.alt || '') + '" data-fallback="' + esc(b.icon.fallback) + '" alt="">' : '<span class="tta-noimg"></span>';
  const tag = o.tag ? '<em class="tta-tag">' + esc(o.tag) + '</em>' : '';
  return '<button type="button" class="tta-card k-' + b.kind + (o.cls ? ' ' + o.cls : '') + '" data-i="' + i + '"' + (o.dis ? ' disabled' : '') + ' aria-label="' + esc(L.spokenOf(b)) + '">' + no + ic + '<b>' + esc(nm(b)) + '</b>' + tag + '</button>';
}
function stageHTML() {
  const rd = cur(), n = A.list.length;
  if (!rd) return '<div class="tta-empty">연습할 칸이 부족해요. 시간표를 먼저 확인해 주세요.</div>';
  if (A.finished) return '<div class="tta-done"><div class="tta-big">오늘 활동 끝! 🎉</div><div class="tta-row2"><button type="button" class="tta-btn" data-a="again">한 번 더</button>' + (A.level < 4 ? '<button type="button" class="tta-btn go" data-a="next">다음 단계 ▶</button>' : '') + '</div></div>';
  const demo = A.demo, help = A.misses >= 2;
  if (rd.type === 'pick') {
    let h = '<div class="tta-grid n' + Math.min(n, 9) + '">';
    for (let i = 0; i < n; i++) {
      if (A.dead.includes(i)) continue;
      const isT = i === rd.target;
      h += cardHTML(i, { dis: demo, cls: (demo && isT ? 'demo ' : '') + (!demo && help && isT ? 'help' : '') + (A.wrongIdx === i ? ' shake' : ''), tag: demo && isT ? '여기!' : '' });
    }
    return h + '</div>';
  }
  if (rd.type === 'choose') {
    return '<div class="tta-chs"><div class="tta-cur">' + cardHTML(rd.cur, { dis: true, cls: 'big', tag: '지금' }) + '</div><div class="tta-arrow" aria-hidden="true">▶</div><div class="tta-opts">' +
      rd.options.map((i) => (A.dead.includes(i) ? '' : cardHTML(i, { dis: demo, cls: (demo && i === rd.answer ? 'demo ' : '') + (!demo && help && i === rd.answer ? 'help' : '') + (A.wrongIdx === i ? ' shake' : ''), tag: demo && i === rd.answer ? '여기!' : '' }))).join('') + '</div></div>';
  }
  if (rd.type === 'order') {
    const slots = rd.order.map((idx, k) => {
      const done = k < A.placed.length;
      return '<span class="tta-slot' + (done ? ' on' : k === A.placed.length ? ' next' : '') + '"><i>' + (k + 1) + '</i>' + (done ? '<span class="tta-mini">' + miniHTML(idx) + '</span>' : '') + '</span>';
    }).join('');
    const nextIdx = rd.order[A.placed.length];
    const pool = rd.pool.filter((i) => !A.placed.includes(i)).map((i) => cardHTML(i, { dis: demo, cls: (!demo && help && i === nextIdx ? 'help' : '') + (A.wrongIdx === i ? ' shake' : '') })).join('');
    const demoSlots = demo ? '<div class="tta-demo-line">처음은 <b>' + esc(nm(A.list[0])) + '</b> → 다음은 <b>' + esc(nm(A.list[1])) + '</b></div>' : '';
    return '<div class="tta-slots" aria-label="일과 순서">' + slots + '</div>' + demoSlots + '<div class="tta-grid pool n' + Math.min(n, 9) + '">' + pool + '</div>';
  }
  // part
  const b = rd.target;
  return '<div class="tta-part"><div class="tta-cur">' + cardHTML(b, { dis: true, cls: 'big' }) + '</div><div class="tta-parts">' +
    L.PARTS.map((p) => '<button type="button" class="tta-pbtn p-' + p.id + (demo && p.id === rd.answer ? ' demo' : '') + (!demo && help && p.id === rd.answer ? ' help' : '') + (A.dead.includes(p.id) ? ' gone' : '') + (A.wrongIdx === p.id ? ' shake' : '') + '" data-p="' + p.id + '"' + (demo || A.dead.includes(p.id) ? ' disabled' : '') + '><span>' + p.icon + '</span><b>' + p.name + '</b></button>').join('') + '</div></div>';
}
function miniHTML(i) {
  const b = A.list[i];
  return (b.icon ? '<img src="' + esc(b.icon.src) + '" data-alt="' + esc(b.icon.alt || '') + '" data-fallback="' + esc(b.icon.fallback) + '" alt="">' : '') + '<b>' + esc(nm(b)) + '</b>';
}
function render() {
  const box = $('modalBox'); if (!box || !A) return;
  const rd = cur(), lv = L.LEVELS[A.level - 1], cls = A.D.cls;
  const stim = L.stimulusLine(A.f, A.list, A.at, A.date);
  const prog = A.rounds.length > 1 && !A.finished ? '<span class="tta-prog">' + (A.ri + 1) + ' / ' + A.rounds.length + '</span>' : '';
  const q = A.finished ? '' : (A.demo ? '<span class="tta-see">보세요</span> ' + esc(A.demoText || '') : esc(rd ? rd.q : ''));
  box.dataset.ttaLevel = A.level; box.dataset.ttaMat = A.mat;
  const keep = box.querySelector('.tta-stage');
  box.innerHTML =
    '<div class="tt-head tta-top"><div class="tt-title"><span class="tta-t">시간표 활동</span>' + (cls ? ' <span class="np-tag tt-plate">' + esc(TT.formatClassLabel(cls)) + '</span>' : '') + '</div><button type="button" class="tt-x m-x" data-close aria-label="닫기">' + X_SVG + '</button></div>' +
    tabsHTML('activity') +
    '<button type="button" class="tta-stim" data-a="say" aria-label="읽어 주기"><span class="tta-spk" aria-hidden="true">🔊</span><span class="tta-stim-t">' + esc(stim) + '</span></button>' +
    (A.off ? '<div class="tta-note off">오늘은 쉬는 날이에요. <b>다음 학교 가는 날</b> 시간표로 연습해요.</div>' : '') + (A.note ? '<div class="tta-note">' + esc(A.note) + '</div>' : '') +
    '<div class="tta-mat" role="group" aria-label="재료 고르기"><span>재료</span>' + L.MATERIALS.map((m) => '<button type="button" data-mat="' + m.id + '" aria-pressed="' + (A.mat === m.id) + '">' + m.name + '</button>').join('') + '</div>' +
    '<div class="tta-q" role="status" aria-live="polite">' + q + prog + '</div>' +
    '<div class="tta-stage">' + stageHTML() + '</div>' +
    '<div class="tta-msg" role="status" aria-live="polite">' + esc(A.msg || '') + '</div>' +
    '<div class="tta-nav" role="group" aria-label="단계 이동">' +
    '<button type="button" class="tta-b" data-a="prev"' + (A.level <= 1 ? ' disabled' : '') + '>◀<span>앞 단계</span></button>' +
    '<button type="button" class="tta-b name" data-a="pick" aria-haspopup="dialog"><span>' + lv.n + '단계 · ' + esc(lv.name) + ' ▾</span></button>' +
    '<button type="button" class="tta-b" data-a="replay">▶<span>다시 보기</span></button>' +
    '<button type="button" class="tta-b go" data-a="next"' + (A.level >= 4 ? ' disabled' : '') + '><span>다음 단계</span>▶</button>' +
    '<button type="button" class="tta-b small-close" data-close>닫기</button></div>' +
    '<div class="tta-sheet" hidden role="dialog" aria-label="단계 고르기"><div class="tta-sheet-in"><div class="tta-sheet-h">단계를 골라요</div>' +
    L.LEVELS.map((x) => '<button type="button" class="tta-lv' + (x.n === A.level ? ' on' : '') + '" data-lv="' + x.n + '"><span>' + x.icon + '</span><b>' + x.n + '단계 · ' + esc(x.name) + '</b><small>' + esc(x.desc) + '</small></button>').join('') +
    '<button type="button" class="tta-sheet-x" data-act="panelclose">닫기</button></div></div>';
  void keep;
  box.querySelectorAll('[data-close]').forEach((x) => x.addEventListener('click', () => B().closeModal()));
  box.querySelectorAll('img[data-fallback]').forEach((im) => im.addEventListener('error', () => TT.iconOnError(im)));
  bindTabs(box, 'activity');
  bindBox(box);
}

// ───────── 누르기 ─────────
function bindBox(box) {
  if (!box._tta) { box._tta = 1; box.addEventListener('click', onClick); }   // 창 상자는 하나를 계속 쓰므로 한 번만 달아요
}
function sheet(open) { const s = $('modalBox') && $('modalBox').querySelector('.tta-sheet'); if (s) s.hidden = !open; }
function onClick(e) {
  if (!alive()) return;
  const t = e.target;
  const a = t.closest('[data-a]'), card = t.closest('.tta-card'), pb = t.closest('.tta-pbtn'), mat = t.closest('[data-mat]'), lv = t.closest('[data-lv]'), sx = t.closest('[data-act="panelclose"]');
  if (sx) { sheet(false); return; }
  if (lv) { ding(); startLevel(+lv.dataset.lv); return; }
  if (mat) { if (mat.dataset.mat !== A.mat) { A.mat = mat.dataset.mat; ding(); startLevel(A.level); } return; }
  if (a) {
    const k = a.dataset.a;
    if (k === 'say') { say(L.stimulusLine(A.f, A.list, A.at, A.date).replace(/^오늘 /, '오늘은 ').replace(/ · /g, '. ')); return; }
    if (k === 'prev') { ding(); startLevel(A.level - 1); return; }
    if (k === 'next') { ding(); startLevel(A.level + 1); return; }
    if (k === 'replay' || k === 'again') { ding(); startLevel(A.level); return; }
    if (k === 'pick') { sheet(true); return; }
    return;
  }
  if (A.demo || A.finished || A.solved) return;
  if (card && !card.disabled) answerCard(+card.dataset.i);
  else if (pb && !pb.disabled) answerPart(pb.dataset.p);
}
function wrong(idOrIdx) {
  A.misses++;
  A.wrongIdx = idOrIdx;   // 틀린 것은 살짝 흔들고 사라져요(감점 없이, 고를 수 있는 것이 줄어요)
  A.msg = A.misses >= 2 ? '여기예요! 눌러 봐요' : '다시 해 봐요';
  say(A.misses >= 2 ? '여기예요. 눌러 봐요.' : '다시 해 봐요.');
  render();
  later(() => { A.dead.push(idOrIdx); A.wrongIdx = null; render(); }, 650);
}
function right(sayText) {
  A.solved = true; const ind = A.misses === 0; addResult(ind);
  A.msg = ind ? '잘했어요! 👏' : '맞아요! 👍'; ding(); say((ind ? '잘했어요. ' : '맞아요. ') + (sayText || ''));
  render();
  later(nextRound, A.level === 3 ? 1800 : 1900);
}
function nextRound() {
  A.msg = '';
  if (A.ri + 1 < A.rounds.length) { A.ri++; A.misses = 0; A.solved = false; A.dead = []; A.placed = []; A.demo = false; render(); const rd = cur(); say(L.questionSpeech(rd, A.list)); }
  else { A.finished = true; render(); say('오늘 활동 끝! 잘했어요.'); }
}
function answerCard(i) {
  const rd = cur(); if (!rd) return;
  if (rd.type === 'pick') { if (i === rd.target) right(L.demoSpeech(1, rd, A.list, A.f)); else wrong(i); return; }
  if (rd.type === 'choose') { if (i === rd.answer) right('다음은 ' + L.iy(L.spokenOf(A.list[i])) + '.'); else wrong(i); return; }
  if (rd.type === 'order') {
    if (L.orderOk(A.placed.length, i, rd.order)) {
      A.placed.push(i); A.dead = []; A.misses = 0; A.msg = '';
      if (A.placed.length >= rd.order.length) { right('처음부터 끝까지 순서대로 놓았어요.'); return; }
      ding(); say(L.spokenOf(A.list[i])); render(); return;
    }
    A.misses++; A.wrongIdx = i; A.msg = A.misses >= 2 ? '이 칸이에요! 눌러 봐요' : '다시 해 봐요'; say('다시 해 봐요.'); render();
    later(() => { A.wrongIdx = null; render(); }, 650);
  }
}
function answerPart(p) {
  const rd = cur(); if (!rd || rd.type !== 'part') return;
  const nmP = L.PARTS.find((x) => x.id === rd.answer).name;
  if (p === rd.answer) right(L.eun(L.spokenOf(A.list[rd.target])) + ' ' + L.iy(nmP) + '.'); else wrong(p);
}

// ───────── 열기 ─────────
export async function openActivity(opts) {
  opts = opts || {};
  const b = B(); if (!b.openModal) return false;
  await ensureCss();
  document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'timetable_activity', detail: 'open' } }));
  b.openModal('<div class="tta-loading">오늘 일과를 불러오는 중…</div>', { name: NAME, cls: 'tt-box tta-box tt-tabbed', width: 900, label: '시간표 활동' });
  const M = await loadMaterial();
  if (!b.modalName || b.modalName() !== NAME) return false;
  const rec = loadRec();
  A = { D: M.D, off: M.off, date: M.date, at: M.at, note: M.note, mat: opts.material === 'tt' || opts.material === 'day' ? opts.material : (rec.mat === 'tt' || rec.mat === 'day' ? rec.mat : 'day'), level: 1, list: [], f: null, rounds: [], ri: 0, misses: 0, dead: [], placed: [], timers: [], closed: false, msg: '' };
  const lvl = opts.level ? L.clampLevel(opts.level) : L.clampLevel(rec.level || 1);
  if (b.chime) b.chime();
  startLevel(lvl, { demo: opts.demo !== false });
  return true;
}
addEventListener('jm-class-change', () => { if (A && alive()) { A.closed = true; openActivity({ level: A.level, material: A.mat, demo: false }); } });
// 창이 닫히면 타이머를 멈춰요
setInterval(() => { if (A && !A.closed && !(B().modalName && B().modalName() === NAME)) { A.closed = true; A.timers.forEach(clearTimeout); A.timers = []; } }, 1500);

/** 점검·시험용: 지금 문제와 정답 */
export function _state() {
  if (!A) return null; const rd = cur();
  return { level: A.level, mat: A.mat, off: A.off, mode: A.f && A.f.mode, index: A.f && A.f.index, ri: A.ri, rounds: A.rounds.length, demo: A.demo, finished: A.finished,
    stim: L.stimulusLine(A.f, A.list, A.at, A.date), q: rd && rd.q, rd, names: A.list.map(L.nameOf), n: A.list.length };
}
