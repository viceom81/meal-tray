// activity.js — 오늘의 시간표 활동(전자칠판): ① 오늘은 무슨 요일? ② 카드를 순서대로 ③ 소리로 확인 + 칭찬 소리
import { WD, esc, toDate, lenClass, imgTag } from './util.js';
import { rowsWithLunch } from './sheets.js';

const DAYC = ['#FF4D4D', '#FF8A00', '#2FA84F', '#2E8BE6', '#7B4FD6'];
const MASCOT = 'img/jeongmuni.png';
let A = null; // 활동 상태

// ---------- 소리 ----------
function speak(text) {
  try {
    const ss = window.speechSynthesis; if (!ss) return;
    ss.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 0.9; u.pitch = 1.1;
    const v = (ss.getVoices() || []).find(x => /^ko/i.test(x.lang)); if (v) u.voice = v;
    ss.speak(u);
  } catch (e) {}
}
let ac = null;
function tone(seq) {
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

// ---------- 화면 ----------
function fit() {
  const st = A && A.root.querySelector('.act-stage'); if (!st) return;
  const k = Math.min(innerWidth / 1920, innerHeight / 1080);
  st.style.transform = `translate(-50%,-50%) scale(${k})`;
}
function card(it) { return `${imgTag(it)}<span class="${lenClass(it.display, 4, 6) ? 'long' : ''}">${esc(it.display)}</span>`; }

function render() {
  const { day, step } = A;
  const wd = toDate(day.ymd).getDay();
  let h = `<div class="act-stage"><div class="act-top"><div class="act-tag">아침 활동</div><div class="act-title">오늘의 시간표</div><nav class="steps" aria-label="활동 단계">` +
    ['1 요일', '2 순서', '3 확인'].map((l, i) => `<button type="button" data-step="${i + 1}" aria-current="${step === i + 1}">${l}</button>`).join('') +
    `</nav><button type="button" class="act-close" data-close aria-label="활동 닫기">닫기 ✕</button></div>`;
  if (step === 1) {
    const ok = A.dayPick === wd;
    h += `<div class="panel"><div class="q1">오늘은 무슨 요일?</div><div class="dbtns">` +
      [1, 2, 3, 4, 5].map((d, i) => {
        const on = A.dayPick === d;
        const st = `color:${on ? '#fff' : DAYC[i]};background:${on ? DAYC[i] : '#fff'};border-color:${DAYC[i]}`;
        return `<button type="button" data-day="${d}" class="${on && ok ? 'ok' : on ? 'no' : ''}" style="${st}" aria-label="${WD[d]}요일">${WD[d]}</button>`;
      }).join('') + `</div><div class="amsg" role="status" style="color:${ok ? '#1F7A4A' : '#B35C00'}">${A.dayPick == null ? '' : ok ? `맞아요! 오늘은 ${WD[wd]}요일` : '다시 해 볼까요?'}</div>` +
      (ok ? `<button type="button" class="btn-say" data-step="2">다음: 시간표 놓기 →</button>` : '') +
      `<img class="mascot${ok ? ' hop' : ''}" src="${MASCOT}" alt="정이와 무니"></div>`;
  } else if (step === 2) {
    const nextIdx = A.slots.findIndex(s => !s.lunch && A.placed[s.k] == null);
    h += `<div class="slots" id="slots">` + A.slots.map((s, j) => {
      if (s.lunch) return `<div class="sl lunchsl"><div class="no" style="color:#D40000">점심</div><div class="bx full">${imgTag(A.lunch)}<span>점심</span></div></div>`;
      const p = A.placed[s.k];
      const it = p != null ? A.tray[p] : null;
      return `<div class="sl"><div class="no">${s.period}교시</div><div class="bx${it ? ' full' + (it.border === 'green' ? ' green' : '') : j === nextIdx ? ' next' : ''}" data-slot="${s.k}">${it ? card(it) : ''}</div></div>`;
    }).join('') + `</div>` +
      `<div class="s2bar"><div class="h">카드를 1교시부터 순서대로 놓아요 <small>(눌러도 되고, 끌어다 놓아도 돼요)</small></div><button type="button" class="btn-soft" data-undo>다시</button></div>` +
      `<div class="tray" id="tray">` + A.order.map(i => {
        const it = A.tray[i], used = Object.values(A.placed).includes(i);
        return `<button type="button" class="tcard${it.border === 'green' ? ' green' : ''}${used ? ' used' : ''}${A.hint === i ? ' hint' : ''}" data-card="${i}" ${used ? 'tabindex="-1" aria-hidden="true"' : ''}>${card(it)}</button>`;
      }).join('') + `</div>`;
    if (A.done2) h += `<div class="praise" style="position:fixed"><div class="stars">★★★</div>참 잘했어요!<img src="${MASCOT}" alt="정이와 무니"><button type="button" class="btn-say" data-step="3">다 같이 읽어요 →</button></div>`;
  } else {
    h += `<div class="panel" style="justify-content:flex-start;padding:40px"><div style="font-size:64px">다 같이 읽어요</div><div class="readrow">` +
      A.rows.map((r, j) => {
        const on = A.read === j;
        if (r.lunch) return `<div class="rd red${on ? ' on' : ''}"><span class="no">점심</span>${imgTag(A.lunch)}<span>점심</span></div>`;
        return `<div class="rd${r.border === 'green' ? ' green' : ''}${on ? ' on' : ''}"><span class="no">${r.period}교시</span>${card(r)}</div>`;
      }).join('') + `</div><div class="rbtns">` +
      `<button type="button" class="btn-say" data-read="say"><svg width="48" height="48" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="#fff"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>${A.read < 0 ? '소리로 들어요' : A.read >= A.rows.length - 1 ? '처음부터' : '다음 시간'}</button>` +
      `<button type="button" class="btn-me" data-read="me"><svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="3" width="8" height="12" rx="4" fill="#404040"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="#404040" stroke-width="2" stroke-linecap="round"/></svg>내가 말해요</button></div>` +
      (A.done3 ? `<div class="praise"><div class="stars">★★★</div>다 읽었어요! 최고예요<img src="${MASCOT}" alt="정이와 무니"><button type="button" class="btn-soft" data-close>활동 마치기</button></div>` : `<img class="mascot" src="${MASCOT}" alt="정이와 무니">`) +
      `</div>`;
  }
  h += `</div>`;
  A.root.innerHTML = h;
  fit();
}
const sayRow = r => r.lunch ? '점심시간' : `${r.period}교시, ${r.display.replace(/[()]/g, ' ')}`;

// ---------- 동작 ----------
function tryPlace(cardIdx, slotKey) {
  const it = A.tray[cardIdx];
  const next = A.slots.find(s => !s.lunch && A.placed[s.k] == null);
  const target = slotKey != null ? A.slots.find(s => s.k === slotKey) : next;
  if (!target || target.lunch || A.placed[target.k] != null) return false;
  if (target.display !== it.display) {
    A.miss = (A.miss || 0) + 1; oops(); speak('다시 찾아볼까요?');
    const el = A.root.querySelector(`[data-card="${cardIdx}"]`); if (el) { el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); }
    if (A.miss >= 2) { const want = (slotKey != null ? target : next); A.hint = A.order.find(i => A.tray[i].display === want.display && !Object.values(A.placed).includes(i)); render(); }
    return false;
  }
  A.placed[target.k] = cardIdx; A.miss = 0; A.hint = null; pop(); speak(sayRow(target));
  if (A.slots.every(s => s.lunch || A.placed[s.k] != null)) { A.done2 = true; setTimeout(() => { chime(); speak('참 잘했어요!'); }, 700); }
  render();
  return true;
}

