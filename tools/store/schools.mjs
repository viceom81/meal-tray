// 학교 집에 넣을 설정 카드. 연습용 학교 두 곳(실제 학교가 아니에요)과, 여러 특수학급이 같이 쓰는 집 하나예요.
// 카드는 학교 집에만 들어가고 창고에는 안 들어가요. ring: 어느 빵을 쓰나 — 'next'(시범) | 'now'(모두 쓰는 것)
import fs from 'node:fs';
import { sceneCard } from './scenes/scene.mjs';
import './setup-core.js';
const row = (from, to, label, kind) => (kind ? { from, to, label, kind } : { from, to, label });
const lunchLate = [row('08:50', '09:00', '등교', 'arrive'), row('09:00', '09:40', '1교시'), row('09:50', '10:30', '2교시'), row('10:40', '11:20', '3교시'), row('11:30', '12:10', '4교시'), row('12:10', '13:00', '점심시간', 'lunch'), row('13:00', '13:40', '5교시'), row('13:50', '14:30', '6교시')];
const lunchEarly = [...lunchLate.slice(0, 4), row('11:20', '12:10', '점심시간', 'lunch'), row('12:10', '12:50', '4교시'), ...lunchLate.slice(6)];
const same = (last) => ({ 1: last, 2: last, 3: last, 4: last, 5: last });
const grades = (n, k) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, Array.from({ length: k }, (_, j) => j + 1)]));

/** 두 가지 틀. 특수학교용은 정문 상황판, 특수학급용은 배봉초 상황판이 본이에요. 주소는 jigu-<틀>-<이름> 이에요. */
export const MODELS = { school: { label: '특수학교용', mark: '학교', level: 'sps' }, class: { label: '특수학급용', mark: '학급', level: 'els' } };

const base = (id, model, tpl, site, name, short, code, more) => ({
  id, v: 1, practice: true, model, modelLabel: MODELS[model].label, level: MODELS[model].level, site: 'jigu-' + model + '-' + site, name, short, boardName: short + ' 상황판', appShort: short + ' 상황판',
  atpt: 'Z99', code, // 없는 학교 번호예요. 나이스에 묻지 않고 guard.js 가 연습용 답을 줘요.
  address: '연습용 학교', place: '서울 중구', lat: 37.5665, lon: 126.978, kma: { nx: null, ny: null }, airStation: '중구',
  offDays: [], character: 'neutral',
  scene: sceneCard(tpl),
  features: {
    weather: true, dust: true, meal: true, tray: true, trayPhotoGen: false, calendar: true, timetable: true, dayopen: true, daily: true,
    gallery: true, galleryUpload: false, msgbox: true, remote: false, stats: false, visitors: false, jmNews: false, eventBroadcast: false,
    suggest: false, hangul: true, worksheets: true, mascot: false, busPhrase: false, devnote: false
  },
  services: {},
  msgboxSchool: id, msgboxQuiet: true, // 메시지함: 글을 보낸 기기만 하루 몇 번 확인해요(js/msgbox.js). 연습용 학교는 'mock' = 이 브라우저 안에서만 연습(서버에 안 보냄)
  servers: { msgApiUrl: 'mock', statsUrl: '', visitorsUrl: '', controlUrl: '', galleryBase: 'https://viceom81.github.io/jm-gallery/', galleryBackend: '' },
  trayPhotos: { base: 'photos_shared/', ext: '.webp', names: 'data/shared/photo-names.json', alias: 'data/shared/photo-alias.json' }, // 급식 그림: 새 학교 공용 그림 → 정문 그림 → 비슷한 이름(tools/build-shared-alias.mjs)
  storagePrefix: 'jm.sch.' + id + ':',
  manifest: 'house', // 설치 정보는 학교 집에 있어요
  check: [], ...more
});

