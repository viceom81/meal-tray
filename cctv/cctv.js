/* 우리 학교 주변 CCTV — 지도 + 가까운 순 목록 + 영상 재생
 * 출처: 국가교통정보센터(ITS) 오픈API cctvInfo (공공 교통 CCTV). 인증키는 이 기기 localStorage 또는 Apps Script 중계에만 둬요.
 * 학교 위치는 상황판 학교 프로필(weather/schools/<id>.js)의 lat·lon 을 그대로 써요(?school=<id>, 기본 정문). */
(function () {
  'use strict';
  var W = window, D = document;
  var SCH = W.JMSchool || null;
  var P = (SCH && SCH.profile) || { id: 'jeongmun', name: '서울정문학교', short: '정문', address: '서울특별시 관악구 난향3길 31', lat: 37.4616, lon: 126.9164 };
  var HOME = { lat: +P.lat, lon: +P.lon };
  var ITS_URL = 'https://openapi.its.go.kr:9443/cctvInfo';
  var LS = 'labCctv.'; // 이 페이지 전용 저장 앞말(상황판 저장 키와 겹치지 않아요)
  var RADII = [3, 5, 10, 20];
  var CACHE_MIN = 10;

  var $ = function (id) { return D.getElementById(id); };
  var get = function (k) { try { return W.localStorage.getItem(LS + k) || ''; } catch (e) { return ''; } };
  var put = function (k, v) { try { if (v) W.localStorage.setItem(LS + k, v); else W.localStorage.removeItem(LS + k); } catch (e) {} };

  /* ---------- 계산 ---------- */
  function distKm(a, b) {
    var R = 6371, rad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function dirKo(a, b) {
    var rad = Math.PI / 180, y = Math.sin((b.lon - a.lon) * rad) * Math.cos(b.lat * rad);
    var x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lon - a.lon) * rad);
    var deg = (Math.atan2(y, x) / rad + 360) % 360;
    return ['북쪽', '북동쪽', '동쪽', '남동쪽', '남쪽', '남서쪽', '서쪽', '북서쪽'][Math.round(deg / 45) % 8];
  }
  function bbox(km) {
    var dLat = km / 111.0, dLon = km / (111.0 * Math.cos(HOME.lat * Math.PI / 180));
    return { minX: (HOME.lon - dLon).toFixed(6), maxX: (HOME.lon + dLon).toFixed(6), minY: (HOME.lat - dLat).toFixed(6), maxY: (HOME.lat + dLat).toFixed(6) };
  }
  function fmtKm(k) { return k < 1 ? Math.round(k * 1000) + 'm' : k.toFixed(1) + 'km'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- 지도 ---------- */
  var map = L.map('map', { zoomControl: true }).setView([HOME.lat, HOME.lon], 15);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap 기여자' }).addTo(map);
  [1000, 3000].forEach(function (r) {
    L.circle([HOME.lat, HOME.lon], { radius: r, color: '#e8590c', weight: 2, dashArray: '6 6', fill: false, interactive: false }).addTo(map);
  });
  L.marker([HOME.lat, HOME.lon], {
    icon: L.divIcon({ className: '', html: '<div class="school-pin"><s></s><i></i></div>', iconSize: [22, 22], iconAnchor: [11, 11] }),
    title: P.name, keyboard: false
  }).addTo(map).bindTooltip(esc(P.name), { permanent: true, direction: 'top', offset: [0, -12] });
  var camLayer = L.layerGroup().addTo(map);

  function camIcon(n, on) {
    return L.divIcon({ className: '', iconSize: [26, 26], iconAnchor: [13, 13],
      html: '<div class="cam-pin' + (on ? ' on' : '') + '" style="width:26px;height:26px;border-radius:50%;background:' + (on ? '#e8590c' : '#2f6fde') + ';color:#fff;display:grid;place-items:center;font:700 12px system-ui;border:2px solid #fff;box-shadow:0 1px 4px #0006">' + n + '</div>' });
  }

  /* ---------- 머리말·공식 사이트 ---------- */
  $('schoolName').textContent = P.name || '우리 학교';
  $('sub').textContent = '📍 ' + (P.address || '') + ' · 학교를 중심으로 가까운 공공 교통 CCTV를 보여 줘요';
  D.title = (P.short || P.name) + ' 주변 CCTV';
  var q = encodeURIComponent(P.name);
  var LINKS = [
    { t: '서울 TOPIS', s: '서울시 교통정보 · 시내 도로 CCTV', u: 'https://topis.seoul.go.kr/' },
    { t: '도시교통정보센터 UTIC', s: '경찰청 · 전국 도시 CCTV 지도', u: 'https://www.utic.go.kr/' },
    { t: '국가교통정보센터', s: '고속도로·국도 CCTV', u: 'https://www.its.go.kr/' },
    { t: '카카오맵', s: '학교 위치 → 「CCTV」 켜기', u: 'https://map.kakao.com/link/map/' + q + ',' + HOME.lat + ',' + HOME.lon },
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
    load();
  });
  $('clearBtn').addEventListener('click', function () {
    ['mode', 'key', 'proxy'].forEach(function (k) { put(k, ''); }); clearCache();
    $('keyIn').value = ''; $('proxyIn').value = ''; render([]);
    status('이 기기에서 인증키와 중계 주소를 지웠어요.');
  });
  $('radius').value = get('radius') || 'auto';
  $('radius').addEventListener('change', function () { put('radius', $('radius').value); load(); });

  function status(msg, err) { var s = $('status'); s.textContent = msg; s.classList.toggle('err', !!err); }

  /* ---------- 불러오기 ---------- */
  function clearCache() { try { Object.keys(W.sessionStorage).forEach(function (k) { if (k.indexOf(LS + 'c.') === 0) W.sessionStorage.removeItem(k); }); } catch (e) {} }

  function request(km, cctvType) {
    var b = bbox(km), mode = get('mode') || 'key', url;
    var qs = 'type=all&cctvType=' + cctvType + '&minX=' + b.minX + '&maxX=' + b.maxX + '&minY=' + b.minY + '&maxY=' + b.maxY + '&getType=json';
    if (mode === 'proxy') url = get('proxy') + (get('proxy').indexOf('?') < 0 ? '?' : '&') + qs;
    else url = ITS_URL + '?apiKey=' + encodeURIComponent(get('key')) + '&' + qs;
    var ck = LS + 'c.' + mode + '.' + km + '.' + cctvType;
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
      var data = (j && j.response && j.response.data) || [];
      if (!Array.isArray(data)) data = data ? [data] : [];
      try { W.sessionStorage.setItem(ck, JSON.stringify({ t: Date.now(), d: data })); } catch (e) {}
      return data;
    });
  }

  function normalize(data) {
    var seen = {};
    return data.map(function (d) {
      var p = { lat: parseFloat(d.coordy), lon: parseFloat(d.coordx) };
      return { name: String(d.cctvname || 'CCTV').trim(), url: String(d.cctvurl || ''), format: String(d.cctvformat || ''), lat: p.lat, lon: p.lon, km: distKm(HOME, p), dir: dirKo(HOME, p) };
    }).filter(function (c) {
      if (!isFinite(c.lat) || !isFinite(c.lon) || !c.url) return false;
      var k = c.name + '|' + c.lat.toFixed(5) + c.lon.toFixed(5);
      if (seen[k]) return false; seen[k] = 1; return true;
    }).sort(function (a, b) { return a.km - b.km; });
  }

  // cctvType: 3·1 = 실시간 스트리밍(https 우선, 없으면 일반). 결과가 하나도 없으면 다음 것을 시도해요.
  function fetchKm(km) {
    return request(km, 3).catch(function () { return []; }).then(function (d) {
      return d.length ? d : request(km, 1);
    });
  }

  var loadSeq = 0;
  function load() {
    var mode = get('mode') || 'key';
    if ((mode === 'key' && !get('key')) || (mode === 'proxy' && !get('proxy'))) {
      render([]);
      status('실시간 목록은 「⚙️ 영상 연결 설정」을 한 뒤에 보여요. 그 전에는 아래 공식 사이트에서 바로 볼 수 있어요.');
      return;
    }
    var seq = ++loadSeq, r = $('radius').value;
    var list = r === 'auto' ? RADII.slice() : [+r];
    status('CCTV 목록을 불러오는 중이에요…');
    (function next() {
      var km = list.shift();
      fetchKm(km).then(function (data) {
        if (seq !== loadSeq) return;
        var cams = normalize(data).filter(function (c) { return c.km <= km * 1.42; });
        if (!cams.length && list.length) return next();
        render(cams);
        if (cams.length) status('학교에서 ' + km + 'km 안에 CCTV ' + cams.length + '곳을 찾았어요. 가까운 순이에요. 눌러서 영상을 봐요.');
        else status('학교 ' + km + 'km 안에 국가교통정보센터 CCTV가 없어요. 시내 도로 CCTV는 아래 「서울 TOPIS」나 「UTIC」에서 볼 수 있어요.');
      }).catch(function (e) {
        if (seq !== loadSeq) return;
        render([]);
        var m = String(e && e.message || '');
        if (m === 'xml' || /인증|key/i.test(m)) status('인증키가 맞지 않거나 아직 승인 전이에요. 설정에서 키를 다시 확인해 주세요.', true);
        else if (mode === 'key') status('브라우저에서 국가교통정보센터에 바로 연결하지 못했어요(보안 규칙일 수 있어요). 설정에서 「Apps Script 중계 주소」 방법을 써 보세요.', true);
        else status('중계 주소에서 목록을 받지 못했어요. 주소와 Apps Script 배포(누구나 접근)를 확인해 주세요.', true);
      });
    })();
  }

  /* ---------- 목록·지도 그리기 ---------- */
  var cams = [], current = -1;
  function render(list) {
    cams = list; current = -1; camLayer.clearLayers();
    var ol = $('list'); ol.innerHTML = '';
    list.forEach(function (c, i) {
      var li = D.createElement('li');
      li.innerHTML = '<button type="button"><span class="n">' + (i + 1) + '</span><span class="t"><b>' + esc(c.name) + '</b><small>학교에서 ' + c.dir + ' ' + fmtKm(c.km) + '</small></span></button>';
      li.firstChild.addEventListener('click', function () { play(i); });
      ol.appendChild(li);
      c.marker = L.marker([c.lat, c.lon], { icon: camIcon(i + 1, false), title: c.name }).addTo(camLayer)
        .bindTooltip(esc(c.name) + ' · ' + fmtKm(c.km)).on('click', function () { play(i); });
    });
    if (list.length) {
      var pts = list.slice(0, 8).map(function (c) { return [c.lat, c.lon]; }).concat([[HOME.lat, HOME.lon]]);
      map.fitBounds(pts, { padding: [40, 40], maxZoom: 15 });
    }
  }

  /* ---------- 재생 ---------- */
  var hls = null, video = $('pVideo'), img = $('pImg');
  function stop() {
    if (hls) { hls.destroy(); hls = null; }
    video.pause(); video.removeAttribute('src'); video.load(); img.removeAttribute('src');
  }
  function play(i) {
    var c = cams[i]; if (!c) return;
    if (current >= 0 && cams[current]) { cams[current].marker.setIcon(camIcon(current + 1, false)); }
    current = i; c.marker.setIcon(camIcon(i + 1, true));
    [].forEach.call($('list').querySelectorAll('button'), function (b, k) { b.classList.toggle('on', k === i); });
    map.panTo([c.lat, c.lon]);
    stop();
    $('player').hidden = false; $('pName').textContent = (i + 1) + '. ' + c.name;
    var msg = $('pMsg'); msg.textContent = '';
    var link = ' <a href="' + esc(c.url) + '" target="_blank" rel="noopener">새 창에서 열기 ↗</a>';
    if (location.protocol === 'https:' && /^http:\/\//i.test(c.url)) {
      video.hidden = true; img.hidden = true;
      msg.innerHTML = '이 영상은 보안 연결(https)이 아니라서 이 페이지 안에서는 재생할 수 없어요.' + link;
      return;
    }
    var isImg = /\.(jpe?g|png|gif)(\?|$)/i.test(c.url) || /jpe?g|image/i.test(c.format);
    if (isImg) { video.hidden = true; img.hidden = false; img.alt = c.name; img.src = c.url; return; }
    img.hidden = true; video.hidden = false;
    var isHls = /m3u8/i.test(c.url) || /hls/i.test(c.format);
    if (isHls && W.Hls && W.Hls.isSupported()) {
      hls = new W.Hls({ lowLatencyMode: false });
      hls.on(W.Hls.Events.ERROR, function (_, d) { if (d && d.fatal) msg.innerHTML = '영상을 불러오지 못했어요. 잠시 뒤 다시 눌러 보세요.' + link; });
      hls.loadSource(c.url); hls.attachMedia(video);
    } else {
      video.src = c.url;
    }
    video.play().catch(function () { msg.innerHTML = '▶ 단추를 눌러 재생해요.' + link; });
  }
  $('pClose').addEventListener('click', function () {
    stop(); $('player').hidden = true;
    if (current >= 0 && cams[current]) cams[current].marker.setIcon(camIcon(current + 1, false));
    current = -1; [].forEach.call($('list').querySelectorAll('button'), function (b) { b.classList.remove('on'); });
  });

  load();
})();
