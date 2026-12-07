# 개인정보 점검 보고서

- 점검일: 2026-12-08 · 기준 커밋 6fc3633 · 검사한 글 파일 630개 · 커밋 기록 검사: 함
- 정적 분석이라 완벽하지 않아요(맨 아래 「한계」 참고). 값은 가려서(마스킹) 적었고, 이 보고서에 실제 개인정보는 없어요.

## 1. 종합 한 장

| 학교 | 판정 | 높음 | 중간 | 참고 |
|---|---|---|---|---|
| 서울정문학교 | **주의** | 0 | 9 | 37 |
| 서울배봉초등학교 | **주의** | 0 | 9 | 40 |

판정: 높음이 하나라도 있으면 **위험**(올리기 전에 막힘), 중간이 있으면 **주의**, 둘 다 없으면 **합격**. 공용 코드의 항목은 두 학교 모두에 셈해요.

## 2. 위험(높음) 항목 상세 (0)

없어요.

## 3. 주의(중간) 항목 상세 (9)

### 공용 코드(두 학교 모두)

**[중간] 이메일 주소** — 3곳
- 이유: 공개 저장소의 이메일은 스팸·사칭에 쓰일 수 있어요(교사 개인 계정이면 특히).
- 고치는 법: 꼭 필요한 공개 주소가 아니면 지우세요. 공개해도 되면 allow 에 이유와 함께 등록.
  - `docs/meal-photo-library.md:9` — `| 원본 보관 | 구글 드라이브 'v***@gmail.com' 내 드라이브 › **10. 정문상황판 › 급식 사진** ([폴더](https://drive.google.com/drive/folders/1TaEMyWgSXyz0Jm4wamRapZCag9NvxO5a)). 사용…`
  - `tray/data/meal-photo-index.json:6` — `"account": "v***@gmail.com",`
  - `tray/test/photo-library.test.js:28` — `ok(index.drive && index.drive.folderId && index.drive.account === 'v***@gmail.com', '드라이브 폴더 정보');`

**[중간] 실명처럼 보이는 글자(학생·교사 맥락)** — 4곳
- 이유: ‘학생’·‘선생님’·‘이름’ 곁에 한글 이름(성+1~2글자)이 있어요. 실명이면 공개 저장소에 두면 안 돼요.
- 고치는 법: 별칭(예: 친구1)이나 가짜 이름(홍길동)으로 바꾸세요. 실명이 아니면 allow 에 등록.
  - `tools/gallery-server-test.js:119` — `ok(/엄○○ 선생님께 직접 말씀해 주세요/.test(JSON.stringify(def.items.find(i => i.id === 'R-edit'))) && !/질문과 답/.test(vm.runInContext('GAL_DEFAULT_RAW', C0)), 'R-edi…`
  - `weather/gallery/TOKEN_RENEW.md:4` — `> 대상: 서울정문학교 엄○○ 선생님의 「에이랩」(선생님 프로그램 갤러리)이 쓰는 GitHub 토큰이 만료됐거나 권한이 없을 때.`
  - `weather/gallery/rules.json:21` — `"text": "수정·삭제는 엄○○ 선생님께 직접 말씀해 주세요.", "detail": "고치거나 내리고 싶은 프로그램이 있으면 알려 주세요." }`
  - `weather/js/gallery-admin-mock.js:43` — `"text": "수정·삭제는 엄○○ 선생님께 직접 말씀해 주세요.", "detail": "고치거나 내리고 싶은 프로그램이 있으면 알려 주세요." }`

**[중간] 서버 주소(script.google.com)가 학교 프로필 밖 코드에 직접 적혀 있어요** — 1곳
- 이유: 서버 주소는 weather/schools 프로필에서만 정하는 게 학교 간 섞임을 막아요.
- 고치는 법: 프로필(servers)에서 읽도록 바꾸거나, 이유와 함께 allowedHosts paths 에 등록하세요.
  - `weather/js/feedback.js:27` — `var DEFAULT_URL = 'https://script.google.com/macros/s/AKfycbxSC22PKJbDyqv4n3xfYZqNpHkl0BdagWn_2jxgjCWDrT4HYdqB-f6BnVQK8Hx191clNg/exec';`

