#!/usr/bin/env node
// 학사일정 미리 받아 두기:  node tools/schedule-json/build.mjs [--school <id>] [--days 120] [--back 31] [--out weather/data/schedule]
//
// 왜: 교실 화면(weather/js/news.js)은 나이스 학사일정을 키 없이(한 번에 5줄) 받느라 첫 화면에서 수십 번 나눠 불러요.
//     그 「나눠 부르기」를 이 도구가 하루 한 번 대신 하고, 결과를 weather/data/schedule/<학교 id>.json 에 둬요.
//     화면은 이 파일 하나만 받고, 파일이 없거나 3일 넘게 낡았을 때만 예전처럼 직접 불러요.
// 누가: .github/workflows/schedule-json.yml (하루 1회 + 손으로 실행). 키는 쓰지 않아요(환경 변수 NEIS_KEY 가 있으면 그걸로 한 번에 받지만, 없어도 돼요).
// 무엇을: 학교 목록(weather/schools/index.json)에서 교육청·학교 코드가 있는 학교만. 화면이 묻는 것과 똑같이 「과정별」로 받아요
//         (특수학교: 전체·초등학교·중학교·고등학교·전공과 / 그 밖의 학교: 전체 + 그 학교급).
// 실패하면: 그 학교 파일은 건드리지 않아요(옛 파일이 3일 지나면 화면이 알아서 직접 불러요). 종료 코드는 0(다른 학교는 계속).
// 시험: node tools/schedule-json/test/build.test.mjs (가짜 나이스 응답)
import fs from 'node:fs';
import path from 'node:path';

const API = 'https://open.neis.go.kr/hub/SchoolSchedule';
const FIELDS = ['AA_YMD', 'EVENT_NM', 'SBTR_DD_SC_NM', 'SCHUL_CRSE_SC_NM', 'ONE_GRADE_EVENT_YN', 'TW_GRADE_EVENT_YN', 'THREE_GRADE_EVENT_YN', 'FR_GRADE_EVENT_YN', 'FIV_GRADE_EVENT_YN', 'SIX_GRADE_EVENT_YN'];
const pad = (n) => (n < 10 ? '0' : '') + n;
export const ymd = (d) => d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate());
export const parse = (s) => new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)));
export const addYmd = (s, n) => ymd(new Date(parse(s).getTime() + n * 86400000));
export const dayDiff = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
/** 한국 날짜(YYYYMMDD) */
export const todayKst = (now) => ymd(new Date((now == null ? Date.now() : +now) + 9 * 3600000));

/** 과정 목록: 화면이 묻는 것과 같게 */
export function coursesFor(profile) {
  const lv = profile && profile.level;
  if (lv === 'sps') return ['', '초등학교', '중학교', '고등학교', '전공과'];
  const one = { els: '초등학교', mis: '중학교', his: '고등학교' }[lv]; // 일반 학교: 화면이 「전체」로도, 학교급 이름으로도 물을 수 있어요
  return one ? ['', one] : [''];
}

/** 나이스 한 번 부르기 → { total, rows } */
export async function call(ctx, from, to, course) {
  if (++ctx.calls > ctx.maxCalls) throw new Error('요청이 너무 많아요(' + ctx.maxCalls + '번 넘음)');
  const u = API + '?Type=json&pIndex=1&pSize=' + (ctx.key ? 1000 : 5) + '&ATPT_OFCDC_SC_CODE=' + encodeURIComponent(ctx.atpt) + '&SD_SCHUL_CODE=' + encodeURIComponent(ctx.code) +
    (course ? '&SCHUL_CRSE_SC_NM=' + encodeURIComponent(course) : '') + '&AA_FROM_YMD=' + from + '&AA_TO_YMD=' + to + (ctx.key ? '&KEY=' + encodeURIComponent(ctx.key) : '');
  if (ctx.delay) await new Promise((r) => setTimeout(r, ctx.delay));
  const r = await ctx.fetch(u, { signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined });
  if (!r.ok) throw new Error('NEIS ' + r.status);
  const j = await r.json(), s = j.SchoolSchedule;
  if (!s) { const c = j.RESULT && j.RESULT.CODE; if (c === 'INFO-200') return { total: 0, rows: [] }; throw new Error('NEIS ' + (c || 'bad')); }
  return { total: +s[0].head[0].list_total_count || 0, rows: (s[1] && s[1].row) || [] };
}
/** 5줄보다 많으면 기간을 반으로 나눠 다시(화면 js/news.js fetchRange 와 같은 방식) */
export async function fetchRange(ctx, from, to, course, depth = 0) {
  const r = await call(ctx, from, to, course);
  if (r.rows.length >= r.total || from === to || depth > 10) { if (r.rows.length < r.total) ctx.cut = true; return r.rows; }
  const mid = addYmd(from, Math.floor(dayDiff(from, to) / 2));
  const a = await fetchRange(ctx, from, mid, course, depth + 1), b = await fetchRange(ctx, addYmd(mid, 1), to, course, depth + 1);
  return a.concat(b);
}
const slim = (r) => { const o = {}; FIELDS.forEach((f) => { if (r[f] != null && r[f] !== '') o[f] = String(r[f]); }); return o; };

