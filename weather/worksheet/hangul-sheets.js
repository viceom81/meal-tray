/*
 * hangul-sheets.js — 「글자 짝꿍 학습지 세트」 그리기 (A4 세로·가로, A3, 컬러·흑백, 정이·무니, 정답지·교사용 안내)
 * ------------------------------------------------------------
 *   import { renderSet, SHEETS, LEVELS, TIERS, WORDS } from './hangul-sheets.js';
 *   renderSet(container, { ids, tier, words, orient, size, bw, answer, ansPage, guide, char });
 * 이 파일은 DOM 을 건드리지 않고 HTML 글자만 만들어요(node 시험 가능). 화면·단추는 hangul-sheets.html.
 *
 * 구성
 *   ① 낱말·그림 데이터  ← 활동 팀이 js/hangul-words.js 를 만들면 이 블록(WORDS-BEGIN~END)만 바꾸면 돼요.
 *   ② 자모·틀 규칙      ← FRAME_LAYOUT 은 mockup/hangul-flip-v2.html 의 상수표와 같은 값(시험이 비교해요).
 *   ③ 그리기 조각(틀·카드) → ④ 학습지 7종 → ⑤ 세트·교사용 안내
 */

/*WORDS-BEGIN*/
/* ===== ① 낱말·그림 데이터 (mockup/hangul-flip-v2.html 의 WORDS·PICS 와 같은 것) ===== */
/* 글자 수별 낱말: 단모음·기본 자음·단순 받침만. 1글자(감·곰)는 받침 틀 보기용. */
export const WORDS = { 1: ['감', '곰'], 2: ['아기', '우유', '오이', '나무', '하마'], 3: ['고구마', '오이지', '자전거', '토마토', '아버지', '바나나', '도라지', '자동차'], 4: ['호루라기', '하모니카'], 5: ['아이스크림', '도토리나무'], 6: ['아이스크림콘'] };
/* 수준별 추천 낱말(활동 LV 와 같음 + 받침 보기용 감·곰) */
export const WORD_TIERS = {
  easy: ['아기', '우유', '오이', '나무', '하마'],
  normal: ['아기', '우유', '나무', '고구마', '오이지', '토마토', '바나나', '자전거', '아버지'],
  hard: ['감', '곰', '자동차', '호루라기', '아이스크림', '하모니카', '도토리나무', '아이스크림콘']
};
/* 그림: 120×120 둥근 선 그림 SVG (낱말 이름 = 열쇠) */
const S='stroke="#5B4636" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"';
function sv(l,b){return '<svg viewBox="0 0 120 120" role="img" aria-label="'+l+'">'+b+'</svg>';}
export const PICS={
'아기':sv('아기','<ellipse cx="60" cy="102" rx="27" ry="13" fill="#BFE3F7" '+S+'/><circle cx="32" cy="62" r="7" fill="#FFD9B0" '+S+'/><circle cx="88" cy="62" r="7" fill="#FFD9B0" '+S+'/><circle cx="60" cy="62" r="30" fill="#FFD9B0" '+S+'/><path d="M52 34c2-9 14-9 16 0" fill="none" '+S+'/><circle cx="50" cy="63" r="3.2" fill="#5B4636"/><circle cx="70" cy="63" r="3.2" fill="#5B4636"/><circle cx="43" cy="73" r="5" fill="#FFB3A3"/><circle cx="77" cy="73" r="5" fill="#FFB3A3"/><path d="M54 76q6 6 12 0" fill="none" '+S+'/>'),
'우유':sv('우유','<path d="M38 46L48 26h24l10 20z" fill="#DDF1FC" '+S+'/><rect x="38" y="46" width="44" height="58" rx="6" fill="#fff" '+S+'/><rect x="41" y="62" width="38" height="24" fill="#DDF1FC"/><circle cx="52" cy="73" r="2.8" fill="#5B4636"/><circle cx="68" cy="73" r="2.8" fill="#5B4636"/><path d="M55 79q5 5 10 0" fill="none" '+S+'/><path d="M60 26V14" fill="none" '+S+'/>'),
'오이':sv('오이','<g transform="rotate(-28 60 62)"><rect x="14" y="44" width="92" height="36" rx="18" fill="#5DB35A" '+S+'/><circle cx="38" cy="56" r="2.6" fill="#A9DDA2"/><circle cx="60" cy="68" r="2.6" fill="#A9DDA2"/><circle cx="80" cy="55" r="2.6" fill="#A9DDA2"/><circle cx="94" cy="68" r="2.6" fill="#A9DDA2"/><path d="M106 60q8-2 9-9" fill="none" '+S+'/></g>'),
'나무':sv('나무','<rect x="52" y="70" width="16" height="36" rx="5" fill="#B07A4F" '+S+'/><circle cx="60" cy="42" r="26" fill="#6CC067" '+S+'/><circle cx="36" cy="62" r="20" fill="#6CC067" '+S+'/><circle cx="84" cy="62" r="20" fill="#6CC067" '+S+'/><circle cx="60" cy="42" r="23.5" fill="#6CC067"/><circle cx="36" cy="62" r="17.5" fill="#6CC067"/><circle cx="84" cy="62" r="17.5" fill="#6CC067"/><rect x="40" y="52" width="40" height="22" fill="#6CC067"/><circle cx="52" cy="38" r="4" fill="#F0805F"/><circle cx="72" cy="58" r="4" fill="#F0805F"/><circle cx="38" cy="64" r="4" fill="#F0805F"/>'),
'감':sv('감','<ellipse cx="60" cy="68" rx="36" ry="31" fill="#F7933A" '+S+'/><path d="M60 40L46 50l14-4 14 4zM30 52l16-2-8 10zM90 52l-16-2 8 10z" fill="#5DB35A" '+S+'/><path d="M60 38V24" fill="none" stroke="#7A5A3A" stroke-width="6"/><circle cx="48" cy="70" r="3" fill="#5B4636"/><circle cx="72" cy="70" r="3" fill="#5B4636"/><path d="M54 78q6 5 12 0" fill="none" '+S+'/><circle cx="41" cy="77" r="4.5" fill="#FFB3A3"/><circle cx="79" cy="77" r="4.5" fill="#FFB3A3"/>'),
'곰':sv('곰','<circle cx="33" cy="36" r="13" fill="#C99A6B" '+S+'/><circle cx="87" cy="36" r="13" fill="#C99A6B" '+S+'/><circle cx="33" cy="36" r="6" fill="#F2CDA6"/><circle cx="87" cy="36" r="6" fill="#F2CDA6"/><circle cx="60" cy="66" r="34" fill="#C99A6B" '+S+'/><ellipse cx="60" cy="79" rx="16" ry="12" fill="#F2CDA6" '+S+'/><ellipse cx="60" cy="73" rx="5.5" ry="4" fill="#5B4636"/><circle cx="46" cy="60" r="3.2" fill="#5B4636"/><circle cx="74" cy="60" r="3.2" fill="#5B4636"/><path d="M54 84q6 5 12 0" fill="none" '+S+'/>'),
'맑음':sv('맑음','<g stroke="#E39A00" stroke-width="6" stroke-linecap="round"><path d="M60 8v12M60 100v12M8 60h12M100 60h12M23 23l9 9M88 88l9 9M97 23l-9 9M32 88l-9 9"/></g><circle cx="60" cy="60" r="28" fill="#FFC83D" '+S+'/><circle cx="50" cy="56" r="3.2" fill="#5B4636"/><circle cx="70" cy="56" r="3.2" fill="#5B4636"/><path d="M52 68q8 7 16 0" fill="none" '+S+'/>'),
'비':sv('비','<path d="M34 70a18 18 0 010-36 24 24 0 0146-6 20 20 0 0112 42z" fill="#E4EEF6" '+S+'/><g fill="#4FA8E0" stroke="#21709E" stroke-width="3" stroke-linejoin="round"><path d="M38 82q-6 10 0 14 6-4 0-14z"/><path d="M60 86q-6 10 0 14 6-4 0-14z"/><path d="M82 82q-6 10 0 14 6-4 0-14z"/></g>'),
'바나나':sv('바나나','<path d="M28 30C24 74 54 102 96 92c8-2 10-10 3-12-26 0-44-20-46-50z" fill="#FFD84A" '+S+'/><rect x="26" y="20" width="22" height="14" rx="5" fill="#8A6A3A" '+S+'/>'),
'하마':sv('하마','<circle cx="34" cy="38" r="9" fill="#9FB4D6" '+S+'/><circle cx="86" cy="38" r="9" fill="#9FB4D6" '+S+'/><ellipse cx="60" cy="62" rx="42" ry="34" fill="#9FB4D6" '+S+'/><ellipse cx="60" cy="80" rx="32" ry="20" fill="#C9D8EE" '+S+'/><circle cx="48" cy="78" r="3.6" fill="#5B4636"/><circle cx="72" cy="78" r="3.6" fill="#5B4636"/><circle cx="44" cy="52" r="3.4" fill="#5B4636"/><circle cx="76" cy="52" r="3.4" fill="#5B4636"/><path d="M54 90q6 5 12 0" fill="none" '+S+'/>'),
'고구마':sv('고구마','<g transform="rotate(-22 60 62)"><path d="M12 64C12 44 38 40 62 44c28 4 46 6 44 20-2 14-30 22-56 18C30 78 12 78 12 64z" fill="#B5527A" '+S+'/><path d="M30 56q10-4 20 0M62 54q10-3 20 2M44 70q8 3 18 0" fill="none" stroke="#E8A0BE" stroke-width="3" stroke-linecap="round"/><path d="M106 64q8 0 10 6" fill="none" '+S+'/></g>'),
'오이지':sv('오이지','<rect x="34" y="18" width="52" height="14" rx="6" fill="#B4452A" '+S+'/><path d="M30 38h60v52q0 16-16 16H46q-16 0-16-16z" fill="#E4F2F7" '+S+'/><circle cx="50" cy="60" r="12" fill="#7CC878" '+S+'/><circle cx="50" cy="60" r="5" fill="#C9ECC4"/><circle cx="72" cy="72" r="12" fill="#7CC878" '+S+'/><circle cx="72" cy="72" r="5" fill="#C9ECC4"/><circle cx="52" cy="88" r="9" fill="#7CC878" '+S+'/><circle cx="52" cy="88" r="3.5" fill="#C9ECC4"/>'),
'자전거':sv('자전거','<circle cx="28" cy="82" r="22" fill="#fff" '+S+'/><circle cx="92" cy="82" r="22" fill="#fff" '+S+'/><path d="M28 82L52 50h28L92 82M52 50l14 32H28M80 50l-4-14" fill="none" stroke="#F0805F" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><path d="M44 44h16M70 34h16" fill="none" '+S+'/><circle cx="66" cy="82" r="4" fill="#5B4636"/>'),
'토마토':sv('토마토','<circle cx="60" cy="68" r="38" fill="#EE5B4B" '+S+'/><path d="M60 34L48 42l12-2 12 2zM38 42l14 2-8 8zM82 42l-14 2 8 8z" fill="#5DB35A" '+S+'/><path d="M60 34V22" fill="none" stroke="#7A5A3A" stroke-width="6" stroke-linecap="round"/><path d="M44 66q-2 8 3 14" fill="none" stroke="#FFB0A5" stroke-width="5" stroke-linecap="round"/>'),
'아버지':sv('아버지','<path d="M24 112c0-18 16-26 36-26s36 8 36 26z" fill="#6D8FB8" '+S+'/><path d="M52 88l8 16 8-16z" fill="#fff" '+S+'/><path d="M60 92l-3 10 3 6 3-6z" fill="#F0805F"/><circle cx="60" cy="52" r="28" fill="#FFD9B0" '+S+'/><path d="M32 50c-2-22 14-30 28-30s30 8 28 30c-6-10-16-14-28-14s-22 4-28 14z" fill="#5B4636" '+S+'/><circle cx="50" cy="56" r="3" fill="#5B4636"/><circle cx="70" cy="56" r="3" fill="#5B4636"/><path d="M52 68q8 7 16 0" fill="none" '+S+'/>'),
'도라지':sv('도라지','<path d="M60 70V108" fill="none" stroke="#5DB35A" stroke-width="6" stroke-linecap="round"/><path d="M60 94q22-4 30-18" fill="none" stroke="#5DB35A" stroke-width="5" stroke-linecap="round"/><path d="M60 14l14 20 24 2-16 18 6 24-28-10-28 10 6-24L22 36l24-2z" fill="#9A7BD6" '+S+'/><circle cx="60" cy="52" r="9" fill="#FFE27A" '+S+'/>'),
'호루라기':sv('호루라기','<rect x="12" y="52" width="48" height="24" rx="8" fill="#FFB800" '+S+'/><circle cx="76" cy="68" r="30" fill="#FFD84A" '+S+'/><circle cx="76" cy="68" r="10" fill="#fff" '+S+'/><circle cx="76" cy="26" r="9" fill="none" '+S+'/><path d="M76 35v7" fill="none" '+S+'/><path d="M26 58h20" fill="none" stroke="#8A5A00" stroke-width="3" stroke-linecap="round"/>'),
'하모니카':sv('하모니카','<rect x="10" y="38" width="100" height="46" rx="10" fill="#C9D2DC" '+S+'/><rect x="10" y="38" width="100" height="14" rx="8" fill="#F0805F" '+S+'/><g fill="#fff" stroke="#5B4636" stroke-width="2.6"><rect x="20" y="62" width="10" height="14" rx="3"/><rect x="34" y="62" width="10" height="14" rx="3"/><rect x="48" y="62" width="10" height="14" rx="3"/><rect x="62" y="62" width="10" height="14" rx="3"/><rect x="76" y="62" width="10" height="14" rx="3"/><rect x="90" y="62" width="10" height="14" rx="3"/></g>'),
'아이스크림':sv('아이스크림','<path d="M36 64h48L60 112z" fill="#E9B872" '+S+'/><path d="M46 78l14 18M60 70l8 18M74 78L60 96" fill="none" stroke="#B98A4A" stroke-width="2.4" stroke-linecap="round"/><circle cx="60" cy="52" r="26" fill="#FFC3D5" '+S+'/><circle cx="60" cy="30" r="18" fill="#BFEBD2" '+S+'/><circle cx="60" cy="14" r="6" fill="#EE5B4B" '+S+'/>'),
'도토리나무':sv('도토리나무','<rect x="52" y="70" width="16" height="36" rx="5" fill="#B07A4F" '+S+'/><circle cx="60" cy="42" r="26" fill="#6CC067" '+S+'/><circle cx="36" cy="62" r="20" fill="#6CC067" '+S+'/><circle cx="84" cy="62" r="20" fill="#6CC067" '+S+'/><circle cx="60" cy="42" r="23.5" fill="#6CC067"/><circle cx="36" cy="62" r="17.5" fill="#6CC067"/><circle cx="84" cy="62" r="17.5" fill="#6CC067"/><rect x="40" y="52" width="40" height="22" fill="#6CC067"/><g fill="#B07A4F" stroke="#5B4636" stroke-width="2.4"><ellipse cx="50" cy="40" rx="5.5" ry="7"/><ellipse cx="73" cy="58" rx="5.5" ry="7"/><ellipse cx="36" cy="64" rx="5.5" ry="7"/></g><g fill="#7A5A3A"><rect x="44.5" y="32" width="11" height="5" rx="2.5"/><rect x="67.5" y="50" width="11" height="5" rx="2.5"/><rect x="30.5" y="56" width="11" height="5" rx="2.5"/></g>'),
'자동차':sv('자동차','<path d="M14 80V66q0-8 8-10l14-4 12-16h28l14 16 14 4q8 2 8 10v14z" fill="#4FA8E0" '+S+'/><path d="M46 38h14v14H40zM66 38h8l10 14H66z" fill="#DDF1FC" '+S+'/><circle cx="36" cy="84" r="14" fill="#5B4636" '+S+'/><circle cx="36" cy="84" r="5" fill="#C9D2DC"/><circle cx="86" cy="84" r="14" fill="#5B4636" '+S+'/><circle cx="86" cy="84" r="5" fill="#C9D2DC"/>')
};

