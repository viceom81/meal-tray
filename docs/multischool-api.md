# 여러 학교 상황판 — 「학교 프로필 약속」 (multischool API)

- 작성: 2026-12-07 · A팀(학교 프로필 기반 + 배봉초 상황판) · 읽는 팀: B팀(통합 관리 `hub/`), C팀(배봉초 배경 그림)
- 근거: `docs/baebong-plan.md` 1단계(4-1~4-4)
- 원칙: **같은 코드 하나**, 학교마다 다른 값은 **학교 프로필 하나**에만. 정문(기본)은 지금과 100% 같게.
- ※ 공개 저장소예요. 프로필에 학생·교사 이름, 비밀번호·PIN·관리 키패드 번호, 연락처, 회의 주소를 적지 않아요.

---

## 1. 파일 위치

| 파일 | 누가 읽나 | 내용 |
|---|---|---|
| `weather/schools/<id>.js` | 상황판·급식판·달력·시간표·학습지(빌드 없이 `<script>` 로) | `window.JM_SCHOOLS = window.JM_SCHOOLS \|\| {}; window.JM_SCHOOLS['<id>'] = { …프로필… };` |
| `weather/schools/<id>.json` | 허브(B팀)·도구 | 위와 **같은 내용**의 JSON 사본(`.js` 를 고치면 같이 고침 — node 시험이 둘이 같은지 확인) |
| `weather/schools/index.json` | 허브(B팀) | 학교 목록 `{ "schools": [{ "id": "jeongmun", "name": "…", "short": "…" }, …], "default": "jeongmun" }` |
| `weather/js/school.js` | 모든 페이지 | 학교 고르기 + 전역 `window.JMSchool` + 학교별 저장 앞말 |
| `weather/schools/<id>/manifest.webmanifest` · `icon/` | 상황판(학교별 설치 이름·아이콘) | 정문은 기존 `weather/manifest.webmanifest` 그대로 |
| `weather/schools/<id>/scene.json` | 상황판(app.js) | 학교 장면 목록 — 정문 `img/scene/scene.json` 과 같은 모양(todPlates·dustlight·neon…) + `plateMap`. 없는 칸은 정문 값(정문 앞모습·교표·창 불빛은 빼요) |
| `weather/schools/<id>/img/` | C팀 | 학교 배경 그림(배봉: `engine/plate_{clear,cloudy,night,snow}.webp` · `wide_` · `tall_`, docs/baebong-scene.md) |
| `weather/schools/neutral/` | 상황판 | 학교 무관 「메뉴」 표지판(정이·무니 자리) · 투명 한 점 |
| `baebong/index.html` | 짧은 주소 | `…/meal-tray/baebong/` → 배봉 기억 + 상황판으로 |

학교 id: 영문 소문자. 지금 `jeongmun`(서울정문학교, 기본), `baebong`(서울배봉초등학교).

불러오는 차례(각 페이지 `<head>`, 상황판·급식(루트)·급식판·달력·달력 인쇄·시간표·학습지): `tour-guard.js` → `schools/jeongmun.js` → `schools/baebong.js` → `js/school.js` → (상황판) `config.js` …
새 학교를 더할 때: `schools/<id>.js`·`.json` 을 만들고 위 페이지들에 `<script src="…schools/<id>.js">` 한 줄씩 더해요(school.js 는 `window.JM_SCHOOLS` 에 있는 학교만 알아요).
→ 다른 스크립트가 돌기 전에 학교가 정해지고, `config.js` 맨 끝에서 프로필 값이 `WEATHER_CONFIG` 에 덮어써져요.

## 2. 학교 고르기 (우선순위)

1. 주소 `?school=<id>` (알려진 id 일 때만) → 그 기기에 기억(`localStorage['jm.school']`, 앞말 없는 공용 칸)
2. 상황판 안의 창(iframe, 같은 주소): 부모 창의 `JMSchool.id`
3. 기기에 기억한 값 `localStorage['jm.school']`
4. 기본 `jeongmun`

