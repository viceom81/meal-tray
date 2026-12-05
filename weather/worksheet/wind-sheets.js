/*
 * wind-sheets.js — 「바람 학습지 세트」 그리기 (A4 세로·가로, 컬러·연하게·흑백, 정이·무니, 정답지·교사용 안내)
 * ------------------------------------------------------------
 *   import { renderSet, LEVELS, SHEETS } from './wind-sheets.js';
 *   renderSet(container, { sc, ids, choices, pale, bw, orient, answer, guide, char });
 * 규칙·정답·경계는 ../js/wind-logic.js (JMWindLogic) 한 곳, 그림은 ../js/wind-art.js (JMWindArt) — 이 파일은 그리기만 해요.
 * 불러오는 순서: wind-logic.js · wind-art.js 를 일반 <script> 로 먼저, 그 뒤에 이 모듈(wind-sheets.html 참고).
 */
const WL = () => globalThis.JMWindLogic, WA = () => globalThis.JMWindArt;
export const LEVELS = [{ n: 0, name: '보기' }, { n: 1, name: '짝 찾기' }, { n: 2, name: '나누기·순서' }, { n: 3, name: '읽고 고르기' }, { n: 4, name: '어떻게 해요' }, { n: 5, name: '쓰기' }];
export const SHEETS = WL().SHEETS;
const B = () => WL().BANDS;

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LV_COLOR = [['#F2B93B', '#FFF6DC', '#E8CF8A'], ['#4FA6DE', '#E8F4FC', '#9CCBEA'], ['#48AF95', '#E3F6EF', '#8FD1C0'],
  ['#EB8C4E', '#FFEFE0', '#F0BE98'], ['#9B7BD3', '#F0EAFB', '#C9B6E4'], ['#E87474', '#FDECEC', '#F0B4B4']];

const HOW = {
  circle: ['<ellipse cx="12" cy="12" rx="9.5" ry="8" fill="none" stroke="currentColor" stroke-width="2.6"/>', '동그라미'],
  line: ['<path d="M3 18C9 6 15 20 21 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>', '선으로 이어요'],
  stick: ['<rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="3 2.5"/>', '오려 붙여요'],
  trace: ['<path d="M4 20l2-6 10-10 4 4-10 10z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>', '따라 써요'],
  write: ['<path d="M4 20l2-6 10-10 4 4-10 10z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>', '써요'],
  num: ['<path d="M7 20V5l-3 2M14 8a3.5 3.5 0 117 0c0 4-7 7-7 12h7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>', '번호를 써요'],
  yesno: ['<circle cx="8" cy="12" r="5.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15 6l7 12M22 6l-7 12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>', '○ ×'],
  say: ['<path d="M4 5h16v11H11l-5 4v-4H4z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>', '말해요'],
  draw: ['<path d="M4 20l2-6 10-10 4 4-10 10z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>', '그려요']
};
const how = (...ks) => ks.map(k => `<span class="how"><svg class="hi" viewBox="0 0 24 24">${HOW[k][0]}</svg>${HOW[k][1]}</span>`).join('');

/* ── 조각 ── */
const art = (spec, o, cls = '') => `<span class="wd-pic ${cls}">${WA().art(spec, { anim: false })}</span>`;
const ring = (on, o) => (on && o.answer ? '<i class="wd-ring"></i>' : '');
const card = (spec, o, { ok = false, word = '', cls = '' } = {}) => `<div class="wd-card ${cls}"><div class="pic">${art(spec, o)}${ring(ok, o)}</div>${word ? `<div class="w">${esc(word)}</div>` : ''}</div>`;
const wordCard = (c, o) => card({ kind: 'lines', stage: c.stage }, o, { ok: c.ok, word: c.word, cls: 'wc' });
const slot = (inner = '', label = '붙여요', cls = '') => `<div class="wd-slot ${cls}">${inner || `<span>${label}</span>`}</div>`;
const sec = (lv, title, body, extra = '', hows = '') => {
  const c = LV_COLOR[lv];
  return `<section class="ws-sec wd-sec ${extra}" style="--c:${c[1]};--b:${c[2]};--k:${c[0]}"><h2 class="wd-h"><b>●</b><span class="t">${title}</span>${hows ? `<span class="hows">${hows}</span>` : ''}</h2>${body}</section>`;
};
function cutStrip(items, o) {
  return `<div class="ws-cut wd-cut"><div class="cut-head"><svg class="sc" viewBox="0 0 24 24"><circle cx="6" cy="6" r="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="6" cy="18" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 7.5L21 18M8.5 16.5L21 6" stroke="currentColor" stroke-width="2" fill="none"/></svg>점선을 따라 오려서 붙여요</div>
    <div class="cut-row">${items.map(c => `<div class="card">${art({ kind: c.kind, stage: c.stage }, o)}</div>`).join('')}</div></div>`;
}