export const HOUSES = [
  base('pilotschool', 'school', 's1', 'pilot', '지구별 시범 특수학교', '시범 특수학교', '9999901', {
    courses: ['초등', '중학', '고등', '전공과'], theme: { accent: '#1b5fc1', boardBg: '#dbe9ff' },
    classFallback: { 초등: grades(6, 2), 중학: grades(3, 2), 고등: grades(3, 2), 전공과: grades(2, 2) },
    bell: {
      courseTable: { 전체: 'low', 초등: 'low', 초저: 'low', 전공: 'low', 중학: 'high', 고등: 'high' },
      courseLabel: { 전체: '', 초등: '초등', 초저: '초저', 전공: '전공과', 중학: '중학', 고등: '고등' },
      tables: { low: lunchEarly, high: lunchLate }, dayLast: { low: same(6), high: same(6) },
      leave: { min: 10, label: '하교', say: '오늘 수업이 끝났어요. 집에 갈 준비를 해요' }
    }
  }),
  base('pilotclass', 'class', 'c1', 'pilot', '지구별 시범초등학교 특수학급', '시범 특수학급', '9999902', {
    courses: ['초등'], theme: { accent: '#c2410c', boardBg: '#ffe8d6' },
    classFallback: { 초등: grades(6, 3) },
    specialClass: { name: '우리 특수학급', rooms: ['우리 특수학급'], slots: { default: 6, max: 8 }, note: '연습용' },
    bell: {
      courseTable: { 전체: 'high', 초등: 'high', 초저: 'low' }, courseLabel: { 전체: '', 초등: '', 초저: '' },
      courseOptions: [{ v: '초등', t: '4~6학년' }, { v: '초저', t: '1~3학년' }],
      gradeGroup: { 1: 'low', 2: 'low', 3: 'low', 4: 'high', 5: 'high', 6: 'high' },
      tables: { low: lunchEarly, high: lunchLate }, dayLast: { low: same(5), high: same(6) },
      leave: { min: 10, label: '하교', say: '오늘 수업이 끝났어요. 집에 갈 준비를 해요' }, suggest: 'low'
    }
  })
];

/** 여러 학교가 같이 쓰는 집 두 곳: 특수학급들(anyclass) · 특수학교들(anyschool). 주소 뒤 #s=… 로 어느 학교인지 알아서, 학교를 더할 때 올릴 것이 없어요(docs/new-school.md).
 *  진짜 학교가 쓰니까 연습용 답을 쓰지 않고(practice: false), 모두 쓰는 판(now)만 써요. 원격 서버에는 연결하지 않아요. 메시지함은 지구별 LAB 통합 관리로 이어지고, 서버 주소는 build.mjs 가 config.js 에서, 학교 표시(msgboxSchool)는 setup-core.js 가 학교 번호로 넣어요. */
const PILOT = HOUSES.find((h) => h.id === 'pilotclass'), PILOT_SCHOOL = HOUSES.find((h) => h.id === 'pilotschool');
const OPEN_SERVERS = { ...PILOT.servers, msgApiUrl: '' };
HOUSES.push({ ...structuredClone(PILOT), id: 'anyclass', site: 'jigu-class-home', practice: false, open: true, msgboxSchool: '', servers: OPEN_SERVERS, name: '우리 학교 특수학급', short: '우리 학교', boardName: '특수학급 상황판', appShort: '특수학급 상황판',
  address: '', place: '', storagePrefix: 'jm.sch.anyclass:', specialClass: { ...PILOT.specialClass, note: '' } });
HOUSES.push({ ...structuredClone(PILOT_SCHOOL), id: 'anyschool', site: 'jigu-school-home', practice: false, open: true, msgboxSchool: '', servers: OPEN_SERVERS, name: '우리 학교', short: '우리 학교', boardName: '특수학교 상황판', appShort: '특수학교 상황판',
  address: '', place: '', storagePrefix: 'jm.sch.anyschool:' });

/** 갈래마다 따로 보내는 칸. 특수학급은 처음부터 쓰던 now, 특수학교는 now-school, 시범은 next(두 갈래가 같이 봐요). */
export const CHANNELS = { class: 'now', school: 'now-school' };

/* ── 학교마다 자기 집(docs/school-own-home.md) ──
 * 한 줄이 학교 하나예요: [주소에 쓸 영어 이름, 갈래, 통합 관리가 만든 주소의 # 뒤 글]. 공개해도 되는 것만(학교 이름·번호·건물·시군구) 적어요.
 * 줄을 더하고 「모두에게 보내기」를 하면 jigu-<갈래>-<이름>.pages.dev 가 생기고, 같이 쓰던 집에는 그 학교에만 「새 주소로 옮기기」가 나와요.
 * 진짜 학교는 주인이 좋다고 한 뒤에만 적어요. */
