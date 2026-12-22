/*
 * sw.js — 「정문학교 상황판」 서비스 워커(범위: weather/ 폴더. admin/ 은 자기 서비스 워커가 따로 맡아요)
 * 하는 일
 *   ① 화면 껍데기(html·css·js·그림·글꼴·같은 사이트의 작은 json)만 보관 → 인터넷이 끊긴 채 새로 켜도 화면이 떠요.
 *   ② 판 번호가 붙은 코드·그림·글꼴(…?v=)은 「보관본 먼저」: 보관함에 있으면 인터넷에 묻지 않고 바로 줘요(느린 무선에서도 빨리 떠요).
 *      · ?v=h+8글자(내용 지문, tools/bump-version.mjs 가 index.html 에 적어요) → 받은 내용의 지문이 주소와 같을 때만 보관해요.
 *      · ?v=지금 판 번호 → 「지문표」(asset-map.json, 같은 도구가 만들어요)에서 그 파일의 지문을 찾아 같은 칸(파일?v=h지문)에 보관해요.
 *        그래서 판이 올라가도 내용이 같은 파일은 다시 받지 않아요. 지문표가 없거나 그 파일이 표에 없으면 주소 그대로 보관해요.
 *      · 그 밖의 ?v=(옛 판 번호·손으로 적은 번호)와 ?v= 없는 주소, 첫 화면(index.html), json·html 은 예전처럼 「인터넷 먼저, 안 되면 보관본」.
 *      · 캐시 없이 받으라는 요청(강제 재시작의 cache:'reload' 등)은 늘 인터넷에서 받아 보관본을 새것으로 바꿔요.
 *   ③ 다른 주소(날씨·나이스·Apps Script·유튜브 등)는 가로채지 않아요 → 날씨·소식 자료는 여기 보관하지 않아요(기존 저장 그대로).
 *   ④ 소리·영상(mp3·mp4)과 이어 받기 요청은 가로채지 않아요.
 *   ⑤ 보관함은 한 칸(jm-board-shell-k1)이에요. 판이 바뀌어도 그대로 두고, 화면이 켜진 지 1분 뒤 「지금 판이 더는 쓰지 않는 것」만 지워요
 *      (남기는 것: ?v= 없는 것 · 지금 판 번호 · 지금 index.html 이 가리키는 지문 · 지문표에 있는 지문). 예전 방식의 보관함(jm-board-shell-판번호)은 지워요.
 *   ⑥ 판 번호: js/sw-register.js 가 「sw.js?v=APP_V」로 등록해요.
 * 끄기: js/config.js 의 offlineShell: false (또는 주소 뒤 ?sw=off, 다시 켜기 ?sw=on) · 보관함 비우기: 폰 관리자 앱의 「강제 재시작」
 */
'use strict';
var VER = (function () { try { return new URL(self.location.href).searchParams.get('v') || '0'; } catch (e) { return '0'; } })();
var PREFIX = 'jm-board-shell-';
var CACHE = PREFIX + 'k1'; // 한 칸: 판이 바뀌어도 같은 보관함
var SCOPE = new URL(self.registration.scope);
var KEEP = /\.(?:html?|css|m?js|json|webmanifest|png|jpe?g|webp|gif|svg|ico|woff2?)$/i;
var FIRST = /\.(?:css|m?js|png|jpe?g|webp|gif|svg|ico|woff2?)$/i; // 「보관본 먼저」로 줄 수 있는 것(자료 json·html 은 늘 인터넷 먼저)
var RE_HASH = /^h[0-9a-f]{8}$/, RE_VER = /^(\d{8})-(\d+)$/;
var MAP_FILE = 'asset-map.json';
var NAV_WAIT = 8000; // 첫 화면: 응답이 이만큼 늦으면(무선이 느림) 보관본을 먼저 보여요. 새 판은 켜진 뒤 자동 확인이 받아요.
var MAP_WAIT = 2500; // 지문표를 이만큼 기다려도 안 오면 이번 요청은 표 없이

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
function isPage(req, url) { return req.mode === 'navigate' || /\.html?$/i.test(url.pathname) || url.pathname.charAt(url.pathname.length - 1) === '/'; }
// 보관 열쇠: 첫 화면은 주소 뒤 꼬리(?_r=3 같은 새로 고침 표)가 달라도 한 칸에, 나머지는 주소 그대로(?v= 포함)
function keyFor(req, url) {
  if (isPage(req, url)) {
    var p = url.pathname; if (p.charAt(p.length - 1) === '/') p += 'index.html';
    return url.origin + p;
  }
  return url.href;
}
function open() { return caches.open(CACHE); }
function put(key, res) {
  if (!res || res.status !== 200 || res.type !== 'basic') return Promise.resolve();
  return open().then(function (c) { return c.put(key, res); }).catch(function () {});
}
function fromCache(key, url) {
  return open().then(function (c) {
    return c.match(key).then(function (r) { return r || c.match(url.origin + url.pathname, { ignoreSearch: true }); });
  });
}
function vnum(v) { var m = RE_VER.exec(v || ''); return m ? +m[1] * 100000 + +m[2] : 0; }
function rel(url) { try { return decodeURIComponent(url.pathname.slice(SCOPE.pathname.length)); } catch (e) { return url.pathname.slice(SCOPE.pathname.length); } }

