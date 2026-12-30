// 종합 점검 시험: node hub/test/health.test.mjs
// 순수 함수(용량 단계·추세·해시 비교·프로필/섞임 검사·점검표·단위) · 수집 도구(저장소를 안 바꿈) · 읽기 전용·키 없음 정적 점검
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { spawnSync, execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url)), HUB = path.resolve(HERE, '..'), ROOT = path.resolve(HUB, '..');
const H = require('../js/health.js'), C = require('../js/core.js');
let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('  X 실패: ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (기대 ' + JSON.stringify(b) + ' / 실제 ' + JSON.stringify(a) + ')');
const section = (t) => console.log('■ ' + t);
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));

section('크기 · 경고선 · 추세');
{
  eq([H.fmtBytes(0), H.fmtBytes(999), H.fmtBytes(1500), H.fmtBytes(31699120), H.fmtBytes(1e9), H.fmtBytes(null), H.fmtBytes(undefined), H.fmtBytes('x')], ['0B', '999B', '1.5KB', '32MB', '1.00GB', '확인 못 함', '확인 못 함', '확인 못 함'], '바이트 글자');
  eq([H.level(799e6, 800e6, 1e9), H.level(800e6, 800e6, 1e9), H.level(1e9, 800e6, 1e9), H.level(null, 1, 2), H.level(5, null, null)], ['ok', 'warn', 'bad', 'unknown', 'ok'], '경고선 800MB · 한도 1GB 단계');
  eq([H.pct(500e6, 1e9), H.pct(2e9, 1e9), H.pct(1, 0), H.pct(null, 1)], [50, 100, 0, 0], '퍼센트(0~100)');
  const hist = [{ t: '2026-11-08', publish: 100e6 }, { t: '2026-11-18', publish: 110e6 }, { t: '2026-12-08', publish: 130e6 }];
  const t = H.trend(hist, 'publish', 800e6, 1e9);
  ok(t.state === 'ok' && Math.abs(t.perDay - 1e6) < 1, '30일 하루 평균 +1MB: ' + t.perDay);
  eq([t.warnDays, t.limitDays], [670, 870], '경고선·한도까지 남은 날');
  ok(/하루 평균 \+1\.0MB\/일/.test(H.trendText(t)) && /670일/.test(H.trendText(t)), '추세 글자: ' + H.trendText(t));
  eq(H.trend([{ t: '2026-12-08', publish: 1 }], 'publish').state, 'few', '점 하나 = 기록 쌓는 중');
  eq(H.trend(null, 'publish').state, 'few', 'history 없음도 안 죽음');
  eq(H.trend([{ t: 'x', publish: 1 }, { t: '2026-01-01', publish: 'a' }], 'publish').state, 'few', '이상한 기록은 무시');
  ok(H.trend([{ t: '2026-12-01', publish: 5e6 }, { t: '2026-12-08', publish: 5e6 }], 'publish', 1e9, 2e9).perDay === 0 && /늘지 않아요/.test(H.trendText(H.trend([{ t: '2026-12-01', publish: 5e6 }, { t: '2026-12-08', publish: 5e6 }], 'publish', 1e9, 2e9))), '변화 없음');
  ok(H.ageDays('2026-12-01T00:00:00Z', Date.parse('2026-12-08T12:00:00Z')) === 7 && H.ageDays('x') === null, '며칠 지났나');
}

section('용량 요약(capacity)');
{
  const cfg = readJson('hub/data/health-config.json');
  eq(H.capacity(null, cfg).known, false, '점검 자료 없음 → known false(확인 못 함)');
  eq(H.capacity({}, cfg).status, 'unknown', '빈 자료도 안 죽음');
  const snap = { repo: { publishBytes: 850e6, sizeKB: 300000 }, folders: [{ path: 'photos', label: '급식', bytes: 90e6, warn: 40e6, limit: 80e6, watched: true }, { path: 'x', bytes: 5, files: 1 }], topFiles: [{ path: 'a.jpg', bytes: 9 }], history: [{ t: '2026-12-01', publish: 800e6, repo: 280000 }, { t: '2026-12-08', publish: 850e6, repo: 300000 }] };
  const c = H.capacity(snap, cfg);
  eq([c.publish.level, c.repo.level, c.folders[0].level, c.folders[1].level, c.status], ['warn', 'ok', 'bad', 'ok', 'bad'], '게시 경고 · 저장소 여유 · 폴더 한도 넘음 → 전체 문제');
  eq([c.repo.bytes, c.trends.repo.state], [300e6, 'ok'], '저장소 KB → 바이트, 추세');
  ok(c.trends.publish.limitDays != null || c.trends.publish.warnDays === null, '게시 추세 계산');
}

