// 클라우드플레어 Pages 에 이번 달 몇 번 올렸는지 세요(collect.mjs 가 불러요). 읽기만 해요.
// · 열쇠(CLOUDFLARE_API_TOKEN)와 계정 번호는 이 실행 안에서만 쓰고, 결과에는 날짜별 숫자와 사이트 이름만 담아요.
// · n = 올린 횟수, b = 그중 클라우드플레어가 직접 빌드한 횟수. 무료 한도 「한 달 500번 빌드」는 b 예요. 우리는 다 만든 파일을 올려서(wrangler pages deploy) b 가 0 이어야 해요.
import { kstDay } from './lib.mjs';
const API = 'https://api.cloudflare.com/client/v4';
/** 올린 기록 한 줄 → 클라우드플레어가 빌드했나 */
export const built = (d) => (d.stages || []).some((s) => s && s.name === 'build' && s.started_on && s.status !== 'skipped');
/** 기록들 → { days: {'2026-12-29': {n, b}}, sites: {이름: n} } (한국 날짜, month 달만) */
export function tally(rows, month) {
  const days = {}, sites = {};
  for (const r of rows) {
    const t = new Date(r.created_on); if (!isFinite(t)) continue;
    const d = kstDay(t); if (d.slice(0, 7) !== month) continue;
    const o = days[d] || (days[d] = { n: 0, b: 0 }); o.n++; if (built(r)) o.b++;
    sites[r.site] = (sites[r.site] || 0) + 1;
  }
  return { days, sites };
}
/** 오래된 기록은 클라우드플레어에서 지워져요(30일). 앞 자료와 견줘 큰 쪽을 남겨요 */
export function merge(prev, cur, month) {
  const p = prev && prev.month === month ? prev : { days: {}, sites: {} }, days = {}, sites = {};
  for (const d of new Set([...Object.keys(p.days || {}), ...Object.keys(cur.days)])) { const a = (p.days || {})[d] || { n: 0, b: 0 }, c = cur.days[d] || { n: 0, b: 0 }; days[d] = { n: Math.max(a.n, c.n), b: Math.max(a.b, c.b) }; }
  for (const s of new Set([...Object.keys(p.sites || {}), ...Object.keys(cur.sites)])) sites[s] = Math.max((p.sites || {})[s] || 0, cur.sites[s] || 0);
  return { month, days: Object.fromEntries(Object.entries(days).sort()), sites };
}
/** 못 읽으면 앞 자료를 그대로 돌려줘요(같은 달일 때만) */
export async function deploys(prev, env = process.env, get = fetch, now = new Date()) {
  const month = kstDay(now).slice(0, 7), keep = prev && prev.month === month ? prev : null;
  const token = env.CLOUDFLARE_API_TOKEN, acct = env.CLOUDFLARE_ACCOUNT_ID;
  if (!token || !/^[0-9a-f]{32}$/.test(acct || '')) return keep;
  const base = `${API}/accounts/${acct}/pages/projects`, from = Date.parse(month + '-01T00:00:00+09:00');
  const read = async (u) => { const r = await get(u, { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(15000) }), j = await r.json(); if (!r.ok || !j.success) throw new Error('HTTP ' + r.status); return j.result || []; };
  try {
    const names = (await read(base)).map((p) => p.name).filter((n) => /^[a-z0-9-]{1,58}$/.test(n));
    const lists = await Promise.all(names.map(async (site) => {
      const rows = [];
      for (let page = 1; page <= 60; page++) { // 새것부터 25개씩, 지난달 것이 나오면 멈춰요
        const part = await read(`${base}/${site}/deployments?per_page=25&page=${page}`);
        rows.push(...part.map((d) => ({ site, created_on: d.created_on, stages: d.stages })));
        if (part.length < 25 || Date.parse(part.at(-1).created_on) < from) break;
      }
      return rows;
    }));
    return { ...merge(keep, tally(lists.flat(), month), month), at: now.toISOString() };
  } catch (e) { console.log('::warning::클라우드플레어에 올린 횟수를 읽지 못해 앞의 것을 써요(' + String(e.message).slice(0, 40) + ')'); return keep; }
}
