/*
 * 오늘의 날씨 상황판 — 설정 (서울정문학교)
 * ------------------------------------------------------------
 * ※ 이 파일은 GitHub에 그대로 공개됩니다. 인증키(서비스키)를 여기에 적어 올리지 마세요.
 *   인증키는 아래 둘 중 한 가지로 넣어요.
 *   (1) 전자칠판 브라우저에서 한 번만: 주소 뒤에 ?kmaKey=...&airKey=... 를 붙여 열면
 *       그 브라우저(localStorage)에만 저장되고, 주소에서는 자동으로 지워져요.
 *   (2) 학교 프록시(예: Cloudflare Worker)를 만들어 proxyUrl 에 적기 — 키는 프록시 안에만 둡니다.
 *
 * 키가 없으면 "예시 날씨(연습용)" 자료로 화면이 움직여요. (화면 왼쪽 위에 '예시' 표시가 나와요)
 *
 * [2026-12-01] 지금은 js/api/ 의 실시간 자료 층(Open-Meteo, 키 없음)이 WeatherData.load 를 대신해요.
 *   (index.html 의 js/api/weather-data-bridge.js). 그 설정은 js/api/config.js 에 있어요.
 *   아래 kma/air 키 방식은 예비용(지금은 쓰지 않음). 기상청·에어코리아는 GitHub Actions JSON 방식으로 바꿀 예정.
 */
window.WEATHER_CONFIG = {
  school: '서울정문학교',

  // ── 기상청 단기예보 (공공데이터포털: 기상청_단기예보 ((구)_동네예보) 조회서비스) ──
  // 초단기실황(getUltraSrtNcst) · 초단기예보(getUltraSrtFcst) · 단기예보(getVilageFcst)
  kma: {
    serviceKey: '',            // ← 비워 두세요(위 설명 참고). 일반 인증키(Decoding) 값.
    baseUrl: 'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0',
    // 서울정문학교(관악구 난향3길 31) 좌표 → 기상청 격자(LCC 공식식으로 변환·확인): nx=59, ny=124
    // (신림동 주민센터 쪽은 59,125 — 학교 위치는 한 칸 아래. lat/lon 만 고치고 nx/ny 를 null 로 두면 자동 계산)
    lat: 37.4616, lon: 126.9164,
    nx: 59, ny: 124
  },

  // ── 에어코리아 대기오염정보 (공공데이터포털: 한국환경공단_에어코리아_대기오염정보) ──
  air: {
    serviceKey: '',            // ← 비워 두세요(위 설명 참고)
    baseUrl: 'https://apis.data.go.kr/B552584/ArpltnInforInqireSvc',
    stationName: '관악구'       // 측정소 이름
  },

  // 브라우저에서 apis.data.go.kr 을 바로 부르면 CORS 로 막힐 수 있어요.
  // 그럴 때는 프록시 주소를 적어요. 예: 'https://my-proxy.example.workers.dev/?url='
  // (프록시가 serviceKey 를 붙여 주면 위 serviceKey 는 비워 둬도 돼요)
  proxyUrl: '',

  refreshMinutes: 30,          // 자료 새로 받기 간격(분) — 실시간 자료 층(js/api)도 30분 캐시
  schoolHours: [9, 10, 11, 12, 13, 14, 15], // 시간 칩에 보여 줄 시각
  tomorrowFromHour: 16,        // 이 시각부터는 시간 칩이 저절로 '내일' 9~15시로 바뀌어요(9시 전·수업 중에는 '오늘')
  dustBadGrade: 3,             // 미세먼지 등급(1좋음 2보통 3나쁨 4매우나쁨) 이 값 이상이면 '미세먼지 나쁨' 배경

  // 소리: 첫 터치 뒤 소리를 켤지(교사가 끄면 그 브라우저에 기억)
  soundDefaultOn: true,

  // 전광판(정문 소식): 나이스 학사일정(SchoolSchedule)에서 오늘~30일 뒤 행사를 받아 짧은 문장으로 (js/news.js)
  news: {
    atpt: 'B10', school: '7010457',   // 서울특별시교육청 · 서울정문학교 (급식판과 같은 코드)
    course: '초등학교',               // 학교급(초등학교·중학교·고등학교·전공과) — 비우면 전체
    days: 40, maxItems: 4, cacheHours: 6,   // 40일: 종업식·겨울방학까지 보이게
    key: '',                          // ← 비워 두세요(공개 저장소). 키 없이 샘플 모드로 나눠 불러요.
    scheduleJsonUrl: ''               // GitHub Actions 가 만든 JSON 을 쓸 때 경로(예: 'data/schedule.json')
  },

  // 전광판(정문 소식) 선생님 안내: 학교 구글 시트 + Apps Script 웹 앱 (js/notices.js, 관리자 화면 js/admin.js)
  // ※ 공개 저장소예요. 웹 앱 주소(…/exec)는 적어도 되지만, 비밀번호·교사용 안내·시트 주소는 절대 적지 않아요.
  //   주소를 비워 두면 학사일정만 보여요. 관리자 화면(네온 간판 3초 꾹)에서 넣으면 그 기기에만 저장돼요.
  notices: {
    apiUrl: '',                 // 예: 'https://script.google.com/macros/s/AKfy…/exec'
    course: '초등',             // 교실 기본 과정(전체·초등·초저·중학·고등·전공) — 기기마다 설정 메뉴에서 바꿀 수 있어요
    maxItems: 6,                // 전광판에 보일 소식 개수(날짜 줄 빼고)
    days: 40,                   // 오늘부터 며칠 뒤까지
    cacheMinutes: 30            // 받은 안내 보관 시간(분)
  },

  // 전광판 예시 문구 — 학사일정을 못 받을 때만 보여요('예시' 표시와 함께)
  ledItems: [
    '{today}이에요',
    '내일은 즐거운 체육대회가 있어요',
    '12월 24일은 방학식이에요'
  ],
  ledIsSample: true
};
