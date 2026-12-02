// activity.js — 오늘의 시간표 활동(전자칠판): ① 오늘은 무슨 요일? ② 카드를 순서대로(또는 질문) ③ 소리로 확인 + 칭찬 소리
// 수준별 4단계 · 시간표 곁보기(참고 판) · 설정 단추. 설정은 이 기기(localStorage)에 저장하고 바로 반영해요.
import { WD, esc, toDate, dayLong, lenClass, imgTag } from './util.js';
import { rowsWithLunch } from './sheets.js';

const DAYC = ['#FF4D4D', '#FF8A00', '#2FA84F', '#2E8BE6', '#7B4FD6'];
const RAINBOW = ['#FF3B3B', '#FF8A00', '#E0B000', '#2FA84F', '#2E8BE6', '#7B4FD6', '#C2185B', '#00897B'];
const MASCOT = 'img/jeongmuni.png';
let A = null;   // 활동 상태
let SO = null;  // 활동을 열기 전에 설정만 여는 창

// ---------- 수준 · 설정 ----------
export const LEVELS = [
  { n: 1, name: '따라 놓기', short: '따라', desc: '흐린 그림을 보고 같은 카드를 놓아요. 카드는 2~3장씩, 틀려도 괜찮아요.' },
  { n: 2, name: '보고 놓기', short: '보고', desc: '옆의 시간표를 보면서 카드를 순서대로 놓아요. 힌트 단추가 있어요.' },
  { n: 3, name: '기억해서 놓기', short: '기억', desc: '시간표를 잠깐 보고, 가려진 뒤 기억해서 놓아요. ‘다시 보기’ 단추가 있어요.' },
  { n: 4, name: '고르기·말하기', short: '질문', desc: '“1교시는 무슨 시간이에요?” 그림을 고르거나 말로 대답해요.' }
];
const STEP_LABEL = { 1: '요일', 2: '순서', 3: '확인' };
const LSK = 'jm-weather.tt.activity';
const DEF = { v: 1, level: 2, ref: true, side: 'left', lookSec: 5, cards: 'easy', hint: true, sound: true, skip: { 1: false, 2: false, 3: false }, auto: true };
let S = loadSettings();
function loadSettings() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(LSK) || 'null') || {}; } catch (e) {}
  const o = Object.assign({}, DEF, s, { skip: Object.assign({}, DEF.skip, s.skip || {}) });
  o.level = Math.min(4, Math.max(1, +o.level || 2));
  o.lookSec = Math.min(20, Math.max(2, +o.lookSec || 5));
  o.side = o.side === 'right' ? 'right' : 'left';
  o.cards = o.cards === 'normal' ? 'normal' : 'easy';
  if (!(o.skip[1] && o.skip[2] && o.skip[3])) return o;
  o.skip = { 1: false, 2: false, 3: false }; return o;
}
function saveSettings() { try { localStorage.setItem(LSK, JSON.stringify(S)); } catch (e) {} }
export const getSettings = () => JSON.parse(JSON.stringify(S));
const lv = () => LEVELS[S.level - 1];
const stepsOn = () => [1, 2, 3].filter(n => !S.skip[n]);
const stepLabel = n => n === 2 && S.level === 4 ? '질문' : STEP_LABEL[n];
const cardN = () => S.cards === 'easy' ? 3 : 5;

// ---------- 소리(상황판의 소리 설정을 따라요 — 새 소리 장치는 만들지 않아요) ----------
function boardAllows(kind) {
  let p = {}; try { p = JSON.parse(localStorage.getItem('jm-weather.soundPrefs') || 'null') || {}; } catch (e) {}
  return p.master !== false && p[kind] !== false;
}
const voiceOk = () => S.sound && boardAllows('voice');
const chimeOk = () => S.sound && boardAllows('chime');
function speak(text) {
  if (!voiceOk() || !text) return;
  try {
    const W = window.WeatherSound;
    if (W && typeof W.speak === 'function' && W.isReady && W.isReady()) { W.speak(text); return; }
    const ss = window.speechSynthesis; if (!ss) return;
    ss.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 0.9; u.pitch = 1.1;
    const v = (ss.getVoices() || []).find(x => /^ko/i.test(x.lang)); if (v) u.voice = v;
    ss.speak(u);
  } catch (e) {}
}
let ac = null;
function tone(seq) {
  if (!chimeOk()) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = ac.currentTime + 0.02;
    seq.forEach(([f, at, dur, vol = 0.18]) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(vol, t0 + at + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t0 + at + dur);
      o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.05);
    });
  } catch (e) {}
}
const chime = () => tone([[523.25, 0, .35], [659.25, .12, .35], [783.99, .24, .35], [1046.5, .38, .7, .22]]);
const pop = () => tone([[880, 0, .12, .12]]);
const oops = () => tone([[330, 0, .18, .1], [262, .14, .25, .1]]);

// ---------- 도우미 ----------
const batchim = s => { const c = [...String(s)].pop().charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0; };
const josa = (s, a, b) => s + (batchim(s) ? a : b);
const shuf = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function later(fn, ms) { const id = setTimeout(() => { if (A) fn(); }, ms); (A.timers = A.timers || []).push(id); return id; }
function fit() {
  const st = A && A.root.querySelector('.act-stage'); if (!st) return;
  const k = Math.min(innerWidth / 1920, innerHeight / 1080);
  st.style.transform = `translate(-50%,-50%) scale(${k})`;
}
function card(it) { return `${imgTag(it)}<span class="${lenClass(it.display, 4, 6) ? 'long' : ''}">${esc(it.display)}</span>`; }
const sayRow = r => r.lunch ? '점심시간' : `${r.period}교시, ${r.display.replace(/[()]/g, ' ')}`;
const unusedIdx = () => A.tray.map((_, i) => i).filter(i => !Object.values(A.placed).includes(i));
const nextSlot = () => A.slots.find(s => !s.lunch && A.placed[s.k] == null);