function onClick(e) {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.close != null) return closeActivity();
  if (t.dataset.step) { A.step = +t.dataset.step; A.done2 = false; if (A.step === 3) { A.read = -1; A.done3 = false; } render(); return; }
  if (t.dataset.day) {
    A.dayPick = +t.dataset.day; const wd = toDate(A.day.ymd).getDay();
    if (A.dayPick === wd) { chime(); speak(`맞아요! 오늘은 ${WD[wd]}요일이에요`); } else { oops(); speak(`${WD[A.dayPick]}요일? 다시 해 볼까요?`); }
    render(); return;
  }
  if (t.dataset.undo != null) {
    const ks = A.slots.filter(s => !s.lunch && A.placed[s.k] != null).map(s => s.k);
    if (ks.length) delete A.placed[ks[ks.length - 1]];
    A.done2 = false; render(); return;
  }
  if (t.dataset.card != null && !A.suppressClick) { tryPlace(+t.dataset.card, null); return; }
  if (t.dataset.read) {
    if (A.done3) return;
    A.read = A.read >= A.rows.length - 1 ? 0 : A.read + 1;
    if (t.dataset.read === 'say') speak(sayRow(A.rows[A.read])); else pop();
    if (A.read === A.rows.length - 1) { A.finishing = true; setTimeout(() => { if (A && A.finishing) { A.done3 = true; A.finishing = false; chime(); speak('다 읽었어요! 최고예요'); render(); } }, 2200); }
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
    Object.assign(d.el.style, { width: 250 + 'px', height: 230 + 'px', left: 0, top: 0, transformOrigin: '0 0' });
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
function onKey(e) { if (e.key === 'Escape') closeActivity(); }

export function openActivity(day, ctx) {
  if (!day || !day.items.length) { alert(day && day.off ? `이 날은 쉬는 날(${day.off})이에요. 위에서 요일을 눌러 다른 날을 골라 주세요.` : '이 날은 시간표가 없어요. 위에서 요일을 눌러 다른 날을 골라 주세요.'); return; }
  const root = document.getElementById('activity');
  const rows = rowsWithLunch(day, ctx);
  const slots = rows.map((r, k) => r.lunch ? { lunch: true, k } : Object.assign({ k }, r));
  const tray = day.items.slice(0, 7);
  // 섞기(첫 칸 카드가 맨 앞에 오지 않게)
  const order = tray.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  if (order.length > 1 && tray[order[0]].display === tray[0].display) order.push(order.shift());
  A = { root, day, ctx, step: 1, dayPick: null, slots, tray, order, placed: {}, rows, read: -1, lunch: ctx.lunch };
  root.hidden = false; document.body.style.overflow = 'hidden';
  root.addEventListener('click', onClick);
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onUp);
  addEventListener('resize', fit); addEventListener('keydown', onKey);
  render();
  try { root.requestFullscreen && document.fullscreenEnabled && !window.__TT_NO_FS && root.requestFullscreen().catch(() => {}); } catch (e) {}
  setTimeout(() => speak('오늘은 무슨 요일일까요?'), 300);
}
export function closeActivity() {
  if (!A) return;
  const root = A.root;
  root.removeEventListener('click', onClick); root.removeEventListener('pointerdown', onDown); root.removeEventListener('pointermove', onMove); root.removeEventListener('pointerup', onUp); root.removeEventListener('pointercancel', onUp);
  removeEventListener('resize', fit); removeEventListener('keydown', onKey);
  try { speechSynthesis.cancel(); } catch (e) {}
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
  root.hidden = true; root.innerHTML = ''; document.body.style.overflow = ''; A = null;
}
export function _state() { return A; }
window.__ttAct = _state; // 시험용
