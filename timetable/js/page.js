// page.js — 우리 반 주간 시간표 (서울정문학교)
import * as core from './core.js';
import * as holidays from './holidays.js';
import { WD, RAINBOW, ymd, toDate, addDays, mondayOf, md, esc, dayLong, weekName, lenClass, wireIconFallback, imgTag } from './util.js';

const $ = s => document.querySelector(s);
const S = { edit: false, ed: null, cls: null, mon: null, center: null, weeks: {}, loading: {}, pick: null, err: {} };
const now = () => new Date();
const todayYmd = () => ymd(now());

function msg(t) { $('#msg').textContent = t || ''; }

// ---------- 시정표(코어) ----------
function bellInfo(course) {
  const rows = (core.bellTable(course) || []).map(r => ({ from: r.startMin, to: r.endMin, fromS: r.start, toS: r.end, label: r.label, kind: r.kind, period: r.period }));
  const cls = rows.filter(r => r.kind === 'class' && r.period);
  const lunch = rows.find(r => r.kind === 'lunch') || null;
  const lunchAfter = lunch ? cls.filter(r => r.from < lunch.from).length : 99;
  const time = {}; cls.forEach(r => { time[r.period] = r; });
  return { rows, lunch, lunchAfter, time };
}

// ---------- 한 주 자료(코어 getWeekView → 페이지 모양) ----------
function itemOf(r) {
  const ic = r.icon || {};
  return { period: r.period, name: r.subject, display: r.subject, icon: ic.src || '', alt: ic.alt || '', fallback: ic.fallback || '', fb: r.subject, border: ic.border || 'blue', place: r.place || '', start: r.start, end: r.end, startMin: r.startMin, endMin: r.endMin,
    edited: !!r.edited, source: r.source || '', neisSubject: r.neisSubject || '', note: r.note || '', ownPlace: r.placeFrom === 'weekly' || r.placeFrom === 'date' };
}
function normalize(v, mon) {
  const days = (v.days || []).map(d => {
    const items = (d.rows || []).filter(r => r.kind === 'class' && r.subject && !r.removed).map(itemOf);
    const removed = (d.rows || []).filter(r => r.kind === 'class' && r.removed).map(r => ({ period: r.period, neisSubject: r.neisSubject || '', source: r.source, note: r.note || '' }));
    const lr = (d.rows || []).find(r => r.kind === 'lunch');
    return { ymd: d.ymd, off: d.off || '', items, removed, rows: (d.rows || []).filter(r => !r.removed), lunchPlace: lr ? lr.place : '' };
  });
  return { mon, days, source: v.source, any: days.some(d => d.items.length) };
}
async function loadWeek(mon, force) {
  if (!S.cls || (!force && S.weeks[mon])) return;
  if (S.loading[mon]) { if (force) S.again = Object.assign(S.again || {}, { [mon]: true }); return; }
  S.loading[mon] = true; delete S.err[mon];
  if (mon === S.mon) render();
  try {
    // 이 주의 학사일정(쉬는 날)을 먼저 — 늦으면 시간표부터 그리고 받은 뒤 다시 그려요
    const hp = holidays.ensureWeek(mon, S.cls).catch(() => false);
    let late = false;
    await Promise.race([hp, new Promise(r => setTimeout(() => { late = true; r(); }, 4000))]);
    if (late) hp.then(ok => { if (ok) { delete S.weeks[mon]; loadWeek(mon, true); } });
    const v = await core.weekView(S.cls, mon, holidays.isOffDay);
    if (v.source === 'error') throw new Error(v.error || '나이스 연결 오류');
    S.weeks[mon] = normalize(v, mon);
    if (v.source === 'stale' && mon === S.mon) msg('나이스에 연결하지 못해 전에 받아 둔 시간표를 보여 줘요.');
  } catch (e) {
    S.err[mon] = (e && e.message) || '오류';
  }
  S.loading[mon] = false;
  if (S.again && S.again[mon]) { delete S.again[mon]; return loadWeek(mon, true); }
  if (mon === S.mon) render();
}
export function currentWeek() { return S.weeks[S.mon]; }
export function pickedDay() {
  const w = currentWeek(); if (!w) return null;
  return w.days.find(d => d.ymd === S.pick && d.items.length) || w.days.find(d => d.ymd === todayYmd() && d.items.length) || w.days.find(d => d.items.length) || w.days[0];
}
export function state() { return S; }

