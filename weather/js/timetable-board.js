/*
 * timetable-board.js — 상황판(/weather/)의 '오늘 우리 반 시간표' 팝업 · 설정 메뉴 '우리 반' · 첫 설정 권하기 (ES module)
 * app.js 가 window.JMBoard(모달·음성·시계·쉬는 날)를 내주고, 이 모듈은 window.JMTT 를 내줘요.
 *   JMTT.openPopup()    하단 바 '시간표'
 *   JMTT.openNeon()     오른쪽 네온 간판(시각·교시): 반(또는 교과)이 있으면 바로 오늘 시간표 · 없으면 반 고르기 → 저장하면 시간표로 이어짐(「나중에」면 시간표 모음)
 *   JMTT.openSetup({ then, onSkip })   설정 '우리 반·사용자 바꾸기'(담임 · 교과 선생님 · 개발자 탭) — then: 저장한 뒤 이어서 · onSkip: 저장하지 않고 닫았을 때
 *   JMTT.openMyLessons() 교과 선생님 「오늘 내 수업」(반을 정하지 않고 교과로 저장한 기기에서 '시간표'를 누르면)
 *   JMTT.nowRow(d)      네온 간판용 지금 줄(캐시만) → { cls, row } | null
 * 세 창(시간표 보기 · 시간표 활동 · 하루 일과)은 같은 고정 큰 탭(js/tt-tabs.js)으로 오가요 — 공개 창구 window.JMTimetable:
 *   JMTimetable.open('view'|'activity'|'day')        탭 이동
 *   JMTimetable.openActivity({ level:1~3(쉬움·보통·어려움), material:'tt'|'day' })   시간표 활동(공통 수준 틀 js/tt-level.js, 저장 jm.level.ttact) · {legacy:true, level:1~4} = 예전 4단계 창(js/tt-activity.js)
 *   JMTimetable.openDaySchedule()                    하루 일과 창   JMTimetable.openView()  시간표 보기
 * 사용자(담임·교과·개발자)는 js/class-user.js(JMClassUser) — 바뀌면 'jm-class-change' 하나로 설정 줄·열린 시간표 창을 바로 새로 그려요.
 */
import * as SL from './tt-steps-logic.js';
import * as TT from './timetable-core.js';
import * as UI from './timetable-ui.js';
import { tabsHTML, bindTabs, cssReady } from './tt-tabs.js';

const B = () => window.JMBoard || {};
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const RB_TEXT = { 1: '#C81E1E', 2: '#A85200', 3: '#7A5E00', 4: '#1D7436', 5: '#1763B5', 6: '#6A3FC8', 7: '#B0124F', 8: '#4A4A4A' };   // 교시 숫자를 '글자색'으로 쓸 때: 같은 색 계열의 짙은 색(밝은 줄 바탕에서 대비 4.5:1 이상)
const X_SVG = '<svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="#404040" stroke-width="3.4" stroke-linecap="round"/></svg>';
const host = () => $('ui') || document.body;
const CU = () => window.JMClassUser || null;
const subj = () => { try { return CU() ? CU().subject() : null; } catch (e) { return null; } };
const opts = () => ({ isOffDay: (d) => (B().offDay ? B().offDay(d) : (d.getDay() % 6 === 0 ? '주말' : '')) });

TT.setClock(() => (B().now ? B().now() : new Date()));   // 상황판의 ?date= ?time= 점검값도 같이 따라가요

