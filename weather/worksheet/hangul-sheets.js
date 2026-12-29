/*
 * hangul-sheets.js — 「글자 짝꿍 학습지 세트」 그리기 (A4 세로·가로, A3, 컬러·흑백, 정이·무니, 정답지·교사용 안내)
 *   모든 한글(쌍자음·이중모음 ㄱ자 틀·겹받침) · 긴 낱말(급식 8~15글자 → 덩어리 줄 바꿈·쪽 나누기) · 수준별 「미리 채워진 글자」
 * ------------------------------------------------------------
 *   import { renderSet, SHEETS, LEVELS, TIERS, WORDS } from './hangul-sheets.js';
 *   renderSet(container, { ids, tier, scope, words, orient, size, bw, answer, ansPage, guide, char });
 *   scope = 만들 범위 'level'(수준대로, 기본) · 'chunks'(긴 낱말 덩어리 전부, 글자는 수준대로) · 'all'(모든 글자) — js/hangul-logic.js planWord 와 같은 결과
 * 이 파일은 DOM 을 건드리지 않고 HTML 글자만 만들어요(node 시험 가능). 화면·단추는 hangul-sheets.html.
 *
 * 구성
 *   ① 낱말·그림 데이터  ← 활동 팀이 js/hangul-words.js 를 만들면 이 블록(WORDS-BEGIN~END)만 바꾸면 돼요.
 *   ② 자모·틀 규칙      ← FRAME_LAYOUT 은 mockup/hangul-flip-v2.html 의 상수표와 같은 값(시험이 비교해요).
 *                          ㄱ자 틀·splitWord·normalizeMenu 는 js/hangul-logic.js(JMHangulLogic)에 있으면 그것, 없으면 이 파일의 대체 코드.
 *   ③ 그리기 조각(틀·카드) → ④ 학습지 9종(⑧ 오늘 급식 글자 판 · ⑨ 요일 글자 판) → ⑤ 세트·교사용 안내 → 낱말 출처(SOURCES)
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


/* ===== ② 자모·틀 규칙 (모든 한글: 쌍자음·이중모음·겹받침) ===== */
export const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'.split('');
export const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'.split('');
export const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
export const isSyl = ch => { const c = ch && ch.length === 1 ? ch.charCodeAt(0) : -1; return c >= 0xAC00 && c <= 0xD7A3; };
export const compose = (c, v, f) => String.fromCharCode(0xAC00 + (CHO.indexOf(c) * 21 + JUNG.indexOf(v)) * 28 + (f ? JONG.indexOf(f) : 0));
export const decompose = ch => { const n = ch.charCodeAt(0) - 0xAC00; return { c: CHO[Math.floor(n / 588)], v: JUNG[Math.floor(n % 588 / 28)], f: JONG[n % 28] }; };
export const CONS_OK = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'.split('');
export const VOW_OK = 'ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ'.split('');
export const FIN_OK = 'ㄱㄴㄹㅁㅂㅇ'.split('');
export const DBL = 'ㄲㄸㅃㅆㅉ'.split('');                         // 쌍자음 5
export const VOW_X = 'ㅐㅒㅔㅖㅘㅙㅚㅝㅞㅟㅢ'.split('');               // 이중모음 11
export const VOW_N = ['ㅐ', 'ㅒ', 'ㅔ', 'ㅖ'];                       // 보통에서 여는 이중모음(js/hangul-logic.js VOW_MID 와 같음)
export const FIN_X = 'ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ'.split('');               // 겹받침 11
export const FIN_MORE = 'ㄲㄷㅅㅆㅈㅊㅋㅌㅍㅎ'.split('');              // 그 밖의 홑받침·쌍받침(어려움)
export const FIN_ONE = FIN_OK.concat(FIN_MORE);                   // 조각 하나로 놓는 받침 16
/* 합성 모음 = [가로 조각, 세로 조각] · 겹받침 = [앞 조각, 뒤 조각] (js/hangul-logic.js VPARTS·FPARTS 와 같은 값) */
export const VPARTS = { 'ㅘ': ['ㅗ', 'ㅏ'], 'ㅙ': ['ㅗ', 'ㅐ'], 'ㅚ': ['ㅗ', 'ㅣ'], 'ㅝ': ['ㅜ', 'ㅓ'], 'ㅞ': ['ㅜ', 'ㅔ'], 'ㅟ': ['ㅜ', 'ㅣ'], 'ㅢ': ['ㅡ', 'ㅣ'] };
export const FPARTS = { 'ㄳ': ['ㄱ', 'ㅅ'], 'ㄵ': ['ㄴ', 'ㅈ'], 'ㄶ': ['ㄴ', 'ㅎ'], 'ㄺ': ['ㄹ', 'ㄱ'], 'ㄻ': ['ㄹ', 'ㅁ'], 'ㄼ': ['ㄹ', 'ㅂ'], 'ㄽ': ['ㄹ', 'ㅅ'], 'ㄾ': ['ㄹ', 'ㅌ'], 'ㄿ': ['ㄹ', 'ㅍ'], 'ㅀ': ['ㄹ', 'ㅎ'], 'ㅄ': ['ㅂ', 'ㅅ'] };
/* 수준별로 학생이 놓는 조각(보기·방해 조각 자리). 합성 모음·겹받침은 조각 2개를 합쳐요(어려움) */
export const TIER_SET = {
  easy: { c: CONS_OK, v: VOW_OK, f: FIN_OK },
  normal: { c: CONS_OK.concat(DBL), v: VOW_OK.concat(VOW_N), f: FIN_OK },
  hard: { c: CONS_OK.concat(DBL), v: VOW_OK.concat(['ㅐ', 'ㅒ', 'ㅔ', 'ㅖ']), f: FIN_ONE }
};
/* 자모 카드 세트(① 카드): 쉬움은 고른 낱말에 필요한 기본 자모만, 보통은 + 쌍자음·ㅐㅒㅔㅖ, 어려움은 전체 */
export function cardSet(tier) {
  return {
    c: [{ items: CONS_OK, title: '자음' }].concat(tier === 'easy' ? [] : [{ items: DBL, title: '쌍자음' }]),
    v: [{ items: VOW_OK, title: '모음' }].concat(tier === 'normal' ? [{ items: VOW_N, title: '이중모음 ㅐㅒㅔㅖ' }] : tier === 'hard' ? [{ items: VOW_X, title: '이중모음' }] : []),
    f: [{ items: FIN_OK, title: '받침' }].concat(tier === 'hard' ? [{ items: FIN_MORE, title: '그 밖의 받침' }, { items: FIN_X, title: '겹받침' }] : [])
  };
}

/* 글자 틀 배치표 — 틀 전체 100×100, 칸 = [x, y, 폭, 높이] (docs/hangul-flip-design.md 「글자 틀 배치표」 = FRAME_LAYOUT) */
export const FRAME_LAYOUT = {
  v: { nof: { c: [0, 0, 50, 100], v: [50, 0, 50, 100] }, f: { c: [0, 0, 50, 60], v: [50, 0, 50, 60], f: [0, 60, 100, 40] } },
  h: { nof: { c: [0, 0, 100, 55], v: [0, 55, 100, 45] }, f: { c: [0, 0, 100, 38], v: [0, 38, 100, 28], f: [0, 66, 100, 34] } }
};
/* 합성 모음(ㅘㅙㅚㅝㅞㅟㅢ) 「ㄱ자 합성형」 — 대체표(js/hangul-logic.js FRAME_LAYOUT.m 과 같은 값, 그 파일이 있으면 그 값을 읽어요).
 * c 초성 왼위 · v 가로 조각(ㅗㅜㅡ) 초성 아래 · v2 세로 조각(ㅏㅐㅓㅔㅣ) 오른쪽 세로로 길게 · 받침 있으면 f 맨 아래.
 * 겹받침은 받침 칸을 왼쪽 반 f · 오른쪽 반 f2 로 나눠요(앞 조각 + 뒤 조각). */
export const FRAME_LAYOUT_M = {
  nof: { c: [0, 0, 66, 54], v: [0, 54, 66, 46], v2: [66, 0, 34, 100] },
  f: { c: [0, 0, 66, 36], v: [0, 36, 66, 26], v2: [66, 0, 34, 62], f: [0, 62, 100, 38] }
};
const HVOW = 'ㅗㅛㅜㅠㅡ', MVOW = 'ㅘㅙㅚㅝㅞㅟㅢ';
/** 모음 방향: 'h' 가로(ㅗㅛㅜㅠㅡ) · 'm' 합성 ㄱ자(ㅘㅙㅚㅝㅞㅟㅢ) · 'v' 세로(ㅏㅐㅑㅒㅓㅔㅕㅖㅣ) */
export const orientOf = v => (HVOW.indexOf(v) >= 0 ? 'h' : MVOW.indexOf(v) >= 0 ? 'm' : 'v');

/* ── 상황판 공용 모듈(있으면 써요, 없으면 이 파일의 대체 코드) ── */
const EXT = () => { try { return globalThis.JMHangulLogic || null; } catch (e) { return null; } };
const DOM = () => { try { return globalThis.JMHangulDomains || null; } catch (e) { return null; } };
const fn = (o, ...names) => { if (!o) return null; for (const k of names) if (typeof o[k] === 'function') return o[k].bind(o); return null; };
const rectOk = a => Array.isArray(a) && a.length === 4 && a.every(x => typeof x === 'number' && isFinite(x));
export const ROLES = ['c', 'v', 'v2', 'f', 'f2'];
/** 칸들이 100×100 틀을 틈·겹침 없이 채우는지(1 단위 격자) */
export function layoutCovers(t) {
  const g = new Uint8Array(10000);
  for (const r of ROLES) { const a = t[r]; if (!a) continue; const [x, y, w, h] = a; for (let i = y; i < y + h; i++) for (let j = x; j < x + w; j++) { if (i < 0 || j < 0 || i >= 100 || j >= 100) return false; g[i * 100 + j]++; } }
  return g.every(v => v === 1);
}
/** A팀 FRAME_LAYOUT.m(합성형) — 모양이 맞고 틀을 정확히 채울 때만 */
function extMLayout() {
  const L = EXT(); const M = L && L.FRAME_LAYOUT && L.FRAME_LAYOUT.m; if (!M || !M.nof || !M.f) return null;
  const norm = t => { const o = {}; for (const r of ['c', 'v', 'v2', 'f']) if (t[r] != null) { if (!rectOk(t[r])) return null; o[r] = t[r]; } return o.c && o.v && o.v2 ? o : null; };
  const nof = norm(M.nof), f = norm(M.f);
  return nof && f && f.f && !nof.f && layoutCovers(nof) && layoutCovers(f) ? { nof, f } : null;
}
/** 방향·받침·겹받침 → {c, v, (v2), (f), (f2)} 칸(받침이 없으면 f 없음) */
export function layoutOf(ori, hasF, dblF) {
  const t = ori === 'm' ? (extMLayout() || FRAME_LAYOUT_M)[hasF ? 'f' : 'nof'] : FRAME_LAYOUT[ori === 'h' ? 'h' : 'v'][hasF ? 'f' : 'nof'];
  const out = { c: t.c, v: t.v }; if (t.v2) out.v2 = t.v2;
  if (hasF) { const f = t.f; if (dblF) { const hw = f[2] / 2; out.f = [f[0], f[1], hw, f[3]]; out.f2 = [f[0] + hw, f[1], f[2] - hw, f[3]]; } else out.f = f; }
  return out;
}
export const layoutSource = () => (extMLayout() ? 'hangul-logic' : 'fallback');
/** 글자 → 자모와 조각(합성 모음·겹받침은 조각 2개) */
export function jamoOf(ch) {
  const d = decompose(ch), vp = VPARTS[d.v] ? VPARTS[d.v].slice() : [d.v], fp = !d.f ? [] : FPARTS[d.f] ? FPARTS[d.f].slice() : [d.f];
  return { ...d, vp, fp, ori: orientOf(d.v) };
}

/* 소리값(소리 중심) · 받침 소리(대표음) */
export const SND = { 'ㅇ': '', 'ㄱ': '그', 'ㄴ': '느', 'ㄷ': '드', 'ㄹ': '르', 'ㅁ': '므', 'ㅂ': '브', 'ㅅ': '스', 'ㅈ': '즈', 'ㅊ': '츠', 'ㅋ': '크', 'ㅌ': '트', 'ㅍ': '프', 'ㅎ': '흐',
  'ㄲ': '끄', 'ㄸ': '뜨', 'ㅃ': '쁘', 'ㅆ': '쓰', 'ㅉ': '쯔',
  'ㅏ': '아', 'ㅑ': '야', 'ㅓ': '어', 'ㅕ': '여', 'ㅗ': '오', 'ㅛ': '요', 'ㅜ': '우', 'ㅠ': '유', 'ㅡ': '으', 'ㅣ': '이',
  'ㅐ': '애', 'ㅒ': '얘', 'ㅔ': '에', 'ㅖ': '예', 'ㅘ': '와', 'ㅙ': '왜', 'ㅚ': '외', 'ㅝ': '워', 'ㅞ': '웨', 'ㅟ': '위', 'ㅢ': '의' };