/* ───── 지문표(asset-map.json): { v: 판 번호, files: { 'js/app.js': 'a1b2c3d4', … } } ───── */
var MAPS = {}; // 판 번호 → { p: Promise<files|null>, at, ok }
function mapUrl(v) { return SCOPE.href + MAP_FILE + '?v=' + v; }
function loadMap(v) {
  var u = mapUrl(v), good = function (j) { return j && j.v === v && j.files && typeof j.files === 'object' ? j.files : null; };
  return open().then(function (c) {
    return c.match(u).then(function (hit) { return hit ? hit.json().then(good, function () { return null; }) : null; }).then(function (f) {
      if (f) return f;
      return fetch(u, { cache: 'no-cache' }).then(function (res) {
        if (!res || res.status !== 200) return null;
        var keep = res.clone();
        return res.json().then(function (j) { var g = good(j); if (g) return c.put(u, keep).then(function () { return g; }, function () { return g; }); return null; }); // 판 번호가 다른 표(배포 틈)는 버려요
      });
    });
  }).catch(function () { return null; });
}
function getMap(v) {
  var m = MAPS[v];
  if (m && (m.ok || Date.now() - m.at < 60000)) return m.p; // 못 받았으면 1분 뒤 다시
  m = MAPS[v] = { at: Date.now(), ok: false, p: null };
  m.p = loadMap(v).then(function (f) { m.ok = !!f; return f; });
  return m.p;
}
function mapSoon(v) { return Promise.race([getMap(v), new Promise(function (ok) { setTimeout(function () { ok(null); }, MAP_WAIT); })]); }

/* ───── 「보관본 먼저」 열쇠 정하기: { key, hash } 또는 null(인터넷 먼저) ───── */
function contentKey(url) {
  var v = url.searchParams.get('v');
  if (!v || !FIRST.test(url.pathname)) return Promise.resolve(null);
  var base = url.origin + url.pathname + '?v=';
  if (RE_HASH.test(v)) return Promise.resolve({ key: base + v, hash: v.slice(1) });
  if (!RE_VER.test(v) || vnum(v) < vnum(VER)) return Promise.resolve(null); // 옛 판·손으로 적은 번호: 예전처럼 인터넷 먼저
  return mapSoon(v).then(function (files) {
    var h = files && files[rel(url)];
    if (h) return { key: base + 'h' + h, hash: h };
    return v === VER ? { key: url.href, hash: '' } : null; // 표가 없으면: 지금 판은 주소 그대로 보관, 새 판(미리 받기)은 인터넷 먼저
  });
}
function hex8(buf) { var a = new Uint8Array(buf), s = ''; for (var i = 0; i < 4; i++) s += (a[i] < 16 ? '0' : '') + a[i].toString(16); return s; }
// 받은 것을 보관: 지문이 있으면 내용이 그 지문일 때만(다르면 보관하지 않아요 → 다음에도 인터넷에서 받아요)
function save(ck, res) {
  if (!res || res.status !== 200 || res.type !== 'basic') return Promise.resolve();
  if (!ck.hash) return put(ck.key, res);
  if (!(self.crypto && crypto.subtle)) return Promise.resolve();
  var keep = res.clone();
  return res.arrayBuffer().then(function (b) { return crypto.subtle.digest('SHA-1', b); }).then(function (d) {
    if (hex8(d) === ck.hash) return put(ck.key, keep);
  }).catch(function () {});
}
function bypass(req) { return req.cache === 'reload' || req.cache === 'no-store' || req.cache === 'no-cache'; }

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  var url; try { url = new URL(req.url); } catch (x) { return; }
  if (!mine(url) || !isShell(url)) return;
  var key = keyFor(req, url), nav = req.mode === 'navigate';
  // 인터넷 먼저(받으면 보관, 안 되면 보관본)
  var netFirst = function (ck) {
    var net = fetch(req).then(function (res) { if (res && res.status === 200) e.waitUntil(ck ? save(ck, res.clone()) : put(key, res.clone())); return res; });
    return { net: net, answer: net.catch(function () {
      return (ck ? open().then(function (c) { return c.match(ck.key); }) : Promise.resolve(null)).then(function (r) { return r || fromCache(key, url); }).then(function (r) {
        if (r) return r;
        if (nav) return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>정문학교 상황판</title><body style="font:24px sans-serif;padding:32px;background:#cfe3ee;color:#234">인터넷에 연결되지 않았어요.<br>연결한 뒤 다시 열어 주세요.<p><button onclick="location.reload()" style="font:inherit;padding:12px 24px">다시 열기</button></p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        return Response.error();
      });
    }) };
  };
  if (nav) {
    // 느린 무선: 보관본이 있으면 NAV_WAIT 뒤에는 그것으로 먼저 열어요(없으면 끝까지 기다려요)
    var n = netFirst(null);
    var slow = new Promise(function (ok) { setTimeout(ok, NAV_WAIT); }).then(function () { return fromCache(key, url); }).then(function (r) { return r || n.answer; });
    e.respondWith(Promise.race([n.answer, slow]));
    n.net.catch(function () {});
    return;
  }
  if (isPage(req, url) || !url.searchParams.get('v') || !FIRST.test(url.pathname)) { e.respondWith(netFirst(null).answer); return; }
  // 판 번호가 붙은 코드·그림·글꼴: 보관본 먼저
  e.respondWith(contentKey(url).catch(function () { return null; }).then(function (ck) {
    if (!ck || bypass(req)) return netFirst(ck).answer;
    return open().then(function (c) { return c.match(ck.key); }).catch(function () { return null; }).then(function (hit) { return hit || netFirst(ck).answer; });
  }));
});

