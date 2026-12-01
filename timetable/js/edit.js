// edit.js — 시간표 고치기(나이스와 다를 때 선생님이 고쳐요). 저장·합치기는 코어(setOverride·clearOverride·listOverrides·export/importOverrides)가 해요.
import { TT } from './core.js';
import { esc, WD, toDate, dayLong, imgTag } from './util.js';

export const available = () => typeof TT.setOverride === 'function' && typeof TT.listOverrides === 'function';
const EVENTS = ['현장체험학습', '행사', '체육대회', '학예회', '안전교육', '보건교육'];

// ---------- 들어가기: 선생님 비밀번호(상황판 '교사용 보기' 비밀번호)가 있으면 묻고, 없으면 확인만 ----------
export async function askEnter() {
  let pin = '';
  try { pin = localStorage.getItem('jm-weather.notices.tpin') || ''; } catch (e) {}
  if (typeof TT.hasTeacherPin === 'function' && typeof TT.checkTeacherPin === 'function') {
    if (TT.hasTeacherPin()) return !!(await TT.checkTeacherPin(await pinDialog()));
    return confirmDialog();
  }
  if (pin) { const v = await pinDialog(); return v != null && v === pin; }
  return confirmDialog();
}
function modal(html, cls) {
  const d = document.createElement('dialog'); d.className = 'ed-dlg ' + (cls || ''); d.innerHTML = html;
  document.body.appendChild(d); d.addEventListener('close', () => setTimeout(() => d.remove(), 0)); d.showModal(); return d;
}
function confirmDialog() {
  return new Promise(res => {
    const d = modal(`<form method="dialog"><h2>시간표 고치기</h2><p>나이스 시간표와 실제 시간표가 다를 때 고쳐요.<br>고친 내용은 이 기기(브라우저)에 저장되고, 학습지·PPT·활동에도 똑같이 나와요.</p><div class="ed-row"><button value="no" class="ed-btn gray">아니요</button><button value="ok" class="ed-btn">고치기 시작</button></div></form>`);
    d.addEventListener('close', () => res(d.returnValue === 'ok'));
  });
}
function pinDialog() {
  return new Promise(res => {
    const d = modal(`<form method="dialog"><h2>선생님 비밀번호</h2><p>상황판 ‘교사용 보기’ 비밀번호를 넣어 주세요.</p><input type="password" inputmode="numeric" autocomplete="off" maxlength="12" class="ed-in" id="edPin"><p class="ed-err" role="alert"></p><div class="ed-row"><button value="no" class="ed-btn gray">닫기</button><button value="ok" class="ed-btn">확인</button></div></form>`);
    setTimeout(() => d.querySelector('#edPin').focus(), 30);
    d.addEventListener('close', () => res(d.returnValue === 'ok' ? d.querySelector('#edPin').value.trim() : null));
  });
}