PICS['아이스크림콘']=PICS['아이스크림'].replace('aria-label="아이스크림"','aria-label="아이스크림콘"');
/*WORDS-END*/

/* ===== ② 자모·틀 규칙 ===== */
export const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'.split('');
export const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'.split('');
export const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
export const compose = (c, v, f) => String.fromCharCode(0xAC00 + (CHO.indexOf(c) * 21 + JUNG.indexOf(v)) * 28 + (f ? JONG.indexOf(f) : 0));
export const decompose = ch => { const n = ch.charCodeAt(0) - 0xAC00; return { c: CHO[Math.floor(n / 588)], v: JUNG[Math.floor(n % 588 / 28)], f: JONG[n % 28] }; };
export const CONS_OK = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'.split('');
export const VOW_OK = 'ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ'.split('');
export const FIN_OK = 'ㄱㄴㄹㅁㅂㅇ'.split('');
/* 글자 틀 배치표 — 틀 전체 100×100, 칸 = [x, y, 폭, 높이] (docs/hangul-flip-design.md 「글자 틀 배치표」 = FRAME_LAYOUT) */
export const FRAME_LAYOUT = {
  v: { nof: { c: [0, 0, 50, 100], v: [50, 0, 50, 100] }, f: { c: [0, 0, 50, 60], v: [50, 0, 50, 60], f: [0, 60, 100, 40] } },
  h: { nof: { c: [0, 0, 100, 55], v: [0, 55, 100, 45] }, f: { c: [0, 0, 100, 38], v: [0, 38, 100, 28], f: [0, 66, 100, 34] } }
};
const HVOW = 'ㅗㅛㅜㅠㅡ';
export const orientOf = v => (HVOW.indexOf(v) >= 0 ? 'h' : 'v');
/* 소리값(소리 중심) · 받침 소리 */
export const SND = { 'ㅇ': '', 'ㄱ': '그', 'ㄴ': '느', 'ㄷ': '드', 'ㄹ': '르', 'ㅁ': '므', 'ㅂ': '브', 'ㅅ': '스', 'ㅈ': '즈', 'ㅊ': '츠', 'ㅋ': '크', 'ㅌ': '트', 'ㅍ': '프', 'ㅎ': '흐', 'ㅏ': '아', 'ㅑ': '야', 'ㅓ': '어', 'ㅕ': '여', 'ㅗ': '오', 'ㅛ': '요', 'ㅜ': '우', 'ㅠ': '유', 'ㅡ': '으', 'ㅣ': '이' };
export const SND_F = { 'ㅁ': '음', 'ㄴ': '은', 'ㅇ': '응', 'ㄱ': '윽', 'ㄹ': '을', 'ㅂ': '읍' };
/* 틀리기 쉬운 짝(보기·방해 조각) */
export const DIS = { 'ㄱ': ['ㅋ', 'ㄴ', 'ㅇ'], 'ㄴ': ['ㄷ', 'ㅁ', 'ㅇ'], 'ㄷ': ['ㅌ', 'ㄴ', 'ㄹ'], 'ㄹ': ['ㄷ', 'ㄴ', 'ㅇ'], 'ㅁ': ['ㄴ', 'ㅇ', 'ㅂ'], 'ㅂ': ['ㅁ', 'ㅍ', 'ㅅ'], 'ㅅ': ['ㅈ', 'ㅊ', 'ㅇ'],
  'ㅇ': ['ㄱ', 'ㅁ', 'ㄴ'], 'ㅈ': ['ㅊ', 'ㅅ', 'ㅇ'], 'ㅊ': ['ㅈ', 'ㅋ', 'ㅅ'], 'ㅋ': ['ㄱ', 'ㅌ', 'ㅍ'], 'ㅌ': ['ㄷ', 'ㅋ', 'ㅍ'], 'ㅍ': ['ㅂ', 'ㅌ', 'ㅋ'], 'ㅎ': ['ㅇ', 'ㅅ', 'ㅈ'],
  'ㅏ': ['ㅑ', 'ㅓ', 'ㅗ'], 'ㅑ': ['ㅏ', 'ㅕ', 'ㅛ'], 'ㅓ': ['ㅕ', 'ㅏ', 'ㅗ'], 'ㅕ': ['ㅓ', 'ㅑ', 'ㅠ'], 'ㅗ': ['ㅜ', 'ㅡ', 'ㅏ'], 'ㅛ': ['ㅠ', 'ㅗ', 'ㅑ'], 'ㅜ': ['ㅗ', 'ㅡ', 'ㅣ'], 'ㅠ': ['ㅜ', 'ㅛ', 'ㅕ'], 'ㅡ': ['ㅜ', 'ㅣ', 'ㅗ'], 'ㅣ': ['ㅡ', 'ㅏ', 'ㅜ'] };

