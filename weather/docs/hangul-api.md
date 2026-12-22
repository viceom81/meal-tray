# 글자 짝꿍 약속 API (A팀 → B·C팀)

작성 2026-12-06 · 파일: `js/hangul-logic.js`(JMHangulLogic) · `js/hangul-words.js`(JMHangulWords) · `js/hangul-flip.js`(JMHangulFlip) · `css/hangul-flip.css`
불러오는 순서: logic → words → dial → flip (index.html 에 이미 있음 · `js/hangul-dial.js`·`css/hangul-dial.css` 는 다이얼 조작용, 없으면 누르기 방식만). 모두 `window` 전역이고, logic·words 는 node `require` 로도 돼요(UMD).
이름·인자는 이 문서가 약속이에요. A팀은 더하기만 하고 바꾸지 않아요.

## 0. 한눈에

| 하고 싶은 것 | 쓰는 것 |
|---|---|
| 내 화면의 낱말을 글자 짝꿍에 넣기 | `JMHangulWords.provider('meal', fn)` |
| 큰 활동 열기 | `JMHangulFlip.open(document.body, {words:'meal'})` |
| 화면 한 칸에 작은 「글자 만들기」 | `JMHangulFlip.mount(el, {word:'사과'})` |
| 작은 「가+」 단추 하나 | `JMHangulFlip.button(el, {provider:'meal', label:'급식 글자'})` |
| 급식 메뉴 글 정리 | `JMHangulLogic.normalizeMenu('우유(백색)2.')` → `['우유']` |
| 긴 낱말 나누기 | `JMHangulLogic.splitWord('돼지고기김치볶음밥')` → 돼지고기 · 김치 · 볶음밥 |
| 그 수준에서 학생이 만들 수 있는 글자인가 | `JMHangulLogic.isBuildable('꽃', 'easy')` → `false` |

모든 호출은 `if (window.JMHangulFlip) …` 처럼 있을 때만 하세요(없으면 아무 일도 안 하게).

## 1. 낱말 항목 형식

```js
{ id: 'meal-돼지고기김치볶음밥',      // 없으면 자동
  word: '돼지고기김치볶음밥',          // 한글 1~16글자(띄어쓰기 허용, 활동에서는 빼고 써요). 쌍자음·이중모음·겹받침 모두 됨
  pic: '<svg …>' 또는 'img/food/x.png', // 선택: SVG 글이면 그대로, 아니면 그림 경로(<img>)
  emoji: '🍛',                          // 선택: 그림이 없을 때 그림 칸에(급식 출처는 자동으로 골라 줌: emojiFor)
  say: '돼지고기 김치 볶음밥',          // 선택: 낱말 소리(없으면 word)
  level: 'easy',                       // 선택: 참고용
  source: 'meal',                      // 'meal'|'weather'|'day'|'subject'|'school'|'basic'|'event'|'season' …
  chunks: ['돼지고기','김치','볶음밥'] } // 선택: 없으면 splitWord 로 자동
```
- 문자열만 줘도 돼요: `'사과'` → 항목으로 바뀌어요(`JMHangulWords.item(x, source)`).
- 한글이 아닌 글자가 섞이면 `normalizeMenu` 로 한 번 정리해 보고, 그래도 한글이 없으면 버려요.
- **그림이 없는 낱말도 돼요**: 그림 칸에 「첫 글자 카드 + 출처 아이콘(🍽️ 등)」이 나와요. 급식은 덩어리로 이모지를 골라요(볶음밥 🍛, 국 🍲, 김치 🥬, 우유 🥛 …).

## 2. JMHangulWords

```js
// 공급자 등록 — fn(ctx) 은 배열(문자열/항목) 또는 Promise<배열>. 같은 이름은 바꿔 끼우고, fn 자리에 null 이면 지워요.
JMHangulWords.provider('meal', function () {
  return fetchTodayMenu().then(function (menuText) {            // 예: 나이스 DDISH_NM
    return JMHangulLogic.normalizeMenu(menuText).map(function (w) { return { word: w, source: 'meal' }; });
  });
});
JMHangulWords.get('meal').then(function (items) { … });       // 공급자 이름 → Promise<항목[]>
JMHangulWords.all().then(function (items) { … });             // 모든 공급자 + 기본 낱말('basic') → Promise<항목[]>(같은 낱말은 하나)
JMHangulWords.item('사과', 'meal');                             // 동기: 낱말 하나 → 항목 (한글 아니면 null)
JMHangulWords.pic(itemOrWord);                                 // 그림 HTML(SVG/img/이모지/글자 카드+출처 아이콘)
JMHangulWords.emojiFor('배추김치');                             // '🥬'
JMHangulWords.sourceInfo('meal');                              // {name:'급식', icon:'🍽️'}
JMHangulWords.MEAL_CHUNKS                                      // 급식 덩어리 사전(배열, 1~4글자)
```
- 공급자 이름은 **영문 id**(`'meal'` 등)로 하세요. `get(x)` 는 x 가 등록된 공급자이거나 한글이 없는 글이면 Promise, 한글 낱말이면 예전처럼 그 낱말 항목(동기)을 돌려줘요.
- 기본 공급자 `'basic'` = 수준별 기본 낱말(아기·우유·…).
- 예전 함수 `list({level})`, `defaults(level)`, `fromProviders(ctx)`(동기 공급자만)도 그대로 있어요.

