// 「이 교실 설정 옮기기」 시험: node weather/test/transfer/transfer.test.mjs
//  민감한 열쇠(로그인 열쇠·번호 해시·선생님 기기 표시·기기 난수·카운터·캐시)가 내보내기에 안 들어가고, 가져오기·처음 상태로에서도 건드리지 않는지
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const Core = createRequire(import.meta.url)('../../js/settings-transfer.js');
let pass = 0; const t = (name, fn) => { try { fn(); pass++; console.log('ok  ' + name); } catch (e) { console.error('FAIL ' + name + '\n', e); process.exitCode = 1; } };
const store = init => { const m = new Map(Object.entries(init || {})); return { get length() { return m.size; }, key: i => [...m.keys()][i] ?? null, getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); }, m }; };

const SETTINGS = {
  'jm-weather.tt.class': JSON.stringify({ course: '초등', grade: 6, classNo: 2 }), 'jm-weather.notices.course': '초등', 'jm-weather.user.v1': '{"kind":"homeroom"}',
  'jm-weather.soundPrefs': '{"master":true,"voice":false}', 'jm-weather.voicePrefs': '{}', 'jm-weather.dayopen': '{"sets":[1]}', 'jm-weather.dayopen.sites': '[]',
  'jm-weather.flag.students': '{"1":"토끼"}', 'jm-weather.flag.setup': '{}', 'jm-weather.calboard.cls.v1': '[]', 'jm-weather.myevents.v1': '[]', 'jm-weather.calhide.v1': '{}',
  'jm-weather.daily.v1': '{}', 'jm-weather.pollplan': '{}', 'jm-weather.wake': '1', 'jm-weather.suggest.show': '1', 'jm-weather.tt.ovr.초6-2': '{}', 'jm-weather.tt.places.초6-2': '{}', 'jm-weather.tt.iconSet': 'cards',
  'jm-weather.recess': '{"on":true}', 'jm-weather.song': '{}', 'jm-weather.lunch': '{}', 'jm-weather.notices.max': '6',
  'jm.level.temp': '{"level":2}', 'jm.level.hangul': '{}', 'jm.hangul.hooks': '{}', 'jm.thermodiff.log': '[]', 'jm.wind.quiz': '{}', 'jm.fx': 'lite', 'jm-worksheet.opts': '{}', 'jm-gallery.name': '6-2'
};
const SECRET = {
  'jm-weather.notices.atk': 'TOKEN-AAA', 'jm-weather.notices.atkAt': '1', 'jm-weather.notices.atkExp': '2', 'jm-weather.notices.tpin': '1234', 'jm-weather.tpin': '1234', 'jm-weather.notices.api': 'https://example.invalid/exec',
  'jm-weather.notices.mode': 'teacher', 'jm-weather.admin.localPin': '{"s":"x","h":"HASH"}', 'jm-weather.adm.until': '9', 'jm-weather.adminmode': '1', 'jm-weather.msg.tok': 'MSGTOK',
  'jm-weather.kmaKey': 'K', 'jm-weather.airKey': 'A', 'jm-weather.tt.neisKey': 'N', 'jm-weather.future.token': 'T', 'jm-weather.some.apiKey': 'Z', 'jm-weather.x.atk2': 'Y', 'jm-gallery.tok': 'G'
};
const DEVICE = { 'jm-weather.ctl.dev': 'abc123def456', 'jm-weather.visit.dev': 'v1', 'jm-weather.visit.day': '2026-12-22', 'jm-weather.msg.dev': 'm1', 'jm-weather.usage.v1': '{"dev":"u1","days":{}}', 'jm-weather.cstat.v1': '{}', 'jm.fail.dev': 'f1', 'jm-feedback.dev': 'd1' };
const THROTTLE = { 'jm-weather.ctl.done': '{}', 'jm-weather.ctl.last': '{}', 'jm-weather.devnote.dropped': '1', 'jm-weather.devnote.later': '1', 'jm-weather.msg.lastAt': '1', 'jm.err.thr': '{}', 'jm.fail.thr': '{}' };
const CACHE = { 'jm-weather.cache': '{}', 'jm-weather.notices.cache': '{}', 'jm-weather.news.v1': '{}', 'jm-weather.tt.week.초6-2': '{}', 'jm-weather.tt.classlist': '[]', 'jm-weather.wxcheck.v1': '{}', 'jm-weather.vidLen:abc': '10', 'jm-weather.mockmsg.db': '{}',
  'jm-weather-api.v1.open-meteo.37.4616,126.9164': '{}', 'jm-env.v1': '{}', 'jm-gallery.cache': '{}', 'jm-tray.cache': '{}' };
