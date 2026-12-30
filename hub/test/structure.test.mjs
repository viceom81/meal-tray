// 구조도·연결표 시험: node hub/test/structure.test.mjs
// 상태 매핑 · 학교×창고 연결 규칙 · 창고별 독립 · 학교 3곳/100곳 · 검색·필터 · 빈 자료 · 오프라인 · 읽기 전용 정적 점검
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url)), HUB = path.resolve(HERE, '..'), ROOT = path.resolve(HUB, '..');
const H = require('../js/health.js'), C = require('../js/core.js'), S = require('../js/structure.js');
let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('  X 실패: ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (기대 ' + JSON.stringify(b) + ' / 실제 ' + JSON.stringify(a) + ')');
const section = (t) => console.log('■ ' + t);
const rj = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const jm = C.FEATURES.filter((f) => f.jm).map((f) => f.id);

const cfg = rj('hub/data/health-config.json'), units = rj('hub/data/units.json'), approved = rj('hub/data/approved.json'), snap0 = rj('hub/data/health.json');
const idx = rj('weather/schools/index.json');
const entries0 = idx.schools.map((s) => ({ id: s.id, name: s.name, short: s.short, p: rj('weather/schools/' + s.id + '.json'), err: '' }));
const live0 = {}; cfg.protect.forEach((f) => { live0[f] = approved.files[f]; }); // 승인값과 같은 게시본이라고 가정
const manifests0 = {}; entries0.forEach((e) => { if (e.id !== 'jeongmun' && e.p.manifest) { const m = rj('weather/' + e.p.manifest); manifests0[e.id] = { state: 'ok', start_url: m.start_url, id: m.id }; } });
const NOW = Date.parse(snap0.generatedAt) + 3600e3;
// 실제 점검에서는 사이트 응답을 받아 와요(수집 환경에 인터넷이 없어 null 로 남은 값만 시험용으로 채움)
const snapOk = JSON.parse(JSON.stringify(snap0)); snapOk.units.forEach((u) => { if (u.id === 'alab') { u.siteOk = true; u.siteHttp = 200; } });
// 점검 자료는 새 집을 올릴 때 새로 만들어요. 여기서는 정문 해시·창고 판을 지금 값으로 채워 둬요(저장소의 health.json 은 일주일 전 것일 수 있어요)
snapOk.hashes = Object.assign({}, approved.files); snapOk.units = snapOk.units.filter((u) => u.id === 'alab').concat(['board', 'store', 'menu'].map((id) => ({ id, siteOk: true, siteHttp: 200 })));
const V1 = 'a'.repeat(40), V2 = 'b'.repeat(40); snapOk.store = { now: V1, next: V2, prev: V1, nowAt: '2026-12-24T01:05:00Z', nextAt: '2026-12-25T05:33:59Z', waiting: 3 };
const base = (o) => Object.assign({ entries: entries0, defaultId: 'jeongmun', snap: snapOk, approved, live: live0, cfg, manifests: manifests0, sharedUrl: '', unitsDoc: units, net: { approved: true }, effFn: C.effectiveFeatures, jmIds: jm, now: NOW }, o || {});
const school = (m, id) => m.schools.find((s) => s.id === id), unit = (m, id) => m.units.find((u) => u.id === id), part = (s, k) => s.parts.find((p) => p.key === k);

section('지금 실제 자료(정문·배봉초 + 에이랩·상황판 저장소·공동 창고·급식 그림 저장소)');
{
  const m = S.build(base());
  eq(m.schools.map((s) => s.id), ['jeongmun', 'baebong'], '학교 목록은 학교 프로필 목록에서');
  eq(m.units.map((u) => u.id), ['alab', 'board', 'store', 'menu'], '실제로 있는 곳 목록은 units.json 에서');
  eq(m.schools.map((s) => s.state), ['ok', 'ok'], '두 학교 모두 정상');
  eq(m.servers.length, 1, '서버 칸 1개'); eq([m.servers[0].shared, m.servers[0].state], [true, 'ok'], '같이 쓰는 서버 = 한도(40곳) 가까이 가기 전까지 정상');
  eq([m.lab.state, m.lab.now, m.lab.wait], ['ok', '시범 판 12월 25일 14:33 · 모두 쓰는 판 12월 24일 10:05', '시범에 아직 안 보낸 변경이 3번 있어요'], '새 기능 보내기 = 창고 판 날짜(한국시간)');
  eq([school(m, 'jeongmun').links.store.link, school(m, 'baebong').links.store.link], ['none', 'none'], '정문·배봉초는 아직 공동 창고에 연결 안 함');
  eq(part(school(m, 'baebong'), 'server').state, 'ok', '학교 칸의 서버 연결 조각도 정상');
  eq(school(m, 'jeongmun').links.alab.link, 'linked', '정문 × 에이랩 = 연결됨(servers.galleryBase)');
  eq(school(m, 'baebong').links.alab.link, 'linked', '배봉 × 에이랩 = 연결됨');
  eq(school(m, 'baebong').links.board.link, 'linked', '배봉 × 상황판 저장소 = 연결됨');
  eq(school(m, 'jeongmun').links.board.link, 'linked', '정문 × 상황판 저장소 = 연결됨');
  eq([m.groups[0].name, m.groups[0].pages], ['깃허브 페이지', '한 페이지를 같이 써요: ' + ['jeongmun', 'baebong'].map((id) => school(m, id).short).join('·')], '정문·배봉초가 한 페이지를 같이 쓰는 실제 모습이 글로 나옴');
  eq(m.counts.bad, 0, '고장 0'); ok(m.counts.warn === 0, '주의 0: ' + m.counts.warn);
  eq(S.summaryText(m.counts).split(' · ').slice(0, 3), ['고장 0', '주의 0', '정상 ' + m.counts.ok], '요약줄 모양');
  eq(part(school(m, 'jeongmun'), 'hash').state, 'ok', '정문 파일 해시 정상');
  eq(unit(m, 'board').state, 'ok', '상황판 저장소 정상(급식 사진 폴더 용량 한도 안)'); ok(unit(m, 'board').size > 1e6 && /급식 사진/.test(unit(m, 'board').what), '예전 급식 사진은 상황판 저장소 칸 안에 적힘');
  eq(m.schools.map((s) => s.links.menu.link), ['linked', 'linked'], '정문·배봉초 × 급식 그림 저장소 = 연결됨');
  const s0 = JSON.stringify(m); ok(!/https?:\/\/script\.google/.test(s0) && !/AKfy/.test(s0), '서버 주소 전체가 결과에 안 들어감(끝 6자만)');
}

