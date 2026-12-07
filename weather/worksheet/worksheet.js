/*
 * worksheet.js — 「오늘의 날짜·날씨」 학습지 (서울정문학교 상황판)
 * ------------------------------------------------------------
 * ES 모듈입니다.
 *   import { renderWorksheet, normalizeBoard, mockBoard, WS_CONFIG } from './worksheet.js';
 *   renderWorksheet(container, data, { level, iconSet, answerKey, cutStrip });
 *
 *   data     : 날씨 자료(getBoardData() 결과, WeatherData.load() 결과, 또는 normalizeBoard() 결과)
 *   level    : 'easy'(쉬움: 동그라미·붙이기·따라 쓰기) | 'normal'(보통: 빈칸 쓰기 + 고르기)
 *   iconSet  : 'ours'(우리 아이콘, 기본) | 'color'(우리 아이콘 연하게 = 색칠용) | 'kma'(기상청 아이콘, 원본 그대로)
 *   answerKey: true 이면 교사용 정답지(정답에 빨간 동그라미·숫자)
 *   cutStrip : true 이면 아래에 오려 붙이기 카드 + 위에 '붙이는 칸'
 *
 * 그림 경로는 WS_CONFIG.paths 에서 바꿉니다(정이·무니 그림으로 바꿀 때 파일 경로만 고치면 돼요).
 * ⑤ 옷 정답: 오늘 옷차림 창과 같은 답(js/temp-bands.js + js/mascot-outfit.js + js/outfit-kit.js 를 먼저 불러 두면 그대로 써요).
 *   renderWorksheet(..., { env }) 로 상황판의 JM_ENV(실시간 기온·바람·습도)를 넘기면 옷차림 창과 숫자까지 같아요.
 * 기상청 아이콘은 공공누리 제4유형(변경금지) → 색·모양을 절대 바꾸지 않고 크기만 조절합니다.
 */

const HERE = new URL('./', import.meta.url).href;

const SCP = (typeof window !== 'undefined' && window.JMSchool && window.JMSchool.profile) || null; // 여러 학교(js/school.js)
export const WS_CONFIG = {
  school: (SCP && SCP.name) || '서울정문학교',
  place: (SCP && SCP.place) || '서울 관악구',
  assetBase: HERE + 'img/',          // 아래 경로의 기준 폴더(절대 주소도 가능)
  paths: {
    weather: {   // 우리 아이콘(수정·색칠 가능)
      clear: 'icons/weather_01_sunny.png',
      mostly_cloudy: 'icons/weather_02_partly_cloudy.png',
      cloudy: 'icons/weather_03_cloudy.png',
      rain: 'icons/weather_04_rain.png',
      snow: 'icons/weather_05_snow.png'
    },
    kma: {       // 기상청 날씨누리 아이콘(원본 그대로)
      clear: 'kma/kma_01_clear.png',
      mostly_cloudy: 'kma/kma_02_mostly_cloudy.png',
      cloudy: 'kma/kma_03_cloudy.png',
      rain: 'kma/kma_04_rain.png',
      snow: 'kma/kma_07_snow.png'
    },
    dust: {
      // 서울정문학교 자체 제작(기상청 아이콘 풍)
      1: 'icons/dust_kma/dust_good.png', 2: 'icons/dust_kma/dust_normal.png',
      3: 'icons/dust_kma/dust_bad.png', 4: 'icons/dust_kma/dust_verybad.png'
    },
    // 옷 그림: 기본은 school_art/people 의 옷 그림을 네모로 자른 것(img/clothes).
    // 정이·무니 그림이 오면 예) padding: 'jeongmuni/padding.png' 처럼 바꾸면 됩니다.
    clothes: {
      padding: 'clothes/padding.png', light_jacket: 'clothes/light_jacket.png',
      longsleeve: 'clothes/longsleeve_pants.png', tshirt: 'clothes/tshirt_shorts.png',
      scarf: 'clothes/scarf.png', beanie: 'clothes/beanie.png', gloves: 'clothes/gloves.png',
      sunhat: 'clothes/sunhat.png', umbrella: 'clothes/umbrella.png', rainboots: 'clothes/rainboots.png',
      raincoat: 'clothes/raincoat.png', mask: 'clothes/mask.png'
    }
  },
  // 옷차림 기온 구간은 여기 두지 않아요 → 상황판 전체와 같은 기준(js/temp-bands.js · js/config.js mascotOutfit.bands)
  //   정답 옷 = 옷차림 창·정이·무니와 같은 계산(js/outfit-kit.js JMOutfitKit.plan)을 학습지 옷 그림 12장으로 옮겨요.
  rules: { dustBadGrade: 3 },
  kmaCredit: '날씨 아이콘: 기상청 날씨누리, 공공누리 제4유형'
};