section('sha256(순수 자바스크립트) = node crypto');
{
  const same = (buf) => H.sha256(new Uint8Array(buf)) === crypto.createHash('sha256').update(buf).digest('hex');
  ok(same(Buffer.alloc(0)) && same(Buffer.from('abc')) && same(Buffer.from('가나다 한글 ✓')), '짧은 글');
  ok(same(Buffer.alloc(55, 7)) && same(Buffer.alloc(56, 7)) && same(Buffer.alloc(63, 7)) && same(Buffer.alloc(64, 7)) && same(Buffer.alloc(65, 7)), '채우기 경계(55~65바이트)');
  ok(same(fs.readFileSync(path.join(ROOT, 'weather/js/school.js'))) && same(fs.readFileSync(path.join(ROOT, 'index.html'))), '실제 파일(school.js · index.html)');
  ok(same(crypto.randomBytes(100003)), '큰 무작위 파일');
}

section('정문 파일 해시 비교');
{
  const A = 'a'.repeat(64), B = 'b'.repeat(64);
  // 캐시 번호만 바뀐 것은 같은 파일로 봐요(norm 1)
  eq(H.normText("a.js?v=20261210-11&x=1\r\nwindow.APP_V = '20261210-11'; const MEAL_V=\"20261201-3\""), "a.js?v=#&x=1\nwindow.APP_V = '#'; const MEAL_V=\"#\"", '캐시 번호·줄바꿈 정리');
  ok(H.protectHash('<script src="a.js?v=20261209-1">') === H.protectHash('<script src="a.js?v=20261210-11">'), '?v= 만 다르면 같은 해시');
  ok(H.protectHash('<script src="a.js?v=20261209-1">') !== H.protectHash('<script src="b.js?v=20261209-1">'), '다른 글자가 바뀌면 다른 해시');
  ok(H.protectHash('abc') === H.sha256(new TextEncoder().encode('abc')), '정리할 것이 없으면 그냥 SHA-256');
  ok(H.protectHash('정문') === H.sha256(new TextEncoder().encode('정문')), '한글(UTF-8)도 같은 값');
  const approved = { files: { 'x.js': A, 'y.js': A } };
  let r = H.compareHashes(['x.js', 'y.js'], approved, { 'x.js': A, 'y.js': A }, {});
  eq([r.status, r.same, r.changed], ['ok', 2, 0], '모두 같음 → 정상');
  r = H.compareHashes(['x.js', 'y.js'], approved, { 'x.js': A, 'y.js': B }, {});
  eq([r.status, r.changed, r.rows[1].state], ['bad', 1, 'changed'], '하나 다름 → 문제');
  r = H.compareHashes(['x.js', 'y.js'], approved, { 'x.js': A, 'y.js': null }, { 'y.js': A });
  eq([r.status, r.rows[1].source], ['ok', 'snap'], '지금 값을 못 읽으면 저장소 사본으로');
  r = H.compareHashes(['x.js', 'y.js'], approved, { 'x.js': A, 'y.js': A }, { 'x.js': B });
  eq(r.rows[0].state, 'changed', '게시본은 같아도 저장소 사본이 다르면 변동(배포 직전 변경)');
  r = H.compareHashes(['x.js'], approved, {}, {});
  eq([r.status, r.rows[0].state], ['unknown', 'unknown'], '읽은 값이 없으면 확인 못 함');
  r = H.compareHashes(['x.js'], null, { 'x.js': A }, {});
  eq(r.status, 'unknown', '승인값이 없으면 확인 못 함');
  r = H.compareHashes(['x.js'], approved, { 'x.js': 'zz' }, null);
  eq(r.rows[0].state, 'unknown', '이상한 해시는 무시');
  eq(H.compareHashes([], approved, {}, {}).status, 'unknown', '목록이 비면 확인 못 함');
  // 지금 저장소: 승인 파일은 보호 목록 전체를 덮고, 승인값 = 작업 폴더 값
  const cfg = readJson('hub/data/health-config.json'), ap = readJson('hub/data/approved.json');
  eq(Object.keys(ap.files).sort(), cfg.protect.slice().sort(), '승인 파일이 보호 목록과 같은 파일들');
  eq(ap.norm, H.HASH_NORM, '승인 파일이 캐시 번호를 뺀 새 방식(norm)');
  const now = {}; cfg.protect.forEach((p) => { now[p] = H.protectHash(fs.readFileSync(path.join(ROOT, p), 'utf8')); });
  const rr = H.compareHashes(cfg.protect, ap, now, null);
  ok(rr.status === 'ok', '지금 작업 폴더 정문 파일 = 승인값 (다르면 `node tools/hub-health/approve.mjs` — 의도한 변경일 때만): ' + rr.rows.filter((x) => x.state !== 'same').map((x) => x.path));
  ok(cfg.protect.includes('weather/js/school.js') && cfg.protect.includes('weather/js/config.js') && cfg.protect.includes('weather/sw.js') && cfg.protect.includes('index.html') && cfg.protect.includes('weather/index.html'), '보호 목록에 정문 핵심 파일');
}

