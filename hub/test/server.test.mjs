// 허브 서버(Code.gs 「통합 관리 허브」 절 + 학교 구분) 시험: node hub/test/server.test.mjs
// 가짜 구글 서비스(fake-gas.cjs → tools/gallery-server-test.js makeEnv)로 진짜 doPost·doGet 을 불러요.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { makeHubEnv } = require('./fake-gas.cjs');

let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('  X 실패: ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (기대 ' + JSON.stringify(b) + ' / 실제 ' + JSON.stringify(a) + ')');
const section = (t) => console.log('■ ' + t);
const DEV1 = 'boarddevice00000001', DEV2 = 'boarddevice00000002';
const BELL = { tables: { main: [
  { from: '09:00', to: '09:40', label: '1교시' }, { from: '09:50', to: '10:30', label: '2교시' },
  { from: '12:10', to: '13:00', label: '점심시간', kind: 'lunch' }, { from: '14:30', to: '14:40', label: '하교', kind: 'leave', say: '집에 가요' }] } };

section('권한: 열쇠 없이는 아무것도 못 해요');
{
  const E = makeHubEnv();
  for (const action of ['hubList', 'hubGet', 'hubSet', 'hubSend']) {
    const r = E.post({ action, school: 'baebong', set: { memo: 'x' }, schools: ['baebong'], notice: { text: 'x' } });
    eq([r.ok, r.error], [false, 'auth'], action + ' 열쇠 없음 → auth');
    ok(!r.schools && !r.set, action + ' 거절 답에 자료가 없어요');
    const r2 = E.post({ action, atk: 'A'.repeat(48), school: 'baebong' });
    eq([r2.ok, r2.error], [false, 'auth'], action + ' 가짜 열쇠 → auth');
    const r3 = E.post({ action, pin: E.props.ADMIN_PIN, school: 'baebong' });
    eq([r3.ok, r3.error], [false, 'auth'], action + ' PIN 만으로는 안 돼요(로그인 열쇠 필수)');
  }
  const bad = E.post({ action: 'msgLogin', pin: '000000', dev: 'abcdabcdabcdabcd1' });
  eq([bad.ok, bad.error], [false, 'pin'], '틀린 PIN 로그인 거절');
  const atk = E.login();
  ok(/^[A-Za-z0-9]{40,64}$/.test(atk), '맞는 PIN → 열쇠');
  const L = E.post({ action: 'hubList', atk });
  ok(L.ok && L.v === 1 && L.schools[0].id === 'jeongmun', 'hubList: 정문이 맨 앞');
  ok(!JSON.stringify(L).includes(E.props.ADMIN_PIN), '답에 PIN 이 없어요');
  E.post({ action: 'msgLogout', atk });
  eq(E.post({ action: 'hubList', atk }).error, 'auth', '로그아웃한 열쇠는 거절');
  eq(E.post({ action: 'hubGet', atk: E.login(), school: 'Bad School' }).error, 'school', '학교 표시 모양 틀림');
}

