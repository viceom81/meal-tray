/*
 * hangul-logic.js — 「글자 짝꿍」 순수 계산 (서울정문학교 정문학교 상황판) · DOM·저장소 없음(UMD)
 * ------------------------------------------------------------
 * 한 곳에서만 정해요: 유니코드 조합·분해(0xAC00 + (초*21+중)*28 + 종), 모음 방향(세로·가로·합성), 글자 틀 칸 비율(FRAME_LAYOUT), 목표 글자로 정하는 틀 배치(frameFor),
 * 글자 수별 틀 크기(layoutFrames), 소리값, 수준(쉬움·보통·어려움), 학생이 직접 만들 글자 판정(isBuildable), 긴 낱말 덩어리(splitWord)·핵심 덩어리(pickKeyChunks),
 * 급식 메뉴 정리(normalizeMenu), 낱말 단계 계획(planWord·plan), 보기 조각(poolFor)·정답 판정(judge), 도움 사다리(hintDelays), 별(stars), 기록(addLog).
 * 이 파일은 그림·소리·저장을 하지 않아요(js/hangul-flip.js 가 해요). 공개 API 설명: docs/hangul-api.md
 * 범위: 한글 완성형 11172자 전부 — 쌍자음(ㄲㄸㅃㅆㅉ) · 이중모음 전부(ㅐㅒㅔㅖ 세로형, ㅘㅙㅚㅝㅞㅟㅢ 「ㄱ자 합성형」) · 겹받침 11개.
 *   학생이 직접 만드는 글자는 수준이 정해요(isBuildable): 쉬움 = 단모음·기본 자음·받침 없음 / 보통 = + 쌍자음·ㅐㅒㅔㅖ / 어려움 = 전부
 *   (합성 모음은 가로 조각+세로 조각, 겹받침은 앞 조각+뒤 조각 = 「조각 2개를 합치는」 방식). 그 밖의 글자는 「미리 채워진 글자」로 보여 줘요.
 *   만들 범위(교사 설정 scope, planWord 한 곳): 'level' 수준대로(기본) · 'chunks' 긴 낱말 덩어리 전부(글자는 수준대로) · 'all' 모든 글자(isBuildable 무시).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JMHangulLogic = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'.split('');
  var JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'.split('');
  var JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  var NONE = '없음';   // 받침이 없는 글자의 받침 조각(어려움에서만 보여요)
  // 기본 범위(쉬움): 기본 자음 14 · 단모음 10(ㅑㅕㅛㅠ 포함, 교과서 기본 모음) · 단순 받침 6
  var CONS_OK = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ', VOW_OK = 'ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ', FIN_OK = 'ㄱㄴㄹㅁㅂㅇ';
  var DBL_CONS = 'ㄲㄸㅃㅆㅉ', VOW_MID = 'ㅐㅒㅔㅖ';   // 보통에서 여는 세로형 이중모음(2026-12-06 ㅒㅖ 추가)
  var CONS_ALL = CHO.join(''), VOW_ALL = JUNG.join('');
  var FIN_ONE = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㄲㅆ';   // 조각 하나로 놓는 받침(쌍받침 ㄲ·ㅆ 포함)
  var HVOW = 'ㅗㅛㅜㅠㅡ', VVOW = 'ㅏㅑㅓㅕㅣ', VVOW_ALL = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅣ';
  /** 합성 모음 = [가로 조각, 세로 조각] (「ㄱ자 합성형」: 가로 조각은 초성 아래, 세로 조각은 오른쪽) */
  var VPARTS = { 'ㅘ': ['ㅗ', 'ㅏ'], 'ㅙ': ['ㅗ', 'ㅐ'], 'ㅚ': ['ㅗ', 'ㅣ'], 'ㅝ': ['ㅜ', 'ㅓ'], 'ㅞ': ['ㅜ', 'ㅔ'], 'ㅟ': ['ㅜ', 'ㅣ'], 'ㅢ': ['ㅡ', 'ㅣ'] };
  /** 겹받침 11개 = [앞 조각, 뒤 조각] */
  var FPARTS = { 'ㄳ': ['ㄱ', 'ㅅ'], 'ㄵ': ['ㄴ', 'ㅈ'], 'ㄶ': ['ㄴ', 'ㅎ'], 'ㄺ': ['ㄹ', 'ㄱ'], 'ㄻ': ['ㄹ', 'ㅁ'], 'ㄼ': ['ㄹ', 'ㅂ'], 'ㄽ': ['ㄹ', 'ㅅ'], 'ㄾ': ['ㄹ', 'ㅌ'], 'ㄿ': ['ㄹ', 'ㅍ'], 'ㅀ': ['ㄹ', 'ㅎ'], 'ㅄ': ['ㅂ', 'ㅅ'] };
  var V2_POOL = 'ㅏㅓㅣㅐㅔ', F1_POOL = 'ㄱㄴㄹㅂ', F2_POOL = 'ㅅㅈㅎㄱㅁㅂㅌㅍ';
  function joinParts(map, a, b) { for (var k in map) if (map[k][0] === a && map[k][1] === b) return k; return ''; }
  /** 조각 둘 → 합성 모음(ㅗ+ㅏ → ㅘ). 없는 짝이면 '' */
  function joinVowel(a, b) { return joinParts(VPARTS, a, b); }
  /** 조각 둘 → 겹받침(ㄹ+ㄱ → ㄺ). 없는 짝이면 '' */
  function joinFinal(a, b) { return joinParts(FPARTS, a, b); }

  function isSyl(ch) { var c = ch && ch.length === 1 ? ch.charCodeAt(0) : -1; return c >= 0xAC00 && c <= 0xD7A3; }
  /** 초성·중성·받침 → 글자. 받침 '' / NONE / null 은 받침 없음. 목록 밖이면 '' */
  function compose(c, v, f) {
    var a = CHO.indexOf(c), b = JUNG.indexOf(v), d = f && f !== NONE ? JONG.indexOf(f) : 0;
    if (a < 0 || b < 0 || d < 0) return '';
    return String.fromCharCode(0xAC00 + (a * 21 + b) * 28 + d);
  }
  /** 글자 → {c,v,f}. 한글 완성 글자가 아니면 null. 받침 없음은 f:'' */
  function decompose(ch) {
    if (!isSyl(ch)) return null;
    var n = ch.charCodeAt(0) - 0xAC00;
    return { c: CHO[Math.floor(n / 588)], v: JUNG[Math.floor(n % 588 / 28)], f: JONG[n % 28] };
  }
  /** 모음 방향: 'v' 세로형(ㅏㅐㅑㅒㅓㅔㅕㅖㅣ, 초성 왼쪽·중성 오른쪽) · 'h' 가로형(ㅗㅛㅜㅠㅡ, 초성 위·중성 아래)
   *  · 'm' 합성형(ㅘㅙㅚㅝㅞㅟㅢ, 초성 왼위·가로 조각 아래·세로 조각 오른쪽). 모음이 아니면 null */
  function orientOf(v) {
    if (!v || typeof v !== 'string' || v.length !== 1) return null;
    return HVOW.indexOf(v) >= 0 ? 'h' : VVOW_ALL.indexOf(v) >= 0 ? 'v' : VPARTS[v] ? 'm' : null;
  }
  /** 글자 하나의 자모 분해(쌍자음·이중모음·겹받침 포함):
   *  {ch, c, v, f, o:방향, vp:[모음 조각 1~2개], fp:[받침 조각 0~2개], dblC:쌍자음?, cmpV:합성 모음?, dblF:겹받침?}. 한글 글자가 아니면 null */
  function jamoOf(ch) {
    var d = decompose(ch); if (!d) return null;
    var vp = VPARTS[d.v] ? VPARTS[d.v].slice() : [d.v], fp = !d.f ? [] : FPARTS[d.f] ? FPARTS[d.f].slice() : [d.f];
    return { ch: ch, c: d.c, v: d.v, f: d.f, o: orientOf(d.v), vp: vp, fp: fp, dblC: DBL_CONS.indexOf(d.c) >= 0, cmpV: vp.length > 1, dblF: fp.length > 1 };
  }

  /* 글자 틀 배치표 (틀 전체 = 100×100, 칸 = [x, y, 폭, 높이] %) — 한 곳에서만 관리
     v 세로형 · h 가로형 · m 합성형(c 초성 왼위, v 가로 조각(ㅗㅜㅡ) 초성 아래, v2 세로 조각(ㅏㅐㅓㅔㅣ) 오른쪽 세로로 길게, 받침 있으면 f 맨 아래)
     겹받침은 받침 칸을 왼쪽 반 f · 오른쪽 반 f2 로 나눠요(layoutOf 가 계산, 표에는 없음). */
  var FRAME_LAYOUT = {
    v: { nof: { c: [0, 0, 50, 100], v: [50, 0, 50, 100] }, f: { c: [0, 0, 50, 60], v: [50, 0, 50, 60], f: [0, 60, 100, 40] } },
    h: { nof: { c: [0, 0, 100, 55], v: [0, 55, 100, 45] }, f: { c: [0, 0, 100, 38], v: [0, 38, 100, 28], f: [0, 66, 100, 34] } },
    m: { nof: { c: [0, 0, 66, 54], v: [0, 54, 66, 46], v2: [66, 0, 34, 100] }, f: { c: [0, 0, 66, 36], v: [0, 36, 66, 26], v2: [66, 0, 34, 62], f: [0, 62, 100, 38] } }
  };
  /* 받침 없는 글자의 「없음」 칸(어려움에서 받침이 없으면 「없음」 조각을 골라요): 틀 모양은 그대로 두고 아래쪽에 잠깐 겹쳐 보이는 얇은 덧칸 */
  var GHOST_F = [0, 76, 100, 24];
  /** 방향·받침 유무(·겹받침) → {c,v,(v2),f,(f2),hasF,o}. 받침 없는 배치의 f 는 「없음」 덧칸(GHOST_F — 틀을 나누지 않아요) */
  function layoutOf(o, hasF, dblF) {
    o = o === 'h' ? 'h' : o === 'm' ? 'm' : 'v';
    var L = FRAME_LAYOUT[o], t = L[hasF ? 'f' : 'nof'], f = t.f || GHOST_F, out = { c: t.c, v: t.v, f: f, hasF: !!hasF, o: o };
    if (t.v2) out.v2 = t.v2;
    if (dblF && hasF) { var hw = f[2] / 2; out.f = [f[0], f[1], hw, f[3]]; out.f2 = [f[0] + hw, f[1], f[2] - hw, f[3]]; }
    return out;
  }
  /** 글자 틀 배치는 목표 글자(정답 음절) 하나로 처음부터 정해요 — 학생이 고른 조각·단계와 상관없이 늘 같아요(2026-12-07).
   *  frameFor('홍') → 가로형 + 받침(위 초성 38% · 가운데 중성 28% · 아래 받침 34%). s = 글자 또는 jamoOf 결과, levelId 는 「없음」 덧칸 여부만.
   *  반환 = layoutOf(o, 받침?, 겹받침?) + {ghostF: 받침 없는 글자인데 이 수준에서 받침(「없음」)을 고르는지(어려움)} */
  function frameFor(s, levelId) {
    var j = typeof s === 'string' ? jamoOf(s) : s; if (!j) return null;
    var o = j.o || orientOf(j.v) || 'v', fp = j.fp || (j.f ? [j.f] : []), t = layoutOf(o, !!j.f, fp.length > 1);
    t.ghostF = !j.f && rolesOf(j, levelId).indexOf('f') >= 0;
    return t;
  }

  /* 소리값(소리 중심 — 「ㅇ」은 이응이 아니라 소리 없음) */
  var SND = { 'ㅇ': '', 'ㄱ': '그', 'ㄴ': '느', 'ㄷ': '드', 'ㄹ': '르', 'ㅁ': '므', 'ㅂ': '브', 'ㅅ': '스', 'ㅈ': '즈', 'ㅊ': '츠', 'ㅋ': '크', 'ㅌ': '트', 'ㅍ': '프', 'ㅎ': '흐',
    'ㄲ': '끄', 'ㄸ': '뜨', 'ㅃ': '쁘', 'ㅆ': '쓰', 'ㅉ': '쯔',
    'ㅏ': '아', 'ㅑ': '야', 'ㅓ': '어', 'ㅕ': '여', 'ㅗ': '오', 'ㅛ': '요', 'ㅜ': '우', 'ㅠ': '유', 'ㅡ': '으', 'ㅣ': '이',
    'ㅐ': '애', 'ㅒ': '얘', 'ㅔ': '에', 'ㅖ': '예', 'ㅘ': '와', 'ㅙ': '왜', 'ㅚ': '외', 'ㅝ': '워', 'ㅞ': '웨', 'ㅟ': '위', 'ㅢ': '의' };
  // 받침은 닫는 소리로(대표음 7가지: 윽·은·읃·을·음·읍·응)
  var SND_F = { 'ㅁ': '음', 'ㄴ': '은', 'ㅇ': '응', 'ㄱ': '윽', 'ㄹ': '을', 'ㅂ': '읍',
    'ㄲ': '윽', 'ㅋ': '윽', 'ㄳ': '윽', 'ㄺ': '윽', 'ㄵ': '은', 'ㄶ': '은', 'ㄷ': '읃', 'ㅅ': '읃', 'ㅆ': '읃', 'ㅈ': '읃', 'ㅊ': '읃', 'ㅌ': '읃', 'ㅎ': '읃',
    'ㄼ': '을', 'ㄽ': '을', 'ㄾ': '을', 'ㅀ': '을', 'ㄻ': '음', 'ㅍ': '읍', 'ㅄ': '읍', 'ㄿ': '읍' };
  /** 자모 소리값. role 'f'·'f2' 는 받침 소리, 받침 없음은 「받침이 없어요」 */
  function sndOf(j, role) {
    if (role === 'f' || role === 'f2') return j === NONE ? '받침이 없어요' : (SND_F[j] || SND[j] || '');
    return SND[j] == null ? '' : SND[j];
  }

  /* 틀리기 쉬운 짝(보기 자리). 자음 19 · 모음 21 전부, 자기 자신은 넣지 않아요 */
  var DIS = { 'ㄱ': ['ㅋ', 'ㄴ', 'ㅇ'], 'ㄴ': ['ㄷ', 'ㅁ', 'ㅇ'], 'ㄷ': ['ㅌ', 'ㄴ', 'ㄹ'], 'ㄹ': ['ㄷ', 'ㄴ', 'ㅇ'], 'ㅁ': ['ㄴ', 'ㅇ', 'ㅂ'], 'ㅂ': ['ㅁ', 'ㅍ', 'ㅅ'], 'ㅅ': ['ㅈ', 'ㅊ', 'ㅇ'],
    'ㅇ': ['ㄱ', 'ㅁ', 'ㄴ'], 'ㅈ': ['ㅊ', 'ㅅ', 'ㅇ'], 'ㅊ': ['ㅈ', 'ㅋ', 'ㅅ'], 'ㅋ': ['ㄱ', 'ㅌ', 'ㅍ'], 'ㅌ': ['ㄷ', 'ㅋ', 'ㅍ'], 'ㅍ': ['ㅂ', 'ㅌ', 'ㅋ'], 'ㅎ': ['ㅇ', 'ㅅ', 'ㅈ'],
    'ㄲ': ['ㄱ', 'ㅋ', 'ㄸ'], 'ㄸ': ['ㄷ', 'ㅌ', 'ㄲ'], 'ㅃ': ['ㅂ', 'ㅍ', 'ㅉ'], 'ㅆ': ['ㅅ', 'ㅉ', 'ㅈ'], 'ㅉ': ['ㅈ', 'ㅊ', 'ㅆ'],
    'ㅏ': ['ㅑ', 'ㅓ', 'ㅗ'], 'ㅑ': ['ㅏ', 'ㅕ', 'ㅛ'], 'ㅓ': ['ㅕ', 'ㅏ', 'ㅗ'], 'ㅕ': ['ㅓ', 'ㅑ', 'ㅠ'], 'ㅗ': ['ㅜ', 'ㅡ', 'ㅏ'], 'ㅛ': ['ㅠ', 'ㅗ', 'ㅑ'], 'ㅜ': ['ㅗ', 'ㅡ', 'ㅣ'], 'ㅠ': ['ㅜ', 'ㅛ', 'ㅕ'], 'ㅡ': ['ㅜ', 'ㅣ', 'ㅗ'], 'ㅣ': ['ㅡ', 'ㅏ', 'ㅜ'],
    'ㅐ': ['ㅔ', 'ㅏ', 'ㅒ'], 'ㅔ': ['ㅐ', 'ㅓ', 'ㅖ'], 'ㅒ': ['ㅐ', 'ㅖ', 'ㅑ'], 'ㅖ': ['ㅔ', 'ㅒ', 'ㅕ'],
    'ㅘ': ['ㅝ', 'ㅚ', 'ㅙ'], 'ㅙ': ['ㅞ', 'ㅘ', 'ㅚ'], 'ㅚ': ['ㅟ', 'ㅙ', 'ㅘ'], 'ㅝ': ['ㅘ', 'ㅟ', 'ㅞ'], 'ㅞ': ['ㅙ', 'ㅝ', 'ㅟ'], 'ㅟ': ['ㅚ', 'ㅝ', 'ㅢ'], 'ㅢ': ['ㅟ', 'ㅚ', 'ㅡ'] };

  /** 낱말 검증: 문제 목록(빈 배열이면 통과). 한글 완성 글자(띄어쓰기 허용) 1~MAX_LEN(16)글자. 쌍자음·이중모음·겹받침 모두 허용 */
  var MAX_LEN = 16, LONG_MIN = 7;
  function wordProblems(w) {
    var out = [];
    if (typeof w !== 'string' || !w.trim()) return ['낱말이 비었어요'];
    var t = w.replace(/\s+/g, '');
    if (t.length > MAX_LEN) out.push(MAX_LEN + '글자를 넘어요');
    t.split('').forEach(function (ch, i) { if (!isSyl(ch)) out.push((i + 1) + '번째는 한글 글자가 아니에요'); });
    return out;
  }
  /** (이전 규칙) 1~6글자, 단모음·기본 자음·단순 받침만 — 학습지·쉬운 꾸러미 고를 때 참고용 */
  function simpleProblems(w) {
    var out = [];
    if (typeof w !== 'string' || !w) return ['낱말이 비었어요'];
    if (w.length > 6) out.push('6글자를 넘어요');
    w.split('').forEach(function (ch, i) {
      var d = decompose(ch);
      if (!d) { out.push((i + 1) + '번째는 한글 글자가 아니에요'); return; }
      if (CONS_OK.indexOf(d.c) < 0) out.push(ch + ': 초성 ' + d.c + ' 는 기본 자음이 아니에요');
      if (VOW_OK.indexOf(d.v) < 0) out.push(ch + ': 모음 ' + d.v + ' 는 단모음이 아니에요');
      if (d.f && FIN_OK.indexOf(d.f) < 0) out.push(ch + ': 받침 ' + d.f + ' 는 단순 받침이 아니에요');
    });
    return out;
  }
  function wordOk(w) { return wordProblems(w).length === 0; }
  function simpleOk(w) { return simpleProblems(w).length === 0; }
  /** 낱말 → 글자 칸 목록(띄어쓰기는 빼요). 칸 = jamoOf(글자) = {ch, c, v, f, o, vp, fp, dblC, cmpV, dblF} */
  function syllables(w) {
    return String(w).replace(/\s+/g, '').split('').map(function (ch) { return jamoOf(ch) || { ch: ch, c: '', v: '', f: '', o: null, vp: [], fp: [] }; });
  }
  function hasFinal(w) { return syllables(w).some(function (s) { return !!s.f; }); }

  /* ───────── 수준 ───────── */
  var LEVELS = [
    { id: 'easy', no: 1, name: '쉬움', icon: '1', nd: 1, hf: 0.6, minLen: 2, maxLen: 2, round: 3, chunks: 1, desc: '2글자 낱말 · 보기 2개 · 도움이 빨리', bundle: '소리 없는 ㅇ 꾸러미' },
    { id: 'normal', no: 2, name: '보통', icon: '2', nd: 2, hf: 1, minLen: 2, maxLen: 3, round: 3, chunks: 2, desc: '2~3글자 · 보기 3개 · 시범 뒤 빈칸 하나', bundle: 'ㅏ·ㅑ 짝 꾸러미' },
    { id: 'hard', no: 3, name: '어려움', icon: '3', nd: 3, hf: 1.5, minLen: 1, maxLen: 6, round: 3, chunks: 99, desc: '받침 칸 열기 · 보기 4개 · 빈칸 둘 · 도움 천천히', bundle: '받침 ㅁ·ㄴ 꾸러미' }
  ];
  function level(x) {
    if (x && typeof x === 'object') x = x.id;
    for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === x || LEVELS[i].no === +x) return LEVELS[i];
    return null;
  }
  function clampLevel(x) { var l = level(x); return l ? l.no : 0; }
  /** 이 글자를 학생이 그 수준에서 직접 만들 수 있나(아니면 「미리 채워진 글자」로 보여 줘요). 수준을 모르면 쉬움으로 봐요.
   *  쉬움 = 기본 자음 14 · 단모음 10 · 받침 없음(140자) / 보통 = 쉬움 + 쌍자음 ㄲㄸㅃㅆㅉ · ㅐㅒㅔㅖ(받침·합성 모음은 미리 채움, 19×14=266자) / 어려움 = 전부 */
  function isBuildable(ch, lv) {
    var d = decompose(ch); if (!d) return false;
    var id = (level(lv) || LEVELS[0]).id;
    if (id === 'hard') return true;
    if (d.f) return false;
    if (id === 'normal') return (CONS_OK + DBL_CONS).indexOf(d.c) >= 0 && (VOW_OK + VOW_MID).indexOf(d.v) >= 0;
    return CONS_OK.indexOf(d.c) >= 0 && VOW_OK.indexOf(d.v) >= 0;
  }
  /** 이 수준의 기본 꾸러미에 맞는 낱말인지(교사가 낱말을 고를 때 표시): 글자 수 + 모든 글자를 그 수준에서 만들 수 있음 */
  function fitsLevel(levelId, w) {
    var l = level(levelId); if (!l || !wordOk(w) || /\s/.test(w)) return false;
    if (w.length < l.minLen || w.length > l.maxLen) return false;
    return w.split('').every(function (ch) { return isBuildable(ch, l.id); });
  }

  /* ───────── 긴 낱말 덩어리(급식 8~15글자 대비) ─────────
     splitWord: 띄어쓰기로 먼저 나누고, 4글자가 넘는 마디는 덩어리 사전(addChunks — js/hangul-words.js 의 MEAL_CHUNKS 가 채움)을
     써서 「사전에 없는 글자가 가장 적게, 그다음 덩어리 수가 적게」(동점이면 앞 덩어리가 긴 쪽) 나눠요. 덩어리 하나는 1~4글자, 사전에 없는 부분은 4글자 단위. */
  var CHUNKS = {}, CHUNK_MAX = 4;
  /** 덩어리 사전에 낱말 더하기(1~4글자 한글만) */
  function addChunks(list) { (list || []).forEach(function (w) { if (typeof w === 'string' && w.length >= 1 && w.length <= CHUNK_MAX && wordOk(w)) CHUNKS[w] = 1; }); return Object.keys(CHUNKS).length; }
  function isChunk(w) { return !!CHUNKS[w]; }
  function splitSeg(s) {
    var m = s.length, best = [], pick = [], i, k;
    if (m <= CHUNK_MAX) return [s];
    best[m] = 0;
    for (i = m - 1; i >= 0; i--) {
      best[i] = Infinity;
      for (k = Math.min(CHUNK_MAX, m - i); k >= 1; k--) {
        var piece = s.substr(i, k), cost = CHUNKS[piece] ? 1 + (k === 1 ? 0.35 : 0) : 0.9 + k * 0.7;   // 사전에 없는 글자는 글자 수만큼 값이 커요 → 아는 낱말(새우·아욱)을 가운데서 자르지 않아요
        if (cost + best[i + k] < best[i] - 1e-9) { best[i] = cost + best[i + k]; pick[i] = k; }
      }
    }
    var out = []; for (i = 0; i < m; i += pick[i]) out.push(s.substr(i, pick[i]));
    return out;
  }
  /** 낱말 → 덩어리 목록 [{text, chunk:true, a:시작 글자 번호(띄어쓰기 뺀 낱말 기준), n:글자 수, dict:사전 덩어리?, i:덩어리 번호}]
   *  덩어리를 이어 붙이면 띄어쓰기를 뺀 낱말과 같아요 */
  function splitWord(word) {
    var out = [], a = 0;
    String(word == null ? '' : word).trim().split(/\s+/).forEach(function (seg) {
      if (!seg) return;
      splitSeg(seg).forEach(function (t) { out.push({ text: t, chunk: true, a: a, n: t.length, dict: !!CHUNKS[t], i: out.length }); a += t.length; });
    });
    return out;
  }
  /** 긴 낱말인가(LONG_MIN=7글자 이상 → 활동에서 덩어리 하나씩 만들어요) */
  function isLong(word) { return String(word || '').replace(/\s+/g, '').length >= LONG_MIN; }

  /* ───────── 급식 메뉴 정리 ─────────
     나이스 급식 메뉴 글(「돼지고기김치볶음밥1.5.6.9.10.」「*친환경현미밥」「우유(백색)2.」「배추김치(완)9.」「요구르트/바나나」, 줄바꿈 <br/>)을
     활동 낱말로: 괄호 안 글(알레르기·(완)·(백색)·(국내산))·알레르기 번호·*·특수기호·영문·숫자·띄어쓰기를 지우고 한글만 남겨요.
     「/」「,」「&」「+」「·」·줄바꿈은 여러 항목으로 나눠요. 결과는 늘 배열(빈 항목·같은 항목은 빼요). */
  function normalizeMenu(str) {
    if (str == null) return [];
    if (Array.isArray(str)) { var all = []; str.forEach(function (x) { normalizeMenu(x).forEach(function (w) { if (all.indexOf(w) < 0) all.push(w); }); }); return all; }
    var s = String(str).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;|&gt;|&quot;|&#39;|&nbsp;/g, ' ');
    // 괄호 안 글 지우기(겹괄호도 바깥까지) — (완) (백색) (국내산) [고] {…} 〈…〉 （…）
    for (var guard = 0; guard < 4; guard++) s = s.replace(/[(（\[［{〔〈<《【][^()（）\[\]［］{}〔〕〈〉<>《》【】]*[)）\]］}〕〉>》】]/g, ' ');
    s = s.replace(/[(（\[［{〔〈《【].*$/gm, ' ');   // 닫히지 않은 괄호 뒤는 버려요
    var out = [];
    s.split(/[\n\r\/,，、&＆+＋·・|;]+/).forEach(function (part) {
      var w = part.replace(/[^가-힣]/g, '');   // 한글 완성 글자만
      if (w && out.indexOf(w) < 0) out.push(w);
    });
    return out;
  }
  /** normalizeMenu 의 첫 항목(없으면 '') */
  function normalizeMenuOne(str) { return normalizeMenu(str)[0] || ''; }

  /* ───────── 단계 계획 ─────────
     쉬움   : (첫 낱말만) 구경 → 글자마다 「순서대로」(초성→중성→받침이 있으면 받침)  — 조각 한 번 누르면 날아가 붙고 「정해요」
     보통   : (첫 낱말만) 쪼개고 붙이기 시범 → 글자마다 「빈칸 하나」(받침 있는 글자는 받침, 없으면 모음·자음 번갈아)
     어려움 : 첫 글자는 「순서대로」(받침까지, 받침 없는 글자는 「없음」 조각 — 틀 배치는 처음부터 목표 글자 그대로 frameFor), 다음 글자부터 「빈칸 둘」(모음·받침)
     합성 모음은 v(가로 조각)·v2(세로 조각), 겹받침은 f(앞)·f2(뒤) 두 칸 — 조각 2개를 합쳐요(어려움에서만 직접 만들어요). */
  function rolesOf(s, levelId) {
    var vp = s.vp || [s.v], fp = s.fp || (s.f ? [s.f] : []);
    return ['c', 'v'].concat(vp.length > 1 ? ['v2'] : [], s.f || levelId === 'hard' ? ['f'] : [], fp.length > 1 ? ['f2'] : []);
  }
  function answerOf(s, r) {
    var vp = s.vp || [s.v], fp = s.fp || (s.f ? [s.f] : []);
    if (r === 'c') return s.c;
    if (r === 'v') return vp[0];
    if (r === 'v2') return vp[1] || '';
    if (r === 'f') return fp[0] || NONE;
    if (r === 'f2') return fp[1] || '';
    return s[r];
  }
  function plan(levelId, n, first) {
    var st = [], i;
    if (levelId === 'easy') { if (first) st.push({ kind: 'see', si: 0 }); for (i = 0; i < n; i++) st.push({ kind: 'seq', si: i }); }
    else if (levelId === 'normal') { if (first) st.push({ kind: 'demo', si: 0 }); for (i = 0; i < n; i++) st.push({ kind: 'one', si: i }); }
    else { for (i = 0; i < n; i++) st.push({ kind: i === 0 ? 'seq' : 'two', si: i }); }
    return st;
  }
  /** 핵심 덩어리 고르기(긴 낱말 — 활동·학습지가 이 함수 하나만 써요).
   *  규칙: 음식 이름의 중심 = 마지막 덩어리(볶음밥·국·찌개·김치처럼 음식 종류를 나타내는 끝 덩어리)를 먼저 골라요.
   *  · 뒤에서부터 「그 수준에서 만들 수 있는 글자(isBuildable)가 하나라도 있는 덩어리」만 세어 수준별 개수만큼(쉬움 1 · 보통 2 · 어려움 전부).
   *    마지막 덩어리에 만들 글자가 없으면 그 앞 덩어리로 넘어가요(보통은 그다음 앞 덩어리까지 2개).
   *  · 하나도 없으면 [] → planWord 가 「들어요 → 정해요」.
   *  chunks = splitWord 결과({text}) 또는 글자열 배열. 반환 = 고른 덩어리 번호(오름차순). 핵심(가장 뒤) = 마지막 원소.
   *  (교사 설정으로 기준을 바꾸는 옵션은 아직 없어요 — docs/hangul-flip-design.md 「후보」) */
  function pickKeyChunks(chunks, levelId) {
    var l = level(levelId) || LEVELS[0], out = [];
    (chunks || []).forEach(function (c, i) {
      var t = typeof c === 'string' ? c : c && c.text != null ? String(c.text) : '';
      if (t.split('').some(function (ch) { return isBuildable(ch, l.id); })) out.push(i);
    });
    return out.slice(Math.max(0, out.length - l.chunks));
  }
  /* ───────── 만들 범위(scope, 교사 설정) ─────────
     'level'  = 수준대로(기본): 수준이 못 만드는 글자는 미리 채움(isBuildable), 긴 낱말은 핵심 덩어리만(pickKeyChunks)
     'chunks' = 덩어리 전부: 긴 낱말도 모든 덩어리를 차례로, 글자는 수준대로(미리 채움 유지)
     'all'    = 모든 글자: 수준과 상관없이 모든 글자를 학생이 만들어요(isBuildable 무시 — 쌍자음·이중모음·겹받침도 조각으로, 긴 낱말도 전부).
                합성 모음·겹받침은 어려움과 같은 「조각 2개」(rolesOf 의 v2·f2), 보기 조각은 그 수준의 개수(정답 + 방해 적게) 그대로. */
  var SCOPES = [
    { id: 'level', name: '수준대로', label: '수준대로 만들기', desc: '수준에 맞는 글자만 · 긴 낱말은 핵심 덩어리' },
    { id: 'chunks', name: '덩어리 전부', label: '낱말 덩어리 전부 만들기', desc: '긴 낱말도 덩어리 전부 · 어려운 글자는 미리 채움' },
    { id: 'all', name: '모든 글자', label: '모든 글자 만들기', desc: '수준과 상관없이 모든 글자를 직접 만들어요' }
  ];
  /** 범위 값 정리: 'level'|'chunks'|'all' 이 아니면 'level' */
  function clampScope(x) { for (var i = 0; i < SCOPES.length; i++) if (SCOPES[i].id === x) return x; return 'level'; }
  function scopeInfo(x) { var id = clampScope(x); for (var i = 0; i < SCOPES.length; i++) if (SCOPES[i].id === id) return SCOPES[i]; return SCOPES[0]; }
  /** 낱말 하나의 계획(긴 낱말·미리 채운 글자 포함):
   *  planWord(수준, 낱말, 첫 낱말?, {scope}) — 범위(scope)는 이 함수 한 곳에서만 처리해요(활동·위젯·학습지가 같은 결과). 셋째 인자에 {first, scope} 를 줘도 돼요.
   *  {word, text(띄어쓰기 뺀 글), syls, chunks, long, build:[학생이 만들 글자 번호], pre:[미리 채운 글자 번호], buildChunks:[덩어리 번호], keyChunk, steps, level, scope}
   *  · 학생이 만드는 글자 = isBuildable(글자, 수준)(scope 'all' 이면 모든 글자). 긴 낱말(7글자↑)은 scope 'level' 일 때만 pickKeyChunks(마지막 덩어리 먼저, 쉬움 1개 · 보통 2개 · 어려움 전부) 안의 글자만,
   *    'chunks'·'all' 은 만들 글자가 있는 덩어리 전부.
   *  · keyChunk = 핵심 덩어리 번호(긴 낱말에서 고른 덩어리 중 가장 뒤, 없으면 -1). 짧은 낱말은 -1.
   *  · 만들 글자가 하나도 없으면 steps = [{kind:'hear'}] (미리 채운 글자를 듣고 「정해요」) */
  function planWord(levelId, word, first, opts) {
    if (first && typeof first === 'object') { opts = first; first = !!first.first; }
    var scope = clampScope(opts && opts.scope);
    var l = level(levelId) || LEVELS[0], text = String(word || '').replace(/\s+/g, ''), syls = syllables(text), chunks = splitWord(word), long = text.length >= LONG_MIN;
    var can = syls.map(function (s) { return scope === 'all' ? isSyl(s.ch) : isBuildable(s.ch, l.id); }), pick = chunks.map(function (c) { return c.i; });
    if (long) {
      if (scope === 'level') pick = pickKeyChunks(chunks, l.id);
      else pick = chunks.filter(function (c) { for (var i = c.a; i < c.a + c.n; i++) if (can[i]) return true; return false; }).map(function (c) { return c.i; });
    }
    var build = [], pre = [];
    syls.forEach(function (s, i) {
      var inPick = !long || chunks.some(function (c) { return pick.indexOf(c.i) >= 0 && i >= c.a && i < c.a + c.n; });
      (inPick && can[i] ? build : pre).push(i);
    });
    var steps = [];
    if (!build.length) steps.push({ kind: 'hear', si: 0, k: 0 });
    else plan(l.id, build.length, first).forEach(function (st) { steps.push({ kind: st.kind, si: build[st.si], k: st.si }); });
    return { word: word, text: text, syls: syls, chunks: chunks, long: long, build: build, pre: pre, buildChunks: long ? pick : chunks.map(function (c) { return c.i; }), keyChunk: long && pick.length ? pick[pick.length - 1] : -1, steps: steps, level: l.id, scope: scope };
  }
  /** 글자 번호 → 그 글자가 든 덩어리 */
  function chunkOf(chunks, si) { for (var i = 0; i < chunks.length; i++) if (si >= chunks[i].a && si < chunks[i].a + chunks[i].n) return chunks[i]; return null; }
  /** 이 단계에서 학생이 채울 칸(순서대로) */
  function blanksOf(step, s, levelId) {
    var k = step.kind, roles = rolesOf(s, levelId), alt = (step.k != null ? step.k : step.si) % 2;
    if (k === 'seq') return roles;
    if (k === 'one') return [s.f ? 'f' : (alt === 0 ? 'v' : 'c')];
    if (k === 'two') return roles.filter(function (r) { return r !== 'c'; });
    return [];
  }
  /** 이 단계에서 미리 붙어 있는 칸 */
  function lockedOf(step, s, levelId) { var b = blanksOf(step, s, levelId); return rolesOf(s, levelId).filter(function (r) { return b.indexOf(r) < 0; }); }

  /* ───────── 보기 조각: 정답 한 개 + 방해 nd 개 ───────── */
  function shuf(a, seed) { var r = a.slice(), x = (seed | 0) * 7 + 3, i, j, t; for (i = r.length - 1; i > 0; i--) { x = (x * 131 + 17) % 997; j = x % (i + 1); t = r[i]; r[i] = r[j]; r[j] = t; } return r; }
  function fillFrom(base, pool, ans, nd) {
    pool.split('').forEach(function (d) { if (base.indexOf(d) < 0) base.push(d); });
    return base.filter(function (d, i, a) { return d !== ans && a.indexOf(d) === i; }).slice(0, nd);
  }
  function distractors(role, ans, nd, noNone) {
    var out, base;
    if (role === 'f') {
      var finSet = ans === NONE || FIN_OK.indexOf(ans) >= 0 ? FIN_OK : FIN_ONE;   // 단순 받침은 단순 받침끼리(이전과 같음), 그 밖은 받침 16개에서
      base = ans === NONE ? FIN_OK.split('') : (DIS[ans] || []).filter(function (d) { return finSet.indexOf(d) >= 0; });
      out = fillFrom(base, finSet, ans, nd);
      if (ans !== NONE && nd >= 2 && !noNone) out[nd - 1] = NONE;   // 받침 고르기에는 「없음」도 늘 보기로 나와요(어려움 — 받침 없는 글자에도 받침 칸이 열리는 수준)
      return out.filter(function (d, i, a) { return d !== ans && a.indexOf(d) === i; });
    }
    if (role === 'f2') return fillFrom((DIS[ans] || []).filter(function (d) { return F2_POOL.indexOf(d) >= 0; }), F2_POOL, ans, nd);
    if (role === 'v2') return fillFrom((DIS[ans] || []).filter(function (d) { return V2_POOL.indexOf(d) >= 0; }), V2_POOL, ans, nd);
    base = (DIS[ans] || []).filter(function (d) { return d !== ans && (role === 'c' ? CONS_ALL : VOW_ALL).indexOf(d) >= 0; });
    return fillFrom(base, role === 'c' ? CONS_OK : VOW_OK, ans, nd);
  }
  /** 한 칸에 보여 줄 조각 목록(섞음): [{j, r}] — 정답과 같은 조각은 정확히 한 개 */
  function poolFor(levelId, role, ans, seed) {
    var l = level(levelId) || LEVELS[0], list = [{ j: ans, r: role }];
    distractors(role, ans, l.nd, l.id !== 'hard').forEach(function (d) { list.push({ j: d, r: role }); });   // 쉬움·보통(범위 'all' 의 받침)은 「없음」 없이
    return shuf(list, seed);
  }
  /** 정답 판정 한 곳: 같은 칸(역할)이고 같은 자모 */
  function judge(target, piece) { return !!target && !!piece && target.r === piece.r && target.j === piece.j; }

  /* ───────── 시간 지연 도움 사다리 ───────── */
  var HINT_BASE = 4, HINT_MIN = 2, HINT_MAX = 10;
  function clampHint(sec) { sec = Math.round(+sec); return !isFinite(sec) ? HINT_BASE : Math.max(HINT_MIN, Math.min(HINT_MAX, sec)); }
  /** 도움 3단계가 올라오는 시각(ms, 기다리기 시작한 때부터). 기본 기다림 × 수준 배율(쉬움 .6 · 보통 1 · 어려움 1.5). boost = 틀린 뒤 첫 도움은 1.2초 */
  function hintDelays(levelId, baseSec, boost) {
    var l = level(levelId) || LEVELS[1], d = clampHint(baseSec) * 1000 * l.hf, b = boost ? 1200 : d;
    return [Math.round(b), Math.round(b + d), Math.round(b + 2 * d)];
  }
  /** 흐른 시간 → 도움 단계(0 없음 · 1 반짝 · 2 손가락+말풍선 · 3 틀린 보기 흐리게) */
  function hintStage(elapsed, delays) { var n = 0; delays.forEach(function (t) { if (elapsed >= t) n++; }); return n; }

  /* ───────── 글자 보기 힌트(2026-12-07): 그림 누르면 잠깐 보기(peek) · 「글자 보기」 고정 토글(show) ───────── */
  // 설정 칸(jm.level.hangul 안, 다른 칸과 합쳐 저장): peekSec 보여 주는 시간(1~6초, 0.5초 단위) · peekFrame 글자 틀에도 비춰 보이기 ·
  //   showToggle 학생에게 「글자 보기」 단추 보이기 · startShown 처음부터 글자 보이기(쉬움은 늘 보이고 시작) · peekCountsHelp 글자 보기 쓰면 도움으로 셈
  var PEEK_DEF = { peekSec: 2.5, peekFrame: true, showToggle: true, startShown: false, peekCountsHelp: true }, PEEK_MIN = 1, PEEK_MAX = 6;
  function clampPeek(sec) { sec = Math.round(+sec * 2) / 2; return !isFinite(sec) || sec <= 0 ? PEEK_DEF.peekSec : Math.max(PEEK_MIN, Math.min(PEEK_MAX, sec)); }
  function bool(v, d) { return v === true || v === false ? v : v === 1 || v === '1' || v === 'true' || v === 'on' ? true : v === 0 || v === '0' || v === 'false' || v === 'off' ? false : d; }
  /** 글자 보기 설정 합치기: 부르는 곳 옵션(open/mount) → 선생님 저장값(jm.level.hangul) → 기본값 */
  function peekOpts(rec, opt) {
    rec = rec && typeof rec === 'object' ? rec : {}; opt = opt && typeof opt === 'object' ? opt : {};
    function pick(k) { return opt[k] != null ? opt[k] : rec[k]; }
    return { peekSec: clampPeek(pick('peekSec') != null ? pick('peekSec') : PEEK_DEF.peekSec), peekFrame: bool(pick('peekFrame'), PEEK_DEF.peekFrame),
      showToggle: bool(pick('showToggle'), PEEK_DEF.showToggle), startShown: bool(pick('startShown'), PEEK_DEF.startShown), peekCountsHelp: bool(pick('peekCountsHelp'), PEEK_DEF.peekCountsHelp) };
  }
  /** 낱말을 시작할 때 글자가 보이는지(기본 조건): 쉬움은 원래 견본이 보여서 늘 켬, 그 밖은 「처음부터 글자 보이기」 */
  function showBase(levelId, startShown) { return (level(levelId) || LEVELS[0]).id === 'easy' || !!startShown; }
  /** 이 칸에서 글자 보기가 「도움」인지: 잠깐 보기(peek)는 늘, 고정(show)은 기본 조건보다 더 보여 줄 때(쉬움·처음부터 보이기로 켜진 것은 기본이라 도움 아님) */
  function peekIsHelp(kind, shown, base) { return kind === 'peek' ? true : kind === 'show' ? !!shown && !base : false; }
  /** 칸 기록에 글자 보기 표시: rec.pk = 'peek'|'show'(둘 다면 'show'), counts(설정 peekCountsHelp)면 도움 1단계로(rec.help ≥ 1 → 혼자 한 칸이 아님 → 별에 반영) */
  function markPeek(rec, kind, counts) {
    if (!rec || (kind !== 'peek' && kind !== 'show')) return rec;
    rec.pk = rec.pk === 'show' || kind === 'show' ? 'show' : 'peek';
    if (counts) rec.help = Math.max(+rec.help || 0, 1);
    return rec;
  }

  /* ───────── 별·결과 ───────── */
  /** 칸 하나의 결과: {w:낱말, si, r, j, wrong:틀린 횟수, help:올라온 도움 단계 0~3} → 도움 없이 맞혔나 */
  function isInd(rec) { return !!rec && !(rec.wrong > 0) && !(rec.help > 0); }
  /** 별 1~3: 도움 없이 맞힌 칸의 비율 ≥ .8 → 3 · ≥ .5 → 2 · 그 밖 1. 끝까지 했으면 1개는 늘 있어요(감점·실패 없음). 칸이 없으면 0 */
  function stars(recs) {
    if (!recs || !recs.length) return 0;
    var ind = recs.filter(isInd).length, r = ind / recs.length;
    return r >= 0.8 ? 3 : r >= 0.5 ? 2 : 1;
  }
  /** 한 판 요약: {n, ind, stars, wrong:{자모:횟수}, retry:[다시 할 낱말(중복 없음)]}. 같이(첫 낱말)는 별에서 빼요(낱말이 둘 이상일 때) */
  function summarize(recs) {
    recs = recs || []; var first = recs.length ? recs[0].w : null, words = {};
    recs.forEach(function (r) { words[r.w] = 1; });
    var counted = Object.keys(words).length > 1 ? recs.filter(function (r) { return r.w !== first; }) : recs;
    var wrong = {}, retry = [];
    recs.forEach(function (r) {
      if (r.wrong > 0) { var k = r.j; wrong[k] = (wrong[k] || 0) + r.wrong; }
      if (!isInd(r) && retry.indexOf(r.w) < 0) retry.push(r.w);
    });
    return { n: counted.length, ind: counted.filter(isInd).length, stars: stars(counted), wrong: wrong, retry: retry, all: recs.length, peek: counted.filter(function (r) { return !!r.pk; }).length };
  }

  /* ───────── 이 기기 기록(이름·사진 없음) ───────── */
  var LOG_MAX = 20, DAY_KEEP = 14, KEY_OK = /^(?:[ㄱ-ㅎㅏ-ㅣ]|없음)$/;
  function ymd(d) { d = d || new Date(); var p = function (x) { return (x < 10 ? '0' : '') + x; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function toInt(x, lo, hi) { x = Math.round(+x); return isFinite(x) ? Math.max(lo, Math.min(hi, x)) : lo; }
  /** 기록 한 줄을 안전한 모양으로: {d, lv, stars, n, ind, wrong:{글자:횟수}} 만 남겨요(이름·메모·사진 칸은 버려요) */
  function cleanRec(r) {
    r = r || {}; var w = {};
    if (r.wrong && typeof r.wrong === 'object') Object.keys(r.wrong).slice(0, 40).forEach(function (k) { if (KEY_OK.test(k)) w[k] = toInt(r.wrong[k], 0, 99); });
    return { d: /^\d{4}-\d{2}-\d{2}$/.test(r.d || '') ? r.d : ymd(), lv: toInt(r.lv, 1, 3), stars: toInt(r.stars, 0, 3), n: toInt(r.n, 0, 99), ind: toInt(r.ind, 0, 99), wrong: w };
  }
  /** 기록 더하기: 최근 LOG_MAX(20)회만 */
  function addLog(log, rec) {
    log = Array.isArray(log) ? log.filter(function (x) { return x && typeof x === 'object'; }).map(cleanRec) : [];
    log.push(cleanRec(rec)); while (log.length > LOG_MAX) log.shift();
    return log;
  }
  /** 하루 합계(level-kit 와 같은 규칙: days[날짜] = {n, ind}, 최근 14일) */
  function addDay(rec, n, ind, date) {
    rec = rec && typeof rec === 'object' ? rec : {}; rec.days = rec.days && typeof rec.days === 'object' ? rec.days : {};
    var k = date || ymd(), d = rec.days[k] || { n: 0, ind: 0 };
    d.n += toInt(n, 0, 99); d.ind += toInt(ind, 0, 99); rec.days[k] = d;
    var keys = Object.keys(rec.days).sort(); while (keys.length > DAY_KEEP) delete rec.days[keys.shift()];
    return rec;
  }
  /** 다음 수준 권유: 별 3개이거나, 최근 5일 중 4일이 도움 없이 70% 이상이면 'up'(마지막 수준이면 null). 자동 승급은 하지 않아요 */
  function advice(levelNo, starCount, days) {
    var count = LEVELS.length; if (levelNo >= count) return null;
    if (starCount >= 3) return 'up';
    var keys = Object.keys(days || {}).sort().slice(-5), good = 0;
    keys.forEach(function (k) { var d = days[k]; if (d && d.n > 0 && d.ind / d.n >= 0.7) good++; });
    return good >= 4 ? 'up' : null;
  }

  /* ───────── 낱말 줄 만들기 ───────── */
  /** 낱말 목록에서 한 판(round) 만큼 고르기: 앞에서부터 round 개(낱말이 모자라면 돌려서). start 는 몇 번째 낱말부터인지 */
  function pickRound(levelId, list, start) {
    var l = level(levelId) || LEVELS[0], out = [], i;
    if (!list || !list.length) return out;
    for (i = 0; i < Math.min(l.round, list.length); i++) out.push(list[((start | 0) + i) % list.length]);
    return out;
  }

var FR_CFG={
  ratio:{1:1,2:.45,3:.42,4:.40,5:.37,6:.35},   /* 축소 틀 ÷ 활성 틀 목표 비율(상한). n 이 클수록 작게 */
  minSmall:64,        /* 축소 틀 한 변 최소 px(자모가 읽히는 한계) */
  gapMin:8,gapK:.03,  /* 틀 사이 틈 = max(8, 활성 틀×3%) */
  rowPrefer:.8,       /* 한 줄 활성 틀이 2단 활성 틀의 80% 이상이면 한 줄을 고름 */
  nbWeight:.8,        /* 이웃만 보이는 방식은 활성 틀이 25% 이상 커야 고름 */
  fMaxLand:[.31,.47], /* 가로 화면 활성 틀 상한 = min(.31vw, .47vh) → 1920×1080 에서 약 507px */
  fMaxPort:[.75,.42]  /* 세로 화면 상한 = min(.75vw, .42vh) */
};
function frGap(F){return Math.max(FR_CFG.gapMin,Math.round(F*FR_CFG.gapK));}
function frMax(vw,vh){var a=FR_CFG.fMaxLand,b=FR_CFG.fMaxPort;return Math.max(Math.min(a[0]*vw,a[1]*vh),Math.min(b[0]*vw,b[1]*vh));}
function frFitRow(cnt,W,H,fMax,r){
  for(var F=Math.floor(Math.min(H,fMax));F>=24;F-=1){
    var s=Math.min(F,Math.max(FR_CFG.minSmall,Math.round(F*r))),g=frGap(F);
    if(F+(cnt-1)*(s+g)<=W)return {F:F,s:s,g:g};
  }return null;
}
function frFitTwo(n,W,H,fMax,r){
  for(var F=Math.floor(Math.min(W,H,fMax));F>=24;F-=1){
    var g=frGap(F),fit=Math.floor((W-(n-1)*g)/n);
    if(fit<FR_CFG.minSmall)return null;
    var s=Math.max(FR_CFG.minSmall,Math.min(Math.round(F*r),fit));
    if(F+g+s<=H)return {F:F,s:s,g:g};
  }return null;
}
function layoutFrames(n,W,H,active,o){
  o=o||{};var C=FR_CFG,r=C.ratio[Math.max(1,Math.min(6,n))]||.35,fMax=o.fMax||frMax(o.vw||W,o.vh||H),i,rect=[];
  W=Math.floor(W);H=Math.floor(H);
  if(o.final){   /* 낱말 완성: 모든 틀이 같은 크기로 한 줄(좁으면 두 줄)로 모인다 */
    var best=null;[1,2,3].forEach(function(rows){var per=Math.ceil(n/rows),g=Math.max(C.gapMin,8);
      var t=Math.floor(Math.min((W-(per-1)*g)/per,(H-(rows-1)*g)/rows,fMax));
      if(!best||(best.t<C.minSmall&&t>best.t))best={rows:rows,per:per,t:t,g:g};});
    var tot=function(k){return k*best.t+(k-1)*best.g;};
    for(i=0;i<n;i++){var rr=Math.floor(i/best.per),cc=i%best.per,inRow=Math.min(best.per,n-rr*best.per);
      rect.push({x:Math.round((W-tot(inRow))/2)+cc*(best.t+best.g),y:Math.round((H-(best.rows*best.t+(best.rows-1)*best.g))/2)+rr*(best.t+best.g),w:best.t,h:best.t,vis:1});}
    return {mode:'fin',F:best.t,s:best.t,gap:best.g,rect:rect,W:W,H:H};
  }
  if(n<=1){var F1=Math.floor(Math.min(W,H,fMax));return {mode:'row',F:F1,s:F1,gap:0,rect:[{x:Math.round((W-F1)/2),y:Math.round((H-F1)/2),w:F1,h:F1,vis:1}],W:W,H:H};}
  var R=frFitRow(n,W,H,fMax,r),T=frFitTwo(n,W,H,fMax,r),N=frFitRow(Math.min(n,3),W,H,fMax,Math.min(.45,r+.03));
  var mode;
  if(R&&(!T||R.F>=T.F*C.rowPrefer))mode='row';else if(T)mode='two';else mode='nb';
  if(mode!=='nb'&&N&&N.F*C.nbWeight>(mode==='row'?R.F:T.F))mode='nb';
  if(mode==='nb'&&!N)N={F:Math.max(24,Math.min(W,H)),s:C.minSmall,g:C.gapMin};
  if(mode==='row'){
    var tot2=R.F+(n-1)*(R.s+R.g),x0=Math.round((W-tot2)/2),x=x0;
    for(i=0;i<n;i++){var w=i===active?R.F:R.s;rect.push({x:x,y:Math.round((H-w)/2),w:w,h:w,vis:1});x+=w+R.g;}
    return {mode:'row',F:R.F,s:R.s,gap:R.g,rect:rect,W:W,H:H};
  }
  if(mode==='two'){
    var rowW=n*T.s+(n-1)*T.g,xs=Math.round((W-rowW)/2),blockH=T.s+T.g+T.F,y0=Math.round((H-blockH)/2),holder=null;
    for(i=0;i<n;i++){
      var sx=xs+i*(T.s+T.g);
      if(i===active){rect.push({x:Math.round((W-T.F)/2),y:y0+T.s+T.g,w:T.F,h:T.F,vis:1});holder={x:sx,y:y0,w:T.s,h:T.s};}
      else rect.push({x:sx,y:y0,w:T.s,h:T.s,vis:1});
    }
    return {mode:'two',F:T.F,s:T.s,gap:T.g,rect:rect,holder:holder,W:W,H:H};
  }
  var cx=Math.round((W-N.F)/2);
  for(i=0;i<n;i++){
    var d=i-active,x2,w2=N.s,vis=Math.abs(d)<=1?1:0;
    if(d===0){x2=cx;w2=N.F;}
    else if(d>0)x2=cx+N.F+N.g+(d-1)*(N.s+N.g);
    else x2=cx-N.g-N.s+(d+1)*(N.s+N.g);
    rect.push({x:x2,y:Math.round((H-w2)/2),w:w2,h:w2,vis:vis});
  }
  return {mode:'nb',F:N.F,s:N.s,gap:N.g,rect:rect,W:W,H:H};
}

/* 긴 낱말 전체 미리보기 줄(덩어리 경계 표시): 글자 칸 한 변 cell(px)과 줄 나눔.
   chunkLens = [덩어리 글자 수…], W = 줄 폭, maxCell = 칸 상한(기본 64), minCell = 최소 글자 높이(기본 28).
   한 줄로 cell ≥ minCell 이면 한 줄, 아니면 덩어리 경계에서 두 줄(글자 수가 고르게), 그래도 작으면 minCell(넘치는 덩어리는 다음 줄로).
   반환 {rows:[[덩어리 번호…],…], cell, gap(글자 사이), cgap(덩어리 사이), h(전체 높이)} */
function fitPreview(chunkLens,W,o){
  o=o||{};var maxC=o.maxCell||64,minC=o.minCell||28,rowGap=o.rowGap||6,i;
  function need(lens){var n=0,k=lens.length;lens.forEach(function(x){n+=x;});return {n:n,k:k};}
  function cellFor(lens){var t=need(lens);if(!t.n)return maxC;return Math.floor((W-2)/(t.n+(t.n-t.k)*0.08+(t.k-1)*0.45));}
  var all=chunkLens.map(function(_,i){return i;}),c1=Math.min(maxC,cellFor(chunkLens));
  if(c1>=minC||chunkLens.length<2)return pack([all],Math.max(minC,c1));
  var tot=chunkLens.reduce(function(s,x){return s+x;},0),acc=0,cut=1,bestD=1e9;
  for(i=1;i<chunkLens.length;i++){acc+=chunkLens[i-1];var d=Math.abs(tot/2-acc);if(d<bestD){bestD=d;cut=i;}}
  var r1=all.slice(0,cut),r2=all.slice(cut),c2=Math.min(maxC,cellFor(r1.map(function(i){return chunkLens[i];})),cellFor(r2.map(function(i){return chunkLens[i];})));
  if(c2>=minC)return pack([r1,r2],c2);
  /* 아주 좁으면 minC 로 줄을 채워 가며 나눔 */
  var rows=[[]],cur=0;all.forEach(function(ci){var L=chunkLens[ci],w=L*minC+(L-1)*minC*.08+(rows[rows.length-1].length?minC*.45:0);
    if(cur+w>W&&rows[rows.length-1].length){rows.push([]);cur=L*minC+(L-1)*minC*.08;}else cur+=w;rows[rows.length-1].push(ci);});
  return pack(rows,minC);
  function pack(rows,cell){return {rows:rows,cell:cell,gap:Math.max(2,Math.floor(cell*.08)),cgap:Math.max(6,Math.floor(cell*.45)),h:rows.length*cell+(rows.length-1)*rowGap,rowGap:rowGap};}
}
  return {
    CHO: CHO, JUNG: JUNG, JONG: JONG, NONE: NONE, CONS_OK: CONS_OK, VOW_OK: VOW_OK, FIN_OK: FIN_OK, HVOW: HVOW, VVOW: VVOW, VVOW_ALL: VVOW_ALL,
    DBL_CONS: DBL_CONS, VOW_MID: VOW_MID, CONS_ALL: CONS_ALL, VOW_ALL: VOW_ALL, FIN_ONE: FIN_ONE, VPARTS: VPARTS, FPARTS: FPARTS, joinVowel: joinVowel, joinFinal: joinFinal,
    isSyl: isSyl, compose: compose, decompose: decompose, jamoOf: jamoOf, orientOf: orientOf, FRAME_LAYOUT: FRAME_LAYOUT, GHOST_F: GHOST_F, layoutOf: layoutOf, frameFor: frameFor,
    SND: SND, SND_F: SND_F, sndOf: sndOf, DIS: DIS, MAX_LEN: MAX_LEN, LONG_MIN: LONG_MIN, wordProblems: wordProblems, wordOk: wordOk, simpleProblems: simpleProblems, simpleOk: simpleOk,
    syllables: syllables, hasFinal: hasFinal,
    LEVELS: LEVELS, level: level, clampLevel: clampLevel, isBuildable: isBuildable, fitsLevel: fitsLevel,
    addChunks: addChunks, isChunk: isChunk, splitWord: splitWord, isLong: isLong, chunkOf: chunkOf, pickKeyChunks: pickKeyChunks, normalizeMenu: normalizeMenu, normalizeMenuOne: normalizeMenuOne,
    SCOPES: SCOPES, clampScope: clampScope, scopeInfo: scopeInfo,
    rolesOf: rolesOf, answerOf: answerOf, plan: plan, planWord: planWord, blanksOf: blanksOf, lockedOf: lockedOf, shuf: shuf, poolFor: poolFor, judge: judge,
    HINT_BASE: HINT_BASE, HINT_MIN: HINT_MIN, HINT_MAX: HINT_MAX, clampHint: clampHint, hintDelays: hintDelays, hintStage: hintStage,
    PEEK_DEF: PEEK_DEF, PEEK_MIN: PEEK_MIN, PEEK_MAX: PEEK_MAX, clampPeek: clampPeek, peekOpts: peekOpts, showBase: showBase, peekIsHelp: peekIsHelp, markPeek: markPeek,
    isInd: isInd, stars: stars, summarize: summarize, LOG_MAX: LOG_MAX, cleanRec: cleanRec, addLog: addLog, addDay: addDay, advice: advice, ymd: ymd,
    pickRound: pickRound, FR_CFG: FR_CFG, frMax: frMax, layoutFrames: layoutFrames, fitPreview: fitPreview
  };
});