section('학교 프로필 · 서버 공유 · 섞임 검사(진짜 프로필)');
{
  const idx = readJson('weather/schools/index.json');
  const entries = idx.schools.map((s) => ({ id: s.id, p: readJson(s.profile), err: '' }));
  const def = idx.default;
  eq(entries.map((e) => H.profileHealth(e, def).status), ['ok', 'ok'], '정문 정상 · 배봉 정상');
  const bad = H.profileHealth({ id: 'baebong', p: Object.assign({}, entries[1].p, { storagePrefix: 'jm.sch.other:' }), err: '' }, def);
  ok(bad.status === 'bad' && /저장 접두어/.test(bad.problems[0]), '접두어 틀림 → 문제: ' + bad.problems);
  ok(H.profileHealth({ id: 'jeongmun', p: Object.assign({}, entries[0].p, { msgboxSchool: 'jeongmun' }), err: '' }, def).status === 'bad', '정문에 msgboxSchool 이 들어가면 문제(기존 동작 유지)');
  ok(H.profileHealth({ id: 'baebong', p: Object.assign({}, entries[1].p, { id: 'jeongmun' }), err: '' }, def).status === 'bad', 'id 불일치 → 문제');
  eq([H.profileHealth({ id: 'a1', p: null, err: 'net' }, def).status, H.profileHealth({ id: 'a1', p: null, err: 'http' }, def).status, H.profileHealth({ id: 'a1', p: null, err: 'json' }, def).status], ['unknown', 'bad', 'bad'], '못 불러옴=확인 못 함 · 파일 없음/깨짐=문제');
  const sm = H.serverModes(entries, def, '');
  eq([sm.jeongmun.mode, sm.baebong.mode, sm.baebong.with], ['shared', 'shared', ['jeongmun']], '메시지함 서버: 정문·배봉 공유');
  ok(/^…[A-Za-z0-9_-]{6}$/.test(sm.baebong.tail) && !JSON.stringify(sm).includes('AKfycb'), '서버 주소는 끝 6자만 보여요');
  const own = H.serverModes([{ id: 'jeongmun', p: { servers: { msgApiUrl: 'https://script.google.com/macros/s/AAAA111111/exec' } } }, { id: 'new1', p: { servers: { msgApiUrl: 'https://script.google.com/macros/s/BBBB222222/exec' } } }, { id: 'new2', p: { servers: {} } }, { id: 'new3', p: null }], 'jeongmun', '');
  eq([own.new1.mode, own.new2.mode, own.new3.mode], ['own', 'none', 'unknown'], '전용 · 없음 · 확인 못 함');
  const jm = C.FEATURES.filter((f) => f.jm).map((f) => f.id);
  eq(H.mixRisks(entries, def, C.effectiveFeatures, jm), [], '지금 두 학교: 섞임 없음');
  const dupe = entries.map((e) => e.id === 'baebong' ? { id: 'baebong', p: Object.assign({}, e.p, { servers: Object.assign({}, e.p.servers, { statsUrl: entries[0].p.servers.statsUrl }), features: Object.assign({}, e.p.features, { jmNews: true }) }) } : e);
  const rk = H.mixRisks(dupe, def, C.effectiveFeatures, jm).map((r) => r.text).join('|');
  ok(/statsUrl/.test(rk) && /정문 전용 기능이 켜져/.test(rk), '정문 통계 서버 빌려 쓰기 · 정문 전용 기능 켜짐 잡음: ' + rk);
  const dupe2 = [entries[0], { id: 'baebong', p: Object.assign({}, entries[1].p) }, { id: 'zzz', p: Object.assign({}, entries[1].p, { id: 'zzz' }) }];
  ok(/저장 접두어/.test(H.mixRisks(dupe2, def, C.effectiveFeatures, jm).map((r) => r.text).join('|')), '접두어 겹침 잡음');
}