const WEATHER_ORDER = ['clear', 'mostly_cloudy', 'cloudy', 'rain', 'snow'];
const WEATHER_WORD = { clear: '맑음', mostly_cloudy: '구름많음', cloudy: '흐림', rain: '비', snow: '눈' };
const DUST_WORD = { 1: '좋음', 2: '보통', 3: '나쁨', 4: '매우 나쁨' };
const CLOTH_WORD = {
  padding: '패딩', light_jacket: '겉옷', longsleeve: '긴팔', tshirt: '반팔', scarf: '목도리',
  beanie: '털모자', gloves: '장갑', sunhat: '모자', umbrella: '우산', rainboots: '장화', raincoat: '비옷', mask: '마스크'
};
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const PTY_STATE = { 1: 'rain', 2: 'rain', 3: 'snow', 4: 'rain', 5: 'rain', 6: 'snow', 7: 'snow' };
const SKY_STATE = { 1: 'clear', 2: 'mostly_cloudy', 3: 'mostly_cloudy', 4: 'cloudy' };

/* ---------------- 자료 ---------------- */

function num(v) { if (v === null || v === undefined || v === '') return null; const n = +v; return isNaN(n) ? null : n; }
function first(...a) { for (const v of a) if (v !== null && v !== undefined && v !== '') return v; return null; }

/** 서울 시각 기준 오늘 날짜 */
export function seoulToday(d = new Date()) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'numeric', day: 'numeric' })
    .formatToParts(d).reduce((o, x) => (o[x.type] = x.value, o), {});
  const y = +p.year, m = +p.month, day = +p.day;
  const wd = new Date(Date.UTC(y, m - 1, day)).getUTCDay();
  return { y, m, d: day, wd, wdWord: WD[wd] };
}

function weatherKey(state, sky, pty) {
  pty = num(pty); sky = num(sky);
  if (state === 'shower' || state === 'thunder') return 'rain';
  if (WEATHER_WORD[state]) return state;
  if (pty) return PTY_STATE[pty] || 'rain';
  if (sky) return SKY_STATE[sky] || 'clear';
  if (typeof state === 'string') {               // 한글 낱말이 올 때
    if (/눈/.test(state)) return 'snow';
    if (/비|소나기|빗/.test(state)) return 'rain';
    if (/흐림/.test(state)) return 'cloudy';
    if (/구름/.test(state)) return 'mostly_cloudy';
    if (/맑/.test(state)) return 'clear';
  }
  return null;
}

/**
 * 여러 모양의 날씨 자료를 학습지용 한 가지 모양으로 바꿉니다.
 *  - WeatherData.load() / getBoardData() 의 Board: { today:[Slot], detail:{today}, dust:{pm10,pm25}, source, updated }
 *  - 또는 { now:{temp,sky,pty,state}, dust:{grade}|{pm10:{grade}}, ... } 비슷한 모양
 * 반환: { date, weather, temp, tmx, tmn, dust, outfit, source, place, updated }
 */