// ---------- 그리기 ----------
function renderClass() {
  const c = S.cls;
  $('#classLabel').textContent = c ? clsText(c) : '우리 반 정하기';
  $('#classChip').classList.toggle('need', !c);
  $('#sub').textContent = '서울정문학교 · ' + (c && c.course === '전공과' ? '선생님이 입력한 전공과 시간표예요' : '나이스 시간표와 과목 그림으로 이번 주 시간표를 보여 줘요');
}
function renderWeeks() {
  const thisMon = mondayOf(now());
  const list = [-7, 0, 7, 14].map(n => addDays(S.center, n));
  $('#weeks').innerHTML =
    `<button type="button" class="wk nav" data-shift="-7" aria-label="앞 주 더 보기">◀</button>` +
    list.map(m => {
      const on = m === S.mon, label = m === thisMon ? `이번 주 · ${md(m)} ~ ${md(addDays(m, 4))}` : weekName(m);
      return `<button type="button" class="wk${on ? ' on' : ''}" data-m="${m}" aria-pressed="${on}" title="${md(m)} ~ ${md(addDays(m, 4))}">${esc(label)}</button>`;
    }).join('') +
    `<button type="button" class="wk nav" data-shift="7" aria-label="뒤 주 더 보기">▶</button>`;
}
function renderBoard() {
  const b = $('#board');
  const acts = ['#btnSheet', '#btnPpt', '#btnCards', '#btnActivity'];
  const w = S.weeks[S.mon];
  acts.forEach(s => { $(s).disabled = !(w && w.any); });
  if (!S.cls) {
    b.innerHTML = `<div class="empty"><img src="img/jeongmuni.png" alt="정이와 무니"><p class="jua">먼저 우리 반을 정해 주세요</p>상황판과 같은 설정이에요. 한 번 정하면 이 브라우저가 기억해요.<br><button type="button" class="act act-ppt" data-setup>우리 반 정하기</button></div>`;
    return;
  }
  if (S.err[S.mon]) { b.innerHTML = `<div class="empty"><p class="jua">시간표를 받아 오지 못했어요</p>잠시 뒤 다시 눌러 주세요. (${esc(S.err[S.mon])})<br><button type="button" class="act" data-retry>다시 받기</button></div>`; return; }
  if (!w) { b.innerHTML = `<div class="empty"><p class="jua">시간표를 불러오는 중이에요…</p></div>`; return; }
  const offWeek = !w.any && w.days.some(d => d.off && d.off !== '주말');
  if (!w.any && !S.edit && !offWeek) {
    if (S.cls.course === '전공과') {
      b.innerHTML = `<div class="empty"><img src="img/jeongmuni.png" alt="정이와 무니"><p class="jua">전공과 시간표는 나이스에 없어요</p>‘우리 반’ 설정에서 요일별 시간표를 한 번 입력해 주세요. 입력하면 여기와 상황판에 같이 나와요.<br><button type="button" class="act act-ppt" data-setup="manual">시간표 입력하러 가기</button></div>`;
    } else {
      b.innerHTML = `<div class="empty"><p class="jua">${esc(weekName(S.mon))} 시간표가 아직 나이스에 없어요</p>방학이거나 아직 올라오지 않았을 수 있어요. 다른 주를 눌러 보세요.</div>`;
    }
    return;
  }
  const bi = bellInfo(S.cls.course);
  const t = todayYmd();
  const maxP = Math.max(...w.days.flatMap(d => d.items.map(x => x.period).concat(d.removed.map(x => x.period))), w.any ? 1 : 6);
  const nRows = S.edit ? Math.min(9, maxP + 1) : maxP;   // 고치기: 한 교시 더(7교시 넣기)
  S.maxP = maxP;
  let curPeriod = null, inLunch = false;
  const td = w.days.find(d => d.ymd === t);
  if (td && td.rows.length) { const cur = core.currentPeriod(td.rows, now()); if (cur) { if (cur.kind === 'lunch') inLunch = true; else curPeriod = cur.period; } }
  const lunchPlace = (td && td.lunchPlace) || (w.days.find(d => d.lunchPlace) || {}).lunchPlace || '급식실';
  let h = `<div class="row head"><div></div>` + w.days.map(d => {
    const isT = d.ymd === t, isP = d.ymd === (pickedDay() || {}).ymd;
    return `<button type="button" class="dh${isT ? ' today' : ''}${isP ? ' pick' : ''}" data-pick="${d.ymd}" aria-pressed="${isP}" title="이 날을 학습지·활동 날짜로">${isT ? '오늘 ' : ''}${WD[toDate(d.ymd).getDay()]}<small>${md(d.ymd)}</small>${isP ? '<span class="pk">학습지·활동 날짜</span>' : ''}</button>`;
  }).join('') + `</div>`;
  for (let p = 1; p <= nRows; p++) {
    if (p === bi.lunchAfter + 1 && bi.lunch && w.any) h += lunchBand(bi, inLunch, lunchPlace);
    const tm = bi.time[p];
    const extra = S.edit && p > maxP;
    h += `<div class="row${extra ? ' addrow' : ''}"><div class="pn"><span class="n"><b style="color:${RAINBOW[(p - 1) % RAINBOW.length]}">${p}</b>교시</span><span class="t">${tm ? esc(tm.fromS + '~' + tm.toS) : ''}</span></div>`;
    h += w.days.map(d => {
      const isT = d.ymd === t;
      const ed = S.edit ? ` data-ed="${d.ymd}|${p}" role="button" tabindex="0"` : '';
      if (extra) return `<div class="cell add"${ed}>＋ ${p}교시 넣기</div>`;
      const rm = d.removed.find(x => x.period === p);
      if (rm && !d.items.find(x => x.period === p)) return `<div class="cell none removed"${ed} title="나이스: ${esc(rm.neisSubject || '없음')} → 수정: 비움">${S.edit ? '비움' : ''}<span class="pen" aria-label="고친 칸">✎</span></div>`;
      if (!d.items.length && !S.edit) return `<div class="cell off${d.off ? ' holiday' : ''}">${p === 1 ? (d.off ? `<b>쉬는 날</b><small>${esc(d.off)}</small>` : '수업 없는 날') : ''}</div>`;
      const it = d.items.find(x => x.period === p);
      if (!it) return `<div class="cell none"${ed}>${S.edit ? (d.off && p === 1 ? esc(d.off) : '') : p > Math.max(...d.items.map(x => x.period)) ? '하교' : ''}</div>`;
      const cls = ['cell', it.border === 'green' ? 'green' : it.border === 'red' ? 'red' : '', isT ? 'today' : '', isT && curPeriod === p ? 'now' : ''].filter(Boolean).join(' ');
      const tip = it.edited ? `나이스: ${it.neisSubject || '없음'} → 수정: ${it.display}${it.note ? ' · ' + it.note : ''}` : '';
      return `<div class="${cls}${it.edited ? ' edited' : ''}"${ed}${tip ? ` title="${esc(tip)}" data-tip="${esc(tip)}"` : ''}>${imgTag(it)}<span class="nm"><b class="${lenClass(it.display)}">${esc(it.display)}</b>${it.place ? `<span class="place">${esc(it.place)}</span>` : ''}${it.note ? `<span class="note">${esc(it.note)}</span>` : ''}</span>${it.edited ? '<span class="pen" aria-label="고친 칸">✎</span>' : ''}</div>`;
    }).join('') + `</div>`;
  }
  if (bi.lunch && w.any && bi.lunchAfter >= nRows) h += lunchBand(bi, inLunch, lunchPlace);
  b.innerHTML = h;
}
function lunchBand(bi, on, place) {
  const l = bi.lunch;
  return `<div class="lunch${on ? ' now' : ''}">${imgTag(lunchItem())}점심 <span>${esc(l.fromS)} ~ ${esc(l.toS)} · ${esc(place || '급식실')}</span></div>`;
}
export function clsText(c) { return c ? core.shortLabel(c) + (c.nickname ? ` · ${c.nickname}` : '') : ''; }
function renderEdit() {
  document.body.classList.toggle('editing', !!S.edit);
  $('#btnEdit').setAttribute('aria-pressed', String(!!S.edit));
  $('#btnEdit').textContent = S.edit ? '✎ 고치기 끝내기' : '✎ 시간표 고치기';
  $('#edBar').hidden = !S.edit;
  const pn = $('#edPanel'); pn.hidden = !S.edit;
  if (S.edit && S.cls && S.ed) pn.innerHTML = S.ed.panelHTML(S.cls);
}
function render() { renderClass(); renderWeeks(); renderBoard(); renderEdit(); }

