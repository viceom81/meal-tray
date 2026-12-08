#!/usr/bin/env node
// 학교별 보호 원칙 검사 도구 — 의존성 없이 node 만으로 돌아가요. 저장소를 읽기만 해요(검사 대상을 고치지 않음).
// 사용: node tools/school-guard/guard.mjs [--school all|<id>] [--root <폴더>] [--json [파일]] [--fail-on 실패|주의|없음] [--quiet]
//       승인 파일 만들기(사람이 직접): node tools/school-guard/guard.mjs --approve <id> [--force]
// 출력에는 이름·연락처·PIN·토큰·서버 주소의 값을 쓰지 않아요(어느 파일 몇 번째 줄인지와 종류만).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const OK = '통과', WARN = '주의', FAIL = '실패';
const RANK = { [OK]: 0, [WARN]: 1, [FAIL]: 2 };
const worst = (list) => list.reduce((a, s) => (RANK[s] > RANK[a] ? s : a), OK);

// ───────────────────────── 도우미 ─────────────────────────
export function globToRe(g) {
  let s = '', i = 0;
  while (i < g.length) {
    const c = g[i];
    if (c === '*') {
      if (g[i + 1] === '*') { if (g[i + 2] === '/') { s += '(?:.*/)?'; i += 3; continue; } s += '.*'; i += 2; continue; }
      s += '[^/]*'; i++; continue;
    }
    if (c === '?') { s += '[^/]'; i++; continue; }
    s += c.replace(/[.+^${}()|[\]\\]/g, '\\$&'); i++;
  }
  return new RegExp('^' + s + '$');
}
const reCache = new Map();
export function globMatch(g, f) { let r = reCache.get(g); if (!r) { r = globToRe(g); reCache.set(g, r); } return r.test(f); }
const anyGlob = (list, f) => list.some((g) => globMatch(g, f));

const SKIP_DIRS = new Set(['.git', 'node_modules']);
export function listFiles(root) {
  const out = [];
  (function walk(dir, rel) {
    let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (SKIP_DIRS.has(e.name)) continue;
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(path.join(dir, e.name), r);
      else if (e.isFile()) out.push(r);
    }
  })(root, '');
  return out.sort();
}

const readText = (root, rel) => { try { return fs.readFileSync(path.join(root, rel), 'utf8'); } catch { return null; } };
const readJson = (root, rel) => { const t = readText(root, rel); if (t == null) return { err: '파일 없음' }; try { return { v: JSON.parse(t) }; } catch (e) { return { err: 'JSON 문법 오류' }; } };

export function sha256File(root, rel, textExts) {
  let buf = fs.readFileSync(path.join(root, rel));
  const ext = path.extname(rel).slice(1).toLowerCase();
  if (textExts.includes(ext)) buf = Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
  return crypto.createHash('sha256').update(buf).digest('hex');
}

// 같은 뜻의 profile JS 읽기: (window.JM_SCHOOLS = ...)["id"] = {...};
export function evalProfileJs(text, id) {
  const win = {};
  try { vm.runInNewContext(text, { window: win }, { timeout: 2000 }); } catch (e) { return { err: 'JS 실행 오류' }; }
  const v = win.JM_SCHOOLS && win.JM_SCHOOLS[id];
  return v ? { v } : { err: `JM_SCHOOLS["${id}"] 없음` };
}
const deepEq = (a, b) => JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
function sortKeys(x) { if (Array.isArray(x)) return x.map(sortKeys); if (x && typeof x === 'object') { const o = {}; for (const k of Object.keys(x).sort()) o[k] = sortKeys(x[k]); return o; } return x; }

// ───────────────────────── 맥락 읽기 ─────────────────────────
export function loadContext(root, rules) {
  const ctx = { root, rules, files: listFiles(root), problems: [], schools: {}, ids: [], defaultId: null };
  const idx = readJson(root, 'weather/schools/index.json');
  ctx.indexErr = idx.err || null;
  ctx.index = idx.v || { schools: [] };
  ctx.defaultId = ctx.index.default || null;
  const regIds = (ctx.index.schools || []).map((s) => s && s.id).filter(Boolean);
  // 프로필 파일은 있는데 index 에 없는 학교도 찾아요
  const fileIds = ctx.files.map((f) => /^weather\/schools\/([A-Za-z0-9_-]+)\.(json|js)$/.exec(f)).filter(Boolean).map((m) => m[1]).filter((n) => n !== 'index');
  ctx.ids = [...new Set([...regIds, ...fileIds])];
  for (const id of ctx.ids) {
    const entry = (ctx.index.schools || []).find((s) => s && s.id === id) || null;
    const j = readJson(root, `weather/schools/${id}.json`);
    const jsText = readText(root, `weather/schools/${id}.js`);
    const js = jsText == null ? { err: '파일 없음' } : evalProfileJs(jsText, id);
    ctx.schools[id] = { id, entry, registered: !!entry, json: j.v || null, jsonErr: j.err || null, js: js.v || null, jsErr: js.err || null };
  }
  return ctx;
}

const item = (id, title, status, detail, where) => ({ id, title, status, detail: detail || '', where: where || [] });

// ───────────────────────── (a) 프로필 일치·필수 항목 ─────────────────────────
export function checkProfiles(ctx, id) {
  const S = ctx.schools[id], out = [];
  const isDefault = ctx.defaultId === id;
  out.push(S.registered
    ? item('A1', 'schools/index.json 등록', OK)
    : item('A1', 'schools/index.json 등록', WARN, '프로필 파일은 있지만 목록(index.json)에 없어요. 체크리스트를 통과하기 전에는 목록에 올리지 않는 것이 맞아요.', [`weather/schools/${id}.json`]));
  if (S.jsonErr || S.jsErr) {
    out.push(item('A2', '프로필 JSON·JS 읽기', FAIL, [S.jsonErr && `JSON: ${S.jsonErr}`, S.jsErr && `JS: ${S.jsErr}`].filter(Boolean).join(' / '), [`weather/schools/${id}.json`, `weather/schools/${id}.js`]));
    return out;
  }
  out.push(deepEq(S.json, S.js)
    ? item('A2', '프로필 JSON·JS 내용 일치', OK)
    : item('A2', '프로필 JSON·JS 내용 일치', FAIL, '같은 내용이어야 하는 두 파일이 달라요(둘 다 고쳐야 해요).', [`weather/schools/${id}.json`, `weather/schools/${id}.js`]));
  const p = S.json, miss = [];
  if (p.id !== id) miss.push('id가 파일 이름과 달라요');
  if (!p.name || typeof p.name !== 'string') miss.push('name(학교 이름) 없음');
  if (!('storagePrefix' in p)) miss.push('storagePrefix 항목 없음');
  else if (!isDefault && !p.storagePrefix) miss.push('storagePrefix 가 비어 있어요(기본 학교만 비울 수 있어요)');
  else if (!isDefault && p.storagePrefix !== `jm.sch.${id}:`) miss.push(`storagePrefix 가 규칙(jm.sch.${id}:)과 달라요`);
  if (!p.servers || typeof p.servers !== 'object') miss.push('servers(서버 항목) 없음');
  else if (!('msgApiUrl' in p.servers)) miss.push('servers.msgApiUrl 항목 없음(쓰지 않으면 빈 값으로 적어요)');
  if (!p.manifest) miss.push('manifest 항목 없음');
  out.push(miss.length ? item('A3', '필수 항목(id·이름·저장 접두어·서버·manifest)', FAIL, miss.join(', '), [`weather/schools/${id}.json`]) : item('A3', '필수 항목(id·이름·저장 접두어·서버·manifest)', OK));
  // 프로필에 비밀 값이 들어갔는지(값은 출력하지 않아요)
  const hits = [];
  (function walk(o, pth) {
    if (Array.isArray(o)) return o.forEach((x, i) => walk(x, pth + '[' + i + ']'));
    if (o && typeof o === 'object') return Object.keys(o).forEach((k) => walk(o[k], pth ? pth + '.' + k : k));
    if (typeof o === 'string' && o) {
      const key = pth.split('.').pop();
      if (key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).some((w) => ['pin', 'password', 'passwd', 'secret', 'token', 'apikey'].includes(w))) hits.push(pth + ' (비밀 이름의 칸에 값이 있음)');
      else if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(o)) hits.push(pth + ' (이메일 꼴)');
      else if (/\b0\d{1,2}-?\d{3,4}-?\d{4}\b/.test(o)) hits.push(pth + ' (전화번호 꼴)');
    }
  })(p, '');
  out.push(hits.length ? item('A4', '프로필에 비밀·개인정보 값 없음', FAIL, hits.join(', '), [`weather/schools/${id}.json`]) : item('A4', '프로필에 비밀·개인정보 값 없음', OK));
  return out;
}

