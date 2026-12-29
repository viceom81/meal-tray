/*
 * app.js — 「글자 짝꿍 v2」 메인 애플리케이션 컨트롤러
 * - 홈(2축 설정 · 프리셋 · 1~6학년 꾸러미)
 * - 원터치 자석 조립 학습(동적 짜임 · 실시간 합성 · 선택형 시범 · AAC 확장)
 * - 자모 바꾸기 놀이(최소대립쌍) & 자유 자석판 탐구
 * - 교사용 낱말 관리(빠른 일괄 입력 · 교육과정 낱말 은행 · 드래그 정렬 · 사진 교체 · 인쇄)
 */
(function (global) {
  'use strict';

  const HE = global.HangulEngine;
  const CW = global.CurriculumWords;
  const ST = global.HangulStore;

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let settings = ST.getSettings();
  HE.Audio.setEnabled(settings.soundOn);

  let toastTimer = 0;
  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2800);
  }

  function showView(name) {
    stopLearnTimers();
    document.querySelectorAll('.view').forEach(v => {
      v.hidden = v.dataset.view !== name;
    });
    $('app').classList.toggle('on-learn', name === 'learn'); // 학습 화면은 창 높이에 꼭 맞춰요
    window.scrollTo(0, 0);
  }

  const HH = window.HangulHelp;
  function visualHtml(item) { return window.HangulWordPics.html(item || {}); } // 낱말에 맞는 그림은 js/word-pics.js 한 곳(점검: check/)

  /* ═══════════════════════════════════════════
     1. 홈 화면
     ═══════════════════════════════════════════ */
  const SUPPORT_OPTS = [
    [1, '① 따라 조립'],
    [2, '② 빈칸 채우기'],
    [3, '③ 스스로 조합'],
    [4, '④ 자유 자석판']
  ];
  const INPUT_OPTS = [
    ['tile', '원터치 조립'],
    ['pad', '미니 자모판']
  ];
  const COUNT_OPTS = [
    [3, '3개'],
    [5, '5개'],
    [10, '10개'],
    [0, '전체']
  ];

  function renderSeg(host, opts, current, onSelect) {
    host.innerHTML = opts.map(([val, label]) =>
      `<button type="button" class="seg-btn${String(val) === String(current) ? ' active' : ''}" data-val="${esc(val)}">${esc(label)}</button>`
    ).join('');
    host.onclick = e => {
      const btn = e.target.closest('button[data-val]');
      if (!btn) return;
      onSelect(btn.dataset.val);
    };
  }

  function renderPresets() {
    const presets = ST.getPresets();
    const host = $('presetBar');
    host.innerHTML = presets.map(p =>
      `<button type="button" class="preset-pill${settings.activePresetId === p.id ? ' active' : ''}" data-pid="${esc(p.id)}">● ${esc(p.name)}</button>`
    ).join('') + `<button type="button" class="preset-pill add" id="btnAddPreset">＋ 프리셋</button>`;

    host.onclick = e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.id === 'btnAddPreset') {
        const name = window.prompt('새 학생 프리셋 이름을 입력하세요 (예: 민수, 1반 A조):', '');
        if (!name || !name.trim()) return;
        const created = ST.addPreset(name, settings);
        settings = ST.saveSettings({ activePresetId: created.id });
        renderHome();
        showToast(`「${created.name}」 프리셋을 저장했어요`);
        return;
      }
      const p = presets.find(x => x.id === btn.dataset.pid);
      if (!p) return;
      settings = ST.saveSettings(Object.assign({}, p.settings, { help: p.settings.help || null, activePresetId: p.id }));
      renderHome();
      showToast(`「${p.name}」 설정으로 바꿨어요`);
    };
  }

  function packCardHtml(pack) {
    const thumbs = pack.thumbs
      ? pack.thumbs.map(t => `<div class="thumb-tile">${esc(t)}</div>`)
      : pack.words.slice(0, 4).map(w => `<div class="thumb-tile">${visualHtml(w)}</div>`);
    while (thumbs.length < 4) thumbs.push('<div class="thumb-tile"></div>');
    const badgeHtml = pack.badge
      ? `<span class="grade-badge" style="background:${esc(pack.badgeColor || '#F0805F')}">${esc(pack.badge)}</span>`
      : pack.id === ST.BOARD_PACK_ID
        ? `<span class="grade-badge" style="background:#0284C7">상황판 자동수집</span>`
        : `<span class="grade-badge" style="background:#F0805F">내 꾸러미</span>`;
    const secondBtn = pack.builtin
      ? `<button type="button" class="btn soft" data-clone="${esc(pack.id)}">복제</button>`
      : `<button type="button" class="btn soft" data-manage="${esc(pack.id)}">관리</button>`;
    return `
      <article class="pack-card">
        <div class="pack-card-head">
          ${badgeHtml}
          <h3 class="pack-name">${esc(pack.name)}</h3>
          <span class="pack-count">${pack.words.length}개</span>
        </div>
        <p class="pack-desc">${esc(pack.desc || '')}</p>
        <div class="pack-thumbs">${thumbs.join('')}</div>
        <div class="pack-btns">
          <button type="button" class="btn primary" data-start="${esc(pack.id)}" ${pack.words.length ? '' : 'disabled'}>시작</button>
          ${secondBtn}
        </div>
      </article>`;
  }

  function renderHome() {
    settings = ST.getSettings();
    renderPresets();
    renderSeg($('segSupport'), SUPPORT_OPTS, settings.supportLevel, v => {
      const lv = Number(v);
      settings = ST.saveSettings({ supportLevel: lv, activePresetId: '' });
      renderHome();
      if (lv === 4) openFreeBoard();
    });
    renderSeg($('segInput'), INPUT_OPTS, settings.inputMode, v => {
      settings = ST.saveSettings({ inputMode: v, activePresetId: '' });
      renderHome();
    });
    renderSeg($('segCount'), COUNT_OPTS, settings.roundSize, v => {
      settings = ST.saveSettings({ roundSize: Number(v), activePresetId: '' });
      renderHome();
    });

    $('curriculumGrid').innerHTML = CW.CURRICULUM_PACKS.map(packCardHtml).join('');
    const myPacks = ST.getMyPacks();
    $('myPacksGrid').innerHTML = myPacks.length
      ? myPacks.map(packCardHtml).join('')
      : `<div class="card"><p class="helper-text">아직 만든 꾸러미가 없어요. 「빠른 낱말 만들기」나 교육과정 꾸러미의 「복제」를 눌러 보세요.</p></div>`;
  }

  document.addEventListener('click', e => {
    const startBtn = e.target.closest('[data-start]');
    if (startBtn) {
      const pack = ST.findPackById(startBtn.dataset.start);
      if (pack) startLearningSession(pack, pack.words);
      return;
    }
    const cloneBtn = e.target.closest('[data-clone]');
    if (cloneBtn) {
      const src = ST.findPackById(cloneBtn.dataset.clone);
      if (!src) return;
      const cloned = ST.clonePack(src);
      showToast(`「${cloned.name}」 꾸러미로 복제했어요`);
      openManageView(cloned.id);
      return;
    }
    const manageBtn = e.target.closest('[data-manage]');
    if (manageBtn) {
      openManageView(manageBtn.dataset.manage);
    }
  });

  $('btnNewPackHome').onclick = () => {
    const name = window.prompt('새 꾸러미 이름을 입력하세요 (예: 3월 우리 반 생활 낱말):', '');
    if (!name || !name.trim()) return;
    const p = ST.createPack(name, []);
    openManageView(p.id);
  };
  $('btnGoQuickAdd').onclick = () => openManageView();
  $('btnGoBank').onclick = () => openManageView();
  $('btnGoLogs').onclick = () => openLogsView();
  $('btnStartSwap').onclick = () => openSwapView();
  $('btnStartFree').onclick = () => openFreeBoard();

  /* ═══════════════════════════════════════════
     2. 원터치 자석 조립 학습 화면
     ═══════════════════════════════════════════ */
  const L = {
    pack: null,
    words: [],
    wi: 0,
    syls: [],
    si: 0,
    todo: [],        // 현재 음절에서 채울 역할 배열 ['c','v'] 또는 ['c','v','f'] 또는 빈칸 1개
    filled: {},      // { c: 'ㅂ', v: 'ㅏ', f: '' }
    pending: null,   // 2단계 확인 모드일 때 임시 선택 자모
    showGhost: true,
    busy: false,
    timers: [],
    totalSlots: 0,
    firstTryRight: 0,
    slotWrongCount: 0,
    missedJamos: {},
    padShowDouble: false,
    padShowExtVow: false,
    padShowExtFin: false
  };

  function stopLearnTimers() {
    L.timers.forEach(clearTimeout);
    L.timers = [];
  }
  function later(fn, ms) {
    const t = setTimeout(fn, ms);
    L.timers.push(t);
    return t;
  }

  function startLearningSession(pack, wordList) {
    if (settings.supportLevel === 4) {
      openFreeBoard();
      return;
    }
    const pool = (wordList || []).filter(w => w && w.word && HE.syllables(w.word).length > 0);
    if (!pool.length) {
      showToast('학습할 낱말이 없어요');
      return;
    }
    const limit = settings.roundSize > 0 ? Math.min(settings.roundSize, pool.length) : pool.length;
    L.pack = pack;
    L.words = pool.slice(0, limit);
    L.wi = 0;
    L.totalSlots = 0;
    L.firstTryRight = 0;
    L.missedJamos = {};
    L.showGhost = HH.ghostOn(settings.help, settings.supportLevel);

    showView('learn');
    updateSoundBtn();
    loadCurrentWord();
  }

  function updateSoundBtn() {
    $('btnLearnSound').textContent = HE.Audio.isEnabled() ? '🔊' : '🔇';
    $('btnSwapSound').textContent = HE.Audio.isEnabled() ? '🔊' : '🔇';
  }

  function loadCurrentWord() {
    stopLearnTimers();
    L.busy = false;
    const item = L.words[L.wi];
    L.syls = HE.syllables(item.word);
    L.si = 0;
    $('wordCompleteBar').hidden = true;
    $('learnVisual').innerHTML = visualHtml(item);
    $('learnMetaPill').textContent = `${L.pack.badge || L.pack.name} · ${L.wi + 1}/${L.words.length}`;
    $('btnToggleGhost').textContent = L.showGhost ? '👁️ 글자 숨기기' : '👁️ 글자 보기';
    renderSyllableProgress();

    // 화면 진입 즉시 낱말 음성 자동 재생 (강제 대기 없음!)
    HE.Audio.speak(item.word);
    startSyllableStep();
  }

  function renderSyllableProgress() {
    const host = $('learnSyllables');
    host.innerHTML = L.syls.map((s, idx) => {
      const done = idx < L.si || (idx === L.si && !$('wordCompleteBar').hidden);
      const active = idx === L.si && $('wordCompleteBar').hidden;
      const cls = ['syl-chip'];
      if (done) cls.push('done');
      if (active) cls.push('active');
      if (!L.showGhost && !done) cls.push('ghost-off');
      return `<button type="button" class="${cls.join(' ')}" data-syl-speak="${esc(s.ch)}" aria-label="${esc(s.ch)} 소리 듣기">${esc(s.ch)}</button>`;
    }).join('');
    host.onclick = e => {
      const b = e.target.closest('[data-syl-speak]');
      if (b) HE.Audio.speak(b.dataset.sylSpeak);
    };
  }

  function startSyllableStep() {
    stopLearnTimers();
    const s = L.syls[L.si];
    L.filled = { c: '', v: '', f: '' };
    L.pending = null;
    L.slotWrongCount = 0;
    L.padShowDouble = HE.CONS_DOUBLE.indexOf(s.c) >= 0;
    L.padShowExtVow = HE.VOW_VERT_BASIC.indexOf(s.v) < 0 && HE.VOW_HORZ_BASIC.indexOf(s.v) < 0;
    L.padShowExtFin = s.f && HE.BATCHIM_7.indexOf(s.f) < 0;

    // 지원 단계별 채울 칸 결정 (받침 없는 글자에 '없음' 강요 X!)
    if (settings.supportLevel === 2) {
      // ② 빈칸 채우기: 받침이 있으면 받침만 비우고(열린 음절 미리 채움), 없으면 초성/중성 번갈아 1칸만 비움
      if (s.f) {
        L.filled.c = s.c;
        L.filled.v = s.v;
        L.todo = ['f'];
      } else if (L.si % 2 === 0) {
        L.filled.c = s.c;
        L.todo = ['v'];
      } else {
        L.filled.v = s.v;
        L.todo = ['c'];
      }
    } else {
      // ① 따라 조립 & ③ 스스로 조합: c → v (→ f if batchim)
      L.todo = s.f ? ['c', 'v', 'f'] : ['c', 'v'];
    }

    renderSyllableProgress();
    renderMagnetBoard();
    renderPicker();
    armHintTimer();
  }

  function currentRole() { return L.todo[0] || null; }
  function currentAnswer() {
    const r = currentRole();
    return r ? L.syls[L.si][r] : '';
  }

  function renderMagnetBoard(justSnappedRole, showMergedGlyph) {
    const s = L.syls[L.si];
    const frame = $('magnetFrame');
    const banner = $('blendBanner');
    const role = currentRole();

    if (showMergedGlyph) {
      frame.className = 'magnet-frame';
      frame.style.display = 'flex';
      frame.style.justifyContent = 'center';
      frame.innerHTML = `<div class="merged-glyph">${esc(s.ch)}</div>`;
      banner.textContent = `✨ ${HE.blendText(s.c, s.v, s.f)}`;
      return;
    }

    frame.style.display = 'grid';
    // 모음이 채워지기 전에는 목표 방향(세로/가로)을 보여주되, 자유 탐색 느낌 유지
    const orient = L.filled.v ? HE.orientOf(L.filled.v) : s.o;
    frame.className = `magnet-frame orient-${orient}`;

    const showF = s.hasF && (L.filled.c && L.filled.v || role === 'f' || L.filled.f);
    const slotHtml = (r, val) => {
      const isNow = role === r;
      const isGhost = !val && L.showGhost;
      const shown = val || (isGhost ? s[r] : (r === 'c' ? '자음' : r === 'v' ? '모음' : '받침'));
      const cls = ['m-slot', `role-${r}`];
      if (!val) cls.push('empty');
      if (isNow) cls.push('target-now');
      if (justSnappedRole === r) cls.push('snapped');
      const fontStyle = (!val && !isGhost) ? 'style="font-size:20px;"' : '';
      return `<div class="${cls.join(' ')}" ${fontStyle}>${esc(shown)}</div>`;
    };

    let html = slotHtml('c', L.filled.c) + slotHtml('v', L.filled.v);
    if (showF) html += slotHtml('f', L.filled.f);
    frame.innerHTML = html;

    // 실시간 합성 안내 배너
    if (L.filled.c && L.filled.v && !L.filled.f && s.hasF) {
      const openSyl = HE.compose(L.filled.c, L.filled.v, '');
      banner.textContent = `🔊 ${openSyl} + 받침(${HE.soundOf(s.f, 'f')}) → ?`;
    } else if (L.filled.c && L.filled.v) {
      banner.textContent = `🔊 ${HE.blendText(L.filled.c, L.filled.v, L.filled.f)}`;
    } else if (L.filled.c) {
      banner.textContent = `🔊 ${HE.blendText(L.filled.c, '', '')}`;
    } else {
      banner.textContent = !L.showGhost && HH.clean(settings.help).ghost === 'off' ? `🔊 ${L.si + 1}번째 글자` : `🔊 「${L.words[L.wi].word}」의 ${L.si + 1}번째 글자`;
    }
  }

  function renderPicker() {
    const role = currentRole();
    const ans = currentAnswer();
    const prompt = $('pickerPrompt');
    const area = $('tileArea');
    const confirmRow = $('confirmRow');

    if (!role) {
      area.innerHTML = '';
      confirmRow.hidden = true;
      return;
    }

    const roleLabels = { c: '자음을 톡 눌러 붙여요', v: '모음을 톡 눌러 붙여요', f: '받침을 톡 눌러 붙여요' };
    prompt.textContent = roleLabels[role];
    $('learnInstruction').textContent = settings.requireConfirm
      ? `${role === 'c' ? '자음' : role === 'v' ? '모음' : '받침'}을 고르고 「정해요」를 눌러요`
      : '그림을 보고 글자를 합쳐 보아요';

    confirmRow.hidden = !settings.requireConfirm;
    $('btnConfirmJamo').disabled = !L.pending;

    if (settings.inputMode === 'pad') {
      renderMiniPadInLearner(area, role);
      return;
    }

    const tileCount = HH.clean(settings.help).tiles;
    const pool = HE.makeTilePool(role, ans, tileCount);
    area.innerHTML = `<div class="tile-grid-2x2">${pool.map(j =>
      `<button type="button" class="jamo-tile role-${role}" data-jamo="${esc(j)}">${esc(j)}</button>`
    ).join('')}</div>`;

    area.onclick = e => {
      const btn = e.target.closest('.jamo-tile');
      if (!btn || L.busy) return;
      handleJamoTap(btn.dataset.jamo, btn);
    };
  }

  function renderMiniPadInLearner(host, role) {
    if (role === 'c') {
      const list = L.padShowDouble ? HE.CONS_BASIC.concat(HE.CONS_DOUBLE) : HE.CONS_BASIC;
      host.innerHTML = `
        <div class="mini-pad-card">
          <div>
            <div class="pad-section-head">
              <span class="pad-badge c">자음</span>
              <button type="button" class="btn ghost xs" id="btnPadDbl">${L.padShowDouble ? '기본만' : '+ 쌍자음'}</button>
            </div>
            <div class="pad-grid-cons">${list.map(j => `<button type="button" class="pad-key c" data-jamo="${esc(j)}">${esc(j)}</button>`).join('')}</div>
          </div>
        </div>`;
      $('btnPadDbl').onclick = () => { L.padShowDouble = !L.padShowDouble; renderMiniPadInLearner(host, role); };
    } else if (role === 'v') {
      const vVert = L.padShowExtVow ? HE.VOW_VERT_BASIC.concat(HE.VOW_VERT_EXT) : HE.VOW_VERT_BASIC;
      const vHorz = L.padShowExtVow ? HE.VOW_HORZ_BASIC.concat(HE.VOW_HORZ_EXT) : HE.VOW_HORZ_BASIC;
      host.innerHTML = `
        <div class="mini-pad-card">
          <div>
            <div class="pad-section-head">
              <span class="pad-badge v">모음</span>
              <button type="button" class="btn ghost xs" id="btnPadExtV">${L.padShowExtVow ? '기본 6개' : '+ 이중모음'}</button>
            </div>
            <div class="pad-vow-rows">
              <div class="pad-vow-row"><span class="pad-vow-dir">옆에(세로)</span><div class="pad-vow-btns">${vVert.map(j => `<button type="button" class="pad-key v" data-jamo="${esc(j)}">${esc(j)}</button>`).join('')}</div></div>
              <div class="pad-vow-row"><span class="pad-vow-dir">아래(가로)</span><div class="pad-vow-btns">${vHorz.map(j => `<button type="button" class="pad-key v" data-jamo="${esc(j)}">${esc(j)}</button>`).join('')}</div></div>
              ${L.padShowExtVow ? `<div class="pad-vow-row"><span class="pad-vow-dir">합성모음</span><div class="pad-vow-btns">${HE.VOW_COMP.map(j => `<button type="button" class="pad-key v" data-jamo="${esc(j)}">${esc(j)}</button>`).join('')}</div></div>` : ''}
            </div>
          </div>
        </div>`;
      $('btnPadExtV').onclick = () => { L.padShowExtVow = !L.padShowExtVow; renderMiniPadInLearner(host, role); };
    } else {
      const fins = L.padShowExtFin ? HE.BATCHIM_7.concat(HE.BATCHIM_EXT.slice(0, 9)) : HE.BATCHIM_7;
      host.innerHTML = `
        <div class="mini-pad-card">
          <div>
            <div class="pad-section-head">
              <span class="pad-badge f">7대표 받침</span>
              <button type="button" class="btn ghost xs" id="btnPadExtF">${L.padShowExtFin ? '7개만' : '+ 더 보기'}</button>
            </div>
            <div class="pad-grid-cons">${fins.map(j => `<button type="button" class="pad-key f" data-jamo="${esc(j)}">${esc(j)}</button>`).join('')}</div>
          </div>
        </div>`;
      $('btnPadExtF').onclick = () => { L.padShowExtFin = !L.padShowExtFin; renderMiniPadInLearner(host, role); };
    }

    host.onclick = e => {
      const btn = e.target.closest('.pad-key[data-jamo]');
      if (!btn || L.busy) return;
      handleJamoTap(btn.dataset.jamo, btn);
    };
  }

  function clearHintClasses() {
    document.querySelectorAll('#tileArea .hint-glow, #tileArea .hint-dim').forEach(el => {
      el.classList.remove('hint-glow', 'hint-dim');
    });
  }

  function armHintTimer() {
    stopLearnTimers();
    clearHintClasses();
    const ans = currentAnswer();
    if (!ans) return;
    const p = HH.plan(settings.help, settings.hintSec, L.slotWrongCount);
    if (p.glow != null) later(() => {
      const target = document.querySelector(`#tileArea [data-jamo="${ans}"]`);
      if (target) target.classList.add('hint-glow');
    }, p.glow);
    if (p.say) later(() => HE.Audio.speak(HE.soundOf(ans, currentRole()) || ans), Math.max(1300, p.glow));
    if (p.dim != null) later(() => {
      document.querySelectorAll('#tileArea [data-jamo]').forEach(el => {
        if (el.dataset.jamo !== ans) el.classList.add('hint-dim');
      });
    }, p.dim);
  }

  function handleJamoTap(jamo, btnEl) {
    const role = currentRole();
    if (!role) return;
    HE.Audio.speak(HE.soundOf(jamo, role) || jamo, 0.9);

    if (settings.requireConfirm) {
      L.pending = jamo;
      document.querySelectorAll('#tileArea [data-jamo]').forEach(b => b.classList.toggle('selected', b === btnEl));
      $('btnConfirmJamo').disabled = false;
      return;
    }
    evaluateJamo(jamo, btnEl);
  }

  $('btnConfirmJamo').onclick = () => {
    if (!L.pending || L.busy) return;
    const btn = document.querySelector(`#tileArea [data-jamo="${L.pending}"]`);
    evaluateJamo(L.pending, btn);
  };

  function evaluateJamo(jamo, btnEl) {
    const role = currentRole();
    const ans = currentAnswer();
    if (!role) return;

    if (jamo === ans) {
      stopLearnTimers();
      L.busy = true;
      L.totalSlots++;
      if (L.slotWrongCount === 0) L.firstTryRight++;
      L.filled[role] = jamo;
      L.todo.shift();
      L.pending = null;
      L.slotWrongCount = 0;

      HE.Audio.ding();
      renderMagnetBoard(role, false);

      // 방금 c+v가 합쳐졌거나 f까지 완성되었으면 합성 소리 읽어주기!
      if (L.filled.c && L.filled.v && !L.filled.f) {
        const openSyl = HE.compose(L.filled.c, L.filled.v, '');
        later(() => HE.Audio.speak(openSyl), 180);
      } else if (L.filled.c && L.filled.v && L.filled.f) {
        later(() => HE.Audio.speak(L.syls[L.si].ch), 180);
      }

      if (L.todo.length === 0) {
        // 음절 완성!
        later(() => {
          renderMagnetBoard(null, true);
          HE.Audio.speak(L.syls[L.si].ch);
        }, 420);
        later(() => {
          L.busy = false;
          if (L.si + 1 < L.syls.length) {
            L.si++;
            startSyllableStep();
          } else {
            onWordCompleted();
          }
        }, 1250);
      } else {
        later(() => {
          L.busy = false;
          renderMagnetBoard();
          renderPicker();
          armHintTimer();
        }, 550);
      }
    } else {
      // 무오류 학습: 빨강·X 없이 부드럽게 흔들리며 소리 단서 제공
      L.slotWrongCount++;
      L.missedJamos[ans] = (L.missedJamos[ans] || 0) + 1;
      HE.Audio.softBump();
      if (btnEl) {
        btnEl.classList.remove('wrong-shake');
        void btnEl.offsetWidth;
        btnEl.classList.add('wrong-shake');
      }
      const snd = HE.soundOf(ans, role);
      $('learnInstruction').textContent = snd
        ? `소리를 들어 봐요: 「${snd}」 조각을 찾아볼까요?`
        : `다시 한번 찾아볼까요?`;
      if (HH.clean(settings.help).wrong === L.slotWrongCount) armHintTimer(); // 정한 만큼 틀리면 바로 도와요
    }
  }

  function onWordCompleted() {
    const item = L.words[L.wi];
    HE.Audio.praise();
    renderSyllableProgress();
    $('completeWordText').textContent = `「${item.word}」`;
    const aacBtn = $('btnAacSpeak');
    if (item.aac) {
      aacBtn.hidden = false;
      aacBtn.textContent = `💬 "${item.aac}"`;
      aacBtn.onclick = () => HE.Audio.speak(item.aac);
    } else {
      aacBtn.hidden = true;
    }
    $('btnNextWord').textContent = L.wi + 1 < L.words.length ? '다음 낱말 →' : '결과 보기 🎉';
    $('wordCompleteBar').hidden = false;
    $('tileArea').innerHTML = '';
    $('pickerPrompt').textContent = '완성했어요!';
    $('confirmRow').hidden = true;
    later(() => HE.Audio.speak(item.word), 450);
  }

  $('btnNextWord').onclick = () => {
    if (L.wi + 1 < L.words.length) {
      L.wi++;
      loadCurrentWord();
    } else {
      finishSession();
    }
  };

  function finishSession() {
    const acc = L.totalSlots ? Math.round((L.firstTryRight / L.totalSlots) * 100) : 100;
    const stars = acc >= 85 ? 3 : acc >= 60 ? 2 : 1;
    ST.addLog({
      packName: L.pack.name,
      supportLevel: settings.supportLevel,
      totalWords: L.words.length,
      accuracy: acc,
      stars,
      missed: L.missedJamos
    });
    $('resultTitle').textContent = `「${L.pack.name}」 완료!`;
    $('resultDesc').textContent = `낱말 ${L.words.length}개를 완성했어요 · 스스로 맞힌 비율 ${acc}%`;
    $('resultStars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    $('resultWords').innerHTML = L.words.map(w => `<span class="result-word-pill"><span class="pill-pic">${visualHtml(w)}</span> ${esc(w.word)}</span>`).join('');
    $('resultModal').hidden = false;
    HE.Audio.praise();
  }

  // 선택형 시범 보기 (학생이 필요할 때만 교사가 1탭!)
  $('btnLearnDemo').onclick = () => {
    if (L.busy || !currentRole()) return;
    const s = L.syls[L.si];
    stopLearnTimers();
    L.busy = true;
    $('learnInstruction').textContent = `👀 시범: 「${s.ch}」 글자가 만들어지는 걸 보아요`;
    L.filled = { c: '', v: '', f: '' };
    renderMagnetBoard();
    later(() => { L.filled.c = s.c; renderMagnetBoard('c'); HE.Audio.speak(HE.soundOf(s.c, 'c') || s.c); }, 350);
    later(() => { L.filled.v = s.v; renderMagnetBoard('v'); HE.Audio.speak(HE.compose(s.c, s.v, '')); }, 1150);
    if (s.hasF) {
      later(() => { L.filled.f = s.f; renderMagnetBoard('f'); HE.Audio.speak(s.ch); }, 1950);
      later(() => { L.busy = false; startSyllableStep(); }, 2900);
    } else {
      later(() => { L.busy = false; startSyllableStep(); }, 2150);
    }
  };

  $('btnPicSpeak').onclick = () => {
    const item = L.words[L.wi];
    if (item) HE.Audio.speak(item.word);
  };
  $('btnToggleGhost').onclick = () => {
    L.showGhost = !L.showGhost;
    $('btnToggleGhost').textContent = L.showGhost ? '👁️ 글자 숨기기' : '👁️ 글자 보기';
    renderSyllableProgress();
    renderMagnetBoard();
  };
  $('btnLearnBack').onclick = () => { showView('home'); renderHome(); };
  $('btnLearnSound').onclick = () => {
    settings = ST.saveSettings({ soundOn: !HE.Audio.isEnabled() });
    HE.Audio.setEnabled(settings.soundOn);
    updateSoundBtn();
  };
  $('btnLearnGear').onclick = () => openSettingsModal();
  $('btnResultHome').onclick = () => { $('resultModal').hidden = true; showView('home'); renderHome(); };
  $('btnResultAgain').onclick = () => { $('resultModal').hidden = true; startLearningSession(L.pack, L.words); };

  /* ═══════════════════════════════════════════
     3A. 자모 바꾸기 놀이 (최소대립쌍 + 색깔 미니 자모판)
     ═══════════════════════════════════════════ */
  let swapIdx = 0;
  let swapSolved = false;

  function openSwapView() {
    swapIdx = 0;
    showView('swap');
    updateSoundBtn();
    renderSwapItem();
  }

  function renderSwapItem() {
    swapSolved = false;
    const sw = HE.PHONEME_SWAPS[swapIdx % HE.PHONEME_SWAPS.length];
    $('swapHeaderPill').textContent = `자음·모음 바꾸기 놀이 (${sw.unit})`;
    $('swapProgress').textContent = `${(swapIdx % HE.PHONEME_SWAPS.length) + 1} / ${HE.PHONEME_SWAPS.length}`;
    $('swapFromEmoji').innerHTML = visualHtml({ word: sw.from });
    $('swapToEmoji').innerHTML = visualHtml({ word: sw.to });
    $('swapArrowPill').textContent = `${sw.fromJ} → ${sw.toJ} 바꾸기!`;
    $('swapToCard').classList.remove('solved');
    $('swapNextRow').hidden = true;

    const hlWord = (word, sylIdx, cls) => word.split('').map((ch, i) => i === sylIdx ? `<span class="${cls}">${esc(ch)}</span>` : esc(ch)).join('');
    $('swapFromWord').innerHTML = hlWord(sw.from, sw.sylIdx, `hl-${sw.role}`);
    $('swapToWord').innerHTML = hlWord(sw.from.slice(0, sw.sylIdx) + '?' + sw.from.slice(sw.sylIdx + 1), sw.sylIdx, `hl-${sw.role}`);

    $('swapFromCard').onclick = () => HE.Audio.speak(sw.from);
    $('swapToCard').onclick = () => HE.Audio.speak(sw.to);

    renderSwapMiniPad(sw);
    HE.Audio.speak(`${sw.from}에서 ${sw.to}로 바꾸어 볼까요?`);
  }

  function renderSwapMiniPad(sw) {
    const host = $('swapPadHost');
    const vowVert = HE.VOW_VERT_BASIC.concat(sw.role === 'v' && HE.VOW_VERT_EXT.indexOf(sw.toJ) >= 0 ? [sw.toJ] : []);
    const vowHorz = HE.VOW_HORZ_BASIC.concat(sw.role === 'v' && HE.VOW_HORZ_EXT.indexOf(sw.toJ) >= 0 ? [sw.toJ] : []);

    host.innerHTML = `
      <div>
        <div class="pad-section-head"><span class="pad-badge ${sw.role === 'f' ? 'f' : 'c'}">${sw.role === 'f' ? '받침 자음' : '자음'}</span></div>
        <div class="pad-grid-cons">${HE.CONS_BASIC.map(j =>
          `<button type="button" class="pad-key ${sw.role === 'f' ? 'f' : 'c'}${j === sw.fromJ && sw.role !== 'v' ? ' active' : ''}" data-srole="${sw.role === 'f' ? 'f' : 'c'}" data-sj="${esc(j)}">${esc(j)}</button>`
        ).join('')}</div>
      </div>
      <div>
        <div class="pad-section-head"><span class="pad-badge v">모음</span></div>
        <div class="pad-vow-rows">
          <div class="pad-vow-row"><span class="pad-vow-dir">옆에 (세로)</span><div class="pad-vow-btns">${vowVert.map(j =>
            `<button type="button" class="pad-key v${j === sw.fromJ && sw.role === 'v' ? ' active' : ''}" data-srole="v" data-sj="${esc(j)}">${esc(j)}</button>`
          ).join('')}</div></div>
          <div class="pad-vow-row"><span class="pad-vow-dir">아래 (가로)</span><div class="pad-vow-btns">${vowHorz.map(j =>
            `<button type="button" class="pad-key v${j === sw.fromJ && sw.role === 'v' ? ' active' : ''}" data-srole="v" data-sj="${esc(j)}">${esc(j)}</button>`
          ).join('')}</div></div>
        </div>
      </div>`;

    host.onclick = e => {
      const btn = e.target.closest('.pad-key[data-sj]');
      if (!btn || swapSolved) return;
      const picked = btn.dataset.sj;
      const pickedRole = btn.dataset.srole;
      HE.Audio.speak(HE.soundOf(picked, pickedRole) || picked);

      if (picked === sw.toJ && pickedRole === sw.role) {
        swapSolved = true;
        btn.classList.add('active');
        $('swapToCard').classList.add('solved');
        $('swapToWord').innerHTML = sw.to.split('').map((ch, i) => i === sw.sylIdx ? `<span class="hl-${sw.role}">${esc(ch)}</span>` : esc(ch)).join('') + ' 🔊';
        $('swapNextRow').hidden = false;
        HE.Audio.praise();
        setTimeout(() => HE.Audio.speak(`${sw.to}! 잘했어요!`), 350);
      } else {
        HE.Audio.softBump();
        btn.classList.add('wrong-shake');
        setTimeout(() => btn.classList.remove('wrong-shake'), 400);
        // 힌트 반짝
        const ansBtn = host.querySelector(`.pad-key[data-srole="${sw.role}"][data-sj="${sw.toJ}"]`);
        if (ansBtn) ansBtn.classList.add('hint-glow');
      }
    };
  }

  $('btnSwapBack').onclick = () => { showView('home'); renderHome(); };
  $('btnSwapNext').onclick = () => { swapIdx++; renderSwapItem(); };
  $('btnSwapSound').onclick = () => {
    settings = ST.saveSettings({ soundOn: !HE.Audio.isEnabled() });
    HE.Audio.setEnabled(settings.soundOn);
    updateSoundBtn();
  };

  /* ═══════════════════════════════════════════
     3B. 자유 한글 자석판 탐구 모드
     ═══════════════════════════════════════════ */
  const Free = { c: 'ㄱ', v: 'ㅏ', f: '', built: [] };

  function openFreeBoard() {
    showView('free');
    renderFreeBoard();
  }

  function renderFreeBoard() {
    const orient = HE.orientOf(Free.v);
    const frame = $('freeFrame');
    frame.className = `magnet-frame orient-${orient}`;
    const syl = HE.compose(Free.c, Free.v, Free.f);
    frame.innerHTML =
      `<div class="m-slot role-c">${esc(Free.c || '자음')}</div>` +
      `<div class="m-slot role-v">${esc(Free.v || '모음')}</div>` +
      (Free.f ? `<div class="m-slot role-f">${esc(Free.f)}</div>` : '');
    $('freeResultText').textContent = syl ? `${HE.blendText(Free.c, Free.v, Free.f)}` : '자음과 모음을 눌러 글자를 만들어 보세요';
    $('freeBuiltWords').textContent = Free.built.join('') || '글자를 담아 보세요';

    const host = $('freePadHost');
    host.innerHTML = `
      <div>
        <div class="pad-section-head"><span class="pad-badge c">초성 (자음)</span></div>
        <div class="pad-grid-cons">${HE.CONS_BASIC.concat(HE.CONS_DOUBLE).map(j =>
          `<button type="button" class="pad-key c${Free.c === j ? ' active' : ''}" data-fr="c" data-fj="${esc(j)}">${esc(j)}</button>`
        ).join('')}</div>
        <div class="pad-section-head" style="margin-top:12px"><span class="pad-badge f">받침 (선택 · 다시 누르면 해제)</span></div>
        <div class="pad-grid-cons">${HE.BATCHIM_7.map(j =>
          `<button type="button" class="pad-key f${Free.f === j ? ' active' : ''}" data-fr="f" data-fj="${esc(j)}">${esc(j)}</button>`
        ).join('')}</div>
      </div>
      <div>
        <div class="pad-section-head"><span class="pad-badge v">중성 (모음)</span></div>
        <div class="pad-vow-rows">
          <div class="pad-vow-row"><span class="pad-vow-dir">옆에(세로)</span><div class="pad-vow-btns">${HE.VOW_VERT_BASIC.concat(['ㅑ','ㅕ','ㅐ','ㅔ']).map(j =>
            `<button type="button" class="pad-key v${Free.v === j ? ' active' : ''}" data-fr="v" data-fj="${esc(j)}">${esc(j)}</button>`
          ).join('')}</div></div>
          <div class="pad-vow-row"><span class="pad-vow-dir">아래(가로)</span><div class="pad-vow-btns">${HE.VOW_HORZ_BASIC.concat(['ㅛ','ㅠ']).map(j =>
            `<button type="button" class="pad-key v${Free.v === j ? ' active' : ''}" data-fr="v" data-fj="${esc(j)}">${esc(j)}</button>`
          ).join('')}</div></div>
          <div class="pad-vow-row"><span class="pad-vow-dir">합성모음</span><div class="pad-vow-btns">${HE.VOW_COMP.map(j =>
            `<button type="button" class="pad-key v${Free.v === j ? ' active' : ''}" data-fr="v" data-fj="${esc(j)}">${esc(j)}</button>`
          ).join('')}</div></div>
        </div>
      </div>`;

    host.onclick = e => {
      const btn = e.target.closest('.pad-key[data-fj]');
      if (!btn) return;
      const r = btn.dataset.fr, j = btn.dataset.fj;
      if (r === 'f') Free.f = Free.f === j ? '' : j;
      else Free[r] = j;
      HE.Audio.pop();
      renderFreeBoard();
      const s = HE.compose(Free.c, Free.v, Free.f);
      if (s) HE.Audio.speak(s);
    };
  }

  $('btnFreeBack').onclick = () => {
    if (settings.supportLevel === 4) settings = ST.saveSettings({ supportLevel: 1 });
    showView('home');
    renderHome();
  };
  $('btnFreeClear').onclick = () => { Free.f = ''; Free.built = []; renderFreeBoard(); };
  $('btnFreeSpeak').onclick = () => { const s = HE.compose(Free.c, Free.v, Free.f); if (s) HE.Audio.speak(s); };
  $('btnFreeAddSyl').onclick = () => {
    const s = HE.compose(Free.c, Free.v, Free.f);
    if (!s || Free.built.length >= 10) return;
    Free.built.push(s);
    Free.f = '';
    HE.Audio.ding();
    renderFreeBoard();
  };
  $('btnFreeReadWord').onclick = () => {
    const w = Free.built.join('');
    if (w) HE.Audio.speak(w);
  };

  /* ═══════════════════════════════════════════
     4. 교사용 낱말 관리 & 빠른 일괄 입력 · 낱말 은행
     ═══════════════════════════════════════════ */
  const M = {
    packId: null,
    bankGrade: 5,
    bankTopic: '전체',
    bankNoBatchim: false,
    bankSelected: new Set(),
    packSelected: new Set(),
    photoTargetWordId: null,
    dragFromIdx: -1
  };

  function openManageView(packId) {
    const packs = ST.getMyPacks();
    if (!packs.length) ST.createPack('우리 반 꾸러미', []);
    const list = ST.getMyPacks();
    M.packId = (packId && list.some(p => p.id === packId)) ? packId : list[0].id;
    M.bankSelected.clear();
    M.packSelected.clear();
    showView('manage');
    renderManageView();
  }

  function currentManagedPack() {
    return ST.getMyPacks().find(p => p.id === M.packId) || ST.getMyPacks()[0];
  }

  function renderManageView() {
    const packs = ST.getMyPacks();
    const sel = $('managePackSelect');
    sel.innerHTML = packs.map(p => `<option value="${esc(p.id)}"${p.id === M.packId ? ' selected' : ''}>${esc(p.name)} (${p.words.length}개)</option>`).join('');
    renderBankPanel();
    renderPackPanel();
  }

  $('managePackSelect').onchange = e => {
    M.packId = e.target.value;
    M.packSelected.clear();
    renderPackPanel();
  };

  $('btnManageNewPack').onclick = () => {
    const name = window.prompt('새 꾸러미 이름:', '');
    if (!name || !name.trim()) return;
    const p = ST.createPack(name, []);
    M.packId = p.id;
    M.packSelected.clear();
    renderManageView();
    showToast(`「${p.name}」 꾸러미를 만들었어요`);
  };

  $('btnManageRenamePack').onclick = () => {
    const p = currentManagedPack();
    if (!p) return;
    const next = window.prompt('꾸러미 새 이름:', p.name);
    if (!next || !next.trim()) return;
    ST.renamePack(p.id, next);
    renderManageView();
    showToast('꾸러미 이름을 바꿨어요');
  };

  $('btnManageDeletePack').onclick = () => {
    const p = currentManagedPack();
    if (!p) return;
    if (!window.confirm(`「${p.name}」 꾸러미를 지울까요?`)) return;
    const rest = ST.deletePack(p.id);
    if (!rest.length) ST.createPack('우리 반 꾸러미', []);
    M.packId = ST.getMyPacks()[0].id;
    renderManageView();
    showToast('꾸러미를 지웠어요');
  };

  // ⚡ 빠른 일괄 입력
  $('btnBulkAdd').onclick = () => {
    const raw = $('bulkWordInput').value;
    const words = ST.parseBulkWords(raw);
    if (!words.length) {
      showToast('한글 낱말을 입력해 주세요 (예: 사과, 바나나, 우유)');
      return;
    }
    const res = ST.addWordsToPack(M.packId, words);
    $('bulkWordInput').value = '';
    renderManageView();
    showToast(`낱말 ${res.added}개를 한 번에 추가했어요${res.skipped ? ` (중복 ${res.skipped}개 제외)` : ''}`);
  };
  $('bulkWordInput').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      $('btnBulkAdd').click();
    }
  });

  // 📚 교육과정 낱말 은행
  function renderBankPanel() {
    $('bankGradeTabs').innerHTML = [1, 2, 3, 4, 5, 6].map(g =>
      `<button type="button" class="grade-tab${M.bankGrade === g ? ' active' : ''}" data-bg="${g}">${g}학년</button>`
    ).join('');
    $('bankGradeTabs').onclick = e => {
      const b = e.target.closest('[data-bg]');
      if (!b) return;
      M.bankGrade = Number(b.dataset.bg);
      renderBankPanel();
    };

    const chips = [
      `<button type="button" class="chip-btn${M.bankNoBatchim ? ' active' : ''}" data-bfilt="nobat">받침 없음</button>`
    ].concat(CW.TOPICS.map(t =>
      `<button type="button" class="chip-btn${M.bankTopic === t ? ' active' : ''}" data-btopic="${esc(t)}">${esc(t)}</button>`
    ));
    $('bankFilterChips').innerHTML = chips.join('');
    $('bankFilterChips').onclick = e => {
      const f = e.target.closest('[data-bfilt]');
      if (f) { M.bankNoBatchim = !M.bankNoBatchim; renderBankPanel(); return; }
      const t = e.target.closest('[data-btopic]');
      if (t) { M.bankTopic = t.dataset.btopic; renderBankPanel(); }
    };

    const q = ($('bankSearch').value || '').trim();
    const list = CW.ALL_CURRICULUM_WORDS.filter(w => {
      if (q) return w.word.indexOf(q) >= 0;
      if (w.grade !== M.bankGrade) return false;
      if (M.bankNoBatchim && w.hasBatchim) return false;
      if (M.bankTopic !== '전체' && w.topic !== M.bankTopic) return false;
      return true;
    });

    $('bankWordList').innerHTML = list.length ? list.map(w => {
      const checked = M.bankSelected.has(w.word);
      return `<label class="bank-chip${checked ? ' checked' : ''}"><input type="checkbox" data-bw="${esc(w.word)}"${checked ? ' checked' : ''}><span class="bank-pic">${visualHtml(w)}</span><span>${esc(w.word)}</span></label>`;
    }).join('') : `<p class="helper-text" style="grid-column:1/-1">조건에 맞는 낱말이 없어요.</p>`;

    $('bankWordList').onchange = e => {
      const cb = e.target.closest('input[data-bw]');
      if (!cb) return;
      if (cb.checked) M.bankSelected.add(cb.dataset.bw);
      else M.bankSelected.delete(cb.dataset.bw);
      cb.closest('.bank-chip').classList.toggle('checked', cb.checked);
      updateBankSelectedBtn();
    };
    updateBankSelectedBtn();
  }

  function updateBankSelectedBtn() {
    const n = M.bankSelected.size;
    $('bankSelectedCount').textContent = `${n}개 선택됨`;
    $('btnBankAddSelected').disabled = n === 0;
  }

  $('bankSearch').oninput = () => renderBankPanel();
  $('btnBankAddSelected').onclick = () => {
    const words = Array.from(M.bankSelected);
    const res = ST.addWordsToPack(M.packId, words);
    M.bankSelected.clear();
    renderManageView();
    showToast(`교육과정 낱말 ${res.added}개를 꾸러미에 담았어요`);
  };

  // 오른쪽: 꾸러미 낱말 카드 (드래그 정렬 + 다중 선택 + 사진 교체)
  function renderPackPanel() {
    const pack = currentManagedPack();
    if (!pack) return;
    $('currentPackTitle').textContent = pack.name;
    $('currentPackCount').textContent = `${pack.words.length}개`;
    $('btnDeleteSelectedWords').hidden = M.packSelected.size === 0;
    $('btnStartSelectedPack').disabled = pack.words.length === 0;
    $('btnStartSelectedPack').textContent = M.packSelected.size > 0 ? `▶ 선택한 ${M.packSelected.size}개 시작` : '▶ 바로 시작';

    const grid = $('packWordGrid');
    if (!pack.words.length) {
      grid.innerHTML = `<p class="helper-text" style="grid-column:1/-1">아직 낱말이 없어요. 위 입력창에 여러 낱말을 넣거나 왼쪽 낱말 은행에서 담아 보세요.</p>`;
      return;
    }

    grid.innerHTML = pack.words.map((w, idx) => `
      <div class="word-card" draggable="true" data-idx="${idx}" data-wid="${esc(w.id)}">
        <div class="word-card-top">
          <span class="drag-handle" title="끌어서 순서 바꾸기">⋮⋮</span>
          <input type="checkbox" class="word-card-check" data-pcheck="${esc(w.id)}"${M.packSelected.has(w.id) ? ' checked' : ''}>
        </div>
        <div class="word-card-pic">${visualHtml(w)}</div>
        <div class="word-card-label">${esc(w.word)}</div>
        <div class="word-card-acts">
          <button type="button" class="mini-act-btn" data-pphoto="${esc(w.id)}" title="사진 바꾸기">📷</button>
          <button type="button" class="mini-act-btn" data-pspeak="${esc(w.word)}" title="소리 듣기">🔊</button>
          <button type="button" class="mini-act-btn" data-pdel="${esc(w.id)}" title="지우기">🗑️</button>
        </div>
      </div>`).join('');

    // 클릭 이벤트
    grid.onclick = e => {
      const sp = e.target.closest('[data-pspeak]');
      if (sp) { HE.Audio.speak(sp.dataset.pspeak); return; }
      const ph = e.target.closest('[data-pphoto]');
      if (ph) { M.photoTargetWordId = ph.dataset.pphoto; $('fileWordPhoto').click(); return; }
      const dl = e.target.closest('[data-pdel]');
      if (dl) {
        ST.removeWordsFromPack(pack.id, [dl.dataset.pdel]);
        M.packSelected.delete(dl.dataset.pdel);
        renderManageView();
        showToast('낱말을 지웠어요');
      }
    };
    grid.onchange = e => {
      const cb = e.target.closest('[data-pcheck]');
      if (!cb) return;
      if (cb.checked) M.packSelected.add(cb.dataset.pcheck);
      else M.packSelected.delete(cb.dataset.pcheck);
      $('btnDeleteSelectedWords').hidden = M.packSelected.size === 0;
      $('btnStartSelectedPack').textContent = M.packSelected.size > 0 ? `▶ 선택한 ${M.packSelected.size}개 시작` : '▶ 바로 시작';
    };

    // 드래그 앤 드롭 정렬
    grid.ondragstart = e => {
      const card = e.target.closest('.word-card');
      if (!card) return;
      M.dragFromIdx = Number(card.dataset.idx);
      card.classList.add('dragging');
    };
    grid.ondragend = e => {
      const card = e.target.closest('.word-card');
      if (card) card.classList.remove('dragging');
      grid.querySelectorAll('.drag-over').forEach(x => x.classList.remove('drag-over'));
    };
    grid.ondragover = e => {
      const card = e.target.closest('.word-card');
      if (!card) return;
      e.preventDefault();
      card.classList.add('drag-over');
    };
    grid.ondragleave = e => {
      const card = e.target.closest('.word-card');
      if (card) card.classList.remove('drag-over');
    };
    grid.ondrop = e => {
      const card = e.target.closest('.word-card');
      if (!card || M.dragFromIdx < 0) return;
      e.preventDefault();
      const toIdx = Number(card.dataset.idx);
      ST.reorderPackWord(pack.id, M.dragFromIdx, toIdx);
      M.dragFromIdx = -1;
      renderPackPanel();
    };
  }

  $('fileWordPhoto').onchange = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file || !M.photoTargetWordId) return;
    try {
      const dataUrl = await ST.resizeImageToDataUrl(file, 360);
      ST.updateWordPhoto(M.packId, M.photoTargetWordId, dataUrl);
      renderPackPanel();
      showToast('사진을 바꿨어요 (이 기기에만 저장돼요)');
    } catch (err) {
      showToast('사진을 열지 못했어요');
    }
  };

  $('btnDeleteSelectedWords').onclick = () => {
    const ids = Array.from(M.packSelected);
    if (!ids.length) return;
    ST.removeWordsFromPack(M.packId, ids);
    M.packSelected.clear();
    renderManageView();
    showToast(`선택한 낱말 ${ids.length}개를 지웠어요`);
  };

  $('btnStartSelectedPack').onclick = () => {
    const pack = currentManagedPack();
    if (!pack || !pack.words.length) return;
    const chosen = M.packSelected.size > 0
      ? pack.words.filter(w => M.packSelected.has(w.id))
      : pack.words;
    startLearningSession(pack, chosen);
  };

  $('btnManageExport').onclick = () => {
    const pack = currentManagedPack();
    if (!pack || !pack.words.length) { showToast('내보낼 낱말이 없어요'); return; }
    const json = ST.exportPackJson(pack);
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `글자짝꿍-${pack.name}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    showToast('꾸러미 JSON 파일을 저장했어요');
  };

  $('btnManageImport').onclick = () => $('fileImportJson').click();
  $('fileImportJson').onchange = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const res = ST.importPackJson(text);
    if (!res.ok) { showToast(res.msg); return; }
    M.packId = res.pack.id;
    renderManageView();
    showToast(`「${res.pack.name}」 꾸러미를 가져왔어요`);
  };

  $('btnManageBack').onclick = () => { showView('home'); renderHome(); };

  /* ═══════════════════════════════════════════
     5. 인쇄 미리보기 (낱말 카드 · 자모 조합 학습지 · AAC 의사소통판)
     ═══════════════════════════════════════════ */
  let printMode = 'cards';
  $('btnManagePrint').onclick = () => {
    const pack = currentManagedPack();
    if (!pack || !pack.words.length) { showToast('인쇄할 낱말이 없어요'); return; }
    $('printModal').hidden = false;
    renderPrintPreview(pack);
  };

  $('printModeTabs').onclick = e => {
    const btn = e.target.closest('[data-pm]');
    if (!btn) return;
    printMode = btn.dataset.pm;
    $('printModeTabs').querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b === btn));
    renderPrintPreview(currentManagedPack());
  };

  function renderPrintPreview(pack) {
    const body = $('printSheetBody');
    if (printMode === 'cards') {
      body.innerHTML = `<h3 style="margin:0 0 12px">✂️ ${esc(pack.name)} — 뜯어 쓰는 낱말 카드</h3>
        <div class="print-grid-cards">${pack.words.map(w =>
          `<div class="print-card"><div class="print-card-pic">${visualHtml(w)}</div><div class="print-card-word">${esc(w.word)}</div></div>`
        ).join('')}</div>`;
    } else if (printMode === 'sheet') {
      body.innerHTML = `<h3 style="margin:0 0 12px">✏️ ${esc(pack.name)} — 자모 조합 학습지</h3>
        <div class="print-sheet-rows">${pack.words.map(w => {
          const syls = HE.syllables(w.word);
          const jamoList = [];
          syls.forEach(s => { jamoList.push(s.c, s.v); if (s.f) jamoList.push(s.f); });
          return `<div class="print-sheet-row">
            <div class="print-card-pic" style="width:64px;height:64px;font-size:44px">${visualHtml(w)}</div>
            <div><b style="font-size:24px">${esc(w.word)}</b><div style="font-size:13px;color:#6B7280">자모: ${jamoList.join(' + ')}</div></div>
            <div class="print-jamo-boxes">${syls.map(s => `<div class="print-jamo-box">${esc(s.ch)}</div>`).join('')}</div>
          </div>`;
        }).join('')}</div>`;
    } else {
      body.innerHTML = `<h3 style="margin:0 0 12px">💬 ${esc(pack.name)} — AAC 의사소통판</h3>
        <div class="aac-board">
          <div class="aac-sentence-bar">
            <span class="aac-frame-pill">⭕ 예</span>
            <span class="aac-frame-pill">❌ 아니요</span>
            <span class="aac-frame-pill">🙋 도와주세요</span>
            <span class="aac-frame-pill">🤲 ○○ 주세요</span>
            <span class="aac-frame-pill">🚶 ○○ 가고 싶어요</span>
          </div>
          <div class="print-grid-cards">${pack.words.slice(0, 12).map(w =>
            `<div class="print-card" style="border-style:solid;border-color:#93C5FD"><div class="print-card-pic">${visualHtml(w)}</div><div class="print-card-word" style="font-size:22px">${esc(w.word)}</div></div>`
          ).join('')}</div>
        </div>`;
    }
  }

  $('btnDoPrint').onclick = () => window.print();
  $('btnClosePrint').onclick = () => { $('printModal').hidden = true; };

  /* ═══════════════════════════════════════════
     6. 기록 보기 & 교사 세부 설정 모달
     ═══════════════════════════════════════════ */
  function openLogsView() {
    showView('logs');
    const logs = ST.getLogs();
    if (!logs.length) {
      $('logsSummary').innerHTML = '';
      $('logsTableWrap').innerHTML = '<p class="helper-text">아직 학습 기록이 없어요. 낱말 꾸러미를 끝까지 해 보면 여기에 저장돼요.</p>';
      return;
    }
    const avgAcc = Math.round(logs.reduce((s, r) => s + (r.accuracy || 0), 0) / logs.length);
    const missedTotal = {};
    logs.forEach(r => Object.keys(r.missed || {}).forEach(k => { missedTotal[k] = (missedTotal[k] || 0) + r.missed[k]; }));
    const topMissed = Object.keys(missedTotal).sort((a, b) => missedTotal[b] - missedTotal[a]).slice(0, 5);

    $('logsSummary').innerHTML = `
      <div class="log-stat">총 학습 <b>${logs.length}회</b></div>
      <div class="log-stat">평균 스스로 해결 <b>${avgAcc}%</b></div>
      <div class="log-stat">자주 놓친 자모 <b>${topMissed.length ? topMissed.join(', ') : '없음'}</b></div>`;

    $('logsTableWrap').innerHTML = `<table class="logs-table">
      <thead><tr><th>날짜</th><th>꾸러미</th><th>지원 단계</th><th>낱말 수</th><th>별</th><th>정확도</th></tr></thead>
      <tbody>${logs.map(r => {
        const d = new Date(r.date);
        const ds = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        return `<tr><td>${ds}</td><td>${esc(r.packName)}</td><td>${r.supportLevel}단계</td><td>${r.totalWords}개</td><td style="color:#F59E0B">${'★'.repeat(r.stars || 1)}</td><td>${r.accuracy}%</td></tr>`;
      }).join('')}</tbody></table>`;
  }

  $('btnLogsBack').onclick = () => { showView('home'); renderHome(); };
  $('btnClearLogs').onclick = () => {
    if (!window.confirm('이 기기의 학습 기록을 모두 지울까요?')) return;
    ST.clearLogs();
    openLogsView();
    showToast('기록을 지웠어요');
  };

  let M_help = {};
  function openSettingsModal() {
    settings = ST.getSettings();
    $('chkRequireConfirm').checked = !!settings.requireConfirm;
    M_help = { help: settings.help, sec: settings.hintSec || 6 };
    HH.panel($('helpPanel'), { help: M_help.help, sec: M_help.sec, onChange: (help, sec) => { M_help = { help, sec }; } });
    $('chkSoundOn').checked = !!settings.soundOn;
    $('settingsModal').hidden = false;
  }

  $('btnOpenSettings').onclick = openSettingsModal;
  $('btnCloseSettings').onclick = () => { $('settingsModal').hidden = true; };
  $('btnSaveSettings').onclick = () => {
    settings = ST.saveSettings({
      requireConfirm: $('chkRequireConfirm').checked,
      hintSec: M_help.sec,
      help: M_help.help || null,
      soundOn: $('chkSoundOn').checked
    });
    HE.Audio.setEnabled(settings.soundOn);
    updateSoundBtn();
    $('settingsModal').hidden = true;
    showToast('교사 설정을 저장했어요');
    if (!$('viewLearn').hidden && currentRole() && !L.busy) { L.showGhost = HH.ghostOn(settings.help, settings.supportLevel); $('btnToggleGhost').textContent = L.showGhost ? '👁️ 글자 숨기기' : '👁️ 글자 보기'; startSyllableStep(); }
  };

  // 다른 탭(상황판·급식판)에서 활동한 낱말이 자동 수집되면 즉시 반영
  window.addEventListener('storage', e => {
    if (e.key === 'hangul-v2.packs' || e.key === 'hangul-v2.settings') {
      settings = ST.getSettings();
      if (!$('viewHome').hidden) renderHome();
      else if (!$('viewManage').hidden) renderManageView();
    }
  });

  // 초기 렌더링
  renderHome();
})(window);
