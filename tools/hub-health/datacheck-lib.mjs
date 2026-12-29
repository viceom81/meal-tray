// 공공데이터 점검(학교별 실제 연결) 도구 함수 — node 만, 의존성 없음. 인터넷으로 부르는 곳은 fetchJson 하나뿐이라
// 시험에서는 가짜 응답(fixture)을 끼워 넣어요. 키·토큰·비밀값은 쓰지 않아요(나이스 샘플 호출·Open-Meteo·지도 검색 모두 키 없음).
// 결과는 「학교별·종류별 상태 + 쉬운 말로 바꿀 코드/값」만 담고, 점검 시각을 같이 적어요(화면: hub/js/datacheck.js).
// 실패·차단·시간 초과는 모두 unknown(확인 못 함)으로 둬요 — 고장으로 단정하지 않아요.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const DC = require('../../hub/js/datacheck.js');

export const NEIS = 'https://open.neis.go.kr/hub/';
export const WX = 'https://api.open-meteo.com/v1/forecast';
export const AIR = 'https://air-quality-api.open-meteo.com/v1/air-quality';
export const GEO = 'https://nominatim.openstreetmap.org/search';
const UA = 'meal-tray-hub-datacheck (public read-only check)';
const TT_EP = { sps: 'spsTimetable', els: 'elsTimetable', mis: 'misTimetable', his: 'hisTimetable' };

const str = (v) => (v == null ? '' : String(v).trim());
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const kst = (d) => new Date(d.getTime() + 9 * 3600000);
const ymd = (d) => { const k = kst(d); return k.getUTCFullYear() + String(k.getUTCMonth() + 1).padStart(2, '0') + String(k.getUTCDate()).padStart(2, '0'); };
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
const schoolYear = (d) => { const k = kst(d); return k.getUTCMonth() + 1 < 3 ? k.getUTCFullYear() - 1 : k.getUTCFullYear(); };
const normName = (s) => str(s).replace(/\s+/g, '');
export const nameMatch = (a, b) => { const x = normName(a), y = normName(b); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)); };

/** 기본 불러오기: GET 만, 15초 시간 제한. Accept 를 application/json 하나로 적으면 나이스가 500 오류를 돌려줘서 적지 않아요. → { ok:true, json } | { ok:false, err:'net'|'http'|'json', status } */
export async function defaultFetchJson(url, o) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), (o && o.timeoutMs) || 15000);
  try {
    const r = await fetch(url, { method: 'GET', headers: { 'User-Agent': UA }, signal: c.signal });
    if (!r.ok) return { ok: false, err: 'http', status: r.status };
    try { return { ok: true, json: await r.json() }; } catch (e) { return { ok: false, err: 'json' }; }
  } catch (e) { return { ok: false, err: 'net' }; } finally { clearTimeout(t); }
}

/** 나이스 응답 해석 → { st:'ok'|'empty'|'limited'|'unreachable'|'bad', rows } */
export function parseNeis(res, endpoint) {
  if (!res || !res.ok) return { st: res && res.err === 'json' ? 'bad' : 'unreachable', rows: [] };
  const j = res.json;
  if (!j || typeof j !== 'object') return { st: 'bad', rows: [] };
  const a = j[endpoint];
  if (Array.isArray(a)) {
    const head = a[0] && a[0].head, r = Array.isArray(head) ? head.find((x) => x && x.RESULT) : null, code = r && r.RESULT && r.RESULT.CODE;
    const rowObj = a.find((x) => x && Array.isArray(x.row));
    if (rowObj) return { st: 'ok', rows: rowObj.row };
    if (code === 'INFO-200') return { st: 'empty', rows: [] };
    return { st: code === 'INFO-000' ? 'empty' : 'bad', rows: [] };
  }
  const code = j.RESULT && j.RESULT.CODE;
  if (code === 'INFO-200') return { st: 'empty', rows: [] };
  if (['INFO-300', 'ERROR-337', 'ERROR-290', 'ERROR-336'].includes(code)) return { st: 'limited', rows: [] };
  return { st: 'bad', rows: [] };
}

const item = (state, code, facts) => ({ state, code, facts: facts || {} });
const reasonOf = (st) => (st === 'limited' ? 'limited' : st === 'bad' ? 'bad-response' : 'unreachable');
const worstState = (items) => (items.length ? DC.worst(items.map((x) => x.state)) : 'ok');

