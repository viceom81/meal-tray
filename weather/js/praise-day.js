/*
 * praise-day.js — 「칭찬의 날」 하루 안내 · 서울정문학교 상황판 (2026-12-24 하루만)
 * ------------------------------------------------------------------
 * 12월 24일 하루 동안만(자정이 지나면 저절로 사라져요):
 *   ① 건물 앞 현수막 「오늘은 칭찬의 날!」 — 지금 할 일이 시각에 맞춰 바뀌어요(강당까지 ○분 → 강당으로 가요 → 하는 중 → 푸드트럭 ○○ 차례)
 *   ② 현관 앞 임시 단추 「푸드트럭」 — 간식 트럭이 달려와 서요. 누르면 우리 과정 시간과 주문 연습
 *   ③ 누르면 열리는 활동 창(탭 4개): 오늘의 차례 · 우리 반 자리 · 푸드트럭 · 칭찬 보내기
 * 좌석표 칸 모양은 css/concert-board.css(.cbs …)를 같이 써요. 이 파일은 저장하는 것도, 인터넷에 보내는 것도 없어요.
 * 공개 저장소예요: 상 받는 학생·선생님 이름은 적지 않아요.
 * 정문 전용: 다른 학교(?school=…)에서는 아무것도 하지 않아요.
 * 지울 때: 이 파일 · img/praise/ · index.html 의 스크립트 한 줄만 지우면 돼요.
 * 점검: ?praise=demo(날짜 상관없이) · ?date=2026-12-24&time=10:30 · ?praiseopen=today|seat|truck|cheer · 끄기 ?praise=off
 */
