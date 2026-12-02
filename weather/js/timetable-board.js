/*
 * timetable-board.js — 상황판(/weather/)의 '오늘 우리 반 시간표' 팝업 · 설정 메뉴 '우리 반' · 첫 설정 권하기 (ES module)
 * app.js 가 window.JMBoard(모달·음성·시계·쉬는 날)를 내주고, 이 모듈은 window.JMTT 를 내줘요.
 *   JMTT.openPopup()    하단 바 '시간표'
 *   JMTT.openSetup()    오른쪽 네온 간판 · 설정 '우리 반 바꾸기'
 *   JMTT.nowRow(d)      네온 간판용 지금 줄(캐시만) → { cls, row } | null
 */
import * as TT from './timetable-core.js';
import * as UI from './timetable-ui.js';

const B = () => window.JMBoard || {};
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const RAINBOW = { 1: '#FF3B3B', 2: '#FF8A00', 3: '#D9A400', 4: '#2FA84F', 5: '#2E8BE6', 6: '#7B4FD6', 7: '#C2185B', 8: '#5A5A5A' };
const X_SVG = '<svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="#404040" stroke-width="3.4" stroke-linecap="round"/></svg>';
const host = () => $('ui') || document.body;
const opts = () => ({ isOffDay: (d) => (B().offDay ? B().offDay(d) : (d.getDay() % 6 === 0 ? '주말' : '')) });

TT.setClock(() => (B().now ? B().now() : new Date()));   // 상황판의 ?date= ?time= 점검값도 같이 따라가요

