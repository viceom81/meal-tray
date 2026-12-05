# 날씨·미세먼지 실시간 자료 연결 (정문학교 상황판 · 서울정문학교)

## 1. 지금 어떻게 움직이나요
- 상황판을 열면 브라우저가 **Open-Meteo**(무료, 인증키 없음)에서 날씨와 미세먼지를 바로 받아 옵니다.
  - 날씨: `https://api.open-meteo.com/v1/forecast` (기온·체감·습도·강수확률·강수량·날씨코드·구름양·풍속·적설, 오늘·내일 48시간)
  - 미세먼지: `https://air-quality-api.open-meteo.com/v1/air-quality` (PM10·PM2.5, Copernicus CAMS 전 지구 대기질 모델)
- 위치: 서울정문학교(서울 관악구 난향3길 31) — 위도 37.4616, 경도 126.9164.
- **30분마다** 새로 받습니다(전자칠판 상시 켜짐). 받은 자료는 그 브라우저(localStorage)에 저장해 둡니다.
- 인터넷이 끊기면 → 마지막으로 받은 자료를 지금 시각에 맞춰 다시 보여 줍니다(`stale: true`).
  저장된 자료도 없으면 → **예시 자료**로 화면을 유지하고 화면 왼쪽 위에 '예시'를 띄웁니다.
- GitHub Pages(viceom81.github.io)에서 두 주소 모두 바로 불러지는 것(CORS)을 2026-12-01에 확인했습니다.

## 2. 파일
| 파일 | 하는 일 |
|---|---|
| `config.js` | 학교 이름, 좌표, 공급자 선택, 새로고침 간격, 기준값(바람·미세먼지·옷차림) |
| `weather-data.js` | 자료 받기·바꾸기·캐시. `getBoardData()` 하나만 부르면 됩니다 |
| `weather-data-bridge.js` | 지금 웹앱(app.js)에 코드 수정 없이 꽂는 연결부 |
| `test/` | 샘플 응답과 자동 시험(`npm test` 또는 `node --test test/weather-data.test.mjs`) |

## 3. 날씨 낱말 정하는 법(기상청 표현으로 맞춤)
Open-Meteo는 세계기상기구(WMO) 날씨코드를 줍니다. 이것을 기상청 단기예보의 **하늘상태(SKY)·강수형태(PTY)** 로 바꾼 뒤, 기상청 아이콘(img/kma)을 그대로 씁니다.

| WMO 코드 | 기상청 표현 | 화면 상태 | 아이콘 |
|---|---|---|---|
| 0·1 (구름 60% 미만) | 맑음 | clear | kma_01_clear |
| 2 (구름 30% 미만이면 맑음) / 0·1인데 구름 60% 이상 | 구름많음 | mostly_cloudy | kma_02_mostly_cloudy |
| 3·45·48 (안개 포함) | 흐림 | cloudy | kma_03_cloudy |
| 51·53·56 | 빗방울 | rain | kma_09_drizzle |
| 55·57·61~67 | 비 | rain | kma_04_rain |
| 비 코드 + 적설 있음 | 비/눈 | rain | kma_05_rain_snow |
| 이슬비 + 적설 | 빗방울눈날림 | snow | kma_10_drizzle_snowflurry |
| 80~82 | 소나기 | shower | kma_08_shower |
| 71·77 (약한 눈) | 눈날림 | snow | kma_11_snowflurry |
| 73·75·85·86 | 눈 | snow | kma_07_snow |
| 95~99 | 천둥번개 | thunder (배경은 rain) | kma_04_rain (기상청 세트에 뇌우 그림 없음) |

- 풍속 **9 m/s 이상** → `windy: true` (비·눈이 없으면 소리 상태 `windy`).
- 미세먼지 등급(환경부 기준): PM10 좋음 0~30 · 보통 31~80 · 나쁨 81~150 · 매우나쁨 151~ / PM2.5 좋음 0~15 · 보통 16~35 · 나쁨 36~75 · 매우나쁨 76~. 둘 중 나쁜 쪽이 종합 등급. **나쁨 이상이고 비·눈이 아니면** 배경을 `dust_bad`로.
- 옷차림(`outfit` 칸): 상황판 전체와 같은 기준(`js/temp-bands.js`) — 체감온도 8구간(`js/config.js` mascotOutfit.bands)을 4칸으로 묶어 더워요(23° 이상) hot · 따뜻해요(17~22°) mild · 쌀쌀해요(9~16°) cool · 추워요(8° 이하) cold, 비면 rain(눈은 4칸 그림), 미세먼지 나쁨 이상이면 마스크 추가. 체감온도 `current.feelsLike` 도 같은 식이에요.
- 체감온도: 기상청 식(겨울 바람냉각, 여름 습구온도 식)으로 다시 계산합니다.

