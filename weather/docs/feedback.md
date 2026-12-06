# 「개발자에게 의견 보내기」 받는 방법

공용 의견 창은 `weather/js/feedback.js`(+ `css/feedback.css`)예요. 상황판 설정 맨 아래, 급식판 수준 고르기 창 맨 아래, 글자 짝꿍 단독 도구에서 같은 창이 열려요.

## 받는 방법 3가지

| mode | 창에 보이는 것 | 의견이 가는 곳 |
|---|---|---|
| `openchat` (기본) | 큰 「카카오톡 오픈채팅으로 의견 보내기」 단추 + 「앱 정보 복사」 | 카카오톡 오픈채팅방(서버 재배포 필요 없음) |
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

- `node weather/test/feedback/feedback.test.mjs` (모드 고르기·빈 링크 대체·허용 주소·복사 문구)
- `python3 weather/test/feedback/feedback.pw.py [출력폴더]` (가짜 링크 `https://open.kakao.com/o/test`, 새 창 열기는 가짜로 바꿔 실제 이동 없음)
