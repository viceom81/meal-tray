// 공공데이터 점검 시험: node hub/test/datacheck.test.mjs
// 칸 상태 규칙 전체(비어 있음·형식·정문과 같음·중복·학교급·좌표·격자·지역·측정소·사진 폴더·서버) · 실제 연결 점검 결과 합치기 · 학교 100곳×8종류
// 이상 사유 글(전문용어 없음) · 일부러 잘못 연결한 가짜 학교 시연 · 수집 도구(가짜 응답) · 빈 자료·오프라인 · 읽기 전용 정적 점검
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url)), HUB = path.resolve(HERE, '..'), ROOT = path.resolve(HUB, '..');
const DC = require('../js/datacheck.js');
const lib = await import('../../tools/hub-health/datacheck-lib.mjs');
let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('  X 실패: ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (기대 ' + JSON.stringify(b) + ' / 실제 ' + JSON.stringify(a) + ')');
const section = (t) => console.log('■ ' + t);
const rj = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));

const idx = rj('weather/schools/index.json');
const entries0 = idx.schools.map((s) => ({ id: s.id, name: s.name, short: s.short, p: rj('weather/schools/' + s.id + '.json'), err: '' }));
const JMP = entries0[0].p, BBP = entries0[1].p;
const NOW = Date.parse('2026-12-08T12:00:00Z');
/** 학교 하나를 바꾼 목록 */
const withS = (id, fn) => { const e = clone(entries0); fn(e.find((x) => x.id === id).p, e); return e; };
/** 가짜 학교(배봉초 복사본) 추가 */
const addS = (list, id, fn) => { const p = clone(BBP); Object.assign(p, { id, name: '가짜' + id + '초등학교', short: '가짜' + id, code: String(7100000 + parseInt(id.replace(/\D/g, '') || '1', 10)), lat: 36 + (parseInt(id.replace(/\D/g, '') || '1', 10) % 50) / 100, lon: 127 + (parseInt(id.replace(/\D/g, '') || '1', 10) % 70) / 100, address: '서울특별시 동대문구 가짜로 1', place: '서울 동대문구', storagePrefix: 'jm.sch.' + id + ':', msgboxSchool: id, kma: { nx: null, ny: null } });
  p.servers = Object.assign({}, p.servers, { msgApiUrl: 'https://script.google.com/macros/s/AKfycb' + id + 'x/exec' }); p.trayPhotos = { base: 'photos_' + id + '/', ext: '.jpg', names: 'data/' + id + '/photo-names.json' };
  if (fn) fn(p); list.push({ id, name: p.name, short: p.short, p, err: '' }); return list; };
const cfgOf = (list, id, kind) => DC.configCheck(list, 'jeongmun')[id][kind];
const codes = (c) => c.issues.map((i) => i.sev + ':' + i.code);
const FORBID = /atpt|\bjson\b|\bAPI\b|fallback|\bnull\b|undefined|NaN|fixture|CORS|HTTP|\bURL\b|localStorage|프로필|manifest|endpoint|\bkey\b/i;
const plain = (s) => String(s || '').replace(/\S+\.json/g, '').replace(/\(weather\/[^)]*\)/g, '');   // 파일 이름 자체는 가리키는 말이라 빼고 검사

section('지금 실제 자료(정문 · 배봉초)의 설정 점검');
{
  const cc = DC.configCheck(entries0, 'jeongmun');
  const st = (id) => DC.KINDS.map((k) => cc[id][k.id].state);
  eq(st('jeongmun'), ['ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok'], '정문: 모두 정상(같은 서버를 쓰는 것은 문제가 아님)');
  eq(st('baebong'), ['ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok'], '배봉초: 모두 정상');
  eq(cc.jeongmun.server.issues.map((i) => i.sev + ':' + i.code), ['note:shared'], '같은 서버 = 참고 글만');
  ok(!/script\.google\.com/.test(cc.jeongmun.server.issues[0].text), '서버 전체 주소는 안 보임');
  eq(cc.baebong.photo.issues.length, 0, '배봉초 사진 폴더 설정 정상'); eq(codes(cc.jeongmun.photo), ['note:shared-photos'].slice(1), '정문은 기본 사진 폴더(참고 글 없음)');
  eq([DC.JM.atpt, DC.JM.code, DC.JM.lat, DC.JM.lon, DC.JM.station], [JMP.atpt, JMP.code, JMP.lat, JMP.lon, JMP.airStation], '코드 안 정문 비상 기본값 = 정문 설정 파일 값');
  eq(DC.latLonToGrid(JMP.lat, JMP.lon), JMP.kma, '기상청 격자 계산식이 정문 값(59,124)과 같음');
  const m = DC.build({ entries: entries0, defaultId: 'jeongmun', dc: { v: 1, schools: {} } /* 빈 틀(정기 점검이 아직 한 번도 안 돈 상태). 실제 파일은 매주 봇이 채워서 시험 기준으로 못 써요 */, cfg: rj('hub/data/health-config.json'), now: NOW });
  eq([m.counts.bad, m.counts.warn, m.counts.ok, m.counts.unknown], [0, 0, 2, 0], '빈 틀 datacheck.json = 없는 것으로 보고 설정 점검만: 학교 2곳 모두 정상');
  eq(m.hasLive, false, '실제 연결 점검 자료 없음 표시'); ok(m.schools[0].cells.meal.live === null, '급식 칸에 실제 연결 층 없음(설정만)');
}

section('설정 점검 규칙: 급식·시간표·학사일정·학교 소식(교육청·학교 코드)');
{
  // 비어 있음 → 정문 비상값으로 되돌아감
  let c = cfgOf(withS('baebong', (p) => { p.code = ''; }), 'baebong', 'meal');
  eq([c.state, codes(c)], ['bad', ['bad:empty']], '학교 코드 비어 있음 = 이상'); ok(/학교 코드가 비어 있어요/.test(c.issues[0].text) && /7010457/.test(c.issues[0].text) && /정문 급식이 나와요/.test(c.issues[0].text), '이유: 비어 있으면 정문 값으로 되돌아가 정문 급식이 나옴 — ' + c.issues[0].text);
  c = cfgOf(withS('baebong', (p) => { delete p.atpt; delete p.code; }), 'baebong', 'news'); eq([c.state, c.issues[0].facts.missing], ['bad', ['교육청 코드', '학교 코드']], '둘 다 없음(키 자체가 없어도) = 이상');
  c = cfgOf(withS('jeongmun', (p) => { p.code = ''; }), 'jeongmun', 'meal'); eq([c.state, codes(c)], ['warn', ['warn:empty']], '정문이 비면 주의(비상값이 정문 값이라 지금은 맞게 나옴)');
  // 형식
  c = cfgOf(withS('baebong', (p) => { p.code = '70210'; }), 'baebong', 'calendar'); eq(codes(c), ['bad:format-code'], '학교 코드 7자리 아님'); ok(/숫자 7자리/.test(c.issues[0].text), '형식 이유 글');
  c = cfgOf(withS('baebong', (p) => { p.code = '70210AB'; }), 'baebong', 'meal'); eq(codes(c), ['bad:format-code'], '숫자가 아닌 글자 섞임');
  c = cfgOf(withS('baebong', (p) => { p.atpt = 'b1'; }), 'baebong', 'meal'); eq(codes(c), ['bad:format-atpt'], '교육청 코드 모양 이상');
  // 정문과 같음(복사 실수) — 네 종류 모두, 각각 자기 말로
  const cp = withS('baebong', (p) => { p.atpt = JMP.atpt; p.code = JMP.code; });
  const say = { meal: '정문 급식이', timetable: '정문 시간표가', calendar: '정문 학사일정이', news: '정문 소식이' };
  DC.NEIS_KINDS.forEach((k) => { const x = cfgOf(cp, 'baebong', k); eq([x.state, codes(x)], ['bad', ['bad:same-as-default']], k + ': 정문과 같은 코드 = 이상'); ok(x.issues[0].text.indexOf(say[k] + ' 나올 수 있어요') >= 0 && /정문과 같아요/.test(x.issues[0].text), k + ' 이유 글: ' + x.issues[0].text); });
  const jx = cfgOf(cp, 'jeongmun', 'meal'); eq([jx.state, codes(jx)], ['bad', ['bad:dup']], '정문 쪽도 같이 표시(배봉초와 같음)'); ok(/배봉초와 같아요/.test(jx.issues[0].text), '정문 쪽 이유: ' + jx.issues[0].text);
  // 다른 학교끼리 중복
  const dl = addS(addS(clone(entries0), 's1'), 's2', (p) => { p.code = '7100001'; });
  const d1 = cfgOf(dl, 's2', 'meal'); eq(codes(d1), ['bad:dup'], '정문 아닌 두 학교가 같은 코드 = 이상'); ok(/가짜s1/.test(d1.issues[0].text), '같은 쪽 학교 이름이 나옴');
  // 시간표: 학교급
  c = cfgOf(withS('baebong', (p) => { p.level = 'zzz'; }), 'baebong', 'timetable'); eq(codes(c), ['bad:level'], '학교급 이상 = 시간표 이상'); ok(/els\(초등\)/.test(c.issues[0].todo), '학교급 안내');
  eq(cfgOf(withS('baebong', (p) => { p.level = 'zzz'; }), 'baebong', 'meal').state, 'ok', '학교급은 급식 칸에는 영향 없음(칸마다 따로)');
  c = cfgOf(withS('baebong', (p) => { delete p.classFallback; }), 'baebong', 'timetable'); eq([c.state, c.issues.filter((x) => x.sev === 'note').map((x) => x.code)], ['ok', ['no-class-fallback']], '비상 반 목록 없음 = 참고 글만(상태 안 바꿈)');
  // 기능 끔
  c = cfgOf(withS('baebong', (p) => { p.features.meal = false; p.code = ''; }), 'baebong', 'meal'); eq([c.state, c.issues.length], ['off', 0], '급식 기능을 끄면 「쓰지 않음」(값이 비어도 점검 안 함)');
  eq(cfgOf(withS('baebong', (p) => { p.features.calendar = false; }), 'baebong', 'calendar').state, 'off', '달력 끔'); eq(cfgOf(withS('baebong', (p) => { p.features.tray = false; }), 'baebong', 'photo').state, 'off', '급식 사진은 tray 기능을 따라요');
  // 프로필 못 읽음
  const np = clone(entries0); np[1].p = null; np[1].err = 'net';
  DC.KINDS.forEach((k) => { const x = DC.configCheck(np, 'jeongmun').baebong[k.id]; ok(x.state === 'unknown' && /읽지 못해서/.test(x.issues[0].text), k.id + ': 설정을 못 읽으면 확인 못 함'); });
}

