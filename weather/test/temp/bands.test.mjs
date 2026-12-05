// node weather/test/temp/bands.test.mjs — 기온 기준 하나로(js/temp-bands.js) 시험
//  기온 -15~38°(1도 간격) × 계절 4개 × 날씨 4개(맑음·비·눈·미세먼지)에서
//  정이·무니(마스코트) · 옷차림 창 · 옷 입혀 봐요 · 옷 학습지 · 오늘 날씨 고르기 · 오늘의 날짜·날씨 학습지 · people 그림 · 음성 · 날씨 자료 층이
//  모두 같은 구간(체감온도 8구간 → 4칸)과 같은 옷 답을 내는지 봐요.
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const G = globalThis;
const noop = () => {};
const store = {};
G.window = G;
G.location = { search: '', href: 'http://localhost/weather/' };
G.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const el = () => ({ style: {}, setAttribute: noop, appendChild: noop, addEventListener: noop, classList: { add: noop, remove: noop, toggle: noop } });
G.document = { readyState: 'complete', currentScript: null, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener: noop, dispatchEvent: noop, createElement: el, head: el(), body: el() };
G.addEventListener = noop;
G.CustomEvent = class { constructor(n, o) { this.type = n; this.detail = o && o.detail; } };
const realSI = G.setInterval; G.setInterval = (f, t) => { const h = realSI(f, t); if (h && h.unref) h.unref(); return h; };

const JS = new URL('../../js/', import.meta.url), ROOT = new URL('../../', import.meta.url);
for (const f of ['config.js', 'temp-bands.js', 'mascot-outfit.js', 'outfit-kit.js', 'weather-quiz.js', 'outfit-sheet.js', 'voice.js']) {
  vm.runInThisContext(readFileSync(new URL(f, JS), 'utf8'), { filename: f });
}
const WS = await import(new URL('worksheet/worksheet.js', ROOT).href);
const API = await import(new URL('api/weather-data.js', JS).href);
const TB = G.JMTempBands, MO = G.JMOutfit, K = G.JMOutfitKit, Q = G.JMWeatherQuiz, SH = G.JMOutfitSheet, VO = G.JMVoice;
const PEOPLE = JSON.parse(readFileSync(new URL('img/people/people.json', ROOT), 'utf8'));
const BAR = JSON.parse(readFileSync(new URL('bar/bar_spec.json', ROOT), 'utf8'));

let fails = 0, checks = 0;
const failSeen = new Set();
const ok = (c, m) => { checks++; if (!c) { fails++; const k = m.split(' @')[0]; if (!failSeen.has(k) || failSeen.size < 40) console.log('FAIL', m); failSeen.add(k); } };
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const STEM = { hot: /더워|더우/, warm: /따뜻/, cool: /쌀쌀/, cold: /추워|추우/ };

// ── 1) 기준 자체 ──
ok(TB && MO && K && Q && SH && VO, '모듈이 모두 불러와져요');
ok(JSON.stringify(TB.BANDS.map((b) => b.max)) === '[0,4,8,11,16,22,27,99]', '8구간 경계는 config.js 그대로 ' + JSON.stringify(TB.BANDS));
ok(TB.BANDS === MO.config.bands || JSON.stringify(TB.BANDS) === JSON.stringify(MO.config.bands), '마스코트도 같은 8구간');
const all = TB.S4.flatMap((s) => s.bands);
ok(all.length === 8 && same(all, TB.BANDS.map((b) => b.key)), '4칸은 8구간을 하나씩 정확히 묶어요');
ok(JSON.stringify(TB.S4.map((s) => s.word)) === '["더워요","따뜻해요","쌀쌀해요","추워요"]', '4칸 이름');
const edge = [[22, 'warm'], [22.01, 'hot'], [16, 'cool'], [16.01, 'warm'], [8, 'cold'], [8.01, 'cool'], [-30, 'cold'], [45, 'hot']];
edge.forEach(([t, id]) => ok(TB.simple4(t).id === id, `경계 ${t}° → ${id} (${TB.simple4(t).id})`));
ok(TB.rangeText('hot') === '23° 이상' && TB.rangeText('warm') === '17~22°' && TB.rangeText('cool') === '9~16°' && TB.rangeText('cold') === '8° 이하', '4칸 범위 말 ' + TB.S4.map((s) => TB.rangeText(s.id)).join(' / '));
TB.BANDS.forEach((b) => ok(STEM[TB.s4OfBand(b.key).id].test(TB.WORDS[b.key].feel), `${b.key} 느낌말 '${TB.WORDS[b.key].feel}' 에 4칸 낱말이 들어 있어요`));
ok(JSON.stringify(Q.TP.map((t) => [t.id, t.word])) === JSON.stringify(TB.S4.map((s) => [s.id, s.word])), '날씨 고르기 보기 = 4칸');
ok(TB.simple4(null) === null && Q.tempCat(null) === null, '값이 없으면 칸도 없음');

