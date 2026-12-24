// 특수학급 시간표 · 통합학급 연동 — 화면 코드(ES 모듈). 순수 로직은 core.js(JMSpecialCore), 나이스 시간표는 상황판의 timetable-core.js.
// 개인정보: 별칭·선택은 이 브라우저 localStorage 에만. 이 파일은 학생 정보를 밖으로 보내지 않아요(직접 fetch 도 없음 — 나이스는 timetable-core 가 학년·반·날짜만 보내요).
import * as TT from '../../weather/js/timetable-core.js';
import { mockFetch, failFetch } from './mock.js';

const C = window.JMSpecialCore;
const SCH = window.JMSchool || null;
const SID = SCH ? SCH.id : 'jeongmun';
const PROFILE = (SCH && SCH.profile) || { name: '서울정문학교', short: '정문' };
const Q = new URLSearchParams(location.search);
const MOCK = Q.get('mock') || '';
if (MOCK === 'fail') TT.setFetch(failFetch); else if (MOCK) TT.setFetch(mockFetch);

/* ───────── 시계(시험용: ?date=2026-12-08&time=10:05) ───────── */
function nowD() {
  const d = new Date();
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(Q.get('date') || ''), tm = /^(\d{1,2}):(\d{2})$/.exec(Q.get('time') || '');
  if (dm) { d.setFullYear(+dm[1], +dm[2] - 1, +dm[3]); if (!tm) d.setHours(9, 5, 0, 0); }
  if (tm) d.setHours(+tm[1], +tm[2], 0, 0);
  return d;
}
TT.setClock(nowD);

/* ───────── 저장 ───────── */
const KS = C.storageKey(SID, 'state'), KU = C.storageKey(SID, 'ui');
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
let S = C.parseStored(lsGet(KS));
function save() { if (!lsSet(KS, C.serialize(S))) toast('저장하지 못했어요(저장 공간이 가득 찼어요)'); }
let ui = { tab: 'students', level: 1, sid: '', day: 0, brush: '', pickGrade: 0, weekOff: 0, modal: '' };
try { const u = JSON.parse(lsGet(KU) || '{}'); if ([1, 2, 3].includes(u.level)) ui.level = u.level; } catch (e) {}
function saveUi() { lsSet(KU, JSON.stringify({ level: ui.level })); }
if ([1, 2, 3].includes(+Q.get('level'))) ui.level = +Q.get('level');
if (['students', 'summary', 'today', 'settings'].includes(Q.get('tab'))) ui.tab = Q.get('tab');

/* 옛 판이 남긴 사진 저장 칸 지우기(앱을 열 때 한 번). 학교별 앞말 보관함 밖의 진짜 저장소에서 모든 학교 것을 지워요. */
(function purgeLegacyPhotos() {
  // 정문 주소에서는 모든 학교의 옛 사진 칸이, 다른 학교 주소에서는 그 학교 것이 보여요(학교별 앞말 보관함). 보이는 것을 모두 지워요.
  try {
    const ls = window.localStorage, dead = [];
    for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k && C.isLegacyPhotoKey(k)) dead.push(k); }
    dead.forEach((k) => ls.removeItem(k));
  } catch (e) {}
})();

/* ───────── 글자·도우미 ───────── */
const $ = (s, r) => (r || document).querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAYN = C.DAY_NAMES;
let toastT = 0;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3200); }
function say(msg) { $('#msg').textContent = msg || ''; }

