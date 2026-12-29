/*
 * weather-data.js — 정문학교 상황판 실시간 자료 층 (서울정문학교)
 * ------------------------------------------------------------------
 * 바닐라 ES 모듈, 의존성 없음.
 *
 *   import { getBoardData } from './weather-data.js';
 *   const board = await getBoardData();          // 30분 캐시, 실패하면 캐시 → 예시 자료
 *
 * 구조: 공급자(provider) → 표준 시계열(Series) → 화면 자료(Board)
 *   - 날씨 공급자: 'open-meteo'(지금), 'kma-json'(기상청 단기예보, GitHub Actions JSON)
 *   - 먼지 공급자: 'open-meteo-air'(지금), 'airkorea-json'(에어코리아, GitHub Actions JSON)
 *   공급자는 하늘상태를 기상청 방식(SKY 1/3/4, PTY 0~7, 낙뢰 thunder)으로 돌려주고,
 *   화면 상태·낱말·아이콘은 이 파일 한 곳(condition)에서만 정합니다 → 공급자를 바꿔도 화면 코드는 그대로.
 *
 * 상태 키: clear | mostly_cloudy | cloudy | rain | shower | snow | windy | dust_bad | thunder
 *   state      : 하늘·강수 상태(clear·mostly_cloudy·cloudy·rain·shower·snow·thunder)
 *   sceneState : 배경 그림용(7가지: thunder→rain, 미세먼지 나쁨+강수 없음→dust_bad)
 *   soundState : 소리용(9가지 전부: 바람 9 m/s↑ 이고 강수 없으면 windy)
 */
import DEFAULTS from './config.js';
import '../temp-bands.js?v=20261230-269';   // 기온 구간·체감온도 식 한 곳(globalThis.JMTempBands) — 정이·무니·옷차림 창과 같은 기준
import '../wx-net.js?v=20261230-269';   // 날씨 받기 버티는 힘(재시도·서버 대체 경로·점검 기록) — globalThis.JMWxNet
const TB = globalThis.JMTempBands;
const NET = globalThis.JMWxNet;

export const ATTRIBUTION = {
  weather: { text: 'Weather data by Open-Meteo.com', url: 'https://open-meteo.com/', licence: 'CC BY 4.0' },
  air: { text: 'Air quality: Copernicus Atmosphere Monitoring Service (CAMS) via Open-Meteo.com', url: 'https://open-meteo.com/en/docs/air-quality-api' },
  kma: { text: '날씨 자료: 기상청 단기예보(공공데이터포털)', url: 'https://www.data.go.kr/data/15084084/openapi.do' },
  airkorea: { text: '미세먼지 자료: 한국환경공단 에어코리아(공공데이터포털)', url: 'https://www.airkorea.or.kr' },
  icons: { text: '날씨 아이콘: 기상청 날씨누리(공공누리 제4유형)', url: 'https://www.weather.go.kr' }
};

/* ================================================================
 * 1. 기상청 아이콘 표 (img/kma/mapping.json 과 같은 내용)
 * ================================================================ */
const SKY = {
  1: { word: '맑음', icon: 'kma_01_clear', state: 'clear' },
  3: { word: '구름많음', icon: 'kma_02_mostly_cloudy', state: 'mostly_cloudy' },
  4: { word: '흐림', icon: 'kma_03_cloudy', state: 'cloudy' }
};
const PTY = {
  1: { word: '비', icon: 'kma_04_rain', state: 'rain' },
  2: { word: '비/눈', icon: 'kma_05_rain_snow', state: 'rain' },
  3: { word: '눈', icon: 'kma_07_snow', state: 'snow' },
  4: { word: '소나기', icon: 'kma_08_shower', state: 'shower' },
  5: { word: '빗방울', icon: 'kma_09_drizzle', state: 'rain' },
  6: { word: '빗방울눈날림', icon: 'kma_10_drizzle_snowflurry', state: 'snow' },
  7: { word: '눈날림', icon: 'kma_11_snowflurry', state: 'snow' }
};
// 기상청 아이콘 세트에 뇌우 그림이 없어서 '비' 아이콘을 쓰고 낱말만 '천둥번개'
const THUNDER = { word: '천둥번개', icon: 'kma_04_rain', state: 'thunder' };
export const KMA_TABLE = { SKY, PTY, THUNDER };

/* ================================================================
 * 2. WMO weather_code(Open-Meteo) → 기상청 SKY/PTY
 * ================================================================ */
export function wmoToKma(code, cloud, precip, snowfall, cfg = DEFAULTS) {
  const c = code == null ? null : +code;
  const cl = cloud == null ? null : +cloud;
  const sk = cfg.sky || { clearBelow: 30, cloudyFrom: 60 };
  let sky;
  // 하늘상태: 코드 우선, 구름양으로 보정
  if (c === 0 || c === 1) sky = cl != null && cl >= sk.cloudyFrom ? 3 : 1;
  else if (c === 2) sky = cl != null && cl < sk.clearBelow ? 1 : 3;
  else if (c === 3) sky = cl != null && cl < sk.cloudyFrom ? 3 : 4;
  else if (c === 45 || c === 48) sky = 4;
  else if (c == null) sky = cl == null ? 1 : cl < sk.clearBelow ? 1 : cl < sk.cloudyFrom ? 3 : 4;
  else sky = 4; // 강수 코드일 때 하늘은 흐림
  // 강수형태
  const sf = +snowfall || 0;                        // cm
  const rainPart = (+precip || 0) - sf * 10 / 7;     // mm(눈 녹은 물 ≈ 적설 cm × 10/7)
  const mixed = sf > 0 && rainPart >= 0.1;
  let pty = 0, thunder = false;
  if (c >= 51 && c <= 57) pty = sf > 0 ? 6 : (c === 55 || c === 57 ? 1 : 5);
  else if (c >= 61 && c <= 67) pty = mixed || sf > 0 ? 2 : 1;
  else if (c >= 80 && c <= 82) pty = mixed ? 2 : 4;
  else if (c === 71 || c === 77) pty = mixed ? 6 : 7;
  else if (c === 73 || c === 75 || c === 85 || c === 86) pty = mixed ? 2 : 3;
  else if (c >= 95 && c <= 99) { pty = sf > 0 ? 2 : 4; thunder = true; }
  return { sky, pty, thunder };
}

/* ================================================================
 * 3. 기상청 SKY/PTY → 화면 상태·낱말·아이콘
 * ================================================================ */
export function condition(sky, pty, thunder, windMs, cfg = DEFAULTS) {
  const p = +pty || 0;
  const base = thunder ? THUNDER : p ? (PTY[p] || PTY[1]) : (SKY[+sky] || SKY[1]);
  const precipitating = !!(thunder || p);
  const windy = windMs != null && +windMs >= (cfg.windyMs || 9);
  return {
    state: base.state,
    word: base.word,
    kmaIcon: base.icon,
    kmaIconFile: base.icon + '.png',
    sky: +sky || 1, pty: p, thunder: !!thunder,
    precipitating, windy
  };
}
export function iconPath(kmaIcon, cfg = DEFAULTS) { return (cfg.kmaIconBase || 'img/kma/') + kmaIcon + '.png'; }

