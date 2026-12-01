# 오늘의 날씨 상황판 (서울정문학교)

교실 전자칠판(1920×1080)용 날씨·미세먼지 상황판입니다. 빌드 과정이 없는 HTML/CSS/JS라서 GitHub Pages에서 바로 돌아갑니다.

- 주소: https://viceom81.github.io/meal-tray/weather/
- 시간 칩: 16시부터는 저절로 '내일' 9~15시로 바뀌고, 그 전에는 '오늘'을 보여 줘요(`js/config.js`의 `tomorrowFromHour`). 점검할 때는 `?day=today|tomorrow`.
- 그림이나 코드를 바꾸면 `index.html`의 `APP_V` 값과 `?v=` 값을 함께 올려 주세요. 그래야 전자칠판 브라우저가 예전 파일을 쓰지 않아요.
- 점검용 주소: `?state=clear|mostly_cloudy|cloudy|rain|shower|snow|dust_bad`, `?season=spring|summer|autumn|winter`, `?motion=calm|off`, `?bar=open`

## 화면 층
배경판(날씨별, `img/plates/`) → 계절 층(나무·화분, `img/season/`, 날짜로 자동) → 마스코트 → 캔버스 움직임(`js/scene.js`) → 화면 요소(`js/app.js`)

- 움직임: 구름이 흐르고, 맑은 날에는 해가 은은하게 빛나요. 비가 오면 빗줄기와 바닥 물결, 눈이 오면 흔들리며 내리는 눈, 미세먼지가 나쁘면 떠다니는 먼지와 뿌연 공기가 나와요. 계절마다 봄 꽃잎·가을 낙엽·여름 반짝임·겨울 눈 한두 송이가 보여요. 시간 칩을 누르면 약 1초 동안 부드럽게 바뀌어요.
- 탭을 숨기면 움직임이 멈춰요. 기기에서 '동작 줄이기'를 켜 두면(`prefers-reduced-motion`) 입자 수와 속도를 줄인 차분한 화면으로 바뀌어요.

## 파일로 바꾸는 것(코드 수정 필요 없음)
- 마스코트: `img/mascot/mascot_rect.json`(자리, 움직임 그림, 날씨 소품)과 같은 이름의 PNG 파일
- 옷차림 사람 그림·문구·기온 구간: `img/people/people.json` (기본값: 28℃ 이상 더움, 20~27℃ 따뜻함, 12~19℃ 쌀쌀함, 11℃ 이하 추움, 비·눈이 오면 비옷, 미세먼지 '나쁨' 이상이면 마스크 추가)
- 하단 바 버튼: `bar/bar_spec.json` (지금은 옷차림·미세먼지·급식·시간표·달력·하루 일과·학습지 7개. 학습지는 `worksheet/`가 새 창으로 열리고, 시간표·달력·하루 일과는 '준비 중' 창이 떠요)
- 소리: `sounds/manifest.json` (출처는 `sounds/CREDITS.md`)
- 전광판 문구: `js/config.js`의 `ledItems`

## 날씨 자료
- **실시간 자료**: `js/api/`(Open-Meteo 예보·대기질, 키 없음)가 `WeatherData.load`를 대신합니다. 30분마다 새로 받고 브라우저에 저장해 두며, 받지 못하면 저장해 둔 자료나 예시 자료를 보여 줘요. 자세한 내용은 `README-api.md`에 있어요. 화면 왼쪽 위에 '업데이트 HH:MM'이 나오고, 예시 자료일 때는 '예시 날씨(연습용)'도 함께 나와요.
- 점검용 주소: `?mock=1`(예시 자료), `?fresh=1`(저장 자료 무시)
- `js/weather-data.js`에는 예비용 기상청·에어코리아 직접 연결부가 있어요(지금은 쓰지 않음). 학교 주소(관악구 난향3길 31)의 기상청 격자는 nx=59, ny=124이고, 측정소는 관악구예요. SKY/PTY 값으로 상태를 정하고, 그 상태에 따라 기상청 아이콘·배경·소리를 고릅니다.
- **인증키는 저장소에 올리지 않아요.** GitHub Pages는 공개 사이트라서 `config.js`에 적은 키가 누구에게나 보입니다.

### TODO: GitHub Actions로 자료 받기 (아직 만들지 않음)
1. 저장소 Settings → Secrets에 `DATA_GO_KR_KEY`를 넣어요.
2. `.github/workflows/weather.yml`을 만들어서 학교 시간(평일 07~16시)에 30분마다 실행해요. 기상청 3종과 에어코리아 API를 받아 `weather/data/board.json`으로 저장하고 커밋합니다. 급식 사진 자동 추가와 같은 방식이에요.
3. `weather-data.js`가 `data/board.json`을 먼저 읽고, 없거나 오래됐으면 예시 자료(또는 키 없이 쓰는 공개 API)를 쓰게 해요.
4. 이렇게 하면 키는 Secrets에만 있고, 브라우저의 CORS 문제도 생기지 않아요.

## 출처
- 날씨 아이콘: 기상청 날씨누리(www.weather.go.kr). 공공누리 제4유형(출처표시·상업적이용금지·변경금지)이며, 원본을 바꾸지 않고 그대로 씁니다(`img/kma/SOURCE.txt`).
- 소리: `sounds/CREDITS.md`. CC BY 음원은 화면의 '소리·그림 출처' 창에 저작자를 표시해요.
- 글꼴: 배달의민족 주아체(BM JUA). SIL Open Font License 1.1을 따릅니다.
- 마스코트와 옷차림 그림은 서울정문학교 캐릭터 '정이·무니'예요(2026 PBS 원본 그림). 학교 그림과 아이콘도 학교에서 직접 만들었어요.