export function wordOk(w) {
  if (!w || !/^[가-힣]{1,6}$/.test(w)) return false;
  return w.split('').every(ch => { const d = decompose(ch); return CONS_OK.includes(d.c) && VOW_OK.includes(d.v) && (!d.f || FIN_OK.includes(d.f)); });
}
/** 낱말 하나의 글자·자모 정보. pieces = 조각 목록(글자 순서, 초성→중성→받침) */
export function wordInfo(word) {
  const syl = [...word].map(ch => {
    const d = decompose(ch), hasF = !!d.f, ori = orientOf(d.v);
    const cells = [{ r: 'c', j: d.c }, { r: 'v', j: d.v }]; if (hasF) cells.push({ r: 'f', j: d.f });
    return { ch, c: d.c, v: d.v, f: d.f, hasF, ori, lay: FRAME_LAYOUT[ori][hasF ? 'f' : 'nof'], cells };
  });
  return { word, n: syl.length, syl, hasF: syl.some(s => s.hasF), pieces: syl.flatMap((s, i) => s.cells.map(c => ({ ...c, si: i }))) };
}
/** 낱말 목록: 활동 팀의 JMHangulWords(나중에 생기면)가 있으면 그것을, 없으면 위 WORDS 를 써요. */
export function allWords() {
  let list = [];
  try { const E = globalThis.JMHangulWords; if (E && typeof E.list === 'function') list = E.list().map(x => (typeof x === 'string' ? x : x && x.word)).filter(Boolean); } catch (e) { list = []; }
  if (!list.length) list = Object.keys(WORDS).sort((a, b) => a - b).flatMap(k => WORDS[k]);
  return [...new Set(list)].filter(wordOk);
}
export function picOf(word) {
  try { const E = globalThis.JMHangulWords; if (E && typeof E.pic === 'function') { const h = E.pic(word); if (typeof h === 'string' && h.includes('<')) return h; } } catch (e) { /* 아래 기본 그림 */ }
  return PICS[word] || `<svg viewBox="0 0 120 120" role="img" aria-label="${esc(word)}"><circle cx="60" cy="60" r="44" fill="#FFE9B8" stroke="#5B4636" stroke-width="3.5"/><text x="60" y="76" font-size="46" text-anchor="middle" fill="#5B4636">${esc(word.charAt(0))}</text></svg>`;
}

/* ===== 공통 도우미 ===== */
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n2 = x => +(+x).toFixed(2);
const mmv = x => n2(x) + 'mm';
const hash = s => [...String(s)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export function shuffle(arr, seed, keepDifferent = true) {
  const a = arr.slice(), r = rng(seed);
  for (let t = 0; t < 4; t++) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } if (!keepDifferent || a.length < 2 || a.some((x, i) => x !== arr[i])) break; }
  return a;
}
export const LEVELS = [{ n: 0, name: '보기·오리기' }, { n: 1, name: '틀에 붙이기' }, { n: 2, name: '쪼개고 붙이기' }, { n: 3, name: '소리 세기' }, { n: 4, name: '만들기·짝 찾기' }, { n: 5, name: '평가' }];
export const TIERS = [{ k: 'easy', n: 1, name: '쉬움' }, { k: 'normal', n: 2, name: '보통' }, { k: 'hard', n: 3, name: '어려움' }];
const LV_COLOR = [['#F2B93B', '#FFF6DC', '#E8CF8A'], ['#4FA6DE', '#E8F4FC', '#9CCBEA'], ['#48AF95', '#E3F6EF', '#8FD1C0'],
  ['#EB8C4E', '#FFEFE0', '#F0BE98'], ['#9B7BD3', '#F0EAFB', '#C9B6E4'], ['#E87474', '#FDECEC', '#F0B4B4']];
/* 색 코드: 자음 하늘 ■ · 모음 분홍 ● · 받침 연두 ▲ (인쇄가 흑백이어도 모양·라벨로 구분) */
export const ROLE = {
  c: { name: '자음', mark: '■', fill: '#CDEBFB', ink: '#2F86C4' },
  v: { name: '모음', mark: '●', fill: '#FBD9E8', ink: '#D4538C' },
  f: { name: '받침', mark: '▲', fill: '#DCF0BA', ink: '#5E9A24' }
};
const INK = '#2B2B2B', TRACE = '#C2C2C2', ANS = '#E5484D';
const FONT = "font-family=\"'Jua','Noto Sans KR',sans-serif\"";

const HOW = {
  cut: ['<circle cx="6" cy="6" r="3" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="6" cy="18" r="3" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8.5 7.5L21 18M8.5 16.5L21 6" stroke="currentColor" stroke-width="2.2" fill="none"/>', '오려요'],
  paste: ['<rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-dasharray="3 2.5"/>', '붙여요'],
  circle: ['<ellipse cx="12" cy="12" rx="9.5" ry="8" fill="none" stroke="currentColor" stroke-width="2.6"/>', '동그라미'],
  line: ['<path d="M3 18C9 6 15 20 21 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>', '선으로 이어요'],
  write: ['<path d="M4 20l2-6 10-10 4 4-10 10z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>', '써요'],
  say: ['<path d="M4 5h16v11H11l-5 4v-4H4z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>', '말해요'],
  chip: ['<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.6"/><circle cx="12" cy="12" r="3.4" fill="currentColor"/>', '칩을 놓아요']
};
const how = (...ks) => ks.map(k => `<span class="how"><svg class="hi" viewBox="0 0 24 24">${HOW[k][0]}</svg>${HOW[k][1]}</span>`).join('');
const dots3 = n => `<svg class="td" viewBox="0 0 36 10" aria-hidden="true">${[0, 1, 2].map(i => `<circle cx="${5 + i * 13}" cy="5" r="4" fill="${i < n ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.4"/>`).join('')}</svg>`;

/* ===== ③ 그리기 조각 : 모양 마크 · 글자 틀(SVG) · 오려 붙이는 카드(SVG) ===== */
function markShape(r, x, y, s, color) {
  if (r === 'c') return `<rect class="mk" x="${n2(x)}" y="${n2(y)}" width="${n2(s)}" height="${n2(s)}" fill="${color}"/>`;
  if (r === 'v') return `<circle class="mk" cx="${n2(x + s / 2)}" cy="${n2(y + s / 2)}" r="${n2(s / 2)}" fill="${color}"/>`;
  return `<polygon class="mk" points="${n2(x + s / 2)},${n2(y)} ${n2(x + s)},${n2(y + s)} ${n2(x)},${n2(y + s)}" fill="${color}"/>`;
}
const TXT = (x, y, fs, fill, t, extra = '') => `<text x="${n2(x)}" y="${n2(y)}" font-size="${n2(fs)}" fill="${fill}" text-anchor="middle" dominant-baseline="central" ${FONT} ${extra}>${esc(t)}</text>`;
let FID = 0;
/**
 * 글자 틀(정사각형 1:1) — S(mm) 한 변. 칸 위치는 FRAME_LAYOUT %.
 * o.cells = { c|v|f : 'ink'(검정 글자) | 'ans'(빨강 정답) | 'trace'(연한 글자) | 'blank'(비움) | 'q'(문제 빈칸, 굵은 테두리) }
 * o.marks: 칸 모서리에 ■●▲ · o.labels: 「자음」 글씨 · o.tint: 칸 색(기본 켬) · o.cut: 틀 전체가 오리는 것이면 굵은 점선
 */
