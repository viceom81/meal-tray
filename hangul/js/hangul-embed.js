/*
 * hangul-embed.js — 정문·배봉 상황판 & 급식판에서 열리는 「글자 짝꿍 v2」 임베드 모달
 * - 지연 로딩(Lazy-Load)으로 처음 열 때만 로드되어 상황판 초기 속도에 영향 없음
 * - 원터치 자석 조립 · 동적 글자 짜임 · 실시간 합성 소리 · 색깔 미니 자모판 · AAC 문장 확장
 * - 활동한 낱말을 자동으로 localStorage('hangul-v2.packs')의 「🌟 상황판에서 모은 낱말」에 중복 없이 누적!
 */
(function (global) {
  'use strict';

  // 이 파일은 weather/js/hangul-flip.js 가 불러요. 교실에 켜 둔 옛 화면(esc 를 안 내주는 옛 hangul-flip.js)이 이 새 파일을 받아도 열리게 대신할 것을 둬요
  const esc = (global.JMHangulFlip && global.JMHangulFlip.esc) || (global.JMUtil && global.JMUtil.esc) ||
    (s => { const i = document.createElement('i'); i.textContent = s == null ? '' : s; return i.innerHTML.replace(/"/g, '&quot;'); });

  function injectEmbedCss() {
    if (document.getElementById('hgv2-embed-css')) return;
    const s = document.createElement('style');
    s.id = 'hgv2-embed-css';
    s.textContent = `
      html.hf-cover #stage, html.hf-cover #stage *, html.hf-cover #stage *::before, html.hf-cover #stage *::after { visibility: hidden !important; animation-play-state: paused !important; }
      @media (min-width: 1700px) and (min-height: 900px) { .hgv2-overlay .hgv2-inner { zoom: 1.45; --u: calc(min(0.078125vw, 0.126vh) / 1.45); } }
      .hf-root.hgv2-overlay {
        position: fixed; inset: 0; z-index: 99990;
        background: #FFF8EE; color: #3B2F26;
        font-family: 'Noto Sans KR', -apple-system, BlinkMacSystemFont, 'Malgun Gothic', sans-serif;
        display: flex; flex-direction: column; overflow-y: auto;
        padding: 14px 18px 24px; box-sizing: border-box;
      }
      @media (min-width: 1700px) and (min-height: 900px) { /* 전자칠판(1.45배로 보임): 39px × 1.45 = 56px */
        .hgv2-overlay .hgv2-bar :is(.hgv2-qbtn, .btn, .hgv2-app-link) { min-height: 39px; }
        .hgv2-overlay .hgv2-bar .circle-btn.sm { width: 39px; height: 39px; }
      }
      @media (max-width: 960px) and (orientation: portrait) {
        .hf-root.hgv2-overlay { padding: 8px 12px 14px; }
        .hgv2-overlay .hgv2-inner { gap: 8px; }
        .hgv2-overlay .hgv2-bar { padding-bottom: 6px; }
        .hgv2-overlay .hgv2-collect-pill, .hgv2-overlay .mini-brand { display: none; }
        .hgv2-overlay .hgv2-bar :is(.hgv2-qbtn, .btn, .hgv2-app-link) { min-height: 44px; }
        .hgv2-overlay .hgv2-bar .circle-btn.sm { width: 44px; height: 44px; }
      }
      @media (max-width: 480px) and (orientation: portrait) {
        .hgv2-overlay .hgv2-title-pill { display: none; }
        .hgv2-overlay .hgv2-qbtn { padding: 6px 8px; white-space: nowrap; }
        .hgv2-overlay .hgv2-word-strip { padding: 0; }
      }
      @media (orientation: landscape) and (max-height: 500px) { /* 눕힌 폰: 위쪽 줄은 한 줄로, 조각이 바로 보이게 */
        .hf-root.hgv2-overlay { padding: 6px 12px; }
        .hgv2-overlay .hgv2-inner { gap: 6px; max-width: none; }
        .hgv2-overlay .hgv2-bar, .hgv2-overlay .hgv2-bar-l, .hgv2-overlay .hgv2-bar-r { flex-wrap: nowrap; gap: 6px; }
        .hgv2-overlay .hgv2-bar { padding-bottom: 4px; }
        .hgv2-overlay .hgv2-collect-pill, .hgv2-overlay .mini-brand, .hgv2-overlay .hgv2-title-pill { display: none; }
        .hgv2-overlay .hgv2-qbtn { min-height: 38px; padding: 4px 9px; white-space: nowrap; }
        .hgv2-overlay .hgv2-bar :is(.btn, .hgv2-app-link) { min-height: 44px; padding: 4px 9px; white-space: nowrap; }
        .hgv2-overlay .hgv2-bar .circle-btn.sm { width: 44px; height: 44px; flex: none; }
        .hgv2-overlay .hgv2-word-strip { padding: 0; }
        .hgv2-overlay .hgv2-wtab { padding: 4px 12px; }
      }
      @media (min-width: 961px) and (min-height: 501px) and (orientation: landscape) { .hgv2-overlay .hgv2-inner { max-width: none; } }
      .hgv2-overlay * { box-sizing: border-box; }
      .hgv2-inner { max-width: 1120px; width: 100%; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; flex: 1; }
      .hgv2-bar {
        display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
        padding-bottom: 10px; border-bottom: 1.5px solid #F0E2CF;
      }
      .hgv2-bar-l, .hgv2-bar-r { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .hgv2-title-pill {
        background: #FFF0EB; border: 1.5px solid #F6B29C; color: #B84220;
        border-radius: 999px; padding: 6px 14px; font-size: 15px; font-weight: 900;
      }
      .hgv2-quick-seg { display: inline-flex; background: #F5ECE0; padding: 3px; border-radius: 11px; gap: 3px; }
      .hgv2-qbtn {
        border: none; background: transparent; padding: 6px 11px; border-radius: 8px;
        font-size: 13px; font-weight: 800; cursor: pointer; color: #6B5A4C;
      }
      .hgv2-qbtn.active { background: #F0805F; color: #FFFFFF; }
      .hgv2-collect-pill {
        display: inline-flex; align-items: center; gap: 5px;
        background: #E0F2FE; border: 1.5px solid #7DD3FC; color: #0369A1;
        border-radius: 999px; padding: 5px 12px; font-size: 13px; font-weight: 800;
      }
      .hgv2-app-link {
        text-decoration: none; display: inline-flex; align-items: center; gap: 5px;
        background: #FFFFFF; border: 1.5px solid #EBDAC5; color: #3B2F26;
        border-radius: 10px; padding: 7px 12px; font-size: 13.5px; font-weight: 800;
      }
      .hgv2-app-link:hover { background: #FFF5EA; }
      .hgv2-word-strip {
        display: flex; gap: 8px; overflow-x: auto; padding: 2px 0 4px;
      }
      .hgv2-wtab {
        flex: none; padding: 6px 13px; border-radius: 999px;
        border: 1.5px solid #EBDAC5; background: #FFFFFF;
        font-size: 14px; font-weight: 800; cursor: pointer; color: #5B4636;
      }
      .hgv2-wtab.active { background: #F0805F; border-color: #F0805F; color: #FFFFFF; }
      .hgv2-wtab.done { background: #DCFCE7; border-color: #86EFAC; color: #166534; }
      .hgv2-pic-wrap {
        width: 100%; height: 100%; display: flex; align-items: center; justify-content: center;
      }
      .hgv2-pic-wrap img { width: 100%; height: 100%; object-fit: contain; }
      .hgv2-pic-wrap svg:not(.wp) { width: 82%; height: 82%; }
    `;
    (document.head || document.documentElement).appendChild(s);
  }

  function restBoard(on) {
    try {
      document.documentElement.classList.toggle('hf-cover', !!on);
      if (global.JMFxLite && global.JMFxLite.sync) global.JMFxLite.sync();
    } catch (e) {}
    try {
      if (global.parent && global.parent !== global) {
        global.parent.document.documentElement.classList.toggle('hf-behind', !!on);
      }
    } catch (e) {}
  }

  function resolveWords(options) {
    const Wd = global.JMHangulWords;
    const CW = global.CurriculumWords;
    const ST = global.HangulStore;

    function normArr(arr, src) {
      const seen = new Set();
      const out = [];
      (arr || []).forEach(x => {
        const rawW = typeof x === 'string' ? x : (x && x.word);
        const w = ST.cleanWordText(rawW);
        if (!w || seen.has(w)) return;
        seen.add(w);
        const obj = typeof x === 'object' && x ? x : {};
        out.push({
          word: w,
          say: obj.say || w,
          pic: obj.pic || obj.img || '',
          photo: obj.photo || '',
          tag: obj.tag || '',
          sourceLabel: obj.sourceLabel || '',
          emoji: obj.emoji || CW.emojiFor(w),
          aac: obj.aac || CW.aacFor(w),
          source: obj.source || src || options.source || 'board'
        });
      });
      return out;
    }

    if (typeof options.words === 'string') {
      if (Wd && typeof Wd.get === 'function') {
        return Promise.resolve(Wd.get(options.words)).then(arr => {
          const list = normArr(arr, options.words);
          return list.length ? list : normArr(CW.CURRICULUM_PACKS[4].words.slice(0, 8), 'basic');
        }).catch(() => normArr(CW.CURRICULUM_PACKS[4].words.slice(0, 8), 'basic'));
      }
    }
    if (Array.isArray(options.words) && options.words.length) {
      return Promise.resolve(normArr(options.words, options.source));
    }
    // 기본값: 상황판에서 모은 낱말이 있으면 그것 먼저, 없으면 5학년 기본 CV 낱말
    const myPacks = ST.getMyPacks();
    const boardPack = myPacks.find(p => p.id === ST.BOARD_PACK_ID);
    if (boardPack && boardPack.words.length >= 3) {
      return Promise.resolve(normArr(boardPack.words.slice(0, 10), 'board'));
    }
    return Promise.resolve(normArr(CW.CURRICULUM_PACKS[4].words.slice(0, 8), 'basic'));
  }

  let current = null; // 지금 열린 창(두 번 열리면 앞의 것을 소리·시계·키 듣기까지 깨끗이 닫아요)

  function open(host, options) {
    options = options || {};
    if (current) current.close(true);
    injectEmbedCss();

    const HE = global.HangulEngine;
    const CW = global.CurriculumWords;
    const ST = global.HangulStore;
    host = host || document.body;

    // 기존 열려 있는 모달이 있으면 정리
    document.querySelectorAll('.hf-root.hgv2-overlay').forEach(el => el.remove());

    let settings = ST.getSettings();
    // 상황판 관리 화면에서 정한 수준·도움 시간(jm.level.hangul)을 따라요. 창 안에서 바꾸면 거기에도 같이 적어요
    const rec = (global.JMHangulFlip && global.JMHangulFlip.loadRec && global.JMHangulFlip.loadRec()) || {};
    const lv0 = Math.round(+options.level || +rec.level || 0);
    if (lv0 >= 1 && lv0 <= 3) settings = Object.assign({}, settings, { supportLevel: lv0 });
    if (+rec.hintSec >= 3 && +rec.hintSec <= 60) settings = Object.assign({}, settings, { hintSec: +rec.hintSec });
    // 도움(촉구) 정도(js/help.js). 옛 hangul-flip.js 가 이 파일만 새로 받은 화면이면 예전과 똑같이 움직여요
    const HH = global.HangulHelp;
    const helpPlan = wrongs => HH ? HH.plan(settings.help, settings.hintSec, wrongs) : { glow: Math.max(3, settings.hintSec || 6) * 1000, dim: Math.max(3, settings.hintSec || 6) * 1000 + 3500, say: false };
    const ghostFor = lv => HH ? HH.ghostOn(settings.help, lv) : lv === 1;
    let soundOn = options.soundOn ? !!options.soundOn() : true; // 🔊 단추는 이번에 연 동안만(한 번 끈 것이 계속 남지 않게)
    HE.Audio.setEnabled(soundOn);

    const say = text => {
      if (!soundOn || !text) return;
      if (typeof options.speak === 'function') { try { options.speak(text); return; } catch (e) {} }
      HE.Audio.speak(text);
    };
    const ding = () => {
      if (!soundOn) return;
      if (typeof options.chime === 'function') { try { options.chime(); return; } catch (e) {} }
      HE.Audio.ding();
    };

    const root = document.createElement('div');
    root.className = 'hf-root hgv2-overlay';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', '글자 짝꿍');

    const titleText = options.title || (options.source ? `오늘의 낱말: ${options.source}` : '글자 짝꿍');
    const hangulAppUrl = (function () {
      const p = location.pathname;
      if (p.indexOf('/weather/') >= 0 || p.indexOf('/tray/') >= 0) return '../hangul/';
      return './hangul/';
    })();

    root.innerHTML = `
      <div class="hgv2-inner">
        <header class="hgv2-bar">
          <div class="hgv2-bar-l">
            <span class="mini-brand"><span>🐰</span><b>글자 짝꿍</b></span>
            <span class="hgv2-title-pill">${esc(titleText)}</span>
            <div class="hgv2-quick-seg" data-seg="lv">
              <button type="button" class="hgv2-qbtn" data-lv="1">① 따라</button>
              <button type="button" class="hgv2-qbtn" data-lv="2">② 빈칸</button>
              <button type="button" class="hgv2-qbtn" data-lv="3">③ 스스로</button>
            </div>
            <div class="hgv2-quick-seg" data-seg="in">
              <button type="button" class="hgv2-qbtn" data-in="tile">원터치</button>
              <button type="button" class="hgv2-qbtn" data-in="pad">자모판</button>
            </div>
          </div>
          <div class="hgv2-bar-r">
            <span class="hgv2-collect-pill" id="hgv2CollectBadge">🌟 모은 낱말 0개</span>
            ${HH ? '<button type="button" class="btn outline-coral sm" data-a="help">🙋 도움</button>' : ''}
            <button type="button" class="btn outline-coral sm" data-a="demo">👀 시범</button>
            <a class="hgv2-app-link" href="${esc(hangulAppUrl)}" target="_blank" rel="noopener">📖 전체 앱</a>
            <button type="button" class="circle-btn sm" data-a="snd" aria-label="소리 켜기 끄기">${soundOn ? '🔊' : '🔇'}</button>
            <button type="button" class="circle-btn sm hf-x" data-a="close" aria-label="닫기">✕</button>
          </div>
        </header>

        <div class="hgv2-word-strip" id="hgv2WordStrip"></div>

        <main class="learn-grid">
          <aside class="learn-left">
            <button type="button" class="picture-card" data-a="pic" aria-label="그림 눌러 소리 듣기">
              <span class="pic-speaker" aria-hidden="true">🔊</span>
              <div class="pic-visual hgv2-pic-wrap" id="hgv2Pic"></div>
            </button>
            <div class="syl-progress-box" id="hgv2Syls"></div>
            <div class="left-meta">
              <span class="meta-pill" id="hgv2Meta"></span>
              <button type="button" class="btn ghost xs" data-a="ghost">👁️ 글자 보기</button>
            </div>
          </aside>

          <section class="learn-center">
            <div class="magnet-board">
              <div class="magnet-frame orient-v" id="hgv2Frame"></div>
              <div class="blend-banner" id="hgv2Banner" aria-live="polite"></div>
            </div>
            <div class="complete-bar" id="hgv2DoneBar" hidden>
              <div class="complete-msg">🎉 잘했어요! <b id="hgv2DoneWord"></b></div>
              <div class="complete-actions">
                <button type="button" class="btn aac-btn" id="hgv2Aac" hidden></button>
                <button type="button" class="btn primary" data-a="next">다음 낱말 →</button>
              </div>
            </div>
          </section>

          <aside class="learn-right">
            <p class="picker-prompt" id="hgv2Prompt">자음을 톡 눌러 붙여요</p>
            <div class="tile-area" id="hgv2Tiles"></div>
          </aside>
        </main>
      </div>
      <div class="hp-back" id="hgv2Help" role="dialog" aria-modal="true" aria-label="도움 정하기" hidden>
        <div class="hp-box">
          <div class="hp-head"><h2>🙋 도움 정하기</h2><button type="button" class="btn primary" data-a="helpclose">다 됐어요</button></div>
          <div id="hgv2HelpBody"></div>
        </div>
      </div>
    `;

    host.appendChild(root);
    restBoard(true);

    const q = sel => root.querySelector(sel);
    const state = {
      closed: false,
      words: [],
      wi: 0,
      doneSet: new Set(),
      syls: [],
      si: 0,
      todo: [],
      filled: { c: '', v: '', f: '' },
      showGhost: ghostFor(settings.supportLevel || 1),
      busy: false,
      timers: [],
      totalSlots: 0,
      firstTryRight: 0,
      slotWrong: 0,
      missed: {}
    };

    function clearTimers() { state.timers.forEach(clearTimeout); state.timers = []; }
    function later(fn, ms) { const t = setTimeout(() => { if (!state.closed) fn(); }, ms); state.timers.push(t); return t; }

    function updateCollectBadge() {
      const packs = ST.getMyPacks();
      const bp = packs.find(p => p.id === ST.BOARD_PACK_ID);
      const n = bp ? bp.words.length : 0;
      const el = q('#hgv2CollectBadge');
      if (el) el.textContent = `🌟 글자 짝꿍 누적 ${n}개`;
    }

    function syncQuickBtns() {
      const lv = Math.min(3, Math.max(1, settings.supportLevel || 1));
      root.querySelectorAll('[data-lv]').forEach(b => b.classList.toggle('active', Number(b.dataset.lv) === lv));
      root.querySelectorAll('[data-in]').forEach(b => b.classList.toggle('active', b.dataset.in === (settings.inputMode || 'tile')));
    }

    // 「글자 안 비추기」로 정했으면 답이 되는 낱말 글도 가려요(👁️ 보기를 누르면 보여요)
    function hideWord() { return !state.showGhost && !!HH && HH.clean(settings.help).ghost === 'off'; }

    function renderWordStrip() {
      const strip = q('#hgv2WordStrip');
      strip.innerHTML = state.words.map((w, i) =>
        `<button type="button" class="hgv2-wtab${i === state.wi ? ' active' : ''}${state.doneSet.has(i) ? ' done' : ''}" data-wi="${i}">${state.doneSet.has(i) ? '✓ ' : ''}${esc(hideWord() && !state.doneSet.has(i) ? `${i + 1}번` : w.word)}</button>`
      ).join('');
      strip.onclick = e => {
        const b = e.target.closest('[data-wi]');
        if (!b || state.busy) return;
        state.wi = Number(b.dataset.wi);
        loadWord();
      };
    }

    function picMarkup(item) {
      if (global.HangulWordPics) return global.HangulWordPics.html(item); // 낱말에 맞는 그림은 js/word-pics.js 한 곳에서 정해요(점검: hangul/check/)
      if (item.pic) {
        if (/^\s*</.test(item.pic)) return item.pic;
        return `<img src="${esc(item.pic)}" alt="${esc(item.word)}">`;
      }
      return esc(item.emoji || CW.emojiFor(item.word));
    }

    function loadWord() {
      clearTimers();
      state.busy = false;
      const item = state.words[state.wi];
      if (!item) return;
      state.syls = HE.syllables(item.word);
      state.si = 0;
      if (HH && HH.clean(settings.help).ghost !== 'auto') state.showGhost = ghostFor(settings.supportLevel || 1); // 「보기」로 잠깐 연 것은 그 낱말까지만
      q('#hgv2DoneBar').hidden = true;
      q('#hgv2Pic').innerHTML = picMarkup(item);
      q('#hgv2Meta').textContent = `${state.wi + 1} / ${state.words.length}번째`;
      q('[data-a="ghost"]').textContent = state.showGhost ? '👁️ 숨기기' : '👁️ 보기';
      renderWordStrip();
      renderSyls();
      say(item.say || item.word);
      startSyl();
    }

    function renderSyls() {
      const box = q('#hgv2Syls');
      box.innerHTML = state.syls.map((s, idx) => {
        const done = idx < state.si || (idx === state.si && !q('#hgv2DoneBar').hidden);
        const active = idx === state.si && q('#hgv2DoneBar').hidden;
        const cls = ['syl-chip'];
        if (done) cls.push('done');
        if (active) cls.push('active');
        if (!state.showGhost && !done) cls.push('ghost-off');
        return `<button type="button" class="${cls.join(' ')}" data-sp="${esc(s.ch)}">${esc(s.ch)}</button>`;
      }).join('');
      box.onclick = e => { const b = e.target.closest('[data-sp]'); if (b) say(b.dataset.sp); };
    }

    function startSyl() {
      clearTimers();
      const s = state.syls[state.si];
      state.filled = { c: '', v: '', f: '' };
      state.slotWrong = 0;
      const lv = Math.min(3, Math.max(1, settings.supportLevel || 1));
      if (lv === 2) {
        if (s.f) { state.filled.c = s.c; state.filled.v = s.v; state.todo = ['f']; }
        else if (state.si % 2 === 0) { state.filled.c = s.c; state.todo = ['v']; }
        else { state.filled.v = s.v; state.todo = ['c']; }
      } else {
        state.todo = s.f ? ['c', 'v', 'f'] : ['c', 'v'];
      }
      renderSyls();
      renderFrame();
      renderTiles();
      armHint();
    }

    function curRole() { return state.todo[0] || null; }
    function curAns() { const r = curRole(); return r ? state.syls[state.si][r] : ''; }

    function renderFrame(snappedRole, merged) {
      const s = state.syls[state.si];
      const frame = q('#hgv2Frame');
      const banner = q('#hgv2Banner');
      if (merged) {
        frame.className = 'magnet-frame';
        frame.style.display = 'flex';
        frame.style.justifyContent = 'center';
        frame.innerHTML = `<div class="merged-glyph">${esc(s.ch)}</div>`;
        banner.textContent = `✨ ${HE.blendText(s.c, s.v, s.f)}`;
        return;
      }
      frame.style.display = 'grid';
      const orient = state.filled.v ? HE.orientOf(state.filled.v) : s.o;
      frame.className = `magnet-frame orient-${orient}`;
      const role = curRole();
      const showF = s.hasF && ((state.filled.c && state.filled.v) || role === 'f' || state.filled.f);
      const slot = (r, val) => {
        const isNow = role === r;
        const ghost = !val && state.showGhost;
        const shown = val || (ghost ? s[r] : (r === 'c' ? '자음' : r === 'v' ? '모음' : '받침'));
        const cls = ['m-slot', `role-${r}`];
        if (!val) cls.push('empty');
        if (isNow) cls.push('target-now');
        if (snappedRole === r) cls.push('snapped');
        const fs = (!val && !ghost) ? 'style="font-size:20px;"' : '';
        return `<div class="${cls.join(' ')}" ${fs}>${esc(shown)}</div>`;
      };
      frame.innerHTML = slot('c', state.filled.c) + slot('v', state.filled.v) + (showF ? slot('f', state.filled.f) : '');

      if (state.filled.c && state.filled.v && !state.filled.f && s.hasF) {
        banner.textContent = `🔊 ${HE.compose(state.filled.c, state.filled.v, '')} + 받침(${HE.soundOf(s.f, 'f')}) → ?`;
      } else if (state.filled.c && state.filled.v) {
        banner.textContent = `🔊 ${HE.blendText(state.filled.c, state.filled.v, state.filled.f)}`;
      } else if (state.filled.c) {
        banner.textContent = `🔊 ${HE.blendText(state.filled.c, '', '')}`;
      } else {
        banner.textContent = hideWord() ? `🔊 ${state.si + 1}번째 글자` : `🔊 「${state.words[state.wi].word}」의 ${state.si + 1}번째 글자`;
      }
    }

    function renderTiles() {
      const role = curRole();
      const ans = curAns();
      const host = q('#hgv2Tiles');
      const prompt = q('#hgv2Prompt');
      if (!role) { host.innerHTML = ''; return; }
      prompt.textContent = role === 'c' ? '자음을 톡 눌러 붙여요' : role === 'v' ? '모음을 톡 눌러 붙여요' : '받침을 톡 눌러 붙여요';

      if (settings.inputMode === 'pad') {
        const list = role === 'c'
          ? HE.CONS_BASIC.concat(HE.CONS_DOUBLE.indexOf(ans) >= 0 ? HE.CONS_DOUBLE : [])
          : role === 'v'
            ? HE.VOW_VERT_BASIC.concat(HE.VOW_HORZ_BASIC, HE.VOW_VERT_BASIC.indexOf(ans) < 0 && HE.VOW_HORZ_BASIC.indexOf(ans) < 0 ? [ans] : [])
            : HE.BATCHIM_7.concat(HE.BATCHIM_7.indexOf(ans) < 0 ? [ans] : []);
        host.innerHTML = `<div class="mini-pad-card"><div class="pad-grid-cons">${list.map(j =>
          `<button type="button" class="pad-key ${role}" data-j="${esc(j)}">${esc(j)}</button>`
        ).join('')}</div></div>`;
      } else {
        const pool = HE.makeTilePool(role, ans, HH ? HH.clean(settings.help).tiles : 4);
        host.innerHTML = `<div class="tile-grid-2x2">${pool.map(j =>
          `<button type="button" class="jamo-tile role-${role}" data-j="${esc(j)}">${esc(j)}</button>`
        ).join('')}</div>`;
      }

      host.onclick = e => {
        const btn = e.target.closest('[data-j]');
        if (!btn || state.busy) return;
        onTap(btn.dataset.j, btn);
      };
    }

    function armHint() {
      clearTimers();
      const ans = curAns();
      if (!ans) return;
      const p = helpPlan(state.slotWrong);
      if (p.glow != null) later(() => {
        const t = root.querySelector(`#hgv2Tiles [data-j="${ans}"]`);
        if (t) t.classList.add('hint-glow');
      }, p.glow);
      if (p.say) later(() => say(HE.soundOf(ans, curRole()) || ans), Math.max(1300, p.glow));
      if (p.dim != null) later(() => {
        root.querySelectorAll('#hgv2Tiles [data-j]').forEach(el => {
          if (el.dataset.j !== ans) el.classList.add('hint-dim');
        });
      }, p.dim);
    }

    function onTap(jamo, btn) {
      const role = curRole();
      const ans = curAns();
      if (!role) return;
      say(HE.soundOf(jamo, role) || jamo);

      if (jamo === ans) {
        clearTimers();
        state.busy = true;
        state.totalSlots++;
        if (state.slotWrong === 0) state.firstTryRight++;
        state.filled[role] = jamo;
        state.todo.shift();
        state.slotWrong = 0;

        ding();
        renderFrame(role, false);

        if (state.filled.c && state.filled.v && !state.filled.f) {
          later(() => say(HE.compose(state.filled.c, state.filled.v, '')), 180);
        } else if (state.filled.c && state.filled.v && state.filled.f) {
          later(() => say(state.syls[state.si].ch), 180);
        }

        if (state.todo.length === 0) {
          later(() => { renderFrame(null, true); say(state.syls[state.si].ch); }, 400);
          later(() => {
            state.busy = false;
            if (state.si + 1 < state.syls.length) { state.si++; startSyl(); }
            else onWordDone();
          }, 1200);
        } else {
          later(() => { state.busy = false; renderFrame(); renderTiles(); armHint(); }, 520);
        }
      } else {
        state.slotWrong++;
        state.missed[ans] = (state.missed[ans] || 0) + 1;
        if (soundOn && typeof options.chime !== 'function') HE.Audio.softBump(); // 상황판이 소리를 맡으면(음소거 포함) 따로 내지 않아요
        if (btn) { btn.classList.remove('wrong-shake'); void btn.offsetWidth; btn.classList.add('wrong-shake'); }
        if (HH && HH.clean(settings.help).wrong === state.slotWrong) armHint(); // 정한 만큼 틀리면 기다리지 않고 바로 도와요
      }
    }

    function onWordDone() {
      const item = state.words[state.wi];
      state.doneSet.add(state.wi);

      // ★ 핵심: 상황판에서 활동 완료한 낱말을 「글자 짝꿍」에 중복 없이 자동 수집!
      const collected = ST.recordBoardWords([item], options.source || '상황판');
      updateCollectBadge();

      if (typeof options.chime === 'function') ding(); else if (soundOn) HE.Audio.praise();
      renderWordStrip();

      q('#hgv2DoneWord').textContent = `「${item.word}」` + (collected.added > 0 ? ' · 글자 짝꿍에 새로 담겼어요!' : '');
      const aacBtn = q('#hgv2Aac');
      if (item.aac) {
        aacBtn.hidden = false;
        aacBtn.textContent = `💬 "${item.aac}"`;
        aacBtn.onclick = () => say(item.aac);
      } else {
        aacBtn.hidden = true;
      }
      q('[data-a="next"]').textContent = state.wi + 1 < state.words.length ? '다음 낱말 →' : '다 했어요! 닫기';
      q('#hgv2DoneBar').hidden = false;
      renderSyls(); // 완성 줄을 보인 뒤에 그려야 마지막 글자까지 「됨」이 돼요
      q('#hgv2Tiles').innerHTML = '';
      q('#hgv2Prompt').textContent = '완성했어요!';
      later(() => say(item.say || item.word), 400);
    }

    function close(silent) {
      if (state.closed) return;
      state.closed = true;
      if (current && current.root === root) current = null;
      clearTimers();
      try { global.speechSynthesis && global.speechSynthesis.cancel(); } catch (e) {}
      if (state.doneSet.size > 0) {
        const acc = state.totalSlots ? Math.round((state.firstTryRight / state.totalSlots) * 100) : 100;
        ST.addLog({
          packName: titleText,
          supportLevel: settings.supportLevel || 1,
          totalWords: state.doneSet.size,
          accuracy: acc,
          stars: acc >= 85 ? 3 : acc >= 60 ? 2 : 1,
          missed: state.missed
        });
      }
      root.remove();
      restBoard(false);
      document.removeEventListener('keydown', onKey);
      if (!silent && typeof options.onClose === 'function') {
        try { options.onClose(); } catch (e) {}
      }
    }

    function openHelp() {
      if (state.busy || !HH) return;
      clearTimers();
      q('#hgv2Help').hidden = false;
      HH.panel(q('#hgv2HelpBody'), { help: settings.help, sec: settings.hintSec, onChange: (help, sec) => {
        ST.saveSettings({ help, hintSec: sec });
        settings = Object.assign({}, settings, { help, hintSec: sec });
        try { global.JMHangulFlip.saveRec({ hintSec: sec }); } catch (x) {} // 관리 화면 「힌트 대기 시간」과 같은 값
      } });
      q('[data-a="helpclose"]').focus();
    }
    function closeHelp() {
      q('#hgv2Help').hidden = true;
      if (!state.words.length || !q('#hgv2DoneBar').hidden) return; // 낱말을 다 만든 뒤면 다음 낱말부터 바뀌어요
      state.showGhost = ghostFor(settings.supportLevel || 1);
      syncGhost(); startSyl();
    }
    function syncGhost() { q('[data-a="ghost"]').textContent = state.showGhost ? '👁️ 숨기기' : '👁️ 보기'; renderWordStrip(); }

    function onKey(e) { if (e.key !== 'Escape') return; if (!q('#hgv2Help').hidden) closeHelp(); else close(); }
    document.addEventListener('keydown', onKey);

    root.addEventListener('click', e => {
      const lvBtn = e.target.closest('[data-lv]');
      if (lvBtn && !state.busy) {
        const lv = Number(lvBtn.dataset.lv);
        ST.saveSettings({ supportLevel: lv });
        settings = Object.assign({}, settings, { supportLevel: lv });
        try { global.JMHangulFlip.saveRec({ level: lv }); } catch (x) {}
        state.showGhost = ghostFor(lv);
        syncQuickBtns();
        syncGhost();
        startSyl();
        return;
      }
      const inBtn = e.target.closest('[data-in]');
      if (inBtn && !state.busy) {
        ST.saveSettings({ inputMode: inBtn.dataset.in });
        settings = Object.assign({}, settings, { inputMode: inBtn.dataset.in });
        syncQuickBtns();
        renderTiles();
        return;
      }
      const act = e.target.closest('[data-a]');
      if (!act) return;
      const a = act.dataset.a;
      if (a === 'help') openHelp();
      else if (a === 'helpclose') closeHelp();
      else if (a === 'close') close();
      else if (a === 'snd') {
        soundOn = !soundOn;
        HE.Audio.setEnabled(soundOn);
        act.textContent = soundOn ? '🔊' : '🔇';
      } else if (a === 'pic') {
        const it = state.words[state.wi];
        if (it) say(it.say || it.word);
      } else if (a === 'ghost') {
        state.showGhost = !state.showGhost;
        syncGhost();
        renderSyls();
        renderFrame();
      } else if (a === 'next') {
        if (state.wi + 1 < state.words.length) { state.wi++; loadWord(); }
        else close();
      } else if (a === 'demo' && !state.busy && curRole()) {
        const s = state.syls[state.si];
        clearTimers();
        state.busy = true;
        state.filled = { c: '', v: '', f: '' };
        renderFrame();
        later(() => { state.filled.c = s.c; renderFrame('c'); say(HE.soundOf(s.c, 'c') || s.c); }, 300);
        later(() => { state.filled.v = s.v; renderFrame('v'); say(HE.compose(s.c, s.v, '')); }, 1050);
        if (s.hasF) {
          later(() => { state.filled.f = s.f; renderFrame('f'); say(s.ch); }, 1800);
          later(() => { state.busy = false; startSyl(); }, 2700);
        } else {
          later(() => { state.busy = false; startSyl(); }, 2000);
        }
      }
    });

    syncQuickBtns();
    updateCollectBadge();

    const ready = resolveWords(options).then(words => {
      if (state.closed) return;
      state.words = words;
      if (options.startWord) {
        // 누른 낱말부터. 「요구르트/바나나」처럼 둘이 적힌 메뉴는 앞의 것부터. 목록에 없으면 맨 앞에 넣어요(말없이 다른 낱말이 열리지 않게)
        const raw = String(options.startWord);
        const first = raw.replace(/[(（\[][^)）\]]*[)）\]]/g, ' ').split(/[\n\r\/,，、&＆+＋·・|;]+/).map(ST.cleanWordText).filter(Boolean)[0] || ST.cleanWordText(raw);
        const idx = state.words.findIndex(w => w.word === first);
        if (idx >= 0) state.wi = idx;
        else if (first) state.words = [{ word: first, say: first, pic: '', emoji: CW.emojiFor(first), aac: CW.aacFor(first), source: options.source || 'board' }].concat(state.words);
      }
      loadWord();
    });

    current = { close, root, state, ready };
    return current;
  }

  global.HangulV2Embed = { open };
})(window);