section('설정 점검 규칙: 날씨·미세먼지(위치·격자·지역·측정소)');
{
  let c = cfgOf(withS('baebong', (p) => { delete p.lat; }), 'baebong', 'weather'); eq([c.state, codes(c)], ['bad', ['bad:empty']], '위도 없음 = 이상'); ok(/37\.4616/.test(c.issues[0].text) && /정문 날씨가 나와요/.test(c.issues[0].text), '위치가 비면 정문 위치로 되돌아가요: ' + c.issues[0].text);
  c = cfgOf(withS('baebong', (p) => { p.lat = null; }), 'baebong', 'dust'); eq(codes(c), ['bad:empty'], '위도 null 도 비어 있음(미세먼지)'); ok(/정문 미세먼지가 나와요/.test(c.issues[0].text), '미세먼지 이유 글');
  c = cfgOf(withS('baebong', (p) => { p.lat = '37.5'; }), 'baebong', 'weather'); eq(codes(c), ['bad:empty'], '숫자가 아니라 글자면 비어 있음으로');
  c = cfgOf(withS('baebong', (p) => { p.lat = 127.06; p.lon = 37.57; }), 'baebong', 'weather'); ok(codes(c).indexOf('bad:out-of-range') >= 0 && /우리나라 밖/.test(c.issues[0].text), '위도·경도가 바뀌면 범위 밖 = 이상');
  const cp = withS('baebong', (p) => { p.lat = JMP.lat; p.lon = JMP.lon; p.kma = { nx: null, ny: null }; });
  c = cfgOf(cp, 'baebong', 'weather'); eq(codes(c), ['bad:same-as-default'], '정문과 같은 좌표 = 이상'); ok(/정문과 같아요 — 정문 날씨가 나와요/.test(c.issues[0].text), '이유: ' + c.issues[0].text);
  eq(codes(cfgOf(cp, 'baebong', 'dust')), ['bad:same-as-default'], '미세먼지도 같은 좌표라 이상'); eq(codes(cfgOf(cp, 'jeongmun', 'weather')), ['bad:dup'], '정문 쪽도 표시');
  const dl = addS(addS(clone(entries0), 's1'), 's2', (p) => { const a = DC; p.lat = 36.01; p.lon = 127.01; });
  eq(codes(cfgOf(dl, 's2', 'weather')), ['bad:dup'], '정문 아닌 학교끼리 같은 좌표'); ok(cfgOf(withS('baebong', (p) => { p.lat = JMP.lat + 0.002; p.lon = JMP.lon; }), 'baebong', 'weather').issues.every((i) => i.code !== 'dup' && i.code !== 'same-as-default'), '200m 떨어지면 같은 좌표가 아니에요');
  // 격자
  c = cfgOf(withS('baebong', (p) => { p.kma = { nx: 59, ny: 124 }; }), 'baebong', 'weather'); eq([c.state, codes(c)], ['warn', ['warn:grid']], '격자가 좌표와 다름 = 주의'); ok(/계산한 값\(61, 127\)/.test(c.issues[0].text), '이유에 계산한 값: ' + c.issues[0].text);
  eq(cfgOf(withS('baebong', (p) => { p.kma = { nx: 61, ny: 127 }; }), 'baebong', 'weather').state, 'ok', '격자가 좌표와 맞으면 정상'); eq(cfgOf(withS('baebong', (p) => { p.kma = { nx: 62, ny: 126 }; }), 'baebong', 'weather').state, 'ok', '한 칸 차이는 허용');
  eq(codes(cfgOf(withS('baebong', (p) => { p.kma = { nx: 'a', ny: 1 }; }), 'baebong', 'weather')), ['bad:grid-format'], '격자가 정수가 아님');
  // 지역
  c = cfgOf(withS('baebong', (p) => { p.place = '서울 관악구'; }), 'baebong', 'weather'); eq([c.state, codes(c)], ['warn', ['warn:place']], '지역 이름이 주소와 다름 = 주의'); ok(/서울 관악구/.test(c.issues[0].text), '이유 글');
  // 측정소
  eq(cfgOf(entries0, 'baebong', 'dust').state, 'ok', '배봉초 측정소(동대문구) 정상');
  c = cfgOf(withS('baebong', (p) => { p.airStation = '관악구'; }), 'baebong', 'dust'); eq([c.state, codes(c)], ['bad', ['bad:station-same']], '정문 측정소를 그대로 복사 = 이상'); ok(/정문의 「관악구」 그대로/.test(c.issues[0].text) && /화면엔 영향이 없지만/.test(c.issues[0].text), '이유: ' + c.issues[0].text);
  c = cfgOf(withS('baebong', (p) => { p.airStation = '강남구'; }), 'baebong', 'dust'); eq([c.state, codes(c)], ['warn', ['warn:station-differs']], '측정소가 이 학교 구와 다름 = 주의');
  c = cfgOf(withS('baebong', (p) => { p.airStation = ''; }), 'baebong', 'dust'); eq([c.state, codes(c)], ['warn', ['warn:station-empty']], '측정소 비어 있음 = 주의');
  c = cfgOf(withS('baebong', (p) => { p.airStation = '검단'; }), 'baebong', 'dust'); eq(c.state, 'ok', '동 이름 같은 측정소는 구 이름이 아니라 판단하지 않아요(정상)');
  eq(cfgOf(withS('baebong', (p) => { p.airStation = '동대문구'; p.lat = JMP.lat; p.lon = JMP.lon; }), 'baebong', 'dust').state, 'bad', '측정소는 맞아도 좌표가 정문과 같으면 이상');
}

