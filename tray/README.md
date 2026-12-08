# 급식판 차리기 (오늘의 급식판 활동 웹앱)

서울정문학교 특수학급 학생이 전자칠판·태블릿에서 직접 하는 화면입니다. 그날 실제 급식(나이스 API) 메뉴 사진을 식판 칸에 올려 놓습니다. 주소: `/meal-tray/tray/`

- 단계(위에서 고름, 마지막 선택은 `jm-tray.level` 에 기억): 1 같은 그림 찾기(칸에 흐린 컬러 견본+이름표) / 2 흑백 그림 보고 찾기(칸에 흑백 견본, 이름표 숨김, 컬러 카드를 골라 올림) / 3 이름 보고 놓기(이름표만 보고) / 4 골라서 차리기(다른 날 그림이 섞임). 2026-12 개편으로 옛 「이름 없이 놓기(기억)」 단계는 없앴습니다.
- 따라 쓰기(2026-12, 동료 선생님 제안): 칸에 음식을 맞게 놓으면 그 칸 이름표가 **회색 점선 글씨**(Jua 글꼴 윤곽선, SVG `stroke-dasharray`)로 바뀌고 「따라 쓰기」 표시가 생깁니다. 그 칸을 누르면 화면 가운데에 크게 확대된 **따라 쓰기 판**(한 칸씩, 글자마다 안내 칸)이 열려 손가락·전자칠판 펜·마우스로 씁니다(pointer events, 압력 무관, 굵은 선, 펜 색 3가지, 「지우기」, 「다 썼어요」). 판은 겹침 창이라 끌어 놓기·화면 밀림과 겹치지 않고, 한 번에 손가락 하나만 받습니다. 모두 놓으면 「이제 이름을 따라 써 볼까요?」 → 칸 순서대로 판 → 마지막 칸 뒤 정이·무니 칭찬(「다음 친구」 = 처음부터 다시, 크게). 「그만 쓰기」·「그냥 끝내기」도 칭찬 화면으로 갑니다. 채점은 하지 않고, 쓴 획은 칸 이름표 위에 남습니다(같은 배치 `core.traceLayout` 을 판과 이름표가 같이 써서 위치가 맞음, 저장은 안 함). 6글자까지 한 줄, 그보다 길면 두 줄(예: 임연수카/레구이), 판 크기에 맞춰 글자 크기 자동. 사진 없는 메뉴도 쓸 수 있습니다.
  - 펜 굵기: 펜 색 옆 4단계 단추(아주 굵게=기본·굵게·보통·가늘게, 선 그림). 글자 칸 크기에 비례(판 크기와 무관한 비율), 새 획부터 적용, 마지막 선택은 `jm-tray.penw`(0~3)에 기억(「다음 친구」·새로고침 뒤에도 유지).
  - 켬/끔: 단계 줄 오른쪽 「따라 쓰기」 스위치(단계별). 기본은 **3단계만 켬**, 1·2·4단계는 끔. 저장 `jm-tray.trace` = `{"1":false,"2":false,"3":true,"4":false}`.
- 저장값 이전: `jm-tray.level`(옛 1→1, 옛 2→3, 옛 3→3, 옛 4→4, `jm-tray.levelv=2` 로 표시), `jm-tray.stats` v1→v2(옛 1→1, 옛 2→3, 옛 4→4, 옛 3 횟수는 `legacy.oldLevel3Memory` 에만 보관).
- 사진·분류 규칙은 루트 앱과 같음: `../photos_food/`, `../photos_food.json`, `../tray_bg.jpg`. 2단계 흑백 견본은 `js/bw.js`(루트 `ws/sets.js` bwFood 의 독립 복사본, 질감 잡음을 줄이도록 조정)가 같은 사진에서 화면에서 바로 만듭니다. `js/core.js` 의 `clean/classify/SLOTS` 는 루트 `index.html` 의 복사본이며 `test/core.test.js` 가 같은지 확인합니다.
- 시험용 주소: `?mock`(목업 메뉴), `?mock=nophoto`(사진 없는 메뉴), `?mock=none`(급식 없음), `?mock=fail`(불러오기 실패), `?date=2026-12-03`(오늘 날짜 고정), `?level=1..4`
- 소리 점검: `?sounddebug` 를 붙이면 화면 왼쪽 아래에 AudioContext 상태·상황판 소리 설정·마지막 재생과 맞음/틀림/완료 시험 단추가 보입니다. 효과음은 상황판의 「버튼 소리」·음량과 무관하게 나고, 상황판 「모두 끄기」일 때만 꺼진 채 시작합니다(화면에 「소리 꺼짐(상황판 설정)」 표시, 누르면 켬). 소리 끄기는 창을 연 동안만 유지됩니다.
- 테스트: `node tray/test/core.test.js` (오늘 메뉴 ↔ 사진·이름 일치, 4단계 헷갈리는 그림이 오늘 메뉴와 겹치지 않는지, 따라 쓰기 설정·줄 나누기·배치·차례·획 경로)
- 캐시: `index.html` 의 css/js 주소에 `?v=` 를 붙였습니다. tray 의 css/js 를 고치면 이 번호를 함께 올리세요.
- 기록: 단계별 완료 횟수(`jm-tray.stats`)와 급식 캐시(`jm-tray.cache`)만 이 기기에 저장. 서버 전송 없음.
- 글자 짝꿍(상황판 `../weather/js/hangul-*.js`, 2026-12-06): 위 도구 줄 맨 앞 「가+ 급식 글자」(첫 화면부터 늘, 보고 있는 날 메뉴 → 없으면 기본 급식 낱말) · 다 차린 뒤 그림 카드 자리에 메뉴별 「가+」(그 메뉴부터) · 칭찬 화면 「가+」. 상황판 관리 「글자 짝꿍」 탭의 `tray` 끄기·config `hangulHooks:false` 면 셋 다 숨어요. 앱은 `window.JMTrayApp`(ymd·day·menus·allPlaced)과 `jm-tray-change` 이벤트만 내놓고, 단추는 `hangul-hooks.js` 가 붙여요.
- 상황판 연결: 상황판 쪽 메뉴/바로가기에 `../tray/`(같은 오리진) 링크 한 줄을 추가하면 됩니다.
- 공용 급식 사진 창고(2026-12-07): 원본은 드라이브 「10. 정문상황판/급식 사진」, 목록 `data/meal-photo-index.json`, 찾기 `js/photo-library.js`(메뉴 이름·별칭, 학교 구분 없음 — 아직 앱에 붙이지 않음), 시험 `node tray/test/photo-library.test.js`. 설계·동기화 절차: `../docs/meal-photo-library.md`