// ── 2) 1도 간격 전수 ──
const SEASONS = { spring: '2026-04-15T10:00:00+09:00', summer: '2026-08-12T10:00:00+09:00', autumn: '2026-10-15T10:00:00+09:00', winter: '2027-01-14T10:00:00+09:00' };
const WX = {
  clear: { env: { cloud: 0.1, sunAlt: 40, plate: 'clear', windSpeed: 1, humidity: 50 }, dust: 1, key: 'clear', word: '맑음' },
  rain: { env: { cloud: 0.9, sunAlt: 30, plate: 'rain', rainRate: 2, wmo: 61, windSpeed: 1, humidity: 85 }, dust: 1, key: 'rain', word: '비' },
  snow: { env: { cloud: 0.9, sunAlt: 30, plate: 'snow', snowRate: 0.6, wmo: 73, windSpeed: 1, humidity: 80 }, dust: 1, key: 'snow', word: '눈' },
  dust: { env: { cloud: 0.5, sunAlt: 30, plate: 'dust_bad', windSpeed: 1, humidity: 40 }, dust: 3, key: 'mostly_cloudy', word: '구름많음' }
};
const PEOPLE_OF_S4 = { hot: 'hot', warm: 'mild', cool: 'cool', cold: 'cold' };
VO._r.rand = () => 0.5;   // 음성 문장 고르기를 고정(느낌말이 들어가는 문장)
let combos = 0;
const seenBand = {};
for (const [season, time] of Object.entries(SEASONS)) {
  for (const [wid, W] of Object.entries(WX)) {
    for (let t = -15; t <= 38; t++) {
      combos++;
      const at = ` @${season} ${wid} ${t}°`;
      const env = Object.assign({}, W.env, { temp: t, time });
      const feels = MO.feelsLike(t, env.windSpeed, env.humidity);
      // 정이·무니
      const M = MO.compute(env, W.dust, { noSpecial: true });
      ok(M.season === season, '계절' + at);
      ok(M.band === TB.bandOf(feels, season), `마스코트 구간 ${M.band} = 공용 ${TB.bandOf(feels, season)}` + at);
      const s4 = TB.s4OfBand(M.band);
      seenBand[M.band] = (seenBand[M.band] || 0) + 1;
      // 옷차림 창(= 활동·PPT 가 쓰는 plan)
      const P = K.plan(env, W.dust, true);
      ok(P.band === M.band && P.s4 === s4.id && P.s4word === s4.word, '옷차림 창 구간' + at);
      ok(same(P.items, K.itemsFromLayers(M.baseLayers)), '옷차림 창 옷 = 마스코트 옷' + at);
      ok(STEM[s4.id].test(P.feel), `옷차림 창 느낌말 '${P.feel}' ∈ ${s4.word}` + at);
      if (!P.info.rainwear && !P.info.heavy) ok(P.say.indexOf(s4.say) === 0, `옷차림 창 한마디 '${P.say}'` + at);
      // 옷 입혀 봐요: 정답 카드가 모두 활동 카드 묶음에 있어요
      const catItems = K.CATS.flatMap((c) => c.items);
      ok(P.items.every((k) => catItems.indexOf(k) >= 0), '활동 카드에 정답 옷이 다 있어요 ' + P.items.join(',') + at);
      // 같은 구간이라도 계절 옷은 계절별 옷 표대로(config.js wear)
      const wear = (G.WEATHER_CONFIG.mascotOutfit.wear[M.band] || {});
      const base = (wear[season] || wear.all || '').split(/\s+/).filter(Boolean).filter((k) => K.ITEMS[k]);
      if (!P.info.rainwear && !P.info.heatwave && !P.info.jacket && !P.info.windScarf && !P.info.tropicalNight) ok(base.every((k) => P.items.indexOf(k) >= 0), `계절 옷 표 ${season}/${M.band}: ${base} ⊂ ${P.items}` + at);
      // 옷 학습지
      const I = SH.info({ plan: P, slot: null });
      ok(I.fk === s4.id, `옷 학습지 기온 칸 ${I.fk} = ${s4.id}` + at);
      ok(same(I.need, P.items), '옷 학습지 정답 = 옷차림 창' + at);
      // 오늘 날씨 고르기
      ok(Q.tempCat(feels) === s4.id, `날씨 고르기 ${Q.tempCat(feels)} = ${s4.id}` + at);
      // people 그림(정이만/무니만)
      const pk = TB.peopleKeyOf(P);
      ok(!!PEOPLE.people[pk], 'people 그림 있음 ' + pk + at);
      if (P.info.rain && !P.info.snow) ok(pk === 'rain', 'people 비 그림' + at);
      else ok(pk === PEOPLE_OF_S4[s4.id] || (pk === 'dust' && s4.id === 'cool' && P.info.mask), `people 그림 ${pk} ↔ ${s4.word}` + at);
      // 오늘의 날짜·날씨 학습지 ① 상황판 JM_ENV 를 넘겨 받을 때(옷차림 창과 같은 숫자)
      const raw = { isSample: false, today: [{ state: W.key, word: W.word, temp: t }], detail: { today: { wsd: env.windSpeed, reh: env.humidity } }, dust: { pm10: { grade: W.dust }, pm25: { grade: 1 } } };
      const NW = WS.normalizeBoard(raw, { env });
      const want = P.shown.map((k) => WS.ITEM_TO_CLOTH[k]).filter(Boolean);
      const worn = P.items.map((k) => WS.ITEM_TO_CLOTH[k]).filter(Boolean);
      ok(NW.outfit.band === M.band && NW.outfit.s4 === s4.id, '날짜·날씨 학습지 구간' + at);
      ok(same(NW.outfit.correct, [...new Set(want)]), `날짜·날씨 학습지 정답 ${NW.outfit.correct} = 옷차림 창 ${want}` + at);
      const shownWrong = NW.outfit.normal.concat(NW.outfit.easy).filter((x) => !x.ok).map((x) => x.key);
      ok(shownWrong.every((k) => worn.indexOf(k) < 0), `날짜·날씨 학습지 틀린 보기에 입는 옷 없음 ${shownWrong}` + at);
      ok(NW.outfit.normal.filter((x) => x.ok).every((x) => NW.outfit.correct.indexOf(x.key) >= 0), '보통 보기의 정답 표시' + at);
      if (wid === 'snow' && P.info.umbrella) ok(NW.outfit.correct.indexOf('umbrella') >= 0, '눈 오는 날 우산(옷차림 창과 같게)' + at);
      // ② 상황판 없이 학습지 자료만 있을 때(같은 기온·바람·습도 → 같은 구간)
      const NW2 = WS.normalizeBoard(raw, { time });
      ok(NW2.outfit.band === M.band, `학습지만 열었을 때 구간 ${NW2.outfit.band} = ${M.band}` + at);
      // 음성
      const vo = VO.line.outfit(P.say, P.info.feels, P.band).text;
      if (!/우비|우산|장화/.test(P.say)) ok(STEM[s4.id].test(vo), `음성 옷차림 '${vo}'` + at);
      ok(VO.line.weather({ stateWord: W.word, temp: t, band: P.band }).text.indexOf(TB.WORDS[P.band].feel) >= 0, '음성 날씨 느낌말' + at);
      // 날씨 자료 층(api/weather-data.js)
      ok(API.feelsLikeKma(t, env.humidity, env.windSpeed, 1) === Math.round(feels), '자료 층 체감온도 = 같은 식' + at);
      const ao = API.outfitFor(feels, { state: W.key === 'mostly_cloudy' ? 'mostly_cloudy' : W.key, precipitating: wid === 'rain' || wid === 'snow' }, { bad: W.dust >= 3 });
      ok(ao.s4 === s4.id && ao.band === M.band, '자료 층 구간' + at);
      ok(ao.peopleKey === pk, `자료 층 people 그림 ${ao.peopleKey} = ${pk}` + at);
    }
  }
}
ok(Object.keys(seenBand).length === 8, '8구간이 모두 나왔어요 ' + JSON.stringify(seenBand));

