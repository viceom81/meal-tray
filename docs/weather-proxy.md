# 날씨 서버 대체 경로 제안서 (Apps Script 프록시)

- 작성: 2026-12-08 · 근거: 초5-2 교실 PC(Edge)에서 인터넷·YouTube·업무포털은 되는데 `api.open-meteo.com` 만 안 되어 「날씨를 못 받았어요」가 이틀째 뜸.
- 목적: 학교·교육청 필터가 `api.open-meteo.com` 을 막아도(구글 서버는 열려 있으니) 날씨가 오게 합니다.
- **서버 코드는 아직 배포되지 않았습니다.** 아래 코드는 제안입니다. 배포(사용자)와 주소 입력만 남았습니다.
- 클라이언트는 이미 준비됨: `weather/js/config.js` 의 `weatherProxyUrl` (지금 `''` = 안 씀). 주소를 넣으면 켜집니다.

## 1. 동작

| 단계 | 내용 |
|---|---|
| 1 | 기기가 먼저 `api.open-meteo.com` 을 직접 부름(성공 경로 그대로, 지금과 같음) |
| 2 | 직접 호출이 실패하면(시간초과·차단·429·오류) **같은 순간** 프록시 `…/exec?action=weatherGet&kind=…&lat=…&lon=…` 를 부름 |
| 3 | 둘 다 실패하면 1.5초·6초 뒤(429 면 5초·20초 뒤) 다시 2번 |
| 4 | 직접 호출이 「차단 추정」으로 막힌 기기는 **다음 10분 동안 프록시를 먼저** 부름(기기에만 기록, 개인정보 없음) |
| 서버 | Apps Script 가 Open-Meteo 를 `UrlFetchApp` 으로 1번 받고 `CacheService` 에 30분 보관 → 학교 수·기기 수와 상관없이 Open-Meteo 호출은 30분에 종류(예보·환경·먼지)×학교 수 번뿐 |

`kind`: `forecast`(상황판 시간 띠·날씨 창) · `env`(알약 기온·배경) · `air`(먼지). 응답은 **Open-Meteo 원본 JSON 그대로**라서 클라이언트 해석 코드는 그대로 씁니다. 서버는 URL 을 **정해진 3가지 모양으로만** 만들고, 학교 좌표 허용 목록에 있는 좌표만 받으므로 아무 주소나 대신 불러 주는 열린 프록시가 아닙니다.

## 2. 서버 코드 — `WeatherProxy.gs` (전체)

> **정문 메시지함 서버(`notices-backend/Code.gs`)는 건드리지 않는 것을 권합니다.** 새 Apps Script 프로젝트(script.google.com → 새 프로젝트)에 이 파일 하나만 붙여 넣고 별도 웹 앱으로 배포하세요(시트·권한 요청 없음, 외부 요청 권한 `script.external_request` 한 번 승인).
> 이미 쓰는 서버에 합치려면 그 `doGet(e)` 맨 위에 `if (e && e.parameter && e.parameter.action === 'weatherGet') return weatherGet_(e);` 한 줄만 넣고 아래 `doGet` 은 빼세요.