## 3. JMHangulFlip.open(host, options) — 큰 활동

```js
var inst = JMHangulFlip.open(document.body, {
  words: 'meal',              // 공급자 이름 → 불러온 뒤 시작. 또는 ['사과', {word:'닭갈비', emoji:'🍗'} …]
  source: 'meal',             // 출처(그림 없는 낱말 아이콘, 「오늘의 낱말: 급식」)
  title: '오늘의 낱말: 급식',   // 수준 고르기 위 제목(없으면 「오늘의 낱말: 출처 이름」)
  startWord: '돼지고기김치볶음밥', // 이 낱말부터(목록에 없으면 맨 앞에 넣음)
  level: 1,                   // 1 쉬움 · 2 보통 · 3 어려움 (또는 'easy'…). 없으면 수준 고르기 화면부터
  scope: 'all',               // 만들 범위 'level'(수준대로) · 'chunks'(덩어리 전부) · 'all'(모든 글자). 없으면 선생님 설정(jm.level.hangul.scope) → 'level'
  input: 'dial',              // 조작 'tap'(조각 눌러서 붙이기, 기본) · 'dial'(다이얼 돌리기 — 3-1). 없으면 선생님 설정(jm.level.hangul.input) → 'tap'
  pace: 'normal',            // 넘어가는 빠르기 'normal'(기본) · 'slow'(2026-12-22 이전 빠르기). 없으면 선생님 설정(jm.level.hangul 의 pace). 도움 기다리는 시간은 바뀌지 않아요
  peekSec: 2.5, peekFrame: true, showToggle: true, startShown: false, peekCountsHelp: true,   // 글자 보기 힌트(3-2). 없으면 선생님 설정 → 기본값
  speak: function (t) {}, chime: function () {}, onClose: function () {}
});
inst.ready.then(function () { /* 공급자 낱말을 다 불러옴 */ });   inst.close();
```
- words 를 주면 그 목록만으로 한 판(3낱말씩, 「한 번 더」로 다음 낱말). 수준 고르기 화면 위에 「🍽️ 오늘의 낱말: 급식 · n개」.
- **수준이 정하는 것**(`isBuildable`): 쉬움 = 기본 자음·단모음·받침 없는 글자만 학생이 만들고, 그 밖은 「미리 채워진 글자」(연한 완성 카드, 누르면 소리) / 보통 = + 쌍자음·ㅐㅒㅔㅖ / 어려움 = 전부(합성 모음은 가로 조각+세로 조각, 겹받침은 앞+뒤 조각을 차례로 골라 합쳐요).
- 만들 글자가 하나도 없으면(예: 쉬움의 「꽃」) 「🔊 들어요 → ✓ 정해요」로 끝나요.
- **긴 낱말(7글자 이상, 급식 8~15글자)**: 작업 칸 위에 전체 낱말 미리보기 줄(덩어리 경계, 지금 덩어리 노란 테두리, 칸 28px 이상, 좁으면 두 줄) + 아래 틀 줄에는 지금 덩어리(1~4글자)만. 쉬움 = 핵심 덩어리(마지막 덩어리 먼저, `pickKeyChunks`) 1개만 만들고 나머지 미리 채움, 보통 = 2개, 어려움 = 전부. 완성하면 모든 틀이 모이고 전체 낱말 소리.
- **만들 범위(scope, 2026-12-07)** — `planWord(수준, 낱말, 첫 낱말?, {scope})` 한 곳에서 처리(활동·위젯·학습지 같은 결과):

