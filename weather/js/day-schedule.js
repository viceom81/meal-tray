/*
 * day-schedule.js — 「오늘 하루 일과」 그림 일과표 창 (ES module, 하단 바 '하루 일과' 버튼을 누를 때만 불러와요)
 *   window.JMDay.open()   창 열기       window.JMDay.print({level:'easy'|'normal', mode:'pdf'|'print'})  A4 일과표
 * 자료: 시정표(config.js bell.tables, 이 기기의 과정) + 오늘 우리 반 시간표 과목(시간표 팝업과 같은 TT.getDay).
 *   반을 안 골랐으면 교시 이름만 보여 줘요. 쉬는 날이면 시정표만 흐리게.
 * 모양: 가로(한 줄 큰 카드) / 세로(목록) — 교사용 작은 스위치, 시간 표시 켜기·끄기(기기에 저장).
 *   지금 칸은 반짝이고 '지금' 표시가 움직이며, 지난 칸은 ✓, 앞으로 올 칸은 그대로.
 *   카드를 누르면 읽어 줘요(상황판 목소리 설정을 따라요). 정이·무니 말풍선: "지금은 2교시예요. 다음은 점심이에요."
 * 쓰는 상황판 기능: window.JMBoard (openModal·closeModal·modalName·speak·sayOn·chime·offDay).
 */
import * as TT from './timetable-core.js';
import { tabsHTML, bindTabs, cssReady } from './tt-tabs.js';   // 시간표 보기 · 시간표 활동 · 하루 일과 고정 큰 탭

const B = () => window.JMBoard || {};
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HERE = new URL(import.meta.url);
const VQ = HERE.searchParams.get('v') ? '?v=' + HERE.searchParams.get('v') : '';
const asset = (p) => new URL('../' + p, HERE).href.split('?')[0] + VQ;
const LS = 'jm-weather.day.';
const lsGet = (k, d) => { try { const v = localStorage.getItem(LS + k); return v == null ? d : v; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(LS + k, v); } catch (e) {} };
const RAINBOW = { 1: '#FF3B3B', 2: '#FF8A00', 3: '#D9A400', 4: '#2FA84F', 5: '#2E8BE6', 6: '#7B4FD6', 7: '#C2185B', 8: '#5A5A5A' };
const RB_INK = { 1: '#1A1A1A', 2: '#1A1A1A', 3: '#1A1A1A', 4: '#1A1A1A', 5: '#1A1A1A' };   // 교시 색 딱지 위 글자: 밝은 색(1~5교시)은 짙은 글자, 나머지는 흰 글자 — 대비 4.5:1 이상
const X_SVG = '<svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="#404040" stroke-width="3.4" stroke-linecap="round"/></svg>';
const CHECK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.8l4.4 4.4L18.5 7.4" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SHARED_TO_COURSE = { '전체': '초등', '초저': '초등', '초등': '초등', '전공': '전공과', '중학': '중학', '고등': '고등' };

