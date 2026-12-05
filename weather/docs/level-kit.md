# 공통 단계 틀 (level-kit) — 만드는 분 안내

파일: `js/level-kit.js` · `css/level-kit.css` · 시연 `test/level-kit-demo.html` · 시험 `node weather/test/levelkit/levelkit.test.mjs`
의존 없음(순수 JS). `window.JMLevelKit`. 이미 있는 활동(온도계 등)은 건드리지 않고 하나씩 옮겨 타요.

## 새 활동 만드는 순서: spec 한 번 작성 → 하루 열기·시간대 묶음·단계 창에 자동 노출
1. `JMLevelKit.create(spec)` 한 번만 부르면 끝이에요. `spec` 에 **id·name·icon·group** 이 있으면 `window.JMActivities.register({id, name, icon, group, open, levelKey, needs, levels})` 가 저절로 불려서 **하루 열기**(그리고 그 등록부를 읽는 시간대 묶음·단계 창)에 나타나요.
2. `spec.open` 을 직접 주면 그것이 열기 함수로 등록돼요. 안 주면 틀의 `open()` 이 쓰여요. `levelKey` 는 `jm.level.<id>` 로 자동.
3. `JMActivities` 가 아직 없으면(스크립트 순서) 건너뛰고 대기했다가, `DOMContentLoaded`·`load`·`jm-activities-ready` 이벤트 때 다시 등록해요(`JMLevelKit.flush()` 로 직접 불러도 돼요). 같은 id 는 한 번만, 오류가 나도 활동은 그대로 열려요.
4. 활동을 만들 때마다 index.html 에 틀 파일 두 개는 이미 있으니 **활동 파일만** 추가하면 돼요.

```js
var act = JMLevelKit.create({
  id: 'calendar', name: '날짜 읽기', icon: '📅', group: '아침', needs: [],
  levels: [{ id:'m', name:'몇 월', icon:'🗓' }, { id:'d', name:'며칠', icon:'🔢' }],
  today()  { return { date:'2026-12-05', dateText:'오늘 12월 5일 토요일', m:12, d:5 }; },        // ⑦ 오늘 데이터
  stimulus(level, today) { return { text: today.dateText, say: today.dateText + '이에요.' }; },   // 맨 위 한 줄 + 음성
  buildQuestion(level, today, help) {                                                              // help: 2 전부 · 1 일부 · 0 없음
    return { answer: today.m, prompt:'몇 월인지 눌러요', options:[{ id:12, label:'12월' }, { id:6, label:'6월' }, { id:10, label:'10월' }] };
  }
  // check(q, id) 생략 가능: 기본은 id 와 q.answer 가 같은 글자인지
});
act.open();   // 또는 container 를 넘겨 그 안에 열기: act.open(el)
```

## spec 한눈에
| 칸 | 뜻 |
|---|---|
| `id, name, icon, group, needs` | 하루 열기 등록용(위). `group`: 시간대 묶음 이름 |
| `levels` | `[{id, name, icon}]` 쉬운 이름·그림. 최소 1개. 번호는 1부터 |
| `today()` | 오늘 데이터 `{date:'YYYY-MM-DD', dateText, …날씨·교시·급식 등}`. `date` 가 기록 날짜 |
| `stimulus(level, today)` | 한 줄 자극 `{text, say}` 또는 문자열. 열릴 때 **음성이 먼저** 읽어요 |
| `buildQuestion(level, today, help)` | `{ options:[{id,label,say?,pic?,color?}], answer?, prompt?, stageHtml? }` |
| `check(q, id)` | 정답 판정 **한 곳**. 화면의 정답 칸(시범 반짝·힌트)도 같은 함수로 찾아요 → 글자와 판정이 어긋날 수 없어요 |
| `defaultLevel` · `passRule` `{days:5, pass:4, rate:.7}` · `autoRaise` · `hintMode` | 선생님이 기기에서 바꾸기 전 기본값 |
| `demo` | `false` 면 시범 없음, 함수면 시범 때 `(stageEl, q, st)` 호출. `demoMs`(≤5000) |
| `onStage(el,q,st)` | 가운데(그림 칸)에 직접 그릴 때 |
| `speak, chime, soundOn, onClose, onNext, endLabel` | 앱의 소리 설정 연결. 없으면 틀 자체 음성·소리(ko-KR, 0.9배) |