// ── 3) 예전에 어긋났던 곳 ──
// 10°(바람 약함): 옷차림 창은 잠바·바람막이류, 학습지는 패딩·목도리·장갑이었어요 → 이제 같아요
['spring', 'autumn', 'winter'].forEach((season) => {
  const env = Object.assign({}, WX.clear.env, { temp: 10, time: SEASONS[season] });
  const NW = WS.normalizeBoard({ today: [{ state: 'clear', word: '맑음', temp: 10 }], detail: { today: { wsd: 1, reh: 50 } }, dust: { pm10: { grade: 1 } } }, { env });
  ok(NW.outfit.correct.indexOf('padding') < 0 && NW.outfit.correct.indexOf('gloves') < 0 && NW.outfit.correct[0] === 'light_jacket', `10° ${season} 학습지 정답 ${NW.outfit.correct}`);
});
// 얇은 스카프는 '스카프' 카드(목도리 아님)
const autumn6 = K.plan(Object.assign({}, WX.clear.env, { temp: 6, time: SEASONS.autumn }), 1, true);
ok(autumn6.items.indexOf('scarf_thin') >= 0 && autumn6.items.indexOf('scarf') < 0 && K.labelOf('scarf_thin') === '스카프' && autumn6.names.indexOf('스카프') >= 0, '가을 6°: 스카프 카드 ' + autumn6.names);
ok(['j', 'm'].every((w) => existsSync(new URL(`img/outfit/icon_scarf_thin_${w}.png`, ROOT))), '스카프 카드 그림 2장');
ok(/스카프/.test(K.reasonFor('scarf_thin', autumn6)) && !/목도리/.test(K.reasonFor('scarf_thin', autumn6)), '스카프 이유 문장');
const winter10 = K.plan(Object.assign({}, WX.clear.env, { temp: 10, time: SEASONS.winter }), 1, true);
ok(/목도리/.test(K.whyNot('scarf_thin', winter10)), '겨울에 스카프를 고르면 목도리라고 알려 줘요');
// people.json: 카드·문구 어긋남 정리, 숫자 기준 없음
ok(!('hotMin' in PEOPLE.rules) && !('mildMin' in PEOPLE.rules) && !('coolMin' in PEOPLE.rules), 'people.json 에 기온 숫자 없음');
ok(!PEOPLE.items.mild.some((u) => /tshirt/.test(u)) && PEOPLE.items.mild.some((u) => /longsleeve/.test(u)), 'people mild 카드 = 긴팔(문구와 같게)');
ok(!PEOPLE.items.cool.some((u) => /padding/.test(u)) && PEOPLE.items.cool.some((u) => /cardigan/.test(u)), 'people cool 카드 = 얇은 겉옷(문구와 같게)');
Object.values(PEOPLE.items).flat().forEach((u) => ok(existsSync(new URL(u, ROOT)), 'people 카드 그림 있음 ' + u));
// bar_spec 옷차림: mock 표기·옛 기준 정리
const findId = (o, id) => { if (!o || typeof o !== 'object') return null; if (o.id === id) return o; for (const v of Object.values(o)) { const r = findId(v, id); if (r) return r; } return null; };
const bo = findId(BAR, 'btn_outfit');
ok(bo && bo.status === 'live' && !/28℃|20~27|12~19/.test(JSON.stringify(bo)), 'bar_spec 옷차림 live · 옛 기준 없음');

