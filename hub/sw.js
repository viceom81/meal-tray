/*
 * sw.js — 「지구별 LAB 통합 관리」 서비스 워커(범위: hub/ 폴더)
 * ① 화면 틀(HTML·CSS·JS·글꼴·아이콘)만 보관 → 인터넷이 없어도 앱이 열려요(잠금 화면 + 「연결 필요」)
 * ② 서버(script.google.com)·나이스·JSON(학교 프로필)은 가로채지 않아요 → 관리 자료·열쇠는 절대 보관하지 않아요
 * ③ 인터넷이 되면 최신 먼저, 안 되면 보관본. VER 을 올리면 옛 보관함은 지워요(index.html ?v= · js/ver.js 와 같은 값)
 */
'use strict';
var VER = '20261230-1';
var CACHE = 'jm-hub-shell-' + VER;
var SHELL = ['./', 'index.html', 'offline.html', 'manifest.webmanifest', 'css/hub.css?v=' + VER, 'js/place.js?v=' + VER, 'js/ver.js?v=' + VER, 'js/core.js?v=' + VER, '../tools/store/setup-core.js?v=' + VER, 'js/install.js?v=' + VER, 'js/fix.js?v=' + VER, 'js/health.js?v=' + VER, 'js/health-view.js?v=' + VER, 'js/structure.js?v=' + VER, 'js/structure-view.js?v=' + VER, 'js/datacheck.js?v=' + VER, 'js/datacheck-view.js?v=' + VER, 'js/visits.js?v=' + VER, 'js/alab.js?v=' + VER, 'js/api.js?v=' + VER, 'js/app.js?v=' + VER,
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon-32.png', 'icons/apple-touch-icon.png', '../weather/js/config.js?v=' + VER, '../weather/fonts/Jua-Regular.woff2', '../weather/img/mascot/mascot_idle.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return Promise.all(SHELL.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () {}); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return /^jm-hub-shell-/.test(k) && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
function inShell(url) {
  if (url.origin !== self.location.origin) return false;
  var p = url.pathname, scope = new URL(self.registration.scope).pathname, up = scope.replace(/hub\/$/, '');
  if (p.indexOf(scope) === 0) return !/\/(test|gate)\//.test(p);
  return p === up + 'weather/js/config.js' || p === up + 'tools/store/setup-core.js' || p === up + 'weather/fonts/Jua-Regular.woff2' || p === up + 'weather/img/mascot/mascot_idle.png';
}
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (!inShell(url) || /\.json$/.test(url.pathname)) return;
  // 판 번호가 붙은 JS·CSS 와 글꼴·그림은 보관본 우선(VER 을 올리면 activate 때 옛 보관함이 지워져요)
  var isStatic = url.search === '?v=' + VER || /\.(woff2|png|svg)$/.test(url.pathname);
  if (isStatic) {
    e.respondWith(caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
        return res;
      });
    }));
    return;
  }
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(function (res) {
    if (res && res.ok && res.type === 'basic') { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(req).then(function (hit) {
      if (hit) return hit;
      return caches.match(req, { ignoreSearch: true }).then(function (h2) {
        if (h2) return h2;
        if (req.mode === 'navigate') return caches.match('index.html').then(function (ix) { return ix || caches.match('offline.html'); });
        return new Response('', { status: 504, statusText: 'offline' });
      });
    });
  }));
});
self.addEventListener('message', function (e) { if (e.data === 'skipWaiting') self.skipWaiting(); });