(function (global) {
  'use strict';
  var Q = new URLSearchParams(global.location.search), MODE = Q.get('praise') || '';
  if (MODE === 'off') return;
  var DAY = '2026-12-24', ARRIVE = 550, END = 580; // 09:10 ~ 09:40 (분)
  var TRUCK = [ // 푸드트럭 차례 [시작, 끝, 이름, 과정 열쇠]
    [600, 620, '전공과', '전공과'], [620, 660, '초저', '초등'], [660, 750, '교직원', ''], [750, 770, '초고', '초등'], [770, 800, '중등', '중학'], [800, 830, '고등', '고등']
  ];
  var LEFT = ['초 1-1', '초 1-2', '초 3-1', '초 3-2', '초 5-1', '초 5-2', '중 1-1', '중 1-2', '중 1-3', '중 3-1', '중 3-2', '중 3-3', '고 2-1', '고 2-2', '전공 1-1', '전공 1-2'];
  var RIGHT = ['초 2-1', '초 2-2', '초 4-1', '초 4-2', '초 6-1', '초 6-2', '중 2-1', '중 2-2', '고 1-1', '고 1-2', '고 1-3', '고 3-1', '고 3-2', '고 3-3', '전공 2-1', '전공 2-2'];
  var SHOW = [['🎬', '칭찬의 날', '영상을 봐요'], ['🏅', '정문 MVP와', '우수 선생님 시상'], ['⌨️', '꿈나무 타자왕', '시상'], ['🏆', '직업경진대회', '상장 전달']];
  var CHEER = [['👍', '정말 잘했어요!'], ['🌟', '네가 최고야!'], ['💪', '끝까지 해냈구나!'], ['🤝', '도와줘서 고마워!'], ['😊', '웃는 얼굴이 멋져!'], ['💗', '함께해서 좋아!']];
  var el = null, sig = '', pickCls = '', step = 0, sent = 0;

  function $(id) { return document.getElementById(id); }
  var esc = global.JMUtil.esc;
  function now() { return global.JMBoard && JMBoard.now ? JMBoard.now() : new Date(); }
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function mins(d) { return d.getHours() * 60 + d.getMinutes(); }
  function hm(m) { return Math.floor(m / 60) + ':' + ('0' + m % 60).slice(-2); }
  function on(d) { return !(global.JMSchool && !JMSchool.isDefault) && (MODE === 'demo' || ymd(d) === DAY); }
  function log(type, detail) { try { document.dispatchEvent(new CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }
  function my() { try { var u = global.JMClassUser && JMClassUser.get(); return u && u.cls ? { course: u.cls.course, label: JMClassUser.clsLabel(u.cls).replace(/^(초|중|고|전공)/, '$1 ') } : null; } catch (e) { return null; } }

  // 지금 단계 → { k, line, tab(누르면 열 곳) }
  function phase(d) {
    var m = mins(d), left = ARRIVE - m, i;
    if (left > 10) return { k: 'before', line: '9시 10분, 4층 강당에서 만나요', tab: 'today' };
    if (left > 0) return { k: 'go', line: '4층 강당으로 가요! ' + left + '분 남았어요', tab: 'seat' };
    if (m < END) return { k: 'live', line: '지금 강당에서 하고 있어요', tab: 'today' };
    if (m < TRUCK[0][0]) return { k: 'soon', line: '10시에 푸드트럭이 열려요', tab: 'truck' };
    for (i = 0; i < TRUCK.length; i++) if (m < TRUCK[i][1]) return { k: 'truck', i: i, line: '푸드트럭, 지금은 ' + TRUCK[i][2] + ' 차례!', tab: 'truck' };
    return { k: 'end', line: '서로 칭찬하는 말을 나눠요', tab: 'cheer' };
  }

  // ───── 소리(설정 메뉴의 소리 끄기·버튼 소리·음량을 따라요) ─────
  var ctx = null;
  function tone(freqs) {
    var p; try { p = JSON.parse(localStorage.getItem('jm-weather.soundPrefs') || 'null') || {}; } catch (e) { p = {}; }
    if (global.JMCtl) p = JMCtl.sound(p);
    if (p.master === false || p.chime === false) return;
    try { ctx = ctx || new (global.AudioContext || global.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { return; }
    var v = p.volume == null || isNaN(+p.volume) ? 0.7 : Math.max(0, Math.min(1, +p.volume));
    freqs.forEach(function (f, i) {
      var t = ctx.currentTime + i * 0.13, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16 * v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.45);
    });
  }

  // ───── 그림 ─────
  function hotdog(c) {
    return '<svg class="' + (c || '') + '" viewBox="0 0 60 130" aria-hidden="true"><rect x="26" y="88" width="8" height="40" rx="4" fill="#E8C48A" stroke="#8A5A2B" stroke-width="2"/>' +
      '<rect x="10" y="4" width="40" height="92" rx="20" fill="#D98A3D" stroke="#7A4215" stroke-width="3"/><path d="M19 22v44" stroke="#F0B26B" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M22 20l17 9-17 10 17 10-17 10 17 10-15 9" fill="none" stroke="#D6372E" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function truckSvg() {
    var stripes = ''; for (var i = 0; i < 8; i++) stripes += '<path d="M' + (44 + i * 23) + ' 52h23v20a11.5 11.5 0 0 1-23 0z" fill="' + (i % 2 ? '#fff' : '#38A3DB') + '" stroke="#1E5F86" stroke-width="2"/>';
    function wheel(x) { return '<g transform="translate(' + x + ' 186)"><g class="pd-wheel"><circle r="24" fill="#333B45"/><circle r="12" fill="#D8DEE5"/><path d="M-10 0h20M0-10v20" stroke="#7C8894" stroke-width="3"/></g></g>'; }
    return '<svg viewBox="0 0 340 214" aria-hidden="true"><ellipse cx="170" cy="207" rx="150" ry="6" fill="rgba(0,0,0,.28)"/>' +
      '<path d="M14 44a12 12 0 0 1 12-12h222a12 12 0 0 1 12 12v140H14z" fill="#fff" stroke="#24506B" stroke-width="4"/>' +
      '<path d="M260 66h34c10 0 15 5 19 14l13 34v70h-66z" fill="#7CC46B" stroke="#24506B" stroke-width="4"/><path d="M272 78h20c6 0 9 3 11 8l9 26h-40z" fill="#CFEFFF" stroke="#24506B" stroke-width="3"/>' +
      '<path d="M16 160q60-26 122-6t120-10v38H16z" fill="#7CC46B"/><rect x="48" y="66" width="176" height="64" rx="4" fill="#5B3A22"/>' +
      '<g class="pd-chef"><circle cx="100" cy="106" r="19" fill="#FFE0C2"/><path d="M82 98a18 18 0 0 1 36 0z" fill="#E0352B"/><circle cx="93" cy="107" r="2.4" fill="#333"/><circle cx="107" cy="107" r="2.4" fill="#333"/><path d="M94 114q6 6 12 0" fill="none" stroke="#333" stroke-width="2.4" stroke-linecap="round"/></g>' +
      '<g transform="translate(150 78) scale(.42)">' + hotdog().replace(/^<svg[^>]*>|<\/svg>$/g, '') + '</g><g transform="translate(184 78) scale(.42)">' + hotdog().replace(/^<svg[^>]*>|<\/svg>$/g, '') + '</g>' +
      '<rect x="38" y="128" width="196" height="12" rx="4" fill="#E8C48A" stroke="#8A5A2B" stroke-width="2.5"/>' + stripes +
      '<circle cx="318" cy="150" r="7" fill="#FFE27A" stroke="#24506B" stroke-width="2.5"/>' + wheel(74) + wheel(276) + '</svg>';
  }
  function bunny(c) { return '<img class="' + c + '" src="img/praise/bunny.webp?v=' + encodeURIComponent(global.APP_V || '') + '" alt="">'; }

  var CSS =
    '#praiseDay{position:absolute;inset:0;z-index:2;pointer-events:none;font-family:Jua,"Malgun Gothic",sans-serif}#praiseDay[hidden]{display:none}' +
    '#praiseDay button{font:inherit;border:0;margin:0;cursor:pointer;pointer-events:auto;-webkit-tap-highlight-color:transparent}#praiseDay button:focus-visible{outline:5px solid #FFD94D;outline-offset:4px}' +
    // 현수막
    '.pd-ban{position:absolute;left:560px;top:352px;width:800px;height:212px;padding:0;background:none;transform-origin:50% 0;animation:pdDrop .9s cubic-bezier(.3,1.4,.5,1) both,pdSway 7s ease-in-out .9s infinite}' +
    '.pd-ban:before,.pd-ban:after{content:"";position:absolute;top:-26px;width:5px;height:40px;background:#F3E3C0;box-shadow:0 0 0 1px rgba(80,50,20,.4)}.pd-ban:before{left:46px}.pd-ban:after{right:46px}' +
    '.pd-cloth{position:absolute;inset:0;display:flex;align-items:center;gap:22px;padding:0 26px 0 18px;box-sizing:border-box;border-radius:18px;overflow:hidden;text-align:left;color:#fff;background:linear-gradient(#5CC3F5,#2F9FE0);border:7px solid #fff;box-shadow:0 12px 24px rgba(0,0,0,.4)}' +
    '.pd-ban .pd-bun{width:172px;height:172px;border-radius:50%;border:6px solid #FFD94D;flex:none;object-fit:cover;animation:pdNod 3.2s ease-in-out infinite}' +
    '.pd-tx{flex:1;min-width:0;position:relative}.pd-tx b{display:block;font-weight:400;font-size:82px;line-height:1.05;letter-spacing:-1px;color:#fff;text-shadow:0 4px 0 #D94F6B,0 0 3px #D94F6B;white-space:nowrap}.pd-tx b em{font-style:normal;color:#FFE86B}' +
    '.pd-ln{display:inline-block;margin-top:10px;padding:10px 20px 8px;border-radius:999px;background:#fff;color:#A3214A;font-size:30px;line-height:1.1;white-space:nowrap}' +
    '.pd-ban.go .pd-ln,.pd-ban.live .pd-ln{background:#FFE86B}.pd-tap{position:absolute;right:18px;top:-14px;z-index:2;padding:7px 16px 5px;border-radius:999px;background:#E0352B;color:#fff;font-size:24px;box-shadow:0 4px 8px rgba(0,0,0,.3)}' +
    '.pd-sn{position:absolute;top:-14px;width:10px;height:10px;border-radius:50%;background:#fff;opacity:.85;animation:pdSnow 6s linear infinite}' +
    // 푸드트럭 임시 단추
    '.pd-truck{position:absolute;left:1000px;top:764px;width:350px;height:222px;padding:0;background:none;animation:pdDrive 3.6s cubic-bezier(.2,.7,.3,1) .4s both}' +
    '.pd-truck>svg{position:absolute;left:0;top:0;width:350px;height:220px;overflow:visible}.pd-wheel{animation:pdSpin 1.2s linear 3}.pd-chef{animation:pdHop 1.8s ease-in-out infinite}' +
    '.pd-lab{position:absolute;left:50%;bottom:20px;transform:translateX(-50%);padding:7px 18px 5px;border-radius:999px;background:#fff;color:#1E5F86;font-size:25px;white-space:nowrap;box-shadow:0 3px 8px rgba(0,0,0,.35);border:3px solid #38A3DB}' +
    '.pd-st{position:absolute;left:158px;top:-4px;width:16px;height:16px;border-radius:50%;background:#fff;opacity:0;animation:pdSteam 3s ease-out 4s infinite}.pd-st.b{left:192px;animation-delay:5.4s}' +
    // 활동 창
    '.pdm{padding:4px 26px 24px;color:#263449}.pdm-hero{display:flex;align-items:center;gap:20px;margin:8px 0 14px;padding:12px 24px;border-radius:22px;color:#fff;background:linear-gradient(120deg,#5CC3F5,#2387CC)}' +
    '.pdm-hero img{width:104px;height:104px;border-radius:50%;border:5px solid #FFD94D}.pdm-hero h3{margin:0;font-weight:400;font-size:42px;text-shadow:0 3px 0 #1A6BA6}.pdm-hero p{margin:4px 0 0;font-size:23px}.pdm-now{margin-left:auto;padding:14px 22px 12px;border-radius:18px;background:#FFE86B;color:#8A1D40;font-size:27px;white-space:nowrap}' +
    '.pdm-tabs{display:flex;gap:10px;margin-bottom:16px}.pdm-tabs button{flex:1;font:inherit;font-size:27px;padding:13px 8px 11px;border-radius:18px;border:3px solid #CFE3F2;background:#F3F9FD;color:#3F566B;cursor:pointer}.pdm-tabs button[aria-selected=true]{background:#C8325A;border-color:#C8325A;color:#fff}' +
    '.pdm-body{min-height:540px}.pdm h4{margin:0 0 12px;font-weight:400;font-size:29px;color:#1C5E86}.pdm h4 small{font-size:22px;color:#5A6B7C;margin-left:8px}' +
    '.pdm-show{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:24px}.pdm-c{position:relative;padding:20px 8px 16px;border-radius:20px;background:#FFF6DF;border:3px solid #F6DC9A;text-align:center;font-size:25px;line-height:1.25;animation:pdIn .5s ease-out both}.pdm-c span{display:block;font-size:64px;line-height:1.2}.pdm-c i{position:absolute;left:12px;top:10px;width:36px;height:36px;line-height:39px;border-radius:50%;background:#C8325A;color:#fff;font-style:normal;font-size:22px}' +
    '.pdm-rows{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}.pdm-r{padding:14px 4px 11px;border-radius:16px;background:#EEF5FA;border:4px solid transparent;text-align:center;font-size:20px;color:#3F566B}.pdm-r b{display:block;font-weight:400;font-size:30px;color:#263449}.pdm-r.mine{border-color:#38A3DB;background:#E3F4FD}.pdm-r.now{background:#FFE86B;border-color:#E0352B}.pdm-r.past{opacity:.55}.pdm-r em{display:block;font-style:normal;font-size:18px;margin-top:4px;min-height:22px;color:#B4231A}' +
    '.pdm-note{margin:14px 0 0;font-size:24px;color:#A3214A}' +
    '.pdm-order{position:relative;display:flex;align-items:center;gap:28px;margin-top:18px;padding:16px 26px;border-radius:22px;background:linear-gradient(#DFF3FF,#F4FBFF)}.pdm-order>svg{flex:none;width:330px;height:208px;overflow:visible}.pdm-od{flex:1;text-align:center;min-height:200px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px}.pdm-od p{margin:0;font-size:31px}' +
    '.pdm-big{font:inherit;font-size:31px;padding:17px 34px 14px;border:0;border-radius:22px;background:#E0352B;color:#fff;box-shadow:0 6px 0 #9E1F18;cursor:pointer}.pdm-big:active{transform:translateY(4px);box-shadow:0 2px 0 #9E1F18}.pdm-hd{width:62px;height:134px;animation:pdPop .7s cubic-bezier(.3,1.6,.5,1) both}' +
    '.pdm-cheer{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.pdm-cheer button{font:inherit;font-size:28px;padding:22px 8px 18px;border-radius:22px;border:4px solid #F8C4D2;background:#FFF1F5;color:#8A1D40;cursor:pointer}.pdm-cheer button span{display:block;font-size:62px;line-height:1.2}.pdm-cheer button:active{transform:scale(.96)}' +
    '.pdm-say{position:relative;height:150px;margin-top:18px;border-radius:22px;background:#2387CC;color:#fff;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:52px}.pdm-say b{font-weight:400;animation:pdPop .6s cubic-bezier(.3,1.6,.5,1) both}.pdm-say i{position:absolute;bottom:-40px;font-style:normal;font-size:36px;animation:pdUp 2.6s ease-out both}' +
    '@keyframes pdDrop{from{transform:translateY(-60px) scaleY(.1);opacity:0}}@keyframes pdSway{0%,100%{transform:rotate(-.5deg)}50%{transform:rotate(.5deg)}}@keyframes pdNod{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg) scale(1.03)}}@keyframes pdSnow{to{transform:translate(18px,240px)}}' +
    '@keyframes pdDrive{from{transform:translateX(1100px)}}@keyframes pdSpin{to{transform:rotate(-360deg)}}@keyframes pdHop{0%,100%{transform:none}50%{transform:translateY(-5px)}}@keyframes pdSteam{0%{opacity:0;transform:none}25%{opacity:.8}100%{opacity:0;transform:translateY(-46px) scale(1.9)}}' +
    '@keyframes pdIn{from{opacity:0;transform:translateY(18px)}}@keyframes pdPop{from{opacity:0;transform:scale(.3)}}@keyframes pdUp{to{transform:translateY(-210px) rotate(25deg);opacity:0}}' +
    'body.calm #praiseDay *,html.fx-lite #praiseDay *,.pdm.calm *{animation:none!important}body.calm .pd-st,html.fx-lite .pd-st,body.calm .pd-sn,html.fx-lite .pd-sn{display:none}' +
    '@media (prefers-reduced-motion:reduce){#praiseDay *,.pdm *{animation:none!important}.pd-st,.pd-sn{display:none}}html.mg-zoom #praiseDay{visibility:hidden!important}';

  // ───── 첫 화면: 현수막 + 푸드트럭 단추 ─────
  function build() {
    var layer = $('sceneLayer'); if (!layer) return false;
    var st = document.createElement('style'); st.id = 'praiseDayCss'; st.textContent = CSS; document.head.appendChild(st);
    var snow = ''; for (var i = 0; i < 7; i++) snow += '<span class="pd-sn" style="left:' + (6 + i * 14) + '%;animation-delay:-' + (i * 2.3 % 6).toFixed(1) + 's"></span>';
    el = document.createElement('div'); el.id = 'praiseDay';
    el.innerHTML = '<button type="button" class="pd-ban"><span class="pd-cloth">' + snow + bunny('pd-bun') + '<span class="pd-tx"><b>오늘은 <em>칭찬의 날!</em></b><span class="pd-ln"></span></span></span><span class="pd-tap" aria-hidden="true">▶ 눌러요</span></button>' +
      '<button type="button" class="pd-truck" aria-label="푸드트럭 시간 보기">' + truckSvg() + '<span class="pd-st"></span><span class="pd-st b"></span><span class="pd-lab">▶ 푸드트럭</span></button>';
    layer.appendChild(el);
    el.querySelector('.pd-ban').addEventListener('click', function () { open(phase(now()).tab); });
    el.querySelector('.pd-truck').addEventListener('click', function () { open('truck'); });
    return true;
  }
  function update() {
    var d = now(), show = on(d), p = show ? phase(d) : null, s = show ? p.k + p.line : '';
    if (s === sig) return;
    if (show && !el && !build()) return;
    sig = s;
    if (!show) { if (el) { el.parentNode.removeChild(el); el = null; $('praiseDayCss').remove(); } return; }
    var b = el.querySelector('.pd-ban'); b.className = 'pd-ban ' + p.k; b.querySelector('.pd-ln').textContent = p.line;
    b.setAttribute('aria-label', '오늘은 칭찬의 날. ' + p.line + '. 누르면 자세한 안내');
  }

  // ───── 활동 창 ─────
  function todayTab() {
    return '<h4>🎤 강당에서 <small>오전 9시 10분 ~ 9시 40분 · 4층 강당</small></h4><div class="pdm-show">' + SHOW.map(function (x, i) { return '<div class="pdm-c" style="animation-delay:' + i * 0.15 + 's"><i>' + (i + 1) + '</i><span>' + x[0] + '</span>' + x[1] + '<br>' + x[2] + '</div>'; }).join('') + '</div>' +
      '<h4>🚚 그다음, 푸드트럭 <small>필로티 · 쿠폰을 꼭 가져가요</small></h4>' + rows();
  }
  function rows() {
    var m = mins(now()), u = my();
    return '<div class="pdm-rows">' + TRUCK.map(function (t) {
      var cur = m >= t[0] && m < t[1], mine = !!(u && t[3] && u.course === t[3]);
      return '<div class="pdm-r' + (mine ? ' mine' : '') + (cur ? ' now' : m >= t[1] ? ' past' : '') + '"><b>' + t[2] + '</b>' + hm(t[0]) + '~' + hm(t[1]) + '<em>' + (cur ? '지금 차례!' : mine ? '우리 과정' : '') + '</em></div>';
    }).join('') + '</div>';
  }
  function seatTab() {
    var u = my(), target = pickCls || (u && u.label) || '', i = LEFT.indexOf(target), side = '왼쪽';
    if (i < 0) { i = RIGHT.indexOf(target); side = '오른쪽'; }
    function seat(c) {
      var k = { '초': 'e', '중': 'm', '고': 'h', '전': 'j' }[c.charAt(0)], hit = c === target;
      return '<button type="button" class="cbs ' + k + (hit ? ' on' : '') + '" data-cls="' + c + '">' + (hit ? '<span class="cbs-pin" aria-hidden="true">🚩</span>' : '') + c + '</button>';
    }
    return '<div class="cb-seatwrap"><div class="cb-hall"><div class="cb-stage">무 대</div><div class="cb-cols"><div class="cb-col">' + LEFT.map(seat).join('') + '</div><div class="cb-aisle"><span>이동통로</span></div><div class="cb-col">' + RIGHT.map(seat).join('') + '</div></div></div>' +
      '<div class="cb-side"><div class="cb-found' + (i >= 0 ? ' yes' : '') + '" aria-live="polite">' + (i >= 0 ? '<b>' + esc(target) + '</b> 자리는<br>무대를 보고 ' + side + ',<br>앞에서 ' + (i + 1) + '번째 줄이에요' : '우리 반을 눌러 자리를 찾아요') + '</div>' +
      '<div class="cb-legend"><span class="e">초등</span><span class="m">중학</span><span class="h">고등</span><span class="j">전공과</span></div><p class="pdm-note">9시 10분까지 4층 강당에 도착해요</p></div></div>';
  }
  var STEPS = [['푸드트럭에서 쿠폰을 내요', '🎟️ 쿠폰 내기'], ['먹고 싶은 간식을 말해요', '💬 “핫도그 주세요”'], ['간식을 받고 인사해요', '💬 “고맙습니다”']];
  function truckTab() {
    return '<h4>우리 과정 시간에 가요 <small>필로티 · 학생 간식은 옛날핫도그</small></h4>' + rows() + '<p class="pdm-note">🎟️ 쿠폰이 있어야 간식을 받을 수 있어요!</p>' +
      '<div class="pdm-order">' + truckSvg() + '<div class="pdm-od" aria-live="polite">' + (step < 3 ? (step === 2 ? hotdog('pdm-hd') : '') + '<p>주문 연습 ' + (step + 1) + ' · ' + STEPS[step][0] + '</p><button type="button" class="pdm-big" data-step>' + STEPS[step][1] + '</button>' :
        '<p>👏 주문을 참 잘했어요!</p><button type="button" class="pdm-big" data-step>다시 해 볼래요</button>') + '</div></div>';
  }
  function cheerTab(say) {
    return '<h4>친구에게 칭찬을 보내요 <small>칭찬을 누르고, 친구를 보며 말해요</small></h4><div class="pdm-cheer">' + CHEER.map(function (c, i) { return '<button type="button" data-cheer="' + i + '"><span>' + c[0] + '</span>' + c[1] + '</button>'; }).join('') + '</div>' +
      '<div class="pdm-say" aria-live="polite">' + (say == null ? '어떤 칭찬을 할까요?' : [0, 1, 2, 3, 4, 5, 6].map(function (i) { return '<i style="left:' + (6 + i * 14) + '%;animation-delay:' + (i * 3 % 7) * 0.12 + 's" aria-hidden="true">' + (i % 2 ? '⭐' : CHEER[say][0]) + '</i>'; }).join('') + '<b>' + CHEER[say][1] + '</b>') + '</div>' +
      (sent ? '<p class="pdm-note">지금까지 칭찬 ' + sent + '번! 칭찬이 쌓이고 있어요</p>' : '');
  }
  var TABS = [['today', '🎤 오늘의 차례'], ['seat', '🪑 우리 반 자리'], ['truck', '🚚 푸드트럭'], ['cheer', '👏 칭찬 보내기']];
  function open(tab) {
    if (!global.JMBoard || !JMBoard.openModal) return;
    step = 0; sent = 0;
    var calm = document.body.classList.contains('calm') || document.documentElement.classList.contains('fx-lite');
    JMBoard.openModal('<div class="m-head"><span class="m-title">칭찬의 날</span><button type="button" class="m-x" data-close aria-label="닫기">' + (JMBoard.X || '✕') + '</button></div><div class="pdm' + (calm ? ' calm' : '') + '">' +
      '<div class="pdm-hero">' + bunny('') + '<div><h3>서울정문학교 칭찬의 날</h3><p>12월 24일 목요일 · 우리 모두 칭찬해요</p></div><div class="pdm-now">' + esc(phase(now()).line) + '</div></div>' +
      '<div class="pdm-tabs" role="tablist">' + TABS.map(function (t) { return '<button type="button" role="tab" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div><div class="pdm-body"></div></div>',
      { name: 'praise', cls: 'pdm-box', label: '칭찬의 날', width: 1180 });
    var root = $('modalBox').querySelector('.pdm'), body = root.querySelector('.pdm-body');
    function show(t, arg) {
      root.querySelectorAll('[data-tab]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === t)); });
      body.innerHTML = t === 'seat' ? seatTab() : t === 'truck' ? truckTab() : t === 'cheer' ? cheerTab(arg) : todayTab();
    }
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.tab) show(b.dataset.tab);
      else if (b.dataset.cls) { pickCls = b.dataset.cls; tone([659, 880]); show('seat'); }
      else if (b.dataset.step != null) { step = (step + 1) % 4; tone(step === 3 ? [523, 659, 784, 1047] : [784]); show('truck'); }
      else if (b.dataset.cheer) { sent++; tone([523, 659, 784, 1047]); show('cheer', +b.dataset.cheer); }
    });
    show(tab || 'today');
    log('popup', 'praise_detail');
  }

  global.JMPraiseDay = { open: open, update: update, phase: phase };
  function start() {
    update(); setInterval(update, 15000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) update(); });
    var o = Q.get('praiseopen'); if (o && on(now())) setTimeout(function () { open(o); }, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window);