// ───────── 팝업 ─────────
function iconImg(ic) { return ic ? '<img class="tt-ic" src="' + esc(ic.src) + '" data-alt="' + esc(ic.alt || '') + '" data-fallback="' + esc(ic.fallback) + '" alt="">' : '<span class="tt-ic tt-ic-empty"></span>'; }
function rowHTML(r) {
  const lunch = r.kind === 'lunch';
  const tag = r.state === 'now' ? '<span class="tt-tag now">지금</span>' : r.state === 'next' ? '<span class="tt-tag next">다음</span>' : '';
  const num = lunch ? '<span class="tt-n lunch">점심</span>' : '<span class="tt-n" style="color:' + (RAINBOW[r.period] || '#404040') + '">' + r.period + '</span><span class="tt-u">교시</span>';
  return '<div class="tt-row ' + (lunch ? 'lunch ' : '') + (r.state || '') + (r.icon && r.icon.border === 'green' ? ' green' : '') + (r.edited ? ' edited' : '') + '"' + (r.edited && r.neisSubject && r.neisSubject !== r.subject ? ' title="나이스: ' + esc(r.neisSubject) + ' → 고침: ' + esc(r.subject) + '"' : '') + '>' +
    '<span class="tt-num">' + num + '</span>' + iconImg(r.icon) +
    '<span class="tt-name">' + esc(lunch ? '점심' : (r.subject || '—')) + (r.place ? '<span class="tt-place">' + (r.placeIcon ? '<img src="' + esc(r.placeIcon.src) + '" data-alt="' + esc(r.placeIcon.alt || '') + '" data-fallback="' + esc(r.placeIcon.fallback) + '" alt="">' : '') + esc(r.place) + '</span>' : '') + '</span>' +
    '<span class="tt-time">' + r.start + ' ~ ' + r.end + '</span>' + tag + '</div>';
}
function bubbleHTML(day, rows, at) {
  const ph = TT.dayPhase(rows, at), cur = TT.currentPeriod(rows, at), nx = TT.nextPeriod(rows, at);
  let t = '';
  if (ph === 'class' && cur) t = '지금은<br><b>' + esc(cur.subject) + '</b> 시간!';
  else if (ph === 'lunch') t = '지금은<br><b>점심</b> 시간!';
  else if (ph === 'break' && nx) t = '다음은<br><b>' + esc(nx.subject) + '</b> 시간!';
  else if (ph === 'before' && nx) t = '오늘 첫 시간은<br><b>' + esc(nx.subject) + '</b>!';
  else if (ph === 'after') t = '오늘도<br><b>수고했어요!</b>';
  if (!t) return '';
  return '<div class="tt-bubble" aria-hidden="true"><div class="tt-say">' + t + '</div><img src="' + ((window.JMDaily && JMDaily.poseUrl) ? JMDaily.poseUrl() : 'img/mascot/mascot_idle.png') + '" alt=""></div>';
}
let lastSpeech = '';
async function openPopup() {
  const cls = TT.getClass();
  if (!cls) { openSetup({ then: openPopup }); return; }
  const at = TT.now();
  const H = (title) => '<div class="tt-head"><div class="tt-title"><span class="np-tag tt-plate">' + esc(TT.formatClassLabel(cls)) + '</span>' + (cls.nickname ? ' <span class="tt-nick">' + esc(cls.nickname) + '</span>' : '') + ' <span class="tt-dot">·</span> <span class="tt-date">' + esc(title) + '</span></div><button type="button" class="tt-x m-x" data-close aria-label="닫기">' + X_SVG + '</button></div>';
  const ck = encodeURIComponent(TT.classKey(cls));
  const foot = '<div class="tt-foot"><a class="tt-more" href="../timetable/?from=board&amp;cls=' + ck + '">이번 주 시간표 보기</a><div class="tt-links"><button type="button" class="tt-change" data-tt="bundle">활동·학습지·PPT</button><a class="tt-change" href="../timetable/?from=board&amp;edit=1&amp;cls=' + ck + '">시간표 고치기</a><button type="button" class="tt-change" data-tt="change">반 바꾸기</button></div></div>';
  B().openModal(H(TT.dateLabel(at)) + '<div class="tt-loading">시간표를 불러오는 중…</div>' + foot, { name: 'timetable', cls: 'tt-box', width: 800, label: '오늘 우리 반 시간표' });
  bindBox();
  const day = await TT.getDay(cls, at, opts());
  if (B().modalName && B().modalName() !== 'timetable') return; // 그새 닫았으면
  let body = '', say = '';
  if (day.off || day.empty) {
    const next = await TT.nextSchoolDay(cls, at, opts());
    const restTitle = day.off ? '오늘은 쉬는 날' : (day.source === 'error' ? '시간표를 받지 못했어요' : '오늘 시간표가 아직 없어요');
    const restSub = day.off ? (day.off === '주말' ? '주말이에요. 푹 쉬어요!' : day.off + '이에요.') : (day.source === 'error' ? '인터넷 연결을 확인해 주세요.' : (cls.course === '전공과' ? '설정 › 시간표 직접 입력에서 넣을 수 있어요.' : '나이스에 시간표가 올라오면 보여요.'));
    body = '<div class="tt-rest"><img src="' + ((window.JMDaily && JMDaily.poseUrl) ? JMDaily.poseUrl() : 'img/mascot/mascot_idle.png') + '" alt="정이와 무니"><div><div class="t1">' + esc(restTitle) + '</div><div class="t2">' + esc(restSub) + '</div></div></div>';
    if (next) {
      const first = next.rows.filter((r) => r.kind === 'class').slice(0, 3).map((r) => Object.assign({}, r, { state: 'later' }));
      body += '<div class="tt-nextday">다음 학교 가는 날 · <b>' + esc(TT.dateLabel(next.date)) + '</b></div><div class="tt-rows">' + first.map(rowHTML).join('') + '</div>';
      say = (day.off ? '오늘은 쉬는 날이에요. ' : restTitle + '. ') + '다음 학교 가는 날은 ' + TT.dateLabel(next.date) + '이에요. 첫 시간은 ' + (first[0] ? first[0].subject : '') + '이에요.';
    } else say = restTitle + '.';
  } else {
    const rows = TT.markRows(day.rows, at, day.date);
    const ph = TT.dayPhase(rows, at);
    body = (ph === 'after' ? '<div class="tt-banner">오늘 수업이 끝났어요</div>' : '') + (day.stale ? '<div class="tt-stale">인터넷이 안 돼서 저장해 둔 시간표를 보여 줘요</div>' : '') +
      '<div class="tt-rows">' + rows.map(rowHTML).join('') + '</div>' + bubbleHTML(day, rows, at);
    say = TT.speechFor(day, at);
  }
  const box = $('modalBox'); if (!box) return;
  const ld = box.querySelector('.tt-loading'); if (!ld) return;
  ld.outerHTML = body;
  box.querySelectorAll('img[data-fallback]').forEach((im) => im.addEventListener('error', () => TT.iconOnError(im)));
  const nowRow = box.querySelector('.tt-row.now'); if (nowRow) nowRow.scrollIntoView({ block: 'nearest' });
  lastSpeech = say;
  if (say && B().sayOn && B().sayOn()) setTimeout(() => B().speak(say), 900);
}
function bindBox() {
  const box = $('modalBox'); if (!box) return;
  box.querySelector('[data-tt="bundle"]').addEventListener('click', () => { if (window.JMBundle) JMBundle.open('time'); });
  box.querySelector('[data-tt="change"]').addEventListener('click', () => { B().closeModal(); openSetup({ then: openPopup }); });
}

// ───────── 우리 반 고르기 ─────────
function openSetup(o) {
  o = o || {};
  if (B().closeModal && B().modalName && B().modalName()) B().closeModal();
  UI.openWizard({
    host: host(),
    onPick: () => { if (B().chime) B().chime(); },
    onSave: (c) => {
      afterClassChange();
      if (B().speak) B().speak(TT.classSpoken(c) + '으로 저장했어요');
      if (o.then) setTimeout(o.then, 1200);
    }
  });
}
function afterClassChange() {
  if (B().courseChanged) B().courseChanged();   // 설정 메뉴 '과정'·네온 간판·정문 소식 다시
  renderSetRow();
  warm();
}