| scope | 이름(화면) | 글자 | 긴 낱말 |
|---|---|---|---|
| `'level'`(기본) | 수준대로 | 수준이 못 만드는 글자는 미리 채움(`isBuildable`) | 핵심 덩어리만(`pickKeyChunks`: 쉬움 1 · 보통 2 · 어려움 전부) |
| `'chunks'` | 덩어리 전부 | 수준대로(미리 채움 유지) | 만들 글자가 있는 덩어리 전부 |
| `'all'` | 모든 글자 | 수준과 상관없이 모든 글자(쌍자음·이중모음·겹받침도 조각으로, 합성 모음·겹받침은 어려움과 같은 조각 2개) | 전부 |

  - 단계 모양(쉬움 순서대로 · 보통 빈칸 하나 · 어려움 순서대로/빈칸 둘)과 보기 조각 개수(정답 + 방해 1·2·3)는 수준 그대로. 쉬움·보통에서는 받침 보기에 「없음」이 나오지 않아요(받침 칸은 받침 있는 글자에만).
  - 긴 낱말을 `'chunks'`·`'all'` 로 만들 때: 덩어리 하나가 끝나면 「한 덩어리 완성!」(칭찬 소리 + 쉬기) → 「계속해요」 / 「여기까지」. 「여기까지」는 남은 글자를 채워 보여 주고 결과로 가며, 별 = min(혼자 한 비율 별, 만든 글자 비율 별: 80%↑ 3 · 50%↑ 2 · 그 밖 1).
  - 수준 고르기 화면 아래에 지금 범위를 작은 글로(예: 「모든 글자 만들기」).
  - 설정 위치: ① 글자 짝꿍 톱니(꾹) 「만들 범위」 ② 관리 화면 「글자 짝꿍」 탭 「기본 만들 범위」 — 둘 다 `jm.level.hangul` 의 `scope`(다른 칸 input·level·hintSec·words·days 는 지우지 않고 합쳐 저장) ③ 관리 탭 위치 목록 각 줄의 범위 칸 — `jm.hangul.hooks` 의 `scope:{위치 id: 값}`(「기본 따름」이면 칸을 지움). `js/hangul-hooks.js` 가 위치마다 `open`·`mount`·`button` 에 `scope` 를 넘겨요(정하지 않은 위치는 넘기지 않음 → 기본 범위).

## 3-1. 조작: 다이얼 돌리기(input 'dial', 2026-12-07) — `js/hangul-dial.js` · `css/hangul-dial.css`
목업 `mockup/hangul-flip.html`(다이얼 시안)을 실제 활동에 넣은 것. **조작 방식만** 바뀌고, 만들 글자·미리 채운 글자·긴 낱말 덩어리·단계(구경·빈칸 하나·빈칸 둘)는 `planWord` 그대로예요.
- 조각 트레이 자리에 **다이얼 판**: 목표 글자의 정석 틀 모양(세로형·합성형 = 윗줄 자음·모음 / 가로형 ㅗㅛㅜㅠㅡ = 자음 위·모음 그 아래, 받침 다이얼은 맨 아래 — 받침 있는 글자·어려움. `JMHangulDial.boardOrient(목표 글자)`, 돌리는 후보와 상관없이 그대로) + 오른쪽(세로 화면은 아래) ▲ · ✓ 정해요 · ▼(56px↑).
- 다이얼: ㄱ에서 위로 밀면 ㄴㄷㄹㅁㅂㅅㅇ… (끝 → 처음 순환), 위아래 이웃 글자 흐리게. 지날 때마다 소리값(그·느·드 · 아 · 윽/은, 소리 없는 ㅇ 은 조용히). 놓으면 가장 가까운 글자에 스냅.
  끌기(마우스·터치 pointer events, `touch-action:none`) · 가볍게 쓸기(한 칸) · 세게 쓸기(관성) · 이웃 글자 톡(한 칸) · 마우스 휠 · 키보드 ↑↓ · ▲▼. `role="spinbutton"` · `aria-valuetext`(예 「ㄷ (드)」) · Enter/Space = 정해요.
- 가운데 틀에 멈춘 자모는 **후보**(글자 틀 칸에 점선 조각으로 미리 보임)일 뿐 — 자동 고정 없음. 「✓ 정해요」: 맞으면 딩+자모 소리·초록 고정·다음 다이얼 열림 / 틀리면 빨강·X 없이 「다시 돌려 봐요 ▲」 + 방향 단추 반짝.
  시간 지연 도움(`hintDelays`): ① 방향 단추(후보가 정답이면 「정해요」) 반짝 → ② 다이얼 방향 화살표·정답 자리 점선 → ③ 다이얼이 천천히 정답까지(정하는 건 학생). 기록(`recs`)·별 계산은 누르기 방식과 같아요(r = 'c'|'v'|'f').