// ---------- 칸 고르기 창 ----------
// cell: { cls, ymd, period, item(지금 칸 또는 null), removed(비운 칸 정보), maxPeriod }
export function openPicker(cell, onSaved) {
  const { cls, ymd, period } = cell;
  const it = cell.item || null;
  const wd = toDate(ymd).getDay();
  const neis = (it && it.neisSubject) || (cell.removed && cell.removed.neisSubject) || (it && !it.edited ? it.name : '');
  const st = {
    subject: it ? it.name : '', place: it && it.ownPlace ? it.place : '', note: (it && it.note) || '',
    scope: it && it.source === 'weekly' ? 'weekly' : 'date', periods: new Set([period])
  };
  const choices = (TT.subjectChoices ? TT.subjectChoices() : Object.keys(TT.SUBJECTS || {}).map(n => ({ name: n, icon: TT.subjectIcon(n) })));
  const places = TT.placeList ? TT.placeList() : [];
  const icon = ic => ic ? { icon: ic.src, alt: ic.alt, fallback: ic.fallback, fb: '' } : null;
  const maxP = Math.min(9, Math.max(cell.maxPeriod || 6, period) + 1);
  const d = modal(`<div class="ed-pick" role="document">
    <div class="ed-ph"><div><b>${esc(dayLong(ymd))} · ${period}교시</b><small>${neis ? `나이스: ${esc(neis)}` : '나이스: (수업 없음)'}${it && it.edited ? ` → 지금: ${esc(it.name)}` : cell.removed ? ' → 지금: 비움' : ''}</small></div><button type="button" class="ed-x" data-act="close" aria-label="닫기">✕</button></div>
    <div class="ed-scroll">
      <div class="ed-lab">① 과목</div>
      <div class="ed-subs">${choices.map(c => `<button type="button" class="ed-sub" data-sub="${esc(c.name)}">${c.icon ? imgTag(Object.assign(icon(c.icon), { fb: c.name })) : ''}<span>${esc(c.name)}</span></button>`).join('')}</div>
      <div class="ed-lab">행사 · 직접 입력</div>
      <div class="ed-evs">${EVENTS.map(e => `<button type="button" class="ed-chip" data-sub="${esc(e)}">${esc(e)}</button>`).join('')}<input class="ed-in" id="edFree" maxlength="20" placeholder="직접 입력 (예: 산행)" value=""></div>
      <div class="ed-lab">② 장소 카드 <small>(고르지 않으면 원래 장소)</small></div>
      <div class="ed-evs ed-places"><button type="button" class="ed-chip" data-place="">원래대로</button><button type="button" class="ed-chip" data-place="-">장소 없음</button>${places.map(p => `<button type="button" class="ed-chip red" data-place="${esc(p)}">${esc(p)}</button>`).join('')}</div>
      <div class="ed-lab">③ 메모 <small>(선택)</small></div>
      <input class="ed-in wide" id="edNote" maxlength="60" placeholder="예: 체육복 입고 와요" value="${esc(st.note)}">
      <div class="ed-lab">④ 언제까지?</div>
      <div class="ed-scope"><button type="button" data-scope="date">이번 주만<small>(${esc(dayLong(ymd))} 그날만)</small></button><button type="button" data-scope="weekly">매주 이 시간<small>(매주 ${WD[wd]}요일 ${period}교시)</small></button></div>
      <div class="ed-lab">같은 날 다른 교시에도 <small>(행사로 여러 교시가 바뀔 때)</small></div>
      <div class="ed-evs">${Array.from({ length: maxP }, (_, i) => i + 1).map(p => `<button type="button" class="ed-chip per" data-per="${p}">${p}교시</button>`).join('')}</div>
    </div>
    <p class="ed-err" role="alert"></p>
    <div class="ed-foot"><button type="button" class="ed-btn gray" data-act="reset">나이스대로 되돌리기</button><button type="button" class="ed-btn orange" data-act="remove">비우기 (하교·없음)</button><div style="flex:1"></div><button type="button" class="ed-btn gray" data-act="close">닫기</button><button type="button" class="ed-btn" data-act="save">저장</button></div>
  </div>`, 'big');
  const free = d.querySelector('#edFree');
  if (st.subject && !choices.some(c => c.name === st.subject)) free.value = st.subject;
  const draw = () => {
    const subj = free.value.trim() || st.subject;
    d.querySelectorAll('[data-sub]').forEach(b => b.setAttribute('aria-pressed', String(!free.value.trim() && b.dataset.sub === st.subject)));
    d.querySelectorAll('[data-place]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.place === st.place)));
    d.querySelectorAll('[data-scope]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.scope === st.scope)));
    d.querySelectorAll('[data-per]').forEach(b => b.setAttribute('aria-pressed', String(st.periods.has(+b.dataset.per))));
    d.querySelector('[data-act=save]').textContent = subj ? `‘${subj}’(으)로 저장` : '저장';
  };
  const err = t => { d.querySelector('.ed-err').textContent = t || ''; };
  const each = fn => { for (const p of [...st.periods].sort((a, b) => a - b)) fn(p); };
  const base = p => ({ classKey: cls, scope: st.scope, period: p, weekday: wd, date: ymd });
  free.addEventListener('input', () => { if (free.value.trim()) st.subject = ''; draw(); });
  d.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.sub != null) { st.subject = b.dataset.sub; free.value = ''; draw(); return; }
    if (b.dataset.place != null) { st.place = b.dataset.place; draw(); return; }
    if (b.dataset.scope) { st.scope = b.dataset.scope; draw(); return; }
    if (b.dataset.per) { const p = +b.dataset.per; if (st.periods.has(p) && st.periods.size > 1) st.periods.delete(p); else st.periods.add(p); draw(); return; }
    const act = b.dataset.act; if (!act) return;
    if (act === 'close') return d.close();
    try {
      if (act === 'save') {
        const subject = free.value.trim() || st.subject;
        if (!subject) return err('과목을 고르거나 적어 주세요.');
        each(p => TT.setOverride(Object.assign(base(p), { subject, place: st.place || undefined, note: d.querySelector('#edNote').value.trim() || undefined })));
      } else if (act === 'remove') {
        each(p => TT.setOverride(Object.assign(base(p), { remove: true, note: d.querySelector('#edNote').value.trim() || undefined })));
      } else if (act === 'reset') {
        each(p => TT.clearOverride({ classKey: cls, period: p, weekday: wd, date: ymd }));
      }
    } catch (x) { return err((x && x.message) || '저장하지 못했어요'); }
    d.close(); onSaved && onSaved(act);
  });
  draw();
}

