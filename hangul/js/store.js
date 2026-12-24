/*
 * store.js — 「글자 짝꿍 v2」 로컬 저장소 · 학생 프리셋 · 빠른 일괄 낱말 관리 · JSON 내보내기/가져오기
 * 모든 데이터(꾸러미·사진·기록)는 이 기기의 브라우저(localStorage)에만 저장됩니다.
 */
(function (global) {
  'use strict';

  const LS_PACKS = 'hangul-v2.packs';
  const LS_SETTINGS = 'hangul-v2.settings';
  const LS_PRESETS = 'hangul-v2.presets';
  const LS_LOGS = 'hangul-v2.logs';

  const DEFAULT_SETTINGS = {
    supportLevel: 1,       // 1: 따라 조립, 2: 빈칸 채우기, 3: 스스로 조합, 4: 자유 자석판
    inputMode: 'tile',     // 'tile': 원터치 자석 타일, 'pad': 색깔 미니 자모판
    roundSize: 5,          // 3, 5, 10, 0(전체)
    requireConfirm: false, // 기본값 false = 원터치 즉시 결합 (충동 터치 학생용 2단계 확인 옵션)
    hintSec: 6,            // 시간 지연 도움(초)
    soundOn: true,
    activePresetId: 'preset-a'
  };

  const DEFAULT_PRESETS = [
    {
      id: 'preset-a',
      name: '학생 A',
      settings: { supportLevel: 1, inputMode: 'tile', roundSize: 5, requireConfirm: false, hintSec: 5 }
    },
    {
      id: 'preset-b',
      name: '학생 B',
      settings: { supportLevel: 2, inputMode: 'pad', roundSize: 5, requireConfirm: false, hintSec: 8 }
    }
  ];

  function uid(prefix) {
    return `${prefix || 'id'}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function loadJson(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed != null ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  // ── 설정 ──
  function getSettings() {
    return Object.assign({}, DEFAULT_SETTINGS, loadJson(LS_SETTINGS, {}));
  }

  function saveSettings(patch) {
    const next = Object.assign(getSettings(), patch || {});
    saveJson(LS_SETTINGS, next);
    return next;
  }

  // ── 학생 프리셋 ──
  function getPresets() {
    const arr = loadJson(LS_PRESETS, null);
    return Array.isArray(arr) && arr.length ? arr : DEFAULT_PRESETS.slice();
  }

  function savePresets(list) {
    saveJson(LS_PRESETS, list);
  }

  function addPreset(name, settings) {
    const list = getPresets();
    const clean = String(name || '').trim().slice(0, 12) || `학생 ${list.length + 1}`;
    const p = {
      id: uid('preset'),
      name: clean,
      settings: {
        supportLevel: settings.supportLevel,
        inputMode: settings.inputMode,
        roundSize: settings.roundSize,
        requireConfirm: !!settings.requireConfirm,
        hintSec: settings.hintSec || 6,
        help: settings.help || null
      }
    };
    list.push(p);
    savePresets(list);
    return p;
  }

  function deletePreset(id) {
    const list = getPresets().filter(p => p.id !== id);
    if (list.length) savePresets(list);
    return list;
  }

  // ── 낱말 파싱 & 일괄 생성 ──
  function cleanWordText(raw) {
    let s = String(raw == null ? '' : raw);
    if (s.normalize) s = s.normalize('NFC');
    // 괄호 안 제거
    s = s.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ');
    // 완성형 한글만 추출
    const w = s.replace(/[^가-힣]/g, '').trim();
    if (!w || w.length > 16) return '';
    return w;
  }

  function parseBulkWords(rawText) {
    const parts = String(rawText || '').split(/[\n\r,，、·/|;]+/);
    const seen = new Set();
    const out = [];
    parts.forEach(part => {
      const w = cleanWordText(part);
      if (w && !seen.has(w)) {
        seen.add(w);
        out.push(w);
      }
    });
    return out;
  }

  function buildWordItem(word, opts) {
    opts = opts || {};
    const CW = global.CurriculumWords;
    const HE = global.HangulEngine;
    const cls = HE ? HE.classifyWord(word) : { tag: 'cv_basic', hasBatchim: false };
    return {
      id: opts.id || uid('w'),
      word,
      emoji: opts.emoji || (CW ? CW.emojiFor(word) : '🔤'),
      photo: opts.photo || '',
      aac: opts.aac != null ? opts.aac : (CW ? CW.aacFor(word, opts.topic) : ''),
      diffTag: cls.tag,
      hasBatchim: !!cls.hasBatchim
    };
  }

  // ── 내 꾸러미 ──
  function getMyPacks() {
    const arr = loadJson(LS_PACKS, null);
    if (Array.isArray(arr)) return arr;
    // 최초 방문 시 예시 "우리 반 꾸러미" 1개 자동 생성
    const initial = [{
      id: 'my-class-default',
      name: '우리 반 꾸러미',
      desc: '자주 쓰는 생활 낱말을 모아 두었어요',
      builtin: false,
      createdAt: Date.now(),
      words: ['사과', '바나나', '우유', '칫솔', '수건', '비누'].map(w => buildWordItem(w))
    }];
    saveJson(LS_PACKS, initial);
    return initial;
  }

  function saveMyPacks(packs) {
    return saveJson(LS_PACKS, packs);
  }

  function findPackById(id) {
    const builtin = (global.CurriculumWords ? global.CurriculumWords.CURRICULUM_PACKS : []).find(p => p.id === id);
    if (builtin) return builtin;
    return getMyPacks().find(p => p.id === id) || null;
  }

  function createPack(name, words) {
    const packs = getMyPacks();
    const pack = {
      id: uid('pack'),
      name: String(name || '새 꾸러미').trim().slice(0, 24) || '새 꾸러미',
      desc: '내가 만든 꾸러미',
      builtin: false,
      createdAt: Date.now(),
      words: Array.isArray(words) ? words.map(w => typeof w === 'string' ? buildWordItem(w) : buildWordItem(w.word, w)) : []
    };
    packs.unshift(pack);
    saveMyPacks(packs);
    return pack;
  }

  function clonePack(sourcePack) {
    const words = (sourcePack.words || []).map(w => buildWordItem(w.word, { emoji: w.emoji, photo: w.photo, aac: w.aac }));
    return createPack(`${sourcePack.name} (복사)`, words);
  }

  function renamePack(packId, newName) {
    const packs = getMyPacks();
    const p = packs.find(x => x.id === packId);
    if (!p) return null;
    p.name = String(newName || '').trim().slice(0, 24) || p.name;
    saveMyPacks(packs);
    return p;
  }

  function deletePack(packId) {
    const packs = getMyPacks().filter(x => x.id !== packId);
    saveMyPacks(packs);
    return packs;
  }

  function addWordsToPack(packId, wordInputs) {
    const packs = getMyPacks();
    const p = packs.find(x => x.id === packId);
    if (!p) return { added: 0, skipped: 0, pack: null };
    const existing = new Set(p.words.map(w => w.word));
    let added = 0, skipped = 0;
    wordInputs.forEach(item => {
      const rawWord = typeof item === 'string' ? item : item.word;
      const w = cleanWordText(rawWord);
      if (!w || existing.has(w)) { skipped++; return; }
      existing.add(w);
      p.words.push(buildWordItem(w, typeof item === 'object' ? item : {}));
      added++;
    });
    saveMyPacks(packs);
    return { added, skipped, pack: p };
  }

  function removeWordsFromPack(packId, wordIds) {
    const idSet = new Set(wordIds);
    const packs = getMyPacks();
    const p = packs.find(x => x.id === packId);
    if (!p) return null;
    p.words = p.words.filter(w => !idSet.has(w.id));
    saveMyPacks(packs);
    return p;
  }

  function reorderPackWord(packId, fromIdx, toIdx) {
    const packs = getMyPacks();
    const p = packs.find(x => x.id === packId);
    if (!p || fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= p.words.length || toIdx >= p.words.length) return p;
    const [moved] = p.words.splice(fromIdx, 1);
    p.words.splice(toIdx, 0, moved);
    saveMyPacks(packs);
    return p;
  }

  function updateWordPhoto(packId, wordId, dataUrl) {
    const packs = getMyPacks();
    const p = packs.find(x => x.id === packId);
    if (!p) return null;
    const w = p.words.find(x => x.id === wordId);
    if (!w) return null;
    w.photo = dataUrl || '';
    saveMyPacks(packs);
    return p;
  }

  // ── 이미지 리사이즈 (로컬 저장 최적화 & 인쇄 선명도 확보) ──
  function resizeImageToDataUrl(file, maxSize) {
    maxSize = maxSize || 360;
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('파일을 읽지 못했어요'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('그림 형식을 열 수 없어요'));
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const side = Math.min(img.width, img.height);
          const sx = (img.width - side) / 2;
          const sy = (img.height - side) / 2;
          canvas.width = maxSize;
          canvas.height = maxSize;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, maxSize, maxSize);
          ctx.drawImage(img, sx, sy, side, side, 0, 0, maxSize, maxSize);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // ── 내보내기 / 가져오기 ──
  function exportPackJson(pack) {
    return JSON.stringify({
      format: 'hangul-jjakgung-v2',
      version: 2,
      exportedAt: new Date().toISOString(),
      pack: {
        name: pack.name,
        words: pack.words.map(w => ({ word: w.word, emoji: w.emoji, photo: w.photo || '', aac: w.aac || '' }))
      }
    }, null, 2);
  }

  function importPackJson(rawText) {
    let data;
    try { data = JSON.parse(rawText); } catch (e) { return { ok: false, msg: 'JSON 파일 형식이 올바르지 않아요.' }; }
    // v2 포맷 또는 v1(jm-hangul-pack) 포맷 모두 호환!
    if (data && data.format === 'hangul-jjakgung-v2' && data.pack) {
      const created = createPack(data.pack.name || '가져온 꾸러미', data.pack.words || []);
      return { ok: true, pack: created };
    }
    if (data && data.format === 'jm-hangul-pack' && Array.isArray(data.packs) && data.packs.length) {
      const first = data.packs[0];
      const created = createPack(first.name || '가져온 꾸러미', first.words || []);
      return { ok: true, pack: created };
    }
    return { ok: false, msg: '글자 짝꿍 꾸러미 파일이 아니에요.' };
  }

  // ── 상황판·급식판 활동 낱말 자동 수집 (중복 절대 불가) ──
  const BOARD_PACK_ID = 'board-collected';

  function recordBoardWords(items, sourceLabel) {
    if (!Array.isArray(items) || !items.length) return { added: 0, total: 0 };
    const packs = getMyPacks();
    let pack = packs.find(p => p.id === BOARD_PACK_ID);
    if (!pack) {
      pack = {
        id: BOARD_PACK_ID,
        name: '🌟 상황판에서 모은 낱말',
        desc: '정문·배봉 상황판과 급식판에서 활동한 낱말이 자동으로 모여요 (중복 제외)',
        builtin: false,
        isBoardPack: true,
        createdAt: Date.now(),
        words: []
      };
      packs.unshift(pack);
    }
    const existing = new Set(pack.words.map(w => w.word));
    let added = 0;
    items.forEach(raw => {
      const rawWord = typeof raw === 'string' ? raw : (raw && raw.word);
      const w = cleanWordText(rawWord);
      if (!w || existing.has(w)) return;
      existing.add(w);
      const pic = (raw && typeof raw === 'object' && (raw.photo || (raw.pic && !/^\s*</.test(raw.pic) ? raw.pic : ''))) || '';
      const emoji = (raw && typeof raw === 'object' && raw.emoji) || '';
      const aac = (raw && typeof raw === 'object' && raw.aac != null) ? raw.aac : undefined;
      const item = buildWordItem(w, { emoji, photo: pic, aac });
      if (sourceLabel) item.sourceLabel = sourceLabel;
      pack.words.unshift(item);
      added++;
    });
    if (pack.words.length > 300) pack.words.length = 300; // 전자칠판에서 1년 내내 써도 저장 칸이 차지 않게 최근 300낱말까지만
    if (added > 0) saveMyPacks(packs);
    return { added, total: pack.words.length, pack };
  }

  // ── 학습 기록 (최근 30회) ──
  function getLogs() {
    const arr = loadJson(LS_LOGS, []);
    return Array.isArray(arr) ? arr : [];
  }

  function addLog(entry) {
    const logs = getLogs();
    logs.unshift(Object.assign({ id: uid('log'), date: new Date().toISOString() }, entry));
    saveJson(LS_LOGS, logs.slice(0, 30));
    return logs;
  }

  function clearLogs() {
    saveJson(LS_LOGS, []);
  }

  global.HangulStore = {
    getSettings, saveSettings,
    getPresets, addPreset, deletePreset,
    parseBulkWords, cleanWordText, buildWordItem,
    getMyPacks, saveMyPacks, findPackById,
    createPack, clonePack, renamePack, deletePack,
    addWordsToPack, removeWordsFromPack, reorderPackWord, updateWordPhoto,
    resizeImageToDataUrl,
    exportPackJson, importPackJson,
    BOARD_PACK_ID, recordBoardWords,
    getLogs, addLog, clearLogs
  };
})(window);