// 참고 판(시간표 곁보기) 상태: none | open | covered
function panelMode() {
  if (!S.ref || A.step === 3 || A.finished) return 'none';
  if (A.step === 1 && S.level >= 3) return 'none';
  if (S.level >= 3 && A.step === 2) return Date.now() < A.peekEnd ? 'open' : 'covered';
  return 'open';
}
function startPeek(sec) {
  clearInterval(A.tick); A.peekEnd = Date.now() + sec * 1000; A.peekSec = sec;
  A.tick = setInterval(() => {
    if (!A) return;
    const left = A.peekEnd - Date.now();
    if (left <= 0) { clearInterval(A.tick); A.tick = 0; A.peekEnd = 0; if (S.level === 3) speak('이제 기억해서 해 봐요'); render(); return; }
    const c = A.root.querySelector('.peek-count'), b = A.root.querySelector('.peek-bar i');
    if (c) c.textContent = Math.ceil(left / 1000);
    if (b) b.style.width = Math.max(0, left / (A.peekSec * 1000) * 100) + '%';
  }, 150);
}
function stopPeek() { if (A && A.tick) { clearInterval(A.tick); A.tick = 0; } if (A) A.peekEnd = 0; }
// 2단계(순서)에 들어갈 때: 3단계는 ‘잘 봐요’ 시간
function enterStep2() { A.msg = ''; A.hint = null; A.miss = 0; if (S.level === 3 && S.ref && !A.done2) { startPeek(S.lookSec); speak('잘 보세요'); } else stopPeek(); }

// ---------- 4단계 질문 만들기 ----------
function buildQuiz() {
  const rows = A.rows, items = rows.filter(r => !r.lunch);
  const lunchRow = A.lunch;
  const wk = (A.ctx.week && A.ctx.week.days || []).flatMap(d => d.items);
  const pool = []; const seen = new Set();
  items.concat(wk).forEach(it => { if (!seen.has(it.display)) { seen.add(it.display); pool.push(it); } });
  const maxP = Math.max(...items.map(r => r.period), 6);
  const cnt = {}; items.forEach(r => { cnt[r.display] = (cnt[r.display] || 0) + 1; });
  const L = rows.findIndex(r => r.lunch);
  const mk = {
    period: r => ({ say: `${r.period}교시는 무슨 시간이에요?`, text: `${r.period}교시는 무슨 시간이에요?`, kind: 'subj', ans: r }),
    after: () => { const n = rows[L + 1]; return (L >= 0 && n) ? { say: '점심 다음은 무슨 시간이에요?', text: '점심 다음은?', kind: 'subj', ans: n } : null; },
    which: r => cnt[r.display] === 1 ? { say: `${josa(r.display.replace(/[()]/g, ' '), '은', '는')} 몇 교시예요?`, text: `${josa(r.display, '은', '는')} 몇 교시?`, kind: 'num', ans: r.period } : null,
    before: r => { const i = rows.indexOf(r); const p = rows[i - 1]; return (i > 0 && p && cnt[r.display] === 1) ? { say: `${r.display.replace(/[()]/g, ' ')} 전에는 무슨 시간이에요?`, text: `${r.display} 전에는?`, kind: 'subj', ans: p.lunch ? lunchRow : p } : null; }
  };
  const first = items[0] ? mk.period(items[0]) : null;
  const order = [mk.after, r => mk.which(r), r => mk.before(r), r => mk.period(r), r => mk.which(r), r => mk.before(r), r => mk.period(r)];
  const want = S.cards === 'easy' ? 3 : 5, qs = []; const used = new Set(); if (first) { qs.push(first); used.add(first.text); }
  let guard = 0;
  while (qs.length < want && guard++ < 60) {
    const f = order[(guard - 1) % order.length];
    const r = shuf(items)[0]; const q = f(r);
    if (q && !used.has(q.text)) { qs.push(q); used.add(q.text); }
  }
  qs.forEach((q, qi) => {
    const n = Math.max(2, S.cards === 'easy' ? 3 : (qi < 2 ? 4 : 5));
    if (q.kind === 'subj') {
      const ansD = q.ans.display;
      let others = shuf(pool.filter(p => p.display !== ansD));
      if (q.ans === lunchRow) others = others.filter(p => p !== lunchRow);
      const ch = [q.ans].concat(others.slice(0, n - 1));
      if (q.ans !== lunchRow && L >= 0 && ch.length < n && !ch.includes(lunchRow)) ch.push(lunchRow);
      q.choices = shuf(ch);
    } else {
      const nums = shuf([...Array(maxP).keys()].map(i => i + 1).filter(x => x !== q.ans)).slice(0, n - 1).concat([q.ans]);
      q.choices = nums.sort((a, b) => a - b);
    }
  });
  return { qs, i: 0, wrong: [], solved: false, verbal: false, cardsKey: S.cards, miss: 0 };
}