export const SND_F = { 'ㅁ': '음', 'ㄴ': '은', 'ㅇ': '응', 'ㄱ': '윽', 'ㄹ': '을', 'ㅂ': '읍',
  'ㄲ': '윽', 'ㅋ': '윽', 'ㄷ': '읃', 'ㅅ': '읃', 'ㅆ': '읃', 'ㅈ': '읃', 'ㅊ': '읃', 'ㅌ': '읃', 'ㅎ': '읃', 'ㅍ': '읍',
  'ㄳ': '윽', 'ㄵ': '은', 'ㄶ': '은', 'ㄺ': '윽', 'ㄻ': '음', 'ㄼ': '을', 'ㄽ': '을', 'ㄾ': '을', 'ㄿ': '읍', 'ㅀ': '을', 'ㅄ': '읍' };
/* 틀리기 쉬운 짝(보기·방해 조각) */
export const DIS = { 'ㄱ': ['ㅋ', 'ㄴ', 'ㅇ'], 'ㄴ': ['ㄷ', 'ㅁ', 'ㅇ'], 'ㄷ': ['ㅌ', 'ㄴ', 'ㄹ'], 'ㄹ': ['ㄷ', 'ㄴ', 'ㅇ'], 'ㅁ': ['ㄴ', 'ㅇ', 'ㅂ'], 'ㅂ': ['ㅁ', 'ㅍ', 'ㅅ'], 'ㅅ': ['ㅈ', 'ㅊ', 'ㅇ'],
  'ㅇ': ['ㄱ', 'ㅁ', 'ㄴ'], 'ㅈ': ['ㅊ', 'ㅅ', 'ㅇ'], 'ㅊ': ['ㅈ', 'ㅋ', 'ㅅ'], 'ㅋ': ['ㄱ', 'ㅌ', 'ㅍ'], 'ㅌ': ['ㄷ', 'ㅋ', 'ㅍ'], 'ㅍ': ['ㅂ', 'ㅌ', 'ㅋ'], 'ㅎ': ['ㅇ', 'ㅅ', 'ㅈ'],
  'ㄲ': ['ㄱ', 'ㅋ', 'ㄸ'], 'ㄸ': ['ㄷ', 'ㅌ', 'ㄲ'], 'ㅃ': ['ㅂ', 'ㅍ', 'ㄸ'], 'ㅆ': ['ㅅ', 'ㅉ', 'ㅈ'], 'ㅉ': ['ㅈ', 'ㅊ', 'ㅆ'],
  'ㅏ': ['ㅑ', 'ㅓ', 'ㅗ'], 'ㅑ': ['ㅏ', 'ㅕ', 'ㅛ'], 'ㅓ': ['ㅕ', 'ㅏ', 'ㅗ'], 'ㅕ': ['ㅓ', 'ㅑ', 'ㅠ'], 'ㅗ': ['ㅜ', 'ㅡ', 'ㅏ'], 'ㅛ': ['ㅠ', 'ㅗ', 'ㅑ'], 'ㅜ': ['ㅗ', 'ㅡ', 'ㅣ'], 'ㅠ': ['ㅜ', 'ㅛ', 'ㅕ'], 'ㅡ': ['ㅜ', 'ㅣ', 'ㅗ'], 'ㅣ': ['ㅡ', 'ㅏ', 'ㅜ'],
  'ㅐ': ['ㅔ', 'ㅏ', 'ㅒ'], 'ㅔ': ['ㅐ', 'ㅓ', 'ㅖ'], 'ㅒ': ['ㅖ', 'ㅑ', 'ㅐ'], 'ㅖ': ['ㅒ', 'ㅕ', 'ㅔ'], 'ㅘ': ['ㅙ', 'ㅝ', 'ㅗ'], 'ㅙ': ['ㅞ', 'ㅚ', 'ㅘ'], 'ㅚ': ['ㅟ', 'ㅙ', 'ㅗ'],
  'ㅝ': ['ㅘ', 'ㅞ', 'ㅜ'], 'ㅞ': ['ㅙ', 'ㅝ', 'ㅔ'], 'ㅟ': ['ㅚ', 'ㅢ', 'ㅜ'], 'ㅢ': ['ㅟ', 'ㅡ', 'ㅣ'],
  'ㄳ': ['ㄺ', 'ㄱ', 'ㅄ'], 'ㄵ': ['ㄶ', 'ㄴ', 'ㄼ'], 'ㄶ': ['ㄵ', 'ㅀ', 'ㄴ'], 'ㄺ': ['ㄻ', 'ㄼ', 'ㄳ'], 'ㄻ': ['ㄺ', 'ㄼ', 'ㅁ'], 'ㄼ': ['ㄺ', 'ㄾ', 'ㄻ'], 'ㄽ': ['ㄼ', 'ㄾ', 'ㄳ'],
  'ㄾ': ['ㄼ', 'ㄽ', 'ㅀ'], 'ㄿ': ['ㄼ', 'ㅄ', 'ㅍ'], 'ㅀ': ['ㄶ', 'ㄾ', 'ㄹ'], 'ㅄ': ['ㄳ', 'ㄿ', 'ㅂ'] };

/** 기본 낱말 규칙(단모음·기본 자음·단순 받침, 1~6글자) — 기본 낱말 목록용 */
export function wordOk(w) {
  if (!w || !/^[가-힣]{1,6}$/.test(w)) return false;
  return w.split('').every(ch => { const d = decompose(ch); return CONS_OK.includes(d.c) && VOW_OK.includes(d.v) && (!d.f || FIN_OK.includes(d.f)); });
}
/** 학습지에 쓸 수 있는 낱말: 완성 한글 1~15글자(쌍자음·이중모음·겹받침 모두) */
export const MAX_LEN = 15;
export const wordAny = w => typeof w === 'string' && new RegExp('^[가-힣]{1,' + MAX_LEN + '}$').test(w);
/** 이 수준에서 학생이 직접 만드는 글자인가(아니면 「미리 채워진 글자」) */
export function canBuild(ch, tier) {
  if (!isSyl(ch)) return false;
  const ext = fn(EXT(), 'isBuildable');
  if (ext) { try { const r = ext(ch, tier); if (typeof r === 'boolean') return r; } catch (e) { /* 대체 */ } }
  /* js/hangul-logic.js isBuildable 과 같은 규칙: 쉬움 = 기본 자음·단모음·받침 없음 / 보통 = + 쌍자음·ㅐㅒㅔㅖ(받침 없음) / 어려움 = 전부 */
  const d = decompose(ch);
  if (tier === 'hard') return true;
  if (d.f) return false;
  if (tier === 'normal') return CONS_OK.concat(DBL).includes(d.c) && VOW_OK.concat(VOW_N).includes(d.v);
  return CONS_OK.includes(d.c) && VOW_OK.includes(d.v);
}
/** 글자를 만들 수 있는 가장 쉬운 수준(easy|normal|hard) */
export const sylTier = ch => (canBuild(ch, 'easy') ? 'easy' : canBuild(ch, 'normal') ? 'normal' : 'hard');

