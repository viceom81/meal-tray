# 지구별 LAB 통합 관리(허브) — `hub/`

- 작성: 2026-12-07 · B팀 · 주소: **https://jigu-lab.pages.dev/** (관리자 전용, 상황판에서 링크하지 않음)
- 읽을 문서: `docs/multischool-api.md`(A팀 학교 프로필 약속) · `docs/baebong-plan.md`

## 0. 집(주소)을 따로 둔 까닭 (2026-12-25)

예전 집 `viceom81.github.io/meal-tray/hub/` 와 앱 틀 `/lab-hub/` 는 정문 상황판과 **앞 주소가 같았어요**. 정문 앱의 구역이 `/meal-tray/` 전체라서, 통합 관리를 열어도 정문 상황판 창이 가로채는 일이 되풀이됐어요. 그래서 앞 주소부터 다른 클라우드플레어 `jigu-lab.pages.dev` 로 옮겼어요. 브라우저는 앞 주소가 다르면 다른 앱으로 봐요.

| 무엇 | 어떻게 |
|---|---|
| 원본 코드 | 그대로 `hub/`. `tools/lab-home/build.mjs` 가 새 집 모양으로 옮겨 담아요 |
| 올리기 | **저절로**. PR 이 합쳐질 때마다, 창고로 새 기능을 보내거나 학교 집을 올린 뒤, 날마다 아침 5시 40분쯤 「통합 관리 최신으로」(`.github/workflows/lab-home.yml`)가 돌아요. 브랜치를 미리 올려 볼 때만 「상황판 창고 보내기 → 통합 관리 집 올리기」를 써요 |
| 어느 집인지 | `hub/js/place.js`. 옛 집에서 열면 「이사했어요」 안내만 나와요 |
| 학교 목록 | 지금 자리 학교(정문·배봉초)는 `weather/schools/index.json`, 공동 창고 학교는 `tools/store/schools.mjs`. 어느 쪽이든 학교를 더해 합치면 첫 화면·구조도·연결표에 저절로 나와요 |
| 점검 자료 | 새 집을 올릴 때 `tools/lab-home/fresh.sh` 가 새로 만들어 `data/` 에 담아요(main 에는 안 올려요) |
| 정문 승인값 | 선생님이 합친 PR 은 저절로 승인(`tools/hub-health/auto-approve.mjs`). PR 없이 바뀐 파일은 「고장」으로 남아요 |
| Claude에게 맡기기 | 고장·주의 칸의 단추(`hub/js/fix.js`). 내 Claude(`claude.ai/code`)가 새 창에서 열리고 점검 내용이 미리 적혀 있어요. 보내기는 선생님이 눌러요 |
| 로그인·메시지·설정 | 예전과 같은 메시지함 서버. 주소가 달라서 PIN 은 새 집에서 한 번 다시 넣어요 |

아직 없는 것: 학교가 저장한 설정을 승인하는 화면, 화면 안에서 바로 새 기능 보내기(지금은 GitHub 로 넘어가서 눌러요).

## 1. 무엇인가

여러 학교 상황판을 한 곳에서 관리하는 **홈페이지(PC·전자칠판)** 와 **폰 앱(설치형 PWA)**. 같은 코드 하나가 화면 크기에 맞춰 바뀌어요.

| 화면 | 하는 일 |
|---|---|
| 학교 `#/` | 특수학교용·특수학급용 두 갈래. 카드: 그림·이름·최근 확인·안 읽은 메시지/의견·공지·확인할 설정 수, 관리·상황판 열기. 새 집에서는 시범학교 두 곳도 보여요 |
| 새 기능 보내기 `#/new` | 시범학교 열기 → GitHub 에서 모두에게 보내기·되돌리기 |
| 학교 상세 `#/s/<id>/<칸>` | 개요(프로필·관리자 메모) · 기능(켜고 끄기) · 시정표·방학 · 보내기 · 메시지함 · 통계(지금은 정문만) · 버전(지금 배포 번호·안정판 메모) |
| 공지 보내기 `#/send` | 여러 학교에 한 번에: 상황판 공지 한 줄 · 새로고침/강제 다시 열기 · 소리 · 쉬는 시간 창 · 메시지함 전체 공지 |
| 메시지함 `#/inbox` | 모든 학교 받은편지함·앱 의견(학교 거르기, 읽음·답장·지우기) |
| 학교 더하기 `#/add` | 나이스 학교 검색(키 없이) → 확인·고치기 → `weather/schools/<id>.json`·`.js`·`index.json`·`manifest.webmanifest` 내용 복사/내려받기(저장소에 직접 쓰지 않음) |
| 정보 `#/about` | 로그인 만료·로그아웃·앱 설치·서버 배포 방법 |