// ---------- 화면 ----------
function topBar() {
  const on = stepsOn(), show = !!S.ref;
  const cur = A.finished ? 0 : A.step;
  return `<div class="act-top"><div class="act-tag">아침 활동</div><div class="act-title">오늘의 시간표</div>` +
    `<div class="lvl-wrap"><button type="button" class="lvl-chip" data-lvlchip aria-haspopup="true" aria-expanded="${!!A.lvlOpen}" title="수준 바꾸기"><b>${S.level}단계</b> ${esc(lv().name)} ▾</button>` +
    (A.lvlOpen ? `<div class="lvl-pop" role="menu">` + LEVELS.map(l => `<button type="button" role="menuitem" data-lvl="${l.n}" aria-current="${l.n === S.level}"><b>${l.n}단계</b> ${esc(l.name)}</button>`).join('') + `</div>` : '') + `</div>` +
    `<button type="button" class="ref-tg${show ? ' on' : ''}" data-reftoggle aria-pressed="${show}" title="${show ? '시간표를 옆에 보여 줘요' : '시간표를 숨기고 기억해서 해요'}"><svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M3 9h18M9 9v11" stroke="currentColor" stroke-width="2.2"/></svg><span>시간표 보기</span><i>${show ? '켜짐' : '꺼짐'}</i></button>` +
    `<nav class="steps" aria-label="활동 단계">` + on.map((n, i) => `<button type="button" data-step="${n}" aria-current="${cur === n}">${i + 1} ${stepLabel(n)}</button>`).join('') + `</nav>` +
    `<button type="button" class="act-gear" data-settings aria-label="활동 설정"><svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8zm8.2 4.4v-2l-2.2-.7a6.4 6.4 0 0 0-.6-1.4l1.1-2-1.4-1.4-2 1.1a6.4 6.4 0 0 0-1.4-.6L13 3.8h-2l-.7 2.2a6.4 6.4 0 0 0-1.4.6l-2-1.1-1.4 1.4 1.1 2a6.4 6.4 0 0 0-.6 1.4L3.8 11v2l2.2.7c.1.5.3 1 .6 1.4l-1.1 2 1.4 1.4 2-1.1c.4.3.9.5 1.4.6l.7 2.2h2l.7-2.2c.5-.1 1-.3 1.4-.6l2 1.1 1.4-1.4-1.1-2c.3-.4.5-.9.6-1.4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>설정</button>` +
    `<button type="button" class="act-close" data-close aria-label="활동 닫기">닫기 ✕</button></div>`;
}

// 시간표 곁보기(참고 판)
function refPanel(mode) {
  const nxt = (A.step === 2 && S.level <= 2 && !A.done2 && S.level !== 4) ? nextSlot() : null;
  const bi = A.ctx.bell || {}; let curP = 0;
  if (A.day.ymd === A.ctx.today && bi.time) { const d = new Date(), m = d.getHours() * 60 + d.getMinutes(); Object.keys(bi.time).forEach(p => { const t = bi.time[p]; if (t && m >= t.from && m < t.to) curP = +p; }); }
  let h = `<aside class="refp ${mode}" aria-label="오늘 시간표"><div class="rp-h"><b>오늘 시간표</b><small>${esc(dayLong(A.day.ymd))}</small></div>`;
  if (mode === 'open' && S.level >= 3 && A.peekEnd) h += `<div class="peek"><b>잘 봐요!</b> <span class="peek-count">${Math.max(1, Math.ceil((A.peekEnd - Date.now()) / 1000))}</span><div class="peek-bar"><i style="width:${Math.max(0, (A.peekEnd - Date.now()) / (A.peekSec * 1000) * 100)}%"></i></div></div>`;
  h += `<div class="rp-list">` + A.rows.map(r => {
    if (r.lunch) return `<div class="rp-row lunchr"><span class="rp-n" style="color:#D40000">점심</span>${imgTag(A.lunch)}<span class="rp-nm">점심</span></div>`;
    const cl = ['rp-row', r.border === 'green' ? 'green' : '', nxt && nxt.period === r.period ? 'target' : '', curP === r.period && mode !== 'covered' ? 'now' : ''].filter(Boolean).join(' ');
    const col = RAINBOW[(r.period - 1) % RAINBOW.length];
    if (mode === 'covered') return `<div class="${cl} cov"><span class="rp-n" style="color:${col}">${r.period}<small>교시</small></span><span class="rp-q">?</span></div>`;
    return `<div class="${cl}"><span class="rp-n" style="color:${col}">${r.period}<small>교시</small></span>${imgTag(r)}<span class="rp-nm ${lenClass(r.display, 4, 6)}">${esc(r.display)}</span>${r.place ? `<i class="rp-pl">${esc(r.place)}</i>` : ''}${curP === r.period ? '<em class="rp-now">지금</em>' : ''}</div>`;
  }).join('') + `</div>`;
  if (mode === 'covered' && (S.level === 3 || S.hint)) h += `<button type="button" class="btn-look${A.lookPulse ? ' pulse' : ''}" data-look>👀 다시 보기</button>`;
  return h + `</aside>`;
}

function render() {
  if (!A) return;
  const { day, step } = A;
  const wd = toDate(day.ymd).getDay();
  const pm = panelMode(), cp = pm !== 'none';
  let h = `<div class="act-stage lv${S.level}${cp ? ' cp' : ''}">` + topBar();
  let body = '';
  if (A.finished) body = finishHTML();
  else if (step === 1) body = step1HTML(wd);
  else if (step === 2) body = S.level === 4 ? quizHTML() : step2HTML();
  else body = step3HTML();
  if (step === 3 || A.finished) h += `<div class="act-body">${body}</div>`;
  else h += `<div class="act-body${S.side === 'right' ? ' rev' : ''}">${cp ? refPanel(pm) : ''}<div class="work2">${body}</div></div>`;
  h += `</div>` + (A.setOpen ? `<div class="set-ov" data-setov>${settingsHTML(false)}</div>` : '');
  A.root.innerHTML = h;
  fit();
}

function nextLabel() { const n = stepsOn().find(x => x > A.step); return n ? `다음: ${n === 2 ? (S.level === 4 ? '질문 풀기' : '시간표 놓기') : '다 같이 읽어요'} →` : '마치기 ★'; }

