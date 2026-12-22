/*
 * config.js — 날씨·미세먼지 자료 층 설정 (서울정문학교 상황판)
 * ------------------------------------------------------------------
 * ※ 이 파일은 GitHub Pages 에 그대로 공개됩니다. 인증키(서비스키)를 절대 적지 마세요.
 *   기상청·에어코리아 키는 나중에 GitHub 저장소 Secrets 에만 두고,
 *   GitHub Actions 가 만든 data/kma.json · data/airkorea.json 을 읽는 방식으로 바꿉니다(README-api.md).
 */
// 여러 학교: js/school.js 가 고른 학교 프로필(schools/<id>.js)이 있으면 그 값을 써요. 없으면(시험·단독) 아래 정문 값.
const SP = (typeof window !== 'undefined' && window.JMSchool && window.JMSchool.profile) || null;
const CONFIG = {
  schoolName: '서울정문학교',
  address: '서울특별시 관악구 난향3길 31',
  // 학교 위치: 나이스 학교기본정보 주소 → OpenStreetMap(Nominatim) 좌표로 확인(2026-12-01)
  lat: 37.4616,
  lon: 126.9164,
  timezone: 'Asia/Seoul',

  // ── 자료 공급자(provider) ──
  // 'open-meteo'  : 지금 사용(키 없음, 브라우저에서 바로 호출)
  // 'kma-json'    : 기상청 단기예보 — GitHub Actions 가 만든 JSON 파일(kmaJsonUrl)을 읽음
  provider: 'open-meteo',
  fallbackProviders: ['open-meteo'],   // 위 공급자가 실패하면 차례로 시도
  // 'open-meteo-air' : 지금 사용(CAMS 모델값)
  // 'airkorea-json'  : 에어코리아 실측값 — GitHub Actions 가 만든 JSON 파일(airkoreaJsonUrl)
  dustProvider: 'open-meteo-air',
  dustFallbackProviders: ['open-meteo-air'],

  // Open-Meteo 예보 모델: 앞에서부터 시도하고 값이 비어 있으면 다음 것으로.
  // ※ Open-Meteo 의 KMA 모델(kma_seamless)은 2026-03-31 부터 갱신 중단 → 실제 호출 시 값이 모두 null(2026-12-01 확인).
  //   그래서 기본은 best_match(전 지구 모델 자동 조합) 하나만 씁니다. 재개되면 ['kma_seamless','best_match'] 로.
  openMeteoModels: ['best_match'],

  // GitHub Actions 가 만들 파일(웹앱 폴더 기준 상대 경로). 지금은 없어도 됨(없으면 fallback).
  kmaJsonUrl: 'data/kma.json',
  airkoreaJsonUrl: 'data/airkorea.json',
  jsonMaxAgeHours: 6,        // 이보다 오래된 JSON 은 '실패'로 보고 다음 공급자 사용

  // 기상청 격자(LCC 공식식으로 위 좌표 변환): 서울정문학교 nx=59, ny=124 / 에어코리아 측정소
  kmaGrid: { nx: 59, ny: 124 },
  airStation: '관악구',

  // ── 화면 규칙 ──
  refreshMinutes: 30,          // 자료 새로 받기 간격(전자칠판 상시 켜짐)
  schoolHours: [9, 10, 11, 12, 13, 14, 15],   // 내일 날씨 요약·옷차림·미세먼지 평균에 쓰는 학교 시간
  stripToHour: 24,             // 시간 띠: 오늘은 지금~24시, 내일은 stripTomorrowFrom~24시(한 시간마다)
  stripTomorrowFrom: 9,
  windyMs: 9,                  // 풍속 9 m/s 이상이면 windy 표시
  dustBadGrade: 3,             // 1좋음 2보통 3나쁨 4매우나쁨 — 이 값 이상 + 비·눈 아님 → dust_bad 배경
  sky: { clearBelow: 30, cloudyFrom: 60 },   // 구름양(%) 보정 기준(README 참고)
  // 옷차림 기온 구간은 여기 두지 않아요 → js/config.js 의 mascotOutfit.bands(체감온도 8구간) 하나를 js/temp-bands.js 가 읽어요

  // ── 저장·연결 ──
  cacheKey: 'jm-weather-api.v1',
  timeoutMs: 10000,
  // ── 날씨 버티는 힘(2026-12-08, js/wx-net.js) ──
  retryDelaysMs: [1500, 6000],       // 실패·시간초과 뒤 쉬었다 다시: 1.5초, 6초 (최대 2번 더)
  retryDelays429Ms: [5000, 20000],   // 429(요청 한도)면 더 천천히
  retryBudgetMs: 30000,              // 재시도에 쓰는 전체 시간 한도
  staleMaxHours: 6,                  // 새로 못 받으면 마지막으로 성공한 날씨를 이 시간까지 더 씀(화면에 「저장된 날씨 · 오전 7:30 기준」 표시)
  quickMaxHours: 24,                 // 첫 화면: 이 시간 안의 보관 날씨가 있으면 그것으로 먼저 그리고 새 값을 뒤에서 받아 바꿔요(어제 오후에 받은 값 → 오늘 아침 첫 화면). 새 값을 못 받으면 위 6시간 규칙대로
  dustStaleMaxHours: 3,              // 먼지는 3시간
  // 구글 서버 대체 경로(Apps Script 웹 앱 주소 …/exec). 비어 있으면 안 씀. 직접 호출이 막힌 학교용(docs/weather-proxy.md)
  weatherProxyUrl: (typeof window !== 'undefined' && window.WEATHER_CONFIG && window.WEATHER_CONFIG.weatherProxyUrl) || '',
  mockWhenOffline: true,       // 캐시도 없을 때 '예시' 자료로라도 화면 유지
  kmaIconBase: 'img/kma/'      // 기상청 아이콘 폴더(웹앱 기준)
};

