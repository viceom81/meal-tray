/* 2단계 흑백 견본 — 루트 ws/sets.js 의 bwFood(음식 그림 → 흑백: 옅은 회색 음영 + 안쪽 윤곽선 + 바깥 검은 테두리)를
   tray 쪽에 독립 복사한 것. 투명 PNG(photos_food)를 가정하고, 작은 그림은 먼저 키워서 선이 또렷하게 나오게 한다. */
window.JMTrayBW = (function () {
  function load(url) {
    if (window.JMPics) return JMPics.image(url);
    return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('그림을 못 불러왔어요')); }; im.src = url; });
  }
  function blur3(L, w, h) {
    var o = new Float32Array(L.length);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var s = 0, c = 0;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; s += L[yy * w + xx]; c++; }
      o[y * w + x] = s / c;
    }
    return o;
  }
  function sobel(L, w, h) {
    var E = new Float32Array(L.length), mx = 0;
    for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) {
      var i = y * w + x;
      var gx = -L[i - w - 1] - 2 * L[i - 1] - L[i + w - 1] + L[i - w + 1] + 2 * L[i + 1] + L[i + w + 1];
      var gy = -L[i - w - 1] - 2 * L[i - w] - L[i - w + 1] + L[i + w - 1] + 2 * L[i + w] + L[i + w + 1];
      var g = Math.sqrt(gx * gx + gy * gy); E[i] = g; if (g > mx) mx = g;
    }
    return { E: E, max: mx || 1 };
  }
  var cache = {};
  function bwFood(url) {
    if (cache[url]) return cache[url];
    return cache[url] = load(url).then(function (im) {
      var k = Math.max(1, 360 / Math.max(im.naturalWidth, im.naturalHeight));
      var w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h);
      var id = x.getImageData(0, 0, w, h), d = id.data, n = w * h, L = new Float32Array(n);
      for (var i = 0; i < n; i++) { var a = d[i * 4 + 3] / 255; L[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) * a + 255 * (1 - a); }
      // 사진처럼 알아볼 수 있는 회색 그림 + 부드러운 안쪽 윤곽(질감 잡음은 흐려서 줄임) + 굵은 바깥 테두리
      var B = L; for (var bl = 0; bl < 8; bl++) B = blur3(B, w, h);
      var S = sobel(B, w, h), out = x.createImageData(w, h), o = out.data;
      for (var j = 0; j < n; j++) {
        var e = Math.min(1, S.E[j] / (S.max * 0.6));
        var gray = Math.min(250, 60 + L[j] * 0.8);
        var v = Math.max(0, Math.round(gray * (1 - Math.pow(e, 1.2) * 0.4)));
        o[j * 4] = o[j * 4 + 1] = o[j * 4 + 2] = v; o[j * 4 + 3] = d[j * 4 + 3];
      }
      x.putImageData(out, 0, 0);
      var r = Math.max(3, Math.round(Math.min(w, h) * 0.018));
      var sil = document.createElement('canvas'); sil.width = w; sil.height = h; var sx = sil.getContext('2d');
      var tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h; var tx = tmp.getContext('2d');
      tx.drawImage(c, 0, 0); tx.globalCompositeOperation = 'source-in'; tx.fillStyle = '#000'; tx.fillRect(0, 0, w, h);
      for (var q = 0; q < 24; q++) { var ang = q / 24 * Math.PI * 2; sx.drawImage(tmp, Math.cos(ang) * r, Math.sin(ang) * r); }
      sx.drawImage(c, 0, 0);
      return sil.toDataURL('image/png');
    });
  }
  return { bwFood: bwFood };
})();
