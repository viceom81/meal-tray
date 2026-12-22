/*
 * tt-level.js — 「시간표 활동」을 공통 단계 틀(js/level-kit.js)로 여는 화면 연결 (ES module)
 *   JMTimetable.openActivity({ level:1~3(쉬움·보통·어려움), material:'tt'|'day' }) 가 이걸 불러요(js/timetable-board.js).
 *   문항·정답은 js/tt-level-logic.js 한 곳, 재료(하루 일과·시간표)·한 줄·지금 칸은 tt-activity.js / tt-activity-logic.js 를 그대로 써요(새 외부 호출 없음).
 *   저장: 틀의 jm.level.ttact = { level, auto, hint, days, mat } (이 기기에만). 처음 열 때 옛 jm.level.timetable 의 단계를 한 번 옮겨 와요.
 *   처음 열면(저장된 수준이 없을 때) 큰 그림 단추로 수준 고르는 창이 먼저 떠요. 옛 4단계 창은 openActivity({legacy:true}).
 */
import * as TT from './timetable-core.js';
import * as L from './tt-activity-logic.js';
import * as Q from './tt-level-logic.js';
import { loadMaterial } from './tt-activity.js';

const HERE = new URL(import.meta.url);
const B = () => window.JMBoard || {};
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const RAINBOW = { 1: '#FF3B3B', 2: '#FF8A00', 3: '#D9A400', 4: '#2FA84F', 5: '#2E8BE6', 6: '#7B4FD6', 7: '#C2185B', 8: '#5A5A5A' };
const RB_INK = { 1: '#1A1A1A', 2: '#1A1A1A', 3: '#1A1A1A', 4: '#1A1A1A', 5: '#1A1A1A' };   // 교시 색 딱지 위 글자: 밝은 색(1~5교시)은 짙은 글자, 나머지는 흰 글자 — 대비 4.5:1 이상
const KL = () => (window.JMLevelKit && window.JMLevelKit.logic) || null;

let S = null, KIT = null, INST = null, cssP = null;

export function ensureLevelCss() {
  if (cssP) return cssP;
  if (typeof document === 'undefined') return (cssP = Promise.resolve());
  if (document.querySelector('link[href*="level-acts.css"]')) return (cssP = Promise.resolve());
  const q = HERE.searchParams.get('v') || window.APP_V;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../css/level-acts.css', HERE).href.split('?')[0] + (q ? '?v=' + q : '');
  document.head.appendChild(l);
  cssP = new Promise((r) => { l.onload = l.onerror = () => r(); setTimeout(r, 1500); });
  return cssP;
}

// ───────── 재료 ─────────
function setList() {
  S.list = L.material(S.M.D.blocks, S.mat);
  S.at = TT.now();
  S.f = L.focusFor(S.list, S.at, S.M.off);
}
function saveMat() { const K = KL(); if (!K) return; const r = K.loadRec(Q.KIT_ID, localStorage); r.mat = S.mat; K.saveRec(Q.KIT_ID, r, localStorage); }