export function frameSvg(o) {
  const d = decompose(o.ch), hasF = !!d.f, ori = orientOf(d.v), lay = FRAME_LAYOUT[ori][hasF ? 'f' : 'nof'];
  const S = o.S, u = S / 100, U = x => x / u, id = 'hsf' + (++FID);
  const sw = U(o.cut ? .8 : .6);
  let g = '', t = '';
  for (const r of ['c', 'v', 'f']) {
    const a = lay[r]; if (!a) continue;
    const [x, y, w, h] = a, R = ROLE[r], st = (o.cells && o.cells[r]) || 'blank', q = st === 'q';
    g += `<rect class="cell" data-r="${r}" data-box="${x},${y},${w},${h}" x="${x}" y="${y}" width="${w}" height="${h}" fill="${q ? '#fff' : (o.tint === false ? '#fff' : R.fill)}" stroke="${q ? INK : '#5A5A5A'}" stroke-width="${q ? U(1.3) : sw}" ${q ? '' : `stroke-dasharray="${n2(U(2.4))} ${n2(U(1.5))}"`}/>`;
    const j = r === 'c' ? d.c : r === 'v' ? d.v : d.f;
    const fs = Math.min(w * .92, h * .9) * (o.big || 1);
    if (st === 'ink' || st === 'ans' || st === 'trace') t += TXT(x + w / 2, y + h / 2 + fs * .03, fs, st === 'ink' ? INK : st === 'ans' ? ANS : TRACE, j, `data-j="${j}"`);
    if (o.marks !== false) {
      const ms = Math.min(U(o.S >= 40 ? 3.6 : 3), Math.min(w, h) * .3), mx = x + U(1.5), my = y + U(1.5);
      t += markShape(r, mx, my, ms, R.ink);
      if (o.labels && w >= U(15) && h >= U(10)) t += `<text x="${n2(mx + ms + U(1))}" y="${n2(my + ms / 2)}" font-size="${n2(U(3.4))}" fill="#555" dominant-baseline="central" ${FONT}>${R.name}</text>`;
    }
  }
  return `<svg class="hs-fr" data-o="${ori}" data-hf="${hasF ? 1 : 0}" width="${mmv(S)}" height="${mmv(S)}" viewBox="0 0 100 100" role="img" aria-label="${esc(d.c + d.v + d.f)} 글자 틀">
<defs><clipPath id="${id}"><rect width="100" height="100" rx="${n2(U(2.6))}"/></clipPath></defs><g clip-path="url(#${id})">${g}</g>${t}
<rect class="outer" x="${n2(U(.55))}" y="${n2(U(.55))}" width="${n2(100 - U(1.1))}" height="${n2(100 - U(1.1))}" rx="${n2(U(2.4))}" fill="none" stroke="${INK}" stroke-width="${n2(U(1.1))}"/></svg>`;
}
/** 완성 글자(나누지 않은 흰 정사각 칸) */
export function glyphSvg(ch, S, o = {}) {
  const u = S / 100, U = x => x / u;
  return `<svg class="hs-gl" width="${mmv(S)}" height="${mmv(S)}" viewBox="0 0 100 100" role="img" aria-label="${esc(ch)}"><rect x="${n2(U(.5))}" y="${n2(U(.5))}" width="${n2(100 - U(1))}" height="${n2(100 - U(1))}" rx="${n2(U(3))}" fill="#fff" stroke="${INK}" stroke-width="${n2(U(1))}"/>${o.blank ? '' : TXT(50, 52, 78, o.fill || INK, ch)}</svg>`;
}
/**
 * 조각 카드(자모 하나). cut=true 면 굵은 점선 오리기선. w×h mm.
 * o.snd = 소리값 글씨, o.label = 「자음」 글씨, o.state = ink|ans|trace|blank, o.ring = 정답 동그라미
 */
export function pieceSvg(o) {
  const W = o.w, H = o.h == null ? o.w : o.h, u = W / 100, U = x => x / u, VH = H / u, R = ROLE[o.r];
  const sw = U(o.cut === false ? .5 : .85), pad = sw / 2;
  const ms = U(Math.min(3.4, W * .15)), top = U(1.5) + ms + U(.8);
  const st = o.state || 'ink';
  const area = VH - top - (o.snd ? U(4.6) : U(1));
  const fs = Math.max(8, Math.min(100 * .74, area * 1.02));
  let s = `<rect class="pc" x="${n2(pad)}" y="${n2(pad)}" width="${n2(100 - sw)}" height="${n2(VH - sw)}" rx="${n2(U(2.2))}" fill="${o.tint === false ? '#fff' : R.fill}" stroke="#444" stroke-width="${n2(sw)}" ${o.cut === false ? '' : `stroke-dasharray="${n2(U(2.6))} ${n2(U(1.6))}"`}/>`;
  s += markShape(o.r, U(1.8), U(1.6), ms, R.ink);
  if (o.label && W >= 22) s += `<text x="${n2(U(1.8) + ms + U(1))}" y="${n2(U(1.6) + ms / 2)}" font-size="${n2(U(3.4))}" fill="#555" dominant-baseline="central" ${FONT}>${R.name}</text>`;
  if (st !== 'blank') s += TXT(50, top + area / 2 + fs * .03, fs, st === 'ink' ? INK : st === 'ans' ? ANS : TRACE, o.j, `data-j="${o.j}"`);
  if (o.snd) s += `<text x="50" y="${n2(VH - U(3))}" font-size="${n2(U(3.8))}" fill="#666" text-anchor="middle" dominant-baseline="central" ${FONT}>${esc(o.snd)}</text>`;
  if (o.ring) s += `<ellipse cx="50" cy="${n2(VH / 2)}" rx="${n2(50 - U(.2))}" ry="${n2(VH / 2 - U(.2))}" fill="none" stroke="${ANS}" stroke-width="${n2(U(1.3))}"/>`;
  return `<svg class="hs-pc" data-r="${o.r}" data-j="${esc(o.j || '')}" width="${mmv(W)}" height="${mmv(H)}" viewBox="0 0 100 ${n2(VH)}" role="img" aria-label="${R.name} ${esc(o.j || '')}">${s}</svg>`;
}
/** 동그라미 칩(오려 쓰는 것) */
function chipSvg(d, cut = true) {
  const u = d / 100;
  return `<svg class="hs-chip" width="${mmv(d)}" height="${mmv(d)}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${n2(50 - .55 / u)}" fill="#FFF3C4" stroke="#444" stroke-width="${n2(.85 / u)}" ${cut ? `stroke-dasharray="${n2(2.4 / u)} ${n2(1.5 / u)}"` : ''}/></svg>`;
}
const SCISSORS = '<svg class="sc" viewBox="0 0 24 24" aria-hidden="true">' + HOW.cut[0] + '</svg>';
const picBox = (word, S, cls = '') => `<span class="hs-pic ${cls}" style="width:${mmv(S)};height:${mmv(S)}">${picOf(word)}</span>`;
const fitFont = (word, wMm, hMm) => Math.min(hMm * .8, wMm / (word.length * 1.04));

/* ===== 배치 도우미 (모든 크기는 mm, A4 안쪽 186×273 기준 — A3 는 쪽 전체를 배율로 키워요) ===== */
export const PAGE_MM = { port: { w: 186, h: 273 }, land: { w: 273, h: 186 } };
/* 머리(17)+단계 줄(8)+발(5)+사이(6) = 36mm 를 뺀 몸통 */
const body = ctx => { const p = ctx.orient === 'land' ? PAGE_MM.land : PAGE_MM.port; return { w: p.w, h: p.h - .6 - 36 }; };
const isLand = ctx => ctx.orient === 'land';
const ans = ctx => !!ctx.answer;
/** n 개 틀을 rows(1~3)줄로 놓을 때 가장 큰 한 변 */
export function fitFrames(n, Wm, Hm, cap, gap = 0) {
  let best = null;
  for (let rows = 1; rows <= 3 && rows <= n; rows++) {
    const per = Math.ceil(n / rows);
    const side = Math.min(cap, (Wm - (per - 1) * gap) / per, (Hm - (rows - 1) * gap) / rows);
    if (!best || side > best.side + 1e-6) best = { rows, per, side };
  }
  best.side = Math.floor(best.side * 10) / 10;
  return best;
}
/** 조각 N 개를 W×H 안에 넣을 수 있는 가장 큰 카드 한 변 */
export function packPieces(N, W, H, gap = 2, pMax = 30, pMin = 11) {
  for (let p = pMax; p >= pMin; p -= .5) {
    const cols = Math.max(1, Math.floor((W - .8 + gap) / (p + gap))), rows = Math.ceil(N / cols);
    if (rows * (p + gap) - gap <= H) return { p, cols, rows };
  }
  return null;
}
const rowsOf = (list, per) => { const r = []; for (let i = 0; i < list.length; i += per) r.push(list.slice(i, i + per)); return r; };

/* 틀 칸 상태: 수준·정답에 따라 */
function cellStates(info, si, ctx, kind = 'paste') {
  const cs = {}, s = info.syl[si];
  for (const c of s.cells) cs[c.r] = ans(ctx) ? 'ans' : (kind === 'trace' ? 'trace' : 'blank');
  return cs;
}
const tierShow = ctx => ({ labels: ctx.tier !== 'hard', trace: ctx.tier === 'easy' });

function strip(frames, F, o = {}) {
  const rows = rowsOf(frames, F.per);
  return `<div class="hs-frows">${rows.map(r => `<div class="hs-frow">${r.join('')}</div>`).join('')}</div>`;
}

