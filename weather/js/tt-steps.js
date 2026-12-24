/*
 * tt-steps.js — 정문학교 「시간표 활동」 8단계 (씨앗 · 새싹 · 풀잎 · 나무) (ES module, 활동을 열 때만 불러와요)
 * ------------------------------------------------------------------------------------------
 *   openSteps({ level:1~8 })  — js/timetable-board.js 의 openActivity 가 정문이면 이쪽을 불러요. 다른 학교는 예전 3수준(js/tt-level.js) 그대로예요.
 * 바깥 틀은 js/level-kit.js, 한 판의 틀(보기 카드 · 반짝 도움 · 끝 단추)은 달력 활동과 같은 js/cal-steps.js 의 Run, 계산은 js/tt-steps-logic.js.
 * 재료는 상황판이 이미 받는 우리 반 시간표와 시정표예요. 수업이 모두 끝난 뒤나 쉬는 날에는 다음 학교 가는 날 시간표로 해요.
 * 준비물(rec.bag)과 하루 계획(rec.plan)은 이 기기에만 저장해요.
 */
import * as TT from './timetable-core.js';
import * as A from './tt-activity-logic.js';
import * as L from './tt-steps-logic.js';
import { loadMaterial } from './tt-activity.js';

const HERE = new URL(import.meta.url);
const B = () => window.JMBoard || {};
const V = (u) => (B().V ? B().V(u) : u);
const esc = (s) => window.JMUtil.esc(s);
const COLOR = { 1: '#FF3B3B', 2: '#FF8A00', 3: '#D9A400', 4: '#2FA84F', 5: '#2E8BE6', 6: '#7B4FD6', 7: '#C2185B' };   // 교시 색(시간표 창과 같아요)
const DAY_MIN = 10;   // 시계를 한 번 돌리면 지나는 분
let S = null, KIT = null, INST = null, RUN = null, cssP = null;

function ensureCss() {
  if (cssP) return cssP;
  const q = HERE.searchParams.get('v') || window.APP_V, l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = new URL('../css/tt-steps.css', HERE).href.split('?')[0] + (q ? '?v=' + q : ''); document.head.appendChild(l);
  return (cssP = new Promise((ok) => { l.onload = l.onerror = () => ok(); setTimeout(ok, 1500); }));
}

// ───────── 재료: 하루 칸 목록 { list, date, word } ─────────
const offName = (d) => (B().offDay ? B().offDay(d) : d.getDay() % 6 === 0 ? '주말' : '');
/** 하루 일과 칸에 장소와 「바뀌기 전 과목」을 붙여요 */
function listOf(D) {
  const rows = (D.day && D.day.rows) || [];
  return D.blocks.map((b) => {
    const r = rows.find((x) => x.kind === b.kind && (x.period || null) === (b.period || null)) || {};
    return { ...b, place: r.place || '', was: r.source === 'date' && r.neisSubject !== r.subject ? r.neisSubject : '' };
  });
}
async function loadWork(loaded) {
  const M = loaded || await loadMaterial(), at = TT.now(), today = listOf(M.D), f = A.focusFor(today, at, M.off);
  let D = M.D, date = M.off ? M.date : at;
  if (f.mode === 'tomorrow') {   // 수업이 모두 끝났어요 → 다음 학교 가는 날로
    const nx = M.next || (M.cls ? await TT.nextSchoolDay(M.cls, at, { isOffDay: offName }).catch(() => null) : null);
    if (nx) { D = nx.D || await window.JMDay.load(nx.date); date = nx.date; }
    else for (let k = 1; k <= 21; k++) { const d = TT.addDays(at, k); if (!offName(d)) { date = d; break; } }
  }
  const same = f.mode === 'now' || f.mode === 'next' || f.mode === 'first';
  return { list: listOf(D), date, word: same ? '오늘' : L.dayWord(at, date) === '오늘' ? '다음 학교 가는 날' : L.dayWord(at, date), f, same, index: same ? f.index : 0, today, note: M.note || '' };
}