section('매핑표: 점검 결과 → 칸 상태');
{
  const mut = (f) => { const e = JSON.parse(JSON.stringify(entries0)); f(e); return e; };
  // 설정 파일
  let m = S.build(base({ entries: mut((e) => { e[1].p.level = 'zzz'; }) })); eq([part(school(m, 'baebong'), 'profile').state, school(m, 'baebong').state], ['bad', 'bad'], '프로필 규칙 위반 → 설정 파일 고장 → 학교 고장');
  m = S.build(base({ entries: mut((e) => { e[1].p = null; e[1].err = 'net'; }) })); eq(['profile', 'storage', 'manifest', 'server', 'features'].map((k) => part(school(m, 'baebong'), k).state), Array(5).fill('unknown'), '프로필 못 불러옴 → 전부 확인 못 함');
  eq(school(m, 'baebong').state, 'unknown', '학교 칸 전체도 확인 못 함'); eq(school(m, 'baebong').links.alab.state, 'unknown', '연결도 확인 못 함');
  m = S.build(base({ entries: mut((e) => { e[1].p = null; e[1].err = 'http'; }) })); eq(part(school(m, 'baebong'), 'profile').state, 'bad', '프로필 파일 없음(http) → 고장');
  // 저장칸
  m = S.build(base({ entries: mut((e) => { e[1].p.storagePrefix = ''; }) })); eq(part(school(m, 'baebong'), 'storage').state, 'bad', '저장 접두어 비움 → 저장칸 고장');
  m = S.build(base({ entries: mut((e) => { e[1].p.storagePrefix = 'jm.sch.x:'; e[1].p.id = 'baebong'; }) })); eq(part(school(m, 'baebong'), 'storage').state, 'bad', '접두어 어긋남 → 고장');
  m = S.build(base({ entries: mut((e) => { e[0].p.storagePrefix = 'jm.sch.baebong:'; e[1].p.msgboxSchool = ''; }) })); eq(part(school(m, 'jeongmun'), 'storage').state, 'bad', '정문 접두어가 비어 있지 않음 → 고장');
  m = S.build(base({ entries: mut((e) => { e[1].p.msgboxSchool = 'jeongmun'; }) })); eq(part(school(m, 'baebong'), 'storage').state, 'bad', '메시지함 값 어긋남 → 고장');
  // 설치 앱
  m = S.build(base({ manifests: { baebong: { state: 'ok', start_url: './?x', id: './?y' } } })); eq(part(school(m, 'baebong'), 'manifest').state, 'bad', 'manifest 에 ?school= 없음 → 고장');
  m = S.build(base({ manifests: { baebong: { state: 'missing' } } })); eq(part(school(m, 'baebong'), 'manifest').state, 'bad', 'manifest 파일 없음 → 고장');
  m = S.build(base({ manifests: {} })); eq(part(school(m, 'baebong'), 'manifest').state, 'unknown', 'manifest 못 읽음 → 확인 못 함');
  // 서버 연결
  m = S.build(base({ entries: mut((e) => { e[1].p.servers.msgApiUrl = 'https://script.google.com/macros/s/AKfycbzzzzzzzzzzzzzzzzzzzzzzzz/exec'; }) })); eq([part(school(m, 'baebong'), 'server').state, m.servers.length, m.servers.every((s) => s.state === 'ok')], ['ok', 2, true], '서버를 따로 쓰면 정상(전용) · 서버 칸 2개');
  m = S.build(base({ entries: mut((e) => { e[1].p.servers.msgApiUrl = ''; }) })); eq(part(school(m, 'baebong'), 'server').state, 'plan', '서버 연결 없음 → 아직 안 함(연결 안 함)');
  m = S.build(base({ entries: mut((e) => { e[1].p.servers.statsUrl = e[0].p.servers.statsUrl; }) })); eq([part(school(m, 'baebong'), 'server').state, school(m, 'baebong').state], ['bad', 'bad'], '정문 통계 서버를 빌려 씀 → 고장');
  // 정문 전용 기능
  const jid = jm[0]; m = S.build(base({ entries: mut((e) => { e[1].p.features = Object.assign({}, e[1].p.features, { [jid]: true }); }) })); ok(['ok', 'bad'].includes(part(school(m, 'baebong'), 'features').state), '정문 전용 기능 조각 있음(' + part(school(m, 'baebong'), 'features').state + ')');
  // 정문 파일 해시
  m = S.build(base({ live: Object.assign({}, live0, { 'weather/js/school.js': 'a'.repeat(64) }) })); eq([part(school(m, 'jeongmun'), 'hash').state, school(m, 'jeongmun').state], ['bad', 'bad'], '정문 파일이 승인값과 다름 → 고장');
  m = S.build(base({ approved: { v: 1, files: {} }, net: { approved: true } })); eq(part(school(m, 'jeongmun'), 'hash').state, 'warn', '승인 기록 없음 → 주의');
  m = S.build(base({ approved: null, net: { approved: false } })); eq(part(school(m, 'jeongmun'), 'hash').state, 'unknown', '승인 파일 못 읽음 → 확인 못 함');
  m = S.build(base({ live: {}, snap: Object.assign({}, snapOk, { hashes: {} }) })); eq(part(school(m, 'jeongmun'), 'hash').state, 'unknown', '지금 값을 못 읽음 → 확인 못 함');
  // 창고
  const su = (f) => { const s = JSON.parse(JSON.stringify(snapOk)); f(s); return s; };
  m = S.build(base({ snap: su((s) => { s.units[0].siteOk = false; s.units[0].siteHttp = 404; }) })); eq([unit(m, 'alab').state, unit(m, 'alab').parts[0].state], ['bad', 'bad'], '창고 사이트 응답 없음 → 고장');
  m = S.build(base({ snap: su((s) => { s.units[0].siteOk = null; }) })); eq(unit(m, 'alab').state, 'unknown', '사이트 응답 못 확인 → 확인 못 함');
  m = S.build(base({ snap: su((s) => { s.folders.find((f) => f.path === 'photos').bytes = 50e6; }) })); eq(unit(m, 'board').state, 'warn', '창고 폴더 경고선 넘음 → 주의');
  m = S.build(base({ snap: su((s) => { s.folders.find((f) => f.path === 'photos').bytes = 90e6; }) })); eq(unit(m, 'board').state, 'bad', '창고 폴더 한도 넘음 → 고장');
  const extra = (o) => ({ units: units.units.concat([Object.assign({ id: 'future', name: '새 창고', repo: 'x/y', site: '', status: 'live', paths: [] }, o)]) });
  m = S.build(base({ unitsDoc: extra() })); ok(m.units.length === 5, '실제로 생긴 창고를 한 줄 더하면 칸이 하나 더 생김(units.json 에서 생성)');
  for (const [o, w] of [[{ status: 'planned' }, '계획'], [{ status: 'shared', repo: '' }, '다른 곳 안에 든 것'], [{ repo: '', site: '' }, '저장소도 주소도 없는 것']]) { m = S.build(base({ unitsDoc: extra(o) })); eq([m.units.length, m.counts.plan, m.schools.every((s) => !s.links.future)], [4, 0, true], w + '은 칸·연결표·개수 어디에도 안 나옴'); }
  // 점검 자료가 오래됨 / 없음
  const old = Object.assign({}, snapOk, { generatedAt: '2026-11-01T00:00:00Z' });
  m = S.build(base({ snap: old })); eq([unit(m, 'alab').state, m.rule.state, m.repo.state], ['warn', 'warn', 'warn'], '오래된 점검 자료 → 마지막 성공 내용 표시 중(주의)'); ok(/마지막 성공 내용/.test(m.rule.now), '그 이유가 글로 나옴');
  m = S.build(base({ snap: null })); eq([unit(m, 'alab').state, m.rule.state, m.repo.state], ['unknown', 'unknown', 'unknown'], '점검 자료 없음 → 확인 못 함');
  m = S.build(base({ snap: Object.assign({}, snapOk, { tests: [{ id: 'school', status: 'fail', summary: '3개 실패' }] }) })); eq(m.rule.state, 'bad', '학교 구분 시험 실패 → 고장');
}

