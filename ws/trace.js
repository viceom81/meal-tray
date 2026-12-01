// 크게 따라쓰기 학습지 — 하루 메뉴를 한 장에 2개씩(사진 + 따라쓰기 글씨 + 빈 쓰기 칸)
// 사용: await WS.trace(pres, days, h)
//   h: {W, H, FONT, slotsOf, dayLabel, photoURL, softPhoto, toDataURL}
window.WS = window.WS || {};
(function(){
  var ORDER = ["rice", "soup", "s1", "s2", "s3", "s4"];
  var M = 0.45;            // 바깥 여백(in)
  var HEAD_Y = 0.42, HEAD_H = 0.8;
  var PHOTO = 2.6;         // 사진 한 변(in)
  var GAP_PR = 0.3;        // 사진과 글자 사이
  var BAND = 1.25;         // 따라쓰기 줄 / 쓰기 줄 높이
  var BAND_GAP = 0.1;
  var GRID_MIN = 0.66;     // 원고지 칸 최소 크기(이보다 작아지면 긴 칸 하나)
  var MAX_PT = 72, MIN_PT = 44;

  function chars(s){ return Array.from(String(s || "")); }

  // 따라쓰기 글씨 옵션(매번 새 객체)
  function traceOpt(h, x, y, w, hh, pt, extra){
    var o = {x:x, y:y, w:w, h:hh, align:"center", valign:"middle", fontFace:h.FONT, fontSize:pt, bold:true,
      color:"FFFFFF", outline:{color:"000000", size:1}, margin:0, isTextBox:true, wrap:false};
    if (extra) for (var k in extra) o[k] = extra[k];
    return o;
  }

  async function addPhoto(s, pres, h, name, x, y){
    var url = h.photoURL(name), data = null;
    if (url){
      try { data = await h.softPhoto(url, PHOTO, PHOTO); }
      catch(e){ try { data = await h.toDataURL(url); } catch(e2){ data = null; } }
    }
    if (data){
      s.addImage({data:data, x:x, y:y, w:PHOTO, h:PHOTO});
    } else {
      s.addText("사진\n준비 중", {shape:pres.ShapeType.roundRect, rectRadius:0.15, x:x, y:y, w:PHOTO, h:PHOTO,
        fill:{color:"EFEFEF"}, line:{color:"D9D9D9", width:1.5}, align:"center", valign:"middle",
        fontFace:h.FONT, fontSize:28, color:"9A9A9A", margin:0, isTextBox:true});
    }
  }

  // 메뉴 한 줄: 사진 + (따라쓰기 줄 / 빈 쓰기 줄)
  async function addRow(s, pres, h, name, top){
    await addPhoto(s, pres, h, name, M, top);
    var rx = M + PHOTO + GAP_PR, rw = h.W - M - rx;
    var ch = chars(name), n = Math.max(ch.length, 1);
    var cell = Math.min(BAND, rw / n);
    var y1 = top, y2 = top + BAND + BAND_GAP + (PHOTO - 2*BAND - BAND_GAP);   // 아랫줄은 사진 아래 끝에 맞춤

    if (cell >= GRID_MIN){
      // 원고지형: 글자마다 정사각형 칸, 윗줄 글자를 칸 가운데에 하나씩 놓아 아랫칸과 줄을 맞춤
      var gx = rx + (rw - cell*n)/2;
      var pt = Math.round(Math.max(MIN_PT, Math.min(MAX_PT, cell*72*0.86)));
      var cy1 = y1 + (BAND - cell)/2, cy2 = y2 + (BAND - cell)/2;
      for (var i = 0; i < n; i++){
        var cx = gx + i*cell;
        s.addShape(pres.ShapeType.rect, {x:cx, y:cy1, w:cell, h:cell, fill:{color:"F7F7F7"}, line:{color:"D0D0D0", width:1, dashType:"dash"}});
        s.addShape(pres.ShapeType.rect, {x:cx, y:cy2, w:cell, h:cell, fill:{color:"FFFFFF"}, line:{color:"B8B8B8", width:1.5, dashType:"dash"}});
        // 칸 가운데 십자 안내선(아주 연하게)
        s.addShape(pres.ShapeType.line, {x:cx + cell/2, y:cy2 + 0.06, w:0, h:cell - 0.12, line:{color:"E6E6E6", width:0.75, dashType:"sysDot"}});
        s.addShape(pres.ShapeType.line, {x:cx + 0.06, y:cy2 + cell/2, w:cell - 0.12, h:0, line:{color:"E6E6E6", width:0.75, dashType:"sysDot"}});
        if (ch[i] && ch[i].trim()) s.addText(ch[i], traceOpt(h, cx, cy1, cell, cell, pt));
      }
    } else {
      // 아주 긴 이름: 두 줄 따라쓰기 + 긴 점선 칸 하나(가운데 안내선)
      var half = Math.ceil(n/2);
      var lines = [ch.slice(0, half).join(""), ch.slice(half).join("")];
      var pt2 = Math.floor(Math.min(MIN_PT, rw*72/(half*1.08)));
      var bh = BAND + BAND_GAP/2;
      s.addText(lines.join("\n"), traceOpt(h, rx, y1, rw, bh, pt2, {wrap:true, lineSpacing:Math.round(pt2*1.08)}));
      var by = y1 + bh + BAND_GAP/2, bh2 = top + PHOTO - by;
      s.addShape(pres.ShapeType.rect, {x:rx, y:by, w:rw, h:bh2, fill:{color:"FFFFFF"}, line:{color:"B8B8B8", width:1.5, dashType:"dash"}});
      s.addShape(pres.ShapeType.line, {x:rx + 0.1, y:by + bh2/2, w:rw - 0.2, h:0, line:{color:"E0E0E0", width:1, dashType:"sysDot"}});
    }
  }

  function addHeader(s, pres, h, ymd, page, pages){
    s.addText("오늘의 급식 · 따라 써요", {x:M, y:HEAD_Y, w:5.0, h:HEAD_H, align:"left", valign:"middle",
      fontFace:h.FONT, fontSize:30, bold:true, color:"222222", margin:0, isTextBox:true, wrap:false});
    var date = h.dayLabel(ymd) + (pages > 1 ? "  (" + page + "/" + pages + ")" : "");
    s.addText(date, {x:5.5, y:HEAD_Y, w:3.25, h:HEAD_H, align:"left", valign:"middle",
      fontFace:h.FONT, fontSize:22, color:"444444", margin:0, isTextBox:true, wrap:false});
    // 선생님 확인 칸
    var tw = 1.4, tx = h.W - M - tw;
    s.addShape(pres.ShapeType.roundRect, {x:tx, y:HEAD_Y, w:tw, h:HEAD_H, rectRadius:0.08, fill:{color:"FFFFFF"}, line:{color:"A6A6A6", width:1.25, dashType:"dash"}});
    s.addText("선생님 확인", {x:tx, y:HEAD_Y + 0.04, w:tw, h:0.28, align:"center", valign:"top",
      fontFace:h.FONT, fontSize:12, color:"8C8C8C", margin:0, isTextBox:true, wrap:false});
    // 구분선
    s.addShape(pres.ShapeType.line, {x:M, y:HEAD_Y + HEAD_H + 0.13, w:h.W - 2*M, h:0, line:{color:"CCCCCC", width:1.5}});
  }

  WS.trace = async function(pres, days, h){
    var top0 = HEAD_Y + HEAD_H + 0.33;                    // 첫 줄 위쪽
    var rowGap = (h.H - M - top0) - 2*PHOTO;               // 두 줄 사이(남는 높이)
    for (var di = 0; di < (days || []).length; di++){
      var d = days[di], a = h.slotsOf(d) || {};
      var names = ORDER.map(function(k){ return a[k]; }).filter(function(v){ return v && String(v).trim(); });
      var pages = Math.ceil(names.length / 2);
      for (var p = 0; p < pages; p++){
        var s = pres.addSlide();
        s.background = {color:"FFFFFF"};
        addHeader(s, pres, h, d.ymd, p + 1, pages);
        var pair = names.slice(p*2, p*2 + 2);
        for (var r = 0; r < pair.length; r++){
          await addRow(s, pres, h, String(pair[r]).trim(), top0 + r*(PHOTO + rowGap));
        }
      }
    }
  };
})();
