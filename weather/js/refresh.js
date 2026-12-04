/*
 * refresh.js — 키보드 없이도(F5 가 없는 앱 창·터치 칠판) 최신 판으로 새로 고치기 · 서울정문학교
 * ------------------------------------------------------------------------------------------
 * 1) 설정 메뉴 맨 위에 「지금 새로 고침 (최신 버전으로)」 큰 버튼 + 지금 판 번호(작은 글씨).
 *    메뉴를 열 때 서버의 index.html 을 캐시 없이 받아 보고, 더 새 판이 있으면 「새 버전이 있어요」 표시.
 *    누르면 열려 있던 창은 새로 고침과 함께 모두 닫히고, 주소에 임시 표(_r)를 붙여 옛 캐시를 건너뛰어 받아요(받은 뒤 주소에서 지워요).
 * 2) 왼쪽 위 모서리를 2.5초 꾹 누르면 「새로 고칠까요?」 확인 줄이 떠요(실수로 눌러도 '네'를 눌러야 새로 고쳐요, 8초 뒤 저절로 사라져요).
 * 사용 기록: btn:refresh_now · btn:refresh_hold · btn:refresh_yes
 */
(function (global) {
  'use strict';
  var NV_KEY = 'jm_board_reload_to'; // app.js 의 자동 새 판 받기와 같은 열쇠(되풀이 막기 기록을 비워 줘요)
  var HOLD_MS = 2500, CORNER = 64, MOVE_MAX = 14;
  var box, ver, btn, ask, askTimer = 0, holdTimer = 0, holdAt = null, checking = false;

  function log(d) { try { global.UsageLog && UsageLog.log('btn', d); } catch (e) {} }
  function cur() { return global.APP_V || ''; }
  function num(v) { var m = /^(\d{8})-(\d+)$/.exec(v || ''); return m ? +m[1] * 1000 + +m[2] : 0; }
  function shortV(v) { var m = /-(\d+)$/.exec(v || ''); return m ? m[1] : (v || '?'); }
  // 따옴표가 작은따옴표든 큰따옴표든 읽어요
  function parseV(t) { var m = /window\.APP_V\s*=\s*(['"])([^'"]+)\1/.exec(t || ''); return m ? m[2] : ''; }

  function fetchLatest() {
    var ctl = global.AbortController ? new AbortController() : null, to = ctl ? setTimeout(function () { ctl.abort(); }, 5000) : 0;
    return fetch(location.pathname + '?rf=' + Date.now(), { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (t) { clearTimeout(to); return parseV(t); }, function (e) { clearTimeout(to); throw e; });
  }

  function hardReload() {
    try { sessionStorage.removeItem(NV_KEY); } catch (e) {}
    var q = new URLSearchParams(location.search); q.set('_r', String(Date.now())); // 새 주소 → 옛 index.html 캐시를 건너뜀
    var url = location.pathname + '?' + q.toString() + location.hash;
    if (global.JMSmooth) global.JMSmooth.go(url); else location.replace(url); // 부드러운 전환(js/smooth.js)
  }

  function setVerText(latest) {
    if (!ver) return;
    var newer = latest && num(latest) > num(cur());
    ver.textContent = newer ? '지금 ' + shortV(cur()) + ' → 새 버전 ' + shortV(latest) + '이 있어요' : '버전 ' + shortV(cur()) + (latest ? ' · 최신이에요' : '');
    if (box) box.classList.toggle('new', !!newer);
  }

  function checkLatest() {
    if (checking) return; checking = true;
    fetchLatest().then(function (v) { checking = false; setVerText(v); }, function () { checking = false; setVerText(''); });
  }

  function doRefresh(src) {
    log(src || 'refresh_now');
    if (document.body.classList.contains('adm-open')) { flash('관리 화면을 먼저 닫아 주세요'); return; } // 쓰던 글 보호
    if (btn) { btn.disabled = true; btn.firstChild.textContent = '새로 고치는 중… '; }
    // 최신 번호를 한 번 더 확인한 뒤(실패해도) 캐시를 건너뛰고 새로 고침
    fetchLatest().then(hardReload, hardReload);
  }

  function flash(t) {
    if (!ver) return; ver.textContent = t;
    setTimeout(function () { setVerText(''); }, 3000);
  }

  // ---- 설정 메뉴 안의 버튼 ----
  function mount() {
    var menu = document.getElementById('sndMenu'); if (!menu || document.getElementById('rfBox')) return;
    box = document.createElement('div'); box.id = 'rfBox'; box.className = 'rf-box';
    box.innerHTML = '<button type="button" id="rfBtn" class="rf-btn"><span>지금 새로 고침 </span><small>(최신 버전으로)</small></button><div id="rfVer" class="rf-ver" role="status"></div>';
    var head = menu.querySelector('.snd-head');
    if (head && head.nextSibling) menu.insertBefore(box, head.nextSibling); else menu.appendChild(box);
    btn = box.querySelector('#rfBtn'); ver = box.querySelector('#rfVer');
    btn.addEventListener('click', function () { doRefresh('refresh_now'); });
    setVerText('');
    try { new MutationObserver(function () { if (!menu.hidden) checkLatest(); }).observe(menu, { attributes: true, attributeFilter: ['hidden'] }); } catch (e) {}
  }

  // ---- 왼쪽 위 모서리 꾹 누르기 → 확인 줄 ----
  function hideAsk() { clearTimeout(askTimer); if (ask) ask.hidden = true; }
  function showAsk() {
    log('refresh_hold');
    if (!ask) {
      ask = document.createElement('div'); ask.id = 'rfAsk'; ask.className = 'rf-ask'; ask.setAttribute('role', 'alertdialog'); ask.setAttribute('aria-label', '새로 고침 확인');
      ask.innerHTML = '<span class="rf-q">새로 고칠까요?</span><button type="button" class="rf-y">네, 새로 고침</button><button type="button" class="rf-n">아니요</button>';
      ask.querySelector('.rf-y').addEventListener('click', function () { hideAsk(); doRefresh('refresh_yes'); });
      ask.querySelector('.rf-n').addEventListener('click', hideAsk);
      document.body.appendChild(ask);
    }
    ask.hidden = false; clearTimeout(askTimer); askTimer = setTimeout(hideAsk, 8000);
  }
  function cancelHold() { clearTimeout(holdTimer); holdTimer = 0; holdAt = null; }
  function bindHold() {
    document.addEventListener('pointerdown', function (e) {
      if (e.isPrimary === false || e.clientX > CORNER || e.clientY > CORNER) return;
      if (e.target && e.target.closest && e.target.closest('button, a, input, select, textarea, [role="button"], #rfAsk')) return;
      cancelHold(); holdAt = { x: e.clientX, y: e.clientY };
      holdTimer = setTimeout(function () { holdTimer = 0; showAsk(); }, HOLD_MS);
    }, true);
    document.addEventListener('pointermove', function (e) {
      if (holdAt && (Math.abs(e.clientX - holdAt.x) > MOVE_MAX || Math.abs(e.clientY - holdAt.y) > MOVE_MAX)) cancelHold();
    }, true);
    ['pointerup', 'pointercancel'].forEach(function (k) { document.addEventListener(k, cancelHold, true); });
  }

  // 새로 고침으로 붙인 임시 표(_r·_v·_h — _h 는 폰 관리자 앱 강제 재시작)는 주소에서 지워요(주소를 복사해 쓰거나 다시 열 때 깨끗하게)
  function cleanUrl() {
    try {
      var q = new URLSearchParams(location.search), had = q.has('_r') || q.has('_v') || q.has('_h');
      if (!had) return; q.delete('_r'); q.delete('_v'); q.delete('_h');
      var s = q.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash);
    } catch (e) {}
  }

  function start() { mount(); bindHold(); cleanUrl(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  global.JMRefresh = { now: doRefresh, latest: fetchLatest, parse: parseV };
})(window);
