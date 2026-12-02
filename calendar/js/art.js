/*
 * art.js — 오늘의 달력 그림(모두 직접 그린 SVG): 행사 그림 · 요일 그림(해·달·불·물·나무·금·흙) · 계절 그림 · 별 · 달
 * window.JMCalArt = { ICONS, WD, wdPic(i, size), SEASON_PIC, SEASON_BG, seasonOf(m), EVENT_WORD, svgUri(svg) }
 * 활동 화면·학습지·PPT 가 같이 써요. (외부 그림·라이선스 모르는 그림은 쓰지 않아요)
 */
(function (global) {
  'use strict';
  // ===== 색 =====
  var WD = [ // 요일 카드: 글자색 · 바탕 · 그림 이름
    { c: '#E8463B', bg: '#FDE3E1', pic: '해' }, { c: '#404040', bg: '#FFF4C2', pic: '달' },
    { c: '#404040', bg: '#FFE3D6', pic: '불' }, { c: '#404040', bg: '#DDF3FB', pic: '물' },
    { c: '#404040', bg: '#E3F5DD', pic: '나무' }, { c: '#404040', bg: '#FFF0C9', pic: '금' },
    { c: '#2F7FD0', bg: '#DCEAFB', pic: '흙' }
  ];

  // ===== 그림(모두 직접 그린 그림) =====
  function face(cx, cy, k) {
    k = k || 1;
    var ex = 12.6 * k, r = 4.2 * k;
    return '<circle cx="' + (cx - ex) + '" cy="' + cy + '" r="' + r + '" fill="#404040"/><circle cx="' + (cx + ex) + '" cy="' + cy + '" r="' + r + '" fill="#404040"/>' +
      '<circle cx="' + (cx - ex + 1.4 * k) + '" cy="' + (cy - 1.4 * k) + '" r="' + (1.4 * k) + '" fill="#FFF"/><circle cx="' + (cx + ex + 1.4 * k) + '" cy="' + (cy - 1.4 * k) + '" r="' + (1.4 * k) + '" fill="#FFF"/>' +
      '<ellipse cx="' + (cx - 19.8 * k) + '" cy="' + (cy + 7.2 * k) + '" rx="' + (4.5 * k) + '" ry="' + (2.9 * k) + '" fill="#FF8FA3" opacity=".8"/><ellipse cx="' + (cx + 19.8 * k) + '" cy="' + (cy + 7.2 * k) + '" rx="' + (4.5 * k) + '" ry="' + (2.9 * k) + '" fill="#FF8FA3" opacity=".8"/>' +
      '<path d="M' + (cx - 5.4 * k) + ',' + (cy + 5.4 * k) + ' Q' + cx + ',' + (cy + 10.8 * k) + ' ' + (cx + 5.4 * k) + ',' + (cy + 5.4 * k) + '" stroke="#404040" stroke-width="' + (2.9 * k) + '" stroke-linecap="round" fill="none"/>';
  }
  function tile(bg, inner, body) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect x="8" y="8" width="240" height="240" rx="64" fill="' + bg + '"/><circle cx="128" cy="132" r="94" fill="' + inner + '"/>' +
      '<path d="M44,52 Q60,28 96,24" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round" fill="none" opacity="0.7"/>' + body + '</svg>';
  }
  var G = '<g stroke="#404040" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">';
  var ICONS = {
    calendar: tile('#00B0F0', '#8CDBF8', G + '<rect x="46" y="62" width="164" height="150" rx="22" fill="#FFFFFF"/><path d="M46,84 Q46,62 68,62 L188,62 Q210,62 210,84 L210,104 L46,104 Z" fill="#FE91A1"/><path d="M88,46 L88,76M168,46 L168,76" fill="none"/></g>' +
      [78, 103, 153, 178].map(function (x) { return [132, 158, 184].map(function (y) { return '<circle cx="' + x + '" cy="' + y + '" r="5" fill="#A9A9A9"/>'; }).join(''); }).join('') +
      '<circle cx="128" cy="132" r="5" fill="#A9A9A9"/><circle cx="128" cy="184" r="5" fill="#A9A9A9"/><circle cx="128" cy="158" r="17" fill="#FFD36B" stroke="#404040" stroke-width="5"/><path d="M120,158 L126,165 L137,151" stroke="#404040" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'),
    fieldtrip: tile('#FFD36B', '#FFEBBC', G + '<path d="M100,70 Q100,46 128,46 Q156,46 156,70" fill="none"/><rect x="70" y="66" width="116" height="146" rx="36" fill="#00B0F0"/><rect x="92" y="150" width="72" height="46" rx="14" fill="#80D8F8"/><path d="M110,150 L110,168 M146,150 L146,168" fill="none" stroke-width="4"/></g>' + face(128, 108, 1)),
    vacation: tile('#8ED1C0', '#D6F0E8', '<circle cx="196" cy="66" r="20" fill="#FFD45C" stroke="#404040" stroke-width="5"/>' + G + '<path d="M106,96 L106,80 Q106,68 118,68 L138,68 Q150,68 150,80 L150,96" fill="none"/><rect x="62" y="94" width="132" height="108" rx="22" fill="#FF9F7A"/><path d="M94,96 L94,200 M162,96 L162,200" fill="none" stroke-width="5"/></g>' +
      '<path d="M174,170 l4,9 10,1 -7,7 2,10 -9,-5 -9,5 2,-10 -7,-7 10,-1z" fill="#FFD45C" stroke="#404040" stroke-width="3" stroke-linejoin="round"/>' + face(128, 140, 1.1)),
    festival: tile('#FF9FB0', '#FFE0E6', G + '<path d="M96,108 Q100,78 128,86 Q156,78 160,108 Z" fill="#F25C78"/><path d="M84,122 Q70,204 128,206 Q186,204 172,122 Q160,106 128,108 Q96,106 84,122 Z" fill="#F25C78"/><rect x="90" y="100" width="76" height="16" rx="8" fill="#FFD45C"/></g>' +
      '<circle cx="104" cy="184" r="7" fill="#FFD45C"/><circle cx="152" cy="184" r="7" fill="#FFD45C"/>' + face(128, 150, 1.1)),
    holiday: tile('#FFB4A2', '#FFE5DE', G + '<rect x="58" y="66" width="140" height="140" rx="22" fill="#FFFFFF"/><path d="M58,88 Q58,66 80,66 L176,66 Q198,66 198,88 L198,104 L58,104 Z" fill="#F25C54"/><path d="M96,52 L96,80M160,52 L160,80" fill="none"/>' +
      '<path d="M128,116 l11,22 24,3 -18,17 5,24 -22,-12 -22,12 5,-24 -18,-17 24,-3z" fill="#FFD45C" stroke-width="5"/></g>' + face(128, 152, .8)),
    christmas: tile('#FFB3B3', '#FFE6E6', G + '<rect x="116" y="186" width="24" height="24" rx="4" fill="#B07A4A"/><path d="M128,58 L170,118 L150,118 L184,166 L72,166 L106,118 L86,118 Z" fill="#4CB963"/></g>' +
      '<path d="M128,34 l6,12 13,2 -10,9 3,13 -12,-7 -12,7 3,-13 -10,-9 13,-2z" fill="#FFD45C" stroke="#404040" stroke-width="4" stroke-linejoin="round"/><circle cx="98" cy="156" r="6" fill="#F25C54"/><circle cx="160" cy="150" r="6" fill="#00B0F0"/><circle cx="146" cy="104" r="5" fill="#FFD45C"/>' + face(128, 128, .95)),
    closure: tile('#C9B6E4', '#EDE4F7', G + '<rect x="78" y="116" width="100" height="86" rx="12" fill="#FFF4C2"/><path d="M60,128 L128,68 L196,128 Z" fill="#FF8C8C"/><rect x="138" y="160" width="26" height="42" rx="8" fill="#A8D8F0"/></g>' +
      '<path d="M176,48 h18 l-18,20 h18" stroke="#7A5BB0" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' + face(112, 148, .95)),
    ceremony: tile('#7FD3F5', '#D4F1FC', '<path d="M128,72 L128,36" stroke="#404040" stroke-width="5" stroke-linecap="round"/><path d="M128,36 L160,46 L128,56 Z" fill="#F25C54" stroke="#404040" stroke-width="4" stroke-linejoin="round"/>' +
      G + '<rect x="68" y="108" width="120" height="94" rx="12" fill="#FFFFFF"/><path d="M58,114 L128,72 L198,114 Z" fill="#FFD45C"/><rect x="80" y="148" width="24" height="24" rx="5" fill="#A8D8F0" stroke-width="4"/><rect x="152" y="148" width="24" height="24" rx="5" fill="#A8D8F0" stroke-width="4"/><rect x="114" y="166" width="28" height="36" rx="6" fill="#FFB4A2" stroke-width="4"/></g>' + face(128, 132, .8)),
    event: tile('#FFD36B', '#FFF1C7', '<path d="M30,62 Q128,100 226,62" stroke="#404040" stroke-width="4" fill="none"/>' +
      [[52, 72, '#F25C78'], [90, 84, '#00B0F0'], [166, 84, '#4CB963'], [204, 72, '#9B7BD0']].map(function (f) { return '<path d="M' + (f[0] - 12) + ',' + (f[1] - 4) + ' L' + (f[0] + 12) + ',' + (f[1] + 2) + ' L' + (f[0] - 2) + ',' + (f[1] + 26) + ' Z" fill="' + f[2] + '" stroke="#404040" stroke-width="3" stroke-linejoin="round"/>'; }).join('') +
      '<path d="M128,98 l17,34 37,5 -27,26 7,37 -34,-18 -34,18 7,-37 -27,-26 37,-5z" fill="#FF9F43" stroke="#404040" stroke-width="6" stroke-linejoin="round"/>' + face(128, 158, .9)),
    birthday: tile('#F7A8C8', '#FDE2EE', G + '<rect x="122" y="80" width="12" height="32" rx="4" fill="#8ED1C0" stroke-width="4"/><rect x="88" y="110" width="80" height="38" rx="12" fill="#FF9FB0"/><rect x="66" y="144" width="124" height="62" rx="16" fill="#FFE3B3"/></g>' +
      '<path d="M128,56 Q140,70 128,80 Q116,70 128,56 Z" fill="#FF9F43" stroke="#404040" stroke-width="4" stroke-linejoin="round"/><path d="M70,160 Q86,172 102,160 Q118,172 134,160 Q150,172 166,160 Q178,170 186,160" stroke="#FF9FB0" stroke-width="6" fill="none" stroke-linecap="round"/>' + face(128, 180, .95)),
    star: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50,6 l13,28 30,4 -22,21 6,31 -27,-15 -27,15 6,-31 -22,-21 30,-4z" fill="#FFD45C" stroke="#404040" stroke-width="5" stroke-linejoin="round"/>' + face(50, 52, .7) + '</svg>',
    moon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M64,12 A40,40 0 1,0 88,72 A32,32 0 1,1 64,12 Z" fill="#FFE27A" stroke="#C9A100" stroke-width="5" stroke-linejoin="round"/></svg>'
  };
  var EVENT_WORD = { fieldtrip: '체험학습', vacation: '방학', festival: '명절', holiday: '쉬는 날', christmas: '성탄절', closure: '쉬는 날', ceremony: '학교 행사', event: '행사', birthday: '생일' };

  // 요일 그림(해·달·불·물·나무·금·흙)
  var WD_PIC = [
    '<circle cx="50" cy="50" r="20" fill="#FFC93C" stroke="#F29A00" stroke-width="4"/><path d="M50,10v12M50,78v12M10,50h12M78,50h12M22,22l8,8M70,70l8,8M22,78l8-8M70,30l8-8" stroke="#F29A00" stroke-width="6" stroke-linecap="round"/>',
    '<path d="M60,12 A38,38 0 1,0 88,70 A30,30 0 1,1 60,12 Z" fill="#FFE27A" stroke="#D9A400" stroke-width="5" stroke-linejoin="round"/>',
    '<path d="M50,8 C62,30 82,40 78,64 C75,82 62,92 50,92 C38,92 25,82 22,64 C19,46 34,40 38,22 C44,34 46,40 50,8 Z" fill="#FF7A45" stroke="#D94E1F" stroke-width="4" stroke-linejoin="round"/><path d="M50,46 C58,58 66,64 62,76 C60,84 54,88 50,88 C46,88 40,84 38,76 C36,66 46,60 50,46 Z" fill="#FFC93C"/>',
    '<path d="M50,8 C64,30 78,46 78,64 A28,28 0 0,1 22,64 C22,46 36,30 50,8 Z" fill="#5BC0EB" stroke="#2A8FBF" stroke-width="4" stroke-linejoin="round"/><path d="M36,62 A14,14 0 0,0 46,78" stroke="#FFF" stroke-width="5" fill="none" stroke-linecap="round"/>',
    '<rect x="43" y="56" width="14" height="34" rx="4" fill="#B07A4A" stroke="#7A4E2A" stroke-width="3"/><circle cx="50" cy="40" r="28" fill="#6CC56C" stroke="#3E9A3E" stroke-width="4"/>',
    '<circle cx="50" cy="50" r="36" fill="#FFD45C" stroke="#D9A400" stroke-width="5"/><circle cx="50" cy="50" r="24" fill="none" stroke="#D9A400" stroke-width="4"/><path d="M40,40 L60,60M60,40 L40,60" stroke="#FFF3B8" stroke-width="5" stroke-linecap="round"/>',
    '<path d="M8,84 Q50,30 92,84 Z" fill="#C08A5A" stroke="#8A5A32" stroke-width="4" stroke-linejoin="round"/><path d="M50,58 L50,36" stroke="#3E9A3E" stroke-width="5" stroke-linecap="round"/><path d="M50,42 Q38,30 30,38 Q40,48 50,42 Z M50,40 Q62,26 72,34 Q62,46 50,40 Z" fill="#6CC56C" stroke="#3E9A3E" stroke-width="3"/>'
  ];
  function wdPic(i, size) { return '<svg xmlns="http://www.w3.org/2000/svg" width="' + (size || 100) + '" height="' + (size || 100) + '" viewBox="0 0 100 100">' + WD_PIC[i] + '</svg>'; }

  // 계절 그림(달 고르기 카드)
  var SEASON_PIC = {
    winter: '<svg viewBox="0 0 24 24" fill="none" stroke="#2F8FD0" stroke-width="2.2" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/><path d="M9.5 3.8L12 6l2.5-2.2M9.5 20.2L12 18l2.5 2.2"/></svg>',
    spring: '<svg viewBox="0 0 24 24"><g fill="#F59AB8" stroke="#E0688F" stroke-width="1"><circle cx="12" cy="6.5" r="3.6"/><circle cx="17.2" cy="10.3" r="3.6"/><circle cx="15.2" cy="16.4" r="3.6"/><circle cx="8.8" cy="16.4" r="3.6"/><circle cx="6.8" cy="10.3" r="3.6"/></g><circle cx="12" cy="12" r="2.6" fill="#FFD45C"/></svg>',
    summer: '<svg viewBox="0 0 24 24" fill="none" stroke="#F29A00" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5" fill="#FFC93C"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>',
    autumn: '<svg viewBox="0 0 24 24"><path d="M12 2l1.8 4.2 3.6-1.6-.9 4 4.3.6-3 3 2.2 2.2-4.2.6.4 4.1L12 17l-4.2 2.1.4-4.1-4.2-.6 2.2-2.2-3-3 4.3-.6-.9-4 3.6 1.6z" fill="#F07B2C" stroke="#C4561A" stroke-width="1" stroke-linejoin="round"/><path d="M12 17v5" stroke="#8A4A1C" stroke-width="2" stroke-linecap="round"/></svg>'
  };
  var SEASON_BG = { winter: '#E3F1FB', spring: '#FDE7EF', summer: '#FFF3D1', autumn: '#FCE6D6' };
  function seasonOf(m) { return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'; }
  // 공연·발표회(무대와 음표), 운동회(공과 깃발)
  ICONS.show = tile('#B9A7F0', '#E9E2FB', G + '<path d="M50,64 L206,64 L206,84 L50,84 Z" fill="#F25C78"/><path d="M50,84 Q66,150 56,206 L92,206 Q100,140 86,84 Z" fill="#F25C78"/><path d="M206,84 Q190,150 200,206 L164,206 Q156,140 170,84 Z" fill="#F25C78"/><rect x="46" y="200" width="164" height="14" rx="6" fill="#B07A4A"/></g>' +
    '<path d="M118,118 L118,168" stroke="#404040" stroke-width="6" stroke-linecap="round"/><path d="M118,118 L148,110 L148,156" stroke="#404040" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="110" cy="170" rx="11" ry="8" fill="#404040"/><ellipse cx="140" cy="158" rx="11" ry="8" fill="#404040"/>');
  ICONS.sports = tile('#9ED98A', '#DDF3D4', G + '<path d="M70,206 L70,60" fill="none"/><path d="M70,62 L130,78 L70,98 Z" fill="#FFD45C"/><circle cx="150" cy="158" r="46" fill="#FFFFFF"/><path d="M150,112 L150,204 M104,158 L196,158" fill="none" stroke-width="4"/><path d="M118,124 Q150,158 118,192 M182,124 Q150,158 182,192" fill="none" stroke-width="4"/></g>' + face(150, 150, .7));
  EVENT_WORD.show = '공연'; EVENT_WORD.sports = '운동회';

  function svgUri(svg) {
    if (svg.indexOf('xmlns=') < 0) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  global.JMCalArt = { ICONS: ICONS, WD: WD, wdPic: wdPic, WD_PIC: WD_PIC, SEASON_PIC: SEASON_PIC, SEASON_BG: SEASON_BG, seasonOf: seasonOf, EVENT_WORD: EVENT_WORD, svgUri: svgUri };
})(window);
