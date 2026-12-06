/*
 * crop.js — 사진·그림 정사각형 자르기(확대·이동·돌리기) + 크기 줄이기(최대 512px, WebP → 안 되면 JPEG) · 「글자 짝꿍」 단독 앱
 * ------------------------------------------------------------
 *   JMCrop.load(blob|file) → Promise<그림(ImageBitmap 또는 <img>)>   (휴대폰 사진의 돌림 정보는 브라우저가 맞춰 줘요)
 *   JMCrop.open(el, 그림, {onChange}) → { zoom(배율 1~4), zoomBy(d), rotate(), reset(), toBlob(max=512) → Promise<Blob>, destroy() }
 *     · 한 손가락(마우스) 끌기 = 옮기기 · 두 손가락 벌리기·마우스 휠 = 확대 · 그림은 늘 칸을 꽉 채워요(빈 곳 없음)
 *   JMCrop.shrink(blob, max) → Promise<Blob>   (자르지 않고 줄이기만 — 가운데를 정사각형으로)
 * 사진은 이 기기 안에서만 다뤄요(서버로 보내지 않아요).
 */
(function (global) {
  'use strict';
  var doc = global.document;
  function load(blob) {
    if (global.createImageBitmap) {
      return global.createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(function () { return global.createImageBitmap(blob); }).catch(function () { return viaImg(blob); });
    }
    return viaImg(blob);
  }
  function viaImg(blob) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(blob), im = new Image();
      im.onload = function () { ok(im); setTimeout(function () { URL.revokeObjectURL(u); }, 1000); };
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error('그림을 열 수 없어요')); };
      im.src = u;
    });
  }
  function dims(img) { return { w: img.naturalWidth || img.width, h: img.naturalHeight || img.height }; }
  /** 캔버스 → Blob(WebP 먼저, 안 되면 JPEG) */
  function canvasBlob(cv) {
    return new Promise(function (ok) {
      cv.toBlob(function (b) {
        if (b && b.type === 'image/webp') return ok(b);
        cv.toBlob(function (j) { ok(j); }, 'image/jpeg', 0.85);
      }, 'image/webp', 0.82);
    });
  }
  /** 보기 상태(st)로 그림을 size×size 에 그려요. st = {s: 칸 대비 배율(1=꽉 채움), x, y: 가운데 옮김(칸 폭 대비 비율), r: 돌림 0~3} */
  function draw(ctx, img, size, st) {
    var d = dims(img), rw = st.r % 2 ? d.h : d.w, rh = st.r % 2 ? d.w : d.h;
    var base = size / Math.min(rw, rh), k = base * st.s;
    ctx.save(); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
    ctx.translate(size / 2 + st.x * size, size / 2 + st.y * size); ctx.rotate(st.r * Math.PI / 2); ctx.scale(k, k);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -d.w / 2, -d.h / 2); ctx.restore();
  }
  /** 옮김 한도: 그림이 칸 밖으로 빈 곳을 만들지 않게 */
  function clampSt(img, st) {
    var d = dims(img), rw = st.r % 2 ? d.h : d.w, rh = st.r % 2 ? d.w : d.h, m = Math.min(rw, rh);
    var hw = rw / m * st.s / 2, hh = rh / m * st.s / 2;   // 칸 폭 1 기준 그림 반폭·반높이
    var mx = Math.max(0, hw - 0.5), my = Math.max(0, hh - 0.5);
    st.x = Math.max(-mx, Math.min(mx, st.x)); st.y = Math.max(-my, Math.min(my, st.y));
    return st;
  }
  function outSize(img, st, max) {   // 원본보다 크게 늘리지 않아요(작은 그림은 그대로)
    var d = dims(img), m = Math.min(d.w, d.h) / st.s;
    return Math.max(64, Math.min(max || 512, Math.round(m)));
  }
  function render(img, st, max) {
    var n = outSize(img, st, max), cv = doc.createElement('canvas'); cv.width = cv.height = n;
    draw(cv.getContext('2d'), img, n, st); return canvasBlob(cv);
  }
  function shrink(blob, max) { return load(blob).then(function (img) { return render(img, { s: 1, x: 0, y: 0, r: 0 }, max); }); }

  function open(el, img, o) {
    o = o || {};
    var st = { s: 1, x: 0, y: 0, r: 0 }, pts = {}, pinch = null, raf = 0;
    var cv = doc.createElement('canvas'); cv.className = 'cr-cv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', '자를 사진: 끌어서 옮기고 두 손가락으로 확대해요');
    el.innerHTML = ''; el.appendChild(cv);
    function size() { var r = el.getBoundingClientRect(); return Math.max(40, Math.round(Math.min(r.width, r.height))); }
    function paint() {
      raf = 0; var S = size(), dpr = Math.min(3, global.devicePixelRatio || 1), n = Math.round(S * dpr);
      if (cv.width !== n) { cv.width = cv.height = n; }
      cv.style.width = cv.style.height = S + 'px';
      draw(cv.getContext('2d'), img, n, st);
    }
    function later() { if (!raf) raf = global.requestAnimationFrame(paint); }
    function changed() { clampSt(img, st); later(); if (o.onChange) o.onChange({ s: st.s, r: st.r }); }
    function zoom(v, cx, cy) {   // cx·cy: 칸 가운데 기준 비율 위치(그 점을 붙잡고 확대)
      var ns = Math.max(1, Math.min(4, +v || 1)); cx = cx || 0; cy = cy || 0;
      var f = ns / st.s; st.x = cx - (cx - st.x) * f; st.y = cy - (cy - st.y) * f; st.s = ns; changed();
    }
    function rel(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5 }; }
    function down(e) {
      try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      pts[e.pointerId] = rel(e); var ids = Object.keys(pts);
      if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 0.01, s: st.s }; }
      e.preventDefault();
    }
    function move(e) {
      if (!pts[e.pointerId]) return;
      var p = rel(e), q = pts[e.pointerId], ids = Object.keys(pts);
      if (ids.length >= 2 && pinch) {
        pts[e.pointerId] = p; var a = pts[ids[0]], b = pts[ids[1]], dd = Math.hypot(a.x - b.x, a.y - b.y);
        zoom(pinch.s * dd / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2);
      } else { st.x += p.x - q.x; st.y += p.y - q.y; pts[e.pointerId] = p; changed(); }
      e.preventDefault();
    }
    function up(e) { delete pts[e.pointerId]; if (Object.keys(pts).length < 2) pinch = null; }
    function wheel(e) { e.preventDefault(); var p = rel(e); zoom(st.s * (e.deltaY < 0 ? 1.12 : 1 / 1.12), p.x, p.y); }
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', wheel, { passive: false });
    var ro = global.ResizeObserver ? new global.ResizeObserver(later) : null; if (ro) ro.observe(el);
    later();
    return {
      state: st,
      zoom: function (v) { zoom(v); }, zoomBy: function (d) { zoom(st.s * d); },
      rotate: function () { st.r = (st.r + 1) % 4; st.x = st.y = 0; changed(); },
      reset: function () { st.s = 1; st.x = st.y = 0; st.r = 0; changed(); },
      toBlob: function (max) { return render(img, clampSt(img, st), max || 512); },
      destroy: function () { if (ro) ro.disconnect(); if (raf) global.cancelAnimationFrame(raf); el.innerHTML = ''; try { img.close && img.close(); } catch (x) {} }
    };
  }
  global.JMCrop = { load: load, open: open, shrink: shrink, render: render };
})(window);