// ---------- 고친 칸 목록(옆 창) ----------
export function panelHTML(cls) {
  const list = available() ? TT.listOverrides(cls) : [];
  const lab = o => o.scope === 'weekly' ? `매주 ${WD[o.weekday]}요일` : `${+o.date.slice(4, 6)}월 ${+o.date.slice(6, 8)}일(${WD[toDate(o.date).getDay()]}) 그날만`;
  return `<div class="ed-panel-h"><b>고친 칸</b><span>${list.length}개</span></div>` +
    (list.length ? `<ul class="ed-list">${list.map((o, i) => `<li><span class="sc ${o.scope}">${o.scope === 'weekly' ? '매주' : '그날'}</span><span class="tx">${esc(lab(o))} ${o.period}교시 → <b>${o.remove ? '비움' : esc(o.subject)}</b>${o.place ? ` <i>${esc(o.place === '-' ? '장소 없음' : o.place)}</i>` : ''}${o.note ? `<small>${esc(o.note)}</small>` : ''}</span><button type="button" class="ed-del" data-del="${i}" aria-label="이 고침 지우기">지우기</button></li>`).join('')}</ul>`
      : `<p class="ed-none">아직 고친 칸이 없어요.<br>표에서 칸을 눌러 고쳐 보세요.</p>`) +
    `<div class="ed-panel-b"><div class="ed-lab">다른 기기로 옮기기</div>
      <button type="button" class="ed-btn small" data-io="export">설정 내보내기 (파일)</button>
      <button type="button" class="ed-btn small gray" data-io="copy">글로 복사</button>
      <button type="button" class="ed-btn small gray" data-io="import">가져오기 (파일)</button>
      <button type="button" class="ed-btn small gray" data-io="paste">글 붙여넣기</button>
      ${list.length ? `<button type="button" class="ed-btn small orange" data-io="clearall">고친 칸 모두 지우기</button>` : ''}
      <p class="ed-msg" role="status"></p></div>`;
}
export function wirePanel(root, getCls, onChange) {
  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const cls = getCls(); const msg = t => { const m = root.querySelector('.ed-msg'); if (m) m.textContent = t; };
    if (b.dataset.del != null) {
      const o = TT.listOverrides(cls)[+b.dataset.del]; if (!o) return;
      TT.clearOverride({ classKey: cls, scope: o.scope, period: o.period, weekday: o.weekday, date: o.date }); onChange(); return;
    }
    const io = b.dataset.io; if (!io) return;
    const label = TT.formatClassLabel ? TT.formatClassLabel(cls) : 'class';
    if (io === 'export') {
      const blob = new Blob([TT.exportOverrides(cls)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `시간표설정_${label}.json`;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 3000);
      msg('파일을 내려받았어요. 다른 기기에서 ‘가져오기’로 넣어 주세요.');
    } else if (io === 'copy') {
      const t = TT.exportOverrides(cls);
      try { await navigator.clipboard.writeText(t); msg('글을 복사했어요. 다른 기기에서 ‘글 붙여넣기’에 넣어 주세요.'); }
      catch (x) { textDialog('이 글을 복사해 가세요', t, true); }
    } else if (io === 'import') {
      const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json,text/plain';
      f.onchange = async () => { const file = f.files[0]; if (!file) return; try { const n = TT.importOverrides(await file.text()); msg(`${n}개 반 설정을 가져왔어요.`); onChange(); } catch (x) { msg('가져오지 못했어요: ' + (x.message || '')); } };
      f.click();
    } else if (io === 'paste') {
      const t = await textDialog('복사해 온 글을 붙여 넣어 주세요', '', false);
      if (t) { try { const n = TT.importOverrides(t); msg(`${n}개 반 설정을 가져왔어요.`); onChange(); } catch (x) { msg('가져오지 못했어요: ' + (x.message || '')); } }
    } else if (io === 'clearall') {
      const d = modal(`<form method="dialog"><h2>고친 칸 모두 지우기</h2><p>이 반에서 고친 칸을 모두 지우고 나이스대로 되돌릴까요?</p><div class="ed-row"><button value="no" class="ed-btn gray">아니요</button><button value="ok" class="ed-btn orange">모두 지우기</button></div></form>`);
      d.addEventListener('close', () => { if (d.returnValue === 'ok') { TT.clearAllOverrides(cls); onChange(); } });
    }
  });
}
function textDialog(title, text, ro) {
  return new Promise(res => {
    const d = modal(`<form method="dialog"><h2>${esc(title)}</h2><textarea class="ed-ta" ${ro ? 'readonly' : ''}>${esc(text)}</textarea><div class="ed-row"><button value="no" class="ed-btn gray">닫기</button>${ro ? '' : '<button value="ok" class="ed-btn">넣기</button>'}</div></form>`);
    const ta = d.querySelector('textarea'); setTimeout(() => { ta.focus(); if (ro) ta.select(); }, 30);
    d.addEventListener('close', () => res(d.returnValue === 'ok' ? ta.value.trim() : null));
  });
}