// ---------- 이벤트 ----------
function setClass(c) {
  const key = c ? [c.course, c.grade, c.classNo].join('|') : '';
  const old = S.cls ? [S.cls.course, S.cls.grade, S.cls.classNo].join('|') : '';
  S.cls = c;
  if (key !== old) { S.weeks = {}; S.loading = {}; S.err = {}; }
  else { S.weeks = {}; } // 장소·전공과 입력이 바뀌었을 수 있어 다시 만들기
  render(); loadWeek(S.mon, true);
}
function openSetup(mode) { core.openClassSetup(c => setClass(c || core.getClass()), mode); }
function lunchItem() { const ic = core.lunchIcon(); return { icon: ic.src, alt: ic.alt, fallback: ic.fallback, fb: '점심', display: '점심', border: 'red' }; }

function wire() {
  wireIconFallback(document.body, core.iconOnError);
  $('#classChip').addEventListener('click', () => openSetup());
  $('#weeks').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.shift) { S.center = addDays(S.center, +b.dataset.shift); renderWeeks(); return; }
    S.mon = b.dataset.m; S.pick = null; render(); loadWeek(S.mon);
  });
  $('#board').addEventListener('click', e => {
    const su = e.target.closest('[data-setup]'); if (su) return openSetup(su.dataset.setup || undefined);
    if (e.target.closest('[data-retry]')) { delete S.err[S.mon]; return loadWeek(S.mon); }
    const ec = e.target.closest('[data-ed]');
    if (ec && S.edit) { openCell(ec.dataset.ed); return; }
    const tc = e.target.closest('[data-tip]'); if (tc && !S.edit) toast(tc.dataset.tip);
    const p = e.target.closest('[data-pick]'); if (p) { S.pick = p.dataset.pick; renderBoard(); msg(`${dayLong(S.pick)}을 학습지·활동 날짜로 정했어요.`); }
  });
  $('#btnSheet').addEventListener('click', async () => { const m = await import('./sheets.js'); m.printWorksheet(pickedDay(), $('#sheetLevel').value, ctx()); });
  $('#btnCards').addEventListener('click', async () => { const m = await import('./sheets.js'); m.printCards(currentWeek(), ctx()); });
  $('#btnPpt').addEventListener('click', async () => {
    const btn = $('#btnPpt'); btn.disabled = true; msg('PPT 만드는 중… (그림이 많으면 몇 초 걸려요)');
    try { const m = await import('./ppt.js'); const name = await m.downloadWeekPPT(currentWeek(), ctx()); msg(`‘${name}’ 내려받기를 시작했어요. 다운로드 폴더를 확인하세요.`); }
    catch (e) { msg('PPT를 만들지 못했어요: ' + ((e && e.message) || '알 수 없는 오류')); }
    btn.disabled = false;
  });
  $('#btnEdit').addEventListener('click', () => toggleEdit());
  $('#edDone').addEventListener('click', () => toggleEdit(false));
  $('#board').addEventListener('keydown', e => { const c = e.target.closest('[data-ed]'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); c.click(); } });
  $('#btnActivity').addEventListener('click', async () => { const m = await import('./activity.js?v=' + (window.TT_V || '1')); m.openActivity(pickedDay(), ctx()); });
  $('#btnActSet').addEventListener('click', async () => { const m = await import('./activity.js?v=' + (window.TT_V || '1')); m.openSettings({ onStart: () => $('#btnActivity').click() }); });
  // 1분마다 '지금' 표시 새로 고침, 날짜가 바뀌면 이번 주로
  let lastDay = todayYmd();
  setInterval(() => { if (todayYmd() !== lastDay) { lastDay = todayYmd(); S.center = S.mon = defaultMon(); loadWeek(S.mon); render(); } else if (!document.querySelector('#activity:not([hidden])')) renderBoard(); }, 60000);
}
// ---------- 시간표 고치기 ----------
async function toggleEdit(on) {
  const want = on == null ? !S.edit : on;
  if (!want) { S.edit = false; render(); msg('고치기를 끝냈어요. 고친 내용은 이 기기에 저장돼 있어요.'); return; }
  if (!S.cls) { openSetup(); return; }
  const ed = S.ed || (S.ed = await import('./edit.js'));
  if (!ed.available()) { alert('시간표 고치기 기능을 준비하는 중이에요. 잠시 뒤 새로고침해 주세요.'); return; }
  if (!(await ed.askEnter())) { msg('비밀번호가 맞지 않거나 취소했어요.'); return; }
  if (!S.edPanelWired) { ed.wirePanel($('#edPanel'), () => S.cls, refreshAfterEdit); S.edPanelWired = true; }
  S.edit = true; render(); msg('고칠 칸을 눌러 주세요. ‘이번 주만’ 또는 ‘매주 이 시간’으로 저장할 수 있어요.');
}
function refreshAfterEdit() { S.weeks = {}; loadWeek(S.mon, true); renderEdit(); }
function openCell(key) {
  const [y, p] = key.split('|'); const w = currentWeek(); if (!w) return;
  const d = w.days.find(x => x.ymd === y); if (!d) return;
  const it = d.items.find(x => x.period === +p) || null;
  const rm = d.removed.find(x => x.period === +p) || null;
  S.ed.openPicker({ cls: S.cls, ymd: y, period: +p, item: it, removed: rm, maxPeriod: S.maxP || 6 }, act => {
    msg(act === 'reset' ? '나이스대로 되돌렸어요.' : act === 'remove' ? '그 칸을 비웠어요.' : '저장했어요. 학습지·PPT·활동에도 똑같이 나와요.');
    refreshAfterEdit();
  });
}
let toastT = 0;
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 3500); }