/* ───────── 캐릭터 보여 주기 ───────── */
const CH_LIST = SID === 'baebong' ? ['rose', 'juniper', 'rabbit', 'dog', 'frog', 'penguin', 'bear', 'cat', 'panda', 'chick'] : ['bear', 'cat', 'rabbit', 'dog', 'frog', 'penguin', 'panda', 'chick', 'pig', 'fox'];
const CH_NAME = { rose: '장미 친구', juniper: '향나무 친구', bear: '곰돌이', cat: '고양이', rabbit: '토끼', dog: '강아지', frog: '개구리', penguin: '펭귄', panda: '판다', chick: '병아리', pig: '아기 돼지', fox: '여우' };
const CH_BG = { rose: '#FFE6EA', juniper: '#E2F2DC', bear: '#F4E2CB', cat: '#FFE8C4', rabbit: '#FFE3EE', dog: '#FFF3BE', frog: '#DDF5D2', penguin: '#D9EBFB', panda: '#EEF0F2', chick: '#FFF6C9', pig: '#FFE1E8', fox: '#FFE5D0' };
const EYES = (a, b, y) => `<circle cx="${a}" cy="${y}" r="2.8" fill="#2b2b2b"/><circle cx="${b}" cy="${y}" r="2.8" fill="#2b2b2b"/>`;
const SVG = {
  bear: '<circle cx="15" cy="17" r="8" fill="#A9703F"/><circle cx="49" cy="17" r="8" fill="#A9703F"/><circle cx="32" cy="36" r="22" fill="#C98E5A"/><ellipse cx="32" cy="44" rx="10" ry="7" fill="#F0D3A8"/>' + EYES(23, 41, 32) + '<ellipse cx="32" cy="40" rx="3.6" ry="2.6" fill="#2b2b2b"/>',
  cat: '<polygon points="10,26 14,6 28,17" fill="#E8922A"/><polygon points="54,26 50,6 36,17" fill="#E8922A"/><circle cx="32" cy="36" r="22" fill="#F7B955"/>' + EYES(23, 41, 33) + '<polygon points="29,40 35,40 32,44" fill="#E86A8A"/><path d="M8 38h12M8 44h12M44 38h12M44 44h12" stroke="#7a5a1d" stroke-width="1.6" stroke-linecap="round"/>',
  rabbit: '<ellipse cx="22" cy="14" rx="7" ry="14" fill="#fff" stroke="#E7B3C8" stroke-width="2"/><ellipse cx="42" cy="14" rx="7" ry="14" fill="#fff" stroke="#E7B3C8" stroke-width="2"/><ellipse cx="22" cy="15" rx="3" ry="9" fill="#FFC1D6"/><ellipse cx="42" cy="15" rx="3" ry="9" fill="#FFC1D6"/><circle cx="32" cy="39" r="19" fill="#fff" stroke="#E7B3C8" stroke-width="2"/>' + EYES(24, 40, 37) + '<ellipse cx="32" cy="43" rx="3.2" ry="2.4" fill="#F58AAE"/>',
  dog: '<ellipse cx="12" cy="30" rx="8" ry="14" fill="#8F5F34"/><ellipse cx="52" cy="30" rx="8" ry="14" fill="#8F5F34"/><circle cx="32" cy="36" r="21" fill="#F2D07A"/><ellipse cx="32" cy="44" rx="11" ry="8" fill="#FFF3CF"/>' + EYES(23, 41, 31) + '<ellipse cx="32" cy="40" rx="4" ry="3" fill="#2b2b2b"/>',
  frog: '<circle cx="19" cy="20" r="10" fill="#6BC46A"/><circle cx="45" cy="20" r="10" fill="#6BC46A"/><ellipse cx="32" cy="38" rx="25" ry="19" fill="#7ED37A"/><circle cx="19" cy="20" r="5.5" fill="#fff"/><circle cx="45" cy="20" r="5.5" fill="#fff"/><circle cx="19" cy="20" r="2.8" fill="#2b2b2b"/><circle cx="45" cy="20" r="2.8" fill="#2b2b2b"/><path d="M20 42q12 9 24 0" stroke="#2f6b2e" stroke-width="2.6" fill="none" stroke-linecap="round"/>',
  panda: '<circle cx="14" cy="17" r="8" fill="#2f3438"/><circle cx="50" cy="17" r="8" fill="#2f3438"/><circle cx="32" cy="36" r="22" fill="#fff" stroke="#cfd4d8" stroke-width="1.5"/><ellipse cx="22.5" cy="33" rx="5.5" ry="7" fill="#2f3438" transform="rotate(20 22.5 33)"/><ellipse cx="41.5" cy="33" rx="5.5" ry="7" fill="#2f3438" transform="rotate(-20 41.5 33)"/><circle cx="23" cy="32" r="2.2" fill="#fff"/><circle cx="41" cy="32" r="2.2" fill="#fff"/><ellipse cx="32" cy="43" rx="3.6" ry="2.6" fill="#2f3438"/>',
  chick: '<path d="M28 14q4-8 8 0q-4 2-8 0z" fill="#F2B21F"/><circle cx="32" cy="38" r="23" fill="#FFD84A"/><path d="M9 38q-4 8 4 12M55 38q4 8-4 12" stroke="#F2B21F" stroke-width="3" fill="none" stroke-linecap="round"/>' + EYES(23, 41, 33) + '<polygon points="27,39 37,39 32,46" fill="#F28A2E"/><circle cx="17" cy="42" r="3.4" fill="#FFB38A" opacity=".7"/><circle cx="47" cy="42" r="3.4" fill="#FFB38A" opacity=".7"/>',
  pig: '<polygon points="10,24 14,6 28,15" fill="#FF9DB5"/><polygon points="54,24 50,6 36,15" fill="#FF9DB5"/><circle cx="32" cy="36" r="22" fill="#FFB6C8"/><ellipse cx="32" cy="42" rx="10" ry="7.5" fill="#FF8FAE"/><circle cx="28.5" cy="42" r="1.8" fill="#B8456B"/><circle cx="35.5" cy="42" r="1.8" fill="#B8456B"/>' + EYES(22, 42, 31),
  fox: '<polygon points="8,28 12,4 30,17" fill="#E8742A"/><polygon points="56,28 52,4 34,17" fill="#E8742A"/><polygon points="13,22 14,11 22,17" fill="#4a2a18"/><polygon points="51,22 50,11 42,17" fill="#4a2a18"/><circle cx="32" cy="36" r="22" fill="#F28C3A"/><polygon points="10,38 32,58 54,38 32,44" fill="#fff"/>' + EYES(23, 41, 32) + '<ellipse cx="32" cy="49" rx="3.2" ry="2.4" fill="#2b2b2b"/>',
  penguin: '<ellipse cx="32" cy="36" rx="21" ry="25" fill="#34495E"/><ellipse cx="32" cy="42" rx="14" ry="18" fill="#fff"/><circle cx="25" cy="27" r="4" fill="#fff"/><circle cx="39" cy="27" r="4" fill="#fff"/><circle cx="25" cy="28" r="2" fill="#2b2b2b"/><circle cx="39" cy="28" r="2" fill="#2b2b2b"/><polygon points="28,33 36,33 32,39" fill="#F2A23A"/>'
};
function charKey(s) { return CH_LIST[s.ch] || CH_LIST[0]; }
function charSpan(key, size, extra) {
  if (key === 'rose' || key === 'juniper') return `<span class="av av-mascot m-${key} ${extra || ''}" style="--s:${size}px" aria-hidden="true"></span>`;
  return `<span class="av ${extra || ''}" style="--s:${size}px;background:${CH_BG[key]}" aria-hidden="true"><svg viewBox="0 0 64 64" width="100%" height="100%">${SVG[key]}</svg></span>`;
}
function avatar(s, size, opt) { return charSpan(charKey(s), size, (opt && opt.cls) || ''); }
const nm = (s) => C.displayName(S, s);
const REAL_WARN = '실명처럼 보여요. 별칭이나 번호로 바꿔 주세요';
const realWarn = (id, v) => `<p class="real-warn" id="${id}" role="alert" ${C.looksLikeRealName(v) ? '' : 'hidden'}>${REAL_WARN}</p>`;
const ALIAS_WARN = '이름 대신 별칭(또는 번호)만 써 주세요. 이 컴퓨터 안에만 저장돼요.';
const SHAPE_CLS = { square: 'square', circle: 'circle', triangle: 'triangle', diamond: 'diamond' };
const shapeI = (where) => `<i class="shape ${SHAPE_CLS[C.shapeOf(S, where)]}" aria-hidden="true"></i>`;
const whereCls = (where) => (where === C.GEN ? 'w-g' : 'w-s' + (C.classIndex(S, where) + 1));

/* ───────── 시정표(학교 프로필 bell 을 학년으로) ───────── */
const toMin = (h) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(h || '')); return m ? +m[1] * 60 + +m[2] : null; };
const fmt = (m) => Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
function bellCfg() { return window.WEATHER_CONFIG && window.WEATHER_CONFIG.bell; }
function groupOf(grade) { const B = bellCfg(); return B && B.gradeGroup && grade ? B.gradeGroup[grade] || '' : ''; }
function bellFor(grade) {
  const B = bellCfg(), g = groupOf(grade);
  const tn = g || (B && B.courseTable && (B.courseTable['초등'] || B.courseTable['전체'])) || '';
  if (B && B.tables && B.tables[tn]) {
    return B.tables[tn].map((r) => { const s = toMin(r.from), e = toMin(r.to), m = /^(\d+)교시$/.exec(r.label || ''); return { kind: r.kind || 'class', period: m ? +m[1] : null, label: r.label, startMin: s, endMin: e, start: fmt(s), end: fmt(e) }; }).filter((r) => r.startMin != null && r.endMin > r.startMin).sort((a, b) => a.startMin - b.startMin);
  }
  return TT.bellTable('초등'); // 학교 시정표가 없으면 상황판 기본표
}
// 같은 시정표를 쓰는 학년끼리 묶기 → [{ name:'1~3학년', grades, rows }] (선생님이 「시정표 설정」에서 바꾼 묶음도 그대로 따라가요)
function bellGroups() {
  const m = new Map();
  [1, 2, 3, 4, 5, 6].forEach((g) => { const k = groupOf(g); if (!m.has(k)) m.set(k, []); m.get(k).push(g); });
  return [...m.values()].map((gs) => ({ grades: gs, rows: bellFor(gs[0]), name: gs.length > 1 && gs[gs.length - 1] - gs[0] === gs.length - 1 ? `${gs[0]}~${gs[gs.length - 1]}학년` : gs.join('·') + '학년' }));
}
function lastPeriodOf(grade, wd) { const B = bellCfg(), g = groupOf(grade); return B && B.dayLast && g && B.dayLast[g] ? +B.dayLast[g][wd] || 0 : 0; }
function periodTime(grade, p) { const r = bellFor(grade).find((x) => x.kind === 'class' && x.period === p); return r ? r.start + '~' + r.end : ''; }

