# 우리 반 시간표 — 핵심 모듈 안내 (`weather/js/timetable-core.js`)

상황판(`/weather/`)과 시간표 페이지(`/timetable/`)가 **같은 모듈·같은 저장 칸**을 써요. 반 설정·고치기·장소는 어디서 바꿔도 다른 화면에 바로 반영돼요.

```js
import * as TT from '../weather/js/timetable-core.js';   // /timetable/ 에서
// (선택) 시정표·장소 목록·그림 묶음을 상황판과 같게: <script src="../weather/js/config.js"></script> 를 먼저
```
설정 화면(첫 설정·장소 고르기·전공과 입력)은 `weather/js/timetable-ui.js` (`openWizard`, `openPlacePicker`, `openManualEditor`, host = 무대 요소 또는 `document.body`).
상황판 팝업·설정 메뉴·네온 간판 연결은 `weather/js/timetable-board.js`.

## 1. 우리 반(기기마다)
| 함수 | 설명 |
|---|---|
| `getClass()` | `{course:'초등'|'중학'|'고등'|'전공과', grade, classNo, nickname}` 또는 `null`. 상황판 '과정'(`jm-weather.notices.course`)과 학교급이 다르면 `null`(다시 고르기) |
| `saveClass(c)` | 저장 + 상황판 '과정'(네온 교시·정문 소식 필터)도 같이 바꿈. `jm-tt-class` 이벤트 |
| `getSavedClass()` · `clearClass()` · `onClassChange(cb)` | |
| `formatClassLabel(course, grade, classNo)` / `formatClassLabel(cls)` | 복도 이름표 꼴: **초6-1 · 중1-2 · 고3-1 · 전공1-2**. 이름표 모양 CSS: `css/nameplate.css` (`.np`, `.np-tag`, `.np-pick`) |
| `JEONGONG_MAP` | 전공과: 나이스 GRADE 7 · 1~4반 → 전공1-1, 1-2, 2-1, 2-2 (이름표 팀 가정, 확인 필요) |
| `classLabel(cls, {full})` | `초6-1` (full: `초6-1 햇살반`) · `classSpoken(cls)` 음성용 `초등 6학년 1반` |
| `classKey(cls)` / `parseClassKey('초등-6-1')` | 저장 열쇠 `과정-학년-반` |
| `getClassList({force, cacheOnly})` | 나이스 classInfo(B10/7010457, 올해 학년도) → `{초등:{1:[1,2],…}, 중학, 고등, 전공과}` 7일 보관, 실패 시 2026 기본값 |
| `COURSES` · `courseInfo(id)` · `courseFromShared(v)` · `sharedCourse()` | 과정 표(나이스 이름·시정표·학년) |

## 2. 시간표 받기 · 보기
- 나이스 `spsTimetable`(열쇠 없음, 한 번에 5줄): **교시(PERIO)마다 한 주(월~금)** 를 불러 모아요(반·주당 6~7번). `list_total_count` 가 받은 줄보다 많으면(같은 교시 겹친 줄) 빠진 날만 날짜별로 다시. `[기]` 앞말 떼기, 겹친 줄은 첫 줄만. 반·주마다 **6시간** 보관, 인터넷이 안 되면 저장본(`source:'stale'`).
- 전공과: 나이스 자료 없음 → `getManual(cls)` / `saveManual(cls, {1:[…],…,5:[…]})` (1=월). `setManualBackend({load, save})` 자리(TODO).
- **반 목록(classInfo)**: 열쇠 없이는 학년마다 앞 5반만 오고, 쪽 넘기기(`pIndex`)와 반 번호(`CLASS_NM`)로 물어도 같은 5줄이에요(2026-12-29 확인). 그래서 `list_total_count`(모두 몇 반)를 보고 뒤 번호를 채워요(`classNumbersOf`). 못 받은 반은 화면의 「＋ ○반 더하기」로 더하고, `jm-weather.tt.classextra` 에 학년도 동안만 남아요. 시험 `weather/test/timetable/class-list.test.mjs`, 화면 `weather/test/flag/flag-classes.pw.mjs`.
- 열쇠가 생기면 `localStorage['jm-weather.tt.neisKey']` 또는 `WEATHER_CONFIG.timetable.neisKey` → 한 번에 받기.

