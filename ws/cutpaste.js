// 오려 붙이기 학습지: 하루에 '붙이는 판'(빈 식판) 1장 + '오리는 종이' 1~2장
// 사용: await WS.cutpaste(pres, days, h)
window.WS = window.WS || {};
(function(){
  var ORDER = ["s1","s2","s3","s4","rice","soup"];
  // ── 크기 규칙(고정 양식): 오린 조각은 붙임판 '붙이는 칸' 안에 들어가고, 이름표(따라 쓰는 칸)를 침범하지 않는다 ──
  // 붙이는 칸: 가로 = p.x+SIDE ~ p.x+p.w-SIDE, 세로 = p.y+SIDE ~ (그 칸 이름표의 실제 top - LABEL_GAP)
  //   이름표 top은 붙임판에 실제 그리는 것과 같은 계산(h.fit, 두 줄이면 pt*1.25/72만큼 위로 늘림)
  //   다른 칸의 이름표가 가로로 걸치면 그쪽 변을 이름표에서 LABEL_GAP만큼 떨어지게 줄임
  var SIDE = 0.15;        // 사진 칸 가장자리에서 붙이는 칸까지(위·좌·우)
  var LABEL_GAP = 0.12;   // 붙이는 칸과 이름표 사이 최소 간격
  var MIN_PASTE_H = 0.6;  // 붙이는 칸 최소 높이 — 모자라면 이름표 글자를 줄임
  var MIN_LABEL_PT = 22;  // 이름표 글자 최소 크기
  var CUT = 0.08;         // 오리는 종이: 사진 = 붙이는 칸에서 사방 CUT 작게, 가위선 = 사진 바깥 CUT(= 붙이는 칸 크기)
  var MARGIN = 0.3;       // 종이 가장자리 여백
  var GAP = 0.25;         // 오리는 조각 사이 최소 간격(가위선 바깥끼리)
  var EPS = 1e-6;

  function fontOf(h){
    if (typeof h.FONT === "function") return h.FONT("08서울남산체 B");
    return h.FONT || "08서울남산체 B";
  }
  // 날짜로 정해지는 섞기(같은 날은 늘 같은 배치)
  function rng(seed){
    var a = (seed >>> 0) || 1;
    return function(){
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rnd){
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--){ var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  // 주어진 순서대로 줄 채우기. 들어가면 위치 목록, 안 들어가면 null
  function pack(items, area){
    var rows = [], row = [], rw = 0;
    for (var i = 0; i < items.length; i++){
      var it = items[i];
      if (it.bw > area.w || it.bh > area.h) return null;
      var need = row.length ? rw + GAP + it.bw : it.bw;
      if (row.length && need > area.w){ rows.push(row); row = []; rw = 0; need = it.bw; }
      row.push(it); rw = need;
    }
    if (row.length) rows.push(row);
    var sumH = 0;
    rows.forEach(function(r){ r.h = Math.max.apply(null, r.map(function(x){ return x.bh; })); sumH += r.h; });
    if (sumH + GAP * (rows.length - 1) > area.h + 1e-6) return null;
    var vg = Math.max(GAP, (area.h - sumH) / (rows.length + 1));
    var y = area.y + (area.h - sumH - vg * (rows.length - 1)) / 2;
    var out = [];
    rows.forEach(function(r){
      var sw = r.reduce(function(s, x){ return s + x.bw; }, 0);
      var hg = Math.max(GAP, (area.w - sw) / (r.length + 1));
      var x = area.x + (area.w - sw - hg * (r.length - 1)) / 2;
      r.forEach(function(it){
        out.push({it: it, x: x, y: y + (r.h - it.bh) / 2});
        x += it.bw + hg;
      });
      y += r.h + vg;
    });
    return out;
  }
  function layout(items, area, rnd){
    for (var t = 0; t < 300; t++){
      var p = pack(shuffle(items, rnd), area);
      if (p) return p;
    }
    return null;
  }

  // 이름표 상자: 붙임판에 그리는 것과 같은 계산. pt를 주면 그 크기로(줄 나눔은 h.fit 그대로)
  function labelBox(h, sl, name, pt){
    var f = h.fit(name, sl.l[2], sl.base);
    var usePt = (pt == null) ? f.pt : pt;
    var x = sl.l[0], y = sl.l[1], w = sl.l[2], hh = sl.l[3];
    if (f.lines.length > 1){ var g = usePt * 1.25 / 72; y -= g; hh += g; }
    return {x: x, y: y, w: w, h: hh, pt: usePt, lines: f.lines};
  }
  // 하루치 칸 계산: {k: {name, label, paste}} — 붙임판·오리는 종이가 같은 값을 씀
  function geometry(h, a){
    var G = {};
    ORDER.forEach(function(k){
      var sl = h.SLOTS[k], name = a[k];
      if (!sl || !name) return;
      var lb = labelBox(h, sl, name);
      var top = sl.p[1] + SIDE;
      // 붙이는 칸 높이가 MIN_PASTE_H보다 작으면 이름표 글자를 1pt씩 줄임(최소 MIN_LABEL_PT)
      var pt = Math.ceil(lb.pt) - 1;
      while (lb.y - LABEL_GAP - top < MIN_PASTE_H - EPS && pt >= MIN_LABEL_PT){
        lb = labelBox(h, sl, name, pt); pt--;
      }
      G[k] = {name: name, label: lb, paste: {x: sl.p[0] + SIDE, y: top, w: sl.p[2] - 2 * SIDE, h: lb.y - LABEL_GAP - top}};
    });
    // 다른 칸 이름표와도 LABEL_GAP 이상 떨어지게(가로로만 줄임)
    Object.keys(G).forEach(function(k){
      var P = G[k].paste;
      Object.keys(G).forEach(function(j){
        if (j === k) return;
        var L = G[j].label;
        var lx0 = L.x - LABEL_GAP, lx1 = L.x + L.w + LABEL_GAP, ly0 = L.y - LABEL_GAP, ly1 = L.y + L.h + LABEL_GAP;
        if (P.x < lx1 && P.x + P.w > lx0 && P.y < ly1 && P.y + P.h > ly0){
          if (L.x + L.w / 2 > P.x + P.w / 2){ P.w = lx0 - P.x; }
          else { var r = P.x + P.w; P.x = lx1; P.w = r - P.x; }
        }
      });
    });
    return G;
  }

  function addHeader(s, h, title, sub){
    var F = fontOf(h), W = h.W;
    s.addText("✂", {x: MARGIN, y: 0.3, w: 0.55, h: 0.6, align: "center", valign: "middle", fontSize: 28, color: "555555", isTextBox: true, margin: 0});
    s.addText(title, {x: MARGIN + 0.6, y: 0.3, w: 5.6, h: 0.6, align: "left", valign: "middle", fontFace: F, fontSize: 30, bold: true, color: "333333", isTextBox: true, margin: 0});
    s.addText(sub, {x: W - MARGIN - 4.2, y: 0.3, w: 4.2, h: 0.6, align: "right", valign: "middle", fontFace: F, fontSize: 24, bold: true, color: "333333", isTextBox: true, margin: 0});
  }

  // 종류: h.set = "basic"(기본) | "bw"(흑백) | "small"(작은 그림). 기본값은 기본 — 기존 동작 그대로.
  // small: opts.samples = {칸: 견본 그림 dataURL}, h.hideLabels = true 이면 이름표 글자를 비워 둠
  var NOTE = "";
  var SAMPLE_W = 0.42, SAMPLE_H = 0.52, SAMPLE_PAD = 0.08;   // 견본 그림 상자 = 붙이는 칸의 42%×52%, 왼쪽 위 모서리
  async function pasteBoard(pres, h, d, a, bg, opts){
    opts = opts || {};
    var set = h.set || "basic", bw = set === "bw", small = set === "small";
    var F = fontOf(h);
    var s = pres.addSlide(); if (NOTE) s.addNotes(NOTE + " — 앞장(식판)");
    if (bg) s.addImage({data: bg, x: 0, y: 0, w: h.W, h: h.H});
    s.addShape(pres.ShapeType.rect, {x: 0.18, y: 0.16, w: 4.18, h: 0.77, fill: {type: "none"}, line: {color: "C4C8CC", width: 1.5, dashType: "dash"}});
    s.addText(h.dayLabel(d.ymd), {x: 0.18, y: 0.16, w: 4.18, h: 0.77, align: "center", valign: "middle", fontFace: F, fontSize: 36, bold: true, color: "FFFFFF", outline: {color: "000000", size: 1}, isTextBox: true, margin: 0});
    var G = geometry(h, a);
    ORDER.forEach(function(k){
      var g = G[k];
      if (!g) return;
      var P = g.paste, L = g.label;
      // 붙이는 칸(점선) — 이름표와 LABEL_GAP 이상 떨어져 있음
      s.addShape(pres.ShapeType.rect, {x: P.x, y: P.y, w: P.w, h: P.h, fill: {type: "none"}, line: {color: bw ? "444444" : "999999", width: bw ? 1.75 : 1.5, dashType: "dash"}});
      // '여기에 붙여요'는 붙이는 칸 가운데, 은색 식판 위에서도 읽히도록 반투명 흰 바탕
      var th = Math.min(0.36, P.h - 0.1), tw = Math.min(1.6, P.w - 0.1);
      var ty = P.y + (P.h - th) / 2;
      if (small){ ty = P.y + P.h - th - 0.08; }   // 작은 그림: 견본이 위쪽, 안내 글은 아래쪽
      s.addText("여기에 붙여요", {shape: pres.ShapeType.roundRect, rectRadius: 0.18, x: P.x + (P.w - tw) / 2, y: ty, w: tw, h: th, fill: {color: "FFFFFF", transparency: 20}, line: {type: "none"}, align: "center", valign: "middle", fontFace: F, fontSize: 14, color: bw ? "555555" : "999999", isTextBox: true, margin: 0});
      if (small && opts.samples && opts.samples[k]){
        var sm = opts.samples[k];
        s.addShape(pres.ShapeType.roundRect, {rectRadius: 0.1, x: P.x + SAMPLE_PAD, y: P.y + SAMPLE_PAD, w: sm.bw, h: sm.bh, fill: {color: "FFFFFF", transparency: 10}, line: {color: "999999", width: 1}});
        s.addImage({data: sm.data, x: P.x + SAMPLE_PAD + 0.04, y: P.y + SAMPLE_PAD + 0.04, w: sm.bw - 0.08, h: sm.bh - 0.08});
      }
      // 이름표(따라 쓰는 칸) — 원래 위치·스타일
      s.addText((small && h.hideLabels) ? "" : L.lines.join("\n"), {shape: pres.ShapeType.roundRect, rectRadius: 0.12, x: L.x, y: L.y, w: L.w, h: L.h, fill: {color: bw ? "FFFFFF" : "F2F2F2"}, line: {color: bw ? "555555" : "D6D9DC", width: bw ? 2 : 3}, align: "center", valign: "middle", fontFace: F, fontSize: Math.round(L.pt), bold: true, color: "FFFFFF", outline: {color: "000000", size: 1}, margin: 0, lineSpacingMultiple: 0.95, isTextBox: true});
    });
    return G;
  }

  async function cutSheet(pres, h, d, placed, sub){
    var F = fontOf(h);
    var s = pres.addSlide(); if (NOTE) s.addNotes(NOTE + " — 뒷장(오리는 종이)");
    addHeader(s, h, "오려서 식판에 붙여요", sub);
    for (var i = 0; i < placed.length; i++){
      var it = placed[i].it, bx = placed[i].x, by = placed[i].y;
      var x = bx + CUT, y = by + CUT;
      var url = h.photoURL(it.name), img = null;
      if (url){ try{ img = await h.softPhoto(url, it.w, it.h); if (h.set === "bw") img = await WS.sets.bwFood(img, /(^|\/)photos_food\//.test(url)); }catch(e){ img = null; } }
      if (img){
        s.addImage({data: img, x: x, y: y, w: it.w, h: it.h});
      } else {
        s.addShape(pres.ShapeType.rect, {x: x, y: y, w: it.w, h: it.h, fill: {color: "EEEEEE"}, line: {type: "none"}});
        s.addText("사진 준비 중", {x: x, y: y, w: it.w, h: it.h, align: "center", valign: "middle", fontFace: F, fontSize: 16, color: "999999", isTextBox: true, margin: 0});
      }
      s.addShape(pres.ShapeType.rect, {x: bx, y: by, w: it.bw, h: it.bh, fill: {type: "none"}, line: {color: "000000", width: 1.25, dashType: "dash"}});
    }
  }

  function F0(h){ return fontOf(h); }
  WS.cutpasteGeometry = geometry; // 확인용
  // 독립된 학습지 종류 3개: cutpaste(기본, 기존 그대로) / cutpastebw(흑백) / cutpastesmall(작은 그림)
  // 흑백·작은 그림은 앞장+뒷장이 양면 한 장이 되도록 쪽수를 맞추고, 쪽 메모에 이름을 적는다.
  var SET_NAMES = {basic: "빈 급식판에 오려 붙이기", bw: "빈 급식판에 오려 붙이기 (흑백)", small: "빈 급식판에 오려 붙이기 (작은 그림)"};
  function make(set){
    return async function(pres, days, h){
      var bg = null;
      try{ bg = (set === "bw" && window.WS && WS.sets) ? await WS.sets.bwBackground(h.BG) : await h.toDataURL(h.BG); }catch(e){ bg = null; }
      var memo = {};
      var soft = function(u, w, hh){ var k = u + "|" + w.toFixed(3) + "|" + hh.toFixed(3); return memo[k] || (memo[k] = h.softPhoto(u, w, hh).then(function(d){ return shrink(d, w); })); };
      var h2 = Object.assign({}, h, {set: set});
      if (set !== "basic") h2.softPhoto = soft;   // 기본은 기존 그대로, 새 종류만 파일 크기를 줄임
      for (var di = 0; di < days.length; di++) await buildDay(pres, [days[di]], h2, bg);
    };
  }
  // 파일 크기 줄이기: 그림을 인쇄 크기(약 170dpi)에 맞게 줄임(새 종류만)
  function shrink(dataURL, wIn){
    return new Promise(function(res){
      var im = new Image();
      im.onload = function(){
        var tw = Math.min(im.naturalWidth, Math.max(100, Math.round(wIn * 170)));
        if (tw >= im.naturalWidth){ res(dataURL); return; }
        var th = Math.round(im.naturalHeight * tw / im.naturalWidth);
        var c = document.createElement("canvas"); c.width = tw; c.height = th;
        var x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, tw, th);
        res(c.toDataURL("image/png"));
      };
      im.onerror = function(){ res(dataURL); };
      im.src = dataURL;
    });
  }
  WS.cutpaste = make("basic");
  WS.cutpastebw = make("bw");
  WS.cutpastesmall = make("small");
  async function buildDay(pres, days, h, bg){
    var setName = h.set || "basic", pad = setName !== "basic";
    NOTE = pad ? SET_NAMES[setName] : "";
    var area = {x: MARGIN, y: 1.1, w: h.W - 2 * MARGIN, h: h.H - MARGIN - 1.1};
    for (var di = 0; di < days.length; di++){
      var d = days[di], a = h.slotsOf(d);
      var items = [];
      var G = geometry(h, a);
      ORDER.forEach(function(k){
        var g = G[k];
        if (!g) return;
        var P = g.paste;
        // 가위선 상자 = 붙이는 칸 크기, 사진 = 그보다 사방 CUT 작게
        var it = {k: k, name: g.name, w: P.w - 2 * CUT, h: P.h - 2 * CUT, bw: P.w, bh: P.h, big: (k === "rice" || k === "soup")};
        // 보장: 오린 조각(가위선 상자) ≤ 붙이는 칸
        if (it.bw > P.w + EPS || it.bh > P.h + EPS || it.w <= 0 || it.h <= 0) throw new Error("cutpaste: 조각 크기 오류 " + k);
        items.push(it);
      });
      if (!items.length) continue;
      var samples = null;
      if (setName === "small"){
        samples = {};
        for (var si = 0; si < items.length; si++){
          var itm = items[si], pb = G[itm.k].paste, url2 = h.photoURL(itm.name);
          if (!url2) continue;
          var bw0 = pb.w * SAMPLE_W, bh0 = pb.h * SAMPLE_H;
          try{ samples[itm.k] = {data: await h.softPhoto(url2, bw0, bh0), bw: bw0, bh: bh0}; }catch(e){}
        }
      }
      await pasteBoard(pres, h, d, a, bg, {samples: samples});
      var made = 1;
      var rnd = rng(parseInt(d.ymd, 10) || 7);
      var label = h.dayLabel(d.ymd);
      var one = layout(items, area, rnd);
      if (one){
        await cutSheet(pres, h, d, one, label); made++;
      } else {
        var groups = [items.filter(function(x){ return x.big; }), items.filter(function(x){ return !x.big; })].filter(function(g){ return g.length; });
        for (var gi = 0; gi < groups.length; gi++){
          var p = layout(groups[gi], area, rnd);
          if (!p) continue;
          await cutSheet(pres, h, d, p, label + (groups.length > 1 ? "  (" + (gi + 1) + "/" + groups.length + ")" : "")); made++;
        }
      }
      // 앞장(식판) 1쪽 + 뒷장(오리는 종이) 1쪽이 한 장의 앞뒤가 되도록, 쪽수가 홀수면 빈 면을 하나 채움
      if (pad && made % 2 === 1){
        var bl = pres.addSlide(); bl.addNotes(NOTE + " (양면 인쇄용 빈 면)");
        bl.addText("(양면 인쇄용 빈 면)", {x: 0, y: h.H - 0.45, w: h.W, h: 0.3, align: "center", valign: "middle", fontFace: F0(h), fontSize: 10, color: "BBBBBB", isTextBox: true, margin: 0});
      }
    }
  }
})();