/* ───────── 나이스 시간표(학생 정보 없이 학년·반·날짜만) ───────── */
const wkRes = {}, wkPending = {}, wkFailAt = {};
const clsOf = (home) => ({ course: '초등', grade: home.grade, classNo: home.classNo });
const monOf = (off) => TT.mondayOf(TT.addDays(nowD(), 7 * (off || 0)));
function wkKey(home, mon) { return TT.classKey(clsOf(home)) + '|' + TT.ymd(mon); }
const needWeek = (home, mon) => { const k = wkKey(home, mon); return !wkPending[k] && (!wkRes[k] || (wkRes[k].bad && Date.now() - (wkFailAt[k] || 0) > 60000)); };
function ensureWeek(home, mon) {
  const k = wkKey(home, mon);
  if (wkRes[k] && !(wkRes[k].bad && Date.now() - (wkFailAt[k] || 0) > 60000)) return Promise.resolve(wkRes[k]);
  if (wkPending[k]) return wkPending[k];
  wkPending[k] = TT.getWeek(clsOf(home), mon).then((r) => r, (e) => ({ days: {}, source: 'error', error: String(e && e.message || e) })).then((r) => {
    r.bad = !(r.source === 'neis' || r.source === 'cache' || r.source === 'stale');
    wkRes[k] = r; wkFailAt[k] = Date.now(); delete wkPending[k]; return r;
  });
  return wkPending[k];
}
function subjectOf(s, mon, day, p) {
  if (!s.home) return '';
  const r = wkRes[wkKey(s.home, mon)]; if (!r) return '';
  const a = r.days && r.days[TT.ymd(TT.addDays(mon, day - 1))];
  return (a && a[p - 1]) || '';
}
function weekStatus(students, mon) {
  const homes = students.filter((s) => s.home);
  if (!homes.length) return { cls: 'info', text: '원적학급(몇 학년 몇 반)을 고르면 그 반 과목이 보여요.' };
  const rs = homes.map((s) => wkRes[wkKey(s.home, mon)]);
  if (rs.some((r) => !r)) return { cls: 'info', text: '나이스에서 과목을 받아 오는 중이에요…' };
  if (rs.some((r) => r.bad)) return { cls: 'warn', text: '과목 표시 안 됨 — 나이스에 연결하지 못했어요. 시간 고르기는 그대로 할 수 있어요.' };
  if (rs.some((r) => r.source === 'stale')) return { cls: 'warn', text: '인터넷이 안 돼서 저장해 둔 시간표를 보여 줘요.' };
  return { cls: 'ok', text: (MOCK ? '연습용 가짜 시간표예요(?mock). ' : '') + '나이스 시간표를 받아 왔어요.' };
}
let classList = null; // 나이스 반 목록
function classNumbers(grade) {
  let arr = classList && classList.source !== 'fallback' && classList['초등'] && classList['초등'][grade];
  if (!arr || !arr.length) arr = Array.from({ length: 10 }, (_, i) => i + 1); // 못 불러오면 기본 1~10반
  return arr;
}
const classListNote = () => (classList && classList.source === 'fallback' ? '반 목록을 못 불러와서 1~10반을 보여 줘요.' : '');
TT.getClassList().then((l) => { classList = l; if (ui.modal === 'student') renderModal(); }, () => { classList = { source: 'fallback' }; });

/* ───────── 한 주 고르기 ───────── */
function weekLabel(mon) { const e = TT.addDays(mon, 4); return (mon.getMonth() + 1) + '월 ' + mon.getDate() + '일 ~ ' + (e.getMonth() + 1) + '월 ' + e.getDate() + '일'; }
function weekNav() {
  const mon = monOf(ui.weekOff);
  return `<div class="weeknav" role="group" aria-label="주 고르기"><button type="button" class="btn" data-act="wk" data-n="-1" aria-label="지난 주">◀</button><span class="wk-lab">${esc(weekLabel(mon))}${ui.weekOff === 0 ? ' <small>(이번 주)</small>' : ''}</span><button type="button" class="btn" data-act="wk" data-n="1" aria-label="다음 주">▶</button>${ui.weekOff ? '<button type="button" class="btn" data-act="wk" data-n="0">이번 주로</button>' : ''}</div>`;
}

/* ───────── 칸 표(학생 창·한 주 보기 공용) ───────── */
function gridHTML(s, o) {
  o = o || {};
  const mon = o.mon, grade = s.home ? s.home.grade : null;
  let h = '<div class="gridwrap"><table class="grid"><thead><tr><th class="corner">교시</th>';
  C.DAYS.forEach((d) => { h += `<th scope="col" class="${o.today === d ? 'is-today' : ''}">${o.edit ? `<button type="button" class="hd" data-act="col" data-d="${d}" aria-label="${DAYN[d - 1]}요일 전체를 고른 붓으로 바꾸기">${DAYN[d - 1]}<small>전체</small></button>` : DAYN[d - 1]}</th>`; });
  h += '</tr></thead><tbody>';
  for (let p = 1; p <= S.periods; p++) {
    h += `<tr><th scope="row" class="rowh">${o.edit ? `<button type="button" class="hd" data-act="row" data-p="${p}" aria-label="${p}교시 전체를 고른 붓으로 바꾸기">${p}교시<small>${esc(periodTime(grade, p))}</small></button>` : `${p}교시<small>${esc(periodTime(grade, p))}</small>`}</th>`;
    C.DAYS.forEach((d) => {
      const w = C.cellOf(S, s.id, d, p), subj = subjectOf(s, mon, d, p), last = lastPeriodOf(grade, d);
      const noLesson = !subj && last && p > last && w === C.GEN;
      const wn = C.whereName(S, s.id, w);
      const top = `${shapeI(w)}<b>${esc(C.shortName(S, w))}</b>`;
      let sub = '';
      if (w === C.GEN) sub = subj ? esc(subj) : (noLesson ? '<span class="dim">수업 없음</span>' : '');
      else if (o.showOrigin) sub = subj ? `<span class="orig">원래 ${esc(subj)}</span>` : '';
      const cls = `cell ${whereCls(w)}${noLesson ? ' nolesson' : ''}${o.today === d ? ' is-today' : ''}`;
      const label = `${DAYN[d - 1]}요일 ${p}교시, ${wn}${subj ? ', 일반학급 과목 ' + subj : ''}`;
      h += o.edit
        ? `<td><button type="button" class="${cls}" data-act="cell" data-d="${d}" data-p="${p}" aria-label="${esc(label + '. 누르면 고른 붓으로 바꿔요')}"><span class="cell-top">${top}</span><span class="cell-sub">${sub}</span></button></td>`
        : `<td><div class="${cls}" role="img" aria-label="${esc(label)}"><span class="cell-top">${top}</span><span class="cell-sub">${sub}</span></div></td>`;
    });
    h += '</tr>';
  }
  return h + '</tbody></table></div>';
}
const brushBtns = () => {
  const items = [[C.GEN, '일반학급'], ...S.classes.map((c) => [c.id, c.name])];
  if (!items.some((x) => x[0] === ui.brush)) ui.brush = S.classes[0].id;
  return `<div class="brushes" role="radiogroup" aria-label="칸에 칠할 곳 고르기">${items.map(([id, nm]) => `<button type="button" class="brush ${whereCls(id)}" role="radio" aria-checked="${ui.brush === id}" data-act="brush" data-w="${id}">${shapeI(id)}<span>${esc(nm)}</span></button>`).join('')}</div>`;
};

