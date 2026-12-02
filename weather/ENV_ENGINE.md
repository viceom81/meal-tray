# 실시간 환경 엔진 (js/env-engine.js · js/sun-position.js)

"지금 교실 창밖, 학교 앞에 서 있으면 보이는 모습"에 가깝게 그림의 빛·색·불빛·안개·비/눈 세기를 **연속으로** 바꿔요.
예전처럼 새벽·낮·노을·밤 4단계로 툭툭 바뀌지 않고, 해 높이와 실제 날씨 값으로 1분마다 조금씩 이어서 바뀝니다.

## 1. 자료

| 무엇 | 어디서 | 간격 |
|---|---|---|
| 날씨 값 | Open-Meteo `/v1/forecast` (키 없음), 학교 좌표 37.4616, 126.9164, `timezone=Asia/Seoul`, `wind_speed_unit=ms`, `past_days=1&forecast_days=3` | 12분마다 새로 받기 |
| 그 사이 | 시간 자료를 **1분 단위 직선 보간** (바람 방향은 바람 벡터로 보간) | 1분마다 |
| 해·달 | `js/sun-position.js` 로 브라우저에서 계산(외부 라이브러리 없음) | 1분마다 |

- 받는 값(hourly): `temperature_2m, relative_humidity_2m, precipitation, rain, showers, snowfall, weather_code, cloud_cover, cloud_cover_low/mid/high, visibility, wind_speed_10m, wind_direction_10m, wind_gusts_10m, shortwave_radiation, direct_radiation, diffuse_radiation, is_day`
- current(15분 자료): 구름량·습도·기온·바람·돌풍·날씨코드. '지금'은 current 를 더 믿고, current 시각에서 45분 멀어질수록 시간 자료로 넘어가요.
- `minutely_15` 는 Open-Meteo 문서상 중부 유럽·북미만 실제 15분 자료이고 **한국은 시간 자료를 보간한 값**이라 받지 않고 직접 보간해요.
- 일사량·강수량·돌풍은 "앞선 1시간 평균/합계"(시각 표시는 끝 시각)라서 **30분 앞으로 옮겨** 보간해요.
- 실패하면 앞서 받은 자료(localStorage `jm-env.v1`, 6시간까지) → 그것도 없으면 지금 날씨 상태(clear·cloudy·rain…)의 대표값으로 계속 움직여요.
- 미세먼지 '나쁨/매우나쁨'(기존 날씨판 자료 `WEATHER_BOARD.dust.overall`)이면 뿌연 공기(haze)를 더해요.

## 2. 해·달 계산 (js/sun-position.js)

`JMSun.sun(date, lat, lon)` → `{alt, az}` (도, 방위 북0·동90·남180·서270, 지평선 근처 대기 굴절 포함)
`JMSun.moon(date, lat, lon)` → `{alt, az, phase(0 새달 · 0.5 보름), fraction(밝은 비율)}`
`JMSun.times(date, lat, lon)` → 해 뜸·짐·시민박명(-6°)·남중 시각
J2000 평균 궤도 요소 공식(공개 천문 공식)을 짧게 옮겨 쓴 자체 코드. 2026-12-02 서울: 해 뜸 07:30, 짐 17:16, 남중 고도 30.7° (확인함).

## 3. 화면에 하는 일