- 수준별 목록: 쉬움 = 짧은 후보(정답 + 헷갈리는 3개, 가나다 순) · 정답 바로 아래에서 시작 · 자석 .78 / 보통 = 자음 14+쌍자음 5 · 모음 10+ㅐㅒㅔㅖ · ㄱ(ㅏ)부터 · 약한 자석 .4 / 어려움 = 자음 19 · 모음 21 · 받침 「없음」+27 · 자석 없음. **합성 모음(ㅘ 등)·겹받침(ㄺ 등)은 다이얼에서 한 항목**(조각 2개 합치기는 누르기 방식 전용). 정답이 수준 목록 밖이면(범위 'all') 제자리 순서에 끼워요.
- 쉬움 첫 낱말 「구경」 = 다이얼이 저절로 정답까지 돌고 「정해요」가 눌리는 장면(「해 봐요」로 건너뛰기). 보통 「쪼개요·붙여요」 시범·「들어요」는 그대로.
- `?fx=lite` · 움직임 줄이기 · `html.mg-zoom`: 관성·스냅 애니메이션 없이 즉시.
- 설정 위치(모두 `jm.level.hangul.input`, 다른 칸은 지우지 않고 합쳐 저장): ① 글자 짝꿍 톱니(꾹) 「조작: 눌러서 붙이기 / 다이얼 돌리기」 ② 수준 고르기 화면 아래 작은 단추(0.7초 **꾹** 눌러야 바뀜 — 학생이 실수로 안 바꾸게, 짧게 누르면 안내만) ③ 관리 화면 「글자 짝꿍」 탭 「기본 조작」.

```js
// 다이얼 판의 도움 단계 알림(2026-12-07): onHint(l) — l = 1·2·3 도움이 올라옴, 0 = 도움 표시 지움(활동은 이걸로 그림 「글자 보기」 안내를 켜고 꺼요)
// 다이얼 하나(다른 화면에서 써도 돼요)
var d = JMHangulDial.render(hostEl, { list: JMHangulDial.listFor('hard', 'c', 'ㄷ'), answer: 'ㄷ', role: 'c', start: 0, magnet: 0,
  onPick: function (j) {}, onSettle: function (j) {}, onConfirm: function () {} });
d.step(1); d.goto(2, 600); d.value(); d.index(); d.lock(); d.destroy();
// 글자 하나 다이얼 판(활동이 쓰는 것)
JMHangulDial.board(hostEl, { syl: JMHangulLogic.jamoOf('닭'), level: 'hard', todo: ['c','v','f'], speak, ding, msg, onPreview(r, j, state), onRight(r, j, rec), onWrong, onDone });
// 순수 계산(node): listFor · fullList · startFor · magnetFor · snapIndex · dirTo · rolesFor · boardOrient · answerFor · mapRoles · passSound
```