// 닫힌 실패(2026-12-08): 정문이 아닌 학교는 프로필에 좌표·격자·측정소가 없으면 위의 정문 값(37.4616 / 59·124 / 관악구)으로 돌아가지 않고 비워요(null = 「확인 못 함」, getBoardData 가 네트워크를 부르지 않아요).
if (SP && typeof window !== 'undefined' && window.JMSchool && window.JMSchool.strict) {
  CONFIG.schoolName = SP.name || ''; CONFIG.address = SP.address || '';
  const okLL = typeof SP.lat === 'number' && typeof SP.lon === 'number' && isFinite(SP.lat) && isFinite(SP.lon) && SP.lat >= 32 && SP.lat <= 39.5 && SP.lon >= 123 && SP.lon <= 132.5;
  CONFIG.lat = okLL ? SP.lat : null; CONFIG.lon = okLL ? SP.lon : null;
  CONFIG.kmaGrid = (SP.kma && SP.kma.nx && SP.kma.ny) ? { nx: SP.kma.nx, ny: SP.kma.ny } : (okLL && window.WeatherData && window.WeatherData.latLonToGrid ? window.WeatherData.latLonToGrid(SP.lat, SP.lon) : null);
  CONFIG.airStation = SP.airStation || '';
} else if (SP) {
  if (SP.name) CONFIG.schoolName = SP.name;
  if (SP.address) CONFIG.address = SP.address;
  if (typeof SP.lat === 'number' && typeof SP.lon === 'number') { CONFIG.lat = SP.lat; CONFIG.lon = SP.lon; }
  if (SP.kma && SP.kma.nx && SP.kma.ny) CONFIG.kmaGrid = { nx: SP.kma.nx, ny: SP.kma.ny };
  else if (SP.kma && typeof window !== 'undefined' && window.WeatherData && window.WeatherData.latLonToGrid) CONFIG.kmaGrid = window.WeatherData.latLonToGrid(CONFIG.lat, CONFIG.lon); // 격자는 좌표로 자동 계산
  if (SP.airStation) CONFIG.airStation = SP.airStation;
}

export default CONFIG;