function step1HTML(wd) {
  const ok = A.dayPick === wd;
  const nOpt = S.level === 1 || S.cards === 'easy' ? 3 : 5;
  const opts = [1, 2, 3, 4, 5].filter(d => d === wd || A.dayExtra.indexOf(d) < nOpt - 1).sort((a, b) => a - b);
  const l1 = S.level === 1;
  return `<div class="panel step1"><div class="q1">오늘은 무슨 요일?</div><div class="dbtns">` +
    opts.map(d => {
      const i = d - 1, on = A.dayPick === d;
      const st = `color:${on ? '#fff' : DAYC[i]};background:${on ? DAYC[i] : '#fff'};border-color:${DAYC[i]}`;
      return `<button type="button" data-day="${d}" class="${on && ok ? 'ok' : on ? 'no' : ''}${l1 && d === wd && !ok && (A.dayPick != null) ? ' glow' : ''}" style="${st}" aria-label="${WD[d]}요일">${WD[d]}</button>`;
    }).join('') + `</div><div class="amsg" role="status" style="color:${ok ? '#1F7A4A' : '#B35C00'}">${A.dayPick == null ? '' : ok ? `맞아요! 오늘은 ${WD[wd]}요일` : (l1 ? '이쪽이에요!' : '다시 해 볼까요?')}</div>` +
    (ok ? `<button type="button" class="btn-say" data-next>${nextLabel()}</button>` : '') +
    `<img class="mascot${ok ? ' hop' : ''}" src="${MASCOT}" alt="정이와 무니"></div>`;
}

function l1Tray() { // 1단계: 다음 2~3칸에 맞는 카드만
  const n = S.cards === 'easy' ? 2 : 3, picked = [], free = unusedIdx();
  A.slots.filter(s => !s.lunch && A.placed[s.k] == null).slice(0, n).forEach(s => {
    const i = free.find(c => A.tray[c].display === s.display && !picked.includes(c)); if (i != null) picked.push(i);
  });
  return A.order.filter(i => picked.includes(i));
}
function step2HTML() {
  const nextIdx = A.slots.findIndex(s => !s.lunch && A.placed[s.k] == null);
  const l1 = S.level === 1;
  let h = `<div class="slots" id="slots">` + A.slots.map((s, j) => {
    if (s.lunch) return `<div class="sl lunchsl"><div class="no" style="color:#D40000">점심</div><div class="bx full">${imgTag(A.lunch)}<span>점심</span></div></div>`;
    const p = A.placed[s.k];
    const it = p != null ? A.tray[p] : null;
    const isNext = j === nextIdx;
    const ghost = l1 && !it ? `<div class="ghost">${card(s)}</div>` : '';
    return `<div class="sl">${l1 && isNext && !A.done2 ? '<div class="big-arrow" aria-hidden="true">▼</div>' : ''}<div class="no">${s.period}교시</div><div class="bx${it ? ' full' + (it.border === 'green' ? ' green' : '') : isNext ? ' next' : ''}" data-slot="${s.k}">${it ? card(it) : ghost}</div></div>`;
  }).join('') + `</div>`;
  const guide = l1 ? '같은 그림 카드를 찾아 놓아요' : (panelMode() === 'none' ? '기억해서 1교시부터 놓아요' : S.level === 3 ? '기억해서 1교시부터 놓아요' : '시간표를 보고 1교시부터 놓아요');
  const showHint = S.hint && S.level !== 1 && !A.done2;
  h += `<div class="s2bar"><div class="h">${guide} <small>(눌러도 되고, 끌어다 놓아도 돼요)</small></div>` +
    (A.msg ? `<div class="s2msg" role="status">${esc(A.msg)}</div>` : '') +
    (showHint ? `<button type="button" class="btn-hint" data-hint>💡 힌트</button>` : '') +
    `<button type="button" class="btn-soft" data-undo>다시</button></div>`;
  const list = l1 ? l1Tray() : A.order;
  h += `<div class="tray${l1 ? ' l1' : ''}" id="tray">` + list.map(i => {
    const it = A.tray[i], used = Object.values(A.placed).includes(i);
    return `<button type="button" class="tcard${panelMode() !== 'none' ? ' cpc' : ''}${l1 ? ' l1c' : ''}${it.border === 'green' ? ' green' : ''}${used ? ' used' : ''}${A.hint === i || (l1 && !used && it.display === (nextSlot() || {}).display) ? ' hint' : ''}" data-card="${i}" ${used ? 'tabindex="-1" aria-hidden="true"' : ''}>${card(it)}</button>`;
  }).join('') + `</div>`;
  if (A.done2) h += `<div class="praise"><div class="stars">★★★</div>참 잘했어요!<img src="${MASCOT}" alt="정이와 무니"><button type="button" class="btn-say" data-next>${nextLabel()}</button></div>`;
  return h;
}

function quizHTML() {
  const Q = A.quiz, q = Q.qs[Q.i];
  if (!q) return '';
  let h = `<div class="quiz"><div class="qprog" aria-label="문제 ${Q.i + 1} / ${Q.qs.length}">` + Q.qs.map((_, i) => `<i class="${i < Q.i || (i === Q.i && Q.solved) ? 'done' : i === Q.i ? 'cur' : ''}"></i>`).join('') + `</div>` +
    `<div class="qtext"><span>${esc(q.text)}</span><button type="button" class="btn-ear" data-qsay aria-label="질문 다시 듣기">🔊</button></div><div class="qch n${q.choices.length}">`;
  h += q.choices.map((c, i) => {
    const wrong = Q.wrong.includes(i), isAns = q.kind === 'subj' ? c.display === q.ans.display : c === q.ans;
    const cl = ['qc', wrong ? 'wrong' : '', Q.solved && isAns ? 'right' : '', (Q.verbal && isAns) ? 'right' : ''].filter(Boolean).join(' ');
    if (q.kind === 'num') return `<button type="button" class="${cl} num" data-qc="${i}" ${wrong ? 'aria-disabled="true"' : ''}><b>${c}</b><span>교시</span></button>`;
    return `<button type="button" class="${cl}${c.border === 'green' ? ' green' : ''}" data-qc="${i}" ${wrong ? 'aria-disabled="true"' : ''}>${card(c)}</button>`;
  }).join('') + `</div><div class="qbar">` +
    (Q.solved ? '' : `<button type="button" class="btn-me" data-qverbal>🗣 말로 대답해요</button>`) +
    (Q.verbal && !Q.solved ? `<div class="vbox">선생님이 눌러 주세요 <button type="button" class="vy" data-qyes>맞았어요 ○</button><button type="button" class="vn" data-qno>다시 해요</button></div>` : '') +
    (Q.solved && !S.auto ? `<button type="button" class="btn-say" data-qnext>${Q.i >= Q.qs.length - 1 ? '끝났어요 →' : '다음 문제 →'}</button>` : '') +
    (Q.solved && S.auto ? `<span class="qok">맞아요! ★</span>` : '') + `</div>`;
  if (A.done2) h += `<div class="praise"><div class="stars">★★★</div>참 잘했어요!<img src="${MASCOT}" alt="정이와 무니"><button type="button" class="btn-say" data-next>${nextLabel()}</button></div>`;
  return h + `</div>`;
}

