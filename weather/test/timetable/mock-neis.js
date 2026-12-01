/* 시험용 가짜 나이스(열쇠 없는 샘플 모드 흉내): 조건에 맞는 줄 중 앞 5줄만 + list_total_count
 * 자료: neis_week_20261130.json(2026-11-30~12-04 실제 응답 833줄), neis_classinfo_2026.json */
export function makeMockFetch(weekJson, classJson, opts) {
  const o = opts || {}, log = [];
  const rows = weekJson.row;
  async function f(url) {
    const u = new URL(url, 'http://x/');
    if (!/open\.neis\.go\.kr/.test(u.host)) { // 같은 사이트 파일(places_base.json 등)
      if (o.local) return o.local(u);
      return { ok: false, status: 404, json: async () => ({}) };
    }
    log.push(u.pathname.split('/').pop() + '?' + u.searchParams.toString());
    if (o.fail) return { ok: false, status: 500, json: async () => ({}) };
    const ep = u.pathname.split('/').pop(), q = Object.fromEntries(u.searchParams);
    let list = [];
    if (ep === 'spsTimetable') {
      list = rows.filter((r) => (!q.SCHUL_CRSE_SC_NM || r.SCHUL_CRSE_SC_NM === q.SCHUL_CRSE_SC_NM) && (!q.GRADE || r.GRADE === q.GRADE) && (!q.CLASS_NM || r.CLASS_NM === q.CLASS_NM) &&
        (!q.PERIO || r.PERIO === q.PERIO) && (!q.ALL_TI_YMD || r.ALL_TI_YMD === q.ALL_TI_YMD) && (!q.TI_FROM_YMD || r.ALL_TI_YMD >= q.TI_FROM_YMD) && (!q.TI_TO_YMD || r.ALL_TI_YMD <= q.TI_TO_YMD));
    } else if (ep === 'classInfo') {
      const C = classJson.classes[q.SCHUL_CRSE_SC_NM] || {};
      list = (C[q.GRADE] || []).map((n) => ({ SCHUL_CRSE_SC_NM: q.SCHUL_CRSE_SC_NM, GRADE: q.GRADE, CLASS_NM: n }));
    }
    const body = list.length ? { [ep]: [{ head: [{ list_total_count: list.length }, { RESULT: { CODE: 'INFO-000' } }] }, { row: q.KEY ? list : list.slice(0, 5) }] } : { RESULT: { CODE: 'INFO-200', MESSAGE: '해당하는 데이터가 없습니다.' } };
    return { ok: true, status: 200, json: async () => body };
  }
  f.log = log;
  return f;
}