export function normalizeBoard(raw, opts = {}) {
  raw = raw || {};
  if (raw.__ws) return raw;                     // 이미 바뀐 자료
  const nowSlot = (Array.isArray(raw.today) && raw.today[0]) || raw.now || raw.current || {};
  if (raw.board && raw.board.current && !raw.current) raw = raw.board;   // toLegacyBoard() 결과 → 원래 Board
  const cur = raw.current || {};
  const det = (raw.detail && raw.detail.today) || raw.todayDetail || { tmx: cur.tempMax, tmn: cur.tempMin, feels: cur.feelsLike };
  // 지금 칸이 비었으면(밤 등) 학교 시간 칸 중 첫 값
  const slots = Array.isArray(raw.today) ? raw.today : [];
  const pickSlot = (nowSlot && (nowSlot.state || nowSlot.sky || nowSlot.pty !== undefined)) ? nowSlot : (slots.find(s => s && !s.missing) || nowSlot);

  let wkey = weatherKey(pickSlot.state === 'dust_bad' ? null : first(pickSlot.state, pickSlot.word), pickSlot.sky, pickSlot.pty)
    || weatherKey(first(raw.state, raw.weather && raw.weather.state), raw.sky, raw.pty) || 'clear';

  const temp = num(first(pickSlot.temp, pickSlot.t1h, pickSlot.T1H, pickSlot.tmp, raw.temp, raw.temperature, det.feels));
  const d = raw.dust || raw.air || {};
  const g10 = num(first(d.pm10 && d.pm10.grade, d.pm10Grade)), g25 = num(first(d.pm25 && d.pm25.grade, d.pm25Grade));
  const g10b = num(d.grade10), g25b = num(d.grade25);
  let grade = num(d.overall) || Math.max(g10 || 0, g25 || 0, g10b || 0, g25b || 0) || num(d.grade) || null;
  if (grade) grade = Math.min(4, Math.max(1, Math.round(grade)));

  const date = opts.date || seoulToday(new Date());   // 학습지는 늘 '오늘'(서울 시각)
  // 옷 계산에 넘길 날씨(옷차림 창과 같은 모양). 상황판이 넘겨준 JM_ENV 가 있으면 그것을 그대로 써요(숫자까지 같게)
  const env = opts.env && typeof opts.env.temp === 'number' ? opts.env : envOf(wkey, temp, num(first(cur.windMs, det.wsd)), num(first(cur.humidity, det.reh)), opts.time);
  const shownTemp = opts.env && typeof opts.env.temp === 'number' ? opts.env.temp : temp;
  const out = {
    __ws: true,
    date, env,
    weather: { key: wkey, word: WEATHER_WORD[wkey], raw: pickSlot.word || null },
    temp: shownTemp == null ? null : Math.round(shownTemp),
    tmx: num(det.tmx), tmn: num(det.tmn),
    dust: { grade, word: grade ? DUST_WORD[grade] : '정보 없음' },
    // 'live' | 'partial' | 'mock'  (getBoardData 의 Board 는 isSample 로 판단)
    source: raw.isSample === true ? 'mock' : raw.isSample === false ? (raw.stale ? 'stale' : 'live') : (raw.source || 'unknown'),
    provider: raw.provider || (raw.isSample === false ? raw.source : null),
    attribution: raw.attributionText || '',
    place: (typeof raw.place === 'string' && raw.place) || WS_CONFIG.place,
    updated: new Date(raw.updated || raw.updatedAt || Date.now())
  };
  out.outfit = outfitFor(out);
  return out;
}

/** 학습지 날씨 → 옷 계산용 날씨(JMOutfit.compute 가 읽는 모양) */
function envOf(wkey, temp, windMs, humidity, time) {
  const rain = wkey === 'rain', snow = wkey === 'snow';
  const env = {
    temp, windSpeed: windMs == null ? 0 : windMs, humidity,
    cloud: { clear: 0.1, mostly_cloudy: 0.5, cloudy: 0.9, rain: 0.9, snow: 0.9 }[wkey] ?? 0.5, sunAlt: 30, plate: wkey,
    rainRate: rain ? 1 : 0, snowRate: snow ? 0.5 : 0, wmo: snow ? 73 : rain ? 61 : 0
  };
  if (time) env.time = time;
  return env;
}