// ───────── 설정 메뉴 '우리 반' 줄 ─────────
function buildSetRow() {
  const anchor = document.querySelector('#sndMenu .nv-course'); if (!anchor || $('ttSet')) return;
  const el = document.createElement('div'); el.id = 'ttSet'; el.className = 'tt-set';
  el.innerHTML = '<div class="nv-sec">우리 반 <small>시간표</small></div><div class="tt-set-row"><span id="ttSetName" class="tt-set-name"></span><button type="button" id="ttSetChange" class="tt-set-btn">우리 반 바꾸기</button></div>' +
    '<div class="tt-set-row"><button type="button" id="ttSetPlaces" class="tt-set-btn red">장소 카드 고르기</button><button type="button" id="ttSetManual" class="tt-set-btn" hidden>시간표 직접 입력</button></div>';
  anchor.insertAdjacentElement('afterend', el);
  $('ttSetChange').addEventListener('click', () => openSetup());
  $('ttSetPlaces').addEventListener('click', () => { const c = TT.getClass(); if (!c) { openSetup(); return; } UI.openPlacePicker({ host: host(), cls: c, onChange: () => { if (B().chime) B().chime(); } }); });
  $('ttSetManual').addEventListener('click', () => { const c = TT.getClass(); if (c) UI.openManualEditor({ host: host(), cls: c, onSave: () => { warm(); if (B().chime) B().chime(); } }); });
  const sel = $('nvCourse'); if (sel) sel.addEventListener('change', () => setTimeout(renderSetRow, 0));
  renderSetRow();
}
function renderSetRow() {
  const n = $('ttSetName'); if (!n) return;
  const c = TT.getClass();
  if (c) n.innerHTML = '<span class="np-tag">' + esc(TT.formatClassLabel(c)) + '</span>' + (c.nickname ? ' ' + esc(c.nickname) : ''); else n.textContent = '아직 안 골랐어요';
  n.classList.toggle('none', !c);
  $('ttSetManual').hidden = !(c && c.course === '전공과');
}

// ───────── 처음 켰을 때 살짝 권하기(건너뛸 수 있어요) ─────────
function nudge() {
  if (TT.getClass() || TT.nudgeSkipped() || new URLSearchParams(location.search).get('nudge') === '0') return;
  const n2 = $('neon2'); if (!n2) return;
  const el = document.createElement('div'); el.className = 'tt-nudge'; el.setAttribute('role', 'status');
  el.innerHTML = '<span>이 교실은 어느 반인가요?</span><button type="button" data-a="go">고르기</button><button type="button" data-a="later" class="later">나중에</button>';
  const left = parseFloat(n2.style.left) || 1100, top = (parseFloat(n2.style.top) || 170) + (parseFloat(n2.style.height) || 70) + 10;
  el.style.left = (left + (parseFloat(n2.style.width) || 300) / 2) + 'px'; el.style.top = top + 'px';
  host().appendChild(el);
  const done = () => { el.remove(); clearTimeout(t); };
  const t = setTimeout(done, 30000);
  el.addEventListener('click', (e) => { const a = e.target.closest('button'); if (!a) return; if (a.dataset.a === 'later') TT.skipNudge(); else openSetup(); done(); });
  TT.onClassChange((c) => { if (c) done(); });
}

// ───────── 자료 미리 받기(네온 간판 지금 과목용) ─────────
async function warm() {
  const c = TT.getClass(); if (!c) return;
  try { await TT.getDay(c, TT.now(), opts()); } catch (e) {}
  if (B().refreshNeon) B().refreshNeon();
}

window.JMTT = {
  openPopup, openSetup,
  nowRow: (d) => { try { return TT.currentRowSync(d); } catch (e) { return null; } },
  lastSpeech: () => lastSpeech,
  core: TT, ui: UI
};
TT.onClassChange(() => { renderSetRow(); if (B().refreshNeon) B().refreshNeon(); });
// 시간표가 바뀌면(고치기·장소·직접 입력, 다른 탭의 시간표 페이지 포함) 네온 간판과 열린 팝업을 바로 새로
let reT = 0;
function onTTChanged() { clearTimeout(reT); reT = setTimeout(() => { if (B().refreshNeon) B().refreshNeon(); if (B().modalName && B().modalName() === 'timetable') openPopup(); }, 150); }
TT.onTimetableChange(onTTChanged);
addEventListener('storage', (e) => { if (e.key && /^jm-weather\.tt\.(ovr|places|manual|week)\./.test(e.key)) onTTChanged(); });

function init() {
  buildSetRow();
  warm();
  setInterval(() => { if (!document.hidden) warm(); }, 30 * 60000);
  setTimeout(nudge, 4000);
  const q = new URLSearchParams(location.search);   // 점검용: ?tt=popup | setup | places | manual
  const tt = q.get('tt');
  if (tt) setTimeout(() => {
    if (tt === 'popup') openPopup(); else if (tt === 'setup') openSetup();
    else if (tt === 'places') UI.openPlacePicker({ host: host() }); else if (tt === 'manual') UI.openManualEditor({ host: host() });
  }, 1500);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