/** 두 주소가 같은 곳인지 느슨하게(번지·괄호 무시, 도로명과 구·군만 견줘요) */
export function sameAddress(a, b) {
  const clean = (s) => str(s).replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  const x = clean(a), y = clean(b); if (!x || !y) return true;
  const gu = (s) => (/([가-힣]+(?:구|군))/.exec(s) || [])[1] || '';
  const road = (s) => (/([가-힣0-9]+(?:로|길))/.exec(s.replace(/^.*?(?:구|군)\s*/, '')) || [])[1] || '';
  const gx = gu(x), gy = gu(y), rx = road(x), ry = road(y);
  if (gx && gy && gx !== gy) return false;
  if (rx && ry && rx !== ry) return false;
  return true;
}

function readNames(fp) { try { const j = JSON.parse(fs.readFileSync(fp, 'utf8')); return Array.isArray(j) ? j.map(String) : null; } catch (e) { return null; } }
function listFiles(dir) { try { return fs.readdirSync(dir); } catch (e) { return null; } }

/** 급식 사진 폴더(저장소 파일만 읽어요, 인터넷 없음) → items */
export function checkPhoto(p, root) {
  const tp = p.trayPhotos, tray = path.join(root, 'tray');
  if (!tp || typeof tp !== 'object') { // 정문처럼 기본 사진을 쓰는 학교: photos_food/ 와 photos_food.json
    const names = readNames(path.join(root, 'photos_food.json')), files = listFiles(path.join(root, 'photos_food'));
    if (!files) return [item('bad', 'photo-no-folder', { base: 'photos_food/' })];
    if (!files.length) return [item('bad', 'photo-empty-folder', { base: 'photos_food/' })];
    if (names) { const set = new Set(files.map((f) => f.replace(/\.[^.]+$/, ''))); const miss = names.filter((n) => !set.has(n)); if (miss.length) return [item('warn', 'photo-missing', { total: names.length, missing: miss.length, examples: miss.slice(0, 3) })]; }
    return [];
  }
  const base = str(tp.base); if (!base) return [item('unknown', 'skipped')];
  const dir = path.resolve(tray, base);
  if (!dir.startsWith(path.resolve(tray) + path.sep) && dir !== path.resolve(tray)) return [item('unknown', 'skipped')]; // 저장소 밖을 가리키면 열어 보지 않아요(설정 점검이 이상으로 표시)
  const files = listFiles(dir);
  if (!files) return [item('bad', 'photo-no-folder', { base })];
  if (!files.length) return [item('bad', 'photo-empty-folder', { base })];
  if (str(tp.names)) {
    const nf = path.resolve(tray, str(tp.names));
    if (!nf.startsWith(path.resolve(tray) + path.sep)) return [item('unknown', 'skipped')];
    const names = readNames(nf);
    if (!names) return [item('warn', 'photo-no-names', { names: str(tp.names) })];
    const ext = str(tp.ext) || '.png', set = new Set(files);
    const miss = names.filter((n) => !set.has(n + ext));
    if (miss.length) return [item(miss.length === names.length ? 'bad' : 'warn', 'photo-missing', { total: names.length, missing: miss.length, examples: miss.slice(0, 3) })];
  }
  return [];
}

/**
 * 학교 한 곳의 실제 연결 점검.
 * ctx = { fetchJson, now, root, noNetwork, geo(주소→{lat,lon}|null: 호출 간격을 지켜요) }
 * → { kind: { state, sig, at, items } }
 */
