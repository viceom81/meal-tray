/*
 * outfit-sheets.js — 「옷차림 학습지 세트」 그리기 (A4 세로·가로, 컬러·흑백, 정답지·교사용 안내)
 * ------------------------------------------------------------
 *   import { renderSet, LEVELS, SHEETS } from './outfit-sheets.js';
 *   renderSet(container, { sc, ids, choices, pale, bw, orient, answer, guide, char });
 * 규칙·정답은 outfit-sheets-core.js (옷 규칙 = JMOutfitKit.plan). 여기는 그림 그리기만 해요.
 */
import { LEVELS, SHEETS, S4_ORDER, buildSheet, guideFor, labelOf, itemSrc, catName } from './outfit-sheets-core.js';
import { WS_CONFIG } from './worksheet.js';
export { LEVELS, SHEETS };

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LV_COLOR = [['#F2B93B', '#FFF6DC', '#E8CF8A'], ['#4FA6DE', '#E8F4FC', '#9CCBEA'], ['#48AF95', '#E3F6EF', '#8FD1C0'],
  ['#EB8C4E', '#FFEFE0', '#F0BE98'], ['#9B7BD3', '#F0EAFB', '#C9B6E4'], ['#E87474', '#FDECEC', '#F0B4B4']];
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const TB = () => globalThis.JMTempBands;
const wxSrc = k => WS_CONFIG.assetBase + WS_CONFIG.paths.weather[k];
const WX_WORD = { clear: '맑음', mostly_cloudy: '구름많음', cloudy: '흐림', rain: '비', snow: '눈' };

const HOW = {
  circle: ['<ellipse cx="12" cy="12" rx="9.5" ry="8" fill="none" stroke="currentColor" stroke-width="2.6"/>', '동그라미'],
  line: ['<path d="M3 18C9 6 15 20 21 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>', '선으로 이어요'],
  stick: ['<rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="3 2.5"/>', '오려 붙여요'],
  trace: ['<path d="M4 20l2-6 10-10 4 4-10 10z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>', '따라 써요'],
  write: ['<path d="M4 20l2-6 10-10 4 4-10 10z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>', '써요'],
  color: ['<path d="M12 3c5 5 7 8 7 11a7 7 0 01-14 0c0-3 2-6 7-11z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>', '색칠해요'],
  say: ['<path d="M4 5h16v11H11l-5 4v-4H4z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>', '말해요']
};
const how = (...ks) => ks.map(k => `<span class="how"><svg class="hi" viewBox="0 0 24 24">${HOW[k][0]}</svg>${HOW[k][1]}</span>`).join('');

/* ── 조각 ── */
const img = (k, o, cls = '') => `<img class="${o.pale ? 'pale' : ''} ${cls}" src="${esc(itemSrc(k))}" alt="${esc(labelOf(k))}">`;
const ring = (on, o) => (on && o.answer ? '<i class="os-ring"></i>' : '');
const card = (k, o, { ok = false, word = true, cls = '' } = {}) =>
  `<div class="os-card ${cls}"><div class="pic">${img(k, o)}${ring(ok, o)}</div>${word ? `<div class="w">${esc(labelOf(k))}</div>` : ''}</div>`;
const s4svg = s => `<span class="os-thermo">${TB().s4(s).svg}</span>`;
const wxImg = (k, o) => `<img class="${o.pale ? 'pale' : ''}" src="${esc(wxSrc(k))}" alt="${esc(WX_WORD[k] || k)}">`;
const slot = (inner = '', label = '붙여요', cls = '') => `<div class="os-slot ${cls}">${inner || `<span>${label}</span>`}</div>`;
const sec = (lv, title, body, extra = '', hows = '') => {
  const c = LV_COLOR[lv];
  return `<section class="ws-sec os-sec ${extra}" style="--c:${c[1]};--b:${c[2]};--k:${c[0]}"><h2 class="os-h"><b>●</b><span class="t">${title}</span>${hows ? `<span class="hows">${hows}</span>` : ''}</h2>${body}</section>`;
};
function cutStrip(items, o) {
  return `<div class="ws-cut os-cut"><div class="cut-head"><svg class="sc" viewBox="0 0 24 24"><circle cx="6" cy="6" r="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="6" cy="18" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 7.5L21 18M8.5 16.5L21 6" stroke="currentColor" stroke-width="2" fill="none"/></svg>점선을 따라 오려서 붙여요</div>
    <div class="cut-row">${items.map(k => `<div class="card">${img(k, o)}<span>${esc(labelOf(k))}</span></div>`).join('')}</div></div>`;
}