/* 낱말 꼬리표(그림 옆 낱말 글자): 쉬움·보통은 보여 주고, 어려움은 쓰는 칸 */
function wordLabel(info, ctx, w, h) {
  const fs = fitFont(info.word, w, h * .74);
  const tag = `<span class="hs-wtag">${info.n}글자${info.hasF ? ' · 받침 있어요' : ''}</span>`;
  if (ctx.tier === 'hard' && !ans(ctx)) return `<div class="hs-wl" style="width:${mmv(w)};height:${mmv(h)}"><span class="hs-wbox" style="height:${mmv(h * .74)}"></span>${tag}</div>`;
  return `<div class="hs-wl" style="width:${mmv(w)};height:${mmv(h)}"><span class="hs-wtxt${ans(ctx) && ctx.tier === 'hard' ? ' ans' : ''}" style="font-size:${mmv(fs)};height:${mmv(h * .74)}">${esc(info.word)}</span>${tag}</div>`;
}
/** 그림 + 낱말을 한 쪽 가장자리(세로=위 띠, 가로=왼쪽 칸)에 두고 나머지를 main 으로 */
function withPic(ctx, info, mainFn, ps) {
  const B = body(ctx), land = isLand(ctx), psz = ps || (land ? 44 : 30);
  if (land) {
    const m = { w: B.w - psz - 5, h: B.h };
    return `<div class="hs-split land"><div class="hs-side" style="width:${mmv(psz)}">${picBox(info.word, psz)}${wordLabel(info, ctx, psz, 26)}</div><div class="hs-main" style="width:${mmv(m.w)};height:${mmv(m.h)}">${mainFn(m)}</div></div>`;
  }
  const m = { w: B.w, h: B.h - psz - 3 };
  return `<div class="hs-split"><div class="hs-strip" style="height:${mmv(psz)}">${picBox(info.word, psz)}${wordLabel(info, ctx, B.w - psz - 4, psz)}</div><div class="hs-main" style="width:${mmv(m.w)};height:${mmv(m.h)}">${mainFn(m)}</div></div>`;
}
const cutHead = (txt = '선을 따라 오려서 붙여요') => `<div class="hs-cuth">${SCISSORS}<span>${txt}</span></div>`;
const roleHead = (r, n, extra = '') => { const R = ROLE[r]; return `<div class="hs-sh r-${r}"><svg viewBox="0 0 10 10" width="5.5mm" height="5.5mm" aria-hidden="true">${markShape(r, .5, .5, 9, R.ink)}</svg><b>${R.name}</b><span>${n}개 · ${r === 'c' ? '하늘색 ■' : r === 'v' ? '분홍 ●' : '연두 ▲'}${extra}</span></div>`; };

/* distractors */
function distract(info, r, k, seed, avoid = []) {
  const pool = r === 'c' ? CONS_OK : r === 'v' ? VOW_OK : FIN_OK;
  const have = new Set(info.pieces.filter(p => p.r === r).map(p => p.j));
  const base = info.pieces.filter(p => p.r === r).map(p => p.j);
  let cand = [];
  for (const j of base) for (const d of (DIS[j] || [])) if (pool.includes(d) && !have.has(d) && !avoid.includes(d) && !cand.includes(d)) cand.push(d);
  if (r === 'f' && !base.length) cand = FIN_OK.slice();
  for (const d of pool) if (!have.has(d) && !cand.includes(d)) cand.push(d);
  return shuffle(cand, seed, false).slice(0, k);
}

/* ====================================================================
 * ① 자모 카드 오려 쓰기
 * ==================================================================== */
function sCards(ctx) {
  const land = isLand(ctx), B = body(ctx), easy = ctx.tier === 'easy', hard = ctx.tier === 'hard';
  const cols = easy ? (land ? 6 : 4) : (land ? 8 : 5), gap = 2, hd = 7;
  const cw = (B.w - (cols - 1) * gap) / cols;
  let secs;
  if (easy) {
    const need = { c: [], v: [], f: [] };
    for (const w of ctx.words) for (const p of wordInfo(w).pieces) if (!need[p.r].includes(p.j)) need[p.r].push(p.j);
    const ord = { c: CONS_OK, v: VOW_OK, f: FIN_OK };
    secs = ['c', 'v', 'f'].map(r => ({ r, items: ord[r].filter(j => need[r].includes(j)) })).filter(s => s.items.length);
    if (!secs.length) secs = [{ r: 'c', items: ['ㅇ', 'ㄱ'] }, { r: 'v', items: ['ㅏ', 'ㅣ'] }];
  } else {
    secs = [{ r: 'c', items: CONS_OK.slice() }, { r: 'v', items: VOW_OK.slice() }, { r: 'f', items: FIN_OK.slice() }];
    if (hard) secs.forEach(s => { while (s.items.length % cols) s.items.push(null); });
  }
  const rowsBy = secs.map(s => ({ ...s, rows: rowsOf(s.items, cols) }));
  let ch;
  if (easy) ch = Math.min(cw * .95, land ? 31 : 40);
  else { const tr = rowsBy.reduce((a, s) => a + s.rows.length, 0), avail = B.h - rowsBy.length * (hd + 1.5); ch = Math.min(cw * .95, avail / tr - gap); }
  const rowH = ch + gap;
  const pages = []; let cur = '', used = 0;
  const flush = () => { if (cur) pages.push(`<div class="hs-cards">${cur}</div>`); cur = ''; used = 0; };
  for (const s of rowsBy) {
    let first = true;
    for (const row of s.rows) {
      const need = rowH + (first ? hd + 1.5 : 0);
      if (used + need > B.h + .01) { flush(); first = true; }
      if (first) { cur += roleHead(s.r, s.items.filter(Boolean).length, hard ? ' · 빈 카드는 직접 써요' : ''); used += hd + 1.5; first = false; }
      cur += `<div class="hs-crow" style="gap:${mmv(gap)}">${row.map(j => j === null
        ? pieceSvg({ r: s.r, j: '', w: cw, h: ch, state: 'blank', label: true })
        : pieceSvg({ r: s.r, j, w: cw, h: ch, state: 'ink', label: true, snd: easy ? (s.r === 'c' && j === 'ㅇ' ? '소리 없음' : '소리 ' + (s.r === 'f' ? SND_F[j] : SND[j])) : null })).join('')}</div>`;
      used += rowH;
    }
  }
  flush();
  return pages.map(b => ({ body: b }));
}

/* ====================================================================
 * ② 글자 틀 판  (낱말 하나 = 한 쪽: 틀 n 개를 이어 붙인 줄)
 * ==================================================================== */
function legendFrames(ctx, S) {
  const items = [['아', '세로 모음', '받침 없음'], ['우', '가로 모음', '받침 없음'], ['감', '세로 모음', '받침 있음'], ['곰', '가로 모음', '받침 있음']];
  return `<div class="hs-legend"><b>글자 틀 4가지</b>${items.map(([ch, a, b]) => `<figure>${frameSvg({ ch, S, cells: { c: 'blank', v: 'blank', f: 'blank' }, marks: true, labels: false })}<figcaption>${a}<br>${b}</figcaption></figure>`).join('')}</div>`;
}
function sFrames(ctx) {
  return ctx.words.map(w => {
    const info = wordInfo(w), land = isLand(ctx), sh = tierShow(ctx);
    return {
      word: w, body: withPic(ctx, info, m => {
        const legS = land ? 22 : 24, legH = legS + 12;
        const F = fitFrames(info.n, m.w, m.h - legH - 14, land ? 56 : 80);
        const frames = info.syl.map((s, i) => frameSvg({ ch: s.ch, S: F.side, cells: cellStates(info, i, ctx, sh.trace ? 'trace' : 'paste'), marks: true, labels: sh.labels }));
        return `<div class="hs-hint">${how('paste', 'say')}<span class="arrow">→ 이쪽으로 읽어요</span></div>${strip(frames, F)}${legendFrames(ctx, legS)}`;
      })
    };
  });
}

/* ====================================================================
 * ③ 그림 낱말 따라 만들기  (그림 + 빈 틀 줄 + 오려 붙일 조각 줄)
 * ==================================================================== */
function pieceList(info, ctx) {
  const seed = hash(info.word + ctx.tier + 'p');
  let list = info.pieces.map(p => ({ ...p, ok: true }));
  const add = (r, k) => distract(info, r, k, seed + r.charCodeAt(0)).forEach(j => list.push({ r, j, ok: false }));
  if (ctx.tier === 'normal') { add('c', 1); add('v', 1); }
  if (ctx.tier === 'hard') { add('c', 2); add('v', 2); add('f', 1); }
  return shuffle(list, seed);
}
function sMake(ctx) {
  return ctx.words.map(w => {
    const info = wordInfo(w), land = isLand(ctx), sh = tierShow(ctx), list = pieceList(info, ctx);
    return {
      word: w, body: withPic(ctx, info, m => {
        const pmin = list.length > 14 ? 13 : ctx.tier === 'easy' ? 22 : 19;
        let best = null;
        for (let hf = m.h - 20; hf >= 30 && !best; hf -= 2) {
          const F = fitFrames(info.n, m.w, hf, land ? 58 : 62), used = F.rows * F.side, hp = m.h - used - 8 - 8;
          const P = packPieces(list.length, m.w, hp, 2, 30, 10);
          if (P && P.p >= pmin) best = { F, P };
        }
        if (!best) { const F = fitFrames(info.n, m.w, 34, 62); best = { F, P: packPieces(list.length, m.w, m.h - F.rows * F.side - 14, 2, 30, 8) }; }
        const { F, P } = best;
        const frames = info.syl.map((s, i) => frameSvg({ ch: s.ch, S: F.side, cells: cellStates(info, i, ctx), marks: true, labels: sh.labels }));
        const pcs = list.map(p => pieceSvg({ r: p.r, j: p.j, w: P.p, h: P.p, label: P.p >= 22 && sh.labels, ring: ans(ctx) && p.ok }));
        return `${strip(frames, F)}${cutHead()}<div class="hs-pieces" style="gap:2mm">${pcs.join('')}</div>`;
      })
    };
  });
}