section('점검표(buildChecklist) · 확인 못 함 처리');
{
  const idx = readJson('weather/schools/index.json');
  const entries = idx.schools.map((s) => ({ id: s.id, p: readJson(s.profile), err: '' }));
  const cfg = readJson('hub/data/health-config.json'), ap = readJson('hub/data/approved.json');
  const live = {}; cfg.protect.forEach((p) => { live[p] = H.protectHash(fs.readFileSync(path.join(ROOT, p), 'utf8')); });
  const tests = [['school', 'pass'], ['hubcore', 'pass'], ['hubserver', 'pass'], ['health', 'pass'], ['privacy', 'pass']].map(([id, s]) => ({ id, label: id, status: s, summary: '178개 통과' }));
  const snap = { v: 1, generatedAt: new Date().toISOString(), repo: {}, hashes: live, tests };
  const man = { baebong: { state: 'ok', start_url: '../../?school=baebong', id: '../../?school=baebong' } };
  const ctx = { entries, defaultId: 'jeongmun', snap, approved: ap, live, cfg, manifests: man, effFn: C.effectiveFeatures, jmIds: C.FEATURES.filter((f) => f.jm).map((f) => f.id), now: Date.now() };
  let cl = H.buildChecklist(ctx);
  const by = (cl) => Object.fromEntries(cl.items.map((i) => [i.id, i.status]));
  eq(by(cl), { profiles: 'ok', rule: 'ok', hash: 'ok', prefix: 'ok', msgbox: 'ok', server: 'ok', features: 'ok', manifest: 'ok', privacy: 'ok', hubtests: 'ok', idb: 'manual', residual: 'manual' }, '모두 정상 + 직접 확인 2개');
  ok(cl.items.find((i) => i.id === 'residual').list.length === 5, '남은 위험 목록 5개(docs/school-isolation.md 4장)');
  // 시험 하나 실패 · 정문 파일 변동
  const live2 = Object.assign({}, live, { 'weather/js/school.js': 'f'.repeat(64) });
  cl = H.buildChecklist(Object.assign({}, ctx, { live: live2, snap: Object.assign({}, snap, { tests: tests.map((t) => t.id === 'school' ? Object.assign({}, t, { status: 'fail' }) : t) }) }));
  eq([by(cl).hash, by(cl).rule], ['bad', 'bad'], '정문 파일 변동 · 학교 구분 시험 실패 → 문제');
  ok(/1개 파일이 승인값과 달라요/.test(cl.items.find((i) => i.id === 'hash').detail), '변동 개수 안내');
  // 전부 못 읽음(오프라인): 죽지 않고 확인 못 함
  cl = H.buildChecklist({ entries: [], defaultId: 'jeongmun', snap: null, approved: null, live: {}, cfg: null, manifests: {}, now: Date.now() });
  const st = by(cl);
  ok(['profiles', 'rule', 'hash', 'prefix', 'msgbox', 'server', 'features', 'privacy', 'hubtests'].every((k) => st[k] === 'unknown'), '오프라인: 자동 점검 모두 「확인 못 함」: ' + JSON.stringify(st));
  ok(H.worst(cl.items.map((i) => i.status)) === 'unknown', '전체도 확인 못 함');
  // 프로필 못 불러옴(네트워크)
  cl = H.buildChecklist(Object.assign({}, ctx, { entries: entries.map((e) => ({ id: e.id, p: null, err: 'net' })) }));
  ok(by(cl).profiles === 'unknown' && by(cl).prefix === 'unknown' && by(cl).features === 'unknown', '프로필 네트워크 실패 → 확인 못 함(문제로 오인하지 않음)');
  // manifest 틀림
  cl = H.buildChecklist(Object.assign({}, ctx, { manifests: { baebong: { state: 'ok', start_url: '../../', id: 'x' } } }));
  eq(by(cl).manifest, 'bad', 'manifest 에 ?school 이 없으면 문제');
  cl = H.buildChecklist(Object.assign({}, ctx, { manifests: { baebong: { state: 'unknown' } } }));
  eq(by(cl).manifest, 'unknown', 'manifest 를 못 읽으면 확인 못 함');
  // 오래된 자료
  cl = H.buildChecklist(Object.assign({}, ctx, { snap: Object.assign({}, snap, { generatedAt: new Date(Date.now() - 12.5 * 86400000).toISOString() }) }));
  ok(/12일 전 결과/.test(cl.items.find((i) => i.id === 'rule').detail), '시험 결과가 며칠 전 것인지 표시: ' + cl.items.find((i) => i.id === 'rule').detail);
  // 학교 줄 · 단위 줄
  const rows = H.schoolRows(entries, 'jeongmun', H.buildChecklist(ctx), { schools: [{ id: 'baebong', bytes: 7e6, lastCommit: '2026-12-08T01:00:00+09:00' }] });
  eq([rows[1].lastCommit, rows[1].bytes, rows[0].bytes, rows[1].server.mode, rows[1].isDefault, rows[0].isDefault], ['2026-12-08T01:00:00+09:00', 7e6, null, 'shared', false, true], '학교 줄(마지막 배포·크기·서버, 자료 없는 정문은 크기 null)');
  const u = H.unitRows(readJson('hub/data/units.json'), { units: [{ id: 'alab', repoSizeKB: 5000, siteOk: true, siteHttp: 200 }, { id: 'board', repoSizeKB: 180000, siteOk: true, pathBytes: 31e6 }] });
  eq([u.length, u[0].status, u[0].size, u[0].siteState, u[1].status, u[1].size, u[1].statusKey], [4, 'ok', 5e6, 'ok', 'ok', 180e6, 'live'], '단위 줄(에이랩 · 상황판 저장소)'); ok(/급식 사진 .*포함/.test(u[1].sizeNote), '급식 사진 크기는 상황판 저장소 안에 적힘: ' + u[1].sizeNote);
  eq(H.unitRows(readJson('hub/data/units.json'), { source: { repo: 'viceom81/meal-tray' }, repo: { sizeKB: 1000 }, units: [] })[1].size, 1e6, '옛 점검 자료여도 이 저장소 크기는 나옴');
  eq(H.unitRows(readJson('hub/data/units.json'), null).map((x) => x.status), ['unknown', 'unknown', 'unknown', 'unknown'], '점검 자료가 없으면 단위도 확인 못 함');
  eq(H.unitRows({ units: [{ id: 'x', name: 'x', repo: '', site: '', status: 'planned' }, { id: 'y', name: 'y', repo: '', site: '', status: 'shared' }] }, null), [], '계획이거나 다른 곳 안에 든 것은 목록에 안 나옴');
  eq(H.unitRows({ units: [{ id: 'a', name: 'a', repo: 'o/r', site: 'https://o.github.io/r/', status: 'live' }] }, { units: [{ id: 'a', repoSizeKB: 1, siteOk: false, siteHttp: 404 }] })[0].status, 'warn', '운영 중인데 사이트가 응답 없음 → 주의');
  eq(H.unitRows(null, null), [], '단위 파일이 없어도 안 죽음');
}