## 2. 왜 새 앱인가(폰 관리자 앱 `weather/admin/` 를 넓히지 않은 이유)

- `weather/admin/` 은 정문 전용 화면(에이랩 승인·전광판·행사 자료)이 많고, 서비스 워커 범위도 `weather/admin/` 이에요. 학교 선택을 끼워 넣으면 정문 교실에서 매일 쓰는 앱을 크게 고쳐야 해요.
- 허브는 **같은 서버·같은 로그인 방식**(메시지함 `msgLogin` 열쇠)을 쓰는 따로 된 앱이라, 정문 관리자 앱은 **한 줄도 안 바꿨어요**. 정문 전용 일은 「정보」에서 정문 관리자 앱으로 넘어가요.

## 3. 저장 구조

| 무엇 | 어디 | 누가 바꿈 |
|---|---|---|
| 학교 기본값(이름·코드·좌표·시정표·features…) | 저장소 `weather/schools/<id>.json`·`.js` (A팀) | 개발자(파일) |
| 관리자가 바꾸는 값(기능 스위치·시정표·방학·공지·안정판·메모) | 메시지함 Apps Script 시트 탭 **「학교설정」**(school · key · value(JSON) · updatedAt) | 허브(`hubSet`·`hubSend`) |
| 보드로 보낼 값(features·bell·offDays·notice) | 스크립트 속성 `HUB_PUB__<학교>` + 캐시 6시간 (시트를 읽지 않게) | 서버가 저절로 |
| 원격 제어(소리·쉬는 시간 창·새로고침) | 정문 `CTL_STATE`(예전 그대로) · 다른 학교 `CTL_STATE__<학교>` | 허브·폰 관리자 앱 |
| 메시지·사용자·앱 의견 | 기존 탭 끝에 **「학교」 칸**(비면 `jeongmun`) | 보드·허브 |

시트를 손으로 고쳤으면 Apps Script 편집기에서 `hubRebuildAll()` 을 한 번 실행해요.

## 4. 서버 동작(`weather/notices-backend/Code.gs` 「통합 관리 허브」 절)

모두 POST, 관리자 열쇠 `atk`(=`msgLogin` 으로 받음) 필수. PIN 만으로는 안 돼요.

| 동작 | 본문 | 답 |
|---|---|---|
| `hubList` | `{atk, schools?:[id…]}` | `{ok, v:1, schools:[{id, srev, at, keys, notice, stable, memo, seen:{last,n1h,n24}, ctl:{rev,at}, msg:{total,unread}, fb:{total,unread}}]}` |
| `hubGet` | `{atk, school}` | `{ok, school, srev, at, set:{…}, upd:{키: 시각}, ctl:{rev,at,c}, seen}` |
| `hubSet` | `{atk, school, set:{키: 값\|null}}` | hubGet 과 같음. 허용 키 `features bell offDays notice stable memo`, 하나라도 틀리면 통째로 거절, `null` = 지우기(프로필 값으로) |
| `hubSend` | `{atk, schools:[…], ctl?, notice?: {text,until}\|null, msg?}` | `{ok, sent:[{school, rev?, srev?, msgId?}]}` — 먼저 모두 검사한 뒤 씀 |

한도: `hubSet`·`hubSend` 합쳐 1분 30번. 값 크기: 키 하나 6000자, 학교 덩어리 8500자.

### 보드가 받는 방법(A팀 받는 쪽, 약속 4-1)

```
POST {action:'ctlGet', school:'baebong', rev:<지난 rev>, srev:<지난 school.rev>, dev:<기기 표시>}
→ {ok, rev, at, c, school:{id, rev, at, replace:true, features|null, bell|null, offDays|null, notice|null}}   또는 {ok, same:true}
```
- 보드는 `JMSchool.applyRemote(j.school)` 를 그대로 부르면 돼요(`replace:true` → 허브에서 지운 기능은 프로필 값으로). `bell`·`offDays`·`notice` 는 A팀이 받아 쓰는 것을 더해야 보여요.
- `school` 을 안 보내는 보드(지금 정문)는 **예전과 똑같은 답**(`{ok,rev,at,c}`)을 받아요.
- `dev`(기기가 만든 무작위 표시)를 보내면 허브 「최근 확인 기기 수」가 세져요. 서버는 해시 8자만 캐시에 두고 시트에는 안 써요.