## 4. 출처 표시(꼭 화면에 보이게)
- **Weather data by Open-Meteo.com** (https://open-meteo.com/) — 자료 이용허락 CC BY 4.0. Open-Meteo는 자료를 보여 주는 곳 가까이에 링크를 두라고 안내합니다.
- 미세먼지: Copernicus Atmosphere Monitoring Service(CAMS) via Open-Meteo.com
- Open-Meteo 무료 사용은 **비상업용**만 됩니다(학교 수업용 OK). 하루 1만 번 미만 — 상황판은 30분마다 2번이라 하루 약 100번입니다.

## 5. Open-Meteo와 기상청 자료의 차이(알아 두기)
- Open-Meteo의 기상청 모델(KMA)은 **2026-03-31부터 갱신이 멈췄습니다**(호출하면 값이 모두 비어 있음, 2026-12-01 확인). 그래서 지금은 `best_match`(여러 나라 전 지구 모델을 자동으로 섞음)를 씁니다. 기상청 동네예보(5km 격자)보다 거칠어서 기온이 1~2℃, 비 시작 시각이 1~2시간 다를 수 있습니다.
- 미세먼지는 **측정값이 아니라 모델 예측값**(약 45km 격자)입니다. 에어코리아 관악구 측정소 값과 차이가 날 수 있습니다(특히 황사·고농도일 때).
- 강수확률은 기상청 POP와 계산 방식이 다릅니다.

## 6. 공공데이터포털 키를 받은 뒤 바꾸는 법(계획 — 지금은 만들지 않음)
GitHub Pages는 공개 사이트라서 `config.js`에 키를 적으면 누구나 볼 수 있고, 공공데이터포털 API는 브라우저에서 바로 부르면 막히는 경우가 많습니다. 그래서 **GitHub Actions가 키를 숨긴 채 대신 받아서 JSON 파일로 저장**하고, 상황판은 그 파일만 읽게 합니다(급식판 사진 자동 추가와 같은 방식).

1. 공공데이터포털에서 '기상청_단기예보 ((구)_동네예보) 조회서비스', '한국환경공단_에어코리아_대기오염정보' 활용 신청 → 일반 인증키(Decoding) 받기.
2. GitHub 저장소 → Settings → Secrets and variables → Actions → `DATA_GO_KR_KEY` 이름으로 키 저장(이 값은 저장소 파일에 절대 적지 않음).
3. 워크플로 `.github/workflows/weather-data.yml` 추가(예정):
   - 일정: 30분마다(`cron: '*/30 * * * *'`, 단기예보는 하루 8번 발표 02·05·08·11·14·17·20·23시+10분).
   - 기상청: `getVilageFcst`(nx=59, ny=124) + `getUltraSrtNcst` + `getUltraSrtFcst` → `weather/data/kma.json`
     모양: `{ "fetchedAt": "ISO 시각", "nx":59, "ny":124, "vilage":[item…], "ultraNcst":[item…], "ultraFcst":[item…] }` (공공데이터포털 item 그대로)
   - 에어코리아: `getMsrstnAcctoRltmMesureDnsty`(stationName=관악구, dataTerm=DAILY, ver=1.3) → `weather/data/airkorea.json`
     모양: `{ "fetchedAt": "ISO 시각", "station":"관악구", "items":[item…] }` (최신이 앞)
   - 바뀐 파일만 커밋.
4. `config.js` 두 줄만 바꾸면 끝(화면 코드 수정 없음):
   ```js
   provider: 'kma-json',          fallbackProviders: ['open-meteo'],
   dustProvider: 'airkorea-json', dustFallbackProviders: ['open-meteo-air'],
   ```
   JSON이 없거나 6시간보다 오래되면 자동으로 Open-Meteo로 돌아갑니다. 화면 출처 문구도 자동으로 '기상청 단기예보'·'에어코리아'로 바뀝니다.