/* 오늘의 날씨 띠(오늘 연동 학습지 위쪽) */
function stage(m, o, big = false) {
  const sc = m.sc, s = sc.s4info, today = sc.mode === 'today';
  const d = sc.board.date, dtxt = `${d.m}월 ${d.d}일 ${d.wdWord}요일`;
  return `<section class="os-stage ${big ? 'big' : ''}" style="--ink:${s.ink};--sbg:${s.bg}">
    <div class="wxp">${wxImg(sc.wxIcon, o)}<span>${esc(sc.wxWord)}</span></div>
    <div class="tx"><div class="d">${today ? '오늘 ' + dtxt : '연습 날씨'}</div><div class="f">${esc(sc.word)}</div>${sc.temp != null ? `<div class="t">${sc.temp}도${today ? '' : ' (연습)'}</div>` : ''}</div>
    ${s4svg(sc.s4)}
    ${sc.dust >= 3 ? '<div class="dust"><img src="' + esc(WS_CONFIG.assetBase + 'icons/dust_3_bad.png') + '" alt="">미세먼지 나쁨</div>' : ''}
  </section>`;
}

/* ── 학습지 12종 ── */
const R = {
  same(m, o) {
    return sec(0, '똑같은 옷에 동그라미', m.rows.map(r => `<div class="os-row same"><div class="tgt">${card(r.target, o, { cls: 'big' })}</div><div class="eq">=</div>
      <div class="chs n${r.choices.length}">${r.choices.map(c => card(c.key, o, { ok: c.ok, word: false })).join('')}</div></div>`).join(''), 'grow', how('circle'));
  },
  color(m, o) {
    return sec(0, '칠하고 이름을 따라 써요', m.items.map(k => `<div class="os-row color"><div class="pic">${img(k, { ...o, pale: true })}</div>
      <div class="nm"><span class="${m.trace ? 'trace' : 'blank'}">${esc(labelOf(k))}</span></div></div>`).join(''), 'grow', how('color', m.trace ? 'trace' : 'write'));
  },
  line(m, o) {
    const n = m.left.length, y = i => ((i + .5) / n * 100).toFixed(2);
    const lines = o.answer ? `<svg class="os-links" viewBox="0 0 100 100" preserveAspectRatio="none">${m.links.map(l => `<line x1="0" y1="${y(l.from)}" x2="100" y2="${y(l.to)}" stroke="var(--ans)" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`).join('')}</svg>` : '';
    return sec(1, '온도에 맞는 옷을 이어요', `<div class="os-line n${n}"><div class="col L">${m.left.map(l => `<div class="os-card side"><div class="pic">${s4svg(l.s4)}</div><div class="w">${esc(l.word)}</div><i class="dot"></i></div>`).join('')}</div>
      <div class="col R">${m.right.map(k => `<div class="os-card side r"><i class="dot"></i>${card(k, o, { cls: 'in' })}</div>`).join('')}</div>${lines}</div>`, 'grow', how('line'));
  },
  zones(m, o, lv, title) {
    const zs = m.zones.map(z => `<div class="os-zone"><div class="zh">${z.s4 ? s4svg(z.s4) : `<span class="wxi">${wxImg(z.wx, o)}</span>`}<span class="zw">${esc(z.word)}</span></div>
      <div class="zs">${z.items.map(k => slot(o.answer ? img(k, o) : '', '붙여요', o.answer ? 'filled' : '')).join('')}</div></div>`).join('');
    return sec(lv, title, `<div class="os-zones n${m.zones.length}">${zs}</div>`, 'grow', how('stick')) + cutStrip(m.cards.map(c => c.key), o);
  },
  sort2(m, o) { return R.zones(m, o, 2, '추워요? 더워요? 맞는 칸에 붙여요'); },
  sortwx(m, o) { return R.zones(m, o, 2, '비 오는 날? 해 뜨는 날? 붙여요'); },
  sort4(m, o) { return R.zones(m, o, 3, '느낌에 맞는 옷을 붙여요'); },
  thermo(m, o) {
    return sec(3, '온도계를 보고 알맞은 옷에 동그라미', m.rows.map(r => `<div class="os-row thermo"><div class="th">${s4svg(r.s4)}<b>${esc(r.word)}</b></div>
      <div class="chs n3">${r.choices.map(c => card(c.key, o, { ok: c.ok })).join('')}</div></div>`).join(''), 'grow', how('circle'));
  },
  today(m, o) {
    return stage(m, o, true) + sec(3, '오늘 입을 옷에 동그라미 (여러 개)', `<div class="os-grid n${m.choices.length <= 4 ? 2 : 3}">${m.choices.map(c => card(c.key, o, { ok: c.ok })).join('')}</div>`, 'grow', how('circle'));
  },
  dress(m, o) {
    const people = `../img/people/person_${m.sc.peopleKey}${o.char === 'muni' ? '_muni' : ''}.png`;
    const half = Math.ceil(m.slots.length / 2), L = m.slots.slice(0, half), Rr = m.slots.slice(half);
    const sl = s => `<div class="os-sl">${slot(o.answer ? img(s.key, o) : '', '붙여요', o.answer ? 'filled' : '')}<div class="cn">${esc(catName(s.cat))}</div></div>`;
    return stage(m, o) + sec(4, `${o.char === 'muni' ? '무니' : '정이'}처럼 입어요`, `<div class="os-dress"><div class="c">${L.map(sl).join('')}</div><div class="p"><img src="${esc(people)}" alt="${o.char === 'muni' ? '무니' : '정이'}"></div><div class="c">${Rr.map(sl).join('')}</div></div>`, 'grow', how('stick')) + cutStrip(m.cards.map(c => c.key), o);
  },
  bag(m, o) {
    const sym = (ok, on, t, c) => `<div class="opt ${c}"><span class="g">${c === 'yes' ? '○' : '×'}</span><span>${t}</span>${on && o.answer ? '<i class="os-ring"></i>' : ''}</div>`;
    return stage(m, o) + sec(4, '나갈 때 챙겨요? ○ 또는 ×에 동그라미', m.rows.map(r => `<div class="os-row bag"><div class="it">${card(r.key, o, { cls: 'in' })}</div>
      ${sym(r.ok, r.ok, '챙겨요', 'yes')}${sym(r.ok, !r.ok, '안 챙겨요', 'no')}</div>`).join(''), 'grow', how('circle'));
  },
  reason(m, o) {
    const s = m.sentence, box = (txt) => `<span class="rb ${m.trace ? '' : 'open'}">${m.trace || o.answer ? `<span class="${o.answer ? 'ans' : 'trace'}">${esc(txt)}</span>` : ''}</span>`;
    return stage(m, o) +
      sec(5, '1. 오늘은 어때요? 동그라미', `<div class="os-grid n${m.feel.length}">${m.feel.map(f => `<div class="os-card"><div class="pic">${s4svg(f.s4)}${ring(f.ok, o)}</div><div class="w">${esc(f.word)}</div></div>`).join('')}</div>`, '', how('circle')) +
      sec(5, '2. 그래서 무엇을 입어요? 동그라미', `<div class="os-grid n3">${m.wear.map(c => card(c.key, o, { ok: c.ok })).join('')}</div>`, '', how('circle')) +
      sec(5, '3. 문장을 말하고 써요', `<div class="os-sent">${box(s.because)}<span class="sp"></span>${box(labelOf(s.item))}<span class="e">${s.eul} 입어요.</span></div><div class="os-say">${how('say')}<span>소리 내어 읽어요</span></div>`, '', how(m.trace ? 'trace' : 'write'));
  },
  diary(m, o) {
    const d = m.sc.board.date, b = (v, w) => `<span class="ws-box db ${w || ''}"><span class="ans">${o.answer ? v : ''}</span></span>`;
    return sec(5, '오늘의 옷차림 일기', `
      <div class="os-dl"><span class="l">오늘은</span>${b(d.m)}<span class="u">월</span>${b(d.d)}<span class="u">일</span>${b(d.wdWord)}<span class="u">요일</span></div>
      <div class="os-sub">날씨는? ${how('circle')}</div>
      <div class="os-wxrow">${m.wxChoices.map(k => `<div class="os-card"><div class="pic">${wxImg(k, o)}${ring(k === m.sc.wxIcon, o)}</div><div class="w">${WX_WORD[k]}</div></div>`).join('')}</div>
      <div class="os-sub">몸은 어때요? ${how('circle')}</div>
      <div class="os-wxrow n4">${m.feelChoices.map(f => `<div class="os-card"><div class="pic">${s4svg(f.s4)}${ring(f.ok, o)}</div><div class="w">${esc(f.word)}</div></div>`).join('')}</div>
      <div class="os-sub">내가 입은 옷에 ✓ ${how('circle')}</div>
      <div class="os-mine">${m.mine.map(k => `<div class="os-card"><div class="pic">${img(k, o)}${o.answer && m.correctItems.includes(k) ? '<i class="os-ring"></i>' : ''}</div><div class="w">${esc(labelOf(k))}</div><i class="cb"></i></div>`).join('')}</div>
      <div class="os-sub">한마디 ${how('write', 'say')}</div><div class="os-lines"><i></i><i></i></div>`, 'grow diary');
  }
};