// 옷차림 창 옷 이름(js/outfit-kit.js) → 학습지 옷 그림(img/clothes 12장). 그림이 없는 것(털장화·귀마개·스카프 등)은 보기에 안 나와요.
export const ITEM_TO_CLOTH = {
  tshirt: 'tshirt', longsleeve: 'longsleeve',
  cardigan: 'light_jacket', windbreaker: 'light_jacket', jumper: 'light_jacket', trench: 'light_jacket', coat: 'light_jacket',
  padding: 'padding', raincoat: 'raincoat', scarf: 'scarf', gloves: 'gloves', sunhat: 'sunhat', umbrella: 'umbrella', boots: 'rainboots', mask: 'mask'
};
const CLOTH_PRI = ['padding', 'light_jacket', 'raincoat', 'longsleeve', 'tshirt', 'umbrella', 'mask', 'scarf', 'gloves', 'sunhat', 'rainboots'];
// 틀린 보기: 4칸(js/temp-bands.js)마다 확실히 안 맞는 옷부터
const WRONG_BY_S4 = {
  hot: ['padding', 'scarf', 'gloves', 'beanie', 'light_jacket'],
  warm: ['padding', 'scarf', 'gloves', 'beanie'],
  cool: ['tshirt', 'sunhat', 'padding', 'gloves'],
  cold: ['tshirt', 'sunhat', 'padding', 'light_jacket']
};
// 옷 계산 파일이 없을 때만 쓰는 4칸 대표 옷
const CLOTH_BY_S4 = { hot: ['tshirt', 'sunhat'], warm: ['longsleeve'], cool: ['light_jacket'], cold: ['padding', 'scarf', 'gloves'] };

/** 오늘 입을 옷(정답) + 쉬움/보통 보기 — 옷차림 창(JMOutfitKit.plan)과 같은 계산, 같은 기온 구간 */
export function outfitFor(w) {
  const G = globalThis, TB = G.JMTempBands, K = G.JMOutfitKit, R = WS_CONFIG.rules;
  const wet = w.weather.key === 'rain' || w.weather.key === 'snow';
  const env = w.env || envOf(w.weather.key, w.temp, 0, null);
  let plan = null, band = null, worn = [], correct = [];
  if (K && K.plan && G.JMOutfit) {
    plan = K.plan(env, w.dust.grade || 0, true);
    band = plan.band;
    worn = plan.items.map(k => ITEM_TO_CLOTH[k]).filter(Boolean);                       // 입는 것 전부(틀린 보기에서 빼요)
    correct = plan.shown.map(k => ITEM_TO_CLOTH[k]).filter(Boolean);                    // 보여 줄 정답(겉옷이 있으면 윗옷은 빼요)
  } else if (TB) {
    band = TB.bandOf(TB.feelsLike(env.temp, env.windSpeed, env.humidity));
    const s = TB.s4OfBand(band);
    correct = s ? CLOTH_BY_S4[s.id].slice() : [];
    if (w.weather.key === 'rain') correct.push('umbrella');
    if (w.dust.grade && w.dust.grade >= R.dustBadGrade) correct.push('mask');
    worn = correct.slice();
  }
  correct = correct.filter((k, i) => correct.indexOf(k) === i).sort((a, b) => CLOTH_PRI.indexOf(a) - CLOTH_PRI.indexOf(b));
  const s4 = TB && band ? TB.s4OfBand(band) : null;
  const wrong = (s4 ? WRONG_BY_S4[s4.id] : ['beanie']).filter(k => worn.indexOf(k) < 0 && correct.indexOf(k) < 0);
  if (!wet && worn.indexOf('umbrella') < 0) wrong.splice(1, 0, 'umbrella');
  // 쉬움 4개(정답 2), 보통 6개(정답 최대 3)
  const mk = (nOk, nAll) => {
    const ok = correct.slice(0, nOk), no = wrong.slice(0, nAll - ok.length);
    const items = ok.concat(no);
    // 정답이 늘 앞에 오지 않게 고정된 순서로 섞기(인쇄할 때마다 같게)
    const order = [1, 3, 0, 2, 5, 4].filter(i => i < items.length);
    return order.map(i => ({ key: items[i], ok: ok.includes(items[i]) }));
  };
  return { band, s4: s4 ? s4.id : null, word: s4 ? s4.word : '', correct, worn, easy: mk(2, 4), normal: mk(3, 6), plan };
}