function step3HTML() {
  const reveal = S.level >= 3; // 3~4단계: 말하고 나서 눈으로 확인
  let h = `<div class="panel step3" style="justify-content:flex-start;padding:40px"><div style="font-size:64px">${reveal ? '말해 보고 확인해요' : '다 같이 읽어요'}</div><div class="readrow">` +
    A.rows.map((r, j) => {
      const on = A.read === j, shown = !reveal || r.lunch || j <= A.read;
      if (r.lunch) return `<div class="rd red${on ? ' on' : ''}"><span class="no">점심</span>${imgTag(A.lunch)}<span>점심</span></div>`;
      if (!shown) return `<div class="rd cov"><span class="no">${r.period}교시</span><span class="rq">?</span></div>`;
      return `<div class="rd${r.border === 'green' ? ' green' : ''}${on ? ' on' : ''}"><span class="no">${r.period}교시</span>${card(r)}</div>`;
    }).join('') + `</div><div class="rbtns">` +
    `<button type="button" class="btn-say" data-read="say"><svg width="48" height="48" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="#fff"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>${A.read < 0 ? '소리로 들어요' : A.read >= A.rows.length - 1 ? '처음부터' : '다음 시간'}</button>` +
    `<button type="button" class="btn-me" data-read="me"><svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="3" width="8" height="12" rx="4" fill="#404040"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="#404040" stroke-width="2" stroke-linecap="round"/></svg>${reveal ? '내가 말하고 보기' : '내가 말해요'}</button></div>` +
    (A.done3 ? `<div class="praise"><div class="stars">★★★</div>다 읽었어요! 최고예요<img src="${MASCOT}" alt="정이와 무니"><button type="button" class="btn-say" data-next>${nextLabel()}</button></div>` : `<img class="mascot" src="${MASCOT}" alt="정이와 무니">`) + `</div>`;
  return h;
}

function finishHTML() {
  const l = lv();
  return `<div class="panel finish"><div class="stars">★★★</div><div class="fin-t">참 잘했어요!</div><div class="fin-s">오늘의 시간표 활동을 마쳤어요</div><div class="fin-l"><b>${l.n}단계</b> ${esc(l.name)}</div>` +
    `<div class="fin-b"><button type="button" class="btn-me" data-again>한 번 더 하기</button>` +
    (S.level < 4 ? `<button type="button" class="btn-say" data-up>${S.level + 1}단계 도전! ${esc(LEVELS[S.level].name)}</button>` : '') +
    `<button type="button" class="btn-soft" data-close>활동 마치기</button></div><img class="mascot hop" src="${MASCOT}" alt="정이와 무니"></div>`;
}