`?school=jeongmun` 으로 열면 기억이 정문으로 돌아가요. 짧은 주소 `…/meal-tray/baebong/` = 배봉초를 기억시키고 상황판(`weather/?school=baebong`)으로 넘겨요.

## 3. 프로필 필드

```jsonc
{
  "id": "baebong",
  "v": 1,                                  // 프로필 형식 판
  "name": "서울배봉초등학교",               // 정식 이름(창 제목·학습지)
  "short": "배봉초",                        // 짧은 이름(상황판 이름 「배봉초 상황판」)
  "boardName": "배봉초 상황판",             // 창 제목·설치 이름 앞쪽
  "atpt": "B10",                           // 나이스 시도교육청 코드
  "code": "7021095",                       // 나이스 표준학교코드
  "level": "els",                          // 나이스 시간표 종류: 'els'(초) | 'mis'(중) | 'his'(고) | 'sps'(특수학교)
  "courses": ["초등"],                      // 화면 과정 고르기에 보일 과정(정문: 초등·중학·고등·전공과)
  "address": "서울특별시 동대문구 사가정로 193",
  "place": "서울 동대문구",                 // 학습지 장소 글자
  "lat": 37.0, "lon": 127.0,               // 날씨 좌표
  "kma": { "nx": 61, "ny": 127 },          // 기상청 격자(null 이면 코드가 좌표로 자동 계산)
  "airStation": "동대문구",                 // 에어코리아 측정소
  "bell": {                                // 시정표(config.js bell 과 같은 모양). null 이면 config 기본(정문)
    "courseTable": { "전체": "high", "초등": "high", "초저": "low" },   // 설정 메뉴 「과정」 값 → 표 이름
    "courseLabel": { "전체": "", "초등": "", "초저": "" },
    "courseOptions": [{ "v": "초등", "t": "4~6학년" }, { "v": "초저", "t": "1~3학년" }],   // 설정 메뉴 「학년군」 칸(있으면 과정 대신)
    "gradeGroup": { "1": "low", "2": "low", "3": "low", "4": "high", "5": "high", "6": "high" },  // 시간표(우리 반 학년) → 표
    "tables": { "low": [ … ], "high": [ { "from": "09:00", "to": "09:40", "label": "1교시" }, … ] },
    "dayLast": { "low": { "1": 5, "2": 6, "3": 5, "4": 5, "5": 5 }, "high": { … } },   // 요일(1 월~5 금)별 마지막 교시 → bell.js 가 그 교시까지 + 「하교」
    "suggest": "low",                      // (선택) 「시정표 설정」 창이 「우리 교실」로 먼저 골라 둘 표 이름 — 선생님이 저장해야 반영(docs/bell-set.md)
    "leave": { "min": 10, "label": "하교", "say": "…" },
    "special": { "20261224": { "last": 4, "name": "겨울방학식" } }   // 그날만 마지막 교시(점심이 그 교시 끝에 붙어 있으면 남겨요)
  },
  "offDays": [["2026-12-25", "2027-02-01"], ["2027-02-13", "2027-02-28"]],   // 서버 확인 시각표 방학(pollPlan.offDays)
  "character": "neutral",                  // 'jeongmun'(정이·무니) | 'neutral'(학교 무관 — 정이·무니 숨김)
  "scene": {                               // 배경(scene.json 이 없고 img.day 도 없으면 중립 배경 = CSS 하늘·땅)
    "json": "schools/baebong/scene.json",  // 학교 장면 목록(위 1장)
    "img": { "day": "", "night": "", "dusk": "" },   // (scene.json 대신) 한 장씩 — weather/ 기준 경로
    "horizon": 0.455,                      // 하늘 비율(참고)
    "roof": [[0, 403], …, [1599, 525]],    // 지붕선(그림 좌표 1600×1000) → 환경 엔진 하늘 띠·구름 clip
    "layout": { "led": { "left": 140, "top": 914, "width": 1580 }, "suggestBox": { "x": 1300, "y": 730 }, "hideGalleryDoor": true },
    "credit": ""                           // 그림 출처·허락 메모(이름 없이)
  },
  "features": { … 아래 4장 … },
  "servers": {                             // 서버 주소(공개돼도 되는 …/exec 만). 빈 값 = 그 기능 서버 없음
    "msgApiUrl": "",                       // 메시지함(=원격 제어·에이랩 올리기 같은 서버)
    "statsUrl": "",                        // 반별 사용 통계
    "visitorsUrl": "",                     // 방문자 수
    "controlUrl": "",                      // 원격 제어(비우면 msgApiUrl)
    "galleryBase": "https://viceom81.github.io/jm-gallery/",
    "galleryBackend": ""                   // 에이랩 올리기(비우면 올리기 없음)
  },
  "storagePrefix": "jm.sch.baebong:",      // 기기 저장 앞말(정문은 "" = 지금 그대로)
  "theme": { "accent": "#2E7D32", "boardBg": "#cfe3ee" },
  "openchatUrl": "https://open.kakao.com/o/sm3JMk0i",   // 의견 보내기(오픈채팅 「지구별 LAB」)
  "msgboxSchool": "baebong",               // 메시지함 서버에 붙여 보내는 학교 값(4-2 참고)
  "check": ["lat", "lon", "bell"]          // 「확인 필요」 값 목록(허브가 노란 표시)
}
```