export async function checkSchool(e, ctx) {
  const p = e.p, now = ctx.now, at = now.toISOString(), out = {};
  const fin = (kind, items) => { out[kind] = { state: worstState(items), sig: DC.sigOf(kind, p), at, items: items.filter((x) => x.state !== 'ok') }; };
  const setName = str(p.name), atpt = str(p.atpt), code = str(p.code);
  const offline = ctx.noNetwork;
  const neisOk = /^[A-Z]\d{2}$/.test(atpt) && /^\d{7}$/.test(code);
  const neis = async (ep, params) => parseNeis(await ctx.fetchJson(NEIS + ep + '?' + new URLSearchParams(Object.assign({ Type: 'json', pIndex: '1', pSize: '5', ATPT_OFCDC_SC_CODE: atpt, SD_SCHUL_CODE: code }, params)).toString()), ep);
  const fx = { atpt, code, setName };

  /* 나이스 4종(급식·시간표·학사일정·학교 소식) */
  let info = null, infoName = '', infoAddr = '', infoKind = '', infoCode = 'unknown';
  if (!offline && neisOk) {
    info = await neis('schoolInfo', {});
    if (info.st === 'ok' && info.rows[0]) { infoName = str(info.rows[0].SCHUL_NM); infoAddr = str(info.rows[0].ORG_RDNMA); infoKind = str(info.rows[0].SCHUL_KND_SC_NM); infoCode = 'ok'; }
    else infoCode = info.st;
  }
  const idItems = (rows) => {
    const its = []; if (infoCode === 'empty') return [item('bad', 'code-unknown', { atpt, code })];
    const names = [...new Set([infoName].concat((rows || []).map((r) => str(r && r.SCHUL_NM))).filter(Boolean))];
    const diff = names.find((n) => !nameMatch(setName, n));
    if (diff) its.push(item('bad', 'name-differs', { neisName: diff, setName, atpt, code }));
    return its;
  };
  const skip = (state, c) => [item(state, c)];
  const neisKind = async (kind, run) => {
    if (offline) return fin(kind, skip('unknown', 'offline'));
    if (!neisOk) return fin(kind, skip('unknown', 'skipped'));
    if (infoCode === 'empty') return fin(kind, idItems([]));
    const r = await run();
    const items = idItems(r.rows);
    if (r.st === 'empty') { if (!items.length) items.push(item('warn', 'empty', {})); }
    else if (r.st !== 'ok') { if (!items.some((x) => x.state === 'bad')) items.push(item('unknown', reasonOf(r.st))); }
    if (r.extra) items.push(...r.extra);
    fin(kind, items);
  };
  const sched = async () => neis('SchoolSchedule', { AA_FROM_YMD: ymd(addDays(now, -90)), AA_TO_YMD: ymd(addDays(now, 90)) });
  let schedP = null; const schedOnce = () => (schedP = schedP || sched());

  const tasks = [];
  tasks.push(neisKind('meal', async () => neis('mealServiceDietInfo', { MLSV_FROM_YMD: ymd(addDays(now, -60)), MLSV_TO_YMD: ymd(addDays(now, 30)) })));
  tasks.push(neisKind('timetable', async () => {
    const ep = TT_EP[str(p.level)] || 'spsTimetable', r = await neis(ep, { AY: String(schoolYear(now)), TI_FROM_YMD: ymd(addDays(now, -60)), TI_TO_YMD: ymd(addDays(now, 7)) });
    const exp = DC.LEVEL_KIND[str(p.level)];
    r.extra = infoKind && exp && infoKind !== exp ? [item('bad', 'level-differs', { neisKind: infoKind, setKind: exp })] : [];
    return r;
  }));
  tasks.push(neisKind('calendar', schedOnce));
  tasks.push(neisKind('news', schedOnce));

  /* 날씨·미세먼지 */
  const hasCoord = isNum(p.lat) && isNum(p.lon);
  const echo = (j) => (j && isNum(j.latitude) && isNum(j.longitude) ? { lat: j.latitude, lon: j.longitude } : null);
  const echoItem = (j) => { const e1 = echo(j); return e1 && (Math.abs(e1.lat - p.lat) > 0.5 || Math.abs(e1.lon - p.lon) > 0.5) ? [item('bad', 'coord-echo', { lat: p.lat, lon: p.lon, echoLat: e1.lat, echoLon: e1.lon })] : []; };
  tasks.push((async () => {
    if (offline) return fin('weather', skip('unknown', 'offline'));
    if (!hasCoord) return fin('weather', skip('unknown', 'skipped'));
    const r = await ctx.fetchJson(WX + '?' + new URLSearchParams({ latitude: String(p.lat), longitude: String(p.lon), current: 'temperature_2m', timezone: 'Asia/Seoul' }).toString());
    const items = [];
    if (!r.ok) items.push(item('unknown', r.err === 'json' ? 'bad-response' : 'unreachable'));
    else {
      const j = r.json, ec = echoItem(j); items.push(...ec);
      const t = j && j.current && j.current.temperature_2m;
      if (!j || typeof j !== 'object' || (!ec.length && j.current === undefined && j.error)) items.push(item('unknown', 'bad-response'));
      else if (!ec.length && !isNum(t)) items.push(item('warn', 'empty', {}));
    }
    if (infoAddr && !sameAddress(str(p.address), infoAddr)) items.push(item('warn', 'address-differs', { neisAddress: infoAddr, setAddress: str(p.address) }));
    const q = infoAddr || str(p.address);
    if (q && ctx.geo) {
      const g = await ctx.geo(q);
      if (g && isNum(g.lat) && isNum(g.lon)) { const d = DC.km(p.lat, p.lon, g.lat, g.lon); if (d > 3) items.push(item(d > 10 ? 'bad' : 'warn', 'far-from-address', { km: Math.round(d * 10) / 10 })); }
    }
    fin('weather', items);
  })());
  tasks.push((async () => {
    if (offline) return fin('dust', skip('unknown', 'offline'));
    if (!hasCoord) return fin('dust', skip('unknown', 'skipped'));
    const r = await ctx.fetchJson(AIR + '?' + new URLSearchParams({ latitude: String(p.lat), longitude: String(p.lon), current: 'pm10,pm2_5', timezone: 'Asia/Seoul' }).toString());
    const items = [];
    if (!r.ok) items.push(item('unknown', r.err === 'json' ? 'bad-response' : 'unreachable'));
    else {
      const j = r.json, ec = echoItem(j); items.push(...ec);
      const c = j && j.current;
      if (!j || typeof j !== 'object' || (j.error && !c)) items.push(item('unknown', 'bad-response'));
      else if (!ec.length && !(c && (isNum(c.pm10) || isNum(c.pm2_5)))) items.push(item('warn', 'empty', {}));
    }
    fin('dust', items);
  })());

  /* 급식 사진(저장소 파일) — 인터넷 없이 */
  fin('photo', checkPhoto(p, ctx.root));
  await Promise.all(tasks);
  return out;
}