// ───────── 낱말 도우미 ─────────
const hasBat = (w) => { const c = String(w || '').slice(-1).charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0; };
const iy = (w) => w + (hasBat(w) ? '이에요' : '예요');
function ampm(min) { const h = Math.floor(min / 60), m = min % 60; return (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + ':' + ('0' + m).slice(-2); }
function ampmSpoken(min) { const h = Math.floor(min / 60), m = min % 60; return (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + '시' + (m ? ' ' + m + '분' : ''); }
const rangeText = (b) => ampm(b.startMin) + ' ~ ' + ampm(b.endMin).replace(/^오[전후] /, '');

// ───────── 하루 만들기 ─────────
function courseId(cls) { return cls ? cls.course : (SHARED_TO_COURSE[TT.sharedCourse()] || '초등'); }
function ic(name) { try { return TT.subjectIcon(name); } catch (e) { return null; } }
const KIND_NAME = { arrive: '등교·조회', lunch: '점심', leave: '하교' };
async function loadDay(at) {
  const cls = TT.getClass(), course = courseId(cls), bell = TT.bellTable(course, at);
  const off = B().offDay ? B().offDay(at) : (at.getDay() % 6 === 0 ? '주말' : '');
  let day = null;
  if (cls) { try { day = await TT.getDay(cls, at, { isOffDay: (d) => (B().offDay ? B().offDay(d) : (d.getDay() % 6 === 0 ? '주말' : '')) }); } catch (e) { day = null; } }
  const known = !!(day && !day.off && !day.empty && day.rows && day.rows.some((r) => r.kind === 'class'));
  const blocks = [];
  const mk = (r, extra) => Object.assign({ kind: r.kind, period: r.period || null, label: r.label, startMin: r.startMin, endMin: r.endMin }, extra);
  if (known) {
    const byP = {}; day.rows.forEach((r) => { if (r.kind === 'class') byP[r.period] = r; });
    const lunchRow = day.rows.find((r) => r.kind === 'lunch');
    const classRows = day.rows.filter((r) => r.kind === 'class');
    bell.forEach((r) => {
      if (r.kind === 'arrive') blocks.push(mk(r, { name: KIND_NAME.arrive, icon: ic('등교·조회') }));
    });
    const seq = day.rows.filter((r) => r.kind === 'class' || r.kind === 'lunch');
    seq.forEach((r) => {
      if (r.kind === 'lunch') blocks.push(mk(r, { name: KIND_NAME.lunch, icon: ic('점심시간') }));
      else blocks.push(mk(r, { name: r.subject || r.label, subject: r.subject || '', icon: r.icon || ic('공부') }));
    });
    const lv = bell.find((r) => r.kind === 'leave');
    if (lv && classRows.length) blocks.push(mk(lv, { name: KIND_NAME.leave, icon: ic('하교') }));
    void byP; void lunchRow;
  } else {
    bell.forEach((r) => {
      if (r.kind === 'class') blocks.push(mk(r, { name: r.label, subject: '', icon: ic('공부') }));
      else blocks.push(mk(r, { name: KIND_NAME[r.kind] || r.label, icon: ic(r.kind === 'arrive' ? '등교·조회' : r.kind === 'lunch' ? '점심시간' : '하교') }));
    });
  }
  return { cls, course, blocks, off: day && day.off ? day.off : off, known, day, stale: !!(day && day.stale) };
}

/** 지금 상태: { phase:'off'|'before'|'now'|'break'|'after', idx(지금 칸), gap(쉬는 시간이면 앞 칸 번호) , states[] } */
function compute(D, at) {
  const m = at.getHours() * 60 + at.getMinutes(), bl = D.blocks;
  if (D.off && at) { const only = bl.map(() => 'later'); return { phase: 'off', idx: -1, states: only }; }
  const states = bl.map((b) => (m >= b.endMin ? 'past' : m >= b.startMin ? 'now' : 'later'));
  const idx = states.indexOf('now');
  if (idx >= 0) return { phase: 'now', idx, states };
  if (!bl.length || m < bl[0].startMin) return { phase: 'before', idx: -1, states };
  if (m >= bl[bl.length - 1].endMin) return { phase: 'after', idx: bl.length - 1, states };
  const gap = states.lastIndexOf('past');
  return { phase: 'break', idx: gap, states };
}
const nameFor = (b) => (b.kind === 'class' ? (b.subject ? b.period + '교시 ' + b.subject : b.period + '교시') : b.name);
const nowPhrase = (b) => (b.kind === 'class' ? (b.subject ? '지금은 ' + b.period + '교시, ' + b.subject + ' 시간이에요.' : '지금은 ' + iy(b.period + '교시') + '.') : b.kind === 'lunch' ? '지금은 점심시간이에요.' : b.kind === 'leave' ? '지금은 하교 시간이에요.' : '지금은 등교·조회 시간이에요.');
const nextPhrase = (b) => '다음은 ' + iy(nameFor(b)) + '.';
function say(D, S) {
  const bl = D.blocks;
  if (S.phase === 'off') return { html: '오늘은 <b>쉬는 날</b>이에요. 푹 쉬어요!', say: '오늘은 쉬는 날이에요. 푹 쉬어요!' };
  if (!bl.length) return { html: '오늘 일과가 없어요.', say: '오늘 일과가 없어요.' };
  if (S.phase === 'before') return { html: '오늘 하루를 시작해요.<br>먼저 <b>' + esc(nameFor(bl[0])) + '</b>' + (hasBat(nameFor(bl[0])) ? '이에요' : '예요') + '.', say: '오늘 하루를 시작해요. 먼저 ' + iy(nameFor(bl[0])) + '.' };
  if (S.phase === 'after') return { html: '오늘 하루가 모두 끝났어요.<br><b>수고했어요!</b> 내일 만나요.', say: '오늘 하루가 모두 끝났어요. 수고했어요! 내일 만나요.' };
  if (S.phase === 'break') { const nx = bl[S.idx + 1]; return { html: '지금은 <b>쉬는 시간</b>이에요.<br>' + (nx ? '다음은 <b>' + esc(nameFor(nx)) + '</b>' + (hasBat(nameFor(nx)) ? '이에요' : '예요') + '.' : ''), say: '지금은 쉬는 시간이에요. ' + (nx ? nextPhrase(nx) : '') }; }
  const b = bl[S.idx], nx = bl[S.idx + 1];
  const lead = b.kind === 'class' ? (b.subject ? '지금은 <b>' + b.period + '교시</b>, <b>' + esc(b.subject) + '</b> 시간이에요.' : '지금은 <b>' + b.period + '교시</b>' + (hasBat(b.period + '교시') ? '이에요' : '예요') + '.')
    : b.kind === 'lunch' ? '지금은 <b>점심시간</b>이에요.' : b.kind === 'leave' ? '지금은 <b>하교</b> 시간이에요.' : '지금은 <b>등교·조회</b> 시간이에요.';
  const tail = nx ? '<br>다음은 <b>' + esc(nameFor(nx)) + '</b>' + (hasBat(nameFor(nx)) ? '이에요' : '예요') + '.' : '<br>오늘도 수고했어요!';
  return { html: lead + tail, say: nowPhrase(b) + ' ' + (nx ? nextPhrase(nx) : '오늘도 수고했어요!') };
}
function cardSpeech(b, times) {
  const nm = b.kind === 'class' ? (b.subject ? b.period + '교시, ' + b.subject : b.period + '교시') : b.kind === 'arrive' ? '등교와 조회' : b.kind === 'lunch' ? '점심시간' : '하교';
  return nm + '.' + (times ? ' ' + ampmSpoken(b.startMin) + '에 시작해요.' : '');
}

// ───────── 그리기(창) ─────────
function cssOnce() {
  if (document.getElementById('dsCss')) return;
  const l = document.createElement('link'); l.id = 'dsCss'; l.rel = 'stylesheet'; l.href = asset('css/day-schedule.css'); document.head.appendChild(l);
  return new Promise((r) => { l.onload = l.onerror = r; setTimeout(r, 1500); });
}
const imgTag = (icn, cls) => icn ? '<img class="' + cls + '" src="' + esc(icn.src) + '" data-alt="' + esc(icn.alt || '') + '" data-fallback="' + esc(icn.fallback) + '" alt="">' : '';
function cardHTML(b, i, times) {
  const nm = b.name, len = [...nm].length, fs = len <= 4 ? 'l' : len <= 6 ? 'm' : 's';
  let tb = null; try { tb = b.kind === 'class' && window.JMTodayBoard && window.JMTodayBoard.routine ? window.JMTodayBoard.routine(b.period) : null; } catch (e) { tb = null; } // 오늘만 안내(config todayBoard.routine): 배지 + 새 탭 단추
  const no = b.kind === 'class' ? '<span class="dsc-no" style="background:' + (RAINBOW[b.period] || '#5A5A5A') + ';color:' + (RB_INK[b.period] || '#FFF') + '">' + b.period + '교시</span>' : '<span class="dsc-no kind"></span>';
  return '<button type="button" class="dsc-card k-' + b.kind + ' later" data-i="' + i + '" aria-label="' + esc(cardSpeech(b, times)) + '">' +
    '<span class="dsc-ck">' + CHECK_SVG + '</span>' + no + (tb ? '<span class="dsc-tbb">' + esc(tb.badge) + '</span>' : '') + imgTag(b.icon, 'dsc-ic') +
    '<span class="dsc-nm f-' + fs + '">' + esc(nm) + '</span>' +
    (tb ? '<span class="dsc-tbgo" role="link" tabindex="0" data-tblink="' + esc(tb.link) + '">' + esc(tb.btnText) + '</span>' : '') +
    '<span class="dsc-tm"' + (times ? '' : ' hidden') + '>' + esc(ampm(b.startMin)) + '</span></button>';
}
let cur = null; // { D, S }
let tick = 0;   // 15초마다 「지금」 옮기기(늘 하나만)
async function open(_opts) {
  document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'day_schedule', detail: 'open' } }));
  const b = B(); if (!b.openModal) return;
  await Promise.all([cssOnce(), cssReady]);
  const at = TT.now();
  const layout = lsGet('layout', 'h') === 'v' ? 'v' : 'h', times = lsGet('times', '1') !== '0';
  b.openModal('<div class="dsc-loading">오늘 하루 일과를 불러오는 중…</div>', { name: 'dayschedule', cls: 'day-box tt-tabbed', width: layout === 'v' ? 1780 : 1840, label: '오늘 하루 일과' });
  const D = await loadDay(at);
  if (b.modalName && b.modalName() !== 'dayschedule') return;
  const box = $('modalBox'); if (!box) return;
  const cls = D.cls;
  const title = '<span class="dsc-t1">오늘 하루 일과</span> <span class="dsc-dot">·</span> <span class="dsc-date">' + esc(TT.dateLabel(at)) + '</span>' + (cls ? ' <span class="np-tag dsc-plate">' + esc(TT.formatClassLabel(cls)) + '</span>' : '');
  box.dataset.layout = layout;
  box.style.width = (layout === 'v' ? 1780 : 1840) + 'px';
  box.innerHTML = '<div class="dsc-head"><div class="dsc-title">' + title + '</div>' +
    '<div class="dsc-teach" aria-label="선생님용 설정">' +
    '<span class="dsc-seg" role="group" aria-label="배열"><button type="button" data-l="h" aria-pressed="' + (layout === 'h') + '">가로</button><button type="button" data-l="v" aria-pressed="' + (layout === 'v') + '">세로</button></span>' +
    '<button type="button" class="dsc-tg" data-act="times" aria-pressed="' + times + '">시간 ' + (times ? '켬' : '끔') + '</button>' +
    '<button type="button" class="dsc-tg" data-act="print">인쇄</button></div>' +
    '<button type="button" class="m-x dsc-x" data-close aria-label="닫기">' + X_SVG + '</button></div>' + tabsHTML('day') +
    '<div class="dsc-print" hidden><b>하루 일과표 (A4)</b>' +
    ['easy', 'normal'].map((lv) => '<span class="dsc-pg"><em>' + (lv === 'easy' ? '쉬움' : '보통') + '</em><button type="button" data-pr="' + lv + ':pdf">내려받기</button><button type="button" data-pr="' + lv + ':print">바로 인쇄</button></span>').join('') +
    '<span class="dsc-pmsg" role="status"></span></div>' +
    (D.off ? '<div class="dsc-banner">오늘은 ' + esc(D.off) + ' — 쉬는 날이에요. 학교 가는 날의 하루 일과예요.</div>' : '') +
    (D.stale ? '<div class="dsc-stale">인터넷이 안 돼서 저장해 둔 시간표를 보여 줘요</div>' : '') +
    '<div class="dsc-main"><div class="dsc-cards-wrap"><div class="dsc-cards" style="--n:' + D.blocks.length + '">' + D.blocks.map((x, i) => cardHTML(x, i, times)).join('') + '<div class="dsc-mark" hidden><span class="dsc-mark-t">지금</span><i></i></div></div></div>' +
    '<div class="dsc-say"><img src="' + esc(asset('img/mascot/mascot_idle.png')) + '" alt="정이와 무니"><div class="dsc-bubble" role="status" aria-live="polite"></div></div></div>';
  box.querySelectorAll('[data-close]').forEach((x) => x.addEventListener('click', () => b.closeModal()));
  bindTabs(box, 'day');
  box.querySelectorAll('img[data-fallback]').forEach((im) => im.addEventListener('error', () => TT.iconOnError(im)));
  cur = { D, S: null, times, layout, lastSay: '' };
  bindBox(box, D);
  update(true);
  clearInterval(tick);
  tick = setInterval(() => { if (!b.modalName || b.modalName() !== 'dayschedule' || !$('modalBox') || !$('modalBox').querySelector('.dsc-cards')) { clearInterval(tick); tick = 0; cur = null; return; } update(false); }, 15000);
  if (b.chime) b.chime();
  setTimeout(() => { if (cur && b.sayOn && b.sayOn() && cur.lastSay) b.speak(cur.lastSay); }, 800);
}