/* ───────── 화면 1: 학생 카드 ───────── */
function viewStudents() {
  let h = '<p class="hint">카드를 누르면 그 친구의 원적학급(몇 학년 몇 반)과 시간표를 고를 수 있어요. 별칭 또는 번호만 써요(실명은 쓰지 않아요).</p>';
  S.classes.forEach((c, ci) => {
    const list = C.studentsOf(S, c.id);
    h += `<section class="clsblock ${whereCls(c.id)}" aria-labelledby="h-${c.id}"><h2 id="h-${c.id}">${shapeI(c.id)}${esc(c.name)} <small>${list.length}/${C.MAX_CARDS}명</small></h2><div class="cards">`;
    for (let i = 0; i < C.MAX_CARDS; i++) {
      const s = list[i];
      if (s) {
        h += `<button type="button" class="card" data-act="open" data-id="${s.id}" aria-label="${esc(nm(s))} 카드 열기">${avatar(s, 84)}<b class="alias">${esc(nm(s))}</b><span class="home ${s.home ? '' : 'none'}">${esc(s.home ? C.homeLabel(s) : '몇 학년 몇 반?')}</span><span class="cnt">${C.countSpecial(S, s.id) ? '특수학급 ' + C.countSpecial(S, s.id) + '칸' : '시간을 골라요'}</span></button>`;
      } else {
        h += `<button type="button" class="card empty" data-act="add" data-cls="${c.id}" aria-label="${esc(c.name)}에 학생 추가"><span class="plus" aria-hidden="true">+</span><b>학생 추가</b></button>`;
      }
    }
    h += '</div></section>';
  });
  return h;
}

/* ───────── 학생 창 ───────── */
function openStudent(id) { ui.modal = 'student'; ui.sid = id; const s = C.studentById(S, id); ui.pickGrade = s && s.home ? s.home.grade : 0; if (!S.classes.some((c) => c.id === ui.brush)) ui.brush = S.classes[0].id; renderModal(); loadForModal(); }
function loadForModal() {
  const s = C.studentById(S, ui.sid); if (!s || !s.home || ui.modal !== 'student') return;
  const mon = monOf(ui.weekOff), id = ui.sid; if (!needWeek(s.home, mon)) return; ensureWeek(s.home, mon).then(() => { if (ui.modal === 'student' && ui.sid === id) renderModal(); });
}
function studentModalHTML() {
  const s = C.studentById(S, ui.sid); if (!s) return '';
  const mon = monOf(ui.weekOff), st = weekStatus([s], mon);
  const grades = [1, 2, 3, 4, 5, 6];
  let h = `<div class="mhead"><h2 id="modalTitle">${esc(nm(s))} 시간표</h2><button type="button" class="btn x" data-act="close" aria-label="창 닫기">닫기</button></div>`;
  h += `<section class="sec who"><div class="who-av">${avatar(s, 104)}</div><div class="who-form"><label class="fl" for="aliasIn">별칭 <small>(비우면 원적학급 이름이 보여요)</small></label><div class="alias-row"><input id="aliasIn" class="inp" maxlength="${C.ALIAS_MAX}" value="${esc(s.alias)}" placeholder="${esc(nm(s))}" autocomplete="off" data-sid="${s.id}" aria-describedby="aliasWarn aliasReal"><p class="alias-warn" id="aliasWarn" role="note"><b><span class="lock-ic" aria-hidden="true"></span>실명은 쓰지 마세요</b>${ALIAS_WARN}</p></div>${realWarn('aliasReal', s.alias)}</div></section>`;
  h += `<section class="sec"><h3>캐릭터 고르기</h3><div class="chars" role="radiogroup" aria-label="캐릭터 고르기">${CH_LIST.map((k, i) => `<button type="button" class="chbtn" role="radio" aria-checked="${s.ch === i}" data-act="char" data-i="${i}" aria-label="${CH_NAME[k]}">${charSpan(k, 52)}<small>${CH_NAME[k]}</small></button>`).join('')}</div></section>`;
  h += `<section class="sec"><h3>원적학급 <small>(몇 학년 몇 반이에요?)</small></h3><div class="pick" role="group" aria-label="학년 고르기"><span class="pl">학년</span>${grades.map((g) => `<button type="button" class="pbtn ${ui.pickGrade === g ? 'on' : ''}" data-act="grade" data-g="${g}" aria-pressed="${ui.pickGrade === g}">${g}학년</button>`).join('')}</div>`;
  if (ui.pickGrade) h += `<div class="pick" role="group" aria-label="반 고르기"><span class="pl">반</span>${classNumbers(ui.pickGrade).map((n) => `<button type="button" class="pbtn ${s.home && s.home.grade === ui.pickGrade && s.home.classNo === n ? 'on' : ''}" data-act="classno" data-n="${n}" aria-pressed="${!!(s.home && s.home.grade === ui.pickGrade && s.home.classNo === n)}">${n}반</button>`).join('')}</div>`;
  else h += '<p class="note">먼저 학년을 눌러요. 그다음 반을 눌러요.</p>';
  h += `<p class="now-home">지금: <b>${esc(s.home ? C.homeLabel(s) : '아직 안 골랐어요')}</b>${s.home ? ' <button type="button" class="btn small" data-act="home-clear">반 지우기</button>' : ''}</p>${classListNote() ? `<p class="note">${esc(classListNote())}</p>` : ''}</section>`;
  h += `<section class="sec"><h3>시간표 <small>(칸을 누르면 고른 곳으로 바뀌어요)</small></h3>${weekNav()}<p class="status ${st.cls}" role="status">${esc(st.text)}</p>${brushBtns()}`;
  h += gridHTML(s, { edit: true, mon, showOrigin: true });
  h += `<div class="btnrow"><button type="button" class="btn" data-act="clear-pat">모두 일반학급으로</button></div></section>`;
  h += `<div class="mfoot"><button type="button" class="btn primary" data-act="to-today">이 친구 오늘 보기</button><button type="button" class="btn danger" data-act="del-student">학생 삭제</button><button type="button" class="btn" data-act="close">닫기</button></div>`;
  return h;
}

