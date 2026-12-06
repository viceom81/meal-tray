/*
 * sw.js — 「글자 짝꿍」 단독 앱 서비스 워커(범위: hangul/ 폴더)
 *   ① 화면 껍데기(html·css·js·그림·글꼴)를 보관 → 인터넷이 끊겨도 다시 열려요. 같이 쓰는 상황판 엔진(../weather/js/hangul-*.js 등)도 이 앱이 부른 것은 보관해요.
 *   ② 「인터넷이 되면 늘 최신 먼저, 안 되면 보관본」 → 상황판 엔진을 고치면 다음에 열 때 바로 반영돼요.
 *   ③ 다른 주소(바깥 사이트)·소리·영상·이어 받기는 가로채지 않아요. 사진·낱말은 보관함이 아니라 IndexedDB(앱이 직접)에 있어요.
 *   ④ 판 번호: js/app.js 가 「sw.js?v=HG_V」로 등록해요. HG_V 가 바뀌면 새 워커가 서고 옛 보관함은 지워요.
 * 끄기: 주소 뒤 ?sw=off(그 기기에서 등록하지 않아요)
 */
'use strict';
var VER = (function () { try { return new URL(self.location.href).searchParams.get('v') || '0'; } catch (e) { return '0'; } })();
var PREFIX = 'jm-hangul-shell-', CACHE = PREFIX + VER;
var SCOPE = new URL(self.registration.scope);
var SITE = new URL('../', SCOPE).pathname;          // /meal-tray/ — hangul/ 과 같이 쓰는 ../weather/ 파일까지
var KEEP = /\.(?:html?|css|m?js|json|webmanifest|png|jpe?g|webp|gif|svg|ico|woff2?)$/i;
var CORE = ['./', 'index.html', 'manifest.webmanifest', 'img/icon-192.png', 'img/icon-512.png'];
var NAV_WAIT = 6000;

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) { return Promise.all(CORE.map(function (u) { var r = new Request(new URL(u, SCOPE).href); return fetch(r).then(function (res) { if (res.ok) return c.put(keyFor(r, new URL(r.url)), res); }).catch(function () {}); })); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function mine(url) { return url.origin === self.location.origin && url.pathname.indexOf(SITE) === 0 && url.pathname.indexOf(SITE + 'weather/admin/') !== 0; }
function isShell(url) { var p = url.pathname; return p.charAt(p.length - 1) === '/' || KEEP.test(p); }
function keyFor(req, url) {
  var p = url.pathname;
  if (req.mode === 'navigate' || /\.html?$/i.test(p) || p.charAt(p.length - 1) === '/') { if (p.charAt(p.length - 1) === '/') p += 'index.html'; return url.origin + p; }
  return url.href;
}
function put(key, res) {
  if (!res || res.status !== 200 || res.type !== 'basic') return Promise.resolve();
  return caches.open(CACHE).then(function (c) { return c.put(key, res); }).catch(function () {});
}
function fromCache(key, url) {
  return caches.open(CACHE).then(function (c) { return c.match(key).then(function (r) { return r || c.match(url.origin + url.pathname, { ignoreSearch: true }); }); });
}
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  var url; try { url = new URL(req.url); } catch (x) { return; }
  if (!mine(url) || !isShell(url)) return;
  var key = keyFor(req, url), nav = req.mode === 'navigate';
  var net = fetch(req).then(function (res) { if (res && res.status === 200) e.waitUntil(put(key, res.clone())); return res; });
  var answer = net.catch(function () {
    return fromCache(key, url).then(function (r) {
      if (r) return r;
      if (nav) return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>글자 짝꿍</title><body style="font:24px sans-serif;padding:32px;background:#FFF8EA;color:#404040">인터넷에 연결되지 않았어요.<br>연결한 뒤 다시 열어 주세요.<p><button onclick="location.reload()" style="font:inherit;padding:12px 24px;min-height:56px">다시 열기</button></p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      return Response.error();
    });
  });
  if (nav) {
    var slow = new Promise(function (ok) { setTimeout(ok, NAV_WAIT); }).then(function () { return fromCache(key, url); }).then(function (r) { return r || answer; });
    e.respondWith(Promise.race([answer, slow])); net.catch(function () {});
  } else e.respondWith(answer);
});
// 처음 온 날: 워커가 서기 전에 받은 파일 목록을 화면이 알려 주면 보관함에 채워요
self.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.type !== 'hg-warm' || !Array.isArray(d.urls)) return;
  e.waitUntil(caches.open(CACHE).then(function (c) {
    var list = d.urls.slice(0, 300), i = 0;
    function one() {
      if (i >= list.length) return Promise.resolve();
      var u = list[i++], url; try { url = new URL(u); } catch (x) { return one(); }
      if (!mine(url) || !isShell(url)) return one();
      var req = new Request(u), key = keyFor(req, url);
      return c.match(key).then(function (hit) { if (hit) return; return fetch(req).then(function (res) { if (res && res.status === 200 && res.type === 'basic') return c.put(key, res); }).catch(function () {}); }).then(one);
    }
    return Promise.all([one(), one(), one(), one()]);
  }));
});
