/*
 * anim-cards.js — 「움직이는 보기 그림」 도우미 (서울정문학교 정문학교 상황판 · 글을 거의 못 읽는 학생용)
 * ------------------------------------------------------------
 * 정지 아이콘보다 움직이는 그림이 이해가 잘 돼서, 날씨 고르기·미세먼지 고르기 카드의 그림 둘레에 느린 움직임(CSS)만 얹어요.
 * 이 파일은 글(HTML 문자열)만 만들어요 — 정답·낱말·보기는 활동 파일이 그대로 정하고, 여기서는 그림을 감싸기만 해요.
 *   JMAnimCards.wx(id, artHtml, fill)        날씨: clear · mostly_cloudy · cloudy · rain · snow · fog · wind  (artHtml = 기존 <img>)
 *   JMAnimCards.dust(kind, artHtml, opts)    미세먼지: g1 좋음 · g2 보통 · g3 나쁨 · g4 매우나쁨(opts.mask = 마스크 그림 주소) · mask · nomask
 *                                            · 인라인 선 그림(winshut · winopen · inside · outside)은 활동 파일 그림에 ac-* 클래스를 달아 두어요
 *   JMAnimCards.supported(kind)              움직임 그림이 있는 이름인지
 * 안전: 번쩍임·깜빡임 없음(투명도는 천천히 바뀌기만) · 주기 2~4초 · 움직임은 css/anim-cards.css 한 곳에서만 —
 *       prefers-reduced-motion · ?fx=lite(html.fx-lite) · html.mg-zoom · 인쇄에서는 정지 그림이에요(wrapper 는 그대로, 애니메이션만 꺼요).
 * 가볍게: 카드 한 장에 움직이는 조각 2~8개, 모두 transform/opacity(그림 다시 그리기 없음).
 * 이름은 모두 ac- 로 시작해요. 새 외부 호출 없음.
 */
(function (global) {
  'use strict';
  var WX = {
    clear: '<i class="ac-glow"></i><i class="ac-ray"></i>',
    mostly_cloudy: '<i class="ac-cl a"></i><i class="ac-cl b"></i>',
    cloudy: '<i class="ac-cl a"></i><i class="ac-cl b"></i><i class="ac-cl c"></i>',
    rain: drops('ac-drop', [[7, 18, -.2], [20, 52, -1.4], [33, 8, -2.0], [66, 36, -.8], [80, 66, -1.8], [93, 26, -1.1]]),
    snow: drops('ac-flake', [[6, 12, -.3], [19, 58, -2.4], [31, 30, -1.3], [44, 74, -3.0], [58, 6, -.9], [70, 46, -2.0], [82, 22, -3.3], [94, 62, -1.6]]),
    fog: '<i class="ac-fsun"></i><i class="ac-fb a"></i><i class="ac-fb b"></i><i class="ac-fb c"></i>',
    wind: '<i class="ac-pole"></i><i class="ac-flag"></i><i class="ac-leaf"></i>'
  };
  // 좋음: 맑은 공기 방울 3개 · 나쁨: 뿌연 알갱이 4개 + 기침 숨 2개 · 매우나쁨: 알갱이 6개 + 마스크
  var DUST = {
    g1: '<i class="ac-air" style="--x:4%;--dl:-.2s"></i><i class="ac-air" style="--x:82%;--dl:-1.5s"></i><i class="ac-air s" style="--x:70%;--dl:-2.6s"></i>',
    g2: '',
    g3: dp([[2, 10, 6, -4], [88, 18, -7, 5], [8, 74, 5, -6], [84, 70, -6, -4]]) + '<i class="ac-cf" style="--dl:0s"></i><i class="ac-cf b"></i>',
    g4: dp([[2, 8, 6, -4], [90, 14, -7, 5], [6, 40, 7, 3], [92, 58, -6, -3], [10, 82, 5, -6], [82, 84, -6, -5]]),
    mask: '',
    nomask: '<i class="ac-air" style="--x:6%;--dl:-.6s"></i><i class="ac-air s" style="--x:80%;--dl:-2.0s"></i>'
  };
  function drops(cls, a) { return a.map(function (d) { return '<i class="' + cls + '" style="--x:' + d[0] + '%;--y:' + d[1] + '%;--dl:' + d[2] + 's"></i>'; }).join(''); }
  function dp(a) { return a.map(function (d, i) { return '<i class="ac-dp" style="--x:' + d[0] + '%;--y:' + d[1] + '%;--dx:' + d[2] + '%;--dy:' + d[3] + '%;--dl:-' + (i * 0.55).toFixed(2) + 's"></i>'; }).join(''); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /** 날씨 그림: art 는 기존 그림(<img> 등) 글. fill=true 이면 칸을 꽉 채워요(날씨 고르기 카드) */
  function wx(id, art, fill) {
    if (!WX.hasOwnProperty(id)) return art || '';
    return '<span class="ac ac-on ac-wx ac-wx-' + id + (fill ? ' ac-fill' : '') + '" data-ac="' + id + '">' + WX[id] + '<span class="ac-art">' + (art || '') + '</span></span>';
  }
  /** 미세먼지 그림: kind g1~g4 · mask · nomask (얼굴·마스크 <img>), 그 밖의 이름(winshut …)은 선 그림에 달린 ac-* 클래스만 켜요 */
  function dust(kind, art, o) {
    o = o || {};
    var extra = DUST.hasOwnProperty(kind) ? DUST[kind] : '';
    if (kind === 'g4' && o.mask) extra += '<img class="ac-mask" src="' + esc(o.mask) + '" alt="">';
    return '<span class="ac ac-on ac-d ac-d-' + kind + '" data-ac="' + kind + '">' + extra + '<span class="ac-art">' + (art || '') + '</span></span>';
  }
  function supported(kind) { return WX.hasOwnProperty(kind) || DUST.hasOwnProperty(kind) || /^(winshut|winopen|inside|outside)$/.test(kind); }

  // 스타일 시트가 없으면 스스로 달아요(활동 파일이 늦게 불러 와도 움직임이 켜지게). 이미 있으면 그대로.
  var d = global.document;
  if (d && d.head && !d.querySelector('link[href*="anim-cards.css"]')) {
    var l = d.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/anim-cards.css' + (global.APP_V ? '?v=' + global.APP_V : ''); l.setAttribute('data-ac', '1'); d.head.appendChild(l);
  }

  var API = { wx: wx, dust: dust, supported: supported, WX_IDS: Object.keys(WX), DUST_IDS: Object.keys(DUST) };
  global.JMAnimCards = API;
  if (typeof module === 'object' && module && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : window);