section('기존 정문 동작 그대로: 학교를 안 보내는 보드·폰 관리자 앱');
{
  const E = makeHubEnv(); const atk = E.login();
  const g0 = E.post({ action: 'ctlGet' });
  eq(Object.keys(g0).sort(), ['at', 'c', 'ok', 'rev'], '학교 없는 ctlGet 답 모양은 예전과 같아요(s·srev 없음)');
  ok(!E.sheets['학교설정'], 'ctlGet 은 학교설정 시트를 만들지 않아요');
  const s1 = E.post({ action: 'ctlSet', atk, set: { sound: { master: false } } });
  ok(s1.ok && s1.rev === 1, '폰 관리자 앱 ctlSet(학교 없음) → 정문 rev 1');
  eq(E.post({ action: 'ctlGet', rev: 1 }), { ok: true, same: true }, '같은 rev → same');
  eq(E.get({ action: 'ctlGet', rev: '1' }), { ok: true, same: true }, 'GET 으로도 same');
  ok(E.props.CTL_STATE && !Object.keys(E.props).some(k => /^CTL_STATE__/.test(k)), '정문 값은 예전 속성 CTL_STATE 에');
  const log = E.sheets['상황판제어'].d;
  eq(log[0], ['rev', '시각', '수정자', '키', '값'], '정문만 쓰면 상황판제어 머리글은 예전 5칸 그대로');
  // 배봉 ctlSet 은 정문을 건드리지 않아요
  const s2 = E.post({ action: 'ctlSet', atk, school: 'baebong', set: { breakWins: { song: false } } });
  ok(s2.ok && s2.rev === 1, '배봉 ctlSet → 배봉 rev 1(정문과 따로)');
  eq(E.post({ action: 'ctlGet' }).c.breakWins.song, null, '정문 보드에는 배봉 값이 안 가요');
  eq(E.post({ action: 'ctlGet' }).c.sound.master, false, '정문 값은 그대로');
  eq(E.sheets['상황판제어'].d[0][5], '학교', '배봉을 처음 바꾸면 6번째 머리글 「학교」를 덧붙여요');
  eq(E.sheets['상황판제어'].d.at(-1)[5], 'baebong', '배봉 줄에는 학교 칸');
  const gb = E.post({ action: 'ctlGet', school: 'baebong' });
  eq(gb.school, { id: 'baebong', rev: 0, at: 0, replace: true, features: null, bell: null, offDays: null, notice: null }, '학교를 보내는 보드: 학교 덩어리(applyRemote 모양, 비면 null)');
  ok(gb.ok && gb.c.breakWins.song === false, '…그 학교 원격 값도 같이');
  eq(E.post({ action: 'ctlGet', school: 'BAD!' }).error, 'school', '틀린 학교 표시는 거절');
}