/* ================================================================
 * 4. 미세먼지 등급(환경부 기준)
 * ================================================================ */
const DUST_WORD = { 1: '좋음', 2: '보통', 3: '나쁨', 4: '매우나쁨' };
const DUST_COLOR = { 0: '#9E9E9E', 1: '#32A1FF', 2: '#00C73C', 3: '#FD9B5A', 4: '#FF5959' }; // 에어코리아 색
export function grade(value, kind) {
  if (value == null || isNaN(+value)) return null;
  const v = Math.round(+value);
  const cut = kind === 'pm25' ? [15, 35, 75] : [30, 80, 150];
  return v <= cut[0] ? 1 : v <= cut[1] ? 2 : v <= cut[2] ? 3 : 4;
}
export function dustInfo(pm10, pm25, g10, g25, cfg = DEFAULTS) {
  const grade10 = g10 || grade(pm10, 'pm10');
  const grade25 = g25 || grade(pm25, 'pm25');
  const overall = Math.max(grade10 || 0, grade25 || 0) || null;
  return {
    pm10: pm10 == null ? null : Math.round(+pm10),
    pm25: pm25 == null ? null : Math.round(+pm25),
    grade10, grade25, overall,
    word: overall ? DUST_WORD[overall] : '정보 없음',
    word10: grade10 ? DUST_WORD[grade10] : '정보 없음',
    word25: grade25 ? DUST_WORD[grade25] : '정보 없음',
    color: DUST_COLOR[overall || 0],
    color10: DUST_COLOR[grade10 || 0],
    color25: DUST_COLOR[grade25 || 0],
    bad: !!overall && overall >= (cfg.dustBadGrade || 3)
  };
}

/* ================================================================
 * 5. 체감온도(기상청 식) · 옷차림 · 계절
 * ================================================================ */
// 체감온도: 상황판 전체가 같은 식 하나(js/temp-bands.js feelsLike — 10° 이하+바람은 겨울 식, 20° 이상+습도는 여름 식).
//   month 는 옛 호출과 모양을 맞추려고 받기만 해요(계절이 아니라 기온으로 식을 골라요).
export function feelsLikeKma(t, rh, windMs, month) {   // eslint-disable-line no-unused-vars
  if (t == null || isNaN(+t)) return null;
  const f = TB.feelsLike(+t, windMs, rh);
  return f == null ? null : Math.round(f);
}

// people.json 그림(hot·mild·cool·cold·rain·dust)과 같은 묶음 — 고르는 기준은 js/temp-bands.js 의 4칸
const OUTFIT = {
  hot: { items: ['반팔', '반바지', '모자'] },
  mild: { items: ['긴팔 옷'] },
  cool: { items: ['긴팔 옷', '얇은 겉옷'] },
  cold: { items: ['패딩', '목도리', '장갑', '귀마개'] },
  rain: { items: ['우산', '비옷', '장화'], tip: '우산을 챙겨요' },
  dust: { items: ['긴팔 옷', '얇은 겉옷', '마스크'] }
};
/** feels = 체감온도(없으면 기온). 구간은 상황판 전체와 같은 체감온도 8구간 → 4칸(js/temp-bands.js) */
export function outfitFor(feels, cond, dust, cfg = DEFAULTS) {   // eslint-disable-line no-unused-vars
  if (feels == null || isNaN(+feels)) return null;
  const band = TB.bandOf(+feels), s4 = TB.s4OfBand(band);
  const snow = !!cond && cond.state === 'snow';
  const wet = !!cond && (cond.precipitating || cond.state === 'rain' || cond.state === 'shower' || cond.state === 'snow' || cond.state === 'thunder');
  const mask = !!(dust && dust.bad);
  const peopleKey = TB.peopleKeyOf({ band, info: { rain: wet && !snow, snow, mask } }) || s4.people;
  const level = peopleKey === 'rain' ? 'rain' : s4.people;          // 옛 이름(hot|mild|cool|cold|rain)
  let items = (OUTFIT[peopleKey] || OUTFIT[level]).items.slice();
  let tip = peopleKey === 'rain' ? OUTFIT.rain.tip : s4.say;
  if (snow) { tip = '눈이 와요. ' + s4.say + ', 우산을 쓰고 장갑을 껴요'; items = items.concat(['우산', '장갑']); }
  if (mask && peopleKey !== 'dust') items.push('마스크');
  if (mask) tip += ', 마스크도 써요';
  return { level, tempLevel: s4.people, band, s4: s4.id, word: s4.word, items, tip, mask, peopleKey };
}
export function seasonOf(month) {
  return month >= 3 && month <= 5 ? 'spring' : month >= 6 && month <= 8 ? 'summer' : month >= 9 && month <= 11 ? 'autumn' : 'winter';
}

/* ================================================================
 * 6. 서울 시각 도우미(기기 시간대와 상관없이 Asia/Seoul)
 * ================================================================ */
const pad = n => (n < 10 ? '0' : '') + n;
export function seoulParts(date = new Date(), tz = 'Asia/Seoul') {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(date).map(x => [x.type, x.value]));
  const hour = +p.hour % 24;
  return { date: `${p.year}-${p.month}-${p.day}`, hour, minute: +p.minute, month: +p.month, key: `${p.year}-${p.month}-${p.day}T${pad(hour)}:00` };
}
function addDays(ymd, n) {
  const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const num = v => (v == null || v === '' || isNaN(+v) ? null : +v);
const rnd = v => (v == null ? null : Math.round(v));

/* ================================================================
 * 7. 공급자(provider)
 *  날씨: fetch(cfg, ctx) → Series
 *    Series = { provider, model, fetchedAt(ISO), attribution,
 *      current: { time:'YYYY-MM-DDTHH:MM', temp, humidity, windMs, precip, sky, pty, thunder } | null,
 *      hourly:  [{ time:'YYYY-MM-DDTHH:00', temp, humidity, windMs, precipProb, precip, snowfall, sky, pty, thunder }],
 *      daily:   [{ date:'YYYY-MM-DD', tempMax, tempMin, sunrise, sunset }] }
 *      (Open-Meteo 만, 2026-12-04 날씨 창 탭용) hourly 에 uv·visibility·windDir·gust·pressure,
 *        current 에 windDir·gust·pressure, daily 에 wmo·precipSum·popMax·uvMax·gustMax — 다른 공급자는 없어도 돼요
 *  먼지: fetch(cfg, ctx) → DustSeries
 *    DustSeries = { provider, fetchedAt, attribution, station?,
 *      current: { time, pm10, pm25, grade10?, grade25? }, hourly: [{ time, pm10, pm25 }] }
 * ================================================================ */
const providers = { weather: {}, dust: {} };
export function registerProvider(kind, name, impl) { providers[kind][name] = impl; }
export function listProviders() { return { weather: Object.keys(providers.weather), dust: Object.keys(providers.dust) }; }

async function getJSON(url, ctx, kind) {
  // kind('forecast'|'air') 가 있는 Open-Meteo 호출만 재시도·서버 대체 경로를 써요. 같은 사이트 JSON(kma·airkorea)은 예전처럼 한 번.
  if (kind && NET && ctx.retry !== false) {
    return NET.getJSON(url, { fetch: ctx.fetch, timeoutMs: ctx.timeoutMs, kind, lat: ctx.lat, lon: ctx.lon, proxyUrl: ctx.proxyUrl, storage: ctx.storage,
      delays: ctx.delays, delays429: ctx.delays429, budgetMs: ctx.budgetMs, sleep: ctx.sleep, onInfo: ctx.onInfo });
  }
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), ctx.timeoutMs || 10000) : null;
  try {
    const r = await ctx.fetch(url, { cache: 'no-store', signal: ctl ? ctl.signal : undefined });
    if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url.split('?')[0]);
    return await r.json();
  } finally { if (timer) clearTimeout(timer); }
}