section('공동 창고를 쓰는 학교(tools/store/schools.mjs 에 더하면 저절로)');
{
  const os = await import('node:os'), { execFileSync } = await import('node:child_process'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'st-'));
  execFileSync('node', [path.join(ROOT, 'tools/lab-home/build.mjs'), dir]);
  const houses = JSON.parse(fs.readFileSync(path.join(dir, 'data/houses.json'), 'utf8')).houses; fs.rmSync(dir, { recursive: true, force: true });
  const withSite = (hs, v) => Object.assign({}, snapOk, { houses: hs.map((h) => ({ id: h.id, siteOk: v })) });
  let m = S.build(base({ houses, snap: withSite(houses, true) }));
  eq(m.schools.map((s) => [s.id, s.state]), [['jeongmun', 'ok'], ['baebong', 'ok'], ['pilotschool', 'ok'], ['pilotclass', 'ok']], '시범학교 두 곳까지 네 학교, 모두 정상');
  eq([m.counts.bad, m.counts.unknown, m.mixCount], [0, 0, 0], '고장·확인 못 함·섞임 없음');
  eq(unit(m, 'store').readers, ['pilotschool', 'pilotclass'], '공동 창고에는 시범학교 두 곳이 이어짐'); eq([unit(m, 'store').real, unit(m, 'store').practice, unit(m, 'board').readers], [0, 2, ['jeongmun', 'baebong']], '연습용은 진짜 학교와 따로 셈 · 상황판 저장소에서 바로 열리는 곳은 정문·배봉초뿐'); eq(unit(m, 'menu').readers, ['jeongmun', 'baebong', 'pilotschool', 'pilotclass'], '급식 그림 저장소는 모든 학교가 같이 씀');
  eq(m.groups.map((x) => [x.real, x.practice, S.countText(x.real, x.practice)]), [[2, 0, '2곳'], [0, 1, '연습용 1곳'], [0, 1, '연습용 1곳']], '갈래마다 진짜 학교와 연습용을 나눠 셈');
  eq(S.explain(m, { kind: 'school', id: 'pilotclass', part: 'ring' }).now, '새 기능을 먼저 보는 시범 판이에요(12월 25일 14:33)', '쓰는 판 설명');
  const real = JSON.parse(JSON.stringify(houses[0])); Object.assign(real, { id: 'newone', name: '새로운학교', short: '새로운', practice: false, ring: 'now' }); Object.assign(real.p, { id: 'newone', storagePrefix: 'jm.sch.newone:' });
  let more = houses.concat([real]); m = S.build(base({ houses: more, snap: withSite(more, true) }));
  eq([m.schools.length, school(m, 'newone').state, school(m, 'newone').tagline], [5, 'ok', '특수학교용'], '학교를 하나 더하면 칸이 하나 늘어남');
  m = S.build(base({ houses, snap: withSite(houses, false) })); eq([school(m, 'pilotschool').state, school(m, 'jeongmun').state], ['bad', 'ok'], '학교 집이 안 열리면 그 학교만 고장');
  m = S.build(base({ houses, snap: Object.assign({}, snapOk, { store: null }) })); eq([school(m, 'pilotschool').state, unit(m, 'store').state, m.lab.state], ['unknown', 'unknown', 'unknown'], '못 읽은 것은 확인 못 함');
  real.p.storagePrefix = 'jm.sch.baebong:'; m = S.build(base({ houses: more, snap: withSite(more, true) })); eq([part(school(m, 'newone'), 'storage').state, m.mixCount], ['bad', 1], '저장칸이 다른 학교와 겹치면 고장');
  real.p.storagePrefix = 'jm.sch.newone:'; real.p.servers.statsUrl = entries0[0].p.servers.statsUrl; m = S.build(base({ houses: more, snap: withSite(more, true) })); eq(part(school(m, 'newone'), 'server').state, 'bad', '정문 서버를 빌려 쓰면 고장');
}