## 3-2. 글자 보기 힌트(2026-12-07) — 그림 누르면 잠깐 보기 · 「👁 글자 보기」 고정 토글
선생님 요청(보통 「비」 화면): 「우산(그림)을 누르면 비가 보이고 사라져야 해 · 고정으로 보이게 하는 토글키도 · 모든 글자 만들기에」. 누르기·다이얼, 쉬움·보통·어려움, 만들 범위 3가지, 긴 낱말, 위젯, 쉬움 구경·보통 시범, 평가 모두 같은 방식이에요.
- **잠깐 보기(peek)**: 만드는 중(`phase 'build'`) 그림을 누르면 낱말 소리 + 그림 아래 낱말 칸의 아직 안 만든 글자(긴 낱말은 작업 칸 위 미리보기 줄 전체 — 지금 덩어리는 원래처럼 노란 테두리)와 작은 틀의 견본 글자가 **페이드+살짝 커짐(0.45초)** 으로 나타났다가 `peekSec`(기본 2.5초, 1~6초) 뒤 사라져요. 다시 누르면 처음부터 다시. `peekFrame` 이면 지금 만드는 글자 틀에도 견본이 연하게(불투명 .26, 조각 아래). 번쩍임 없음, `?fx=lite`·움직임 줄이기·`html.mg-zoom` 은 즉시 보이고 즉시 사라짐. 만들기 전(intro)·완성 뒤에는 원래대로 소리만(글자가 이미 보여요).
- **고정 토글(show)**: 낱말 칸 옆 「👁 글자 보기」 단추(`.hf-eye`, 56px↑, `aria-pressed`, Space/Enter). 켜짐 = 진한 파랑 바탕·실선·눈 채움·「켬」 배지 / 꺼짐 = 흰 바탕·점선·빗금 눈·「끔」. 켜면 계속 보이고 낱말 소리. 한 번 켜면 그 창에서 다음 낱말에도 이어지고, 수준을 고르면 기본 조건으로 돌아가요. 가로 폰처럼 옆자리가 모자라면 낱말 줄 아래로 내려가요.
- **기본 조건**: 쉬움은 원래 견본이 보이므로 켜진 채 시작(토글로 끌 수 있음), 그 밖은 `startShown`(기본 끔). `L.showBase(수준, startShown)`.
- **도움 기록(별)** — 규칙은 `JMHangulLogic` 한 곳: `peekIsHelp(kind, shown, base)` · `markPeek(rec, kind, counts)`. 잠깐 보기 = 그 칸(지금 고르는 칸의 `rec`)을 도움 1단계로, 고정은 **기본 조건보다 더 보여 줄 때만**(쉬움·처음부터 보이기로 켜진 것은 빼요) 켜 둔 동안 맞힌 칸을 도움으로. `peekCountsHelp`(기본 켬)가 꺼지면 `rec.pk` 표시만 남고 도움으로 세지 않아요. 도움 사다리와 같은 규칙(`rec.help ≥ 1` → `isInd` 거짓 → 별·「틀린 것 다시」에 반영). `summarize(...).peek` = 글자를 본 칸 수.
- **도움 사다리 1단계 안내**: 기존 시간 지연 ① 단계(조각 반짝)와 같은 때부터 그림 테두리가 은은하게 빛나요(`.hf-pic.hf-peekcue`, 정지 빛·반짝임 없음, 흐린 그림이 다시 선명해짐). 새 단계를 더하지 않아 시간·도움 단계 수는 그대로. 글자가 보이는 중이거나 학생이 움직이면(조각 누름·다이얼 돌림) 꺼져요. 다이얼은 `board` 의 `onHint(l)` 로 알려요.
- **위젯(mount)**: 낱말 자리(`.hfm-word`, role=button·Enter/Space)를 누르면 소리 + 아직 안 만든 글자가 `peekSec` 동안(틀에도 연하게). 쉬움(위젯 기본)은 처음부터 보임. 위젯 폭 280px↑이고 글자 칸이 24px↑일 때만 「👁」(48px) 토글, 좁으면 생략. 위젯은 별을 세지 않아요.
- **설정**(모두 `jm.level.hangul` 안, `saveRec`/관리 화면 `writeRec` 로 다른 칸 scope·input·level·hintSec·words·days 를 지우지 않고 합쳐 저장): `peekSec`(1~6, 0.5초 단위) · `peekFrame` · `showToggle` · `startShown` · `peekCountsHelp`. 위치: ① 글자 짝꿍 톱니(꾹) 「글자 보기 힌트」 ② 관리 화면 「글자 짝꿍」 탭 「글자 보기 힌트」(시간 −/＋ · 스위치 4개). `open`·`mount`·`button` 옵션에 같은 이름으로 주면 그 값이 이겨요(`L.peekOpts(저장값, 옵션)`).
- 시험·점검용: `inst.peek()` · `inst.setShow(true|false)`(학생이 누른 것과 같음) · 위젯 `w.peek()` · `w.setShow()`. 사용 기록 `jm-usage`: `hf-peek` · `hf-show` · `hf-peekset`.

```js
L.peekOpts({ peekSec: 4 }, { showToggle: false }) // {peekSec:4, peekFrame:true, showToggle:false, startShown:false, peekCountsHelp:true}
L.clampPeek(9) // 6    L.showBase('easy', false) // true    L.peekIsHelp('show', true, true) // false(쉬움 기본)
L.markPeek(rec, 'peek', true) // rec.pk = 'peek', rec.help = max(help, 1)
```

## 4. JMHangulFlip.mount(el, options) — 어디에든 끼우는 작은 위젯