// ----- Open-Meteo 예보 -----
// 날씨 창 탭(시간별·이번 주·자세히, 2026-12-04): 자외선·가시거리·풍향·돌풍·기압 + 7일 일별 값을 같은 호출에 더 받아요(무료 항목만)
const OM_HOURLY = 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation,weather_code,cloud_cover,wind_speed_10m,snowfall,' +
  'uv_index,visibility,wind_direction_10m,wind_gusts_10m,pressure_msl';
const OM_CURRENT = 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,cloud_cover,wind_speed_10m,precipitation,snowfall,' +
  'wind_direction_10m,wind_gusts_10m,pressure_msl';
const OM_DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_sum,precipitation_probability_max,uv_index_max,wind_gusts_10m_max';
export function openMeteoUrl(cfg, model) {
  return 'https://api.open-meteo.com/v1/forecast?latitude=' + cfg.lat + '&longitude=' + cfg.lon +
    '&hourly=' + OM_HOURLY + '&current=' + OM_CURRENT +
    '&daily=' + OM_DAILY +
    '&timezone=' + encodeURIComponent(cfg.timezone || 'Asia/Seoul') + '&forecast_days=' + (cfg.forecastDays || 7) + '&wind_speed_unit=ms' +   // 7일: 「이번 주」 탭(시간 띠는 내일 24시까지만 써요)
    (model && model !== 'best_match' ? '&models=' + model : '');
}
export function parseOpenMeteo(j, cfg = DEFAULTS, model = 'best_match') {
  if (!j || !j.hourly || !j.hourly.time) throw new Error('Open-Meteo: 응답 형식이 달라요');
  const H = j.hourly;
  const filled = (H.temperature_2m || []).filter(v => v != null).length;
  if (filled < H.time.length * 0.5) throw new Error('Open-Meteo(' + model + '): 값이 비어 있어요');
  const hourly = H.time.map((time, i) => {
    const k = wmoToKma(H.weather_code[i], H.cloud_cover[i], H.precipitation[i], H.snowfall && H.snowfall[i], cfg);
    return {
      time, temp: num(H.temperature_2m[i]), apparent: num(H.apparent_temperature && H.apparent_temperature[i]),
      humidity: num(H.relative_humidity_2m[i]), windMs: num(H.wind_speed_10m[i]),
      precipProb: num(H.precipitation_probability && H.precipitation_probability[i]),
      precip: num(H.precipitation[i]), snowfall: num(H.snowfall && H.snowfall[i]),
      sky: k.sky, pty: k.pty, thunder: k.thunder, wmo: num(H.weather_code[i]), cloud: num(H.cloud_cover[i]),
      uv: num(H.uv_index && H.uv_index[i]), visibility: num(H.visibility && H.visibility[i]),
      windDir: num(H.wind_direction_10m && H.wind_direction_10m[i]), gust: num(H.wind_gusts_10m && H.wind_gusts_10m[i]), pressure: num(H.pressure_msl && H.pressure_msl[i])
    };
  });
  let current = null;
  const C = j.current;
  if (C && C.temperature_2m != null) {
    const k = wmoToKma(C.weather_code, C.cloud_cover, C.precipitation, C.snowfall, cfg);
    current = {
      time: C.time, temp: num(C.temperature_2m), apparent: num(C.apparent_temperature), humidity: num(C.relative_humidity_2m),
      windMs: num(C.wind_speed_10m), precip: num(C.precipitation), sky: k.sky, pty: k.pty, thunder: k.thunder, wmo: num(C.weather_code), cloud: num(C.cloud_cover),
      windDir: num(C.wind_direction_10m), gust: num(C.wind_gusts_10m), pressure: num(C.pressure_msl)
    };
  }
  const D = j.daily || { time: [] };
  const daily = (D.time || []).map((date, i) => ({
    date, tempMax: num(D.temperature_2m_max && D.temperature_2m_max[i]), tempMin: num(D.temperature_2m_min && D.temperature_2m_min[i]),
    sunrise: D.sunrise ? D.sunrise[i] : null, sunset: D.sunset ? D.sunset[i] : null,
    wmo: num(D.weather_code && D.weather_code[i]), precipSum: num(D.precipitation_sum && D.precipitation_sum[i]),
    popMax: num(D.precipitation_probability_max && D.precipitation_probability_max[i]),
    uvMax: num(D.uv_index_max && D.uv_index_max[i]), gustMax: num(D.wind_gusts_10m_max && D.wind_gusts_10m_max[i])
  }));
  return { provider: 'open-meteo', model, fetchedAt: new Date().toISOString(), attribution: ATTRIBUTION.weather, current, hourly, daily };
}
registerProvider('weather', 'open-meteo', {
  label: 'Open-Meteo',
  async fetch(cfg, ctx) {
    let lastErr;
    for (const model of (cfg.openMeteoModels && cfg.openMeteoModels.length ? cfg.openMeteoModels : ['best_match'])) {
      try { return parseOpenMeteo(await getJSON(openMeteoUrl(cfg, model), ctx, 'forecast'), cfg, model); } catch (e) { lastErr = e; }
    }
    throw lastErr;
  }
});

// ----- Open-Meteo 대기질(CAMS) -----
export function openMeteoAirUrl(cfg) {
  return 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=' + cfg.lat + '&longitude=' + cfg.lon +
    '&hourly=pm10,pm2_5&current=pm10,pm2_5&timezone=' + encodeURIComponent(cfg.timezone || 'Asia/Seoul') + '&forecast_days=2';
}
export function parseOpenMeteoAir(j) {
  if (!j || !j.hourly || !j.hourly.time) throw new Error('Open-Meteo 대기질: 응답 형식이 달라요');
  const hourly = j.hourly.time.map((time, i) => ({ time, pm10: num(j.hourly.pm10[i]), pm25: num(j.hourly.pm2_5[i]) }));
  const c = j.current && j.current.pm10 != null ? { time: j.current.time, pm10: num(j.current.pm10), pm25: num(j.current.pm2_5) } : null;
  return { provider: 'open-meteo-air', fetchedAt: new Date().toISOString(), attribution: ATTRIBUTION.air, current: c, hourly };
}
registerProvider('dust', 'open-meteo-air', {
  label: 'Open-Meteo 대기질(CAMS)',
  async fetch(cfg, ctx) { return parseOpenMeteoAir(await getJSON(openMeteoAirUrl(cfg), ctx, 'air')); }
});

