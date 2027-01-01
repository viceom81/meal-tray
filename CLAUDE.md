# CLAUDE.md — 지구별 LAB 교실 웹앱 저장소

Claude Code가 이 저장소에서 일할 때 먼저 읽는 안내서예요. 저장소 주인은 특수교사이고 개발자가 아니에요.

## 1. 말하는 방식 (가장 먼저)

- **항상 한국어로**, 초등학생에게 설명하듯 쉬운 말로 답해요. 영어 용어는 꼭 필요할 때만 괄호로 덧붙여요.
- 결과를 먼저 말하고, 확인하지 못한 것은 "확인하지 못했어요"라고 분명히 말해요. 추측을 사실처럼 쓰지 않아요.
- 지시한 일은 여러 개라도 **하나도 빠뜨리지 않고** 다 해요. 못 한 것이 있으면 무엇을 못 했는지 적어요.
- 학생이 보는 그림·활동은 멈춘 그림보다 **움직이는 애니메이션**으로 만들어요(빛에 예민한 학생을 위해 1초에 3번 넘게 깜빡이지 않고, `prefers-reduced-motion`을 지켜요).

## 2. 이 저장소는 무엇인가요

- 빌드 과정이 없는 **HTML·CSS·JS 정적 웹앱** 모음이에요. `main` 브랜치가 그대로 **GitHub Pages**(https://viceom81.github.io/meal-tray/)에 올라가요.
- 서버가 필요한 일(소식, 메시지함, 방문자 수, 에이랩 심사, 허브)은 **Google Apps Script** 웹 앱이 맡아요. 코드는 `weather/notices-backend/`, `docs/alab-deploy/Code.gs` 등에 있고, 배포는 주인이 직접 해요.
- **서울정문학교** 거의 모든 학급이 매일 상황판을 쓰고 있어요. 그리고 **서울배봉초 특수학급**이 두 번째 학교로 연결되는 중이에요. 앞으로 학교가 더 늘어날 예정이에요(학교 프로필 하나로 더하는 구조).

### 주요 주소

| 무엇 | 주소 |
|---|---|
| 정문 상황판 | https://viceom81.github.io/meal-tray/weather/ |
| 배봉초 상황판 | https://viceom81.github.io/meal-tray/weather/?school=baebong |
| 지구별 LAB 통합 관리(허브, 관리자 전용) | https://jigu-lab.pages.dev/ (정문과 앞 주소가 다른 새 집) · 화면 코드: `hub/` · 옮겨 담기: `tools/lab-home/` |
| 특수학급 시간표 | https://viceom81.github.io/meal-tray/special/?school=baebong |
| 급식 식판 학습지 | https://viceom81.github.io/meal-tray/ |

"지구별 LAB 링크"라고 하면 카카오 오픈채팅이 아니라 **허브**(`hub/`)를 뜻해요.

허브는 정문 상황판과 같은 주소(`viceom81.github.io`)에 두지 않아요. 정문 앱이 허브를 가로채 정문 화면으로 열리는 일이 되풀이됐기 때문이에요(2026-12-09, 12-17, 12-25). PR 을 합치면 「통합 관리 최신으로」가 저절로 돌아 새 집과 점검 자료가 2~3분 뒤 바뀌어요. 학교를 더할 때 허브 코드를 고칠 필요는 없어요(`docs/hub.md` 0장).

## 3. 폴더 지도

| 폴더 | 내용 |
|---|---|
| `weather/` | 상황판(가장 큰 앱). 학교 프로필 `weather/schools/<id>.js·.json`, 관리자 폰 앱 `weather/admin/`, 에이랩 전시관 `weather/gallery/`, PBS 게시판 `weather/pbs/`, 시험 `weather/test/` |
| `hub/` | 지구별 LAB 통합 관리(여러 학교 관리·종합 점검·구조도·공공데이터 점검). 설치형 앱(PWA) |
| `tray/` | 급식판(식판 활동) |
| `index.html`, `ws/`, `photos/`, `photos_food/` | 급식 식판 학습지 PPT 만들기, 급식 사진(원본·음식만 오린 것) |
| `special/` | 특수학급 시간표(원적학급 시간표 위에 특수학급 시간 표시) |
| `hangul/` | 글자 짝꿍(한글 자모 조립) |
| `calendar/`, `timetable/` | 달력, 시간표 |
| `plan-fix/` | 작년 계획서 고치기(한글 hwpx의 해·날짜·숫자만 바꾸기. 인터넷·AI 안 씀. `core.js` 고치는 부분, `sample.js` 지어낸 연습 문서) |
| `clock/` | 옛 주소로 온 사람을 새 주소로 보내는 안내 쪽만 있어요. 시계 친구는 따로 `viceom81/clock-friend` 저장소예요(https://viceom81.github.io/clock-friend/) |
| `baebong/` | 배봉초 입구 페이지 |
| `api/` | API 도감. 우리 앱이 쓰는 API의 비용·한도·쓰임을 쌓아 두는 안내 화면(자료는 `api/data/apis.json`) |
| `services/catalog.json` | 학교별로 켜고 끄는 서비스 목록 |
| `tools/` | 사진 오리기·메뉴 맞추기·**개인정보 점검**·**학교별 보호 검사** 도구 |
| `tools/store/` | 공동 창고와 학교 집(여러 학교에 한 번에 보내기, 연습용 시범학교 두 곳). 설명은 `docs/school-store.md` |
| `docs/` | 설계 문서와 계획서(아래 5번) |
| `design/inbox/` | 안티그래비티·제미나이에서 만든 디자인 결과물을 올려 두는 곳(7번) |

관련 저장소: `viceom81/menu-photos`(급식 그림. 모든 학교 화면이 여기서 먼저 받아요 — `docs/meal-photo-library.md` 0-1장), `viceom81/jm-gallery`(에이랩 공유 장터 자료 창고), `viceom81/handbell`(하모니 연주), `viceom81/clock-friend`(시계 친구). 그 밖의 저장소는 학기별 단독 활동 앱이에요.

## 4. 꼭 지킬 규칙

1. **정문 화면은 바뀌면 안 돼요.** 다른 학교 작업이 정문 화면·저장 키·인터넷 요청을 바꾸지 않게 해요. 정문에 영향을 주는 변경은 주인이 미리 보기로 확인하고 승인한 뒤에만 올려요.
2. **학교끼리 섞이면 안 돼요.** 학교 정하는 규칙은 `docs/school-isolation.md`를 따라요. 정문이 기본값이고, 다른 학교는 `?school=<id>`로만 열려요. 새 학교 체크리스트도 그 문서에 있어요.
3. **이 저장소는 공개예요.** 학생 실명·사진·장애 정보, 교사 이름, 비밀번호·관리자 번호(PIN), 구글 시트 주소, 연락처를 코드·주석·문서·커밋에 절대 넣지 않아요. 학생은 캐릭터와 별칭(그 기기에만 저장)으로만 다뤄요.
4. **비용 0원**을 지켜요. 유료 API를 새로 붙이지 않아요. 급식 그림은 API가 아니라 제미나이 웹 화면에서 만들어요.
5. 저작권: 남의 자료(PDF, 그림, 글꼴)는 아이디어만 참고하고 표현은 새로 만들어요. 글꼴·그림은 이용 허락을 확인한 것만 써요.
6. 작업은 **새 브랜치 → PR**로 올려요. `main`에 바로 올리면 그 순간 교실 화면이 바뀌어요. 합치기(머지)는 주인이 확인한 뒤에 해요.
7. **새 API를 쓰거나 빼면 「API 도감」도 같이 고쳐요.** 어느 저장소에서 썼든 `api/data/apis.json`에 비용·한도·쓰임을 적고 기록 한 줄을 남겨요(적는 법 `api/README.md`). 안 적으면 자동 시험이 빨간불이 돼요.

## 5. 계획서와 설계 문서

- `docs/baebong-plan.md` — 서울배봉초 특수학급 연동 계획서. 같은 코드 하나를 학교 프로필로 나눠 쓰고, 학생 정보는 기기 안에만 두며, 1단계(기본 연동) → 2단계(특수학급 맞춤) → 3단계(정문 기능 보내기)로 가요.
- `docs/special-level-design.md` — 특수학급 수준별 활용 설계안. 수준 1 함께해요 / 2 골라요 / 3 스스로 해요, 모든 활동은 On(탐색) → In(앱 연습) → Off(실제 맥락).
- `docs/special-timetable.md` — 특수학급 시간표 설계. 나이스에는 원적학급 학년·반만 묻고, 학생 이름은 네트워크로 나가지 않아요.
- `docs/new-school.md` — 새 초등 특수학급을 주소 하나로 연결하는 법(통합 관리 「학교 더하기」 → 선생님 처음 설정).
- `docs/school-own-home.md` — 학교마다 자기 집으로 나누는 구조, 주인이 정한 원칙 목록, 옮기는 순서와 되돌리는 법.
- `docs/school-isolation.md`, `docs/school-protection.md`, `docs/school-services.md` — 학교 구분·보호·서비스 켜고 끄기.
- `docs/alab-levels.md` — 에이랩 학교급·교과 분류표와 「수업」·「업무」 두 줄.
- `docs/hub*.md` — 허브 구조와 점검. `docs/alab-*.md` — 에이랩.
- `docs/claude-code-guide.md` — 주인을 위한 Claude Code 쉬운 사용 안내.
- `weather/README.md` — 상황판 기능 전체 설명(점검용 주소 `?state=`, `?time=`, `?season=` 등 포함).

## 6. 고친 뒤 확인하는 법

빌드는 없어요. node 22와 python만 있으면 돼요.

```bash
node tools/school-guard/guard.mjs --school all          # 학교별 보호 검사 (정문이 바뀌었는지)
node tools/privacy-audit/audit.mjs --school all          # 개인정보 점검 ("개인정보 점검 돌려줘")
node special/test/core.test.js                           # 특수학급 시간표
node tray/test/core.test.js                              # 급식판
node --test hub/test/*.test.mjs                          # 허브
node tools/run-tests.mjs                                 # 인터넷 없이 도는 node 시험 전부(약 75개 파일, 10초쯤)
```

- 화면 시험(`*.pw.py`)은 Playwright가 필요해요. 바꾼 부분에 해당하는 것만 돌려요.
- GitHub에서도 push·PR마다 「학교별 보호 검사」와 「개인정보 점검」이 자동으로 돌아요. 빨간불이면 합치지 않아요.
- 「자동 시험」(`.github/workflows/tests.yml`)도 main push·PR마다 `node tools/run-tests.mjs`를 돌려요. 새 시험은 `*.test.mjs`로 만들면 저절로 들어가요. 단, Pages는 main을 그대로 게시하므로 빨간불이 배포를 막아 주지는 않아요 — PR에서 빨간불을 보고 합치지 않는 것이 목적이에요.
- **캐시 번호**: 상황판 코드·그림을 바꾸면 `weather` 폴더에서 `node tools/bump-version.mjs`로 `APP_V`와 `?v=`를 함께 올려요(폰 관리자 앱도 바꿨으면 `--admin`). 급식 학습지는 `index.html`의 `MEAL_V`와 `ws/*.js?v=`를 같이 올려요. 안 올리면 교실 기기가 옛 화면을 계속 써요.
- 상황판·에이랩 화면 흐름 점검(와이어플로)은 주 1회 해 달라는 요청이 있어요(`weather/docs/wireflow*.md`).

## 7. 디자인·그림 작업 흐름 (안티그래비티·제미나이 → 저장소)

역할을 나눠요.

- **구글 제미나이**: 급식 메뉴 그림, 학교 배경 그림, 캐릭터·마스코트 같은 **이미지**를 만들어요.
- **구글 안티그래비티**: 화면 디자인 시안(배치, 색, 단추 모양)을 만들어요.
- **Claude Code**: 그 결과물을 받아 실제 코드에 붙이고, 학교가 섞이지 않는지·개인정보·캐시 번호를 점검해서 PR로 올려요.

순서:

1. 주인이 만든 그림·시안 파일을 GitHub 웹에서 `design/inbox/` 폴더에 올려요(「Add file → Upload files」). 시안이면 무엇을 바꾸고 싶은지 한 줄 메모(`메모.txt`)도 같이 두면 좋아요.
2. Claude Code에 "design/inbox에 올린 그림을 배봉초 배경에 넣어 줘"처럼 말해요.
3. Claude Code는 파일을 알맞은 폴더로 옮기고(예: 급식 그림은 `photos/메뉴이름.png` + `photos.json`, 학교 그림은 `weather/img/...` 또는 학교 폴더), 크기를 줄이고, 화면에 연결한 뒤 PR을 만들어요. 다 쓴 파일은 `design/inbox/`에서 지워요.

그림 규칙:
- 급식 메뉴 그림은 **그릇·접시 없이 음식만**, 파일 이름은 **메뉴 이름**으로 해요.
- 공용 급식 사진 원본 창고는 구글 드라이브 「10. 정문상황판/급식 사진」이에요. 배봉초 홈페이지 급식 사진은 학교 허락 전까지 배봉초용으로만 써요.
- 큰 그림은 웹용으로 줄여서(보통 긴 변 2000px 이하, PNG 또는 WebP) 올려요. 저장소 전체는 GitHub Pages 한도 1GB보다 훨씬 작게 유지해요.
- 학생 사진은 저장소에 절대 올리지 않아요.
