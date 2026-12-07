# 「개발자에게 의견 보내기」 받는 방법

공용 의견 창은 `weather/js/feedback.js`(+ `css/feedback.css`)예요. 상황판 설정 맨 아래, 급식판 수준 고르기 창 맨 아래, 글자 짝꿍 단독 도구에서 같은 창이 열려요.

## 지금 쓰는 오픈채팅방 (2026-12-07~)

- 링크: **https://open.kakao.com/o/sm3JMk0i** — 방 이름 「지구별 LAB」, **1:1 오픈채팅**(들어온 사람마다 따로 대화, 서로의 대화는 안 보여요)
- 들어 있는 곳: `weather/js/config.js` `feedback.openchatUrl` · `weather/js/feedback.js` `FEEDBACK_DEFAULTS.openchatUrl` · 하모니 연주(handbell 저장소, 아래) 파일 안 `var URL`
- 안내 멘트(앱 이름만 바꿔 써요, `JMFeedback.guideText(앱 이름)` 이 을/를까지 맞춰 줘요):
  > ○○을(를) 쓰다가 불편한 점, 고장, 바라는 기능, 좋았던 점을 카카오톡 1:1 오픈채팅 「지구별 LAB」으로 편하게 남겨 주세요. 다른 분은 대화를 볼 수 없고, 익명 프로필로 들어와도 돼요. 화면 캡처를 함께 보내 주시면 더 빨리 고칠 수 있어요.

## 적용 위치

| 어디 | 무엇 | 파일 |
|---|---|---|
| 상황판 설정 맨 아래 「💬 개발자에게 의견 보내기」 | 공용 창(오픈채팅 단추 + 안내 멘트 + 앱 정보 복사) | `weather/index.html` (config 로 openchat) |
| 상황판 메시지함 홈 맨 아래(패들렛 다음) | 「💬 지구별 LAB 오픈채팅으로 개발자에게 이야기하기 ↗」 + 안내 멘트 + 「📋 앱 정보 복사」. 학교 안 메시지·관리자 받은편지함·「앱 의견」 칸은 그대로. 관리자 화면에는 안 보여요. 설정이 `server` 면 안 보여요 | `weather/js/msgbox.js` `ocHtml` · `css/msgbox.css` `.mb-oc` |
| 메시지함 관리자 「💬 앱 의견」 칸 | 「지금은 오픈채팅으로 의견을 받아요」 안내 | `weather/js/msgbox.js` `fbModeNote` |
| 급식판 수준 고르기 창 맨 아래 | 공용 창 | `tray/index.html` (config 로 openchat) |
| 글자 짝꿍 단독(`hangul/`) 첫 화면 단추·설정 카드 | 공용 창 + 첫 화면 아래 안내 멘트 한 줄 + 설정 카드 안내 멘트 | `hangul/index.html` `[data-fb-guide]` · `hangul/js/app.js` `fbShow` |
| 하모니 연주(나비야 하모니 연주 진행판)·핸드벨 수업 진행판 | 준비 화면 맨 아래 「💬 개발자에게 의견 보내기」 줄 + 「🎛️ 수업 지원 옵션」 창 맨 아래 단추 → 작은 창(오픈채팅 열기·안내 멘트·앱 정보 복사). 다른 저장소라 공용 창을 부르지 않고 파일 안에 직접 넣었어요(`#hfbCss`·`window.HFeedback`) | 저장소 `viceom81/handbell` 의 `harmony-turn-song.html`·`harmony-turn.html` (https://viceom81.github.io/handbell/harmony-turn-song.html) |

- 링크를 바꾸면: config.js·feedback.js 두 곳 + handbell 두 파일의 `var URL` 을 같이 바꿔요.

## 받는 방법 3가지

| mode | 창에 보이는 것 | 의견이 가는 곳 |
|---|---|---|
| `openchat` (기본) | 큰 「카카오톡 오픈채팅 「지구별 LAB」 열기」 단추 + 안내 멘트 + 「앱 정보 복사」 | 카카오톡 오픈채팅방(서버 재배포 필요 없음) |
| `both` | 위: 오픈채팅 단추 · 아래: 여기에 바로 적기 | 오픈채팅방 + 메시지함 「💬 앱 의견」 칸 |
| `server` | 여기에 바로 적기(종류·내용·연락처) | 메시지함 「💬 앱 의견」 칸(못 보내면 기기에 저장했다가 다시 보내요) |

- 링크(`openchatUrl`)가 비어 있거나 `https://open.kakao.com/` 로 시작하지 않으면 `openchat`·`both` 라도 저절로 `server` 처럼 움직여요.
- 「앱 정보 복사」는 `[글자 짝꿍] 페이지: 만들기 화면 · https://…/hangul/` 처럼 앱 이름·화면·주소(물음표 앞까지)만 복사해요. 이름·학생 정보는 없어요.
- 폰에서 단추를 누르면 카카오톡 앱이 열려요. 컴퓨터에서는 새 창(카카오톡 PC 열기 안내)이 떠요.
- `openchat` 모드면 메시지함 관리 화면 「💬 앱 의견」 칸 위에 「지금은 오픈채팅으로 의견을 받아요」 안내가 떠요(예전에 온 글은 그대로 보여요).

## 오픈채팅방 만드는 법

1. 카카오톡 → 아래 「오픈채팅」 탭(말풍선 두 개) → 오른쪽 위 「만들기」(＋)
2. 「그룹 채팅방」 고르기
3. 이름(예: 「정문학교 앱 의견함」)·설명(예: 「상황판·급식판·글자 짝꿍 의견을 남겨 주세요」) 쓰기 — 「오픈프로필」 허용을 켜 두면 익명으로 들어올 수 있어요
4. 「만들기」 → 채팅방 메뉴(≡) → 「공유」 → 「링크 복사」 (`https://open.kakao.com/o/…` 모양)

## 링크 넣는 곳(두 곳 모두)

1. `weather/js/config.js` → `feedback: { mode: 'openchat', openchatUrl: '여기', apiUrl: '' }`
2. `weather/js/feedback.js` → `var FEEDBACK_DEFAULTS = { mode: 'openchat', openchatUrl: '여기' };`
   (config.js 를 불러오지 않는 페이지용 마지막 기본값)

넣은 뒤 `weather` 폴더에서 `node tools/bump-version.mjs` 로 캐시 번호를 올려요. 단독 도구는 `JMFeedback.open({ app, title, mode, openchatUrl })` 로 직접 넘길 수도 있어요(옵션 → config → 기본값 차례).

## 확인

- `node weather/test/feedback/feedback.test.mjs` (모드 고르기·빈 링크 대체·허용 주소·복사 문구·안내 멘트 을/를)
- `python3 weather/test/feedback/feedback.pw.py [출력폴더]` (가짜 링크 `https://open.kakao.com/o/test`, 새 창 열기는 가짜로 바꿔 실제 이동 없음)
