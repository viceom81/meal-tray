# 허브 구조도 · 연결표 (hub/#/structure)

읽기 전용 화면. 새 점검을 하지 않고 「종합 점검」(hub-health)이 읽은 값(health.json · 학교 프로필 · units.json · approved.json)을 칸·선의 상태로 옮겨 그려요.

- 상태 매핑표(어떤 점검 결과가 어떤 칸의 어떤 상태가 되는지): `hub/js/structure.js` 맨 위 주석
- 보기: `#/structure`(구조도) · `#/structure/matrix`(연결표) · `#/health`(목록). 셋은 화면 위 「보기 전환」으로 오가요(아래 탭을 늘리지 않으려고 종합 점검 메뉴 아래에 둠).
- 새 창고: `hub/data/units.json` 에 한 줄 + `linkedBy`(연결 알아내는 규칙) → 구조도·연결표·목록에 새 칸이 생겨요.
- 새 학교: `weather/schools/index.json` 에 학교가 늘면 자동으로 칸/칩이 생겨요(코드 수정 없음).
- 시험: `node hub/test/structure.test.mjs` · `python3 hub/test/structure.pw.py [캡처폴더]`

## 어디에 있나 (hub/#/where)

자료마다 화면 · 처리하는 곳 · 저장하는 곳을 보여 주는 손으로 적은 지도예요(점검 결과 아님). 서버나 저장 위치를 바꾸면 `hub/js/where-view.js` 의 `ROWS` 를 같이 고쳐요.

## 학교 × 창고 연결 — 지금 읽는 값과 앞으로의 제안
지금은 쓰기 없이 프로필에서 읽을 수 있는 값만 써요: `servers.galleryBase`(에이랩), `trayPhotos.base`(급식 사진). 정문 프로필에는 급식 사진 쪽 값이 없어 「확인 못 함」으로 보여요.
제안(앞으로): 각 학교 프로필에 `"packs": ["alab", "meal-photos"]` 처럼 연결할 창고 id 목록을 적어요. packs 가 있으면 그것이 우선이라 확실해지고, 연결 안 한 창고는 「연결 안 함」(선 없음)이 돼요. 연결을 바꾸는 화면은 만들지 않았고(읽기 전용), 바꿀 때는 프로필을 고쳐 커밋해요.
- 공동 창고 학교(`tools/store/schools.mjs`)는 새 집을 만들 때 `data/houses.json` 으로 담겨 구조도에 저절로 나와요. 학교를 더해도 허브 코드는 고치지 않아요.
