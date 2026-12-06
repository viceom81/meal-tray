/*
 * hangul-hooks-admin.js — 관리 화면 「글자 짝꿍」 탭: 상황판 곳곳의 「가+」 단추를 위치별로 켜고 꺼요 · 서울정문학교 상황판
 * ------------------------------------------------------------
 * 관리 화면 비밀번호(또는 관리자 기기)로 들어온 뒤에만 보여요(admin.js 의 NoticeAdminExt 방식 — 교사 확인은 관리 화면이 해요).
 *   ① 전체 켜기·끄기  ② 위치별 스위치(날씨 자세히·달력·시간표·하루 일과·옷차림·미세먼지·반 명패·특별 안내판·급식판 앱(위 도구 줄·메뉴별·칭찬 화면) —
 *      js/hangul-hooks.js 의 PLACES 전부) + 위치별 만들 범위(기본 따름·수준대로·덩어리 전부·모든 글자)
 *   ③ 기본 수준(쉬움·보통·어려움)  ③-2 기본 만들 범위(수준대로·덩어리 전부·모든 글자)  ④ 힌트(도움) 대기 시간 바로가기  ⑤ 처음 설정(config)으로
 * 저장: ①② 이 기기 localStorage 'jm.hangul.hooks' = { on, off:[위치 id] } — JMHangulHooks.setPrefs 가 저장하고 바로 단추를 붙이거나 떼요(새로고침 없음).
 *        config.js hangulHooks · hangulHooksOff 는 기본값(저장값이 없을 때). 급식판 앱(/tray/)도 같은 키를 읽어요.
 *        위치별 범위는 같은 키의 scope:{위치 id: 값}(고르지 않은 위치는 기본 범위를 따라요).
 *        ③④ 글자 짝꿍 활동의 선생님 설정과 같은 칸 'jm.level.hangul' 의 level · scope · input(기본 조작 — 눌러서 붙이기·다이얼 돌리기) · hintSec 만 고쳐요(낱말·기록 등 다른 칸은 그대로 — 읽고 합쳐 저장).
 *        ⑥ 글자 보기 힌트(2026-12-07): 같은 칸의 peekSec(보여 주는 시간 1~6초) · peekFrame(글자 틀에도 비춰 보이기) · showToggle(학생에게 「글자 보기」 단추) ·
 *           startShown(처음부터 글자 보이기) · peekCountsHelp(글자 보기 쓰면 도움으로 셈) — 글자 짝꿍 톱니의 「글자 보기 힌트」와 같은 값.
 * 스위치는 56px 큰 토글(role="switch"). 모든 글자는 textContent/고정 문자열만 넣어요.
 */