- 이름 줄 나누기(2026-12-07): 이름이 두 줄 이상이면 낱말 가운데서 끊지 않고 낱말 묶음(음식 종류·재료·꾸밈말 목록, `core.js` 의 `WORDS`)·띄어쓰기 자리에서만 끊어요(임연수/카레구이, 목화솜/등심탕수육). 칸 이름표(`app.js fit`)와 따라 쓰기(`core.traceLines`)가 같은 `C.breakName(이름, 줄 수)` 를 써요. 목록에 없는 낱말은 한 덩어리로 두고, 6글자 넘는 한 덩어리만 글자 수로 나눠요. 새 메뉴에서 어색하게 끊기면 `WORDS` 에 낱말을 더하세요.
- 학교 전용 사진(배봉초, 2026-12-07): 학교 프로필 `trayPhotos` {base, ext, names} 가 있으면(`?school=baebong`) `photos_baebong/<이름>.jpg`(대표 381장, 네모 사진 384px)와 `data/baebong/photo-names.json` 을 먼저 쓰고, 없는 메뉴는 공용(정문) 사진으로 이어요. 사진 사용 허락 전이라 배봉 주소에서만 불러요(정문 화면은 그대로). 칸에 꽉 차게 둥근 모서리(`tray.css` 맨 아래).
- 정문 그림 별칭(배봉초, 2026-12-08): 배봉 사진이 없고 정문 그림과 「정확히 같음/비슷함」(자동 규칙, 확실한 것만)인 메뉴는 `data/baebong/photo-alias.json`(프로필 `trayPhotos.alias`)으로 정문 그림을 써요. 글자는 그 학교 메뉴 이름 그대로. 순서: 배봉 사진 > 정문 그림 이름 같음 > 별칭표(`core.js resolvePhoto`). 별칭표는 `node tools/build-baebong-alias.mjs`(`--check`)로 만들어요(규칙 `tools/menu-match.mjs`). 지금은 4종(5칸, 90.6%→91.0%) — 나머지는 새 그림이 필요해요(`docs/menu-draw-worklist.md`).
- 새로 그릴 메뉴 목록(2026-12-08): `docs/menu-draw-worklist.md`(그리기 지시문·시험 절차·저장 위치 포함) + `data/menu-draw-worklist.json`(순위·묶음·상태). 도구 `node tools/build-draw-worklist.mjs`(`--check`), 시험 `node tray/test/draw-worklist.test.js`.

- PBS 연결(2026-12-08, **기본 꺼짐**, 정문만): 켜짐/꺼짐은 `data/pbs-link.json` 한 곳. `enabled:true` 로 올리면 ① 급식판 위 도구 줄에 「식사도구 활동」 단추(`js/pbs-link.js`) → `../weather/pbs/utensil/?from=tray&date=<보는 날>&level=easy|normal|hard` ② 상황판 PBS 큰 창 위쪽 「오늘의 식판」 단추(`weather/js/pbs-board.js`, 상황판 안 급식판 창을 열어요). `menuMark:true` 로 올리면 「오늘의 메뉴」 놓은 칸마다 작은 식사도구 표시(숟가락·젓가락·둘 다, `js/utensil-mark.js`): 도구 판정은 Step3 와 같은 `../weather/pbs/utensil/utensil.json`+`utensil-core.js` 를 그대로 같이 써요(복사 없음), 그림은 `utensil/img/<도구>.webp` 사진 → 없으면 선 그림, 쉬움(1단계)은 글자 없이 그림만. 한 기기 미리 보기(저장 안 함): 주소 뒤 `?pbslink=on` · `?utensilmark=on`(정문만, `off` 로 끄기). 배봉 등 정문 아닌 학교는 json·utensil 요청도 단추도 없어요. 시험: `node tray/test/pbs-link.test.js`, 화면 `python3 tray/test/tray.pw.py`(스크린샷 `/tmp/meal_shots`).
- 급식 못 받을 때(2026-12-08): 저장해 둔 급식이 있으면 3초만 기다렸다가 그것을 보여 주고, 없으면 한 번 더 받아 본 뒤 안내(처음 7초 → 재시도 5초). 쉬는 날 안내의 「전날/다음날」은 토·일을 건너뛰어 평일로 가고, 안내 글은 소리로도 읽어 줘요(첫 터치 뒤·소리 켜짐일 때). 그림 목록(`photos_food.json`)을 못 받으면 배너로 알려요.