/* 오늘의 바람 띠 */
function stage(m, o, big = false) {
  const sc = m.sc, b = sc.band, d = sc.date, today = sc.mode === 'today';
  return `<section class="wd-stage ${big ? 'big' : ''}" style="--ink:${b.color};--sbg:${b.bg}">
    <div class="sc">${art({ kind: 'scene', stage: sc.stage }, o)}</div>
    <div class="tx"><div class="d">${today ? `오늘 ${d.m}월 ${d.d}일 ${d.wdWord}요일` : '연습 바람'}</div><div class="f">${esc(b.word)}</div>${today ? `<div class="t">${esc(WL().fmtMs(sc.ms))} m/s</div>` : `<div class="t">${esc(b.range)} m/s</div>`}</div>
    <div class="gz">${art({ kind: 'gauge', ms: today ? sc.ms : b.rep }, o)}</div>
    ${today && sc.severe ? '<div class="sv">아주 위험! 밖에 나가지 않아요</div>' : ''}
  </section>`;
}

/* ── 학습지 9종 ── */
const R = {
  same(m, o) {
    return sec(0, '똑같은 깃발에 동그라미', m.rows.map(r => `<div class="wd-row same"><div class="tgt">${card({ kind: 'flag', stage: r.target }, o, { cls: 'big' })}</div><div class="eq">=</div>
      <div class="chs n${r.choices.length}">${r.choices.map(c => card({ kind: 'flag', stage: c.stage }, o, { ok: c.ok })).join('')}</div></div>`).join(''), 'grow', how('circle'));
  },
  line(m, o) {
    const n = m.left.length, y = i => ((i + .5) / n * 100).toFixed(2);
    const lines = o.answer ? `<svg class="wd-links" viewBox="0 0 100 100" preserveAspectRatio="none">${m.links.map(l => `<line x1="0" y1="${y(l.from)}" x2="100" y2="${y(l.to)}" stroke="var(--ans)" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`).join('')}</svg>` : '';
    return sec(1, '깃발과 바람 낱말을 이어요', `<div class="wd-line n${n}"><div class="col L">${m.left.map(l => `<div class="wd-card side">${card({ kind: 'flag', stage: l.stage }, o, { cls: 'in' })}<i class="dot"></i></div>`).join('')}</div>
      <div class="col R">${m.right.map(r => `<div class="wd-card side r"><i class="dot"></i>${card({ kind: 'lines', stage: r.stage }, o, { word: r.word, cls: 'in wc' })}</div>`).join('')}</div>${lines}</div>`, 'grow', how('line'));
  },
  order(m, o) {
    return sec(2, '약한 바람부터 센 바람까지 번호를 써요', `<div class="wd-orderhint"><span>약해요</span><svg viewBox="0 0 120 20" aria-hidden="true"><path d="M4 10h104M96 3l12 7-12 7" fill="none" stroke="#6B6B6B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><span>세요</span></div>
      <div class="wd-ord n${m.items.length}">${m.items.map(it => `<div class="oc">${card({ kind: 'tree', stage: it.stage }, o, { cls: 'in' })}<span class="ws-box wd-num"><span class="ans">${o.answer ? it.rank : ''}</span></span></div>`).join('')}</div>`, 'grow', how('num'));
  },
  sort2(m, o) {
    const zs = m.zones.map(z => `<div class="wd-zone"><div class="zh">${art({ kind: 'lines', stage: z.stage }, o)}<span class="zw">${esc(z.word)}</span></div>
      <div class="zs">${z.items.map(it => slot(o.answer ? art({ kind: it.kind, stage: it.stage }, o) : '', '붙여요', o.answer ? 'filled' : '')).join('')}</div></div>`).join('');
    return sec(2, '살랑살랑? 휙휙 위험? 맞는 칸에 붙여요', `<div class="wd-zones">${zs}</div>`, 'grow', how('stick')) + cutStrip(m.cards, o);
  },
  flag(m, o) {
    return sec(3, '깃발을 보고 어떤 바람인지 동그라미', m.rows.map(r => `<div class="wd-row flagrow"><div class="fl">${card({ kind: 'flag', stage: r.stage }, o, { cls: 'big' })}</div>
      <div class="chs n${r.choices.length}">${r.choices.map(c => wordCard(c, o)).join('')}</div></div>`).join(''), 'grow', how('circle'));
  },
  scale(m, o) {
    return sec(3, '풍속 막대를 보고 동그라미', m.rows.map(r => `<div class="wd-row scalerow"><div class="gg">${art({ kind: 'gauge', ms: r.ms }, o)}</div>
      <div class="chs n${r.choices.length}">${r.choices.map(c => wordCard(c, o)).join('')}</div></div>`).join(''), 'grow', how('circle')) +
      `<div class="wd-legend">막대 색: <b class="g0">회색</b> 바람 없어요 · <b class="g1">초록</b> 살랑살랑 · <b class="g2">주황</b> 씽씽 · <b class="g3">빨강</b> 휙휙 위험</div>`;
  },
  bag(m, o) {
    const sym = (ok, on, t, c) => `<div class="opt ${c}"><span class="g">${c === 'yes' ? '○' : '×'}</span><span>${t}</span>${on && o.answer ? '<i class="wd-ring"></i>' : ''}</div>`;
    return stage(m, o) + sec(4, '이럴 때 해요? ○ 또는 ×에 동그라미', m.rows.map(r => `<div class="wd-row bag"><div class="it">${card({ kind: r.art }, o, { word: r.label, cls: 'in' })}</div>
      ${sym(r.ok, r.ok, '해요', 'yes')}${sym(r.ok, !r.ok, '안 해요', 'no')}</div>`).join(''), 'grow', how('yesno'));
  },
  reason(m, o) {
    const s = m.sentence, box = txt => `<span class="rb ${m.trace ? '' : 'open'}">${m.trace || o.answer ? `<span class="${o.answer ? 'ans' : 'trace'}">${esc(txt)}</span>` : ''}</span>`;
    return stage(m, o) +
      sec(5, '1. 오늘 바람은? 동그라미', `<div class="wd-grid n${m.feel.length}">${m.feel.map(c => wordCard(c, o)).join('')}</div>`, '', how('circle')) +
      sec(5, '2. 그래서 어떻게 해요? 동그라미', `<div class="wd-grid n3">${m.act.map(c => card({ kind: c.art }, o, { ok: c.ok, word: c.label })).join('')}</div>`, '', how('circle')) +
      sec(5, '3. 문장을 말하고 써요', `<div class="wd-sent">${box(s.wind)}<span class="e">.</span></div><div class="wd-sent">${box(s.act)}<span class="e">.</span></div><div class="wd-say">${how('say')}<span>소리 내어 읽어요</span></div>`, '', how(m.trace ? 'trace' : 'write'));
  },
  diary(m, o) {
    const d = m.sc.date, b = (v, w) => `<span class="ws-box db ${w || ''}"><span class="ans">${o.answer ? v : ''}</span></span>`;
    return sec(5, '오늘의 바람 일기', `
      <div class="wd-dl"><span class="l">오늘은</span>${b(d.m)}<span class="u">월</span>${b(d.d)}<span class="u">일</span>${b(d.wdWord)}<span class="u">요일</span></div>
      <div class="wd-sub">바람은? ${how('circle')}</div>
      <div class="wd-wxrow">${m.choices.map(c => wordCard(c, o)).join('')}</div>
      <div class="wd-sub">풍속은? ${how('write')}</div>
      <div class="wd-dl"><span class="ws-box db wide"><span class="ans">${o.answer ? m.msBox : ''}</span></span><span class="u">m/s</span><span class="note">${m.msBox ? '' : '(연습 학습지는 비워 둬요)'}</span></div>
      <div class="wd-sub">깃발 그림을 그려요 ${how('draw')}</div><div class="wd-draw"><span>${o.answer ? '깃발 모양: ' + esc(B()[m.sc.stage].word) : ''}</span></div>
      <div class="wd-sub">한마디 ${how('write', 'say')}</div><div class="wd-lines"><i></i><i></i></div>`, 'grow diary');
  }
};