(function (global) {
  'use strict';
  var api = null, root = null;
  var LSK = 'jm.level.hangul';
  var LV_FALLBACK = [{ no: 1, name: '쉬움' }, { no: 2, name: '보통' }, { no: 3, name: '어려움' }];
  var SC_FALLBACK = [{ id: 'level', name: '수준대로', desc: '' }, { id: 'chunks', name: '덩어리 전부', desc: '' }, { id: 'all', name: '모든 글자', desc: '' }];
  function scList() { var l = HL(); return l && l.SCOPES ? l.SCOPES : SC_FALLBACK; }
  function scName(id) { var x = scList().filter(function (o) { return o.id === id; })[0]; return x ? x.name : '수준대로'; }
  function H() { return global.JMHangulHooks; }
  function HL() { return global.JMHangulLogic; }
  function $(s) { return root && root.querySelector(s); }
  function lvList() { var l = HL(); return l && l.LEVELS ? l.LEVELS : LV_FALLBACK; }
  function hintRange() { var l = HL(); return { min: l ? l.HINT_MIN : 2, max: l ? l.HINT_MAX : 10, base: l ? l.HINT_BASE : 4 }; }
  var PK_ROWS = [['peekFrame', '글자 틀에도 비춰 보이기', '그림을 눌러 잠깐 볼 때 만드는 글자 틀에도 견본이 연하게'], ['showToggle', '학생에게 「글자 보기」 단추 보이기', '끄면 그림 누르기(잠깐 보기)만 돼요'],
    ['startShown', '처음부터 글자 보이기', '쉬움은 원래 견본이 보여서 늘 켜진 채 시작(학생이 단추로 끌 수 있어요)'], ['peekCountsHelp', '글자 보기 쓰면 도움으로 셈', '켜면 글자를 본 칸은 「도움 받음」 → 별 계산에 반영(쉬움·처음부터 보이기로 켜진 것은 빼요)']];
  var PK_DEF = { peekSec: 2.5, peekFrame: true, showToggle: true, startShown: false, peekCountsHelp: true };
  function peekOpts() { var l = HL(), r = readRec(); if (l && l.peekOpts) return l.peekOpts(r); var o = {}; Object.keys(PK_DEF).forEach(function (k) { o[k] = r[k] != null ? r[k] : PK_DEF[k]; }); return o; }
  function clampPeek(v) { var l = HL(); if (l && l.clampPeek) return l.clampPeek(v); v = Math.round(+v * 2) / 2; return isFinite(v) && v > 0 ? Math.max(1, Math.min(6, v)) : 2.5; }
  function clampHint(v) { var l = HL(), r = hintRange(); if (l && l.clampHint) return l.clampHint(v); v = Math.round(+v); return isFinite(v) ? Math.max(r.min, Math.min(r.max, v)) : r.base; }
  function readRec() { try { var v = JSON.parse(localStorage.getItem(LSK) || 'null'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } }
  function writeRec(patch) { var r = readRec(); Object.keys(patch).forEach(function (k) { r[k] = patch[k]; }); try { localStorage.setItem(LSK, JSON.stringify(r)); } catch (e) {} }
  function msg(t, k) { var m = $('#hhaMsg'); if (m) { m.textContent = t || ''; m.className = 'adm-msg' + (k ? ' ' + k : ''); } }
  function usage(d) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: 'btn', detail: 'hangul_admin_' + d } })); } catch (e) {} }

  function style() {
    if (document.getElementById('hha-style')) return;
    var s = document.createElement('style'); s.id = 'hha-style';
    s.textContent =
      '.adm-hha{max-width:980px;display:flex;flex-direction:column;gap:10px}' +
      '.adm-hha .hha-sec{margin:8px 0 2px;font-weight:700;font-size:17px;color:#2B2B2B}' +
      '.adm-hha .hha-row{display:flex;align-items:center;gap:14px;min-height:64px;padding:6px 14px;border:2px solid #E3EAF0;border-radius:14px;background:#FFF}' +
      '.adm-hha .hha-row b{font-size:18px;font-weight:600;color:#2B2B2B}.adm-hha .hha-row small{display:block;font-size:13px;color:#6A7A8A;font-weight:400}' +
      '.adm-hha .hha-row .hha-tx{flex:1;min-width:0}' +
      '.adm-hha .hha-all{border-color:#9CC9E8;background:#F2F8FD}' +
      '.adm-hha .hha-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:8px}' +
      '.adm-hha .hha-list.dim .hha-row{opacity:.45}' +
      '.adm-hha .hha-sc{display:block;margin-top:4px;min-height:48px;width:100%;max-width:220px;padding:0 8px;border-radius:12px;border:3px solid #CFE0EC;background:#FFF;font:inherit;font-size:16px;font-weight:600;color:#2B4A60}' +
      '.adm-hha .hha-sc.set{border-color:#2C6E98;background:#E3F1FB}' +
      // 큰 토글 56px(높이) — 손가락으로 누르기 쉽게
      '.hha-sw{flex:none;position:relative;width:104px;height:56px;min-width:104px;min-height:56px;border-radius:999px;border:3px solid #B8C4CE;background:#E6ECF1;cursor:pointer;padding:0;transition:background .15s,border-color .15s}' +
      '.hha-sw i{position:absolute;top:4px;left:4px;width:42px;height:42px;border-radius:50%;background:#FFF;box-shadow:0 2px 4px rgba(0,0,0,.25);transition:left .15s}' +
      '.hha-sw span{position:absolute;top:0;bottom:0;right:12px;display:flex;align-items:center;font-size:15px;font-weight:700;color:#5A6A7A}' +
      '.hha-sw[aria-checked="true"]{background:#2E9D5B;border-color:#2E9D5B}.hha-sw[aria-checked="true"] i{left:52px}.hha-sw[aria-checked="true"] span{right:auto;left:12px;color:#FFF}' +
      '.hha-sw:disabled{cursor:default}' +
      '.hha-sw:focus-visible{outline:4px solid #F0805F;outline-offset:2px}' +
      '@media (prefers-reduced-motion:reduce){.hha-sw,.hha-sw i{transition:none}}' +
      '.adm-hha .hha-seg{display:flex;gap:8px;flex-wrap:wrap}' +
      '.adm-hha .hha-seg button,.adm-hha .hha-step{min-height:56px;min-width:56px;padding:0 20px;border-radius:14px;border:3px solid #CFE0EC;background:#FFF;font-size:18px;font-weight:600;color:#2B4A60;cursor:pointer}' +
      '.adm-hha .hha-seg button[aria-pressed="true"]{border-color:#2C6E98;background:#E3F1FB;color:#1C4E70}' +
      '.adm-hha .hha-hint{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.adm-hha .hha-hint output{min-width:64px;text-align:center;font-size:22px;font-weight:700;color:#1C4E70}' +
      '.adm-hha .hha-hint input[type=range]{flex:1 1 220px;min-width:160px;height:40px}' +
      '.adm-hha .hha-state{padding:10px 14px;border-radius:12px;background:#F4F7FA;border:2px solid #E3EAF0;font-size:14px;color:#3A4A5A;line-height:1.5}' +
      '@media (max-width:760px){.adm-hha .hha-list{grid-template-columns:1fr}.adm-hha .hha-row{padding:6px 10px}}';
    (document.head || document.documentElement).appendChild(s);
  }

  var HTML = '<div class="adm-hha">' +
    '<p class="adm-note">상황판 곳곳(창 제목 옆 「가+」 단추·달력 위젯·급식판 앱 위 「가+ 급식 글자」·메뉴별·칭찬 화면)의 <b>글자 짝꿍</b>을 위치마다 켜고 꺼요. 바꾸면 바로 적용돼요. 이 기기에만 저장돼요.</p>' +
    '<div class="hha-row hha-all"><div class="hha-tx"><b>글자 짝꿍 단추 전체</b><small>끄면 모든 위치의 「가+」 단추·위젯이 사라져요(하루 열기 칸은 그대로)</small></div>' +
    '<button type="button" class="hha-sw" id="hhaAll" role="switch" aria-checked="true" aria-label="글자 짝꿍 단추 전체"><i></i><span>켜짐</span></button></div>' +
    '<div class="hha-sec">위치별</div><div class="hha-list" id="hhaList"></div>' +
    '<div class="hha-sec">기본 수준 <small style="font-weight:400;color:#6A7A8A">(글자 짝꿍을 열면 처음 표시되는 수준)</small></div><div class="hha-seg" id="hhaLv" role="group" aria-label="기본 수준"></div>' +
    '<div class="hha-sec">기본 만들 범위 <small style="font-weight:400;color:#6A7A8A">(곳곳의 단추로 열 때 낱말의 어디까지 만들지 — 위치 목록의 범위 칸에서 위치마다 바꿀 수 있어요)</small></div><div class="hha-seg" id="hhaSc" role="group" aria-label="기본 만들 범위"></div>' +
    '<p class="adm-note small" id="hhaScNote"></p>' +
    '<div class="hha-sec">기본 조작 <small style="font-weight:400;color:#6A7A8A">(조각을 눌러 붙이기 · 자물쇠처럼 다이얼 돌리기 — 글자 짝꿍 톱니의 「조작」과 같은 값)</small></div><div class="hha-seg" id="hhaIn" role="group" aria-label="기본 조작"></div>' +
    '<div class="hha-sec">힌트(도움) 대기 시간</div>' +
    '<div class="hha-hint"><button type="button" class="hha-step" data-hh-step="-1" aria-label="1초 줄이기">−</button>' +
    '<input type="range" id="hhaHint" step="1" aria-label="힌트 대기 시간(초)"><button type="button" class="hha-step" data-hh-step="1" aria-label="1초 늘리기">＋</button>' +
    '<output id="hhaHintV" for="hhaHint"></output></div>' +
    '<p class="adm-note small" id="hhaHintNote"></p>' +
    '<div class="hha-sec">글자 보기 힌트 <small style="font-weight:400;color:#6A7A8A">(만드는 중 그림을 누르면 낱말이 잠깐 보였다 사라져요 · 「👁 글자 보기」를 켜면 계속 보여요 — 글자 짝꿍 톱니와 같은 값)</small></div>' +
    '<div class="hha-hint"><span style="font-size:16px;font-weight:600;color:#2B4A60">보여 주는 시간</span><button type="button" class="hha-step" data-hh-pk="-0.5" aria-label="0.5초 줄이기">−</button>' +
    '<output id="hhaPkV" aria-live="polite"></output><button type="button" class="hha-step" data-hh-pk="0.5" aria-label="0.5초 늘리기">＋</button></div>' +
    '<div class="hha-list" id="hhaPk"></div>' +
    '<div class="adm-actions"><button type="button" class="adm-btn ghost" id="hhaReset">처음 설정(config)으로</button><span id="hhaMsg" class="adm-msg" role="status" aria-live="polite"></span></div>' +
    '<div class="hha-state" id="hhaState" role="status"></div>' +
    '</div>';

  function sw(el, on, dis) { el.setAttribute('aria-checked', on ? 'true' : 'false'); var t = el.querySelector('span'); if (t) t.textContent = on ? '켜짐' : '꺼짐'; el.disabled = !!dis; }
  function render() {
    var h = H(); if (!root) return;
    if (!h || !h.prefs) { $('#hhaState').textContent = '글자 짝꿍 연결(js/hangul-hooks.js)을 아직 못 불러왔어요.'; return; }
    var p = h.prefs();
    sw($('#hhaAll'), p.on);
    var list = $('#hhaList');
    if (!list.firstChild) {
      h.PLACES.forEach(function (pl) {
        var row = document.createElement('div'); row.className = 'hha-row';
        var tx = document.createElement('div'); tx.className = 'hha-tx';
        var b = document.createElement('b'); b.textContent = pl.name; var sm = document.createElement('small'); sm.textContent = pl.tip || '';
        tx.appendChild(b); tx.appendChild(sm);
        var s = document.createElement('button'); s.type = 'button'; s.className = 'hha-sw'; s.setAttribute('role', 'switch'); s.setAttribute('data-hh-key', pl.key); s.setAttribute('aria-label', pl.name + ' 글자 단추');
        s.appendChild(document.createElement('i')); s.appendChild(document.createElement('span'));
        var sel = document.createElement('select'); sel.className = 'hha-sc'; sel.setAttribute('data-hh-sc', pl.key); sel.setAttribute('aria-label', pl.name + ' 만들 범위');
        [{ id: '', name: '기본 따름' }].concat(scList()).forEach(function (o) { var op = document.createElement('option'); op.value = o.id; op.textContent = o.name; sel.appendChild(op); });
        tx.appendChild(sel); row.appendChild(tx); row.appendChild(s); list.appendChild(row);   // 범위 칸은 이름 아래(줄 폭이 좁아도 글이 세로로 눌리지 않게)
      });
    }
    [].forEach.call(list.querySelectorAll('[data-hh-key]'), function (s) { sw(s, p.off.indexOf(s.getAttribute('data-hh-key')) < 0, !p.on); });
    var defSc = (HL() && HL().clampScope ? HL().clampScope(readRec().scope) : readRec().scope) || 'level', psc = p.scope || {};
    [].forEach.call(list.querySelectorAll('select[data-hh-sc]'), function (sel) { var k = sel.getAttribute('data-hh-sc'), v = psc[k] || ''; sel.value = v; sel.classList.toggle('set', !!v); sel.disabled = !p.on; sel.options[0].textContent = '기본(' + scName(defSc) + ')'; });
    var scBox = $('#hhaSc');
    if (!scBox.firstChild) scList().forEach(function (o) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-hh-scd', o.id); b.textContent = o.name; scBox.appendChild(b); });
    [].forEach.call(scBox.querySelectorAll('[data-hh-scd]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-hh-scd') === defSc ? 'true' : 'false'); });
    var scI = scList().filter(function (o) { return o.id === defSc; })[0]; $('#hhaScNote').textContent = (scI && scI.desc ? scI.desc + '. ' : '') + '글자 짝꿍 안 톱니(꾹 누르기)의 「만들 범위」와 같은 값이에요.';
    list.classList.toggle('dim', !p.on);
    // 기본 수준
    var inBox = $('#hhaIn'), curIn = readRec().input === 'dial' ? 'dial' : 'tap';   // 기본 조작(jm.level.hangul.input)
    if (!inBox.firstChild) [['tap', '눌러서 붙이기'], ['dial', '다이얼 돌리기']].forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-hh-in', x[0]); b.textContent = x[1]; inBox.appendChild(b); });
    [].forEach.call(inBox.querySelectorAll('[data-hh-in]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-hh-in') === curIn ? 'true' : 'false'); });
    var rec = readRec(), lvBox = $('#hhaLv'), hl0 = HL(), cur = (hl0 && hl0.clampLevel ? hl0.clampLevel(rec.level) : +rec.level) || 1; // 정하지 않았으면 글자 짝꿍처럼 쉬움
    if (!lvBox.firstChild) lvList().forEach(function (l) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-hh-lv', l.no); b.textContent = l.name; lvBox.appendChild(b); });
    [].forEach.call(lvBox.querySelectorAll('[data-hh-lv]'), function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-hh-lv') === cur ? 'true' : 'false'); });
    // 힌트
    var r = hintRange(), hv = clampHint(rec.hintSec != null ? rec.hintSec : r.base), inp = $('#hhaHint');
    inp.min = r.min; inp.max = r.max; inp.value = hv; $('#hhaHintV').textContent = hv + '초';
    var hl = HL(), lad = hl && hl.hintDelays ? hl.hintDelays('normal', hv, false) : null;
    $('#hhaHintNote').textContent = (lad ? '보통 기준: ① ' + (lad[0] / 1000).toFixed(1) + '초 반짝 → ② ' + (lad[1] / 1000).toFixed(1) + '초 손가락 → ③ ' + (lad[2] / 1000).toFixed(1) + '초 틀린 보기 흐리게. ' : '') + '쉬움은 더 빨리(×0.6), 어려움은 천천히(×1.5). 글자 짝꿍 안 톱니(꾹 누르기)와 같은 값이에요.';
    // 글자 보기 힌트
    var po = peekOpts(), pkBox = $('#hhaPk');
    $('#hhaPkV').textContent = po.peekSec + '초';
    if (!pkBox.firstChild) PK_ROWS.forEach(function (x) {
      var row = document.createElement('div'); row.className = 'hha-row';
      var tx = document.createElement('div'); tx.className = 'hha-tx'; var b2 = document.createElement('b'); b2.textContent = x[1]; var sm2 = document.createElement('small'); sm2.textContent = x[2]; tx.appendChild(b2); tx.appendChild(sm2);
      var s2 = document.createElement('button'); s2.type = 'button'; s2.className = 'hha-sw'; s2.setAttribute('role', 'switch'); s2.setAttribute('data-hh-pkb', x[0]); s2.setAttribute('aria-label', x[1]);
      s2.appendChild(document.createElement('i')); s2.appendChild(document.createElement('span'));
      row.appendChild(tx); row.appendChild(s2); pkBox.appendChild(row);
    });
    [].forEach.call(pkBox.querySelectorAll('[data-hh-pkb]'), function (s2) { sw(s2, !!po[s2.getAttribute('data-hh-pkb')]); });
    // 상태
    var offN = p.off.length, n = h.PLACES.length;
    $('#hhaState').textContent = (p.on ? '켜짐 — ' + (n - offN) + '/' + n + '곳에 단추가 붙어요' : '전체 꺼짐 — 단추·위젯이 하나도 안 붙어요') +
      ' · 출처: ' + (p.from.on === 'teacher' || p.from.off === 'teacher' ? '이 기기 선생님 설정' : 'config.js 기본값') +
      (/[?&]hangulhooks=(off|0)(&|$)/.test(location.search) ? ' · 지금 주소에 ?hangulhooks=off 가 있어 이 창에서는 꺼져 있어요' : '');
  }

  function onClick(ev) {
    var h = H(); if (!h) return;
    var t = ev.target.closest('button'); if (!t || t.disabled || !root.contains(t)) return;
    if (t.id === 'hhaAll') { var on = t.getAttribute('aria-checked') !== 'true'; h.setPrefs({ on: on }); usage(on ? 'all_on' : 'all_off'); msg(on ? '글자 짝꿍 단추를 켰어요.' : '글자 짝꿍 단추를 모두 껐어요.', 'ok'); }
    else if (t.hasAttribute('data-hh-key')) {
      var k = t.getAttribute('data-hh-key'), off = h.prefs().off.slice(), was = off.indexOf(k) < 0, name = (h.PLACES.filter(function (p) { return p.key === k; })[0] || {}).name || k;
      if (was) off.push(k); else off = off.filter(function (x) { return x !== k; });
      h.setPrefs({ off: off }); usage(k + (was ? '_off' : '_on')); msg('「' + name + '」 ' + (was ? '껐어요.' : '켰어요.'), 'ok');
    }
    else if (t.hasAttribute('data-hh-scd')) { var sv = t.getAttribute('data-hh-scd'); writeRec({ scope: sv }); usage('scope_' + sv); msg('기본 만들 범위를 「' + t.textContent + '」(으)로 정했어요.', 'ok'); }
    else if (t.hasAttribute('data-hh-in')) { var iv = t.getAttribute('data-hh-in') === 'dial' ? 'dial' : 'tap'; writeRec({ input: iv }); usage('input_' + iv); msg('기본 조작을 「' + t.textContent + '」(으)로 정했어요.', 'ok'); }
    else if (t.hasAttribute('data-hh-lv')) { var lv = +t.getAttribute('data-hh-lv'); writeRec({ level: lv }); usage('level_' + lv); msg('기본 수준을 「' + t.textContent + '」(으)로 정했어요.', 'ok'); }
    else if (t.hasAttribute('data-hh-pkb')) { var pk = t.getAttribute('data-hh-pkb'), pv = t.getAttribute('aria-checked') !== 'true', pp = {}; pp[pk] = pv; writeRec(pp); usage('peek_' + pk + (pv ? '_on' : '_off')); msg('「' + t.getAttribute('aria-label') + '」 ' + (pv ? '켰어요.' : '껐어요.'), 'ok'); }
    else if (t.hasAttribute('data-hh-pk')) { var ps = clampPeek(peekOpts().peekSec + (+t.getAttribute('data-hh-pk'))); writeRec({ peekSec: ps }); usage('peek_sec'); msg('글자 보여 주는 시간 ' + ps + '초', 'ok'); }
    else if (t.hasAttribute('data-hh-step')) { var v = clampHint((+$('#hhaHint').value || hintRange().base) + (+t.getAttribute('data-hh-step'))); writeRec({ hintSec: v }); msg('힌트 대기 시간 ' + v + '초', 'ok'); }
    else if (t.id === 'hhaReset') { if (!confirm('이 기기의 글자 짝꿍 단추 설정을 지우고 config.js 기본값으로 돌릴까요? (수준·힌트 시간은 그대로)')) return; h.resetPrefs(); usage('reset'); msg('처음 설정으로 돌렸어요.', 'ok'); }
    else return;
    render();
  }
  function onChange(ev) {
    var t = ev.target, h = H(); if (!h || !t.hasAttribute || !t.hasAttribute('data-hh-sc')) return;
    var k = t.getAttribute('data-hh-sc'), o = {}, name = (h.PLACES.filter(function (p) { return p.key === k; })[0] || {}).name || k; o[k] = t.value;
    h.setPrefs({ scope: o }); usage('scope_' + k + '_' + (t.value || 'def')); msg('「' + name + '」 만들 범위: ' + (t.value ? scName(t.value) : '기본 따름'), 'ok'); render();
  }
  function onInput(ev) { if (ev.target.id !== 'hhaHint') return; var v = clampHint(ev.target.value); writeRec({ hintSec: v }); $('#hhaHintV').textContent = v + '초'; render(); }

  var ext = {
    id: 'hangulhooks', label: '글자 짝꿍', wide: true, html: HTML,
    init: function (a) {
      api = a; style(); root = a.el.querySelector('.adm-hha'); if (!root) return;
      root.addEventListener('click', onClick); root.addEventListener('input', onInput); root.addEventListener('change', onChange);
      global.addEventListener('jm-hangul-hooks', render);
      global.addEventListener('storage', function (e) { if (!e.key || e.key === LSK || (H() && e.key === H().PREF_KEY)) render(); });
      render();
    },
    show: function () { render(); }
  };
  (global.NoticeAdminExt = global.NoticeAdminExt || []).push(ext);
  global.JMHangulHooksAdmin = { render: render, readRec: readRec, writeRec: writeRec };
})(window);
