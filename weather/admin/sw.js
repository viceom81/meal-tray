/*
 * sw.js — 「정문 관리자」 서비스 워커(범위: weather/admin/ 폴더 안만)
 * 하는 일: ① 앱 껍데기(화면 틀·모양·글꼴·그림)만 보관해 두었다가 인터넷이 없어도 앱이 열려요
 *          ② 서버(script.google.com 등 다른 주소) 요청은 가로채지 않아요 → 메시지·승인 자료는 절대 보관하지 않아요(PIN·열쇠도)
 *          ③ 새 판: 껍데기는 「인터넷이 되면 최신을 먼저, 안 되면 보관본」 방식이라 올리면 다음에 열 때 바뀌어요. VER 을 올리면 옛 보관함은 지워요.
 *          ④ 껍데기도 없고 인터넷도 없으면 offline.html 안내를 보여요.
 * 캐시 번호: index.html 의 APP_V · ?v= 와 이 VER 을 함께 올려요(tools/linkcheck.py 가 ?v= 일치를 봐요).
 */
'use strict';
var VER = '20261208-201';
var CACHE = 'jm-admin-shell-' + VER;
var SHELL = [
  './', 'index.html', 'offline.html', 'manifest.webmanifest',
  'css/admin-app.css?v=' + VER, 'js/shim.js?v=' + VER, 'js/app.js?v=' + VER, 'js/panels.js?v=' + VER, 'js/control.js?v=' + VER,
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon-32.png', 'icons/apple-touch-icon.png',
  '../js/config.js', '../js/bell.js', '../js/poll-plan.js', '../css/gallery-admin.css', '../js/gallery-admin.js', '../js/gallery-link.js',
  '../fonts/Jua-Regular.woff2', '../img/mascot/mascot_idle.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    // 하나가 안 받아져도 설치는 되게 하나씩 담아요(실패한 것은 나중에 쓸 때 담겨요)
    return Promise.all(SHELL.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return /^jm-admin-shell-/.test(k) && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function inShell(url) {
  if (url.origin !== self.location.origin) return false;
  var p = url.pathname, scope = new URL(self.registration.scope).pathname, up = scope.replace(/admin\/$/, '');
  if (p.indexOf(scope) === 0) return true;                       // weather/admin/ 안
  // 기존 상황판에서 빌려 쓰는 정적 파일만(JS·CSS·글꼴·정이무니 그림)
  return p === up + 'js/config.js' || p === up + 'js/bell.js' || p === up + 'js/poll-plan.js' || p === up + 'js/gallery-admin.js' || p === up + 'js/gallery-manage.js' || p === up + 'js/gallery-core.js' || p === up + 'js/gallery-link.js' || p === up + 'css/gallery-manage.css' || p === up + 'js/gallery-admin-mock.js' || p === up + 'js/msgbox-mock.js' ||
    p === up + 'css/gallery-admin.css' || p === up + 'fonts/Jua-Regular.woff2' || p === up + 'img/mascot/mascot_idle.png';
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;                              // POST(서버 부르기)는 건드리지 않아요
  var url = new URL(req.url);
  if (!inShell(url)) return;                                     // 다른 주소(서버 포함)는 브라우저가 그대로
  if (/\.json$/.test(url.pathname)) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then(function (res) {      // 인터넷이 되면 최신 먼저(주소가 같아도 변경 확인)
      if (res && res.ok && res.type === 'basic') { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: false }).then(function (hit) {
        if (hit) return hit;
        return caches.match(req, { ignoreSearch: true }).then(function (h2) {
          if (h2) return h2;
          if (req.mode === 'navigate') return caches.match('index.html').then(function (ix) { return ix || caches.match('offline.html'); });
          return new Response('', { status: 504, statusText: 'offline' });
        });
      });
    })
  );
});

self.addEventListener('message', function (e) { if (e.data === 'skipWaiting') self.skipWaiting(); });