// ── 4) 하드코딩된 기온 숫자가 남지 않았는지(공용 모듈·config.js 밖) ──
const FILES = ['js/app.js', 'js/mascot-outfit.js', 'js/outfit-kit.js', 'js/outfit-sheet.js', 'js/outfit-ppt.js', 'js/outfit-activity.js', 'js/weather-quiz.js', 'js/voice.js',
  'js/mascot-daily.js', 'js/weather-data.js', 'js/api/weather-data.js', 'js/api/config.js', 'worksheet/worksheet.js', 'img/people/people.json'];
const BAD = [/hotMin|mildMin|coolMin/, /(temp|feels|\bt)\s*(>=|<=|<|>)\s*(28|27|25|23|20|19|17|15|12|11|8|5|4|3)\b/, /시원해요/, /'선선해요'|많이 추워요/];
for (const f of FILES) {
  const src = readFileSync(new URL(f, ROOT), 'utf8').split('\n');
  src.forEach((line, i) => {
    if (/^\s*(\/\/|\*)/.test(line)) return;   // 설명 글은 빼요
    BAD.forEach((re) => ok(!re.test(line), `${f}:${i + 1} 기온 숫자/옛 낱말: ${line.trim().slice(0, 100)}`));
  });
}

console.log(`조합 ${combos}가지(기온 54 × 계절 4 × 날씨 4) · 확인 ${checks}개 · 구간별 ${JSON.stringify(seenBand)}`);
console.log(fails ? `실패 ${fails}` : '모두 통과');
process.exit(fails ? 1 : 0);