section('설정 점검 규칙: 급식 사진 · 서버');
{
  let c = cfgOf(withS('baebong', (p) => { p.trayPhotos.base = '../photos/'; }), 'baebong', 'photo'); eq(codes(c), ['bad:path'], '사진 폴더가 저장소 밖(..) = 이상');
  eq(codes(cfgOf(withS('baebong', (p) => { p.trayPhotos.base = 'https://x.test/p/'; }), 'baebong', 'photo')), ['bad:path'], '바깥 주소 = 이상');
  eq(codes(cfgOf(withS('baebong', (p) => { p.trayPhotos.base = 'photos_baebong'; }), 'baebong', 'photo')), ['warn:slash'], '/ 로 안 끝남 = 주의');
  eq(codes(cfgOf(withS('baebong', (p) => { p.trayPhotos.base = ''; }), 'baebong', 'photo')), ['warn:empty'], '폴더 이름 비어 있음 = 주의');
  const same = clone(entries0); same[0].p.trayPhotos = { base: 'photos_baebong/', ext: '.jpg' };
  c = cfgOf(same, 'jeongmun', 'photo'); eq(codes(c), ['bad:dup'], '정문이 배봉 사진 폴더를 같이 가리킴 = 이상'); ok(/배봉초와 같아요/.test(c.issues[0].text), '이유 글');
  c = cfgOf(withS('baebong', (p) => { delete p.trayPhotos; }), 'baebong', 'photo'); eq([c.state, c.issues.filter((x) => x.sev === 'note').map((x) => x.code)], ['ok', ['shared-photos']], '학교 전용 폴더 없음 = 정문 사진을 같이 씀(참고)');
  // 서버
  eq(cfgOf(addS(clone(entries0), 's1'), 's1', 'server').state, 'ok', '학교 전용 서버 = 정상');
  c = cfgOf(withS('baebong', (p) => { p.servers.msgApiUrl = 'https://example.test/x'; }), 'baebong', 'server'); eq(codes(c), ['warn:url-format'], '서버 주소 모양 이상 = 주의'); ok(!/example\.test/.test(c.issues[0].text), '주소 전체는 글에 안 나와요');
  c = cfgOf(withS('baebong', (p) => { p.servers.msgApiUrl = ''; }), 'baebong', 'server'); eq(codes(c), ['warn:empty'], '메시지함을 켰는데 서버 주소 없음 = 주의');
  eq(cfgOf(withS('baebong', (p) => { p.servers.msgApiUrl = ''; p.features.msgbox = false; }), 'baebong', 'server').state, 'ok', '메시지함을 끄면 서버 주소가 비어도 정상');
  c = cfgOf(withS('baebong', (p) => { p.servers.statsUrl = JMP.servers.statsUrl; }), 'baebong', 'server'); ok(codes(c).indexOf('bad:borrow') >= 0 && c.state === 'bad' && /반별 통계 서버/.test(c.issues.find((i) => i.code === 'borrow').text), '정문 통계 서버를 빌려 씀 = 이상: ' + codes(c));
  c = cfgOf(withS('baebong', (p) => { p.servers.galleryBackend = JMP.servers.galleryBackend; p.servers.visitorsUrl = JMP.servers.visitorsUrl; }), 'baebong', 'server'); eq(c.issues.filter((i) => i.code === 'borrow').length, 2, '빌려 쓴 서버가 둘이면 이유도 둘');
  const own = withS('baebong', (p) => { p.servers.msgApiUrl = 'https://script.google.com/macros/s/AKfycbOWNOWNOWN/exec'; });
  eq([cfgOf(own, 'baebong', 'server').state, cfgOf(own, 'jeongmun', 'server').state], ['ok', 'ok'], '서버를 따로 쓰면 둘 다 정상');
  eq(cfgOf(withS('jeongmun', (p) => { p.servers.msgApiUrl = ''; }), 'jeongmun', 'server').state, 'warn', '정문 서버 주소 비었고 공통 설정도 없으면 주의');
  eq(DC.configCheck(withS('jeongmun', (p) => { p.servers.msgApiUrl = ''; }), 'jeongmun', { sharedUrl: 'https://script.google.com/macros/s/AKfycbSHARED/exec' }).jeongmun.server.state, 'ok', '정문 서버 주소가 비어도 공통 설정(config.js)에 주소가 있으면 정상(옛 방식 그대로)');
}

section('실제 연결 점검 결과 합치기(두 층 중 나쁜 쪽 · 확인 못 함 · 오래됨 · 설정 바뀜)');
{
  const cfg = { staleDays: 10 };
  const mk = (kind, p, st, items, at) => ({ state: st, sig: DC.sigOf(kind, p), at: at || '2026-12-08T11:00:00Z', items: items || [] });
  const dcDoc = (fn) => { const d = { v: 1, generatedAt: '2026-12-08T11:00:00Z', mode: 'network', schools: {} }; entries0.forEach((e) => { d.schools[e.id] = {}; DC.KINDS.filter((k) => k.live).forEach((k) => { d.schools[e.id][k.id] = mk(k.id, e.p, 'ok'); }); }); if (fn) fn(d); return d; };
  const B = (d, ents) => DC.build({ entries: ents || entries0, defaultId: 'jeongmun', dc: d, cfg, now: NOW });
  const cell = (m, id, k) => m.schools.find((s) => s.id === id).cells[k];
  let m = B(dcDoc());
  eq(['meal', 'timetable', 'calendar', 'news', 'weather', 'dust', 'photo'].map((k) => cell(m, 'baebong', k).state), Array(7).fill('ok'), '인터넷 점검까지 모두 정상 → 정상');
  eq(cell(m, 'baebong', 'server').live, null, '서버 칸은 인터넷 점검 층이 없어요'); eq(cell(m, 'baebong', 'meal').live.state, 'ok', '실제 연결 층 정상');
  // 이름 다름
  m = B(dcDoc((d) => { d.schools.baebong.meal = mk('meal', BBP, 'bad', [{ state: 'bad', code: 'name-differs', facts: { neisName: '서울정문학교', setName: '서울배봉초등학교', atpt: 'B10', code: '7021095' } }]); }));
  let c = cell(m, 'baebong', 'meal'); eq([c.state, c.cfg.state, c.live.state], ['bad', 'ok', 'bad'], '설정은 정상이어도 이름이 다르면 이상'); ok(/「서울정문학교」인데, 설정의 학교 이름은 「서울배봉초등학교」/.test(c.issues[0].text) && c.issues[0].layer === 'live', '이유: ' + c.issues[0].text);
  eq(m.schools.find((s) => s.id === 'baebong').state, 'bad', '학교 줄 상태도 이상');
  // 설정 이상 + 인터넷 확인 못 함 → 설정 이상이 앞
  m = B(dcDoc((d) => { d.schools.baebong.weather = mk('weather', BBP, 'unknown', [{ state: 'unknown', code: 'unreachable' }]); }));
  c = cell(m, 'baebong', 'weather'); eq([c.state, c.live.state], ['unknown', 'unknown'], '인터넷 확인 못 함 → 칸도 확인 못 함(고장으로 단정 안 함)'); ok(/고장이라는 뜻은 아니에요/.test(c.issues[0].text), '이유 글');
  eq(m.schools.find((s) => s.id === 'baebong').state, 'unknown', '학교 줄도 확인 못 함');
  const withBad = withS('baebong', (p) => { p.lat = JMP.lat; p.lon = JMP.lon; });
  m = B(dcDoc((d) => { d.schools.baebong.weather = mk('weather', withBad[1].p, 'unknown', [{ state: 'unknown', code: 'unreachable' }]); }), withBad);
  eq(cell(m, 'baebong', 'weather').state, 'bad', '설정이 이상이면 인터넷 확인 못 함이어도 이상');
  // 자료 비어 있음 / 좌표 안 맞음 / 거리
  m = B(dcDoc((d) => { d.schools.baebong.calendar = mk('calendar', BBP, 'warn', [{ state: 'warn', code: 'empty', facts: {} }]); d.schools.baebong.weather = mk('weather', BBP, 'bad', [{ state: 'bad', code: 'coord-echo', facts: { lat: 37.578, lon: 127.0625, echoLat: 35.1, echoLon: 129 } }, { state: 'bad', code: 'far-from-address', facts: { km: 12.3 } }]); }));
  eq([cell(m, 'baebong', 'calendar').state, cell(m, 'baebong', 'weather').state], ['warn', 'bad'], '자료 비어 있음 = 주의 · 좌표 안 맞음 = 이상'); ok(/약 12\.3km 떨어져/.test(cell(m, 'baebong', 'weather').issues.map((i) => i.text).join(' ')) && /다른 위치\(35\.1, 129\)/.test(cell(m, 'baebong', 'weather').issues.map((i) => i.text).join(' ')), '좌표·거리 이유 글');
  // 코드 없음 · 학교급 · 사진
  m = B(dcDoc((d) => { d.schools.baebong.news = mk('news', BBP, 'bad', [{ state: 'bad', code: 'code-unknown', facts: { atpt: 'B10', code: '7021095' } }]); d.schools.baebong.timetable = mk('timetable', BBP, 'bad', [{ state: 'bad', code: 'level-differs', facts: { neisKind: '특수학교', setKind: '초등학교' } }]); d.schools.baebong.photo = mk('photo', BBP, 'warn', [{ state: 'warn', code: 'photo-missing', facts: { total: 381, missing: 4, examples: ['가', '나'] } }]); }));
  ok(/등록된 학교가 없어요/.test(cell(m, 'baebong', 'news').issues[0].text) && /「특수학교」로 되어 있는데 설정의 학교급은 「초등학교」/.test(cell(m, 'baebong', 'timetable').issues[0].text) && /381개 중 4개/.test(cell(m, 'baebong', 'photo').issues[0].text), '코드 없음·학교급 다름·사진 일부 없음 이유 글');
  // 이 학교 결과가 없음(새 학교) · 설정 바뀜 · 오래됨 · 인터넷 없이 돌린 파일
  const nl = addS(clone(entries0), 's1');
  m = B(dcDoc(), nl); c = cell(m, 's1', 'meal'); eq([c.state, c.live.items[0].code], ['unknown', 'not-yet'], '새 학교(결과 없음) = 확인 못 함');
  eq(cell(m, 's1', 'server').state, 'ok', '(서버 칸은 인터넷 점검이 없어 설정만으로 정상)');
  m = B(dcDoc((d) => { d.schools.baebong.meal.sig = 'B10|1111111'; })); eq(cell(m, 'baebong', 'meal').live.items[0].code, 'config-changed', '점검 뒤 설정이 바뀌면 확인 못 함(config-changed)');
  m = B(dcDoc((d) => { d.generatedAt = '2026-11-20T00:00:00Z'; Object.values(d.schools).forEach((s) => Object.values(s).forEach((r) => { r.at = '2026-11-20T00:00:00Z'; })); }));
  c = cell(m, 'baebong', 'meal'); eq([c.state, c.live.items[0].code], ['warn', 'stale'], '18일 지난 정상 → 주의(마지막 성공 내용)'); ok(/18일 전/.test(c.issues[0].text), '오래됨 이유 글'); eq(m.info.stale, true, '화면 안내 표시');
  eq(cell(m, 'baebong', 'server').state, 'ok', '(서버 칸은 인터넷 층이 없으니 오래돼도 설정 결과 그대로)');
  m = B(dcDoc((d) => { d.mode = 'offline'; Object.values(d.schools).forEach((s) => Object.values(s).forEach((r) => { r.state = 'unknown'; r.items = [{ state: 'unknown', code: 'offline', facts: {} }]; })); }));
  c = cell(m, 'baebong', 'meal'); eq([c.state, c.live.items[0].code, m.info.mode], ['unknown', 'offline', 'offline'], '인터넷 없이 돌린 점검 파일 = 확인 못 함'); ok(cell(m, 'baebong', 'photo').state === 'unknown', '모든 인터넷 점검 칸이 확인 못 함');
  eq(m.counts.unknown, 2, '학교 줄도 확인 못 함으로 셈(고장으로 단정 안 함)'); 
  // 설정이 문제 없을 때 인터넷 확인 못 함이 학교 줄이 됨
  const onlyUnk = B(dcDoc((d) => { d.mode = 'offline'; Object.values(d.schools).forEach((s) => Object.values(s).forEach((r) => { r.state = 'unknown'; r.items = [{ state: 'unknown', code: 'offline', facts: {} }]; })); }), withS('baebong', (p) => { p.servers.msgApiUrl = 'https://script.google.com/macros/s/AKfycbOWNOWNOWN/exec'; }));
  eq(onlyUnk.schools.map((s) => s.state), ['unknown', 'unknown'], '서버 문제가 없으면 학교 줄이 확인 못 함');
  // 마지막 정상 시각
  m = B(dcDoc((d) => { d.schools.baebong.meal = Object.assign(mk('meal', BBP, 'unknown', [{ state: 'unknown', code: 'unreachable' }]), { lastOk: '2026-12-01T00:00:00Z' }); }));
  const ex = DC.explain(m, { id: 'baebong', kind: 'meal' }); ok(ex.when.join(' ').indexOf('마지막으로 정상이던 때: 2026-12-01') >= 0, '확인 못 함 칸 설명에 마지막으로 정상이던 때');
  // 정렬·필터·설명
  const many = B(dcDoc(), withS('baebong', (p) => { p.lat = JMP.lat; p.lon = JMP.lon; }));
  ok(DC.sortSchools(many.schools)[0].state === 'bad', '이상이 맨 앞');
  eq(DC.filterSchools(many.schools, { state: 'bad' }).map((s) => s.id).sort(), ['baebong', 'jeongmun'], '이상 필터(정문도 같은 좌표로 같이 이상)'); eq(DC.filterSchools(many.schools, { state: 'all', q: '배봉' }).map((s) => s.id), ['baebong'], '이름 검색'); eq(DC.filterSchools(many.schools, { state: 'bad', kind: 'meal' }).length, 0, '종류 필터: 급식은 이상 없음');
  eq(DC.filterSchools(many.schools, { state: 'bad', kind: 'weather' }).length, 2, '종류 필터: 날씨 이상 2곳');
  eq(DC.explain(many, { id: 'nope' }), null, '없는 학교 설명은 null'); ok(DC.explain(many, { id: 'baebong' }).school === true, '학교 줄 설명');
  ok(DC.explain(many, { id: 'baebong', kind: 'weather' }).issues.length >= 1 && /Claude/.test(DC.explain(many, { id: 'baebong', kind: 'weather' }).todo), '칸 설명: 이유와 할 일');
}