// ───────── 그림 ─────────
function iconImg(b) { return b.icon ? '<img src="' + esc(b.icon.src) + '" data-alt="' + esc(b.icon.alt || '') + '" data-fallback="' + esc(b.icon.fallback) + '" alt="">' : '<span class="lka-noimg"></span>'; }
function noTag(b) {
  return b.kind === 'class' ? '<span class="lka-no" style="background:' + (RAINBOW[b.period] || '#5A5A5A') + ';color:' + (RB_INK[b.period] || '#FFF') + '">' + b.period + '교시</span>'
    : '<span class="lka-no kind">' + (b.kind === 'lunch' ? '점심' : b.kind === 'leave' ? '하교' : '등교') + '</span>';
}
function subjectOf(b) { return b.kind === 'class' ? (b.subject || (b.period + '교시')) : b.name; }
function optionsFor(q) {
  return q.options.map((o) => {
    if (o.block != null) {
      const b = S.list[o.block];
      return { id: o.id, label: subjectOf(b), say: o.say, pic: '<span class="lka-pic">' + noTag(b) + iconImg(b) + (o.time ? '<em class="lka-time">' + esc(o.time) + '</em>' : '') + '</span>' };
    }
    if (o.part) return { id: o.id, label: o.label, say: o.say, pic: '<span class="lka-emo" aria-hidden="true">' + o.icon + '</span>' };
    return { id: o.id, label: o.say, say: o.say, pic: '<span class="lka-clock">' + esc(o.time) + '</span>' };
  });
}
function miniCard(b, extra) { return '<span class="lka-mini' + (extra ? ' ' + extra : '') + '">' + noTag(b) + iconImg(b) + '<b>' + esc(subjectOf(b)) + '</b></span>'; }
function matRow() {
  return '<div class="lka-mat" role="group" aria-label="재료 고르기"><span>재료</span>' + L.MATERIALS.map((m) => '<button type="button" data-ttl-mat="' + m.id + '" aria-pressed="' + (S.mat === m.id) + '">' + m.name + '</button>').join('') + '</div>';
}
function stageFor(q) {
  // 안내는 윗부분에 한 줄로(쉬는 날 안내 + 재료 안내), 문제 그림은 아래 큰 칸에
  const note = [S.M.off ? '오늘은 쉬는 날이에요. <b>다음 학교 가는 날</b> 시간표로 연습해요.' : '', S.M.note ? esc(S.M.note) : ''].filter(Boolean).join(' ');
  let body = '';
  if (q.kind === 'order') {
    const n = q.slots.length;
    body = '<div class="lka-slots ord" style="--n:' + n + ';--nr:' + Math.ceil(n / 2) + ';--ar:0" aria-label="오늘 시간표 순서">' + q.slots.map((s) => '<span class="lka-slot' + (s.done ? ' on' : s.now ? ' next' : '') + '"><i>' + (s.i + 1) + '</i>' + (s.done ? miniCard(S.list[s.i]) : '<span class="lka-q">?</span>') + '</span>').join('') + '</div>';
  } else if (q.kind === 'next') {
    body = '<div class="lka-pair">' + miniCard(S.list[q.cur], 'cur') + '<span class="lka-arrow" aria-hidden="true">▶</span><span class="lka-qbox">?</span></div>';
  } else if (q.kind === 'time' || q.kind === 'part') {
    body = '<div class="lka-pair">' + miniCard(S.list[q.cur], 'cur') + '<span class="lka-arrow" aria-hidden="true">▶</span><span class="lka-qbox">' + (q.kind === 'time' ? '🕘' : '?') + '</span></div>';
  } else if (q.kind === 'now') {
    body = '<div class="lka-pair"><span class="lka-clock big">' + esc(Q.fmtTime(S.at.getHours() * 60 + S.at.getMinutes())) + '</span></div>';
  }
  return '<div class="lka-stage"><div class="lka-top">' + matRow() + (note ? '<div class="lka-note">' + note + '</div>' : '') + '</div><div class="lka-body">' + body + '</div></div>';
}

// ───────── 틀 ─────────
function spec() {
  return {
    id: Q.KIT_ID, name: '시간표 활동', rememberPick: true, pickLabel: '단계 바꾸기',   // 고른 단계를 기억해 다음부터 바로 시작 · group 을 빼서 틀이 스스로 등록하지 않아요(등록은 timetable-board.js 한 곳)
    levels: Q.LEVELS.map((l) => ({ id: l.id, name: l.name, icon: l.icon })),
    today() { const d = TT.now(); return { date: KL() ? KL().ymd(d) : TT.ymd(d), dateText: L.dateText(d) }; },
    stimulus() {
      const t = L.stimulusLine(S.f, S.list, S.at, S.M.date);
      return { text: t, say: t.replace(/^오늘 /, '오늘은 ').replace(/ · /g, '. ') };
    },
    buildQuestion(level) {
      if (S.lastLevel !== level) { S.st = { pos: 0, k: 0 }; S.lastLevel = level; }
      setList();
      const q = Q.buildQuestion(level, S.list, S.f, S.st); S.q = q; S.level = level;
      return { answer: q.answer, prompt: q.prompt, options: optionsFor(q), stageHtml: stageFor(q) };
    },
    speak(t) { const b = B(); if (b.speak) b.speak(t); else { try { const s = window.speechSynthesis; if (!s) return; s.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = 0.9; s.speak(u); } catch (e) {} } },
    chime() { const b = B(); if (b.chime) b.chime(); }
  };
}
// 맞히면(틀 → jm-usage lk-right·lk-assist) 보통은 한 칸 앞으로, 어려움은 다음 종류 문제로
document.addEventListener('jm-usage', (e) => {
  const d = e && e.detail; if (!S || !d || (d.type !== 'lk-right' && d.type !== 'lk-assist') || String(d.detail).indexOf(Q.KIT_ID + '-L') !== 0) return;
  Q.advance(S.st, +String(d.detail).slice(-1), S.list.length);
});