/** 한 학교 문서 만들기. opt: { id, profile, fetch, now, days, back, key, delay, maxCalls } */
export async function buildSchool(opt) {
  const p = opt.profile || {};
  if (!/^[A-Z][0-9]{2}$/.test(String(p.atpt || '')) || !/^[0-9]{7}$/.test(String(p.code || ''))) return { skip: 'no-code' };
  const today = todayKst(opt.now), from = addYmd(today, -(opt.back == null ? 31 : opt.back)), to = addYmd(today, opt.days == null ? 120 : opt.days);
  const ctx = { fetch: opt.fetch, atpt: p.atpt, code: p.code, key: opt.key || '', delay: opt.delay || 0, calls: 0, maxCalls: opt.maxCalls || 1500, cut: false };
  const byCourse = {};
  for (const c of coursesFor(p)) {
    ctx.cut = false;
    const rows = (await fetchRange(ctx, from, to, c)).map(slim).filter((r) => /^\d{8}$/.test(r.AA_YMD || '') && r.EVENT_NM);
    if (ctx.cut) continue; // 하루에 5줄이 넘어 다 못 받은 과정은 넣지 않아요(화면이 그 과정은 직접 불러요)
    const seen = new Set();
    byCourse[c] = rows.filter((r) => { const k = JSON.stringify(r); if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => (a.AA_YMD < b.AA_YMD ? -1 : a.AA_YMD > b.AA_YMD ? 1 : a.EVENT_NM < b.EVENT_NM ? -1 : 1));
  }
  if (!Object.keys(byCourse).length) throw new Error('받은 과정이 없어요');
  return { doc: { v: 1, school: opt.id, atpt: p.atpt, code: p.code, generatedAt: new Date(opt.now == null ? Date.now() : +opt.now).toISOString(), from, to, byCourse }, calls: ctx.calls };
}
/** 「아직 없음」 틀(첫 배포용): 화면은 generatedAt 이 없으면 예전 방식으로 직접 불러요 */
export const emptyDoc = (id) => ({ v: 1, school: id, generatedAt: null, from: '', to: '', byCourse: {} });
export const stringify = (doc) => JSON.stringify(doc, null, 1) + '\n';

async function main() {
  const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
  const args = process.argv.slice(2), arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  const only = arg('--school', ''), out = path.resolve(ROOT, arg('--out', 'weather/data/schedule'));
  const days = +arg('--days', 120), back = +arg('--back', 31);
  const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'weather/schools/index.json'), 'utf8'));
  fs.mkdirSync(out, { recursive: true });
  let okN = 0, failN = 0;
  for (const s of idx.schools || []) {
    if (!/^[a-z][a-z0-9_-]{0,23}$/.test(s.id) || (only && s.id !== only)) continue;
    const file = path.join(out, s.id + '.json');
    try {
      const profile = JSON.parse(fs.readFileSync(path.join(ROOT, 'weather/schools', s.id + '.json'), 'utf8'));
      const r = await buildSchool({ id: s.id, profile, fetch: globalThis.fetch, days, back, key: process.env.NEIS_KEY || '', delay: 120 });
      if (r.skip) { console.log(s.id + ': 학교 코드가 없어 건너뜀'); continue; }
      fs.writeFileSync(file, stringify(r.doc));
      okN++; console.log(s.id + ': ' + r.doc.from + '~' + r.doc.to + ' · 과정 ' + Object.keys(r.doc.byCourse).map((c) => (c || '전체') + ' ' + r.doc.byCourse[c].length + '줄').join(', ') + ' · 요청 ' + r.calls + '번');
    } catch (e) {
      failN++; console.log(s.id + ': 못 받았어요(' + (e && e.message) + ') — 파일은 그대로 둬요');
      if (!fs.existsSync(file)) fs.writeFileSync(file, stringify(emptyDoc(s.id)));
    }
  }
  console.log('학사일정 파일: 새로 씀 ' + okN + ' · 실패 ' + failN);
}
if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) main().catch((e) => { console.log('오류: ' + (e && e.message)); });