```js
var w = JMHangulFlip.mount(document.querySelector('#meal-card .slot'), {
  word: '사과',               // 또는 item: {word:'닭갈비', emoji:'🍗', source:'meal'}
  size: 's',                  // 's'(조각 48px) | 'm'(영역이 크면 조각 72px까지)
  level: 'easy',              // 기본 쉬움
  scope: 'all',               // 만들 범위(없으면 선생님 기본 범위) — 「⤢ 크게 하기」로 열 때도 같은 범위
  input: 'dial',              // 조작(없으면 선생님 기본) — 'dial' 이면 조각 2개 대신 축소 다이얼 1개(틀 높이, 이웃 톡·끌기·휠·↑↓, 'm' 크기에서 틀이 101px↑면 ▲▼)
  peekSec: 2.5, showToggle: true, …, // 글자 보기 힌트(3-2) — 낱말 자리 누르면 잠깐 보기, 넓으면 「👁」
  openFull: true,             // 「⤢ 크게 하기」 단추(누르면 open 같은 낱말). false = 단추 없음. 함수면 단추를 누를 때 그 함수({word, item})를 불러요(여는 방법을 직접)
  onDone: function (r) { /* r.word, r.item */ }
});
w.destroy();                  // 떼기(타이머·관찰 정리)
```
- 위젯은 **el 의 크기를 그대로** 써요(`width/height:100%`, 밖으로 넘치지 않음). el 에 크기를 주세요. 권장: 's' 240×140 이상, 'm' 400×220 이상.
- 펼친 모양: 위 = 낱말 글자 카드(만들 글자 노란 테두리, 미리 채운 글자 연하게, 긴 낱말은 덩어리 사이 틈 · 너무 길면 지금 덩어리만 「…」) + ⤢ / 아래 = 글자 틀 + 조각 2개 + ✓ 정해요. 높이 120px↑, 단추 48px↑.
- 영역이 작으면(CSS 폭 200px 미만·높이 120px 미만·내용이 넘침, 또는 transform 축소 뒤 **실제 화면** 높이 90px·폭 150px 미만·조각이 30px 보다 작게 보일 때 — getBoundingClientRect 기준) 「글자 만들기 ✋」 단추 하나로 접히고, 누르면 큰 활동이 열려요. 창 크기가 바뀌면 다시 맞춰요.
- 흰 카드(테두리+그림자)라 어두운 배경 위에서도 보여요. `?fx=lite`·움직임 줄이기에서는 움직임 없음.

## 5. JMHangulFlip.button(el, options) — 「가+」 단추

```js
JMHangulFlip.button(document.querySelector('#weather-title'), { word: '맑음', label: '날씨 글자 만들기' });
JMHangulFlip.button(menuHeader, { provider: 'meal', label: '급식 글자 만들기', source: 'meal', scope: 'chunks' });   // scope·input 은 open 으로 그대로
// → {el: <button class="hfb">, destroy()}  · 48×48 둥근 흰 단추, 누르면 open
```

## 5-1. 창 닫힘 알기(하루 열기 등)
- 큰 활동 창: `.hf-root`(document.body 에 열면 `.hf-root.hf-fixed`), 닫기 단추: `.hf-root .hf-x`(`[data-a="close"][aria-label="닫기"]`; 결과 화면 「그만하기」도 `data-a="close"`). 닫히면 `.hf-root` 가 DOM 에서 빠지고 `onClose()` 가 불려요.

## 6. JMHangulLogic (순수 계산, node 시험 가능)