### 메시지함 학교 나누기(약속 4-2)

`msgHello·msgSend·msgMine·msgRead·msgFeedback` 에 `school` 을 보내면 답에 같은 `school` 을 돌려줘요. 다른 학교로 등록된 기기는 없는 사용자로 봐요. 전체 공지는 같은 학교 기기에만 보여요. 폰 관리자 앱(학교 안 보냄)은 모든 글을 보고, 전체 공지는 정문으로 가요.

## 5. 보안·개인정보

- 로그인 전에는 잠금 화면만(학교 프로필도 안 불러옴). 모든 자료는 서버가 열쇠를 확인한 뒤에만.
- PIN 은 코드·기기 어디에도 저장하지 않아요. 열쇠만: 「이 기기 기억(30일)」 → localStorage(최대 30일), 끄면 이 탭만. 로그아웃하면 지우고 서버에도 폐기.
- `meta robots noindex`, CSP(`script-src 'self'`, 서버는 Apps Script·나이스만), 상황판·에이랩·첫 화면 메뉴에서 링크하지 않음(시험이 확인).
- 학생 정보 없음. 통계는 반 이름·기기 수만, 최근 확인은 기기 해시만.

## 6. 처음 한 번: 서버 새 버전 배포(사용자가 할 일)

1. 메시지함 시트 → 확장 프로그램 → Apps Script
2. `Code.gs` 를 저장소 최신 파일로 통째로 바꾸고 저장
3. 배포 → 배포 관리 → 연필 → 버전 「새 버전」 → 배포(웹 앱 주소 그대로)
4. 허브 새로고침 → 위에 「✅ 서버 연결」

배포 전에는 허브가 「서버 업데이트 필요」 띠를 띄우고 **읽기 전용**(메시지·통계·정문 원격 값 보기)으로 동작해요.

## 7. 시험

| 명령 | 내용 |
|---|---|
| `node hub/test/server.test.mjs` | Code.gs 를 가짜 구글 서비스로: 권한(열쇠 필수)·학교 구분·검사·모아서 보내기·정문 예전 동작 그대로·보드 읽기가 시트를 안 열기 |
| `node hub/test/core.test.mjs` | 나이스 검색 결과 읽기·프로필 초안(A팀 약속 모양)·기능 기본값 규칙·판 번호·noindex·링크 안 함 |
| `python3 hub/test/hub.pw.py [폴더]` | 진짜 Code.gs 가짜 서버(`serve.cjs`)로 1920×1080·390×844·844×390 화면, 옛 서버 읽기 전용, 콘솔 오류 0 |
| 주소 `?mock` / `?mock=old` | 브라우저 안 시험 서버(`js/mock.js`, 시험 PIN 은 그 파일에 — 진짜 PIN 아님) |

판 번호: `hub/js/ver.js` · `hub/index.html` 의 `?v=` · `hub/sw.js` VER 을 함께 올려요(core 시험이 확인).

## 앱으로 설치(홈 화면에 두기)
학교 목록 위쪽 **「📲 앱으로 설치」** 단추(정보 화면에도 있어요). 안드로이드 크롬·PC 크롬/엣지는 한 번 눌러 설치돼요. 아이폰·아이패드 **사파리**는 단추를 누르면 「공유 → 홈 화면에 추가」 안내가 떠요(아이폰 크롬은 사파리로 열라고 안내). 카카오톡·쿨메신저 안 브라우저는 설치를 막아서 「크롬/사파리로 열어 주세요」 안내가 떠요. 설치해서 연 화면에서는 단추가 숨어요. 코드는 `hub/js/install.js`, 서비스 워커 `hub/sw.js`(범위는 새 집 전체, 화면 틀만 보관·Apps Script 요청은 가로채지 않음), 인터넷이 없을 때 `hub/offline.html`. 로그인(PIN·열쇠) 방식은 설치와 무관하게 그대로예요. 판 번호는 `cd weather && node tools/bump-version.mjs --hub`(허브 3곳을 한 번에, `--hub --check` 로 확인).