section('이상 사유 글: 전문용어 없이 · 정문 비상값 안내 · 학교 100곳 × 8종류');
{
  // 일부러 여러 군데를 잘못 연결한 가짜 학교들
  let list = clone(entries0);
  addS(list, 's1', (p) => { p.atpt = JMP.atpt; p.code = JMP.code; });               // 정문 학교 코드 복사
  addS(list, 's2', (p) => { p.lat = JMP.lat; p.lon = JMP.lon; p.airStation = '관악구'; }); // 정문 위치·측정소 복사
  addS(list, 's3', (p) => { p.servers.msgApiUrl = JMP.servers.msgApiUrl; p.servers.statsUrl = JMP.servers.statsUrl; }); // 정문 서버 빌림
  addS(list, 's4', (p) => { delete p.code; delete p.lat; p.trayPhotos.base = '../x'; p.level = 'q'; });
  addS(list, 's5', (p) => { p.kma = { nx: 10, ny: 10 }; p.place = '부산 해운대구'; p.airStation = '강남구'; });
  const texts = [];
  const cc = DC.configCheck(list, 'jeongmun');
  Object.keys(cc).forEach((id) => Object.keys(cc[id]).forEach((k) => cc[id][k].issues.forEach((i) => { texts.push(i.text); texts.push(i.todo); })));
  ok(texts.length > 30, '검사할 글이 충분히 나와요: ' + texts.length);
  const bad = texts.filter((t) => FORBID.test(plain(t)));
  eq(bad, [], '전문용어(atpt·json·API·null·HTTP·fallback 등) 없음');
  ['LIVE_TXT'].forEach(() => {
    const items = [['name-differs', { neisName: 'a', setName: 'b', atpt: 'B10', code: '7010457' }], ['code-unknown', { atpt: 'B10', code: '1' }], ['level-differs', { neisKind: 'a', setKind: 'b' }], ['empty', {}], ['address-differs', { neisAddress: 'a', setAddress: 'b' }], ['coord-echo', { lat: 1, lon: 2, echoLat: 3, echoLon: 4 }], ['far-from-address', { km: 5 }], ['photo-no-folder', { base: 'x/' }], ['photo-empty-folder', { base: 'x/' }], ['photo-no-names', { names: 'n.json' }], ['photo-missing', { total: 3, missing: 1, examples: ['a'] }], ['unreachable', {}], ['limited', {}], ['bad-response', {}], ['skipped', {}], ['offline', {}], ['not-yet', {}], ['config-changed', {}], ['stale', { days: 12 }]];
    const lt = []; items.forEach(([c, f]) => DC.KINDS.forEach((k) => { const r = DC.liveItem({ state: 'bad', code: c, facts: f }, k.id); lt.push(r.text, r.todo, r.short); }));
    eq(lt.filter((t) => FORBID.test(plain(t))), [], '실제 연결 점검 글에도 전문용어 없음');
    ok(items.every(([c]) => DC.liveItem({ state: 'bad', code: c, facts: {} }, 'meal').text.length > 8), '모든 점검 코드에 쉬운 말 글이 있음');
  });
  eq(DC.KINDS.map((k) => k.meaning + k.cfgCheck + k.liveCheck + k.fallback).filter((t) => FORBID.test(plain(t).replace(/index\.html|tray\/js\/core\.js|weather\/js\/[\w/.-]+|calendar\/js\/data\.js/g, ''))), [], '종류 설명 글도 전문용어 없음(파일 경로 제외)');

  // 시연: 잘못 연결한 가짜 학교에서 이상 사유가 정확히 나오는가
  const m = DC.build({ entries: list, defaultId: 'jeongmun', dc: null, cfg: { staleDays: 10 }, now: NOW });
  const S = (id) => m.schools.find((s) => s.id === id), C = (id, k) => S(id).cells[k];
  eq(DC.NEIS_KINDS.map((k) => C('s1', k).state), ['bad', 'bad', 'bad', 'bad'], '시연① 정문 학교 코드를 복사한 학교: 급식·시간표·학사일정·소식 모두 이상');
  eq(DC.NEIS_KINDS.map((k) => C('s1', k).issues[0].code), Array(4).fill('same-as-default'), '이유 = 정문과 같음'); eq(['weather', 'dust', 'photo', 'server'].map((k) => C('s1', k).state), ['ok', 'ok', 'ok', 'ok'], '다른 종류는 정상(칸마다 따로)');
  ok(/가짜s1|정문과 같아요/.test(C('s1', 'meal').issues[0].text) && C('s1', 'meal').issues[0].text.indexOf('7010457') > 0, '시연① 글: ' + C('s1', 'meal').issues[0].text);
  eq([C('s2', 'weather').issues[0].code, C('s2', 'dust').issues.map((i) => i.code).sort()], ['same-as-default', ['same-as-default', 'station-same']], '시연② 정문 위치·측정소 복사: 날씨 이상 · 미세먼지 이상(2가지 이유)');
  eq(C('s3', 'server').issues.filter((i) => i.sev !== 'note').map((i) => i.code), ['borrow'], '시연③ 정문 서버 빌림: 정문 통계 서버 빌림(이상)'); eq(C('s3', 'server').state, 'bad', '서버 칸 이상');
  eq([C('s4', 'meal').issues[0].code, C('s4', 'weather').issues[0].code, C('s4', 'photo').issues[0].code, C('s4', 'timetable').issues.map((i) => i.code).sort()], ['empty', 'empty', 'path', ['empty', 'level']], '시연④ 비어 있는 학교: 급식·날씨 비어 있음, 사진 폴더 이상, 시간표 두 가지');
  eq(S('s4').fallback.sort(), ['calendar', 'dust', 'meal', 'news', 'timetable', 'weather'], '정문 값으로 되돌아갈 길이 열린 종류 표시');
  ok(S('s4').fallback.indexOf('photo') < 0 && S('s1').fallback.length === 0, '(사진·복사한 학교는 되돌아갈 길 표시가 아님)');
  eq([C('s5', 'weather').issues.map((i) => i.code).sort(), C('s5', 'dust').issues.map((i) => i.code)], [['grid', 'place'], ['station-differs']], '시연⑤ 격자·지역·측정소만 다른 학교는 주의');
  eq(S('jeongmun').cells.meal.state, 'bad', '정문 칸에도 「배봉초와 같음」 이 같이 표시돼 어느 쪽이 복사인지 둘 다 보여요'); ok(m.problems.length >= 6, '문제 학교 목록');
  eq(m.cellCounts.bad > 10, true, '이상 칸 수');

  // 100곳
  const hund = clone(entries0); for (let i = 1; i <= 98; i++) addS(hund, 's' + (100 + i), (p) => { if (i % 10 === 0) p.code = ''; if (i % 17 === 0) { p.airStation = '관악구'; } if (i % 25 === 0) p.features.meal = false; });
  const t0 = Date.now(), M = DC.build({ entries: hund, defaultId: 'jeongmun', dc: null, cfg: { staleDays: 10 }, now: NOW }), ms = Date.now() - t0;
  eq([M.schools.length, DC.KINDS.length, M.schools.every((s) => Object.keys(s.cells).length === 8)], [100, 8, true], '학교 100곳 × 종류 8');
  eq(Object.keys(M.cellCounts).reduce((a, k) => a + M.cellCounts[k], 0), 800, '칸 800개 모두 셈'); ok(ms < 1500, '100곳 계산 ' + ms + 'ms');
  const sorted = DC.sortSchools(M.schools), firstOkAt = sorted.findIndex((s) => s.state === 'ok'); ok(firstOkAt > 0 && sorted.slice(0, firstOkAt).every((s) => s.state !== 'ok') && sorted.slice(firstOkAt).every((s) => s.state === 'ok'), '이상·주의·확인 못 함이 정상보다 앞');
  ok(M.counts.bad >= 9, '이상 학교 ≥ 9(코드가 빈 학교 9곳): ' + M.counts.bad);
  ok(M.cellCounts.off >= 3, '급식을 끈 학교의 급식 칸은 쓰지 않음(세지 않아요) — 3곳 이상: ' + M.cellCounts.off);
  ok(DC.filterSchools(M.schools, { state: 'bad', kind: 'meal' }).length >= 8 && DC.filterSchools(M.schools, { q: 's150' }).length === 1, '100곳 필터·검색');
  eq(M.perKind.meal.bad + M.perKind.meal.warn + M.perKind.meal.unknown + M.perKind.meal.ok + M.perKind.meal.off, 100, '종류별 열 합계 100');
  eq(DC.summaryText({ bad: 1, warn: 2, ok: 3, unknown: 0 }), '이상 1 · 주의 2 · 정상 3', '요약 글'); eq(DC.summaryText({ bad: 0, warn: 0, ok: 5, unknown: 2 }), '이상 0 · 주의 0 · 정상 5 · 확인 못 함 2', '확인 못 함 있을 때 요약 글');
}