section('주소로 연결한 학교: 목록에 생기면 구조도에 저절로');
{
  const url = entries0[0].p.servers.msgApiUrl;
  const link = (i, o) => Object.assign({ id: 'sb10' + (7000001 + i), name: '가짜' + i + '초등학교', short: '가짜' + i, lane: i % 4 ? 'class' : 'school', atpt: 'B10', code: String(7000001 + i), place: '서울 종로구', gu: '종로구', reported: true, at: 0, checked: 'ok', url: 'https://x.example/#s' }, o || {});
  const hs = [{ id: 'pilotschool', model: 'school', modelLabel: '특수학교용', name: '시범 특수', short: '시범', practice: true, ring: 'next', url: '', p: Object.assign(JSON.parse(JSON.stringify(entries0[1].p)), { id: 'pilotschool', storagePrefix: 'jm.sch.pilotschool:', msgboxSchool: 'pilotschool', servers: { msgApiUrl: 'mock', galleryBase: units.units[0].site }, manifest: '' }) }];
  const snapL = Object.assign({}, snapOk, { houses: ['pilotschool', 'anyclass', 'anyschool'].map((id) => ({ id, siteOk: true })) });
  const B = (links, h) => S.build(base({ links, houses: h || hs, sharedUrl: url, snap: snapL }));
  const N = (n) => Array.from({ length: n }, (_, i) => link(i));
  let m = B(N(3));
  eq([m.schools.length, m.counts.bad, m.counts.warn], [6, 0, 0], '지금 자리 2 + 시범 1 + 연결 3 = 6곳, 고장·주의 없음');
  eq(m.groups.map((x) => [x.id, x.members.length]), [['own', 2], ['school', 2], ['class', 2]], '갈래마다 저절로 나뉨');
  eq(m.groups.map((x) => x.pages).slice(1), ['한 곳만 써요: 가짜0 · 연습용은 페이지가 따로예요', '한 페이지를 같이 써요: 가짜1·가짜2'], '누가 한 페이지를 같이 쓰는지 실제대로');
  ok(/가짜1·가짜2 2곳이 한 페이지를 같이 쓰고/.test(S.explain(m, { kind: 'school', id: link(1).id }).meaning), '학교 설명에도 같은 페이지를 쓰는 학교가 나옴');
  eq(m.servers.filter((x) => x.shared).map((x) => [x.members.length, x.state]), [[5, 'ok']], '같이 쓰는 서버에 5곳(연습용은 안 셈)');
  eq(part(school(m, 'pilotschool'), 'server').state, 'ok', '연습용 서버 = 정상');
  eq([B([link(0, { reported: false })]).schools.find((x) => x.linked).waiting, B([link(0, { reported: false })]).schools.find((x) => x.linked).state], [true, 'ok'], '처음 설정 전 = 기다림(고장 아님)');
  eq(B([link(0, { checked: 'bad' })]).schools.find((x) => x.linked).state, 'warn', '나이스에 없는 학교 = 주의');
  const sv = (n) => B(N(n)).servers.find((x) => x.shared).state;
  eq([sv(29), sv(30), sv(37), sv(38)], ['ok', 'warn', 'warn', 'bad'], '서버: 31곳까지 정상 · 32곳부터 주의 · 40곳이면 고장');
  const moved = JSON.parse(JSON.stringify(hs[0])); Object.assign(moved, { id: 'own1', practice: false, moves: link(1).id });
  ok(!B(N(3), hs.concat([moved])).schools.some((x) => x.id === link(1).id), '자기 집으로 옮긴 학교는 두 번 안 셈');
}