/* ───── 화면이 보내는 말 ─────
 *  jm-warm : 처음 온 날, 워커가 서기 전에 이미 받은 파일 목록을 보관함에 채워요(대부분 브라우저 캐시에서 바로 와요)
 *            prune: true 면(켜진 지 1분 뒤) 지금 판이 더는 쓰지 않는 보관본을 지워요.  */
function warmOne(c, u) {
  var url; try { url = new URL(u); } catch (x) { return Promise.resolve(''); }
  if (!mine(url) || !isShell(url)) return Promise.resolve('');
  var req = new Request(u);
  return contentKey(url).catch(function () { return null; }).then(function (ck) {
    var key = ck ? ck.key : keyFor(req, url);
    return c.match(key).then(function (hit) {
      if (hit) return key;
      return fetch(req).then(function (res) { if (res && res.status === 200 && res.type === 'basic') return ck ? save(ck, res) : c.put(key, res); }).catch(function () {}).then(function () { return key; });
    });
  });
}
function prune(c, used) {
  var indexKey = SCOPE.href + 'index.html';
  return c.match(indexKey).then(function (r) { return r ? r.text() : ''; }).then(function (html) {
    if (!new RegExp("APP_V\\s*=\\s*['\"]" + VER.replace(/[^\w-]/g, '') + "['\"]").test(html)) return 0; // 보관된 첫 화면이 이 판일 때만(아니면 건드리지 않아요)
    var refs = [], m, re = /(?:src|href)=["']([^"']+\?v=[^"'&]+)["']/g;
    while ((m = re.exec(html))) { try { refs.push(new URL(m[1], SCOPE.href)); } catch (x) {} }
    return Promise.all(refs.map(function (u) { return mine(u) ? contentKey(u).catch(function () { return null; }) : null; })).then(function (cks) {
      cks.forEach(function (ck) { if (ck) used[ck.key] = 1; });
      return getMap(VER);
    }).then(function (files) {
      return c.keys().then(function (reqs) {
        var n = 0;
        return Promise.all(reqs.map(function (rq) {
          var u; try { u = new URL(rq.url); } catch (x) { return null; }
          var v = u.searchParams.get('v');
          if (!v || v === VER || used[rq.url]) return null;
          if (RE_HASH.test(v) && files && files[rel(u)] === v.slice(1)) return null; // 지금 판에도 있는 내용(다른 계절 그림·활동 코드 등)
          n++; return c.delete(rq);
        })).then(function () { return n; });
      });
    });
  }).catch(function () { return 0; });
}
self.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.type !== 'jm-warm' || !Array.isArray(d.urls)) return;
  e.waitUntil(open().then(function (c) {
    var list = d.urls.slice(0, 800), i = 0, used = {};
    function one() {
      if (i >= list.length) return Promise.resolve();
      return warmOne(c, list[i++]).then(function (k) { if (k) used[k] = 1; }, function () {}).then(one);
    }
    return Promise.all([one(), one(), one(), one()]).then(function () {
      if (!d.prune || d.v !== VER) return;
      return prune(c, used).then(function (n) { if (e.source && e.source.postMessage) try { e.source.postMessage({ type: 'jm-pruned', n: n }); } catch (x) {} });
    });
  }));
});