section('설정·단위 파일 모양');
{
  const cfg = readJson('hub/data/health-config.json'), un = readJson('hub/data/units.json');
  ok(cfg.limits.publish.warn === 800000000 && cfg.limits.publish.limit === 1000000000 && cfg.limits.publish.warn < cfg.limits.publish.limit, '게시 경고선 800MB · 한도 1GB');
  ok(cfg.watch.every((w) => w.path && w.warn < w.limit && fs.existsSync(path.join(ROOT, w.path))), '감시 폴더가 실제로 있고 경고선 < 한도');
  ok(cfg.protect.every((p) => fs.existsSync(path.join(ROOT, p))) && cfg.protect.every((p) => !p.startsWith('hub/')), '보호 파일이 있고 hub/ 는 보호 대상 아님');
  ok(cfg.tests.every((t) => t.cmd[0] === 'node' && fs.existsSync(path.join(ROOT, t.cmd[1]))), '시험 목록의 파일이 있어요(node 만)');
  ok(un.units.every((u) => /^[a-z][a-z0-9-]{1,23}$/.test(u.id) && ['live', 'planned', 'shared'].includes(u.status) && (!u.repo || /^[\w.-]+\/[\w.-]+$/.test(u.repo)) && (!u.site || /^https:\/\//.test(u.site))), '단위 id·상태·저장소·주소 모양');
  ok(un.units.some((u) => u.id === 'alab') && un.units.some((u) => u.pathsName === '급식 사진' && u.paths.every((p) => fs.existsSync(path.join(ROOT, p)))) && un.units.every((u) => u.status === 'live' && (u.repo || u.site)), '에이랩·상황판 저장소(급식 사진은 그 안) 등록됨 · 모두 실제로 있는 곳');
  const hj = path.join(ROOT, 'hub/data/health.json');
  if (fs.existsSync(hj)) { const h = JSON.parse(fs.readFileSync(hj, 'utf8')); ok(h.v === 1 && h.repo && Array.isArray(h.folders) && Array.isArray(h.history) && h.history.length >= 1 && h.hashes && Array.isArray(h.tests), 'health.json 모양'); ok(!/ghp_|github_pat_|Bearer |AKfycb|atk|PIN/i.test(fs.readFileSync(hj, 'utf8')), 'health.json 에 키·토큰·서버 주소·PIN 글자 없음'); }
}

section('수집 도구(collect.mjs): 저장소를 안 바꾸고 만든 자료가 앞 시험과 맞음');
{
  const before = execFileSync('git', ['-C', ROOT, 'status', '--porcelain']).toString();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hh-'));
  const out = path.join(tmp, 'health.json');
  const r = spawnSync('node', [path.join(ROOT, 'tools/hub-health/collect.mjs'), '--out', out, '--skip-tests', '--no-network'], { encoding: 'utf8', timeout: 120000 });
  ok(r.status === 0 && fs.existsSync(out), '수집 실행: ' + (r.stderr || r.stdout).slice(0, 150));
  const after = execFileSync('git', ['-C', ROOT, 'status', '--porcelain']).toString();
  eq(after, before, '수집 뒤에도 저장소 변경 없음(--out 한 곳만 씀)');
  const h = JSON.parse(fs.readFileSync(out, 'utf8'));
  const total = execFileSync('git', ['-C', ROOT, 'ls-files', '-z']).toString().split('\0').filter(Boolean).reduce((s, f) => { try { return s + fs.statSync(path.join(ROOT, f)).size; } catch (e) { return s; } }, 0);
  ok(h.repo.publishBytes === total, '게시 크기 = 추적 파일 합계: ' + h.repo.publishBytes + ' / ' + total);
  ok(h.topFiles.length <= 15 && h.topFiles.every((f, i, a) => !i || a[i - 1].bytes >= f.bytes), '큰 파일은 큰 순서');
  ok(h.schools.map((s) => s.id).join() === 'jeongmun,baebong' && h.schools[1].bytes > 0, '학교별 크기');
  ok(h.history.length === 1 && h.history[0].publish === total && h.repo.sizeKB === null, '증가 기록 한 점 · 네트워크 없이 repo.sizeKB null');
  ok(h.tests.every((t) => t.status === 'skipped'), '--skip-tests');
  const cfg = readJson('hub/data/health-config.json');
  eq(Object.keys(h.hashes).sort(), cfg.protect.slice().sort(), '해시 대상 = 보호 목록');
  // 두 번째 실행: 같은 날이면 덮어쓰고, 다른 날 기록은 보존
  const seeded = Object.assign({}, h, { history: [{ t: '2020-01-01', publish: 1, repo: null }].concat(h.history) });
  fs.writeFileSync(out, JSON.stringify(seeded));
  spawnSync('node', [path.join(ROOT, 'tools/hub-health/collect.mjs'), '--out', out, '--skip-tests', '--no-network'], { encoding: 'utf8', timeout: 120000 });
  const h2 = JSON.parse(fs.readFileSync(out, 'utf8'));
  ok(h2.history.length === 2 && h2.history[0].t === '2020-01-01', '증가 기록 이어 붙이기(같은 날은 한 점)');
  ok(!/ghp_|github_pat_|Bearer/.test(fs.readFileSync(out, 'utf8')), '결과 파일에 토큰 없음');
  fs.rmSync(tmp, { recursive: true, force: true });
}

section('읽기 전용 · 키 없음 · 정문 보호(정적 점검)');
{
  const src = ['hub/js/health.js', 'hub/js/health-view.js'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  ok(!/JMHubApi|\.call\(\s*\{|action\s*:|hubSet|hubSend|msgAdmin|method\s*:\s*'(POST|PUT|DELETE|PATCH)'/i.test(code), '서버 부르기·쓰기 동작 없음(읽기 전용)');
  ok(!/localStorage|sessionStorage|indexedDB|document\.cookie|navigator\.sendBeacon|XMLHttpRequest/.test(code), '저장·전송 없음');
  ok(!/api\.github\.com|script\.google\.com|raw\.githubusercontent|https?:\/\//.test(code), '화면 코드는 다른 사이트를 부르지 않음(같은 사이트 파일만)');
  ok(!/ghp_|github_pat_|token/i.test(code), '화면 코드에 토큰 없음');
  const fetches = [...code.matchAll(/fetch\(([^)]*)/g)].map((m) => m[1]);
  ok(fetches.length >= 2 && fetches.every((f) => !/POST|body/.test(f)), 'fetch 는 읽기(GET)만: ' + fetches.length + '곳');
  ok(!/<button[^>]*data-act=/.test(code) && !/<button[^>]*data-hact="(?!reload|goto)/.test(code), '점검 화면 단추는 「다시 확인」·바로가기뿐(쓰기·반영 단추 없음)');
  const html = fs.readFileSync(path.join(HUB, 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(HUB, 'sw.js'), 'utf8');
  ok(/js\/health\.js\?v=/.test(html) && /js\/health-view\.js\?v=/.test(html) && /health\.js\?v=' \+ VER/.test(sw) && /health-view\.js\?v=' \+ VER/.test(sw), 'index.html·sw.js 에 새 파일 등록');
  ok(!/api\.github\.com/.test(html) && /connect-src 'self' https:\/\/script\.google\.com https:\/\/script\.googleusercontent\.com https:\/\/open\.neis\.go\.kr;/.test(html), 'CSP 는 그대로(새 바깥 주소 없음)');
  ok(/href="#\/health"/.test(html), '메뉴에 종합 점검');
  // 워크플로: 토큰은 자동 GITHUB_TOKEN 뿐 · 쓰는 곳은 hub/data/health.json 하나
  const wf = fs.readFileSync(path.join(ROOT, '.github/workflows/hub-health.yml'), 'utf8');
  ok(/schedule:/.test(wf) && /workflow_dispatch:/.test(wf) && /contents: write/.test(wf), '워크플로: 정기 실행 + 수동 실행 + 쓰기 권한');
  ok((wf.match(/secrets\.[A-Z_]+/g) || []).every((s) => s === 'secrets.GITHUB_TOKEN') && !/GEMINI|API_KEY|PIN/.test(wf), '워크플로 비밀: 자동 GITHUB_TOKEN 만');
  ok((wf.match(/git add [^\n]*/g) || []).every((l) => l.trim() === 'git add hub/data/health.json hub/data/datacheck.json'), '워크플로가 올리는 파일은 점검 자료 두 개(health.json · datacheck.json)뿐');
  ok(/fetch-depth: 0/.test(wf) && /collect\.mjs/.test(wf), '워크플로: 전체 기록으로 받아 수집 도구 실행');
  // 수집·승인 도구가 쓰는 곳
  const col = fs.readFileSync(path.join(ROOT, 'tools/hub-health/collect.mjs'), 'utf8');
  ok((col.match(/writeFileSync/g) || []).length === 1 && /OUT/.test(col.match(/writeFileSync\([^)]*\)/)[0]), 'collect.mjs 가 쓰는 곳은 --out 하나');
  ok(!/process\.env\.(?!GITHUB_TOKEN|GITHUB_REPOSITORY)/.test(col) && !/writeFileSync[^;]*TOKEN/.test(col), 'collect.mjs 는 환경변수 토큰을 파일에 쓰지 않음');
}

console.log(fail ? `실패 ${fail} / ${n}` : `모두 통과 ${n}개`);
assert.equal(fail, 0);