/* ── 쪽 ── */
function head(m, o) {
  const c = LV_COLOR[m.spec.level];
  const face = `../img/people/person_mild${o.char === 'muni' ? '_muni' : ''}.png`, who = o.char === 'muni' ? '무니' : '정이';
  const dots = LEVELS.map(l => `<i class="${l.n === m.spec.level ? 'on' : ''}">${l.n}</i>`).join('');
  return `<div class="ws-head wd-head" style="background:${c[1]};border-color:${c[2]}">
    <div class="ws-title"><img src="${esc(face)}" alt="${who}"><span class="nm">${esc(m.spec.name)}</span></div>
    ${o.answer ? '<div class="ws-stamp">교사용 정답지</div>' : '<div class="ws-who"><span class="f">이름<i class="lg"></i></span></div>'}
  </div>
  <div class="wd-lv"><span class="lt" style="background:${c[0]}">${m.spec.level}단계 ${esc(m.level.name)}</span><span class="dots">${dots}</span><span class="who">${who}와 함께</span><span class="mt">${esc(m.spec.type)}</span></div>`;
}
function foot(m) {
  const sc = m.sc, src = sc.mode === 'today' ? '오늘 풍속(상황판)' : '연습 바람';
  return `<div class="ws-foot"><span>서울정문학교 바람 학습지 · ${esc(src)} · 낱말 경계는 기상청 풍속 구간(4·9·14 m/s)을 따라요</span><span class="credit">${m.spec.level}단계 ${esc(m.spec.name)}</span></div>`;
}
export function renderPage(id, o) {
  const m = WL().buildSheet(id, o.sc, { choices: o.choices, seed: o.seed });
  const body = R[id](m, o);
  return { m, html: `<div class="ws-page wd-page lv${m.spec.level} ${o.orient === 'land' ? 'land' : ''} ${o.pale ? 'is-pale' : ''}">${head(m, o)}<div class="wd-body">${body}</div>${foot(m)}</div>` };
}
function guidePage(ms, o) {
  const rows = ms.map(m => { const g = WL().guideFor(m.id, m); return `<tr><td class="n">${m.spec.level}</td><td><b>${esc(m.spec.name)}</b><br><small>${esc(m.spec.type)} · ${esc(g.motor)}</small></td><td>${esc(g.goal)}<br><small>${esc(g.tip)}</small></td><td class="a">${esc(g.answer)}</td></tr>`; }).join('');
  const sc = ms[0].sc;
  const tbl = B().map(b => `<tr><td><b style="color:${b.color}">${esc(b.word)}</b></td><td>${esc(b.range)} m/s</td><td>${esc(b.meaning)}</td></tr>`).join('');
  return `<div class="ws-page wd-page wd-guide ${o.orient === 'land' ? 'land' : ''}"><div class="ws-head wd-head" style="background:#EEF1F5;border-color:#C5CCD6"><div class="ws-title"><span class="nm">교사용 안내</span></div><div class="ws-stamp">선생님이 봐요</div></div>
    <div class="wd-gl"><b>지금 바람</b> ${esc(sc.band.word)}${sc.mode === 'today' ? ' · ' + esc(WL().fmtMs(sc.ms)) + ' m/s' : ' (연습)'}${sc.severe ? ' · 아주 위험(14 m/s 이상)' : ''}</div>
    <table class="wd-gt"><thead><tr><th>단계</th><th>학습지</th><th>하는 일 · 도와주는 말</th><th>정답</th></tr></thead><tbody>${rows}</tbody></table>
    <table class="wd-gt wd-bt"><thead><tr><th>바람 낱말</th><th>풍속</th><th>뜻</th></tr></thead><tbody>${tbl}</tbody></table>
    <div class="wd-gn">단계 순서: 0 같은 그림 → 1 짝 찾기 → 2 순서·나누기 → 3 읽고 고르기 → 4 어떻게 해요 → 5 이유·일기 쓰기. 한 단계에서 두 번 연속 도움 없이 하면 다음 단계로 가요. 풍속 경계: 기상청 풍속 구간(약간 강한 바람 4, 강한 바람 9, 강풍주의보 14 m/s)이고 1 m/s 는 공부용으로 나눈 값이에요(docs/wind-activity.md).</div></div>`;
}

/** 세트 그리기: ids 순서대로 쪽마다 하나 */
export function renderSet(container, o) {
  const pages = o.ids.map(id => renderPage(id, o));
  const g = o.guide ? guidePage(pages.map(p => p.m), o) : '';
  container.innerHTML = `<div class="wd-sheets ${o.bw ? 'bw' : ''} ${o.orient === 'land' ? 'land' : ''}">${pages.map(p => p.html).join('')}${g}</div>`;
  return pages.map(p => p.m);
}
export function whenImagesReady(root) {
  return Promise.all([...root.querySelectorAll('img')].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
}
