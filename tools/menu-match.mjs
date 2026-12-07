#!/usr/bin/env node
/* 메뉴 이름 → 정문 그림 이름 맞추기 규칙 (분석용 초안을 저장소로 옮김, 2026-12-08)
 * 쓰임: tools/build-baebong-alias.mjs(배봉 별칭표 만들기), tools/build-draw-worklist.mjs(새로 그릴 목록 만들기)
 *
 * 쓰는 법
 *   node menu-match-draft.mjs --index <meal-photo-index.json> --menus <학교A neis-menus.json> [<학교B ...>]
 *        [--photos <photo-names.json>] [--md <결과.md>] [--max-lines 400]
 *   (--menus 는 {menus:{YYYYMMDD:[메뉴…]}} 또는 {YYYYMMDD:[…]} 또는 문자열 배열. 여러 학교면 합쳐서 셈)
 *   다른 도구에서 가져다 쓰려면: import { buildCatalog, matchMenu, categoryOf, normalizeMenu } from './menu-match-draft.mjs'
 *
 * 판정 단계(tier)
 *   exact   : 정리한 이름이 정문 창고에 그대로 있음            → ① 정확히 같음
 *   similar : 안전한 규칙으로 같은 그림을 써도 되는 것           → ② 비슷함(자동)
 *             alias(창고 별칭표) · canon(꾸밈말 제거·표기 통일) · grain(잡곡밥류, 낱알 겹침)
 *   check   : 애매해서 사람이 봐야 하는 것(후보 그림 이름 함께)   → 확인 필요
 *             risky-mod(야채·모듬 같은 재료성 꾸밈말) · type(같은 음식 종류·재료만 다름) · contain(한쪽이 다른 쪽을 품음)
 *             · fuzzy(글자 쌍 닮음 0.75↑) · grain-other(잡곡밥인데 겹치는 낱알 없음)
 *   new     : 위에 안 걸림 → ③ 새로 그려야 함
 * 이름 정리(normalizeMenu)는 저장소 weather/js/hangul-logic.js 의 normalizeMenu 와 같은 규칙(복사본).
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

/* ───────── 1. 이름 정리 ───────── */
export function normalizeMenu(str) {
  if (str == null) return [];
  if (Array.isArray(str)) { const all = []; str.forEach(x => normalizeMenu(x).forEach(w => { if (!all.includes(w)) all.push(w); })); return all; }
  let s = String(str).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;|&gt;|&quot;|&#39;|&nbsp;/g, ' ');
  for (let g = 0; g < 4; g++) s = s.replace(/[(（\[［{〔〈<《【][^()（）\[\]［］{}〔〕〈〉<>《》【】]*[)）\]］}〕〉>》】]/g, ' ');
  s = s.replace(/[(（\[［{〔〈《【].*$/gm, ' ');
  const out = [];
  s.split(/[\n\r\/,，、&＆+＋·・|;]+/).forEach(part => { const w = part.replace(/[^가-힣]/g, ''); if (w && !out.includes(w)) out.push(w); });
  return out;
}

/* ───────── 2. 규칙표 ───────── */
// 이름 앞 원산지·인증 꾸밈말 (창고 photo-library.js PREFIX 와 같음)
const ORIGIN = ['친환경', '유기농', '무농약', '국내산', '국산', '우리밀', '한우', '한돈'];
// 안전한 꾸밈말: 맛·모양·방식만 말하고 음식 그림은 같음 (양쪽 이름에서 지움)
const SAFE_MOD = ['수제', '매콤', '달콤', '바삭', '얼큰', '담백', '새콤', '시원', '얼려', '떠먹는', '짜먹는', '한입', '매운', '하얀', '특제', '영양', '건강', '향긋', '고소한', '미니', '직화', '순살', '쫄깃', '부드러운', '든든', '꿀', '황금', '맛있는'];
// 위험한 꾸밈말: 재료·모양이 달라질 수 있음 → 지우고 같으면 「확인 필요」
const RISKY_MOD = ['양념', '야채', '채소', '모듬', '삼색', '오색', '통', '불', '해물', '버섯', '치즈', '크림', '매운'];
// 「~식」 (일본식·중국식·경상도식·충무식 …): 2~4글자 + 식 으로 시작하고 뒤에 3글자 이상 남을 때
const STYLE_RE = /^[가-힣]{2,4}식(?=[가-힣]{3,})/;
// 표기 통일 (앞 = 흔한 표기, 뒤 = 통일할 표기)
const SYN = [['달걀', '계란'], ['쥬스', '주스'], ['케익', '케이크'], ['돈가스', '돈까스'], ['브로컬리', '브로콜리'], ['멜론', '메론'], ['후라이', '프라이'], ['소세지', '소시지'],
  ['쇠고기', '소고기'], ['돼지고기', '돈육'], ['자장', '짜장'], ['찌게', '찌개'], ['깍뚜기', '깍두기'], ['코올슬로', '코울슬로'], ['콜슬로', '코울슬로'], ['코울슬로', '코울슬로'], ['육계장', '육개장'],
  ['요거트', '요플레'], ['야쿠르트', '요구르트'], ['메추리알', '메추리알'], ['파스타', '스파게티'], ['맛살', '맛살'], ['가스', '까스'], ['스프', '수프'], ['혼합잡곡', '혼합곡']];
// 같은 음식 「종류」를 알려 주는 꼬리(재료만 다른 같은 종류 판별). 너무 흔한 꼬리(볶음·무침·조림·구이·국·샐러드·전·튀김)는 넣지 않음
const HEADS = ['된장국', '된장찌개', '미역국', '무국', '콩나물국', '김치찌개', '순두부찌개', '부대찌개', '볶음밥', '비빔밥', '덮밥', '카레', '카레라이스', '하이라이스', '잡채', '떡볶이', '잔치국수', '국수', '수제비', '칼국수', '우동',
  '짬뽕', '짜장면', '죽', '주먹밥', '김밥', '유부초밥', '초밥', '만두', '만둣국', '곰탕', '설렁탕', '갈비탕', '감자탕', '육개장', '돈까스', '탕수육', '닭강정', '불고기', '제육볶음', '떡갈비', '찜닭', '계란말이', '오이소박이',
  '깍두기', '겉절이', '무생채', '샌드위치', '스파게티', '피자', '핫도그', '핫도그', '계란찜', '닭갈비', '닭볶음탕', '찜닭', '샤브샤브국', '순대국', '해장국', '오므라이스', '볶음우동', '비빔국수', '쫄면', '냉면', '잡곡밥'];
// 낱알(잡곡밥 판별) — 이 낱말만으로 된 「~밥」은 잡곡밥류
const GRAINS = ['혼합잡곡', '찰현미', '찰', '발아현미', '칼슘강화', '찰보리', '차수수', '검정콩', '혼합곡', '혼합', '잡곡', '현미', '흑미', '보리', '귀리', '기장', '수수', '차조', '통밀', '율무', '찹쌀', '멥쌀', '쌀', '콩', '팥', '조', '오곡', '곡물', '렌틸', '퀴노아', '완두', '자색', '고구마', '흰', '백미'];
// 짧은 이름 뒤에 붙어도 같은 음식으로 보는 조리법 꼬리
const COOK_TAIL = ['무침', '볶음', '조림', '구이', '찜', '국', '탕', '전', '튀김', '샐러드'];
const FRUITS = ['모듬', '혼합', '신선', '과일', '사과', '배', '귤', '감귤', '한라봉', '천혜향', '레드향', '오렌지', '자몽', '키위', '골드키위', '메론', '수박', '참외', '포도', '샤인머스켓', '거봉', '파인애플', '골드파인애플',
  '바나나', '딸기', '자두', '복숭아', '황도', '백도', '감', '단감', '홍시', '곶감', '체리', '망고', '블루베리', '방울토마토', '대추방울토마토', '토마토', '석류', '레몬', '용과', '무화과', '청귤', '만다린', '리치', '멜론', '골드', '생', '아이스', '연시', '황금향', '천도복숭아', '반건시', '대추', '레드', '청포도'];

const byLenDesc = a => [...new Set(a)].sort((x, y) => y.length - x.length || (x < y ? -1 : 1));
const ORIGIN_S = byLenDesc(ORIGIN), SAFE_S = byLenDesc(SAFE_MOD), RISKY_S = byLenDesc(RISKY_MOD), GRAINS_S = byLenDesc(GRAINS), FRUITS_S = byLenDesc(FRUITS), HEADS_S = byLenDesc(HEADS);

/* ───────── 3. 이름 다듬기 도구 ───────── */
function stripPrefixes(w, list, minLeft = 2) {   // 앞에서 list 꾸밈말을 되풀이해 떼기(뒤에 minLeft 글자 이상 남을 때만)
  const dropped = [];
  for (let g = 0; g < 4; g++) {
    const hit = list.find(p => w.length - p.length >= minLeft && w.startsWith(p));
    if (!hit) break; dropped.push(hit); w = w.slice(hit.length);
  }
  return { w, dropped };
}
function unify(w) { SYN.forEach(([a, b]) => { if (a !== b) w = w.split(a).join(b); }); return w; }
/** 창고 열쇠: 원산지 꾸밈말만 뗌 (창고 keyOf 와 같음) */
export function keyOf(raw) { const w = normalizeMenu(raw)[0] || ''; return stripPrefixes(w, ORIGIN_S, 1).w; }
/** 비슷함 열쇠: 원산지+안전 꾸밈말+「~식」 떼고 표기 통일. steps = 어떤 규칙이 적용됐나 */
export function canonOf(name) {
  const steps = [];
  let w = stripPrefixes(name, ORIGIN_S, 1); if (w.dropped.length) steps.push('원산지꾸밈말'); w = w.w;
  w = unify(w); if (w !== name && !steps.length) steps.push('표기통일');
  const a = stripPrefixes(w, SAFE_S, 2); if (a.dropped.length) steps.push('앞꾸밈말'); w = a.w;
  const st = w.match(STYLE_RE); if (st) { w = w.slice(st[0].length); steps.push('~식'); }
  const b = stripPrefixes(w, SAFE_S, 2); if (b.dropped.length) { w = b.w; if (!steps.includes('앞꾸밈말')) steps.push('앞꾸밈말'); }
  return { canon: w, steps };
}
function riskyCanon(c) { const r = stripPrefixes(c, RISKY_S, 2); return r.w; }
function bigrams(s) { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); m.set(g, (m.get(g) || 0) + 1); } return m; }
function dice(a, b) {
  if (a === b) return 1; if (a.length < 2 || b.length < 2) return 0;
  const A = bigrams(a), B = bigrams(b); let inter = 0;
  A.forEach((n, g) => { if (B.has(g)) inter += Math.min(n, B.get(g)); });
  return (2 * inter) / ((a.length - 1) + (b.length - 1));
}
function headOf(w) { return HEADS_S.find(h => w.length > h.length && w.endsWith(h)) || (HEADS_S.includes(w) ? w : null); }
function grainOnly(w) {   // 「…밥」이고 낱알 낱말만으로 된 것 → 낱알 목록, 아니면 null
  if (!w.endsWith('밥') || w.length < 3) return null;
  let s = w.slice(0, -1); const used = [];
  while (s) { const g = GRAINS_S.find(x => s.startsWith(x)); if (!g) return null; used.push(g); s = s.slice(g.length); }
  return used;
}
function fruitOnly(w) {
  let s = w; while (s) { const f = FRUITS_S.find(x => s.startsWith(x)); if (!f) return false; s = s.slice(f.length); }
  return true;
}

/* ───────── 4. 창고 목록 → 찾기 도구 ───────── */
export function buildCatalog(index) {
  const menus = Object.keys(index.menus || {}).filter(n => (index.menus[n].photos || []).some(p => (p.status || 'ok') === 'ok'));
  const aliasMap = new Map();   // keyOf(별칭) → 대표 이름
  Object.entries(index.aliases || {}).forEach(([a, t]) => aliasMap.set(keyOf(a), keyOf(t)));
  menus.forEach(n => (index.menus[n].aliases || []).forEach(a => aliasMap.set(keyOf(a), n)));
  const set = new Set(menus);
  const canonMap = new Map(), riskyMap = new Map();   // 비슷함 열쇠 → 창고 이름들
  menus.forEach(n => {
    const c = canonOf(n).canon;
    (canonMap.get(c) || canonMap.set(c, []).get(c)).push(n);
    const r = riskyCanon(c);
    (riskyMap.get(r) || riskyMap.set(r, []).get(r)).push(n);
  });
  const grainMenus = menus.map(n => ({ n, g: grainOnly(canonOf(n).canon) })).filter(x => x.g);
  const heads = new Map();
  menus.forEach(n => { const h = headOf(canonOf(n).canon); if (h) (heads.get(h) || heads.set(h, []).get(h)).push(n); });
  return { menus, set, aliasMap, canonMap, riskyMap, grainMenus, heads };
}
function best(name, list) { let b = null, bs = -1; list.forEach(n => { const s = dice(canonOf(name).canon, canonOf(n).canon); if (s > bs) { bs = s; b = n; } }); return b; }

/** 정리한 메뉴 이름 하나 → {tier:'exact'|'similar'|'check'|'new', rule, target, note} */
export function matchMenu(name, cat) {
  const k = stripPrefixes(name, ORIGIN_S, 1).w;
  if (cat.set.has(k)) return { tier: 'exact', rule: 'exact', target: k };
  if (cat.aliasMap.has(k) && cat.set.has(cat.aliasMap.get(k))) return { tier: 'similar', rule: 'alias', target: cat.aliasMap.get(k) };
  const { canon, steps } = canonOf(name);
  if (cat.set.has(canon) && canon !== k) return { tier: 'similar', rule: 'canon:' + steps.join('+'), target: canon };
  if (cat.canonMap.has(canon)) return { tier: 'similar', rule: 'canon:' + (steps.join('+') || '같은꼴'), target: cat.canonMap.get(canon)[0] };
  if (cat.aliasMap.has(canon) && cat.set.has(cat.aliasMap.get(canon))) return { tier: 'similar', rule: 'alias+canon', target: cat.aliasMap.get(canon) };
  // 잡곡밥류
  const g = grainOnly(canon);
  if (g) {
    const cand = cat.grainMenus.filter(x => x.g.some(t => g.includes(t)));
    if (cand.length) return { tier: 'similar', rule: 'grain', target: best(name, cand.map(x => x.n)) };
    if (cat.grainMenus.length) return { tier: 'check', rule: 'grain-other', target: best(name, cat.grainMenus.map(x => x.n)) };
  }
  // 위험한 꾸밈말(야채·모듬 …) 떼면 같음
  const rc = riskyCanon(canon);
  if (cat.riskyMap.has(rc) && rc !== canon) return { tier: 'check', rule: 'risky-mod', target: cat.riskyMap.get(rc)[0] };
  if (cat.riskyMap.has(rc) && rc === canon && !cat.canonMap.has(canon)) return { tier: 'check', rule: 'risky-mod(창고쪽꾸밈)', target: cat.riskyMap.get(rc)[0] };
  // 같은 음식 종류(재료만 다름)
  const h = headOf(canon);
  if (h && cat.heads.has(h)) return { tier: 'check', rule: 'type:' + h, target: best(name, cat.heads.get(h)) };
  // 한쪽이 다른 쪽을 품음: 긴 쪽이 짧은 쪽으로 「끝나거나」, 짧은 쪽으로 시작하고 남는 말이 조리법(무침·볶음…)일 때만
  let bestC = null, bestR = 0;
  cat.menus.forEach(n => {
    const c = canonOf(n).canon, [s, l] = canon.length <= c.length ? [canon, c] : [c, canon];
    if (s.length < 3 || s === l || categoryOf(n) !== categoryOf(name)) return;   // 다른 음식 종류(음료↔과일 등)면 안 묶음
    const ok = l.endsWith(s) || (l.startsWith(s) && COOK_TAIL.includes(l.slice(s.length)));
    if (ok && s.length / l.length >= 0.5 && s.length / l.length > bestR) { bestR = s.length / l.length; bestC = n; }
  });
  if (bestC) return { tier: 'check', rule: 'contain', target: bestC };
  // 글자 쌍 닮음
  let fz = null, fs_ = 0;
  cat.menus.forEach(n => { const s = categoryOf(n) === categoryOf(name) ? dice(canon, canonOf(n).canon) : 0; if (s > fs_) { fs_ = s; fz = n; } });
  if (fz && fs_ >= 0.75) return { tier: 'check', rule: 'fuzzy:' + fs_.toFixed(2), target: fz };
  return { tier: 'new', rule: 'none', target: null };
}

/* ───────── 5. 음식 종류 분류(새로 그릴 것 묶기) ───────── */
export const CATEGORIES = ['국·찌개', '밥', '면', '튀김·전', '구이·고기', '반찬(볶음·조림·무침 등)', '샐러드', '김치·나물', '소스·양념', '후식·과일', '음료·간식', '빵·샌드위치'];
export function categoryOf(name) {
  const w = name, e = s => new RegExp('(' + s + ')$').test(w), has = s => new RegExp(s).test(w);
  if (has('소스|쌈장|드레싱|양념장|양념간장|볶음고추장|양념고추장|^장$|간장$|마요$|케찹|케첩')) return '소스·양념';
  if (has('주스|쥬스|우유|두유|요구르트|요플레|요거트|요거톡|음료|아이스크림|스크림|젤리|케이크|케익|쿠키|쿠$|마카롱|마들렌|푸딩|과자|스낵|팝콘|와플|도넛|츄러스|시리얼|머핀|크래커|식혜|수정과|슬라이스치즈|스틱치즈|치즈볼|호떡|파이$|초콜릿|초콜렛|초코|쵸코|쵸콜|캔디|양갱|약과|떡$|꿀떡|송편|약식|인절미|케익팝|견과|넛츠|스무디|에이드|라떼|러쉬|슈$|슈크림|크로플|타르트|꽈배기|군밤|옥수수|회오리감자|쫀득감자|감말랭이|티$')) return '음료·간식';
  if (e('샐러드|코울슬로|코올슬로|사라다')) return '샐러드';
  if (has('샌드위치|토스트|햄버거|버거|빵|베이글|또띠아|핫도그|피자|바게트|브리또|타코|프레첼|롤$|번$|크루아상|패스츄리|붕어빵|국화빵|찐빵|핫타코')) return '빵·샌드위치';
  if (has('그라탕|그라탱')) return '반찬(볶음·조림·무침 등)';
  if (e('국|탕|찌개|전골|수프|스프|지리|곰탕|개장|해장국|죽|청국장|스튜')) return e('죽') ? '밥' : '국·찌개';
  if (e('밥|덮밥|볶음밥|비빔밥|주먹밥|김밥|초밥|리조또|카레|카레라이스|하이라이스|오므라이스|오무라이스|라이스|도시락')) return '밥';
  if (e('국수|우동|면|짬뽕|스파게티|파스타|라면|냉면|라멘|쫄면|수제비|칼국수|쌀국수|막국수|자장면|짜장면|소바|소면|누들')) return '면';
  if (e('김치|깍두기|겉절이|섞박지|소박이|피클|단무지|장아찌|생채|나물|무말랭이|오이지|동치미|묵은지')) return '김치·나물';
  if (fruitOnly(w)) return '후식·과일';
  if (has('튀김|전$|까스|가스|커틀릿|탕수|강정|너겟|치킨|후라이드|부침|동그랑땡|크로켓|고로케|유린기|가라아게|텐더|완자|전병|부각|멘보샤|멘츠')) return '튀김·전';
  if (has('구이|스테이크|바베큐|바비큐|꼬치|불고기|갈비|주물럭|산적|훈제|숯불|직화|떡갈비|목살|삼겹|돈마호크|수육|보쌈|족발|함박')) return '구이·고기';
  return '반찬(볶음·조림·무침 등)';
}

/* ───────── 6. 입력 읽기 ───────── */
export function loadMenus(file) {   // → [메뉴 원문, …] (날마다 반복 포함)
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  const src = Array.isArray(j) ? { x: j } : (j.menus && !Array.isArray(j.menus) ? j.menus : j);
  const out = [];
  Object.keys(src).forEach(d => { const v = src[d]; if (Array.isArray(v)) v.forEach(m => { if (typeof m === 'string') out.push(m); }); });
  return out;
}

/* ───────── 7. 실행 ───────── */
function main(argv) {
  const opt = { menus: [], index: null, photos: null, md: null, max: 400 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--index') opt.index = argv[++i];
    else if (a === '--photos') opt.photos = argv[++i];
    else if (a === '--md') opt.md = argv[++i];
    else if (a === '--max-lines') opt.max = +argv[++i];
    else if (a === '--menus') { while (argv[i + 1] && !argv[i + 1].startsWith('--')) opt.menus.push(argv[++i]); }
  }
  if (!opt.index || !opt.menus.length) { console.error('사용: --index 목록.json --menus 메뉴.json [더…] [--photos 사진이름.json] [--md 결과.md] [--max-lines 400]'); process.exit(1); }
  const cat = buildCatalog(JSON.parse(fs.readFileSync(opt.index, 'utf8')));
  const photoSet = new Set(opt.photos ? JSON.parse(fs.readFileSync(opt.photos, 'utf8')) : []);
  const freq = new Map(), rawOf = new Map();
  opt.menus.forEach(f => loadMenus(f).forEach(raw => normalizeMenu(raw).forEach(n => { const k = stripPrefixes(n, ORIGIN_S, 1).w; freq.set(k, (freq.get(k) || 0) + 1); (rawOf.get(k) || rawOf.set(k, new Set()).get(k)).add(n); })));
  const rows = [...freq.entries()].map(([name, n]) => ({ name, n, ...matchMenu(name, cat), cat: categoryOf(name), own: photoSet.has(name) || [...rawOf.get(name)].some(x => photoSet.has(x)) }));
  const T = t => rows.filter(r => r.tier === t);
  const sum = l => l.reduce((x, r) => x + r.n, 0);
  const sort = l => l.slice().sort((x, y) => y.n - x.n || (x.name < y.name ? -1 : 1));
  const out = [];
  out.push('# 메뉴 맞추기 결과 (초안 규칙 tools/menu-match-draft.mjs)\n');
  out.push(`- 메뉴 종류 ${rows.length}종(정리한 이름 기준, 한 줄에 「/」「&」로 묶인 것은 따로 셈), 등장 ${sum(rows)}번, 정문 창고 그림 ${cat.menus.length}종`);
  out.push(`- 「배봉 사진 있음」 = --photos 목록(${photoSet.size}종)에 이름이 있는 것. 공용 창고용이 아니므로 정문 그림 여부와 따로 셈\n`);
  out.push('| 구분 | 종류 수 | 등장 횟수 | 배봉 사진 있음 | 배봉 사진 없음 |', '|---|---|---|---|---|');
  const lab = { exact: '① 정문 창고에 이름이 정확히 같음', similar: '② 비슷함(같은 그림 사용, 자동 규칙)', check: '확인 필요(사람이 판단)', new: '③ 새로 그려야 함(확실)' };
  ['exact', 'similar', 'check', 'new'].forEach(t => { const l = T(t); out.push(`| ${lab[t]} | ${l.length} | ${sum(l)} | ${l.filter(r => r.own).length} | ${l.filter(r => !r.own).length} |`); });
  out.push(`| 합계 | ${rows.length} | ${sum(rows)} | ${rows.filter(r => r.own).length} | ${rows.filter(r => !r.own).length} |`);
  const cov = T('exact').length + T('similar').length;
  out.push(`\n- 정문 그림이 이미 있는 것(① + ②): ${cov}종 / 새로 그릴 수는 ${T('new').length}종(확인 필요가 모두 안 맞으면 최대 ${T('new').length + T('check').length}종, 모두 맞으면 ${T('new').length}종)`);
  out.push(`- 배봉 사진이 이미 있는 것: ${rows.filter(r => r.own).length}종 — 그중 정문에 그림 없음(③+확인) ${rows.filter(r => r.own && (r.tier === 'new' || r.tier === 'check')).length}종은 배봉 전용으로만 쓸 수 있음`);
  out.push('\n## ① 정확히 같음 / ② 비슷함 (이름 → 정문 그림)\n');
  sort(T('exact')).forEach(r => out.push(`- ① ${r.name} (${r.n}회)`));
  sort(T('similar')).forEach(r => out.push(`- ② ${r.name} (${r.n}회) → ${r.target} [${r.rule}]`));
  out.push('\n## 확인 필요 (이름 → 후보 그림 [규칙])\n');
  sort(T('check')).forEach(r => out.push(`- ${r.name} (${r.n}회) → ${r.target} [${r.rule}]`));
  out.push('\n## 새로 그려야 할 것 (음식 종류별, 자주 나오는 순)\n');
  out.push('| 음식 종류 | 개수 | 등장 횟수 |', '|---|---|---|');
  CATEGORIES.forEach(c => { const l = T('new').filter(r => r.cat === c); if (l.length) out.push(`| ${c} | ${l.length} | ${sum(l)} |`); });
  out.push('');
  let budget = opt.max, cut = 0;
  CATEGORIES.forEach(c => {
    const list = sort(T('new').filter(r => r.cat === c));
    if (!list.length) return;
    if (budget > 0) { out.push(`### ${c} — ${list.length}개`); budget--; }
    list.forEach(r => { if (budget > 0) { out.push(`- ${r.name} (${r.n}회)${r.own ? ' *배봉사진*' : ''}`); budget--; } else cut++; });
  });
  if (cut) out.push(`\n(줄 수 제한 ${opt.max}줄로 ${cut}개 생략)`);
  out.push('\n## 새로 그릴 것 전체 순위 상위 40 (자주 나오는 순)\n');
  sort(T('new')).slice(0, 40).forEach((r, i) => out.push(`${i + 1}. ${r.name} (${r.n}회, ${r.cat})`));
  const text = out.join('\n') + '\n';
  if (opt.md) fs.writeFileSync(opt.md, text); else process.stdout.write(text);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2));