const TRANSIENT = { 'jm-weather.recess.done': 'x', 'jm-weather.song.done': 'x', 'jm-weather.lunch.done': 'x', 'jm-weather.breaktodo.state': '{}', 'jm-weather.studyready.state': '{}', 'jm-weather.dayopen.chip': '{}', 'jm-weather.flag.off': '{}', 'jm-weather.flag.day': '{}', 'jm-weather.flag.away': '{}' };
const OTHER = { 'jm-tray.level': '2', 'jm-tray.stats': '{}', 'jm.level.tray': '{}', 'jm-hangul-app.prefs': '{}', 'jm-weather.cal.print': '{}', 'jm-weather.tt.activity': '{}', 'jm-weather.tt.sched.초6-2': '{}', 'jm-hub-auth': 'H', 'jm.sp.jeongmun.state': '{}',
  'jm.sch.baebong:jm-weather.tt.class': '{"course":"초등","grade":3,"classNo":1}', 'jm.sch.baebong:jm-weather.notices.atk': 'BB', 'jm.school': 'x', 'jm_bg': 'rgb(1,2,3)', 'jm-admin-app.clssort': 'a', 'unrelated': '1' };
const ALL = Object.assign({}, SETTINGS, SECRET, DEVICE, THROTTLE, CACHE, TRANSIENT, OTHER);

