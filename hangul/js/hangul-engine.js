/*
 * hangul-engine.js — 특수학교 한글 자석판 「글자 짝꿍 v2」 핵심 조합·음운 엔진
 * - 한글 완성형 11,172자 조합/분해
 * - 모음 방향(세로형 v · 가로형 h · 합성형 m) 판별 및 동적 글자 짜임 계산
 * - 소리값(초성·중성·7대표 받침 종성) 및 실시간 합성(Blending) 안내 생성
 * - 2022 개정 특수교육 국어 지도서 기반 자모 난이도 분류 & 오답 보기 생성
 * - 자모 바꾸기(최소대립쌍) 놀이 데이터
 */
(function (global) {
  'use strict';

  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'.split('');
  const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'.split('');
  const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

  const CONS_BASIC = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'.split('');
  const CONS_DOUBLE = 'ㄲㄸㅃㅆㅉ'.split('');
  const VOW_VERT_BASIC = ['ㅏ', 'ㅓ', 'ㅣ'];
  const VOW_HORZ_BASIC = ['ㅗ', 'ㅜ', 'ㅡ'];
  const VOW_VERT_EXT = ['ㅑ', 'ㅕ', 'ㅐ', 'ㅔ', 'ㅒ', 'ㅖ'];
  const VOW_HORZ_EXT = ['ㅛ', 'ㅠ'];
  const VOW_COMP = ['ㅘ', 'ㅙ', 'ㅚ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅢ'];
  const BATCHIM_7 = ['ㅁ', 'ㅂ', 'ㅇ', 'ㄱ', 'ㄴ', 'ㄹ', 'ㄷ']; // 6-7단원 발음 난이도 순
  const BATCHIM_EXT = ['ㅅ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ', 'ㄲ', 'ㅆ', 'ㄳ', 'ㄵ', 'ㄶ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅄ'];

  const HVOW = 'ㅗㅛㅜㅠㅡ';
  const VVOW = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅣ';
  const VPARTS = {
    'ㅘ': ['ㅗ', 'ㅏ'], 'ㅙ': ['ㅗ', 'ㅐ'], 'ㅚ': ['ㅗ', 'ㅣ'],
    'ㅝ': ['ㅜ', 'ㅓ'], 'ㅞ': ['ㅜ', 'ㅔ'], 'ㅟ': ['ㅜ', 'ㅣ'], 'ㅢ': ['ㅡ', 'ㅣ']
  };

  // 소리값 (파닉스 중심: ㅇ 초성은 소리 없음)
  const SND = {
    'ㅇ': '', 'ㄱ': '그', 'ㄴ': '느', 'ㄷ': '드', 'ㄹ': '르', 'ㅁ': '므', 'ㅂ': '브', 'ㅅ': '스',
    'ㅈ': '즈', 'ㅊ': '츠', 'ㅋ': '크', 'ㅌ': '트', 'ㅍ': '프', 'ㅎ': '흐',
    'ㄲ': '끄', 'ㄸ': '뜨', 'ㅃ': '쁘', 'ㅆ': '쓰', 'ㅉ': '쯔',
    'ㅏ': '아', 'ㅑ': '야', 'ㅓ': '어', 'ㅕ': '여', 'ㅗ': '오', 'ㅛ': '요', 'ㅜ': '우', 'ㅠ': '유', 'ㅡ': '으', 'ㅣ': '이',
    'ㅐ': '애', 'ㅒ': '얘', 'ㅔ': '에', 'ㅖ': '예',
    'ㅘ': '와', 'ㅙ': '왜', 'ㅚ': '외', 'ㅝ': '워', 'ㅞ': '웨', 'ㅟ': '위', 'ㅢ': '의'
  };

  // 받침 대표음 7가지 (6-7단원 지도서 기반)
  const SND_F = {
    'ㅁ': '음', 'ㅂ': '읍', 'ㅇ': '응', 'ㄱ': '윽', 'ㄴ': '은', 'ㄹ': '을', 'ㄷ': '읃',
    'ㄲ': '윽', 'ㅋ': '윽', 'ㄳ': '윽', 'ㄺ': '윽',
    'ㄵ': '은', 'ㄶ': '은',
    'ㅅ': '읃', 'ㅆ': '읃', 'ㅈ': '읃', 'ㅊ': '읃', 'ㅌ': '읃', 'ㅎ': '읃',
    'ㄼ': '을', 'ㄽ': '을', 'ㄾ': '을', 'ㅀ': '을',
    'ㄻ': '음', 'ㅍ': '읍', 'ㅄ': '읍', 'ㄿ': '읍'
  };

  // 헷갈리기 쉬운 짝 (오답 보기 생성용)
  const DIS = {
    'ㄱ': ['ㅋ', 'ㄴ', 'ㄷ', 'ㅇ'], 'ㄴ': ['ㄷ', 'ㅁ', 'ㄹ', 'ㅇ'], 'ㄷ': ['ㅌ', 'ㄴ', 'ㄹ', 'ㄱ'],
    'ㄹ': ['ㄷ', 'ㄴ', 'ㅁ', 'ㅂ'], 'ㅁ': ['ㅂ', 'ㄴ', 'ㅇ', 'ㄷ'], 'ㅂ': ['ㅁ', 'ㅍ', 'ㅅ', 'ㄷ'],
    'ㅅ': ['ㅈ', 'ㅊ', 'ㅇ', 'ㅎ'], 'ㅇ': ['ㅎ', 'ㅁ', 'ㄴ', 'ㄱ'], 'ㅈ': ['ㅊ', 'ㅅ', 'ㄷ', 'ㄱ'],
    'ㅊ': ['ㅈ', 'ㅅ', 'ㅋ', 'ㅌ'], 'ㅋ': ['ㄱ', 'ㅌ', 'ㅍ', 'ㅊ'], 'ㅌ': ['ㄷ', 'ㅋ', 'ㅍ', 'ㄴ'],
    'ㅍ': ['ㅂ', 'ㅌ', 'ㅋ', 'ㅁ'], 'ㅎ': ['ㅇ', 'ㅅ', 'ㅈ', 'ㅊ'],
    'ㄲ': ['ㄱ', 'ㅋ', 'ㄸ', 'ㅉ'], 'ㄸ': ['ㄷ', 'ㅌ', 'ㄲ', 'ㅃ'], 'ㅃ': ['ㅂ', 'ㅍ', 'ㄸ', 'ㅆ'],
    'ㅆ': ['ㅅ', 'ㅉ', 'ㅈ', 'ㄲ'], 'ㅉ': ['ㅈ', 'ㅊ', 'ㅆ', 'ㄲ'],
    'ㅏ': ['ㅓ', 'ㅑ', 'ㅗ', 'ㅣ'], 'ㅓ': ['ㅏ', 'ㅕ', 'ㅜ', 'ㅡ'], 'ㅗ': ['ㅜ', 'ㅛ', 'ㅏ', 'ㅡ'],
    'ㅜ': ['ㅗ', 'ㅠ', 'ㅓ', 'ㅡ'], 'ㅡ': ['ㅣ', 'ㅜ', 'ㅗ', 'ㅓ'], 'ㅣ': ['ㅡ', 'ㅏ', 'ㅓ', 'ㅜ'],
    'ㅑ': ['ㅏ', 'ㅕ', 'ㅛ', 'ㅐ'], 'ㅕ': ['ㅓ', 'ㅑ', 'ㅠ', 'ㅔ'], 'ㅛ': ['ㅗ', 'ㅠ', 'ㅑ', 'ㅜ'],
    'ㅠ': ['ㅜ', 'ㅛ', 'ㅕ', 'ㅗ'], 'ㅐ': ['ㅔ', 'ㅏ', 'ㅒ', 'ㅘ'], 'ㅔ': ['ㅐ', 'ㅓ', 'ㅖ', 'ㅝ'],
    'ㅒ': ['ㅐ', 'ㅖ', 'ㅑ', 'ㅔ'], 'ㅖ': ['ㅔ', 'ㅒ', 'ㅕ', 'ㅐ'],
    'ㅘ': ['ㅝ', 'ㅙ', 'ㅚ', 'ㅏ'], 'ㅙ': ['ㅞ', 'ㅘ', 'ㅚ', 'ㅐ'], 'ㅚ': ['ㅟ', 'ㅙ', 'ㅘ', 'ㅗ'],
    'ㅝ': ['ㅘ', 'ㅟ', 'ㅞ', 'ㅓ'], 'ㅞ': ['ㅙ', 'ㅝ', 'ㅟ', 'ㅔ'], 'ㅟ': ['ㅚ', 'ㅝ', 'ㅢ', 'ㅜ'],
    'ㅢ': ['ㅟ', 'ㅚ', 'ㅡ', 'ㅣ']
  };

  function isSyllable(ch) {
    if (!ch || ch.length !== 1) return false;
    const code = ch.charCodeAt(0);
    return code >= 0xAC00 && code <= 0xD7A3;
  }

  function compose(c, v, f) {
    const ci = CHO.indexOf(c);
    const vi = JUNG.indexOf(v);
    const fi = f ? JONG.indexOf(f) : 0;
    if (ci < 0 || vi < 0 || fi < 0) return '';
    return String.fromCharCode(0xAC00 + (ci * 21 + vi) * 28 + fi);
  }

  function decompose(ch) {
    if (!isSyllable(ch)) return null;
    const n = ch.charCodeAt(0) - 0xAC00;
    const c = CHO[Math.floor(n / 588)];
    const v = JUNG[Math.floor((n % 588) / 28)];
    const f = JONG[n % 28];
    const o = orientOf(v);
    return { ch, c, v, f, o, hasF: !!f };
  }

  function orientOf(v) {
    if (!v) return 'v';
    if (HVOW.indexOf(v) >= 0) return 'h';
    if (VVOW.indexOf(v) >= 0) return 'v';
    if (VPARTS[v]) return 'm';
    return 'v';
  }

  function syllables(word) {
    return String(word || '').replace(/\s+/g, '').split('').map(decompose).filter(Boolean);
  }

  function soundOf(jamo, role) {
    if (!jamo) return '';
    if (role === 'f') return SND_F[jamo] || SND[jamo] || jamo;
    return SND[jamo] != null ? SND[jamo] : jamo;
  }

  function blendText(c, v, f) {
    if (c && v && f) {
      const openSyl = compose(c, v, '');
      const fullSyl = compose(c, v, f);
      return `${openSyl} + ${soundOf(f, 'f')} → ${fullSyl}!`;
    }
    if (c && v) {
      const fullSyl = compose(c, v, '');
      if (c === 'ㅇ') return `ㅇ + ${soundOf(v, 'v')} → ${fullSyl}!`;
      return `${soundOf(c, 'c')} + ${soundOf(v, 'v')} → ${fullSyl}!`;
    }
    if (c) return c === 'ㅇ' ? 'ㅇ (소리 없음)' : `${c} (${soundOf(c, 'c')})`;
    return '';
  }

  function classifyWord(word) {
    const syls = syllables(word);
    if (!syls.length) return { hasBatchim: false, hasDouble: false, hasExtVowel: false, tag: 'cv_basic' };
    let hasBatchim = false, hasDouble = false, hasExtVowel = false, onlyBasic7 = true;
    syls.forEach(s => {
      if (s.f) {
        hasBatchim = true;
        if (BATCHIM_7.indexOf(s.f) < 0) onlyBasic7 = false;
      }
      if (CONS_DOUBLE.indexOf(s.c) >= 0) hasDouble = true;
      if (VOW_VERT_BASIC.indexOf(s.v) < 0 && VOW_HORZ_BASIC.indexOf(s.v) < 0) hasExtVowel = true;
    });
    let tag = 'cv_basic';
    if (hasBatchim) tag = onlyBasic7 ? 'batchim_7' : 'complex';
    else if (hasDouble || hasExtVowel) tag = 'cv_ext';
    return { hasBatchim, hasDouble, hasExtVowel, onlyBasic7, tag, len: syls.length };
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function makeTilePool(role, answer, count) {
    const n = Math.max(2, Math.min(6, count || 4));
    const pool = [answer];
    const fallback = role === 'c' ? CONS_BASIC : role === 'v' ? [...VOW_VERT_BASIC, ...VOW_HORZ_BASIC] : BATCHIM_7;
    const candidates = (DIS[answer] || []).concat(fallback);
    for (let i = 0; i < candidates.length && pool.length < n; i++) {
      const cand = candidates[i];
      if (cand && cand !== answer && pool.indexOf(cand) < 0) {
        pool.push(cand);
      }
    }
    return shuffle(pool);
  }

  // 자모 바꾸기(최소대립쌍) 5학년 7단원·6학년 2·7단원 핵심 활동
  const PHONEME_SWAPS = [
    { id: 'sw1', unit: '5학년 7단원', from: '가지', to: '바지', fromEmoji: '🍆', toEmoji: '👖', sylIdx: 0, role: 'c', fromJ: 'ㄱ', toJ: 'ㅂ' },
    { id: 'sw2', unit: '5학년 7단원', from: '하마', to: '라마', fromEmoji: '🦛', toEmoji: '🦙', sylIdx: 0, role: 'c', fromJ: 'ㅎ', toJ: 'ㄹ' },
    { id: 'sw3', unit: '5학년 7단원', from: '포도', to: '파도', fromEmoji: '🍇', toEmoji: '🌊', sylIdx: 0, role: 'v', fromJ: 'ㅗ', toJ: 'ㅏ' },
    { id: 'sw4', unit: '5학년 7단원', from: '고추', to: '고구마', fromEmoji: '🌶️', toEmoji: '🍠', sylIdx: 1, role: 'c', fromJ: 'ㅊ', toJ: 'ㄱ', skip: true },
    { id: 'sw5', unit: '5학년 7단원', from: '사자', to: '모자', fromEmoji: '🦁', toEmoji: '🧢', sylIdx: 0, role: 'c', fromJ: 'ㅅ', toJ: 'ㅁ', skip: true },
    { id: 'sw6', unit: '5학년 7단원', from: '다리', to: '오리', fromEmoji: '🦵', toEmoji: '🦆', sylIdx: 0, role: 'c', fromJ: 'ㄷ', toJ: 'ㅇ', skip: true },
    { id: 'sw7', unit: '5학년 7단원', from: '비누', to: '나무', fromEmoji: '🧼', toEmoji: '🌳', sylIdx: 0, role: 'c', fromJ: 'ㅂ', toJ: 'ㄴ', skip: true },
    { id: 'sw8', unit: '5학년 7단원', from: '바다', to: '사자', fromEmoji: '🌊', toEmoji: '🦁', sylIdx: 0, role: 'c', fromJ: 'ㅂ', toJ: 'ㅅ', skip: true },
    { id: 'sw9', unit: '5학년 7단원', from: '소파', to: '소라', fromEmoji: '🛋️', toEmoji: '🐚', sylIdx: 1, role: 'c', fromJ: 'ㅍ', toJ: 'ㄹ' },
    { id: 'sw10', unit: '5학년 7단원', from: '구두', to: '호두', fromEmoji: '👞', toEmoji: '🥜', sylIdx: 0, role: 'c', fromJ: 'ㄱ', toJ: 'ㅎ', skip: true },
    { id: 'sw11', unit: '6학년 2단원', from: '오리', to: '요리', fromEmoji: '🦆', toEmoji: '🍳', sylIdx: 0, role: 'v', fromJ: 'ㅗ', toJ: 'ㅛ' },
    { id: 'sw12', unit: '6학년 2단원', from: '거미', to: '개미', fromEmoji: '🕷️', toEmoji: '🐜', sylIdx: 0, role: 'v', fromJ: 'ㅓ', toJ: 'ㅐ' },
    { id: 'sw13', unit: '6학년 7단원', from: '밤', to: '밥', fromEmoji: '🌰', toEmoji: '🍚', sylIdx: 0, role: 'f', fromJ: 'ㅁ', toJ: 'ㅂ' },
    { id: 'sw14', unit: '6학년 7단원', from: '곰', to: '공', fromEmoji: '🐻', toEmoji: '⚽', sylIdx: 0, role: 'f', fromJ: 'ㅁ', toJ: 'ㅇ' },
    { id: 'sw15', unit: '6학년 7단원', from: '달', to: '발', fromEmoji: '🌙', toEmoji: '🦶', sylIdx: 0, role: 'c', fromJ: 'ㄷ', toJ: 'ㅂ' },
    { id: 'sw16', unit: '6학년 7단원', from: '손', to: '돈', fromEmoji: '✋', toEmoji: '💰', sylIdx: 0, role: 'c', fromJ: 'ㅅ', toJ: 'ㄷ' }
  ].filter(x => !x.skip);

  // 오디오 엔진 (Web Speech API + Web Audio API 딩/성공음)
  let audioCtx = null;
  let soundEnabled = true;

  function getAC() {
    try {
      const C = global.AudioContext || global.webkitAudioContext;
      if (!C) return null;
      if (!audioCtx) audioCtx = new C();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (e) {
      return null;
    }
  }

  function playTone(freqs, gap, vol, dur) {
    if (!soundEnabled) return;
    const ac = getAC();
    if (!ac) return;
    const now = ac.currentTime;
    freqs.forEach((f, i) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const t0 = now + i * gap;
      osc.type = 'sine';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.04);
    });
  }

  function speak(text, rate) {
    if (!soundEnabled || !text) return;
    try {
      if (!global.speechSynthesis) return;
      global.speechSynthesis.cancel();
      const u = new global.SpeechSynthesisUtterance(String(text));
      u.lang = 'ko-KR';
      u.rate = rate || 0.85;
      global.speechSynthesis.speak(u);
    } catch (e) {}
  }

  const Audio = {
    setEnabled(v) {
      soundEnabled = !!v;
      if (!soundEnabled) {
        try { global.speechSynthesis && global.speechSynthesis.cancel(); } catch (e) {}
      }
    },
    isEnabled() { return soundEnabled; },
    speak,
    pop() { playTone([520], 0, 0.06, 0.14); },
    ding() { playTone([784], 0, 0.08, 0.35); },
    softBump() { playTone([260, 220], 0.07, 0.05, 0.16); },
    praise() { playTone([523.25, 659.25, 783.99, 1046.5], 0.09, 0.08, 0.42); }
  };

  global.HangulEngine = {
    CHO, JUNG, JONG,
    CONS_BASIC, CONS_DOUBLE,
    VOW_VERT_BASIC, VOW_HORZ_BASIC, VOW_VERT_EXT, VOW_HORZ_EXT, VOW_COMP,
    BATCHIM_7, BATCHIM_EXT,
    isSyllable, compose, decompose, orientOf, syllables,
    soundOf, blendText, classifyWord, makeTilePool,
    PHONEME_SWAPS, Audio
  };
})(window);
