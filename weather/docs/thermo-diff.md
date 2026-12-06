# 어제보다 몇 도? (thermo-diff) — 만드는 분 안내

파일: `js/thermo-diff.js`(그리기·눌림) · `js/thermo-diff-logic.js`(순수 계산, **정답 규칙은 여기 한 곳**) · `css/thermo-diff.css`
시험: `node weather/test/thermodiff/logic.test.mjs` · 화면 `python3 weather/test/thermodiff/thermodiff.pw.py` · 시연 `test/thermodiff/demo.html?today=9&yest=6&level=2`(lite=1, zoom=1, host=1&nav=1)

## 수준(먼저 설계)
| 수준 | 보기 | 해 봐요 | 시험(문항) |
|---|---|---|---|
| 1 쉬움 | 칸 세기만(식 숨김) · 차이 0~3 | 높아요/낮아요/같아요 그림 고르기 → 막대 한 칸씩 → ✔ | 높낮이 3 + 칸 수 고르기 2 (5문항) |
| 2 보통 | 식 보임 `6 + 3 = 9` · 차이 4~8 | 칸 세고 식 빈칸(차이 또는 오늘) 카드 고르기 | 높낮이·칸 수·식 빈칸 카드 2·식 빈칸 패드 1 (5문항) |
| 3 어려움 | 식 완성(빈칸 카드) | 「어제 6도, 3도 높아요 → 오늘?」 막대로 찾고 패드 · 거꾸로 어제 찾기 · 옷차림 | 오늘 값 2·어제 값 2·옷차림 2 (6문항) |

식은 늘 「어제 ± 차이 = 오늘」: 높아짐 `6 + 3 = 9`, 낮아짐 `9 − 3 = 6`, 같음 `6 = 6`, 음수 `−2 + 3 = 1`. 0도를 건너는 길은 칩 「0도를 건너요」와 눈금의 0 점선·파란 띠로 보여 줘요.
옷차림: 차이 5도 이상이면 많이 달라진 날 — 내려가면 「겉옷 더」, 올라가면 「겉옷 덜」, 그 밖은 「어제처럼」(`BIG` 한 상수).

## 쓰는 법
`JMThermoDiff.open(host, {today, yesterday, level, speak, chime, soundOn, onClose, onPrev, onNext})` → `{close, root, state}`
- 오늘·어제는 상황판이 이미 가진 값만(새 외부 호출 없음). 없으면 보기는 「연습이에요」 6°→9°. 「해 봐요」 첫 문제는 실제 값(그 수준 차이 범위에 맞을 때만), 다음 문제부터 −10~35° 연습 값.
- 낱말(쌀쌀해요·덜 추워요)은 JMTempBands(`simple4`·`relativeWords`) 그대로.
- 온도계 활동 연결: `thermo-activity.js` restart() 의 「어제」 단계(lv()===3, 어제 값 있음, `JMThermoDiff` 있음)에서 위임, 없으면 기존 qCompare. 머리줄 ◀ ▶ = 활동의 앞(고르기)·다음(올리기) 단계.

## 평가·기록
시험 끝 → 별(맞은 비율 80%↑ 3 · 60%↑ 2 · 그 밖 1), 틀린 문제 다시 보기(맞을 때까지·힌트·기록 안 함), 다음 수준 권유(별 3 → 다음 수준 · 별 1 → 쉬운 수준 연습 제안).
교사용 기록: 톱니 0.7초 꾹 → 선생님 설정(처음 수준, 최근 시험 기록, 기록 지우기). `jm.thermodiff.log` = 최근 20회 `{at, lv, ok, n, stars, sec, wrong[]}` · `jm.level.thermodiff` = `{level}`. 이름·사진 없음, 이 기기에만.

## 힌트 사다리(해 봐요)
✔ 첫 오답: 부드러운 말 + 「칸 수」 음성 → 두 번째: 가야 할 칸을 노랗게 → 세 번째: 같이 세기(자동으로 한 칸씩) 뒤 다시 해 보기. 카드·패드는 두 번 틀리면 정답 칸 표시.

## 움직임
느리게 서서히(막대 .85초, 칸 색·번호표 페이드) · 번쩍임 없음. `?fx=lite`·`prefers-reduced-motion`·`html.mg-zoom` 에서는 처음부터 완성된 정지 그림. 단추 56px 이상, `word-break: keep-all`, container query(cqmin)로 세 크기.

## index.html 에 넣는 자리 (부모가 연결·캐시 번호)
- CSS: `<link rel="stylesheet" href="css/thermo-diff.css?v=…">` (thermo-activity.css 줄 뒤)
- JS(thermo-activity.js 앞): `<script src="js/thermo-diff-logic.js?v=…"></script><script src="js/thermo-diff.js?v=…"></script>` (temp-bands.js 뒤)
- 하루 열기 등록(activities.js 는 건드리지 않았어요): `JMActivities.register({ id:'thermodiff', name:'어제보다 몇 도', icon:'🌡', group:'아침', needs:['weather'], levelKey:'jm.level.thermodiff', levels:[{id:'1',name:'쉬움',icon:'🌱'},{id:'2',name:'보통',icon:'🌿'},{id:'3',name:'어려움',icon:'🌳'}], open: function(){ return JMThermoDiff.open(document.body, { today: …, yesterday: … }); } })`