// ----- 기상청 단기예보 JSON(GitHub Actions 가 만든 파일) -----
// 받는 모양 두 가지:
//  (A) 표준 시계열: { format:'jm-weather-series/1', provider:'kma', fetchedAt, current, hourly, daily }
//  (B) 원본 묶음:   { fetchedAt, vilage:[item...], ultraNcst:[item...], ultraFcst:[item...] }  (공공데이터포털 item 그대로)
export function parseKmaBundle(j, cfg = DEFAULTS) {
  if (j && j.format === 'jm-weather-series/1') return Object.assign({ attribution: ATTRIBUTION.kma }, j, { provider: 'kma-json' });
  if (!j || !Array.isArray(j.vilage)) throw new Error('kma.json: 형식이 달라요');
  const iso = (d, t) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T${t.slice(0, 2)}:${t.slice(2, 4)}`;
  const F = {};
  j.vilage.forEach(it => { const k = iso(it.fcstDate, it.fcstTime); (F[k] = F[k] || {})[it.category] = it.fcstValue; });
  const U = {};
  (j.ultraFcst || []).forEach(it => { const k = iso(it.fcstDate, it.fcstTime); (U[k] = U[k] || {})[it.category] = it.fcstValue; });
  const mm = v => { if (v == null || /없음/.test(v)) return 0; const m = String(v).match(/[\d.]+/); return m ? +m[0] : 0; };
  const hourly = Object.keys(F).sort().map(time => {
    const f = Object.assign({}, F[time], U[time] || {});
    return {
      time, temp: num(f.TMP != null ? f.TMP : f.T1H), humidity: num(f.REH), windMs: num(f.WSD), precipProb: num(f.POP),
      precip: mm(f.PCP != null ? f.PCP : f.RN1), snowfall: mm(f.SNO), sky: +f.SKY || 1, pty: +f.PTY || 0, thunder: +f.LGT > 0
    };
  });
  const daily = {};
  j.vilage.forEach(it => {
    const d = iso(it.fcstDate, '0000').slice(0, 10);
    daily[d] = daily[d] || { date: d, tempMax: null, tempMin: null, sunrise: null, sunset: null };
    if (it.category === 'TMX') daily[d].tempMax = num(it.fcstValue);
    if (it.category === 'TMN') daily[d].tempMin = num(it.fcstValue);
  });
  let current = null;
  if (j.ultraNcst && j.ultraNcst.length) {
    const N = {}; j.ultraNcst.forEach(it => { N[it.category] = it.obsrValue; });
    const t0 = j.ultraNcst[0];
    const uk = Object.keys(U).sort()[0];
    const near = uk ? U[uk] : {};
    current = {
      time: iso(t0.baseDate, t0.baseTime), temp: num(N.T1H), humidity: num(N.REH), windMs: num(N.WSD), precip: num(N.RN1),
      sky: +(near.SKY || 1), pty: +N.PTY || 0, thunder: +(near.LGT || 0) > 0
    };
  }
  return { provider: 'kma-json', model: 'VilageFcstInfoService_2.0', fetchedAt: j.fetchedAt || null, attribution: ATTRIBUTION.kma, current, hourly, daily: Object.values(daily) };
}
function checkAge(series, cfg, now) {
  if (!series.fetchedAt) return series;
  const age = (now - new Date(series.fetchedAt)) / 3600000;
  if (age > (cfg.jsonMaxAgeHours || 6)) throw new Error(series.provider + ': 자료가 ' + Math.round(age) + '시간 지났어요');
  return series;
}
registerProvider('weather', 'kma-json', {
  label: '기상청 단기예보',
  async fetch(cfg, ctx) { return checkAge(parseKmaBundle(await getJSON(cfg.kmaJsonUrl, ctx), cfg), cfg, ctx.now); }
});

// ----- 에어코리아 JSON(GitHub Actions 가 만든 파일) -----
// 받는 모양: { fetchedAt, station, items:[ 공공데이터포털 getMsrstnAcctoRltmMesureDnsty item ... ] }  (최신이 앞)
export function parseAirKorea(j) {
  const items = (j && (j.items || (j.response && j.response.body && j.response.body.items))) || [];
  if (!items.length) throw new Error('airkorea.json: 측정값이 없어요');
  const n = v => (v == null || v === '-' || v === '' ? null : num(v));
  const it = items.find(x => n(x.pm10Value) != null || n(x.pm25Value) != null) || items[0];
  const g = v => (n(v) && +v >= 1 && +v <= 4 ? +v : null);
  const t = String(it.dataTime || '').replace(' ', 'T').replace('T24:00', 'T23:59');
  return {
    provider: 'airkorea-json', fetchedAt: j.fetchedAt || null, attribution: ATTRIBUTION.airkorea, station: j.station || it.stationName || null,
    current: { time: t, pm10: n(it.pm10Value), pm25: n(it.pm25Value), grade10: g(it.pm10Grade1h) || g(it.pm10Grade), grade25: g(it.pm25Grade1h) || g(it.pm25Grade) },
    hourly: []
  };
}
registerProvider('dust', 'airkorea-json', {
  label: '에어코리아',
  async fetch(cfg, ctx) { return checkAge(parseAirKorea(await getJSON(cfg.airkoreaJsonUrl, ctx)), cfg, ctx.now); }
});

/* ================================================================
 * 8. 예시(모의) 자료 — 오프라인·캐시 없음일 때
 * ================================================================ */
export function mockSeries(now = new Date(), cfg = DEFAULTS) {
  const sp = seoulParts(now, cfg.timezone);
  const winter = [12, 1, 2].includes(sp.month), summer = [6, 7, 8].includes(sp.month);
  const baseT = winter ? 0 : summer ? 26 : 14;
  const hourly = [], dust = [];
  [sp.date, addDays(sp.date, 1), addDays(sp.date, 2)].forEach((d, di) => {
    for (let h = 0; h < 24; h++) {
      const t = baseT + 5 * Math.sin((h - 9) / 24 * 2 * Math.PI) - di;
      const sky = h < 11 ? 1 : h < 14 ? 3 : 4;
      hourly.push({ time: `${d}T${pad(h)}:00`, temp: Math.round(t * 10) / 10, humidity: 50, windMs: 2, precipProb: sky === 4 ? 30 : 10, precip: 0, snowfall: 0, sky, pty: 0, thunder: false });
      dust.push({ time: `${d}T${pad(h)}:00`, pm10: 35, pm25: 18 });
    }
  });
  const cur = hourly.find(x => x.time === sp.key) || hourly[12];
  return {
    weather: { provider: 'mock', model: 'mock', fetchedAt: now.toISOString(), attribution: null, current: Object.assign({}, cur, { time: sp.key }), hourly, daily: [] },
    dust: { provider: 'mock', fetchedAt: now.toISOString(), attribution: null, current: { time: sp.key, pm10: 35, pm25: 18 }, hourly: dust }
  };
}

/* ================================================================
 * 9. 시계열 → 화면 자료(Board)
 * ================================================================ */
function dailyFromHourly(hourly, date) {
  const ts = hourly.filter(h => h.time.slice(0, 10) === date && h.temp != null).map(h => h.temp);
  return ts.length ? { tempMax: Math.max(...ts), tempMin: Math.min(...ts) } : { tempMax: null, tempMin: null };
}
// 여러 시각을 대표하는 날씨 하나: 강수가 있으면 가장 '센' 강수, 없으면 가장 흐린 쪽(동률이면 많은 쪽)
const PTY_RANK = { 0: 0, 5: 1, 7: 2, 6: 3, 1: 4, 4: 5, 2: 6, 3: 7 };
function representative(hs) {
  const wet = hs.filter(h => h.pty || h.thunder);
  if (wet.length) {
    const th = wet.find(h => h.thunder);
    if (th) return th;
    return wet.slice().sort((a, b) => PTY_RANK[b.pty] - PTY_RANK[a.pty])[0];
  }
  const cnt = { 1: 0, 3: 0, 4: 0 };
  hs.forEach(h => { cnt[h.sky] = (cnt[h.sky] || 0) + 1; });
  const sky = [4, 3, 1].reduce((best, s) => (cnt[s] > cnt[best] ? s : best), 1);
  return { sky, pty: 0, thunder: false };
}

export function buildBoard(weather, dustSeries, opts = {}) {
  const cfg = opts.cfg || DEFAULTS;
  const now = opts.now || new Date();
  const sp = seoulParts(now, cfg.timezone);
  const today = sp.date, tomorrow = addDays(today, 1);
  const H = {}; weather.hourly.forEach(h => { H[h.time] = h; });
  if (!weather.hourly.some(h => h.time.slice(0, 10) === today)) throw new Error('자료에 오늘 날짜가 없어요');
  const hours = cfg.schoolHours || [9, 10, 11, 12, 13, 14, 15];
  const nowH = H[sp.key] || {};
  const c = weather.current && weather.current.temp != null ? Object.assign({}, nowH, weather.current) : nowH;

  // 미세먼지(지금 + 내일 학교 시간 평균)
  let dust = dustInfo(null, null);
  let dustTomorrow = null;
  if (dustSeries) {
    const dc = dustSeries.current || (dustSeries.hourly || []).find(x => x.time === sp.key) || {};
    dust = dustInfo(dc.pm10, dc.pm25, dc.grade10, dc.grade25, cfg);
    dust.time = dc.time || null; dust.provider = dustSeries.provider; dust.station = dustSeries.station || null;
    const th = (dustSeries.hourly || []).filter(x => x.time.slice(0, 10) === tomorrow && hours.includes(+x.time.slice(11, 13)));
    if (th.length) {
      const avg = k => { const v = th.map(x => x[k]).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
      dustTomorrow = dustInfo(avg('pm10'), avg('pm25'), null, null, cfg);
    }
  }

  const slot = (h, label, hour) => {
    if (!h || h.temp == null) return { label, hour, missing: true, state: null, word: '정보 없음', kmaIcon: null, temp: null, precipProb: null };
    const k = condition(h.sky, h.pty, h.thunder, h.windMs, cfg);
    return {
      label, hour, time: h.time, state: k.state, word: k.word, kmaIcon: k.kmaIcon, iconPath: iconPath(k.kmaIcon, cfg),
      temp: rnd(h.temp), precipProb: h.precipProb == null ? null : Math.round(h.precipProb),
      sky: k.sky, pty: k.pty, thunder: k.thunder, windy: k.windy
    };
  };

  // 지금
  const kc = condition(c.sky, c.pty, c.thunder, c.windMs, cfg);
  const dT = (weather.daily || []).find(d => d.date === today) || {};
  const dTf = dailyFromHourly(weather.hourly, today);
  const tempMax = dT.tempMax != null ? dT.tempMax : dTf.tempMax;
  const tempMin = dT.tempMin != null ? dT.tempMin : dTf.tempMin;
  const sceneOf = (k, withDust) => (k.state === 'thunder' ? 'rain' : withDust && dust.bad && !k.precipitating ? 'dust_bad' : k.state);
  const current = {
    time: c.time || sp.key,
    state: kc.state, word: kc.word, kmaIcon: kc.kmaIcon, iconPath: iconPath(kc.kmaIcon, cfg),
    sky: kc.sky, pty: kc.pty, thunder: kc.thunder, windy: kc.windy, precipitating: kc.precipitating,
    sceneState: sceneOf(kc, true),
    soundState: kc.precipitating ? kc.state : dust.bad ? 'dust_bad' : kc.windy ? 'windy' : kc.state,
    temp: rnd(c.temp), feelsLike: feelsLikeKma(c.temp, c.humidity, c.windMs, sp.month),
    humidity: rnd(c.humidity), windMs: c.windMs == null ? null : Math.round(c.windMs * 10) / 10,
    precipProb: nowH.precipProb == null ? null : Math.round(nowH.precipProb),
    tempMax: rnd(tempMax), tempMin: rnd(tempMin)
  };

  // 시간 띠(2026-12-02): 오늘은 0~24시 전부 넣고 화면(app.js)이 지난 시각을 빼요, 내일은 9~24시. 24시 = 다음 날 0시
  const toH = cfg.stripToHour || 24, tFrom = cfg.stripTomorrowFrom != null ? cfg.stripTomorrowFrom : 9;
  const keyOf = (date, h) => (h >= 24 ? `${addDays(date, 1)}T${pad(h - 24)}:00` : `${date}T${pad(h)}:00`);
  const span = (a, b) => { const r = []; for (let h = a; h <= b; h++) r.push(h); return r; };
  const hourly = [Object.assign(slot(c, '지금', '지금'), { state: current.state, word: current.word, kmaIcon: current.kmaIcon, iconPath: current.iconPath, temp: current.temp, precipProb: current.precipProb })]
    .concat(span(0, toH).map(h => slot(H[keyOf(today, h)], h + '시', h)));

  // 내일
  const tHours = hours.map(h => H[`${tomorrow}T${pad(h)}:00`]).filter(Boolean);
  const dM = (weather.daily || []).find(d => d.date === tomorrow) || {};
  const dMf = dailyFromHourly(weather.hourly, tomorrow);
  const r0 = tHours.length ? representative(tHours) : null;
  const rep = r0 ? condition(r0.sky, r0.pty, r0.thunder, null, cfg) : null;
  const pops = weather.hourly.filter(h => h.time.slice(0, 10) === tomorrow && h.precipProb != null).map(h => h.precipProb);
  const tMax = dM.tempMax != null ? dM.tempMax : dMf.tempMax, tMin = dM.tempMin != null ? dM.tempMin : dMf.tempMin;
  const avgSchoolTemp = tHours.length ? tHours.reduce((a, h) => a + (h.temp || 0), 0) / tHours.length : null;
  const tomorrowSum = {
    date: tomorrow,
    state: rep ? rep.state : null, word: rep ? rep.word : '정보 없음', kmaIcon: rep ? rep.kmaIcon : null, iconPath: rep ? iconPath(rep.kmaIcon, cfg) : null,
    tempMax: rnd(tMax), tempMin: rnd(tMin), precipProbMax: pops.length ? Math.round(Math.max(...pops)) : null,
    hourly: span(tFrom, toH).map(h => slot(H[keyOf(tomorrow, h)], h + '시', h)),
    dust: dustTomorrow,
    outfit: rep ? outfitFor(avgSchoolTemp, rep, dustTomorrow, cfg) : null   // 내일은 바람·습도 예보 평균이 없어 학교 시간 평균 기온으로
  };

  // ── 날씨 창 탭(2026-12-04): 시간별(오늘·내일 0~23시) · 이번 주(최대 7일) · 자세히 ──
  const isSample = weather.provider === 'mock';
  const timeline = [];
  [today, tomorrow].forEach((date, di) => {
    for (let h = 0; h < 24; h++) {
      const src = H[`${date}T${pad(h)}:00`];
      if (!src) continue;
      timeline.push(Object.assign(slot(src, h + '시', h), { date, day: di, precip: src.precip == null ? null : Math.round(src.precip * 10) / 10 }));
    }
  });
  const dates = uniq((weather.daily || []).map(d => d.date).concat(weather.hourly.map(h => h.time.slice(0, 10)))).filter(d => d >= today).sort().slice(0, 7);
  const sum = a => a.reduce((x, y) => x + y, 0);
  const week = dates.map(date => {
    const dd = (weather.daily || []).find(d => d.date === date) || {};
    const hs = weather.hourly.filter(h => h.time.slice(0, 10) === date);
    const school = hs.filter(h => hours.includes(+h.time.slice(11, 13)));
    let k = null;
    if (school.length >= 3) { const r = representative(school); k = condition(r.sky, r.pty, r.thunder, null, cfg); }
    else if (dd.wmo != null) { const w = wmoToKma(dd.wmo, null, dd.precipSum, 0, cfg); k = condition(w.sky, w.pty, w.thunder, null, cfg); }
    const df = dailyFromHourly(weather.hourly, date);
    const hp = hs.filter(h => h.precipProb != null).map(h => h.precipProb);
    const hm = hs.filter(h => h.precip != null).map(h => h.precip);
    const tx = dd.tempMax != null ? dd.tempMax : (hs.length >= 18 ? df.tempMax : null);
    const tn = dd.tempMin != null ? dd.tempMin : (hs.length >= 18 ? df.tempMin : null);
    return {
      date, dow: new Date(date + 'T12:00:00Z').getUTCDay(),
      state: k ? k.state : null, word: k ? k.word : '정보 없음', kmaIcon: k ? k.kmaIcon : null, iconPath: k ? iconPath(k.kmaIcon, cfg) : null,
      tempMax: rnd(tx), tempMin: rnd(tn),
      precipProbMax: dd.popMax != null ? Math.round(dd.popMax) : hp.length ? Math.round(Math.max(...hp)) : null,
      precipSum: dd.precipSum != null ? Math.round(dd.precipSum * 10) / 10 : hm.length >= 18 ? Math.round(sum(hm) * 10) / 10 : null
    };
  }).filter(d => d.kmaIcon || d.tempMax != null);
  const todayHs = weather.hourly.filter(h => h.time.slice(0, 10) === today);
  const uvs = todayHs.filter(h => h.uv != null).map(h => h.uv);
  const pick = (a, b) => (a != null ? a : b != null ? b : null);
  const more = {
    uvNow: nowH.uv == null ? null : Math.round(nowH.uv * 10) / 10,
    uvMax: pick(dT.uvMax, uvs.length ? Math.max(...uvs) : null),
    sunrise: dT.sunrise || null, sunset: dT.sunset || null,
    precipToday: pick(dT.precipSum, todayHs.length >= 18 && todayHs.some(h => h.precip != null) ? sum(todayHs.map(h => h.precip || 0)) : null),
    precipNow: c.precip == null ? null : +c.precip,
    windMs: current.windMs, windDir: pick(c.windDir, nowH.windDir), gust: pick(c.gust, nowH.gust), gustMax: dT.gustMax == null ? null : dT.gustMax,
    pressure: pick(c.pressure, nowH.pressure), visibility: nowH.visibility == null ? null : nowH.visibility,
    cloud: pick(c.cloud, nowH.cloud), humidity: current.humidity
  };
  if (more.precipToday != null) more.precipToday = Math.round(more.precipToday * 10) / 10;
  const moreKeys = ['uvMax', 'sunrise', 'precipToday', 'windDir', 'gust', 'pressure', 'visibility', 'cloud'];
  const ext = {
    hourly: !isSample && timeline.length >= 6,
    week: !isSample && week.length >= 3,
    more: !isSample && moreKeys.some(k => more[k] != null)
  };

  return {
    updatedAt: weather.fetchedAt,
    builtAt: now.toISOString(),
    source: weather.provider,               // 'open-meteo' | 'kma-json' | 'mock'
    model: weather.model || null,
    dustSource: dustSeries ? dustSeries.provider : null,
    isSample, sampleLabel: isSample ? '예시' : '',
    stale: !!opts.stale, fromCache: !!opts.fromCache, quick: !!opts.quick, savedAt: opts.savedAt || null, dustStale: !!opts.dustStale, net: opts.net || null, errors: opts.errors || [],
    attribution: [weather.attribution, dustSeries && dustSeries.attribution].filter(Boolean),
    attributionText: [weather.attribution, dustSeries && dustSeries.attribution].filter(Boolean).map(a => a.text).join(' · '),
    current, hourly, tomorrow: tomorrowSum, dust,
    timeline, week, more, ext,
    outfit: outfitFor(c.temp == null ? null : TB.feelsLike(c.temp, c.windMs, c.humidity), kc, dust, cfg),   // 지금 체감온도(반올림 전)로
    season: seasonOf(sp.month),
    sun: { sunrise: dT.sunrise || null, sunset: dT.sunset || null },
    location: { name: cfg.schoolName, lat: cfg.lat, lon: cfg.lon }
  };
}

/* ================================================================
 * 10. 받기 + 캐시 + 대체 자료
 * ================================================================ */
function storageOf(opt) {
  if (opt.storage !== undefined) return opt.storage;
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
}
const CACHE_V = 2;
function readCache(st, key) { try { const v = st && st.getItem(key); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
function writeCache(st, key, val) { try { st && st.setItem(key, JSON.stringify(val)); } catch (e) { /* 저장 공간 부족 등 */ } }

// 보관 값이 45분 넘게 묵었으면 그때의 「지금」 값(current)은 버리고 시간별 예보에서 지금 시각 칸을 써요 — 몇 시간 전 기온을 지금 기온처럼 보이지 않게
const CUR_KEEP_MS = 45 * 60000;
function agedSeries(series, ageMs) { return series && series.current && !(ageMs <= CUR_KEEP_MS) ? Object.assign({}, series, { current: null }) : series; }
function cacheKeyOf(cfg) { return cfg.cacheKey + '.' + cfg.provider + '.' + cfg.lat + ',' + cfg.lon; }

/**
 * peekCachedBoard(options?) → Board | null   (네트워크를 부르지 않아요, 바로 돌아와요)
 *   첫 화면을 날씨 응답에 묶지 않으려고: 보관해 둔 날씨가 있으면(quickMaxHours 안, 기본 24시간 = 어제 오후에 받은 것으로 오늘 아침 첫 화면까지)
 *   그것으로 먼저 그릴 판을 만들어요. 30분이 지난 값이면 stale:true(화면에 「저장된 날씨 · … 기준」), quick:true.
 *   · 「지금」 칸: 45분 넘게 묵은 보관 값이면 그때의 실황이 아니라 시간별 예보의 지금 시각 칸
 *   · 오늘 최고·최저·내일: 보관 자료에서 「오늘 날짜」 줄을 찾아 써요(어제 값이 오늘 값이 되지 않아요). 오늘 날짜가 자료에 없으면 null
 */
export function peekCachedBoard(options = {}) {
  const cfg = Object.assign({}, DEFAULTS, options.config || {});
  const now = options.now || new Date();
  if (typeof cfg.lat !== 'number' || typeof cfg.lon !== 'number' || !isFinite(cfg.lat) || !isFinite(cfg.lon)) return null;
  const cache = readCache(storageOf(options), cacheKeyOf(cfg));
  if (!cache || cache.v !== CACHE_V || !cache.weather || !cache.savedAt) return null;
  const age = now - new Date(cache.savedAt);
  const maxMs = (cfg.quickMaxHours == null ? 24 : cfg.quickMaxHours) * 3600000;
  if (!(age > -5 * 60000) || age > maxMs) return null;   // 너무 오래됐거나 기기 시계가 뒤로 간 경우는 쓰지 않아요
  const fresh = age < (cfg.refreshMinutes || 30) * 60000;
  const dustAt = cache.dustAt || cache.savedAt;
  try {
    return buildBoard(agedSeries(cache.weather, age), agedSeries(cache.dust, now - new Date(dustAt)),
      { cfg, now, fromCache: true, quick: true, stale: !fresh, dustStale: !fresh && !!cache.dust, savedAt: cache.savedAt });
  } catch (e) { return null; }
}

async function tryProviders(kind, names, cfg, ctx, errors) {
  for (const n of names) {
    const p = providers[kind][n];
    if (!p) { errors.push(kind + ':' + n + ' 공급자 없음'); continue; }
    try { return await p.fetch(cfg, ctx); } catch (e) { errors.push(kind + ':' + n + ' ' + (e && e.message || e)); }
  }
  return null;
}
// 고장 신고는 「이어서」 못 받을 때만(2026-12-30): 컴퓨터를 막 켰거나 잠에서 깬 순간처럼 잠깐 못 받은 것은 신고하지 않아요.
//   처음 못 받은 때를 적어 두고, 45초 넘게 지나 다시 해도(app.js 가 1분 뒤 다시 불러요) 또 못 받으면 그때 신고. 사이가 20분 넘게 벌어지면(잠든 동안) 처음부터 다시 세요.
const FAIL_MIN_MS = 45000, FAIL_GAP_MS = 20 * 60000;
let failFrom = 0, failLast = 0;
function reportNoData(t) {
  if (!failFrom || t < failLast || t - failLast > FAIL_GAP_MS) failFrom = t;
  failLast = t;
  if (t - failFrom < FAIL_MIN_MS) return;
  try { if (globalThis.JMSchool && globalThis.JMSchool.failSoft) globalThis.JMSchool.failSoft('weather', 'no-data', ['weather', 'dust']); } catch (e) { /* 신고가 안 가도 화면은 그대로 */ }
}
const uniq = a => a.filter((x, i) => x && a.indexOf(x) === i);

/**
 * getBoardData(options?) → Promise<Board>
 *   options.force   : 캐시 무시하고 새로 받기
 *   options.config  : config.js 값 덮어쓰기(일부만)
 *   options.now     : 기준 시각(테스트용)
 *   options.fetch   : fetch 대체(테스트용)
 *   options.storage : localStorage 대체(null 이면 캐시 안 씀)
 *   options.sleep   : 재시도 사이 쉬는 함수 대체(테스트용)
 * 순서: 30분 안의 보관 값 → 새로 받기(직접 → 서버 대체 경로 → 쉬었다 다시 2번) → 6시간 안의 보관 값(시각 표시) → 예시.
 * 날씨와 먼지는 따로 받아요: 한쪽이 실패해도 다른 쪽은 그대로 쓰고, 날씨만 실패하면 새로 받은 먼지는 보관 날씨와 함께 써요.
 */
export async function getBoardData(options = {}) {
  const cfg = Object.assign({}, DEFAULTS, options.config || {});
  const now = options.now || new Date();
  const st = storageOf(options);
  const key = cacheKeyOf(cfg);
  const cache = readCache(st, key);
  // 캐시 판(v): 2 = 날씨 창 탭용 값(7일·자외선 등)이 들어 있음. 예전 캐시는 '새 자료'로 보지 않고 한 번 새로 받아요(실패하면 예전 캐시라도 써요)
  const fresh = cache && cache.v === CACHE_V && (now - new Date(cache.savedAt)) < (cfg.refreshMinutes || 30) * 60000;
  const errors = [];
  const staleMs = (cfg.staleMaxHours == null ? 6 : cfg.staleMaxHours) * 3600000;   // 새로 못 받을 때 보관 값을 더 쓰는 한도
  const dustStaleMs = (cfg.dustStaleMaxHours == null ? 3 : cfg.dustStaleMaxHours) * 3600000;

  // 닫힌 실패(2026-12-08): 학교 좌표가 없으면(정문이 아닌 학교의 프로필에 값이 없을 때) 정문 좌표로 돌아가지 않고 네트워크도 부르지 않아요 → 「예시」 표시 자료(isSample)
  if (typeof cfg.lat !== 'number' || typeof cfg.lon !== 'number' || !isFinite(cfg.lat) || !isFinite(cfg.lon)) {
    errors.push('학교 위치(좌표)를 몰라서 날씨를 확인하지 못했어요');
    if (!cfg.mockWhenOffline) throw new Error('날씨 자료를 받지 못했어요: ' + errors.join(' / '));
    const mc = mockSeries(now, cfg);
    return buildBoard(mc.weather, mc.dust, { cfg, now, errors, net: { weather: {}, dust: {} } });
  }
  if (fresh && !options.force) {
    try { return buildBoard(cache.weather, cache.dust, { cfg, now, fromCache: true }); } catch (e) { errors.push('cache ' + e.message); }
  }

  const infoW = {}, infoD = {};
  const proxyUrl = String(cfg.weatherProxyUrl || '').trim();
  const baseCtx = { fetch: options.fetch || (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null), timeoutMs: cfg.timeoutMs, now,
    lat: cfg.lat, lon: cfg.lon, proxyUrl, storage: st, sleep: options.sleep, retry: cfg.retry === false ? false : undefined,
    delays: cfg.retryDelaysMs, delays429: cfg.retryDelays429Ms, budgetMs: cfg.retryBudgetMs };
  let weather = null, dust = null;
  if (baseCtx.fetch) {
    [weather, dust] = await Promise.all([
      tryProviders('weather', uniq([cfg.provider].concat(cfg.fallbackProviders || [])), cfg, Object.assign({}, baseCtx, { onInfo: i => Object.assign(infoW, i) }), errors),
      tryProviders('dust', uniq([cfg.dustProvider].concat(cfg.dustFallbackProviders || [])), cfg, Object.assign({}, baseCtx, { onInfo: i => Object.assign(infoD, i) }), errors)
    ]);
  } else errors.push('fetch 를 쓸 수 없어요');

  // 점검 기록 + 사용 기록(익명): 왜 실패했는지
  if (NET) {
    const note = (feed, got, inf) => {
      if (!inf.tries) return;   // 시도 자체가 없었어요(같은 사이트 JSON 공급자 등)
      if (got) { NET.note(st, feed, { ok: true, via: inf.via || 'direct', tries: inf.tries, directCls: inf.directCls }); if (inf.via === 'proxy') NET.usage('ok_proxy'); else if (inf.tries > 1) NET.usage('ok_retry'); }
      else { const c = inf.cls || 'other'; NET.note(st, feed, { ok: false, cls: c, directCls: inf.directCls }); NET.usage('fail_' + c); }
    };
    note('weather', weather, infoW); note('dust', dust, infoD);
    NET.paint(st);
  }

  // 먼지만 실패했으면 보관 먼지값이라도(3시간 이내, 먼지를 받은 때 기준)
  let dustStale = false;
  const dustAt = cache && (cache.dustAt || cache.savedAt);
  if (!dust && cache && cache.dust && dustAt && (now - new Date(dustAt)) < dustStaleMs) { dust = cache.dust; dustStale = true; }

  if (weather) {
    failFrom = 0;
    writeCache(st, key, { v: CACHE_V, savedAt: now.toISOString(), weather, dust, dustAt: dust ? (dustStale ? dustAt : now.toISOString()) : null });
    try { return buildBoard(weather, dust, { cfg, now, errors, dustStale, net: { weather: infoW, dust: infoD } }); } catch (e) { errors.push('build ' + e.message); }
  }
  // 새로 못 받음 → 보관 날씨(6시간 안, 오늘 날짜가 들어 있으면 시각만 다시 맞춰서). 새로 받은 먼지가 있으면 함께 써요
  if (cache) {
    const age = now - new Date(cache.savedAt);
    if (age <= staleMs) {
      try {
        const b = buildBoard(agedSeries(cache.weather, age), dust, { cfg, now, stale: true, fromCache: true, errors, dustStale, savedAt: cache.savedAt, net: { weather: infoW, dust: infoD } });
        if (dust && !dustStale) writeCache(st, key, Object.assign({}, cache, { dust, dustAt: now.toISOString() }));   // 날씨 보관 시각(savedAt)은 그대로 둬요
        if (NET) NET.usage('stale_used');
        return b;
      } catch (e) { errors.push('cache ' + e.message); }
    } else errors.push('cache 보관 날씨가 ' + Math.round(age / 3600000) + '시간 지나 쓰지 않아요');
  }
  if (!cfg.mockWhenOffline) throw new Error('날씨 자료를 받지 못했어요: ' + errors.join(' / '));
  reportNoData(+now);   // 날씨 칸이 예시 자료로 대신될 때(보관 값도 없을 때) 신고 — 잠깐 끊긴 것은 빼고
  const m = mockSeries(now, cfg);
  if (NET) NET.usage('sample');
  return buildBoard(m.weather, dust && !dustStale ? dust : m.dust, { cfg, now, errors, net: { weather: infoW, dust: infoD } });
}

/** 자동 새로고침: onBoard(board) 를 바로 한 번, 이후 refreshMinutes 마다 부름. 멈추려면 반환 함수 호출 */
export function startAutoRefresh(onBoard, options = {}) {
  const cfg = Object.assign({}, DEFAULTS, options.config || {});
  let stopped = false;
  const run = () => getBoardData(options).then(b => { if (!stopped) onBoard(b); }).catch(e => console.warn('[날씨]', e));
  run();
  const id = setInterval(run, Math.max(5, cfg.refreshMinutes || 30) * 60000);
  // 화면이 다시 보일 때(전자칠판 절전 해제 등) 오래됐으면 바로 새로
  const vis = () => { if (typeof document !== 'undefined' && document.visibilityState === 'visible') run(); };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', vis);
  return () => { stopped = true; clearInterval(id); if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', vis); };
}

/* ================================================================
 * 11. 지금 웹앱(app.js)의 Board 모양으로 바꾸기 — 기존 화면 코드 수정 없이 연결
 *   { source:'live'|'mock', updated, today:[Slot], tomorrow:[Slot], detail:{today,tomorrow}, dust:{pm10,pm25} }
 *   Slot = { label, hour, sky, pty, state, word, icon, temp, pop, missing? }
 * ================================================================ */
export function toLegacyBoard(b, cfg = DEFAULTS) {
  const leg = s => {
    if (!s || s.missing) return { label: s ? s.label : '', hour: s && s.hour !== '지금' ? s.hour : null, sky: 1, pty: 0, state: 'clear', word: '정보 없음', icon: iconPath('kma_01_clear', cfg), temp: null, pop: null, missing: true };
    return {
      label: s.label, hour: s.hour === '지금' ? null : s.hour, sky: s.sky, pty: s.pty,
      state: s.state === 'thunder' ? 'rain' : s.state,      // 배경 그림은 7가지
      soundState: s.state, word: s.word, icon: s.iconPath, temp: s.temp, pop: s.precipProb, windy: !!s.windy
    };
  };
  const d = (g, w, v) => ({ grade: g || null, word: w, value: v });
  return {
    source: b.isSample ? 'mock' : 'live',
    stale: b.stale, quick: !!b.quick, savedAt: b.savedAt || null, provider: b.source, updated: new Date(b.updatedAt || Date.now()),
    attributionText: b.attributionText, attribution: b.attribution,
    today: b.hourly.map(leg),
    tomorrow: b.tomorrow.hourly.map(leg),
    detail: {
      today: { tmx: b.current.tempMax, tmn: b.current.tempMin, feels: b.current.feelsLike, reh: b.current.humidity, wsd: b.current.windMs == null ? null : Math.round(b.current.windMs), pop: b.current.precipProb },
      tomorrow: (() => {
        const noon = b.tomorrow.hourly.find(s => s.hour === 12) || {};
        return { tmx: b.tomorrow.tempMax, tmn: b.tomorrow.tempMin, feels: null, reh: null, wsd: null, pop: b.tomorrow.precipProbMax != null ? b.tomorrow.precipProbMax : noon.precipProb };
      })()
    },
    dust: { pm10: d(b.dust.grade10, b.dust.word10, b.dust.pm10), pm25: d(b.dust.grade25, b.dust.word25, b.dust.pm25) },
    board: b
  };
}