/** 급식 이름 정리: 알레르기 번호·기호·괄호·공백 제거, 한글만(js/hangul-logic.js 의 normalizeMenu 가 있으면 그것 먼저) */
export function normalizeMenu(s) {
  const raw = String(s == null ? '' : s);
  const ext = fn(EXT(), 'normalizeMenu');
  if (ext) { try { let r = ext(raw); if (r && typeof r === 'object' && !Array.isArray(r)) r = r.word || r.name || r.text; if (Array.isArray(r)) r = r[0]; if (typeof r === 'string') { r = r.replace(/[^가-힣]/g, ''); if (r) return r.slice(0, MAX_LEN); } } catch (e) { /* 대체 */ } }
  let t = raw.replace(/<[^>]+>/g, '').trim().replace(/^[@n*#]+/, '').replace(/\([^)]*\)/g, '').replace(/\[[^\]]*\]/g, '').replace(/\s*&.*$/, '').replace(/(.)\*.*$/, '$1').split('/')[0];
  t = t.replace(/[0-9.,·]+/g, '').replace(/[^가-힣]/g, '');
  return t.slice(0, MAX_LEN);
}
/** 교사 입력(쉼표·줄바꿈·<br/>) → 정리된 낱말 목록(중복 없음) */
export function parseWordList(s) {
  const out = [], ext = fn(EXT(), 'normalizeMenu');
  if (ext) { try { const r = ext(String(s || '')); if (Array.isArray(r)) { for (const w0 of r) { const w = String(w0).replace(/[^가-힣]/g, '').slice(0, MAX_LEN); if (w && !out.includes(w)) out.push(w); } return out; } } catch (e) { /* 대체 */ } }
  for (const part of String(s || '').split(/<br\s*\/?>|[,\n;，、]+/i)) { const w = normalizeMenu(part); if (w && wordAny(w) && !out.includes(w)) out.push(w); }
  return out;
}

/* 긴 낱말 덩어리(1~4글자) — js/hangul-logic.js 의 splitWord 가 있으면 그것, 없으면 이 낱말장으로 가장 긴 것부터 */
const LEX = ('돼지고기 소고기 닭고기 오리고기 쇠고기 고기 김치 볶음밥 비빔밥 덮밥 주먹밥 현미밥 잡곡밥 흑미밥 보리밥 귀리밥 쌀밥 차조밥 친환경 유기농 된장국 미역국 계란국 어묵국 북엇국 '
  + '된장 찌개 전골 구이 조림 무침 볶음 튀김 샐러드 스테이크 함박 불고기 닭갈비 갈비 떡볶이 나물 감자 고구마 계란 달걀 두부 어묵 버섯 채소 야채 치즈 소스 돈육 돈가스 돈까스 카레 짜장 짬뽕 '
  + '우동 스파게티 라이스 마늘 양파 깍두기 단무지 요구르트 과일 사과 바나나 수박 딸기 만두 국수 냉면 샌드위치 케이크 주스 우유 꽃게 오징어 새우 생선 고등어 삼치 멸치 참치 메추리알 '
  + '콩나물 시금치 숙주 오이 배추 깻잎 부추 양배추 브로콜리 옥수수 토마토 탕수육 강정 순살 날치알 돌솥 부침개 잡채 떡국 곰탕 갈비탕 매운탕 '
  + '월요일 화요일 수요일 목요일 금요일 토요일 일요일 요일 의사 소통 자립 생활 체육 음악 미술 과학 수학 국어 사회 실과 진로 직업 슬기로운 즐거운 바른 '
  + '아이스 크림 도토리 나무 하모니카 호루라기 미세 먼지 무지개 눈사람 선생님 운동장 급식실 교실 정문').split(' ').filter(Boolean).sort((a, b) => b.length - a.length);
function splitFallback(w) {
  const n = w.length; if (n <= 4) return [w];
  const out = []; let buf = '';
  const flushBuf = () => { while (buf.length) { const k = buf.length <= 4 ? buf.length : buf.length <= 6 ? 3 : 4; out.push(buf.slice(0, k)); buf = buf.slice(k); } };
  for (let i = 0; i < n;) {
    const hit = LEX.find(x => x.length <= 4 && x.length >= 2 && w.startsWith(x, i));
    if (hit) { flushBuf(); out.push(hit); i += hit.length; } else { buf += w[i]; i++; }
  }
  flushBuf();
  /* 한 글자 덩어리는 옆과 합쳐요(합쳐서 4글자 이하일 때) — 「탕」「국」「밥」 같은 끝 글자는 앞 덩어리에 붙어요 */
  for (let i = 0; i < out.length; i++) if (out[i].length === 1 && out.length > 1) {
    const L = i > 0 ? out[i - 1].length : 9, R = i < out.length - 1 ? out[i + 1].length : 9;
    if (L <= R && L + 1 <= 4) { out[i - 1] += out[i]; out.splice(i, 1); i--; } else if (R + 1 <= 4) { out[i + 1] = out[i] + out[i + 1]; out.splice(i, 1); i--; }
  }
  return out;
}
export function splitWord(w) {
  const ext = fn(EXT(), 'splitWord');
  if (ext) {
    try {
      let r = ext(w); if (r && !Array.isArray(r) && Array.isArray(r.chunks)) r = r.chunks;
      if (Array.isArray(r)) { const parts = r.map(x => (typeof x === 'string' ? x : x && (x.text || x.word || x.chunk))); if (parts.length && parts.every(p => typeof p === 'string' && p.length >= 1 && p.length <= 4) && parts.join('') === w) return parts; }
    } catch (e) { /* 대체 */ }
  }
  return splitFallback(w);
}

/** 낱말 하나의 글자·자모 정보. pieces = 조각 목록(글자 순서, 초성→중성→받침) */
export function wordInfo(word) {
  const syl = [...word].map(ch => {
    const d = jamoOf(ch), hasF = !!d.f, ori = d.ori;
    const cells = [{ r: 'c', j: d.c }, { r: 'v', j: d.vp[0] }];
    if (d.vp[1]) cells.push({ r: 'v2', j: d.vp[1] });
    if (hasF) cells.push({ r: 'f', j: d.fp[0] });
    if (d.fp[1]) cells.push({ r: 'f2', j: d.fp[1] });
    return { ch, c: d.c, v: d.v, f: d.f, vp: d.vp, fp: d.fp, hasF, ori, lay: layoutOf(ori, hasF, d.fp.length > 1), cells };
  });
  return { word, n: syl.length, syl, hasF: syl.some(s => s.hasF), pieces: syl.flatMap((s, i) => s.cells.map(c => ({ ...c, si: i }))) };
}
/* 긴 낱말 기준: 5글자 이상이고 덩어리가 2개 이상 → 덩어리 단위로 빈칸(쉬움 1 · 보통 2 · 어려움 전부) */
export const LONG_N = 7;   // js/hangul-logic.js LONG_MIN 과 같아요(7글자 이상 = 긴 낱말)
export const BLANK_CHUNKS = { easy: 1, normal: 2, hard: 99 };
/**
 * 학습 계획: 덩어리·빈칸 덩어리·미리 채운 글자.
 * → { word, info, chunks:[{text, si:[글자 번호], blank, key}], long, act:[학생이 만드는 글자 번호], pre:Set(미리 채운 글자 번호) }
 */
/** 핵심 덩어리 번호(오름차순): A팀 pickKeyChunks 가 있으면 그것, 없으면 같은 규칙의 대체 코드 */
export function pickKeyChunks(chunks, tier, buildable) {
  const ext = fn(EXT(), 'pickKeyChunks');
  if (ext) {
    try { const r = ext(chunks.map(c => c.text), tier); if (Array.isArray(r) && r.every(i => Number.isInteger(i) && i >= 0 && i < chunks.length)) return r.slice().sort((a, b) => a - b); } catch (e) { /* 대체 */ }
  }
  const has = chunks.filter(c => buildable(c) > 0).map(c => c.i);
  return has.slice(Math.max(0, has.length - (BLANK_CHUNKS[tier] || 1)));
}
/* 만들 범위(활동의 JMHangulLogic.SCOPES 와 같은 값) */
export const SCOPES = [{ k: 'level', name: '수준대로', label: '수준대로 만들기' }, { k: 'chunks', name: '덩어리 전부', label: '낱말 덩어리 전부 만들기' }, { k: 'all', name: '모든 글자', label: '모든 글자 만들기' }];
export const cleanScope = x => (SCOPES.some(o => o.k === x) ? x : 'level');
/** 범위까지 본 「학생이 만드는 글자인가」: 'all' 이면 모든 한글 글자 */
export const canMake = (ch, tier, scope) => (scope === 'all' ? isSyl(ch) : canBuild(ch, tier));
export function planWord(word, tier, o = {}) {
  const scope = cleanScope(o && o.scope);
  const info = wordInfo(word), parts = splitWord(word), long = info.n >= LONG_N && parts.length >= 2;
  let at = 0;
  const chunks = parts.map((text, i) => { const si = [...text].map((_, k) => at + k); at += text.length; return { i, text, si, blank: false, key: false }; });
  const buildable = c => c.si.filter(si => canMake(info.syl[si].ch, tier, scope)).length;
  if (!long) chunks.forEach(c => { c.blank = true; });
  else if (scope !== 'level') {
    /* 덩어리 전부·모든 글자: 만들 글자가 있는 덩어리 전부(핵심 = 그중 가장 뒤) */
    const picks = chunks.filter(c => buildable(c) > 0).map(c => c.i);
    picks.forEach(i => { chunks[i].blank = true; });
    chunks[picks.length ? picks[picks.length - 1] : chunks.length - 1].key = true;
  } else {
    /* 핵심 덩어리 = js/hangul-logic.js pickKeyChunks(있으면 그것) — 마지막 덩어리(음식 종류: 볶음밥·국·찌개·김치) 먼저,
       만들 글자가 없는 덩어리는 건너뛰고 뒤에서부터 쉬움 1 · 보통 2 · 어려움 전부. 핵심(key) = 고른 것 중 가장 뒤 */
    const picks = pickKeyChunks(chunks, tier, buildable);
    picks.forEach(i => { chunks[i].blank = true; });
    chunks[picks.length ? picks[picks.length - 1] : chunks.length - 1].key = true;
  }
  const act = [], pre = new Set();
  chunks.forEach(c => c.si.forEach(si => { if (c.blank && canMake(info.syl[si].ch, tier, scope)) act.push(si); else pre.add(si); }));
  act.sort((a, b) => a - b);
  return { word, info, chunks, long, act, pre, scope };
}

/** 낱말 목록: 활동 팀의 JMHangulWords 가 있으면 그것을, 없으면 위 WORDS 를 써요(기본 낱말 탭). */
export function allWords() {
  let list = [];
  try { const E = globalThis.JMHangulWords; if (E && typeof E.list === 'function') list = E.list().map(x => (typeof x === 'string' ? x : x && x.word)).filter(Boolean); } catch (e) { list = []; }
  if (!list.length) list = Object.keys(WORDS).sort((a, b) => a - b).flatMap(k => WORDS[k]);
  return [...new Set(list)].filter(wordAny);
}
/* 그림 더하기(급식 사진·과목 그림): { 낱말: 'URL' | '<svg…>' } — buildPages(o.pics) 가 채워요 */
let XPICS = {};
export function setPics(p) { XPICS = p && typeof p === 'object' ? { ...p } : {}; }
export function picOf(word) {
  const x = XPICS[word];
  try { const o = globalThis.HangulWordPics.resolve({ word, draw: 1, pic: typeof x === 'string' ? x : '' }); if (o.by === 'draw') return o.val; if (o.by === 'file') return `<img src="${esc(o.val)}" alt="${esc(word)}" loading="eager" decoding="sync">`; } catch (e) { /* 활동과 같은 그림(hangul/js/word-pics.js)이 없으면 아래 예전 그림 */ }
  if (typeof x === 'string' && x) return x.includes('<') ? x : `<img src="${esc(x)}" alt="${esc(word)}" loading="eager" decoding="sync">`;
  try { const E = globalThis.JMHangulWords; if (E && typeof E.pic === 'function') { const h = E.pic(word); if (typeof h === 'string' && h.includes('<') && !/글자 동그라미|data-fallback/.test(h)) return h; } } catch (e) { /* 아래 기본 그림 */ }
  if (PICS[word]) return PICS[word];
  const hue = hash(word) % 6, bg = ['#FFE9B8', '#DDF1FC', '#E3F6EF', '#FFEFE0', '#F0EAFB', '#FDECEC'][hue];
  return `<svg viewBox="0 0 120 120" role="img" aria-label="${esc(word)}" data-fallback="1"><circle cx="60" cy="60" r="44" fill="${bg}" stroke="#5B4636" stroke-width="3.5"/><text x="60" y="76" font-size="46" text-anchor="middle" fill="#5B4636" ${FONT}>${esc(word.charAt(0))}</text></svg>`;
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
const INK = '#2B2B2B', TRACE = '#C2C2C2', ANS = '#E5484D', PRE_INK = '#8E8E8E', PRE_BG = '#EFEFEF';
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
const RK = r => r.charAt(0);   // v2 → v, f2 → f (색·모양·이름)
/**
 * 글자 틀(정사각형 1:1) — S(mm) 한 변. 칸 위치는 layoutOf(세로·가로 FRAME_LAYOUT / 합성형 ㄱ자 FRAME_LAYOUT_M · 겹받침 f/f2) %.
 * o.cells = { c|v|v2|f|f2 : 'ink'(검정 글자) | 'ans'(빨강 정답) | 'trace'(연한 글자) | 'blank'(비움) | 'q'(문제 빈칸, 굵은 테두리) }
 *   (v2·f2 를 안 주면 v·f 와 같은 상태). 합성 모음은 가로 조각(ㅗㅜㅡ)을 v 칸에, 세로 조각(ㅏㅐㅓㅔㅣ)을 v2 칸에 써요.
 * o.marks: 칸 모서리에 ■●▲ · o.labels: 「자음」 글씨 · o.tint: 칸 색(기본 켬)
 */
export function frameSvg(o) {
  const d = jamoOf(o.ch), hasF = !!d.f, ori = d.ori, lay = layoutOf(ori, hasF, d.fp.length > 1);
  const S = o.S, u = S / 100, U = x => x / u, id = 'hsf' + (++FID);
  const sw = U(o.cut ? .8 : .6), part = { c: d.c, v: d.vp[0], v2: d.vp[1], f: d.fp[0], f2: d.fp[1] };
  let g = '', t = '';
  for (const r of ROLES) {
    const a = lay[r]; if (!a) continue;
    const [x, y, w, h] = a, R = ROLE[RK(r)], cs = o.cells || {}, st = cs[r] || (r.length > 1 ? cs[RK(r)] : null) || 'blank', q = st === 'q';
    g += `<rect class="cell" data-r="${r}" data-box="${x},${y},${w},${h}" x="${x}" y="${y}" width="${w}" height="${h}" fill="${q ? '#fff' : (o.tint === false ? '#fff' : R.fill)}" stroke="${q ? INK : '#5A5A5A'}" stroke-width="${n2(q ? U(1.3) : sw)}" ${q ? '' : `stroke-dasharray="${n2(U(2.4))} ${n2(U(1.5))}"`}/>`;
    const j = part[r] || '';
    const fs = Math.min(w * .92, h * .9) * (o.big || 1);
    if (j && (st === 'ink' || st === 'ans' || st === 'trace')) t += TXT(x + w / 2, y + h / 2 + fs * .03, fs, st === 'ink' ? INK : st === 'ans' ? ANS : TRACE, j, `data-j="${j}"`);
    if (o.marks !== false) {
      const ms = Math.min(U(o.S >= 40 ? 3.6 : 3), Math.min(w, h) * .3), mx = x + U(1.5), my = y + U(1.5);
      t += markShape(RK(r), mx, my, ms, R.ink);
      if (o.labels && r.length === 1 && w >= U(15) && h >= U(10)) t += `<text x="${n2(mx + ms + U(1))}" y="${n2(my + ms / 2)}" font-size="${n2(U(3.4))}" fill="#555" dominant-baseline="central" ${FONT}>${R.name}</text>`;
    }
  }
  return `<svg class="hs-fr" data-o="${ori}" data-hf="${hasF ? 1 : 0}" width="${mmv(S)}" height="${mmv(S)}" viewBox="0 0 100 100" role="img" aria-label="${esc(d.c + d.v + d.f)} 글자 틀">
<defs><clipPath id="${id}"><rect width="100" height="100" rx="${n2(U(2.6))}"/></clipPath></defs><g clip-path="url(#${id})">${g}</g>${t}
<rect class="outer" x="${n2(U(.55))}" y="${n2(U(.55))}" width="${n2(100 - U(1.1))}" height="${n2(100 - U(1.1))}" rx="${n2(U(2.4))}" fill="none" stroke="${INK}" stroke-width="${n2(U(1.1))}"/></svg>`;
}
/** 완성 글자(나누지 않은 흰 정사각 칸). o.pre = 「미리 채워진 글자」(회색 글자·회색 바탕, 학생이 만들지 않아요) */
export function glyphSvg(ch, S, o = {}) {
  const u = S / 100, U = x => x / u, pre = !!o.pre;
  return `<svg class="hs-gl${pre ? ' hs-pre' : ''}" width="${mmv(S)}" height="${mmv(S)}" viewBox="0 0 100 100" role="img" aria-label="${esc(ch)}${pre ? ' (미리 채운 글자)' : ''}"><rect x="${n2(U(.5))}" y="${n2(U(.5))}" width="${n2(100 - U(1))}" height="${n2(100 - U(1))}" rx="${n2(U(3))}" fill="${pre ? PRE_BG : '#fff'}" stroke="${pre ? '#B5B5B5' : INK}" stroke-width="${n2(U(pre ? .7 : 1))}"/>${o.blank ? '' : TXT(50, 52, 78, pre ? PRE_INK : (o.fill || INK), ch)}</svg>`;
}
/**
 * 조각 카드(자모 하나). cut=true 면 굵은 점선 오리기선. w×h mm.
 * o.snd = 소리값 글씨, o.label = 「자음」 글씨, o.state = ink|ans|trace|blank, o.ring = 정답 동그라미
 */
export function pieceSvg(o) {
  const W = o.w, H = o.h == null ? o.w : o.h, u = W / 100, U = x => x / u, VH = H / u, rk = RK(o.r), R = ROLE[rk];
  const sw = U(o.cut === false ? .5 : .85), pad = sw / 2;
  const ms = U(Math.min(3.4, W * .15)), top = U(1.5) + ms + U(.8);
  const st = o.state || 'ink';
  const area = VH - top - (o.snd ? U(4.6) : U(1));
  const wide = o.j && (VOW_X.includes(o.j) || FIN_X.includes(o.j) || DBL.includes(o.j)) ? .66 : .74;
  const fs = Math.max(8, Math.min(100 * wide, area * 1.02));
  let s = `<rect class="pc" x="${n2(pad)}" y="${n2(pad)}" width="${n2(100 - sw)}" height="${n2(VH - sw)}" rx="${n2(U(2.2))}" fill="${o.tint === false ? '#fff' : R.fill}" stroke="#444" stroke-width="${n2(sw)}" ${o.cut === false ? '' : `stroke-dasharray="${n2(U(2.6))} ${n2(U(1.6))}"`}/>`;
  s += markShape(rk, U(1.8), U(1.6), ms, R.ink);
  if (o.label && W >= 22) s += `<text x="${n2(U(1.8) + ms + U(1))}" y="${n2(U(1.6) + ms / 2)}" font-size="${n2(U(3.4))}" fill="#555" dominant-baseline="central" ${FONT}>${R.name}</text>`;
  if (st !== 'blank') s += TXT(50, top + area / 2 + fs * .03, fs, st === 'ink' ? INK : st === 'ans' ? ANS : TRACE, o.j, `data-j="${o.j}"`);
  if (o.snd) s += `<text x="50" y="${n2(VH - U(3))}" font-size="${n2(U(3.8))}" fill="#666" text-anchor="middle" dominant-baseline="central" ${FONT}>${esc(o.snd)}</text>`;
  if (o.ring) s += `<ellipse cx="50" cy="${n2(VH / 2)}" rx="${n2(50 - U(.2))}" ry="${n2(VH / 2 - U(.2))}" fill="none" stroke="${ANS}" stroke-width="${n2(U(1.3))}"/>`;
  return `<svg class="hs-pc" data-r="${rk}" data-j="${esc(o.j || '')}" width="${mmv(W)}" height="${mmv(H)}" viewBox="0 0 100 ${n2(VH)}" role="img" aria-label="${R.name} ${esc(o.j || '')}">${s}</svg>`;
}
/** 동그라미 칩(오려 쓰는 것) */
function chipSvg(d, cut = true) {
  const u = d / 100;
  return `<svg class="hs-chip" width="${mmv(d)}" height="${mmv(d)}" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${n2(50 - .55 / u)}" fill="#FFF3C4" stroke="#444" stroke-width="${n2(.85 / u)}" ${cut ? `stroke-dasharray="${n2(2.4 / u)} ${n2(1.5 / u)}"` : ''}/></svg>`;
}
const SCISSORS = '<svg class="sc" viewBox="0 0 24 24" aria-hidden="true">' + HOW.cut[0] + '</svg>';
const picBox = (word, S, cls = '') => `<span class="hs-pic ${cls}" style="width:${mmv(S)};height:${mmv(S)}">${picOf(word)}</span>`;
const fitFont = (word, wMm, hMm) => Math.min(hMm * .8, wMm / (String(word).length * 1.04));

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

/* ===== 긴 낱말: 덩어리 줄 배치 · 쪽 나누기 =====
 * 덩어리 하나 = 점선 상자(안쪽 여백 CK_PAD) + 번호. 한 줄(모든 덩어리 나란히) 또는 덩어리마다 한 줄 중 틀이 큰 쪽.
 * 틀 한 변이 MIN_SIDE(22mm, A4 기준) 아래면 덩어리를 나누어 다음 쪽으로 넘겨요. */
export const MIN_SIDE = 22;
const CK_PAD = 2, CK_GAP = 4, CK_RGAP = 3;
export function chunkFit(lens, W, H, cap) {
  H -= 2; /* 덩어리 번호표 자리(위 2mm) */
  const n = lens.reduce((a, b) => a + b, 0), k = lens.length, mx = Math.max(...lens);
  const a = Math.min(cap, (W - (k - 1) * CK_GAP - k * 2 * CK_PAD) / n, H - 2 * CK_PAD);
  const b = Math.min(cap, (W - 2 * CK_PAD) / mx, (H - (k - 1) * CK_RGAP - k * 2 * CK_PAD) / k);
  const mode = k === 1 || a >= b ? 'row' : 'rows', side = Math.floor(Math.max(a, b) * 10) / 10;
  const lines = mode === 'row' ? 1 : k;
  return { mode, side, lines, h: 2 + lines * (side + 2 * CK_PAD) + (lines - 1) * CK_RGAP };
}
/** 덩어리 길이 목록을 p 개의 이어진 묶음으로(가장 긴 묶음이 가장 짧게) */
function balance(lens, p) {
  const k = lens.length; if (p >= k) return lens.map((_, i) => [i]);
  const pre = [0]; lens.forEach(l => pre.push(pre[pre.length - 1] + l));
  const best = Array.from({ length: p + 1 }, () => new Array(k + 1).fill(Infinity)), cut = Array.from({ length: p + 1 }, () => new Array(k + 1).fill(0));
  best[0][0] = 0;
  for (let g = 1; g <= p; g++) for (let i = 1; i <= k; i++) for (let j = g - 1; j < i; j++) { const v = Math.max(best[g - 1][j], pre[i] - pre[j]); if (v < best[g][i]) { best[g][i] = v; cut[g][i] = j; } }
  const out = []; let i = k;
  for (let g = p; g >= 1; g--) { const j = cut[g][i]; out.unshift(Array.from({ length: i - j }, (_, x) => j + x)); i = j; }
  return out;
}
/** 덩어리 묶음(쪽) 나누기: 틀 한 변 ≥ min 이 되는 가장 적은 쪽 수. maxAct(만들 글자 수 상한)도 지켜요 */
export function chunkPages(plan, W, H, cap, o = {}) {
  const min = o.min || MIN_SIDE, idx = plan.chunks.map((_, i) => i), use = o.only ? idx.filter(o.only) : idx;
  if (!use.length) return [];
  const lens = use.map(i => plan.chunks[i].si.length);
  const actOf = g => g.reduce((a, gi) => a + plan.chunks[use[gi]].si.filter(si => !plan.pre.has(si)).length, 0);
  for (let p = 1; p <= use.length; p++) {
    const groups = balance(lens, p), fits = groups.map(g => chunkFit(g.map(i => lens[i]), W, H, cap));
    if ((fits.every(f => f.side >= min) && (!o.maxAct || groups.every(g => actOf(g) <= o.maxAct))) || p === use.length)
      return groups.map((g, i) => ({ chunks: g.map(gi => use[gi]), fit: fits[i] }));
  }
  return [];
}
/** 덩어리 상자 줄들(HTML). mk(si, side) = 그 글자의 틀/미리 채운 글자 */
function chunkHtml(plan, page, mk) {
  const { fit } = page, lines = fit.mode === 'row' ? [page.chunks] : page.chunks.map(c => [c]);
  return `<div class="hs-ckwrap ${fit.mode}" style="gap:${mmv(CK_RGAP)}">${lines.map(line => `<div class="hs-ckline" style="gap:${mmv(CK_GAP)}">${line.map(ci => {
    const c = plan.chunks[ci];
    return `<div class="hs-chunk${c.blank ? ' on' : ''}${c.key ? ' key' : ''}" data-ck="${ci + 1}"><span class="hs-ckno">${ci + 1}</span><div class="hs-frow">${c.si.map(si => mk(si, fit.side)).join('')}</div></div>`;
  }).join('')}</div>`).join('')}</div>`;
}

/* 틀 칸 상태: 수준·정답에 따라 */
function cellStates(info, si, ctx, kind = 'paste') {
  const cs = {}, s = info.syl[si];
  for (const c of s.cells) cs[c.r] = ans(ctx) ? 'ans' : (kind === 'trace' ? 'trace' : 'blank');
  return cs;
}
const tierShow = ctx => ({ labels: ctx.tier !== 'hard', trace: ctx.tier === 'easy' });
/** 글자 하나: 학생이 만드는 글자면 틀, 아니면 회색 「미리 채워진 글자」 */
function sylBox(plan, si, S, ctx, o = {}) {
  const s = plan.info.syl[si], sh = tierShow(ctx);
  if (plan.pre.has(si)) return glyphSvg(s.ch, S, { pre: true });
  return frameSvg({ ch: s.ch, S, cells: o.cells || cellStates(plan.info, si, ctx, o.kind || 'paste'), marks: true, labels: o.labels != null ? o.labels : sh.labels && S >= 24 });
}

function strip(frames, F) {
  const rows = rowsOf(frames, F.per);
  return `<div class="hs-frows">${rows.map(r => `<div class="hs-frow">${r.join('')}</div>`).join('')}</div>`;
}

/* 낱말 꼬리표(그림 옆 낱말 글자): 쉬움·보통은 보여 주고, 어려움은 쓰는 칸. 긴 낱말은 늘 크게 한 줄(덩어리 경계 표시) */
function nameSpans(plan, cur) {
  if (!plan || !plan.long) return esc(plan ? plan.word : '');
  return plan.chunks.map((c, i) => `<span class="hs-wseg${cur && !cur.includes(i) ? ' dim' : ''}${c.blank ? ' on' : ''}">${esc(c.text)}</span>`).join('');
}
function wordLabel(info, ctx, w, h, plan, cur) {
  const long = plan && plan.long, k = long ? plan.chunks.length : 1;
  const fs = Math.min(h * .74 * .8, w / ((info.n + (k - 1) * .55) * 1.04));
  const extra = plan && plan.pre.size ? ` · 회색 글자 ${plan.pre.size}개는 채워져 있어요` : '';
  const tag = `<span class="hs-wtag">${info.n}글자${long ? ` · 덩어리 ${k}개` : info.hasF ? ' · 받침 있어요' : ''}${extra}</span>`;
  if (ctx.tier === 'hard' && !ans(ctx) && !long) return `<div class="hs-wl" style="width:${mmv(w)};height:${mmv(h)}"><span class="hs-wbox" style="height:${mmv(h * .74)}"></span>${tag}</div>`;
  return `<div class="hs-wl" style="width:${mmv(w)};height:${mmv(h)}"><span class="hs-wtxt${ans(ctx) && ctx.tier === 'hard' && !long ? ' ans' : ''}${long ? ' long' : ''}" style="font-size:${mmv(fs)};height:${mmv(h * .74)}">${nameSpans(plan || { word: info.word }, cur)}</span>${tag}</div>`;
}
/** 그림 자리: 세로 = 위 띠, 가로 = 왼쪽 칸(긴 낱말은 가로에서도 위 띠 — 이름을 크게 한 줄로) */
function picMode(ctx, info, ps) {
  const land = isLand(ctx);
  if (land && info.n >= LONG_N) return { strip: true, psz: 30 };
  return { strip: !land, psz: ps || (land ? 44 : 30) };
}
function mainBox(ctx, info, ps) { const B = body(ctx), pm = picMode(ctx, info, ps); return pm.strip ? { w: B.w, h: B.h - pm.psz - 3 } : { w: B.w - pm.psz - 5, h: B.h }; }
function withPic(ctx, info, mainFn, ps, plan, cur) {
  const B = body(ctx), pm = picMode(ctx, info, ps), m = mainBox(ctx, info, ps), psz = pm.psz;
  if (!pm.strip) return `<div class="hs-split land"><div class="hs-side" style="width:${mmv(psz)}">${picBox(info.word, psz)}${wordLabel(info, ctx, psz, 26, plan, cur)}</div><div class="hs-main" style="width:${mmv(m.w)};height:${mmv(m.h)}">${mainFn(m)}</div></div>`;
  return `<div class="hs-split"><div class="hs-strip" style="height:${mmv(psz)}">${picBox(info.word, psz)}${wordLabel(info, ctx, B.w - psz - 4, psz, plan, cur)}</div><div class="hs-main" style="width:${mmv(m.w)};height:${mmv(m.h)}">${mainFn(m)}</div></div>`;
}
const cutHead = (txt = '선을 따라 오려서 붙여요') => `<div class="hs-cuth">${SCISSORS}<span>${txt}</span></div>`;
const roleHead = (r, n, extra = '', title) => { const R = ROLE[r]; return `<div class="hs-sh r-${r}"><svg viewBox="0 0 10 10" width="5.5mm" height="5.5mm" aria-hidden="true">${markShape(r, .5, .5, 9, R.ink)}</svg><b>${esc(title || R.name)}</b><span>${n}개 · ${r === 'c' ? '하늘색 ■' : r === 'v' ? '분홍 ●' : '연두 ▲'}${extra}</span></div>`; };
const noneNote = (plan, ctx) => `<div class="hs-none-note">이 수준(${TIERS.find(t => t.k === ctx.tier).name})에서는 「${esc(plan.word)}」에 직접 만들 글자가 없어요. 회색 글자는 미리 채워져 있어요 — 보통·어려움에서 만들어요.</div>`;

/* distractors — 그 수준의 자모 안에서만 */
function distract(info, r, k, seed, avoid = [], tier = 'hard', only) {
  r = RK(r);
  const pool = (TIER_SET[tier] || TIER_SET.hard)[r];
  const src = only ? info.pieces.filter(p => only.includes(p.si)) : info.pieces;
  const have = new Set(src.filter(p => RK(p.r) === r).map(p => p.j));
  const base = src.filter(p => RK(p.r) === r).map(p => p.j);
  let cand = [];
  for (const j of base) for (const d of (DIS[j] || [])) if (pool.includes(d) && !have.has(d) && !avoid.includes(d) && !cand.includes(d)) cand.push(d);
  if (r === 'f' && !base.length) cand = FIN_OK.slice();
  for (const d of pool) if (!have.has(d) && !avoid.includes(d) && !cand.includes(d)) cand.push(d);
  return shuffle(cand, seed, false).slice(0, k);
}

/* ====================================================================
 * ① 자모 카드 오려 쓰기 (쉬움: 필요한 기본 자모 · 보통: + 쌍자음 5·ㅐㅒㅔㅖ · 어려움: + 이중모음 11·겹받침 11·그 밖의 받침)
 * ==================================================================== */
export function cardSections(ctx) {
  const easy = ctx.tier === 'easy', CS = cardSet(ctx.scope === 'all' ? 'hard' : ctx.tier);   /* 모든 글자: 쌍자음·이중모음·겹받침 조각까지 */
  if (easy) {
    const need = { c: [], v: [], f: [] };
    for (const w of ctx.words) { const p = planOf(ctx, w); for (const q of p.info.pieces) if (!p.pre.has(q.si) && !need[RK(q.r)].includes(q.j)) need[RK(q.r)].push(q.j); }
    const ord = ctx.scope === 'all' ? { c: CONS_OK.concat(DBL), v: VOW_OK.concat(VOW_N), f: FIN_ONE } : { c: CONS_OK, v: VOW_OK, f: FIN_OK };
    let secs = ['c', 'v', 'f'].map(r => ({ r, items: ord[r].filter(j => need[r].includes(j)) })).filter(s => s.items.length);
    if (!secs.length) secs = [{ r: 'c', items: ['ㅇ', 'ㄱ'] }, { r: 'v', items: ['ㅏ', 'ㅣ'] }];
    return secs;
  }
  return ['c', 'v', 'f'].flatMap(r => CS[r].map(s => ({ r, items: s.items.slice(), title: s.title })));
}
function sCards(ctx) {
  const land = isLand(ctx), B = body(ctx), easy = ctx.tier === 'easy', hard = ctx.tier === 'hard';
  const cols = easy ? (land ? 6 : 4) : (land ? 8 : 5), gap = 2, hd = 7;
  const cw = (B.w - (cols - 1) * gap) / cols;
  const secs = cardSections(ctx);
  if (hard) secs.forEach(s => { while (s.items.length % cols) s.items.push(null); });
  const rowsBy = secs.map(s => ({ ...s, rows: rowsOf(s.items, cols) }));
  let ch;
  if (easy) ch = Math.min(cw * .95, land ? 31 : 40);
  else { const tr = rowsBy.reduce((a, s) => a + s.rows.length, 0), avail = B.h - rowsBy.length * (hd + 1.5); ch = Math.min(cw * .95, Math.max(land ? 21 : 26, avail / tr - gap)); }
  const rowH = ch + gap;
  const pages = []; let cur = '', used = 0;
  const flush = () => { if (cur) pages.push(`<div class="hs-cards">${cur}</div>`); cur = ''; used = 0; };
  for (const s of rowsBy) {
    let first = true;
    for (const row of s.rows) {
      const need = rowH + (first ? hd + 1.5 : 0);
      if (used + need > B.h + .01) { flush(); first = true; }
      if (first) { cur += roleHead(s.r, s.items.filter(Boolean).length, hard && s.items.includes(null) ? ' · 빈 카드는 직접 써요' : '', s.title); used += hd + 1.5; first = false; }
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
 * ② 글자 틀 판  (낱말 하나 = 한 쪽. 긴 낱말은 덩어리마다 줄 바꿈, 틀이 22mm 아래면 쪽을 나눠요)
 * ==================================================================== */
function legendFrames(ctx, S, withM) {
  const items = [['아', '세로 모음', '받침 없음'], ['우', '가로 모음', '받침 없음'], ['감', '세로 모음', '받침 있음'], ['곰', '가로 모음', '받침 있음']].concat(withM ? [['과', 'ㄱ자 모음', 'ㅗ+ㅏ']] : []);
  return `<div class="hs-legend"><b>글자 틀 ${items.length}가지</b>${items.map(([ch, a, b]) => `<figure>${frameSvg({ ch, S, cells: { c: 'blank', v: 'blank', f: 'blank' }, marks: true, labels: false })}<figcaption>${a}<br>${b}</figcaption></figure>`).join('')}</div>`;
}
function sFrames(ctx) {
  return ctx.words.flatMap(w => {
    const plan = planOf(ctx, w), info = plan.info, land = isLand(ctx), sh = tierShow(ctx), m = mainBox(ctx, info);
    const withM = info.syl.some(s => s.ori === 'm'), legS = land ? 20 : 22, legH = legS + 12, kind = sh.trace ? 'trace' : 'paste';
    const note = plan.act.length ? '' : noneNote(plan, ctx);
    if (!plan.long) {
      return [{ word: w, body: withPic(ctx, info, mm => {
        const F = fitFrames(info.n, mm.w, mm.h - legH - 14 - (note ? 12 : 0), land ? 56 : 80);
        const frames = info.syl.map((s, i) => sylBox(plan, i, F.side, ctx, { kind, labels: sh.labels }));
        return `<div class="hs-hint">${how('paste', 'say')}<span class="arrow">→ 이쪽으로 읽어요</span></div>${note}${strip(frames, F)}${legendFrames(ctx, legS, withM)}`;
      }, null, plan) }];
    }
    const showLeg = withM, H = m.h - 8.5 - (showLeg ? legH : 0) - (note ? 12 : 0);
    const pages = chunkPages(plan, m.w, H, land ? 52 : 62);
    return pages.map((pg, pi) => ({
      word: w + (pages.length > 1 ? ` (${pi + 1}/${pages.length})` : ''), chunkPage: { i: pi, n: pages.length, side: pg.fit.side, mode: pg.fit.mode, chunks: pg.chunks },
      body: withPic(ctx, info, () => `<div class="hs-hint">${how('paste', 'say')}<span class="arrow">덩어리마다 → 이쪽으로 읽어요${pages.length > 1 ? ` · ${pi + 1}/${pages.length}쪽` : ''}</span></div>${note}${chunkHtml(plan, pg, (si, S) => sylBox(plan, si, S, ctx, { kind }))}${showLeg ? legendFrames(ctx, legS, true) : ''}`, null, plan, pages.length > 1 ? pg.chunks : null)
    }));
  });
}

/* ====================================================================
 * ③ 그림 낱말 따라 만들기  (그림 + 빈 틀 줄 + 오려 붙일 조각 줄 — 만드는 글자의 조각만)
 * ==================================================================== */
function pieceList(plan, ctx, only) {
  const info = plan.info, act = only || plan.act, seed = hash(info.word + ctx.tier + 'p' + act.join());
  let list = info.pieces.filter(p => act.includes(p.si)).map(p => ({ ...p, ok: true }));
  if (!list.length) return list;
  const add = (r, k) => distract(info, r, k, seed + r.charCodeAt(0), [], ctx.tier, act).forEach(j => list.push({ r, j, ok: false }));
  if (ctx.tier === 'normal') { add('c', 1); add('v', 1); }
  if (ctx.tier === 'hard') { add('c', 2); add('v', 2); add('f', 1); }
  return shuffle(list, seed);
}
function makeBody(plan, ctx, m, page) {
  const info = plan.info, land = isLand(ctx), sh = tierShow(ctx);
  const act = page ? plan.act.filter(si => page.chunks.some(ci => plan.chunks[ci].si.includes(si))) : plan.act;
  const list = pieceList(plan, ctx, act), pmin = list.length > 14 ? 13 : ctx.tier === 'easy' ? 22 : 19;
  const note = act.length ? '' : noneNote(plan, ctx);
  if (page) {
    const P = packPieces(Math.max(1, list.length), m.w, m.h - page.fit.h - 8 - 10, 2, 30, 9);
    const pcs = list.map(p => pieceSvg({ r: p.r, j: p.j, w: P ? P.p : 10, h: P ? P.p : 10, label: P && P.p >= 22 && sh.labels, ring: ans(ctx) && p.ok }));
    return `${note}${chunkHtml(plan, page, (si, S) => sylBox(plan, si, S, ctx))}${list.length ? cutHead() + `<div class="hs-pieces" style="gap:2mm">${pcs.join('')}</div>` : ''}`;
  }
  let best = null;
  for (let hf = m.h - 20; hf >= 30 && !best; hf -= 2) {
    const F = fitFrames(info.n, m.w, hf, land ? 58 : 62), used = F.rows * F.side, hp = m.h - used - 8 - 8;
    const P = packPieces(Math.max(1, list.length), m.w, hp, 2, 30, 10);
    if (P && P.p >= pmin) best = { F, P };
  }
  if (!best) { const F = fitFrames(info.n, m.w, 34, 62); best = { F, P: packPieces(Math.max(1, list.length), m.w, m.h - F.rows * F.side - 14, 2, 30, 8) || { p: 8 } }; }
  const { F, P } = best;
  const frames = info.syl.map((s, i) => sylBox(plan, i, F.side, ctx));
  const pcs = list.map(p => pieceSvg({ r: p.r, j: p.j, w: P.p, h: P.p, label: P.p >= 22 && sh.labels, ring: ans(ctx) && p.ok }));
  return `${note}${strip(frames, F)}${list.length ? cutHead() + `<div class="hs-pieces" style="gap:2mm">${pcs.join('')}</div>` : ''}`;
}
function sMake(ctx) {
  return ctx.words.flatMap(w => {
    const plan = planOf(ctx, w), info = plan.info, land = isLand(ctx), m = mainBox(ctx, info);
    if (!plan.long) return [{ word: w, body: withPic(ctx, info, mm => makeBody(plan, ctx, mm, null), null, plan) }];
    /* 긴 낱말: 틀 줄은 몸통의 절반까지, 한 쪽에 만드는 글자 4개까지(조각이 너무 작아지지 않게) */
    let pages = chunkPages(plan, m.w, m.h * .5, land ? 44 : 50, { maxAct: 4 });
    const actIn = pg => pg.chunks.some(ci => plan.chunks[ci].si.some(si => !plan.pre.has(si)));
    if (pages.some(actIn)) pages = pages.filter(actIn); /* 만들 글자가 없는 쪽은 빼요(글자 틀 판에서 전체를 봐요) */
    return pages.map((pg, pi) => ({ word: w + (pages.length > 1 ? ` (${pi + 1}/${pages.length})` : ''), chunkPage: { i: pi, n: pages.length, side: pg.fit.side, chunks: pg.chunks },
      body: withPic(ctx, info, mm => makeBody(plan, ctx, mm, pg), null, plan, pages.length > 1 ? pg.chunks : null) }));
  });
}

/* ====================================================================
 * ④ 소리 상자  (칸 하나 = 소리 하나 — 만드는 글자만, 한 쪽에 6줄(가로 4줄)까지)
 * ==================================================================== */
const soundOf = (s, r) => (r === 'c' ? (s.c === 'ㅇ' ? '' : SND[s.c]) : r === 'v' ? SND[s.v] : SND_F[s.f]);
function sSound(ctx) {
  return ctx.words.flatMap(w => {
    const plan = planOf(ctx, w), info = plan.info, land = isLand(ctx), tier = ctx.tier;
    const per = land ? 4 : 6, groups = plan.act.length ? rowsOf(plan.act, per) : [[]];
    return groups.map((sis, gi) => ({
      word: w + (groups.length > 1 ? ` (${gi + 1}/${groups.length})` : ''), body: withPic(ctx, info, m => {
        if (!sis.length) return noneNote(plan, ctx);
        const sounded = sis.reduce((a, si) => a + (info.syl[si].c === 'ㅇ' ? 1 : 2) + (info.syl[si].f ? 1 : 0), 0);
        const nChip = Math.min(14, sounded + 2), cd = land ? 10 : 12;
        const chipH = 6 + Math.ceil(nChip / Math.max(1, Math.floor((m.w + 2) / (cd + 2)))) * (cd + 2) + 2;
        const rowsH = m.h - chipH - 4 - 6.5 - 6, gap = 2.2, rowH = Math.min(31, (rowsH - (sis.length - 1) * gap) / sis.length);
        const left = tier === 'hard' ? 10 : rowH + 12, right = tier === 'hard' ? rowH + 4 : 0;
        const nb = 3, bw = Math.min(rowH * 1.18, (m.w - left - right - 4 - (nb - 1) * 3) / nb), bh = rowH - 1;
        const rowsHtml = sis.map(i => {
          const s = info.syl[i];
          const whole = [{ r: 'c', j: s.c }, { r: 'v', j: s.v }].concat(s.f ? [{ r: 'f', j: s.f }] : []);   /* 소리 하나 = 자모 하나(합성 모음·겹받침도 소리 하나) */
          const roles = tier === 'hard' ? ['c', 'v', 'f'] : whole.map(c => c.r);
          const boxes = roles.map(r => {
            const has = whole.find(c => c.r === r), j = has ? has.j : '', silent = r === 'c' && j === 'ㅇ';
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
        return `<div class="hs-hint">${how('chip', 'say')}<span class="arrow">소리가 나는 칸에만 칩을 놓아요${groups.length > 1 ? ` · ${gi + 1}/${groups.length}쪽` : ''}</span></div><div class="hs-sbrows" style="gap:${mmv(gap)}">${rowsHtml}</div>${cutHead('동그라미 칩을 오려요')}<div class="hs-pieces" style="gap:2mm">${chips}</div>`;
      }, land ? 42 : 28, plan)
    }));
  });
}

/* ====================================================================
 * ⑤ 글자 쪼개고 붙이기  (완성 글자 → 쪼개진 조각 → 다시 붙이기 칸 — 만드는 글자만, 한 쪽 6개(가로 4개)까지)
 * ==================================================================== */
function sSplit(ctx) {
  return ctx.words.flatMap(w => {
    const plan = planOf(ctx, w), info = plan.info, land = isLand(ctx), tier = ctx.tier, sh = tierShow(ctx);
    const piecesOf = (s, si) => {
      let l = s.cells.map(c => ({ ...c, ok: true }));
      if (tier === 'hard') { const r = ['c', 'v'][hash(info.word + si) % 2]; distract({ pieces: s.cells }, r, 1, hash(info.word + 'x' + si), [], tier).forEach(j => l.push({ r, j, ok: false })); }
      return tier === 'easy' ? l : shuffle(l, hash(info.word + si + tier));
    };
    const per = land ? 4 : 6, groups = plan.act.length ? rowsOf(plan.act, per) : [[]];
    return groups.map((sis, gi) => {
      const lists = sis.map(si => piecesOf(info.syl[si], si)), kmax = Math.max(1, ...lists.map(l => l.length));
      return {
        word: w + (groups.length > 1 ? ` (${gi + 1}/${groups.length})` : ''), body: withPic(ctx, info, m => {
          if (!sis.length) return noneNote(plan, ctx);
          let best = null;
          for (const cols of sis.length > 1 ? [1, 2] : [1]) {
            const rows = Math.ceil(sis.length / cols), colW = (m.w - (cols - 1) * 6) / cols, rowH = (m.h - (rows - 1) * 3 - 8) / rows;
            const t = Math.min(rowH * .94, 44, (colW - 4 - (kmax - 1) * 1.4) / (2.75 + .62 * kmax));
            if (!best || t > best.t) best = { cols, rows, t, colW };
          }
          const t = best.t, pc = t * .62;
          const arw = `<svg class="hs-arw" viewBox="0 0 24 12" style="width:${mmv(t * .32)}" aria-hidden="true"><path d="M2 6h17M14 1.5L20 6l-6 4.5" fill="none" stroke="#555" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
          const items = sis.map((si, k) => { const s = info.syl[si]; return `<div class="hs-srow" style="width:${mmv(best.colW)}">${glyphSvg(s.ch, t)}${arw}
          <span class="hs-spcs" style="gap:1.4mm">${lists[k].map(p => pieceSvg({ r: p.r, j: p.j, w: pc, h: pc, label: pc >= 22, ring: ans(ctx) && p.ok })).join('')}</span>${arw}
          ${frameSvg({ ch: s.ch, S: t, cells: cellStates(info, si, ctx), marks: true, labels: sh.labels && t >= 34 })}</div>`; }).join('');
          return `<div class="hs-hint">${how('cut', 'paste')}<span class="arrow">글자를 쪼갠 조각을 오려서 다시 붙여요${groups.length > 1 ? ` · ${gi + 1}/${groups.length}쪽` : ''}</span></div><div class="hs-srows cols${best.cols}" style="gap:3mm ${mmv(6)}">${items}</div>`;
        }, null, plan)
      };
    });
  });
}

/* ====================================================================
 * ⑥ 짝 맞추기  (그림 ↔ 글자 카드)
 * ==================================================================== */
const MATCH_K = { easy: 3, normal: 4, hard: 5 };
function nearWord(word, seed, avoid, tier = 'hard') {
  const list = [...word], out = [], T = TIER_SET[tier] || TIER_SET.hard;
  list.forEach((ch, i) => { const d = decompose(ch); for (const [r, j] of [['c', d.c], ['v', d.v]]) for (const x of (DIS[j] || [])) { const nd = { ...d, [r]: x }; if (T[r].includes(x) || (r === 'c' ? CHO : JUNG).includes(x)) { const nw = list.map((q, k) => k === i ? compose(nd.c, nd.v, nd.f) : q).join(''); if (nw !== word && !avoid.includes(nw) && wordAny(nw) && !out.includes(nw)) out.push(nw); } } });
  return out.length ? shuffle(out, seed, false)[0] : null;
}
function matchGroups(ctx) {
  const k = MATCH_K[ctx.tier], sel = ctx.words.length ? ctx.words.slice() : WORD_TIERS[ctx.tier].slice();
  const groups = [];
  for (let i = 0; i < sel.length; i += k) {
    const g = sel.slice(i, i + k);
    for (const x of shuffle(sel.concat(WORD_TIERS[ctx.tier], WORD_TIERS.normal, WORD_TIERS.easy), hash(sel.join()), false)) { if (g.length >= k) break; if (!g.includes(x)) g.push(x); }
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
      const fsCap = Math.min(...g.filter(w => w.length <= 6).map(w => fitFont(w, colw - 8, rh * .8)).concat([rh * .64]));
      const right = order.map(i => { const w = g[i], fs = Math.min(fsCap, fitFont(w, colw - 8, rh * .8)); return `<div class="hs-mc w" style="height:${mmv(rh)}"><i class="dot l"></i><span class="wt" style="font-size:${mmv(fs)}">${esc(w)}</span></div>`; }).join('');
      const lines = ans(ctx) ? `<svg class="hs-links" viewBox="0 0 100 100" preserveAspectRatio="none">${g.map((_, i) => `<line x1="0" y1="${ys(i)}" x2="100" y2="${ys(order.indexOf(i))}" stroke="${ANS}" stroke-width="3.4" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`).join('')}</svg>` : '';
      return { body: `<div class="hs-hint">${how('line', 'say')}<span class="arrow">그림과 글자를 선으로 이어요</span></div><div class="hs-match" style="height:${mmv(B.h - 7)}"><div class="col L" style="width:${mmv(colw)};gap:${mmv(gap)}">${left}</div><div class="mid">${lines}</div><div class="col R" style="width:${mmv(colw)};gap:${mmv(gap)}">${right}</div></div>`, group: g };
    }
    /* 어려움: 오려 붙이기 — 그림 옆 빈 칸에 글자 카드를 붙여요(방해 카드 1장) */
    const extra = nearWord(g[0], seed, g, tier) || nearWord(g[k - 1], seed + 1, g, tier), cards = shuffle(g.concat(extra ? [extra] : []), seed + 7, false);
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
 *   긴 낱말(급식 이름)은 덩어리로 나누어 문항에 써요(그림은 원래 낱말의 그림) — 틀이 작아져 깨지지 않게.
 * ==================================================================== */
export const EVAL_PLAN = { easy: ['choose', 'choose', 'b1', 'b1', 'b1', 'b2'], normal: ['choose', 'b1', 'b1', 'b2', 'b2', 'fill'], hard: ['choose', 'b2', 'b2', 'fill', 'fill'] };
const EVAL_CHOICES = { easy: 2, normal: 3, hard: 3 };
export function evalWords(ctx) {
  const plan = EVAL_PLAN[ctx.tier], maxN = isLand(ctx) ? 4 : 6, seed = hash(ctx.words.join() + ctx.tier);
  const sel = [];
  for (const w of ctx.words) {
    if (w.length <= maxN) { if (!sel.includes(w)) sel.push(w); continue; }
    const p = planOf(ctx, w);
    /* 긴 낱말 → 만들 글자가 있는 덩어리(핵심 덩어리 먼저) */
    const cs = p.chunks.filter(c => c.si.some(si => canX(p.info.syl[si].ch, ctx))).sort((a, b) => (b.key - a.key) || (b.blank - a.blank));
    for (const c of cs) if (!sel.includes(c.text)) { sel.push(c.text); ctx.picAlias[c.text] = ctx.picAlias[c.text] || w; }
  }
  const okSel = sel.filter(w => [...w].some(ch => canX(ch, ctx)));
  const shorts = okSel.filter(w => w.length <= 3);
  for (const x of WORD_TIERS[ctx.tier].concat(WORD_TIERS.normal, WORD_TIERS.easy)) { if (shorts.length >= 4) break; if (!shorts.includes(x) && x.length <= 3) shorts.push(x); }
  const longs = okSel.filter(w => w.length > 3).sort((a, b) => b.length - a.length);
  const out = []; let si = 0, li = 0;
  plan.forEach(t => { if (t === 'fill') out.push(longs.length ? longs[li++ % longs.length] : shorts[si++ % shorts.length]); else out.push(shorts[si++ % shorts.length]); });
  return { plan, words: out, seed };
}
function evalQuestion(q, no, ctx, g) {
  const info = wordInfo(q.word), a = ans(ctx), seed = hash(q.word + no + ctx.tier);
  const num = `<span class="hs-qn">${no}</span>`, pic = picBox(ctx.picAlias[q.word] || q.word, g.ps);
  const okS = i => canX(info.syl[i].ch, ctx);
  if (q.t === 'choose') {
    const alts = [];
    for (let t = 0; alts.length < EVAL_CHOICES[ctx.tier] - 1 && t < 6; t++) { const nw = nearWord(q.word, seed + t * 31, [q.word, ...alts], ctx.tier); if (nw && !alts.includes(nw)) alts.push(nw); else if (!nw) break; }
    const opts = shuffle([q.word, ...alts], seed, false), cw = Math.min(46, (g.rw - 4 * (opts.length - 1)) / opts.length), fs = Math.min(...opts.map(w => fitFont(w, cw - 6, g.rh * .5)));
    return `<div class="hs-q" style="height:${mmv(g.rh)}">${num}${pic}<div class="hs-qc">${opts.map(w => `<span class="hs-opt" style="width:${mmv(cw)};height:${mmv(Math.min(g.rh - 6, 20))}"><span style="font-size:${mmv(fs)}">${esc(w)}</span>${a && w === q.word ? '<i class="hs-ring"></i>' : ''}</span>`).join('')}</div></div>`;
  }
  let blanks = [];
  if (q.t === 'b1' || q.t === 'b2') {
    const T = TIER_SET[ctx.scope === 'all' ? 'hard' : ctx.tier];
    const cells = info.pieces.map((p, ix) => ({ ...p, ix })).filter(c => okS(c.si) && T[RK(c.r)].includes(c.j)), prefer = cells.filter(c => !(c.r === 'c' && c.j === 'ㅇ'));
    const r = rng(seed), pool = prefer.length ? prefer : cells;
    if (pool.length) {
      const first = pool[Math.floor(r() * pool.length)];
      blanks = [first];
      if (q.t === 'b2') { const other = pool.filter(c => c.si !== first.si); const rest = pool.filter(c => c.ix !== first.ix); const src = other.length ? other : rest; if (src.length) blanks.push(src[Math.floor(r() * src.length)]); }
    }
  }
  const isB = ix => blanks.some(b => b.ix === ix);
  let ix = 0;
  const chipsList = blanks.length ? shuffle([...blanks.map(b => ({ r: b.r, j: b.j, ok: true })), ...blanks.slice(0, 2).flatMap((b, i) => distract(info, b.r, blanks.length === 1 ? 2 : 1, seed + i, blanks.map(x => x.j), ctx.tier).map(j => ({ r: b.r, j, ok: false })))], seed + 5, false) : [];
  /* 보기 조각이 줄을 다 차지하지 않게(틀이 먼저): 보기 자리는 줄 폭의 45% 까지 */
  const chipS = chipsList.length ? Math.max(7, Math.min(12.5, g.rh - 8, (g.rw * .45 - 5) / chipsList.length - 1.6)) : 0, chipsW = chipsList.length ? chipsList.length * (chipS + 1.6) + 5 : 0;
  const avail = g.rw - chipsW, F = fitFrames(info.n, avail, g.rh - 1, Math.min(34, g.rh - 1));
  const side = Math.min(F.side, (avail - 1) / info.n, g.rh - 1);
  const frames = info.syl.map((s, si) => {
    const cells = {};
    for (const c of s.cells) { ix++; const myIx = ix - 1; if (q.t === 'fill') cells[c.r] = a ? 'ans' : 'blank'; else cells[c.r] = isB(myIx) ? (a ? 'ans' : 'q') : 'ink'; }
    if (q.t === 'fill' && !okS(si)) return glyphSvg(s.ch, side, { pre: true });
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
 * ⑧ 오늘 급식 글자 판  (메뉴 3~5개를 그림·사진과 함께 한 쪽에: 쉬움 첫 글자 · 보통 핵심 덩어리 · 어려움 핵심 덩어리(도움 없이))
 * ==================================================================== */
export function mealTarget(plan, tier, scope = plan.scope || 'level') {
  scope = cleanScope(scope);
  if (scope !== 'level') { const si = plan.info.syl.map((_, i) => i); return { si, act: si.filter(i => canMake(plan.info.syl[i].ch, tier, scope)) }; }   /* 덩어리 전부·모든 글자: 이름 전체 */
  const key = plan.chunks.find(c => c.key) || plan.chunks.find(c => c.blank) || plan.chunks[0];
  /* 짧은 이름(4글자까지)은 전체, 5~6글자는 끝 덩어리(현미밥), 긴 이름은 핵심 덩어리 */
  const keySi = plan.long ? key.si : plan.info.n <= 4 ? plan.info.syl.map((_, i) => i) : plan.chunks[plan.chunks.length - 1].si;
  const act = keySi.filter(si => canBuild(plan.info.syl[si].ch, tier));
  if (tier === 'easy') { const first = act.length ? [act[0]] : []; return { si: first.length ? keySi.filter(si => si === first[0]) : keySi.slice(0, 1), act: first }; }
  return { si: keySi, act };
}
function sMealBoard(ctx) {
  const B = body(ctx), land = isLand(ctx), tier = ctx.tier, sh = tierShow(ctx), perPage = land ? 3 : 5;
  const menus = ctx.words.length ? ctx.words : ['친환경현미밥'];
  const out = [];
  for (const g of rowsOf(menus, perPage)) {
    const items = g.map(w => { const plan = planOf(ctx, w), T = mealTarget(plan, tier, ctx.scope); return { w, plan, T }; });
    const all = items.flatMap(it => it.plan.info.pieces.filter(p => it.T.act.includes(p.si)).map(p => ({ ...p, ok: true, w: it.w })));
    const seed = hash(g.join() + tier);
    const extra = tier === 'easy' ? [] : ['c', 'v'].flatMap(r => distract({ pieces: all }, r, tier === 'hard' ? 2 : 1, seed + r.charCodeAt(0), [], tier).map(j => ({ r, j, ok: false })));
    const list = shuffle(all.concat(extra), seed, false);
    const nRows = Math.max(3, items.length), hint = 8.5;
    let P = list.length ? packPieces(list.length, B.w, B.h * (land ? .27 : .3), 2, 22, 11) : null;
    const piecesH = P ? 8 + P.rows * (P.p + 2) : (list.length ? 12 : 0);
    const gap = 2.4, rh = Math.min(48, (B.h - hint - piecesH - 3 - (nRows - 1) * gap) / nRows);
    const ps = Math.min(rh - 2, 34), nameW = land ? 78 : 52; let minSide = 99;
    const rowsHtml = items.map((it, k) => {
      const { plan, T } = it, info = plan.info, fw = B.w - 10 - ps - nameW - 8;
      const side = Math.min(rh - 2, fw / Math.max(1, T.si.length), 40); minSide = Math.min(minSide, side);
      const frames = T.si.map(si => (T.act.includes(si) ? frameSvg({ ch: info.syl[si].ch, S: side, cells: cellStates(info, si, ctx, sh.trace ? 'trace' : 'paste'), marks: true, labels: sh.labels && side >= 26 }) : glyphSvg(info.syl[si].ch, side, { pre: true }))).join('');
      const nm = [...it.w].map((ch, i) => `<span class="${T.si.includes(i) ? 'tg' : ''}">${esc(ch)}</span>`).join('');
      const nfs = Math.min(rh * .32, (nameW - 2) / (it.w.length * 1.04));
      return `<div class="hs-mrowb" style="height:${mmv(rh)}"><span class="hs-no">${k + 1}</span>${picBox(it.w, ps)}<span class="hs-mname" style="width:${mmv(nameW)}"><b style="font-size:${mmv(nfs)}">${nm}</b><small>${T.act.length ? (tier === 'easy' ? '밑줄 친 글자를 만들어요' : T.si.length < info.n ? '밑줄 덩어리를 만들어요' : '낱말을 만들어요') : '보고 읽어요(회색은 채워져 있어요)'}</small></span><span class="hs-frow">${frames}</span></div>`;
    }).join('');
    const pcs = P ? list.map(p => pieceSvg({ r: p.r, j: p.j, w: P.p, h: P.p, label: P.p >= 22 && sh.labels, ring: ans(ctx) && p.ok })).join('') : '';
    out.push({ word: g.join('·'), mealSide: Math.floor(minSide * 10) / 10, body: `<div class="hs-hint">${how('cut', 'paste', 'say')}<span class="arrow">오늘 급식 이름에서 밑줄 친 글자를 만들어요</span></div><div class="hs-mboard" style="gap:${mmv(gap)}">${rowsHtml}</div>${P ? cutHead() + `<div class="hs-pieces" style="gap:2mm">${pcs}</div>` : list.length ? `<div class="hs-none-note">조각이 많아요 — ① 자모 카드를 함께 오려 써요.</div>` : ''}` });
  }
  return out;
}

/* ====================================================================
 * ⑨ 요일 글자 판  (월~금(어려움은 토·일까지): 쉬움 첫 글자 따라 · 보통 첫 글자 · 어려움 「○요일」 모두)
 * ==================================================================== */
export const DAY_WORDS = ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일'];
const DAY_COL = ['#E87474', '#EB8C4E', '#4FA6DE', '#48AF95', '#F2B93B', '#9B7BD3', '#E87474'];
const dayPic = (w, i) => `<svg viewBox="0 0 120 120" role="img" aria-label="${esc(w)}"><rect x="14" y="20" width="92" height="88" rx="14" fill="#fff" stroke="#5B4636" stroke-width="3.5"/><rect x="14" y="20" width="92" height="26" rx="12" fill="${DAY_COL[i]}" stroke="#5B4636" stroke-width="3.5"/><rect x="34" y="12" width="8" height="18" rx="4" fill="#5B4636"/><rect x="78" y="12" width="8" height="18" rx="4" fill="#5B4636"/><text x="60" y="94" font-size="46" text-anchor="middle" fill="${DAY_COL[i]}" ${FONT}>${esc(w.charAt(0))}</text></svg>`;
function sDays(ctx) {
  const B = body(ctx), land = isLand(ctx), tier = ctx.tier, sh = tierShow(ctx);
  const days = DAY_WORDS.slice(0, tier === 'hard' ? 7 : 5);
  /* 「요일」 두 글자는 늘 같아서 회색으로 채워 두고 첫 글자를 만들어요(어려움은 토·일까지 7개, 도움 없이) */
  const targets = days.map(w => (ctx.scope === 'level' ? [0] : [0, 1, 2]).filter(si => canX(w[si], ctx)));   /* 범위 「덩어리 전부·모든 글자」는 「요일」까지 */
  const all = days.flatMap((w, i) => wordInfo(w).pieces.filter(p => targets[i].includes(p.si)).map(p => ({ ...p, ok: true })));
  const seed = hash('days' + tier);
  const list = shuffle(all.concat(tier === 'easy' ? [] : distract({ pieces: all }, 'c', 2, seed, [], tier).map(j => ({ r: 'c', j, ok: false }))), seed, false);
  const cols = land ? (days.length > 5 ? 3 : 2) : days.length > 5 ? 2 : 1, rowsN = Math.ceil(days.length / cols);
  const P = list.length ? packPieces(list.length, B.w, B.h * .3, 2, 24, 12) : null;
  const piecesH = P ? 8 + P.rows * (P.p + 2) : 0, gap = 2;
  const rh = Math.min(40, (B.h - 8.5 - piecesH - 3 - (rowsN - 1) * gap) / rowsN), colW = (B.w - (cols - 1) * 6) / cols, ps = Math.min(rh - 2, cols >= 2 ? 14 : 30);
  const side = Math.floor(Math.min(rh - 2, (colW - ps - 6) / 3, 36) * 10) / 10;
  const rows = days.map((w, i) => {
    const info = wordInfo(w);
    const frames = info.syl.map((s, si) => (targets[i].includes(si) ? frameSvg({ ch: s.ch, S: side, cells: cellStates(info, si, ctx, sh.trace ? 'trace' : 'paste'), marks: true, labels: sh.labels && side >= 26 }) : glyphSvg(s.ch, side, { pre: true }))).join('');
    return `<div class="hs-drow" style="height:${mmv(rh)};width:${mmv(colW)}"><span class="hs-pic" style="width:${mmv(ps)};height:${mmv(ps)}">${dayPic(w, i)}</span><span class="hs-frow">${frames}</span></div>`;
  }).join('');
  const pcs = P ? list.map(p => pieceSvg({ r: p.r, j: p.j, w: P.p, h: P.p, label: P.p >= 22 && sh.labels, ring: ans(ctx) && p.ok })).join('') : '';
  return [{ word: days[0].charAt(0) + '~' + days[days.length - 1].charAt(0), daySide: side, body: `<div class="hs-hint">${how('cut', 'paste', 'say')}<span class="arrow">요일의 첫 글자를 만들어요 · 회색 「요일」은 채워져 있어요</span></div><div class="hs-days cols${cols}" style="gap:${mmv(gap)} 6mm">${rows}</div>${P ? cutHead() + `<div class="hs-pieces" style="gap:2mm">${pcs}</div>` : ''}` }];
}

/* ====================================================================
 * 학습지 9종 목록 · 쪽 틀 · 세트 · 교사용 안내
 * ==================================================================== */
export const SHEETS = [
  { id: 'cards', no: '①', name: '자모 카드 오려 쓰기', level: 0, type: '오려요', build: sCards, per: 'set',
    tiers: { easy: '고른 낱말에 쓰는 기본 자모만 · 큰 카드 · 소리 글씨', normal: '자음 14·쌍자음 5·모음 10·ㅐㅒㅔㅖ·받침 6', hard: '+ 이중모음 11·겹받침 11·그 밖의 받침 + 직접 쓰는 빈 카드' } },
  { id: 'frames', no: '②', name: '글자 틀 판', level: 1, type: '붙여요', build: sFrames, per: 'word',
    tiers: { easy: '칸에 연한 글자 · 긴 낱말은 핵심 덩어리 1개', normal: '칸 이름만 · 긴 낱말은 덩어리 2개', hard: '칸 모양 ■●▲만 · 긴 낱말 전부' } },
  { id: 'make', no: '③', name: '그림 낱말 따라 만들기', level: 4, type: '오리고 붙여요', build: sMake, per: 'word',
    tiers: { easy: '필요한 조각만', normal: '방해 조각 2개', hard: '방해 조각 5개 · 낱말은 쓰는 칸' } },
  { id: 'sound', no: '④', name: '소리 상자', level: 3, type: '칩을 놓아요', build: sSound, per: 'word',
    tiers: { easy: '칸에 연한 글자·소리가 있어요', normal: '칸 모양만 있어요', hard: '칸 3개 모두 비어 있어요(받침도 판단)' } },
  { id: 'split', no: '⑤', name: '글자 쪼개고 붙이기', level: 2, type: '오리고 붙여요', build: sSplit, per: 'word',
    tiers: { easy: '조각이 차례대로', normal: '조각이 섞여 있어요', hard: '조각이 섞이고 방해 조각이 1개' } },
  { id: 'match', no: '⑥', name: '짝 맞추기', level: 4, type: '선으로 이어요', build: sMatch, per: 'group',
    tiers: { easy: '선 잇기 3쌍', normal: '선 잇기 4쌍', hard: '오려 붙이기 5쌍 + 방해 카드' } },
  { id: 'check', no: '⑦', name: '평가지', level: 5, type: '확인해요', build: sEval, per: 'set',
    tiers: { easy: '6문항 · 고르기(보기2)·빈칸 하나·빈칸 둘', normal: '6문항 · 고르기(보기3)·빈칸·틀 채우기', hard: '5문항 · 고르기·빈칸 둘·틀 채우기 2' } },
  { id: 'meal', no: '⑧', name: '오늘 급식 글자 판', level: 4, type: '오리고 붙여요', build: sMealBoard, per: 'set',
    tiers: { easy: '메뉴마다 첫 글자 하나(연한 글자)', normal: '메뉴마다 핵심 덩어리 · 방해 조각 2개', hard: '핵심 덩어리 도움 없이 · 방해 조각 4개' } },
  { id: 'days', no: '⑨', name: '요일 글자 판', level: 1, type: '붙여요', build: sDays, per: 'set',
    tiers: { easy: '월~금 첫 글자 따라 붙이기(만들 수 있는 글자만)', normal: '월~금 첫 글자 · 방해 조각 2개', hard: '월~일 7개 첫 글자 · 도움 없이' } }
];

function shell(ctx, sh, pg, idx, total) {
  const c = LV_COLOR[sh.level], land = isLand(ctx), who = ctx.char === 'muni' ? '무니' : '정이';
  const face = `../img/people/person_mild${ctx.char === 'muni' ? '_muni' : ''}.png`;
  const t = TIERS.find(x => x.k === ctx.tier), isAns = ctx.answer || pg.ansPage;
  const dotsLv = LEVELS.map(l => `<i class="${l.n === sh.level ? 'on' : ''}">${l.n}</i>`).join('');
  const hows = { cards: how('cut', 'write'), frames: how('paste', 'say'), split: how('cut', 'paste'), sound: how('chip', 'say'), make: how('cut', 'paste'), match: ctx.tier === 'hard' ? how('cut', 'paste') : how('line'), check: how('circle', 'write'), meal: how('cut', 'paste'), days: how('cut', 'paste') }[sh.id] || '';
  const sub = pg.word ? ` · ${esc(pg.word)}` : '';
  return `<div class="hs-page lv${sh.level} t-${ctx.tier} ${land ? 'land' : ''} ${ctx.size === 'A3' ? 'a3' : ''} ${isAns ? 'is-ans' : ''}" data-sheet="${sh.id}" data-page="${idx + 1}/${total}">
<div class="hs-head" style="background:${c[1]};border-color:${c[2]}"><div class="hs-title"><img src="${esc(face)}" alt="${who}"><span class="nm"><b class="no" style="background:${c[0]}">${sh.no}</b>${esc(sh.name)}</span></div>
${isAns ? `<div class="hs-stamp">${pg.ansPage ? '정답지' : '교사용 정답'}</div>` : '<div class="hs-who"><span class="f">이름<i class="lg"></i></span></div>'}</div>
<div class="hs-lv"><span class="lt" style="background:${c[0]}">${sh.level}단계 ${esc(LEVELS[sh.level].name)}</span><span class="dots">${dotsLv}</span><span class="tier t${t.n}">${t.name}${dots3(t.n)}${ctx.scope && ctx.scope !== 'level' ? ` · ${SCOPES.find(x => x.k === ctx.scope).name}` : ''}</span><span class="hows">${hows}</span></div>
<div class="hs-body">${pg.body}</div>
<div class="hs-foot"><span>서울정문학교 글자 짝꿍</span><span class="credit">${sh.no} ${esc(sh.name)}${sub} · ${t.name}${total > 1 ? ` · ${idx + 1}/${total}쪽` : ''}</span></div></div>`;
}

function guidePage(ctx) {
  const rows = SHEETS.map(s => `<tr><td class="n">${s.level}</td><td><b>${s.no} ${esc(s.name)}</b><br><small>${esc(s.type)} · ${s.per === 'word' ? '낱말마다 한 쪽' : s.per === 'group' ? '낱말 묶음마다 한 쪽' : '한 세트'}</small></td><td><small>쉬움: ${esc(s.tiers.easy)}<br>보통: ${esc(s.tiers.normal)}<br>어려움: ${esc(s.tiers.hard)}</small></td></tr>`).join('');
  const fl = ['세로 모음(ㅏㅐㅑㅒㅓㅔㅕㅖㅣ)·받침 없음 — 초성 50:50 중성', '세로 모음·받침 있음 — 위 60%(초성·중성 50:50) / 받침 40%', '가로 모음(ㅗㅛㅜㅠㅡ)·받침 없음 — 초성 55 / 중성 45', '가로 모음·받침 있음 — 초성 38 / 중성 28 / 받침 34',
    '합성 모음(ㅘㅙㅚㅝㅞㅟㅢ, ㄱ자) — 초성 왼위 66×54, 가로 조각(ㅗㅜㅡ) 아래 66×46, 세로 조각(ㅏㅐㅓㅔㅣ) 오른쪽 34 · 받침 있으면 아래 38%', '겹받침(ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ) — 받침 칸을 반씩 나눠 앞 조각 + 뒤 조각'].map(x => `<li>${x}</li>`).join('');
  const body1 = `<div class="hs-guide"><p><b>색과 모양:</b> 자음 하늘색 ■ · 모음 분홍 ● · 받침 연두 ▲ (흑백으로 인쇄해도 모양과 글씨로 구분돼요). 칸 경계의 굵은 점선은 오리는 선이 아니라 붙이는 칸이에요. 카드의 굵은 점선이 오리는 선이에요.</p>
<table class="hs-gt"><thead><tr><th>단계</th><th>학습지</th><th>수준별(쉬움·보통·어려움)</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  const body2 = `<div class="hs-guide"><p><b>글자 틀 비율</b> (정사각형 1:1, 활동의 FRAME_LAYOUT 과 같아요)</p><ul>${fl}</ul>
<p><b>모든 한글:</b> 쉬움은 기본 자음·단모음(받침 없는 글자)만 직접 만들어요. 보통은 쌍자음(ㄲㄸㅃㅆㅉ)·ㅐㅒㅔㅖ 까지, 어려움은 받침·이중모음(조각 2개: ㅗ+ㅏ=ㅘ)·겹받침(ㄹ+ㄱ=ㄺ)까지 모두. 그 수준에서 못 만드는 글자는 <b>회색 「미리 채워진 글자」</b>로 인쇄돼요.</p>
<p><b>긴 낱말(급식 이름 8~15글자):</b> 덩어리(1~4글자)로 나누어 덩어리마다 줄을 바꿔요. 핵심 덩어리는 음식 이름의 중심인 <b>마지막 덩어리</b>(볶음밥·국·찌개·김치)부터 골라요 — 그 수준에서 만들 글자가 없는 덩어리는 건너뛰고 앞 덩어리로. 쉬움은 핵심 덩어리 1개만, 보통은 2개, 어려움은 전부 만들고 나머지는 회색으로 채워져 있어요. 틀 한 변이 22mm 아래로 작아지면 쪽을 나눠요. 급식 이름 전체는 쪽 위에 크게 한 줄로 보여요.</p>
<p><b>만들 범위:</b> 「수준대로」(기본)는 위 규칙대로, 「덩어리 전부」는 긴 낱말도 덩어리를 모두 만들고(글자는 수준대로 — 회색 유지), 「모든 글자」는 수준과 상관없이 모든 글자를 만들어요(합성 모음·겹받침은 조각 2개). 활동(글자 짝꿍)의 같은 설정과 결과가 같아요.</p>
<p><b>소리 상자:</b> 초성 ㅇ 은 소리가 없는 칸이라 칩을 놓지 않아요. 받침 칸은 받침이 있는 글자에서만 소리가 나요(음·은·응처럼 닫는 소리).</p>
<p><b>순서 제안:</b> ① 카드 오리기 → ② 틀에 붙이기 → ⑤ 쪼개고 붙이기 → ④ 소리 상자 → ③⑥⑧ 만들고 짝 찾기 → ⑦ 평가. 한 단계에서 두 번 연속 도움 없이 하면 다음으로 가요. 틀려도 점수를 깎지 않고 별은 색칠해서 모아요.</p></div>`;
  return [{ body: body1, word: '', guide: true }, { body: body2, word: '', guide: true }];
}

/* 낱말 계획은 쪽마다 같아야 해서 ctx 안에 모아 둬요 */
function planOf(ctx, w) { const k = ctx.tier + '|' + ctx.scope + '|' + w; return ctx.plans[k] || (ctx.plans[k] = planWord(w, ctx.tier, { scope: ctx.scope })); }
const canX = (ch, ctx) => canMake(ch, ctx.tier, ctx.scope);

/** 세트 그리기: ids 순서대로 학습지를 만들어 쪽마다 하나 */
export function buildPages(o) {
  const tier = TIERS.some(t => t.k === o.tier) ? o.tier : 'easy';
  if (o.pics) setPics(o.pics);
  const ctx = { tier, scope: cleanScope(o.scope), words: (o.words && o.words.length ? o.words : WORD_TIERS[tier]).filter(wordAny), orient: o.orient === 'land' ? 'land' : 'port', size: o.size === 'A3' ? 'A3' : 'A4', answer: !!o.answer, ansPage: !!o.ansPage, char: o.char || 'jeongi', plans: {}, picAlias: {} };
  if (!ctx.words.length) ctx.words = WORD_TIERS[ctx.tier].slice();
  const out = [];
  for (const id of o.ids) {
    const sh = SHEETS.find(s => s.id === id); if (!sh) continue;
    const pgs = sh.build(ctx);
    pgs.forEach((pg, i) => out.push({ id, sheet: sh, pg, ctx, idx: i, total: pgs.length }));
  }
  const pages = out.map(p => ({ id: p.id, word: p.pg.word, chunkPage: p.pg.chunkPage || null, daySide: p.pg.daySide, mealSide: p.pg.mealSide, html: shell(p.ctx, p.sheet, p.pg, p.idx, p.total) }));
  if (o.guide) guidePage(ctx).forEach((g, i, all) => pages.push({ id: 'guide', html: shell(ctx, { id: 'guide', no: '', name: '교사용 안내', level: 5, type: '' }, g, i, all.length).replace('class="hs-stamp">교사용 정답', 'class="hs-stamp">선생님이 봐요') }));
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

/* ===== 낱말 출처(학습지 페이지의 탭) — 새 외부 호출 없이: 공급자(js/hangul-domains.js) → 상황판 캐시(localStorage) → 기본 목록 ===== */
export const SOURCES = [
  { k: 'basic', name: '기본 낱말' }, { k: 'meal', name: '오늘 급식' }, { k: 'mealweek', name: '이번 주 급식' }, { k: 'weather', name: '날씨' },
  { k: 'day', name: '요일·달력' }, { k: 'subject', name: '시간표 과목' }, { k: 'school', name: '학교(정이·무니)' }, { k: 'season', name: '계절' }, { k: 'custom', name: '직접 입력' }
];
export const FALLBACK_WORDS = {
  weather: ['맑음', '흐림', '비', '눈', '바람', '구름', '해', '우산', '무지개', '천둥', '미세먼지', '장갑', '목도리', '비옷', '눈사람'],
  day: ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일', '오늘', '어제', '내일', '달력', '생일', '방학', '주말'],
  subject: ['국어', '수학', '사회', '과학', '체육', '음악', '미술', '실과', '의사소통', '자립생활', '진로와직업', '창의적체험활동'],
  school: ['정이', '무니', '학교', '선생님', '친구', '교실', '급식실', '운동장', '도서실', '음악실', '보건실', '정문', '스쿨버스', '서울정문학교'],
  season: ['봄', '여름', '가을', '겨울', '꽃', '나비', '수박', '부채', '낙엽', '단풍', '눈사람', '썰매', '벚꽃', '해바라기']
};
const ymdOf = d => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
/** 급식판 차리기(tray) 캐시 'jm-tray.cache' {ymd:{rice,soup,small[]}} → 메뉴 이름 목록 */
export function mealsFromCache(cache, today, week) {
  if (!cache || typeof cache !== 'object') return [];
  const d0 = today || new Date(), wd = d0.getDay(), mon = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + (wd === 0 ? -6 : 1 - wd));
  const days = week ? [0, 1, 2, 3, 4].map(i => ymdOf(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i))) : [ymdOf(d0)];
  const out = [];
  for (const k of days) { const d = cache[k]; if (!d) continue; for (const n of [d.rice, d.soup].concat(d.small || [])) { const w = normalizeMenu(n); if (w && wordAny(w) && !out.includes(w)) out.push(w); } }
  return out;
}
/** 공급자(B팀 JMHangulDomains / JMHangulWords.provider) → [{word, pic?, img?}] 또는 null(없음) */
export async function fromProvider(name, ctx = {}) {
  const tries = [];
  const D = DOM();
  if (D) { const f = fn(D, 'words', 'get', 'list', 'provide', 'fetchWords'); if (f) tries.push(() => f(name, ctx)); if (D.providers && typeof D.providers[name] === 'function') tries.push(() => D.providers[name](ctx)); if (typeof D[name] === 'function') tries.push(() => D[name](ctx)); }
  for (const t of tries) {
    try {
      let r = await t(); if (r && !Array.isArray(r) && Array.isArray(r.words)) r = r.words;
      if (Array.isArray(r) && r.length) {
        const list = r.map(x => (typeof x === 'string' ? { word: x } : x && { word: x.word || x.text || x.name, pic: x.pic, img: x.img || x.photo || x.src })).filter(x => x && x.word).map(x => ({ ...x, word: normalizeMenu(x.word) })).filter(x => wordAny(x.word));
        if (list.length) return list;
      }
    } catch (e) { /* 다음 방법 */ }
  }
  return null;
}
export const HS_VERSION = '20261207-172';
