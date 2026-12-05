/*
 * sw-register.js — 상황판 서비스 워커(sw.js) 등록·끄기
 *   켜짐(기본): 화면이 다 뜬 뒤 「sw.js?v=APP_V」를 등록하고, 이미 받은 파일 목록을 워커에 알려 보관함을 채워요.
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
    navigator.serviceWorker.getRegistrations().then(function (rs) {
      return Promise.all(rs.filter(function (r) { return r.scope === scope; }).map(function (r) { return r.unregister(); }));
    }).catch(function () {}).then(function () { wipe(); setTimeout(wipe, 5000); }); // 풀리는 사이 담긴 것까지 한 번 더 지워요
  }
  function warm() {
    var urls = [location.origin + location.pathname];
    try { performance.getEntriesByType('resource').forEach(function (r) { if (r.name && r.name.indexOf(scope) === 0) urls.push(r.name); }); } catch (e) {}
    navigator.serviceWorker.ready.then(function (reg) { if (reg.active) reg.active.postMessage({ type: 'jm-warm', urls: urls }); }).catch(function () {});
  }
  function turnOn() {
    var v = global.APP_V || '0';
    navigator.serviceWorker.register('sw.js?v=' + encodeURIComponent(v), { scope: './', updateViaCache: 'none' }).then(function () {
      setTimeout(warm, 4000);   // 첫 화면 그림까지 받은 뒤에
      setTimeout(warm, 60000);  // 조금 뒤 한 번 더(늦게 받은 그림)
    }).catch(function () {});
  }
  global.JMOffline = { on: !off, off: function () { try { localStorage.setItem(KEY, '1'); } catch (e) {} turnOff(); }, warm: warm };
  function go() { if (off) turnOff(); else turnOn(); }
  if (document.readyState === 'complete') go(); else global.addEventListener('load', go);
})(window);