```javascript
/**
 * WeatherProxy.gs — 상황판 날씨 대체 경로 (공개 읽기 전용)
 * GET ?action=weatherGet&kind=forecast|env|air&lat=37.4616&lon=126.9164
 * → Open-Meteo 원본 JSON 그대로. 실패하면 { ok:false, error:true, message:'…' }
 * 개인정보·로그 없음(요청에는 좌표와 종류뿐). 허용 목록 밖 좌표는 거절.
 */
var WX_ALLOWED = [            // 학교 좌표 허용 목록 — 학교를 더하면 한 줄 추가(소수 4자리까지 비교)
  { name: '서울정문학교', lat: 37.4616, lon: 126.9164 },
  { name: '서울배봉초등학교', lat: 37.578, lon: 127.0625 }
];
var WX_TTL_SEC = 30 * 60;          // 새 값 보관(30분)
var WX_STALE_SEC = 6 * 60 * 60;    // 오래 보관(CacheService 최대 6시간): Open-Meteo 가 실패할 때 대신 줌
var WX_MIN_GAP_MS = 2000;          // 같은 키를 동시에 여러 번 받지 않게 잠금 대기

// 상황판 클라이언트(weather/js/api/weather-data.js · weather/js/env-engine.js)가 쓰는 항목과 같아야 해요
var WX_HOURLY = 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation,weather_code,cloud_cover,wind_speed_10m,snowfall,uv_index,visibility,wind_direction_10m,wind_gusts_10m,pressure_msl';
var WX_CURRENT = 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,cloud_cover,wind_speed_10m,precipitation,snowfall,wind_direction_10m,wind_gusts_10m,pressure_msl';
var WX_DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_sum,precipitation_probability_max,uv_index_max,wind_gusts_10m_max';
var WX_ENV_HOURLY = 'temperature_2m,relative_humidity_2m,precipitation,rain,showers,snowfall,weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,visibility,wind_speed_10m,wind_direction_10m,wind_gusts_10m,shortwave_radiation,direct_radiation,diffuse_radiation,is_day';
var WX_ENV_CURRENT = 'temperature_2m,relative_humidity_2m,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day';

function doGet(e) {                      // 합쳐 쓸 때는 이 함수는 빼고 위 한 줄만 기존 doGet 에
  return weatherGet_(e);
}

function weatherGet_(e) {
  var p = (e && e.parameter) || {};
  if (p.action !== 'weatherGet') return wxOut_({ ok: false, error: true, message: 'action' });
  var kind = String(p.kind || 'forecast');
  var lat = Number(p.lat), lon = Number(p.lon);
  if (['forecast', 'env', 'air'].indexOf(kind) < 0) return wxOut_({ ok: false, error: true, message: 'kind' });
  if (!isFinite(lat) || !isFinite(lon)) return wxOut_({ ok: false, error: true, message: 'coord' });
  var ok = WX_ALLOWED.some(function (s) { return Math.abs(s.lat - lat) < 0.00006 && Math.abs(s.lon - lon) < 0.00006; });
  if (!ok) return wxOut_({ ok: false, error: true, message: 'not allowed' });   // 허용 목록 밖

  var key = 'wx:' + kind + ':' + lat.toFixed(4) + ',' + lon.toFixed(4);
  var cache = CacheService.getScriptCache();
  var hit = cache.get(key);                                       // 30분 안의 값
  if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);

  var lock = LockService.getScriptLock();                         // 같은 순간 여러 기기가 와도 Open-Meteo 는 1번만
  try { lock.waitLock(8000); } catch (err) { /* 못 잡아도 아래에서 다시 캐시를 봐요 */ }
  try {
    hit = cache.get(key);
    if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);
    var body = null;
    try {
      var res = UrlFetchApp.fetch(wxUrl_(kind, lat, lon), { muteHttpExceptions: true, followRedirects: true });
      if (res.getResponseCode() === 200) { body = res.getContentText(); JSON.parse(body); }   // JSON 이 맞는지만 확인
    } catch (err2) { body = null; }
    if (body) {
      if (body.length < 95000) {                                  // CacheService 한 칸 100KB 한도
        cache.put(key, body, WX_TTL_SEC);
        cache.put(key + ':stale', body, WX_STALE_SEC);
      }
      return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
    }
    var old = cache.get(key + ':stale');                          // Open-Meteo 가 실패하면 마지막 성공 값(최대 6시간)
    if (old) return ContentService.createTextOutput(old).setMimeType(ContentService.MimeType.JSON);
    return wxOut_({ ok: false, error: true, message: 'upstream' });
  } finally { try { lock.releaseLock(); } catch (err3) {} }
}

function wxUrl_(kind, lat, lon) {
  var tz = '&timezone=Asia%2FSeoul&wind_speed_unit=ms';
  if (kind === 'air') return 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + lat + '&longitude=' + lon + '&hourly=pm10,pm2_5&current=pm10,pm2_5&timezone=Asia%2FSeoul&forecast_days=2';
  if (kind === 'env') return 'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon + '&hourly=' + WX_ENV_HOURLY + '&current=' + WX_ENV_CURRENT + tz + '&past_days=1&forecast_days=3';
  return 'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon + '&hourly=' + WX_HOURLY + '&current=' + WX_CURRENT + '&daily=' + WX_DAILY + tz + '&forecast_days=7';
}

function wxOut_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
```