// ───────── 그림 ─────────
const iconImg = (ic) => (ic ? '<img class="cst-pic" src="' + esc(ic.src) + '" data-alt="' + esc(ic.alt || '') + '" data-fallback="' + esc(ic.fallback || '') + '" alt="">' : '');
const pic = (path) => '<img class="cst-pic" src="' + esc(V('img/' + path + '.png')) + '" alt="">';
const svg = (s) => '<svg class="cst-pic" viewBox="0 0 100 100" aria-hidden="true">' + s + '</svg>';
const word = (w) => '<span class="tts-w' + (w.length > 5 ? ' long' : '') + '">' + esc(w) + '</span>';
const face = (b) => iconImg(b.icon) + word(L.nameOf(b));
const card = (html) => '<div class="cst-card">' + html + '</div>';
const Q = '<span class="tts-q">?</span>';
const tag = (b) => '<small style="--c:' + (COLOR[b.period] || '#5F6E7C') + ';--t:' + (b.period && b.period < 6 ? '#1A1A1A' : '#FFF') + '">' + L.tagOf(b) + '</small>';
/** 하루 띠. o = { now:칸 번호, hide:[빈칸], past:지난 칸을 흐리게 } */
function strip(list, o) {
  o = o || {};
  return '<div class="tts-strip" style="--n:' + list.length + '">' + list.map((b, i) => '<div class="tts-cell' + (i === o.now ? ' now' : o.past && i < o.now ? ' past' : '') + '" data-c="' + i + '">' + tag(b) + (o.hide && o.hide.includes(i) ? Q : face(b)) + '</div>').join('') + '</div>';
}
const ITEM = {
  shoes: '<path d="M8 44c10 6 18 4 24-6l14 14c6 6 14 8 20 9 6 1 8 5 8 11H8Z" fill="#3F8FE0"/><path d="M8 72h66v8H12c-3 0-4-3-4-8Z" fill="#FFF" stroke="#B8C4D0" stroke-width="2"/><path d="m34 44-7 6m13 0-7 6m13 0-6 6" stroke="#FFF" stroke-width="4" stroke-linecap="round"/><path d="M42 26c8 5 15 4 20-4l12 12c5 5 11 7 16 8 4 1 5 4 5 9l-20 6" fill="#2A6FBB"/>',
  bottle: '<rect x="38" y="8" width="24" height="16" rx="4" fill="#2A6FBB"/><path d="M34 26h32c6 6 7 12 7 18v40c0 6-4 9-9 9H36c-5 0-9-3-9-9V44c0-6 1-12 7-18Z" fill="#9FDCF5"/><path d="M27 52h46v32c0 6-4 9-9 9H36c-5 0-9-3-9-9Z" fill="#4DB4E6"/><path d="M36 38v44" stroke="#FFF" stroke-width="5" stroke-linecap="round" opacity=".7"/>',
  crayons: '<path d="M20 46V24l7-12 7 12v22Z" fill="#E8463B"/><path d="M36 46V20l7-12 7 12v26Z" fill="#FFC93C"/><path d="M52 46V22l7-12 7 12v24Z" fill="#3FAE63"/><path d="M68 46V26l7-12 7 12v20Z" fill="#3F8FE0"/><rect x="12" y="42" width="76" height="48" rx="8" fill="#F4A63A"/><rect x="24" y="56" width="52" height="20" rx="6" fill="#FFF"/>',
  scissors: '<path d="M30 8 58 62M70 8 42 62" stroke="#9AA8B5" stroke-width="10" stroke-linecap="round"/><circle cx="50" cy="46" r="4" fill="#5F6E7C"/><circle cx="32" cy="76" r="14" fill="none" stroke="#E8463B" stroke-width="9"/><circle cx="68" cy="76" r="14" fill="none" stroke="#E8463B" stroke-width="9"/>',
  apron: '<path d="M36 12c0 18 28 18 28 0" fill="none" stroke="#A34A2A" stroke-width="5"/><path d="M32 16h36l4 26c8 4 14 6 16 8l-6 40H18l-6-40c2-2 8-4 16-8Z" fill="#EF8A5A"/><rect x="32" y="56" width="36" height="22" rx="5" fill="#FFD0B5"/><path d="M50 56v22" stroke="#EF8A5A" stroke-width="3"/>',
  towel: '<path d="M8 14h84" stroke="#8D5529" stroke-width="7" stroke-linecap="round"/><path d="M22 14h56v70H22Z" fill="#8FD3C0"/><path d="M22 58h56M22 68h56" stroke="#FFF" stroke-width="5"/><path d="M26 84v8m12-8v8m12-8v8m12-8v8m12-8v8" stroke="#4FA88F" stroke-width="4" stroke-linecap="round"/>',
  drum: '<path d="m18 10 26 28M82 10 56 38" stroke="#8D5529" stroke-width="6" stroke-linecap="round"/><path d="M12 42v34c0 10 17 18 38 18s38-8 38-18V42Z" fill="#E8463B"/><path d="m14 50 14 34 14-32 8 40 8-40 14 32 14-34" fill="none" stroke="#FFD45C" stroke-width="4" stroke-linejoin="round"/><ellipse cx="50" cy="42" rx="38" ry="15" fill="#FFF4DC" stroke="#C98148" stroke-width="4"/>',
  book: '<path d="M16 14h62c4 0 6 3 6 6v66H22c-5 0-8-4-8-8V18c0-2 1-4 2-4Z" fill="#3F8FE0"/><path d="M22 76h62v10H22c-7 0-7-10 0-10Z" fill="#FFF" stroke="#B8C4D0" stroke-width="2"/><rect x="30" y="28" width="38" height="22" rx="4" fill="#FFF"/><path d="M36 36h26m-26 7h18" stroke="#3F8FE0" stroke-width="4" stroke-linecap="round"/>',
  pencil: '<path d="M12 40h76c4 0 6 3 6 6v28c0 5-4 8-8 8H14c-5 0-8-3-8-8V46c0-3 2-6 6-6Z" fill="#8A63C9"/><path d="M8 56h84" stroke="#FFF" stroke-width="4" stroke-dasharray="6 5"/><rect x="74" y="50" width="8" height="18" rx="3" fill="#FFC93C"/><path d="M26 40V18l6-10 6 10v22Z" fill="#FFC93C"/><path d="M29 13l3-5 3 5Z" fill="#2B2A33"/><path d="M50 40V22l6-10 6 10v18Z" fill="#E8463B"/>',
  swim: '<path d="M34 34c0-26 32-26 32 0" fill="none" stroke="#0878A8" stroke-width="6"/><path d="M18 32h64l8 54c0 4-3 7-7 7H17c-4 0-7-3-7-7Z" fill="#4DB4E6"/><path d="M20 62q8-9 15 0t15 0 15 0 15 0" fill="none" stroke="#FFF" stroke-width="6" stroke-linecap="round"/>'
};
const BAG = '<svg viewBox="0 0 108 100" aria-hidden="true"><path d="M38 22c0-20 32-20 32 0" fill="none" stroke="#9C3A2C" stroke-width="6"/><path d="M20 18h68c8 0 12 6 13 14l5 52c1 8-4 13-11 13H13C6 97 1 92 2 84l5-52c1-8 5-14 13-14Z" fill="#E8604C"/><path d="M7 32c30 10 64 10 94 0l1 10c-32 10-64 10-96 0Z" fill="#B8402F"/><rect x="48" y="34" width="12" height="12" rx="3" fill="#FFD45C"/><path d="M12 54h84l2 32c0 4-3 6-6 6H16c-3 0-6-2-6-6Z" fill="#FFB8A8"/></svg>';
const SAY = [
  ['알겠어요', '<circle cx="50" cy="50" r="40" fill="#FFD45C"/><circle cx="36" cy="44" r="5"/><circle cx="64" cy="44" r="5"/><path d="M32 60q18 16 36 0" fill="none" stroke="#2B2A33" stroke-width="5" stroke-linecap="round"/>'],
  ['놀랐어요', '<circle cx="50" cy="50" r="40" fill="#BFE3F5"/><circle cx="35" cy="42" r="7"/><circle cx="65" cy="42" r="7"/><ellipse cx="50" cy="68" rx="8" ry="10" fill="#D63B30"/>'],
  ['도와주세요', '<path d="M34 92V54L22 40c-4-6 4-11 9-6l7 8V16c0-8 10-8 10 0v18-22c0-8 11-8 11 0v22-16c0-8 10-8 10 0v20-8c0-7 9-7 9 0v34c0 10-4 14-8 20v8Z" fill="#FFD0A8" stroke="#C98148" stroke-width="3"/>']
];
const TODO_PIC = { read: 'places/library', draw: 'subjects/art', move: 'subjects/movement', song: 'subjects/music' };
const doorPic = (place) => { const p = TT.placeIcon(place); return p ? iconImg({ src: p.src, alt: p.alt, fallback: p.fallback }) : word(place); };