section('학교 설정 hubSet · hubGet · 보드 ctlGet(school)');
{
  const E = makeHubEnv(); const atk = E.login();
  const r = E.post({ action: 'hubSet', atk, school: 'baebong', set: { features: { weather: true, msgbox: false, stats: false }, bell: BELL, offDays: [['2026-12-25', '2027-03-01', '겨울방학']], notice: { text: '내일은 방학식이에요', until: '2026-12-24' }, stable: { ver: '20261207-171', note: '배봉 시범판' }, memo: '특수학급 2반(추정)' } });
  ok(r.ok && r.school === 'baebong' && r.srev === 1, 'hubSet 저장 → srev 1');
  eq(r.set.features, { weather: true, msgbox: false, stats: false }, '기능 스위치 저장');
  eq(r.set.bell.tables.main[2], { from: '12:10', to: '13:00', label: '점심시간', kind: 'lunch' }, '시정표 줄(종류)');
  const sh = E.sheets['학교설정'];
  eq(sh.d[0], ['school', 'key', 'value', 'updatedAt'], '시트 「학교설정」 머리글');
  eq(sh.d.length, 1 + 6, '키마다 한 줄(6줄)');
  ok(sh.d.slice(1).every(x => x[0] === 'baebong'), '학교 칸 = baebong');
  const g = E.post({ action: 'hubGet', atk, school: 'baebong' });
  ok(g.ok && g.set.memo === '특수학급 2반(추정)' && g.set.stable.ver === '20261207-171' && g.upd.features > 0, 'hubGet: 관리자용 메모·안정판 포함');
  const j = E.post({ action: 'hubGet', atk, school: 'jeongmun' });
  ok(j.ok && Object.keys(j.set).length === 0, '정문 설정은 비어 있음(배봉과 섞이지 않음)');
  const b = E.post({ action: 'ctlGet', school: 'baebong' });
  const bs = b.school;
  ok(bs.id === 'baebong' && bs.rev === 1 && bs.replace === true && bs.features.msgbox === false && bs.bell.tables.main.length === 4 && bs.offDays[0][2] === '겨울방학' && bs.notice.text === '내일은 방학식이에요', '보드 ctlGet: 공개 4가지(features·bell·offDays·notice)');
  ok(!('stable' in bs) && !('memo' in bs), '보드에는 관리자 메모·안정판이 안 가요');
  eq(E.post({ action: 'ctlGet', school: 'baebong', rev: b.rev, srev: bs.rev }), { ok: true, same: true }, 'rev·srev 같으면 same');
  eq(E.post({ action: 'ctlGet', school: 'baebong', rev: b.rev }), { ok: true, same: true }, 'srev 를 안 보내면 rev 만 봐요');
  const reads = []; const orig = E.ctx.SpreadsheetApp.getActiveSpreadsheet; // 보드 읽기가 시트를 안 여는지
  E.ctx.SpreadsheetApp.getActiveSpreadsheet = () => { reads.push(1); return orig(); };
  E.post({ action: 'ctlGet', school: 'baebong' }); E.get({ action: 'ctlGet', school: 'baebong', srev: '0', rev: '0' });
  E.ctx.SpreadsheetApp.getActiveSpreadsheet = orig;
  eq(reads.length, 0, '보드 ctlGet(school)은 시트를 열지 않아요(캐시·속성만)');
  delete E.cache['hub:pub:baebong'];
  ok(E.post({ action: 'ctlGet', school: 'baebong' }).school.notice.until === '2026-12-24', '캐시가 비어도 속성에서 다시 읽어요');
  // 바꾸면 srev 가 올라가 보드가 새로 받아요
  E.post({ action: 'hubSet', atk, school: 'baebong', set: { features: { weather: true, msgbox: true } } });
  const b2 = E.post({ action: 'ctlGet', school: 'baebong', rev: b.rev, srev: bs.rev });
  ok(!b2.same && b2.school.rev === 2 && b2.school.features.msgbox === true && b2.c && b2.rev === b.rev, '설정만 바뀌어도 보드가 새 값(srev 2, 원격 rev 그대로)');
  eq(b2.school.features, { weather: true, msgbox: true }, '기능은 허브에 남은 것만(replace — 지운 stats 는 프로필 값으로)');
  // 관리자 키만 바꾸면 srev 그대로
  E.post({ action: 'hubSet', atk, school: 'baebong', set: { memo: '메모만' } });
  eq(E.post({ action: 'ctlGet', school: 'baebong', rev: b.rev, srev: 2 }), { ok: true, same: true }, '메모만 바꾸면 보드는 그대로(srev 2)');
  // null = 지우기
  const d = E.post({ action: 'hubSet', atk, school: 'baebong', set: { notice: null, memo: null } });
  ok(d.ok && !('notice' in d.set) && !('memo' in d.set) && d.srev === 3, 'null 은 그 키를 지워요(저장소 기본값으로)');
  ok(!E.sheets['학교설정'].d.some(x => x[1] === 'notice' || x[1] === 'memo'), '시트 줄도 지워져요');
  eq(E.post({ action: 'ctlGet', school: 'baebong' }).school.notice, null, '보드에서도 공지가 사라져요(null)');
  // 정문 보드(학교 없음)는 여전히 예전 모양
  eq(Object.keys(E.post({ action: 'ctlGet' })).sort(), ['at', 'c', 'ok', 'rev'], '학교 설정이 생겨도 정문 옛 보드 답은 그대로');
}

