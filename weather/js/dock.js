/* dock.js — 화면 맨 아래 「아래 메뉴」(늘 보이는 작은 줄) · 정문학교 상황판
 *
 * 왜: 기능 13개의 입구가 정이·무니 하나뿐이라 처음 쓰는 선생님이 메뉴를 못 찾았어요.
 *     그림 같은 화면은 그대로 두고, 맨 아래에 얇은 반투명 줄 하나만 늘 보여 줘요.
 * 무엇: 자주 쓰는 것 4개(날씨·급식·시간표·달력) + 「더보기」(= 정이·무니를 누른 것과 같아요: 전체 메뉴 바) + 「소리 끄기/켜기」.
 *   · 단추는 새로 만들지 않고 전체 메뉴 바(#barBtns)의 같은 단추를 대신 눌러요 → 동작·학교별 켜고 끄기(JMSchool.has)가 늘 같아요.
 *     학교 프로필에서 꺼진 기능은 바에 없으니 아래 메뉴에서도 빠지고, 다음 차례 기능(하루 일과·미세먼지·옷차림·학습지)이 그 자리를 채워요.
 *   · 소리 단추는 설정 창의 「소리 모두 끄기 / 다시 켜기」와 같은 함수(JMBoard.soundAll)를 써요. 모양은 오른쪽 위 설정 단추(#spk)와 같이 바뀌어요.
 *   · 전체 메뉴 바가 올라와 있는 동안, 창(팝업)이 열려 있는 동안에는 숨어요(창 뒤로 가요).
 * 끄기: 설정 「화면」 → 「아래 메뉴 항상 보이기」(기본 켜짐, 이 기기에 저장 jm-weather.dock = '0'). 끄면 예전과 똑같은 화면이에요.
 * 점검: 주소 뒤 ?dock=off (그 화면에서만 숨김, 저장하지 않아요)
 */
(function (global) {
  'use strict';
  var doc = global.document; if (!doc) return;
  var KEY = 'jm-weather.dock';
  var WANT = ['btn_weather', 'btn_meal', 'btn_timetable', 'btn_calendar'];        // 먼저 보여 줄 4개
  var SPARE = ['btn_daily', 'btn_dust', 'btn_outfit', 'btn_worksheet'];           // 꺼진 기능 자리를 채울 차례
  var MAX = 4;
  var IC_MORE = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/></g></svg>';
  var IC_ON = '<svg class="dk-son" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  var IC_OFF = '<svg class="dk-soff" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
  var el = null, row = null, sig = '';

  function $(id) { return doc.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function wantOn() {
    try { if (/[?&]dock=off(&|$)/.test(global.location.search)) return false; } catch (e) {}
    try { return global.localStorage.getItem(KEY) !== '0'; } catch (e) { return true; }
  }
  function barBtn(id) { var b = $('barBtns'); return b ? b.querySelector('.bar-btn[data-id="' + id + '"]') : null; }
  function picks() {            // 바에 실제로 있는 단추 가운데 4개
    var out = [];
    WANT.concat(SPARE).forEach(function (id) { if (out.length < MAX && barBtn(id)) out.push(id); });
    // 원래 차례(날씨·급식·시간표·달력 … )를 지켜요: WANT 에 있던 것은 앞, 채운 것은 뒤
    return out;
  }
  function press(b) { b.classList.add('press'); global.setTimeout(function () { b.classList.remove('press'); }, 140); }

  function build() {
    if (!el) return;
    var ids = picks(), s = ids.join(',');
    if (s === sig && el.firstChild) { paintSound(); return; }
    sig = s;
    var h = '';
    ids.forEach(function (id) {
      var src = barBtn(id), img = src.querySelector('img'), sp = src.querySelector('span');
      h += '<button type="button" class="dk-btn" data-dk="' + esc(id) + '"><img src="' + esc(img ? img.getAttribute('src') : '') + '" alt=""><span>' + esc(sp ? sp.textContent : '') + '</span></button>';
    });
    h += '<button type="button" class="dk-btn dk-more" data-dk="more" aria-haspopup="true" aria-controls="bar">' + IC_MORE + '<span>더보기</span></button>';
    h += '<i class="dk-gap" aria-hidden="true"></i>';
    h += '<button type="button" class="dk-btn dk-snd" data-dk="sound" aria-pressed="false">' + IC_ON + IC_OFF + '<span>소리 끄기</span></button>';
    el.innerHTML = h;
    paintSound();
  }
  function soundOff() {
    try { if (global.JMBoard && JMBoard.soundState) return JMBoard.soundState().level === 'off'; } catch (e) {}
    var spk = $('spk'); return !!(spk && spk.classList.contains('off'));
  }
  function paintSound() {        // 오른쪽 위 설정 단추(#spk)·설정 창의 「소리 모두 끄기」와 같은 상태
    var b = el && el.querySelector('.dk-snd'); if (!b) return;
    var off = soundOff(), t = off ? '소리 켜기' : '소리 끄기';
    b.classList.toggle('off', off); b.setAttribute('aria-pressed', off ? 'true' : 'false');
    b.setAttribute('aria-label', off ? '소리가 꺼져 있어요 — 누르면 다시 켜요' : '소리가 켜져 있어요 — 누르면 모두 꺼요');
    var sp = b.querySelector('span'); if (sp.textContent !== t) sp.textContent = t;
  }
  function onClick(e) {
    var b = e.target.closest ? e.target.closest('.dk-btn') : null; if (!b || !el.contains(b)) return;
    var id = b.getAttribute('data-dk'); press(b);
    if (id === 'sound') { try { if (global.JMBoard && JMBoard.soundAll) JMBoard.soundAll(); } catch (x) {} paintSound(); return; }
    if (id === 'more') { var m = $('mascot'); if (m) m.click(); return; }            // 정이·무니를 누른 것과 같아요(폴짝 + 전체 메뉴)
    var src = barBtn(id); if (src) src.click();
  }
  function renderRow() { if (!row) return; var on = wantOn(); row.classList.toggle('on', on); row.setAttribute('aria-checked', on ? 'true' : 'false'); }
  function apply() { if (el) el.hidden = !wantOn(); doc.documentElement.classList.toggle('jm-dock', wantOn()); renderRow(); }
  function setShow(on) { try { global.localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {} apply(); }

  function init() {
    var bar = $('bar'), ui = $('ui'); if (!bar || !ui) return;
    el = doc.createElement('nav');
    el.id = 'dock'; el.className = 'dock'; el.setAttribute('aria-label', '아래 메뉴 — 자주 쓰는 기능'); el.setAttribute('data-no-shot', '');
    el.addEventListener('click', onClick);
    if (bar.nextSibling) ui.insertBefore(el, bar.nextSibling); else ui.appendChild(el);   // #bar 바로 뒤: CSS 가 「바가 열리면 숨김」을 맡아요
    row = $('dkRow');
    if (row) row.addEventListener('click', function () { setShow(!wantOn()); });
    apply(); build();
    try {
      var bb = $('barBtns'); if (bb) new MutationObserver(build).observe(bb, { childList: true });           // 바가 그려지면(학교별 기능 반영) 따라 그려요
      var spk = $('spk'); if (spk) new MutationObserver(paintSound).observe(spk, { attributes: true, attributeFilter: ['class'] });
    } catch (e) {}
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();

  global.JMDock = { setShow: setShow, on: wantOn, rebuild: function () { sig = ''; build(); } };
})(window);