| 함수 | 결과 |
|---|---|
| `getTimetable(classKey|cls|null, {from, to}, {isOffDay, includeRemoved=true})` | **페이지·학습지·PPT 공통.** `{cls, days:[{date, ymd, off, source, rows}]}` (기본 이번 주 월~금) |
| `getDay(cls|null, date, {isOffDay})` | `{cls, date, ymd, off, rows, empty, source, stale}` (빠진 칸 숨김 — 상황판용) |
| `getWeekView(cls|null, anyDay, opts)` | 한 주 `{cls, monday, source, days:[{date, ymd, off, rows}]}` |
| `nextSchoolDay(cls, from, opts)` | 다음 수업일 `getDay` 결과 |
| `getWeek(cls, anyDay, {force, cacheOnly})` | 날것 `{monday, days:{ymd:[과목…]}, source:'neis'|'cache'|'stale'|'manual'|'none'|'error'}` |
| `buildDay(cls, date, subjects, opts)` | 시정표 + 과목 + **고치기 층** → rows |
| `markRows(rows, now, date)` | 각 줄 `state: 'past'|'now'|'next'|'later'` |
| `currentPeriod(rows, now)` · `nextPeriod(rows, now)` · `dayPhase(rows, now)` | `before|class|lunch|break|after|empty` |
| `currentRowSync(now)` · `neonLabelSync(now, '초등')` | 캐시만 보는 동기 함수(네온 간판·음성) |
| `speechFor(day, now)` | "오늘 1교시 자립생활, … 공부를 해요. 지금은 의사소통 시간이에요." |
| `bellTable(course)` | 시정표(정본: `config.js` 의 `bell`, 없으면 내장 같은 값) |

**row 모양**
```js
{ kind:'class'|'lunch', period:2, label:'2교시', start:'9:50', end:'10:30', startMin, endMin,
  subject:'체육', icon:{src, alt, fallback, slug, border:'blue'|'green'},
  place:'체육관', placeFrom:'date'|'slot'|'subject'|'base'|'weekly', placeIcon:{src, alt, fallback, photo},
  source:'neis'|'manual'|'weekly'|'date', neisSubject:'의사소통', edited:true, removed:false, note:'' }
```
쉬는 날: `isOffDay(date)` 를 넘기면(상황판은 학사일정 반영 `Bell.isOffDay`) 그날 `off:'겨울방학'` 처럼. 없으면 주말만. 그날만 고친 칸이 있으면 쉬는 날이어도 보여요.

## 3. 시간표 고치기(덮어쓰기 층) — 나이스와 실제가 다를 때
순서: **그날만(date) > 매주(weekly) > 나이스(neis)/직접 입력(manual)**. 이 기기 `localStorage['jm-weather.tt.ovr.<과정-학년-반>']`.

```js
TT.setOverride({ classKey:'초등-6-1', scope:'weekly', weekday:3, period:2, subject:'체육', place:'체육관', note:'' }); // 매주 수 2교시
TT.setOverride({ classKey:'초등-6-1', scope:'date', date:'20261202', period:3, subject:'학급 산책' });              // 그날만(자유 글 = 기본 그림)
TT.setOverride({ classKey:'초등-6-1', scope:'date', date:'20261202', period:6, remove:true });                     // 그 칸 없음(하교·행사)
TT.setOverride({ classKey:'초등-6-1', scope:'weekly', weekday:3, period:7, subject:'방과후' });                      // 교시 늘리기
TT.clearOverride({ classKey, scope:'weekly'|'date', weekday|date, period });   // 나이스대로 되돌리기(scope 빼면 둘 다)
TT.clearAllOverrides(classKey); TT.listOverrides(classKey);  // [{scope, weekday|date, period, subject?, place?, note?, remove?}]
TT.subjectChoices();   // [{name, slug, icon}] 그림 표의 모든 과목(별칭은 하나로) — 자유 글도 받아요
```
- 고친 칸: `row.edited=true`, 원래 과목 `row.neisSubject` → 페이지에서 "나이스: 수학 → 고침: 체육" + [나이스대로 되돌리기].
- `getTimetable` 은 빠진 칸도 `removed:true` 로 돌려줘요(되돌리기 버튼용). `getDay`(상황판)는 숨겨요.
- 고친 칸의 `place` 가 장소 층보다 먼저('-' = 장소 없음). 2주 지난 '그날만'은 저장할 때 정리.
- 바뀌면 `window` 이벤트 **`jm-timetable-changed`** (`TT.onTimetableChange(cb)`), 다른 탭은 `storage` 이벤트(열쇠 `jm-weather.tt.ovr.*`, `tt.places.*`, `tt.manual.*`). 상황판 팝업·네온 간판은 바로 다시 그려요.