export function ctx() { const w = currentWeek(); return { cls: S.cls, clsLabel: clsText(S.cls), fileLabel: S.cls ? core.shortLabel(S.cls) : '우리반', placeIcon: core.placeIcon, bell: bellInfo(S.cls && S.cls.course), lunch: lunchItem(), today: todayYmd(), week: w }; }
function defaultMon() {
  const d = now(), m = mondayOf(d);
  return (d.getDay() === 0 || d.getDay() === 6) ? addDays(m, 7) : m;
}

(async function start() {
  S.mon = S.center = defaultMon();
  wire();
  let tm = 0;
  try { core.onClassChange(() => { clearTimeout(tm); tm = setTimeout(() => setClass(core.getClass()), 80); }); } catch (e) {}
  core.loadUI();
  S.cls = core.getClass();
  render();
  if (S.cls) { await loadWeek(S.mon); loadWeek(addDays(S.mon, 7)); }
  const q = new URLSearchParams(location.search);
  if (q.get('edit') === '1') toggleEdit(true);
  if (q.get('actset') === '1') document.querySelector('#btnActSet').click(); // 상황판 시간표 모음 › 활동 설정
  if (q.get('activity') === '1' && currentWeek() && currentWeek().any) document.querySelector('#btnActivity').click();
  const hl = { sheet: '#btnSheet', ppt: '#btnPpt', cards: '#btnCards' }[q.get('hl')]; // 상황판 시간표 모음 › 학습지·PPT·카드: 그 단추로 안내해요
  if (hl) { const b = document.querySelector(hl); if (b) { if (!document.getElementById('hlStyle')) { const st = document.createElement('style'); st.id = 'hlStyle'; st.textContent = '@keyframes hlp{0%,100%{box-shadow:0 0 0 0 rgba(242,179,61,.9)}50%{box-shadow:0 0 0 14px rgba(242,179,61,0)}}.hl-pulse{animation:hlp 1.1s ease-in-out 5;outline:4px solid #F2B33D;outline-offset:3px}'; document.head.appendChild(st); } b.scrollIntoView({ block: 'center' }); b.classList.add('hl-pulse'); try { b.focus({ preventScroll: true }); } catch (e) {} } }
})();