function update(first) {
  if (!cur) return;
  const box = $('modalBox'); if (!box) return;
  const at = TT.now(), S = compute(cur.D, at); cur.S = S;
  box.querySelectorAll('.dsc-card').forEach((c, i) => { c.classList.remove('past', 'now', 'later'); c.classList.add(S.states[i]); c.setAttribute('aria-current', S.states[i] === 'now' ? 'step' : 'false'); });
  const s = say(cur.D, S); cur.lastSay = s.say;
  const bub = box.querySelector('.dsc-bubble'); if (bub && bub.innerHTML !== s.html) bub.innerHTML = s.html;
  placeMark(box, S, first);
}
function placeMark(box, S, first) {
  const wrap = box.querySelector('.dsc-cards'), mk = wrap && wrap.querySelector('.dsc-mark'); if (!mk) return;
  const cards = [...wrap.querySelectorAll('.dsc-card')], v = box.dataset.layout === 'v';
  if (S.phase === 'off' || !cards.length) { mk.hidden = true; return; }
  const wr = wrap.getBoundingClientRect(), sc = wr.width / wrap.offsetWidth || 1;
  const rc = (el) => { const r = el.getBoundingClientRect(); return { l: (r.left - wr.left) / sc, t: (r.top - wr.top) / sc, w: r.width / sc, h: r.height / sc }; };
  let x, y, label = '지금';
  if (S.phase === 'now' || S.phase === 'after') { const r = rc(cards[S.idx < 0 ? 0 : S.idx]); x = r.l + r.w / 2; y = r.t + r.h / 2; label = S.phase === 'after' ? '끝' : '지금'; }
  else if (S.phase === 'before') { const r = rc(cards[0]); x = r.l + r.w / 2; y = r.t + r.h / 2; label = '곧'; }
  else { const a = rc(cards[S.idx]), c = rc(cards[S.idx + 1] || cards[S.idx]); x = (a.l + a.w / 2 + c.l + c.w / 2) / 2; y = (a.t + a.h / 2 + c.t + c.h / 2) / 2; label = '쉬는 시간'; if (a.t !== c.t && !v) { x = a.l + a.w + 6; y = a.t + a.h / 2; } }
  mk.classList.toggle('brk', S.phase === 'break'); mk.classList.toggle('end', S.phase === 'after'); mk.classList.toggle('wait', S.phase === 'before');
  mk.querySelector('.dsc-mark-t').textContent = label;
  if (first) { mk.style.transition = 'none'; }
  mk.hidden = false;
  if (v) { mk.style.left = '-12px'; mk.style.top = y + 'px'; } else { mk.style.left = x + 'px'; mk.style.top = '-8px'; }
  if (first) { void mk.offsetWidth; mk.style.transition = ''; }
}