// ---------- 설정 창 ----------
function seg(name, cur, opts) {
  return `<div class="seg" role="group">` + opts.map(([v, t]) => `<button type="button" data-s="${name}:${v}" aria-pressed="${String(cur) === String(v)}">${t}</button>`).join('') + `</div>`;
}
function settingsHTML(standalone) {
  const on = (b) => b ? 'on' : 'off';
  return `<div class="set" role="dialog" aria-modal="true" aria-label="활동 설정"><div class="set-h"><b>⚙ 활동 설정</b><small>${standalone ? '시작하기 전에 정해요' : '바꾸면 바로 적용돼요'} · 이 기기에 저장돼요</small><button type="button" class="set-x" data-s="close" aria-label="설정 닫기">✕</button></div><div class="set-b">` +
    `<div class="set-r col"><div class="set-l">수준</div><div class="lvls">` + LEVELS.map(l => `<button type="button" data-s="level:${l.n}" aria-pressed="${S.level === l.n}"><b>${l.n}단계</b><span>${esc(l.name)}</span><small>${esc(l.desc)}</small></button>`).join('') + `</div></div>` +
    `<div class="set-grid"><div class="set-r"><div class="set-l">시간표 보기<small>옆에 시간표를 보여 줘요. 끄면 ‘기억해서 하기’예요</small></div>${seg('ref', on(S.ref), [['on', '켜기'], ['off', '끄기']])}</div>` +
    `<div class="set-r"><div class="set-l">시간표 자리</div>${seg('side', S.side, [['left', '왼쪽'], ['right', '오른쪽']])}</div>` +
    `<div class="set-r"><div class="set-l">처음 보여 주는 시간<small>3단계 ‘잘 봐요’·다시 보기</small></div><div class="stepper"><button type="button" data-s="look:-1" aria-label="1초 줄이기">−</button><output>${S.lookSec}초</output><button type="button" data-s="look:1" aria-label="1초 늘리기">＋</button></div></div>` +
    `<div class="set-r"><div class="set-l">카드 수<small>쉬움: 적게 · 보통: 많이(질문 4~5개 고르기)</small></div>${seg('cards', S.cards, [['easy', '쉬움'], ['normal', '보통']])}</div>` +
    `<div class="set-r"><div class="set-l">힌트</div>${seg('hint', on(S.hint), [['on', '켜기'], ['off', '끄기']])}</div>` +
    `<div class="set-r"><div class="set-l">칭찬 소리·음성<small>상황판의 소리 설정도 함께 따라요</small></div>${seg('sound', on(S.sound), [['on', '켜기'], ['off', '끄기']])}</div>` +
    `<div class="set-r"><div class="set-l">할 단계 고르기<small>끄면 그 단계는 건너뛰어요</small></div><div class="seg multi">` + [1, 2, 3].map(n => `<button type="button" data-s="skip:${n}" aria-pressed="${!S.skip[n]}">${n} ${stepLabel(n)}</button>`).join('') + `</div></div>` +
    `<div class="set-r"><div class="set-l">결과 자동 다음<small>맞히면 잠시 뒤 저절로 다음으로 가요</small></div>${seg('auto', on(S.auto), [['on', '켜기'], ['off', '끄기']])}</div></div>` +
    `</div><div class="set-f"><button type="button" class="btn-soft" data-s="reset">처음 값으로</button>` + (standalone ? `<button type="button" class="btn-say" data-s="start">활동 시작 →</button>` : '') + `<button type="button" class="btn-say ok" data-s="close">${standalone ? '닫기' : '설정 끝'}</button></div></div>`;
}
function applySetting(k, v) {
  const prevLevel = S.level;
  if (k === 'level') S.level = +v;
  else if (k === 'ref') S.ref = v === 'on';
  else if (k === 'side') S.side = v;
  else if (k === 'look') S.lookSec = Math.min(20, Math.max(2, S.lookSec + +v));
  else if (k === 'cards') S.cards = v;
  else if (k === 'hint') S.hint = v === 'on';
  else if (k === 'sound') { S.sound = v === 'on'; if (!S.sound) try { speechSynthesis.cancel(); } catch (e) {} }
  else if (k === 'auto') S.auto = v === 'on';
  else if (k === 'skip') { S.skip[v] = !S.skip[v]; if (S.skip[1] && S.skip[2] && S.skip[3]) S.skip[v] = false; }
  else if (k === 'reset') S = Object.assign({}, JSON.parse(JSON.stringify(DEF)));
  saveSettings();
  if (A) afterChange(prevLevel);
  refreshStandalone();
}
// 설정·수준이 바뀐 뒤: 지금 단계를 살려서 바로 다시 그려요
function afterChange(prevLevel) {
  const on = stepsOn();
  if (!on.includes(A.step)) A.step = on.find(n => n > A.step) || on[on.length - 1];
  if (S.level !== prevLevel) {
    A.lvlOpen = false; A.hint = null; A.miss = 0; A.msg = '';
    if (A.done2) { A.done2 = false; A.placed = {}; if (A.quiz) A.quiz = buildQuiz(); }
    if (A.step === 2) enterStep2(); else stopPeek();
  }
  if (S.level === 4 && (!A.quiz || (A.quiz.cardsKey !== S.cards && A.quiz.i === 0 && !A.quiz.solved))) A.quiz = buildQuiz();
  if (S.level !== 4 && S.level !== 3) stopPeek();
  if (A.step === 2 && S.level === 3 && !S.ref) stopPeek();
  render();
}
function refreshStandalone() { if (SO) SO.innerHTML = settingsHTML(true); }
function onSetClick(e) {
  if (A && e.target.classList && e.target.classList.contains('set-ov')) { A.setOpen = false; render(); return true; }
  const b = e.target.closest('[data-s]'); if (!b) return false;
  const [k, v] = b.dataset.s.split(':');
  if (k === 'close') { if (A) { A.setOpen = false; render(); } else closeSettings(); return true; }
  if (k === 'start') { const cb = SO && SO.onStart; closeSettings(); if (cb) cb(); return true; }
  applySetting(k, v); return true;
}
// 활동을 열기 전에 설정만 열기(페이지의 ‘활동 설정’ 단추)
export function openSettings(opts) {
  if (A) { A.setOpen = true; render(); return; }
  closeSettings();
  SO = document.createElement('div'); SO.className = 'set-ov standalone'; SO.setAttribute('data-setov', '');
  SO.innerHTML = settingsHTML(true);
  SO.onStart = opts && opts.onStart;
  SO.addEventListener('click', e => { if (e.target === SO) closeSettings(); else onSetClick(e); });
  document.body.appendChild(SO);
}
function closeSettings() { if (SO) { SO.remove(); SO = null; } }

// ---------- 동작 ----------
function goStep(n) {
  A.step = n; A.done2 = false; A.finished = false; A.lvlOpen = false; A.msg = ''; A.hint = null; A.autoTok = null;
  if (n === 3) { A.read = -1; A.done3 = false; A.finishing = false; }
  if (n === 2) enterStep2(); else stopPeek();
  if (n === 2 && S.level === 4 && (!A.quiz || A.quiz.solved && A.quiz.i >= A.quiz.qs.length - 1)) A.quiz = buildQuiz();
  render();
  if (n === 1) speak('오늘은 무슨 요일일까요?');
  if (n === 2 && S.level === 4 && A.quiz) later(() => speak(A.quiz.qs[A.quiz.i].say), 300);
}
function goNext() {
  const n = stepsOn().find(x => x > A.step);
  if (n) goStep(n); else finish();
}
function autoNext(token, ms) { if (S.auto) later(() => { if (A.autoTok === token) goNext(); }, ms); }
function finish() {
  stopPeek(); A.finished = true; A.lvlOpen = false; render(); chime(); speak('참 잘했어요! 모두 끝났어요');
  if (!A.logged) { A.logged = true; try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'timetable_activity', detail: 'level-' + S.level } })); } catch (e) {} }
}
function restart() {
  const keep = { root: A.root, day: A.day, ctx: A.ctx };
  stopPeek(); (A.timers || []).forEach(clearTimeout);
  A = fresh(keep.root, keep.day, keep.ctx); render(); speakStart();
}
function speakStart() { setTimeout(() => { if (!A) return; if (A.step === 1) speak('오늘은 무슨 요일일까요?'); else if (A.step === 2) { enterStep2(); render(); } }, 300); }