/* ====================================================================
 * ④ 소리 상자  (칸 하나 = 소리 하나)
 * ==================================================================== */
const soundOf = (s, r) => (r === 'c' ? (s.c === 'ㅇ' ? '' : SND[s.c]) : r === 'v' ? SND[s.v] : SND_F[s.f]);
function sSound(ctx) {
  return ctx.words.map(w => {
    const info = wordInfo(w), land = isLand(ctx), tier = ctx.tier;
    return {
      word: w, body: withPic(ctx, info, m => {
        const sounded = info.syl.reduce((a, s) => a + s.cells.filter(c => !(c.r === 'c' && c.j === 'ㅇ')).length, 0);
        const nChip = Math.min(14, sounded + 2), cd = land ? 10 : 12;
        const chipH = 6 + Math.ceil(nChip / Math.max(1, Math.floor((m.w + 2) / (cd + 2)))) * (cd + 2) + 2;
        const rowsH = m.h - chipH - 4 - 6.5 - 6, gap = 2.2, rowH = Math.min(31, (rowsH - (info.n - 1) * gap) / info.n);
        const left = tier === 'hard' ? 10 : rowH + 12, right = tier === 'hard' ? rowH + 4 : 0;
        const nb = 3, bw = Math.min(rowH * 1.18, (m.w - left - right - 4 - (nb - 1) * 3) / nb), bh = rowH - 1;
        const rowsHtml = info.syl.map((s, i) => {
          const roles = tier === 'hard' ? ['c', 'v', 'f'] : s.cells.map(c => c.r);
          const boxes = roles.map(r => {
            const has = s.cells.find(c => c.r === r), j = has ? has.j : '', silent = r === 'c' && j === 'ㅇ';
            const st = tier === 'easy' && has ? 'trace' : 'blank';
            const svg = pieceSvg({ r, j, w: bw, h: bh, cut: false, state: st, label: true, snd: tier === 'easy' && has ? (silent ? '소리 없음' : '소리 ' + soundOf(s, r)) : null });
            const chip = ans(ctx) && has && !silent ? `<i class="hs-chipans" style="width:${mmv(bh * .46)};height:${mmv(bh * .46)}"></i>` : '';
            const nil = ans(ctx) && (!has || silent) ? `<i class="hs-none">${has ? 'ㅇ은 소리가 없어요' : '받침 없어요'}</i>` : '';
            return `<span class="hs-sb" style="width:${mmv(bw)};height:${mmv(bh)}">${svg}${chip}${nil}</span>`;
          }).join('');
          const gl = tier === 'hard' ? '' : glyphSvg(s.ch, Math.min(rowH - 1, 28));
          const wr = tier === 'hard' ? `<span class="hs-wrt">${glyphSvg(s.ch, Math.min(rowH - 1, 26), { blank: !ans(ctx), fill: ANS })}</span>` : '';
          return `<div class="hs-sbrow" style="height:${mmv(rowH)}"><span class="hs-no">${i + 1}</span>${gl}${tier === 'hard' ? '' : '<span class="hs-eq">→</span>'}<span class="hs-sbs">${boxes}</span>${tier === 'hard' ? '<span class="hs-eq">→</span>' + wr : ''}</div>`;
        }).join('');
        const chips = Array.from({ length: nChip }, () => chipSvg(cd)).join('');
        return `<div class="hs-hint">${how('chip', 'say')}<span class="arrow">소리가 나는 칸에만 칩을 놓아요</span></div><div class="hs-sbrows" style="gap:${mmv(gap)}">${rowsHtml}</div>${cutHead('동그라미 칩을 오려요')}<div class="hs-pieces" style="gap:2mm">${chips}</div>`;
      }, land ? 42 : 28)
    };
  });
}

/* ====================================================================
 * ⑤ 글자 쪼개고 붙이기  (완성 글자 → 쪼개진 조각 → 다시 붙이기 칸)
 * ==================================================================== */
function sSplit(ctx) {
  return ctx.words.map(w => {
    const info = wordInfo(w), land = isLand(ctx), tier = ctx.tier, sh = tierShow(ctx);
    const piecesOf = (s, si) => {
      let l = s.cells.map(c => ({ ...c, ok: true }));
      if (tier === 'hard') { const r = ['c', 'v'][hash(info.word + si) % 2]; distract({ pieces: s.cells }, r, 1, hash(info.word + 'x' + si)).forEach(j => l.push({ r, j, ok: false })); }
      return tier === 'easy' ? l : shuffle(l, hash(info.word + si + tier));
    };
    const lists = info.syl.map(piecesOf), kmax = Math.max(...lists.map(l => l.length));
    return {
      word: w, body: withPic(ctx, info, m => {
        let best = null;
        for (const cols of info.n > 1 ? [1, 2] : [1]) {
          const rows = Math.ceil(info.n / cols), colW = (m.w - (cols - 1) * 6) / cols, rowH = (m.h - (rows - 1) * 3 - 8) / rows;
          const t = Math.min(rowH * .94, 44, (colW - 4 - (kmax - 1) * 1.4) / (2.75 + .62 * kmax));
          if (!best || t > best.t) best = { cols, rows, t, colW };
        }
        const t = best.t, pc = t * .62;
        const items = info.syl.map((s, i) => `<div class="hs-srow" style="width:${mmv(best.colW)}">${glyphSvg(s.ch, t)}<svg class="hs-arw" viewBox="0 0 24 12" style="width:${mmv(t * .32)}" aria-hidden="true"><path d="M2 6h17M14 1.5L20 6l-6 4.5" fill="none" stroke="#555" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          <span class="hs-spcs" style="gap:1.4mm">${lists[i].map(p => pieceSvg({ r: p.r, j: p.j, w: pc, h: pc, label: pc >= 22, ring: ans(ctx) && p.ok })).join('')}</span>
          <svg class="hs-arw" viewBox="0 0 24 12" style="width:${mmv(t * .32)}" aria-hidden="true"><path d="M2 6h17M14 1.5L20 6l-6 4.5" fill="none" stroke="#555" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          ${frameSvg({ ch: s.ch, S: t, cells: cellStates(info, i, ctx), marks: true, labels: sh.labels && t >= 34 })}</div>`).join('');
        return `<div class="hs-hint">${how('cut', 'paste')}<span class="arrow">글자를 쪼갠 조각을 오려서 다시 붙여요</span></div><div class="hs-srows cols${best.cols}" style="gap:3mm ${mmv(6)}">${items}</div>`;
      })
    };
  });
}

/* ====================================================================
 * ⑥ 짝 맞추기  (그림 ↔ 글자 카드)
 * ==================================================================== */