function bindBox(box, D) {
  const b = B();
  box.querySelector('.dsc-cards').addEventListener('click', (e) => {
    const g = e.target.closest('.dsc-tbgo'); if (g) { e.stopPropagation(); try { window.open(g.dataset.tblink, '_blank', 'noopener,noreferrer'); } catch (x) {} if (b.chime) b.chime(); return; } // 오늘만 단추: 새 탭(미트는 창 안에 못 넣어요)
    const c = e.target.closest('.dsc-card'); if (!c || !cur) return;
    const blk = D.blocks[+c.dataset.i]; if (!blk) return;
    c.classList.remove('tap'); void c.offsetWidth; c.classList.add('tap');
    if (b.speak) b.speak(cardSpeech(blk, cur.times));
  });
  box.querySelector('.dsc-cards').addEventListener('keydown', (e) => { const g = e.target.closest && e.target.closest('.dsc-tbgo'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); g.click(); } });
  box.querySelectorAll('.dsc-seg button').forEach((x) => x.addEventListener('click', () => { lsSet('layout', x.dataset.l); if (b.chime) b.chime(); open(); }));
  box.querySelector('[data-act="times"]').addEventListener('click', () => { lsSet('times', cur && cur.times ? '0' : '1'); open(); });
  const pr = box.querySelector('.dsc-print');
  box.querySelector('[data-act="print"]').addEventListener('click', () => { pr.hidden = !pr.hidden; if (b.chime) b.chime(); });
  pr.querySelectorAll('[data-pr]').forEach((x) => x.addEventListener('click', async () => {
    const [level, mode] = x.dataset.pr.split(':'), msg = pr.querySelector('.dsc-pmsg');
    if (x.disabled) return; x.disabled = true; msg.textContent = '만드는 중…';
    try { await printSheet({ level, mode, D }); msg.textContent = mode === 'pdf' ? '내려받았어요!' : '인쇄 창을 열었어요'; }
    catch (err) { console.warn('[하루 일과표]', err); msg.textContent = '다시 눌러 주세요'; }
    x.disabled = false; setTimeout(() => { msg.textContent = ''; }, 2500);
  }));
}