/* ───────── 화면 2: 학급 종합표 ───────── */
function avatarChips(ids, mon, day, p, max) {
  const shown = ids.slice(0, max);
  return shown.map((id) => { const s = C.studentById(S, id); return `<span class="chip">${avatar(s, 34)}<small>${esc(nm(s))}</small></span>`; }).join('') + (ids.length > max ? `<span class="more">+${ids.length - max}</span>` : '');
}
function viewSummary() {
  const mon = monOf(ui.weekOff), W = C.warnings(S);
  const homes = S.students.filter((s) => s.home), st = weekStatus(S.students, mon);
  let h = `<div class="sumbar">${weekNav()}<button type="button" class="btn" data-act="print">인쇄(A4 가로)</button></div>`;
  h += `<p class="status ${st.cls}" role="status">${esc(st.text)}</p>`;
  h += W.length ? `<p class="alert" role="alert"><span class="alert-ic" aria-hidden="true">!</span>정원을 넘은 시간이 ${W.length}칸 있어요 — ${esc(W.slice(0, 4).map((x) => `${x.name} ${DAYN[x.day - 1]} ${x.period}교시(${x.count}명/${x.cap}명)`).join(', '))}${W.length > 4 ? ' …' : ''}</p>` : '<p class="okline">정원을 넘은 시간은 없어요.</p>';
  if (!S.students.length) h += '<p class="empty-msg">아직 학생 카드가 없어요. 「학생 카드」에서 먼저 학생을 만들어요.</p>';
  const bells = bellGroups();
  S.classes.forEach((c) => {
    const sm = C.summary(S, c.id);
    h += `<section class="sumblock ${whereCls(c.id)}"><h2>${shapeI(c.id)}${esc(c.name)} <small>정원 ${sm.cap}명 · 학생 카드 ${C.studentsOf(S, c.id).length}명</small></h2><div class="gridwrap"><table class="grid sum"><thead><tr><th class="corner">교시</th>${C.DAYS.map((d) => `<th scope="col">${DAYN[d - 1]}</th>`).join('')}</tr></thead><tbody>`;
    for (let p = 1; p <= S.periods; p++) {
      const ts = bells.map((b) => ({ name: b.name, r: b.rows.find((r) => r.period === p) })).filter((x) => x.r);
      const tm = !ts.length ? '' : (ts.some((x) => x.r.start !== ts[0].r.start || x.r.end !== ts[0].r.end) ? ts.map((x) => `<small>${esc(x.name)} ${x.r.start}</small>`).join('') : `<small>${ts[0].r.start}~${ts[0].r.end}</small>`);
      h += `<tr><th scope="row" class="rowh">${p}교시${tm}</th>`;
      C.DAYS.forEach((d) => {
        const x = sm.cells[d - 1][p - 1];
        if (!x.count) { h += `<td><button type="button" class="scell zero" data-act="sum-cell" data-c="${c.id}" data-d="${d}" data-p="${p}" aria-label="${esc(c.name)} ${DAYN[d - 1]}요일 ${p}교시 0명"><span class="sc-n">0명</span></button></td>`; return; }
        h += `<td><button type="button" class="scell ${x.over ? 'over' : ''}" data-act="sum-cell" data-c="${c.id}" data-d="${d}" data-p="${p}" aria-label="${esc(c.name)} ${DAYN[d - 1]}요일 ${p}교시 ${x.count}명${x.over ? ', 정원 초과' : ''}"><span class="sc-n">${x.over ? '<i class="warn-tri" aria-hidden="true">!</i>' : ''}${x.count}명${x.over ? ` <em>정원 ${x.cap}명 초과</em>` : ''}</span><span class="sc-chips">${avatarChips(x.ids, mon, d, p, 8)}</span></button></td>`;
      });
      h += '</tr>';
    }
    h += '</tbody></table></div></section>';
  });
  if (!homes.length && S.students.length) h += '<p class="note">원적학급을 고르면 칸을 눌렀을 때 그 시간 원래 반 과목이 보여요.</p>';
  return h;
}
function sumCellHTML(cid, d, p) {
  const c = C.classById(S, cid), mon = monOf(ui.weekOff), sm = C.summary(S, cid), x = sm.cells[d - 1][p - 1];
  let h = `<div class="mhead"><h2 id="modalTitle">${esc(c.name)} · ${DAYN[d - 1]}요일 ${p}교시 <small>${esc(periodTime(null, p))}</small></h2><button type="button" class="btn x" data-act="close" aria-label="창 닫기">닫기</button></div>`;
  h += `<p class="${x.over ? 'alert' : 'okline'}" role="${x.over ? 'alert' : 'status'}">${x.over ? '<span class="alert-ic" aria-hidden="true">!</span>' : ''}${x.count}명이 와요${x.over ? ` — 정원(${x.cap}명)을 넘었어요` : ''}</p>`;
  if (!x.ids.length) h += '<p class="empty-msg">이 시간에 오는 친구가 없어요.</p>';
  else h += '<ul class="plist">' + x.ids.map((id) => { const s = C.studentById(S, id), subj = subjectOf(s, mon, d, p); return `<li><button type="button" class="prow" data-act="open-from-sum" data-id="${s.id}" aria-label="${esc(nm(s))} 시간표 열기">${avatar(s, 52)}<span class="pr-main"><b>${esc(nm(s))}</b><span>원적학급 ${esc(s.home ? C.homeLabel(s) : '고르지 않음')}</span></span><span class="pr-subj">${s.home ? (subj ? '그 시간 ' + esc(subj) : (wkResFor(s, mon) && wkResFor(s, mon).bad ? '과목 표시 안 됨' : '과목 없음')) : ''}</span></button></li>`; }).join('') + '</ul>';
  h += '<div class="mfoot"><button type="button" class="btn" data-act="close">닫기</button></div>';
  return h;
}
const wkResFor = (s, mon) => (s.home ? wkRes[wkKey(s.home, mon)] : null);
function loadForSummary() {
  const mon = monOf(ui.weekOff), seen = {}, jobs = [];
  S.students.forEach((s) => { if (s.home) { const k = wkKey(s.home, mon); if (!seen[k] && needWeek(s.home, mon)) { seen[k] = 1; jobs.push(ensureWeek(s.home, mon)); } } });
  if (!jobs.length) return;
  const tab = ui.tab, off = ui.weekOff;
  Promise.all(jobs).then(() => { if (ui.tab === tab && ui.weekOff === off && (tab === 'summary' || ui.modal === 'cell')) { if (tab === 'summary' && !ui.modal) render(); else if (ui.modal === 'cell') { renderModal(); } else render(); } });
}