const MATCH_K = { easy: 3, normal: 4, hard: 5 };
function nearWord(word, seed, avoid) {
  const list = [...word], out = [];
  list.forEach((ch, i) => { const d = decompose(ch); for (const [r, j] of [['c', d.c], ['v', d.v]]) for (const x of (DIS[j] || [])) { const nd = { ...d, [r]: x }; if ((r === 'c' ? CONS_OK : VOW_OK).includes(x)) { const nw = list.map((q, k) => k === i ? compose(nd.c, nd.v, nd.f) : q).join(''); if (nw !== word && !avoid.includes(nw) && wordOk(nw) && !out.includes(nw)) out.push(nw); } } });
  return out.length ? shuffle(out, seed, false)[0] : null;
}
function matchGroups(ctx) {
  const k = MATCH_K[ctx.tier], sel = ctx.words.length ? ctx.words.slice() : WORD_TIERS[ctx.tier].slice();
  const groups = [];
  for (let i = 0; i < sel.length; i += k) {
    const g = sel.slice(i, i + k);
    for (const x of shuffle(WORD_TIERS[ctx.tier].concat(WORD_TIERS.normal, WORD_TIERS.easy), hash(sel.join()), false)) { if (g.length >= k) break; if (!g.includes(x) && !sel.includes(x)) g.push(x); }
    groups.push(g);
  }
  return groups;
}
function sMatch(ctx) {
  const B = body(ctx), land = isLand(ctx), tier = ctx.tier;
  return matchGroups(ctx).map(g => {
    const k = g.length, seed = hash(g.join() + tier), order = shuffle(g.map((_, i) => i), seed);
    if (tier !== 'hard') {
      const gap = 3, rh = (B.h - 7 - (k - 1) * gap) / k, ps = Math.min(rh - 1, land ? 30 : 40), colw = B.w * .36;
      const ys = i => ((i + .5) / k * 100).toFixed(2);
      const left = g.map(w => `<div class="hs-mc" style="height:${mmv(rh)}">${picBox(w, ps)}<i class="dot r"></i></div>`).join('');
      const fsAll = Math.min(...g.map(w => fitFont(w, colw - 8, rh * .8)));
      const right = order.map(i => { const w = g[i], fs = fsAll; return `<div class="hs-mc w" style="height:${mmv(rh)}"><i class="dot l"></i><span class="wt" style="font-size:${mmv(fs)}">${esc(w)}</span></div>`; }).join('');
      const lines = ans(ctx) ? `<svg class="hs-links" viewBox="0 0 100 100" preserveAspectRatio="none">${g.map((_, i) => `<line x1="0" y1="${ys(i)}" x2="100" y2="${ys(order.indexOf(i))}" stroke="${ANS}" stroke-width="3.4" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`).join('')}</svg>` : '';
      return { body: `<div class="hs-hint">${how('line', 'say')}<span class="arrow">그림과 글자를 선으로 이어요</span></div><div class="hs-match" style="height:${mmv(B.h - 7)}"><div class="col L" style="width:${mmv(colw)};gap:${mmv(gap)}">${left}</div><div class="mid">${lines}</div><div class="col R" style="width:${mmv(colw)};gap:${mmv(gap)}">${right}</div></div>`, group: g };
    }
    /* 어려움: 오려 붙이기 — 그림 옆 빈 칸에 글자 카드를 붙여요(방해 카드 1장) */
    const extra = nearWord(g[0], seed, g) || nearWord(g[k - 1], seed + 1, g), cards = shuffle(g.concat(extra ? [extra] : []), seed + 7, false);
    const gap = 3;
    let rowsW, stripW, rh, cw, chh, per;
    if (land) { rowsW = B.w * .52; stripW = B.w - rowsW - 5; per = 2; chh = Math.min(30, (B.h - 7 - (Math.ceil(cards.length / per) - 1) * 2) / Math.ceil(cards.length / per)); cw = (stripW - 5) / per; rh = (B.h - 7 - (k - 1) * gap) / k; }
    else { rowsW = B.w; stripW = B.w; per = 3; chh = 21; cw = (B.w - 2 * 2 - 3) / per; const stripH = 8 + Math.ceil(cards.length / per) * (chh + 2); rh = (B.h - 7 - stripH - 4 - (k - 1) * gap) / k; }
    const ps = Math.min(rh - 1, 34), slotW = rowsW - ps - 14;
    const rowsHtml = g.map(w => `<div class="hs-mrow" style="height:${mmv(rh)}">${picBox(w, ps)}<span class="hs-slot" style="width:${mmv(slotW)};height:${mmv(rh - 1)}">${ans(ctx) ? `<span class="wt ans" style="font-size:${mmv(fitFont(w, slotW - 6, (rh - 1) * .8))}">${esc(w)}</span>` : '<em>붙여요</em>'}</span></div>`).join('');
    const cardsHtml = cards.map(w => `<span class="hs-wc" style="width:${mmv(cw)};height:${mmv(chh)}"><span style="font-size:${mmv(fitFont(w, cw - 5, chh * .82))}">${esc(w)}</span></span>`).join('');
    return { body: `<div class="hs-hint">${how('cut', 'paste')}<span class="arrow">글자 카드를 오려서 그림 옆에 붙여요(맞지 않는 카드도 있어요)</span></div><div class="hs-mcut ${land ? 'land' : ''}" style="height:${mmv(B.h - 7)}"><div class="rows" style="width:${mmv(rowsW)};gap:${mmv(gap)}">${rowsHtml}</div><div class="strip" style="width:${mmv(stripW)}">${cutHead('글자 카드')}<div class="cards" style="gap:2mm">${cardsHtml}</div></div></div>`, group: g };
  });
}

/* ====================================================================
 * ⑦ 평가지  (수준별 5~6문항, 점수·별·교사 메모·이름 칸은 비워 둠, 정답지 쪽은 따로)
 * ==================================================================== */
export const EVAL_PLAN = { easy: ['choose', 'choose', 'b1', 'b1', 'b1', 'b2'], normal: ['choose', 'b1', 'b1', 'b2', 'b2', 'fill'], hard: ['choose', 'b2', 'b2', 'fill', 'fill'] };
const EVAL_CHOICES = { easy: 2, normal: 3, hard: 3 };
export function evalWords(ctx) {
  const plan = EVAL_PLAN[ctx.tier], maxN = isLand(ctx) ? 4 : 6, seed = hash(ctx.words.join() + ctx.tier);
  const sel = ctx.words.filter(w => wordInfo(w).n <= maxN);
  const shorts = sel.filter(w => wordInfo(w).n <= 3);
  for (const x of WORD_TIERS[ctx.tier].concat(WORD_TIERS.normal, WORD_TIERS.easy)) { if (shorts.length >= 4) break; if (!shorts.includes(x) && wordInfo(x).n <= 3) shorts.push(x); }
  const longs = sel.filter(w => wordInfo(w).n > 3).sort((a, b) => b.length - a.length);
  const out = []; let si = 0, li = 0;
  plan.forEach(t => { if (t === 'fill') out.push(longs.length ? longs[li++ % longs.length] : shorts[si++ % shorts.length]); else out.push(shorts[si++ % shorts.length]); });
  return { plan, words: out, seed };
}
function evalQuestion(q, no, ctx, g) {
  const info = wordInfo(q.word), a = ans(ctx), seed = hash(q.word + no + ctx.tier);
  const num = `<span class="hs-qn">${no}</span>`, pic = picBox(q.word, g.ps);
  if (q.t === 'choose') {
    const alts = [];
    for (let t = 0; alts.length < EVAL_CHOICES[ctx.tier] - 1 && t < 6; t++) { const nw = nearWord(q.word, seed + t * 31, [q.word, ...alts]); if (nw && !alts.includes(nw)) alts.push(nw); else if (!nw) break; }
    const opts = shuffle([q.word, ...alts], seed, false), cw = Math.min(46, (g.rw - 4 * (opts.length - 1)) / opts.length), fs = fitFont(q.word, cw - 6, g.rh * .5);
    return `<div class="hs-q" style="height:${mmv(g.rh)}">${num}${pic}<div class="hs-qc">${opts.map(w => `<span class="hs-opt" style="width:${mmv(cw)};height:${mmv(Math.min(g.rh - 6, 20))}"><span style="font-size:${mmv(fs)}">${esc(w)}</span>${a && w === q.word ? '<i class="hs-ring"></i>' : ''}</span>`).join('')}</div></div>`;
  }
  let blanks = [];
  if (q.t === 'b1' || q.t === 'b2') {
    const cells = info.pieces.map((p, ix) => ({ ...p, ix })), prefer = cells.filter(c => !(c.r === 'c' && c.j === 'ㅇ'));
    const r = rng(seed), pool = prefer.length ? prefer : cells, first = pool[Math.floor(r() * pool.length)];
    blanks = [first];
    if (q.t === 'b2') { const other = pool.filter(c => c.si !== first.si); const rest = pool.filter(c => c.ix !== first.ix); const src = other.length ? other : rest; blanks.push(src[Math.floor(r() * src.length)]); }
  }
  const isB = ix => blanks.some(b => b.ix === ix);
  let ix = 0;
  const chipsList = blanks.length ? shuffle([...blanks.map(b => ({ r: b.r, j: b.j, ok: true })), ...blanks.slice(0, 2).flatMap((b, i) => distract(info, b.r, blanks.length === 1 ? 2 : 1, seed + i, blanks.map(x => x.j)).map(j => ({ r: b.r, j, ok: false })))], seed + 5, false) : [];
  const chipS = Math.min(12.5, g.rh - 8), chipsW = chipsList.length ? chipsList.length * (chipS + 1.6) + 5 : 0;
  const avail = g.rw - chipsW, F = fitFrames(info.n, avail, g.rh - 1, Math.min(34, g.rh - 1));
  const side = Math.min(F.side, (avail - 1) / info.n, g.rh - 1);
  const frames = info.syl.map(s => {
    const cells = {};
    for (const c of s.cells) { ix++; const myIx = ix - 1; if (q.t === 'fill') cells[c.r] = a ? 'ans' : 'blank'; else cells[c.r] = isB(myIx) ? (a ? 'ans' : 'q') : 'ink'; }
    return frameSvg({ ch: s.ch, S: side, cells, marks: true, labels: false });
  }).join('');
  const chips = chipsList.length ? `<div class="hs-qchips"><span class="lab">보기</span>${chipsList.map(c => pieceSvg({ r: c.r, j: c.j, w: chipS, h: chipS, cut: false, ring: a && c.ok })).join('')}</div>` : '';
  return `<div class="hs-q" style="height:${mmv(g.rh)}">${num}${pic}<div class="hs-qf">${frames}</div>${chips}</div>`;
}
const star = (S, filled) => `<svg viewBox="0 0 24 24" width="${mmv(S)}" height="${mmv(S)}" aria-hidden="true"><path d="M12 2.2l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.2 6 20.6l1.3-6.7-5-4.7 6.8-.8z" fill="${filled ? '#FFD84A' : '#fff'}" stroke="#444" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
function evalPage(ctx) {
  const B = body(ctx), land = isLand(ctx), E = evalWords(ctx), n = E.plan.length;
  const scoreH = land ? 20 : 28, gap = 2;
  const rows = land ? Math.ceil(n / 2) : n, cols = land ? 2 : 1;
  const areaH = B.h - scoreH - 3, rh = (areaH - (rows - 1) * gap) / rows, colW = (B.w - (cols - 1) * 5) / cols;
  const ps = Math.min(rh - 3, land ? 30 : 30), g = { rh, ps, rw: colW - ps - 21 };
  const qs = E.plan.map((t, i) => evalQuestion({ t, word: E.words[i] }, i + 1, ctx, g));
  const grid = `<div class="hs-qs cols${cols}" style="height:${mmv(areaH)};gap:${mmv(gap)} 5mm">${qs.join('')}</div>`;
  const stars = Array.from({ length: n }, () => star(land ? 9 : 12, false)).join('');
  const score = `<div class="hs-score" style="height:${mmv(scoreH)}"><div class="sc1"><b>점수</b><span class="bx wide"></span><span>/ ${n}</span></div><div class="sc2"><b>별 칠하기</b><span class="stars">${stars}</span></div><div class="sc3"><b>선생님 메모</b><span class="memo"></span></div></div>`;
  return { body: `${grid}${score}`, words: E.words };
}
function sEval(ctx) {
  const p = evalPage(ctx), out = [{ body: p.body, eval: true, word: p.words.join('·') }];
  if (ctx.ansPage && !ctx.answer) { const a = evalPage({ ...ctx, answer: true }); out.push({ body: a.body, eval: true, ansPage: true, word: p.words.join('·') }); }
  return out;
}

/* ====================================================================
 * 학습지 7종 목록 · 쪽 틀 · 세트 · 교사용 안내
 * ==================================================================== */
export const SHEETS = [
  { id: 'cards', no: '①', name: '자모 카드 오려 쓰기', level: 0, type: '오려요', build: sCards, per: 'set',
    tiers: { easy: '고른 낱말에 쓰는 자모만 · 큰 카드 · 소리 글씨', normal: '자음 14·모음 10·받침 6 한 번에', hard: '같은 세트 + 직접 쓰는 빈 카드' } },
  { id: 'frames', no: '②', name: '글자 틀 판', level: 1, type: '붙여요', build: sFrames, per: 'word',
    tiers: { easy: '칸에 연한 글자가 있어요(덮어 붙이기)', normal: '칸 이름(자음·모음)만 있어요', hard: '칸에 모양 ■●▲만 있어요' } },
  { id: 'make', no: '③', name: '그림 낱말 따라 만들기', level: 4, type: '오리고 붙여요', build: sMake, per: 'word',
    tiers: { easy: '필요한 조각만', normal: '방해 조각 2개', hard: '방해 조각 5개 · 낱말은 쓰는 칸' } },
  { id: 'sound', no: '④', name: '소리 상자', level: 3, type: '칩을 놓아요', build: sSound, per: 'word',
    tiers: { easy: '칸에 연한 글자·소리가 있어요', normal: '칸 모양만 있어요', hard: '칸 3개 모두 비어 있어요(받침도 판단)' } },
  { id: 'split', no: '⑤', name: '글자 쪼개고 붙이기', level: 2, type: '오리고 붙여요', build: sSplit, per: 'word',
    tiers: { easy: '조각이 차례대로', normal: '조각이 섞여 있어요', hard: '조각이 섞이고 방해 조각이 1개' } },
  { id: 'match', no: '⑥', name: '짝 맞추기', level: 4, type: '선으로 이어요', build: sMatch, per: 'group',
    tiers: { easy: '선 잇기 3쌍', normal: '선 잇기 4쌍', hard: '오려 붙이기 5쌍 + 방해 카드' } },
  { id: 'check', no: '⑦', name: '평가지', level: 5, type: '확인해요', build: sEval, per: 'set',
    tiers: { easy: '6문항 · 고르기(보기2)·빈칸 하나·빈칸 둘', normal: '6문항 · 고르기(보기3)·빈칸·틀 채우기', hard: '5문항 · 고르기·빈칸 둘·틀 채우기 2' } }
];

function shell(ctx, sh, pg, idx, total) {
  const c = LV_COLOR[sh.level], land = isLand(ctx), who = ctx.char === 'muni' ? '무니' : '정이';
  const face = `../img/people/person_mild${ctx.char === 'muni' ? '_muni' : ''}.png`;
  const t = TIERS.find(x => x.k === ctx.tier), isAns = ctx.answer || pg.ansPage;
  const dotsLv = LEVELS.map(l => `<i class="${l.n === sh.level ? 'on' : ''}">${l.n}</i>`).join('');
  const hows = { cards: how('cut', 'write'), frames: how('paste', 'say'), split: how('cut', 'paste'), sound: how('chip', 'say'), make: how('cut', 'paste'), match: ctx.tier === 'hard' ? how('cut', 'paste') : how('line'), check: how('circle', 'write') }[sh.id] || '';
  const sub = pg.word ? ` · ${esc(pg.word)}` : '';
  return `<div class="hs-page lv${sh.level} t-${ctx.tier} ${land ? 'land' : ''} ${ctx.size === 'A3' ? 'a3' : ''} ${isAns ? 'is-ans' : ''}" data-sheet="${sh.id}" data-page="${idx + 1}/${total}">
