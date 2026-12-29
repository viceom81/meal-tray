# 학교 구분 규칙 (학교 간 데이터·화면이 섞이지 않게)

- 작성: 2026-12-08 · 근거 사고: 사용자 PC 크롬에서 배봉 주소(`?school=baebong`)를 한 번 열었더니, 학교 지정이 없는 정문 앱 창에도 배봉 그림·소식이 떴어요.
- 원인: 모든 학교가 같은 출처(`viceom81.github.io`)라서 `localStorage['jm.school']`(기기에 기억한 학교)이 「주소 없는 접속」까지 덮어썼어요.

## 1. 규칙 (js/school.js `JMSchoolCore.resolveId`)

학교 정하는 순서 — **이 넷뿐**이에요.

1. 주소 `?school=<id>` (알려진 id만, 대소문자 무시)
2. 상황판 안의 창(iframe 등 같은 출처)이면 **부모 창의 학교**
3. **이 탭**에서 이어 온 값(`sessionStorage['jm.school.tab']`) — 단, 같은 출처 페이지에서 넘어온 이동(`document.referrer` 가 같은 출처)일 때만
4. 기본 `jeongmun`

- 기기에 기억하는 값(`localStorage['jm.school']`)은 **읽지도 쓰지도 않아요.** 접속할 때마다 있으면 지워요(옛 오염 자동 복구, 둘러보기 tour 제외).
- 새 탭·새 창(주소 직접 입력)·북마크·홈 화면 아이콘·설치 앱 시작·다른 사이트에서 온 링크는 referrer 가 비거나 다른 출처 → **항상 정문**(배봉은 `?school=baebong` 이 든 주소나 배봉 manifest 의 start_url 로만).
- 정문으로 정해지면 탭 값도 지워요. `?school=jeongmun`(허브·설정 메뉴 「정문 화면으로」)은 정문으로 돌아가는 명시 주소예요.
- 정문(기본)은 저장소·화면·주소를 **하나도 바꾸지 않아요**(`isDefault` 이면 바꿔 끼우기·링크 이어 붙이기·표시 모두 건너뜀).

## 2. 이어지는 길 (다른 학교일 때만, 정문은 해당 없음)

| 길 | 방법 |
|---|---|
| 링크(`<a>`) | 누르기·가운데 클릭·오른쪽 클릭·키 직전에 같은 사이트 안 주소에 `?school=<id>` 를 붙여요(새 탭·주소 복사도 유지) |
| `window.open` | school.js 가 감싸서 같은 사이트 주소에 학교를 붙여요 |
| `location.href=` 등 | `JMSchool.url(주소)` 로 붙임(상황판 app.js·class-plate·bundle·학습지·달력) + 나머지는 3번(같은 탭 + referrer)이 이어요 |
| iframe | 부모 창 규칙(2번). 정문 부모 아래는 정문 |
| 저장소 | 다른 학교면 localStorage·sessionStorage 를 앞말(`jm.sch.<id>:`) 보관함으로 바꿔 끼움 · storage 이벤트도 학교별로 거름 |
| IndexedDB | `jm-weather-calhide`·`jm-weather-calboard`·`jm-weather-song`·`meal-tray`: 다른 학교는 `-<id>` 접미사(정문 이름은 그대로) |
| 서버 | 메시지함·원격 제어는 요청마다 `school` 을 붙이고 서버가 같은 값을 돌려줄 때만 씀 · 통계·방문자 주소는 학교 프로필이 끔 |
| 설치 앱 | 학교별 manifest(`schools/<id>/manifest.webmanifest`, `id`·`start_url` 에 `?school=<id>`). 정문 `weather/manifest.webmanifest` 는 그대로 |
| 화면 표시 | 정문이 아니면 설정 메뉴 맨 위에 「지금 화면: 학교 이름」 + 「정문 화면으로」 단추 |

## 3. 새 학교를 더할 때 체크리스트