function seedFromLegacy() {   // 옛 4단계 저장(jm.level.timetable)을 한 번만 새 3수준으로
  const K = KL(); if (!K) return;
  const r = K.loadRec(Q.KIT_ID, localStorage); if (r.level) return;
  const old = K.loadRec('timetable', localStorage), m = Q.LEGACY_MAP[old.level];
  if (m) { r.level = m; if (!r.mat && (old.mat === 'tt' || old.mat === 'day')) r.mat = old.mat; K.saveRec(Q.KIT_ID, r, localStorage); }
}
function bindRoot(root) {
  root.addEventListener('error', (e) => { const im = e.target; if (im && im.tagName === 'IMG' && im.dataset && im.dataset.fallback) TT.iconOnError(im); }, true);
  root.addEventListener('click', (e) => {
    const m = e.target.closest('[data-ttl-mat]'); if (!m || m.dataset.ttlMat === S.mat) return;
    S.mat = m.dataset.ttlMat; saveMat(); S.st = { pos: 0, k: 0 }; if (B().chime) B().chime();
    if (INST) INST.goTo(INST.state.level);
  });
}

/** opts: { level:1~3, material:'tt'|'day', container } */
export async function openLevelActivity(opts) {
  opts = opts || {};
  const K = window.JMLevelKit; if (!K || !K.create) return false;
  await ensureLevelCss();
  document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'timetable_activity', detail: 'open-level' } }));
  const M = opts.loaded || await loadMaterial();   // opts.loaded 는 점검용(재료를 직접 넘김)
  seedFromLegacy();
  const rec = K.logic.loadRec(Q.KIT_ID, localStorage);
  S = { M, mat: opts.material === 'tt' || opts.material === 'day' ? opts.material : (rec.mat === 'tt' || rec.mat === 'day' ? rec.mat : 'day'), list: [], f: null, at: M.at, st: { pos: 0, k: 0 }, lastLevel: 0, q: null, level: 1 };
  setList();
  const want = Q.clampLevel(opts.level);
  if (want) { rec.level = want; K.logic.saveRec(Q.KIT_ID, rec, localStorage); }
  const first = !want && !K.logic.clampLevel(rec.level, 3);
  if (!KIT) KIT = K.create(spec());
  if (INST && INST.root && INST.root.parentNode) INST.close();
  INST = KIT.open(opts.container || null, {});
  INST.root.classList.add('lka-root');   // 이 활동에서만 크게 보이는 모양(css/level-acts.css)
  bindRoot(INST.root);
  if (first) { const p = INST.root.querySelector('[data-a="pick"]'); if (p) p.click(); }   // 처음에는 큰 그림 단추로 수준부터 골라요
  return INST;
}
addEventListener('jm-class-change', () => {
  if (!S || !INST || INST.state.closed) return;
  loadMaterial().then((M) => { if (INST && !INST.state.closed) { S.M = M; S.st = { pos: 0, k: 0 }; INST.goTo(INST.state.level); } }).catch(() => {});
});

/** 점검·시험용 */
export function _state() { return S ? { level: S.level, mat: S.mat, q: S.q, n: S.list.length, names: S.list.map(L.nameOf), mode: S.f && S.f.mode, st: S.st } : null; }