section('Claude에게 맡기기 단추');
{
  const F = require('../js/fix.js'), u = new URL(F.url([{ title: '정문 & "파일"', state: '고장', now: '가나다', todo: '라마' }]));
  eq([u.origin + u.pathname, u.searchParams.get('repositories')], ['https://claude.ai/code', 'viceom81/meal-tray'], '내 Claude 새 작업 화면 · 저장소 미리 고름');
  ok(/정문 & "파일" \(고장\)/.test(u.searchParams.get('prompt')) && /합치기는 제가 확인한 뒤에/.test(u.searchParams.get('prompt')), '고장 내용과 부탁이 미리 적힘');
  ok(F.url(Array(200).fill({ title: '가'.repeat(50), state: '고장', now: '나'.repeat(50) })).length < 24000, '문제가 많아도 주소가 너무 길어지지 않음');
  const b = F.button([{ title: '<img src=x>', state: '고장', now: '' }]); ok(!/<img/.test(b) && /rel="noopener noreferrer"/.test(b) && /target="_blank"/.test(b), '새 창 · 글자 그대로'); eq(F.button([]), '', '문제가 없으면 단추 없음');
}

section('정문 승인값: 선생님이 합친 PR 만 저절로');
{
  const { decide } = await import('../../tools/hub-health/auto-approve.mjs');
  const run = (m) => decide({ approved: { files: { a: '1', b: '1' } }, protect: ['a', 'b'], owner: 'o', today: 'T', hashOf: (f) => (f === 'a' ? '2' : '1'), commitsOf: () => ['x', 'y'], mergedBy: (c) => m[c] });
  eq(run({ x: { pr: 1, by: 'o' }, y: { pr: 2, by: 'o' } }).doc.files, { a: '2', b: '1' }, '모두 선생님이 합쳤으면 승인');
  eq([run({ x: { pr: 1, by: 'o' }, y: null }), run({ x: { pr: 1, by: 'o' }, y: { pr: 2, by: '남' } })].map((r) => [r.doc.files.a, r.held[0].sha]), [['1', 'y'], ['1', 'y']], 'PR 없이 바뀌었거나 다른 사람이 합쳤으면 그대로 고장');
}