1. `weather/schools/<id>.js`·`.json`(같은 내용)·`index.json`, 프로필 `storagePrefix: "jm.sch.<id>:"`, 각 페이지 `<head>` 의 `schools/<id>.js` 한 줄(상황판·급식·급식판·달력·시간표·학습지·특수·바람 학습지).
2. 학교별 `manifest.webmanifest`(`id`·`start_url` = `?school=<id>`) — 정문 manifest 는 건드리지 않아요.
3. 새 IndexedDB·Cache·BroadcastChannel 이름을 만들면 `JMSchool.isDefault` 가 아닐 때 `-<id>` 를 붙이세요(정문 이름은 그대로).
4. 새 localStorage 키는 그냥 쓰면 돼요(앞말 보관함). 단 **school.js 보다 먼저 도는 스크립트**나 school.js 를 안 불러오는 페이지는 앞말이 없으니 쓰지 마세요.
5. 같은 사이트 안으로 이동하는 코드는 `JMSchool.url(...)` 로 감싸거나(없을 수 있으니 `window.JMSchool ?`), 링크·`window.open` 을 쓰세요.
6. 서버(Apps Script) 요청에는 `school` 을 붙이고, 서버가 학교를 구분해 돌려주는지 확인하세요(옛 서버의 정문 값을 다른 학교에 쓰지 않기).
7. 기억 칸(`jm.school`)·`localStorage` 로 학교를 정하는 코드를 **다시 만들지 마세요.** 시험: `node weather/test/school/school.test.mjs`, `python3 weather/test/school/school-isolation.pw.py [--baseline=<정문 스크린샷>]`.
8. 정문 화면 회귀: 변경 전·후 정문 화면 스크린샷이 같아야 해요(시계 칸 제외).
9. **카톡·문자 링크 미리보기**: 미리보기 수집기는 자바스크립트를 안 돌려서 `weather/?school=<id>` 는 늘 「정문학교 상황판」으로 나와요. 학교 입구 페이지 `<id>/index.html`(og 태그 + `../weather/?school=<id>` 로 이동, 예: `baebong/`)를 만들고 `index.json` 그 학교 줄에 `"share": "<id>/"` 를 적어요 → 허브 학교 카드에 「🔗 카톡 공유 주소 복사」 단추가 생겨요. 상황판 주소창의 주소를 복사해 보내면 정문 미리보기가 나와요.

## 4. 아직 섞일 수 있는 곳(남은 위험, 서버·정책은 사용자 결정)

> 숭인초·응암초·정애학교(공동 창고를 쓰는 학교)까지 다시 찾은 목록과 학교마다 자기 집으로 나누는 안은 `docs/school-own-home.md`.

| 곳 | 근거 | 상태 |
|---|---|---|
| 글자 짝꿍 단독 앱 `hangul/` | `hangul/js/app.js`: localStorage `jm-hangul-app.*`·IndexedDB `jm-hangul-app` 에 학교 구분이 없고 school.js 를 안 불러와요 | 같은 브라우저에서 두 학교가 쓰면 꾸러미·사진이 섞여요(기기가 다르면 안 섞임). 단독 도구라 그대로 둠 — 결정 필요 |
| 폰 관리자 앱 `weather/admin/` | school 개념 없음, 메시지함 서버 전체를 관리(관리자 전용) | 관리자 본인 도구라 모든 학교를 보는 게 맞는지 결정 |
| 에이랩 갤러리 | `docs/alab-multischool.md` 설계: 승인 작품은 모든 학교 한 목록(출처 표시) | 의도된 공유. 학교별 숨기기는 프로필 `galleryHide` |
| 허브 `hub/` | 학교 id 로 서버 값을 읽고 씀. 열기 링크는 `?school=<id>` 로 고정(`C.boardUrl`), 로그인 열쇠는 허브 전용 키 | 화면은 학교별. 허브 로그인 = 전체 관리자 |
| 메시지함·원격 제어 서버 | 정문과 배봉이 같은 `…/exec` · 클라이언트가 `school` 을 보내고 응답이 같은 값일 때만 씀(`msgbox.js schoolProbe`·`remote-ctl.js schoolOk`) | 새 서버 코드(Code.gs school 처리) 배포 여부에 달림 — 배포는 사용자 |
| 설치 앱 scope | 정문(`/meal-tray/`)과 배봉이 같은 scope, 앱 id 만 달라요 | 같은 기기에 둘 다 설치하면 링크 열기 앱이 헷갈릴 수 있음(바꾸면 정문 manifest 영향 — 안 바꿈) |
| 서비스워커 캐시 | `jm-board-shell-<판>` 한 칸에 화면 껍데기(html·js·그림)만 | 학교 자료 없음 → 섞임 없음 |
| 상황판 직접 입구 가드 | 급식 첫 화면·급식판·시간표·달력(`calendar/index.html`·`print.html`)은 직접 주소로 오면 `../weather/?via=…` 로 보내요. **2026-12-08 수정**: `?school=<정문이 아닌 값>` 이 있으면 그 값을 그대로 이어요(`&school=<값>`, 모르는 값·한글도). 없음·`jeongmun` 은 예전과 글자 그대로 같은 주소 | 이어진 값이 모르는 학교면 상황판이 「학교를 찾을 수 없어요」 안내만 보여요(원칙 3). 규칙은 school-guard **G4**(아래 6장)가 지켜 봐요 |
| 급식 `abacus` 카운터 | `index.html` NS | 이번에 다른 학교는 `-<id>` 접미사로 분리 |