## 4. features (기능 켜기 목록)

`true` = 켬, `false` = 끔. 프로필에 없는 이름은 **켬**(정문 기본 동작)으로 봐요 — 단, 아래 「정문 전용」 표시는 `character !== 'jeongmun'` 이면 없을 때 **끔**.

| 이름 | 뜻 | 정문 | 배봉초(1단계) |
|---|---|---|---|
| `weather` | 날씨(Open-Meteo) | true | true |
| `dust` | 미세먼지 | true | true |
| `meal` | 오늘의 급식(나이스 메뉴) | true | true |
| `tray` | 급식판 차리기 | true | true |
| `trayPhotoGen` | 급식 사진 새로 만들기(비용) | (관리 화면) | false |
| `calendar` | 큰 달력·학사일정 | true | true |
| `timetable` | 우리 반 시간표(나이스) | true | true (`level` 로 elsTimetable) |
| `dayopen` | 하루 열기 | true | true |
| `daily` | 하루 일과(시간표 창의 일과) | true | true |
| `gallery` | 에이랩 보기 | true | true |
| `galleryUpload` | 에이랩 올리기 | true | true (올린 학교 이름표를 붙여 메시지함 서버로 보내요. 정문이 아닌 학교는 「수업」·「업무」 두 줄) |
| `msgbox` | 메시지함 | true | true (학교별 나눔, 4-2) |
| `remote` | 원격 제어(폰 관리자 앱·허브) | true | true (허브 연동 — 서버가 `school` 을 돌려준 뒤부터 원격 값을 써요. 옛 서버의 정문 값은 쓰지 않음) |
| `stats` | 반별 사용 통계 보내기 | true | false |
| `visitors` | 방문자 수 | true | false |
| `jmNews` | 정문 소식(선생님 안내 시트 + 정문 행사 문구 staticItems) — 정문 전용 | true | false |
| `eventBroadcast` | 행사 방송 안내판·오늘의 특별 안내판 — 정문 전용 | true | false |
| `suggest` | 건의함(패들렛) — 정문 전용 | true | false |
| `hangul` | 글자 짝꿍 | true | true |
| `worksheets` | 학습지(날짜·날씨·옷차림·바람·글자 짝꿍) | true | true |
| `mascot` | 정이·무니 표시 — 정문 전용 | true | false |
| `busPhrase` | 하교 「버스를 타요」 문구 — 정문 전용 | true | false |
| `devnote` | 개발자 노트(메시지함 서버) | true | false |

