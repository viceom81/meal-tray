// 시범학교 설정 카드 두 장(실제 학교가 아니에요). 특수학교 모델 · 초등 특수학급 모델.
// 이 파일은 시범판을 만들 때만 써요 → weather/schools/ 목록에는 넣지 않아서 정문·배봉초 화면에는 아무것도 더해지지 않아요.
const row = (from, to, label, kind) => (kind ? { from, to, label, kind } : { from, to, label });
const lunchLate = [row('08:50', '09:00', '등교', 'arrive'), row('09:00', '09:40', '1교시'), row('09:50', '10:30', '2교시'), row('10:40', '11:20', '3교시'), row('11:30', '12:10', '4교시'), row('12:10', '13:00', '점심시간', 'lunch'), row('13:00', '13:40', '5교시'), row('13:50', '14:30', '6교시')];
const lunchEarly = [...lunchLate.slice(0, 4), row('11:20', '12:10', '점심시간', 'lunch'), row('12:10', '12:50', '4교시'), ...lunchLate.slice(6)];
const same = (last) => ({ 1: last, 2: last, 3: last, 4: last, 5: last });
const grades = (n, k) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, Array.from({ length: k }, (_, j) => j + 1)]));

const base = (id, name, short, code, more) => ({
  id, v: 1, name, short, boardName: short + ' 상황판', appShort: short + ' 상황판',
  atpt: 'Z99', code, // 없는 학교 번호예요. 나이스에 묻지 않고 guard.js 가 연습용 답을 줘요.
  address: '연습용 학교', place: '서울 중구', lat: 37.5665, lon: 126.978, kma: { nx: null, ny: null }, airStation: '중구',
  offDays: [], character: 'neutral',
  scene: { img: {}, horizon: 0.45, sky: null, ground: null, layout: { hideGalleryDoor: true }, credit: '' },
  features: {
    weather: true, dust: true, meal: true, tray: true, trayPhotoGen: false, calendar: true, timetable: true, dayopen: true, daily: true,
    gallery: true, galleryUpload: false, msgbox: false, remote: false, stats: false, visitors: false, jmNews: false, eventBroadcast: false,
    suggest: false, hangul: true, worksheets: true, mascot: false, busPhrase: false, devnote: false
  },
  services: {},
  servers: { msgApiUrl: '', statsUrl: '', visitorsUrl: '', controlUrl: '', galleryBase: 'https://viceom81.github.io/jm-gallery/', galleryBackend: '' },
  storagePrefix: 'jm.sch.' + id + ':',
  manifest: 'schools/' + id + '/manifest.webmanifest',
  check: [], ...more
});

export const PILOTS = [
  base('pilotsps', '지구별 시범 특수학교', '시범 특수학교', '9999901', {
    level: 'sps', courses: ['초등', '중학', '고등', '전공과'], theme: { accent: '#1b5fc1', boardBg: '#dbe9ff' },
    classFallback: { 초등: grades(6, 2), 중학: grades(3, 2), 고등: grades(3, 2), 전공과: grades(2, 2) },
    bell: {
      courseTable: { 전체: 'low', 초등: 'low', 초저: 'low', 전공: 'low', 중학: 'high', 고등: 'high' },
      courseLabel: { 전체: '', 초등: '초등', 초저: '초저', 전공: '전공과', 중학: '중학', 고등: '고등' },
      tables: { low: lunchEarly, high: lunchLate }, dayLast: { low: same(6), high: same(6) },
      leave: { min: 10, label: '하교', say: '오늘 수업이 끝났어요. 집에 갈 준비를 해요' }
    }
  }),
  base('pilotels', '지구별 시범 초등학교', '시범 초등학교', '9999902', {
    level: 'els', courses: ['초등'], theme: { accent: '#c2410c', boardBg: '#ffe8d6' },
    classFallback: { 초등: grades(6, 3) },
    specialClass: { name: '시범 특수학급', rooms: ['시범 특수학급'], slots: { default: 6, max: 8 }, note: '연습용' },
    bell: {
      courseTable: { 전체: 'high', 초등: 'high', 초저: 'low' }, courseLabel: { 전체: '', 초등: '', 초저: '' },
      courseOptions: [{ v: '초등', t: '4~6학년' }, { v: '초저', t: '1~3학년' }],
      gradeGroup: { 1: 'low', 2: 'low', 3: 'low', 4: 'high', 5: 'high', 6: 'high' },
      tables: { low: lunchEarly, high: lunchLate }, dayLast: { low: same(5), high: same(6) },
      leave: { min: 10, label: '하교', say: '오늘 수업이 끝났어요. 집에 갈 준비를 해요' }, suggest: 'low'
    }
  })
];