## 5. 닫힌 실패 + 즉시 고장 신고 (failclosed, 2026-12-08)
정문이 아닌 학교는 값(학교 코드·좌표·서버·시간표 종류 등)을 못 읽어도 **정문 값으로 돌아가지 않아요**. 그 칸만 「확인 못 함」(식판·시간표·달력·소식·날씨 등)이 되고 나머지 화면은 그대로예요. 정문은 자기 기본값을 그대로 쓰고, 정말 고장일 때만 신고해요(정상이면 요청·화면·신고 0).
- **신고 길**: 기존 「앱 의견」 길(`msgFeedback`, 앱 이름 「고장신고」, 종류 bug). 관리자 서버 주소는 정문 프로필 `servers.msgApiUrl`에서 읽어요(코드에 박지 않음). 서버 쪽 메일 알림·앱 아이콘 배지·허브 학교별 집계를 그대로 써요(허브 받은 편지함 위에 「🚨 고장 신고 N건」 띠).
- **보내는 값**: 학교 id·칸·오류 코드·시각·주소의 학교 지정·기기 종류만. 이름·PIN·열쇠·학생 정보 없음.
- **폭주 방지·끊김**: 같은 고장은 1시간에 한 번(`학교|칸|코드`), 기기 하루 8건, 보내는 간격 61초, 인터넷이 없으면 기기에 보관(5건·3일) 후 연결되면 자동으로 다시 보내요. 서버 응답이 `ok:true`일 때만 「보냄」으로 기록해요. 신고가 실패해도 화면은 멈추지 않아요.
- **한 번에 여러 개**: 열 때 발견한 문제는 한 건으로 묶어(제목 `+N`, 본문 「함께 발견」) 보내요.
- **점검**: `tools/school-guard`의 G2(정문 값이 다른 학교로 새는 길 정적 검사 — 허용 목록 `allow` 에 근거 필수), G3(학교 프로필에 칸마다 필요한 값이 있는지). 시험: `weather/test/school/failclosed.pw.py [--old=<고치기 전 폴더>]`.
- **한계**: 정문 프로필까지 못 읽으면 `WEATHER_CONFIG`의 같은 서버 주소를 써요(둘 다 없으면 신고가 기기에 보관되어 나중에 가요). 서버는 학교가 빠진 요청을 정문 것으로 보는 기본값(`HUB_DEFAULT`)이 남아 있어요(서버 배포가 필요한 제안 사항).

## 6. 입구 페이지의 이동 코드 규칙 (school-guard G4, 2026-12-08)

상황판을 거치지 않고 열린 입구 페이지가 `../weather/` 로 되돌려 보낼 때 `?school=` 를 떨어뜨리면 배봉초·모르는 값도 정문 상황판으로 열려요. 그래서:

- **한 곳 규칙**: 이음 함수 `carry(L.search)` 한 개를 모든 입구 `<head>` 맨 위 「상황판 거쳐 오기」 script 안에 **같은 글**로 둬요(학교 구분 코드 `school.js` 보다 먼저 돌아야 해서 따로 파일로 빼지 않고 인라인 — 추가 요청·로딩 순서 의존이 없어요). 글은 `tools/school-guard/rules.json` 의 `entryCarry.canonical` 이 기준이에요.
- **동작**: `?school=` 가 없거나 비었거나 `jeongmun`(대소문자·공백 무시, school.js 와 같은 판정)이면 `''` → 이동 주소는 예전과 똑같이 `…/?via=<이름>`. 그 밖의 값은 **받은 글자 그대로**(다시 인코딩하지 않음) `&school=<값>` 을 붙여요. 여러 개면 첫 값(school.js 의 `URLSearchParams.get` 과 같아요).
- **새 입구를 더할 때**: 기존 입구(예: `tray/index.html`)의 첫 script 를 그대로 복사하고 `VIA`·`HOME` 만 바꿔요. 이음 없이 `weather/` 로 보내는 코드를 넣으면 `node tools/school-guard/guard.mjs` 의 **G4 가 실패**하고 파일·줄을 알려 줘요(입구 목록은 적지 않고 저장소에서 「weather/ 로 이동시키는 코드」를 찾아요. `<meta refresh>` 는 이을 수 없어서 실패). 이동 주소를 `JMSchool.url(…)` 로 만드는 페이지는 통과.
- **알려진 예외**(`entryCarry.skip`, 이유가 적혀 있고 G4 가 「주의」로 계속 보여 줘요): 글자 짝꿍 단독 앱 `hangul/js/app.js`(학교 구분 기능 없는 별개 앱), `weather/js/tour-guard.js`(둘러보기 끝내기 주소).
- 시험: `node --test tools/school-guard/test/entry-carry.test.mjs`(실제 입구 코드를 꺼내 돌려 보는 표 시험 + G2 규칙), `python3 weather/test/school/entry-carry.pw.py <출력폴더> [--compare=<수정 전 matrix.json>]`(입구 × 학교 지정 최종 주소·화면·픽셀 표).