- 학교 화면 표시: `<html data-school="baebong" class="jm-school-other jm-no-mascot jm-off-<끈 기능>… jm-scene-school|jm-scene-neutral">` — 끈 기능의 화면 조각(방문자 수 알약·행사 방송 줄·정문 소식 학생/교사 칸·통계 단추 등)은 이 표시로 숨겨요.
- 정이·무니 없는 학교: 장면 속 정이·무니 자리에 「메뉴」 표지판(`schools/neutral/menu.svg`), `img/mascot/`·`img/people/` 그림은 숨김, 옷 입히기는 율이·별이만.
- 화면 글자 「서울정문학교」「정문학교 상황판」「정문 소식」은 `JMSchool.title()` 로 학교 이름·「학교 소식」으로(처음 HTML + 나중에 그려지는 창).

## 4-1. 원격 덮어쓰기 (통합 관리에서 기능 켜고 끄기)

- 서버: 메시지함 Apps Script(`servers.msgApiUrl`, 정문 계정)에 **학교별 설정 행**을 둬요 — **B팀 설계**.
  상황판이 서버를 확인할 때(원격 제어 `ctlGet`·메시지함 확인) 응답에 `school: { id, features: {…}, rev, at }` 같은 덩어리를 실어 주면 돼요.
- 받는 길(구현됨, docs/hub.md 4장): 정문이 아닌 학교는 **원격 제어를 꺼 둬도** `remote-ctl.js` 가 `ctlGet` 에 `school`·지난 `srev`·`dev`(기기 무작위 표시 12자, `jm-weather.ctl.dev`)를 붙여 서버를 확인하고, 응답 `j.school`(객체)을 `JMSchool.applyRemote(j.school)` 에 넘겨요. 원격 제어 값(`c`)은 `features.remote` 가 켜졌을 때만 써요. 정문은 `school` 을 보내지 않아요(예전과 같음).
- 상황판(A팀)은 받는 쪽 훅만: **`JMSchool.applyRemote(obj)`**
  - `obj = { id?: '<학교 id>', features?: { 이름: true|false }, rev?: number|string, at?: number }`
  - `obj.id` 가 있고 지금 학교와 다르면 무시. `features` 의 **true/false 값만** 받아 프로필 값을 덮어써요(모르는 이름도 받아요, true/false 아닌 값은 버림).
  - 기기에 `jm.school.remote` 로 보관(학교 앞말 안) → 다음에 열 때도 바로 적용. `rev` 가 같으면 아무 일도 안 해요.
  - `bell`·`offDays`·`notice`(허브 학교 설정)도 같이 받아 보관해요: 시정표·방학은 떠 있는 상황판에 바로(bell.js·서버 확인 시각표가 같은 설정을 읽음), 한 줄 공지(`{text, until}`)는 전광판 맨 앞(`JMSchool.noticeText()`, until 날까지). `replace:true` 에서 `null` 칸 = 프로필 값.
  - 바뀌면 `window` 에 `jm-school-change` 이벤트(`detail: { features, changed: [이름…] }`). 큰 변화(창 구조)는 새로고침해야 반영될 수 있어요.
  - 덮어쓰기를 지우려면 `JMSchool.applyRemote({ features: null })`.
- 병합 차례: **프로필 features < 원격 덮어쓰기 < 주소 시험값**(`?feat=이름:off,이름:on`, 그 탭만).

## 4-2. 메시지함 학교 나누기

