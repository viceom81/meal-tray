/*
 * tray-link.js — 「급식판 차리기」 상황판 진입점 + 앱 안 창 · 서울정문학교 상황판
 * ------------------------------------------------------------------
 * 학생용 웹앱 「오늘의 급식판 차리기」(../tray/, 같은 오리진)를 상황판 안의 창(iframe)으로 열어 줘요. 상황판을 떠나지 않고 하고, 닫으면 바로 상황판이에요.
 * 열리는 곳(학습 모음 창의 급식 카드 옆): 날짜 간판 「오늘 하루」 · 시간 간판 · 「학습지 총모음」 급식 줄 (js/bundle.js 가 JMTray.open 을 불러요).
 *   · 하단 바의 「급식」 단추는 그대로 급식판 학습지 앱(루트)으로 가요. 그 앱 위쪽에 「학생이 직접 해 보기: 급식판 차리기」 단추가 있어요.
 * 창 규칙(기존 .sg-ov 방식): 열려 있는 동안 점심시간 영상 창·쉬는 시간 동요 창·쉬는 시간 안내창은 알아서 비켜요(blocked() 가 .sg-ov 를 봐요) → 닫으면 남은 시간 안에서 다시 떠요.
 *   점심시간의 위쪽 남은 시간 칩은 그대로예요(칩 옆에 단추를 더하지 않았어요). 전체 화면 영상·동요 재생 중에는 열지 않아요.
 *   소리: 열면 상황판 배경음·음성 안내를 잠시 끄고(JMBoard.duck) 닫으면 되돌려요. 급식판 차리기 안의 소리는 그 앱이 알아서 해요.
 *   전자칠판 터치: 닫기 단추는 크게(높이 84px), 바깥 어두운 곳을 눌러도 닫히지 않아요(학생이 놓다가 실수로 닫히지 않게). Esc 로도 닫혀요.
 * 켜기/끄기: 관리 화면 「급식판 차리기」 탭(기본 켬, 이 기기에만 저장 localStorage 'jm-weather.tray'). 끄면 학습 모음의 카드가 사라져요. ?tray=off 로 이번에만 끄기, ?tray=on 으로 켜기.
 * 사용 기록: jm-usage { type:'popup', detail:'tray' } (열 때마다 1번) — 반별 통계에서는 「급식」으로 합쳐 세요.
 */