// ───────── A4 하루 일과표(그림판 → PDF, dust-worksheet.js 와 같은 방식) ─────────
const DPI = 200, K = DPI / 25.4, PT = 25.4 / 72, INK = '#404040';
const imgCache = {};
function loadImg(src) { if (!src) return Promise.resolve(null); if (!imgCache[src]) imgCache[src] = new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); return imgCache[src]; }
async function loadIcon(icn) { if (!icn) return null; return (await loadImg(icn.src)) || (icn.alt && await loadImg(icn.alt)) || (await loadImg(icn.fallback)); }
let fontP = null;
function loadFont() {
  if (fontP) return fontP;
  fontP = (async () => {
    try {
      if (document.fonts && document.fonts.check('40px Jua', '가')) return true;
      const f = new FontFace('Jua', 'url(' + new URL('../fonts/Jua-Regular.woff2', HERE).href.split('?')[0] + ')'); await f.load(); document.fonts.add(f); return true;
    } catch (e) { console.warn('[하루 일과표] 글꼴 준비 실패 — 기본 글꼴', e); return false; }
  })();
  return fontP;
}
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error(src)); document.head.appendChild(s); }); }
async function ensurePdf() { if (!window.DustWorksheet) await loadScript(asset('js/dust-worksheet.js')); return window.DustWorksheet.makePdf; }