section('학교 × 창고 연결 규칙(읽기만)');
{
  const U = units.units, alab = U[0], board = U[1], meal = { id: 'meal', linkedBy: [{ profile: 'trayPhotos.base', startsWith: ['photos'], ifMissing: 'linked', feature: 'tray' }] };
  const L = (p, u) => S.linkOf(p, u).link;
  eq([L(null, alab), L({}, alab), L({ servers: { galleryBase: '' } }, alab), L({ servers: { galleryBase: 'https://viceom81.github.io/jm-gallery' } }, alab), L({ servers: { galleryBase: 'https://other.example/x/' } }, alab)], ['unknown', 'unknown', 'none', 'linked', 'none'], '에이랩: 프로필 없음/칸 없음=확인 못 함, 빈 값·다른 주소=연결 안 함, 같은 주소(끝 / 무시)=연결됨');
  eq([L({ trayPhotos: { base: 'photos_x/' } }, meal), L({ trayPhotos: { base: 'tray/x/' } }, meal), L({}, meal)], ['linked', 'none', 'linked'], '급식 사진: startsWith 규칙 · 칸이 없으면 공용 photos/ 를 써서 연결(ifMissing)');
  eq([L({ features: { tray: false } }, meal), L({ features: { tray: true } }, meal)], ['none', 'linked'], '급식 사진: 급식판(tray)을 끈 학교는 칸이 없어도 연결 안 함');
  const realJ = rj('weather/schools/jeongmun.json'), realB = rj('weather/schools/baebong.json');
  eq([L(realJ, alab), L(realJ, board), L(realB, alab), L(realB, board), L({ model: 'class' }, board), L({ model: 'school' }, board)], ['linked', 'linked', 'linked', 'linked', 'none', 'none'], '실제 프로필: 정문·배봉초는 에이랩·상황판 저장소에 연결, 공동 창고를 쓰는 학교는 상황판 저장소에 바로 연결 안 함');
  const um = H.unitRows(units, { units: [{ id: 'alab', siteOk: null }] }, { alab: true });
  eq(um[0].siteState, 'ok', '허브가 직접 열어 본 사이트 응답(같은 사이트)이 점검 자료의 「확인 못 함」보다 먼저');
  eq([L({ packs: ['alab'] }, alab), L({ packs: ['alab'] }, meal), L({ packs: [], servers: { galleryBase: alab.site } }, alab)], ['linked', 'none', 'none'], 'packs 가 있으면 packs 가 우선');
  eq(L({ servers: { galleryBase: alab.site } }, { id: 'zz', site: 'x' }), 'unknown', '규칙이 없는 창고 → 확인 못 함');
}

section('창고별로 따로: 한 창고가 고장 나도 다른 칸은 정상');
{
  const su = JSON.parse(JSON.stringify(snapOk)); su.units[0].siteOk = false;
  const e = JSON.parse(JSON.stringify(entries0)); e.push({ id: 'c3', name: '세번째', short: '셋', p: Object.assign(JSON.parse(JSON.stringify(entries0[1].p)), { id: 'c3', storagePrefix: 'jm.sch.c3:', msgboxSchool: 'c3', manifest: 'schools/c3/manifest.webmanifest', servers: { msgApiUrl: 'https://script.google.com/macros/s/AKfycbxyzxyzxyzxyz/exec', galleryBase: '' }, trayPhotos: { base: 'photos_c3/' } }), err: '' });
  const mf = Object.assign({}, manifests0, { c3: { state: 'ok', start_url: './?school=c3', id: './?school=c3' } });
  const m = S.build(base({ entries: e, snap: su, manifests: mf }));
  eq([unit(m, 'alab').state, unit(m, 'board').state], ['bad', 'ok'], '에이랩만 고장');
  eq([school(m, 'jeongmun').links.alab.state, school(m, 'baebong').links.alab.state], ['bad', 'bad'], '에이랩에 연결된 학교의 선은 고장');
  eq(school(m, 'c3').links.alab.link, 'none', '에이랩에 연결 안 한 학교(c3)는 선 없음'); eq(school(m, 'c3').links.alab.state, null, '… 상태도 없음');
  eq([school(m, 'c3').state, school(m, 'c3').links.board.state, school(m, 'baebong').links.board.state], ['ok', 'ok', 'ok'], '상황판 저장소 선·연결 안 한 학교는 정상으로 남음');
  eq([school(m, 'jeongmun').state, school(m, 'baebong').state], ['ok', 'ok'], '학교 칸 자체는 정상(문제는 창고 칸·선에서 한 번만 셈)'); eq([m.counts.bad, m.problems.filter((p) => p.state === 'bad').map((p) => p.id)], [1, ['alab']], '고장은 창고 1곳으로만 셈');
  eq(m.problems[0].state, 'bad', '문제 목록은 고장이 맨 앞'); ok(m.problems.some((p) => p.kind === 'unit' && p.id === 'alab'), '문제 목록에 에이랩');
  eq(unit(m, 'alab').readers, ['jeongmun', 'baebong'], '창고가 아는 연결 학교');
}