t('설정으로 보는 열쇠는 모두 「setting」', () => { for (const k of Object.keys(SETTINGS)) assert.equal(Core.classify(k), 'setting', k); });
t('민감 열쇠(로그인 열쇠·번호·선생님 기기 표시·인증키)는 「secret」', () => { for (const k of Object.keys(SECRET)) assert.equal(Core.classify(k), k === 'jm-gallery.tok' ? 'other' : 'secret', k); });
t('기기 난수·통계·카운터·캐시·오늘 상태·다른 앱 칸은 「setting」이 아님', () => {
  for (const k of Object.keys(Object.assign({}, DEVICE, THROTTLE, CACHE, TRANSIENT, OTHER))) assert.notEqual(Core.classify(k), 'setting', k);
  for (const k of Object.keys(OTHER)) assert.equal(Core.classify(k), 'other', k);
});
t('내보내기 파일: 설정만 들어가고 민감 값은 글자 하나도 안 들어감', () => {
  const text = Core.build(store(ALL), { school: 'jeongmun', schoolName: '서울정문학교', appV: 'T', at: '2026-12-22T00:00:00.000Z' }), j = JSON.parse(text);
  assert.deepEqual(Object.keys(j.items).sort(), Object.keys(SETTINGS).sort());
  assert.equal(j.app, 'jm-board-settings'); assert.equal(j.school, 'jeongmun'); assert.equal(j.cls, '초6-2'); assert.equal(j.count, Object.keys(SETTINGS).length);
  for (const v of ['TOKEN-AAA', 'HASH', 'MSGTOK', 'abc123def456', '"dev"', 'example.invalid', 'adminmode', 'atk', 'tpin', 'localPin', 'neisKey', 'baebong', 'BB']) assert.ok(!text.includes(v), '새면 안 되는 값: ' + v);
  assert.match(j.note, /다른 사람에게 보내지 마세요/);
});
t('처음 상태로: 설정·캐시·오늘 상태만 지우고 열쇠·기기 난수·카운터·다른 앱·다른 학교 칸은 그대로', () => {
  const st = store(ALL); const n = Core.reset(st);
  for (const k of Object.keys(SETTINGS)) assert.equal(st.getItem(k), null, k);
  for (const k of Object.keys(TRANSIENT)) assert.equal(st.getItem(k), null, k);
  for (const k of Object.keys(Object.assign({}, SECRET, DEVICE, THROTTLE, OTHER))) assert.equal(st.getItem(k), ALL[k], k);
  for (const k of ['jm-weather-api.v1.open-meteo.37.4616,126.9164', 'jm-env.v1', 'jm-gallery.cache', 'jm-tray.cache']) assert.equal(st.getItem(k), ALL[k], k);   // 앞말이 다른 보관값은 손대지 않아요
  assert.equal(n, Object.keys(SETTINGS).length + Object.keys(TRANSIENT).length + 8);
});
t('내보내기 → 처음 상태로 → 가져오기: 설정이 그대로 돌아옴', () => {
  const st = store(ALL), text = Core.build(st, { school: 'jeongmun' });
  Core.reset(st); assert.equal(Core.collect(st).count, 0);
  const p = Core.parse(text, 'jeongmun'); assert.equal(p.ok, true); assert.equal(p.cls, '초6-2'); assert.equal(p.count, Object.keys(SETTINGS).length);
  const r = Core.apply(st, p.items); assert.equal(r.ok, true);
  for (const k of Object.keys(SETTINGS)) assert.equal(st.getItem(k), SETTINGS[k], k);
  assert.equal(st.getItem('jm-weather.notices.atk'), 'TOKEN-AAA'); assert.equal(st.getItem('jm-tray.level'), '2');
});
t('다른 학교 파일은 거절', () => {
  const text = Core.build(store(SETTINGS), { school: 'baebong', schoolName: '서울배봉초등학교' });
  const p = Core.parse(text, 'jeongmun'); assert.equal(p.ok, false); assert.equal(p.why, 'school'); assert.match(p.message, /다른 학교/);
  assert.equal(Core.parse(text, 'baebong').ok, true);
  const noSchool = JSON.parse(text); delete noSchool.school; assert.equal(Core.parse(JSON.stringify(noSchool), 'jeongmun').why, 'school');
});
t('손댄 파일: 민감 열쇠·다른 앱 열쇠·글이 아닌 값은 가져오지 않음', () => {
  const j = JSON.parse(Core.build(store(SETTINGS), { school: 'jeongmun' }));
  Object.assign(j.items, { 'jm-weather.notices.atk': 'EVIL', 'jm-weather.adminmode': '1', 'jm-weather.notices.api': 'https://evil.invalid', 'jm-weather.notices.mode': 'teacher', 'jm-tray.level': '9', 'jm.sch.baebong:jm-weather.tt.class': '{}', '__proto__x': '1', 'jm-weather.soundPrefs': { a: 1 } });
  const st = store({ 'jm-weather.adminmode': '', 'jm-tray.level': '2' }), p = Core.parse(JSON.stringify(j), 'jeongmun');
  assert.equal(p.ok, true); assert.equal(p.dropped, 8);
  Core.apply(st, p.items);
  assert.equal(st.getItem('jm-weather.notices.atk'), null); assert.equal(st.getItem('jm-weather.notices.api'), null); assert.equal(st.getItem('jm-weather.notices.mode'), null);
  assert.equal(st.getItem('jm-weather.adminmode'), ''); assert.equal(st.getItem('jm-tray.level'), '2'); assert.equal(st.getItem('jm.sch.baebong:jm-weather.tt.class'), null);
  // apply 에 직접 민감 열쇠를 넘겨도 쓰지 않아요
  Core.apply(st, { 'jm-weather.notices.atk': 'EVIL', 'jm-weather.wake': '1' }); assert.equal(st.getItem('jm-weather.notices.atk'), null); assert.equal(st.getItem('jm-weather.wake'), '1');
});
t('엉뚱한 파일·빈 파일·옛 판·너무 큰 파일은 거절', () => {
  assert.equal(Core.parse('', 'jeongmun').why, 'empty'); assert.equal(Core.parse('hello', 'jeongmun').why, 'json');
  assert.equal(Core.parse('{"app":"jm-calboard","items":{}}', 'jeongmun').why, 'kind'); assert.equal(Core.parse('{"app":"jm-board-settings","v":2,"school":"jeongmun","items":{}}', 'jeongmun').why, 'ver');
  assert.equal(Core.parse('{"app":"jm-board-settings","v":1,"school":"jeongmun","items":{}}', 'jeongmun').why, 'none');
  assert.equal(Core.parse('x'.repeat(3 * 1024 * 1024 + 1), 'jeongmun').why, 'big');
});
t('가져오기는 덮어쓰기: 파일에 없는 지금 설정은 지워지고, 옛 반의 캐시도 지워짐', () => {
  const st = store({ 'jm-weather.wake': '1', 'jm-weather.tt.week.초1-1': '{}', 'jm-weather.usage.v1': 'U' });
  Core.apply(st, { 'jm-weather.soundPrefs': '{}' });
  assert.equal(st.getItem('jm-weather.wake'), null); assert.equal(st.getItem('jm-weather.tt.week.초1-1'), null); assert.equal(st.getItem('jm-weather.soundPrefs'), '{}'); assert.equal(st.getItem('jm-weather.usage.v1'), 'U');
});
t('쓰다가 실패하면(저장 공간 부족) 원래 설정으로 되돌림', () => {
  const st = store({ 'jm-weather.wake': '1', 'jm-weather.soundPrefs': 'OLD' }); const set = st.setItem; let n = 0;
  st.setItem = (k, v) => { if (++n === 2) throw new Error('quota'); set(k, v); };
  const r = Core.apply(st, { 'jm-weather.soundPrefs': 'NEW', 'jm-weather.voicePrefs': 'X' }); st.setItem = set;
  assert.equal(r.ok, false); assert.equal(st.getItem('jm-weather.soundPrefs'), 'OLD'); assert.equal(st.getItem('jm-weather.wake'), '1');
});
t('너무 큰 값(캐시처럼 보이는 것)은 담지 않고 알려 줌 · 파일 이름', () => {
  const c = Core.collect(store({ 'jm-weather.big': 'x'.repeat(300 * 1024 + 1), 'jm-weather.wake': '1' }));
  assert.deepEqual(c.skippedBig, ['jm-weather.big']); assert.equal(c.count, 1);
  assert.equal(Core.fileName('정문', new Date(2026, 11, 22)), '정문상황판-설정-20261222.json');
});
console.log(pass + ' passed');