function drawSheet(cv, D, level, imgs, mascot) {
  const normal = level === 'normal', at = TT.now();
  cv.width = Math.round(210 * K); cv.height = Math.round(297 * K);
  const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
  const font = (pt) => { c.font = (pt * PT * K).toFixed(1) + 'px "Jua", "Noto Sans KR", "Malgun Gothic", sans-serif'; };
  const rr = (x, y, w, h, r) => { x *= K; y *= K; w *= K; h *= K; r = Math.min(r * K, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const box = (x, y, w, h, r, fill, stroke, lw) => { rr(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = (lw || .8) * K; c.stroke(); } };
  const text = (s, x, y, pt, color, align) => { font(pt); c.fillStyle = color || INK; c.textAlign = align || 'left'; c.textBaseline = 'middle'; c.fillText(s, x * K, y * K); };
  const tw = (s, pt) => { font(pt); return c.measureText(s).width / K; };
  const fit = (s, maxW, pt) => { while (pt > 11 && tw(s, pt) > maxW) pt -= 1; return pt; };
  const M = 12;
  // 머리
  text('오늘 하루 일과표', M, 21, 34, '#007FAF');
  text(TT.dateLabel(at) + (D.cls ? '  ·  ' + TT.formatClassLabel(D.cls) : ''), M, 33, 17, '#5A5A5A');
  if (mascot) c.drawImage(mascot, (210 - M - 30) * K, 8 * K, 30 * K, 30 * K * (mascot.height / mascot.width));
  c.strokeStyle = '#00B0F0'; c.lineWidth = 1.4 * K; c.lineCap = 'round'; c.beginPath(); c.moveTo(M * K, 42 * K); c.lineTo((210 - M) * K, 42 * K); c.stroke();
  text(normal ? '시계의 시간을 보고, 지금 무엇을 하는 시간인지 알아봐요.' : '그림을 보고 순서대로 해요. 끝나면 동그라미에 ✓ 해요.', M, 49, 12.5, '#6B6B6B');
  // 카드
  const n = D.blocks.length, rows = Math.ceil(n / 2), top = 54, bottom = normal ? 297 - M - 26 : 297 - M - 8, gapY = 5, gapX = 6;
  const cw = (210 - 2 * M - gapX) / 2, ch = Math.min(46, (bottom - top - gapY * (rows - 1)) / rows);
  D.blocks.forEach((b, i) => {
    const col = i % 2, row = Math.floor(i / 2), x = M + col * (cw + gapX), y = top + row * (ch + gapY);
    const line = b.kind === 'lunch' ? '#FF0000' : (b.icon && b.icon.border === 'green' ? '#6CC04A' : '#00B0F0');
    box(x, y, cw, ch, 6, b.kind === 'lunch' ? '#FFF2F2' : '#F4FBFE', line, 1.2);
    // 순서 번호
    c.beginPath(); c.arc((x + 6) * K, (y + 6) * K, 4.4 * K, 0, 7); c.fillStyle = b.kind === 'class' ? (RAINBOW[b.period] || '#5A5A5A') : '#8E99A6'; c.fill();
    text(String(i + 1), x + 6, y + 6.3, 15, '#fff', 'center');
    const pic = Math.min(ch - 8, 34), im = imgs[i];
    box(x + 12, y + (ch - pic) / 2, pic, pic, 5, '#fff');
    if (im) { const s = Math.min(pic / im.width, pic / im.height); c.drawImage(im, (x + 12 + (pic - im.width * s) / 2) * K, (y + (ch - pic) / 2 + (pic - im.height * s) / 2) * K, im.width * s * K, im.height * s * K); }
    const tx = x + 12 + pic + 4, py = y + ch / 2, nm = b.name, maxW = x + cw - 6 - tx;
    if (b.kind === 'class') text(b.period + '교시', tx, py - (normal ? 9 : 9), 12, RAINBOW[b.period] || '#5A5A5A');
    const pt = fit(nm, maxW, normal ? 24 : 28);
    text(nm, tx, py + (b.kind === 'class' ? (normal ? -1 : 2) : (normal ? -4 : 0)), pt, INK);
    if (normal) text(ampm(b.startMin) + ' ~ ' + ampm(b.endMin).replace(/^오[전후] /, ''), tx, py + 10.5, 13, '#5A5A5A');
    // 끝나면 ✓ 하는 동그라미(오른쪽 위)
    const ckR = normal ? 4.6 : 5.6;
    c.beginPath(); c.arc((x + cw - ckR - 4) * K, (y + ckR + 4) * K, ckR * K, 0, 7); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = line; c.lineWidth = 1 * K; c.stroke();
  });
  if (normal) {
    text('오늘 가장 좋았던 시간은', M, 297 - M - 15, 15, INK);
    c.strokeStyle = '#9A9A9A'; c.lineWidth = .5 * K; c.setLineDash([2 * K, 2 * K]); c.beginPath(); c.moveTo((M + 58) * K, (297 - M - 12.5) * K); c.lineTo((210 - M) * K, (297 - M - 12.5) * K); c.stroke(); c.setLineDash([]);
  }
  text('서울정문학교 상황판 · 정이와 무니와 함께 하는 하루', 105, 297 - M + 1, 10, '#9AA3A9', 'center');
  return cv;
}
const ymdStr = (d) => d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
async function renderSheet(level, D) {
  await loadFont();
  const imgs = await Promise.all(D.blocks.map((b) => loadIcon(b.icon))), mascot = await loadImg(asset('img/mascot/mascot_idle.png'));
  return drawSheet(document.createElement('canvas'), D, level, imgs, mascot);
}
async function printSheet(o) {
  const D = o.D || await loadDay(TT.now()), level = o.level === 'normal' ? 'normal' : 'easy';
  const cv = await renderSheet(level, D), name = '하루일과표_' + ymdStr(TT.now()) + '_' + (level === 'normal' ? '보통' : '쉬움');
  if (o.mode === 'canvas') return cv;
  if (o.mode === 'print') {
    const url = await new Promise((res) => cv.toBlob((b) => res(URL.createObjectURL(b)), 'image/png'));
    const old = document.getElementById('dayWsPrint'); if (old) old.remove();
    const f = document.createElement('iframe'); f.id = 'dayWsPrint'; f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
    document.body.appendChild(f);
    const doc = f.contentDocument; doc.open();
    doc.write('<!doctype html><html><head><meta charset="utf-8"><title>' + name + '</title><style>@page{size:A4 portrait;margin:0}html,body{margin:0;padding:0}img{display:block;width:210mm;height:297mm}</style></head><body><img src="' + url + '" alt=""></body></html>'); doc.close();
    await Promise.all([].map.call(doc.images, (im) => (im.complete ? 1 : new Promise((r) => { im.onload = im.onerror = r; }))));
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { console.warn(e); } }, 50);
    setTimeout(() => URL.revokeObjectURL(url), 120000);
    return cv;
  }
  const makePdf = await ensurePdf(), blob = await makePdf([cv], name.replace(/_/g, ' '));
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name + '.pdf'; a.rel = 'noopener'; a.style.display = 'none'; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 60000);
  window.__dayPdf = { blob, name: name + '.pdf' };
  return cv;
}

window.JMDay = { open, print: (o) => printSheet(o || {}), load: loadDay, compute, say, _render: renderSheet };