**다른 기기로 옮기기**: `exportOverrides(classKey?)` → JSON 글(고치기·장소·전공과 입력, 파일/QR), `importOverrides(json, {replace})` → 넣은 반 수.

**여러 기기 함께 쓰기(선택)**: `setSync({auto:true})` 후 `syncPull(cls)` / `syncPush(cls)`. 정문 소식 웹 앱(`notices-backend/Code.gs`)의 `ttGet`(GET)·`ttSet`(POST), 교사·관리자 비밀번호. 주소·교사 비밀번호는 상황판 설정이 저장한 값(`jm-weather.notices.api`, `…tpin`). **웹 앱 다시 배포 필요**(DEPLOY.md). 배포 전에는 기기에만 저장(오류 없음).

## 4. 과목 그림
- `subjectIcon(name)` → `{src, alt, fallback, slug, border}` · `subjectSlug(name)` · `SUBJECTS`(그림 팀 `mapping.json` 59키 그대로, 없으면 `study`)
- **기본 = 'new'(학교가 새로 그린 그림)**, 숨은 스위치 `WEATHER_CONFIG.subjectIconSet = 'new' | 'cards'`(config.js 맨 위). 순서: 기기 `setIconSet()` > `subjectIconSet` > `timetable.iconSet`
- (이전 표기) `WEATHER_CONFIG.timetable.iconSet = 'new' | 'cards'` (기기별 `setIconSet()`), 폴더 `img/subjects/` · `img/subjects/cards/`(코팅 카드, 비어 있으면 새 그림으로)
- `<img src=icon.src data-alt=icon.alt data-fallback=icon.fallback>` + `onerror → TT.iconOnError(img)` (카드 → 새 그림 → 일반 그림)
- 점심(식판)·하교(스쿨버스)·등교·조회(교문)·쉬는 시간(기지개)·방과후(가방) 그림은 2026-12-02에 최종으로 그렸어요(`lunch/home/morning/rest/after.png`). 원본 SVG·생성 스크립트: `/home/claude/school_art/subject_icons_final/`.

### 그림체 결정 (A 코팅 카드 vs B 새 그림 → **B 채택**, 선생님 위임으로 우리가 정함)
1. 한 장에 물건 하나, 같은 윤곽 없는 부드러운 입체·높은 대비로 그려 중증 지적장애 학생이 한눈에 알아봐요. 코팅 카드(A)는 클립아트·사진이 섞여 그림체가 제각각이고 기본교육과정 과목 그림이 없어요.
2. 정이·무니·미세먼지 아이콘과 같은 그림체라 한 화면에서 어울리고, 기상청 날씨 아이콘(원본 그대로)과 섞이지 않게 그림 영역이 따로 있어요.
3. A는 출처 불명(공개 GitHub에 못 올림). 필요하면 `subjectIconSet:'cards'` + `img/subjects/cards/` 에 넣으면 돼요(없는 그림은 새 그림으로 자동 대체).