## 화면·흐름
- 맨 위 `[◀ 뒤로][한 줄 자극][✕]`(뒤로·✕ 는 back-nav·modal-safe 와 같은 72px). 오른쪽 위 시스템 띠에는 ✕ 닫기만 있어요.
- 아래 줄 늘 같은 자리·같은 크기(높이 ≥72px): `[◀ 앞 단계][현재 단계 ▾][▶ 다시 보기][다음 단계 ▶]`. 첫 단계는 앞이 흐려지고, 끝 단계의 다음은 「끝 ✔」(`onNext` 후 닫기). 이름을 누르면 그림+쉬운 이름 큰 카드 고르기 창(지금 단계 표시).
- 흐름: 시범(≤5초, 정답 칸 반짝+음성) → 「이제 해 봐요 ▶」 → 해 보기. 맞히면 「한 번 더 하기」(시범 건너뜀). 「다시 보기」는 시범부터.
- 오답: 감점·시간 제한 없음. 첫 오답 → 한 줄 강조+반짝, 두 번째 → 정답 칸 가리킴.
- 도움 사다리: 도움 없이 2연속 맞히면 전부→일부→없음, 도움 받아 2번이면 한 칸 되돌려요(`hintMode`: `ladder`/`always`/`min`).
- 통과 규칙: 최근 5일 중 4일이 (도움 없이 70%↑) → 「다음 단계로 가 볼까요?」(다음 단계 단추 반짝). 기본은 제안만, 선생님이 「저절로 올려요」로 바꾸면 기본 단계를 올려요. 두 날 연속 50% 미만이면 선생님 창에 내리기 제안.
- 손으로 단계를 옮겨도 **저장 단계는 안 바뀌어요**. 저장 단계(처음 단계)는 선생님 설정에서만.
- 선생님 설정: 톱니(아래 줄 맨 왼쪽)를 0.7초 **꾹 누르기** → 처음 단계, 도움 규칙, 통과 시 방식, 최근 7일 기록, 기록 지우기.

## 저장(이 기기에만, 이름·사진 없음)
키 `jm.level.<id>` = `{ level, auto, hint, days:{ 'YYYY-MM-DD':{ n, ind } } }` (최근 14일). 온도계의 `jm.level.temp` 와 같은 규칙이라 함께 있어도 안 겹쳐요. 사용 기록 이벤트: `jm-usage` (`lk-open`·`lk-right`·`lk-assist`·`lk-wrong`).

## 구간 낱말
추워요·쌀쌀해요·따뜻해요·더워요 같은 낱말·경계는 틀이 정하지 않아요. `JMLevelKit.bands()`(= `window.JMTempBands`) 의 `simple4`·`S4`·`relativeWords` 만 쓰세요(시연 참고).

## index.html 에 넣는 자리 (부모가 연결·캐시 번호)
- CSS: `css/back-nav.css` 줄 뒤에 `<link rel="stylesheet" href="css/level-kit.css?v=…">`
- JS: `js/temp-bands.js` **뒤**, `js/back-nav.js` **뒤**(JMBack 연동), `js/dayopen.js`/JMActivities 등록부 **앞**이 좋아요(앞뒤 어느 쪽이어도 flush 로 등록되지만 앞이 안전), 각 활동 스크립트 **앞**: `<script src="js/level-kit.js?v=…"></script>`
- 폰 뒤로 가기 키: 틀이 `JMBack.register({root, up, close})` 를 부르지만 이 시그니처는 back-nav.js 와 맞춰 보지 못했어요. 안 맞으면 back-nav.js 의 LAYER 에 `.lk-root` 를 한 줄 더하세요(그러면 ◀ 뒤로가 겹쳐 보이니 틀의 `.lk-back` 을 숨기세요).