/** 이름 카드 보기 묶음. ans 칸은 꼭 넣고 skip 칸 이름은 빼요 */
const names = (list, ans, skip) => L.uniq(list, ans, skip).map((i) => ({ id: i, html: face(list[i]) }));
const strongWord = () => (S.W.same ? '' : S.W.word + ' ');

// ───────── 8단계 ─────────
const PLAY = {
  // 1 지금 카드 찾기: 상황판의 지금 수업과 같은 카드를 찾아요
  async now(r) {
    const l = S.W.list, from = S.W.index, lead = S.W.same ? { now: '지금은', next: '다음은', first: '오늘 첫 시간은' }[S.W.f.mode] : S.W.word + ' 첫 시간은';
    for (const i of L.nowRounds(l.length, from)) {
      const say = (i === from ? lead : '그다음은') + ' ' + A.iy(L.nameOf(l[i]));
      r.area.innerHTML = '<div class="tts-col">' + strip(l, { now: i, past: 1 }) + '<div class="tts-row"><div class="cst-box" style="--c:#FFD45C">' + L.tagOf(l[i]) + '<div class="in">' + card(face(l[i])) + '</div></div><div class="cst-box" style="--c:#C9ECFA">내 카드<div class="in tts-to">' + Q + '</div></div></div></div>';
      r.ask(say + '. 같은 카드를 찾아요');
      await r.pick(names(l, i), i, () => r.$('.tts-to'));
      r.$('.tts-to').innerHTML = card(face(l[i])); r.$('.tts-to .cst-card').classList.add('pop'); r.tray.innerHTML = ''; r.ask('맞아요. ' + say); await r.wait(1500);
    }
    r.done('시간표 카드를 모두 찾았어요');
  },
  // 2 먼저 · 다음: 시간이 줄어들고, 끝난 카드는 끝 주머니로 가고, 다음 카드를 찾아요
  async first(r) {
    const l = S.W.list, end = [], s = L.firstStart(l.length, S.W.index);
    const draw = (a, b) => {
      r.area.innerHTML = '<div class="tts-row"><div class="cst-box" style="--c:#FFD45C">먼저<div class="tts-bar"><i></i></div><div class="in tts-first">' + (a == null ? Q : '<button type="button" class="cst-card">' + face(l[a]) + '</button>') + '</div></div><div class="cst-box" style="--c:#C9ECFA">다음<div class="in">' + (l[b] ? card(face(l[b])) : '') +
        '</div></div><div class="cst-box end" style="--c:#DCD3E8">끝<div class="in">' + end.map((i) => card(face(l[i]))).join('') + '</div></div></div>';
      r.tray.innerHTML = '';
    };
    for (let i = s; i < l.length - 1 && i < s + 3; i++) {
      draw(i, i + 1); r.ask((i === s ? strongWord() : '') + '먼저 ' + L.nameOf(l[i]) + ', 다음은 ' + L.nameOf(l[i + 1]));
      const c = r.$('.tts-first button'), bar = r.$('.tts-bar i');
      await r.anim(bar, [{ transform: 'none' }, { transform: 'scaleX(0)' }], { duration: 3200 }); bar.style.transform = 'scaleX(0)';
      r.ask(L.iga(L.nameOf(l[i])) + ' 끝났어요. 끝 주머니에 넣어요'); c.classList.add('hint'); await r.tap(c); await r.fly(c, r.$('.end .in')); end.push(i); draw(null, i + 1);
      r.ask('이제 무엇을 할까요?'); await r.pick(names(l, i + 1, L.nameOf(l[i]) === L.nameOf(l[i + 1]) ? [] : [i]), i + 1, () => r.$('.tts-first'));
    }
    draw(null, -1); r.done('하나씩 끝내고 다음으로 갔어요');
  },
  // 3 오늘 시간표 세우기: 빈칸을 채워 하루를 이어요. 보기 3장이면 본보기를 외워서 해요
  async order(r) {
    const l = S.W.list, left = L.missing(l, r.n), model = r.n === 3 ? '' : '<div class="tts-model">' + strip(l) + '</div>';
    if (r.n === 3) {
      r.area.innerHTML = strip(l); r.ask(S.W.word + ' 시간표를 잘 봐 두세요'); r.tray.innerHTML = '<button type="button" class="cst-big">다 봤어요</button>'; await r.tap(r.$('.cst-big'));
    }
    const draw = () => { r.area.innerHTML = '<div class="tts-col">' + model + '<div class="tts-mine">' + strip(l, { now: left[0], hide: left }) + '</div></div>'; };
    while (left.length) {
      const i = left[0], t = l[i]; draw();
      r.ask(t.kind === 'class' ? A.eun(L.tagOf(t)) + ' 무엇일까요?' : (i ? L.nameOf(l[i - 1]) + ' 다음은' : '맨 처음은') + ' 무엇일까요?');
      await r.pick(names(l, i), i, () => r.all('.tts-mine .tts-cell')[i]); left.shift();
    }
    draw(); r.tray.innerHTML = ''; r.ask(S.W.word + ' 시간표를 읽어요', l.map(L.nameOf).join(', '));
    for (const c of r.all('.tts-mine .tts-cell')) { c.classList.add('now', 'pop'); await r.wait(600); c.classList.remove('now'); }
    r.done(S.W.word + ' 하루가 한 줄로 이어졌어요');
  },
  // 4 어디로 갈까: 수업하는 교실 문을 눌러 정이·무니와 걸어가요
  async place(r) {
    const l = S.W.list;
    for (const g of L.placeRounds(l, S.W.index)) {
      const doors = [g.place].concat(g.others.slice(0, r.n - 1)).sort(() => Math.random() - .5);
      r.area.innerHTML = '<div class="tts-hall">' + doors.map((p) => '<button type="button" class="tts-door" data-p="' + esc(p) + '"><span>' + esc(p) + '</span><i>' + doorPic(p) + '</i></button>').join('') + '<img class="tts-mu" src="' + esc(V('img/mascot/mascot_idle.png')) + '" alt=""></div>';
      r.tray.innerHTML = card(face(l[g.i])); r.ask(L.tagOf(l[g.i]) + ' ' + L.nameOf(l[g.i]) + '. 어디로 갈까요?');
      const all = r.all('.tts-door'), good = all.find((b) => b.dataset.p === g.place); let over = false;
      r.help(() => { if (!over) good.classList.add('hint'); });
      await new Promise((ok) => all.forEach((b) => { b.onclick = () => {
        if (over) return;
        if (b !== good) { r.miss++; r.nope(b); r.glow(good); r.say('다시 볼까요'); return; }
        over = true; b.classList.remove('hint'); const h = r.$('.tts-hall').getBoundingClientRect(), q = b.getBoundingClientRect(), mu = r.$('.tts-mu');
        mu.style.transform = 'translateX(' + (q.left - h.left + q.width / 2 - mu.offsetWidth / 2) + 'px)'; r.wait(1150).then(ok);
      }; }));
      r.chime(); good.classList.add('open', 'pop'); r.ask(L.ro(g.place) + ' 왔어요'); await r.wait(1500);
    }
    r.done('갈 곳을 모두 찾아갔어요');
  },
  // 5 무엇을 챙길까: 수업에 맞는 준비물을 가방에 넣어요. 준비물은 선생님이 바꿀 수 있어요
  async bag(r) {
    const l = S.W.list, rounds = L.bagRounds(l, L.load().bag);
    const label = (k, b) => (k === 'book' && b.subject ? b.subject + ' 책' : L.ITEMS[k]);
    for (const { i, need } of rounds) {
      const b = l[i], want = r.n === 3 ? need.slice() : [need[0]], got = [], oth = Object.keys(L.ITEMS).filter((k) => !need.includes(k)).sort(() => Math.random() - .5).slice(0, r.n === 3 ? 2 : r.n - 1);
      r.area.innerHTML = '<div class="tts-row mid">' + card(tag(b) + face(b)) + '<div class="tts-bag">' + BAG + '</div></div>';
      r.tray.innerHTML = want.concat(oth).sort(() => Math.random() - .5).map((k) => '<button type="button" class="cst-card" data-k="' + k + '">' + svg(ITEM[k]) + esc(label(k, b)) + '</button>').join('') + '<button type="button" class="tts-edit">준비물 바꾸기</button>';
      r.$('.tts-edit').onclick = () => editBag(r, b);
      r.ask(L.nameOf(b) + ' 시간에 ' + (want.length > 1 ? '두 가지를' : '무엇을') + ' 챙길까요?');
      const show = () => { r.all('[data-k]').forEach((x) => x.classList.toggle('hint', want.includes(x.dataset.k) && !got.includes(x.dataset.k))); };
      r.help(() => { if (got.length < want.length) show(); });
      await new Promise((ok) => r.all('[data-k]').forEach((x) => { x.onclick = () => {
        const k = x.dataset.k; if (got.includes(k)) return;
        if (!want.includes(k)) { r.miss++; r.helped = true; r.nope(x); show(); r.say('다시 볼까요'); return; }
        got.push(k); r.chime(); r.fly(x, r.$('.tts-bag')).then(() => { x.style.visibility = 'hidden'; r.$('.tts-bag').insertAdjacentHTML('beforeend', svg(ITEM[k])); r.say(label(k, b)); if (got.length === want.length) ok(); });
      }; }));
      r.$('.tts-bag').classList.add('pop'); r.ask(L.nameOf(b) + ' 준비 끝!'); await r.wait(1500);
    }
    r.done('준비물을 스스로 챙겼어요');
  },
  // 6 시간표가 바뀌었어요: 노란 「바뀜」 카드를 눌러 새 수업을 확인하고, 마음을 말해요
  async change(r) {
    const l = S.W.list.slice(), C = L.changes(l, r.n), real = C.length && C[0].real, sub = (name) => ({ kind: 'class', subject: name, icon: TT.subjectIcon(name) });
    if (!C.length) { r.done('과목이 있는 시간표가 오면 해 볼 수 있어요'); return; }
    C.forEach((c) => { l[c.i] = { ...l[c.i], ...sub(c.from) }; });
    if (!real) { r.area.innerHTML = strip(l); r.ask('연습이에요. 시간표가 바뀌면 이렇게 보여요'); await r.wait(2600); }
    for (const c of C) {
      r.area.innerHTML = '<div class="tts-col">' + strip(l) + '<div class="tts-later">이제 안 해요<span></span></div></div>'; r.tray.innerHTML = '';
      const cell = r.$('[data-c="' + c.i + '"]'), late = r.$('.tts-later span'); cell.insertAdjacentHTML('beforeend', '<button type="button" class="tts-sw hint">바뀜</button>');
      r.ask('노란 「바뀜」 카드가 있어요. 눌러 봐요'); await r.tap(r.$('.tts-sw')); r.$('.tts-sw').remove(); r.ask(c.why); await r.wait(1200);
      await r.fly(cell.querySelector('.cst-pic'), late); late.innerHTML = face(sub(c.from)); l[c.i] = { ...l[c.i], ...sub(c.to) };
      cell.innerHTML = tag(l[c.i]) + face(l[c.i]); cell.classList.add('now', 'pop'); await r.wait(1200);
      r.ask(A.eun(L.tagOf(l[c.i])) + ' 이제 무엇일까요?');
      await r.pick(names([l[c.i], sub(c.from)].concat(l), 0), 0, () => cell);
    }
    r.ask('바뀌었을 때 뭐라고 말할까요? 모두 좋은 말이에요');
    r.tray.innerHTML = SAY.map(([t, p]) => '<button type="button" class="cst-card" data-t="' + t + '">' + svg(p) + t + '</button>').join('');
    const t = await new Promise((ok) => r.all('[data-t]').forEach((b) => { b.onclick = () => ok(b.dataset.t); }));
    r.done('「' + t + '」 하고 말했어요. 바뀌어도 괜찮아요');
  },
  // 7 시계와 시간표: 시계를 10분씩 돌려 다음 수업 종을 기다려요
  async clock(r) {
    const l = S.W.list, ang = (i, R, y) => { const a = (i + 1) * Math.PI / 6; return 'x="' + (100 + R * Math.sin(a)).toFixed(1) + '" y="' + (y - R * Math.cos(a)).toFixed(1) + '"'; };
    r.area.innerHTML = '<div class="tts-row mid ck"><svg class="tts-clock" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="95" fill="#FFF" stroke="#0878A8" stroke-width="9"/>' + Array.from({ length: 12 }, (_, i) => '<text ' + ang(i, 72, 108) + ' text-anchor="middle" font-size="23" fill="#2B2A33">' + (i + 1) + '</text>').join('') +
      '<line class="h" x1="100" y1="100" x2="100" y2="58" stroke="#2B2A33" stroke-width="9" stroke-linecap="round"/><line class="m" x1="100" y1="100" x2="100" y2="34" stroke="#D63B30" stroke-width="6" stroke-linecap="round"/><circle cx="100" cy="100" r="7" fill="#2B2A33"/></svg><div class="tts-list" style="--n:' + l.length + '">' +
      l.map((b) => '<div><span>' + Math.floor(b.startMin / 60) + ':' + String(b.startMin % 60).padStart(2, '0') + '</span>' + iconImg(b.icon) + '<span>' + (b.kind === 'class' ? L.tagOf(b) + (b.subject ? ' ' : '') + esc(b.subject || '') : esc(L.nameOf(b))) + '</span></div>').join('') + '</div></div>';
    const set = (m) => { r.$('.tts-clock .h').style.transform = 'rotate(' + m / 2 + 'deg)'; r.$('.tts-clock .m').style.transform = 'rotate(' + m * 6 + 'deg)'; const k = L.blockAt(l, m); r.all('.tts-list div').forEach((e, i) => e.classList.toggle('now', i === k)); };
    for (const g of L.clockRounds(l, S.W.index)) {
      let m = g.start; const nm = L.nameOf(l[g.i]); set(m);
      while (m < g.goal) {
        r.ask((r.n < 3 ? '지금은 ' + L.hm(m) + '. ' : '') + nm + ' 시작까지 시계를 돌려요'); r.tray.innerHTML = '<button type="button" class="cst-big next">' + DAY_MIN + '분 지나요</button>';
        await r.tap(r.$('.cst-big')); m += DAY_MIN; set(m); await r.wait(450);
      }
      r.chime(); r.$('.tts-clock').classList.remove('pop'); void r.$('.tts-clock').getBoundingClientRect(); r.$('.tts-clock').classList.add('pop');
      if (r.n === 3) { r.ask('종이 울렸어요. 지금 몇 시 몇 분일까요?'); await r.pick([m, m - 60, m + 20, m - 30].map((x) => ({ id: x, html: L.hm(x) })), m, () => r.$('.tts-clock')); }
      else { r.ask(L.hm(m) + ', 종이 울렸어요. 무슨 시간일까요?'); await r.pick(names(l, g.i), g.i, () => r.all('.tts-list div')[g.i]); }
      r.tray.innerHTML = ''; r.ask(L.hm(m) + ', ' + nm + ' 시간이에요'); await r.wait(1500);
    }
    r.done('시계를 보고 수업 시작을 알았어요');
  },
  // 8 내 하루 계획: 남는 시간에 할 일을 정하고, 그날 다시 열면 「했어요」 도장을 찍어요(정답이 없어요)
  async plan(r) {
    const today = TT.ymd(S.at), P = L.planState(L.load().plan, today, TT.ymd(S.W.date)), name = Object.fromEntries(L.TODO); let sel = L.TODO[0][0];
    const keep = (date) => L.save({ plan: { date, put: P.put, ok: P.ok } });
    const slots = () => '<div class="tts-plan">' + L.SLOTS.map(([s, t]) => '<button type="button" data-s="' + s + '" class="' + (P.put[s] ? 'has' : '') + '"' + (P.check && !P.put[s] ? ' disabled' : '') + '>' + t + (P.put[s] ? pic(TODO_PIC[P.put[s]]) + name[P.put[s]] : '') + (P.check && P.ok[s] ? '<span class="tts-stamp">했어요</span>' : '') + '</button>').join('') + '</div>';
    const make = () => {
      P.check = false; r.area.innerHTML = slots(); let busy = false;
      r.tray.innerHTML = L.TODO.map(([k, t]) => '<button type="button" class="cst-card' + (k === sel ? ' sel' : '') + '" data-o="' + k + '" aria-pressed="' + (k === sel) + '">' + pic(TODO_PIC[k]) + t + '</button>').join('') + (Object.keys(P.put).length ? '<button type="button" class="cst-big">다 정했어요</button>' : '');
      r.all('.tts-plan button').forEach((b) => { b.onclick = () => {
        const s = b.dataset.s; if (busy) return; if (P.put[s] === sel) { delete P.put[s]; delete P.ok[s]; make(); return; }
        busy = true; r.fly(r.$('[data-o="' + sel + '"]'), b).then(() => { P.put[s] = sel; delete P.ok[s]; make(); r.ask(dict[s] + '에 ' + name[sel] + '. 또 골라요'); });
      }; });
      r.all('[data-o]').forEach((b) => { b.onclick = () => { if (!busy) { sel = b.dataset.o; make(); r.say(name[sel]); } }; });
      const ok = r.$('.cst-big'); if (ok) ok.onclick = () => { if (busy) return; keep(P.date); r.all('.tts-plan button').forEach((b) => { b.onclick = null; }); r.done(S.W.word + ' ' + L.SLOTS.filter(([s]) => P.put[s]).map(([s, t]) => t + '에 ' + name[P.put[s]]).join(', ')); };
    };
    const dict = Object.fromEntries(L.SLOTS);
    const check = () => {
      r.area.innerHTML = slots(); r.tray.innerHTML = '<button type="button" class="cst-big">확인 끝</button><button type="button" class="tts-edit">계획 새로 짜기</button>';
      r.all('.tts-plan .has').forEach((b) => { b.onclick = () => { const s = b.dataset.s; if (P.ok[s]) delete P.ok[s]; else { P.ok[s] = 1; r.chime(); } keep(today); check(); }; });
      r.$('.cst-big').onclick = () => { const c = Object.keys(P.ok).length; r.all('.tts-plan button').forEach((b) => { b.onclick = null; }); r.done(c ? '내가 정한 일을 ' + c + '가지 했어요' : '오늘 못 한 일은 다음에 해도 괜찮아요'); };
      r.$('.tts-edit').onclick = () => { if (P.date !== today) { P.put = {}; } P.ok = {}; make(); r.ask('하고 싶은 일을 고르고, 할 때를 눌러요'); };
    };
    if (P.check) { check(); r.ask('오늘 내가 정한 일이에요. 한 일을 눌러 도장을 찍어요'); } else { make(); r.ask('하고 싶은 일을 고르고, 할 때를 눌러요'); }
  }
};
/** 선생님: 이 과목의 준비물 두 개까지 고르기(이 기기에만) */
function editBag(r, b) {
  const goTo = r.cx.goTo; r.stop(); r.dead = true;
  let set = L.bagOf(b.icon && b.icon.slug, b.subject, L.load().bag).slice();
  const draw = () => {
    r.$('.cst-ask').textContent = L.nameOf(b) + ' 준비물을 두 가지까지 골라요';
    r.area.innerHTML = '<div class="tts-items">' + Object.keys(L.ITEMS).map((k) => '<button type="button" class="cst-card' + (set.includes(k) ? ' sel' : '') + '" data-k="' + k + '" aria-pressed="' + set.includes(k) + '">' + svg(ITEM[k]) + L.ITEMS[k] + '</button>').join('') + '</div>';
    r.tray.innerHTML = '<button type="button" class="cst-big">이대로 할래요</button>';
    r.all('[data-k]').forEach((x) => { x.onclick = () => { const k = x.dataset.k; if (!set.includes(k)) set = set.concat(k).slice(-2); else if (set.length > 1) set = set.filter((y) => y !== k); draw(); }; });
    r.$('.cst-big').onclick = () => { L.save({ bag: Object.assign({}, L.load().bag, { [b.subject]: set }) }); goTo(5); };
  };
  draw();
}