// ───────────────────────── (b) 다른 학교 이름·id 섞임 ─────────────────────────
function urlKey(u) { const m = /\/macros\/s\/([^/]+)/.exec(u); if (m) return m[1]; return u; }
const urlsOf = (p) => Object.entries((p && p.servers) || {}).filter(([, v]) => typeof v === 'string' && /^https?:\/\//.test(v));

export function mixTokens(ctx, otherId) {
  const O = ctx.schools[otherId].json || ctx.schools[otherId].js;
  if (!O) return [];
  const rules = ctx.rules, common = (rules.scan && rules.scan.commonWords) || [];
  const t = [];
  const add = (kind, value, re) => { if (value) t.push({ kind, other: otherId, re: re || new RegExp(String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }); };
  add('이름', O.name);
  for (const k of ['boardName', 'appShort']) if (O[k] && O[k].length >= 4) add('이름', O[k]);
  if (O.short && O.short.length >= 3 && !common.includes(O.short)) add('이름', O.short);
  add('id', otherId, new RegExp('(^|[^A-Za-z0-9])' + otherId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Za-z0-9]|$)', 'i'));
  if (O.code) add('NEIS코드', O.code, new RegExp('(^|[^0-9])' + String(O.code).replace(/[^0-9A-Za-z]/g, '') + '([^0-9]|$)'));
  add('주소', O.address);
  const chars = ((rules.schools && rules.schools[otherId] && rules.schools[otherId].characters) || []).slice();
  if (O.character && O.character !== 'neutral' && O.character !== otherId) chars.push(O.character);
  for (const c of chars) add('캐릭터', c);
  return t;
}

export function ownFiles(ctx, id) {
  const r = ctx.rules.ownPaths || {};
  const globs = [...(r.common || []), ...((r.extra && r.extra[id]) || [])].map((g) => g.replace(/\{id\}/g, id));
  return ctx.files.filter((f) => anyGlob(globs, f));
}

export function checkMixing(ctx, id) {
  const rules = ctx.rules, exts = rules.scan.textExtensions, maxB = rules.scan.maxFileBytes;
  const me = ctx.schools[id], myP = me.json || me.js || {};
  const myUrls = new Set(urlsOf(myP).map(([, v]) => urlKey(v)));
  const sharedKeys = Object.keys(rules.sharedServers || {}).filter((k) => !k.startsWith('_'));
  const files = ownFiles(ctx, id);
  const findings = [], mentionsSeen = new Set(), allow = rules.allowMentions || [];
  const tokensByOther = {};
  for (const o of ctx.ids) {
    if (o === id) continue;
    const toks = mixTokens(ctx, o);
    // 서버 주소: 이 학교도 쓰는 주소(공유)와 허용 목록의 항목은 섞임이 아니라 (c)에서 다뤄요
    const O = ctx.schools[o].json || ctx.schools[o].js || {};
    for (const [k, v] of urlsOf(O)) {
      if (sharedKeys.includes(k) || myUrls.has(urlKey(v))) continue;
      toks.push({ kind: '서버주소', other: o, re: new RegExp(urlKey(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) });
    }
    tokensByOther[o] = toks;
  }
  let scanned = 0, skipped = 0;
  for (const f of files) {
    const ext = path.extname(f).slice(1).toLowerCase();
    if (!exts.includes(ext)) { skipped++; continue; }
    let st; try { st = fs.statSync(path.join(ctx.root, f)); } catch { continue; }
    if (st.size > maxB) { skipped++; continue; }
    const text = readText(ctx.root, f); if (text == null) continue;
    scanned++;
    const lines = text.split('\n');
    for (const o of Object.keys(tokensByOther)) {
      for (const tok of tokensByOther[o]) {
        for (let i = 0; i < lines.length; i++) {
          if (!tok.re.test(lines[i])) continue;
          if (allow.some((a) => (!a.school || a.school === id) && (!a.other || a.other === o) && (!a.kind || a.kind === tok.kind) && globMatch(a.glob, f))) continue;
          const key = `${f}|${o}|${tok.kind}`;
          if (mentionsSeen.has(key)) continue;
          mentionsSeen.add(key);
          findings.push({ file: f, line: i + 1, other: o, kind: tok.kind });
        }
      }
    }
  }
  const title = `다른 학교 이름·id·주소·NEIS 코드·캐릭터·서버 섞임 없음 (검사 ${scanned}개 파일)`;
  if (!findings.length) return [item('B1', title, OK, skipped ? `글이 아닌 파일 ${skipped}개는 건너뜀` : '')];
  return [item('B1', title, FAIL, findings.map((x) => `${x.file}:${x.line} 에 ${x.other} 학교의 ${x.kind}`).join('\n'), [...new Set(findings.map((x) => x.file))])];
}

// ───────────────────────── (c) 학교 간 중복·공유 서버 ─────────────────────────
export function checkDuplicates(ctx) {
  const per = {}; // id -> items
  const add = (id, it) => (per[id] = per[id] || []).push(it);
  const ids = ctx.ids.filter((i) => ctx.schools[i].json || ctx.schools[i].js);
  const P = (i) => ctx.schools[i].json || ctx.schools[i].js;
  const group = (fn) => { const m = new Map(); for (const i of ids) { const v = fn(i); if (v) { if (!m.has(v)) m.set(v, []); m.get(v).push(i); } } return [...m.values()].filter((a) => a.length > 1); };
  const dupChecks = [
    ['C1', 'id 중복 없음', (i) => P(i).id],
    ['C2', '저장 접두어(storagePrefix) 중복 없음', (i) => P(i).storagePrefix || ''],
    ['C3', '설치 앱 id·시작 주소(manifest) 중복 없음', (i) => manifestKey(ctx, i)],
  ];
  for (const [cid, title, fn] of dupChecks) {
    const dups = group(fn);
    for (const i of ids) {
      const mine = dups.filter((a) => a.includes(i));
      add(i, mine.length ? item(cid, title, FAIL, `${mine.map((a) => a.join('·')).join(', ')} 가 같은 값을 써요`, [`weather/schools/${i}.json`]) : item(cid, title, OK));
    }
  }
  // 서버 공유
  const sharedRules = ctx.rules.sharedServers || {};
  const keys = new Set(); ids.forEach((i) => urlsOf(P(i)).forEach(([k]) => keys.add(k)));
  const sharedFound = {};
  for (const k of keys) {
    for (const g of group((i) => { const v = (P(i).servers || {})[k]; return typeof v === 'string' && /^https?:\/\//.test(v) ? urlKey(v) : ''; })) {
      (sharedFound[k] = sharedFound[k] || []).push(g);
    }
  }
  for (const i of ids) {
    const found = Object.keys(sharedFound).filter((k) => sharedFound[k].some((g) => g.includes(i)));
    if (!found.length) { add(i, item('C4', '서버 주소를 다른 학교와 공유하지 않음', OK)); continue; }
    const lines = [], stat = [];
    for (const k of found) {
      const r = sharedRules[k], group_ = sharedFound[k].find((g) => g.includes(i));
      if (!r) { stat.push(FAIL); lines.push(`servers.${k}: ${group_.join('·')} 가 공유하는데 허용 목록(rules.json sharedServers)에 없어요`); continue; }
      if (r.kind === 'intentional') { stat.push(OK); lines.push(`servers.${k}: 의도된 공유(${r.이유})`); continue; }
      if (r.kind === 'needsSchoolField') {
        const vals = group_.map((g) => (P(g)[r.field] || '').toString());
        const nonDefault = group_.filter((g) => g !== ctx.defaultId);
        const bad = nonDefault.filter((g) => !(P(g)[r.field])).concat(nonDefault.filter((g) => nonDefault.filter((h) => P(h)[r.field] === P(g)[r.field]).length > 1));
        const ev = (r.evidence || []).map((e) => ({ e, ok: (readText(ctx.root, e.file) || '').includes(e.includes) }));
        if (bad.length) { stat.push(FAIL); lines.push(`servers.${k}: 공유 중인데 ${[...new Set(bad)].join('·')} 의 ${r.field} 가 비었거나 겹쳐요(학교 구분 불가)`); }
        else if (ev.some((x) => !x.ok)) { stat.push(FAIL); lines.push(`servers.${k}: 공유 중인데 학교 구분 확인 코드가 없어요 — ${ev.filter((x) => !x.ok).map((x) => x.e.file).join(', ')}`); }
        else { stat.push(WARN); lines.push(`servers.${k}: ${group_.join('·')} 가 공유(${r.field} 로 구분, 화면 쪽 확인 코드 있음). 서버가 school 없는 요청을 거부하는지는 저장소만으로 확인할 수 없어요 — 서버 코드(Code.gs) 확인 필요`); }
        void vals; continue;
      }
      stat.push(WARN); lines.push(`servers.${k}: 공유 종류를 알 수 없어요`);
    }
    add(i, item('C4', '서버 주소를 다른 학교와 공유하지 않음(공유는 허용 목록·구분 필수)', worst(stat), lines.join('\n'), [`weather/schools/${i}.json`]));
  }
  return per;
}
function manifestPath(ctx, id) {
  const p = ctx.schools[id].json || ctx.schools[id].js || {};
  if (!p.manifest) return null;
  return path.posix.normalize(path.posix.join('weather', p.manifest));
}
function manifestKey(ctx, id) {
  const mp = manifestPath(ctx, id); if (!mp) return '';
  const m = readJson(ctx.root, mp).v; if (!m) return '';
  const dir = path.posix.dirname(mp);
  const res = (u) => { const [pa, qs] = String(u || '').split('?'); return path.posix.normalize(path.posix.join(dir, pa)) + (qs ? '?' + qs : ''); };
  return `${res(m.id)}|${res(m.start_url)}`;
}

// ───────────────────────── (d) 승인 해시 ─────────────────────────
export function approvedPath(root) { return path.join(root, 'tools/school-guard/approved.json'); }
export function protectedFiles(ctx, id) {
  const list = (ctx.rules.protect && ctx.rules.protect[id]) || [];
  const globs = list.filter((x) => x && x.glob).map((x) => x.glob);
  return ctx.files.filter((f) => anyGlob(globs, f));
}
export function computeHashes(ctx, id) {
  const h = {}; for (const f of protectedFiles(ctx, id)) h[f] = sha256File(ctx.root, f, ctx.rules.scan.textExtensions); return h;
}
export function checkApproval(ctx, id) {
  const cfg = (ctx.rules.schools && ctx.rules.schools[id]) || {};
  const required = cfg.approval === 'required';
  const title = '보호 파일이 승인된 해시와 같음';
  const list = (ctx.rules.protect && ctx.rules.protect[id]) || [];
  if (!list.length) return [item('D1', title, required ? WARN : OK, required ? '보호 파일 목록(rules.json protect)이 없어요' : '보호 파일 목록 없음(선택)')];
  const cur = computeHashes(ctx, id);
  const ap = readJson(ctx.root, 'tools/school-guard/approved.json');
  const rec = ap.v && ap.v.schools && ap.v.schools[id];
  if (!rec) {
    const how = `승인 기록이 없어요. 사람이 확인한 뒤 \`node tools/school-guard/guard.mjs --approve ${id}\` 로 만들어요(자동으로 만들지 않아요).`;
    return [item('D1', title, required ? WARN : OK, required ? how : '승인 기록 없음(선택 — 승인하면 이후 비교해요)', [])];
  }
  const diffs = [];
  for (const f of Object.keys(rec.files)) { if (!(f in cur)) diffs.push(`${f}: 없어졌어요`); else if (cur[f] !== rec.files[f]) diffs.push(`${f}: 바뀌었어요`); }
  for (const f of Object.keys(cur)) if (!(f in rec.files)) diffs.push(`${f}: 승인 목록에 없는 새 파일`);
  return [diffs.length
    ? item('D1', title, FAIL, `승인 후 바뀐 파일 ${diffs.length}개 — 의도한 변경이면 사람이 확인하고 \`--approve ${id} --force\` 로 다시 승인해요.\n` + diffs.join('\n'), diffs.map((d) => d.split(': ')[0]))
    : item('D1', title + ` (${Object.keys(cur).length}개 파일)`, OK)];
}
export function writeApproval(ctx, id, force) {
  if (!ctx.schools[id]) throw new Error(`알 수 없는 학교: ${id}`);
  const p = approvedPath(ctx.root);
  const ap = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : { version: 1, _설명: '사람이 승인한 보호 파일 해시예요. 자동으로 고치지 않아요. 갱신: node tools/school-guard/guard.mjs --approve <학교id> --force', schools: {} };
  ap.schools = ap.schools || {};
  if (ap.schools[id] && !force) throw new Error(`${id} 승인 기록이 이미 있어요. 바꾸려면 내용을 확인한 뒤 --force 를 붙이세요.`);
  const files = computeHashes(ctx, id);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  if (!Object.keys(files).length) throw new Error('보호 파일이 하나도 없어요(rules.json protect 확인).');
  ap.schools[id] = { approvedAt: new Date().toISOString().slice(0, 10), files };
  fs.writeFileSync(p, JSON.stringify(ap, null, 2) + '\n');
  return { path: p, count: Object.keys(files).length };
}

// ───────────────────────── (e) 새 학교 체크리스트 ─────────────────────────
const PAGE_SKIP = ['tools/**', '**/test/**', 'docs/**', '**/docs/**', 'vendor/**', 'weather/mockup/**', 'weather/lib/**'];
export function profileScriptPages(ctx) {
  const pages = {};
  for (const f of ctx.files) {
    if (!/\.html?$/i.test(f) || anyGlob(PAGE_SKIP, f)) continue;
    const t = readText(ctx.root, f); if (t == null) continue;
    const ids = new Set(); const re = /schools\/([A-Za-z0-9_-]+)\.js/g; let m;
    while ((m = re.exec(t))) if (m[1] !== 'index') ids.add(m[1]);
    if (ids.size) pages[f] = ids;
  }
  return pages;
}
export function checkChecklist(ctx, id, pagesCache) {
  const S = ctx.schools[id], p = S.json || S.js, out = [];
  const isDefault = ctx.defaultId === id;
  const pages = pagesCache || profileScriptPages(ctx);
  const missPages = Object.keys(pages).filter((f) => !pages[f].has(id));
  out.push(missPages.length
    ? item('E1', `HTML 마다 profile script 줄(schools/${id}.js)`, S.registered ? FAIL : WARN, `다음 ${missPages.length}개 화면에 이 학교의 줄이 없어요(다른 학교 줄은 있음):\n` + missPages.join('\n'), missPages)
    : item('E1', `HTML 마다 profile script 줄(schools/${id}.js)`, OK, `${Object.keys(pages).length}개 화면 확인`));
  if (!p) { out.push(item('E2', 'manifest 파일', FAIL, '프로필을 못 읽어 확인할 수 없어요')); return out; }
  const mp = manifestPath(ctx, id), m = mp ? readJson(ctx.root, mp) : { err: 'manifest 항목 없음' };
  if (m.err) out.push(item('E2', '설치 앱 manifest', FAIL, `${mp || ''}: ${m.err}`, mp ? [mp] : []));
  else if (!isDefault) {
    const bad = [];
    if (!String(m.v.id || '').includes(`school=${id}`)) bad.push('id 에 ?school=' + id + ' 가 없어요');
    if (!String(m.v.start_url || '').includes(`school=${id}`)) bad.push('start_url 에 ?school=' + id + ' 가 없어요');
    out.push(bad.length ? item('E2', '설치 앱 manifest(id·start_url 에 학교 표시)', FAIL, bad.join(', '), [mp]) : item('E2', '설치 앱 manifest(id·start_url 에 학교 표시)', OK));
  } else out.push(item('E2', '설치 앱 manifest', OK, '기본 학교의 manifest 는 그대로 둠'));
  // 서버 분리
  const bits = [], st = [];
  if (!isDefault) {
    if (!p.msgboxSchool) { bits.push('msgboxSchool 이 비어 있어요(공유 서버에서 학교를 구분하지 못해요)'); st.push(FAIL); }
    for (const k of ['statsUrl', 'visitorsUrl', 'controlUrl']) {
      const v = p.servers && p.servers[k];
      if (v) for (const o of ctx.ids) if (o !== id && urlsOf(ctx.schools[o].json || {}).some(([kk, vv]) => kk === k && vv === v)) { bits.push(`servers.${k} 가 ${o} 학교와 같아요`); st.push(FAIL); }
    }
  }
  out.push(bits.length ? item('E3', '서버 분리(학교 구분 값·통계·방문자 주소)', worst(st), bits.join('\n'), [`weather/schools/${id}.json`]) : item('E3', '서버 분리(학교 구분 값·통계·방문자 주소)', OK));
  // 자기 보호 항목(원칙 8)
  const pi = (p.protectItems && p.protectItems.length ? p.protectItems : null) || (ctx.rules.schools && ctx.rules.schools[id] && ctx.rules.schools[id].protectItems);
  out.push(pi && pi.length ? item('E4', '학교 자기 보호 항목 기록(원칙 8)', OK, `${pi.length}개 항목(${p.protectItems ? '프로필' : 'rules.json 에 임시 기록 — 프로필로 옮기는 것이 목표'})`) : item('E4', '학교 자기 보호 항목 기록(원칙 8)', WARN, '프로필(protectItems) 또는 rules.json 에 보호 항목이 없어요'));
  return out;
}

// ───────────────────────── (f) 서비스 카탈로그·학교별 스위치 (docs/school-services.md) ─────────────────────────
const SVC_ID = /^[a-z0-9][a-z0-9-]{0,39}$/, SVC_VER = /^\d+\.\d+(\.\d+)?$/, SVC_SCOPES = ['all', 'selected', 'school-only'], SVC_STATUS = ['active', 'planned'];
export function servicePaths(rules) { const r = (rules && rules.services) || {}; return { catalog: r.catalog || 'services/catalog.json', runtime: r.runtimeTable || 'weather/js/school.js' }; }
/** 카탈로그 읽기: { cat, err } — 파일이 없으면 { missing: true } */
export function loadCatalog(ctx) {
  const rel = servicePaths(ctx.rules).catalog, t = readText(ctx.root, rel);
  if (t == null) return { missing: true, rel };
  const j = readJson(ctx.root, rel);
  return j.err ? { err: j.err, rel } : { cat: j.v, rel };
}
/** 카탈로그 모양 검사 → 문제 글 목록(값이 아니라 서비스 id·칸 이름만 적어요) */
export function catalogProblems(cat, knownSchoolIds) {
  const p = [];
  if (!cat || typeof cat !== 'object' || Array.isArray(cat)) return ['최상위가 객체가 아니에요'];
  if (cat.schema !== 1) p.push('schema 가 1 이 아니에요');
  if (!Array.isArray(cat.services)) { p.push('services 가 배열이 아니에요'); return p; }
  const seen = new Set();
  cat.services.forEach((x, i) => {
    const w = x && typeof x === 'object' && !Array.isArray(x) && typeof x.id === 'string' && x.id ? `서비스 ${x.id}` : `services[${i}]`;
    if (!x || typeof x !== 'object' || Array.isArray(x)) { p.push(`${w}: 객체가 아니에요`); return; }
    if (typeof x.id !== 'string' || !SVC_ID.test(x.id)) p.push(`${w}: id 는 영문 소문자·숫자·-만, 40자 이내(밑줄 불가, 허브와 같은 규칙)`);
    else if (seen.has(x.id)) p.push(`${w}: id 가 겹쳐요`); else seen.add(x.id);
    if (typeof x.name !== 'string' || !x.name.trim()) p.push(`${w}: name 이 비었어요`);
    if (!SVC_SCOPES.includes(x.scope)) p.push(`${w}: scope 는 all·selected·school-only 중 하나여야 해요`);
    if (x.scope === 'school-only') {
      if (typeof x.owner !== 'string' || !x.owner) p.push(`${w}: school-only 는 owner(학교 id)가 있어야 해요`);
      else if (knownSchoolIds && !knownSchoolIds.includes(x.owner)) p.push(`${w}: owner 학교 id 가 학교 목록에 없어요`);
    } else if ('owner' in x) p.push(`${w}: owner 는 school-only 일 때만 써요`);
    if (typeof x.version !== 'string' || !SVC_VER.test(x.version)) p.push(`${w}: version 은 "1.0" 같은 모양이어야 해요`);
    if (typeof x.description !== 'string' || !x.description.trim()) p.push(`${w}: description 이 비었어요`);
    if (!SVC_STATUS.includes(x.status)) p.push(`${w}: status 는 active·planned 중 하나여야 해요`);
    const extra = Object.keys(x).filter((k) => !['id', 'name', 'scope', 'owner', 'version', 'description', 'status'].includes(k));
    if (extra.length) p.push(`${w}: 모르는 칸 ${extra.join(', ')}`);
  });
  const extraTop = Object.keys(cat).filter((k) => !['schema', 'services'].includes(k));
  if (extraTop.length) p.push(`최상위에 모르는 칸 ${extraTop.join(', ')}`);
  return p;
}
const svcMap = (cat) => new Map(((cat && cat.services) || []).filter((x) => x && typeof x.id === 'string').map((x) => [x.id, x]));
/** school.js 에 내장된 서비스 표(JMSchoolCore.SERVICES) 읽기 — 실행하지 않고 격리된 vm 에서 export 만 읽어요 */
export function loadRuntimeTable(ctx) {
  const t = readText(ctx.root, servicePaths(ctx.rules).runtime); if (t == null) return { missing: true };
  const mod = { exports: {} };
  try { vm.runInNewContext(t, { module: mod, URL, URLSearchParams, JSON, Object }, { timeout: 2000 }); } catch { return { err: 'school.js 실행 오류' }; }
  const tb = mod.exports && mod.exports.SERVICES;
  return tb && typeof tb === 'object' ? { table: tb } : { none: true };
}
/** 공용: S1 카탈로그 모양 · S5 내장 표와 카탈로그 일치(없는 서비스는 꺼짐이므로, 어긋나면 켜져야 할 것이 꺼지거나 설명과 다르게 동작) */
export function checkServicesCommon(ctx) {
  const out = [], c = loadCatalog(ctx);
  if (c.missing) { out.push(item('S1', '서비스 카탈로그(services/catalog.json) 모양', WARN, `${c.rel} 가 없어요(서비스를 쓰지 않으면 괜찮아요)`, [c.rel])); return out; }
  if (c.err) { out.push(item('S1', '서비스 카탈로그 모양', FAIL, `${c.rel}: ${c.err}`, [c.rel])); return out; }
  const probs = catalogProblems(c.cat, ctx.ids);
  out.push(probs.length ? item('S1', '서비스 카탈로그 모양', FAIL, probs.join('\n'), [c.rel]) : item('S1', `서비스 카탈로그 모양 (서비스 ${c.cat.services.length}개)`, OK));
  if (probs.length) return out;
  const rt = loadRuntimeTable(ctx), title = '카탈로그와 school.js 내장 서비스 표가 같음(모르는 서비스는 꺼짐)';
  if (rt.missing || rt.none) { out.push(item('S5', title, WARN, `${servicePaths(ctx.rules).runtime} 에 서비스 표(SERVICES)가 없어요 — 서비스 스위치가 아직 코드에 없어요`)); return out; }
  if (rt.err) { out.push(item('S5', title, FAIL, rt.err)); return out; }
  const d = [], cm = svcMap(c.cat), rm = new Map(Object.entries(rt.table));
  for (const [id, x] of cm) {
    const r = rm.get(id);
    if (!r) { d.push(`${id}: 카탈로그에는 있는데 school.js 표에 없어요(그러면 항상 꺼짐)`); continue; }
    for (const k of ['scope', 'status']) if (r[k] !== x[k]) d.push(`${id}: ${k} 가 달라요(카탈로그 ${x[k]} / school.js ${r[k]})`);
    if ((r.owner || '') !== (x.owner || '')) d.push(`${id}: owner 가 달라요`);
  }
  for (const id of rm.keys()) if (!cm.has(id)) d.push(`${id}: school.js 표에는 있는데 카탈로그에 없어요`);
  out.push(d.length ? item('S5', title, FAIL, d.join('\n'), [servicePaths(ctx.rules).runtime, c.rel]) : item('S5', title, OK));
  return out;
}
/** 학교별: S2 school-only 는 owner 학교만 켬 · S3 카탈로그에 없는 서비스 id · S4 켜짐 값 모양·기본 꺼짐(planned 는 켤 수 없음) */
export function checkServices(ctx, id) {
  const S = ctx.schools[id], p = S.json || S.js, c = loadCatalog(ctx);
  if (!p || c.missing || c.err || !c.cat || catalogProblems(c.cat, ctx.ids).length) return []; // 카탈로그 문제는 공용 S1 이 알려요
  const cm = svcMap(c.cat), sv = p.services, out = [];
  if (sv != null && (typeof sv !== 'object' || Array.isArray(sv))) return [item('S4', '서비스 스위치 값 모양·기본 꺼짐', FAIL, 'services 가 객체가 아니에요', [`weather/schools/${id}.json`])];
  const entries = Object.entries(sv || {}), where = [`weather/schools/${id}.json`, `weather/schools/${id}.js`];
  const bad = entries.filter(([k, v]) => v && typeof v === 'object' && v.on === true && cm.get(k) && cm.get(k).scope === 'school-only' && cm.get(k).owner !== id).map(([k]) => k);
  out.push(bad.length ? item('S2', 'school-only 서비스는 owner 학교만 켬', FAIL, bad.map((k) => `${k}: 이 학교가 owner 가 아닌데 on:true 예요(실제로는 꺼짐으로 처리되지만 프로필에서 지워요)`).join('\n'), where) : item('S2', 'school-only 서비스는 owner 학교만 켬', OK));
  const unknown = entries.map(([k]) => k).filter((k) => !cm.has(k));
  out.push(unknown.length ? item('S3', '프로필의 서비스가 모두 카탈로그에 있음', WARN, unknown.map((k) => `${k}: 카탈로그에 없는 서비스예요(없으면 꺼짐으로 처리돼요 — 오타인지 확인)`).join('\n'), where) : item('S3', '프로필의 서비스가 모두 카탈로그에 있음', OK));
  const bits = [];
  for (const [k, v] of entries) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) { bits.push(`${k}: { "on": true|false, "ver": "1.0" } 모양이 아니에요`); continue; }
    if (typeof v.on !== 'boolean') bits.push(`${k}: on 은 true 또는 false 여야 해요(없거나 다른 값이면 꺼짐)`);
    if ('ver' in v && (typeof v.ver !== 'string' || !SVC_VER.test(v.ver))) bits.push(`${k}: ver 는 "1.0" 같은 모양이어야 해요`);
    if (v.on === true && cm.get(k) && cm.get(k).status === 'planned') bits.push(`${k}: 아직 만들지 않은(planned) 서비스를 켰어요`);
  }
  out.push(bits.length ? item('S4', '서비스 스위치 값 모양·기본 꺼짐', FAIL, bits.join('\n'), where) : item('S4', `서비스 스위치 값 모양·기본 꺼짐 (선언 ${entries.length}개, 켜짐 ${entries.filter(([, v]) => v && v.on === true).length}개)`, OK));
  return out;
}

// ───────────────────────── 비상 기본값(정문 값)이 다른 학교로 새는 길 (failclosed, 2026-12-08) ─────────────────────────
/** school.js 의 순수 함수 모음(JMSchoolCore) 읽기 — 격리된 vm 에서 export 만 읽어요 */
export function loadSchoolCore(ctx) {
  const t = readText(ctx.root, servicePaths(ctx.rules).runtime); if (t == null) return null;
  const mod = { exports: {} };
  try { vm.runInNewContext(t, { module: mod, URL, URLSearchParams, JSON, Object, Date, Math }, { timeout: 2000 }); } catch { return null; }
  return mod.exports && typeof mod.exports === 'object' ? mod.exports : null;
}
const stripComment = (line) => line.replace(/\s\/\/\s.*$/, '').replace(/\/\*.*?\*\//g, '');
const isCommentLine = (line) => /^\s*(\/\/|\*|\/\*|<!--)/.test(line);
/** G2: 코드에 적힌 정문 값(나이스 코드·시도 B10·좌표·격자·정문 서버 주소·정문 반 목록)이 「닫힌 실패」 보호 없이 비상 기본값으로 쓰이면 실패.
 *  규칙: rules.emergencyDefaults = { patterns:[{id,re}], scan:[glob], exclude:[glob], allow:[{file, ids, evidence:[{file?,includes}], 이유}] }.
 *  허용은 evidence(보호 코드가 실제로 들어 있다는 글자)가 있을 때만 — 보호 코드를 지우면 바로 실패해요. 값 자체는 출력하지 않고 파일:줄·종류만 써요. */
export function checkEmergencyDefaults(ctx) {
  const R = ctx.rules && ctx.rules.emergencyDefaults;
  if (!R) return [];
  const title = '비상 기본값(정문 값)이 다른 학교로 새는 길 없음(닫힌 실패)';
  const pats = (R.patterns || []).map((p) => ({ id: p.id, re: new RegExp(p.re) }));
  const files = ctx.files.filter((f) => anyGlob(R.scan || [], f) && !anyGlob(R.exclude || [], f));
  const hits = [];
  for (const f of files) {
    const t = readText(ctx.root, f); if (t == null) continue;
    t.split('\n').forEach((line, i) => {
      if (isCommentLine(line)) return;
      const code = stripComment(line);
      for (const p of pats) if (p.re.test(code)) hits.push({ file: f, line: i + 1, id: p.id });
    });
  }
  const evOk = (a) => (a.evidence || []).length > 0 && a.evidence.every((e) => { const t = readText(ctx.root, e.file || a.file); return t != null && t.includes(e.includes); });
  const bad = [], used = new Set();
  for (const h of hits) {
    const a = (R.allow || []).find((x) => x.file === h.file && (!x.ids || x.ids.includes(h.id)));
    if (!a) { bad.push(`${h.file}:${h.line} [${h.id}] 허용 목록에 없는 정문 값 사용 — 닫힌 실패 보호를 넣고 rules.json emergencyDefaults.allow 에 이유·증거와 함께 적어요`); continue; }
    if (!evOk(a)) { bad.push(`${h.file}:${h.line} [${h.id}] 허용돼 있지만 보호 코드(증거 글자)가 없어요 — 닫힌 실패 보호가 지워졌어요`); continue; }
    used.add(a);
  }
  const stale = (R.allow || []).filter((a) => !used.has(a) && !ctx.files.includes(a.file)); // 파일이 없어진 허용(정리 대상)
  const detail = bad.join('\n');
  if (bad.length) return [item('G2', title, FAIL, detail, [...new Set(bad.map((b) => b.split(':')[0]))])];
  return [item('G2', title + ` (사용처 ${hits.length}곳 모두 보호 확인${stale.length ? `, 사라진 허용 ${stale.length}건` : ''})`, OK)];
}
/** G3(학교별): 프로필에 칸마다 필요한 값(나이스 코드·좌표·시간표 종류·측정소·메시지함 학교 표시·갤러리 주소·이름·manifest)이 다 있는지 — 없으면 그 칸은 「확인 못 함」이 되고 고장 신고가 가요 */
export function checkFailClosedProfile(ctx, id) {
  if (!ctx.rules || !ctx.rules.emergencyDefaults) return [];
  const S = ctx.schools[id], p = S.json || S.js, isDefault = ctx.defaultId === id, title = '프로필에 칸마다 필요한 값이 다 있음(없으면 그 칸 「확인 못 함」 + 고장 신고)';
  if (isDefault) return [item('G3', '기본 학교: 값이 없으면 정문 기본값(자기 자신의 값)으로 동작', OK)];
  const core = loadSchoolCore(ctx);
  if (!p || !core || typeof core.problems !== 'function') return [item('G3', title, WARN, 'school.js 의 점검 함수(JMSchoolCore.problems)를 읽지 못했어요', ['weather/js/school.js'])];
  const feats = (p.features && typeof p.features === 'object') ? p.features : {};
  const has = (n) => (Object.prototype.hasOwnProperty.call(feats, n) ? !!feats[n] : true);
  const pr = core.problems(p, has);
  return pr.length
    ? [item('G3', title, FAIL, pr.map((x) => `${x.slot}/${x.code} (영향: ${(x.affects || []).join(',')})`).join('\n'), [`weather/schools/${id}.json`, `weather/schools/${id}.js`])]
    : [item('G3', title, OK)];
}

// ───────────────────────── 공용(G4): 입구 페이지의 이동 코드는 학교 지정을 이어야 해요 ─────────────────────────
// 상황판을 거치지 않고 열린 입구 페이지(급식 첫 화면·급식판·시간표·달력 등)가 ../weather/ 로 되돌려 보낼 때 ?school= 를 떨어뜨리면,
// 배봉초·모르는 값도 정문 상황판으로 열려요(원칙 1·3 위반). 입구 목록은 적어 두지 않고 「weather/ 로 가는 이동 코드」를 저장소에서 찾아서 정해요.
//  · 이동 코드 = 한 <script>(또는 .js 파일) 안에 [location 이동(replace·assign·href=·location 별칭)] 과 [weather/ 가 들어간 글자(school= 가 없는 것)] 가 함께 있는 것. <meta refresh> 로 weather/ 로 보내는 것도.
//  · 통과 = rules.json entryCarry.canonical 의 함수(carry)가 그 script 안에 글자 그대로 있고(공백 차이 무시) 이동 주소에 carry( 를 붙였거나, 이동 주소 계산에 JMSchool.url( 을 쓴 것.
const ENTRY_EXT = new Set(['html', 'htm', 'js', 'mjs', 'cjs']);
const NAV_BASE = String.raw`\blocation\s*\.\s*(?:replace|assign)\s*\(|(?:^|[^.\w$])(?:window\s*\.\s*|top\s*\.\s*|parent\s*\.\s*)?location(?:\s*\.\s*href)?\s*=(?!=)`;
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"\\])\/\/[^\n]*/g, (m, a) => a);
const normWs = (s) => String(s).replace(/\s+/g, ' ').trim();
export function entryBlocks(text, ext) {
  if (ext === 'html' || ext === 'htm') {
    const out = [], re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi; let m;
    while ((m = re.exec(text))) { if (/\bsrc\s*=/.test(m[1])) continue; out.push({ code: m[2], at: m.index + m[0].indexOf(m[2]) }); }
    return out;
  }
  return [{ code: text, at: 0 }];
}
/** 한 글 파일에서 weather/ 로 이동시키는 코드를 찾아요 → [{ line, kind: 'script'|'meta', carries: bool, why }] */
export function findWeatherNavs(text, ext, canonical) {
  const found = [], lineOf = (i) => text.slice(0, i).split('\n').length, canon = normWs(canonical || '');
  for (const b of entryBlocks(text, ext)) {
    const code = stripComments(b.code);
    const aliases = [...code.matchAll(/(?:^|[^.\w$])([A-Za-z_$][\w$]*)\s*=\s*(?:window\s*\.\s*)?location\s*[,;)\n]/g)].map((m) => m[1]).filter((a) => a !== 'location');
    const navs = [NAV_BASE, ...aliases.map((a) => String.raw`(?:^|[^.\w$])${a.replace(/\$/g, '\\$')}\s*\.\s*(?:replace|assign)\s*\(|(?:^|[^.\w$])${a.replace(/\$/g, '\\$')}\s*\.\s*href\s*=(?!=)`)];
    const nav = new RegExp(navs.join('|'), 'm').exec(code);
    if (!nav) continue;
    const lit = [...code.matchAll(/(['"`])((?:(?!\1)[^\n])*\bweather\/(?:(?!\1)[^\n])*)\1/g)]
      .filter((m) => !/\b(?:indexOf|lastIndexOf|includes|startsWith|endsWith|match|search|test|split)\s*\(\s*$/.test(code.slice(Math.max(0, m.index - 24), m.index))) // 「주소에 weather/ 가 있나」 비교용 글자는 이동 주소가 아니에요
      .map((m) => m[2]).filter((s) => !/school=/.test(s));
    if (!lit.length) continue;
    const useUrl = /\bJMSchool\s*\.\s*url\s*\(/.test(code), has = canon && normWs(code).includes(canon), called = /\+\s*carry\s*\(/.test(code);
    const ok = useUrl || (has && called);
    found.push({ line: lineOf(b.at) + code.slice(0, nav.index).split('\n').length - 1, kind: 'script', carries: ok,
      why: ok ? '' : !has ? '학교 지정을 잇는 함수(carry)가 rules.json 의 entryCarry.canonical 과 같지 않거나 없어요' : '이동 주소에 +carry(…) 를 붙이지 않았어요' });
  }
  if (ext === 'html' || ext === 'htm') {
    for (const m of text.matchAll(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh[^>]*>/gi)) {
      if (/weather\//.test(m[0]) && !/school=/.test(m[0])) found.push({ line: lineOf(m.index), kind: 'meta', carries: false, why: '<meta refresh> 는 학교 지정을 이을 수 없어요 — 이동 코드(carry)로 바꿔요' });
    }
  }
  return found;
}
export function checkEntryCarry(ctx) {
  const cfg = ctx.rules.entryCarry || {}, title = '입구 페이지 이동 코드가 학교 지정(?school=)을 이음', skipG = cfg.scanExclude || [], skipOk = (cfg.skip || []).map((x) => x.glob);
  const bad = [], okList = [], skipped = [], gatePages = [];
  for (const f of ctx.files) {
    const ext = path.extname(f).slice(1).toLowerCase();
    if (!ENTRY_EXT.has(ext) || anyGlob(skipG, f)) continue;
    const t = readText(ctx.root, f); if (t == null || t.length > 3000000) continue;
    if ((ext === 'html' || ext === 'htm') && /상황판 거쳐 오기/.test(t)) gatePages.push(f);
    for (const n of findWeatherNavs(t, ext, cfg.canonical)) {
      if (anyGlob(skipOk, f)) { skipped.push(f); continue; }
      (n.carries ? okList : bad).push(n.carries ? f : `${f}:${n.line} — ${n.why}`);
    }
  }
  // 점검 도구 자체가 눈이 멀지 않았는지: 「상황판 거쳐 오기」 표시가 있는 페이지는 반드시 이동 코드로 찾혀야 해요
  const seen = new Set([...okList, ...skipped, ...bad].map((s) => s.split(/[:(]/)[0]));
  const lost = gatePages.filter((f) => !seen.has(f) && !anyGlob(skipOk, f));
  if (!cfg.canonical || typeof cfg.canonical !== 'string') return item('G4', title, FAIL, 'rules.json 에 entryCarry.canonical(학교 지정을 잇는 함수 글)이 없어요', ['tools/school-guard/rules.json']);
  if (lost.length) bad.push(...lost.map((f) => `${f} — 「상황판 거쳐 오기」 표시는 있는데 이동 코드로 찾지 못했어요(점검 도구가 못 보는 모양으로 바뀌었어요)`));
  if (bad.length) return item('G4', title, FAIL, `weather/ 로 이동시키는 코드 중 학교 지정을 잇지 않는 곳이 있어요(배봉초·모르는 학교가 정문으로 열려요):\n` + bad.join('\n'), bad.map((s) => s.split(/[:\s]/)[0]));
  const okU = [...new Set(okList)], skU = [...new Set(skipped)];
  if (skU.length) return item('G4', `${title} (${okU.length}곳 통과, 알려진 예외 ${skU.length}곳)`, WARN, `통과: ${okU.join(', ') || '없음'}\n알려진 예외(rules.json entryCarry.skip, 이유 칸 참고 — 고치면 목록에서 빼요): ${skU.join(', ')}`, skU);
  return item('G4', `${title} (${okU.length}곳)`, OK, okU.join(', ') || '이동 코드 없음');
}

// ───────────────────────── 공용(원칙 3 닫힌 실패) ─────────────────────────
export function checkCommon(ctx) {
  const out = [];
  if (ctx.indexErr) out.push(item('G0', 'schools/index.json 읽기', FAIL, ctx.indexErr, ['weather/schools/index.json']));
  else if (!ctx.defaultId || !ctx.schools[ctx.defaultId]) out.push(item('G0', 'schools/index.json 기본 학교', FAIL, 'default 학교가 없거나 프로필이 없어요', ['weather/schools/index.json']));
  else out.push(item('G0', 'schools/index.json 읽기·기본 학교', OK));
  const t = readText(ctx.root, 'weather/js/school.js');
  if (t == null) out.push(item('G1', '닫힌 실패(원칙 3): 학교를 못 찾으면 안내만', WARN, 'weather/js/school.js 를 읽지 못했어요'));
  else if (/from:\s*'invalid'/.test(t) && /jmSchoolNotFound/.test(t)) out.push(item('G1', '닫힌 실패(원칙 3): 학교를 못 찾으면 안내만', OK, '모르는 ?school= 값은 안내 화면만(코드에 안내 처리가 있어요 — 실제 동작은 weather/test/school/ 시험이 확인)'));
  else if (/return\s*\{\s*id:\s*known\[def\]\s*\?\s*def/.test(t)) out.push(item('G1', '닫힌 실패(원칙 3): 학교를 못 찾으면 안내만', WARN,
    '지금 school.js(resolveId)는 알 수 없는 학교 주소(?school=오타)나 깨진 프로필이면 기본 학교(정문)로 열어요. 원칙 3(안내만 보여 주기)은 아직 코드로 지켜지지 않아요. 공용 파일이라 이 작업에서는 고치지 않았고, 고치려면 정문 승인이 필요해요.', ['weather/js/school.js']));
  else out.push(item('G1', '닫힌 실패(원칙 3): 학교를 못 찾으면 안내만', OK, '기본 학교로 대신 열기 코드가 보이지 않아요(정적 확인)'));
  out.push(...checkServicesCommon(ctx));
  out.push(...checkEmergencyDefaults(ctx));
  if (ctx.rules.entryCarry) out.push(checkEntryCarry(ctx));
  return out;
}

// ───────────────────────── 전체 실행 ─────────────────────────
export function runGuard(root, rules, opt = {}) {
  const ctx = loadContext(root, rules);
  const want = !opt.school || opt.school === 'all' ? ctx.ids : [opt.school];
  const dup = checkDuplicates(ctx);
  const pages = profileScriptPages(ctx);
  const res = { root: path.basename(path.resolve(root)), defaultSchool: ctx.defaultId, common: checkCommon(ctx), schools: {} };
  for (const id of want) {
    if (!ctx.schools[id]) { res.schools[id] = { status: FAIL, items: [item('A0', '학교 찾기', FAIL, '알 수 없는 학교 id')] }; continue; }
    const items = [...checkProfiles(ctx, id), ...checkMixing(ctx, id), ...(dup[id] || []), ...checkApproval(ctx, id), ...checkChecklist(ctx, id, pages), ...checkServices(ctx, id), ...checkFailClosedProfile(ctx, id)];
    res.schools[id] = { status: worst(items.map((x) => x.status)), items };
  }
  res.overall = worst([...res.common.map((x) => x.status), ...Object.values(res.schools).map((s) => s.status)]);
  return { res, ctx };
}

const ICON = { [OK]: '통과', [WARN]: '주의', [FAIL]: '실패' };
export function formatTable(res) {
  const L = [];
  L.push('학교별 보호 원칙 검사 결과');
  L.push('='.repeat(40));
  L.push('| 학교 | 결과 | 통과 | 주의 | 실패 |'); L.push('|---|---|---|---|---|');
  for (const [id, s] of Object.entries(res.schools)) {
    const c = (k) => s.items.filter((x) => x.status === k).length;
    L.push(`| ${id} | ${s.status} | ${c(OK)} | ${c(WARN)} | ${c(FAIL)} |`);
  }
  L.push(`| 공용 | ${worst(res.common.map((x) => x.status))} | ${res.common.filter((x) => x.status === OK).length} | ${res.common.filter((x) => x.status === WARN).length} | ${res.common.filter((x) => x.status === FAIL).length} |`);
  const show = (title, items) => {
    L.push(''); L.push(`## ${title}`);
    for (const it of items) {
      L.push(`[${ICON[it.status]}] ${it.id} ${it.title}`);
      if (it.detail && it.status !== OK) for (const d of it.detail.split('\n')) L.push('      ' + d);
      else if (it.detail && it.status === OK) L.push('      ' + it.detail.split('\n')[0]);
    }
  };
  for (const [id, s] of Object.entries(res.schools)) show(`${id} — ${s.status}`, s.items);
  show(`공용 — ${worst(res.common.map((x) => x.status))}`, res.common);
  L.push(''); L.push(`전체 결과: ${res.overall}`);
  return L.join('\n');
}

// ───────────────────────── 명령줄 ─────────────────────────
function parseArgs(argv) {
  const o = { school: 'all', root: path.resolve(HERE, '../..'), failOn: FAIL };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--school') o.school = argv[++i];
    else if (a === '--root') o.root = path.resolve(argv[++i]);
    else if (a === '--json') { o.json = true; if (argv[i + 1] && !argv[i + 1].startsWith('--')) o.jsonFile = argv[++i]; }
    else if (a === '--fail-on') o.failOn = argv[++i];
    else if (a === '--quiet') o.quiet = true;
    else if (a === '--approve') o.approve = argv[++i];
    else if (a === '--force') o.force = true;
    else if (a === '--help' || a === '-h') o.help = true;
  }
  return o;
}
function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.help) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 5).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); return 0; }
  const rules = JSON.parse(fs.readFileSync(path.join(o.root, 'tools/school-guard/rules.json'), 'utf8'));
  if (o.approve) {
    const ctx = loadContext(o.root, rules);
    try { const r = writeApproval(ctx, o.approve, o.force); console.log(`${o.approve} 승인 기록을 만들었어요: ${path.relative(o.root, r.path)} (파일 ${r.count}개). 내용을 확인하고 커밋하세요.`); return 0; }
    catch (e) { console.error('승인 기록을 만들지 않았어요: ' + e.message); return 2; }
  }
  const { res } = runGuard(o.root, rules, { school: o.school });
  if (o.json) {
    const s = JSON.stringify(res, null, 2);
    if (o.jsonFile) fs.writeFileSync(o.jsonFile, s + '\n'); else if (o.quiet) console.log(s);
  }
  if (!(o.json && o.quiet && !o.jsonFile)) { if (!o.quiet || !o.json) console.log(formatTable(res)); }
  if (o.failOn === '없음') return 0;
  if (o.failOn === WARN) return res.overall === OK ? 0 : 1;
  return res.overall === FAIL ? 1 : 0;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(main());