## 5. 장소 카드
층: **고친 칸 place > 날짜·교시 > 요일·교시 > 우리 반 과목 기본 > 학교 기본표 > 없음** (기본은 아무 장소도 없음)
- `placeFor(cls, date, period, subject)` → `{place, from}` · `basePlace(...)` 학교 기본표만
- `setSubjectPlace(cls, subject, place)` · `setSlotPlace(cls, weekday1to5, period, place)` · `setDatePlace(cls, date, period, place)` (`''` 지움, `'-'` 이 칸 없음) · `getClassPlaces(cls)`
- `PLACES`(22곳, slug = 사진·그림 파일 이름) · `placeList()` · `placeLabel(name)`(별칭 → 대표 이름: **체육관 → 운동놀이실**, 운동장 → 운동장(중정)) · `placeIcon(name)` → `{src(사진 400×400, 없으면 그림), photo, photoWide(800×600), icon, label}`
- 장소 카드 모양: 빨간 테두리(#FF0000) + 사진(없으면 그림) + 아래 이름. 사진 17곳(`img/places/photos/`, 개인정보 흐림 처리 · 선생님 확인 권장), 그림 24곳(`img/places/`)
- **학교 기본표**: `weather/data/places_base.json` — 엑셀/CSV 에서 `python3 weather/tools/places_to_json.py 장소표.xlsx` (열: 과정, 학년, 반, 요일, 교시, 과목, 장소 · 빈 칸 = 모두 · 예시 `data/places_base.sample.csv`). 더 자세한 줄이 이겨요.

## 6. 시험
`node weather/test/timetable/core.test.mjs` — 가짜 나이스(`test/timetable/mock-neis.js`, 2026-11-30 주 실제 응답 833줄)·가짜 시계로 28개 반 한 주 비교, 상태·장소·전공과·고치기·옮기기 점검. `setClock(fn)` · `setFetch(fn)`.
상황판 점검 주소: `?tt=popup|setup|places|manual`, `?nudge=0`, `?date=2026-12-02&time=10:05`.

## 시간표 활동 — 수준별 4단계·곁보기·설정 (/timetable/ ‘오늘의 시간표 활동’)
- 수준: 1 따라 놓기(흐린 그림·큰 화살표·카드 2~3장) · 2 보고 놓기(옆 시간표·힌트) · 3 기억해서 놓기(‘잘 봐요’ n초 뒤 가림·다시 보기) · 4 고르기·말하기(질문 3개/5개, 그림 고르기 또는 말로).
- 시간표 곁보기: 활동 위쪽 ‘시간표 보기’ 켜짐/꺼짐(왼쪽·오른쪽 자리는 설정). 꺼지면 ‘기억해서 하기’.
- 설정(⚙, 활동 시작 전에는 시간표 쪽 ‘활동 설정’): 수준·시간표 보기/자리·처음 보여 주는 시간·카드 수·힌트·칭찬 소리·할 단계·결과 자동 다음. 저장: `localStorage['jm-weather.tt.activity']`(이 기기). 소리는 상황판 `jm-weather.soundPrefs`(master·voice·chime)를 따라요.
- 마치면 `document` 에 `jm-usage` 이벤트 `{type:'timetable_activity', detail:'level-N'}`.
- PPT(`ppt.js`)는 모양 그대로, 발표자 메모에 수준별 진행 안내만 넣었어요.
## 7. 하루 일과 창 (`js/day-schedule.js`, `css/day-schedule.css`)
하단 바 '하루 일과'(`bar_spec.json` btn_daily, action popup `popup_day_schedule`) → 누를 때만 불러오는 ES 모듈. 시정표(`bellTable(과정)`) + 오늘 우리 반 과목(`TT.getDay`)으로 등교·조회 → 1교시… → 점심 → … → 하교를 그림 카드로 보여 줘요(반 없으면 교시 이름만, 쉬는 날이면 안내 띠).
지금 칸 반짝임·움직이는 '지금' 표시·지난 칸 ✓, 정이·무니 말풍선, 카드 누르면 읽어 줌, 오른쪽 위 교사용 스위치(가로/세로, 시간 켬/끔, 인쇄). 인쇄: A4 '하루 일과표' 쉬움(그림·✓ 동그라미)/보통(시간 포함) PDF 내려받기·바로 인쇄(`JMDay.print({level, mode:'pdf'|'print'|'canvas'})`). 쓰면 `jm-usage {type:'day_schedule', detail:'open'}` 이벤트.
