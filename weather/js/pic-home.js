/*
 * pic-home.js — 급식 그림을 그림 전용 저장소(menu-photos)에서 받아요. 여러 학교가 그림 한 벌을 같이 써요.
 * ------------------------------------------------------------------
 *   그림 전용 저장소: https://viceom81.github.io/menu-photos/  (list.json = 들어 있는 그림 이름)
 *     photos_food/메뉴.png   음식만 오린 그림(정문에서 만든 것)
 *     photos_shared/메뉴.webp 새 학교 공용 그림
 *   배봉초 사진(tray/photos_baebong)은 옮기지 않았고, 여기서 다루지 않아요.
 *
 * 못 받을 때: 이 저장소에 있는 예전 그림을 그대로 써요(화면이 비지 않아요).
 *   ① 목록을 2.5초 안에 못 받으면 이번에는 예전 그림만 써요.
 *   ② 목록에 없는 그림은 예전 자리에서 받아요.
 *   ③ 그림 한 장이 안 열리면 그 한 장만 다른 쪽에서 다시 받아요(한 번만).
 * 끄기: 주소 뒤 ?pics=old (예전 그림만)
 *
 *   JMPics.ready()          목록을 받았거나 포기했을 때 끝나는 Promise(실패해도 오류가 나지 않아요)
 *   JMPics.url(주소)         예전 그림 주소 → 새 저장소에 있으면 새 주소, 없으면 받은 그대로
 *   JMPics.names(종류, 목록)  'food' | 'shared' — 예전 이름 목록에 새 저장소에만 있는 이름을 더해요
 *   JMPics.image(주소)       캔버스에 그릴 그림(Promise) · JMPics.get(주소)  fetch 답(Promise) — 둘 다 안 되면 다른 쪽에서 한 번 더
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else if (!root.JMPics) { root.JMPics = api; api.start(); }
})(typeof window !== 'undefined' ? window : globalThis, function (W) {
  'use strict';
  var HOME = 'https://viceom81.github.io/menu-photos/', WAIT = 2500;
  var KIND = { food: { home: 'photos_food/', old: 'photos_food/', ext: '.png' }, shared: { home: 'photos_shared/', old: 'tray/photos_shared/', ext: '.webp' } };
  var OLD = (function () { try { return W.document.currentScript.src.replace(/weather\/js\/pic-home\.js.*$/, ''); } catch (e) { return ''; } })();   // 이 저장소의 첫 자리
  var sets = null, wait = null;

  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function setOf(a) { var o = {}; (Array.isArray(a) ? a : []).forEach(function (n) { if (typeof n === 'string' && n) o[n] = 1; }); return o; }
  function use(list) { sets = list && Array.isArray(list.food) && Array.isArray(list.shared) ? { food: setOf(list.food), shared: setOf(list.shared) } : null; return !!sets; }
  /** 그림 주소 읽기 → { kind, name, home } 또는 null(급식 그림이 아님 · 배봉초 사진 · 내 사진) */
  function parse(u) {
    var m = /(?:^|\/)(photos_food|photos_shared)\/([^\/?#]+)\.(png|webp)(?:[?#].*)?$/.exec(String(u || '')), k = m && (m[1] === 'photos_food' ? 'food' : 'shared');
    if (!m || '.' + m[3] !== KIND[k].ext) return null;
    try { return { kind: k, name: decodeURIComponent(m[2]), home: String(u).indexOf(HOME) === 0 }; } catch (e) { return null; }
  }
  function homeUrl(p) { return HOME + KIND[p.kind].home + encodeURIComponent(p.name) + KIND[p.kind].ext; }
  function oldUrl(p) { return OLD + KIND[p.kind].old + encodeURIComponent(p.name) + KIND[p.kind].ext; }
  function url(u) { var p = sets && parse(u); return p && !p.home && has(sets[p.kind], p.name) ? homeUrl(p) : u; }
  /** 안 열린 그림의 다른 쪽 주소. 새 저장소 → 예전 자리, 예전 자리 → 새 저장소(목록에 있을 때) */
  function other(u) { var p = parse(u); return !p ? '' : p.home ? oldUrl(p) : sets && has(sets[p.kind], p.name) ? homeUrl(p) : ''; }
  function names(kind, list) {
    var out = (list || []).slice(), seen = setOf(out);
    if (sets) Object.keys(sets[kind]).forEach(function (n) { if (!has(seen, n)) out.push(n); });
    return out;
  }
  function ready() {
    if (wait) return wait;
    if (!W.fetch || /[?&]pics=old(&|$)/.test(W.location && W.location.search || '')) return wait = Promise.resolve(false);
    var ctl = W.AbortController ? new W.AbortController() : null;
    return wait = new Promise(function (ok) {
      var t = W.setTimeout(function () { ok(false); if (ctl) ctl.abort(); }, WAIT);   // 늦게 온 목록은 쓰지 않아요(한 화면에서 주소가 도중에 바뀌지 않게)
      var end = function (v) { W.clearTimeout(t); ok(v); }, late = Date.now() + WAIT;
      W.fetch(HOME + 'list.json', { cache: 'no-cache', signal: ctl ? ctl.signal : undefined }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { end(Date.now() < late && use(j)); }).catch(function () { end(false); });
    });
  }
  function load1(u) {
    return new Promise(function (ok, no) {
      var im = new W.Image();
      if (u.indexOf(HOME) === 0) im.crossOrigin = 'anonymous';   // 다른 주소의 그림도 캔버스에 그려 PPT·흑백으로 바꿀 수 있게
      im.onload = function () { ok(im); }; im.onerror = function () { no(new Error('그림을 못 불러왔어요')); }; im.src = u;
    });
  }
  function image(u) { return load1(u).catch(function (e) { var o = other(u); if (o) return load1(o); throw e; }); }
  function get(u) {
    var one = function (x) { return W.fetch(x).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r; }); };
    return one(u).catch(function (e) { var o = other(u); if (o) return one(o); throw e; });
  }
  // 화면의 <img> 가 안 열리면 다른 쪽에서 한 번 더. 그 화면이 붙여 둔 「사진 준비 중」 처리보다 먼저 돌고, 두 번째도 안 되면 그 처리로 넘겨요
  function onError(e) {
    var im = e.target, src = im && im.tagName === 'IMG' ? im.src : '', o = src && im.getAttribute('data-pic-again') !== src ? other(src) : '';
    if (!o) return;
    var full = new W.URL(o, W.document.baseURI).href;
    im.setAttribute('data-pic-again', full);
    e.stopImmediatePropagation(); im.src = full;
  }
  function start() { if (W.document) W.document.addEventListener('error', onError, true); ready(); }
  return { HOME: HOME, WAIT: WAIT, ready: ready, url: url, other: other, names: names, image: image, get: get, parse: parse, use: use, start: start, onError: onError };
});