| 층 | 하는 일 | 근거 값 |
|---|---|---|
| `#envPlates` (배경판 바로 위) | 지금 날씨판의 새벽·낮·노을·밤 그림 4장을 **해 고도로 섞어요**(가중 평균). 흐리면 노을판 비중을 줄여 회색 저녁이 되게 | `sunAlt`, `overcast` |
| `#envPlates` 필터 | 밝기·대비·채도 | `light`(밝기)와 그림이 원래 나타내는 밝기의 차이, 흐림·안개·비 |
| `#envSky` (하늘 띠만) | 계산한 하늘색(위→아래)을 살짝 덧칠 | `colors.skyTop/skyBottom` |
| `#seasonLayer` 필터 | 나무·화분도 같은 밝기(밤에는 판 섞임만큼 더 어둡게) | 위와 같음 |
| `#envTint` (지붕선 아래만) | 곱하기 색(박명의 푸른빛, 비·흐림의 회청색), 부드러운 빛(황금 시간 주황, 눈 오는 날 푸른 흰빛), 햇빛 방향(남향 건물 가정, 오전은 오른쪽·오후는 왼쪽이 밝게) | `sunAlt`, `sunAz`, `directFrac`, `rainRate`, `snowRate` |
| `#envTint` 안개 | 시정 5 km 아래부터 안개 막 + 천천히 흐르는 안개 무늬(img/env/fog.png). 비·눈 때문에 시정이 낮을 때는 거의 안 씌워요. 안개 색은 한밤만 어둡고 새벽·낮엔 흰 회색, 그림에 쓰는 세기(`_fx.fogV`)는 해가 높아질수록 옅어지고(정오 쪽 약 40 %) 밝기를 누르지 않아요. 해·달 그림은 흐려질 뿐 숨지 않고(`--fog-sun-*`), 건물 그림은 살짝 부드러워져요 | `visibility`, `humidity`, `cloudLow` |
| `#nightLights` | 창문·차양 불빛이 **밝기가 떨어지면** 서서히 켜져요(해 질 녘, 어두운 비 오는 날 낮에도 조금) | `light` |
| `#starsImg` | 어둡고(해 -5° 아래) **구름이 적을 때만** 별, 구름·안개·밝은 달에 따라 흐려져요 | `sunAlt`, `opacity`(가림), `fog`, `moonFraction` |
| scene.js 비·눈 입자 | 매 프레임 JM_ENV 를 읽어 개수·길이·굵기·속도(이슬비↔폭우), 기울기(바람 동서 성분), 돌풍 출렁임 | `rainRate`/`precipRate`, `snowRate`, `windSpeed`, `windDir`, `gust` |

시간 칸(9~15시, 오늘/내일)을 누르면 **그 시각의 예보 값 + 그 시각의 해 위치**로 같은 계산을 해요(`isNow:false`). '지금'을 누르면 다시 실시간.
CPU: 엔진 계산·색 바꾸기는 1분에 한 번(CSS 전환 2.5초), 매 프레임 일은 입자만.

## 4. window.JM_ENV (다른 모듈과의 약속)

값이 바뀌면 `window` 에 `'jm-env'` 이벤트(`e.detail` = 같은 객체).

| 이름 | 단위·범위 | 뜻 |
|---|---|---|
| `time` | ISO 문자열 | 이 값이 나타내는 시각 |
| `isNow` | bool | true 지금 / false 시간 칸(예보) |
| `source` | `live`·`cache`·`mock`·`state` | 자료 출처 |
| `sunAlt`, `sunAz` | 도 | 해 고도·방위 |
| `moonAlt`, `moonAz`, `moonPhase`, `moonFraction` | 도, 0~1 | 달 (phase 0 새달·0.5 보름) |
| `light` | 0~1 | 사람 눈 밝기(맑은 한여름 한낮≈1, 12월 맑은 정오≈0.9, 흐린 정오≈0.6, 폭우≈0.35, 시민박명≈0.1, 밤≈0.03) |
| `cloud`, `cloudLow`, `cloudMid`, `cloudHigh` | 0~1 | 구름량 (자료 없으면 층별은 null) |
| `opacity` | 0~1 | 빛을 가리는 정도(낮은 구름일수록 크게) |
| `overcast` | 0~1 | 흐림 정도(일사량/맑은날 일사량 + 구름) |
| `precipRate`, `rainRate` | mm/h | 전체 강수 / 비(rain+showers) |
| `snowRate` | cm/h | 눈(Open-Meteo snowfall, 물로는 ÷7) |
| `windSpeed`, `gust` | m/s | 10 m 바람·돌풍 |
| `windDir` | 도 | 바람이 **불어오는** 방향(기상 관례, 270 = 서풍 → 화면 오른쪽으로) |
| `visibility` | m | 시정 |
| `humidity`, `temp` | %, °C | |
| `haze`, `fog` | 0~1 | 뿌연 공기 / 안개 |
| `radiation`, `directFrac` | W/㎡, 0~1 | 수평면 일사량 / 그중 직달 비율 |
| `wmo`, `thunder` | 코드, bool | 날씨 코드, 뇌우(95~99) |
| `tod` | `night`(<-6°)·`twilight`(-6~0°)·`golden`(0~6°)·`day` | 해 고도 구간 |
| `phase` | `dawn`·`day`·`sunset`·`night` | 4장 중 가장 큰 그림(app.js 시간대와 같음) |
| `plateWeights` | {night,dawn,sunset,day} 합 1 | 배경판 섞는 비율 |
| `lights`, `stars` | 0~1 | 창문 불빛 / 별 보이는 정도 |
| `plate` | 문자열 | 지금 배경판 날씨(clear…dust_bad) |
| `colors` | `{skyTop, skyBottom, tint}` '#rrggbb' | 하늘 위·아래 색, 장면 빛 색 |
| `rgb` | 같은 값 [r,g,b] | |