// ───────── 팝업 ─────────
function iconImg(ic) { return ic ? '<img class="tt-ic" src="' + esc(ic.src) + '" data-alt="' + esc(ic.alt || '') + '" data-fallback="' + esc(ic.fallback) + '" alt="">' : '<span class="tt-ic tt-ic-empty"></span>'; }
function rowHTML(r) {
  const lunch = r.kind === 'lunch';
  const tag = r.state === 'now' ? '<span class="tt-tag now">지금</span>' : r.state === 'next' ? '<span class="tt-tag next">다음</span>' : '';
  const num = lunch ? '<span class="tt-n lunch">점심</span>' : '<span class="tt-n" style="color:' + (RB_TEXT[r.period] || '#404040') + '">' + r.period + '</span><span class="tt-u">교시</span>';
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
  if (!cls && subj() && TT.myLessons) { openMyLessons(); return; }
  if (window.JMFlag && JMFlag.rooms().length && window.JMFlagSetup && JMFlag.room()) { JMFlagSetup.open({ tab: 'room' }); return; }
  if (!cls) { openSetup({ then: openPopup }); return; }
  const at = TT.now();
  const H = (title) => '<div class="tt-head"><div class="tt-title"><span class="np-tag tt-plate">' + esc(TT.formatClassLabel(cls)) + '</span>' + (cls.nickname ? ' <span class="tt-nick">' + esc(cls.nickname) + '</span>' : '') + ' <span class="tt-dot">·</span> <span class="tt-date">' + esc(title) + '</span></div><button type="button" class="tt-x m-x" data-close aria-label="닫기">' + X_SVG + '</button></div>';
  const ck = encodeURIComponent(TT.classKey(cls));
  const foot = '<div class="tt-foot"><a class="tt-more" href="../timetable/?from=board&amp;cls=' + ck + '">이번 주 시간표 보기</a><button type="button" class="tt-bun" data-tt="bundle">시간표 모음</button><div class="tt-links"><a class="tt-change" href="../timetable/?from=board&amp;edit=1&amp;cls=' + ck + '">시간표 고치기</a><button type="button" class="tt-change" data-tt="change">반·사용자 바꾸기</button></div></div>';
  await cssReady;
  B().openModal(H(TT.dateLabel(at)) + tabsHTML('view') + '<div class="tt-loading">시간표를 불러오는 중…</div>' + foot, { name: 'timetable', cls: 'tt-box tt-tabbed tt-fit', width: 900, label: '오늘 우리 반 시간표' });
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
      body += '<div class="tt-nextday">다음 학교 가는 날 · <b>' + esc(TT.dateLabel(next.date)) + '</b></div><div class="tt-rows">' + first.map(rowHTML).join('') + '</div>' +
        '<button type="button" class="tt-practice" data-tt="practice">🧩 ' + esc(TT.WEEKDAYS[next.date.getDay()]) + '요일 시간표로 활동해 봐요</button>';
      say = (day.off ? '오늘은 쉬는 날이에요. ' : restTitle + '. ') + '다음 학교 가는 날은 ' + TT.dateLabel(next.date) + '이에요. 첫 시간은 ' + (first[0] ? first[0].subject : '') + '이에요.';
    } else { say = restTitle + '.'; if (day.off) body += '<button type="button" class="tt-practice" data-tt="practice">🧩 학교 가는 날 시간표로 활동해 봐요</button>'; }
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
  fitRows(box);
  const nowRow = box.querySelector('.tt-row.now'); if (nowRow) nowRow.scrollIntoView({ block: 'nearest' });
  lastSpeech = say;
  if (say && B().sayOn && B().sayOn()) setTimeout(() => B().speak(say), 900);
}
// 교시 줄이 한 화면에 다 안 들어오면(7교시 넘는 과정 등): 8줄부터는 조금 낮은 줄(.many)로, 그래도 넘치면 큰 「아래에 더 있어요」 단추
function fitRows(box) {
  const r = box.querySelector('.tt-rows'); if (!r) return;
  r.classList.toggle('many', r.children.length >= 8);
  let btn = box.querySelector('.tt-down');
  if (r.scrollHeight <= r.clientHeight + 6) { if (btn) btn.remove(); return; }
  if (!btn) {
    btn = document.createElement('button'); btn.type = 'button'; btn.className = 'tt-down';
    r.insertAdjacentElement('afterend', btn);
    const atEnd = () => r.scrollTop + r.clientHeight >= r.scrollHeight - 6;
    const upd = () => { const e = atEnd(); btn.textContent = e ? '▲ 처음으로' : '▼ 아래에 더 있어요'; btn.classList.toggle('up', e); };
    const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('calm'); } catch (e) { return true; } };
    btn.addEventListener('click', () => { if (B().chime) B().chime(); r.scrollTo({ top: atEnd() ? 0 : r.scrollTop + Math.max(120, r.clientHeight - 110), behavior: calm() ? 'auto' : 'smooth' }); });
    r.addEventListener('scroll', upd, { passive: true });
    upd();
  }
}
function bindBox() {
  const box = $('modalBox'); if (!box) return;
  box.querySelector('[data-tt="bundle"]').addEventListener('click', () => { if (window.JMBundle) JMBundle.open('time'); });
  box.querySelector('[data-tt="change"]').addEventListener('click', () => { B().closeModal(); openSetup({ then: openPopup }); });
  bindTabs(box, 'view');
  if (box._ttClick) box.removeEventListener('click', box._ttClick); // 늘 같은 칸이라 열 때마다 쌓이지 않게
  box.addEventListener('click', box._ttClick = (e) => { if (e.target.closest('[data-tt="practice"]')) { if (B().chime) B().chime(); openActivity(); } });   // 쉬는 날: 다음 학교 가는 날 시간표로 바로 활동
}

