/*
 * scene.js — 그림 층(배경판·계절) 교차 전환 + 캔버스 날씨 움직임
 * ------------------------------------------------------------
 * Scene.init()                 준비
 * Scene.set(state, season)     state: clear|mostly_cloudy|cloudy|rain|shower|snow|dust_bad
 *                              season: spring|summer|autumn|winter  (약 1초 교차 전환)
 * Scene.art(x, y)              1600×1000 그림 좌표 → 1920×1080 무대 좌표
 * 움직임 정도: 보통 / 차분(prefers-reduced-motion 또는 ?motion=calm) / 멈춤(?motion=off)
 */
(function (global) {
  'use strict';
  var W = 1920, H = 1080, ART_S = 1.2, ART_OY = -60;
  function V(u) { return global.APP_V ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'v=' + global.APP_V : u; } // 캐시 새로고침
  function F(u) { return global.JMFill ? global.JMFill.src(u) : u; } // 화면이 16:9 보다 넓거나 좁으면 옆·위아래로 이어 그린 그림(js/scene-fill.js)
  function art(x, y) { return { x: x * ART_S, y: y * ART_S + ART_OY }; }

  var PLATE = { clear: 'clear', mostly_cloudy: 'mostly_cloudy', cloudy: 'cloudy', rain: 'rain', shower: 'rain', snow: 'snow', dust_bad: 'dust_bad' };
  var q = new URLSearchParams(global.location.search);
  var motion = q.get('motion') || ((global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'calm' : 'normal');
  var CALM = motion === 'calm', OFF = motion === 'off';
  var DENS = CALM ? 0.35 : 1, SPEED = CALM ? 0.6 : 1;

  var PH = 'day', NIGHTK = 1; // 시간대: dawn | day | sunset | night (밤에는 움직임을 더 부드럽게)
  var OPT = { todPlate: null, nightLights: null, stars: null, sunCenter: null };
  var cv, ctx, q2 = 1, sprites = {}, raf = 0, last = 0, t = 0, running = false;
  var bgLayer, seasonLayer, curPlate = null, curSeasonImg = null;
  var systems = []; // {kind, a, target, update(dt), draw()}

  function loadSprite(name) {
    var im = new Image(); im.decoding = 'async'; im.src = V('img/sprites/' + name + '.png'); sprites[name] = im; return im;
  }
  function ok(im) { return im && im.complete && im.naturalWidth > 0; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // ===== 그림 층 교차 전환 =====
  // 건물 위 학교 교표(환경 엔진을 끈 ?env=off 일 때의 대비책 — 평소에는 환경 엔진이 배경판 묶음 안에서 그려요)
  function setBgEmblem(plate, phase) {
    var e = OPT.emblem, el = bgLayer && bgLayer.querySelector('.bg-emblem');
    if (!e || !e.rect || !e.tinted) { if (el) el.style.display = 'none'; return; }
    if (!el) { el = document.createElement('span'); el.className = 'bg-emblem'; bgLayer.appendChild(el); }
    var p = art(e.rect.x, e.rect.y);
    el.style.cssText = 'position:absolute;z-index:2;left:' + p.x + 'px;top:' + p.y + 'px;width:' + e.rect.w * ART_S + 'px;height:' + e.rect.h * ART_S + 'px;background:url(' + V(e.tinted.replace('{plate}', plate).replace('{phase}', phase || 'day')) + ') center/100% 100% no-repeat;';
  }
  function swapImg(layer, src, alt, opaque) {
    if (layer._want === V(src)) return; // 이미 이 그림으로 바꾸는 중이거나 바뀐 뒤
    var cur = layer.querySelector('img:not(.out)');
    if (cur && cur.getAttribute('src') === V(src)) { layer._want = V(src); return; }
    layer._want = V(src);
    var im = new Image(); im.alt = alt || ''; im.className = 'out'; im.src = V(src);
    var show = function () {
      layer.appendChild(im);
      requestAnimationFrame(function () { requestAnimationFrame(function () { im.classList.remove('out'); }); });
      // 꽉 찬 배경판은 옛 그림을 끝까지 둔 채 새 그림이 위로 올라와요(둘 다 반투명해지는 순간의 비침·깜빡임이 없게). 투명한 층(계절 나무)은 서로 겹쳐 바꿔요
      [].slice.call(layer.querySelectorAll('img')).forEach(function (o) { if (o === im) return; if (!opaque) o.classList.add('out'); setTimeout(function () { if (o.parentNode) o.parentNode.removeChild(o); }, 1100); });
    };
    if (im.decode) im.decode().then(show, show); else im.onload = show;
  }

  // ===== 입자 시스템 =====
  function sys(kind, make) {
    var s = make(); s.kind = kind; s.a = 0; s.target = 1; return s;
  }

  function cloudSystem(state) {
    var grey = state === 'cloudy' || state === 'rain' || state === 'shower';
    var n = { clear: 2, mostly_cloudy: 4, cloudy: 5, rain: 5, shower: 5, snow: 3, dust_bad: 3 }[state] || 3;
    var alpha = (state === 'dust_bad' ? 0.35 : grey ? 0.75 : 0.85) * (PH === 'night' ? 0.35 : 1);
    var list = [];
    for (var i = 0; i < n; i++) {
      list.push({ x: rnd(-200, W), y: rnd(-55, 25), s: rnd(0.45, 0.7), v: rnd(6, 13) * SPEED * (i % 2 ? 1 : 0.8),
        img: grey ? (i % 3 === 0 ? 'cloud_1' : 'cloud_2') : 'cloud_1' });
    }
    return {
      update: function (dt) { list.forEach(function (c) { c.x += c.v * dt; if (c.x > W + 40) { c.x = -380 * c.s - rnd(0, 200); c.y = rnd(-55, 25); } }); },
      draw: function (a) {
        ctx.globalAlpha = a * alpha;
        list.forEach(function (c) { var im = sprites[c.img]; if (ok(im)) ctx.drawImage(im, c.x, c.y, 380 * c.s, 190 * c.s); });
      }
    };
  }

  function sunSystem(state) { // 해 둘레 빛이 천천히 숨쉬듯 (새벽·노을은 주황, 밤은 달빛)
    var c = OPT.sunCenter || { x: 1420, y: 90 }, p = art(c.x, c.y), dust = state === 'dust_bad', weak = state === 'mostly_cloudy';
    if (PH === 'night') return moonGlow(p, weak);
    var low = PH === 'dawn' || PH === 'sunset';
    return {
      update: function () {},
      draw: function (a) {
        var k = OFF ? 0.5 : 0.5 + 0.5 * Math.sin(t * (2 * Math.PI / 4.5));
        var r = (dust ? 80 : 105) + 18 * k;
        var g = ctx.createRadialGradient(p.x, p.y, 20, p.x, p.y, r * 1.9);
        var col = dust ? '255,190,120' : low ? '255,150,90' : '255,236,150';
        var base = (dust ? 0.22 : weak ? 0.28 : 0.42) * (0.75 + 0.25 * k);
        g.addColorStop(0, 'rgba(' + col + ',' + base + ')');
        g.addColorStop(0.45, 'rgba(' + col + ',' + base * 0.45 + ')');
        g.addColorStop(1, 'rgba(' + col + ',0)');
        ctx.globalAlpha = a; ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = g; ctx.fillRect(p.x - r * 2, p.y - r * 2, r * 4, r * 4);
        if (!dust && !CALM && !low) { // 아주 옅은 햇살 줄기, 느리게 회전
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(t * 0.05);
          ctx.globalAlpha = a * (weak ? 0.06 : 0.1) * (0.6 + 0.4 * k); ctx.fillStyle = '#FFF4C0';
          for (var i = 0; i < 10; i++) { ctx.rotate(Math.PI / 5); ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(r * 2.1, -18); ctx.lineTo(r * 2.1, 18); ctx.lineTo(0, 8); ctx.fill(); }
          ctx.restore();
        }
        ctx.globalCompositeOperation = 'source-over';
      }
    };
  }

  function moonGlow(p, weak) {
    return {
      update: function () {},
      draw: function (a) {
        var k = OFF ? 0.5 : 0.5 + 0.5 * Math.sin(t * (2 * Math.PI / 7)), r = 120 + 10 * k;
        var g = ctx.createRadialGradient(p.x, p.y, 40, p.x, p.y, r);
        g.addColorStop(0, 'rgba(210,225,255,' + (weak ? 0.18 : 0.28) + ')'); g.addColorStop(1, 'rgba(210,225,255,0)');
        ctx.globalAlpha = a; ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
        ctx.globalCompositeOperation = 'source-over';
      }
    };
  }
  function starSystem(state) { // 맑은 밤하늘 별(천천히 반짝, 깜빡이지 않게)
    var n = state === 'clear' ? 46 : 18, list = [];
    for (var i = 0; i < n; i++) {
      var x = rnd(0, W), y = rnd(4, 150);
      if (x > 1560 && y < 140) x = rnd(0, 1500); // 달 근처 비우기
      list.push({ x: x, y: y, r: rnd(1.2, 2.8), ph: rnd(0, 6.28), sp: rnd(0.2, 0.6) });
    }
    return {
      update: function (dt) { list.forEach(function (s) { s.ph += s.sp * dt; }); },
      draw: function (a) {
        ctx.fillStyle = '#FFFBE6';
        list.forEach(function (s) { ctx.globalAlpha = a * (0.55 + 0.35 * Math.sin(s.ph)); ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); });
      }
    };
  }

  // 실시간 환경 엔진(js/env-engine.js)의 강수 세기·바람 → 입자 세기·기울기 (없으면 예전 값)
  function envWind() { // 화면 가로 바람(m/s, + 오른쪽=동쪽: 남향 건물을 앞에서 본다고 가정), 돌풍 출렁임
    var E = global.JM_ENV; if (!E || typeof E.windSpeed !== 'number') return null;
    var wd = (typeof E.windDir === 'number' ? E.windDir : 270) * Math.PI / 180, ws = E.windSpeed, gu = typeof E.gust === 'number' ? Math.max(0, E.gust - ws) : 0;
    return -Math.sin(wd) * (ws + gu * 0.45 * Math.sin(t * 0.9) * Math.sin(t * 0.37 + 1));
  }
  function rainParams(heavy) {
    var E = global.JM_ENV, r = E && typeof E.rainRate === 'number' && E.rainRate > 0 ? E.rainRate : E && typeof E.precipRate === 'number' && E.precipRate > 0 ? E.precipRate : (heavy ? 8 : 2.5);
    var wx = envWind();
    return { k: Math.max(0.22, Math.min(1.25, 0.15 + 0.85 * Math.log(1 + r) / Math.log(13))), // 0.2mm/h 이슬비 ≈0.22 … 10mm/h ≈0.94 … 20mm/h 1.13
      len: 0.5 + 0.5 * Math.min(1, r / 4), v: 0.65 + 0.45 * Math.min(1, r / 8), w: 1.5 + 1.6 * Math.min(1, r / 8),
      slant: wx == null ? 0.18 : Math.max(-0.65, Math.min(0.65, wx / 7)) }; // 빗방울 낙하 약 7m/s
  }
  function rainSystem(heavy) {
    var cap = Math.round(260 * DENS), drops = [], rips = [], P = rainParams(heavy), slant = P.slant, sm = P.slant;
    function drop(init) {
      var spread = Math.abs(slant) * H + 60;
      return { x: slant > 0 ? rnd(-spread, W) : rnd(0, W + spread), y: init ? rnd(-H, H) : rnd(-160, -40), v: rnd(1150, 1550) * SPEED, l: rnd(0.7, 1.15),
        floor: Math.random() < 0.55 ? rnd(905, 1072) : H + 40, o: rnd(0.45, 0.85) };
    }
    for (var i = 0; i < cap; i++) drops.push(drop(true));
    var n = Math.round(cap * P.k / 1.25);
    return {
      update: function (dt) {
        P = rainParams(heavy); n = Math.round(cap * P.k / 1.25);
        sm += (P.slant - sm) * Math.min(1, dt * 1.5); slant = sm; // 바람이 바뀌어도 부드럽게
        for (var i = 0; i < n; i++) {
          var d = drops[i], vy = d.v * P.v;
          d.y += vy * dt; d.x += vy * slant * dt;
          if (d.y > d.floor) {
            if (d.floor < H && rips.length < 70 * DENS * P.k + 6) rips.push({ x: d.x, y: d.floor, r: 2, a: 0.4 + 0.3 * Math.min(1, P.k) });
            drops[i] = drop(false);
          }
        }
        for (var j = rips.length - 1; j >= 0; j--) { var r = rips[j]; r.r += 34 * dt; r.a -= 1.1 * dt; if (r.a <= 0) rips.splice(j, 1); }
      },
      draw: function (a) {
        // 빗줄기: 위는 투명, 아래는 밝은 선(스프라이트보다 칠판에서 잘 보여요)
        ctx.lineCap = 'round'; ctx.lineWidth = P.w;
        for (var i = 0; i < n; i++) {
          var d = drops[i], len = 46 * d.l * P.len, x2 = d.x - len * slant, y2 = d.y - len;
          var g = ctx.createLinearGradient(x2, y2, d.x, d.y);
          g.addColorStop(0, 'rgba(225,238,255,0)'); g.addColorStop(1, 'rgba(235,245,255,0.95)');
          ctx.globalAlpha = a * d.o; ctx.strokeStyle = g;
          ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(d.x, d.y); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(235,245,255,1)'; ctx.lineWidth = 2;
        rips.forEach(function (r) { ctx.globalAlpha = a * r.a; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, Math.PI * 2); ctx.stroke(); });
      }
    };
  }

  function snowSystem(count) { // 실제로 눈이 올 때만(buildSystems 에서 state 'snow')
    var cap = Math.max(1, Math.round(count * 1.3 * DENS)), list = [], drift = 0, gustK = 0;
    function flake(init) {
      var big = Math.random() < 0.35;
      return { x: rnd(-60, W + 60), y: init ? rnd(-H, H) : rnd(-80, -20), v: rnd(45, 95) * SPEED, s: big ? rnd(26, 38) : rnd(12, 20), img: big ? 'snowflake_large' : 'snowflake_small',
        ph: rnd(0, 6.28), sw: rnd(20, 48), f: rnd(0.4, 0.9), rot: rnd(0, 6.28), vr: rnd(-0.6, 0.6), o: rnd(0.7, 1) };
    }
    for (var i = 0; i < cap; i++) list.push(flake(true));
    function active() { // 눈 세기(cm/h): 0.2 ≈ 0.45 … 2cm/h 이상 1.3(가득)
      var E = global.JM_ENV; if (!E || typeof E.snowRate !== 'number') return Math.round(cap / 1.3);
      var r = E.snowRate > 0 ? E.snowRate : 0.6;
      return Math.round(cap * Math.max(0.25, Math.min(1.3, 0.25 + 1.05 * Math.log(1 + r * 3) / Math.log(7))) / 1.3);
    }
    var n = active();
    return {
      update: function (dt) {
        n = active();
        var wx = envWind(); if (wx != null) { drift += (wx * 16 - drift) * Math.min(1, dt); gustK = Math.min(1.2, Math.abs(wx) / 6); } // 4m/s ≈ 64px/s 옆으로
        for (var i = 0; i < n; i++) {
          var p = list[i];
          p.y += p.v * dt; p.x += drift * dt * SPEED; p.ph += p.f * dt * SPEED * (1 + gustK * 0.6); p.rot += p.vr * dt;
          if (p.x > W + 80) p.x -= W + 140; else if (p.x < -80) p.x += W + 140;
          if (p.y > H + 30) list[i] = flake(false);
        }
      },
      draw: function (a) {
        for (var i = 0; i < n; i++) {
          var p = list[i], im = sprites[p.img]; if (!ok(im)) continue;
          ctx.globalAlpha = a * p.o; ctx.save(); ctx.translate(p.x + Math.sin(p.ph) * p.sw * (1 + gustK * 0.5), p.y); ctx.rotate(p.rot);
          ctx.drawImage(im, -p.s / 2, -p.s / 2, p.s, p.s); ctx.restore();
        }
      }
    };
  }

  // 미세먼지: 눈처럼 '떨어지는' 하얀 점이 아니라, 누런 회갈색 작은 알갱이가 땅 가까이 둥둥 떠 있어요
  var DUST_RGB = [150, 120, 82], moteCv = null;
  function dustMote() { // 먼지 알갱이 한 장을 미리 물들여 둬요(스프라이트 색이 무엇이든 회갈색으로)
    if (moteCv) return moteCv;
    var c = document.createElement('canvas'), x = c.getContext('2d'), S = 24, im = sprites.dust_speck;
    c.width = c.height = S;
    if (ok(im)) {
      x.drawImage(im, 0, 0, S, S);
      x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgb(' + DUST_RGB.join(',') + ')'; x.fillRect(0, 0, S, S);
      moteCv = c; // 스프라이트로 만든 것만 보관(아직 안 받았으면 다음에 다시)
    } else {
      var g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
      g.addColorStop(0, 'rgba(' + DUST_RGB.join(',') + ',1)'); g.addColorStop(0.55, 'rgba(' + DUST_RGB.join(',') + ',0.6)'); g.addColorStop(1, 'rgba(' + DUST_RGB.join(',') + ',0)');
      x.fillStyle = g; x.fillRect(0, 0, S, S);
    }
    return c;
  }
  function dustSystem() {
    var n = Math.round(140 * DENS), list = [];
    function groundY() { return H * (1 - Math.pow(Math.random(), 1.7) * 0.9); } // 아래(땅 가까이)일수록 많이
    for (var i = 0; i < n; i++) list.push({ x: rnd(0, W), y: groundY(), vx: rnd(-3, 3), vy: rnd(-1.2, 1.2), s: rnd(4, 9), ph: rnd(0, 6.28), f: rnd(0.15, 0.4), o: rnd(0.3, 0.6) });
    return {
      update: function (dt) { // 떨어지지 않고 제자리 근처에서 천천히 맴돌아요
        list.forEach(function (p) {
          p.ph += dt * p.f; p.x += (p.vx + Math.sin(p.ph) * 3) * dt * SPEED; p.y += (p.vy + Math.cos(p.ph * 0.7) * 2) * dt * SPEED;
          if (p.x < -10) p.x = W + 5; else if (p.x > W + 10) p.x = -5;
          if (p.y < H * 0.08 || p.y > H + 6) p.vy = -p.vy;
        });
      },
      draw: function (a) {
        var k = OFF ? 0.5 : 0.5 + 0.5 * Math.sin(t * (2 * Math.PI / 8));
        var g = ctx.createLinearGradient(0, 0, 0, H), c = DUST_RGB.join(','); // 뿌연 공기: 위는 옅게, 땅 가까이 짙게, 숨쉬듯
        g.addColorStop(0, 'rgba(' + c + ',' + (0.04 + 0.02 * k) + ')'); g.addColorStop(0.6, 'rgba(' + c + ',' + (0.08 + 0.03 * k) + ')'); g.addColorStop(1, 'rgba(' + c + ',' + (0.15 + 0.04 * k) + ')');
        ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        var im = dustMote();
        list.forEach(function (p) { ctx.globalAlpha = a * p.o * (0.75 + 0.25 * Math.sin(p.ph * 1.3)); ctx.drawImage(im, p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); });
      }
    };
  }

  // 계절 입자: 봄 꽃잎, 가을 낙엽(많이) / 여름 반짝임
  // 겨울에는 입자 없음 — 눈송이는 실제로 눈이 올 때만(state 'snow') 그려요. 겨울 느낌은 앙상한 나무·계절 그림이 맡아요.
  function seasonSystem(season, state) {
    var wet = state === 'rain' || state === 'shower' || state === 'snow';
    var tree = art(60, 470); // 왼쪽 나무 근처에서 많이 떨어져요
    if (season === 'spring' || season === 'autumn') {
      var spring = season === 'spring';
      var n = Math.round((spring ? 34 : 24) * DENS * (wet ? 0.4 : 1)), list = [];
      var imgs = spring ? ['cherry_petal_1', 'cherry_petal_2'] : ['leaf_red', 'leaf_orange', 'leaf_yellow'];
      var mk = function (init) {
        var fromTree = Math.random() < 0.6;
        return { x: fromTree ? rnd(tree.x - 80, tree.x + 220) : rnd(0, W), y: init ? rnd(0, H) : (fromTree ? rnd(tree.y - 200, tree.y + 50) : rnd(-60, -20)),
          vx: rnd(18, 60) * SPEED, vy: rnd(spring ? 38 : 55, spring ? 70 : 100) * SPEED, s: spring ? rnd(18, 28) : rnd(26, 40), img: imgs[Math.floor(Math.random() * imgs.length)],
          rot: rnd(0, 6.28), vr: rnd(-1.6, 1.6) * SPEED, ph: rnd(0, 6.28), sw: spring ? rnd(18, 40) : rnd(30, 60), flip: rnd(1.2, 2.4), o: rnd(0.8, 1) };
      };
      for (var i = 0; i < n; i++) list.push(mk(true));
      return {
        update: function (dt) {
          list.forEach(function (p, i) { p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.ph += dt * p.flip; if (p.y > H + 40 || p.x > W + 60) list[i] = mk(false); });
        },
        draw: function (a) {
          list.forEach(function (p) {
            var im = sprites[p.img]; if (!ok(im)) return;
            ctx.globalAlpha = a * p.o; ctx.save(); ctx.translate(p.x + Math.sin(p.ph) * p.sw, p.y); ctx.rotate(p.rot);
            ctx.scale(1, spring ? 1 : Math.max(0.25, Math.abs(Math.cos(p.ph)))); // 낙엽이 뒤집히며 굴러요
            ctx.drawImage(im, -p.s / 2, -p.s / 2, p.s, p.s); ctx.restore();
          });
        }
      };
    }
    if (season === 'summer' && !wet) { // 나무 옆 햇빛 반짝임(가끔, 깜빡임 없이 천천히)
      var gl = [];
      for (var k = 0; k < Math.max(2, Math.round(7 * DENS)); k++) gl.push({ x: rnd(tree.x - 40, tree.x + 260), y: rnd(tree.y - 260, tree.y + 120), ph: rnd(0, 6.28), sp: rnd(0.25, 0.5) });
      return {
        update: function (dt) { gl.forEach(function (g) { g.ph += dt * g.sp * SPEED; if (g.ph > 6.28) { g.ph = 0; g.x = rnd(tree.x - 40, tree.x + 260); g.y = rnd(tree.y - 260, tree.y + 120); } }); },
        draw: function (a) {
          gl.forEach(function (g) {
            var v = Math.max(0, Math.sin(g.ph)); if (v <= 0) return;
            var r = 10 + 8 * v, gr = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, r);
            gr.addColorStop(0, 'rgba(255,250,210,0.9)'); gr.addColorStop(1, 'rgba(255,250,210,0)');
            ctx.globalAlpha = a * v * 0.7; ctx.fillStyle = gr; ctx.fillRect(g.x - r, g.y - r, r * 2, r * 2);
          });
        }
      };
    }
    return null;
  }

  function buildSystems(state, season) {
    var out = [];
    DENS = (CALM ? 0.35 : 1) * (PH === 'night' ? 0.6 : 1); SPEED = (CALM ? 0.6 : 1) * (PH === 'night' ? 0.8 : 1);
    var SKY = global.SkyAnim && global.SkyAnim.active; // 하늘 움직임(js/sky-anim.js)이 구름·해·별을 맡아요
    if (!SKY && PH === 'night' && !OPT.stars && (state === 'clear' || state === 'mostly_cloudy')) out.push(sys('stars', function () { return starSystem(state); })); // 별 그림이 없을 때만
    if (!SKY) out.push(sys('cloud', function () { return cloudSystem(state); }));
    if (!SKY && (state === 'clear' || state === 'mostly_cloudy' || state === 'dust_bad')) out.push(sys('sun', function () { return sunSystem(state); }));
    if (state === 'rain') out.push(sys('rain', function () { return rainSystem(false); }));
    if (state === 'shower') out.push(sys('rain', function () { return rainSystem(true); }));
    if (state === 'snow') out.push(sys('snow', function () { return snowSystem(110); }));
    if (state === 'dust_bad') out.push(sys('dust', function () { return dustSystem(); }));
    var ss = seasonSystem(season, state); if (ss) out.push(sys('season', function () { return ss; }));
    return out;
  }

  // ===== 그리기 고리 =====
  var SLOW = { dust: 1 / 16, season: 1 / 31, cloud: 1 / 31, sun: 1 / 31, stars: 1 / 31 }; // 아주 천천히 움직이는 것: 초당 15~30장이면 눈으로는 같아요
  function frame(now) {
    raf = 0;
    if (!running) return;
    var gap = last ? (now - last) / 1000 : 1; // 첫 장은 바로(예전엔 0.016 < 1/61 이라 영영 멈춰 있었어요)
    var minGap = CALM ? 1 / 31 : 1 / 61;
    if (!CALM && systems.length) minGap = systems.reduce(function (m, s) { return Math.min(m, SLOW[s.kind] || 1 / 61); }, 1); // 느리게 떠다니는 것만 있으면 덜 자주(비·눈은 그대로)
    if (gap < minGap) { raf = requestAnimationFrame(frame); return; }
    var dt = Math.min(0.1, gap);
    last = now; t += dt;
    ctx.setTransform(q2, 0, 0, q2, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (var i = systems.length - 1; i >= 0; i--) {
      var s = systems[i];
      s.a += (s.target > s.a ? 1 : -1) * Math.min(Math.abs(s.target - s.a), dt); // 약 1초 교차
      if (s.target === 0 && s.a <= 0.001) { systems.splice(i, 1); continue; }
      if (!OFF) s.update(dt);
    }
    systems.forEach(function (s) { ctx.save(); s.draw(s.a); ctx.restore(); });
    ctx.globalAlpha = 1;
    if (!systems.length) cv.style.visibility = 'hidden';
    if (!systems.length) { running = false; return; } // 그릴 것이 없으면(흐림·맑음 등) 쉬어요: 빈 판을 매번 지우기만 해도 화면 전체를 다시 합쳐서 느려져요. 날씨가 바뀌면 set() 이 다시 시작해요
    if (OFF && systems.every(function (s) { return s.a === s.target; })) { running = false; return; } // 멈춤 모드: 한 장만 그림
    raf = requestAnimationFrame(frame);
  }
  function start() { if (running || document.hidden) return; running = true; last = 0; cv.style.visibility = ''; raf = requestAnimationFrame(frame); }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

  function resize(scale) {
    var dpr = global.devicePixelRatio || 1;
    q2 = Math.max(0.5, Math.min(1, (scale || 1) * dpr)); // 무대 1920×1080 보다 크게 그릴 필요 없음
    cv.width = Math.round(W * q2); cv.height = Math.round(H * q2);
    if (global.SkyAnim) global.SkyAnim.resize(q2);
    start();
  }

  var curState = null, curSeason = null, curPhase = null;
  function setPhase(phase) {
    PH = phase || 'day';
    document.body.classList.toggle('night', PH === 'night');
    ['dawn', 'sunset', 'night'].forEach(function (k) { var el = document.querySelector('.tod-' + k); if (el) el.classList.toggle('on', PH === k && !(OPT.todPlate && OPT.todPlate(curState ? PLATE[curState] : 'clear', k))); });
    ['dawn', 'day', 'sunset', 'night'].forEach(function (k) { document.body.classList.toggle('tod-' + k, PH === k); });
    var nl = document.getElementById('nightLights');
    if (nl && OPT.nightLights) { if (!nl.getAttribute('src')) { nl.src = V(F(OPT.nightLights)); nl.hidden = false; } nl.classList.toggle('on', PH === 'night'); }
    var st = document.getElementById('starsImg'), clearSky = curState === 'clear' || curState === 'mostly_cloudy';
    if (st && OPT.stars) { if (!st.getAttribute('src')) { st.src = V(F(OPT.stars)); st.hidden = false; } st.classList.toggle('on', PH === 'night' && clearSky); }
  }
  function set(state, season, phase) {
    if (!PLATE[state]) state = 'clear';
    phase = phase || 'day';
    var plate = PLATE[state];
    var todSrc = OPT.todPlate && OPT.todPlate(plate, phase);
    var SN = global.JMSchool && !global.JMSchool.isDefault ? (global.JMSchool.profile.name + ' 앞모습') : '서울정문학교 앞모습';
    var OTHER = !!(global.JMSchool && !global.JMSchool.isDefault); // 다른 학교: 학교 그림 목록(scene.json)을 받기 전에는 정문 앞모습을 받지 않아요
    if (todSrc || (!OPT.neutral && !OTHER)) swapImg(bgLayer, F(todSrc || ('img/plates/' + plate + '.png')), SN, true); // 중립 배경(학교 그림 없음)은 CSS 하늘·땅만
    setBgEmblem(plate, todSrc ? phase : null);
    var sImg = (season === 'winter' && state === 'snow') ? 'winter_snow' : season;
    if (!OPT.noSeason && !OTHER) swapImg(seasonLayer, F('img/season/' + sImg + '.png'), ''); // 계절 나무·화분은 정문 앞모습에 맞춘 그림 — 다른 학교 그림에서는 끔
    if (global.SkyAnim) global.SkyAnim.set(state, season, phase); // 같은 값이면 스스로 건너뛰어요
    if (state === curState && season === curSeason && phase === curPhase) return;
    curState = state; curSeason = season; curPhase = phase;
    setPhase(phase);
    systems.forEach(function (s) { s.target = 0; });
    systems = systems.concat(buildSystems(state, season));
    start();
  }

  function init() {
    cv = document.getElementById('fx'); ctx = cv.getContext('2d');
    bgLayer = document.getElementById('bgLayer'); seasonLayer = document.getElementById('seasonLayer');
    ['cloud_1', 'cloud_2', 'snowflake_small', 'snowflake_large', 'dust_speck', 'cherry_petal_1', 'cherry_petal_2', 'leaf_red', 'leaf_orange', 'leaf_yellow'].forEach(loadSprite);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
    if (CALM || OFF) document.body.classList.add('calm');
    if (global.SkyAnim) global.SkyAnim.init(motion);
  }

  global.Scene = { init: init, set: set, resize: resize, art: art, motion: motion, V: V,
    configure: function (o) { Object.assign(OPT, o || {}); if (curPhase) { var a = curState, b = curSeason, c = curPhase; curState = null; set(a, b, c); } },
    get state() { return curState; }, get phase() { return curPhase; } };
})(window);
