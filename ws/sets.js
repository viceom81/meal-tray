// 학습지 세트(기본 / 흑백 / 작은 그림)용 그림 처리 도구 — 오려 붙이기 학습지(ws/cutpaste.js)가 사용
// 사용: WS.sets.bwBackground(url) → dataURL, WS.sets.bwFood(dataURL, isCut) → dataURL
window.WS = window.WS || {};
(function(){
  function load(url){
    return new Promise(function(res, rej){
      var im = new Image();
      im.onload = function(){ res(im); };
      im.onerror = function(){ rej(new Error("그림을 못 불러왔어요")); };
      im.src = url;
    });
  }
  // 밝기(0~255) 배열과 가장자리 세기(0~1) 배열
  function lumaOf(d, n){
    var L = new Float32Array(n);
    for (var i = 0; i < n; i++) L[i] = 0.299 * d[i*4] + 0.587 * d[i*4+1] + 0.114 * d[i*4+2];
    return L;
  }
  function blur3(L, w, h){
    var o = new Float32Array(L.length);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++){
      var s = 0, c = 0;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++){
        var xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        s += L[yy*w+xx]; c++;
      }
      o[y*w+x] = s / c;
    }
    return o;
  }
  function sobel(L, w, h){
    var E = new Float32Array(L.length), mx = 0;
    for (var y = 1; y < h-1; y++) for (var x = 1; x < w-1; x++){
      var i = y*w + x;
      var gx = -L[i-w-1] - 2*L[i-1] - L[i+w-1] + L[i-w+1] + 2*L[i+1] + L[i+w+1];
      var gy = -L[i-w-1] - 2*L[i-w] - L[i-w+1] + L[i+w-1] + 2*L[i+w] + L[i+w+1];
      var g = Math.sqrt(gx*gx + gy*gy);
      E[i] = g; if (g > mx) mx = g;
    }
    return {E: E, max: mx || 1};
  }

  // 식판 배경 → 흑백: 은색 식판의 광택은 아주 옅은 회색으로, 칸 윤곽·글자는 진한 선으로 (잉크 절약 + 복사 선명)
  WS.sets = {
    bwBackground: async function(url){
      var im = await load(url);
      var w = Math.min(1300, im.naturalWidth), h = Math.round(w * im.naturalHeight / im.naturalWidth);
      var c = document.createElement("canvas"); c.width = w; c.height = h;
      var x = c.getContext("2d", {willReadFrequently: true});
      x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
      var id = x.getImageData(0, 0, w, h), d = id.data, n = w*h;
      var L = lumaOf(d, n), B = blur3(L, w, h), S = sobel(B, w, h);
      for (var i = 0; i < n; i++){
        var e = Math.min(1, S.E[i] / (S.max * 0.45));          // 가장자리 세기
        var line = Math.pow(e, 1.3) * 0.8;                   // 윤곽선 진하기
        var base = 252 - (255 - L[i]) * 0.10;                 // 거의 흰 바탕(광택은 살짝만)
        var v = Math.max(0, Math.round(base * (1 - line)));
        // 위쪽 글자는 그대로 검게(식판 광택의 어두운 반사는 잉크 절약을 위해 옅게)
        if (L[i] < 90 && i < w * h * 0.14) v = Math.min(v, Math.round(L[i] * 0.6));   // 위쪽 띠(배지·선생님 확인)만
        d[i*4] = d[i*4+1] = d[i*4+2] = v; d[i*4+3] = 255;
      }
      x.putImageData(id, 0, 0);
      return c.toDataURL("image/jpeg", 0.88);
    },
    // 음식 그림 → 흑백: 옅은 회색 음영 + 안쪽 윤곽선 + 바깥 검은 테두리(색칠용)
    bwFood: async function(dataURL, isCut){
      var im = await load(dataURL);
      var w = im.naturalWidth, h = im.naturalHeight;
      var c = document.createElement("canvas"); c.width = w; c.height = h;
      var x = c.getContext("2d", {willReadFrequently: true});
      x.drawImage(im, 0, 0);
      var id = x.getImageData(0, 0, w, h), d = id.data, n = w*h;
      var A = new Float32Array(n);
      // 투명한 곳은 흰색으로 보고 밝기를 잰다
      var L = new Float32Array(n);
      for (var i = 0; i < n; i++){
        var a = d[i*4+3] / 255; A[i] = a;
        L[i] = (0.299 * d[i*4] + 0.587 * d[i*4+1] + 0.114 * d[i*4+2]) * a + 255 * (1 - a);
      }
      var B = blur3(blur3(blur3(L, w, h), w, h), w, h), S = sobel(B, w, h);
      var out = x.createImageData(w, h), o = out.data;
      for (var j = 0; j < n; j++){
        var e = Math.min(1, S.E[j] / (S.max * 0.5));
        var shade = 246 - (255 - L[j]) * 0.22;                 // 옅은 회색 음영(색칠할 자리)
        var v = Math.max(0, Math.round(shade * (1 - Math.pow(e, 1.2) * 0.72)));
        o[j*4] = o[j*4+1] = o[j*4+2] = v; o[j*4+3] = d[j*4+3];
      }
      x.putImageData(out, 0, 0);
      // 바깥 검은 테두리: 모양(알파)을 사방으로 조금씩 옮겨 검게 깔고 그 위에 그림
      var r = Math.max(2, Math.round(Math.min(w, h) * 0.012));
      var sil = document.createElement("canvas"); sil.width = w; sil.height = h;
      var sx = sil.getContext("2d");
      var tmp = document.createElement("canvas"); tmp.width = w; tmp.height = h;
      var tx = tmp.getContext("2d");
      tx.drawImage(c, 0, 0); tx.globalCompositeOperation = "source-in"; tx.fillStyle = "#000"; tx.fillRect(0, 0, w, h);
      for (var k = 0; k < 24; k++){
        var ang = k / 24 * Math.PI * 2;
        sx.drawImage(tmp, Math.cos(ang) * r, Math.sin(ang) * r);
      }
      sx.drawImage(c, 0, 0);
      if (!isCut){   // 사각형 사진(내 사진으로 바꾼 경우)은 사각 테두리
        sx.strokeStyle = "#000"; sx.lineWidth = r * 1.5; sx.strokeRect(r*.75, r*.75, w - r*1.5, h - r*1.5);
      }
      return sil.toDataURL("image/png");
    }
  };
})();