/** 예시 자료(Board 모양 — WeatherData.mockBoard 와 같은 꼴) */
export function mockBoard(over = {}) {
  const st = over.state || 'clear';
  const code = { clear: [1, 0], mostly_cloudy: [3, 0], cloudy: [4, 0], rain: [4, 1], snow: [4, 3] }[st] || [1, 0];
  const word = { clear: '맑음', mostly_cloudy: '구름많음', cloudy: '흐림', rain: '비', snow: '눈' }[st];
  const temp = over.temp != null ? +over.temp : 3;
  const grade = over.dust != null ? +over.dust : 2;
  return {
    source: 'mock', updated: new Date(),
    today: [{ label: '지금', hour: null, sky: code[0], pty: code[1], state: st, word, temp, pop: 10 }],
    detail: { today: { tmx: temp + 4, tmn: temp - 5, feels: temp - 2, reh: 45, wsd: 2, pop: 10 } },
    dust: { pm10: { grade, word: DUST_WORD[grade], value: 40 }, pm25: { grade: Math.max(1, grade - 1), word: DUST_WORD[Math.max(1, grade - 1)], value: 15 } }
  };
}

/* ---------------- 그리기 ---------------- */

// 바닥글용 짧은 출처(자료 출처 표시는 남기되 한두 줄로)
function shortAttr(t) {
  return String(t || '')
    .replace('Weather data by Open-Meteo.com', '날씨 자료: Open-Meteo.com(CC BY 4.0)')
    .replace(/Air quality: Copernicus Atmosphere Monitoring Service \(CAMS\) via Open-Meteo.com/, '미세먼지: CAMS via Open-Meteo.com');
}
function src(p) { return /^(https?:|data:|\/)/.test(p) ? p : WS_CONFIG.assetBase + p; }
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

// 따라 쓰기 칸 / 빈칸 / 정답 칸
function box(value, mode, cls = '') {
  // mode: 'trace' | 'blank' | 'answer'
  const v = value == null ? '' : String(value);
  const inner = mode === 'blank' ? '' : `<span class="${mode === 'answer' ? 'ans' : 'trace'}">${esc(v)}</span>`;
  return `<span class="ws-box ${cls} ${v.length > 2 ? 'long' : ''}">${inner}</span>`;
}

function sectionHead(n, title, how, color) {
  return `<h2 class="ws-h" style="--c:${color}"><b>${n}</b><span class="t">${title}</span>${how ? `<span class="how">${how}</span>` : ''}</h2>`;
}

const HOW = {
  circle: '<svg class="hi" viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="9.5" ry="8" fill="none" stroke="currentColor" stroke-width="2.6"/></svg><span class="tx">동그라미</span>',
  trace: '<svg class="hi" viewBox="0 0 24 24"><path d="M4 20l2-6 10-10 4 4-10 10z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg><span class="tx">따라 써요</span>',
  write: '<svg class="hi" viewBox="0 0 24 24"><path d="M4 20l2-6 10-10 4 4-10 10z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg><span class="tx">써요</span>',
  stick: '<svg class="hi" viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="3 2.5"/></svg><span class="tx">붙여요</span>'
};

