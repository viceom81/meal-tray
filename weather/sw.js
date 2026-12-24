/*
 * sw.js — 「정문학교 상황판」 서비스 워커(범위: weather/ 폴더. admin/ 은 자기 서비스 워커가 따로 맡아요)
 * 하는 일
 *   ① 화면 껍데기(html·css·js·그림·글꼴·같은 사이트의 작은 json)만 보관 → 인터넷이 끊긴 채 새로 켜도 화면이 떠요.
 *   ② 판 번호(?v=판번호)가 붙은 코드·그림·글꼴은 「보관본 먼저」: 「지문표」(asset-map.json, tools/bump-version.mjs 가 만들어요)에서
 *      그 판 그 파일의 내용 지문을 찾아 「파일?v=h지문」 칸에서 꺼내요. 있으면 인터넷에 묻지 않아요(느린 무선에서도 빨리 떠요).
 *      · 판이 올라가도 내용이 같은 파일은 다시 받지 않고, 바뀐 파일은 지문이 달라서 반드시 새로 받아요.
 *      · 받은 내용의 지문이 표와 같을 때만 보관해요 → 배포 틈에 온 옛 파일이 새 판 칸에 들어가 갇히는 일이 없어요.
 *      · 표가 없거나, 표에 없는 파일(자료 그림 pbs/ 등)이거나, 지금 판·새 판 번호가 아니면 예전처럼 「인터넷 먼저, 안 되면 보관본」.
 *      · 캐시 없이 받으라는 요청(강제 재시작의 cache:'reload' 등)은 늘 인터넷에서 받아 보관본을 새것으로 바꿔요.
 *   ③ 첫 화면(index.html)은 늘 인터넷에서 새것을 확인해요. 응답이 NAV_WAIT 넘게 늦거나 끊겼을 때만 보관본.
 *      · 보관은 두 칸: 방금 받은 것은 「대기」 칸(NEXT)에 두었다가, 그 판의 js·css 가 모두 보관됐을 때만 「쓰는」 칸(index.html)으로 올려요.
 *        → 끊긴 채 열어도 옛 첫 화면 + 새 코드처럼 섞여 돌지 않아요(한 벌이 다 있는 판만 열려요).
 *   ④ ?v= 없는 것(json 자료·html 등)은 늘 인터넷 먼저. ?v= 없는 js·css 는 서버에 「바뀌었나요?」를 꼭 물어요(브라우저 10분 캐시에 갇히지 않게).
 *   ⑤ 다른 주소(날씨·나이스·Apps Script·유튜브 등), 소리·영상(mp3·mp4)과 이어 받기 요청은 가로채지 않아요. 200 이 아닌 응답(404·206 등)은 보관하지 않아요.
 *   ⑥ 보관함은 한 칸(jm-board-shell-k1). 화면이 켜진 지 1분 뒤 「지금 판이 더는 쓰지 않는 것」만 지워요. 예전 방식의 보관함(jm-board-shell-판번호)은 지워요.
 *   ⑦ 판 번호: js/sw-register.js 가 「sw.js?v=APP_V」로 등록해요.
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
var INDEX = SCOPE.href + 'index.html', NEXT = SCOPE.href + 'index.html?jm-next'; // 첫 화면 「쓰는」 칸 · 「대기」 칸(③)
var OFF = false;
var CODE = /\.(?:css|m?js)$/i;
var NAV_WAIT = 4000; // 첫 화면: 응답이 이만큼 늦으면(무선이 느림) 보관본을 먼저 보여요. 새 판은 켜진 뒤 자동 확인이 받아요.
var MAP_WAIT = 2500; // 지문표를 이만큼 기다려도 안 오면 이번 요청은 표 없이

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// 상황판이 처음 가+ 를 누를 때 받는 글자 짝꿍 파일(../hangul/ 의 일곱 개)도 같이 보관해요. 지문표에는 「../hangul/…」로 적혀 있어요(tools/bump-version.mjs 의 HANGUL 과 같은 목록)
var HANGUL = SCOPE.pathname.replace(/[^/]+\/$/, 'hangul/');
function isHangul(p) { return p.indexOf(HANGUL) === 0 && /^(?:css\/embed\.css|js\/(?:hangul-engine|curriculum-words|word-pics|help|store|hangul-embed)\.js)$/.test(p.slice(HANGUL.length)); }
function mine(url) {
  if (url.origin !== self.location.origin) return false;
  var p = url.pathname;
  if (isHangul(p)) return true;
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
function good(res) { return !!res && res.status === 200 && res.type === 'basic' && !res.redirected; }
function hold(e, p) { try { e.waitUntil(p); } catch (x) {} } // 응답이 이미 끝난 뒤면 그냥 이어서 해요
function put(key, res) {
  if (!good(res)) return Promise.resolve(false);
  if (key === INDEX) key = NEXT; // 첫 화면은 「대기」 칸에(③ promote 가 올려요)
  return open().then(function (c) { return c.put(key, res); }).then(function () { return true; }, function () { return false; }); // false: 저장 공간이 모자람 등
}
// 끊겼을 때 꺼내기: 주소 그대로. 그림·글꼴·자료는 다른 판이라도 보여 주지만, 코드(js·css)는 다른 판을 섞어 주지 않아요
function fromCache(key, url) {
  return open().then(function (c) {
    if (bare(url)) return bareKept(c, url); // ?v= 없는 js 모듈: 보관된 첫 화면과 같은 판의 것
    return c.match(key).then(function (r) { return r || (CODE.test(url.pathname) || key === INDEX ? undefined : c.match(url.origin + url.pathname, { ignoreSearch: true })); });
  });
}
/* ?v= 없이 부르는 코드(js 모듈의 import './timetable-core.js' 등): 주소에 판이 없으니 내용 지문 칸에도 같이 넣어 두고, 끊겼을 때는 「쓰는」 첫 화면의 판에 맞는 것을 꺼내요 */
function bare(url) { return CODE.test(url.pathname) && !url.searchParams.get('v'); }
function hashKey(url, h) { return url.origin + url.pathname + '?v=h' + h; }
function putBare(url, res) {
  if (!good(res)) return Promise.resolve(false);
  var a = res.clone(), b = res.clone();
  return digest(res).then(function (h) { return h ? put(hashKey(url, h), b) : false; }).then(function () { return put(url.href, a); });
}
function bareKept(c, url) {
  return c.match(INDEX).then(function (r) { return r ? r.text() : ''; }).then(function (html) { var v = verOf(html); return v ? getMap(v) : null; }).then(function (files) {
    var h = files && files[rel(url)];
    return h ? c.match(hashKey(url, h)) : c.match(url.href);
  });
}
function vnum(v) { var m = RE_VER.exec(v || ''); return m ? +m[1] * 100000 + +m[2] : 0; }
function rel(url) { if (isHangul(url.pathname)) return '../hangul/' + url.pathname.slice(HANGUL.length); try { return decodeURIComponent(url.pathname.slice(SCOPE.pathname.length)); } catch (e) { return url.pathname.slice(SCOPE.pathname.length); } }

