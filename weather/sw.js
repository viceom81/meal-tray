/*
 * sw.js — 「정문학교 상황판」 서비스 워커(범위: weather/ 폴더. admin/ 은 자기 서비스 워커가 따로 맡아요)
 * 하는 일
 *   ① 화면 껍데기(html·css·js·그림·글꼴·같은 사이트의 작은 json)만 보관 → 인터넷이 끊긴 채 새로 켜도 화면이 떠요.
 *   ② 방식은 「인터넷이 되면 항상 최신을 먼저, 안 되면 보관본」. 그래서 새로 올린 판이 보관본 때문에 가려지지 않아요.
 *   ③ 다른 주소(날씨·나이스·Apps Script·유튜브 등)는 가로채지 않아요 → 날씨·소식 자료는 여기 보관하지 않아요(기존 저장 그대로).
 *   ④ 소리·영상(mp3·mp4)과 이어 받기 요청은 가로채지 않아요.
 *   ⑤ 판 번호: js/sw-register.js 가 「sw.js?v=APP_V」로 등록해요. APP_V 가 바뀌면 새 워커가 서고 옛 보관함은 지워요.
 * 끄기: js/config.js 의 offlineShell: false (또는 주소 뒤 ?sw=off, 다시 켜기 ?sw=on)
 */
'use strict';
var VER = (function () { try { return new URL(self.location.href).searchParams.get('v') || '0'; } catch (e) { return '0'; } })();
var PREFIX = 'jm-board-shell-';
var CACHE = PREFIX + VER;
var SCOPE = new URL(self.registration.scope);
var KEEP = /\.(?:html?|css|m?js|json|webmanifest|png|jpe?g|webp|gif|svg|ico|woff2?)$/i;
var NAV_WAIT = 8000; // 첫 화면: 응답이 이만큼 늦으면(무선이 느림) 보관본을 먼저 보여요. 새 판은 켜진 뒤 자동 확인이 받아요.

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function mine(url) {
  if (url.origin !== self.location.origin) return false;
  var p = url.pathname;
  if (p.indexOf(SCOPE.pathname) !== 0) return false;
  if (p.indexOf(SCOPE.pathname + 'admin/') === 0) return false;
  return true;
}
function isShell(url) { var p = url.pathname; return p.charAt(p.length - 1) === '/' || KEEP.test(p); }
// 보관 열쇠: 첫 화면은 주소 뒤 꼬리(?_r=3 같은 새로 고침 표)가 달라도 한 칸에, 나머지는 주소 그대로(?v= 포함)
function keyFor(req, url) {
  if (req.mode === 'navigate' || /\.html?$/i.test(url.pathname) || url.pathname.charAt(url.pathname.length - 1) === '/') {
    var p = url.pathname; if (p.charAt(p.length - 1) === '/') p += 'index.html';
    return url.origin + p;
  }
  return url.href;
}
function put(key, res) {
  if (!res || res.status !== 200 || res.type !== 'basic') return Promise.resolve();
  return caches.open(CACHE).then(function (c) { return c.put(key, res); }).catch(function () {});
}
function fromCache(key, url) {
  return caches.open(CACHE).then(function (c) {
    return c.match(key).then(function (r) { return r || c.match(url.origin + url.pathname, { ignoreSearch: true }); });
  });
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
      if (nav) return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>정문학교 상황판</title><body style="font:24px sans-serif;padding:32px;background:#cfe3ee;color:#234">인터넷에 연결되지 않았어요.<br>연결한 뒤 다시 열어 주세요.<p><button onclick="location.reload()" style="font:inherit;padding:12px 24px">다시 열기</button></p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      return Response.error();
    });
  });
  if (nav) {
    // 느린 무선: 보관본이 있으면 NAV_WAIT 뒤에는 그것으로 먼저 열어요(없으면 끝까지 기다려요)
    var slow = new Promise(function (ok) { setTimeout(ok, NAV_WAIT); }).then(function () { return fromCache(key, url); }).then(function (r) { return r || answer; });
    e.respondWith(Promise.race([answer, slow]));
    net.catch(function () {});
  } else e.respondWith(answer);
});

// 처음 온 날: 워커가 서기 전에 이미 받은 파일 목록을 화면이 알려 주면 보관함에 채워요(대부분 브라우저 캐시에서 바로 와요)
self.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.type !== 'jm-warm' || !Array.isArray(d.urls)) return;
  e.waitUntil(caches.open(CACHE).then(function (c) {
    var list = d.urls.slice(0, 600), i = 0;
    function one() {
      if (i >= list.length) return Promise.resolve();
      var u = list[i++], url; try { url = new URL(u); } catch (x) { return one(); }
      if (!mine(url) || !isShell(url)) return one();
      var req = new Request(u), key = keyFor(req, url);
      return c.match(key).then(function (hit) {
        if (hit) return;
        return fetch(req).then(function (res) { if (res && res.status === 200 && res.type === 'basic') return c.put(key, res); }).catch(function () {});
      }).then(one);
    }
    return Promise.all([one(), one(), one(), one()]);
  }));
});