/* ───────── 화면 3: 오늘 보기 (수준 1·2·3) ───────── */
function todayCtx() {
  const d = nowD(), wd = d.getDay(), s = C.studentById(S, ui.sid) || S.students[0] || null;
  return { d, wd, s, min: d.getHours() * 60 + d.getMinutes(), mon: TT.mondayOf(d) };
}
function cardBig(kind, where, row, s, extra) {
  // kind: 'now'|'next'. where: 'g'|학급 id|null(쉬는 시간 등)
  const tag = kind === 'now' ? '지금' : '다음';
  if (!where) return `<article class="big idle" aria-label="${tag}: ${esc(extra.title)}"><h3>${tag}</h3><div class="big-shape"><i class="shape ring" aria-hidden="true"></i></div><p class="big-place">${esc(extra.title)}</p>${extra.sub ? `<p class="big-sub">${esc(extra.sub)}</p>` : ''}</article>`;
  const subj = where === C.GEN ? subjectOf(s, extra.mon, extra.day, row.period) : '';
  return `<article class="big ${whereCls(where)}" aria-label="${tag}: ${esc(C.whereName(S, s.id, where))}"><h3>${tag}${extra.when ? ' <small>' + esc(extra.when) + '</small>' : ''}</h3><div class="big-shape">${shapeI(where)}</div><p class="big-place">${esc(C.whereName(S, s.id, where))}</p><p class="big-sub">${esc(C.shortName(S, where) === '일반' ? (subj || '') : '')}</p><p class="big-time">${esc(row.label)} · ${esc(row.start)}~${esc(row.end)}</p></article>`;
}
function viewToday() {
  if (!S.students.length) return '<p class="empty-msg">먼저 「학생 카드」에서 학생을 만들어요.</p>';
  const { d, wd, s, min, mon } = todayCtx(); ui.sid = s.id;
  const grade = s.home ? s.home.grade : null;
  let h = '<div class="pickstu" role="group" aria-label="누구 시간표를 볼까요">' + S.students.map((x) => `<button type="button" class="stubtn ${x.id === s.id ? 'on' : ''}" data-act="today-stu" data-id="${x.id}" aria-pressed="${x.id === s.id}">${avatar(x, 52)}<small>${esc(nm(x))}</small></button>`).join('') + '</div>';
  h += `<div class="levels" role="group" aria-label="수준 고르기">${[1, 2, 3].map((n) => `<button type="button" class="lvbtn ${ui.level === n ? 'on' : ''}" data-act="level" data-n="${n}" aria-pressed="${ui.level === n}">수준 ${n}<small>${['지금·다음', '오늘 하루', '한 주'][n - 1]}</small></button>`).join('')}</div>`;
  const st = weekStatus([s], mon);
  if (st.cls === 'warn') h += `<p class="status warn" role="status">${esc(st.text)}</p>`;
  if (ui.level === 1) {
    if (wd < 1 || wd > 5) return h + '<div class="bigs"><article class="big idle"><h3>오늘</h3><div class="big-shape"><i class="shape ring" aria-hidden="true"></i></div><p class="big-place">학교에 가지 않는 날이에요</p></article></div>';
    const list = C.dayList(S, s.id, wd, bellFor(grade), { lastPeriod: lastPeriodOf(grade, wd) }), nn = C.findNowNext(list, min);
    let nowC;
    if (nn.phase === 'class') nowC = cardBig('now', nn.now.where, nn.now, s, { mon, day: wd });
    else nowC = cardBig('now', null, null, s, { title: { before: '아직 수업 전이에요', lunch: '점심시간이에요', break: '쉬는 시간이에요', after: '오늘 수업이 끝났어요', empty: '오늘은 수업이 없어요' }[nn.phase], sub: nn.phase === 'lunch' ? nn.now.start + '~' + nn.now.end : '' });
    let nextC;
    if (nn.next) nextC = cardBig('next', nn.next.where, nn.next, s, { mon, day: wd });
    else {
      const nd = C.nextDayFirst(S, s.id, wd, () => bellFor(grade));
      if (nd) { const lab = nd.offset === 1 ? '내일' : DAYN[nd.day - 1] + '요일'; nextC = cardBig('next', nd.row.where, nd.row, s, { mon: TT.addDays(mon, nd.day <= wd ? 7 : 0), day: nd.day, when: lab }); }
      else nextC = cardBig('next', null, null, s, { title: '다음 수업이 없어요' });
    }
    return h + `<div class="bigs">${nowC}${nextC}</div>`;
  }
  if (ui.level === 2) {
    const day = ui.day >= 1 && ui.day <= 5 ? ui.day : (wd >= 1 && wd <= 5 ? wd : 1), dmon = mon;
    h += `<div class="daysel" role="group" aria-label="요일 고르기">${C.DAYS.map((x) => `<button type="button" class="dbtn ${x === day ? 'on' : ''} ${x === wd ? 'today' : ''}" data-act="day" data-d="${x}" aria-pressed="${x === day}">${DAYN[x - 1]}${x === wd ? '<small>오늘</small>' : ''}</button>`).join('')}</div>`;
    const list = C.dayList(S, s.id, day, bellFor(grade), { lastPeriod: lastPeriodOf(grade, day) }), isToday = day === wd;
    const nn = isToday ? C.findNowNext(list, min) : { now: null };
    h += '<ol class="dayline">' + list.map((r) => {
      if (r.kind === 'lunch') return `<li class="drow lunch ${isToday && nn.now === r ? 'now' : ''}"><span class="dbar"></span><span class="dlab">${esc(r.label)}</span><span class="dtime">${r.start}~${r.end}</span></li>`;
      const past = isToday && r.endMin <= min, now = isToday && nn.now === r, subj = r.where === C.GEN ? subjectOf(s, dmon, day, r.period) : '';
      return `<li class="drow ${whereCls(r.where)} ${now ? 'now' : ''} ${past ? 'past' : ''}"><span class="dbar" aria-hidden="true"></span><span class="dlab">${r.period}교시</span><span class="dplace">${shapeI(r.where)}<b>${esc(C.whereName(S, s.id, r.where))}</b>${subj ? `<em>${esc(subj)}</em>` : ''}</span><span class="dtime">${r.start}~${r.end}</span>${now ? '<span class="nowtag">지금</span>' : ''}${past ? '<span class="donetag" aria-label="끝났어요">끝</span>' : ''}</li>`;
    }).join('') + '</ol>';
    if (!list.length) h += '<p class="empty-msg">이 날은 수업이 없어요.</p>';
    return h;
  }
  h += weekNav0() + gridHTML(s, { mon, today: wd >= 1 && wd <= 5 ? wd : 0, showOrigin: false });
  return h;
}
const weekNav0 = () => `<p class="note wkline">${esc(weekLabel(TT.mondayOf(nowD())))} 한 주</p>`;
function loadForToday() {
  const s = C.studentById(S, ui.sid) || S.students[0]; if (!s || !s.home) return;
  const mon = TT.mondayOf(nowD()), tab = ui.tab; if (!needWeek(s.home, mon)) return; ensureWeek(s.home, mon).then(() => { if (ui.tab === tab && tab === 'today' && !ui.modal) render(); });
}

