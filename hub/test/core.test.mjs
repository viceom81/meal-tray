// 허브 순수 함수·파일 점검: node hub/test/core.test.mjs
// 나이스 학교 검색 결과 읽기 · 프로필 초안(A팀 약속 모양) · 기능 기본값 규칙 · 시정표 검사 · 모아서 보내기 묶음 · 판 번호·검색엔진 막기·링크 안 함
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const HERE = path.dirname(new URL(import.meta.url).pathname), HUB = path.resolve(HERE, '..'), ROOT = path.resolve(HUB, '..');
const C = require('../js/core.js');
let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('  X 실패: ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (기대 ' + JSON.stringify(b) + ' / 실제 ' + JSON.stringify(a) + ')');
const section = (t) => console.log('■ ' + t);

section('나이스 schoolInfo 읽기');
{
  const j = JSON.parse(fs.readFileSync(path.join(HERE, 'neis_schoolinfo_baebong.json'), 'utf8'));
  const r = C.parseSchoolInfo(j);
  ok(r.ok && r.total === 2 && r.rows.length === 1, '정상 답: 코드가 7자리인 행만(잘못된 행 버림)');
  eq([r.rows[0].atpt, r.rows[0].code, r.rows[0].name, r.rows[0].kind], ['B10', '7021095', '서울배봉초등학교', '초등학교'], '교육청·학교코드·이름·종류');
  eq([r.rows[0].addr, r.rows[0].zip, r.rows[0].office], ['서울특별시 동대문구 사가정로 193', '02509', '서울특별시동부교육지원청'], '주소·우편번호·관할');
  ok(!('tel' in r.rows[0]) && !JSON.stringify(r.rows[0]).includes('TELNO'), '전화번호는 읽지 않아요');
  eq(C.parseSchoolInfo({ RESULT: { CODE: 'INFO-200', MESSAGE: '해당하는 데이터가 없습니다.' } }), { ok: true, rows: [], total: 0 }, '데이터 없음 = 빈 목록');
  const e = C.parseSchoolInfo({ RESULT: { CODE: 'ERROR-337', MESSAGE: '일별 트래픽 제한을 넘은 호출입니다.' } });
  ok(!e.ok && e.error === 'ERROR-337' && /트래픽/.test(e.message), '나이스 오류 코드 전달');
  ok(!C.parseSchoolInfo(null).ok && !C.parseSchoolInfo({ x: 1 }).ok, '모양이 틀린 답');
  const x = C.parseSchoolInfo({ schoolInfo: [{ head: [{ list_total_count: 1 }, { RESULT: { CODE: 'INFO-000' } }] }, { row: [{ ATPT_OFCDC_SC_CODE: 'B10', SD_SCHUL_CODE: '7000001', SCHUL_NM: '<img src=x onerror=alert(1)>학교', ORG_RDNMA: '"주소"' }] }] });
  ok(x.rows.length === 1 && !/[<>"]/.test(x.rows[0].name + x.rows[0].addr), '꺾쇠·따옴표 빼기: ' + x.rows[0].name);
  const u = C.searchUrl('배봉 초', 'B10');
  ok(u.startsWith('https://open.neis.go.kr/hub/schoolInfo?Type=json&pIndex=1&pSize=5&SCHUL_NM=') && u.includes('ATPT_OFCDC_SC_CODE=B10') && !/KEY=/i.test(u), '검색 주소: 키 없이 5개, 시도 거르기');
  ok(!C.searchUrl('x', 'B10;DROP').includes('DROP'), '이상한 시도 코드는 안 붙여요');
}

section('프로필 초안 = A팀 약속(docs/multischool-api.md) 모양');
{
  const row = C.parseSchoolInfo(JSON.parse(fs.readFileSync(path.join(HERE, 'neis_schoolinfo_baebong.json'), 'utf8'))).rows[0];
  const p = C.profileDraft(row, {});
  eq([p.id, p.short, p.boardName, p.level, p.place, p.airStation, p.msgboxSchool, p.storagePrefix], ['baebong', '배봉초', '배봉초 상황판', 'els', '서울 동대문구', '동대문구', 'baebong', 'jm.sch.baebong:'], '자동 값(id·짧은 이름·학교급·장소·측정소)');
  const ref = JSON.parse(fs.readFileSync(path.join(ROOT, 'weather/schools/baebong.json'), 'utf8'));
  const CONTRACT = ['id', 'v', 'name', 'short', 'boardName', 'atpt', 'code', 'level', 'courses', 'address', 'place', 'lat', 'lon', 'kma', 'airStation', 'bell', 'offDays', 'character', 'scene', 'features', 'servers', 'storagePrefix', 'theme', 'openchatUrl', 'msgboxSchool', 'check']; // 약속 문서 3장
  eq(CONTRACT.filter(k => !(k in p)), [], '약속 문서 3장의 칸이 모두 있어요');
  const missing = Object.keys(ref).filter(k => !(k in p)), extra = Object.keys(p).filter(k => !(k in ref));
  if (missing.length || extra.length) console.log('  (참고) 배봉 프로필과 다른 칸 — 배봉에만: ' + missing.join(',') + ' / 초안에만: ' + extra.join(','));
  eq(extra, [], '초안에 약속에 없는 칸을 만들지 않아요');
  eq(Object.keys(p.servers).sort(), Object.keys(ref.servers).sort(), 'servers 칸');
  eq(Object.keys(p.features).sort(), Object.keys(ref.features).sort(), 'features 이름(약속 4장)');
  ok(p.features.remote === false && p.features.msgbox === false && p.features.mascot === false && p.features.weather === true, '1단계 기본: 원격·메시지함·정이무니 끔, 날씨 켬');
  ok(p.lat === null && p.check.includes('lat') && p.check.includes('bell'), '좌표·시정표는 확인 필요로');
  eq(C.checkBell(p.bell), [], '초안 시정표는 검사 통과');
  const t = p.bell.tables.elem; ok(t[0].kind === 'arrive' && t.at(-1).kind === 'leave' && t.some(r => r.kind === 'lunch') && t.filter(r => /교시$/.test(r.label)).length === 6, '초안 시정표: 등교·6교시·점심·하교');
  ok(!/\d{2,3}-\d{3,4}-\d{4}/.test(JSON.stringify(p)), '초안에 전화번호 모양 없음');
  // .js 파일 = 같은 내용
  const js = C.profileJs(p), ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(js, ctx);
  eq(ctx.window.JM_SCHOOLS.baebong, p, '.js 를 실행하면 .json 과 같은 프로필');
  ok(js.startsWith('/* 학교 프로필: 서울배봉초등학교 (baebong)') && js.includes('(window.JM_SCHOOLS = window.JM_SCHOOLS || {})["baebong"] = '), '.js 머리말·형식이 A팀 파일과 같아요');
  eq(JSON.parse(C.profileJson(p)), p, '.json');
  // index.json
  const ix = JSON.parse(fs.readFileSync(path.join(ROOT, 'weather/schools/index.json'), 'utf8'));
  const p2 = C.profileDraft({ ...row, code: '7000001', name: '서울새싹초등학교', eng: 'Seoul Saessak Elementary School' }, {});
  const ix2 = C.indexWith(ix, p2);
  eq(ix2.schools.map(s => s.id), ix.schools.map(s => s.id).concat(['saessak']), 'index.json 끝에 새 학교');
  eq(ix2.schools.at(-1), { id: 'saessak', name: '서울새싹초등학교', short: '새싹초', boardName: '새싹초 상황판', profile: 'weather/schools/saessak.json', board: 'weather/?school=saessak' }, '새 항목 모양(기존 항목과 같은 칸)');
  eq(Object.keys(ix2.schools[0]).sort(), Object.keys(ix.schools[0]).sort(), '기존 항목 칸 그대로');
  eq(C.indexWith(ix2, p2).schools.length, ix2.schools.length, '같은 id 를 또 넣으면 바꿔 끼움');
  ok(JSON.parse(C.manifestFor(p2)).start_url === '../../?school=saessak', '학교별 설치 이름 초안');
  // 검사
  ok(C.checkDraft(p, ['jeongmun', 'baebong']).some(e => /이미 있는/.test(e)), '이미 있는 id 거절');
  ok(C.checkDraft({ ...p2, id: 'Bad id' }, []).length > 0, 'id 모양 검사');
  eq(C.checkDraft(p2, ['jeongmun', 'baebong']), [], '새 학교 초안 통과');
  eq([C.shortName('인천가현중학교'), C.shortName('서울정문학교'), C.shortName('경기과학고등학교'), C.shortName('서울초등학교')], ['가현중', '정문학교', '경기과학고', '서울초'], '짧은 이름');
  eq([C.levelOf('중학교'), C.levelOf('특수학교'), C.levelOf('고등학교')], ['mis', 'sps', 'his'], '학교급');
  eq(C.suggestId({ eng: 'Seoul Jeongmun School', code: '7010457' }), 'jeongmun', '영문 이름 → id');
  eq(C.suggestId({ eng: '', code: '7010457' }), 'school0457', '영문 이름이 없으면 school+코드');
  eq(C.placeOf('경상남도 창원시 의창구 …').place, '경남 창원시', '도 이름 줄이기');
}

section('기능 기본값(약속 4장)·시정표·쉬는 날·모아서 보내기');
{
  const jm = JSON.parse(fs.readFileSync(path.join(ROOT, 'weather/schools/jeongmun.json'), 'utf8'));
  const bb = JSON.parse(fs.readFileSync(path.join(ROOT, 'weather/schools/baebong.json'), 'utf8'));
  ok(C.featureDefault(bb, 'msgbox') === true && C.featureDefault(bb, 'stats') === false, '프로필 값 그대로');
  ok(C.featureDefault({ character: 'neutral', features: {} }, 'mascot') === false && C.featureDefault({ character: 'neutral', features: {} }, 'weather') === true, '없는 이름: 정문 전용은 끔, 나머지는 켬');
  ok(C.featureDefault({ character: 'jeongmun', features: {} }, 'jmNews') === true, '정문 캐릭터면 정문 전용도 켬');
  const eff = C.effectiveFeatures(bb, { stats: true, newThing: false });
  ok(eff.stats === true && eff.newThing === false && eff.weather === true, '허브 덮어쓰기가 이겨요(모르는 이름도)');
  ok(C.FEATURES.every(f => f.id in jm.features), '기능 목록이 정문 프로필 features 와 같아요');
  eq(C.effectiveBell(jm, null, { tables: { elem: [{ from: '09:00', to: '09:40', label: '1교시' }] } }).from, 'config', '정문(bell:null)은 config.js 시정표');
  eq(C.effectiveBell(bb, null).from, 'profile', '배봉은 프로필 시정표');
  eq(C.effectiveBell(bb, { tables: { elem: [] } }).from, 'hub', '허브 값이 있으면 허브');
  eq(C.checkBell(bb.bell), [], '배봉 프로필 시정표는 서버 검사와 같은 규칙으로 통과');
  ok(C.checkBell({ tables: { elem: [{ from: '09:00', to: '09:40', label: '1' }, { from: '09:30', to: '10:10', label: '2' }] } }).some(e => /겹쳐/.test(e)), '겹침');
  ok(C.checkBell({ tables: { elem: [{ from: '9:00', to: '09:40', label: '1' }] } }).length === 1, '시각 모양');
  eq(C.cleanBell({ tables: { elem: [{ from: '09:00', to: '09:40', label: ' 1교시 ', kind: 'class', say: '' }] } }), { tables: { elem: [{ from: '09:00', to: '09:40', label: '1교시' }] } }, '보낼 때 빈 종류·말 빼기');
  eq(C.cleanOffDays([['2027-01-02', '', '방학 '], ['2026-12-25', '2026-12-25']]), [['2026-12-25', '2026-12-25'], ['2027-01-02', '2027-01-02', '방학']], '쉬는 날 정리·정렬');
  ok(C.checkOffDays([['2026-12-25', '2026-12-01']]).length === 1, '끝 날짜가 앞이면 오류');
  eq(C.checkNotice({ text: 'ㄱ'.repeat(121) }).length, 1, '공지 121자');
  eq(C.buildCtl({ reload: 'none', master: 'keep', voice: 'keep', volume: 'keep', wins: {} }), null, '모두 「그대로」면 원격은 안 보내요');
  eq(C.buildCtl({ reload: 'soft', master: 'off', voice: 'follow', volume: 40, wins: { song: 'off', lunch: 'follow', recess: 'keep' } }, 1765000000000),
    { reloadNonce: 1765000000000, sound: { master: false, voice: null, volume: 40 }, breakWins: { song: false, lunch: null } }, '원격 묶음(ctlSet 모양)');
  eq(Object.keys(C.buildCtl({ reload: 'hard' }, 5)), ['hardReload'], '강제 다시 열기');
  ok(C.describeCtl({ reloadNonce: 1, sound: { volume: null } }).length === 2, '요약 줄');
  eq(C.seenText({ last: Date.now() - 120000, n24: 3 }), '기기 3대 · 마지막 확인 2분 전', '최근 확인 글');
  eq(C.seenLevel({ last: Date.now() - 7200000 }), 'old', '2시간 전 = 오늘 확인');
}

section('파일: 판 번호 · 검색엔진 막기 · 링크 안 함 · 비밀 없음');
{
  const ver = /HUB_V = '([^']+)'/.exec(fs.readFileSync(path.join(HUB, 'js/ver.js'), 'utf8'))[1];
  const html = fs.readFileSync(path.join(HUB, 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(HUB, 'sw.js'), 'utf8');
  const qs = [...html.matchAll(/\?v=([0-9-]+)/g)].map(m => m[1]);
  ok(qs.length >= 5 && qs.every(v => v === ver), 'index.html ?v= 가 모두 ' + ver);
  ok(new RegExp("VER = '" + ver + "'").test(sw), 'sw.js VER 같음');
  ok(/<meta name="robots" content="noindex, nofollow/.test(html), 'meta robots noindex');
  ok(/Content-Security-Policy/.test(html) && /script-src 'self'/.test(html) && !/<script>(?!<\/script>)/.test(html.replace(/<noscript>[\s\S]*?<\/noscript>/, '')), 'CSP script-src self · 인라인 스크립트 없음');
  const all = ['index.html', 'js/app.js', 'js/api.js', 'js/core.js', 'sw.js', 'css/hub.css'].map(f => fs.readFileSync(path.join(HUB, f), 'utf8')).join('\n');
  ok(!/\b(ADMIN_PIN|MSG_PIN)\s*[:=]\s*['"]?\d/.test(all) && !/pin\s*[:=]\s*['"]\d{4,}/i.test(all), '화면 코드에 PIN 값 없음');
  ok(!/localStorage\.setItem\([^)]*pin/i.test(all), 'PIN 을 저장하지 않아요');
  const mock = fs.readFileSync(path.join(HUB, 'js/mock.js'), 'utf8');
  ok(/PIN = '246810'/.test(mock) && /진짜 PIN 아님/.test(mock), '시험 PIN 은 mock.js 에만(공개 시험 값)');
  // 상황판·에이랩·첫 화면 메뉴에서 허브로 링크하지 않아요
  const files = ['index.html', 'weather/index.html', 'weather/gallery/index.html', 'weather/admin/index.html'].filter(f => fs.existsSync(path.join(ROOT, f)));
  const linked = files.filter(f => /href=["'][^"']*\/?hub\//.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));
  eq(linked, [], '상황판·에이랩·관리자 앱·첫 화면에 hub/ 링크 없음');
  const sm = ['sitemap.xml', 'weather/sitemap.xml'].filter(f => fs.existsSync(path.join(ROOT, f)) && /hub\//.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));
  eq(sm, [], '사이트맵에 hub/ 없음');
  const man = JSON.parse(fs.readFileSync(path.join(HUB, 'manifest.webmanifest'), 'utf8'));
  ok(man.scope === './' && man.display === 'standalone' && man.icons.length === 4 && man.icons.every(i => fs.existsSync(path.join(HUB, i.src))), 'manifest: 범위 hub/ · 아이콘 파일 있음');
}

section('앱으로 설치(PWA): manifest · sw · 설치 모듈');
{
  const man = JSON.parse(fs.readFileSync(path.join(HUB, 'manifest.webmanifest'), 'utf8'));
  eq([man.name, man.short_name, man.display, man.scope, man.id], ['지구별 LAB 통합 관리', 'LAB 관리', 'standalone', './', './'], 'manifest 이름·standalone·범위');
  ok(/^\.\/(\?[\w=&]*)?$/.test(man.start_url) && man.theme_color && man.background_color, 'start_url 이 hub/ 안(./) · 색 있음');
  // 허브 앱을 다시 켜면 다른 화면(예: 정문 상황판)이 남아 있던 창도 허브 첫 화면으로 돌아와요
  eq(man.launch_handler && man.launch_handler.client_mode, 'navigate-existing', 'launch_handler: 다시 켜면 허브 첫 화면으로');
  const gate = fs.readFileSync(path.join(HUB, 'gate', 'gate.js'), 'utf8');
  ok(/display-mode: standalone/.test(gate) && /a\.target = '_blank'/.test(gate) && /a\.rel = 'noopener'/.test(gate), '입구(gate): 앱 창에서는 상황판을 새 창으로 열어 허브 창을 덮지 않음');
  const sizes = (p) => man.icons.filter(i => i.purpose === p).map(i => i.sizes).sort();
  eq(sizes('any'), ['192x192', '512x512'], '아이콘 any 192·512');
  eq(sizes('maskable'), ['192x192', '512x512'], '아이콘 maskable 192·512');
  const html = fs.readFileSync(path.join(HUB, 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(HUB, 'sw.js'), 'utf8');
  ok(!/<link rel="manifest"/.test(html) && /js\/install\.js\?v=/.test(html), 'index.html 에서는 설치하지 않음(설치는 새 앱 주소 /lab-hub/) · install.js 있음');
  ok(/install\.js\?v=/.test(sw) && /offline\.html/.test(sw) && /noindex/.test(fs.readFileSync(path.join(HUB, 'offline.html'), 'utf8')), 'sw 가 install.js·offline.html 보관 · offline noindex');
  ok(!/script\.google\.com|neis\.go\.kr/.test(sw.replace(/\/\*[\s\S]*?\*\//, '')) && /url\.origin !== self\.location\.origin/.test(sw), 'sw 는 같은 주소 파일만(Apps Script·나이스는 항상 네트워크)');
  // 설치 모듈: 가짜 window 로 종류 판별
  const mk = (ua, extra, framed) => { const w = { navigator: Object.assign({ userAgent: ua, platform: 'x', maxTouchPoints: 0 }, extra || {}), matchMedia: () => ({ matches: false }), addEventListener(t, f) { (w._l = w._l || {})[t] = f; }, location: { origin: 'https://ex.test', href: '/meal-tray/hub/' } };
    if (framed) { w.posted = []; w.parent = { location: { origin: 'https://ex.test' }, postMessage(m, o) { w.posted.push([m, o]); } }; w.top = w.parent; }
    new Function('window', 'document', fs.readFileSync(path.join(HUB, 'js/install.js'), 'utf8'))(w, { addEventListener() {}, removeEventListener() {} }); return w; };
  const ios = mk('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605 Version/17.0 Mobile/15E148 Safari/604.1');
  eq(ios.JMInstall.kind(), 'ios', '아이폰 사파리 → 공유 안내');
  eq(mk('Mozilla/5.0 (iPhone) CriOS/120 Mobile Safari').JMInstall.kind(), 'ios-other', '아이폰 크롬 → 사파리 안내');
  eq(mk('Mozilla/5.0 (Linux; Android 14; SM-F966N) Chrome/120 Mobile Safari/537.36 KAKAOTALK 10.0').JMInstall.kind(), 'inapp', '카카오톡 안 브라우저 안내');
  const and = mk('Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36');
  eq(and.JMInstall.kind(), 'manual', '이벤트 전 = 메뉴 안내');
  and._l.beforeinstallprompt({ preventDefault() {}, prompt() {}, userChoice: Promise.resolve({}) });
  eq(and.JMInstall.kind(), 'prompt', 'beforeinstallprompt 뒤 = 한 번 눌러 설치');
  ok(/data-act="install"/.test(and.JMInstall.btnHtml()), '단추 나옴');
  ok(/"display_override"/.test(JSON.stringify(man)) && man.display === 'standalone' && man.id && man.scope === './', 'manifest: id·scope·display standalone·display_override');
  ok(html.indexOf('js/install.js') < html.indexOf('js/core.js'), 'install.js 는 맨 위에서 먼저 불러와 설치 이벤트를 놓치지 않음');
  // 옛 주소(창 밖)에서 누르면 설치하지 않고 새 앱 주소로 가요
  const top = mk('Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36');
  top.JMInstall.click(); eq(top.location.href, '/lab-hub/', '옛 주소에서 단추 = 새 앱 주소 /lab-hub/ 로 이동');
  ok(/lab-hub/.test(top.JMInstall.noteHtml()), '옛 주소 안내 글에 새 주소');
  // 새 앱 틀(/lab-hub/) 안 창에서는 설치 창을 부모(앱 틀)에 부탁해요
  const fr = mk('Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36', null, true);
  ok(fr.JMInstall.framed(), '앱 틀 안 창 인식');
  eq(fr.JMInstall.kind(), 'manual', '앱 틀이 알려 주기 전 = 메뉴 안내');
  const say = (d) => fr._l.message({ origin: 'https://ex.test', source: fr.parent, data: Object.assign({ type: 'jm-hub-shell' }, d) });
  say({ canPrompt: true }); eq(fr.JMInstall.kind(), 'prompt', '앱 틀에 설치 이벤트 있음 = 한 번 눌러 설치');
  fr._l.message({ origin: 'https://evil.test', source: fr.parent, data: { type: 'jm-hub-shell', standalone: true } });
  ok(!fr.JMInstall.standalone(), '다른 사이트 메시지는 무시');
  fr.JMInstall.click();
  eq(fr.posted.map(x => [x[0].type, x[1]]), [['jm-hub-install', 'https://ex.test']], '단추 한 번 = 앱 틀에 설치 부탁 한 번(같은 사이트에만)');
  eq(fr.JMInstall.status(), 'asking', '설치 창 기다리는 중');
  say({ canPrompt: false, status: 'dismissed' }); eq(fr.JMInstall.status(), 'dismissed', '취소 결과 기록'); ok(/취소/.test(fr.JMInstall.noteHtml()), '취소 안내 글');
  say({ standalone: true }); eq(fr.JMInstall.btnHtml(), '', '앱으로 연 틀 안에서는 단추 숨김');
  // 옛 주소에 설치된 앱으로 열면 옮김 알림
  const old = mk('Mozilla/5.0 (Linux; Android 14) Chrome/120', { standalone: true });
  ok(/lab-hub/.test(old.JMInstall.movedHtml()), '옛 주소 설치 앱 = 지우고 새로 설치 알림'); eq(fr.JMInstall.movedHtml(), '', '새 앱 틀 안에서는 알림 없음');
  const st = mk('Mozilla/5.0 (Linux; Android 14) Chrome/120', { standalone: true });
  eq(st.JMInstall.btnHtml(), '', '설치해서 연 화면(standalone)에서는 단추 숨김');
}

section('카톡 공유 주소(링크 미리보기에 학교 이름이 나오는 주소)');
{
  const R = 'https://viceom81.github.io/meal-tray/';
  eq(C.shareUrl({ id: 'baebong', share: 'baebong/' }, R), R + 'baebong/', '배봉초 = 입구 페이지 baebong/');
  eq(C.shareUrl({ id: 'jeongmun' }, R), R + 'weather/', '정문(기본) = 정문 상황판 그대로');
  eq(C.shareUrl({ id: 'newsch' }, R), null, '입구 페이지가 없는 학교 = 단추 없음');
  eq([C.shareUrl({ id: 'x', share: '../evil/' }, R), C.shareUrl({ id: 'x', share: 'https://evil/' }, R), C.shareUrl({ id: 'x', share: 'a/b/' }, R)], [null, null, null], '이상한 share 값은 거부');
  eq(C.shareUrl({ id: 'baebong', share: 'baebong/' }, 'http://localhost:8000/'), null, 'https 사이트가 아니면(시험 서버) 단추 없음');
  const ix = JSON.parse(fs.readFileSync(path.join(ROOT, 'weather/schools/index.json'), 'utf8'));
  const bb = ix.schools.find((s) => s.id === 'baebong');
  ok(bb && bb.share === 'baebong/' && fs.existsSync(path.join(ROOT, 'baebong/index.html')), 'index.json 배봉초 share = 실제 입구 페이지');
  ok(/og:title" content="배봉초/.test(fs.readFileSync(path.join(ROOT, 'baebong/index.html'), 'utf8')), '입구 페이지에 배봉초 미리보기 태그');
  ok(!ix.schools.find((s) => s.id === 'jeongmun').share, '정문 줄에는 share 없음(정문 그대로)');
}

console.log(fail ? `실패 ${fail} / ${n}` : `모두 통과 ${n}개`);
assert.equal(fail, 0);
