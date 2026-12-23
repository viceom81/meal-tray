/*
 * sw-register.js — 상황판 서비스 워커(sw.js) 등록·끄기
 *   켜짐(기본): 화면이 다 뜬 뒤 「sw.js?v=APP_V」를 등록하고, 이미 받은 파일 목록을 워커에 알려 보관함을 채워요.
 *              1분 뒤 한 번 더 알리면서, 지금 판이 더는 쓰지 않는 보관본을 지우게 해요(보관함은 판이 바뀌어도 한 칸 jm-board-shell-k1).
 *   끄기: js/config.js 의 offlineShell: false, 또는 주소 뒤 ?sw=off (이 기기에 기억 · ?sw=on 으로 되돌리기)
 *         → 등록을 풀고 보관함(jm-board-shell-*)을 지워요. 폰 관리자 앱(admin/)의 워커·보관함은 건드리지 않아요.
 *   둘러보기 모드(?tour)·파일로 연 화면(file:)·http(로컬 제외)에서는 아무것도 하지 않아요.
 */
(function (global) {
  'use strict';
  if (!('serviceWorker' in navigator)) return;
  var CFG = global.WEATHER_CONFIG || {}, KEY = 'jm.sw.off', PREFIX = 'jm-board-shell-';
  var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if (location.protocol !== 'https:' && !local) return;
  var q = '';
  try { q = new URLSearchParams(location.search).get('sw') || ''; if (q === 'off') localStorage.setItem(KEY, '1'); else if (q === 'on') localStorage.removeItem(KEY); } catch (e) {}
  var off = CFG.offlineShell === false;
  try { off = off || localStorage.getItem(KEY) === '1'; } catch (e) {}
  if (global.JMTour && global.JMTour.on !== false) off = true; // 둘러보기 중: 보관하지 않아요
  var scope = new URL('./', location.href).href;

  function wipe() { if (global.caches && caches.keys) caches.keys().then(function (ks) { ks.forEach(function (k) { if (k.indexOf(PREFIX) === 0) caches.delete(k); }); }).catch(function () {}); }
  function turnOff() {
    try { if (navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage({ type: 'jm-off' }); } catch (e) {}
    navigator.serviceWorker.getRegistrations().then(function (rs) {
      return Promise.all(rs.filter(function (r) { return r.scope === scope; }).map(function (r) { return r.unregister(); }));
    }).catch(function () {}).then(function () { wipe(); setTimeout(wipe, 5000); }); // 풀리는 사이 담긴 것까지 한 번 더 지워요
  }
  function warm(prune) { // prune: 지금 판이 더는 쓰지 않는 보관본 지우기(sw.js ⑤) — 화면이 켜진 지 1분 뒤에만
    var urls = [location.origin + location.pathname];
    try { performance.getEntriesByType('resource').forEach(function (r) { if (r.name && r.name.indexOf(scope) === 0) urls.push(r.name); }); } catch (e) {}
    navigator.serviceWorker.ready.then(function (reg) { if (reg.active) reg.active.postMessage({ type: 'jm-warm', urls: urls, v: global.APP_V || '0', prune: prune === true }); }).catch(function () {});
  }
  function turnOn() {
    var v = global.APP_V || '0';
    navigator.serviceWorker.register('sw.js?v=' + encodeURIComponent(v), { scope: './', updateViaCache: 'none' }).then(function (reg) {
      if (!reg) return;   // 등록이 막힌 브라우저
      // 새 워커가 가끔 「기다림」에 멈춰 있어요(크롬: skipWaiting 을 한 번에 못 받는 때가 있음) → 몇 초 뒤 다시 말해 줘요
      [3000, 12000, 30000, 50000].forEach(function (ms) { setTimeout(function () { if (reg.waiting) reg.waiting.postMessage({ type: 'jm-skip' }); }, ms); });
      setTimeout(function () {
        if (global.requestIdleCallback) global.requestIdleCallback(function () { warm(); }, { timeout: 3000 });
        else warm();
      }, 12000);   // 첫 화면·초기 로딩이 끝난 뒤 한가할 때 보관함 채우기
      setTimeout(function () { warm(true); }, 60000);  // 조금 뒤 한 번 더(늦게 받은 그림·「나중」 코드) + 옛 판 보관본 정리
    }).catch(function () {});
  }
  global.JMOffline = { on: !off, mixedWait: 11 * 60000, off: function () { try { localStorage.setItem(KEY, '1'); } catch (e) {} turnOff(); }, warm: function (prune) { warm(prune === true); } };
  // 새 판이 따로 없는데도 옛 내용이 섞였으면(배포가 퍼지는 몇 분 사이에 연 화면): 중간 캐시 10분이 지난 뒤, 아무도 안 쓰는 순간에 한 번만 다시 열어요(판마다 한 번 — 되풀이 막기)
  var healT = 0, mixed = {};
  function heal() {
    var K = 'jm_sw_mixed', v = String(global.APP_V || '0');
    try { if (healT || sessionStorage.getItem(K) === v) return; } catch (e) { return; }
    healT = setTimeout(function again() {
      var B = global.JMBoard;
      if (document.hidden || navigator.onLine === false || !B || !B.busy || B.busy() || B.idle() < 20000) { healT = setTimeout(again, 5000); return; }
      try { sessionStorage.setItem(K, v); } catch (e) { return; }
      // 그냥 다시 열면 브라우저가 기억해 둔 옛 내용을 또 써요 → 섞였던 파일을 먼저 새로 받아 두고 열어요
      Promise.all(Object.keys(mixed).map(function (u) { return fetch(u, { cache: 'reload' }).then(function (x) { return x.arrayBuffer(); }).catch(function () {}); })).then(function () { location.reload(); });
    }, global.JMOffline.mixedWait);
  }
  // 워커가 「이 판의 것이 아닌 파일이 왔어요」(jm-mixed: 켜져 있는 사이 새 판이 올라옴) 하면 새 판을 바로 확인해요 → js/app.js 가 조용한 순간에 새 판으로
  navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.type === 'jm-mixed') { if (e.data.url) mixed[e.data.url] = 1; try { if (global.JMBoard && JMBoard.checkVersion) JMBoard.checkVersion(); } catch (x) {} heal(); } });
  function go() { if (off) turnOff(); else turnOn(); }
  if (document.readyState === 'complete') go(); else global.addEventListener('load', go);
})(window);