// ── 가짜 학교 만들기 ──
function fake(N, opt) {
  opt = opt || {};
  const tpl = entries0[1].p, es = [entries0[0]];
  for (let i = 1; i < N; i++) {
    const id = 's' + String(i).padStart(3, '0'), p = JSON.parse(JSON.stringify(tpl));
    Object.assign(p, { id, name: '가짜학교' + i + '초등학교', short: '가짜' + i, storagePrefix: 'jm.sch.' + id + ':', msgboxSchool: id, manifest: 'schools/' + id + '/manifest.webmanifest' });
    p.servers = Object.assign({}, p.servers, { msgApiUrl: opt.sharedAll ? p.servers.msgApiUrl : 'https://script.google.com/macros/s/AKfycb' + id + 'x' + i + '/exec', galleryBase: i % 3 ? p.servers.galleryBase : '' });
    if (i % 4 === 0) delete p.trayPhotos;
    es.push({ id, name: p.name, short: p.short, p, err: '' });
  }
  const mf = Object.assign({}, manifests0); es.forEach((e) => { if (e.id !== 'jeongmun') mf[e.id] = { state: 'ok', start_url: './?school=' + e.id, id: './?school=' + e.id }; });
  return { es, mf };
}
section('학교 3곳 · 100곳(성능·정렬·필터·검색)');
{
  let f = fake(3), m = S.build(base({ entries: f.es, manifests: f.mf }));
  eq(m.schools.length, 3, '학교 3곳');
  f = fake(100); f.es[7].p.level = 'zzz'; f.es[8].p.storagePrefix = f.es[9].p.storagePrefix; f.es[40].p = null; f.es[40].err = 'net'; f.es[41].p = null; f.es[41].err = 'http';
  const t0 = Date.now(); m = S.build(base({ entries: f.es, manifests: f.mf })); const dt = Date.now() - t0;
  ok(dt < 400, '100개 학교 계산 ' + dt + 'ms(<400)'); eq(m.schools.length, 100, '학교 100곳');
  const cnt = {}; m.schools.forEach((s) => { cnt[s.state] = (cnt[s.state] || 0) + 1; });
  ok(cnt.bad >= 4 && cnt.ok > 80 && cnt.unknown >= 1, '고장·확인 못 함·정상 섞임: ' + JSON.stringify(cnt));
  const sorted = S.sortNodes(m.schools); ok(S.ORD[sorted[0].state] >= S.ORD[sorted[99].state] && sorted[0].state === 'bad' && sorted[99].state === 'ok', '정렬: 고장 → … → 정상');
  eq(S.filterNodes(m.schools, { state: 'bad' }).length, cnt.bad, '고장만 보기'); eq(S.filterNodes(m.schools, { q: '가짜7' }).map((s) => s.id).sort(), ['s007', 's070', 's071', 's072', 's073', 's074', 's075', 's076', 's077', 's078', 's079'].sort(), '이름 검색(가짜7…)');
  eq(S.filterNodes(m.schools, { q: 's042' }).length, 1, 'id 검색'); eq(S.filterNodes(m.schools, { q: '없는학교' }).length, 0, '없는 이름 = 0'); eq(S.filterNodes(m.schools, { state: 'ok', q: '정문' })[0].id, 'jeongmun', '상태+이름 같이');
  ok(m.schools.every((s) => Object.keys(s.links).length === 4), '모든 학교가 창고 칸마다 연결 정보를 가짐');
  ok(m.counts.bad >= 4 && m.problems.length >= 4, '요약 고장 ' + m.counts.bad + ' · 문제 목록 ' + m.problems.length);
  // 창고 20개
  const ud = { units: units.units.slice() }; for (let i = 0; i < 16; i++) ud.units.push({ id: 'w' + i, name: '창고' + i, repo: 'x/w' + i, site: 'https://x.example/w' + i + '/', status: 'live', paths: [], linkedBy: [{ profile: 'servers.galleryBase', sameAs: 'site' }] });
  const t1 = Date.now(); const m2 = S.build(base({ entries: f.es, manifests: f.mf, unitsDoc: ud })); ok(Date.now() - t1 < 800, '학교 100 × 창고 20 계산 ' + (Date.now() - t1) + 'ms'); eq(m2.units.length, 20, '창고 20개');
  eq(m2.linkCount.linked + m2.linkCount.none + m2.linkCount.unknown, 2000, '연결표 칸 2000개');
  // 서로 같은 서버 100곳 공유 → 서버 칸 1개, 한도를 넘어 고장
  const fs2 = fake(100, { sharedAll: true }); const m3 = S.build(base({ entries: fs2.es, manifests: fs2.mf })); eq([m3.servers.length, m3.servers[0].members.length, m3.servers[0].state], [1, 100, 'bad'], '100곳이 한 서버 공유 → 서버 칸 1개(목록 한도 40곳을 넘어 고장)');
}

section('빈 자료 · 오프라인');
{
  let m = S.build({ entries: [], defaultId: 'jeongmun', snap: null, approved: null, live: {}, cfg: null, manifests: {}, sharedUrl: '', unitsDoc: null, net: {}, effFn: C.effectiveFeatures, jmIds: jm, now: NOW });
  eq([m.schools.length, m.units.length, m.servers.length], [0, 0, 0], '빈 자료에서도 안 죽음'); ok(m.counts.plan === 0 && m.rule.state === 'unknown' && m.repo.state === 'unknown', '남는 칸: 시험/용량(확인 못 함). 없는 「새 기능 보내기」는 세지 않음');
  ok(typeof S.summaryText(m.counts) === 'string', '요약줄 글'); eq(S.explain(m, { kind: 'lab', id: 'lab' }), null, '없는 칸은 설명도 없음');
  const off = entries0.map((e) => ({ id: e.id, name: e.name, short: e.short, p: null, err: 'net' }));
  m = S.build(base({ entries: off, snap: null, approved: null, live: {}, manifests: {}, net: { approved: false } }));
  ok(m.schools.every((s) => s.state === 'unknown'), '오프라인: 학교 전부 확인 못 함'); ok(m.units.every((u) => u.state === 'unknown'), '오프라인: 창고 전부 확인 못 함'); eq(m.counts.bad, 0, '오프라인이라고 고장으로 세지 않음');
  eq(m.servers.length, 0, '오프라인: 서버 칸 없음(알 수 없는 것을 지어내지 않음)');
  ok(m.schools.every((s) => s.parts.every((p) => p.state === 'unknown' || p.state === 'plan' || p.key === 'hash' && p.state === 'unknown')), '오프라인: 조각도 확인 못 함');
  // 읽을 수 없는 일부(프로필 한 곳만 net)
  const part1 = entries0.map((e, i) => i === 1 ? { id: e.id, name: e.name, short: e.short, p: null, err: 'net' } : e);
  m = S.build(base({ entries: part1 })); eq([school(m, 'jeongmun').state, school(m, 'baebong').state], ['ok', 'unknown'], '한 학교만 못 읽으면 그 학교만 확인 못 함');
}