// ───────── 교과 선생님: 오늘 내 수업 ─────────
function lessonRowHTML(r) {
  const tag = r.state === 'now' ? '<span class="tt-tag now">지금</span>' : r.state === 'next' ? '<span class="tt-tag next">다음</span>' : '';
  return '<div class="tt-row ml-row ' + (r.state || '') + (r.icon && r.icon.border === 'green' ? ' green' : '') + '">' +
    '<span class="tt-num"><span class="tt-n" style="color:' + (RB_TEXT[r.period] || '#404040') + '">' + r.period + '</span><span class="tt-u">교시</span></span>' + iconImg(r.icon) +
    '<span class="tt-name"><span class="np-tag ml-cls">' + esc(r.label) + '</span> ' + esc(r.subject) + '</span>' +
    '<span class="tt-time">' + r.start + ' ~ ' + r.end + '</span>' + tag + '</div>';
}
function markLessons(list, at, date) { // 교시 줄마다 지난·지금·다음(markRows 와 같은 규칙, 여러 반이 같은 교시면 같이 '지금')
  const sameDay = TT.ymd(date) === TT.ymd(at), m = at.getHours() * 60 + at.getMinutes();
  let nextStart = null;
  list.forEach((r) => { if (sameDay && r.startMin > m && (nextStart == null || r.startMin < nextStart)) nextStart = r.startMin; });
  return list.map((r) => Object.assign({}, r, { state: !sameDay ? (TT.ymd(date) < TT.ymd(at) ? 'past' : 'later') : m >= r.endMin ? 'past' : m >= r.startMin ? 'now' : r.startMin === nextStart ? 'next' : 'later' }));
}
async function openMyLessons() {
  const s = subj(); if (!s) { openSetup(); return; }
  const at = TT.now(), lab = CU().subjLabel(s, 8);
  const head = '<div class="tt-head"><div class="tt-title"><span class="np-tag tt-plate ml-plate">' + esc(lab) + '</span> <span class="tt-date">오늘 내 수업</span><div class="ml-sub">' + esc(TT.dateLabel(at)) + (s.nickname ? ' · ' + esc(s.nickname) : '') + '</div></div><button type="button" class="tt-x m-x" data-close aria-label="닫기">' + X_SVG + '</button></div>';
  const foot = '<div class="tt-foot ml-foot"><span class="ml-src" id="mlSrc"></span><div class="tt-links"><button type="button" class="tt-change" data-tt="bundle">활동·학습지·PPT</button><button type="button" class="tt-change" data-tt="change">반·사용자 바꾸기</button></div></div>';
  B().openModal(head + '<div class="tt-loading">' + esc(CU().gradesText(s)) + ' 반 시간표에서 ' + esc(s.subject) + ' 시간을 찾는 중…</div>' + foot, { name: 'timetable', cls: 'tt-box ml-box', width: 900, label: '오늘 내 수업' });
  const box0 = $('modalBox');
  if (box0) {
    box0.querySelector('[data-tt="bundle"]').addEventListener('click', () => { if (window.JMBundle) JMBundle.open('time'); });
    box0.querySelector('[data-tt="change"]').addEventListener('click', () => { B().closeModal(); openSetup({ then: openPopup }); });
  }
  let day;
  try { day = await TT.myLessons(s, at, opts()); } catch (e) { day = { off: '', lessons: [], classes: [], errors: 1 }; }
  if (B().modalName && B().modalName() !== 'timetable') return;
  const box = $('modalBox'); if (!box) return; const ld = box.querySelector('.tt-loading'); if (!ld) return;
  const pose = (window.JMDaily && JMDaily.poseUrl) ? JMDaily.poseUrl() : 'img/mascot/mascot_idle.png';
  let body = '', say = '';
  if (day.lessons.length) {
    const rows = markLessons(day.lessons, at, day.date);
    body = (rows.every((r) => r.state === 'past') ? '<div class="tt-banner">오늘 ' + esc(s.subject) + ' 수업이 끝났어요</div>' : '') + (day.stale ? '<div class="tt-stale">인터넷이 안 돼서 저장해 둔 시간표로 찾았어요</div>' : '') + '<div class="tt-rows">' + rows.map(lessonRowHTML).join('') + '</div>';
    say = '오늘 ' + s.subject + ' 수업은 ' + rows.map((r) => r.period + '교시 ' + TT.classSpoken(r.cls)).join(', ') + '이에요.';
  } else {
    const t1 = day.off ? '오늘은 쉬는 날' : day.errors && day.errors >= (day.classes || []).length ? '시간표를 받지 못했어요' : '오늘은 ' + s.subject + ' 수업이 없어요';
    const t2 = day.off ? (day.off === '주말' ? '주말이에요. 푹 쉬어요!' : day.off + '이에요.') : day.errors ? '인터넷 연결을 확인해 주세요.' : (day.classes || []).length ? CU().gradesText(s) + ' 반 시간표(나이스)에 ' + s.subject + ' 시간이 없어요.' : '고른 학년에 반이 없어요.';
    body = '<div class="tt-rest"><img src="' + pose + '" alt="정이와 무니"><div><div class="t1">' + esc(t1) + '</div><div class="t2">' + esc(t2) + '</div></div></div>';
    say = t1 + '.';
    let next = null; try { next = await TT.nextLessonDay(s, at, opts()); } catch (e) {}
    if (B().modalName && B().modalName() !== 'timetable') return;
    if (next) {
      body += '<div class="tt-nextday">다음 ' + esc(s.subject) + ' 수업 · <b>' + esc(TT.dateLabel(next.date)) + '</b></div><div class="tt-rows">' + next.lessons.slice(0, 4).map((r) => lessonRowHTML(Object.assign({}, r, { state: 'later' }))).join('') + '</div>';
      say += ' 다음 수업은 ' + TT.dateLabel(next.date) + ' ' + next.lessons[0].period + '교시 ' + TT.classSpoken(next.lessons[0].cls) + '이에요.';
    }
  }
  const ld2 = box.querySelector('.tt-loading'); if (!ld2) return;
  ld2.outerHTML = body;
  const src = box.querySelector('#mlSrc');
  if (src) src.textContent = '나이스 시간표에서 찾았어요 · ' + (day.classes || []).map((c) => TT.formatClassLabel(c)).join(' ');
  box.querySelectorAll('img[data-fallback]').forEach((im) => im.addEventListener('error', () => TT.iconOnError(im)));
  fitRows(box);
  const nowRow = box.querySelector('.tt-row.now'); if (nowRow) nowRow.scrollIntoView({ block: 'nearest' });
  lastSpeech = say;
  if (say && B().sayOn && B().sayOn()) setTimeout(() => B().speak(say), 900);
}