```js
L.splitWord('돼지고기김치볶음밥')
// → [{text:'돼지고기',chunk:true,a:0,n:4,dict:true,i:0},{text:'김치',…,a:4,n:2},{text:'볶음밥',…,a:6,n:3}]
L.normalizeMenu('돼지고기김치볶음밥1.5.6.9.10.')   // ['돼지고기김치볶음밥']
L.normalizeMenu('*친환경현미밥')                     // ['친환경현미밥']
L.normalizeMenu('우유(백색)2.')                      // ['우유']
L.normalizeMenu('배추김치(완)9.')                    // ['배추김치']
L.normalizeMenu('요구르트/바나나')                   // ['요구르트','바나나']
L.normalizeMenu('잡곡밥<br/>쇠고기미역국5.6.16.')    // ['잡곡밥','쇠고기미역국'] (나이스 줄바꿈)
L.normalizeMenuOne('우유(백색)2.')                   // '우유'
L.isBuildable('아', 'easy') // true    L.isBuildable('개', 'easy') // false   L.isBuildable('개', 'normal') // true
L.isBuildable('감', 'normal') // false(받침)   L.isBuildable('닭', 'hard') // true   L.isBuildable('얘', 'normal') // true(ㅒㅖ 보통부터)
L.jamoOf('닭')  // {ch:'닭',c:'ㄷ',v:'ㅏ',f:'ㄺ',o:'v',vp:['ㅏ'],fp:['ㄹ','ㄱ'],dblC:false,cmpV:false,dblF:true}
L.jamoOf('뷔')  // {c:'ㅂ',v:'ㅟ',o:'m',vp:['ㅜ','ㅣ'],cmpV:true,…}
L.decompose('꽃') // {c:'ㄲ',v:'ㅗ',f:'ㅊ'}   L.compose('ㄲ','ㅗ','ㅊ') // '꽃'
L.orientOf('ㅐ') // 'v'   L.orientOf('ㅜ') // 'h'   L.orientOf('ㅘ') // 'm'
L.joinVowel('ㅗ','ㅏ') // 'ㅘ'   L.joinFinal('ㄹ','ㄱ') // 'ㄺ'
L.planWord('easy', '돼지고기김치볶음밥') // {build:[5], pre:[0,1,2,3,4,6,7,8], long:true, buildChunks:[1], keyChunk:1, steps:[…], scope:'level'}  (김치의 「치」)
L.planWord('easy', '돼지고기김치볶음밥', false, {scope:'chunks'}) // build:[1,2,3,5] (지·고·기·치 — 덩어리 전부, 글자는 수준대로)
L.planWord('easy', '돼지고기김치볶음밥', false, {scope:'all'})    // build:[0..8] 모든 글자, buildChunks:[0,1,2]
L.SCOPES  // [{id:'level',name:'수준대로',label:'수준대로 만들기'},{id:'chunks',…},{id:'all',name:'모든 글자',label:'모든 글자 만들기'}]   L.clampScope('x') // 'level'
L.layoutOf('m', true) // 합성형 + 받침 칸 비율 {c,v,v2,f}
L.frameFor('홍', 'easy') // 목표 글자로 정하는 틀 배치 {c:[0,0,100,38], v:[0,38,100,28], f:[0,66,100,34], hasF:true, o:'h', ghostF:false}
L.fitPreview([4,2,3], 600) // 긴 낱말 미리보기 칸 크기 {rows, cell, …}
L.addChunks(['오늘특식'])  // 덩어리 사전 더하기(1~4글자)
L.pickKeyChunks(L.splitWord('돼지고기김치볶음밥'), 'normal') // [0, 1] 핵심 덩어리 번호(마지막 덩어리 먼저)
```
- 수준 규칙표

| 수준 | 학생이 만드는 글자 | 미리 채우는 글자 | 긴 낱말(7글자↑) |
|---|---|---|---|
| 쉬움 | 기본 자음 14 · 단모음 10(ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ) · 받침 없음 (140자) | 쌍자음·ㅐㅒㅔㅖ·합성 모음·받침 있는 글자 | 핵심 덩어리 1개 |
| 보통 | + 쌍자음 ㄲㄸㅃㅆㅉ · ㅐㅒㅔㅖ (받침 없음, 19×14 = 266자) | 받침·합성 모음 | 덩어리 2개 |
| 어려움 | 전부(받침까지 · 받침 없는 글자는 「없음」, 합성 모음·겹받침은 조각 2개) | 없음 | 전부 |

- 핵심 덩어리 = `L.pickKeyChunks(chunks, 수준)` 한 함수(활동·학습지 공용, 2026-12-06 개정): 음식 이름의 중심인 **마지막 덩어리**(볶음밥·국·찌개·김치 등 음식 종류)를 먼저 골라요. 뒤에서부터 「그 수준에서 만들 글자가 하나라도 있는 덩어리」만 세어 쉬움 1개 · 보통 2개 · 어려움 전부. 마지막 덩어리에 만들 글자가 없으면 그 앞 덩어리로 넘어가고, 하나도 없으면 `[]` → 「들어요 → 정해요」. 반환은 덩어리 번호 오름차순, 핵심 = 마지막 원소(`planWord(...).keyChunk`).
  - 예: 돼지고기|김치|볶음밥 → 쉬움 [1] 김치(볶음밥은 세 글자 모두 받침이라 쉬움·보통에서 못 만들어요) · 보통 [0,1] 돼지고기+김치 · 어려움 전부. 유기농|바나나|우유 → 쉬움 우유 · 보통 바나나+우유. 배추|김치 → 쉬움 김치. 꽃게|탕 → 쉬움 [] (들어요) · 보통 꽃게(게).
  - 이전 규칙(만들 글자가 가장 많은 덩어리, 같으면 뒤)은 쓰지 않아요.