/* ── 쪽 ── */
function head(m, o) {
  const c = LV_COLOR[m.spec.level];
  const face = `../img/people/person_mild${o.char === 'muni' ? '_muni' : ''}.png`;
  const dots = LEVELS.map(l => `<i class="${l.n === m.spec.level ? 'on' : ''}">${l.n}</i>`).join('');
  return `<div class="ws-head os-head" style="background:${c[1]};border-color:${c[2]}">
    <div class="ws-title"><img src="${esc(face)}" alt=""><span class="nm">${esc(m.spec.name)}</span></div>
    ${o.answer ? '<div class="ws-stamp">교사용 정답지</div>' : '<div class="ws-who"><span class="f">이름<i class="lg"></i></span></div>'}
  </div>
  <div class="os-lv"><span class="lt" style="background:${c[0]}">${m.spec.level}단계 ${esc(m.level.name)}</span><span class="dots">${dots}</span><span class="mt">${esc(m.spec.type)}</span></div>`;
}
function foot(m, o) {
  const sc = m.sc;
  const src = sc.mode === 'today' ? (sc.board.source === 'live' ? '오늘 날씨(실시간)' : '예시 날씨(연습용)') : '연습 날씨';
  const attr = sc.mode === 'today' && sc.board.attribution ? sc.board.attribution.replace('Weather data by Open-Meteo.com', '날씨 자료: Open-Meteo.com(CC BY 4.0)') : '';
  return `<div class="ws-foot"><span>서울정문학교 옷차림 학습지 · ${esc(src)} · 옷 규칙은 상황판과 같아요 ${esc(attr)}</span><span class="credit">${m.spec.level}단계 ${esc(m.spec.name)}</span></div>`;
}
export function renderPage(id, o) {
  const m = buildSheet(id, o.sc, { choices: o.choices });
  const body = R[id](m, o);
  return { m, html: `<div class="ws-page os-page lv${m.spec.level} ${o.orient === 'land' ? 'land' : ''} ${o.pale ? 'is-pale' : ''}">${head(m, o)}<div class="os-body">${body}</div>${foot(m, o)}</div>` };
}
function guidePage(ms, o) {
  const rows = ms.map(m => { const g = guideFor(m.id, m); return `<tr><td class="n">${m.spec.level}</td><td><b>${esc(m.spec.name)}</b><br><small>${esc(m.spec.type)} · ${esc(g.motor)}</small></td><td>${esc(g.goal)}<br><small>${esc(g.tip)}</small></td><td class="a">${esc(g.answer)}</td></tr>`; }).join('');
  const sc = ms[0].sc;
  return `<div class="ws-page os-page os-guide ${o.orient === 'land' ? 'land' : ''}"><div class="ws-head os-head" style="background:#EEF1F5;border-color:#C5CCD6"><div class="ws-title"><span class="nm">교사용 안내</span></div><div class="ws-stamp">선생님이 봐요</div></div>
    <div class="os-gl"><b>지금 날씨</b> ${esc(sc.wxWord)} · ${esc(sc.word)}${sc.temp != null ? ' · ' + sc.temp + '도' : ''} — ${esc(sc.say)}</div>
    <table class="os-gt"><thead><tr><th>단계</th><th>학습지</th><th>하는 일 · 도와주는 말</th><th>정답</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="os-gn">단계 순서: 0 같은 그림 찾기 → 1 짝 찾기 → 2 나누기 → 3 골라 입기 → 4 챙기기·입히기 → 5 이유 말하기·쓰기. 한 단계에서 두 번 연속 도움 없이 하면 다음 단계로 가요. 정답은 상황판 옷 규칙(정이·무니 옷)과 같아요.</div></div>`;
}

/** 세트 그리기: ids 순서대로 쪽마다 하나 */
export function renderSet(container, o) {
  const pages = o.ids.map(id => renderPage(id, o));
  const g = o.guide ? guidePage(pages.map(p => p.m), o) : '';
  container.innerHTML = `<div class="os-sheets ${o.bw ? 'bw' : ''} ${o.orient === 'land' ? 'land' : ''}">${pages.map(p => p.html).join('')}${g}</div>`;
  return pages.map(p => p.m);
}
export function whenImagesReady(root) {
  return Promise.all([...root.querySelectorAll('img')].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
}
