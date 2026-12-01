// setup-lite.js — 상황판 설정 화면(timetable-ui.js)을 못 불러올 때 쓰는 간단한 '우리 반' 고르기.
// 저장은 코어(saveClass·saveManual)로 하니 상황판과 같은 설정이 돼요.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function openLiteSetup(TT, onDone, mode) {
  const saved = TT.getSavedClass() || {};
  let list = await TT.getClassList({ cacheOnly: true });
  const d = document.createElement('dialog');
  d.className = 'lite';
  d.innerHTML = `<style>
  dialog.lite{border:0;border-radius:24px;padding:24px 28px;max-width:min(94vw,720px);font:18px "Gowun Dodum",sans-serif;color:#404040}
  dialog.lite::backdrop{background:#0008}
  dialog.lite h2{font:32px Jua,sans-serif;margin:0 0 10px}
  dialog.lite .lab{font:20px Jua,sans-serif;margin:14px 0 6px}
  dialog.lite .opts{display:flex;flex-wrap:wrap;gap:8px}
  dialog.lite .opts button{font:24px Jua,sans-serif;min-width:72px;min-height:56px;border-radius:16px;border:3px solid #D5D9DD;background:#fff;color:#404040;padding:4px 14px}
  dialog.lite .opts button[aria-pressed=true]{background:#00B0F0;border-color:#00B0F0;color:#fff}
  dialog.lite input[type=text]{font:18px "Gowun Dodum",sans-serif;padding:8px 10px;border:2px solid #D5D9DD;border-radius:10px;width:100%}
  dialog.lite .man{display:grid;grid-template-columns:40px 1fr;gap:6px 8px;align-items:center}
  dialog.lite .man b{font:22px Jua,sans-serif;text-align:center}
  dialog.lite .row{display:flex;gap:10px;justify-content:flex-end;margin-top:18px}
  dialog.lite .row button{font:22px Jua,sans-serif;min-height:52px;border-radius:16px;padding:6px 22px;border:3px solid #D5D9DD;background:#fff;color:#404040}
  dialog.lite .row .ok{background:#00B0F0;border-color:#00B0F0;color:#fff}
  dialog.lite .hint{font-size:15px;color:#5D666E}
  </style><form method="dialog"><h2>우리 반 정하기</h2><p class="hint">상황판과 같은 설정이에요. 이 브라우저에 저장돼요.</p>
  <div class="lab">과정</div><div class="opts" data-g="course"></div>
  <div class="lab">학년</div><div class="opts" data-g="grade"></div>
  <div class="lab">반</div><div class="opts" data-g="classNo"></div>
  <div class="lab">반 이름(선택)</div><input type="text" name="nick" maxlength="12" placeholder="예: 햇살반" value="${esc(saved.nickname || '')}">
  <div class="manwrap" hidden><div class="lab">전공과 시간표 <span class="hint">(나이스에 없어요 · 과목을 쉼표로 1교시부터)</span></div><div class="man"></div></div>
  <div class="row"><button value="cancel">닫기</button><button value="ok" class="ok">저장</button></div></form>`;
  document.body.appendChild(d);
  const st = { course: saved.course || TT.courseFromShared(TT.sharedCourse()) || '초등', grade: +saved.grade || 1, classNo: +saved.classNo || 1 };
  const draw = () => {
    const ci = TT.courseInfo(st.course);
    if (!ci.grades.includes(st.grade)) st.grade = ci.grades[0];
    const nums = (list[st.course] && list[st.course][st.grade]) || [1];
    if (!nums.includes(st.classNo)) st.classNo = nums[0];
    const opt = (g, vals, lab) => { d.querySelector(`[data-g=${g}]`).innerHTML = vals.map(v => `<button type="button" data-v="${v}" aria-pressed="${String(st[g]) === String(v)}">${esc(lab(v))}</button>`).join(''); };
    opt('course', TT.COURSES.map(c => c.id), v => v);
    opt('grade', ci.grades, v => v + '학년');
    opt('classNo', nums, v => v + '반');
    const mw = d.querySelector('.manwrap'); mw.hidden = !ci.manual;
    if (ci.manual) {
      const m = TT.getManual({ course: st.course, grade: st.grade, classNo: st.classNo });
      mw.querySelector('.man').innerHTML = ['월', '화', '수', '목', '금'].map((w, i) => `<b>${w}</b><input type="text" data-w="${i + 1}" value="${esc((m.days[i + 1] || []).join(', '))}" placeholder="예: 직업준비, 국어, 수학, 체육, 자립생활, 여가활동">`).join('');
    }
  };
  d.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; const g = b.parentElement.dataset.g; st[g] = g === 'course' ? b.dataset.v : +b.dataset.v; draw(); });
  draw();
  TT.getClassList().then(l => { list = l; draw(); }).catch(() => {});
  d.addEventListener('close', async () => {
    if (d.returnValue === 'ok') {
      const c = TT.saveClass({ course: st.course, grade: st.grade, classNo: st.classNo, nickname: d.querySelector('[name=nick]').value });
      if (TT.courseInfo(st.course).manual) {
        const days = {}; d.querySelectorAll('[data-w]').forEach(i => { days[i.dataset.w] = i.value.split(/[,，、]/).map(s => s.trim()).filter(Boolean); });
        await TT.saveManual({ course: st.course, grade: st.grade, classNo: st.classNo }, days);
      }
      onDone(c || TT.getClass());
    }
    d.remove();
  });
  d.showModal();
  if (mode === 'manual') setTimeout(() => { const i = d.querySelector('[data-w]'); if (i) i.focus(); }, 50);
}
