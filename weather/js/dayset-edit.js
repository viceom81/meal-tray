/*
 * dayset-edit.js — 「하루 열기」 하루 세트 편집창 · 서울정문학교 상황판
 * ------------------------------------------------------------------
 * 하루 열기 첫 화면(시간대 카드)에서 선생님이 카드의 톱니를 꾹 누르거나 「＋ 새 하루 만들기」 카드를 꾹 누르면(교사 확인은 js/dayopen.js 가 먼저 해요) 열려요.
 *   · 하루(세트)는 최대 10개 — 이름(8자) · 그림(이모지·활동 그림) · 부제 · 시각으로 「지금」 자동 표시(비우면 기본 시간대 규칙/수동)
 *     · 칸 구성(활동 목록 JMActivities 에서 눌러 넣기·빼기, ▲▼ 순서, ✕ 빼기) · ★ 기본 하루 · 복제 · 처음 상태로 · 숨기기(기본 4개)/지우기(내가 만든 것, 확인)
 *     · 다른 기기로 옮기기(내보내기 글 복사 / 붙여넣어 가져오기 — 검사해서 잘못된 것은 빼고 알려요).
 *     · 「가+ 글자 칸 넣기」 한 번 누르기(js/hangul-hooks.js 추천: 아침 → 달력 뒤 요일 글자 · 급식 전 → 급식판 뒤 급식 글자, 이미 글자 칸이 있으면 안 넣음).
 *   · 저장 위치는 그대로(js/dayopen.js 의 'jm-weather.dayopen' 묶음에 icon·sub·from·to·hidden 칸만 더해져요). 저장 전에는 아무것도 안 바뀌어요(취소하면 그대로).
 *   · 모든 글자는 textContent 로만 넣어요(innerHTML 안 씀). 계산은 js/dayset-logic.js(JMDaySetLogic) — 이 파일은 화면만.
 *   · 칸 끌기·사이트 주소·에이랩·알림 시각은 예전 「바꾸기」 화면에서(편집창 아래 「자세히 고치기」).
 * 필요한 것: js/dayset-logic.js · js/dayopen.js(JMDayOpen.ds) · js/activities.js(JMActivities) · css/dayset-edit.css
 * 점검: JMDaySetUI.open(세트 id | null) · JMDaySetUI.state()
 */
