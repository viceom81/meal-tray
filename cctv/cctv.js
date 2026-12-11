/* 우리 학교 주변 CCTV — 세 가지 보기
 *  🏫 학교 주변: 학교 프로필(weather/schools/<id>.js)의 lat·lon 을 가운데에 두고 가까운 CCTV
 *  🚌 목적지 가는 길: 학교(또는 내 위치) → 목적지 길(OpenStreetMap 길찾기) 위의 CCTV·사고/공사·도로 빠르기
 *  📍 지금 내 위치: 기기 위치(저장 안 함) 둘레의 CCTV·교통 소식
 * 자료: 국가교통정보센터(ITS) 오픈API cctvInfo·eventInfo·trafficInfo. 인증키는 이 기기 localStorage 또는 Apps Script 중계(proxy/Code.gs)에만.
 * 주소 찾기: Nominatim, 길찾기: routing.openstreetmap.de (둘 다 무료, 단추를 누를 때만 한 번씩 불러요). */
(function () {
  'use strict';
  var W = window, D = document;
  var SCH = W.JMSchool || null;
  var P = (SCH && SCH.profile) || { id: 'jeongmun', name: '서울정문학교', short: '정문', address: '서울특별시 관악구 난향3길 31', lat: 37.4616, lon: 126.9164 };
  var SCHOOL = { lat: +P.lat, lon: +P.lon };
  var ITS = 'https://openapi.its.go.kr:9443/';
  var GEO = 'https://nominatim.openstreetmap.org/search';
  var ROUTER = { car: 'https://routing.openstreetmap.de/routed-car/route/v1/driving/', foot: 'https://routing.openstreetmap.de/routed-foot/route/v1/foot/' };
  var LS = 'labCctv.'; // 이 페이지 전용 저장 앞말(상황판 저장 키와 겹치지 않아요)
  var RADII = [3, 5, 10, 20];
  var CACHE_MIN = 10;
  var NEAR_ROUTE_M = 300;  // 길에서 이 거리 안이면 「길 위」로 봐요
  var WINDOW_KM = 15;      // 긴 길은 이만큼씩 나눠 물어봐요
  var EVT = { cor: '공사', acc: '사고', wea: '날씨', ete: '기타', dis: '재난' };

  var $ = function (id) { return D.getElementById(id); };
  var get = function (k) { try { return W.localStorage.getItem(LS + k) || ''; } catch (e) { return ''; } };
  var put = function (k, v) { try { if (v) W.localStorage.setItem(LS + k, v); else W.localStorage.removeItem(LS + k); } catch (e) {} };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- 계산 ---------- */
  var RAD = Math.PI / 180;
  function distKm(a, b) {
    var dLat = (b.lat - a.lat) * RAD, dLon = (b.lon - a.lon) * RAD;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  }
  function dirKo(a, b) {
    var y = Math.sin((b.lon - a.lon) * RAD) * Math.cos(b.lat * RAD);
    var x = Math.cos(a.lat * RAD) * Math.sin(b.lat * RAD) - Math.sin(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos((b.lon - a.lon) * RAD);
    var deg = (Math.atan2(y, x) / RAD + 360) % 360;
    return ['북쪽', '북동쪽', '동쪽', '남동쪽', '남쪽', '남서쪽', '서쪽', '북서쪽'][Math.round(deg / 45) % 8];
  }
  function boxAround(c, km) {
    var dLat = km / 111.0, dLon = km / (111.0 * Math.cos(c.lat * RAD));
    return { minX: c.lon - dLon, maxX: c.lon + dLon, minY: c.lat - dLat, maxY: c.lat + dLat };
  }
  function boxOf(pts, padKm) {
    var b = { minX: 999, maxX: -999, minY: 999, maxY: -999 };
    pts.forEach(function (p) { b.minX = Math.min(b.minX, p.lon); b.maxX = Math.max(b.maxX, p.lon); b.minY = Math.min(b.minY, p.lat); b.maxY = Math.max(b.maxY, p.lat); });
    var dLat = padKm / 111.0, dLon = padKm / (111.0 * Math.cos(((b.minY + b.maxY) / 2) * RAD));
    return { minX: b.minX - dLon, maxX: b.maxX + dLon, minY: b.minY - dLat, maxY: b.maxY + dLat };
  }
  function fmtKm(k) { return k < 1 ? Math.round(k * 1000) + 'm' : k.toFixed(1) + 'km'; }
  function fmtMin(sec) { var m = Math.round(sec / 60); return m < 60 ? m + '분' : Math.floor(m / 60) + '시간 ' + (m % 60) + '분'; }

  // 길(점 목록) 위에서 가장 가까운 곳: 길까지 거리(m)와 출발부터의 거리(km)
  function onRoute(route, p) {
    var best = { m: Infinity, km: 0 }, kx = 111320 * Math.cos(p.lat * RAD), ky = 110540;
    for (var i = 0; i < route.pts.length - 1; i++) {
      var a = route.pts[i], b = route.pts[i + 1];
      var ax = (a.lon - p.lon) * kx, ay = (a.lat - p.lat) * ky, bx = (b.lon - p.lon) * kx, by = (b.lat - p.lat) * ky;
      var dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
      var t = L2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L2)) : 0;
      var cx = ax + t * dx, cy = ay + t * dy, d = Math.sqrt(cx * cx + cy * cy);
      if (d < best.m) best = { m: d, km: route.cum[i] + t * (route.cum[i + 1] - route.cum[i]) };
    }
    return best;
  }

  /* ---------- 지도 ---------- */
  var map = L.map('map', { zoomControl: true }).setView([SCHOOL.lat, SCHOOL.lon], 15);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap 기여자 · 길찾기 OSRM' }).addTo(map);
  // 실시간 교통 색(국가교통정보센터 지도 그림, 인증키 없이 써요. 확대 7~15단계까지 있어요)
  var trafficTiles = L.tileLayer('https://its.go.kr:9443/geoserver/gwc/service/wmts/rest/ntic:N_LEVEL_{z}/ntic:REALTIME/EPSG:3857/EPSG:3857:{z}/{y}/{x}?format=image/png8',
    { minZoom: 7, maxZoom: 19, maxNativeZoom: 15, opacity: 0.85, attribution: '교통 색 © 국가교통정보센터' });
  if (get('tiles') !== 'off') trafficTiles.addTo(map);
  L.control.layers(null, { '🚦 실시간 교통 색': trafficTiles }, { collapsed: false, position: 'topright' }).addTo(map);
  map.on('overlayadd overlayremove', function (e) { if (e.layer === trafficTiles) put('tiles', e.type === 'overlayadd' ? '' : 'off'); });
  var baseLayer = L.layerGroup().addTo(map);   // 기준점(학교·내 위치)과 둘레 원
  var routeLayer = L.layerGroup().addTo(map);
  var evtLayer = L.layerGroup().addTo(map);
  var camLayer = L.layerGroup().addTo(map);

  function schoolMarker(at) {
    return L.marker([at.lat, at.lon], { icon: L.divIcon({ className: '', html: '<div class="school-pin"><s></s><i></i></div>', iconSize: [22, 22], iconAnchor: [11, 11] }), title: P.name, keyboard: false })
      .bindTooltip(esc(P.name), { permanent: true, direction: 'top', offset: [0, -12] });
  }
  function meMarker(at, label) {
    return L.marker([at.lat, at.lon], { icon: L.divIcon({ className: '', html: '<div class="me-pin"><s></s><i></i></div>', iconSize: [20, 20], iconAnchor: [10, 10] }), title: label, keyboard: false })
      .bindTooltip(esc(label), { permanent: true, direction: 'top', offset: [0, -12] });
  }
  function rings(at) {
    [1000, 3000].forEach(function (r) { L.circle([at.lat, at.lon], { radius: r, color: '#e8590c', weight: 2, dashArray: '6 6', fill: false, interactive: false }).addTo(baseLayer); });
  }
  function camIcon(n, on) {
    return L.divIcon({ className: '', iconSize: [26, 26], iconAnchor: [13, 13],
      html: '<div class="cam-pin' + (on ? ' on' : '') + '" style="width:26px;height:26px;border-radius:50%;background:' + (on ? '#e8590c' : '#2f6fde') + ';color:#fff;display:grid;place-items:center;font:700 12px system-ui;border:2px solid #fff;box-shadow:0 1px 4px #0006">' + n + '</div>' });
  }
  var evtIcon = L.divIcon({ className: '', html: '<div class="evt-pin">!</div>', iconSize: [24, 24], iconAnchor: [12, 12] });
  var flagIcon = L.divIcon({ className: '', html: '<div class="evt-pin" style="background:#2b9348">🚩</div>', iconSize: [24, 24], iconAnchor: [12, 12] });

  /* ---------- 머리말·공식 사이트 ---------- */
  $('schoolName').textContent = P.name || '우리 학교';
  $('sub').textContent = '📍 ' + (P.address || '') + ' · 학교를 중심으로 가까운 공공 교통 CCTV를 보여 줘요';
  D.title = (P.short || P.name) + ' 주변 CCTV';
  var q = encodeURIComponent(P.name);
  var LINKS = [
    { t: '서울 TOPIS', s: '서울시 교통정보 · 시내 도로 CCTV', u: 'https://topis.seoul.go.kr/' },
    { t: '도시교통정보센터 UTIC', s: '경찰청 · 전국 도시 CCTV 지도', u: 'https://www.utic.go.kr/' },
    { t: '국가교통정보센터', s: '고속도로·국도 CCTV', u: 'https://www.its.go.kr/' },
    { t: '카카오맵', s: '학교 위치 → 「CCTV」 켜기', u: 'https://map.kakao.com/link/map/' + q + ',' + SCHOOL.lat + ',' + SCHOOL.lon },
    { t: '네이버 지도', s: '학교 검색 → 「CCTV」 켜기', u: 'https://map.naver.com/p/search/' + q }
  ];
  $('links').innerHTML = LINKS.map(function (l) {
    return '<a href="' + esc(l.u) + '" target="_blank" rel="noopener"><b>' + esc(l.t) + ' ↗</b><small>' + esc(l.s) + '</small></a>';
  }).join('');

  /* ---------- 설정 ---------- */
  var setBtn = $('setBtn'), setPanel = $('setPanel');
  function showMode() { var m = $('mode').value; $('keyRow').hidden = m !== 'key'; $('proxyRow').hidden = m !== 'proxy'; }
  $('mode').value = get('mode') || 'key';
  $('keyIn').value = get('key');
  $('proxyIn').value = get('proxy');
  showMode();
  $('mode').addEventListener('change', showMode);
  setBtn.addEventListener('click', function () { setPanel.hidden = !setPanel.hidden; setBtn.setAttribute('aria-expanded', String(!setPanel.hidden)); });
  $('saveBtn').addEventListener('click', function () {
    var m = $('mode').value, k = $('keyIn').value.trim(), p = $('proxyIn').value.trim();
    if (m === 'proxy' && p && !/^https:\/\/[^\s?#]+\/exec(\?.*)?$/.test(p)) { status('중계 주소는 https:// 로 시작하고 /exec 로 끝나는 Apps Script 웹 앱 주소여야 해요.', true); return; }
    put('mode', m); put('key', k); put('proxy', p); clearCache();
    setPanel.hidden = true; setBtn.setAttribute('aria-expanded', 'false');
    refresh();
  });
  $('clearBtn').addEventListener('click', function () {
    seq++;
    ['mode', 'key', 'proxy'].forEach(function (k) { put(k, ''); }); clearCache();
    $('keyIn').value = ''; $('proxyIn').value = ''; renderCams([]); renderTraffic(null);
    status('이 기기에서 인증키와 중계 주소를 지웠어요.');
  });
  $('radius').value = get('radius') || 'auto';
  $('radius').addEventListener('change', function () { put('radius', $('radius').value); refresh(); });

  // 시내 도로 CCTV: 카카오맵을 그 자리로 열어요(지도 메뉴의 CCTV 켜기). points = [{label, lat, lon}]
  function cityLinks(points) {
    $('cityLinks').innerHTML = points.map(function (p) {
      var u = 'https://map.kakao.com/link/map/' + encodeURIComponent(p.label) + ',' + p.lat.toFixed(6) + ',' + p.lon.toFixed(6);
      return '<a href="' + esc(u) + '" target="_blank" rel="noopener">🗺️ ' + esc(p.label) + ' 둘레 ↗</a>';
    }).join('') + '<a href="https://www.utic.go.kr/main/main.do" target="_blank" rel="noopener">🚓 경찰청 UTIC 지도 ↗</a>';
  }
  function status(msg, err) { var s = $('status'); s.textContent = msg; s.classList.toggle('err', !!err); }
  function hasKey() { var m = get('mode') || 'key'; return m === 'proxy' ? !!get('proxy') : !!get('key'); }
  var NOKEY = '실시간 CCTV·교통 소식은 「⚙️ 영상 연결 설정」을 한 뒤에 보여요. 그 전에는 아래 공식 사이트에서 바로 볼 수 있어요.';

  /* ---------- ITS 불러오기 ---------- */
  function clearCache() { try { Object.keys(W.sessionStorage).forEach(function (k) { if (k.indexOf(LS + 'c.') === 0) W.sessionStorage.removeItem(k); }); } catch (e) {} }

  function its(endpoint, box, extra) {
    var mode = get('mode') || 'key', url;
    var qs = 'type=all' + (extra || '') + '&minX=' + box.minX.toFixed(6) + '&maxX=' + box.maxX.toFixed(6) + '&minY=' + box.minY.toFixed(6) + '&maxY=' + box.maxY.toFixed(6) + '&getType=json';
    if (mode === 'proxy') url = get('proxy') + (get('proxy').indexOf('?') < 0 ? '?' : '&') + 'endpoint=' + endpoint + '&' + qs;
    else url = ITS + endpoint + '?apiKey=' + encodeURIComponent(get('key')) + '&' + qs;
    var ck = LS + 'c.' + mode + '.' + endpoint + qs;
    try {
      var c = JSON.parse(W.sessionStorage.getItem(ck) || 'null');
      if (c && Date.now() - c.t < CACHE_MIN * 60000) return Promise.resolve(c.d);
    } catch (e) {}
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.text();
    }).then(function (txt) {
      var j; try { j = JSON.parse(txt); } catch (e) { throw new Error(/<\?xml|<response/i.test(txt) ? 'xml' : 'format'); }
      if (j && j.error) throw new Error(String(j.error));
      var body = (j && (j.body || j.response)) || {};
      var data = body.items || body.data || [];
      if (data && !Array.isArray(data) && data.item) data = data.item;
      if (!Array.isArray(data)) data = data ? [data] : [];
      try { W.sessionStorage.setItem(ck, JSON.stringify({ t: Date.now(), d: data })); } catch (e) {}
      return data;
    });
  }

  // cctvType(ITS 안내 2026-12 확인): 1 실시간 HLS · 2 mp4 · 3 정지 영상 · 4 실시간 HLS(https) · 5 mp4(https).
  // 이 페이지는 https 라서 4 를 먼저 묻고, 없으면 1 로 물어봐요. 한 번 결과가 나온 값은 이번 방문 동안 먼저 써요.
  var camType = 0;
  function camsIn(box) {
    var first = camType || 4, second = first === 4 ? 1 : 4;
    return its('cctvInfo', box, '&cctvType=' + first).catch(function () { return []; }).then(function (d) {
      if (d.length) { camType = first; return d; }
      return its('cctvInfo', box, '&cctvType=' + second).then(function (d2) { if (d2.length) camType = second; return d2; });
    });
  }
  function normCams(data, ref) {
    var seen = {};
    return data.map(function (d) {
      var p = { lat: parseFloat(d.coordy), lon: parseFloat(d.coordx) };
      return { name: String(d.cctvname || 'CCTV').trim(), url: String(d.cctvurl || ''), format: String(d.cctvformat || ''), lat: p.lat, lon: p.lon, km: ref ? distKm(ref, p) : 0, dir: ref ? dirKo(ref, p) : '' };
    }).filter(function (c) {
      if (!isFinite(c.lat) || !isFinite(c.lon) || !c.url) return false;
      var k = c.name + '|' + c.lat.toFixed(5) + c.lon.toFixed(5);
      if (seen[k]) return false; seen[k] = 1; return true;
    });
  }
  function normEvts(data) {
    var seen = {};
    return data.map(function (d) {
      return { type: String(d.eventType || ''), detail: String(d.eventDetailType || ''), road: String(d.roadName || ''), msg: String(d.message || ''), lanes: String(d.lanesBlocked || ''), lat: parseFloat(d.coordY), lon: parseFloat(d.coordX) };
    }).filter(function (e) {
      if (!isFinite(e.lat) || !isFinite(e.lon)) return false;
      var k = e.msg + e.lat.toFixed(4) + e.lon.toFixed(4); if (seen[k]) return false; seen[k] = 1; return true;
    });
  }
  // 도로 빠르기: 링크 좌표가 없어서 도로 이름별 평균으로 묶어요. names 가 있으면 길찾기 도로 이름과 맞는 것만.
  function speedsByRoad(data, names) {
    var g = {};
    data.forEach(function (d) {
      var n = String(d.roadName || '').trim(), v = parseFloat(d.speed);
      if (!n || !isFinite(v) || v <= 0) return;
      if (names && !names.some(function (x) { return x && (x.indexOf(n) >= 0 || n.indexOf(x) >= 0); })) return;
      (g[n] = g[n] || []).push(v);
    });
    return Object.keys(g).map(function (n) { var a = g[n]; return { road: n, kmh: Math.round(a.reduce(function (s, v) { return s + v; }, 0) / a.length), n: a.length }; })
      .sort(function (a, b) { return b.n - a.n; }).slice(0, 8);
  }
  function itsFailMsg(e) {
    var m = String(e && e.message || '');
    if (m === 'xml' || /인증|key/i.test(m)) return '인증키가 맞지 않거나 아직 승인 전이에요. 설정에서 키를 다시 확인해 주세요.';
    if ((get('mode') || 'key') === 'key') return '브라우저에서 국가교통정보센터에 바로 연결하지 못했어요(보안 규칙일 수 있어요). 설정에서 「Apps Script 중계 주소」 방법을 써 보세요.';
    return '중계 주소에서 자료를 받지 못했어요. 주소와 Apps Script 배포(누구나 접근)를 확인해 주세요.';
  }

  /* ---------- 보기 바꾸기 ---------- */
  var view = 'school', route = null, seq = 0;
  [].forEach.call(D.querySelectorAll('.tab'), function (t) {
    t.addEventListener('click', function () { setView(t.getAttribute('data-mode')); });
  });
  function setView(v) {
    view = v; var my = ++seq;
    [].forEach.call(D.querySelectorAll('.tab'), function (t) { t.setAttribute('aria-selected', String(t.getAttribute('data-mode') === v)); });
    $('routePanel').hidden = v !== 'route';
    $('radiusBox').hidden = v === 'route';
    closePlayer(); renderCams([]); renderTraffic(null);
    baseLayer.clearLayers(); routeLayer.clearLayers();
    if (v === 'school') {
      $('listTitle').textContent = '가까운 CCTV';
      cityLinks([{ label: P.short || P.name, lat: SCHOOL.lat, lon: SCHOOL.lon }]);
      schoolMarker(SCHOOL).addTo(baseLayer); rings(SCHOOL);
      map.setView([SCHOOL.lat, SCHOOL.lon], 15);
      loadAround(SCHOOL, true);
    } else if (v === 'here') {
      $('listTitle').textContent = '내 근처 CCTV';
      schoolMarker(SCHOOL).addTo(baseLayer);
      locate().then(function (p) {
        if (my !== seq) return;
        meMarker(p, '지금 내 위치').addTo(baseLayer); rings(p);
        cityLinks([{ label: '내 위치', lat: p.lat, lon: p.lon }]);
        map.setView([p.lat, p.lon], 15);
        loadAround(p, true);
      }).catch(function (msg) { if (my === seq) status(msg, true); });
    } else {
      $('listTitle').textContent = '가는 길의 CCTV';
      schoolMarker(SCHOOL).addTo(baseLayer);
      if (route) drawRoute(route); else status('목적지를 넣고 「길 찾기」를 눌러요.');
    }
  }
  function refresh() { if (view === 'route') { if (route) drawRoute(route); } else setView(view); }

  function locate() {
    return new Promise(function (ok, no) {
      if (!navigator.geolocation) return no('이 기기는 위치 찾기를 지원하지 않아요.');
      status('내 위치를 찾는 중이에요… (위치는 저장하지 않아요)');
      navigator.geolocation.getCurrentPosition(function (pos) {
        ok({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      }, function (err) {
        no(err && err.code === 1 ? '위치 사용을 허락해 주세요. 주소창 옆 자물쇠 → 위치 → 허용을 눌러요.' : '내 위치를 찾지 못했어요. 창가나 밖에서 다시 눌러 보세요.');
      }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    });
  }

  /* ---------- 학교 주변 · 내 위치 ---------- */
  function loadAround(center, withTraffic) {
    if (!hasKey()) { status(NOKEY); return; }
    var my = ++seq, r = $('radius').value, list = r === 'auto' ? RADII.slice() : [+r];
    status('CCTV를 찾는 중이에요…');
    var who = center === SCHOOL ? '학교' : '내 위치';
    (function next() {
      var km = list.shift(), box = boxAround(center, km);
      camsIn(box).then(function (data) {
        if (my !== seq) return;
        var cams = normCams(data, center).filter(function (c) { return c.km <= km * 1.42; }).sort(function (a, b) { return a.km - b.km; });
        if (!cams.length && list.length) return next();
        renderCams(cams, function (c) { return who + '에서 ' + c.dir + ' ' + fmtKm(c.km); });
        if (cams.length) {
          map.fitBounds(cams.slice(0, 8).map(function (c) { return [c.lat, c.lon]; }).concat([[center.lat, center.lon]]), { padding: [40, 40], maxZoom: 15 });
          status(who + '에서 ' + km + 'km 안에 CCTV ' + cams.length + '곳을 찾았어요. 가까운 순이에요. 눌러서 영상을 봐요.');
        } else status(who + ' ' + km + 'km 안에 국가교통정보센터 CCTV가 없어요. 시내 도로 CCTV는 아래 「📹 시내 도로 CCTV」 단추로 봐요.');
        if (withTraffic) loadTraffic([box], function (e) { return distKm(center, e) <= km * 1.42; }, null, my);
      }).catch(function (e) { if (my === seq) { renderCams([]); status(itsFailMsg(e), true); } });
    })();
  }

  function loadTraffic(boxes, keepEvt, roadNames, my) {
    var ev = [], sp = [];
    var jobs = boxes.map(function (b) {
      return Promise.all([
        its('eventInfo', b, '&eventType=all').then(function (d) { ev = ev.concat(d); }).catch(function () {}),
        its('trafficInfo', b, '&drcType=all').then(function (d) { sp = sp.concat(d); }).catch(function () {})
      ]);
    });
    return Promise.all(jobs).then(function () {
      if (my !== seq) return;
      renderTraffic({ evts: normEvts(ev).filter(keepEvt), speeds: speedsByRoad(sp, roadNames) });
    });
  }

  /* ---------- 목적지 가는 길 ---------- */
  var picks = $('picks');
  $('routeForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var qv = $('dest').value.trim(); if (!qv) return;
    picks.innerHTML = ''; status('「' + qv + '」을(를) 찾는 중이에요…');
    fetch(GEO + '?format=jsonv2&limit=5&countrycodes=kr&accept-language=ko&q=' + encodeURIComponent(qv))
      .then(function (r) { if (!r.ok) throw new Error('geo'); return r.json(); })
      .then(function (list) {
        if (!list.length) { status('「' + qv + '」을(를) 찾지 못했어요. 더 짧게(예: 「어린이대공원」) 넣거나, 지도에서 목적지를 꾹 눌러요.', true); return; }
        if (list.length === 1) { goRoute({ lat: +list[0].lat, lon: +list[0].lon, label: list[0].name || qv }); return; }
        status('맞는 곳을 골라요.');
        list.forEach(function (g) {
          var li = D.createElement('li'), parts = String(g.display_name || '').split(',').map(function (s) { return s.trim(); });
          li.innerHTML = '<button type="button"><b>' + esc(g.name || parts[0]) + '</b> <small>' + esc(parts.slice(1, 5).join(' ')) + '</small></button>';
          li.firstChild.addEventListener('click', function () { picks.innerHTML = ''; goRoute({ lat: +g.lat, lon: +g.lon, label: g.name || parts[0] }); });
          picks.appendChild(li);
        });
      }).catch(function () { status('주소 찾기 서비스에 연결하지 못했어요. 지도에서 목적지를 꾹 눌러도 돼요.', true); });
  });
  map.on('contextmenu', function (e) {
    if (view !== 'route') return;
    picks.innerHTML = '';
    goRoute({ lat: e.latlng.lat, lon: e.latlng.lng, label: '고른 곳' });
  });

  function goRoute(dest) {
    var my = ++seq;
    var start = $('origin').value === 'here' ? locate() : Promise.resolve(SCHOOL);
    start.then(function (from) {
      if (my !== seq) return;
      status('길을 찾는 중이에요…');
      var mode = $('travel').value === 'foot' ? 'foot' : 'car';
      var url = ROUTER[mode] + from.lon + ',' + from.lat + ';' + dest.lon + ',' + dest.lat + '?overview=full&geometries=geojson&steps=true';
      return fetch(url).then(function (r) { if (!r.ok) throw new Error('route'); return r.json(); }).then(function (j) {
        if (my !== seq) return;
        var rt = j && j.routes && j.routes[0];
        if (!rt) throw new Error('route');
        var pts = rt.geometry.coordinates.map(function (c) { return { lat: c[1], lon: c[0] }; }), cum = [0];
        for (var i = 1; i < pts.length; i++) cum.push(cum[i - 1] + distKm(pts[i - 1], pts[i]));
        var names = {};
        (rt.legs || []).forEach(function (l) { (l.steps || []).forEach(function (s) { if (s.name) names[s.name] = 1; if (s.ref) names[s.ref] = 1; }); });
        route = { from: from, fromLabel: from === SCHOOL ? P.name : '내 위치', dest: dest, mode: mode, pts: pts, cum: cum, km: rt.distance / 1000, sec: rt.duration, roads: Object.keys(names) };
        drawRoute(route);
      });
    }).catch(function (e) {
      if (my !== seq) return;
      status(typeof e === 'string' ? e : '길을 찾지 못했어요. 목적지를 다시 고르거나 잠시 뒤 해 보세요.', true);
    });
  }

  function drawRoute(rt) {
    var my = ++seq;
    routeLayer.clearLayers(); baseLayer.clearLayers(); closePlayer(); renderCams([]); renderTraffic(null);
    if (rt.from === SCHOOL) schoolMarker(SCHOOL).addTo(baseLayer); else meMarker(rt.from, '출발: 내 위치').addTo(baseLayer);
    var line = rt.pts.map(function (p) { return [p.lat, p.lon]; });
    L.polyline(line, { color: '#fff', weight: 9, opacity: 0.9 }).addTo(routeLayer);
    L.polyline(line, { color: '#2f6fde', weight: 5 }).addTo(routeLayer);
    L.marker([rt.dest.lat, rt.dest.lon], { icon: flagIcon, title: rt.dest.label }).addTo(routeLayer).bindTooltip(esc(rt.dest.label), { permanent: true, direction: 'top', offset: [0, -12] });
    map.fitBounds(line, { padding: [40, 40] });
    var mid = rt.pts[Math.floor(rt.pts.length / 2)];
    cityLinks([{ label: '출발', lat: rt.from.lat, lon: rt.from.lon }, { label: '가는 길 중간', lat: mid.lat, lon: mid.lon }, { label: rt.dest.label, lat: rt.dest.lat, lon: rt.dest.lon }]);
    var sum = $('rsum'); sum.hidden = false;
    sum.textContent = rt.fromLabel + ' → ' + rt.dest.label + ' · 약 ' + fmtKm(rt.km) + ' · ' + (rt.mode === 'foot' ? '걸어서' : '차로') + ' 약 ' + fmtMin(rt.sec) + ' (막힘은 넣지 않은 어림값이에요)';
    if (!hasKey()) { status('길은 그렸어요. ' + NOKEY); return; }

    // 길을 WINDOW_KM 씩 나눠 상자로 물어봐요(긴 길도 상자가 너무 커지지 않게)
    var boxes = [], s = 0;
    for (var i = 1; i < rt.pts.length; i++) {
      if (rt.cum[i] - rt.cum[s] >= WINDOW_KM || i === rt.pts.length - 1) { boxes.push(boxOf(rt.pts.slice(s, i + 1), NEAR_ROUTE_M / 1000 + 0.2)); s = i; }
    }
    if (!boxes.length) boxes.push(boxOf(rt.pts, 0.5));
    status('길 위의 CCTV를 찾는 중이에요… (' + boxes.length + '구간)');
    var all = [];
    boxes.reduce(function (p, b) { return p.then(function () { return camsIn(b).then(function (d) { all = all.concat(d); }); }); }, Promise.resolve())
      .then(function () {
        if (my !== seq) return;
        var found = normCams(all, null).map(function (c) { var o = onRoute(rt, c); c.m = o.m; c.at = o.km; return c; })
          .filter(function (c) { return c.m <= NEAR_ROUTE_M; }).sort(function (a, b) { return a.at - b.at; });
        renderCams(found, function (c) { return '출발 후 ' + fmtKm(c.at) + ' 지점 · 길에서 ' + Math.round(c.m) + 'm'; });
        status(found.length ? '가는 길에 CCTV ' + found.length + '곳이 있어요. 출발에서 가까운 순이에요.' : '이 길에는 국가교통정보센터 CCTV가 없어요. 시내 길 CCTV는 아래 「📹 시내 도로 CCTV」 단추로 봐요.');
        return loadTraffic(boxes, function (e) { return onRoute(rt, e).m <= NEAR_ROUTE_M; }, rt.roads, my);
      }).catch(function (e) { if (my === seq) status(itsFailMsg(e), true); });
  }

  /* ---------- 그리기 ---------- */
  var cams = [], current = -1;
  function renderCams(list, sub) {
    cams = list; current = -1; camLayer.clearLayers();
    var ol = $('list'); ol.innerHTML = '';
    list.forEach(function (c, i) {
      var li = D.createElement('li');
      li.innerHTML = '<button type="button"><span class="n">' + (i + 1) + '</span><span class="t"><b>' + esc(c.name) + '</b><small>' + esc(sub ? sub(c) : '') + '</small></span></button>';
      li.firstChild.addEventListener('click', function () { play(i); });
      ol.appendChild(li);
      c.marker = L.marker([c.lat, c.lon], { icon: camIcon(i + 1, false), title: c.name }).addTo(camLayer)
        .bindTooltip(esc(c.name)).on('click', function () { play(i); });
    });
  }
  function renderTraffic(t) {
    evtLayer.clearLayers();
    var box = $('trafficBox'); box.hidden = !t; if (!t) return;
    var ul = $('evts'); ul.innerHTML = '';
    if (!t.evts.length) ul.innerHTML = '<li class="none">✅ 알려진 사고·공사가 없어요.</li>';
    t.evts.forEach(function (e) {
      var li = D.createElement('li'), kind = EVT[e.type] || e.type || '알림';
      li.innerHTML = '<b>⚠️ ' + esc(kind) + (e.detail ? ' · ' + esc(e.detail) : '') + '</b> ' + esc(e.road) + (e.lanes && e.lanes !== '0' ? ' (' + esc(e.lanes) + '차로 막힘)' : '') + '<small>' + esc(e.msg) + '</small>';
      li.addEventListener('click', function () { map.setView([e.lat, e.lon], 16); });
      ul.appendChild(li);
      L.marker([e.lat, e.lon], { icon: evtIcon, title: kind }).addTo(evtLayer).bindTooltip('⚠️ ' + esc(kind) + ' ' + esc(e.road));
    });
    var sp = $('speeds'); sp.innerHTML = '';
    $('speedTitle').hidden = !t.speeds.length;
    t.speeds.forEach(function (s) {
      var c = s.kmh >= 50 ? ['g', '잘 가요'] : s.kmh >= 25 ? ['y', '천천히'] : ['r', '막혀요'];
      var li = D.createElement('li');
      li.innerHTML = '<span>' + esc(s.road) + '</span><span class="spd ' + c[0] + '">' + c[1] + ' ' + s.kmh + 'km/h</span>';
      sp.appendChild(li);
    });
  }

  /* ---------- 재생 ---------- */
  var hls = null, video = $('pVideo'), img = $('pImg');
  function stop() {
    clearTimeout(watchdog); video.onerror = null; video.onplaying = null;
    if (hls) { hls.destroy(); hls = null; }
    video.pause(); video.removeAttribute('src'); video.load(); img.removeAttribute('src');
  }
  // 영상 재생 순서: ① 기기 자체 재생(아이폰·안드로이드 크롬 대부분, 영상 서버 허락(CORS)이 필요 없어요)
  //                ② 안 되면 hls.js(컴퓨터 크롬 등) ③ 그래도 안 되면 「새 창에서 열기」·공식 사이트 안내.
  var watchdog = 0;
  function play(i) {
    var c = cams[i]; if (!c) return;
    if (current >= 0 && cams[current]) cams[current].marker.setIcon(camIcon(current + 1, false));
    current = i; c.marker.setIcon(camIcon(i + 1, true));
    [].forEach.call($('list').querySelectorAll('button'), function (b, k) { b.classList.toggle('on', k === i); });
    map.panTo([c.lat, c.lon]);
    stop();
    var player = $('player');
    player.hidden = false; $('pName').textContent = (i + 1) + '. ' + c.name;
    // 휴대폰처럼 영상 칸이 지도 아래에 있으면 영상 칸으로 내려가요
    if (player.getBoundingClientRect().top > W.innerHeight * 0.6 || player.getBoundingClientRect().top < 0) {
      try { player.scrollIntoView({ behavior: W.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); } catch (e) { player.scrollIntoView(); }
    }
    var msg = $('pMsg');
    // 국가교통정보센터 CCTV 지도는 주소로 한 대를 바로 열 수 없어서, 검색할 낱말(괄호 뺀 이름)을 알려 줘요(2026-12-12 확인: 거기서는 재생돼요)
    var word = c.name.replace(/\[[^\]]*\]/g, '').trim() || c.name;
    var help = '<br>👉 <a href="https://www.its.go.kr/map/cctv" target="_blank" rel="noopener"><b>국가교통정보센터 CCTV 지도에서 보기 ↗</b></a> (왼쪽 검색칸에 「' + esc(word) + '」)' +
      '<br><a href="' + esc(c.url) + '" target="_blank" rel="noopener">새 창에서 영상 주소 열기 ↗</a>';
    function fail(why) { clearTimeout(watchdog); msg.innerHTML = why + help; }
    if (location.protocol === 'https:' && /^http:\/\//i.test(c.url)) {
      video.hidden = true; img.hidden = true;
      fail('이 CCTV는 보안 연결(https) 영상이 아니라서 이 페이지 안에서는 재생할 수 없어요. 아래 「새 창에서 영상 열기」를 눌러요.');
      return;
    }
    var isImg = /\.(jpe?g|png|gif)(\?|$)/i.test(c.url) || /jpe?g|image/i.test(c.format);
    if (isImg) { video.hidden = true; img.hidden = false; img.alt = c.name; img.src = c.url; msg.textContent = ''; return; }
    img.hidden = true; video.hidden = false;
    msg.textContent = '영상을 불러오는 중이에요…';
    video.onplaying = function () { clearTimeout(watchdog); msg.textContent = ''; };
    var isHls = /m3u8/i.test(c.url) || /hls/i.test(c.format);
    var native = !!video.canPlayType('application/vnd.apple.mpegurl');
    var useHlsJs = function () {
      if (!(W.Hls && W.Hls.isSupported())) return fail('이 기기에서는 이 페이지 안에서 영상을 재생하지 못했어요.');
      hls = new W.Hls({ lowLatencyMode: false, manifestLoadingMaxRetry: 1 });
      hls.on(W.Hls.Events.ERROR, function (_, d) {
        if (!d || !d.fatal) return;
        var net = d.type === W.Hls.ErrorTypes.NETWORK_ERROR;
        fail(net ? '영상 서버가 이 페이지에서 여는 것을 막았거나 응답이 없어요.' : '영상 형식을 읽지 못했어요.');
      });
      hls.loadSource(c.url); hls.attachMedia(video);
      tryPlay();
    };
    var tryPlay = function () { var p = video.play(); if (p && p.catch) p.catch(function () { if (!video.error) msg.textContent = '▶ 영상 가운데 재생 단추를 눌러요.'; }); };
    clearTimeout(watchdog);
    watchdog = setTimeout(function () { if (video.paused || video.readyState < 2) fail('영상이 15초 안에 나오지 않았어요. 잠시 뒤 다시 눌러 보세요.'); }, 15000);
    if (isHls && !native) { useHlsJs(); return; }
    video.onerror = function () { video.onerror = null; if (isHls && !hls) { video.removeAttribute('src'); useHlsJs(); } else fail('영상을 불러오지 못했어요.'); };
    video.src = c.url;
    tryPlay();
  }
  function closePlayer() {
    stop(); $('player').hidden = true;
    if (current >= 0 && cams[current] && cams[current].marker) cams[current].marker.setIcon(camIcon(current + 1, false));
    current = -1; [].forEach.call($('list').querySelectorAll('button'), function (b) { b.classList.remove('on'); });
  }
  $('pClose').addEventListener('click', closePlayer);

  setView('school');
})();