function bounce(cardIdx) { const el = A.root.querySelector(`[data-card="${cardIdx}"]`); if (el) { el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); } }
function tryPlace(cardIdx, slotKey) {
  const it = A.tray[cardIdx];
  const next = nextSlot();
  const target = slotKey != null ? A.slots.find(s => s.k === slotKey) : next;
  if (!target || target.lunch || A.placed[target.k] != null) return false;
  if (target.display !== it.display) {
    A.miss = (A.miss || 0) + 1; oops();
    bounce(cardIdx);
    if (S.level === 1) { A.msg = '같은 그림이에요. 다시 해 봐요'; }
    else { A.msg = S.level === 3 ? '다시 생각해 볼까요?' : '다시 보고 찾아요'; speak('다시 찾아볼까요?'); }
    if (A.miss >= 2 && S.hint) {
      if (S.level === 3) { A.lookPulse = true; A.msg = '다시 보기를 눌러 봐요'; }
      else { const want = (slotKey != null ? target : next); A.hint = A.order.find(i => A.tray[i].display === want.display && !Object.values(A.placed).includes(i)); }
    }
    render(); bounce(cardIdx);
    return false;
  }
  A.placed[target.k] = cardIdx; A.miss = 0; A.hint = null; A.msg = ''; A.lookPulse = false; pop(); speak(sayRow(target));
  if (A.slots.every(s => s.lunch || A.placed[s.k] != null)) {
    A.done2 = true; stopPeek(); const tok = A.autoTok = Math.random();
    later(() => { chime(); speak('참 잘했어요!'); }, 700); autoNext(tok, 3200);
  }
  render();
  return true;
}
function quizPick(i) {
  const Q = A.quiz, q = Q.qs[Q.i]; if (Q.solved || Q.wrong.includes(i)) return;
  const c = q.choices[i], ok = q.kind === 'subj' ? c.display === q.ans.display : c === q.ans;
  if (!ok) { Q.wrong.push(i); Q.miss++; oops(); speak('다시 골라 볼까요?'); render(); return; }
  Q.solved = true; chime(); speak(q.kind === 'subj' ? `맞아요! ${q.ans.lunch ? '점심시간' : q.ans.display.replace(/[()]/g, ' ')}` : `맞아요! ${q.ans}교시예요`);
  render();
  const tok = A.autoTok = Math.random();
  if (S.auto) later(() => { if (A.autoTok === tok) quizNext(); }, 2200);
}
function quizNext() {
  const Q = A.quiz;
  if (Q.i >= Q.qs.length - 1) { A.done2 = true; const tok = A.autoTok = Math.random(); render(); later(() => { chime(); speak('참 잘했어요!'); }, 300); autoNext(tok, 3200); return; }
  Q.i++; Q.wrong = []; Q.solved = false; Q.verbal = false; Q.miss = 0; A.autoTok = null; stopPeek(); render(); later(() => speak(Q.qs[Q.i].say), 250);
}

function onClick(e) {
  if (onSetClick(e)) return;
  const t = e.target.closest('button'); if (!t) { if (A.lvlOpen) { A.lvlOpen = false; render(); } return; }
  if (t.dataset.close != null) return closeActivity();
  if (t.dataset.settings != null) { A.setOpen = true; A.lvlOpen = false; render(); return; }
  if (t.dataset.lvlchip != null) { A.lvlOpen = !A.lvlOpen; render(); return; }
  if (t.dataset.lvl) { applySetting('level', t.dataset.lvl); return; }
  if (t.dataset.reftoggle != null) { applySetting('ref', S.ref ? 'off' : 'on'); return; }
  if (A.lvlOpen) { A.lvlOpen = false; }
  if (t.dataset.step) { goStep(+t.dataset.step); return; }
  if (t.dataset.next != null) { goNext(); return; }
  if (t.dataset.again != null) { restart(); return; }
  if (t.dataset.up != null) { applySetting('level', S.level + 1); restart(); return; }
  if (t.dataset.look != null) { A.lookPulse = false; A.msg = ''; startPeek(S.lookSec); render(); return; }
  if (t.dataset.hint != null) {
    const want = nextSlot(); if (!want) return;
    if (S.level === 3) { startPeek(S.lookSec); render(); return; }
    A.hint = A.order.find(i => A.tray[i].display === want.display && !Object.values(A.placed).includes(i)); A.msg = `${want.period}교시 카드예요`; render(); return;
  }
  if (t.dataset.day) {
    A.dayPick = +t.dataset.day; const wd = toDate(A.day.ymd).getDay();
    if (A.dayPick === wd) { chime(); speak(`맞아요! 오늘은 ${WD[wd]}요일이에요`); const tok = A.autoTok = Math.random(); autoNext(tok, 3000); }
    else { oops(); speak(S.level === 1 ? `${WD[wd]}요일이에요. 눌러 봐요` : `${WD[A.dayPick]}요일? 다시 해 볼까요?`); }
    render(); return;
  }
  if (t.dataset.undo != null) {
    const ks = A.slots.filter(s => !s.lunch && A.placed[s.k] != null).map(s => s.k);
    if (ks.length) delete A.placed[ks[ks.length - 1]];
    A.done2 = false; A.msg = ''; render(); return;
  }
  if (t.dataset.card != null && !A.suppressClick) { tryPlace(+t.dataset.card, null); return; }
  if (t.dataset.qc != null) { quizPick(+t.dataset.qc); return; }
  if (t.dataset.qsay != null) { speak(A.quiz.qs[A.quiz.i].say); return; }
  if (t.dataset.qverbal != null) { A.quiz.verbal = true; speak(A.quiz.qs[A.quiz.i].say); render(); return; }
  if (t.dataset.qyes != null) { const Q = A.quiz; Q.solved = true; Q.verbal = false; chime(); speak('맞아요! 잘했어요'); render(); const tok = A.autoTok = Math.random(); if (S.auto) later(() => { if (A.autoTok === tok) quizNext(); }, 1800); return; }
  if (t.dataset.qno != null) { A.quiz.verbal = false; render(); return; }
  if (t.dataset.qnext != null) { quizNext(); return; }
  if (t.dataset.read) {
    if (A.done3) return;
    A.read = A.read >= A.rows.length - 1 ? 0 : A.read + 1;
    if (t.dataset.read === 'say') speak(sayRow(A.rows[A.read])); else pop();
    if (A.read === A.rows.length - 1) {
      A.finishing = true;
      later(() => { if (A.finishing) { A.done3 = true; A.finishing = false; chime(); speak('다 읽었어요! 최고예요'); render(); const tok = A.autoTok = Math.random(); autoNext(tok, 2800); } }, 2200);
    }
    render();
  }
}

