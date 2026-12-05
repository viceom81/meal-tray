# 바람 공부 (wind-activity) — 만드는 분 안내

파일: `js/wind-logic.js`(계산·문항·학습지 정답) · `js/wind-art.js`(그림) · `js/wind-activity.js` + `css/wind-activity.css`(활동) · `worksheet/wind-sheets.html/.js/.css`(학습지)
시험: `node weather/test/wind/wind-logic.test.mjs` · 화면 `python3 weather/test/wind/wind.pw.py` · 학습지 `python3 weather/test/wind/sheets.pw.py` · 시연 `test/wind/wind-demo.html`

## 바람 낱말 경계 (wind-logic.js `BANDS` 한 곳)
| 낱말 | 풍속 | 근거 |
|---|---|---|
| 바람 없어요 | 1 m/s 미만 | 공부용으로 나눈 값 |
| 살랑살랑 | 1 이상 4 미만 | 기상청에서 4 m/s 미만은 따로 이름 없는 「약한 바람」, 1 은 공부용 나눔 |
| 씽씽 | 4 이상 9 미만 | 기상청 「약간 강한 바람」 |
| 휙휙 위험 | 9 이상 | 기상청 「강한 바람」(9 이상 14 미만) · **14 이상**은 강풍주의보 기준이라 `severe`(「아주 위험! 밖에 나가지 않아요」) |

출처: 기상청 날씨누리 「바람의 세기」 풍속 구간 https://www.kma.go.kr/kma/biz/forecast05.jsp (2026-12-06 확인: 약간 강한 바람 4~9 미만, 강한 바람 9~14 미만, 강풍주의보 14 m/s 이상). 나뭇잎·깃발·우산·걷기 같은 체감 설명은 이 쪽에 없어서, 학습용 문구(「깃발이 펄럭이고 모자가 날려요」 등)는 보퍼트 풍력 계급의 일반적인 체감 설명을 쉬운 말로 줄인 것이에요. 경계 숫자를 바꿀 때는 `BANDS[].min` 과 `SEVERE_MIN` 만 고치세요(시험 `wind-logic.test.mjs` 가 0.9/1/3.9/4/8.9/9/13.9/14 를 확인).

## 오늘 값
새 외부 호출 없음. `JMWindLogic.readWind(window)` = `WS_BOARD.detail.today.wsd`(날씨 자세히 「바람」 칸과 같은 값) → 없으면 `WEATHER_BOARD.current.windMs` → 없으면 null(오늘 칸·학습지 「오늘 바람」은 숨김/막힘).

## 수준별 설계
공부 단계(공통 틀 `JMLevelKit`, 저장 키 `jm.level.wind`): 쉬움 1 보기 · 2 그림 고르기(보기 2장) / 보통 3 약한→센 · 4 날아가요(3장) / 어려움 5 안전 낱말(4장).
시험: 쉬움 2장 · 보통 3장 · 어려움 4장, 5문항, 별 1~3(처음에 다 맞히면 3, 4개 2, 그 밖 1). 최고 별 `jm.wind.quiz`.
학습지 9종(단계 0~5): 0 같은 그림 찾기 · 1 선 잇기 · 2 센 순서 번호/살랑·휙휙 나누기 · 3 깃발 보고 고르기/풍속 막대 읽기 · 4 ○× · 5 이유 쓰기/바람 일기. 변형: 오늘 바람 / 고른 단계, 보기 적게·많이, A4 세로·가로, 컬러·연하게·흑백, 정이·무니, 교사용 정답·안내 쪽.

## 연결(총무)
- index.html: `<link rel="stylesheet" href="css/wind-activity.css?v=…">` (level-kit.css 뒤) · `<script src="js/wind-logic.js?v=…">` `<script src="js/wind-art.js?v=…">` `<script src="js/wind-activity.js?v=…">` (js/level-kit.js 뒤, 이 순서)
- 진입: `window.JMWindAct.open(host, {wind: m/s|null, level, speak, chime, onClose})` — 「날씨 자세히」 바람 칸 누르기에서 부르기. 오늘 값은 `JMWindAct.read()`.
- activities.js: `R({ id: 'windact', name: '바람 공부', sub: '바람 보기·시험·학습지', icon: 'btn_weather.svg', group: '날씨', order: 33, levelKey: 'jm.level.wind', needs: ['JMWindAct'], open: function () { JMWindAct.open(document.body, { wind: JMWindAct.read() }); return true; } });`
- 학습지 모음: `R({ id: 'windsheets', name: '바람 학습지 모음', short: '바람 학습지', sub: '9종 · 0~5단계', icon: 'btn_worksheet.png', group: '날씨', order: 34, open: function () { var w = null; try { w = window.open('worksheet/wind-sheets.html', 'jm-worksheet'); } catch (e) {} if (!w) location.href = 'worksheet/wind-sheets.html'; return true; } });`
