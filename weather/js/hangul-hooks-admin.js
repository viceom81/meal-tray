/*
 * hangul-hooks-admin.js — 관리 화면 「글자 짝꿍」 탭: 상황판 곳곳의 「가+」 단추를 위치별로 켜고 꺼요 · 서울정문학교 상황판
 * ------------------------------------------------------------
 * 관리 화면 비밀번호(또는 관리자 기기)로 들어온 뒤에만 보여요(admin.js 의 NoticeAdminExt 방식 — 교사 확인은 관리 화면이 해요).
 *   ① 전체 켜기·끄기  ② 위치별 스위치(날씨 자세히·달력·시간표·하루 일과·옷차림·미세먼지·반 명패·특별 안내판·급식판 앱(위 도구 줄·메뉴별·칭찬 화면) — js/hangul-hooks.js 의 PLACES 전부)
 *   ③ 기본 수준  ④ 힌트(도움) 대기 시간  ⑤ 처음 설정(config)으로
 * 저장: ①② 이 기기 localStorage 'jm.hangul.hooks' = { on, off:[위치 id] } — JMHangulHooks.setPrefs 가 저장하고 바로 단추를 붙이거나 떼요(새로고침 없음).
 *        config.js hangulHooks · hangulHooksOff 는 기본값(저장값이 없을 때). 급식판 앱(/tray/)도 같은 키를 읽어요.
 *        ③④ 글자 짝꿍이 읽는 칸 'jm.level.hangul' 의 level · hintSec 만 고쳐요(다른 칸은 그대로 — 읽고 합쳐 저장).
 * 2026-12-23: 글자 짝꿍 v2 가 읽지 않는 설정(만들 범위 기본·위치별, 기본 조작, 글자 보기 힌트)은 화면에서 뺐어요. 예전에 저장한 값(scope·input·peekSec 등)은 지우지 않고 그대로 둬요
 *        (학습지 weather/worksheet/hangul-sheets.html 은 scope 를 처음 값으로 읽어요).
 * 스위치는 56px 큰 토글(role="switch"). 모든 글자는 textContent/고정 문자열만 넣어요.
 */
(function (global) {
  'use strict';
  var api = null, root = null;
  var LSK = 'jm.level.hangul';
  var LV_FALLBACK = [{ no: 1, name: '쉬움' }, { no: 2, name: '보통' }, { no: 3, name: '어려움' }];
  function H() { return global.JMHangulHooks; }
  function HL() { return global.JMHangulLogic; }
  function $(s) { return root && root.querySelector(s); }
  function lvList() { var l = HL(); return l && l.LEVELS ? l.LEVELS : LV_FALLBACK; }
  function hintRange() { var l = HL(); return { min: Math.max(3, l ? l.HINT_MIN : 3), max: 20, base: 6 }; }   // 6 = 정하지 않았을 때 글자 짝꿍 v2 가 쓰는 시간
  function clampHint(v) { var r = hintRange(); v = Math.round(+v); return isFinite(v) ? Math.max(r.min, Math.min(r.max, v)) : r.base; }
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
    '<div class="hha-sec">힌트(도움) 대기 시간</div>' +
    '<div class="hha-hint"><button type="button" class="hha-step" data-hh-step="-1" aria-label="1초 줄이기">−</button>' +
    '<input type="range" id="hhaHint" step="1" aria-label="힌트 대기 시간(초)"><button type="button" class="hha-step" data-hh-step="1" aria-label="1초 늘리기">＋</button>' +
    '<output id="hhaHintV" for="hhaHint"></output></div>' +
    '<p class="adm-note small" id="hhaHintNote"></p>' +
    '<p class="adm-note">도움(촉구)의 종류와 정도는 글자 짝꿍 창 위쪽 <b>「도움」</b> 단추에서 골라요. 낱말과 그림이 맞는지는 <a href="../hangul/check/" target="_blank" rel="noopener">낱말·그림 점검</a>에서 봐요.</p>' +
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
        row.appendChild(tx); row.appendChild(s); list.appendChild(row);
      });
    }
    [].forEach.call(list.querySelectorAll('[data-hh-key]'), function (s) { sw(s, p.off.indexOf(s.getAttribute('data-hh-key')) < 0, !p.on); });
    list.classList.toggle('dim', !p.on);
    // 기본 수준
    var rec = readRec(), lvBox = $('#hhaLv'), hl0 = HL(), cur = (hl0 && hl0.clampLevel ? hl0.clampLevel(rec.level) : +rec.level) || 1; // 정하지 않았으면 글자 짝꿍처럼 쉬움
    if (!lvBox.firstChild) lvList().forEach(function (l) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-hh-lv', l.no); b.textContent = l.name; lvBox.appendChild(b); });
    [].forEach.call(lvBox.querySelectorAll('[data-hh-lv]'), function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-hh-lv') === cur ? 'true' : 'false'); });
    // 힌트
    var r = hintRange(), hv = clampHint(rec.hintSec != null ? rec.hintSec : r.base), inp = $('#hhaHint');
    inp.min = r.min; inp.max = r.max; inp.value = hv; $('#hhaHintV').textContent = hv + '초';
    $('#hhaHintNote').textContent = hv + '초 동안 맞는 조각을 고르지 않으면 그 조각이 반짝이고, 3.5초 더 지나면 다른 조각이 흐려져요.';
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
    else if (t.hasAttribute('data-hh-lv')) { var lv = +t.getAttribute('data-hh-lv'); writeRec({ level: lv }); usage('level_' + lv); msg('기본 수준을 「' + t.textContent + '」(으)로 정했어요.', 'ok'); }
    else if (t.hasAttribute('data-hh-step')) { var v = clampHint((+$('#hhaHint').value || hintRange().base) + (+t.getAttribute('data-hh-step'))); writeRec({ hintSec: v }); msg('힌트 대기 시간 ' + v + '초', 'ok'); }
    else if (t.id === 'hhaReset') { if (!confirm('이 기기의 글자 짝꿍 단추 설정을 지우고 config.js 기본값으로 돌릴까요? (수준·힌트 시간은 그대로)')) return; var keep = h.prefs().scope; h.resetPrefs(); if (keep && Object.keys(keep).length) h.setPrefs({ scope: keep }); usage('reset'); msg('처음 설정으로 돌렸어요.', 'ok'); }
    else return;
    render();
  }
  function onInput(ev) { if (ev.target.id !== 'hhaHint') return; var v = clampHint(ev.target.value); writeRec({ hintSec: v }); $('#hhaHintV').textContent = v + '초'; render(); }

  var ext = {
    id: 'hangulhooks', label: '글자 짝꿍', wide: true, html: HTML,
    init: function (a) {
      api = a; style(); root = a.el.querySelector('.adm-hha'); if (!root) return;
      root.addEventListener('click', onClick); root.addEventListener('input', onInput);
      global.addEventListener('jm-hangul-hooks', render);
      global.addEventListener('storage', function (e) { if (!e.key || e.key === LSK || (H() && e.key === H().PREF_KEY)) render(); });
      render();
    },
    show: function () { render(); }
  };
  (global.NoticeAdminExt = global.NoticeAdminExt || []).push(ext);
  global.JMHangulHooksAdmin = { render: render, readRec: readRec, writeRec: writeRec };
})(window);