// 끌어다 놓기(전자칠판 손가락·마우스)
function onDown(e) {
  const c = e.target.closest('.tcard'); if (!c || c.classList.contains('used')) return;
  const idx = +c.dataset.card, r = c.getBoundingClientRect();
  const d = { idx, sx: e.clientX, sy: e.clientY, el: null, ox: e.clientX - r.left, oy: e.clientY - r.top, w: r.width, h: r.height, src: c, moved: false };
  A.drag = d;
  try { c.setPointerCapture(e.pointerId); } catch (er) {}
}
function onMove(e) {
  const d = A && A.drag; if (!d) return;
  if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 12) return;
  if (!d.moved) {
    d.moved = true;
    const k = Math.min(innerWidth / 1920, innerHeight / 1080);
    d.el = d.src.cloneNode(true); d.el.classList.add('drag');
    Object.assign(d.el.style, { width: (d.w / k) + 'px', height: (d.h / k) + 'px', left: 0, top: 0, transformOrigin: '0 0' });
    d.k = k; A.root.appendChild(d.el); d.src.style.opacity = '.25';
  }
  d.el.style.transform = `translate(${e.clientX - d.ox}px,${e.clientY - d.oy}px) scale(${d.k * 1.06})`;
  A.root.querySelectorAll('.bx.over').forEach(x => x.classList.remove('over'));
  const under = document.elementFromPoint(e.clientX, e.clientY); const bx = under && under.closest('[data-slot]');
  if (bx) bx.classList.add('over');
}
function onUp(e) {
  const d = A && A.drag; if (!d) return;
  A.drag = null;
  if (!d.moved) return; // 그냥 누른 것 → click 에서 처리
  A.suppressClick = true; setTimeout(() => { if (A) A.suppressClick = false; }, 50);
  if (d.el) d.el.remove(); d.src.style.opacity = '';
  const under = document.elementFromPoint(e.clientX, e.clientY); const bx = under && under.closest('[data-slot]');
  A.root.querySelectorAll('.bx.over').forEach(x => x.classList.remove('over'));
  if (bx) tryPlace(d.idx, +bx.dataset.slot);
}
function onKey(e) { if (e.key === 'Escape') { if (A && A.setOpen) { A.setOpen = false; render(); } else if (SO) closeSettings(); else closeActivity(); } }

function fresh(root, day, ctx) {
  const rows = rowsWithLunch(day, ctx);
  let ci = 0;
  const slots = rows.map((r, k) => r.lunch ? { lunch: true, k } : Object.assign({ k, cardIdx: ci++ }, r));
  const tray = day.items.slice(0, 7);
  // 섞기(첫 칸 카드가 맨 앞에 오지 않게)
  const order = shuf(tray.map((_, i) => i));
  if (order.length > 1 && tray[order[0]].display === tray[0].display) order.push(order.shift());
  const wd = toDate(day.ymd).getDay();
  const st = { root, day, ctx, step: stepsOn()[0], dayPick: null, dayExtra: shuf([1, 2, 3, 4, 5].filter(d => d !== wd)), slots, tray, order, placed: {}, rows, read: -1, lunch: ctx.lunch, peekEnd: 0, timers: [] };
  A = st;
  if (S.level === 4) A.quiz = buildQuiz();
  return A;
}

export function openActivity(day, ctx) {
  if (!day || !day.items.length) { alert(day && day.off ? `이 날은 쉬는 날(${day.off})이에요. 위에서 요일을 눌러 다른 날을 골라 주세요.` : '이 날은 시간표가 없어요. 위에서 요일을 눌러 다른 날을 골라 주세요.'); return; }
  closeSettings();
  const root = document.getElementById('activity');
  fresh(root, day, ctx);
  root.hidden = false; document.body.style.overflow = 'hidden';
  root.addEventListener('click', onClick);
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onUp);
  addEventListener('resize', fit); addEventListener('keydown', onKey);
  render();
  try { root.requestFullscreen && document.fullscreenEnabled && !window.__TT_NO_FS && root.requestFullscreen().catch(() => {}); } catch (e) {}
  if (A.step === 2) enterStep2(), render();
  setTimeout(() => { if (A && A.step === 1) speak('오늘은 무슨 요일일까요?'); }, 300);
}
export function closeActivity() {
  if (!A) return;
  const root = A.root;
  stopPeek(); (A.timers || []).forEach(clearTimeout);
  root.removeEventListener('click', onClick); root.removeEventListener('pointerdown', onDown); root.removeEventListener('pointermove', onMove); root.removeEventListener('pointerup', onUp); root.removeEventListener('pointercancel', onUp);
  removeEventListener('resize', fit); removeEventListener('keydown', onKey);
  try { speechSynthesis.cancel(); } catch (e) {}
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
  root.hidden = true; root.innerHTML = ''; document.body.style.overflow = ''; A = null;
}
export function _state() { return A; }
window.__ttAct = _state; // 시험용
