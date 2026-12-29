// 원칙 시험(docs/school-own-home.md): node --test tools/store/test/own-home.test.mjs
//  원칙 1: 학교 선생님이 여는 화면에 다른 학교 정보가 섞이지 않는다. 브라우저 대신 「주소마다 저장 칸이 따로인 창」을 흉내 내서, 만들어진 화면 코드를 그대로 돌려 봐요.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url)), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'own-')), STORE = 'https://jigu-store.pages.dev';
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
const A = 's=D107000001&f=' + encodeURIComponent('대구가나초등학교') + '&t=t3', B = 's=D107000002&f=' + encodeURIComponent('대구다라초등학교') + '&t=t2', X = 's=D107000004&f=' + encodeURIComponent('대구마바초등학교') + '&t=t3', C = 's=D107000009&m=school&f=' + encodeURIComponent('대구지구학교');
const env = { ...process.env, JM_OWN: JSON.stringify([['gana', 'class', A], ['jigu', 'school', C]]) };
const build = (...a) => execFileSync(process.execPath, [path.join(ROOT, 'tools/store/build.mjs'), ...a], { env, encoding: 'utf8' });
const homes = {}; for (const id of ['anyclass', 'anyschool', 'gana', 'jigu', 'pilotclass', 'pilotmove']) { homes[id] = path.join(TMP, id); build('house', id, homes[id], '--store', STORE); }
const FRONT = path.join(TMP, 'front'); build('front', FRONT, '--now', 'a'.repeat(40), '--next', 'b'.repeat(40), '--now-school', 'c'.repeat(40));
const rd = (id, f = 'index.html') => fs.readFileSync(path.join(homes[id], f), 'utf8');
const OLD = 'https://jigu-class-home.pages.dev', NEW = 'https://jigu-class-gana.pages.dev';