section('수집 도구(가짜 응답): 실제 연결 점검 · 실패·차단·빈 자료 · 오프라인 · 비밀 없음');
{
  const WORLD = { info: { 'B10/7010457': { n: '서울정문학교', a: '서울특별시 관악구 난향3길 31 (남현동)', k: '특수학교' }, 'B10/7021095': { n: '서울배봉초등학교', a: '서울특별시 동대문구 사가정로 193', k: '초등학교' }, 'B10/7100001': { n: '다른학교', a: '서울특별시 강남구 테헤란로 1', k: '초등학교' } },
    geo: { '서울특별시 관악구 난향3길 31 (남현동)': { lat: '37.4617', lon: '126.9165' }, '서울특별시 동대문구 사가정로 193': { lat: '37.5800', lon: '127.0669' }, '서울특별시 강남구 테헤란로 1': { lat: '37.50', lon: '127.03' } }, mode: {} };
  const neisBody = (ep, rows) => ({ [ep]: [{ head: [{ list_total_count: rows.length }, { RESULT: { CODE: 'INFO-000', MESSAGE: '정상 처리되었습니다.' } }] }, { row: rows }] });
  const mkFetch = (world, log) => async (url) => {
    log.push(url);
    const u = new URL(url), q = u.searchParams, host = u.host, p = u.pathname;
    if (world.down && world.down(host)) return { ok: false, err: 'net' };
    if (host === 'open.neis.go.kr') {
      const ep = p.split('/').pop(), key = q.get('ATPT_OFCDC_SC_CODE') + '/' + q.get('SD_SCHUL_CODE'), inf = world.info[key];
      if (world.limit) return { ok: true, json: { RESULT: { CODE: 'INFO-300', MESSAGE: '인증키 사용 제한' } } };
      if (!inf) return { ok: true, json: { RESULT: { CODE: 'INFO-200', MESSAGE: '해당하는 데이터가 없습니다.' } } };
      if (ep === 'schoolInfo') return { ok: true, json: neisBody(ep, [{ SCHUL_NM: inf.n, ORG_RDNMA: inf.a, SCHUL_KND_SC_NM: inf.k }]) };
      if (world.empty && world.empty.includes(ep)) return { ok: true, json: { RESULT: { CODE: 'INFO-200', MESSAGE: '해당하는 데이터가 없습니다.' } } };
      if (world.badJson && world.badJson.includes(ep)) return { ok: false, err: 'json' };
      return { ok: true, json: neisBody(ep, [{ SCHUL_NM: inf.n }]) };
    }
    if (host === 'api.open-meteo.com') { const lat = +q.get('latitude'), lon = +q.get('longitude'); if (world.wxShift) return { ok: true, json: { latitude: lat + 3, longitude: lon + 3, current: { temperature_2m: 3 } } }; return { ok: true, json: { latitude: Math.round(lat * 100) / 100, longitude: Math.round(lon * 100) / 100, current: { temperature_2m: world.wxNull ? null : 4.2 } } }; }
    if (host === 'air-quality-api.open-meteo.com') { const lat = +q.get('latitude'), lon = +q.get('longitude'); return { ok: true, json: { latitude: lat, longitude: lon, current: world.airNull ? { pm10: null, pm2_5: null } : { pm10: 30, pm2_5: 12 } } }; }
    if (host === 'nominatim.openstreetmap.org') { const g = world.geo[q.get('q')]; return { ok: true, json: g ? [g] : [] }; }
    return { ok: false, err: 'net' };
  };
  const run = async (list, world, o) => { const log = []; const doc = await lib.runAll(Object.assign({ entries: list, root: ROOT, now: new Date('2026-12-08T12:00:00Z'), fetchJson: mkFetch(world, log), geoGapMs: 0, sleep: async () => {} }, o || {})); return { doc, log }; };
  const rec = (doc, id, k) => doc.schools[id][k];

  // 정상
  let { doc, log } = await run(entries0, WORLD);
  eq(Object.keys(doc.schools), ['jeongmun', 'baebong'], '학교마다 결과'); eq(['meal', 'timetable', 'calendar', 'news', 'weather', 'dust', 'photo'].map((k) => rec(doc, 'baebong', k).state), Array(7).fill('ok'), '정상 응답 → 일곱 종류 모두 정상(서버는 점검 안 함)'); ok(!rec(doc, 'baebong', 'server'), '서버 칸은 인터넷 점검 없음');
  eq(['meal', 'timetable', 'calendar', 'news', 'weather', 'dust', 'photo'].map((k) => rec(doc, 'jeongmun', k).state), Array(7).fill('ok'), '정문도 정상'); eq([doc.v, doc.mode, doc.generatedAt], [1, 'network', '2026-12-08T12:00:00.000Z'], '문서 머리말(점검 시각)');
  ok(rec(doc, 'baebong', 'meal').sig === DC.sigOf('meal', BBP) && rec(doc, 'baebong', 'meal').at === '2026-12-08T12:00:00.000Z' && rec(doc, 'baebong', 'meal').lastOk === rec(doc, 'baebong', 'meal').at, '결과에 서명(sig)·점검 시각·마지막 정상 시각');
  ok(log.every((u) => !/KEY=|key=|serviceKey|token|Authorization/i.test(u)), '불러온 주소 ' + log.length + '개 모두 키·토큰 없음'); ok(log.every((u) => /^https:\/\/(open\.neis\.go\.kr|api\.open-meteo\.com|air-quality-api\.open-meteo\.com|nominatim\.openstreetmap\.org)\//.test(u)), '공개 주소 네 곳만 불러요');
  ok(log.filter((u) => /schoolInfo/.test(u)).length === 2 && log.filter((u) => /SchoolSchedule/.test(u)).length === 2, '학교당 학교기본정보 1번·학사일정 1번(달력·소식이 나눠 써요)');
  ok(log.some((u) => /mealServiceDietInfo/.test(u) && /MLSV_FROM_YMD=20261009/.test(u)) && log.some((u) => /spsTimetable/.test(u)) && log.some((u) => /elsTimetable/.test(u)), '급식 창 · 학교급에 맞는 시간표 이름(sps·els)');
  const text = JSON.stringify(doc); ok(!/script\.google\.com|\bKEY\b|serviceKey|\bPIN\b|token/i.test(text), '결과 파일에 서버 주소·키·토큰 없음');
  // 화면 모델과 이어 붙이기
  let m = DC.build({ entries: entries0, defaultId: 'jeongmun', dc: doc, cfg: { staleDays: 10 }, now: NOW });
  eq(m.schools.map((s) => DC.KINDS.map((k) => m.schools.find((x) => x.id === s.id).cells[k.id].state).join(',')), Array(2).fill('ok,ok,ok,ok,ok,ok,ok,ok'), '수집 결과를 화면 모델에 넣으면 모두 정상');

  // 잘못 연결된 가짜 학교(정문 코드 복사, 정문 좌표 복사, 이름 다른 코드, 없는 코드)
  const bad = clone(entries0);
  addS(bad, 's1', (p) => { p.atpt = 'B10'; p.code = '7100001'; p.address = '서울특별시 강남구 테헤란로 1'; p.lat = 37.5; p.lon = 127.03; }); // 코드는 다른학교, 이름은 가짜 → 이름 다름
  addS(bad, 's2', (p) => { p.code = '9999999'; });                                                                                                      // 없는 코드
  addS(bad, 's3', (p) => { p.lat = 35.1; p.lon = 129.0; });                                                                                            // 주소에서 먼 좌표(부산 vs 동대문구 주소 없음 → 가짜로 코드는 없는 학교)
  addS(bad, 's4', (p) => { p.level = 'els'; p.code = '7010457'; p.name = '서울정문학교'; p.address = '서울특별시 관악구 난향3길 31'; p.lat = 37.4616; p.lon = 126.9164; });  // 정문 코드 복사 + 학교급 다름
  ({ doc, log } = await run(bad, WORLD));
  let r = rec(doc, 's1', 'meal'); eq([r.state, r.items[0].code, r.items[0].facts.neisName], ['bad', 'name-differs', '다른학교'], '이름 다른 코드 → 이상(name-differs, 나이스 이름 기록)');
  eq(['meal', 'timetable', 'calendar', 'news'].map((k) => rec(doc, 's1', k).items[0].code), Array(4).fill('name-differs'), '나이스 네 종류 모두 같은 이유');
  eq(['meal', 'timetable', 'calendar', 'news'].map((k) => [rec(doc, 's2', k).state, rec(doc, 's2', k).items[0].code].join(':')), Array(4).fill('bad:code-unknown'), '나이스에 없는 코드 → 이상(code-unknown)');
  r = rec(doc, 's1', 'weather'); ok(r.items.some((i) => i.code === 'address-differs') === false && r.state === 'ok', '이름이 다른 학교라도 주소·좌표가 맞으면 날씨는 그대로 정상(칸마다 따로)');
  r = rec(doc, 's4', 'timetable'); eq([r.state, r.items.map((i) => i.code)], ['bad', ['level-differs']], '학교급 다름 → 시간표 이상'); eq(r.items[0].facts, { neisKind: '특수학교', setKind: '초등학교' }, '나이스 학교 종류·설정 학교급 기록');
  eq(rec(doc, 's4', 'meal').state, 'ok', '(정문 코드를 복사했어도 인터넷 점검은 정상 — 복사는 설정 점검이 잡아요)');
  m = DC.build({ entries: bad, defaultId: 'jeongmun', dc: doc, cfg: { staleDays: 10 }, now: NOW });
  ok(['s4'].every((id) => m.schools.find((s) => s.id === id).cells.meal.issues.some((i) => i.code === 'same-as-default')) && m.schools.find((s) => s.id === 's1').cells.meal.issues.some((i) => i.layer === 'live' && i.code === 'name-differs'), '두 층이 한 칸에서 만나요: 정문과 같음(설정) + 이름 다름(인터넷)');
  // 좌표
  const wx = await run(entries0, Object.assign({}, WORLD, { wxShift: true })); r = rec(wx.doc, 'baebong', 'weather'); eq([r.state, r.items[0].code, r.items[0].facts.echoLat], ['bad', 'coord-echo', 40.58], '날씨 서버가 다른 좌표를 돌려주면 이상(coord-echo)');
  const far = clone(entries0); far[1].p.lat = 37.40; far[1].p.lon = 127.2; const fr = await run(far, WORLD); r = rec(fr.doc, 'baebong', 'weather'); eq([r.state, r.items.map((i) => i.code)], ['bad', ['far-from-address']], '주소(지도 검색)에서 멀면 이상'); ok(r.items[0].facts.km > 10, '거리 기록 ' + r.items[0].facts.km + 'km');
  const mid = clone(entries0); mid[1].p.lat = 37.58; mid[1].p.lon = 127.11; const mr = await run(mid, WORLD); eq(rec(mr.doc, 'baebong', 'weather').state, 'warn', '3~10km = 주의');
  const ad = clone(entries0); ad[1].p.address = '서울특별시 강남구 테헤란로 1'; const ar = await run(ad, WORLD); eq(rec(ar.doc, 'baebong', 'weather').items.map((i) => i.code), ['address-differs'], '설정 주소와 나이스 주소가 다르면 주의(address-differs)'); eq(rec(ar.doc, 'baebong', 'weather').state, 'warn', '주의');
  // 비어 있는 자료
  const em = await run(entries0, Object.assign({}, WORLD, { empty: ['mealServiceDietInfo', 'spsTimetable', 'SchoolSchedule'], wxNull: true, airNull: true }));
  eq(['meal', 'timetable', 'calendar', 'news', 'weather', 'dust'].map((k) => rec(em.doc, 'jeongmun', k).state + ':' + rec(em.doc, 'jeongmun', k).items[0].code), Array(6).fill('warn:empty'), '빈 자료 → 주의(empty) — 급식·시간표·학사일정·소식·날씨·먼지');
  eq(rec(em.doc, 'baebong', 'timetable').state, 'ok', '(배봉초 시간표는 elsTimetable 이라 빈 응답 대상이 아니라 정상)');
  // 실패 · 차단 · 시간 초과 = 확인 못 함
  const dn = await run(entries0, Object.assign({}, WORLD, { down: () => true })); eq(['meal', 'timetable', 'calendar', 'news', 'weather', 'dust'].map((k) => rec(dn.doc, 'baebong', k).state + ':' + rec(dn.doc, 'baebong', k).items[0].code), Array(6).fill('unknown:unreachable'), '인터넷이 안 되면 모두 확인 못 함(unreachable)');
  eq(rec(dn.doc, 'baebong', 'photo').state, 'ok', '급식 사진은 저장소 파일이라 인터넷이 없어도 점검돼요');
  const lim = await run(entries0, Object.assign({}, WORLD, { limit: true })); eq(rec(lim.doc, 'baebong', 'meal').items[0].code, 'limited', '나이스가 요청 한도로 막으면 확인 못 함(limited)'); eq(rec(lim.doc, 'baebong', 'meal').state, 'unknown', '고장으로 단정하지 않음');
  const bj = await run(entries0, Object.assign({}, WORLD, { badJson: ['mealServiceDietInfo'] })); eq([rec(bj.doc, 'baebong', 'meal').state, rec(bj.doc, 'baebong', 'meal').items[0].code], ['unknown', 'bad-response'], '읽을 수 없는 응답 = 확인 못 함(bad-response)');
  const onlyW = await run(entries0, Object.assign({}, WORLD, { down: (h) => /open-meteo/.test(h) })); eq([rec(onlyW.doc, 'baebong', 'weather').state, rec(onlyW.doc, 'baebong', 'meal').state], ['unknown', 'ok'], '종류마다 따로: 날씨 서버만 막히면 날씨만 확인 못 함');
  const noGeo = await run(entries0, Object.assign({}, WORLD, { down: (h) => /nominatim/.test(h) })); eq(rec(noGeo.doc, 'baebong', 'weather').state, 'ok', '지도 검색이 안 되면 거리 점검만 건너뛰고 날씨는 그대로(고장으로 단정 안 함)');
  const thr = await lib.runAll({ entries: entries0, root: ROOT, now: new Date('2026-12-08T12:00:00Z'), fetchJson: async () => { throw new Error('boom'); }, geoGapMs: 0, sleep: async () => {} });
  eq(['meal', 'weather', 'dust'].map((k) => rec(thr, 'baebong', k).state + ':' + rec(thr, 'baebong', k).items[0].code), Array(3).fill('unknown:unreachable'), '불러오기가 예외를 던져도 도구가 멈추지 않고 확인 못 함으로 남겨요');
  // 빈 설정 · 오프라인 · 설정 비어 있는 학교
  const blank = clone(entries0); blank[1].p.code = ''; blank[1].p.lat = null; const br = await run(blank, WORLD);
  eq(['meal', 'weather', 'dust'].map((k) => rec(br.doc, 'baebong', k).items[0].code), Array(3).fill('skipped'), '설정이 비어 있으면 인터넷 확인을 건너뜀(skipped) — 설정 점검이 이상으로 알려요'); ok(br.log.filter((u) => /7021095/.test(u)).length === 0, '비어 있는 학교는 정문 값으로 대신 묻지 않아요(정문 응답이 섞이지 않음)');
  const off = await run(entries0, WORLD, { noNetwork: true }); eq([off.doc.mode, off.log.length], ['offline', 0], '--no-network: 요청 0번'); eq(['meal', 'weather', 'dust'].map((k) => rec(off.doc, 'baebong', k).items[0].code), Array(3).fill('offline'), '오프라인 표시'); eq(rec(off.doc, 'baebong', 'photo').state, 'ok', '오프라인에서도 사진 폴더는 점검');
  const mo = DC.build({ entries: entries0, defaultId: 'jeongmun', dc: off.doc, cfg: { staleDays: 10 }, now: NOW }); eq(mo.info.mode, 'offline', '화면 모델도 인터넷 없이 돌린 점검이라고 앎'); eq(mo.schools[1].cells.meal.state, 'unknown', '화면: 확인 못 함');
  // 마지막 정상 시각 이어 쓰기(같은 설정일 때만)
  const first = await run(entries0, WORLD, {}); const second = await run(entries0, Object.assign({}, WORLD, { down: () => true }), { prev: first.doc, now: new Date('2026-12-15T12:00:00Z') });
  eq([rec(second.doc, 'baebong', 'meal').state, rec(second.doc, 'baebong', 'meal').lastOk], ['unknown', '2026-12-08T12:00:00.000Z'], '이번에 못 불러도 지난번 정상 시각을 남겨요');
  const changed = clone(entries0); changed[1].p.code = '7021096'; const third = await run(changed, Object.assign({}, WORLD, { down: () => true }), { prev: first.doc }); eq(rec(third.doc, 'baebong', 'meal').lastOk, null, '설정이 바뀌었으면 지난 정상 시각을 잇지 않아요');
  // 시간 한도
  const dl = await run(entries0, WORLD, { deadlineMs: -1 }); eq(rec(dl.doc, 'baebong', 'meal').items[0].code, 'unreachable', '시간이 다 되면 남은 학교는 확인 못 함'); eq(dl.log.length, 0, '시간이 다 되면 더 부르지 않음');
  // 학교 100곳
  const hund = clone(entries0); for (let i = 1; i <= 98; i++) addS(hund, 's' + (100 + i)); const hr = await run(hund, WORLD, { maxSchools: 100 });
  eq(Object.keys(hr.doc.schools).length, 100, '학교 100곳 결과'); eq(Object.values(hr.doc.schools).every((s) => Object.keys(s).length === 7), true, '학교마다 인터넷 점검 7종류');
  // 사진 폴더(저장소 파일)
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dcphoto-')); fs.mkdirSync(path.join(tmp, 'tray/photos_x'), { recursive: true }); fs.mkdirSync(path.join(tmp, 'tray/data/x'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'tray/photos_x/a.jpg'), 'x'); fs.writeFileSync(path.join(tmp, 'tray/data/x/names.json'), JSON.stringify(['a', 'b', 'c']));
  const ph = (tp) => lib.checkPhoto({ trayPhotos: tp }, tmp);
  eq(ph({ base: 'photos_x/', ext: '.jpg', names: 'data/x/names.json' }).map((i) => [i.state, i.code, i.facts.missing]), [['warn', 'photo-missing', 2]], '이름 목록 3개 중 2개 없음 = 주의');
  eq(ph({ base: 'photos_nope/', ext: '.jpg' }).map((i) => i.code), ['photo-no-folder'], '폴더 없음'); eq(ph({ base: 'photos_x/', ext: '.jpg', names: 'data/x/none.json' }).map((i) => i.code), ['photo-no-names'], '이름 목록 파일 없음');
  eq(ph({ base: '../x/', ext: '.jpg' }).map((i) => i.code), ['skipped'], '저장소 밖을 가리키면 열어 보지 않음'); eq(ph({ base: 'photos_x/', ext: '.jpg' }), [], '폴더만 있고 목록이 없으면 정상');
  fs.mkdirSync(path.join(tmp, 'tray/photos_e')); eq(ph({ base: 'photos_e/', ext: '.jpg' }).map((i) => i.code), ['photo-empty-folder'], '사진이 하나도 없는 폴더');
  fs.rmSync(tmp, { recursive: true, force: true });
  eq(lib.checkPhoto(BBP, ROOT), [], '실제 배봉초 사진 폴더 정상'); eq(lib.checkPhoto(JMP, ROOT), [], '실제 정문 기본 사진 폴더 정상');
  // 나이스 응답 해석
  eq(lib.parseNeis({ ok: true, json: { RESULT: { CODE: 'INFO-200' } } }, 'x').st, 'empty', 'INFO-200 = 비어 있음'); eq(lib.parseNeis({ ok: true, json: { RESULT: { CODE: 'INFO-300' } } }, 'x').st, 'limited', 'INFO-300 = 제한'); eq(lib.parseNeis({ ok: true, json: { RESULT: { CODE: 'ERROR-500' } } }, 'x').st, 'bad', '그 밖의 오류 = 읽지 못함'); eq(lib.parseNeis({ ok: false, err: 'net' }, 'x').st, 'unreachable', '네트워크 오류'); eq(lib.parseNeis({ ok: true, json: null }, 'x').st, 'bad', '빈 응답');
  eq(lib.parseNeis({ ok: true, json: { x: [{ head: [{ list_total_count: 0 }, { RESULT: { CODE: 'INFO-200' } }] }] } }, 'x').st, 'empty', '머리글만 있는 빈 응답');
  ok(lib.sameAddress('서울특별시 관악구 난향3길 31', '서울특별시 관악구 난향3길 31 (남현동)') && lib.sameAddress('서울 동대문구 사가정로 193', '서울특별시 동대문구 사가정로 193') && !lib.sameAddress('서울특별시 관악구 난향3길 31', '서울특별시 동대문구 사가정로 193') && !lib.sameAddress('서울특별시 관악구 난향3길 31', '서울특별시 관악구 신림로 10'), '주소 느슨한 비교(번지·괄호 무시, 구·도로명만)');
  ok(lib.nameMatch('서울정문학교', '서울정문학교') && lib.nameMatch('서울 정문학교', '서울정문학교') && !lib.nameMatch('서울정문학교', '서울배봉초등학교') && !lib.nameMatch('', 'x'), '이름 비교');
  // CLI(인터넷 없이 실제 저장소로): 파일 하나만 쓰고 저장소 파일은 안 건드려요
  const out = path.join(os.tmpdir(), 'dc-cli-' + process.pid + '.json');
  const so = execFileSync('node', [path.join(ROOT, 'tools/hub-health/datacheck.mjs'), '--out', out, '--no-network'], { encoding: 'utf8' });
  const cli = JSON.parse(fs.readFileSync(out, 'utf8')); fs.rmSync(out, { force: true });
  eq([cli.mode, Object.keys(cli.schools)], ['offline', ['jeongmun', 'baebong']], 'CLI --no-network'); ok(/인터넷 없이/.test(so) && !/http/.test(so), 'CLI 출력에 주소·키 없음');
}

section('읽기 전용 · 외부 요청 없음 · CSP 그대로 · 비밀 없음 · 학교 화면 파일 그대로(정적 점검)');
{
  const rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8'), strip = (s) => s.replace(/\/\*[\s\S]*?\*\//, '');
  [['hub/js/datacheck.js', rd('hub/js/datacheck.js')], ['hub/js/datacheck-view.js', rd('hub/js/datacheck-view.js')]].forEach(([nm, s]) => {
    ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|eval\s*\(|new Function|document\.cookie|\.submit\s*\(/.test(strip(s)), nm + ': 요청·저장·eval 없음(화면은 같은 사이트 파일을 이미 읽어 둔 값만 써요)');
    ok(!/https?:\/\/(?!www\.w3\.org)/.test(strip(s).replace(/\/\/[^\n]*\n/g, '\n')), nm + ': 바깥 주소 없음');
    ok(!/\bPIN\b|secret|token|serviceKey|Authorization|<form|type="password"|<script/i.test(strip(s)), nm + ': 비밀·쓰기 흔적 없음');
  });
  const hv = rd('hub/js/health-view.js'); ok((hv.match(/fetch\(([^)]*)/g) || []).every((f) => !/POST|body/.test(f)), '불러오기는 읽기(GET)만');
  ok(/DATA \+ 'datacheck\.json'/.test(hv), '종합 점검 화면이 datacheck.json 을 공개 자료 폴더(place.js 의 DATA)에서 읽음');
  const html = rd('hub/index.html'), sw = rd('hub/sw.js'), csp = /Content-Security-Policy" content="([^"]*)"/.exec(html)[1];
  ok(/connect-src 'self' https:\/\/script\.google\.com https:\/\/script\.googleusercontent\.com https:\/\/open\.neis\.go\.kr;/.test(csp) && !/openmeteo|open-meteo|nominatim/.test(csp), 'CSP 그대로(연결 허용 주소를 더하지 않았어요)');
  ok(/datacheck\.js\?v=/.test(html) && /datacheck-view\.js\?v=/.test(html) && /datacheck\.js\?v=' \+ VER/.test(sw) && /datacheck-view\.js\?v=' \+ VER/.test(sw), 'index.html · sw.js 에 새 파일 등록(같은 판 번호)');
  const ver = /HUB_V = '([^']+)'/.exec(rd('hub/js/ver.js'))[1]; ok(new RegExp("VER = '" + ver + "'").test(sw), 'sw.js VER = ver.js');
  ok(!fs.readdirSync(HUB + '/data').some((f) => /secret|key|token/i.test(f)), 'data 폴더에 비밀 파일 없음');
  const wf = rd('.github/workflows/hub-health.yml'); ok(/datacheck\.mjs/.test(wf) && /continue-on-error: true/.test(wf) && (wf.match(/secrets\.[A-Z_]+/g) || []).every((s) => s === 'secrets.GITHUB_TOKEN') && !/GEMINI|API_KEY|PIN/.test(wf) && /git add hub\/data\/health\.json hub\/data\/datacheck\.json/.test(wf), '워크플로: 점검 단계 추가(실패해도 계속) · 비밀은 자동 GITHUB_TOKEN 뿐 · datacheck.json 만 더 올림');
  const tool = rd('tools/hub-health/datacheck.mjs') + rd('tools/hub-health/datacheck-lib.mjs'); ok(!/process\.env\.[A-Z_]*(KEY|TOKEN|SECRET)/i.test(tool) && !/Authorization|serviceKey|KEY=/.test(tool), '수집 도구: 키·토큰 읽지 않음'); ok((tool.match(/writeFileSync/g) || []).length === 1, '수집 도구가 쓰는 곳은 한 군데(--out)');
  // 학교 화면 파일은 한 글자도 안 바뀜(기준: 허브 구조도가 반영된 커밋)
  let touched = null; try { execFileSync('git', ['-C', ROOT, 'cat-file', '-e', '65d65d5']); touched = execFileSync('git', ['-C', ROOT, 'diff', '--name-only', '65d65d5', '--', 'weather', 'index.html', 'tray', 'calendar', 'timetable'], { encoding: 'utf8' }).trim(); } catch (e) { /* 기준 커밋이 없는 복사본이면 건너뜀 */ }
  if (touched !== null) eq(touched, '', '학교 화면 파일(weather/ · 루트 index.html · tray/ · calendar/ · timetable/)은 기준 커밋과 같음');
}

section('주소로 연결한 학교: 목록에 생기면 줄도 저절로');
{
  const cell = (m, id, k) => m.schools.find((s) => s.id === id).cells[k];
  const link = (i, o) => Object.assign({ id: 'sb10' + (7000001 + i), name: '가짜' + i + '초등학교', short: '가짜' + i, lane: 'class', atpt: 'B10', code: String(7000001 + i), place: '서울 종로구', gu: '종로구', lat: 37.57, lon: 126.98, reported: true, checked: 'ok' }, o || {});
  const url = 'https://script.google.com/macros/s/AKfycbSHARED/exec', cfgD = rj('hub/data/health-config.json');
  const B2 = (links, linkLive) => DC.build({ entries: entries0, defaultId: 'jeongmun', dc: null, cfg: cfgD, now: NOW, sharedUrl: url, links, linkLive });
  let m = B2([link(0), link(1), link(2, { lane: 'school' })]);
  eq([m.schools.length, m.counts.bad, m.counts.warn], [5, 0, 0], '연결한 학교 3곳 → 줄 3개, 같은 구라도 이상·주의 아님');
  m = B2(Array.from({ length: 38 }, (_, i) => link(i))); eq([m.schools.length, m.counts.ok], [40, 40], '38곳이어도 코드 고침 없이 40줄');
  const a = link(0); m = B2([a], { [a.id]: { state: 'bad', at: '', items: [{ state: 'bad', code: 'name-differs', facts: { neisName: '다른학교', setName: a.name } }] } });
  eq([cell(m, a.id, 'meal').state, cell(m, a.id, 'weather').state], ['bad', 'ok'], '나이스 이름이 다르면 급식 칸은 이상, 날씨 칸은 그대로');
  m = B2([a], { [a.id]: { state: 'wait', items: [] } }); eq(cell(m, a.id, 'meal').state, 'ok', '묻는 중이면 설정 점검 결과만');
}

section('나이스에 묻는 방법: Accept 를 json 하나로 적으면 나이스가 500 오류를 내요(2026-12-29)');
{
  const lib = await import('../../tools/hub-health/datacheck-lib.mjs'), was = globalThis.fetch; let sent = null;
  globalThis.fetch = async (u, o) => { sent = new Headers(o.headers).get('accept'); return new Response('{}'); };
  try { await lib.defaultFetchJson('https://example.test/'); } finally { globalThis.fetch = was; }
  ok(sent === null || /\*\/\*/.test(sent), '모든 형식을 받는다고 알림: ' + sent);
}

console.log(fail ? '\n실패 ' + fail + '개 / 전체 ' + n + '개' : '\n모두 통과 ' + n + '개');
process.exit(fail ? 1 : 0);