section('hubSet 검사: 하나라도 틀리면 통째로 거절');
{
  const E = makeHubEnv(); const atk = E.login();
  E.post({ action: 'hubSet', atk, school: 'baebong', set: { memo: '처음 값' } });
  const before = JSON.stringify(E.sheets['학교설정'].d);
  const cases = [
    [{ pin: '1' }, 'key'], [{ secret: 'x', memo: 'y' }, 'key'], [{}, 'empty'], [null, 'empty'],
    [{ features: { 'bad name': true } }, 'key'], [{ features: { weather: 'yes' } }, 'range'], [{ features: [] }, 'range'],
    [{ bell: { tables: { main: [{ from: '9:00', to: '09:40', label: '1교시' }] } } }, 'time'],
    [{ bell: { tables: { main: [{ from: '09:40', to: '09:00', label: '1교시' }] } } }, 'time'],
    [{ bell: { tables: { main: [{ from: '09:00', to: '09:40', label: '1' }, { from: '09:30', to: '10:00', label: '2' }] } } }, 'time'],
    [{ bell: { tables: { main: [{ from: '09:00', to: '09:40', label: '' }] } } }, 'empty'],
    [{ bell: { tables: { main: [{ from: '09:00', to: '09:40', label: 'a', kind: 'party' }] } } }, 'range'],
    [{ bell: { tables: {} } }, 'range'], [{ bell: { tables: { Main: [{ from: '09:00', to: '09:40', label: 'a' }] } } }, 'key'],
    [{ offDays: [['2026-13-01', '2026-13-02']] }, 'date'], [{ offDays: [['2026-12-25', '2026-12-01']] }, 'date'], [{ offDays: 'winter' }, 'range'],
    [{ notice: { text: '   ' } }, 'empty'], [{ notice: { text: '공지', until: '내일' } }, 'date'], [{ notice: { text: '이거 존나 중요' } }, 'bad'],
    [{ stable: { ver: 'v1' } }, 'range'], [{ memo: '정상', features: { weather: 1 } }, 'range'],
  ];
  for (const [set, code] of cases) {
    const r = E.post({ action: 'hubSet', atk, school: 'baebong', set });
    eq([r.ok, r.error], [false, code], '거절: ' + JSON.stringify(set).slice(0, 70));
  }
  eq(JSON.stringify(E.sheets['학교설정'].d), before, '거절된 요청은 시트를 바꾸지 않아요(일부만 쓰지도 않아요)');
  const big = { tables: { a: Array.from({ length: 17 }, (_, i) => ({ from: '0' + Math.floor(i / 6) + ':' + String((i % 6) * 10).padStart(2, '0'), to: '0' + Math.floor(i / 6) + ':' + String((i % 6) * 10 + 5).padStart(2, '0'), label: 'x' })) } };
  eq(E.post({ action: 'hubSet', atk, school: 'baebong', set: { bell: big } }).error, 'range', '시정표 17줄 거절');
  const r = E.post({ action: 'hubSet', atk, school: 'baebong', set: { notice: { text: '<script>alert(1)</script> "안녕"' } } });
  ok(r.ok && !/[<>"]/.test(r.set.notice.text), '꺾쇠·따옴표는 빼고 저장: ' + r.set.notice.text);
  let busy = 0;
  for (let i = 0; i < 40; i++) { const x = E.post({ action: 'hubSet', atk, school: 'baebong', set: { memo: 'm' + i } }); if (x.error === 'busy') { busy = i; break; } }
  ok(busy > 0 && busy <= 30, '1분에 30번 넘게 바꾸면 busy (' + busy + '번째)');
}

section('모아서 보내기 hubSend: 여러 학교에 한 번에');
{
  const E = makeHubEnv(); const atk = E.login();
  // 메시지함 사용자: 정문 옛 기기(학교 안 보냄), 배봉 기기
  const TJ = 'j'.repeat(32), TB = 'b'.repeat(32);
  ok(E.post({ action: 'msgHello', token: TJ, name: '초6-1', kind: 'class' }).ok, '정문 기기 등록(학교 없음)');
  ok(E.post({ action: 'msgHello', token: TB, name: '배봉 도움반', kind: 'class', school: 'baebong' }).ok, '배봉 기기 등록(school)');
  eq(E.sheets['메시지사용자'].d.map(x => x[6]), ['학교', '', 'baebong'], '사용자 탭 7번째 칸 = 학교(정문은 비움)');
  const r = E.post({ action: 'hubSend', atk, schools: ['jeongmun', 'baebong'], ctl: { reloadNonce: 777, sound: { volume: 40 } }, notice: { text: '오늘 3시 점검이 있어요', until: '' }, msg: '내일은 일찍 끝나요', by: '허브 시험' });
  ok(r.ok && r.sent.length === 2, 'hubSend ok, 두 학교');
  eq(r.sent.map(x => [x.school, x.rev, x.srev]), [['jeongmun', 1, 1], ['baebong', 1, 1]], '학교마다 원격 rev·설정 srev 가 따로 올라가요');
  eq(E.post({ action: 'ctlGet' }).c.reloadNonce, 777, '정문 옛 보드도 새로고침 신호를 받아요');
  eq(E.post({ action: 'ctlGet' }).c.sound.volume, 40, '정문 소리 크기');
  const gb = E.post({ action: 'ctlGet', school: 'baebong' });
  ok(gb.c.reloadNonce === 777 && gb.school.notice.text === '오늘 3시 점검이 있어요', '배봉 보드: 새로고침 + 공지');
  const mj = E.post({ action: 'msgMine', token: TJ }), mb = E.post({ action: 'msgMine', token: TB });
  ok(mj.msgs.length === 1 && mb.msgs.length === 1, '메시지함 공지: 학교마다 1통씩');
  const rows = E.sheets['메시지'].d;
  eq(rows[0][12], '학교', '메시지 탭 13번째 머리글 = 학교');
  eq(rows.slice(1).map(x => [x[1], x[11], x[12]]), [['*', 'Y', ''], ['*', 'Y', 'baebong']], '공지 줄: 정문은 학교 칸 비움, 배봉은 baebong');
  // 한 학교 공지는 다른 학교 기기에 안 보여요
  E.post({ action: 'hubSend', atk, schools: ['baebong'], msg: '배봉만 보는 공지' });
  eq(E.post({ action: 'msgMine', token: TJ }).msgs.length, 1, '정문 기기는 배봉 공지를 못 봐요');
  eq(E.post({ action: 'msgMine', token: TB }).msgs.length, 2, '배봉 기기는 배봉 공지 2통');
  // 폰 관리자 앱 전체 공지(학교 없음) = 정문만
  E.post({ action: 'msgAdminSend', atk, to: '*', text: '정문 전체 공지(관리자 앱)' });
  eq([E.post({ action: 'msgMine', token: TJ }).msgs.length, E.post({ action: 'msgMine', token: TB }).msgs.length], [2, 2], '관리자 앱 전체 공지(학교 없음)는 정문만');
  // 검사 실패는 아무 학교에도 안 써요
  const snap = JSON.stringify([E.props.CTL_STATE, E.props.CTL_STATE__baebong, E.sheets['메시지'].d.length]);
  const cases = [
    [{ schools: [], msg: 'x' }, 'school'], [{ schools: ['baebong'] }, 'empty'], [{ schools: ['baebong', 'NO WAY'], msg: 'x' }, 'school'],
    [{ schools: ['jeongmun', 'baebong'], ctl: { reloadNonce: 1 }, notice: { text: '' } }, 'empty'],
    [{ schools: ['jeongmun', 'baebong'], ctl: { secret: 1 }, msg: '정상 글' }, 'key'], [{ schools: ['baebong'], msg: '씨발' }, 'bad'],
  ];
  for (const [body, code] of cases) { const x = E.post({ action: 'hubSend', atk, ...body }); eq([x.ok, x.error], [false, code], 'hubSend 거절: ' + JSON.stringify(body).slice(0, 60)); }
  eq(JSON.stringify([E.props.CTL_STATE, E.props.CTL_STATE__baebong, E.sheets['메시지'].d.length]), snap, '거절된 모아서 보내기는 아무것도 안 바꿔요');
  // 공지 지우기(null)
  const c = E.post({ action: 'hubSend', atk, schools: ['baebong'], notice: null });
  ok(c.ok && E.post({ action: 'ctlGet', school: 'baebong' }).school.notice === null, 'notice:null 로 공지 내리기');
}

section('메시지함·앱 의견 학교 구분 + hubList 요약');
{
  const E = makeHubEnv(); const atk = E.login();
  const TJ = 'k'.repeat(32), TB = 'm'.repeat(32);
  E.post({ action: 'msgHello', token: TJ, name: '중1-2', kind: 'class' });
  E.post({ action: 'msgHello', token: TB, name: '배봉 선생님', kind: 'staff', school: 'baebong' });
  ok(E.post({ action: 'msgSend', token: TJ, text: '정문에서 보낸 글' }).ok, '정문 글');
  const hb = E.post({ action: 'msgMine', token: TB, school: 'baebong' });
  ok(hb.ok && hb.school === 'baebong' && hb.registered === true, '학교를 보낸 요청에는 같은 school 을 돌려줘요(4-2)');
  ok(!('school' in E.post({ action: 'msgMine', token: TJ })), '정문(학교 안 보냄) 답은 예전 그대로');
  const cross = E.post({ action: 'msgMine', token: TJ, school: 'baebong' });
  ok(cross.ok && cross.registered === false && cross.msgs.length === 0, '정문으로 등록된 기기가 school=baebong 으로 물으면 없는 사용자(섞이지 않게)');
  eq(E.post({ action: 'msgSend', token: TJ, text: '섞이면 안 되는 글', school: 'baebong' }).error, 'nouser', '다른 학교 이름표로는 보낼 수 없어요');
  ok(E.post({ action: 'msgSend', token: TB, text: '배봉에서 보낸 글' }).ok, '배봉 글');
  eq(E.sheets['메시지'].d.slice(1).map(x => x[12]), ['', 'baebong'], '받은 글의 학교 칸(보낸 기기 학교)');
  const all = E.post({ action: 'msgAdminList', atk });
  ok(all.msgs.length === 2 && all.unread === 2 && all.msgs[1].school === 'baebong' && all.users[all.msgs[1].uid].school === 'baebong', '폰 관리자 앱 목록(학교 없음)은 모두 + 학교 표시');
  const ob = E.post({ action: 'msgAdminList', atk, school: 'baebong' });
  ok(ob.msgs.length === 1 && ob.unread === 1 && ob.msgs[0].text === '배봉에서 보낸 글', '허브: 배봉 받은편지함만');
  // 답장은 그 사용자의 학교로
  E.post({ action: 'msgAdminSend', atk, to: ob.msgs[0].uid, text: '확인했어요', re: ob.msgs[0].id });
  eq(E.sheets['메시지'].d.at(-1)[12], 'baebong', '답장 줄 학교 = 받는 사람 학교');
  // 앱 의견
  const fb = { action: 'msgFeedback', app: '상황판', kind: 'bug', message: '배봉 칠판에서 소리가 작아요', page: 'https://viceom81.github.io/meal-tray/weather/', dev: 'feedbackdev000001', school: 'baebong' };
  ok(E.post(fb).ok, '앱 의견(배봉)');
  ok(E.post({ ...fb, dev: 'feedbackdev000002', school: 'Evil<>', message: '학교 표시가 이상한 의견' }).ok, '이상한 학교 표시도 의견은 받아요');
  eq(E.sheets['앱의견'].d.slice(1).map(x => x[13]), ['baebong', ''], '앱의견 14번째 칸(이상하면 정문=빈칸)');
  eq(E.sheets['앱의견'].d[0][13], '학교', '앱의견 머리글');
  const fbb = E.post({ action: 'msgAdminList', atk, school: 'baebong' });
  ok(fbb.fb.length === 1 && fbb.fbUnread === 1 && fbb.fb[0].school === 'baebong', '허브: 배봉 앱 의견만');
  // 보드 확인(기기 2대) → 최근 확인
  E.post({ action: 'ctlGet', school: 'baebong', dev: DEV1 });
  E.get({ action: 'ctlGet', school: 'baebong', dev: DEV2 });
  E.post({ action: 'ctlGet', school: 'baebong', dev: DEV1 });
  E.post({ action: 'ctlGet' }); // 정문 옛 보드(기기 표시 없음): 시각만
  const L = E.post({ action: 'hubList', atk, schools: ['baebong', 'baebong', 'NO!', 'newschool'] });
  eq(L.schools.map(s => s.id), ['jeongmun', 'baebong', 'newschool'], 'hubList 학교: 정문 + 보낸 목록(중복·틀린 것 빼고)');
  const sb = L.schools[1], sj = L.schools[0];
  ok(sb.seen.n24 === 2 && sb.seen.n1h === 2 && sb.seen.last > 0, '배봉 최근 확인: 기기 2대 · 마지막 시각');
  ok(sj.seen.last > 0 && sj.seen.n24 === 0, '정문 옛 보드: 마지막 시각만(기기 수 0)');
  ok(sb.msg.total === 1 && sb.msg.unread === 0 && sb.fb.unread === 1 && sj.msg.unread === 1 && sj.fb.unread === 1, '학교별 안 읽음(메시지·의견) — 배봉 글은 답장해서 읽음');
  const txt = JSON.stringify(L);
  ok(!txt.includes(DEV1) && !txt.includes(DEV2) && !txt.includes(TB) && !txt.includes('배봉에서 보낸 글'), 'hubList 에는 기기 표시·열쇠·글 내용이 없어요');
  const cacheTxt = JSON.stringify(E.cache['hub:seen:baebong']);
  ok(!cacheTxt.includes(DEV1), '최근 확인 캐시에도 기기 표시 원문이 없어요(해시 8자)');
}

section('예전 시트(머리글 12칸)에 학교 칸 덧붙이기');
{
  const E = makeHubEnv(); const atk = E.login();
  const sh = E.ctx.SpreadsheetApp.getActiveSpreadsheet().insertSheet('메시지');
  sh.d.push(['id', 'uid', '방향', '시각', '내용', '관리자읽음', '확인', '사용자읽음', '보관', '삭제', '답장대상', '공지']);
  sh.d.push(['M1', 'abc', 'in', new Date(), '예전 글', '', '', '', '', '', '', '']);
  const r = E.post({ action: 'msgAdminList', atk });
  ok(r.ok && r.msgs.length === 1 && r.msgs[0].school === 'jeongmun', '예전 줄(학교 칸 없음) = jeongmun');
  eq(sh.d[0][12], '학교', '머리글 13번째 칸이 채워져요');
  const ob = E.post({ action: 'msgAdminList', atk, school: 'baebong' });
  eq(ob.msgs.length, 0, '배봉 보기에는 예전 정문 글이 안 보여요');
}

section('배포: 새 권한(OAuth scope) 없이 — 허브 절은 이미 승인된 서비스만 써요');
{
  const fs = require('node:fs');
  const code = fs.readFileSync(new URL('../../weather/notices-backend/Code.gs', import.meta.url), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(new URL('../../weather/notices-backend/appsscript.json', import.meta.url), 'utf8'));
  const a = code.indexOf('통합 관리 허브(2026-12-07 추가)'), b = code.indexOf('hubRoute_(b)', a);
  const hubPart = code.slice(a, code.indexOf('\n}\n', b));
  ok(a > 0 && b > a, '허브 절을 찾았어요');
  const used = [...new Set((hubPart.match(/\b(UrlFetchApp|MailApp|GmailApp|DriveApp|DocumentApp|CalendarApp|ScriptApp|Session)\b/g) || []))];
  eq(used, [], '허브 절에 외부 요청·메일·드라이브·트리거 서비스 호출이 없어요');
  const scopes = manifest.oauthScopes || [];
  ok(scopes.includes('https://www.googleapis.com/auth/spreadsheets.currentonly'), 'appsscript.json: 시트(현재 문서) 권한 그대로');
  ok(!scopes.some((x) => /drive|gmail|calendar|admin/.test(x)), 'appsscript.json: 드라이브·지메일·캘린더 권한 없음');
  ok(!/hub[A-Za-z_]*\s*\([^)]*\)\s*\{[^}]*Logger\.log\([^)]*(atk|pin)/i.test(hubPart), '허브 절이 열쇠·PIN 을 로그에 적지 않아요');
}

console.log(fail ? `실패 ${fail} / ${n}` : `모두 통과 ${n}개`);
assert.equal(fail, 0);
