/* 선 긋기 ② 같은 그림 찾기: 사진(왼쪽) ↔ 같은 사진(오른쪽, 섞은 순서)
   글자 없이 그림끼리 짝짓기. 사진이 없는 메뉴는 이 학습지에서 뺌.
   하루 메뉴를 2~3개씩 나눠 한 슬라이드에(1개만 남는 장 없음). 브라우저 전역 WS.matchpic 로 등록. */
(function(){
  var root = (typeof window !== "undefined") ? window : globalThis;
  root.WS = root.WS || {};

  var KEYS = ["rice","soup","s1","s2","s3","s4"];

  // 모든 항목이 원래 줄과 다른 줄로 가게 섞기(2개: 서로 바꿈, 3개: 순환 이동)
  function derange(n){
    var idx = [], i;
    for (i = 0; i < n; i++) idx.push(i);
    if (n < 2) return idx;
    if (n === 2) return [1, 0];
    if (n === 3) return Math.random() < 0.5 ? [1, 2, 0] : [2, 0, 1];
    for (var t = 0; t < 50; t++){
      for (i = n - 1; i > 0; i--){ var j = Math.floor(Math.random()*(i+1)); var x = idx[i]; idx[i] = idx[j]; idx[j] = x; }
      var ok = true; for (i = 0; i < n; i++) if (idx[i] === i) ok = false;
      if (ok) return idx;
    }
    var base = []; for (i = 0; i < n; i++) base.push(i);
    return base.slice(1).concat(base[0]);
  }

  // 한 장에 넣을 개수: 6→3+3, 5→3+2, 4→2+2, 3→3, 2→2, 1→1
  function splitItems(items){
    var n = items.length, sizes;
    if (n <= 3) sizes = [n];
    else {
      var pc = Math.ceil(n/3), base = Math.floor(n/pc), extra = n % pc;
      sizes = [];
      for (var i = 0; i < pc; i++) sizes.push(base + (i < extra ? 1 : 0));
    }
    var out = [], at = 0;
    for (var k = 0; k < sizes.length; k++){ out.push(items.slice(at, at + sizes[k])); at += sizes[k]; }
    return out;
  }

  // match.js 와 같은 크기 규칙
  //  2줄 이하: 제목·날짜 두 줄, 사진 2.6in   (1.55 ~ 7.05)
  //  3줄     : 제목+날짜 한 줄, 사진 1.9in   (1.10 ~ 7.10)
  function layoutFor(n){
    if (n >= 3) return {compact: true,  PH: 1.9, GAP: 0.15, TOP: 1.10, rows: 3, cW: 1.4,  cH: 0.6};
    return            {compact: false, PH: 2.6, GAP: 0.30, TOP: 1.55, rows: 2, cW: 1.55, cH: 0.95};
  }

  // 사진 틀 + 사진 한 칸
  function drawPhoto(pres, s, img, x, y, PH){
    var inset = PH*0.05, imgS = PH - 2*inset;
    s.addShape(pres.ShapeType.roundRect, {x: x, y: y, w: PH, h: PH, rectRadius: PH*0.09, fill: {color: "FFFFFF"}, line: {color: "D6D9DC", width: 2}});
    s.addImage({data: img, x: x + inset, y: y + inset, w: imgS, h: imgS});
  }

  function drawDot(pres, s, x, cy, DOT){
    s.addShape(pres.ShapeType.ellipse, {x: x, y: cy - DOT/2, w: DOT, h: DOT, fill: {color: "000000"}, line: {color: "000000", width: 0.5}});
  }

  root.WS.matchpic = async function(pres, days, h){
    var W = h.W, M = 0.45, DOT = 0.25;
    var TITLE = "오늘의 급식 · 같은 그림을 이어요";

    for (var di = 0; di < days.length; di++){
      var d = days[di], a = h.slotsOf(d), items = [];

      // 사진이 있는 메뉴만 모음(사진은 한 번만 불러 왼쪽·오른쪽에 같이 씀)
      for (var k = 0; k < KEYS.length; k++){
        var name = a[KEYS[k]];
        if (!name) continue;
        var url = h.photoURL(name);
        if (!url) continue;
        try {
          var img = await h.softPhoto(url, 1, 1);   // 정사각형(크기는 비율만 씀)
          if (img) items.push({name: name, img: img});
        } catch (e) { /* 사진을 못 불러오면 뺌 */ }
      }
      if (!items.length) continue;
      var pages = splitItems(items);

      for (var pi = 0; pi < pages.length; pi++){
        var grp = pages[pi], n = grp.length;
        var L = layoutFor(n), PH = L.PH;
        var leftX = M;
        var dotLX = leftX + PH + 0.12;
        var rightX = W - M - PH;
        var dotRX = rightX - 0.12 - DOT;

        var s = pres.addSlide();
        s.background = {color: "FFFFFF"};

        // 선생님 확인 칸(오른쪽 위)
        var cW = L.cW, cH = L.cH, cX = W - M - cW, cY = 0.4;
        s.addShape(pres.ShapeType.roundRect, {x: cX, y: cY, w: cW, h: cH, rectRadius: 0.08, fill: {color: "FFFFFF"}, line: {color: "9AA0A6", width: 1.25, dashType: "dash"}});
        s.addText("선생님 확인", {x: cX, y: cY + 0.05, w: cW, h: 0.24, fontFace: h.FONT, fontSize: 11, color: "80868B", align: "center", valign: "middle", margin: 0, isTextBox: true});

        // 머리글
        var dateTxt = h.dayLabel(d.ymd) + (pages.length > 1 ? "  (" + (pi + 1) + "/" + pages.length + ")" : "");
        var headW = cX - 0.2 - M;
        if (L.compact){
          s.addText([
            {text: TITLE, options: {fontFace: h.FONT, fontSize: 24, color: "333333"}},
            {text: "   " + dateTxt, options: {fontFace: h.FONT, fontSize: 18, color: "666666"}}
          ], {x: M, y: 0.4, w: headW, h: 0.6, align: "left", valign: "middle", margin: 0, wrap: false, isTextBox: true});
        } else {
          s.addText(TITLE, {x: M, y: 0.4, w: headW, h: 0.6, fontFace: h.FONT, fontSize: 30, color: "333333", align: "left", valign: "middle", margin: 0, isTextBox: true});
          s.addText(dateTxt, {x: M, y: 1.0, w: headW, h: 0.38, fontFace: h.FONT, fontSize: 20, color: "666666", align: "left", valign: "middle", margin: 0, isTextBox: true});
        }

        // 줄이 자리 수보다 적으면 세로 가운데로
        var full = L.rows*PH + (L.rows - 1)*L.GAP;
        var blockH = n*PH + (n - 1)*L.GAP;
        var y0 = L.TOP + (full - blockH)/2;
        var order = derange(n);

        for (var r = 0; r < n; r++){
          var y = y0 + r*(PH + L.GAP), cy = y + PH/2;
          var left = grp[r], right = grp[order[r]];

          // 왼쪽: 사진 + 오른쪽 점
          drawPhoto(pres, s, left.img, leftX, y, PH);
          drawDot(pres, s, dotLX, cy, DOT);

          // 오른쪽: 섞은 순서의 같은 사진 + 왼쪽 점
          drawPhoto(pres, s, right.img, rightX, y, PH);
          drawDot(pres, s, dotRX, cy, DOT);
        }
      }
    }
  };
})();