// ───────── 공통 틀에 얹기 ─────────
const kl = () => window.JMLevelKit.logic;
const speak = (t) => { if (B().speak) B().speak(t); }, chime = () => { if (B().chime) B().chime(); };
const CX = { id: L.KIT_ID, steps: L.STEPS, load: L.load, save: L.save, goTo: (n) => { if (INST) INST.goTo(n); }, again() {}, day: () => kl().ymd(S.at) };
function start(host, step) {
  if (RUN) RUN.stop();
  RUN = new window.JMCalSteps.Run(host, step, CX); RUN.say = speak; RUN.chime = chime;
  if (S.W.note) RUN.$('.cst-top').insertAdjacentHTML('afterend', '<p class="tts-note">' + esc(S.W.note) + '</p>');
  if (S.W.list.length < 2) { RUN.ask('시간표를 먼저 확인해 주세요'); return; }
  PLAY[L.STEPS[step - 1].id](RUN).catch((e) => console.warn('[시간표 활동]', e));
}
function spec() {
  return {
    id: L.KIT_ID, name: '시간표 활동', rememberPick: true, pickLabel: '단계 바꾸기', demo: false,   // 시범 대신 놀이 안에서 반짝 도움을 줘요
    levels: L.STEPS.map((s) => ({ id: s.id, name: s.name, icon: L.groupOf(s.n).icon })),
    today: () => ({ date: kl().ymd(S.at), dateText: '오늘 ' + A.dateText(S.at) }),
    stimulus() { const t = A.stimulusLine(S.W.f, S.W.today, S.at, S.W.date) + (S.W.f.mode === 'tomorrow' ? ' · ' + S.W.word + ' 시간표로 해요' : ''); return { text: t, say: t.replace(/^오늘 /, '오늘은 ').replace(/ · /g, '. ') }; },
    buildQuestion: () => ({ options: [], prompt: ' ' }),   // 문제 말은 놀이가 직접 해요
    onStage(el, q, st) { start(el, st.level); },
    speak, chime,
    onClose() { if (RUN) RUN.stop(); RUN = null; }
  };
}
/** 단계 고르는 창에 「지금 하기 좋아요」 표시(고르는 것은 선생님과 학생이에요) */
function markTip() { const n = L.tipStep(S.W.today, S.W.f), b = INST.root.querySelectorAll('.lk-picker .lk-lv')[n - 1]; if (b && !b.querySelector('.tts-tip')) b.insertAdjacentHTML('beforeend', '<em class="tts-tip">지금 하기 좋아요</em>'); }