- 배봉초도 정문 메시지함 서버(`suggestBox.msgApiUrl`)를 같이 써요. 모든 요청에 **`school: '<msgboxSchool>'`** 필드를 붙여요(정문은 붙이지 않음 = 지금 그대로).
- 서버(B팀 Code.gs)는 `school` 이 있으면 그 학교 받은편지함·사용자만 다루고, 응답에 `school: '<같은 값>'` 을 돌려줘요.
- 응답에 `school` 이 없으면(서버가 아직 모름) 상황판은 **「배봉초 메시지함 준비 중」** 으로만 보이고 아무것도 보내지 않아요(정문 받은편지함에 섞이지 않게).
  - 구현: 켤 때·처음 쓰기 전에 읽기 전용 `msgMine` 으로 한 번 확인(`school` 이 같이 오면 통과). 확인 전에는 `msgHello`·`msgSend`·관리자 로그인을 보내지 않아요. `msg(Hello|Send|Mine|Read|Feedback)` 응답마다 다시 확인.
  - 개발자 노트(`noteList`)는 `features.devnote` 가 꺼진 학교에서 부르지 않아요. 시험: `?mockmsg`(시험 서버는 학교를 아는 서버처럼) · `?mockmsg&mockschool-old`(옛 서버 흉내).

## 5. 전역 API — `window.JMSchool`

| 이름 | 뜻 |
|---|---|
| `JMSchool.id` | 지금 학교 id |
| `JMSchool.profile` | 지금 학교 프로필(읽기용, features 는 병합된 값) |
| `JMSchool.isDefault` | 정문(기본)인가 |
| `JMSchool.has(name)` | 기능이 켜졌나(4장 규칙 + 원격 덮어쓰기) |
| `JMSchool.get(path, fallback)` | 프로필 값 읽기, 점 경로(`'kma.nx'`, `'servers.msgApiUrl'`) |
| `JMSchool.storageKey(k)` | 진짜 저장소에 쓸 이름(정문 `k`, 배봉 `'jm.sch.baebong:' + k`) |
| `JMSchool.applyRemote(obj)` | 원격 덮어쓰기(4-1) |
| `JMSchool.list()` | 알려진 학교 `[{ id, name, short }]` |
| `JMSchool.select(id)` | 기억값 바꾸고 새로고침 |

### 학교별 저장(앞말)
- 정문(기본): 아무것도 바꾸지 않아요(지금 저장값 그대로).
- 다른 학교: `school.js` 가 이 탭의 `localStorage`·`sessionStorage` 를 **앞말 붙인 보관함**으로 바꿔 끼워요(둘러보기 `tour-guard.js` 와 같은 방식).
  모든 기존 코드는 그대로 `localStorage.getItem('jm-weather.tt.class')` 처럼 쓰지만 실제로는 `jm.sch.baebong:jm-weather.tt.class` 에 저장돼요 → 반 설정·하루 열기·통계·메시지함 사용자·레벨 설정 등 **모든 키가 학교별**.
  예외(공용 칸): `jm.school`(기억한 학교). 둘러보기 탭은 이미 따로 보관함이라 바꿔 끼우지 않아요.
- IndexedDB(달력 숨김·동요 파일·급식 사진)는 학교 구분 없음(기기 안 자료, 2단계에서 검토).

## 6. 관리 키패드 번호

- 배봉초는 **기본 번호가 없어요**. 처음 관리 화면을 열 때 그 기기에서 새 번호(숫자 4~12자리, 두 번 넣기)를 정해요. 저장은 `SHA-256(무작위 소금:번호)` 만 기기(학교 앞말 안, `jm-weather.admin.localPin`)에. 정문 서버 비밀번호(ADMIN_PIN)로는 배봉 관리 화면에 들어가지 않아요. 공개 코드에 번호를 적지 않아요. 잊으면 그 기기 저장값(앞말 `jm.sch.baebong:` 의 그 칸)을 지우고 다시 정해요.

## 7. 시험

- `node weather/test/school/school.test.mjs` — 학교 고르기 우선순위·저장 앞말·features·원격 병합·정문 config 회귀 없음·배봉 설정·요일별 시정표·.js=.json·브라우저 흉내
- `python3 weather/test/school/baebong-board.pw.py [폴더] [--quick]` — 4개 화면 크기에서 배봉 창 열기·정이·무니/정문 글자 없음·나이스 코드·메시지함 준비 중·정문 그대로
