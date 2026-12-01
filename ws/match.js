/* 선 긋기 학습지: 사진(왼쪽) ↔ 메뉴 이름(오른쪽, 섞은 순서)
   하루 메뉴를 2~3개씩 나눠 한 슬라이드에(1개만 남는 장 없음). 브라우저 전역 WS.match 로 등록. */
(function(){
  var root = (typeof window !== "undefined") ? window : globalThis;
  root.WS = root.WS || {};

  var NAME_FONT = "08서울남산체 B";
  var KEYS = ["rice","soup","s1","s2","s3","s4"];

  // 같은 순서가 나오지 않도록 섞기(모든 항목이 원래 줄과 다른 줄로 가게)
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
    return idx.slice(1).concat(idx[0]);
  }

  // 이름 글자 크기: 한 줄에 28pt 이상이면 한 줄, 아니면 두 줄로 나눔. 칸 높이도 넘지 않게.
  function fitName(name, wIn, hIn, base){
    var ch = Array.from(name), n = ch.length;
    var one = wIn*72/(n*1.08);
    var lines, pt;
    if (one >= 28 || n <= 4){ lines = [name]; pt = Math.min(base, one); }
    else {
      var half = Math.ceil(n/2);
      lines = [ch.slice(0, half).join(""), ch.slice(half).join("")];
      pt = Math.min(base, wIn*72/(half*1.08));
    }
    pt = Math.min(pt, hIn*72/(lines.length*1.25));
    return {text: lines.join("\n"), pt: Math.max(14, Math.floor(pt))};
  }

  // 한 장에 넣을 개수: 6→3+3, 5→3+2, 4→2+2, 3→3, 2→2, 1→1 (한 장에 1개만 남지 않게)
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

  // 한 장의 줄 수에 따른 배치(인치). 슬라이드 10.833 x 7.5, 여백 0.45 / 아래 0.4 이상
  //  2줄 이하: 제목·날짜 두 줄, 사진 2.6in   (1.55 ~ 7.05)
  //  3줄     : 제목+날짜 한 줄, 사진 1.9in   (1.10 ~ 7.10)
  function layoutFor(n){
    if (n >= 3) return {compact: true,  PH: 1.9, GAP: 0.15, TOP: 1.10, rows: 3, nameBase: 40, cW: 1.4,  cH: 0.6,  boxW: 4.3};
    return            {compact: false, PH: 2.6, GAP: 0.30, TOP: 1.55, rows: 2, nameBase: 48, cW: 1.55, cH: 0.95, boxW: 4.4};
  }

  root.WS.match = async function(pres, days, h){
    var W = h.W, M = 0.45, DOT = 0.25;
    var TITLE = "오늘의 급식 · 그림과 글자 잇기";

    for (var di = 0; di < days.length; di++){
      var d = days[di], a = h.slotsOf(d), items = [];
      for (var k = 0; k < KEYS.length; k++) if (a[KEYS[k]]) items.push(a[KEYS[k]]);
      if (!items.length) continue;
      var pages = splitItems(items);

      for (var pi = 0; pi < pages.length; pi++){
        var grp = pages[pi], n = grp.length;
        var L = layoutFor(n), PH = L.PH;
        var photoX = M;
        var dotLX = photoX + PH + 0.12;
        var boxW = L.boxW, boxH = PH;
        var boxX = W - M - boxW;
        var dotRX = boxX - 0.12 - DOT;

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
          // 제목과 날짜를 한 줄로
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
        var inset = PH*0.05, imgS = PH - 2*inset;

        for (var r = 0; r < n; r++){
          var y = y0 + r*(PH + L.GAP), cy = y + PH/2;
          var name = grp[r];

          // 왼쪽: 사진(둥근 틀 + 부드러운 가장자리 사진)
          s.addShape(pres.ShapeType.roundRect, {x: photoX, y: y, w: PH, h: PH, rectRadius: PH*0.09, fill: {color: "FFFFFF"}, line: {color: "D6D9DC", width: 2}});
          var url = h.photoURL(name), img = null;
          if (url){ try { img = await h.softPhoto(url, imgS, imgS); } catch (e) { img = null; } }
          if (img){
            s.addImage({data: img, x: photoX + inset, y: y + inset, w: imgS, h: imgS});
          } else {
            s.addText("사진\n준비 중", {shape: pres.ShapeType.roundRect, rectRadius: PH*0.07, x: photoX + inset, y: y + inset, w: imgS, h: imgS, fill: {color: "EEEFF1"}, line: {color: "EEEFF1", width: 0.5}, fontFace: h.FONT, fontSize: Math.round(PH*12), color: "9AA0A6", align: "center", valign: "middle", margin: 0, isTextBox: true});
          }
          s.addShape(pres.ShapeType.ellipse, {x: dotLX, y: cy - DOT/2, w: DOT, h: DOT, fill: {color: "000000"}, line: {color: "000000", width: 0.5}});

          // 오른쪽: 섞은 순서의 이름(칸 높이 = 사진 높이)
          var nm = grp[order[r]];
          var f = fitName(nm, boxW - 0.4, boxH - 0.3, L.nameBase);
          s.addText(f.text, {shape: pres.ShapeType.roundRect, rectRadius: PH*0.08, x: boxX, y: y, w: boxW, h: boxH, fill: {color: "F2F2F2"}, line: {color: "D6D9DC", width: 3}, fontFace: NAME_FONT, fontSize: f.pt, bold: true, color: "FFFFFF", outline: {color: "000000", size: 1}, align: "center", valign: "middle", margin: 0, lineSpacingMultiple: 0.95, isTextBox: true});
          s.addShape(pres.ShapeType.ellipse, {x: dotRX, y: cy - DOT/2, w: DOT, h: DOT, fill: {color: "000000"}, line: {color: "000000", width: 0.5}});
        }
      }
    }
  };
})();