/* ───────── 화면 4: 설정 ───────── */
function viewSettings() {
  let h = '<section class="panel"><h2>학급</h2>';
  S.classes.forEach((c, i) => {
    h += `<div class="frow ${whereCls(c.id)}">${shapeI(c.id)}<label class="fl" for="cn-${c.id}">특수학급 ${i + 1} 이름</label><input id="cn-${c.id}" class="inp" maxlength="10" value="${esc(c.name)}" data-act-change="clsname" data-c="${c.id}" autocomplete="off"><label class="fl" for="cap-${c.id}">한 시간 정원</label><select id="cap-${c.id}" class="inp sel" data-act-change="cap" data-c="${c.id}">${Array.from({ length: 12 }, (_, k) => k + 1).map((n) => `<option value="${n}" ${n === c.cap ? 'selected' : ''}>${n}명</option>`).join('')}</select></div>`;
  });
  h += `<div class="frow"><label class="fl" for="periodSel">교시 수</label><select id="periodSel" class="inp sel" data-act-change="periods"><option value="6" ${S.periods === 6 ? 'selected' : ''}>6교시까지</option><option value="7" ${S.periods === 7 ? 'selected' : ''}>7교시까지</option></select></div></section>`;
  h += '<section class="panel"><h2>학생 <small>(별칭·번호만)</small></h2>';
  S.classes.forEach((c) => {
    const list = C.studentsOf(S, c.id);
    h += `<h3 class="${whereCls(c.id)}">${shapeI(c.id)}${esc(c.name)} <small>${list.length}/${C.MAX_CARDS}명</small></h3>${list.length ? '<ul class="slist">' + list.map((s) => `<li>${avatar(s, 40)}<b>${esc(nm(s))}</b><span>${esc(s.home ? C.homeLabel(s) : '원적학급 없음')}</span><button type="button" class="btn small" data-act="open" data-id="${s.id}">열기</button><button type="button" class="btn small danger" data-act="set-del" data-id="${s.id}" aria-label="${esc(nm(s))} 삭제">삭제</button></li>`).join('') + '</ul>' : '<p class="note">없어요.</p>'}`;
  });
  h += `<div class="frow addrow"><label class="fl" for="addAlias">학생 추가</label><input id="addAlias" class="inp" maxlength="${C.ALIAS_MAX}" placeholder="별칭 (비우면 학년·반 또는 친구1…)" autocomplete="off" aria-describedby="addWarn addReal"><p class="alias-warn" id="addWarn" role="note">${ALIAS_WARN}</p>${realWarn('addReal', '')}<select id="addCls" class="inp sel" aria-label="어느 특수학급">${S.classes.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select><button type="button" class="btn primary" data-act="set-add">추가</button></div></section>`;
  h += `<section class="panel"><h2>다른 컴퓨터로 옮기기</h2><p class="note">별칭·캐릭터·원적학급·시간 선택·학급 이름만 파일 하나로 옮겨요.</p><div class="btnrow"><button type="button" class="btn primary" data-act="export">설정 내보내기</button><button type="button" class="btn" data-act="import">설정 가져오기</button></div></section>`;
  h += `<section class="panel"><h2>지우기</h2><div class="btnrow"><button type="button" class="btn danger" data-act="reset">모두 지우고 처음부터</button></div></section>`;
  const sl = SCH && SCH.list ? SCH.list() : [{ id: SID, name: PROFILE.name }];
  h += `<section class="panel"><h2>학교</h2><p class="note">지금: <b>${esc(PROFILE.name)}</b>${MOCK ? ' · 연습용 가짜 시간표(?mock)' : ''}</p><p class="btnrow">${sl.map((x) => `<a class="btn ${x.id === SID ? 'on' : ''}" href="?school=${esc(x.id)}">${esc(x.name)}</a>`).join('')}</p><p class="note">학교마다 저장이 따로예요(저장 칸 이름 <code>jm.sp.${esc(SID)}.…</code>).</p></section>`;
  return h;
}

/* ───────── 인쇄 ───────── */
function buildPrint() {
  const mon = monOf(ui.weekOff), W = C.warnings(S);
  let h = `<h1>${esc(PROFILE.name)} 특수학급 시간표 종합표</h1><p class="pr-sub">${esc(weekLabel(mon))} · 캐릭터와 별칭(원적학급) · 일반학급 시간은 적지 않았어요${W.length ? ' · <b>정원 초과 ' + W.length + '칸</b>' : ''}</p>`;
  S.classes.forEach((c) => {
    const sm = C.summary(S, c.id);
    h += `<h2>${esc(c.name)} <small>(정원 ${sm.cap}명)</small></h2><table class="ptab"><thead><tr><th>교시</th>${C.DAYS.map((d) => `<th>${DAYN[d - 1]}</th>`).join('')}</tr></thead><tbody>`;
    for (let p = 1; p <= S.periods; p++) {
      h += `<tr><th>${p}교시<small>${esc(periodTime(6, p))}</small></th>` + C.DAYS.map((d) => {
        const x = sm.cells[d - 1][p - 1];
        const names = x.ids.map((id) => { const s = C.studentById(S, id); return '<span class="pn">' + avatar(s, 16) + esc(nm(s)) + (s.home ? '<span>(' + s.home.grade + '-' + s.home.classNo + ')</span>' : '') + '</span>'; }).join(', ');
        return `<td class="${x.over ? 'pover' : ''}">${x.count ? `<b>${x.count}명${x.over ? ' 정원 초과!' : ''}</b><div>${names}</div>` : ''}</td>`;
      }).join('') + '</tr>';
    }
    h += '</tbody></table>';
  });
  const pb = bellGroups();
  if (pb.length > 1) h += `<p class="pr-foot">시정표가 학년마다 달라서(${pb.map((b) => esc(b.name)).join(' / ')}) 위 시간은 ${esc(pb.find((b) => b.grades.includes(6)).name)} 기준이에요.</p>`;
  $('#printArea').innerHTML = h;
}
window.addEventListener('beforeprint', buildPrint);

/* ───────── 모달 · 확인창 ───────── */
let lastFocus = null;
function renderModal() {
  const m = $('#modal'), card = $('#modalCard');
  if (!ui.modal) { m.hidden = true; card.innerHTML = ''; document.body.classList.remove('modal-open'); if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {} lastFocus = null; return; }
  const st = card.scrollTop;
  card.innerHTML = ui.modal === 'student' ? studentModalHTML() : sumCellHTML(ui.cell.c, ui.cell.d, ui.cell.p);
  if (m.hidden) { lastFocus = document.activeElement; m.hidden = false; document.body.classList.add('modal-open'); card.scrollTop = 0; const f = card.querySelector('input,button'); if (f) f.focus({ preventScroll: true }); } else card.scrollTop = st;
}
function closeModal() { ui.modal = ''; renderModal(); render(); }
function askConfirm(title, text, ok) {
  return new Promise((res) => {
    const o = document.createElement('div'); o.className = 'confirm'; o.setAttribute('role', 'alertdialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', title);
    o.innerHTML = `<div class="confirm-card"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="btnrow"><button type="button" class="btn danger" data-v="1">${esc(ok || '네')}</button><button type="button" class="btn" data-v="0">그만두기</button></div></div>`;
    o.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { o.remove(); res(b.dataset.v === '1'); } else if (e.target === o) { o.remove(); res(false); } });
    document.body.appendChild(o); o.querySelector('button[data-v="0"]').focus();
  });
}

/* ───────── 그리기 ───────── */
let tick = 0;
function render() {
  const tabs = document.querySelectorAll('.tab'); tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === ui.tab)));
  const v = $('#view'); const sy = window.scrollY;
  v.setAttribute('aria-labelledby', 'tab-' + ui.tab);
  v.innerHTML = ui.tab === 'students' ? viewStudents() : ui.tab === 'summary' ? viewSummary() : ui.tab === 'today' ? viewToday() : viewSettings();
  say('');
  if (ui.tab === 'summary') { buildPrint(); loadForSummary(); }
  if (ui.tab === 'today') loadForToday();
  if (sy) window.scrollTo(0, sy);
}
$('#sub').textContent = PROFILE.name + ' · 일반학급과 특수학급을 오가는 시간표' + (MOCK ? ' · 연습용 가짜 시간표' : '');
document.title = '특수학급 시간표 · ' + PROFILE.name;
if (SCH && !SCH.isDefault) { const hb = $('#homeBtn'); if (hb) hb.setAttribute('title', PROFILE.boardName || '상황판'); }