// ───────── 우리 반 고르기 ─────────
function openSetup(o) {
  o = o || {};
  if (window.JMFlag && JMFlag.rooms().length && window.JMFlagSetup && !o.tab && !o.skipRoom && !TT.getClass() && !subj()) { JMFlagSetup.open(); return; }
  if (B().closeModal && B().modalName && B().modalName()) B().closeModal();
  let saved = false;
  UI.openWizard({
    host: host(),
    user: CU(),           // 사용자 탭(담임 · 교과 선생님 · 개발자) — 상황판에만 있어요
    tab: o.tab,
    onPick: () => { if (B().chime) B().chime(); },
    onClose: () => { if (!saved && o.onSkip) { try { o.onSkip(); } catch (e) {} } },   // 저장하지 않고 닫음(「나중에 할게요」·✕·Esc)
    onSave: (c) => {
      saved = true;
      afterClassChange();
      if (B().speak) B().speak(c && c.subject ? c.subject + ' 교과 선생님으로 저장했어요' : TT.classSpoken(c) + '으로 저장했어요');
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
  el.innerHTML = '<div class="nv-sec">우리 반·사용자 <small>시간표</small></div><div class="tt-set-row"><span id="ttSetName" class="tt-set-name"></span><button type="button" id="ttSetChange" class="tt-set-btn">우리 반·사용자 바꾸기</button></div>' +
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
  const c = TT.getClass(), s = subj(), dv = CU() && CU().dev();
  const devTag = dv ? '<span class="cu-devchip">개발자</span> ' : '';
  if (c) n.innerHTML = devTag + '<span class="np-tag">' + esc(TT.formatClassLabel(c)) + '</span>' + (c.nickname ? ' ' + esc(c.nickname) : '');
  else if (s) n.innerHTML = devTag + '<span class="np-tag cu-subjtag">' + esc(CU().subjLabel(s)) + '</span> 교과';
  else if (dv) n.innerHTML = devTag + '반은 안 정했어요';
  else n.textContent = '아직 안 골랐어요';
  n.classList.toggle('none', !c && !s && !dv);
  $('ttSetManual').hidden = !(c && c.course === '전공과');
}

// ───────── 처음 켰을 때 살짝 권하기(건너뛸 수 있어요) ─────────
function nudge() {
  if (TT.getClass() || (window.JMFlag && window.JMFlag.room()) || TT.nudgeSkipped() || new URLSearchParams(location.search).get('nudge') === '0') return;
  const n2 = $('neon2'); if (!n2) return;
  const el = document.createElement('div'); el.className = 'tt-nudge'; el.setAttribute('role', 'status');
  el.innerHTML = '<span>우리 반을 고르면 시간표가 나와요</span><button type="button" data-a="go">고르기</button><button type="button" data-a="later" class="later">나중에</button>';
  if (window.JMFlag && JMFlag.rooms().length && window.JMFlagSetup) el.querySelector('span').textContent = '우리 교실을 고르면 시간표가 나와요';
  const left = parseFloat(n2.style.left) || 1100, top = (parseFloat(n2.style.top) || 170) + (parseFloat(n2.style.height) || 70) + 10;
  el.style.left = (left + (parseFloat(n2.style.width) || 300) / 2) + 'px'; el.style.top = top + 'px';
  host().appendChild(el);
  // 화면(무대 1920) 밖으로 나가지 않게: 말풍선만 안쪽으로 옮기고 꼬리는 간판을 계속 가리켜요(정문 자리는 그대로 들어와서 바뀌지 않아요)
  const cx = parseFloat(el.style.left), half = el.offsetWidth / 2, cl = Math.min(Math.max(cx, half + 12), 1920 - half - 12);
  if (half > 0 && Math.abs(cl - cx) > 0.5) { el.style.left = cl + 'px'; el.style.setProperty('--tail', (cx - cl) + 'px'); }
  const done = () => { el.remove(); clearTimeout(t); };
  const t = setTimeout(done, 30000);
  el.addEventListener('click', (e) => { const a = e.target.closest('button'); if (!a) return; if (a.dataset.a === 'later') TT.skipNudge(); else openSetup(); done(); });
  TT.onClassChange((c) => { if (c) done(); });
}

// ───────── 자료 미리 받기(네온 간판 지금 과목용) ─────────
let warmP = null;
function warm() { if (!warmP) warmP = warm1().finally(() => { warmP = null; }); return warmP; } // 같이 불려도 한 번만
async function warm1() {
  const c = TT.getClass();
  if (!c) { const s = subj(); if (s && TT.myLessons) { try { await TT.myLessons(s, TT.now(), opts()); } catch (e) {} } return; } // 교과 선생님: 반들 시간표를 미리 받아 둬요(6시간 캐시)
  try { await TT.getDay(c, TT.now(), opts()); } catch (e) {}
  if (B().refreshNeon) B().refreshNeon();
}

// ───────── 세 창을 오가는 공개 창구(JMTimetable) ─────────
const SELF_V = new URL(import.meta.url).searchParams.get('v');
const vq = SELF_V ? '?v=' + SELF_V : '';
let actP = null, lvP = null;
const loadAct = () => actP || (actP = import('./tt-activity.js' + vq));
const loadLevel = () => lvP || (lvP = import('./tt-level.js' + vq));
// 정문은 8단계(씨앗·새싹·풀잎·나무, js/tt-steps.js). 다른 학교와 학교 정보가 없는 화면은 아래 3수준 그대로
let stP = null;
const loadSteps = () => stP || (stP = import('./tt-steps.js' + vq));
const stepsOn = () => !!(window.JMSchool && window.JMSchool.isDefault && window.JMLevelKit && window.JMCalSteps && window.JMCalSteps.Run);
const STEPS_API = { GROUPS: SL.GROUPS, STEPS: SL.STEPS, current: () => SL.clampStep(SL.load().level),
  /** 묶음 단추(시간표 창): 시작할 단계를 기억해 두어요 */
  chooseGroup: (g) => { const n = SL.stepForGroup(g, SL.clampStep(SL.load().level)); if (n) SL.save({ level: n }); return n; } };
// 시간표 활동 = 공통 수준 틀(쉬움·보통·어려움, js/tt-level.js). 틀(JMLevelKit)이 없거나 {legacy:true} 면 예전 4단계 창(js/tt-activity.js)
async function openActivity(o) {
  o = o || {};
  try {
    if (!o.legacy && window.JMLevelKit && window.JMLevelKit.create) { const jb = window.JMBoard || {}; if (jb.closeModal && jb.modalName && jb.modalName()) jb.closeModal(); const on = stepsOn(), m = await (on ? loadSteps() : loadLevel()); const r = await (on ? m.openSteps(o) : m.openLevelActivity(o)); if (r) return r; }
    const m = await loadAct(); return m.openActivity(o);
  } catch (e) { console.warn('[시간표 활동]', e); actP = null; lvP = null; stP = null; return false; }
}
async function openDaySchedule(o) {
  try { if (!window.JMDay) await import('./day-schedule.js' + vq); return window.JMDay.open(o || {}); } catch (e) { console.warn('[하루 일과]', e); return false; }
}
// 오른쪽 네온 간판(시각·교시): 한 번에 오늘 시간표. 반이 없으면 고르기 → 저장하면 바로 시간표(「나중에」면 시간표 모음 — 급식·하루 일과는 반 없이도 열려요)
function openNeon() {
  if (window.JMFlag && JMFlag.rooms().length && window.JMFlagSetup) { if (window.JMBundle) JMBundle.open('time'); else openPopup(); return; }   // 교실 고르기(깃발)를 쓰는 학교는 예전 그대로 시간표 모음
  if (TT.getClass() || subj()) { openPopup(); return; }
  openSetup({ then: openPopup, onSkip: () => { if (window.JMBundle) JMBundle.open('time'); } });
}
const openView = (o) => openPopup(o);
function openTab(id, o) { return id === 'activity' ? openActivity(o) : id === 'day' ? openDaySchedule(o) : openView(o); }
window.JMTimetable = { steps: () => (stepsOn() ? STEPS_API : null), open: openTab, openView, openActivity, openDaySchedule, _state: async () => { const m = await loadAct(); return m._state(); }, _levelState: async () => { const m = await loadLevel(); return m._state(); } };   // _state 는 점검용
// 하루 열기가 쓰는 활동 목록(window.JMActivities)이 있으면 올려요 — 없으면 건너뛰어요(나중에 생기면 jm-activities-ready 로 다시)
let regDone = false;
function registerActs() {
  const R = window.JMActivities; if (regDone || !R || typeof R.register !== 'function') return;
  try {
    // 활동 등록부(js/activities.js)에 미리 자리만 잡혀 있던 'ttact'(시간표 활동)를 진짜 여는 함수로 바꿔요 — 'timetable'(시간표 보기 칸)은 건드리지 않아요
    R.register({ id: 'ttact', name: '시간표 활동', sub: stepsOn() ? '씨앗 · 새싹 · 풀잎 · 나무 8단계' : '지금 수업·순서·다음 수업', icon: 'btn_timetable.png', group: '시간표', order: 21, levelKey: 'jm.level.ttact', open: () => { openActivity(); return true; } });
    regDone = true;
  } catch (e) { /* 등록이 안 돼도 활동은 그대로 열려요 */ }
}
document.addEventListener('jm-activities-ready', registerActs);
addEventListener('load', registerActs);

window.JMTT = {
  openPopup, openSetup, openMyLessons, openNeon,
  nowRow: (d) => { try { return TT.currentRowSync(d); } catch (e) { return null; } },
  lastSpeech: () => lastSpeech,
  _fitRows: () => { const b = $('modalBox'); if (b) fitRows(b); },   // 점검용
  core: TT, ui: UI
};
TT.onClassChange(() => { renderSetRow(); if (B().refreshNeon) B().refreshNeon(); });
// 사용자(담임·교과·개발자)가 바뀌면 — 설정 줄 · 네온 · 열려 있는 시간표 창을 바로 새로(새로고침 없이)
let cuT = 0;
addEventListener('jm-class-change', () => { clearTimeout(cuT); cuT = setTimeout(() => { renderSetRow(); if (B().refreshNeon) B().refreshNeon(); if (B().modalName && B().modalName() === 'timetable') openPopup(); warm(); }, 60); });
// 시간표가 바뀌면(고치기·장소·직접 입력, 다른 탭의 시간표 페이지 포함) 네온 간판과 열린 팝업을 바로 새로
let reT = 0;
function onTTChanged() { clearTimeout(reT); reT = setTimeout(() => { if (B().refreshNeon) B().refreshNeon(); if (B().modalName && B().modalName() === 'timetable') openPopup(); }, 150); }
TT.onTimetableChange(onTTChanged);
addEventListener('storage', (e) => { if (e.key && /^jm-weather\.tt\.(ovr|places|manual|week)\./.test(e.key)) onTTChanged(); });

function init() {
  buildSetRow();
  warm();
  registerActs();
  setInterval(() => { if (!document.hidden) warm(); }, 30 * 60000);
  setTimeout(nudge, 4000);
  const q = new URLSearchParams(location.search);   // 점검용: ?tt=popup | setup | places | manual
  const tt = q.get('tt');
  if (tt) setTimeout(() => {
    if (tt === 'popup') openPopup(); else if (tt === 'activity') openActivity(); else if (tt === 'day') openDaySchedule(); else if (tt === 'setup') openSetup();
    else if (tt === 'places') UI.openPlacePicker({ host: host() }); else if (tt === 'manual') UI.openManualEditor({ host: host() });
  }, 1500);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
