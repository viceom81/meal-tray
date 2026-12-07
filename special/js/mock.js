/* 가짜 나이스 응답(?mock=1) — 나이스에 접속이 안 되는 곳(시험·화면 점검)에서 쓰는 가짜 시간표·반 목록.
   timetable-core.js 의 setFetch 에 넣어요. 진짜 나이스 응답 모양(elsTimetable·classInfo)을 흉내 내요. 학생 정보는 없어요. */
const SUBJ = ['국어', '수학', '사회', '과학', '영어', '체육', '음악', '미술', '도덕', '창의적 체험활동', '실과', '통합교과'];
const SUBJ_LOW = ['국어', '수학', '통합교과', '통합교과', '체육', '창의적 체험활동', '국어', '수학'];

function subjectAt(grade, classNo, wd, period) {
  if (grade <= 2 && wd !== 2 && period > 5) return '';          // 낮은 학년은 화요일만 6교시
  if (grade === 3 && wd !== 2 && period > 5) return '';
  if (period > 6) return '';
  const pool = grade <= 2 ? SUBJ_LOW : SUBJ;
  return pool[(grade * 3 + classNo * 5 + wd * 2 + period * 7) % pool.length];
}
function ymdOf(d) { return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); }
function parse(s) { const m = /^(\d{4})(\d{2})(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }

export function mockFetch(url) {
  const u = new URL(url), q = u.searchParams, ep = u.pathname.split('/').pop();
  const wrap = (rows) => ({ ok: true, status: 200, json: async () => ({ [ep]: [{ head: [{ list_total_count: rows.length }, { RESULT: { CODE: 'INFO-000', MESSAGE: '정상 처리되었습니다.' } }] }, { row: rows }] }) });
  if (ep === 'classInfo') {
    const g = +q.get('GRADE'), n = [4, 3, 4, 5, 4, 3][g - 1] || 3;
    return Promise.resolve(wrap(Array.from({ length: n }, (_, i) => ({ GRADE: String(g), CLASS_NM: String(i + 1) }))));
  }
  if (ep === 'elsTimetable' || ep === 'spsTimetable') {
    const g = +q.get('GRADE'), c = +q.get('CLASS_NM'), per = q.get('PERIO') ? +q.get('PERIO') : 0;
    const one = q.get('ALL_TI_YMD'), from = parse(q.get('TI_FROM_YMD')), to = parse(q.get('TI_TO_YMD'));
    const days = [];
    if (one) days.push(parse(one));
    else for (let d = from; d && to && d <= to; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) days.push(d);
    const rows = [];
    days.forEach((d) => {
      const wd = d.getDay(); if (wd < 1 || wd > 5) return;
      for (let p = 1; p <= 7; p++) {
        if (per && p !== per) continue;
        const s = subjectAt(g, c, wd, p); if (!s) continue;
        rows.push({ ALL_TI_YMD: ymdOf(d), PERIO: String(p), ITRT_CNTNT: s, GRADE: String(g), CLASS_NM: String(c) });
      }
    });
    if (!rows.length) return Promise.resolve({ ok: true, status: 200, json: async () => ({ RESULT: { CODE: 'INFO-200', MESSAGE: '해당하는 데이터가 없습니다.' } }) });
    return Promise.resolve(wrap(rows));
  }
  return Promise.resolve({ ok: false, status: 404, json: async () => ({}) });
}
/** 나이스 접속 실패 흉내(?mock=fail) */
export function failFetch() { return Promise.reject(new Error('mock offline')); }