const OWN = [];
export const own = (key, model, link) => {
  const S = globalThis.JMSetup, q = new URLSearchParams(link), n = /^([A-Z]\d{2})(\d{7})$/.exec(q.get('s') || ''), name = q.get('f') || '';
  if (!/^[a-z][a-z0-9]{2,20}$/.test(key) || !MODELS[model] || !n || !name || (q.get('m') === 'school') !== (model === 'school')) throw new Error('학교 집 줄이 맞지 않아요: ' + key);
  const home = HOUSES.find((h) => h.open && !h.fixed && h.model === model), short = S.shortName(name);
  return { ...structuredClone(home), id: key, site: 'jigu-' + model + '-' + key, fixed: link, from: home.id, moves: S.idOf({ atpt: n[1], code: n[2] }), name, short, boardName: short + ' 상황판', appShort: short + ' 상황판' };
};
for (const row of process.env.JM_OWN ? JSON.parse(process.env.JM_OWN) : OWN) HOUSES.push(own(...row)); // JM_OWN: 시험에서만 써요
/* ── 배봉초 자기 집(docs/school-own-home.md 6장) ──
 * 배봉초는 설정이 이미 정해진 학교라 학교 설정 창이 없어요. 카드는 지금 쓰는 weather/schools/baebong.json 그대로예요.
 * '' 꺼짐(지금) · 'on' 진짜로 옮기기 · 'practice' 연습장(tools/store/practice-baebong.sh 가 써요. 진짜 서버에 아무것도 안 보내요).
 * 'on' 은 주인이 좋다고 한 뒤에만 적고, 같은 때 weather/js/baebong-home.js 의 HOME 도 적어요. */
const BAEBONG = '';
export const baebong = (mode, url, from) => {
  const c = JSON.parse(fs.readFileSync(new URL('../../weather/schools/baebong.json', import.meta.url), 'utf8')), test1 = mode === 'practice';
  return { ...c, home: true, model: 'class', modelLabel: MODELS.class.label, site: 'jigu-class-baebong', url, manifest: 'house', schedule: 'https://viceom81.github.io/meal-tray/weather/data/schedule/baebong.json', iconDir: 'weather/schools/baebong/icon', og: 'weather/schools/baebong/img/og-share.jpg',
    ...(test1 ? { practice: true, realNeis: true, msgboxQuiet: true, features: { ...c.features, remote: false }, servers: { ...c.servers, msgApiUrl: 'mock' } } : { practice: false }),
    from: 'github', fromUrl: from || 'https://viceom81.github.io', moves: 'baebong' };
};
{ const m = process.env.JM_BAEBONG || BAEBONG; if (m) HOUSES.push(baebong(m, process.env.JM_BAEBONG_URL, process.env.JM_BAEBONG_FROM)); }
// 이사 연습: 시범 특수학급을 새 주소로 옮겨 보는 집. 진짜 학교를 옮기기 전에 여기서 먼저 해 봐요
HOUSES.push({ ...structuredClone(PILOT), id: 'pilotmove', as: 'pilotclass', site: 'jigu-class-newpilot', from: 'pilotclass', moves: 'pilotclass' });

/** 학교 집 → 쓰는 판. 학교 하나만 다르게 하려면 학교 id(예: sb107000001)를 적어요. 여기를 고쳐 창고를 한 번 올리면 돼요. */
export const RINGS = Object.fromEntries(HOUSES.map((h) => [h.id, h.practice ? 'next' : CHANNELS[h.model]]));
export const urlOf = (h) => h.url || 'https://' + h.site + '.pages.dev';
/** 이 집으로 옮겨 오는 옛 집 주소(이 목록에 없는 옛 집은 fromUrl) */
export const fromOf = (h) => h.fromUrl || urlOf(HOUSES.find((o) => o.id === h.from));
/** 이 집에서 새 집으로 옮길 학교들 { 학교 id: 새 집 주소 } */
export const movesFrom = (id) => Object.fromEntries(HOUSES.filter((h) => h.from === id).map((h) => [h.moves, urlOf(h)]));

/** 학교 설정 창에서 「특수학교용 · 특수학급용」을 바꿀 때 카드에 덮는 칸(주소·저장 칸은 그대로) */
export const MODEL_PARTS = Object.fromEntries(Object.keys(MODELS).map((m) => {
  const h = HOUSES.find((x) => x.model === m), pick = ['name', 'short', 'boardName', 'appShort', 'model', 'modelLabel', 'level', 'courses', 'theme', 'classFallback', 'specialClass', 'bell'];
  return [m, Object.fromEntries(pick.filter((k) => h[k] !== undefined).map((k) => [k, h[k]]))];
}));