function thermometer(t, showLevel) {
  // -10 ~ 40 ℃ 눈금, 관 높이 150 단위
  const lo = -10, hi = 40, top = 14, bot = 164, x = 46;
  const y = v => bot - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * (bot - top);
  let ticks = '';
  for (let v = lo; v <= hi; v += 10) {
    ticks += `<line x1="${x + 15}" x2="${x + 25}" y1="${y(v)}" y2="${y(v)}" stroke="#7A7A7A" stroke-width="2.4" stroke-linecap="round"/>`;
    ticks += `<text x="${x + 29}" y="${y(v) + 6}" font-size="17" fill="#404040">${v}</text>`;
  }
  for (let v = lo + 5; v < hi; v += 10) ticks += `<line x1="${x + 15}" x2="${x + 20}" y1="${y(v)}" y2="${y(v)}" stroke="#A8A8A8" stroke-width="2" stroke-linecap="round"/>`;
  const level = (showLevel && t != null) ? y(t) : bot;
  return `<svg class="ws-thermo" viewBox="0 0 110 214" aria-hidden="true">
    <rect x="${x - 12}" y="${top - 10}" width="24" height="${bot - top + 30}" rx="12" fill="#FFFFFF" stroke="#9A9A9A" stroke-width="4"/>
    <rect x="${x - 6}" y="${level}" width="12" height="${bot - level + 22}" rx="6" fill="#F47C7C"/>
    <circle cx="${x}" cy="${bot + 26}" r="20" fill="#F47C7C" stroke="#9A9A9A" stroke-width="4"/>
    <circle cx="${x - 6}" cy="${bot + 20}" r="5" fill="#FFFFFF" opacity=".6"/>
    ${showLevel && t != null ? `<path d="M${x - 30} ${level} l-10 -7 v14 z" fill="#F47C7C"/>` : ''}
    ${ticks}
  </svg>`;
}

function choiceCard(img, word, ok, opts, extra = '') {
  const mark = opts.answerKey && ok ? '<span class="ws-ring" aria-label="정답"></span>' : '';
  const imgCls = opts.iconSet === 'color' && !img.kma ? 'pale' : '';
  return `<div class="ws-choice ${ok ? 'is-ok' : ''} ${extra}">
    <div class="pic">${img.src ? `<img class="${imgCls} ${img.kma ? 'kma' : ''}" src="${esc(img.src)}" alt="${esc(word)}">` : ''}${mark}</div>
    ${word ? `<div class="w">${esc(word)}</div>` : ''}
  </div>`;
}

function stickBox(label = '붙여요') {
  return `<div class="ws-choice ws-stick"><div class="pic"><span>${label}</span></div><div class="w">&nbsp;</div></div>`;
}

/**
 * 학습지 그리기
 * @param {HTMLElement} container
 * @param {object} data   날씨 자료(어떤 모양이든 normalizeBoard 로 바꿈)
 * @param {{level?:'easy'|'normal', iconSet?:'ours'|'color'|'kma', answerKey?:boolean, cutStrip?:boolean}} opts
 * @returns {HTMLElement} .ws-page 요소
 */