/* ───── 지문표(asset-map.json): { v: 판 번호, files: { 'js/app.js': 'a1b2c3d4', … } } ───── */
var MAPS = {}; // 판 번호 → { p: Promise<files|null>, at, ok }
function mapUrl(v) { return SCOPE.href + MAP_FILE + '?v=' + v; }
function loadMap(v) {
  var u = mapUrl(v), pick = function (j) { return j && j.v === v && j.files && typeof j.files === 'object' ? j.files : null; };
  return open().then(function (c) {
    return c.match(u).then(function (hit) { return hit ? hit.json().then(pick, function () { return null; }) : null; }).then(function (f) {
      if (f || vnum(v) < vnum(VER)) return f; // 옛 판의 표는 보관된 것만(서버에는 이제 새 판 표뿐이에요)
      return fetch(u, { cache: 'no-cache' }).then(function (res) {
        if (!good(res)) return null;
        var keep = res.clone();
        return res.json().then(function (j) { var g = pick(j); if (g) return c.put(u, keep).then(function () { return g; }, function () { return g; }); return null; }); // 판 번호가 다른 표(배포 틈)는 버려요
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
function contentKey(url, wait) {
  var v = url.searchParams.get('v');
  if (!v || !FIRST.test(url.pathname) || !RE_VER.test(v) ) return Promise.resolve(null); // 번호 없음·손으로 적은 번호
  return (wait ? getMap(v) : mapSoon(v)).then(function (files) {
    var h = files && Object.prototype.hasOwnProperty.call(files, rel(url)) ? files[rel(url)] : '';
    return h ? { key: hashKey(url, h), hash: h } : null; // 지문을 확인할 수 없는 것은 「보관본 먼저」로 주지 않아요
  });
}
function hex8(buf) { var a = new Uint8Array(buf), s = ''; for (var i = 0; i < 4; i++) s += (a[i] < 16 ? '0' : '') + a[i].toString(16); return s; }
function digest(res) { // 응답(다 읽어요) → 지문 8글자, 못 재면 ''
  if (!(self.crypto && crypto.subtle)) return Promise.resolve('');
  return res.arrayBuffer().then(function (b) { return crypto.subtle.digest('SHA-1', b); }).then(hex8, function () { return ''; });
}
// 받은 것을 보관: 내용이 그 지문일 때만. 보관했으면 true
function save(ck, res) {
  if (!good(res)) return Promise.resolve(false);
  var keep = res.clone();
  return digest(res).then(function (h) { return h === ck.hash ? put(ck.key, keep) : false; });
}
// 판 번호가 붙은 파일을 인터넷에서: 지문이 다르면(브라우저·중간 캐시의 옛 것) 캐시 없이 한 번 더. 그래도 다르면 보관하지 않고 그대로 주고, 화면에 알려 새 판을 바로 확인하게 해요
function netVersioned(e, req, ck) {
  var take = function (res, again) {
    if (!good(res)) return res;
    var out = res.clone(), keep = res.clone();
    return digest(res).then(function (h) {
      if (h === ck.hash) { hold(e, put(ck.key, keep)); return out; }
      return h ? again(out) : out;
    });
  };
  return fetch(req).then(function (res) {
    return take(res, function (out) {
      return fetch(new Request(req.url, { cache: 'reload', credentials: 'same-origin' })).then(function (r2) {
        return good(r2) ? take(r2, function (o2) { tellMixed(e.clientId, req.url); return o2; }) : out;
      }, function () { return out; });
    });
  });
}
function tellMixed(id, url) { if (id) self.clients.get(id).then(function (c) { if (c) c.postMessage({ type: 'jm-mixed', url: url }); }).catch(function () {}); }
function bypass(req) { return req.cache === 'reload' || req.cache === 'no-store' || req.cache === 'no-cache'; }

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (OFF || req.method !== 'GET' || req.headers.has('range')) return;
  var url; try { url = new URL(req.url); } catch (x) { return; }
  if (!mine(url) || !isShell(url)) return;
  var key = keyFor(req, url), nav = req.mode === 'navigate';
  if (nav) { e.respondWith(page(e, req, url, key)); return; }
  // 인터넷 먼저(받으면 보관, 안 되면 보관본)
  var netFirst = function () {
    var r0 = CODE.test(url.pathname) && !url.searchParams.get('v') && !bypass(req) ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : req; // ④
    return fetch(r0).then(function (res) { if (good(res)) hold(e, bare(url) ? putBare(url, res.clone()) : put(key, res.clone())); return res; }, function () {
      return fromCache(key, url).then(function (r) { return r || Response.error(); });
    });
  };
  if (isPage(req, url) || !url.searchParams.get('v') || !FIRST.test(url.pathname)) { e.respondWith(netFirst()); return; }
  // 판 번호가 붙은 코드·그림·글꼴: 보관본 먼저
  e.respondWith(contentKey(url).catch(function () { return null; }).then(function (ck) {
    if (!ck) return netFirst();
    var cached = function () { return open().then(function (c) { return c.match(ck.key); }).catch(function () { return undefined; }); };
    var net = function () { return netVersioned(e, req, ck).catch(function () { return cached().then(function (r) { return r || fromCache(url.href, url); }).then(function (r) { return r || Response.error(); }); }); };
    return bypass(req) ? net() : cached().then(function (hit) { return hit || net(); });
  }));
});
// 화면 열기: 늘 새것을 확인(no-cache = 바뀌지 않았으면 304 로 짧게) → 늦거나 끊기거나 서버 오류면 보관본
var OFFLINE = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>정문학교 상황판</title><body style="font:24px sans-serif;padding:32px;background:#cfe3ee;color:#234">인터넷에 연결되지 않았어요.<br>연결한 뒤 다시 열어 주세요.<p><button onclick="location.reload()" style="font:inherit;padding:12px 24px">다시 열기</button></p>';
function page(e, req, url, key) {
  var kept = function () { return fromCache(key, url).catch(function () { return undefined; }); };
  var net = fetch(req.url, { cache: bypass(req) ? req.cache : 'no-cache', credentials: 'same-origin' }).then(function (res) {
    if (res.redirected) return fetch(req); // 옮겨진 주소는 브라우저가 하던 대로
    if (good(res)) { hold(e, put(key, res.clone())); return res; }
    return res.status >= 500 ? kept().then(function (r) { return r || res; }) : res;
  }).catch(function () {
    return kept().then(function (r) { return r || new Response(OFFLINE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }); });
  });
  hold(e, net);
  var slow = new Promise(function (ok) { setTimeout(ok, NAV_WAIT); }).then(kept).then(function (r) { return r || net; });
  return Promise.race([net, slow]);
}

/* ───── 화면이 보내는 말 ─────
 *  jm-warm : 처음 온 날, 워커가 서기 전에 이미 받은 파일 목록을 보관함에 채워요(대부분 브라우저 캐시에서 바로 와요)
 *            prune: true 면(켜진 지 1분 뒤) 지금 판이 더는 쓰지 않는 보관본을 지워요.  */
function warmOne(c, u) { // 돌려주는 값: 보관돼 있거나 보관했으면 그 열쇠, 아니면 ''
  var url; try { url = new URL(u, SCOPE.href); } catch (x) { return Promise.resolve(''); }
  if (!mine(url) || !isShell(url)) return Promise.resolve('');
  var req = new Request(url.href), key0 = keyFor(req, url);
  if (key0 === INDEX) return c.match(NEXT).then(function (h) { return h || fetch(url.href, { cache: 'no-cache' }).then(function (r) { return put(INDEX, r); }); }).then(function () { return INDEX; }, function () { return ''; });
  return contentKey(url, true).catch(function () { return null; }).then(function (ck) {
    var key = ck ? ck.key : key0;
    return c.match(key).then(function (hit) {
      if (hit) return key;
      return fetch(req).then(function (res) { return ck ? save(ck, res) : bare(url) ? putBare(url, res) : put(key, res); }).then(function (ok) { return ok ? key : ''; }, function () { return ''; });
    });
  });
}
function pool(list, fn) { var i = 0; function one() { return i >= list.length ? Promise.resolve() : fn(list[i++]).then(one, one); } return Promise.all([one(), one(), one(), one()]); }
function refsOf(html) { var out = [], m, re = /(?:src=|href=|":)["']([^"'#]+\?v=[^"'&]+)["']/g; while ((m = re.exec(html))) out.push(m[1]); return out; }
function verOf(html) { return (/window\.APP_V\s*=\s*['"]([^'"]+)['"]/.exec(html) || [])[1] || ''; }
// 「대기」 첫 화면을 「쓰는」 칸으로: 그 판의 js·css(「나중」 묶음까지)가 하나도 빠짐없이 보관돼 있을 때만
function promote(c) {
  return c.match(NEXT).then(function (r) { return r ? r.clone().text().then(function (html) {
    var v = verOf(html), miss = 0;
    if (!v) return c.delete(NEXT);
    return Promise.all([c.keys(), getMap(v)]).then(function (a) { // 이 화면이 쓰던 ?v= 없는 코드도 그 판 것으로
      return pool(a[0].map(function (q) { return new URL(q.url); }).filter(function (u) { return bare(u) && a[1] && a[1][rel(u)]; }), function (u) {
        var ck = { key: hashKey(u, a[1][rel(u)]), hash: a[1][rel(u)] };
        return c.match(ck.key).then(function (hit) { return hit ? true : fetch(u.href, { cache: 'no-cache' }).then(function (r2) { return save(ck, r2); }, function () { return false; }); }).then(function (ok) { if (!ok) miss++; });
      });
    }).then(function () { return pool(refsOf(html), function (u) { return warmOne(c, u).then(function (k) { if (!k) miss++; }); }); }).then(function () {
      if (!miss) return c.put(INDEX, r).then(function () { return c.delete(NEXT); });
    });
  }) : 0; }).catch(function () {});
}
function prune(c, used) {
  return Promise.all([c.match(INDEX), c.match(NEXT), getMap(VER)]).then(function (a) {
    if (!a[0] || a[1]) return 0; // 다음 판이 대기 중이거나 아직 한 벌이 안 되면 건드리지 않아요
    return a[0].text().then(function (html) {
      if (verOf(html) !== VER) return 0; // 보관된 첫 화면이 이 판일 때만
      return Promise.all(refsOf(html).map(function (s) { var u = new URL(s, SCOPE.href); used[u.href] = 1; return contentKey(u, true).then(function (ck) { if (ck) used[ck.key] = 1; }); })).then(function () { return c.keys(); }).then(function (reqs) {
        var n = 0, files = a[2];
        return Promise.all(reqs.map(function (rq) {
          var u = new URL(rq.url), v = u.searchParams.get('v');
          if (!v || used[rq.url]) return null;
          if (RE_HASH.test(v)) { if (!files || files[rel(u)] === v.slice(1)) return null; } // 지금 판에도 있는 내용(다른 계절 그림·활동 코드 등). 표를 못 읽었으면 그대로
          else if (v === VER && !(files && files[rel(u)])) return null;                     // 표에 없는 지금 판 파일(예: 지문표 자체). 표에 있으면 지문 칸에 있으니 지워도 돼요
          n++; return c.delete(rq);
        })).then(function () { return n; });
      });
    });
  }).catch(function () { return 0; });
}
self.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.type === 'jm-skip') { self.skipWaiting(); return; } // 기다리고 있는 새 워커에게: 지금 바꿔요
  if (d.type === 'jm-off') { OFF = true; return; }         // 끄는 중: 이 화면이 닫힐 때까지 더 보관하지 않아요
  if (d.type !== 'jm-warm' || !Array.isArray(d.urls)) return;
  hold(e, open().then(function (c) {
    var used = {}, first = d.urls.slice(0, 800);
    return pool(first, function (u) { return warmOne(c, u).then(function (k) { if (k) used[k] = 1; }); }).then(function () { return promote(c); }).then(function () {
      if (!d.prune || d.v !== VER) return -1;
      return prune(c, used);
    }).then(function (n) { if (e.source && e.source.postMessage) try { e.source.postMessage({ type: 'jm-warmed', pruned: n }); } catch (x) {} });
  }));
});