**[중간] servers.msgApiUrl 가 서울배봉초등학교 와 서울정문학교 에서 같은 서버예요** — 1곳
- 이유: 두 학교 자료가 한 서버(Apps Script)에 모여요. 서버가 학교별로 나눠 저장·접근 제한하는지 확인이 필요해요. (baebong:msgboxSchool="baebong", jeongmun:msgboxSchool="")
- 고치는 법: 의도한 공용 서버라면 서버 코드가 학교 값으로 구분하는지 확인하고, 아니면 학교별 서버로 나누세요.
  - `weather/schools/jeongmun.json`

## 4. 참고 (40)

- **사진·파일 고르기/카메라** — 6곳: `hangul/index.html:92`, `index.html:187`, `weather/js/gallery-manage.js:197`, `weather/js/gallery.js:469`, `weather/js/gallery.js:483`, `weather/js/song-admin.js:27` · 사진·학생 이미지를 읽거나 저장하는 데 쓰이는 API 예요. [허용 목록: 글자 짝꿍은 낱말 사진을 이 기기의 IndexedDB 에만 저장(서버 전송 없음, 화면에 안내 문구 있음). 학생 얼굴 사…
- **IndexedDB 저장** — 9곳: `hangul/js/app.js:45`, `hangul/js/app.js:46`, `weather/js/calendar-board.js:58`, `weather/js/calendar-board.js:59`, `weather/js/school-events.js:57`, `weather/js/school-events.js:58` 외 3곳 · 사진·학생 이미지를 읽거나 저장하는 데 쓰이는 API 예요. [허용 목록: 글자 짝꿍은 낱말 사진을 이 기기의 IndexedDB 에만 저장(서버 전송 없음, 화면에 안내 문구 있음). 학생 얼굴 사…
- **createObjectURL(그림 임시 주소)** — 5곳: `hangul/js/app.js:72`, `hangul/js/app.js:279`, `hangul/js/app.js:345`, `hangul/js/app.js:402`, `hangul/js/crop.js:21` · 사진·학생 이미지를 읽거나 저장하는 데 쓰이는 API 예요. [허용 목록: 글자 짝꿍은 낱말 사진을 이 기기의 IndexedDB 에만 저장(서버 전송 없음, 화면에 안내 문구 있음). 학생 얼굴 사…
- **FileReader(파일 읽기)** — 1곳: `hangul/js/app.js:377` · 사진·학생 이미지를 읽거나 저장하는 데 쓰이는 API 예요. [허용 목록: 글자 짝꿍은 낱말 사진을 이 기기의 IndexedDB 에만 저장(서버 전송 없음, 화면에 안내 문구 있음). 학생 얼굴 사…
- **navigator.share(공유 창)** — 1곳: `hangul/js/app.js:396` · 파일·글을 다른 앱으로 보낼 수 있어요. 학생 사진·별칭이 들어가면 안 돼요. (글자 짝꿍 '꾸러미 보내기'는 교사가 직접 누를 때 낱말 파일을 공유함. 낱말 사진이 들어갈 수 있어 사람 확인 권장…
- **사진 폴더 — 사람 확인 필요(그림 103장, 15.8MB)** — 6곳: `photos/`, `photos_food/`, `tray/photos_baebong/`, `weather/img/people/`, `weather/img/places/photos/`, `weather/schools/baebong/img/` · 이 폴더에 학생 얼굴·이름이 보이는 사진이 섞여 있지 않은지는 도구가 알 수 없어요(공개 저장소라 누구나 볼 수 있어요).
- **특수학급 시간표 화면이 다른 학교(서울정문학교) 프로필 파일도 불러와요** — 1곳: `special/index.html` · 그 프로필에는 서울정문학교 서버 주소가 들어 있어요. school.js 가 학교를 골라 쓰고 이 화면에는 전송 코드가 없지만, 학교 선택(?school=)이 잘못되면 다른 학교 값이 쓰일 수 있어요…
- **iframe(다른 화면 끼워 넣기) — 주소가 변수예요 [허용 목록: 관리 화면 미리보기.]** — 8곳: `weather/js/admin-evt.js:140`, `weather/js/dayopen.js:931`, `weather/js/dayopen.js:991`, `weather/js/event-media.js:291`, `weather/js/gallery-admin.js:170`, `weather/js/gallery.js:394` 외 2곳 · 끼워 넣는 화면 주소를 정적 분석으로 알 수 없어요.
- **사용자가 적은 글이 서버로 나가는 길(weather/js/feedback.js)** — 2곳: `weather/js/feedback.js:173`, `weather/js/msgbox.js:139` · 의견 보내기: 사용자가 적는 자유 글(1000자)과 선택 연락처가 서버로 나가요. 코드는 이름·학생 정보를 받지 않는다고 안내하지만 글 내용은 도구가 검사할 수 없어요 — 사람 확인.
- **servers.galleryBase 를 두 학교가 같이 써요(읽기 전용)** — 1곳: `weather/schools/jeongmun.json` · galleryBase 는 공개 GitHub Pages 에서 갤러리 자료를 읽기만 해요(보내지 않음).

## 5. 사람이 확인해야 하는 것 (38)

도구가 맞는지 틀린지 확정할 수 없는 항목이에요. 한 줄씩 훑어보세요.

- [ ] [중간] `docs/meal-photo-library.md:9` — 이메일 주소
- [ ] [중간] `tools/gallery-server-test.js:119` — 실명처럼 보이는 글자(학생·교사 맥락)
- [ ] [중간] `tray/data/meal-photo-index.json:6` — 이메일 주소
- [ ] [중간] `tray/test/photo-library.test.js:28` — 이메일 주소
- [ ] [중간] `weather/gallery/TOKEN_RENEW.md:4` — 실명처럼 보이는 글자(학생·교사 맥락)
- [ ] [중간] `weather/gallery/rules.json:21` — 실명처럼 보이는 글자(학생·교사 맥락)
- [ ] [중간] `weather/js/feedback.js:27` — 서버 주소(script.google.com)가 학교 프로필 밖 코드에 직접 적혀 있어요
- [ ] [중간] `weather/js/gallery-admin-mock.js:43` — 실명처럼 보이는 글자(학생·교사 맥락)
- [ ] [중간] `weather/schools/jeongmun.json` — servers.msgApiUrl 가 서울배봉초등학교 와 서울정문학교 에서 같은 서버예요
- [ ] [참고] `hangul/index.html:92` — 사진·파일 고르기/카메라
- [ ] [참고] `hangul/js/app.js:45` — IndexedDB 저장
- [ ] [참고] `hangul/js/app.js:72` — createObjectURL(그림 임시 주소)
- [ ] [참고] `hangul/js/app.js:377` — FileReader(파일 읽기)
- [ ] [참고] `hangul/js/app.js:396` — navigator.share(공유 창)
- [ ] [참고] `hangul/js/crop.js:21` — createObjectURL(그림 임시 주소)
- [ ] [참고] `index.html:187` — 사진·파일 고르기/카메라
- [ ] [참고] `photos/` — 사진 폴더 — 사람 확인 필요(그림 103장, 15.8MB)
- [ ] [참고] `photos_food/` — 사진 폴더 — 사람 확인 필요(그림 103장, 14.0MB)
- [ ] [참고] `special/index.html` — 특수학급 시간표 화면이 다른 학교(서울정문학교) 프로필 파일도 불러와요
- [ ] [참고] `tray/photos_baebong/` — 사진 폴더 — 사람 확인 필요(그림 381장, 10.1MB)
- [ ] [참고] `weather/img/people/` — 사진 폴더 — 사람 확인 필요(그림 12장, 2.6MB)
- [ ] [참고] `weather/img/places/photos/` — 사진 폴더 — 사람 확인 필요(그림 34장, 2.0MB)
- [ ] [참고] `weather/js/admin-evt.js:140` — iframe(다른 화면 끼워 넣기) — 주소가 변수예요 [허용 목록: 관리 화면 미리보기.]
- [ ] [참고] `weather/js/calendar-board.js:58` — IndexedDB 저장
- [ ] [참고] `weather/js/dayopen.js:931` — iframe(다른 화면 끼워 넣기) — 주소가 변수예요 [허용 목록: 하루 열기: 교사가 등록한 사이트를 끼워 넣어요. sandbox 에 allow-scripts+allow-same-origin 이 함께 있으면 격리가 약해질 수 있어요(같은 출처 주소일 때).]
- [ ] [참고] `weather/js/event-media.js:291` — iframe(다른 화면 끼워 넣기) — 주소가 변수예요 [허용 목록: 행사 영상 임베드(sandbox, 영상 주소는 교사 등록).]
- [ ] [참고] `weather/js/feedback.js:173` — 사용자가 적은 글이 서버로 나가는 길(weather/js/feedback.js)
- [ ] [참고] `weather/js/gallery-admin.js:170` — iframe(다른 화면 끼워 넣기) — 주소가 변수예요 [허용 목록: 관리자 미리보기 iframe(sandbox).]
- [ ] [참고] `weather/js/gallery-manage.js:197` — 사진·파일 고르기/카메라
- [ ] [참고] `weather/js/gallery.js:394` — iframe(다른 화면 끼워 넣기) — 주소가 변수예요 [허용 목록: 갤러리 링크형 프로그램을 sandbox·no-referrer 로 끼워 넣어요(주소는 교사 승인 자료).]
- [ ] [참고] `weather/js/gallery.js:469` — 사진·파일 고르기/카메라
- [ ] [참고] `weather/js/msgbox.js:139` — 사용자가 적은 글이 서버로 나가는 길(weather/js/msgbox.js)
- [ ] [참고] `weather/js/school-events.js:57` — IndexedDB 저장
- [ ] [참고] `weather/js/song-admin.js:27` — 사진·파일 고르기/카메라
- [ ] [참고] `weather/js/song-break.js:113` — IndexedDB 저장
- [ ] [참고] `weather/js/suggest.js:83` — iframe(다른 화면 끼워 넣기) — 주소가 변수예요 [허용 목록: 패들렛 미리보기 임베드(padlet.com). 허용 주소 목록에 padlet.com 이 없어요 — 필요하면 등록하세요.]
- [ ] [참고] `weather/js/tour-guard.js:118` — IndexedDB 저장
- [ ] [참고] `weather/schools/baebong/img/` — 사진 폴더 — 사람 확인 필요(그림 63장, 6.9MB)

## 6. 허용 목록으로 통과시킨 「데이터가 나가는 길」 (11곳)

rules.json allowedSenders 에 이유가 적힌 파일만 보내기가 허용돼요. 내용이 바뀌면(특히 body) 다시 확인하세요.

| 파일 | 줄 | 허용 이유 |
|---|---|---|
| `hub/js/api.js` | 66 | 학교 허브(교사용) 서버 호출. |
| `weather/admin/js/control.js` | 487 | 교사용 관리 화면(PIN·관리 열쇠로 로그인): 상황판 원격 제어·갤러리 관리. 학생 입력 화면이 아님. |
| `weather/admin/js/shim.js` | 60 | 교사용 관리 화면(PIN·관리 열쇠로 로그인): 상황판 원격 제어·갤러리 관리. 학생 입력 화면이 아님. |
| `weather/js/class-stats-sync.js` | 107, 186 | 반별 사용 통계(어느 반이 몇 분 썼는지 숫자만). 본문 칸: action, dev(기기 무작위 번호), cls(학급 이름 라벨), app, days. 학생 정보 없음. |
| `weather/js/feedback.js` | 173 | 의견 보내기: 사용자가 적는 자유 글(1000자)과 선택 연락처가 서버로 나가요. 코드는 이름·학생 정보를 받지 않는다고 안내하지만 글 내용은 도구가 검사할 수 없어요 — 사람 확인. |
| `weather/js/gallery-admin.js` | 62 | 갤러리 관리자 화면(교사용). |
| `weather/js/gallery.js` | 91 | 학교 갤러리 읽기/관리(교사 승인 후 게시). |
| `weather/js/msgbox.js` | 139 | 메시지함: 교직원이 적은 이름(또는 반)과 자유 입력 글이 서버로 나가요. 학생 이름·정보를 적지 않도록 안내하는지, 서버가 학교별로 나눠 저장하는지 사람 확인이 필요해요. |
| `weather/js/notices.js` | 88 | 공지 불러오기/교사 관리(Apps Script). |
| `weather/js/remote-ctl.js` | 124 | 상황판 원격 제어(교사용 PIN). |

### 진입 화면이 불러오는 파일(정적 추적)

- 특수학급 시간표 (`special/index.html`): 9개 파일 — `special/index.html`, `weather/schools/jeongmun.js`, `weather/schools/baebong.js`, `weather/js/school.js`, `weather/js/config.js`, `special/js/core.js`, `special/js/app.js`, `weather/js/timetable-core.js`, `special/js/mock.js`

## 7. 허용 목록·규칙 예외로 걸러진 것

| 규칙 | 걸러진 수 | 이유 |
|---|---|---|
| N-dynamic-fetch | 19 | PPT 에 넣을 그림(저장소 안 파일)을 읽어요. 주소는 코드 안 그림 경로. |
| N-iframe-allowed | 6 | 인쇄 미리보기용 빈 iframe(주소 없음). |
| P-email-allow | 16 | 허용 목록(가짜·시험·noreply) |
| P-name-allow | 8 | 허용 목록(이름 오탐) |
| P-phone-fake | 3 | 시험용 가짜 번호(명백히 가짜인 꼴)는 넘겨요. |
| P-pin6-test | 6 | 시험 코드의 가짜 PIN |
| P-rrn-allow | 2 | 허용 목록(시험용 가짜 주민번호) |
| P-secret-allow | 2 | 허용 목록(비밀 꼴) |
| P-secret-ident | 1 | 값이 이름(변수명)처럼 보임 |
| S-filereader | 8 | 달력 PPT 그림 처리. |
| S-ignored-line | 17 | 허용된 모양(JSON·SVG·옛 사진 정리) |
| S-objecturl | 17 | 허브의 글자 파일 내려받기. |
| S-todataurl | 17 | 달력 PPT 그림 처리. |

## 8. 한계

- 정적 분석: 코드를 실행하지 않고 글자 모양만 봐요. 주소·변수를 이어 붙여 만드는 요청, 난독화, 서버 쪽 코드(Apps Script 안)는 못 봐요.
- 학생 정보 추적은 「요청 근처 몇 줄에 별칭·사진 같은 이름이 있는가」만 봐요. 변수 이름을 바꾸면 놓칠 수 있어요.
- 사진 폴더는 파일 이름·카메라 흔적(EXIF)만 봐요. 얼굴이 있는지는 사람이 봐야 해요.
- 한글 실명 탐지는 ‘학생·선생님·이름’ 곁의 글자 모양만 봐서 오탐·미탐이 있어요.
- 커밋 기록은 `--history` 로 몇 가지 패턴만 점검해요.
