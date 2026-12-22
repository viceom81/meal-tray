/*
 * 정문학교 상황판 — 설정 (서울정문학교)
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
  backNav: true,               // 「◀ 뒤로」 단추 + 폰 뒤로 가기 키가 한 단계씩(js/back-nav.js). 문제가 생기면 false (기기 하나만: 주소 뒤 ?backnav=off)
  adminGate: true,            // 교사 전용 기능(하루 열기 「바꾸기」·학습지 모음 선생님 카드·설정의 「모두 끄기」「과정」)은 선생님 기기(관리 키패드로 저장)에서만 보여요(js/admin-gate.js). 예전처럼 모두 보이려면 false (기기 하나만: 주소 뒤 ?admin=off)
  meal: { frame: true },       // 「오늘의 급식」을 상황판 안 창으로(js/meal-link.js). false 면 새 창 + 안내 (기기 하나만: 주소 뒤 ?mealframe=off)
  offlineShell: true,          // 인터넷이 끊겨도 화면이 뜨게 화면 껍데기를 보관(sw.js). 문제가 생기면 false 로 → 다음에 열 때 보관을 풀고 지워요(기기 하나만: 주소 뒤 ?sw=off)
  lateLoad: true,              // 첫 화면에 필요 없는 코드는 화면이 뜬 뒤에 받아요(js/late-load.js). 문제가 생기면 false 로 → 예전처럼 처음에 모두 받아요(기기 하나만 잠깐: 주소 뒤 ?late=off)
  school: '서울정문학교',
  weatherProxyUrl: '',         // 날씨 서버 대체 경로(Apps Script …/exec). 비어 있으면 안 씀 — 직접 호출이 막힌 학교용, 배포 뒤 주소만 넣으면 켜져요(docs/weather-proxy.md)

  // 과목 그림 묶음(숨은 스위치): 'new' = 학교가 새로 그린 그림(기본, 2026-12-02 결정) | 'cards' = 코팅 카드 그림(img/subjects/cards/, 출처 확인 뒤 넣을 자리 · 없으면 새 그림)
  subjectIconSet: 'new',
  fxLite: 'auto',              // 큰 창이 일부만 그려질 때(폴드7 등): true = 이 학교 기기 모두 「가벼운 화면 효과」 기본 켬 | false = 끔 | 'auto' = 자동 (기기 하나만: 주소 뒤 ?fx=lite / ?fx=full / ?fx=auto, js/fx-lite.js)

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
  tomorrowFromHour: 21,        // 시간 띠는 오늘 지금~24시를 보여 주고, 21시부터는 저절로 '내일'(9~24시)로 바뀌어요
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

  // 방문자 수(왼쪽 아래 알약) 전용 웹 앱 주소 — 공개돼도 되는 주소예요(숫자 읽기·입장 1 늘리기만 하고, 소식·시간표·비밀번호와는 별개 프로젝트).
  // 이 주소가 있으면 링크로만 들어온 기기에서도 입장이 세어지고 숫자가 보여요. 비어 있으면 그 기기에 넣은 소식 웹 앱 주소를 써요.
  visitApiUrl: 'https://script.google.com/macros/s/AKfycbzaZfn8Of6zSHPE3W1LcEZ9DEczKskGIY8rXHONyM4GkhYoyg6NboR9Rpu4Frrw9swT/exec',  // 방문자 수 전용 웹 앱(숫자 읽기·1 늘리기만 해요 — 공개돼도 돼요)
  // 반별 사용 통계 전용 웹 앱 주소(notices-backend/Stats.gs + StatsEntry.gs, DEPLOY.md 「반별 사용 통계」) — 공개돼도 되는 주소예요.
  //   교실 상황판이 5~10분마다 '반 이름 + 숫자'만 보내요(설정 메뉴에서 기기마다 끌 수 있어요). 읽기(관리자 「통계」 확장 보기)는 관리자 비밀번호가 있어야만 돼요.
  //   비어 있으면 아무것도 보내지 않고, 「통계」는 이 기기 기록만 보여 줘요. 시험: 주소 뒤에 ?mockstats(가짜 서버)
  statApiUrl: 'https://script.google.com/macros/s/AKfycbyGX2qjkpP_7jkTZNvsgrskO2ZiGbsyIlCcRV_XDXzkW-X7_ETXftBxjsA5-Tf1NWKiQg/exec',

  // 전광판(정문 소식) 선생님 안내: 학교 구글 시트 + Apps Script 웹 앱 (js/notices.js, 관리자 화면 js/admin.js)
  // ※ 공개 저장소예요. 웹 앱 주소(…/exec)는 적어도 되지만, 비밀번호·교사용 안내·시트 주소는 절대 적지 않아요.
  //   주소를 비워 두면 학사일정만 보여요. 관리자 화면(네온 간판 3초 꾹)에서 넣으면 그 기기에만 저장돼요.
  notices: {
    apiUrl: '',                 // 예: 'https://script.google.com/macros/s/AKfy…/exec'
    course: '초등',             // 교실 기본 과정(전체·초등·초저·중학·고등·전공) — 기기마다 설정 메뉴에서 바꿀 수 있어요
    maxItems: 6,                // 전광판에 보일 소식 개수(날짜 줄 빼고)
    days: 40,                   // 오늘부터 며칠 뒤까지
    cacheMinutes: 30,           // 받은 안내 보관 시간(분)
    // 저장소에 적는 학생용 행사 안내(웹 앱·시트 없이도 나와요). 학생에게 보여도 되는 문장만! 담당자 이름·교사용 내용 금지.
    // ahead: 며칠 전부터 보일지(기본 7). 날짜가 지나면 저절로 빠져요. 시트에 같은 이름이 있으면 시트 쪽만 보여요.
    staticItems: [
      { start: '20261204', title: '특수학교 찾아가는 지진교육', body: '특수학교 찾아가는 지진교육이 있어요 · 1·2교시, 각 반 교실' },
      { start: '20261211', title: '꿈나무 타자왕', body: '꿈나무 타자왕이 있어요' },
      { start: '20261215', title: '하나그린 음악회', body: '하나그린 음악회가 있어요 · 오전 9시 30분, 4층 강당' },
      { start: '20261224', title: '해피! 정문 칭찬의 날', body: '해피! 정문 칭찬의 날이에요 · 오전 9시 10분 강당에서 정문 MVP 시상 · 10시부터 과정별로 꿈터·중정뜰에서 쿠폰으로 다잇소 상품과 간식 받아요', ahead: 10 },
      { start: '20261228', title: '학교사랑의 날', body: '학교사랑의 날이에요' }
    ]
  },

  // 큰 달력(js/calendar-board.js)에만 보이는 학교 전체 날: 전광판에는 안 나와요(전광판에도 나오게 하려면 위 notices.staticItems 나 시트 안내에).
  //   { date: 'YYYYMMDD'(그날 하루) 또는 'MMDD'(해마다), end?: 'YYYYMMDD', title: '학생에게 보여도 되는 이름', type?: 'anniv'|'event'|'holiday'|'show'… }
  //   학교 전체 기념일·큰 행사는 선생님이 관리 화면(안내 시트)에 넣거나 여기에 적어요. 우리 반 일정은 각 반 기기에서만 넣어요.
  calendarDays: [],

  // 네온 간판: 왼쪽 = 지금 시각(10초마다 잠깐 날짜), 오른쪽 = 지금 몇 교시(아래 시정표, 설정 메뉴의 '과정')
  // 건의함(기둥 우체통): 누구나 글을 쓸 수 있는 패들렛 주소(공개용 '쓰기' 주소만 — 관리자 주소·계정은 절대 넣지 않아요)
  // 행사 방송 입장 안내판(js/event-broadcast.js): 평소엔 없음. 행사 시각에 캐릭터가 안내판을 세우고 철거해요. 링크(줌 등)는 공개 저장소에 두지 않아요 → 관리 화면 「행사 방송」 탭(이 기기에만).
  // 아래 events 는 링크 없는 '예시'예요(선생님이 같은 날짜 행사를 입력하면 예시는 쓰지 않아요). 시각은 24시간 'HH:MM'.
  eventBroadcast: {
    enabled: true, animDefault: true,
    board: { x: 800, y: 938 },   // 그림 좌표(1600×1000): 안내판 바닥 가운데. 처마 아래 LED 창(전자칠판 y≈735)·화분·신호등·건의함·정이무니를 피한 현관 앞 바닥(판 440×252+받침)
    events: [
      { id: 'sample', title: '지진 안전교육', notice: '방송 시간에 맞춰 들어가요', link: '', date: '2026-12-04', install: '09:30', start: '10:00', teardown: '11:00', classes: 'all', icon: 'safety', btnText: '' }
    ]
  },
  // 음악회 안내판(js/concert-board.js, 2026-12-14): from~until 동안만 현관 조명판 자리에 음악회 안내 2장 + 누르면 활동 창(우리 반 자리·악기 친구·관람 약속).
  //   until 이 지나면 저절로 사라져요. 행사가 끝나면 이 항목은 enabled: false 로 두거나 지워도 돼요. 학생에게 보여도 되는 문장만(사람 이름·연락처 금지). 점검: ?concert=demo
  concertBoard: {
    enabled: true, id: 'hanagreen-20261215',
    from: '2026-12-14T00:00', until: '2026-12-15T14:30',
    times: { arrive: '2026-12-15T09:20', start: '2026-12-15T09:30', end: '2026-12-15T10:25', hallFree: '2026-12-15T13:00' },
    title: '현악 4중주 「하나그린음악회」', subtitle: '현악 4중주', short: '하나그린음악회',
    when: '12월 15일(화) 오전 9:30', place: '4층 강당',
    teacher: ['연주: 오전 9시 30분 ~ 10시 10분(+앵콜)', '학생들은 오전 9시 20분까지 4층 강당에 도착해요', '강당 좌석 배치가 바뀌었어요(전공과 꼭 확인)', '15일 오후 1시까지 강당 사용이 제한돼요'],
    program: [
      { theme: '호두까기 인형과 함께', songs: ['아이네 클라이네 나흐트무지크', '호두까기 인형 행진곡', '작은 별', '사랑의 인사'] },
      { theme: '지브리 이야기와 함께', songs: ['하울의 움직이는 성', '이웃집 토토로', '마녀 배달부 키키', '벼랑 위의 포뇨'] },
      { theme: '크리스마스와 함께', songs: ['사계 중 겨울 2악장', '헝가리 무곡 5번', '앵콜 · 크리스마스 메들리'] }
    ],
    // 음악회 소개 탭: 학교 안내 PPT를 그림(img/concert/slides/1~5.webp)으로 바꿔 넘겨 봐요. 연주자 소개 장은 얼굴 사진 없이 이름·악기만(공개 저장소)
    players: [['violin', '바이올린', '박진형'], ['violin', '바이올린', '강은실'], ['viola', '비올라', '안예림'], ['cello', '첼로', '우아람']],
    slides: [{ img: 1, alt: '하나그린음악회 표지: 현악 4중주 연주자 네 명' }, { players: 1 }, { img: 2, alt: '프로그램 1~4 호두까기 인형과 함께' }, { img: 3, alt: '프로그램 5~8 지브리 이야기와 함께' }, { img: 4, alt: '프로그램 9~10 크리스마스와 함께' }, { img: 5, alt: '앵콜 크리스마스 메들리' }],
    // 연주곡 놀이 탭(연주 순서대로). yt = 유튜브 11자 번호, s·e = 들려줄 부분(초). mel = 기기가 직접 들려주는 멜로디(저작권 끝난 곡만: twinkle·eine·jingle)
    //   move = 몸으로 따라 하기 [그림, 말]. 그림은 img/concert/songs/<no>.png(학교 안내 PPT의 그림)
    songs: [
      { no: 1, t: 0, name: '아이네 클라이네 나흐트무지크', by: '모차르트', desc: '달빛 아래에서 듣는 경쾌하고 반짝이는 음악', move: ['✨', '손가락을 반짝반짝 움직여요'], mel: 'eine', yt: { id: 'f3u5-MkFY5E', s: 0, e: 45, by: 'Ivy String Quartet' } },
      { no: 2, t: 0, name: '호두까기 인형 행진곡', by: '차이콥스키', desc: '씩씩하게 발맞춰 행진하는 음악', move: ['🥁', '제자리에서 쿵쿵 행진해요'], yt: { id: 'KiLM2PhPYyA', s: 0, e: 45, by: 'The String Quartet Channel' } },
      { no: 3, t: 0, name: '작은 별', by: '모차르트', desc: '모두가 아는 반짝반짝 작은 별', move: ['⭐', '두 손으로 반짝반짝 별을 만들어요'], mel: 'twinkle', yt: { id: 'TUuDAXVUpqs', s: 0, e: 45, by: 'The String Quartet Channel' } },
      { no: 4, t: 0, name: '사랑의 인사', by: '엘가', desc: '사랑하는 마음을 전하는 따뜻한 인사', move: ['💗', '두 손으로 하트를 만들어 인사해요'], yt: { id: '5HOxE-rW8BM', s: 0, e: 45, by: 'Heim Quartet' } },
      { no: 5, t: 1, name: '하울의 움직이는 성', by: '히사이시 조', desc: '마법의 성이 하늘을 걸어가는 이야기', move: ['🎠', '회전목마처럼 빙글빙글 돌아요'], yt: { id: 'f7SS57LFPco', s: 0, e: 50, by: 'Joe Hisaishi' } },
      { no: 6, t: 1, name: '이웃집 토토로', by: '히사이시 조', desc: '비 오는 날 숲속에서 만나는 신나는 이야기', move: ['☂️', '손가락으로 톡톡 빗방울을 만들어요'], yt: { id: '6drBPlMZCE0', s: 0, e: 45, by: '서울 페스타 필하모닉' } },
      { no: 7, t: 1, name: '마녀 배달부 키키', by: '히사이시 조', desc: '빗자루를 타고 하늘을 날아요', move: ['🧹', '두 팔을 펴고 하늘을 날아요'], yt: { id: 'JsGWMNM_Ibk', s: 0, e: 50, by: '히사이시 조 영화음악 콘서트' } },
      { no: 8, t: 1, name: '벼랑 위의 포뇨', by: '히사이시 조', desc: '푸른 바다 친구 포뇨의 신나는 모험', move: ['🐟', '물고기처럼 손을 살랑살랑 흔들어요'], yt: { id: 'mZ2D50V4_ns', s: 0, e: 45, by: '골트하펜 앙상블' } },
      { no: 9, t: 2, name: '사계 중 겨울 2악장', by: '비발디', desc: '난롯가에 앉아 듣는 포근한 겨울 음악', move: ['🔥', '몸을 꼭 안고 따뜻하게 흔들어요'], yt: { id: 'Xm8ErH4vWE4', s: 0, e: 45, by: 'Giardino Strings' } },
      { no: 10, t: 2, name: '헝가리 무곡 5번', by: '브람스', desc: '빠르고 신나는 춤곡! 함께 박수를 쳐 볼까요?', move: ['👏', '음악에 맞춰 짝짝 박수를 쳐요'], yt: { id: 'Kt4fmQcdqDM', s: 0, e: 45, by: 'Ivy String Quartet' } },
      { no: 11, t: 2, name: '앵콜 · 크리스마스 메들리', by: '여러 캐럴', desc: '익숙한 캐럴을 함께 들어요. 따라 불러도 좋아요!', move: ['🔔', '징글벨! 몸을 흔들며 따라 불러요'], mel: 'jingle', yt: { id: 'ATvjtcRaADA', s: 0, e: 45, by: 'The Misc. Strings' } }
    ],
    // 유튜브 영상(공개 영상의 11자 번호만): inst = 악기 친구 탭, promise = 관람 약속 탭
    videos: {
      inst: [
        { id: 'R0BNwDWoLuU', title: '현악4중주 배우기', by: '엠키즈', len: '4분' },
        { id: 'A-XE7Wx_41k', title: '오! 소리 탐험대 · 첼로·비올라·더블베이스', by: 'KBS TV유치원', len: '12분' }
      ],
      promise: [
        { id: 't7qHwj2DDH8', title: '하트가 알려주는 공연관람 에티켓', by: '예술의전당' },
        { id: 'qZZgLKX_Xn4', title: '문화예절 첫 걸음 · 공연관람 에티켓 편', by: '할리퀸키즈' }
      ]
    }
  },
  // 오늘의 특별 안내판(js/today-board.js): 그날·그 시각에만 현관 좌우 조명판 자리에 흰 천 안내판 2장을 걸어요(정문 아저씨가 from 에 걸고 until 에 떼요). 평소엔 비워 둬요(boards: [] → 아무것도 안 떠요).
  //   쓰는 법: boards 에 하루짜리 항목을 하나 넣고, 행사가 끝나면 항목을 지워요(공개 저장소라 주소가 계속 남지 않게).
  //   { id: 'drill-20270315', date: '2027-03-15', from: '08:00', until: '10:40', event: '전광판 행사 이름(같은 줄을 led 로 바꿔요)',
  //     link: 'https://example.com/live', btnText: '▶ 방송 들어가기',          // 누르면 새 탭. 회의 주소(미트·줌)는 꼭 끝난 뒤 지워요
  //     glowL: ['09:00', '09:40'], glowR: ['09:50', '10:30'],                    // 왼쪽·오른쪽 판이 빛나는 때
  //     led: '전광판에 넣을 한 줄(판이 걸린 동안만)',
  //     dayopen: { name: '하루 열기 「오늘만」 칸 이름', from: '06:00', until: '12:00' },     // 없으면 칸 없음
  //     routine: { period: 1, badge: '하루 일과 배지', from: '06:00', until: '12:00' },      // 없으면 배지·단추 없음
  //     title: '안내 창 제목', left: { badge: '1교시', label: '방송 보기', steps: ['로그인', '참여하기', '보기'] },
  //     right: { badge: '2교시', label: '대피 훈련', cells: [{ k: '실내', t: '책상 밑' }, { k: '실외', t: '복도까지' }] },
  //     detail: [{ h: '자세한 안내 제목', lines: ['한 줄', '한 줄'] }] }
  //   학생에게 보여도 되는 문장만 — 담당자 이름·내선번호 금지. 그림은 img/quake/*.svg(노트북·로그인·참여·보기·책상 밑·복도). 점검: ?quake=demo(첫 항목을 날짜·시각 상관없이)
  todayBoard: {
    enabled: true,
    boards: []
  },
  // 건의함: 새 건의함 서버 주소(msgApiUrl)는 공개돼도 되는 Apps Script 웹 앱 주소(…/exec)예요. 비워 두면(배포 전) 「준비 중」으로 보이고 패들렛 건의함만 써요.
  //   읽기·관리는 서버가 열쇠(사용자 token·관리자 로그인 열쇠)로 막아요. PIN·열쇠·시트 주소는 여기에 적지 않아요. 점검: ?mockmsg (서버 없이 시험)
  suggestBox: { enabled: true, msgApiUrl: 'https://script.google.com/macros/s/AKfycbxSC22PKJbDyqv4n3xfYZqNpHkl0BdagWn_2jxgjCWDrT4HYdqB-f6BnVQK8Hx191clNg/exec', msg: { adminPollSec: 60, userPollSec: 180 }, url: 'https://padlet.com/newviceom1/padlet-s025zv81d4wdsflm51id', embed: 'https://padlet.com/embed/s025zv81d4wdsflm51id', x: 1446, y: 722, w: 56, h: 74 },
  // 「개발자에게 의견 보내기」(js/feedback.js) 받는 방법: mode 'openchat'(카카오톡 오픈채팅 단추) · 'server'(여기에 바로 적기 → 메시지함 「앱 의견」) · 'both'(둘 다)
  //   openchatUrl: 오픈채팅방 링크(https://open.kakao.com/… 만). 비어 있으면 저절로 'server' 처럼 움직여요(못 보내면 기기에 저장).
  //   링크를 넣을 때는 js/feedback.js 의 FEEDBACK_DEFAULTS.openchatUrl 에도 같이 넣어요(config.js 를 안 부르는 페이지용). docs/feedback.md
  //   apiUrl: 비우면 suggestBox.msgApiUrl 을 써요.
  feedback: { mode: 'openchat', openchatUrl: 'https://open.kakao.com/o/sm3JMk0i', apiUrl: '' },
  // 「에이랩」 갤러리(js/gallery.js · gallery-core.js · css/gallery.css): 선생님들이 만든 프로그램 모음 + 올리기. 비워 두면 「준비 중」 안내예요.
  //   base: 갤러리 저장소 주소(끝에 /). index.json 과 apps/<id>/app.html.txt 가 있는 곳 — 공개돼도 되는 주소예요.
  //   rulesUrl: 서버 판 주의사항(rules.json) 주소. 있으면 우선 쓰고, 없거나 못 받으면 상황판 쪽 기본본(gallery/rules.json)을 써요.
  //   backend: 올리기(galleryUpload)를 받는 Apps Script 웹 앱 주소(…/exec) — 공개돼도 되는 주소(PIN·토큰은 여기에 적지 않아요).
  //   점검: 주소 뒤에 ?mockgallery (가짜 목록·가짜 올리기, 비밀번호 없이 이름만) · ?mockgallery=empty|slow|down
  // 상황판 원격 제어(폰 「정문 관리자」 앱 → 전자칠판, js/remote-ctl.js): enabled 를 false 로 두면 서버를 읽지 않아요(모든 것이 이 기기 설정대로).
  // apiUrl 이 비면 위 suggestBox.msgApiUrl(메시지함 웹 앱)을 써요. 따로 배포한 Code.gs 웹 앱 주소(…/exec)를 넣어도 돼요. 시험: 주소 뒤 ?mockctl
  control: { enabled: true, apiUrl: '', adminAppUrl: 'https://viceom81.github.io/meal-tray/weather/admin/' },
  // 서버 확인 시각표(js/poll-plan.js): 원격 제어·메시지함은 평일 수업 시간대 classMin(10분)마다 + 종 시각(아래 bell 시정표) + 열 때·화면을 만질 때(바로 한 번, 10분 동안 activeSec)·다시 보일 때.
  //   → 「전체 보내기」는 교실에서 아무것도 안 해도 10분 안(밤·주말 60분 안)에 저절로 반영돼요.
  //   mode: 'bell' = 시각표(기본) · 'legacy' = 예전처럼(원격 60초·메시지 3분 고정). classStart~classEnd: 평일 수업 시간대(밖은 「평일 밤」).
  //   slowMin: 밤·주말·방학 간격(분, 0 = 열 때·만질 때만) · galleryTimes: 에이랩 목록 확인 시각(수업일) · offDays: 방학 등 [['2027-01-09','2027-03-01']]
  //   관리 화면 「화면 설정 → 서버 확인 간격」에서 기기마다 바꿀 수 있어요. docs/maintenance-cost.md
  pollPlan: { mode: 'bell', classStart: '07:30', classEnd: '17:00', classMin: 10, slowMin: 60, activeMin: 10, activeSec: 180, galleryTimes: ['08:40', '12:20', '15:10'], offDays: [] },
  gallery: { base: 'https://viceom81.github.io/jm-gallery/', rulesUrl: 'https://viceom81.github.io/jm-gallery/rules.json', backend: 'https://script.google.com/macros/s/AKfycbxSC22PKJbDyqv4n3xfYZqNpHkl0BdagWn_2jxgjCWDrT4HYdqB-f6BnVQK8Hx191clNg/exec' },
  // 하루 열기 「시간대 묶음」(js/dayopen.js): false 면 옛 모습(묶음 줄 + 칸 줄)으로 — 저장된 묶음은 그대로 남아요
  dayOpenSlots: true,
  // 글자 짝꿍 곳곳에(js/hangul-hooks.js): false 면 창 제목 옆 「가+」·달력 위젯·급식판 칭찬 화면 단추·하루 열기 「○○ 글자 만들기」 칸이 모두 사라져요
  hangulHooks: true,
  neon: { scale: 0.68, dateEverySec: 10, dateShowSec: 2.5 },  // scale: 그림 간판 크기(1 = 원래 크기)

  // 쉬는 시간 안내창(js/recess.js): 수업 사이 빈 시간이 시작되면 「쉬는 시간 · 2교시 전 · 남은 시간」이 떠요(점심시간·수업 중·하교 뒤는 안 떠요)
  //   enabled 켜기 · style 'card'(큰 창, 가운데 아래) 또는 'banner'(위쪽 작은 배너) · showSubject 다음 과목 보이기(기본 끔: 시간표를 받아 둔 반만)
  //   설정 메뉴에서 기기마다 바꿀 수 있어요. 점검: ?time=09:42&date=2026-12-02 · ?recess=card|banner|off
  recess: { enabled: true, style: 'card', showSubject: false, phrases: ['물을 마셔요', '화장실에 다녀와요', '기지개를 쭉 펴요', '다음 수업을 준비해요'] },
  // 쉬는 시간 동요 준비 창(js/song-break.js): 「엉덩이 쿵」은 쉬는 시간 끝(수업 시작 전) 동요예요: 수업→수업 사이 쉬는 시간이 끝나기 leadMin 분 전부터 왼쪽 아래에 작은 「동요」 창이 떠요.
  //   누르면 전체 화면으로 재생, 끝나거나 닫으면 사라져요. 아무도 안 눌러도 수업이 시작되고(= 쉬는 시간 종료) afterMin 분 뒤엔 저절로 사라져요.
  //   점심시간·하교·등교·쉬는 날에는 안 떠요. 영상 주소(url)는 비워 둬요: 저작권이 있는 동요 영상은 이 공개 저장소에 올리지 않아요.
  //   → 관리 화면(7189) 「쉬는 시간 동요」 탭에서 주소(유튜브 등)를 넣거나 이 기기에 영상 파일을 넣어요(이 기기에만 저장). 모든 기기에 같은 주소를 쓰려면 아래 url 에 적어도 돼요.
  //   점검: ?song=demo(연습 영상) · ?songphase=ready|playing|expired(그 단계 흉내) · ?time=09:48&date=2026-12-02(시각 흉내: 쉬는 시간 끝 2분 전) · ?song=off
  song: { enabled: true, title: '엉덩이 쿵', url: 'https://www.youtube.com/watch?v=i6eSBXc1Pq0', leadMin: 2, afterMin: 5 },

  // 공부 시간 준비 창(js/study-ready.js): 수업 사이 쉬는 시간이 끝나기 leadMin 분 전부터(기본 1분, 「엉덩이 쿵」 창보다 1분 늦게) 왼쪽 위(엉덩이 쿵 창 바로 위)에
  //   「공부 시간에 해야 할 일」 카드 3장(자리에 앉아요 · 선생님을 보세요 · 책을 펴요)이 떠요. 카드를 누르면 파란 O 가 찍히고, 셋 다 찍으면 정이·무니가 「준비 완료!」 하고 창이 접혀요.
  //   수업이 시작되고 afterMin 분(기본 5분) 뒤엔 아무도 안 눌러도 저절로 사라져요. 점심 앞뒤·등교·하교·쉬는 날(주말·휴업일)에는 엉덩이 쿵 창과 똑같이 안 떠요.
  //   그림·영상: 카드마다 src 를 비워 두면 기본(img/ready/seat|look|book.mp4 + .jpg 영상이 있으면 영상, 없으면 still_*.png 정지 그림에 가벼운 움직임). 주소(https 또는 이 사이트 안 경로)를 적으면 그것을 써요.
  //   기기별 설정은 관리 화면 「공부 시간 준비」 탭(localStorage jm-weather.studyready) — 기기에서 비워 둔 칸은 아래 값을 덮어쓰지 않아요.
  //   점검: ?ready=demo&readyphase=ready|late|expired · ?ready=off · ?time=09:49&date=2026-12-02(쉬는 시간 끝 1분 전)
  studyReady: { enabled: true, leadMin: 1, afterMin: 5, cards: [
    { id: 'seat', title: '자리에 앉아요', src: '' },
    { id: 'look', title: '선생님을 보세요', src: '' },
    { id: 'book', title: '책을 펴요', src: '' }
  ] },

  // 쉬는 시간 할 일 창(js/break-todo.js): 수업 사이 쉬는 시간이 시작되면 바로 왼쪽 위(공부 시간 준비 창과 같은 자리)에
  //   「쉬는 시간에 해야 할 일」 카드 3장(화장실에 가요 · 물 마셔요 · 놀아요)이 떠요. 카드를 누르면 짧은 움직임(영상이 있으면 영상 1번)과 함께 한국어로 말해 줘요.
  //   쉬는 시간이 끝나기 endLeadMin 분 전(기본 2분)에 저절로 사라져요 — 그때부터 「엉덩이 쿵」 창(2분 전)·「공부 시간 준비」 창(1분 전)이 이어져요.
  //   점심 앞뒤·등교·하교·쉬는 날(주말·휴업일)에는 안 떠요(엉덩이 쿵과 같은 규칙).
  //   카드마다 say(말할 문장)를 비우면 카드 글씨를 그대로 말해요. src 를 비우면 기본(img/break/toilet|water|play.mp4 + .jpg 영상이 있으면 영상, 없으면 still_*.png 정지 그림).
  //   기기별 설정은 관리 화면 「쉬는 시간 할 일」 탭(localStorage jm-weather.breaktodo) — 기기에서 비워 둔 칸은 아래 값을 덮어쓰지 않아요.
  //   점검: ?btodo=demo · ?btodo=off · ?time=09:40&date=2026-12-02(쉬는 시간 시작) · ?time=09:48&date=2026-12-02(사라짐 → 엉덩이 쿵)
  breakTodo: { enabled: true, endLeadMin: 2, cards: [
    { id: 'toilet', title: '화장실에 가요', say: '', src: '' },
    { id: 'water', title: '물 마셔요', say: '', src: '' },
    { id: 'play', title: '놀아요', say: '', src: '' }
  ] },

  // 점심시간 양치·청결 영상 창(js/lunch-break.js): 점심시간(시정표 '점심시간' 줄) 동안 화면 위쪽에 「점심시간 N분 남았어요」가 떠 있고,
  //   점심이 끝나기 lastMin 분 전부터(기본 20분 = 후반, 초등은 11:50~12:10) 왼쪽 아래에 「양치·청결 영상」 창이 떠요. 누르면 전체 화면 재생, 끝나면 다음 영상 이어 재생(autoNext), 아무도 안 눌러도 점심시간이 끝나면 사라져요.
  //   영상은 이 저장소에 복사하지 않고 유튜브 주소(영상 ID)만 적어요. 모두 임베드 재생 가능(playableInEmbed)을 2026-12-03 에 확인했어요. 관리 화면 「점심시간 영상」 탭에서 이 기기에만 바꿀 수도 있어요.
  //   cat: brush 양치질 · hands 손 씻기 · rinse 입 헹구기·물 · toilet 화장실 예절 / sec: 영상 길이(초, 표시용)
  //   점검: ?lunch=demo&lunchphase=first|second|expired · ?lunch=off · ?time=11:44&date=2026-12-02
  lunch: { enabled: true, clock: true, lastMin: 20, autoNext: true, videos: [
    { id: 'jaEt8qwrahY', title: '치카치카 양치해요', cat: 'brush', sec: 87 },     // 핑크퐁(인기 동요·동화) 양치송
    { id: 'cmew4NkLZPc', title: '바른 칫솔질 순서', cat: 'brush', sec: 153 },      // 대한구강보건협회 「하니와 함께 하는 바른 잇솔질」
    { id: 'pyoVHOl2rrU', title: '손씻기송', cat: 'hands', sec: 91 },              // 핑크퐁(인기 동요·동화)
    { id: 'wd6XR9Q1IM8', title: '손씻기 6단계', cat: 'hands', sec: 49 },          // 질병관리청 아프지마TV
    { id: '5fbGiX73RiI', title: '꿀꺽 물을 마셔요', cat: 'rinse', sec: 157 },      // 핑크퐁(인기 동요·동화)
    { id: 'u8-w-1XT_FY', title: '화장실 이용 방법과 순서', cat: 'toilet', sec: 83 } // 지학사 티솔루션 통합교과
  ] },

  // 시정표(2026학년도, 학교 문서) — 고치면 네온 간판에 바로 반영돼요. 줄 사이 빈 시간은 '쉬는 시간'.
  // 설정 메뉴 과정 → 어느 표를 쓸지(courseTable), 간판에 붙는 이름(courseLabel). 전공과는 초등 표를 써요.
  // 방과후·돌봄은 보여 주지 않아요. 주말·학사일정의 방학·공휴일·휴업일은 '쉬는 날'.
  bell: {
    courseTable: { '전체': 'elem', '초등': 'elem', '초저': 'elem', '전공': 'elem', '중학': 'mid', '고등': 'mid' },
    courseLabel: { '전체': '', '초등': '초등', '초저': '초저', '전공': '전공과', '중학': '중학', '고등': '고등' },
    labels: { before: '등교 전', break: '쉬는 시간', after: '오늘 수업 끝', off: '쉬는 날' },
    announce: true,             // 시간이 바뀌면 딩동 + 짧은 음성(설정 메뉴의 버튼 소리·음성 안내가 켜져 있을 때만)
    tables: {
      elem: [ // 초등학교·전공과
        { from: '08:40', to: '09:00', label: '등교·조회', kind: 'arrive' },
        { from: '09:00', to: '09:40', label: '1교시' },
        { from: '09:50', to: '10:30', label: '2교시' },
        { from: '10:40', to: '11:20', label: '3교시' },
        { from: '11:20', to: '12:10', label: '점심시간', kind: 'lunch' },
        { from: '12:10', to: '12:50', label: '4교시' },
        { from: '13:00', to: '13:40', label: '5교시' },
        { from: '13:50', to: '14:30', label: '6교시' },
        { from: '14:30', to: '14:40', label: '하교 지도', kind: 'leave', say: '하교 시간이에요. 버스를 타요' } // 14:40 하교버스 출발
      ],
      mid: [ // 중학교·고등학교
        { from: '08:40', to: '09:00', label: '등교·조회', kind: 'arrive' },
        { from: '09:00', to: '09:40', label: '1교시' },
        { from: '09:50', to: '10:30', label: '2교시' },
        { from: '10:40', to: '11:20', label: '3교시' },
        { from: '11:30', to: '12:10', label: '4교시' },
        { from: '12:10', to: '13:00', label: '점심시간', kind: 'lunch' },
        { from: '13:00', to: '13:40', label: '5교시' },
        { from: '13:50', to: '14:30', label: '6교시' },
        { from: '14:30', to: '14:40', label: '하교 지도', kind: 'leave', say: '하교 시간이에요. 버스를 타요' }
      ]
    }
  },

  // 전광판 예시 문구 — 시험(?mock)·둘러보기(?tour=1)에서 소식을 못 받을 때만 보여요('예시' 표시와 함께).
  //   교실(일반 화면)에서는 절대 안 나와요: 못 받으면 '오늘 날짜' 한 줄만(js/app.js fallbackLed).
  ledItems: [
    '{today}이에요',
    '내일은 즐거운 체육대회가 있어요',
    '12월 24일은 방학식이에요'
  ],
  ledIsSample: true,

  // 정이·무니 옷차림(js/mascot-outfit.js): 상황판의 계절·날씨·체감온도에 맞춰 저절로 갈아입어요(약 1초 교차 전환)
  //  ① 계절 = 상황판 날짜(3~5 봄 · 6~8 여름 · 9~11 가을 · 12~2 겨울)  ② 체감온도 → bands(기온 구간)  ③ wear 표(구간 × 계절 옷)
  //  ④ 날씨 덧입기(아래 숫자 기준): 이슬비·비·소나기·장마·폭우·뇌우·눈·진눈깨비·강풍·미세먼지·안개·자외선·폭염·한파·일교차·열대야
  //  점검: 주소 뒤에 ?outfit=season:summer,rain,heavy  /  ?outfit=temp:-3,snow,dust:4  (자세한 글자는 mascot-outfit.js 맨 위) — 끄기: enabled:false
  // 「오늘 뭐 입을까?」(js/dress-up.js) 캐릭터: kids 를 true 로 바꾸면 남학생 율이·여학생 별이도 고를 수 있어요
  //   (그림 img/dressup/chars/manifest.json 이 오면 켜요 — 지금은 정이·무니만). 점검: 주소 뒤에 ?dresskids=1
  dressUp: { kids: true, charDir: 'img/dressup/chars/' },   // kids: 율이·별이(v3 그림) 켜기 — 정이·무니와 4명   // charDir: manifest.json(characters 키 boy·girl 또는 yul·byeol) 이 있는 폴더
  // 「오늘 뭐 입을까?」 마지막 단계: 우비·장화·우산이 필요한지 보는 기준 — hours 지금부터 몇 시간 안 · prob 강수확률(%) 이상 · precipMm 강수량(mm)이 이보다 크면 (지금 비·눈이 오거나 하늘 상태가 비·소나기·눈이어도 「필요」)
  // 하단 바 「날씨」 단추: 'detail' = 날씨 자세히 창(기본) · 'strip' = 예전 시간별 띠
  weatherBarOpens: 'detail',
  sunFlow: 'unified',           // 해·바 「날씨」 → 날씨 자세히와 학습 활동(온도계·바람·날씨 고르기·미세먼지·옷 입기)을 한 틀로: 'unified'(기본) | 'classic'(예전 따로 창) — 주소 ?sunflow=classic 도 돼요
  dressRain: { hours: 2, prob: 40, precipMm: 0 },
  // 「온도계로 하는 학습활동」(js/thermo-activity.js) — 선생님이 한 곳에서 바꾸는 스위치
  //  해·달 아래 알약 온도계, 창밖 보기 온도계, 온도계 공부 큰 온도계를 누르면 열려요. 학생 기록은 이 기기(localStorage jm.level.temp)에만, 이름 없이 저장돼요.
  thermoAct: {
    enabled: true,
    level: 2,                    // 처음 단계(1~6). 톱니(꾹 누르기) → 선생님 설정에서 바꿔요. 이 기기에 저장돼요
    firstMode: '1-na',           // 1단계 낱말: '1-na' = 확실한 날만(23° 이상 더워요 · 8° 이하 추워요 · 사이는 「덥지도 춥지도 않아요」) / '1-ga' = 17° 이상 더워요 · 16° 이하 추워요 (경계는 mascotOutfit.bands 에서만 와요)
    pillNumberFromLevel: 1,      // 알약에 숫자를 보여 주는 단계 — 1이면 모든 단계에서 숫자(7°)를 항상 보임
    extreme: { hot: 33, cold: -10 },   // 체감온도가 이 이상/이하면 활동 대신 안내 그림만(선생님 폰 알림은 아직 화면 표시만)
    passRate: 0.7,               // 하루 '통과' = 도움 없이 맞힌 비율이 이 이상
    suggestDays: 5, suggestPass: 4,    // 최근 5일 중 4일 통과 → 「올려 볼까요?」(제안만, 자동으로 바뀌지 않아요)
    readStep: 10,                // 5단계 숫자 카드 처음 간격(10° → 5° → 1°로 차츰 좁아져요)
    shuffleCards: false          // 2단계 카드 4장: false = 추워요→더워요 차례로 늘 같은 자리 / true = 열 때마다 섞기
  },
  mascotOutfit: {
    enabled: true,
    feelsLike: true,           // 바람(체감온도)·습도(여름 체감온도)를 넣어 계산
    // 체감온도(°C) 'max 이하'이면 그 구간 — 위에서부터 차례로 봐요 (흔한 '기온별 옷차림' 표)
    // ★ 상황판 전체의 기온 기준은 이 표 하나예요(js/temp-bands.js 가 읽어요). 학생 화면 4칸은 이 8구간을 묶어요:
    //    더워요 = warm·hot(23° 이상) · 따뜻해요 = mild(17~22°) · 쌀쌀해요 = brisk·cool(9~16°) · 추워요 = chilly·cold·freezing(8° 이하)
    bands: [
      { max: 0,   key: 'freezing' }, // 0° 이하
      { max: 4,   key: 'cold' },     // 1~4°
      { max: 8,   key: 'chilly' },   // 5~8°
      { max: 11,  key: 'cool' },     // 9~11°
      { max: 16,  key: 'brisk' },    // 12~16°
      { max: 22,  key: 'mild' },     // 17~22°
      { max: 27,  key: 'warm' },     // 23~27°
      { max: 99,  key: 'hot' }       // 28° 이상
    ],
    seasonShift: { spring: 0, summer: 0, autumn: 0, winter: 0 },   // 계절 적응: 값만큼 체감온도에 더해 구간을 골라요(예: winter: -2 → 겨울엔 더 두껍게)
    // ── 기온 구간 × 계절 옷 표 ── 층 이름을 띄어 써요. all = 모든 계절, 계절 칸이 있으면 그 계절에 그 칸을 써요.
    //  층: pants shorts longsleeve tshirt | cardigan windbreaker jumper trench coat padding | scarf scarf_thin gloves earmuffs | fan bottle
    //  (비·눈·마스크·모자·선글라스·핫팩·겉옷 팔에 걸기 등은 아래 날씨 규칙이 알아서 더해요)
    wear: {
      freezing: { all: 'pants longsleeve padding scarf gloves earmuffs' },
      cold:     { all: 'pants longsleeve padding scarf', winter: 'pants longsleeve padding scarf gloves' },
      chilly:   { all: 'pants longsleeve coat scarf', spring: 'pants longsleeve trench', summer: 'pants longsleeve trench', autumn: 'pants longsleeve trench scarf_thin' },
      cool:     { all: 'pants longsleeve jumper', spring: 'pants longsleeve windbreaker', summer: 'pants longsleeve cardigan', autumn: 'pants longsleeve windbreaker scarf_thin', winter: 'pants longsleeve jumper scarf' },
      brisk:    { all: 'pants longsleeve cardigan', autumn: 'pants longsleeve cardigan scarf_thin', winter: 'pants longsleeve jumper' },
      mild:     { all: 'pants longsleeve', summer: 'pants tshirt' },
      warm:     { all: 'pants tshirt', summer: 'shorts tshirt bottle' },
      hot:      { all: 'shorts tshirt fan' }
    },
    // ── 비·눈 ──
    rainMm: 0.1,               // 비 mm/h 이 값 이상이면 우산
    drizzleMm: 0.5,            // 이보다 약하면 이슬비 → 투명 우산(clearUmbrellaForDrizzle)
    bootsMm: 1.5,              // 이 값 이상이면 장화도 신어요
    heavyRainMm: 3,            // 이 값 이상(또는 강한 비·소나기·뇌우 코드)이면 우비 + 장화(+ 우산)
    snowCm: 0.05,              // 눈 cm/h 이 값 이상이면 눈 쌓인 우산 + 장갑 + 털장화
    sleetMaxTemp: 1.5,         // 비가 이 기온(°C) 이하로 오면 진눈깨비(우산 + 털장화 + 장갑)
    sleetMinTemp: -1.5,        //   (이보다 더 추우면 진눈깨비가 아니라 비 그대로 봐요)
    jangma: { from: '06-20', to: '07-31' },   // 장마철(여름·비): 보통 비에도 우비 + 장화
    thunderNoUmbrella: true,   // 뇌우(천둥 번개)에는 우산을 접고 우비만(말로 '건물 안에 있어요' 안내)
    clearUmbrellaForDrizzle: true,
    umbrellaStyle: 'duo',      // 우산 모양: duo(정이 산호 물방울 + 무니 남색 줄무늬) | jeongi | muni
    // ── 바람 ──
    windMs: 8,                 // 바람 m/s(또는 돌풍 windGustMs) 이상이면 목도리가 날려요('더워요' 칸이 아닐 때)
    windGustMs: 13,
    hatWindMs: 10,             // 이 바람이면 모자는 벗어요(날아가요)
    umbrellaWindMs: 14,        // 비 + 이 돌풍이면 우산(뒤집혀요) 대신 우비
    // ── 공기·시야·햇볕·더위·추위 ──
    dustBadGrade: 3,           // 미세먼지 등급 이 값 이상(3 나쁨)이면 마스크, 4(매우나쁨)는 마스크 + 걱정 표정
    pollenMask: false,         // true 면 봄 맑은 날에도 꽃가루 마스크
    fogVisM: 1000,             // 시정(m) 이 값 미만이면 안개 → 눈에 잘 띄는 안전 조끼
    // 모자: 맑은 낮 + 체감온도가 '더워요' 칸(warm·hot)이면 써요(따로 숫자 없음)
    uvRadiation: 650,          // 일사량(W/m²) 이 값 이상 맑은 낮이면 모자 + 선글라스
    heatwaveFeels: 33,         // 체감 33° 이상 = 폭염(땀 + 시원한 음료 + 모자 + 선글라스)
    sweatFeels: 30,            // 체감 30° 이상 = 땀(폭염 아래)
    tropicalNightTemp: 25,     // 여름 밤 기온 25° 이상 = 열대야(부채)
    coldwaveFeels: -10,        // 체감 -10° 이하(또는 기온 coldwaveTemp 이하) = 한파(핫팩 + 털장화 + 덜덜)
    coldwaveTemp: -12,
    icyBootsTemp: -5,          // 겨울 기온 이 값 이하면 빙판길 털장화
    // ── 일교차 ── 시간별 예보로 낮(12~16시)이 지금보다 gapC° 이상 따뜻하면 겉옷을 벗어 팔에, 저녁(~21시)이 gapC° 이상 추워지면 겉옷을 챙겨요
    diurnal: { gapC: 8, dropOuterBands: ['brisk', 'cool'], jacketLayer: 'jacket_arm' },
    debugTemp: { spring: 15, summer: 28, autumn: 14, winter: 1 },   // ?outfit= 에 temp 가 없을 때 계절별 기온
    fadeMs: 1000               // 옷 바꿀 때 교차 전환 시간
  }
};
// 여러 학교(js/school.js · schools/<id>.js): 학교 프로필 값을 위 설정에 덮어써요. 정문(기본) 프로필은 위 값과 같아서 바뀌는 것이 없어요(test/school 시험).
if (window.JMSchool && window.JMSchool.patchConfig) window.JMSchool.patchConfig(window.WEATHER_CONFIG);