/* ───────── 누르기 ───────── */
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const a = t.dataset.act;
  switch (a) {
    case 'wk': { const n = +t.dataset.n; ui.weekOff = n === 0 ? 0 : ui.weekOff + n; if (ui.modal === 'student') { renderModal(); loadForModal(); } else render(); return; }
    case 'add': { const r = C.addStudent(S, t.dataset.cls, ''); if (!r.ok) { toast('이 학급 카드는 6칸이 다 찼어요'); return; } save(); render(); openStudent(r.student.id); return; }
    case 'open': case 'open-from-sum': { openStudent(t.dataset.id); return; }
    case 'close': closeModal(); return;
    case 'brush': ui.brush = t.dataset.w; renderModal(); return;
    case 'cell': { const d = +t.dataset.d, p = +t.dataset.p; if (ui.brush === C.GEN) C.setCell(S, ui.sid, d, p, C.GEN); else C.toggleCell(S, ui.sid, d, p, ui.brush); save(); renderModal(); return; }
    case 'row': { const p = +t.dataset.p; C.setRow(S, ui.sid, p, ui.brush); save(); renderModal(); return; }
    case 'col': { const d = +t.dataset.d; C.setCol(S, ui.sid, d, ui.brush); save(); renderModal(); return; }
    case 'clear-pat': C.clearPattern(S, ui.sid); save(); renderModal(); return;
    case 'grade': ui.pickGrade = +t.dataset.g; renderModal(); return;
    case 'classno': { if (C.setHome(S, ui.sid, ui.pickGrade, +t.dataset.n)) { save(); renderModal(); loadForModal(); } return; }
    case 'home-clear': C.setHome(S, ui.sid, null); ui.pickGrade = 0; save(); renderModal(); return;
    case 'char': C.setChar(S, ui.sid, +t.dataset.i); save(); renderModal(); return;
    case 'del-student': { const s = C.studentById(S, ui.sid); if (!s) return; if (await askConfirm(nm(s) + ' 삭제', '이 친구의 카드·시간 선택이 이 컴퓨터에서 지워져요.', '삭제')) { C.removeStudent(S, s.id); save(); ui.modal = ''; renderModal(); ui.sid = ''; render(); toast('삭제했어요'); } return; }
    case 'to-today': ui.tab = 'today'; ui.modal = ''; renderModal(); render(); return;
    case 'sum-cell': ui.modal = 'cell'; ui.cell = { c: t.dataset.c, d: +t.dataset.d, p: +t.dataset.p }; renderModal(); return;
    case 'print': buildPrint(); window.print(); return;
    case 'today-stu': ui.sid = t.dataset.id; render(); return;
    case 'level': ui.level = +t.dataset.n; saveUi(); render(); return;
    case 'day': ui.day = +t.dataset.d; render(); return;
    case 'set-add': { const r = C.addStudent(S, $('#addCls').value, $('#addAlias').value); if (!r.ok) { toast('이 학급 카드는 6칸이 다 찼어요'); return; } save(); render(); toast(nm(r.student) + ' 추가했어요'); return; }
    case 'set-del': { const s = C.studentById(S, t.dataset.id); if (s && await askConfirm(nm(s) + ' 삭제', '이 친구의 카드·시간 선택이 이 컴퓨터에서 지워져요.', '삭제')) { C.removeStudent(S, s.id); save(); render(); } return; }
    case 'export': doExport(); return;
    case 'import': { let f = $('#importIn'); if (!f) { f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.id = 'importIn'; f.hidden = true; document.body.appendChild(f); f.addEventListener('change', onImport); } f.value = ''; f.click(); return; }
    case 'reset': { if (await askConfirm('모두 지우고 처음부터', '학생 카드·시간 선택·학급 이름이 모두 지워져요. 되돌릴 수 없어요.', '모두 지우기')) { S = C.defaultState(); save(); ui.sid = ''; render(); toast('처음 상태로 돌렸어요'); } return; }
  }
});
document.querySelector('.tabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (!b) return; ui.tab = b.dataset.tab; ui.modal = ''; renderModal(); render(); window.scrollTo(0, 0); });
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'aliasIn') { const blank = !C.cleanAlias(t.value); C.setAlias(S, t.dataset.sid, t.value); save(); if (blank) toast('비워 둬서 「' + nm(C.studentById(S, t.dataset.sid)) + '」(으)로 보여 줘요'); renderModal(); return; }
  const a = t.dataset && t.dataset.actChange; if (!a) return;
  if (a === 'clsname') { C.renameClass(S, t.dataset.c, t.value); save(); render(); }
  else if (a === 'cap') { C.setCap(S, t.dataset.c, +t.value); save(); render(); }
  else if (a === 'periods') { C.setPeriods(S, +t.value); save(); render(); }
});
document.addEventListener('input', (e) => { // 실명처럼 보이면 안내만(막지 않아요)
  const t = e.target, w = t.id === 'aliasIn' ? $('#aliasReal') : t.id === 'addAlias' ? $('#addReal') : null;
  if (w) w.hidden = !C.looksLikeRealName(t.value);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ui.modal && !document.querySelector('.confirm')) closeModal();
  if (e.key === 'Enter' && e.target.id === 'aliasIn') e.target.blur();
  if (e.key === 'Enter' && e.target.id === 'addAlias') { const b = document.querySelector('[data-act="set-add"]'); if (b) b.click(); }
});
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });

function doExport() {
  let text;
  try { text = C.exportSettings(S, { school: SID }); } catch (er) { toast(String(er.message || er)); return; }
  const d = nowD(), name = '특수학급시간표-설정-' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '.json';
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast('설정을 내보냈어요');
}
async function onImport(e) {
  const f = e.target.files && e.target.files[0]; if (!f) return;
  let text = ''; try { text = await f.text(); } catch (er) { toast('파일을 읽을 수 없어요'); return; }
  const r = C.importSettings(text);
  if (!r.ok) { toast(r.error || '가져올 수 없어요'); return; }
  const note = r.dropped && (r.dropped.students || r.dropped.cells) ? ` (맞지 않아 뺀 것: 학생 ${r.dropped.students}명, 칸 ${r.dropped.cells}칸)` : '';
  if (!(await askConfirm('설정 가져오기', `학생 ${r.counts.students}명, 시간 선택 ${r.counts.cells}칸을 가져와요. 지금 설정은 바뀌어요.${note} `, '가져오기'))) return;
  S = r.state; save(); ui.sid = ''; render(); toast('설정을 가져왔어요');
}

/* 시험·점검용 열쇠(학생 정보는 화면에 이미 있는 것뿐) */
window.JMSpecialApp = { get state() { return S; }, ui, render, openStudent, wkRes, TT, nowD };
setInterval(() => { if (ui.tab === 'today' && !ui.modal && !document.hidden) render(); }, 60000);
render();