section('쉬운 말 설명: 무슨 뜻 · 지금 문제 · 할 일');
{
  const su = JSON.parse(JSON.stringify(snapOk)); su.units[0].siteOk = false;
  const m = S.build(base({ snap: su }));
  const sels = [{ kind: 'school', id: 'baebong' }, { kind: 'school', id: 'baebong', part: 'server' }, { kind: 'school', id: 'baebong', part: 'link:alab' }, { kind: 'school', id: 'jeongmun', part: 'link:board' }, { kind: 'school', id: 'jeongmun', part: 'hash' }, { kind: 'unit', id: 'alab' }, { kind: 'unit', id: 'alab', part: 'site' }, { kind: 'server', id: m.servers[0].id }, { kind: 'rule', id: 'rule' }, { kind: 'repo', id: 'repo' }, { kind: 'lab', id: 'lab' }];
  sels.forEach((s) => { const x = S.explain(m, s); ok(x && x.title && x.meaning.length > 10 && x.now.length > 3 && x.todo.length > 3, '설명 3칸 모두 있음: ' + JSON.stringify(s)); });
  const x = S.explain(m, { kind: 'school', id: 'baebong', part: 'link:alab' }); ok(x.state === 'bad' && /고장/.test(x.now) && /다른 창고/.test(x.now), '고장 선 설명: ' + x.now);
  const all = sels.map((s) => JSON.stringify(S.explain(m, s))).join(' '); ok(!/(JSON|SHA|CSP|manifest|storagePrefix|msgboxSchool|API|CORS)/.test(all.replace(/manifest\.webmanifest/g, '')), '전문용어(JSON·SHA·API·storagePrefix …) 없음');
  const screens = ['js/structure.js', 'js/structure-view.js', 'js/health-view.js', 'js/app.js', 'js/health.js'].map((f) => fs.readFileSync(path.join(HUB, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/ .*$/gm, '')).join('\n') + JSON.stringify(units.units);
  eq(['준비 중', '아직 만들지 않', '아직 안 만들', '나눌 것', '후보', '섞일 길이 없', '지금 자리', '급식 사진 보관'].filter((w) => screens.includes(w)), [], '화면 글에 계획이나 실제와 다른 말이 없음');
}

section('정적 점검: 읽기 전용 · 외부 요청 없음 · CSP 그대로 · 비밀 없음 · 매핑표');
{
  const sj = fs.readFileSync(path.join(HUB, 'js/structure.js'), 'utf8'), vj = fs.readFileSync(path.join(HUB, 'js/structure-view.js'), 'utf8'), html = fs.readFileSync(path.join(HUB, 'index.html'), 'utf8');
  [['structure.js', sj], ['structure-view.js', vj]].forEach(([n_, s]) => {
    ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|eval\s*\(|new Function/.test(s.replace(/\/\*[\s\S]*?\*\//, '')), n_ + ': 요청·저장·eval 없음(읽기 전용)');
    ok(!/https?:\/\/(?!www\.w3\.org)/.test(s.replace(/\/\*[\s\S]*?\*\//, '')), n_ + ': 외부 주소 없음');
    ok(!/\b(pin|token|apikey|api_key|secret|password)\b\s*[:=]\s*['"][^'"]+['"]/i.test(s), n_ + ': 비밀 값 없음');
  });
  ok(!/POST|method:\s*['"]P/.test(vj), '쓰기 요청 없음');
  const csp = /Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  eq(csp, "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://script.google.com https://script.googleusercontent.com https://open.neis.go.kr; manifest-src 'self'; worker-src 'self'; form-action 'none'; base-uri 'none'; object-src 'none'", 'CSP 그대로(열지 않음)');
  ok(/매핑표/.test(sj.slice(0, 5000)) && /ok 정상 ✓/.test(sj.slice(0, 1500)), '매핑표가 structure.js 맨 위에 있음');
  ok(/structure\.js\?v=/.test(html) && /structure-view\.js\?v=/.test(html) && /structure\.js\?v=' \+ VER/.test(fs.readFileSync(path.join(HUB, 'sw.js'), 'utf8')), 'index.html · sw.js 에 새 파일 등록');
  ok(!fs.readdirSync(HUB + '/data').some((f) => /secret|key|token/i.test(f)), 'data 폴더에 비밀 파일 없음');
}

console.log(fail ? '\n실패 ' + fail + '개 / ' + n : '\n모두 통과 ' + n + '개');
process.exit(fail ? 1 : 0);