(function (global) {
  'use strict';
  var EMOJI = ['🌞', '🌙', '⭐', '🏫', '🎒', '🚌', '🍚', '🦷', '📚', '🎵', '🎨', '🏃', '🌈', '🎉'];
  var S = null, ov = null;

  function L() { return global.JMDaySetLogic; }
  function D() { return global.JMDayOpen && JMDayOpen.ds; }
  function REG() { return global.JMActivities || (global.JMDayOpen && JMDayOpen.registry); }
  function known(id) { var r = REG(); return !!(r && r.get && r.get(id)); }
  function h(tag, p, kids) {
    var e = document.createElement(tag); p = p || {};
    if (p.cls) e.className = p.cls;
    if (p.text != null) e.textContent = p.text;
    if (p.a) Object.keys(p.a).forEach(function (k) { if (p.a[k] != null && p.a[k] !== false) e.setAttribute(k, p.a[k]); });
    (kids || []).forEach(function (k) { if (k == null) return; e.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); });
    return e;
  }
  function btn(cls, text, act, extra, kids) { return h('button', { cls: 'dse-b ' + cls, text: kids ? null : text, a: Object.assign({ type: 'button', 'data-a': act }, extra || {}) }, kids); }
  function img(src) { var i = h('img', { a: { alt: '', src: src } }); i.setAttribute('draggable', 'false'); return i; }
  function iconUrl(file) { var d = D(); return d.V(d.ic + file); }
  function names(excludeId) { return D().bk().sets.filter(function (x) { return x.id !== excludeId; }).map(function (x) { return x.name; }); }
  function tsTip(x) { var d = D(), t = x.ts && d.tsl.filter(function (y) { return y.k === x.ts; })[0]; return t ? t.tip : ''; }

  // ── 열기 ──
  function open(id) {
    var d = D(), lg = L(); if (!d || !lg) return false;
    var modal = document.getElementById('modal'); if (!modal || modal.hidden) return false;
    var bk = d.bk(), x = id ? bk.sets.filter(function (y) { return y.id === id; })[0] : null;
    if (id && !x) return false;
    if (!id && !lg.canAdd(bk.sets.length)) return false;
    close(true);
    var draft = x ? JSON.parse(JSON.stringify(x)) : { id: d.newId(), name: '', slots: d.def.slice(), ts: '', remind: { on: false, time: '' }, acts: {}, icon: '', sub: '', from: '', to: '' };
    draft.slots = draft.slots.filter(function (v) { return v; });
    ['icon', 'sub', 'from', 'to'].forEach(function (k) { if (typeof draft[k] !== 'string') draft[k] = ''; });
    S = { mode: x ? 'edit' : 'new', id: x ? x.id : null, d: draft, orig: x ? x.name : '', isDef: !!x && bk.def === x.id, err: '', say: '', confirm: '', moveOpen: false, imp: { text: '', notes: [], err: '', ok: '' }, exp: '' };
    ov = h('div', { cls: 'dse-ov', a: { role: 'dialog', 'aria-modal': 'true', 'aria-label': x ? '하루 고치기' : '새 하루 만들기' } });
    ov.addEventListener('click', onClick); ov.addEventListener('input', onInput); ov.addEventListener('keydown', onKey, true);
    modal.appendChild(ov); render(); focusName();
    return true;
  }
  function close(silent) {
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
    ov = null; S = null;
    if (!silent) { var d = D(); if (d && d.refresh) d.refresh(); }
  }
  function focusName() { var n = ov && ov.querySelector('#dseName'); if (n && S.mode === 'new') try { n.focus({ preventScroll: true }); } catch (e) {} }

  // ── 그리기 ──
  function render() {
    if (!ov || !S) return;
    var d = D(), lg = L(), x = S.d, bk = d.bk(), cols = {};
    [].forEach.call(ov.querySelectorAll('.dse-col'), function (c, i) { cols[i] = c.scrollTop; });
    while (ov.firstChild) ov.removeChild(ov.firstChild);
    var isNew = S.mode === 'new', n = x.slots.length, full = n >= lg.MAX_SLOTS;
    var panel = h('div', { cls: 'dse-panel' });
    // 머리
    panel.appendChild(h('div', { cls: 'dse-head' }, [
      h('span', { cls: 'dse-title', text: isNew ? '새 하루 만들기' : '하루 고치기' }),
      h('span', { cls: 'dse-sub', text: isNew ? '이름·칸을 정하고 저장해요' : '「' + (S.orig || x.name) + '」 · 저장하기 전에는 바뀌지 않아요' }),
      btn('x', null, 'cancel', { 'aria-label': '닫기(저장 안 함)' }, [h('span', { text: '✕', a: { 'aria-hidden': 'true' } })])
    ]));
    // 몸: 3칸
    var body = h('div', { cls: 'dse-body' });
    body.appendChild(colMeta(x, isNew)); body.appendChild(colSlots(x, n)); body.appendChild(colPick(x, full));
    panel.appendChild(body);
    // 안내 줄(오류·알림·확인)
    if (S.err) panel.appendChild(h('p', { cls: 'dse-msg err', text: S.err, a: { role: 'alert' } }));
    else if (S.say) panel.appendChild(h('p', { cls: 'dse-msg', text: S.say, a: { role: 'status' } }));
    if (S.confirm) panel.appendChild(confirmBar());
    panel.appendChild(moveBox(bk));
    // 아래 단추(항상 보임)
    var foot = h('div', { cls: 'dse-foot' }), left = h('div', { cls: 'dse-fl' }), right = h('div', { cls: 'dse-fr' });
    var isTs = !!x.ts;
    left.appendChild(btn('soft', '복제', 'copy', isNew || !lg.canAdd(bk.sets.length) ? { disabled: 'disabled', title: isNew ? '' : '하루는 10개까지예요' } : {}));
    left.appendChild(btn('soft', '처음 상태로', 'reset'));
    if (!isNew) {
      if (isTs) left.appendChild(btn('soft warn', '숨기기', 'hide', lg.canHide(bk.sets, S.id) ? {} : { disabled: 'disabled', title: '마지막 하루는 숨길 수 없어요' }));
      else left.appendChild(btn('soft warn', '지우기', 'del', bk.sets.length > 1 ? {} : { disabled: 'disabled', title: '마지막 하루는 지울 수 없어요' }));
    }
    if (!isNew) left.appendChild(btn('soft', '자세히 고치기', 'adv', { title: '칸 끌기·사이트 주소·알림 시각' }));
    right.appendChild(btn('soft', '취소', 'cancel'));
    right.appendChild(btn('main', isNew ? '만들기' : '저장', 'save'));
    foot.appendChild(left); foot.appendChild(right); panel.appendChild(foot);
    ov.appendChild(panel);
    [].forEach.call(ov.querySelectorAll('.dse-col'), function (c, i) { c.scrollTop = cols[i] || 0; });
    syncPreview();
  }
  function field(label, note, input) { return h('label', { cls: 'dse-f' }, [h('span', { cls: 'dse-fl1' }, [label, note ? h('small', { text: ' ' + note }) : null]), input]); }

  function colMeta(x, isNew) {
    var lg = L(), d = D(), col = h('section', { cls: 'dse-col dse-c1', a: { 'aria-label': '이름과 모양' } });
    var nm = h('input', { a: { id: 'dseName', type: 'text', maxlength: lg.NAME_MAX, placeholder: '예: 월요일 아침', autocomplete: 'off', 'data-k': 'name', enterkeyhint: 'done' } }); nm.value = x.name;
    col.appendChild(h('label', { cls: 'dse-f' }, [h('span', { cls: 'dse-fl1' }, ['이름', h('small', { text: ' 8자까지 · ' }), h('small', { text: '', a: { id: 'dseNameCnt' } })]), nm]));
    var sb = h('input', { a: { id: 'dseSub', type: 'text', maxlength: lg.SUB_MAX, placeholder: '예: 등교·조회', autocomplete: 'off', 'data-k': 'sub' } }); sb.value = x.sub;
    col.appendChild(field('부제', '카드 아래 작은 글씨 · 16자까지', sb));
    // 그림
    col.appendChild(h('div', { cls: 'dse-fl1', text: '그림' }));
    var grid = h('div', { cls: 'dse-icons', a: { role: 'group', 'aria-label': '그림 고르기' } });
    var cur = lg.cleanIcon(x.icon);
    grid.appendChild(btn('ic auto' + (cur ? '' : ' on'), '자동', 'icon', { 'data-v': '', 'aria-pressed': String(!cur), title: '첫 칸의 그림을 써요' }));
    EMOJI.forEach(function (e) { var v = 'e:' + e; grid.appendChild(btn('ic' + (cur === v ? ' on' : ''), e, 'icon', { 'data-v': v, 'aria-pressed': String(cur === v), 'aria-label': '그림 ' + e })); });
    var seen = {}, reg = REG();
    (reg ? reg.list() : []).forEach(function (e) {
      if (!/^[A-Za-z0-9_.-]{1,60}$/.test(e.icon) || seen[e.icon]) return; seen[e.icon] = 1;
      var v = 'i:' + e.icon;
      grid.appendChild(btn('ic pic' + (cur === v ? ' on' : ''), null, 'icon', { 'data-v': v, 'aria-pressed': String(cur === v), 'aria-label': e.name + ' 그림' }, [img(iconUrl(e.icon))]));
    });
    col.appendChild(grid);
    // 시각
    col.appendChild(h('div', { cls: 'dse-fl1', text: '「지금」 자동 표시 시각' }));
    var fr = h('input', { a: { id: 'dseFrom', type: 'time', 'data-k': 'from', 'aria-label': '시작 시각', step: '300' } }); fr.value = lg.cleanHM(x.from);
    var to = h('input', { a: { id: 'dseTo', type: 'time', 'data-k': 'to', 'aria-label': '끝 시각', step: '300' } }); to.value = lg.cleanHM(x.to);
    col.appendChild(h('div', { cls: 'dse-time' }, [fr, h('span', { text: '~', a: { 'aria-hidden': 'true' } }), to, btn('soft sm', '비우기', 'tclear', (x.from || x.to) ? {} : { disabled: 'disabled' })]));
    col.appendChild(h('p', { cls: 'dse-rule', text: '', a: { id: 'dseRule', 'aria-live': 'polite' } }));
    var star = btn('soft star' + (S.isDef ? ' on' : ''), (S.isDef ? '★ 기본 하루예요' : '☆ 기본 하루로'), 'def', { 'aria-pressed': String(S.isDef) });
    col.appendChild(h('div', { cls: 'dse-star' }, [star, h('small', { text: '하단 바로 열 때 먼저 골라져요' })]));
    return col;
  }

  function colSlots(x, n) {
    var d = D(), lg = L(), col = h('section', { cls: 'dse-col dse-c2', a: { 'aria-label': '칸 구성' } });
    col.appendChild(h('h3', { text: '칸 구성' }, [h('small', { text: '위에서부터 차례로 열려요' }), h('b', { cls: 'dse-n', text: n + '/' + lg.MAX_SLOTS + '칸' })]));
    if (!n) col.appendChild(h('p', { cls: 'dse-empty', text: '아직 칸이 없어요. 오른쪽에서 활동을 눌러 넣어요.' }));
    var ul = h('ol', { cls: 'dse-rows' });
    x.slots.forEach(function (v, i) {
      var p = d.progOf(v), nm = p ? p.name : '알 수 없는 칸', isExtra = typeof v !== 'string';
      var row = h('li', { cls: 'dse-row' + (p ? '' : ' bad') }, [
        h('i', { cls: 'dse-no', text: String(i + 1) }),
        p ? img(iconUrl(p.icon)) : h('span', { cls: 'dse-noimg' }),
        h('span', { cls: 'dse-rn' }, [h('b', { text: nm }), h('small', { text: isExtra ? (v.t === 'site' ? '인터넷 사이트' : '에이랩 프로그램') : (p && p.group ? p.group : '') })]),
        btn('sq', '▲', 'up', { 'data-i': i, 'aria-label': (i + 1) + '번 ' + nm + ' 앞으로' }, null),
        btn('sq', '▼', 'down', { 'data-i': i, 'aria-label': (i + 1) + '번 ' + nm + ' 뒤로' }, null),
        btn('sq warn', '✕', 'rm', { 'data-i': i, 'aria-label': (i + 1) + '번 ' + nm + ' 빼기' }, null)
      ]);
      if (i === 0) row.querySelector('[data-a="up"]').disabled = true;
      if (i === n - 1) row.querySelector('[data-a="down"]').disabled = true;
      ul.appendChild(row);
    });
    col.appendChild(ul);
    var gh = glyphHelp(x); if (gh) col.appendChild(gh);
    return col;
  }
  // 「가+ 글자 칸 넣기」 한 번 누르기 도우미(글자 짝꿍 곳곳에, js/hangul-hooks.js): 이 하루에 맞는 글자 칸 하나를 알맞은 자리에 넣어요.
  //   아침 → 달력 뒤 요일 글자 · 급식 전 → 급식판 차리기 뒤 급식 글자 · 수업 중·하교 → 시간표 뒤 과목 글자(이미 글자 칸이 있으면 안 넣어요). 저장을 눌러야 적용돼요.
  function glyphRec(x) {
    var H = global.JMHangulHooks, lg = L(); if (!H || !H.addRecommended || !H.on || !H.on()) return null;
    var r = H.addRecommended(x.slots, x.ts, lg.MAX_SLOTS);
    if (r.added && !known(r.added)) return null; // 글자 칸이 등록되지 않은 기기(config hangulHooks:false 등)
    return r;
  }
  function glyphHelp(x) {
    var r = glyphRec(x); if (!r) return null;
    var p = r.added ? D().progOf(r.added) : r.has ? D().progOf(r.has) : null, nm = p ? (p.short || p.name) : '글자';
    var label = r.added ? '가+ 글자 칸 넣기 · ' + nm : r.why === 'have' ? '✓ 글자 칸이 있어요 · ' + nm : '가+ 글자 칸 넣기';
    return h('div', { cls: 'dse-glyph' }, [
      btn('soft sm glyph', label, 'glyph', r.added ? { title: '이 하루에 맞는 글자 칸을 알맞은 자리에 넣어요' } : { disabled: 'disabled', title: r.why === 'full' ? '칸이 가득 찼어요' : '이미 글자 칸이 있어요' }),
      h('small', { text: r.added ? '추천 칸을 알맞은 자리에 하나 넣어요(저장해야 적용)' : r.why === 'full' ? '칸이 가득 찼어요' : '하루에 글자 칸은 하나면 충분해요' })
    ]);
  }

  function colPick(x, full) {
    var lg = L(), reg = REG(), col = h('section', { cls: 'dse-col dse-c3', a: { 'aria-label': '활동 넣기' } });
    col.appendChild(h('h3', { text: '활동 넣기' }, [h('small', { text: full ? '칸이 가득 찼어요(10칸)' : '눌러서 넣고, 다시 누르면 빼요' })]));
    var groups = [], by = {};
    (reg ? reg.list() : []).forEach(function (e) { if (e.id === 'site' || e.id === 'gal') return; if (!by[e.group]) { by[e.group] = []; groups.push(e.group); } by[e.group].push(e); });
    if (!groups.length) col.appendChild(h('p', { cls: 'dse-empty', text: '고를 수 있는 활동을 아직 못 불러왔어요' }));
    groups.forEach(function (g) {
      col.appendChild(h('h4', { text: g }));
      var wrap = h('div', { cls: 'dse-chips' });
      by[g].forEach(function (e) {
        var inn = lg.hasSlot(x.slots, e.id), why = '';
        try { why = D().avail(e) || ''; } catch (er) {}
        var c = btn('dsch' + (inn ? ' on' : ''), null, 'tog', { 'data-id': e.id, 'aria-pressed': String(inn), 'aria-label': e.name + (inn ? ' (들어 있어요, 누르면 빼요)' : ' 넣기'), disabled: !inn && full ? 'disabled' : null },
          [img(iconUrl(e.icon)), h('span', { text: e.short || e.name }), inn ? h('i', { text: '✓', a: { 'aria-hidden': 'true' } }) : null]);
        wrap.appendChild(c);
      });
      col.appendChild(wrap);
    });
    col.appendChild(h('p', { cls: 'dse-note', text: '인터넷 사이트·에이랩 칸은 「자세히 고치기」에서 넣어요.' }));
    return col;
  }

  function confirmBar() {
    var c = S.confirm, x = S.d, t = '', yes = '', act = '';
    if (c === 'del') { t = '「' + (S.orig || x.name) + '」 하루를 지울까요? 지우면 되돌릴 수 없어요.'; yes = '지우기'; act = 'delok'; }
    else if (c === 'reset') { t = '이름·그림·부제·시각·칸을 처음 상태로 돌릴까요? (저장을 눌러야 적용돼요)'; yes = '처음으로'; act = 'resetok'; }
    else if (c === 'replace') { t = '지금 하루를 모두 지우고 가져온 것으로 바꿀까요? 되돌릴 수 없어요.'; yes = '모두 바꾸기'; act = 'replaceok'; }
    return h('div', { cls: 'dse-confirm', a: { role: 'alertdialog' } }, [h('span', { text: t }), btn('soft', '그만두기', 'noconf'), btn('main warnm', yes, act)]);
  }

  function moveBox(bk) {
    var lg = L(), det = h('details', { cls: 'dse-move' }); if (S.moveOpen) det.open = true;
    det.appendChild(h('summary', { cls: 'dse-b soft', text: '다른 기기로 옮기기 (내보내기 · 가져오기)' }));
    var inn = h('div', { cls: 'dse-movein' });
    var ex = h('div', { cls: 'dse-mcol' }, [h('b', { text: '내보내기' }), h('small', { text: '저장된 하루 ' + bk.sets.length + '개를 글로 복사해요(사이트 주소는 빼요)' })]);
    var ta = h('textarea', { a: { id: 'dseExp', readonly: 'readonly', rows: '3', 'aria-label': '내보낸 글', spellcheck: 'false' } }); ta.value = S.exp || '';
    ex.appendChild(ta);
    ex.appendChild(h('div', { cls: 'dse-mbtn' }, [btn('soft', '글 만들기', 'expmake'), btn('soft', '복사', 'expcopy', S.exp ? {} : { disabled: 'disabled' })]));
    var im = h('div', { cls: 'dse-mcol' }, [h('b', { text: '가져오기' }), h('small', { text: '내보낸 글을 붙여 넣어요 · 하루는 10개까지' })]);
    var ti = h('textarea', { a: { id: 'dseImp', rows: '3', placeholder: '여기에 붙여 넣기', 'aria-label': '가져올 글', spellcheck: 'false', 'data-k': 'imp' } }); ti.value = S.imp.text;
    im.appendChild(ti);
    im.appendChild(h('div', { cls: 'dse-mbtn' }, [btn('soft', '붙여넣기', 'imppaste'), btn('soft', '덧붙여 가져오기', 'impadd'), btn('soft warn', '모두 바꿔 가져오기', 'imprep')]));
    if (S.imp.err) im.appendChild(h('p', { cls: 'dse-msg err sm', text: S.imp.err, a: { role: 'alert' } }));
    if (S.imp.ok) im.appendChild(h('p', { cls: 'dse-msg sm', text: S.imp.ok, a: { role: 'status' } }));
    if (S.imp.notes.length) im.appendChild(h('ul', { cls: 'dse-notes' }, S.imp.notes.slice(0, 6).map(function (s) { return h('li', { text: s }); })));
    inn.appendChild(ex); inn.appendChild(im); det.appendChild(inn);
    return det;
  }

  function syncPreview() {
    if (!ov || !S) return;
    var lg = L(), x = S.d, cnt = ov.querySelector('#dseNameCnt'), rule = ov.querySelector('#dseRule');
    if (cnt) { var len = Array.from(x.name).length; cnt.textContent = len + '/' + lg.NAME_MAX + '자'; cnt.className = len > lg.NAME_MAX ? 'over' : ''; }
    if (rule) {
      var half = (x.from && !x.to) || (!x.from && x.to);
      rule.textContent = half ? '시작과 끝을 둘 다 넣어야 해요(둘 다 비우면 수동)' : '★ ' + lg.nowRule(x, tsTip(x));
      rule.className = 'dse-rule' + (half ? ' warn' : '');
    }
  }

  // ── 입력 ──
  function onInput(e) {
    var t = e.target, k = t.getAttribute && t.getAttribute('data-k'); if (!k || !S) return;
    if (k === 'name') S.d.name = t.value; else if (k === 'sub') S.d.sub = t.value;
    else if (k === 'from' || k === 'to') { S.d[k] = t.value; var tc = ov.querySelector('[data-a="tclear"]'); if (tc) tc.disabled = !(S.d.from || S.d.to); }
    else if (k === 'imp') { S.imp.text = t.value; }
    S.err = ''; var em = ov.querySelector('.dse-msg.err:not(.sm)'); if (em && k !== 'imp') em.remove();
    syncPreview();
  }
  function onKey(e) {
    if (!S) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key === 'Enter' && e.target && (e.target.id === 'dseName' || e.target.id === 'dseSub')) { e.preventDefault(); act('save'); }
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest('[data-a]'); if (!b || b.disabled || !S) return;
    act(b.getAttribute('data-a'), b);
  }
  function say(m) { S.say = m; S.err = ''; }
  function fail(m) { S.err = m; S.say = ''; }

  function act(a, b) {
    var d = D(), lg = L(), x = S.d, bk = d.bk(), i = b ? +b.getAttribute('data-i') : -1;
    if (a !== 'cancel' && a !== 'save') d.chime();
    var mv = ov.querySelector('.dse-move'); if (mv) S.moveOpen = mv.open; // 접이식 열림 상태 기억
    if (a === 'cancel') { close(); return; }
    if (a === 'icon') { x.icon = lg.cleanIcon(b.getAttribute('data-v')); S.err = ''; }
    else if (a === 'tclear') { x.from = ''; x.to = ''; }
    else if (a === 'def') { S.isDef = !S.isDef; }
    else if (a === 'up' || a === 'down') x.slots = lg.move(x.slots, i, a === 'up' ? -1 : 1);
    else if (a === 'rm') x.slots = lg.removeAt(x.slots, i);
    else if (a === 'tog') {
      var id = b.getAttribute('data-id');
      if (lg.hasSlot(x.slots, id)) x.slots = x.slots.filter(function (v) { return v !== id; });
      else { var nx = lg.addSlot(x.slots, id, known, lg.MAX_SLOTS); if (nx.length === x.slots.length) fail('칸은 ' + lg.MAX_SLOTS + '개까지예요'); else x.slots = nx; }
    }
    else if (a === 'glyph') {
      var gr = glyphRec(x);
      if (gr && gr.added) {
        x.slots = gr.slots; var gi = gr.slots.indexOf(gr.added), gp = D().progOf(gr.added), ap = gi > 0 ? D().progOf(gr.slots[gi - 1]) : null;
        say('「' + (gp ? gp.name : '글자 만들기') + '」 칸을 ' + (ap ? '「' + ap.name + '」 뒤에 ' : '') + '넣었어요. 「저장」을 눌러 주세요');
      }
      else if (gr && gr.why === 'full') fail('칸은 ' + lg.MAX_SLOTS + '개까지예요');
      else say('이미 글자 칸이 있어요');
    }
    else if (a === 'reset') { S.confirm = 'reset'; }
    else if (a === 'resetok') {
      var r = lg.restore(x, d.tsl, d.def); S.d = r; S.confirm = ''; say('처음 상태로 돌렸어요. 「저장」을 눌러 주세요');
    }
    else if (a === 'copy') {
      if (!lg.canAdd(bk.sets.length)) { fail('하루는 10개까지예요'); }
      else { var cp = lg.duplicate(x, d.newId(), names(null)); S = Object.assign(S, { mode: 'new', id: null, d: cp, orig: '', isDef: false, confirm: '' }); say('복사본을 만들었어요. 이름을 바꾸고 「만들기」를 눌러요'); render(); focusName(); var nn = ov.querySelector('#dseName'); if (nn) try { nn.select(); } catch (er) {} return; }
    }
    else if (a === 'hide') { if (lg.canHide(bk.sets, S.id)) { var hx = byId(S.id); if (hx) { hx.hidden = true; if (bk.def === hx.id) bk.def = lg.visible(bk.sets)[0].id; d.save(); d.chip(); close(); return; } } }
    else if (a === 'del') { S.confirm = 'del'; }
    else if (a === 'delok') {
      var di = bk.sets.indexOf(byId(S.id));
      if (di >= 0 && bk.sets.length > 1) {
        var gone = bk.sets.splice(di, 1)[0]; if (bk.def === gone.id) bk.def = (lg.visible(bk.sets)[0] || bk.sets[0]).id; if (bk.current === gone.id) bk.current = bk.def;
        if (!lg.visible(bk.sets).length) delete bk.sets[0].hidden;
        d.save(); d.chip(); close(); return;
      }
      S.confirm = '';
    }
    else if (a === 'noconf') S.confirm = '';
    else if (a === 'adv') { var sid = S.id; close(true); if (d.advanced) d.advanced(sid); return; }
    else if (a === 'save') { save(); return; }
    else if (a === 'expmake') { S.exp = lg.exportSets(bk.sets); S.moveOpen = true; }
    else if (a === 'expcopy') { copyText(S.exp); say('복사했어요. 다른 기기의 「가져오기」에 붙여 넣어요'); }
    else if (a === 'imppaste') {
      if (navigator.clipboard && navigator.clipboard.readText) { navigator.clipboard.readText().then(function (tx) { if (!S) return; S.imp.text = tx || ''; S.imp.err = ''; S.imp.ok = ''; S.imp.notes = []; S.moveOpen = true; render(); }, function () { if (!S) return; S.imp.err = '붙여넣기 단추를 쓸 수 없어요. 글 칸을 길게 눌러 붙여 넣어 주세요'; S.moveOpen = true; render(); }); return; }
      S.imp.err = '붙여넣기 단추를 쓸 수 없어요. 글 칸을 길게 눌러 붙여 넣어 주세요';
    }
    else if (a === 'impadd' || a === 'imprep') { importNow(a === 'imprep' ? 'replace' : 'add'); return; }
    else if (a === 'replaceok') { S.confirm = ''; importNow('replace', true); return; }
    render();
  }
  function byId(id) { return D().bk().sets.filter(function (y) { return y.id === id; })[0] || null; }
  function copyText(t) {
    var ta = ov && ov.querySelector('#dseExp');
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t); return; } } catch (e) {}
    if (ta) { ta.removeAttribute('readonly'); ta.select(); try { document.execCommand('copy'); } catch (e) {} ta.setAttribute('readonly', 'readonly'); }
  }

  // ── 저장 ──
  function save() {
    var d = D(), lg = L(), x = S.d, bk = d.bk(), nm = lg.cleanName(x.name, lg.NAME_HARD), len = Array.from(nm).length;
    if (!nm) { fail('이름을 써 주세요'); render(); var nn = ov.querySelector('#dseName'); if (nn) nn.focus(); return; }
    if (len > lg.NAME_MAX && nm !== S.orig) { fail('이름은 ' + lg.NAME_MAX + '자까지예요'); render(); return; }
    if (names(S.id).indexOf(nm) >= 0) { fail('같은 이름의 하루가 있어요'); render(); return; }
    if ((x.from && !x.to) || (!x.from && x.to)) { fail('시각은 시작과 끝을 둘 다 넣거나 둘 다 비워 주세요'); render(); return; }
    var rg = lg.cleanRange(x.from, x.to);
    if (x.from && x.to && !rg.from) { fail('시각이 같거나 맞지 않아요'); render(); return; }
    if (S.mode === 'new' && !lg.canAdd(bk.sets.length)) { fail('하루는 10개까지예요'); render(); return; }
    var slots = lg.normalizeSlots(x.slots, null, lg.MAX_SLOTS);
    var out = S.mode === 'new' ? x : byId(S.id); if (!out) { close(); return; }
    out.name = nm; out.slots = slots.length ? slots : [null]; out.icon = lg.cleanIcon(x.icon); out.sub = lg.cleanSub(x.sub); out.from = rg.from; out.to = rg.to;
    if (S.mode === 'new') { out.id = x.id; out.ts = ''; out.remind = x.remind || { on: false, time: '' }; out.acts = x.acts || {}; delete out.ex; bk.sets.push(out); } else { out.acts = x.acts || out.acts; }
    delete out.ex;
    if (S.isDef) bk.def = out.id; else if (bk.def === out.id) bk.def = (lg.visible(bk.sets).filter(function (y) { return y.id !== out.id; })[0] || out).id;
    d.save(); d.chip(); close();
  }

  // ── 가져오기 ──
  function importNow(mode, confirmed) {
    var d = D(), lg = L(), bk = d.bk(); S.moveOpen = true; S.imp.err = ''; S.imp.ok = ''; S.imp.notes = [];
    var r = lg.parseImport(S.imp.text, { known: known, tsKeys: d.tsl.map(function (t) { return t.k; }) });
    if (!r.ok) { S.imp.err = r.error; S.imp.notes = r.notes; render(); return; }
    S.imp.notes = r.notes;
    if (mode === 'replace' && !confirmed) { S.confirm = 'replace'; render(); return; }
    if (mode === 'add' && !lg.canAdd(bk.sets.length)) { S.imp.err = '하루가 벌써 10개예요. 「모두 바꿔 가져오기」를 쓰거나 하나를 지워 주세요'; render(); return; }
    var res = lg.applyImport(bk.sets, r.sets, mode, d.newId);
    bk.sets.length = 0; res.sets.forEach(function (y) { bk.sets.push(y); });
    var vis = lg.visible(bk.sets);
    if (!bk.sets.some(function (y) { return y.id === bk.def; })) bk.def = (vis[0] || bk.sets[0]).id;
    if (!bk.sets.some(function (y) { return y.id === bk.current; })) bk.current = bk.def;
    d.save(); d.chip();
    var msg = res.added + '개를 가져왔어요' + (res.ignored ? ' (10개를 넘은 ' + res.ignored + '개는 넣지 않았어요)' : '');
    close(); flash(msg + (r.notes.length ? ' · 알림 ' + r.notes.length + '개: ' + r.notes.slice(0, 2).join(' / ') : ''));
  }
  function flash(msg) {
    var bx = document.querySelector('.do-box .do-chint'); if (bx) { bx.textContent = msg; bx.classList.add('hl'); setTimeout(function () { bx.classList.remove('hl'); }, 4000); }
  }

  // ── 숨긴 카드 다시 보이기(첫 화면 줄의 단추) ──
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-ds="unhide"]'); if (!b) return;
    var d = D(); if (!d) return; e.stopPropagation(); d.chime();
    d.bk().sets.forEach(function (x) { delete x.hidden; }); d.save(); d.refresh();
  }, true);

  global.JMDaySetUI = { open: open, close: function () { close(); }, state: function () { return S ? { mode: S.mode, id: S.id, draft: JSON.parse(JSON.stringify(S.d)), isDef: S.isDef, err: S.err } : null; } };
})(window);