(function (global) {
  'use strict';
  var C = (global.WEATHER_CONFIG && WEATHER_CONFIG.tray) || {};
  var LS = 'jm-weather.tray';
  var SRC = '../tray/?from=board';
  var Q = new URLSearchParams(global.location ? global.location.search : '');
  var ov = null, opener = null;

  function lsOn() { try { var j = JSON.parse(localStorage.getItem(LS) || 'null'); if (j && typeof j.on === 'boolean') return j.on; } catch (e) {} return C.enabled !== false; }
  function enabled() { var q = Q.get('tray'); return q === 'off' ? false : q === 'on' ? true : lsOn(); }
  function setOn(on) { try { localStorage.setItem(LS, JSON.stringify({ v: 1, on: !!on })); } catch (e) {} }
  function log(type, detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }
  function B() { return global.JMBoard || {}; }
  function mascot() { return B().bubbleImg ? B().bubbleImg() : 'img/mascot/mascot_idle.png'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function isOpen() { return !!(ov && !ov.hidden); }

  var CLOSE = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  var ICON = 'bar/icons/btn_tray.svg'; // 카드 그림: 다섯 칸 식판

  function other() { // 전체 화면 재생(점심 영상·동요)이 떠 있으면 열지 않아요
    return !!document.querySelector('#lunchFs, #songFs, .vid-ov');
  }
  function build() {
    ov = document.createElement('div'); ov.id = 'trayOv'; ov.className = 'sg-ov tl-ov'; ov.hidden = true;
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '오늘의 급식판 차리기');
    ov.innerHTML = '<div class="tl-back"></div><div class="tl-box">' +
      '<div class="tl-head"><img class="tl-mas" alt="" src="' + esc(mascot()) + '"><b class="tl-title">급식판 차리기</b>' +
      '<button type="button" class="tl-x" aria-label="급식판 차리기 닫기">' + CLOSE + '<span>닫기</span></button></div>' +
      '<div class="tl-body"><p class="tl-wait">급식판을 펴는 중이에요…</p></div></div>';
    ov.querySelector('.tl-x').addEventListener('click', close);
    (document.getElementById('ui') || document.body).appendChild(ov);
  }
  function open() {
    if (!enabled() || isOpen() || other()) return false;
    try { if (B().modalName && B().modalName() && B().closeModal) B().closeModal(); } catch (e) {} // 학습 모음 창은 닫고 열어요
    opener = document.activeElement;
    if (!ov) build();
    var body = ov.querySelector('.tl-body');
    var im = ov.querySelector('.tl-mas'), s = mascot(); if (im && im.getAttribute('src') !== s) im.setAttribute('src', s);
    var f = document.createElement('iframe'); f.className = 'tl-frame'; f.title = '오늘의 급식판 차리기'; f.setAttribute('allow', 'autoplay; fullscreen'); f.src = SRC;
    body.appendChild(f);
    ov.hidden = false;
    log('popup', 'tray');
    try { if (B().duck) B().duck(true); } catch (e) {}
    document.addEventListener('keydown', onKey, true);
    var x = ov.querySelector('.tl-x'); if (x) x.focus({ preventScroll: true });
    return true;
  }
  function close() {
    if (!isOpen()) return;
    var body = ov.querySelector('.tl-body'), f = body.querySelector('iframe');
    if (f) { f.src = 'about:blank'; f.remove(); } // 안에서 나던 소리·읽기도 같이 멈춰요
    try { if (global.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    ov.hidden = true;
    document.removeEventListener('keydown', onKey, true);
    try { if (B().duck) B().duck(false); } catch (e) {}
    try { if (opener && opener.focus && document.contains(opener)) opener.focus({ preventScroll: true }); } catch (e) {}
    opener = null;
  }
  function onKey(e) { if (e.key === 'Escape' && isOpen()) { e.stopPropagation(); close(); } }

  // ───────── 관리 화면 「급식판 차리기」 탭 ─────────
  var api = null;
  function $(s) { return api.el.querySelector('.adm-tl ' + s); }
  var HTML = '<div class="adm-sg adm-tl">' +
    '<p class="adm-note">학습 모음 창(날짜 간판 · 시간 간판 · 학습지 총모음)의 <b>「급식판 차리기」</b> 카드를 이 기기에서 보일지 정해요. 누르면 상황판 안에 <b>오늘의 급식판 차리기</b>가 창으로 열려요(학생이 급식 사진을 식판 칸에 놓는 활동). 기본은 켬이에요.</p>' +
    '<div class="sg-row"><b>급식판 차리기 카드</b><label class="sg-sw"><input type="checkbox" id="tlOn"> <span id="tlOnT"></span></label></div>' +
    '<div class="adm-actions"><button type="button" class="adm-btn main" id="tlSave">저장</button><button type="button" class="adm-btn soft" id="tlTest">지금 열어 보기</button><span id="tlMsg" class="adm-msg" role="status"></span></div>' +
    '</div>';
  function msg(t, k) { var m = $('#tlMsg'); if (m) { m.textContent = t || ''; m.className = 'adm-msg' + (k ? ' ' + k : ''); } }
  function paint() { $('#tlOn').checked = lsOn(); $('#tlOnT').textContent = $('#tlOn').checked ? '켜짐' : '꺼짐'; }
  var ext = {
    id: 'tray', label: '급식판 차리기', html: HTML,
    init: function (a) {
      api = a;
      $('#tlOn').addEventListener('change', function () { $('#tlOnT').textContent = this.checked ? '켜짐' : '꺼짐'; });
      $('#tlSave').addEventListener('click', function () { setOn($('#tlOn').checked); paint(); msg('저장했어요.', 'ok'); });
      $('#tlTest').addEventListener('click', function () { if (!enabled()) { msg('꺼져 있어요. 켜고 저장한 뒤 열어 보세요.', 'bad'); return; } if (api.close) api.close(); setTimeout(open, 80); });
    },
    show: function () { msg(''); paint(); },
    sync: function () {}
  };
  (global.NoticeAdminExt = global.NoticeAdminExt || []).push(ext);

  global.JMTray = { open: open, close: close, isOpen: isOpen, enabled: enabled, setOn: setOn, icon: ICON, src: SRC };
})(window);