## 3. 호출 한도(30 calls/1분 제한)와 이 설계

- Apps Script 웹 앱은 한 사용자 기준 **동시 실행 약 30개** 제한이 있습니다. 요청이 한꺼번에 몰리면(전 학급 08:40 동시 켬) 일부가 실패할 수 있습니다.
- 대응: ① **캐시 적중은 매우 빨라서**(수십 ms) 실제 동시 실행이 거의 쌓이지 않음 ② 클라이언트는 프록시를 **직접 호출이 실패한 기기만** 부르고(차단 학교는 모두 해당되긴 함) 30분 보관 값이 있으면 아예 안 부름 ③ 실패하면 1.5초·6초 뒤 재시도(분산) ④ 서버는 잠금으로 같은 키의 Open-Meteo 호출을 1번으로 묶음 ⑤ 실패 때는 마지막 성공 값(최대 6시간)을 대신 줌.
- `UrlFetchApp` 하루 한도(일반 계정 20,000회, 학교 Workspace 100,000회)에 비해 30분마다 종류 3×학교 수 번이라 하루 약 300회 이하입니다.
- 학교가 늘어 한도가 걱정되면: 시간 트리거(5분)로 미리 받아 `CacheService`/`PropertiesService` 에 넣는 방식으로 바꾸면 요청 쪽은 읽기만 합니다(필요할 때 제안).

## 4. 배포 절차

1. https://script.google.com → **새 프로젝트** → 이름 「날씨 프록시」.
2. `Code.gs` 내용을 지우고 위 코드 전체를 붙여 넣기 → 저장.
3. 편집기에서 함수 `weatherGet_` 말고 **`doGet` 을 선택해 실행** 1번 → 승인 창(「외부 서비스에 연결」 `UrlFetchApp`)을 승인. (파라미터가 없어 `{"ok":false…}` 가 나오는 것이 정상)
4. **배포 → 새 배포 → 유형 「웹 앱」**: 실행 사용자 **나**, 액세스 권한 **모든 사용자**(학교 PC 에는 구글 로그인이 없을 수 있음). Workspace 정책으로 「모든 사용자」가 막혀 있으면 개인 구글 계정으로 만드세요.
5. 나온 `…/exec` 주소로 시험: `…/exec?action=weatherGet&kind=forecast&lat=37.4616&lon=126.9164` → JSON 이 보이면 성공. 좌표를 바꿔 보면 `not allowed` 가 나와야 정상.
6. 그 주소를 `weather/js/config.js` 의 `weatherProxyUrl: ''` 에 넣고 캐시 번호를 올려 배포(`node weather/tools/bump-version.mjs`). 배봉도 같은 주소를 씁니다(좌표가 허용 목록에 이미 있음).
7. 확인: 막힌 PC 의 설정 메뉴 「날씨 점검 · 최근 성공 … (서버 경유)」.
8. 코드를 고치면 **기존 배포를 새 버전으로**(주소 유지) 바꾸세요.

## 5. 한계·주의

- Open-Meteo 무료 이용 범위(비상업, 하루 10,000회/IP)는 프록시를 쓰면 **구글 서버 IP 기준**이 됩니다. 이 학교 규모에서는 문제 없음. 출처 표기(CC BY 4.0)는 화면에 그대로 둡니다.
- 프록시 주소가 공개되므로 누구나 허용 목록 좌표의 날씨를 읽을 수 있습니다(공개 날씨 자료라 개인정보 없음). 쓰기·저장 기능은 없습니다.
- 구글 도메인(script.google.com·script.googleusercontent.com)까지 막힌 학교에서는 이 경로도 안 됩니다 — 그때는 「저장된 날씨」 → 「못 받았어요」 순서로 내려갑니다.