다른 함수: `JMEnv.focus(null | {day:'today'|'tomorrow', hour})`, `JMEnv.phaseAt(date)`, `JMEnv.at(date)`(그 시각 계산만), `JMEnv.refresh()`, `JMEnv.tune`(아래 상수, 콘솔에서 바꾼 뒤 `JMEnv.update()`).

## 5. 조정 상수 (`TUNE`, js/env-engine.js 위쪽)

| 상수 | 값 | 뜻 |
|---|---|---|
| `nightFull` / `nightZero` | -10° / -3° | 밤판 비중 1 → 0 (반은 -6.5°) |
| `dayZero` / `dayFull` | 1° / 8° | 낮판 비중 0 → 1 (반은 4.5°). 그 사이는 새벽(오전)·노을(오후)판 |
| `muteTwilight` | 0.75 | 아주 흐리면 노을판 비중을 75%까지 낮·밤판으로 넘김 |
| `plateLight` | 낮판 clear 0.85 · mostly_cloudy 0.78 · cloudy 0.66 · rain 0.5 · snow 0.6 · dust_bad 0.7 / 새벽·노을 0.3 / 밤 0.05 | 각 그림이 원래 나타내는 밝기 |
| `brightGain`, `brightMin`, `brightMax` | 0.6, 0.62, 1.08 | 밝기 필터 = 1 + 0.6×(실제 밝기 − 그림 밝기) |
| `plateCloud` | clear 0.1 … cloudy 0.9 | 그림의 구름량(이보다 흐리면 채도를 낮춤) |
| `warmMax` / `warmColor` | 0.3 / (255,168,88) | 황금 시간(해 -1.5~12°, 3.5°에서 가장 셈) 부드러운 빛 |
| `blueMax` / `blueColor` | 0.32 / (140,160,225) | 시민박명(-11~0.5°, -4°에서 가장 셈) 푸른 곱하기 |
| `gloomMax` / `gloomColor` | 0.34 / (178,188,204) | 비(0.5~8 mm/h)·흐림 회청색 곱하기 |
| `snowSoft` | 0.14 | 눈 오는 낮 푸른 흰빛 |
| `sunSideMax` | 0.16 | 햇빛 방향 쪽 밝기 |
| `lightsOn` / `lightsFull` | 0.42 / 0.16 | 밝기가 0.42 아래로 내려가면 불빛 켜지기 시작, 0.16 에서 다 켜짐 |
| `fogVisStart` / `fogVisFull` | 5000 m / 400 m | 안개 시작·가장 짙음 |
| `fogMax`, `hazeMax` | 0.5, 0.3 | 안개·뿌연 막 최대 불투명도 |
| `skyMix` | 0.22 | 하늘 띠 색 보정 세기 |

밝기 `light` = 1 − (1−낮)(1−박명)(1−밤) — 낮 = log(1+일사량/6)/log(1+1000/6), 박명 = 0.3×(해 -10°→3°)^1.5 (해 4~12°에서 사라짐), 밤 = 0.03 + 구름 0.03(도시 불빛 반사) + 달빛 0.04×밝은 비율.
일사량 자료가 없을 때는 맑은 하늘 일사량(Haurwitz 식) × (1 − 0.75×가림^3.4)로 어림해요.

## 6. 점검 주소

- `?envdebug=1` 왼쪽 아래에 모든 값 표시
- `?envmock=clear_noon` — `test/env-mock/*.json` 연습 자료(Open-Meteo 모양, 날짜는 오늘로 옮김):
  `clear_noon, overcast_noon, heavy_rain, golden_clear, dusk_overcast, clear_night, foggy_morning, snow`
  (배경판 날씨는 app 쪽 자료를 따르므로 `&state=rain` 처럼 함께 쓰면 맞춰 볼 수 있어요)
- `?time=17:05` 그 시각부터 흘러가게, `?date=2026-12-21` 날짜 바꾸기
- `?state=rain` / `?phase=night` 를 쓰면 실시간 자료 대신 그 상태의 대표값·대표 해 높이로
- `?env=off` 엔진 끄기(예전 4단계 방식)
