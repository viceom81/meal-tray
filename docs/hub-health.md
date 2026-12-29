# 허브 「종합 점검」 (`hub/#/health`)

읽기 전용 화면. 학교·저장소가 한계에 닿거나 섞이기 전에 한눈에 보려는 용도(쓰기·반영 단추 없음).

- 화면: 위쪽 다섯 단추(학교·격리·용량·올린 횟수·저장소와 창고) 가운데 고른 것 하나만 펼쳐요. 학교는 한 줄에 한 곳씩, 문제가 있는 학교가 맨 위예요. 학교가 늘면 줄도 저절로 늘어요
- 자료: `hub/data/health.json` (새 집을 올릴 때마다 `tools/lab-home/fresh.sh` 가 `tools/hub-health/collect.mjs` 로 새로 만들어 새 집에만 담아요. 저장소에 있는 것은 `hub-health.yml` 이 매주 올리는 예비본이에요. 토큰·키를 화면/파일에 넣지 않음)
- 설정: `hub/data/health-config.json`(경고선·한도·정문 보호 파일·시험 목록) · `hub/data/units.json`(지금 실제로 있는 저장소·창고. 계획은 적지 않아요) · `hub/data/approved.json`(정문 파일 해시 승인값)
- 정문 해시 승인: 선생님이 합친 PR 로 바뀐 파일은 새 집을 올릴 때 저절로 승인돼요(`tools/hub-health/auto-approve.mjs`, 기준은 `approved.json` 의 `sha`). PR 없이 바로 올라간 변경은 「고장」으로 남고, 확인한 뒤 손으로 승인해요: `node tools/hub-health/approve.mjs --note "이유"` 후 커밋(PIN 로그인한 관리자가 변경을 확인한 뒤에만)
- 시험: `node hub/test/health.test.mjs` · `python3 hub/test/health.pw.py [폴더]`
- 올린 횟수: `tools/hub-health/deploys.mjs` 가 새 집을 올릴 때 클라우드플레어에서 이번 달 올린 기록을 읽어 날짜별 숫자만 `health.json` 의 `deploys` 에 담아요. 무료 한도(한 달 500번)는 클라우드플레어가 직접 **빌드**할 때만 줄고, 우리처럼 다 만든 파일을 올리는 것은 빌드가 아니에요. 그래서 화면은 올린 횟수와 빌드 횟수를 따로 보여요.
- 못 읽은 값은 모두 「확인 못 함」으로 표시(오프라인·파일 없음에서도 화면 유지)
- 학교별 공공데이터(급식·시간표·날씨 등) 연결 점검은 별도 화면: `docs/hub-datacheck.md` (`hub/#/datacheck`, 자료 `hub/data/datacheck.json`)