/* ── 흉내 브라우저: 저장 칸은 「맨 위 창의 주소 + 이 창의 주소」마다 따로(요즘 브라우저의 규칙) ── */
class Store { constructor() { this.m = new Map(); } get length() { return this.m.size; } key(i) { return [...this.m.keys()][i] ?? null; } getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { if (this.full) throw new Error('QuotaExceeded'); this.m.set(String(k), String(v)); } removeItem(k) { this.m.delete(k); } }
class Idb {
  constructor() { this.d = new Map(); }
  open(name, version) {
    const r = {}, me = this; queueMicrotask(() => {
      const had = me.d.get(name), db = had || { version: 0, stores: new Map() }; let stop = false;
      const face = { get version() { return db.version; }, close() {}, get objectStoreNames() { const a = [...db.stores.keys()]; a.contains = (x) => a.includes(x); return a; },
        createObjectStore: (n, o = {}) => { db.stores.set(n, { keyPath: o.keyPath ?? null, auto: !!o.autoIncrement, rows: new Map() }); },
        transaction: () => { const t = { objectStore: (n) => { const s = db.stores.get(n), q = (v) => { const x = {}; queueMicrotask(() => { x.result = v; x.onsuccess(); }); return x; }; return { keyPath: s.keyPath, autoIncrement: s.auto, getAllKeys: () => q([...s.rows.keys()]), getAll: () => q([...s.rows.values()]), put: (v, k) => s.rows.set(k ?? v[s.keyPath], v) }; } }; setTimeout(() => t.oncomplete && t.oncomplete()); return t; } };
      r.result = face; r.transaction = { abort: () => { stop = true; } };
      if ((version || db.version || 1) > db.version) { r.onupgradeneeded(); if (stop) { r.onerror({ preventDefault() {} }); return; } db.version = version || 1; me.d.set(name, db); }
      r.onsuccess();
    }); return r;
  }
}
const parts = new Map(), part = (top, me) => { const k = top + '|' + me; if (!parts.has(k)) parts.set(k, { ls: new Store(), idb: new Idb() }); return parts.get(k); };
function open(url, html, { opener = null, parent = null, pages = {} } = {}) {
  const u = new URL(url), hear = [], els = {}, W = { gone: '', frames: [], popups: [] }, top = parent ? parent.top0 : u.origin, box = part(top, u.origin);
  const el = (tag) => ({ tag, style: {}, hidden: false, textContent: '', children: [], appendChild(x) { this.children.push(x); return x; }, insertBefore(x) { return this.appendChild(x); }, remove() { W.frames = W.frames.filter((f) => f !== this); }, focus() {}, setAttribute() {}, getAttribute() { return this.href; } });
  const loc = { origin: u.origin, pathname: u.pathname, search: u.search, hash: u.hash, href: url, reload() { W.gone = 'reload'; }, replace(x) { W.gone = new URL(x, url).href; } };
  Object.assign(W, { top0: top, origin0: u.origin, location: loc, opener, localStorage: box.ls, indexedDB: box.idb, console, URL, URLSearchParams, AbortController, Math, Date, JSON, Promise, Object, Array, Number, String, Error, setTimeout: (f, ms) => { const t = setTimeout(f, ms >= 10000 ? 9e4 : Math.min(ms || 0, 5)); t.unref(); return t; }, clearTimeout, setInterval: () => 0,
    history: { replaceState: (a, b, x) => { const n = new URL(x, loc.href); loc.href = n.href; loc.hash = n.hash; loc.search = n.search; } }, addEventListener: (t, f) => { if (t === 'message') hear.push(f); }, removeEventListener: (t, f) => { const i = hear.indexOf(f); if (i >= 0) hear.splice(i, 1); },
    fetch: async (x) => { if (String(x).endsWith('/ring.json')) { if (pages.noRing) throw new Error('net'); return { ok: true, json: async () => JSON.parse(fs.readFileSync(path.join(FRONT, 'ring.json'), 'utf8')) }; } return { json: async () => ({ ok: true }) }; },
    open: (x) => { const w = open(x, pages[new URL(x).origin], { opener: W, pages }); W.popups.push(w); return face(w, W); } });
  const face = (w, from) => w.face0 && w.face0.get(from) || (w.face0 = w.face0 || new Map(), w.face0.set(from, { postMessage: (m, o) => { if (o !== '*' && o !== w.origin0) return; const data = structuredClone(m); queueMicrotask(() => w.hear.slice().forEach((f) => f({ data, origin: from.origin0, source: face(from, w) }))); } }), w.face0.get(from));
  W.hear = hear; W.window = W; W.globalThis = W; W.parent = parent ? face(parent, W) : W; if (opener) W.opener = face(opener, W);
  const body = el('body'); body.insertBefore = body.appendChild = (x) => { body.children.push(x); if (x.tag === 'iframe') { W.frames.push(x); if (/move\.html$/.test(x.src)) { const c = open(x.src, fs.readFileSync(path.join(top.includes('baebong') ? BFRONT : FRONT, 'move.html'), 'utf8'), { parent: W, pages }); x.contentWindow = face(c, W); } } return x; };
  for (const m of html.matchAll(/<(\w+)[^>]*? id="(\w+)"([^>]*)>/g)) { els[m[2]] = el(m[1]); els[m[2]].hidden = /\bhidden\b/.test(m[3]); }
  const icon = el('link'); W.matchMedia = () => ({ matches: false }); W.navigator = {};
  W.document = { body, title: '', getElementById: (i) => els[i] || null, createElement: el, head: el('head'), querySelector: (q) => (q === 'iframe' ? W.frames.find((f) => /weather/.test(f.src || '')) || null : q === '[rel=manifest]' ? W.document.head.children.find((x) => x.rel === 'manifest') || null : /apple/.test(q) ? icon : null) }; W.els = els;
  vm.createContext(W);
  const key = Object.entries(homes).find(([id]) => rd(id) === html)?.[0];
  for (const m of html.matchAll(/<script(?: src="([^"?]+)[^"]*")?>([\s\S]*?)<\/script>/g)) vm.runInContext(m[1] ? rd(key, m[1]) : m[2], W);
  return W;
}
const J = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'tools/store/setup-core.js'), 'utf8'), Object.assign(J, { globalThis: J, URLSearchParams }));
const wait = (ms = 60) => new Promise((r) => setTimeout(r, ms)), board = (w) => { const f = w.frames.find((x) => /weather/.test(x.src)); return f && { ring: new URL(f.src).pathname.split('/')[1], card: JSON.parse(f.name.slice(8)) }; };
const finish = (w, id) => { const k = 'jm.setup.' + id, s = JSON.parse(w.localStorage.getItem(k)); w.localStorage.setItem(k, JSON.stringify({ ...s, done: true, at: 29900000, name: '우리이름' })); }; // 선생님이 처음 설정을 마침
const fresh = () => parts.clear();