export function renderWorksheet(container, data, opts = {}) {
  const o = Object.assign({ level: 'easy', iconSet: 'ours', answerKey: false }, opts);
  if (o.cutStrip === undefined) o.cutStrip = o.level === 'easy';
  const W = normalizeBoard(data, { env: o.env, time: o.time });
  const P = WS_CONFIG.paths, easy = o.level === 'easy', kma = o.iconSet === 'kma';
  const D = W.date;
  const ansMode = o.answerKey ? 'answer' : null;

  /* 머리 — 이 기기에서 고른 우리 반이 있으면 학년·반만 미리 채워요(이름은 비움) */
  const myClass = (() => { try { const c = JSON.parse(localStorage.getItem('jm-weather.tt.class') || 'null'); if (c && +c.grade > 0 && +c.classNo > 0) return { grade: +c.grade, classNo: +c.classNo }; } catch (e) {} return { grade: '', classNo: '' }; })();
  const head = `<header class="ws-head">
    <div class="ws-title"><img src="${esc(src(P.weather.clear))}" alt="" class="${o.iconSet === 'color' ? 'pale' : ''}">오늘의 날짜·날씨</div>
    ${o.answerKey ? '<div class="ws-stamp">교사용 정답지</div>' : `<div class="ws-who">
      <span class="f"><i class="sm">${myClass.grade}</i>학년</span><span class="f"><i class="sm">${myClass.classNo}</i>반</span>
      <span class="f">이름<i class="lg"></i></span>
    </div>`}
  </header>`;

  /* 1. 날짜 */
  const dm = ansMode || (easy ? 'trace' : 'blank');
  let s1 = `<section class="ws-sec s-date" style="--c:#FFE7A3;--b:#F6CB5A">
    ${sectionHead(1, '오늘은 며칠일까요?', easy ? HOW.trace : HOW.write + ' · ' + HOW.circle, '#F6CB5A')}
    <div class="ws-dateline">
      <span class="lead">오늘은</span>${box(D.m, dm)}<span class="u">월</span>${box(D.d, dm)}<span class="u">일</span>${box(D.wdWord, dm, 'wd wd' + D.wd)}<span class="u">요일</span>
    </div>`;
  if (!easy) {
    const months = [(D.m + 10) % 12 + 1, D.m, D.m % 12 + 1];
    const days = D.wd === 0 || D.wd === 6 ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];
    s1 += `<div class="ws-picks">
      <div class="grp"><span class="gl">몇 월?</span>${months.map(m => `<span class="chip m ${m === D.m ? 'is-ok' : ''}">${m}월${o.answerKey && m === D.m ? '<i class="ws-ring"></i>' : ''}</span>`).join('')}</div>
      <div class="grp"><span class="gl">무슨 요일?</span>${days.map(i => `<span class="chip d wd${i} ${i === D.wd ? 'is-ok' : ''}">${WD[i]}${o.answerKey && i === D.wd ? '<i class="ws-ring"></i>' : ''}</span>`).join('')}</div>
    </div>`;
  }
  s1 += '</section>';

  /* 2. 날씨 */
  const wImg = k => ({ src: src(kma ? P.kma[k] : P.weather[k]), kma });
  const s2 = `<section class="ws-sec s-weather" style="--c:#E6F4FF;--b:#8CC8F0">
    ${sectionHead(2, '오늘 날씨는?', o.cutStrip ? HOW.circle + ' · ' + HOW.stick : HOW.circle, '#5FB2E6')}
    <div class="ws-row n${WEATHER_ORDER.length + (o.cutStrip ? 1 : 0)}">
      ${WEATHER_ORDER.map(k => choiceCard(wImg(k), WEATHER_WORD[k], k === W.weather.key, o)).join('')}
      ${o.cutStrip ? stickBox() : ''}
    </div>
  </section>`;

  /* 3. 기온 */
  const tStr = W.temp == null ? '' : String(W.temp);
  const tm = ansMode || (easy ? 'trace' : 'blank');
  const s3 = `<section class="ws-sec s-temp" style="--c:#FFE4E4;--b:#F4A3A3">
    ${sectionHead(3, '오늘 기온은?', easy ? HOW.trace : HOW.write, '#EE8686')}
    <div class="ws-temp">
      ${thermometer(W.temp, true)}
      <div class="tline">${box(tStr, tm, 'temp')}<span class="u">도</span></div>
    </div>
  </section>`;

  /* 4. 미세먼지 */
  const s4 = `<section class="ws-sec s-dust" style="--c:#FFEFE3;--b:#F6B98F">
    ${sectionHead(4, '미세먼지는?', o.cutStrip ? HOW.circle + ' · ' + HOW.stick : HOW.circle, '#EF9A62')}
    <div class="ws-grid2">
      ${[1, 2, 3, 4].map(g => choiceCard({ src: src(P.dust[g]) }, DUST_WORD[g], g === W.dust.grade, o, 'side')).join('')}
    </div>
    ${o.cutStrip ? '<div class="ws-stick-wide"><span>붙여요</span></div>' : ''}
  </section>`;

  /* 5. 옷 */
  const items = easy ? W.outfit.easy : W.outfit.normal;
  const s5 = `<section class="ws-sec s-clothes" style="--c:#E3F6EF;--b:#8FD1C0">
    ${sectionHead(5, '무엇을 입을까요?', HOW.circle, '#5DBBA3')}
    <div class="ws-row n${items.length}">
      ${items.map(it => choiceCard({ src: src(P.clothes[it.key]) }, CLOTH_WORD[it.key], it.ok, o)).join('')}
    </div>
  </section>`;

  /* 오려 붙이기 */
  const cut = o.cutStrip ? `<section class="ws-cut">
    <div class="cut-head"><svg class="sc" viewBox="0 0 24 24"><circle cx="6" cy="6" r="3" fill="none" stroke="#404040" stroke-width="2"/><circle cx="6" cy="18" r="3" fill="none" stroke="#404040" stroke-width="2"/><path d="M8.5 7.5L20 18M8.5 16.5L20 6" stroke="#404040" stroke-width="2" stroke-linecap="round"/></svg>오려 붙이기 카드</div>
    <div class="cut-row">
      ${WEATHER_ORDER.map(k => `<div class="card"><img class="${o.iconSet === 'color' && !kma ? 'pale' : ''}" src="${esc(wImg(k).src)}" alt="${WEATHER_WORD[k]}"></div>`).join('')}
      <span class="sep"></span>
      ${[1, 2, 3, 4].map(g => `<div class="card"><img class="${o.iconSet === 'color' ? 'pale' : ''}" src="${esc(src(P.dust[g]))}" alt="${DUST_WORD[g]}"></div>`).join('')}
    </div>
  </section>` : '';

  /* 바닥글(교사용 작은 글씨) */
  const srcWord = W.source === 'live' ? (W.attribution || '실시간 자료') : W.source === 'stale' ? '지난 자료(' + (W.attribution || '실시간') + ')'
    : W.source === 'partial' ? '일부 실시간 자료' : '예시 자료(연습용)';
  const foot = `<footer class="ws-foot">
    <span>${D.y}. ${D.m}. ${D.d}. (${D.wdWord}) · ${esc(WS_CONFIG.school)} · ${esc(W.place)} · ${esc(shortAttr(srcWord))}</span>
    ${kma ? `<span class="credit">${esc(WS_CONFIG.kmaCredit)}</span>` : ''}
  </footer>`;

  const page = document.createElement('div');
  page.className = `ws-page lvl-${o.level} icons-${o.iconSet}${o.answerKey ? ' is-answer' : ''}${o.cutStrip ? ' has-cut' : ''}`;
  page.setAttribute('lang', 'ko');
  page.innerHTML = head + s1 + s2 + `<div class="ws-pair">${s3}${s4}</div>` + s5 + cut + foot;
  if (container) { container.innerHTML = ''; container.appendChild(page); }
  return page;
}

/** 그림이 모두 불러와질 때까지 기다리기(인쇄·PDF 전에) */
export function whenImagesReady(root) {
  const imgs = Array.from((root || document).querySelectorAll('img'));
  return Promise.all(imgs.map(im => im.complete ? 1 : new Promise(r => { im.onload = im.onerror = r; })))
    .then(() => (document.fonts && document.fonts.ready) || null);
}

if (typeof window !== 'undefined') window.JMWorksheet = { renderWorksheet, normalizeBoard, mockBoard, outfitFor, seoulToday, whenImagesReady, WS_CONFIG };