<div class="hs-head" style="background:${c[1]};border-color:${c[2]}"><div class="hs-title"><img src="${esc(face)}" alt="${who}"><span class="nm"><b class="no" style="background:${c[0]}">${sh.no}</b>${esc(sh.name)}</span></div>
${isAns ? `<div class="hs-stamp">${pg.ansPage ? '정답지' : '교사용 정답'}</div>` : '<div class="hs-who"><span class="f">이름<i class="lg"></i></span></div>'}</div>
<div class="hs-lv"><span class="lt" style="background:${c[0]}">${sh.level}단계 ${esc(LEVELS[sh.level].name)}</span><span class="dots">${dotsLv}</span><span class="tier t${t.n}">${t.name}${dots3(t.n)}</span><span class="hows">${hows}</span></div>
<div class="hs-body">${pg.body}</div>
<div class="hs-foot"><span>서울정문학교 글자 짝꿍</span><span class="credit">${sh.no} ${esc(sh.name)}${sub} · ${t.name}${total > 1 ? ` · ${idx + 1}/${total}쪽` : ''}</span></div></div>`;
}

function guidePage(ctx) {
  const rows = SHEETS.map(s => `<tr><td class="n">${s.level}</td><td><b>${s.no} ${esc(s.name)}</b><br><small>${esc(s.type)} · ${s.per === 'word' ? '낱말마다 한 쪽' : s.per === 'group' ? '낱말 묶음마다 한 쪽' : '한 세트'}</small></td><td><small>쉬움: ${esc(s.tiers.easy)}<br>보통: ${esc(s.tiers.normal)}<br>어려움: ${esc(s.tiers.hard)}</small></td></tr>`).join('');
  const fl = ['세로 모음(ㅏㅑㅓㅕㅣ)·받침 없음 — 초성 50:50 중성', '세로 모음·받침 있음 — 위 60%(초성·중성 50:50) / 받침 40%', '가로 모음(ㅗㅛㅜㅠㅡ)·받침 없음 — 초성 55 / 중성 45', '가로 모음·받침 있음 — 초성 38 / 중성 28 / 받침 34'].map(x => `<li>${x}</li>`).join('');
  const body = `<div class="hs-guide"><p><b>색과 모양:</b> 자음 하늘색 ■ · 모음 분홍 ● · 받침 연두 ▲ (흑백으로 인쇄해도 모양과 글씨로 구분돼요). 칸 경계의 굵은 점선은 오리는 선이 아니라 붙이는 칸이에요. 카드의 굵은 점선이 오리는 선이에요.</p>
<table class="hs-gt"><thead><tr><th>단계</th><th>학습지</th><th>수준별(쉬움·보통·어려움)</th></tr></thead><tbody>${rows}</tbody></table>
<p><b>글자 틀 4가지 비율</b> (정사각형 1:1, 활동의 FRAME_LAYOUT 과 같아요)</p><ul>${fl}</ul>
<p><b>소리 상자:</b> 초성 ㅇ 은 소리가 없는 칸이라 칩을 놓지 않아요. 받침 칸은 받침이 있는 글자에서만 소리가 나요(음·은·응처럼 닫는 소리).</p>
<p><b>순서 제안:</b> ① 카드 오리기 → ② 틀에 붙이기 → ⑤ 쪼개고 붙이기 → ④ 소리 상자 → ③⑥ 만들고 짝 찾기 → ⑦ 평가. 한 단계에서 두 번 연속 도움 없이 하면 다음으로 가요. 틀려도 점수를 깎지 않고 별은 색칠해서 모아요.</p></div>`;
  return { body, word: '', guide: true };
}

/** 세트 그리기: ids 순서대로 학습지를 만들어 쪽마다 하나 */
export function buildPages(o) {
  const ctx = { tier: o.tier || 'easy', words: (o.words && o.words.length ? o.words : WORD_TIERS[o.tier || 'easy']).filter(wordOk), orient: o.orient === 'land' ? 'land' : 'port', size: o.size === 'A3' ? 'A3' : 'A4', answer: !!o.answer, ansPage: !!o.ansPage, char: o.char || 'jeongi' };
  if (!ctx.words.length) ctx.words = WORD_TIERS[ctx.tier].slice();
  const out = [];
  for (const id of o.ids) {
    const sh = SHEETS.find(s => s.id === id); if (!sh) continue;
    const pgs = sh.build(ctx);
    pgs.forEach((pg, i) => out.push({ id, sheet: sh, pg, ctx, idx: i, total: pgs.length }));
  }
  const pages = out.map(p => ({ id: p.id, word: p.pg.word, html: shell(p.ctx, p.sheet, p.pg, p.idx, p.total) }));
  if (o.guide) pages.push({ id: 'guide', html: shell(ctx, { id: 'guide', no: '', name: '교사용 안내', level: 5, type: '' }, guidePage(ctx), 0, 1).replace('class="hs-stamp">교사용 정답', 'class="hs-stamp">선생님이 봐요') });
  return pages;
}
export function renderSet(container, o) {
  const pages = buildPages(o);
  container.innerHTML = `<div class="hs-sheets ${o.bw ? 'bw' : ''} ${o.orient === 'land' ? 'land' : ''} ${o.size === 'A3' ? 'a3' : ''}">${pages.map(p => p.html).join('')}</div>`;
  return pages.map(p => ({ id: p.id, word: p.word }));
}
export function whenImagesReady(root) {
  return Promise.all([...root.querySelectorAll('img')].map(i => (i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))));
}
export const HS_VERSION = '20261206-158';