## 7. 글자 틀 배치(FRAME_LAYOUT, % [x, y, 폭, 높이])
설계서 `docs/hangul-flip-design.md` 「글자 틀 배치표」와 같아요. 합성형 `m`: 받침 없음 c[0,0,66,54] · v(가로 조각)[0,54,66,46] · v2(세로 조각)[66,0,34,100] / 받침 있음 c[0,0,66,36] · v[0,36,66,26] · v2[66,0,34,62] · f[0,62,100,38]. 겹받침은 받침 칸을 반씩(f 왼쪽 · f2 오른쪽). 학습지(C팀)도 이 값을 쓰면 활동과 같아요.
- **틀 배치는 목표 글자(정답 음절)로 처음부터 정해요(2026-12-07)** — `L.frameFor(글자 또는 jamoOf 결과, 수준)` 한 함수. 방향(세로형 v · 가로형 h · 합성형 m)·받침 칸 유무·겹받침(f/f2)이 첫 화면부터 정석이고, 학생이 어떤 조각(다이얼 후보)을 고르든·어느 단계든 칸 위치·비율이 바뀌지 않아요(예: 홍 = 가로형+받침, 감 = 세로형+받침, 아기 = 세로형 받침 없음, 우유 = 가로형 받침 없음, 뷔 = 합성형).
  누르기·다이얼·쉬움 구경·보통 시범·위젯(mount)·미리 채운 글자·완성 연출·단독 앱(hangul/)이 모두 이 배치를 써요. 정답과 다른 모양의 후보(가로형 칸에 ㅏ)는 그 칸 안에 그려지고 틀은 그대로 → 「정해요」에서 틀림 안내.
  `ghostF` = 어려움에서 받침 없는 글자(「없음」을 골라요): 틀 칸은 받침 없는 배치 그대로 두고, 받침 차례에만 아래쪽 덧칸(`L.GHOST_F` [0,76,100,24])이 겹쳐 열려요(자음·모음 조각은 잠깐 흐리게). 이전의 「모음을 정하면 칸이 0.28초 동안 가로형으로 바뀜」·「어려움은 모음을 정한 뒤 받침 칸이 열림」은 없앴어요.

## 8. 시험
- `node test/hangul/hangul-logic.test.mjs` · `node test/hangul/hangul-ext.test.mjs` (11172자 왕복, 겹받침·쌍자음·합성 모음, splitWord, normalizeMenu, isBuildable)
- `node test/hangul/hangul-scope.test.mjs` (만들 범위 3 × 수준 3 × 낱말, 학습지 대체 코드 일치, 설정 병합이 input 등 다른 칸을 지우지 않음)
- `python3 test/hangul/hangul-ext.pw.py` (4개 화면 × 낱말 5개 × 수준 3, 위젯 240×140·400×220)
- `node test/hangul/hangul-peek.test.mjs` (글자 보기: 설정 합치기·값 다듬기·기본 조건·도움 기록 규칙·별 계산·저장 병합)
- `python3 test/hangul/hangul-peek.pw.py [출력폴더] [대표 스크린샷 폴더]` (4개 화면 × 보통 「비」 누르기·다이얼 · 어려움 「닭갈비」 · 긴 낱말 all: 그림 누르기 → 보였다 사라짐(시간차 두 장) · 토글 켬/끔 · 겹침·56px · 키보드 · ?fx=lite · 사다리 1단계 그림 안내 · 쉬움 기본 · 톱니 병합 · 위젯)
- `node test/hangul/hangul-dial.test.mjs` (다이얼 목록 수준별·순환·스냅·방향·정답 판정·합성 모음/겹받침 한 항목)
- `python3 test/hangul/hangul-frame.pw.py [출력폴더] [대표 스크린샷]` (틀 정석 배치: 1920x1080·844x390·540x1200 × 수준 3 × 누르기·다이얼 × 홍합무국·감·우유·뷔페 — 첫 화면·틀린 후보·칸 정할 때마다 frameFor 와 같음, 다이얼 판 가로형 = 자음 위·모음 아래)
- `python3 test/hangul/hangul-dial.pw.py [출력폴더] [대표 스크린샷]` (다이얼 모드 4개 화면 × 아기·감·곰·닭갈비, 끌기·터치·▲▼·↑↓·휠, 정해요 없이 확정 안 됨·틀릴 때 힌트, 꾹 눌러 바꾸기·저장 병합, 위젯, ?fx=lite) — 시험 쪽 `test/hangul/dial.html`