/** 지도 검색(Nominatim)은 1초에 한 번만 — 주소→좌표. 못 찾거나 실패하면 null(그 점검만 건너뛰어요) */
export function makeGeo(fetchJson, o) {
  const gap = (o && o.gapMs) != null ? o.gapMs : 1100, sleep = (o && o.sleep) || ((ms) => new Promise((r) => setTimeout(r, ms)));
  let chain = Promise.resolve(), last = 0; const cache = new Map();
  return (q) => {
    if (cache.has(q)) return cache.get(q);
    const p = chain.then(async () => {
      const wait = last + gap - Date.now(); if (wait > 0) await sleep(wait);
      last = Date.now();
      const r = await fetchJson(GEO + '?' + new URLSearchParams({ format: 'json', limit: '1', countrycodes: 'kr', q }).toString());
      const a = r.ok && Array.isArray(r.json) ? r.json[0] : null;
      return a ? { lat: parseFloat(a.lat), lon: parseFloat(a.lon) } : null;
    }).catch(() => null);
    chain = p.then(() => {}, () => {}); cache.set(q, p); return p;
  };
}

/**
 * 전체: opt = { entries:[{id,p}], root, now, fetchJson, prev, noNetwork, maxSchools, deadlineMs, sha, repo, geoGapMs, sleep }
 * → datacheck 문서 { v:1, generatedAt, mode, source, schools:{ id:{ kind:{state,sig,at,lastOk,items} } } }
 */
export async function runAll(opt) {
  const now = opt.now || new Date(), rawFetch = opt.fetchJson || defaultFetchJson, prev = opt.prev && opt.prev.v === 1 ? opt.prev : null;
  const fetchJson = async (u) => { try { return await rawFetch(u); } catch (e) { return { ok: false, err: 'net' }; } }; // 어떤 실패도 「확인 못 함」으로만 이어져요
  const geo = opt.noNetwork ? null : makeGeo(fetchJson, { gapMs: opt.geoGapMs, sleep: opt.sleep });
  const deadline = Date.now() + (opt.deadlineMs || 15 * 60000), schools = {};
  let list = (opt.entries || []).filter((e) => e && e.p); if (opt.maxSchools) list = list.slice(0, opt.maxSchools);
  for (const e of list) {
    let res;
    if (Date.now() > deadline && !opt.noNetwork) { // 시간이 다 됐으면 남은 학교는 확인 못 함(고장 아님)
      res = {}; DC.KINDS.filter((k) => k.live).forEach((k) => { res[k.id] = { state: 'unknown', sig: DC.sigOf(k.id, e.p), at: now.toISOString(), items: [item('unknown', 'unreachable')] }; });
    } else res = await checkSchool(e, { fetchJson, now, root: opt.root, noNetwork: opt.noNetwork, geo });
    for (const k of Object.keys(res)) { // 마지막으로 정상이던 때(같은 설정일 때만 이어 가요)
      const r = res[k], pr = prev && prev.schools && prev.schools[e.id] && prev.schools[e.id][k];
      r.lastOk = r.state === 'ok' ? r.at : (pr && pr.sig === r.sig ? (pr.state === 'ok' ? pr.at : pr.lastOk || null) : null);
    }
    schools[e.id] = res;
  }
  return { v: 1, generatedAt: now.toISOString(), mode: opt.noNetwork ? 'offline' : 'network', source: { repo: opt.repo || '', sha: opt.sha || '' }, schools };
}