test('원칙 1: 같이 쓰는 집에서도 주소에 학교가 늘 남아서, 즐겨찾기로 다시 열어도 그 학교다', async () => {
  fresh(); const w = open(OLD + '/#' + X, rd('anyclass')); assert.match(w.gone, /setup\/#s=D107000004/); finish(w, 'sd107000004');
  const w2 = open(OLD + '/#' + X, rd('anyclass')); await wait(); assert.equal(board(w2).card.name, '대구마바초등학교');
  open(OLD + '/#' + B, rd('anyclass')); const w3 = open(OLD + '/#' + B, rd('anyclass')); finish(w3, 'sd107000002');
  const again = open(w2.location.href, rd('anyclass')); await wait(); // 그사이 다른 학교를 열었어도
  assert.match(w2.location.href, /#s=D107000004/); assert.equal(board(again).card.id, 'sd107000004'); assert.equal(board(again).card.boardName, '우리이름 상황판');
  assert.ok(!/우리이름/.test(decodeURIComponent(w2.location.href)));
});
test('원칙 1: 한 기기에 두 학교가 있고 주소에 학교가 없으면 짐작하지 않고 묻는다', async () => {
  const w = open(OLD + '/', rd('anyclass')); await wait(); assert.equal(board(w), undefined);
  assert.deepEqual(w.els.wait.children.map((b) => b.textContent), ['대구다라초등학교', '대구마바초등학교']); w.els.wait.children[0].onclick(); assert.match(w.gone, /#s=D107000002/);
  fresh(); const one = open(OLD + '/#' + X, rd('anyclass')); finish(one, 'sd107000004'); const app = open(OLD + '/', rd('anyclass')); await wait(); assert.equal(board(app).card.id, 'sd107000004'); // 한 학교만 쓰는 기기(설치한 앱)는 그대로 열려요
});
test('설치한 앱: 학교마다 따로 설치되고, 두 학교가 있는 기기에서도 자기 학교로 열린다. 옮긴 뒤에는 새 집으로 간다', async () => {
  fresh(); finish(open(OLD + '/#' + X, rd('anyclass')), 'sd107000004'); finish(open(OLD + '/#' + B, rd('anyclass')), 'sd107000002');
  const app = open(OLD + '/?' + X + '&d=1&v=2s', rd('anyclass')); await wait(); assert.equal(board(app).card.id, 'sd107000004');
  const info = app.document.head.children.find((x) => x.rel === 'manifest').href; assert.match(info, /^app\.webmanifest\?s=D107000004/); assert.ok(!/r=/.test(info));
  finish(open(OLD + '/#' + A, rd('anyclass')), 'sd107000001'); part(OLD, OLD).ls.setItem('jm.moved.sd107000001', NEW); assert.ok(open(OLD + '/?' + A + '&d=1&v=2s', rd('anyclass')).gone.startsWith(NEW + '/#s=D107000001'));
  finish(open(NEW + '/#' + A, rd('gana')), 'sd107000001'); const own = open(NEW + '/?' + A + '&d=1&v=2s', rd('gana')); await wait(); assert.equal(board(own).card.id, 'sd107000001'); assert.match(own.document.head.children.find((x) => x.rel === 'manifest').href, /D107000001/);
  const no = open(NEW + '/?' + B, rd('gana')); await wait(); assert.equal(board(no), undefined); assert.equal(no.document.head.children.length, 0); fresh(); // 다른 학교 주소에서는 앱 설치 정보도 달지 않아요
});
test('저장을 막은 브라우저에서는 받은 주소를 줄이지 않는다', () => {
  fresh(); part(OLD, OLD).ls.full = true; const w = open(OLD + '/#' + X + '&d=1&v=2s', rd('anyclass')); assert.equal(w.location.hash, '#' + X + '&d=1&v=2s'); fresh();
});
test('원칙 1: 학교마다 자기 집은 그 학교로만 열리고, 다른 학교 주소는 거절한다', async () => {
  const s = rd('gana'); assert.match(s, /대구가나초등학교/); assert.ok(!/다라초|지구학교/.test(s)); assert.ok(fs.existsSync(path.join(homes.gana, '_worker.js')));
  fresh(); const w = open(NEW + '/', s); assert.match(w.gone, /setup/); open(NEW + '/#' + A, s); finish(open(NEW + '/#' + A, s), 'sd107000001');
  const ok = open(NEW + '/', s); await wait(); assert.equal(board(ok).card.id, 'sd107000001'); assert.equal(board(ok).ring, 'now');
  const no = open(NEW + '/#' + B, s); await wait(); assert.equal(board(no), undefined); assert.match(no.els.say.textContent, /대구가나초등학교 상황판이에요.*대구다라초등학교 것/); assert.equal(no.localStorage.getItem('jm.setup.sd107000002'), null);
});
test('특수학교와 특수학급은 다른 칸의 판을 쓰고, 명단을 못 읽어도 자기 칸으로 간다', async () => {
  const H = 'https://jigu-school-home.pages.dev'; for (const noRing of [false, true]) { fresh(); 
    finish(open(H + '/#' + C.replace('0009', '0008'), rd('anyschool')), 'sd107000008'); const o = open(H + '/#' + C.replace('0009', '0008'), rd('anyschool'), { pages: { noRing } }); await wait(); assert.equal(board(o).ring, 'now-school'); }
});

const SECRET = '별이반 토끼'; // 학생 별칭 같은 것
function used() { // 옛 집에서 쓰던 기기
  fresh(); finish(open(OLD + '/#' + A, rd('anyclass')), 'sd107000001'); const box = part(OLD, STORE);
  box.ls.setItem('jm.sch.sd107000001:alias', SECRET); box.ls.setItem('jm.sch.sd107000001:cls', '1-2'); box.ls.setItem('jm.sch.sd107000002:alias', '남의 것'); box.ls.setItem('jm.store.x', 'x');
  const db = (n, v) => box.idb.d.set(n, { version: 1, stores: new Map([['kv', { keyPath: null, auto: false, rows: new Map([['k', v]]) }]]) }); db('jm-weather-calboard-sd107000001', new Uint8Array([1, 2, 3])); db('jm-weather-calboard-sd107000002', 'other'); return box;
}
const PAGES = { [NEW]: rd('gana') };
test('이사: 고른 반·별칭·그림이 새 집으로 그대로 가고, 다른 학교 것은 안 간다. 옛 집 것은 남는다', async () => {
  const box = used(), o = open(OLD + '/#' + A, rd('anyclass'), { pages: PAGES }); await wait(); assert.equal(o.els.move.hidden, false); assert.equal(board(o).card.id, 'sd107000001'); // 누르기 전에는 쓰던 대로
  o.els.move.onclick(); await wait(200); const n = o.popups[0]; assert.match(o.els.move.textContent, /옮겼어요/); assert.equal(n.gone, NEW + '/');
  const to = part(NEW, STORE); assert.equal(to.ls.getItem('jm.sch.sd107000001:alias'), SECRET); assert.deepEqual([...to.ls.m.keys()].sort(), ['jm.sch.sd107000001:alias', 'jm.sch.sd107000001:cls']);
  assert.deepEqual([...to.idb.d.keys()], ['jm-weather-calboard-sd107000001']); assert.deepEqual([...to.idb.d.get('jm-weather-calboard-sd107000001').stores.get('kv').rows], [['k', new Uint8Array([1, 2, 3])]]);
  assert.equal(box.ls.getItem('jm.sch.sd107000001:alias'), SECRET); assert.ok(!decodeURIComponent(o.gone + n.gone + n.location.href + o.location.href).includes('토끼'));
  const w = open(NEW + '/', rd('gana')); await wait(); assert.equal(board(w).card.boardName, '우리이름 상황판');
  assert.ok(open(OLD + '/', rd('anyclass')).gone.startsWith(NEW + '/')); // 옛 주소·옛 앱은 새 집으로
  const back = open(OLD + '/?old=1', rd('anyclass')); await wait(); assert.equal(back.gone, ''); assert.equal(board(back).card.id, 'sd107000001'); const stay = open(OLD + '/', rd('anyclass')); await wait(); assert.equal(stay.gone, ''); // 되돌리기
});
test('이사: 새 집에서 이미 고친 것은 덮지 않는다', async () => {
  used(); finish(open(NEW + '/#' + A, rd('gana')), 'sd107000001'); part(NEW, STORE).ls.setItem('jm.sch.sd107000001:alias', '새것');
  const o = open(OLD + '/#' + A, rd('anyclass'), { pages: PAGES }); o.els.move.onclick(); await wait(200); assert.equal(part(NEW, STORE).ls.getItem('jm.sch.sd107000001:alias'), '새것'); assert.match(o.els.move.textContent, /옮겼어요/);
});
test('이사: 중간에 못 옮기면 옛 집을 그대로 쓰고, 「옮겼다」고 적지 않는다', async () => {
  used(); part(NEW, STORE).ls.full = true; const o = open(OLD + '/#' + A, rd('anyclass'), { pages: PAGES }); o.els.move.onclick(); await wait(200);
  assert.match(o.els.move.textContent, /못 옮겼어요/); assert.equal(o.localStorage.getItem('jm.moved.sd107000001'), null); assert.equal(part(NEW, NEW).ls.getItem('jm.setup.sd107000001'), null);
  const again = open(OLD + '/#' + A, rd('anyclass')); await wait(); assert.equal(again.gone, ''); assert.equal(board(again).card.id, 'sd107000001');
});
test('이사: 옮기지 않는 학교는 단추도 없고 그대로다. 쓴 적 없는 기기는 바로 새 집으로 간다', async () => {
  fresh(); finish(open(OLD + '/#' + B, rd('anyclass')), 'sd107000002'); const b = open(OLD + '/#' + B, rd('anyclass')); await wait(); assert.equal(b.els.move.hidden, true); assert.equal(b.gone, ''); assert.equal(board(b).card.id, 'sd107000002');
  fresh(); assert.ok(open(OLD + '/#' + A, rd('anyclass')).gone.startsWith(NEW + '/#s=D107000001'));
});
test('이사: 창고는 약속한 집의 부탁만 듣고, 통합 관리에서 열어 볼 때는 옮기지 않는다', async () => {
  const html = fs.readFileSync(path.join(FRONT, 'move.html'), 'utf8'); used(); let got = 0; const evil = open('https://evil.pages.dev/', '<html></html>'); evil.hear.push(() => got++); const f = open(STORE + '/move.html', html, { parent: evil }); f.hear[0]({ data: { type: 'jm-move-get', id: 'sd107000001' }, origin: 'https://evil.pages.dev', source: f.parent }); await wait(); assert.equal(got, 0);
  const v = open(OLD + '/#' + A + '&w=1', rd('anyclass')); await wait(); assert.equal(v.gone, ''); assert.equal(board(v).card.id, 'sd107000001');
});
test('이사 연습 집은 시범 특수학급과 같은 학교이고 연습용이다', async () => {
  fresh(); part('https://jigu-class-pilot.pages.dev', STORE).ls.setItem('jm.sch.pilotclass:cls', '3-1'); const P = 'https://jigu-class-pilot.pages.dev', N = 'https://jigu-class-newpilot.pages.dev';
  const o = open(P + '/', rd('pilotclass'), { pages: { [N]: rd('pilotmove') } }); await wait(); assert.equal(board(o).ring, 'next'); assert.equal(o.els.move.hidden, false); o.els.move.onclick(); await wait(200);
  assert.equal(part(N, STORE).ls.getItem('jm.sch.pilotclass:cls'), '3-1'); const n = open(N + '/', rd('pilotmove')); await wait(); assert.deepEqual([board(n).card.id, board(n).card.practice, board(n).ring], ['pilotclass', true, 'next']);
});
test('상황판이 새 보관함을 만들면 이사 목록에도 적혀 있다', () => {
  const names = new Set(); const look = (d) => { for (const n of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, n.name); if (n.isDirectory()) { if (!/^(test|lib|vendor|admin|node_modules)$/.test(n.name)) look(f); } else if (/\.(js|html)$/.test(n.name)) for (const m of fs.readFileSync(f, 'utf8').matchAll(/\b(?:IDB|DB|IDB_NAME) = ['"]([\w-]+)['"] \+/g)) names.add(m[1]); } };
  for (const d of ['weather/js', 'tray', 'calendar', 'timetable', 'special', 'ws']) look(path.join(ROOT, d)); for (const m of fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/\b(?:IDB|DB|IDB_NAME) = ['"]([\w-]+)['"] \+/g)) names.add(m[1]);
  const W = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'tools/store/move.js'), 'utf8'), Object.assign(W, { globalThis: W })); assert.ok(names.size >= 3); for (const n of names) assert.ok(W.JMMove.DBS.includes(n), n + ' 을 move.js 의 DBS 에 적어 주세요');
});

/* ── 갈래만 골라 보내기: 올리는 스크립트를 진짜로 돌리되, 바깥(클라우드플레어·깃허브)은 흉내 ── */
function send(what, at, sha) {
  const d = fs.mkdtempSync(path.join(TMP, 'send-')), bin = path.join(d, 'bin'), log = path.join(d, 'log'); fs.mkdirSync(bin); fs.writeFileSync(log, ''); fs.writeFileSync(path.join(d, 'v.json'), JSON.stringify(at));
  const sh = (n, b) => fs.writeFileSync(path.join(bin, n), '#!/bin/bash\n' + b, { mode: 0o755 });
  sh('curl', `u="\${!#}"; for a in "$@"; do case "$a" in https://*) u="$a";; esac; done
case "$u" in */tokens/verify) echo '{"result":{"status":"active"}}';; */pages/projects/*) n="\${u##*/}"; echo '{"success":true,"result":{"subdomain":"'$n'.pages.dev","canonical_deployment":{}}}';; */version.json*) cat ${d}/v.json;; *) exit 22;; esac`);
  sh('npx', `[ "$2" = wrangler@4 ] && [ "$3" = pages ] && { n=$(echo "$@" | sed 's/.*--project-name \\([^ ]*\\).*/\\1/'); echo "up $n" >> ${log}; [ -f "$5/version.json" ] && cp "$5/version.json" ${d}/out.json && ls "$5" | tr '\\n' ' ' >> ${log}; }; exit 0`);
  sh('git', 'exit 0'); sh('gh', 'echo behind');
  sh('node', `case "$*" in *check-live*) exit 0;; *"build.mjs program"*) mkdir -p "$3"; exit 0;; esac; exec ${process.execPath} "$@"`);
  const r = spawnSync('bash', ['tools/store/send.sh'], { cwd: ROOT, encoding: 'utf8', env: { ...env, PATH: bin + ':' + process.env.PATH, CLOUDFLARE_API_TOKEN: 'x', CLOUDFLARE_ACCOUNT_ID: 'y', WHAT: what, STORE: 'jigu-store', GITHUB_SHA: sha, GITHUB_RUN_ID: '1', GITHUB_REPOSITORY: 'a/b', GITHUB_STEP_SUMMARY: path.join(d, 'sum') } });
  const out = path.join(d, 'out.json'); return { code: r.status, err: r.stdout + r.stderr, v: fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null, up: fs.readFileSync(log, 'utf8').split('\n').filter((x) => /^(.* )?up /.test(x)).map((x) => x.replace(/^.*up /, '')) };
}
const [a, b, c] = ['a', 'b', 'c'].map((x) => x.repeat(40));
test('보내기: 처음 갈래를 나눌 때 두 갈래 모두 지금 쓰던 판 그대로 시작한다', () => {
  const r = send('시범에 저절로 보내기', { now: a, next: b, prev: c }, 'd'.repeat(40)); assert.equal(r.code, 0, r.err); assert.deepEqual(r.v, { now: a, next: 'd'.repeat(40), prev: c, nowSchool: a, prevSchool: c });
  assert.ok(r.up.every((x) => /^jigu-(store|class-pilot|school-pilot|class-newpilot)$/.test(x)), '진짜 학교 집은 올리지 않는다 ' + r.up); assert.ok(r.up.indexOf('jigu-class-newpilot') < r.up.indexOf('jigu-class-pilot'), '새 집을 먼저');
});
test('보내기: 특수학교에만, 특수학급에만, 모두에게. 되돌리기도 갈래마다', () => {
  const at = { now: a, next: b, prev: c, nowSchool: a, prevSchool: c };
  const s = send('특수학교에만 보내기', at, a); assert.equal(s.code, 0, s.err); assert.deepEqual(s.v, { now: a, next: b, prev: c, nowSchool: b, prevSchool: a }); assert.ok(s.up.every((x) => /^jigu-(store|school-)/.test(x)), s.up);
  const k = send('특수학급에만 보내기', at, a); assert.deepEqual(k.v, { now: b, next: b, prev: a, nowSchool: a, prevSchool: c }); assert.ok(k.up.every((x) => /^jigu-(store|class-)/.test(x)) && !k.up.some((x) => /pilot/.test(x)), k.up);
  assert.deepEqual(send('모두에게 보내기', s.v, a).v, { now: b, next: b, prev: a, nowSchool: b, prevSchool: a }); // 이미 받은 특수학교의 되돌릴 판을 잃지 않아요
  assert.deepEqual(send('특수학교만 이전 판으로 되돌리기', s.v, a).v, { now: a, next: b, prev: c, nowSchool: a, prevSchool: a });
  assert.notEqual(send('특수학교에만 보내기', s.v, a).code, 0); assert.notEqual(send('없는 일', at, a).code, 0);
});

/* ── 배봉초: 정문 주소에서 나와 자기 집으로(6장) ── */
const BN = 'https://jigu-class-baebong.pages.dev', BO = 'https://viceom81.github.io', benv = { ...process.env, JM_BAEBONG: 'on' };
execFileSync(process.execPath, [path.join(ROOT, 'tools/store/build.mjs'), 'house', 'baebong', homes.baebong = path.join(TMP, 'baebong'), '--store', STORE], { env: benv });
const BFRONT = path.join(TMP, 'bfront'); execFileSync(process.execPath, [path.join(ROOT, 'tools/store/build.mjs'), 'front', BFRONT, '--now', 'a'.repeat(40), '--next', 'b'.repeat(40)], { env: benv });
const src = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
/** 옛 주소의 상황판 흉내: 진짜 school.js 로 저장 칸을 나누고, 진짜 baebong-home.js·move.js 를 돌려요 */
function oldBoard(q = '?school=baebong', { on = true, pages = { [BN]: rd('baebong') } } = {}) {
  const w = open(BO + '/meal-tray/weather/' + q, '<body></body>', { pages }), late = [], els = {}, D = w.document;
  D.readyState = 'loading'; D.addEventListener = (t, f) => { if (t === 'DOMContentLoaded') late.push(f); }; D.getElementById = (i) => els[i] || null; D.referrer = ''; D.documentElement = { setAttribute() {}, classList: { add() {} } };
  const add = D.body.appendChild; D.body.appendChild = (x) => { if (x.id) els[x.id] = x; return add(x); };
  const run = (f, code) => { D.currentScript = { src: BO + '/meal-tray/' + f, getAttribute: () => f }; vm.runInContext(code || src(f), w); D.currentScript = null; };
  D.head.appendChild = (x) => { if (x.tag === 'script' && /move\.js$/.test(x.src)) { run('tools/store/move.js'); x.onload(); } return x; };
  w.StorageEvent = class {}; w.navigator = { onLine: true };
  run('weather/schools/jeongmun.js'); run('weather/schools/baebong.js'); run('weather/js/school.js');
  run('weather/js/baebong-home.js', on ? src('weather/js/baebong-home.js').replace("var HOME = '';", `var HOME = '${BN}';`) : undefined);
  D.readyState = 'complete'; late.forEach((f) => { try { f(); } catch (e) {} }); return Object.assign(w, { btn: () => els.move });
}
const B1 = 'jm.sch.baebong:';
function usedBaebong() { fresh(); const b = part(BO, BO); b.ls.setItem(B1 + 'jm-weather.flag.room', '"통합교육실1"'); b.ls.setItem(B1 + 'jm-weather.flag.students', SECRET); b.ls.setItem('jm-weather.user.v1', '정문 선생님 것'); b.ls.setItem('jm-weather.flag.students', '정문 별칭');
  const db = (n, v) => b.idb.d.set(n, { version: 1, stores: new Map([['kv', { keyPath: null, auto: false, rows: new Map([['k', v]]) }]]) }); db('meal-tray-baebong', '배봉 사진'); db('meal-tray', '정문 사진'); return b; }

test('배봉초: 아직 꺼져 있다. 새 집 줄도, 옮기기 단추도 없고 정문 화면 코드는 이 파일을 부르지 않는다', async () => {
  assert.match(src('weather/js/baebong-home.js'), /var HOME = '';/); assert.match(src('tools/store/schools.mjs'), /const BAEBONG = '';/);
  const { HOUSES } = await import('../schools.mjs'); assert.ok(!HOUSES.some((h) => h.id === 'baebong'));
  for (const f of ['weather/index.html', 'weather/js/school.js', 'weather/js/app.js', 'weather/js/config.js']) assert.ok(!/baebong-home/.test(src(f)), f);
  usedBaebong(); const w = oldBoard(undefined, { on: false }); await wait(); assert.equal(w.gone, ''); assert.equal(w.btn(), undefined);
});
test('원칙 1: 배봉초 새 집은 늘 배봉초이고, 주소에 학교 표시가 없어도 정문이 되지 않는다', async () => {
  const s = rd('baebong'); assert.ok(!/정문/.test(s.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''))); assert.ok(!fs.existsSync(path.join(homes.baebong, 'setup')));
  for (const u of ['/', '/?school=jeongmun', '/#' + B]) { fresh(); const w = open(BN + u, s); await wait(); const b = board(w); assert.deepEqual([b.card.id, b.card.code, b.card.practice, b.ring], ['baebong', '7021095', false, 'now'], u); assert.match(w.frames[0].src, /school=baebong/); }
  const real = JSON.parse(src('weather/schools/baebong.json')), w = open(BN + '/', s); await wait(); const c = board(w).card;
  for (const k of Object.keys(real)) if (k !== 'manifest') assert.deepEqual(c[k], real[k], k); // 지금 쓰는 설정 그대로
  assert.equal(JSON.parse(rd('baebong', 'manifest.webmanifest')).name, '배봉초 상황판'); assert.deepEqual(fs.readFileSync(path.join(homes.baebong, 'icons/class-192.png')), fs.readFileSync(path.join(ROOT, 'weather/schools/baebong/icon/icon-192.png')));
});
test('배봉초 새 집의 학사일정: 하루 한 번 만들어 두는 배봉초 파일을 읽는다(다른 학교 파일은 안 읽는다)', async () => {
  fresh(); const h = open(BN + '/', rd('baebong')); await wait(); const card = board(h).card, got = []; assert.equal(card.schedule, BO + '/meal-tray/weather/data/schedule/baebong.json');
  assert.equal(JSON.parse(src('weather/data/schedule/baebong.json')).code, card.code);
  const W = { name: 'jmhouse:' + JSON.stringify(card), location: { search: '', pathname: '/x/', hash: '', href: STORE + '/x/', origin: STORE }, history: { state: null, replaceState() {} }, localStorage: {}, sessionStorage: {}, navigator: {}, document: { addEventListener() {}, write() {} }, XMLHttpRequest: function () {}, fetch: async (u) => { got.push(u); } };
  W.parent = W; vm.runInNewContext(src('tools/store/guard.js'), { window: W, URL, URLSearchParams, Response, Date, Promise, TypeError, Error });
  for (const id of ['baebong', 'jeongmun']) await W.fetch('data/schedule/' + id + '.json');
  assert.deepEqual(got, [card.schedule, 'data/schedule/jeongmun.json']);
});
test('배봉초 이사: 쓰던 설정이 새 집으로 가고, 정문 것은 하나도 안 간다. 옛 주소·짧은 주소·설치한 앱은 새 집으로 간다', async () => {
  const b = usedBaebong(), o = oldBoard(); await wait(); assert.equal(o.gone, ''); assert.equal(o.btn().hidden, false); o.btn().onclick(); await wait(200);
  assert.match(o.btn().textContent, /옮겼어요/); const to = part(BN, STORE); assert.equal(to.ls.getItem(B1 + 'jm-weather.flag.room'), '"통합교육실1"'); assert.equal(to.ls.getItem(B1 + 'jm-weather.flag.students'), SECRET);
  assert.deepEqual([...to.ls.m.keys()].filter((k) => !k.startsWith(B1)), []); assert.ok(![...to.ls.m.values()].some((v) => /정문/.test(v))); assert.deepEqual([...to.idb.d.keys()], ['meal-tray-baebong']); assert.equal(to.idb.d.get('meal-tray-baebong').stores.get('kv').rows.get('k'), '배봉 사진');
  assert.equal(b.ls.getItem('jm-weather.flag.students'), '정문 별칭'); assert.equal(b.ls.getItem(B1 + 'jm-weather.flag.students'), SECRET); assert.ok(!decodeURIComponent(o.popups[0].location.href + o.popups[0].gone).includes('토끼'));
  const start = new URL(JSON.parse(src('weather/schools/baebong/manifest.webmanifest')).start_url, BO + '/meal-tray/weather/schools/baebong/manifest.webmanifest'); assert.equal(start.pathname, '/meal-tray/weather/'); // 설치한 앱이 여는 주소
  for (const q of [start.search, '?school=baebong&via=meal']) assert.equal(oldBoard(q).gone, BN + '/', q); assert.match(src('baebong/index.html'), /location\.replace\('\.\.\/weather\/\?school=baebong'/);
  const jm = oldBoard(''); await wait(); assert.equal(jm.gone, ''); assert.equal(jm.btn(), undefined); assert.equal(jm.JMSchool.id, 'jeongmun'); // 같은 기기의 정문은 그대로 정문
  const back = oldBoard('?school=baebong&old=1'); await wait(); assert.equal(back.gone, ''); assert.equal(back.btn().hidden, false); const stay = oldBoard(); await wait(); assert.equal(stay.gone, ''); // 되돌리기
});
test('배봉초 이사: 쓴 적 없는 기기는 바로 새 집으로. 못 옮기면 옛 상황판 그대로. 새 집에서 이미 정했으면 덮지 않는다', async () => {
  fresh(); const n = oldBoard(); await wait(); assert.equal(n.gone, BN + '/');
  usedBaebong(); part(BN, STORE).ls.full = true; const f = oldBoard(); await wait(); f.btn().onclick(); await wait(200); assert.match(f.btn().textContent, /못 옮겼어요/); const again = oldBoard(); await wait(); assert.equal(again.gone, '');
  usedBaebong(); part(BN, STORE).ls.setItem(B1 + 'jm-weather.flag.room', '"통합교육실2"'); const k = oldBoard(); await wait(); k.btn().onclick(); await wait(200); assert.equal(part(BN, STORE).ls.getItem(B1 + 'jm-weather.flag.room'), '"통합교육실2"'); assert.match(k.popups[0].els.say.textContent, /이미 쓰고 있어요/);
  fresh(); part(BO, BO).idb.d.set('meal-tray-baebong', { version: 1, stores: new Map([['kv', { keyPath: null, auto: false, rows: new Map([['k', 1]]) }]]) }); const p = oldBoard(); await wait(); assert.equal(p.gone, ''); assert.equal(p.btn().hidden, false); // 사진만 있어도 버리지 않아요
});