/** opts: { level:1~8, loaded(점검용 재료) } */
export async function openSteps(opts) {
  opts = opts || {};
  document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'timetable_activity', detail: 'open-level' } }));
  const [W] = await Promise.all([loadWork(opts.loaded), ensureCss()]);
  if (INST && INST.root && INST.root.parentNode) INST.close();
  S = { W, at: TT.now() };
  const want = L.clampStep(opts.level), rec = L.save(want ? { level: want } : {});
  if (!KIT) KIT = window.JMLevelKit.create(spec());
  INST = KIT.open(null, {}); const root = INST.root; root.classList.add('cst-root', 'tts-root');
  root.addEventListener('error', (e) => { const im = e.target; if (im && im.tagName === 'IMG' && im.dataset.fallback) TT.iconOnError(im); }, true);
  root.addEventListener('click', (e) => { if (e.target.closest('[data-a="pick"]')) markTip(); });
  if (!L.clampStep(rec.level)) { const p = root.querySelector('[data-a="pick"]'); if (p) p.click(); }   // 처음에는 큰 단추로 단계부터 골라요
  return INST;
}
addEventListener('jm-class-change', () => {
  if (!S || !INST || INST.state.closed) return;
  loadWork().then((W) => { if (INST && !INST.state.closed) { S.W = W; S.at = TT.now(); INST.goTo(INST.state.level); } }).catch(() => {});
});
/** 점검·시험용 */
export function _state() { return S ? { step: INST && INST.state.level, word: S.W.word, mode: S.W.f.mode, names: S.W.list.map(L.nameOf) } : null; }
