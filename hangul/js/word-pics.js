/*
 * word-pics.js — 「글자 짝꿍」 낱말 그림 한 곳(낱말과 그림이 맞는지 여기서 정해요)
 * ------------------------------------------------------------------
 * 이모지·상황판 아이콘이 낱말과 맞지 않던 것(더워요=털모자, 비=우산, 눈=눈사람, 냉장고=얼음 …)을 직접 그린 그림으로 바꿔요.
 * 그림을 고르는 차례(resolve): 선생님 사진·급식 사진 → 진짜 사진(PHOTOS, img/words/<낱말>.webp · 찍은 사람은 img/words/CREDITS.md) → 여기 그림(PICS)·이미 있는 그림 파일(IMGS) → 상황판이 준 그림 → 이모지 → 「소리를 들어요」 카드
 *   · 맞는 그림이 없으면 엉뚱한 그림 대신 「소리를 들어요」 카드가 나와요. 글자(정답)는 그림에 넣지 않아요(요일·달 숫자는 달력 모양이라 숫자·그림으로만).
 *   · 같은 글자 다른 뜻: 「눈」은 날씨·계절에서 온 것이면 내리는 눈, 아니면 얼굴의 눈이에요(SKY_SNOW).
 * 모든 낱말을 눈으로 보는 곳: hangul/check/ (낱말·그림 점검 페이지). 낱말이나 그림을 더하면 거기에도 저절로 나와요.
 * 공개: HangulWordPics = { PICS, IMGS, PHOTOS, resolve(item), html(item), LISTEN }
 */
(function (global) {
  'use strict';
  var doc = global.document;
  var BASE = (function () { try { return doc.currentScript.src.replace(/js\/word-pics\.js.*$/, ''); } catch (e) { return ''; } })(); // …/hangul/
  var K = '#5B4636', S = 'stroke="' + K + '" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"';
  // 짧은 그리기 도구(120×120)
  function c(x, y, r, f, o) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '" ' + (o == null ? S : o) + '/>'; }
  function el(x, y, a, b, f, o) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + a + '" ry="' + b + '" fill="' + f + '" ' + (o == null ? S : o) + '/>'; }
  function r(x, y, w, h, q, f, o) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + q + '" fill="' + f + '" ' + (o == null ? S : o) + '/>'; }
  function p(d, f, o) { return '<path d="' + d + '" fill="' + f + '" ' + (o == null ? S : o) + '/>'; }
  function l(d, col, w) { return '<path d="' + d + '" fill="none" stroke="' + (col || K) + '" stroke-width="' + (w || 3.5) + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function g(cls, s, tr) { return '<g' + (cls ? ' class="' + cls + '"' : '') + (tr ? ' transform="' + tr + '"' : '') + '>' + s + '</g>'; }
  function em(ch, x, y, size) { return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" text-anchor="middle">' + ch + '</text>'; }
  function eyes(x, y, d) { return c(x - d, y, 3, K, '') + c(x + d, y, 3, K, ''); }
  var N = '';   // 테두리 없음

  // ── 되풀이해 쓰는 조각 ──
  var cloud = function (x, y, k, f) { return g('', p('M22 60a17 17 0 010-34 24 24 0 0146-8 20 20 0 0120 42z', f), 'translate(' + x + ' ' + y + ') scale(' + k + ')'); };
  var sun = function (x, y, R, face) { var s = '', i, a; for (i = 0; i < 8; i++) { a = i * Math.PI / 4; s += 'M' + (x + Math.cos(a) * (R + 6)).toFixed(1) + ' ' + (y + Math.sin(a) * (R + 6)).toFixed(1) + 'L' + (x + Math.cos(a) * (R + 14)).toFixed(1) + ' ' + (y + Math.sin(a) * (R + 14)).toFixed(1); } return g('wp-spin', l(s, '#E39A00', 5)) + c(x, y, R, '#FFC83D') + (face ? eyes(x, y - 3, R * .35) + l('M' + (x - 8) + ' ' + (y + 8) + 'q8 7 16 0') : ''); };
  var drop = function (x, y) { return p('M' + x + ' ' + y + 'q-7 11 0 15 7-4 0-15z', '#4FA8E0', 'stroke="#21709E" stroke-width="2.5" stroke-linejoin="round"'); };
  var flake = function (x, y, R) { var s = '', i, a; for (i = 0; i < 3; i++) { a = i * Math.PI / 3 + Math.PI / 6; s += 'M' + (x - Math.cos(a) * R).toFixed(1) + ' ' + (y - Math.sin(a) * R).toFixed(1) + 'L' + (x + Math.cos(a) * R).toFixed(1) + ' ' + (y + Math.sin(a) * R).toFixed(1); } return l(s, '#4FA8E0', 3.5); };
  var leaf = function (x, y, rot, f) { return g('', p('M0-9q10 5 0 18q-10-13 0-18z', f, 'stroke="' + K + '" stroke-width="2"') + l('M0-4V12', K, 1.8), 'translate(' + x + ' ' + y + ') rotate(' + rot + ')'); };
  var maple = function (x, y, k, f) { return g('', p('M0-24l6 12 10-6-3 13 13 2-10 8 4 9-14-3-6 1-6-1-14 3 4-9-10-8 13-2-3-13 10 6z', f) + l('M0 8V26'), 'translate(' + x + ' ' + y + ') scale(' + k + ')'); };
  var thermo = function (lv, f) { return r(96, 22, 14, 62, 7, '#fff') + c(103, 92, 11, f) + '<rect x="100" y="' + (78 - lv) + '" width="6" height="' + (lv + 10) + '" rx="3" fill="' + f + '"/>'; };   // 온도계 높이가 4칸마다 달라요
  // 토끼 얼굴(모자 없음). skin 볼 색, mouth 입 모양
  var bunny = function (o) { return p('M34 52C22 18 30 6 38 10c8 4 10 22 9 36z', '#fff') + p('M66 52C78 18 70 6 62 10c-8 4-10 22-9 36z', '#fff') + p('M36 38C31 20 35 16 38 19c3 3 4 12 4 20z', '#FFC3CF', N) + p('M64 38C69 20 65 16 62 19c-3 3-4 12-4 20z', '#FFC3CF', N) +
    el(50, 68, 33, 27, o.face || '#fff') + el(30, 76, 7, 5, o.cheek || '#FFB3A3', N) + el(70, 76, 7, 5, o.cheek || '#FFB3A3', N) + (o.eyes || eyes(50, 67, 12)) + el(50, 74, 3.5, 2.5, '#F0805F', N) + (o.mouth || l('M43 80q7 7 14 0')) + (o.more || ''); };
  var shop = function (awn, sign) { return r(16, 44, 88, 64, 4, '#FFF3D6') + r(72, 72, 22, 36, 3, '#B98A5A') + c(88, 91, 1.8, '#FFE27A', N) + p('M12 44l8-20h80l8 20z', awn) + l('M34 24l-5 20M56 24l-2 20M78 24l5 20', '#fff', 5) + p('M12 44q8 12 16 0 8 12 16 0 8 12 16 0 8 12 16 0 8 12 16 0 8 12 16 0z', awn) + c(43, 80, 22, '#fff') + em(sign, 43, 91, 30); };
  var face = function (f, eye, mouth) { return c(60, 60, 44, f) + eye + mouth; };
  var cal = function (body) { return r(16, 22, 88, 84, 10, '#fff') + p('M16 42V32q0-10 10-10h68q10 0 10 10v10z', '#F0805F') + l('M38 14v16M82 14v16', K, 5) + body; };
  // 요일: 일주일 일곱 칸 가운데 그 요일 칸만 색칠 + 그 요일을 뜻하는 그림(해·달·불·물·나무·금·흙)
  var DAYPIC = [
    c(60, 82, 15, '#FFC83D') + l('M60 58v4M60 102v3M36 82h4M80 82h4M43 65l3 3M77 65l-3 3', '#E39A00', 4),
    p('M66 62a21 21 0 100 40 24 24 0 01 0-40z', '#FFE27A'),
    p('M60 58c4 10 18 16 16 30-1 10-8 15-16 15s-15-5-16-15c0-8 6-11 7-18 5 3 7 6 7 9 3-6 4-13 2-21z', '#F0805F') + p('M60 84c6 6 7 9 6 13-1 4-3 6-6 6s-6-2-6-6c0-5 4-7 6-13z', '#FFD84A', N),
    p('M60 58q-22 28-16 38 5 8 16 8t16-8q6-10-16-38z', '#4FA8E0') + l('M52 92q2 5 7 6', '#CDE9FA', 3.5),
    r(55, 86, 10, 19, 2, '#B07A4F') + c(60, 72, 16, '#6CC067'),
    p('M44 100l5-15h22l5 15zM52 84l4-13h16l4 13z', '#FFC83D') + l('M56 91h8M61 77h6', '#FFF3B8', 3),
    p('M34 103q8-26 26-26t26 26z', '#B98A5A') + c(52, 94, 2, '#7A5A3A', N) + c(66, 90, 2, '#7A5A3A', N) + c(72, 98, 2, '#7A5A3A', N) + l('M60 77V66', '#5DB35A') + p('M60 67q-10 0-11-8 10-1 11 8zM60 67q0-9 11-9-1 9-11 9z', '#6CC067', 'stroke="' + K + '" stroke-width="2"')];
  var DAYCOL = ['#EE5B4B', '#F2B705', '#F0805F', '#4FA8E0', '#5DB35A', '#E39A00', '#8A6A4A'];
  var day = function (i) { var s = '', k; for (k = 0; k < 7; k++) s += r(20 + k * 11.6, 46, 9.4, 9.4, 2, k === i ? DAYCOL[i] : '#EFE6DA', k === i ? 'stroke="' + K + '" stroke-width="2.4"' : ''); return cal(s + DAYPIC[i]); };
  // 어제·오늘·내일: 날짜 세 장 가운데 그 장만 크게 색칠, 화살표로 방향
  var near = function (i) { var s = '', k; for (k = 0; k < 3; k++) { var on = k === i; s += r(8 + k * 36, on ? 34 : 42, 32, on ? 46 : 32, 6, on ? '#FFE27A' : '#F3EEE7', on ? S : 'stroke="#C9BBAA" stroke-width="2.5"') + r(8 + k * 36, on ? 34 : 42, 32, 11, 5, on ? '#F0805F' : '#D9CDBE', on ? S : 'stroke="#C9BBAA" stroke-width="2.5"'); }
    s += c(60, 100, 6, i === 1 ? '#F0805F' : '#C9BBAA', N); s += i === 0 ? g('wp-sway', l('M50 100H20M30 90l-11 10 11 10', '#F0805F', 6)) : i === 2 ? g('wp-sway', l('M70 100h30M90 90l11 10-11 10', '#F0805F', 6)) : g('wp-bob', p('M60 80l-9-0 9 12 9-12z', '#F0805F', N)); return s; };
  var month = function (n) { return cal('<text x="60" y="92" font-size="46" font-weight="900" text-anchor="middle" fill="' + K + '" font-family="Noto Sans KR,Malgun Gothic,sans-serif">' + n + '</text>'); };
  var tree = function (f, extra) { return el(60, 106, 40, 7, '#DDEBC8', N) + p('M54 106V70h12v36z', '#B07A4F') + c(38, 54, 20, f) + c(82, 54, 20, f) + c(60, 38, 24, f) + p('M30 50h60v18H36z', f, N) + (extra || ''); };
  var dot = function (a, R, f) { return a.map(function (q) { return c(q[0], q[1], R, f, N); }).join(''); };

  var noodle = function (soup, line, top) { return p('M8 56h104q-4 48-52 48T8 56z', '#fff') + el(60, 56, 52, 19, soup) + l('M24 54q10-10 20 0t20 0 20 0 14-2M30 63q10-8 20 0t20 0 18-2', line, 5) + top; };
  var pencil = function (x, f) { return p('M' + x + ' 34h16v72h-16z', f) + p('M' + x + ' 34l8-22 8 22z', '#FFE3BD') + p('M' + (x + 5) + ' 20l3-8 3 8z', f, N); };
  var room = r(20, 34, 62, 62, 4, '#FFF3D6');
  var smile = l('M44 74q16 14 32 0'), flat = l('M46 76h28'), frown = l('M44 80q16-14 32 0');
  var P = {
    // ── 날씨 ──
    '맑음': sun(60, 60, 28, 1),
    '구름': r(4, 4, 112, 112, 22, '#CBE8FA', N) + g('wp-drift', cloud(8, 24, 1.05, '#fff')) + g('wp-drift2', cloud(62, 74, .5, '#fff')),
    '흐림': r(4, 4, 112, 112, 22, '#D5DADF', N) + g('wp-drift2', cloud(38, 8, .75, '#8E99A5')) + g('wp-drift', cloud(2, 34, 1.05, '#AEB8C2')),
    '비': cloud(6, 4, 1.08, '#C7D3DE') + g('wp-fall', drop(34, 76) + drop(62, 76) + drop(88, 76)) + g('wp-fall wp-late', drop(48, 92) + drop(76, 92)),
    '소나기': cloud(6, 0, 1.08, '#8E99A5') + g('wp-fall', l('M30 74l-8 22M46 74l-12 34M62 74l-8 22M78 74l-12 34M94 74l-8 22', '#2F86C1', 5)) + l('M12 113q8-5 16 0M50 114q8-5 16 0M88 113q8-5 16 0', '#4FA8E0', 3.5),
    '눈#': cloud(6, 2, 1.08, '#DDE6EE') + g('wp-fall', flake(32, 82, 8) + flake(62, 82, 8) + flake(92, 82, 8)) + g('wp-fall wp-late', flake(46, 104, 8) + flake(78, 104, 8)),
    '천둥': cloud(6, 2, 1.08, '#7F8A97') + g('wp-glow', p('M62 60L40 90h16l-8 26 30-36H62l10-20z', '#FFD84A')),
    '바람': g('wp-drift', l('M10 44h58c18 0 18-26 2-26-10 0-12 8-10 13M10 62h84c20 0 20-28 3-28-9 0-12 8-10 13M22 80h48c18 0 18 26 2 26-9 0-12-7-10-12', '#5BA9C9', 7)) + g('wp-drift2', leaf(28, 28, 60, '#6CC067') + leaf(98, 88, 110, '#6CC067')),
    '안개': p('M18 100l28-58 22 36 14-20 24 42z', '#B9C8BE', N) + g('wp-drift', l('M8 44h58M80 44h30M20 62h84', '#DCE3E8', 11)) + g('wp-drift2', l('M8 80h40M62 80h50M22 98h72', '#C3CED6', 11)),
    '더워요': c(16, 18, 12, '#FFC83D') + l('M34 18h6M16 36v6M29 31l5 5', '#E39A00', 4) + bunny({ face: '#FFE1D8', cheek: '#F0705A', eyes: l('M33 66l8 3-8 3M67 66l-8 3 8 3'), mouth: p('M42 80h16q-1 12-8 12t-8-12z', '#C94F45') + p('M46 87h8v6q-4 5-8 0z', '#FF9DAA', N), more: g('wp-fall', drop(26, 48) + drop(78, 50)) }) + thermo(48, '#EE5B4B'),
    '따뜻해요': bunny({ eyes: l('M34 68q4-5 8 0M58 68q4-5 8 0'), more: g('wp-bob', em('🌸', 14, 32, 20)) + g('wp-bob wp-late', em('🌸', 16, 104, 18)) + em('🌸', 82, 112, 16) }) + thermo(32, '#F59E3B'),
    '쌀쌀해요': bunny({ mouth: l('M44 82h12'), more: p('M24 90q26 14 52 0l2 9q-28 15-56 0z', '#F2B5A0') + g('wp-drift', l('M4 22h16M2 34h22', '#8FB7CC', 4)) + g('wp-sway', leaf(12, 58, 40, '#E08A3C') + leaf(84, 112, 80, '#D9603B')) }) + thermo(16, '#5BA9C9'),
    '추워요': g('wp-shake', bunny({ face: '#DCEBFA', cheek: '#9CC3E8', eyes: l('M33 64l8 4-8 4M67 64l-8 4 8 4'), mouth: l('M40 83l4-4 4 4 4-4 4 4 4-4', K, 3), more: p('M20 90q30 16 60 0l2 11q-32 17-64 0z', '#EE5B4B') + p('M62 99l12-3 5 18-13 2z', '#EE5B4B') })) + flake(11, 24, 8) + flake(12, 62, 7) + flake(84, 14, 7) + thermo(2, '#2F6FB5'),
    // ── 공기 ── (좋음 파랑 · 보통 초록 · 나쁨 주황 · 매우나쁨 빨강 = 상황판 미세먼지 색 순서)
    '좋음': face('#7CC4F2', eyes(60, 52, 15), smile), '보통': face('#8ED08A', eyes(60, 52, 15), flat), '나쁨': face('#F7B04A', eyes(60, 52, 15), frown),
    '매우나쁨': face('#EE6A5B', l('M38 48l12 7-12 7M82 48l-12 7 12 7'), p('M42 88q18-24 36 0z', '#8E2F28')),
    '미세먼지': r(4, 4, 112, 112, 22, '#E6DCC8', N) + p('M12 112V62h22v50M40 112V44h26v68M72 112V56h34v56z', '#C2B59C', N) + g('wp-drift', dot([[22, 30], [50, 22], [84, 34], [100, 70], [30, 74], [62, 60], [80, 92], [18, 98], [48, 96]], 5, '#8A7657') + dot([[36, 46], [70, 16], [104, 22], [12, 54], [92, 52], [66, 82], [34, 108]], 3, '#8A7657')),
    '공기': bunny({ eyes: l('M34 68q4 4 8 0M58 68q4 4 8 0'), mouth: c(50, 83, 4.5, '#C94F45') }) + g('wp-drift', l('M64 84h28c14 0 13-18 2-18M66 92h36M64 100h18c12 0 11 14 1 14', '#5BA9C9', 5)),
    '창문': r(18, 14, 84, 88, 6, '#CBE8FA') + cloud(28, 28, .5, '#fff') + l('M60 14v88M18 58h84', '#fff', 9) + l('M60 14v88M18 58h84') + r(12, 100, 96, 10, 4, '#D9A066'),
    '환기': r(30, 16, 60, 82, 4, '#CBE8FA') + p('M30 16L8 28v82l22-12z', '#EAF6FD') + p('M90 16l22 12v82L90 98z', '#EAF6FD') + g('wp-drift', l('M34 42h34c12 0 12-15 2-15M32 58h50M34 74h30c12 0 12 15 2 15', '#3E9CC4', 5)),
    // ── 계절 ──
    '봄': tree('#FFC3D5', dot([[36, 46], [54, 30], [70, 44], [84, 56], [48, 60], [66, 24]], 4, '#fff') + g('wp-fall', dot([[26, 84], [92, 82], [78, 94]], 3.5, '#FF9DB8')) + em('🌷', 22, 112, 20) + em('🌷', 98, 112, 20)),
    '여름': r(4, 4, 112, 112, 22, '#CBE8FA', N) + sun(34, 34, 15) + p('M4 72q14-8 28 0t28 0 28 0 28 0v26q0 18-18 18H22Q4 116 4 98z', '#4FA8E0', N) + p('M44 116q10-24 72-22v4q0 18-18 18z', '#F6DDA4', N) + p('M80 100V56', '#fff') + p('M52 62q28-34 56 0z', '#EE5B4B') + p('M70 62q10-34 20 0z', '#fff'),
    '가을': tree('#F0883C', dot([[36, 50], [60, 28], [82, 52]], 5, '#F9C74F')) + g('wp-fall', leaf(26, 86, 30, '#D9603B') + leaf(94, 84, 100, '#F9C74F')) + leaf(40, 108, 80, '#D9603B') + leaf(84, 109, 60, '#F0883C'),
    '겨울': r(4, 4, 112, 112, 22, '#BFDDF2', N) + p('M4 90q56-18 112 0v8q0 18-18 18H22Q4 116 4 98z', '#fff', N) + l('M30 100V46M30 66l-14-14M30 60l14-16M30 78l12-10', '#8A6A4A', 5) + c(80, 88, 19, '#fff') + c(80, 58, 14, '#fff') + eyes(80, 56, 5) + p('M80 61l10 3-10 2z', '#F0805F', N) + p('M66 69q14 7 28 0v6q-14 7-28 0z', '#EE5B4B') + g('wp-fall', dot([[16, 20], [48, 16], [100, 22], [60, 36], [106, 60]], 3.5, '#fff')),
    '단풍': maple(60, 58, 1.75, '#EE5B4B'),
    '낙엽': tree('#EADBC5', '').replace(/<circle[^>]*>/g, '').replace(/<path d="M30 50h60[^>]*>/, '') + l('M60 74L38 44M60 72l22-32M60 84V30M46 55l-16 0M74 50l16 2', '#B07A4F', 6) + g('wp-fall', leaf(30, 74, 30, '#D9603B') + leaf(92, 72, 100, '#F0883C')) + leaf(28, 106, 80, '#D9603B') + leaf(44, 110, 100, '#F9C74F') + leaf(78, 110, 70, '#F0883C') + leaf(95, 105, 120, '#D9603B'),
    '도토리': p('M34 52c0 34 14 50 26 56 12-6 26-22 26-56z', '#C98B4E') + p('M28 54q0-28 32-28t32 28z', '#7A5A3A') + l('M60 26V12', K, 6) + l('M40 44l8-8M54 46l10-10M70 46l8-7', '#A98058', 3) + l('M46 64q1 14 7 24', '#E9BE8C', 5),
    '부채': g('wp-sway', p('M60 98L12 52Q34 14 60 14t48 38z', '#7CC4F2') + l('M60 98L30 32M60 98L45 19M60 98V14M60 98l15-79M60 98l30-66', '#fff', 3) + p('M60 98L12 52Q34 14 60 14t48 38z', 'none') + c(60, 98, 6, '#B07A4F')),
    '수영': r(4, 4, 112, 112, 22, '#CBE8FA', N) + g('wp-bob', c(74, 50, 15, '#FFD9B0') + p('M59 48a15 15 0 0130 0z', '#EE5B4B') + eyes(76, 53, 5) + l('M58 70Q34 40 22 62', K, 13) + l('M58 70Q34 40 22 62', '#FFD9B0', 7)) + p('M4 72q14-9 28 0t28 0 28 0 28 0v26q0 18-18 18H22Q4 116 4 98z', '#4FA8E0', N) + g('wp-drift', l('M16 90q8-6 16 0t16 0M66 98q8-6 16 0t16 0', '#CDE9FA', 4)),
    '개나리': l('M14 106Q50 76 104 14', '#8A6A4A', 5) + [[28, 88], [50, 80], [50, 58], [74, 58], [76, 34], [98, 34]].map(function (q) { return g('', p('M0-2q-7-12 0-16 7 4 0 16zM2 0q12-7 16 0-4 7-16 0zM0 2q7 12 0 16-7-4 0-16zM-2 0q-12 7-16 0 4-7 16 0z', '#FFD84A', 'stroke="#C99700" stroke-width="2"') + c(0, 0, 3, '#E39A00', N), 'translate(' + q + ') scale(.95)'); }).join(''),
    // ── 학교 ──
    '교실': r(6, 10, 108, 100, 8, '#FFF3D6') + r(24, 20, 72, 34, 3, '#3E8E5A') + l('M34 34h22M34 43h34', '#fff', 3) + [[18, 68], [48, 68], [78, 68], [33, 88], [63, 88]].map(function (q) { return r(q[0], q[1], 24, 7, 2, '#D9A066', 'stroke="' + K + '" stroke-width="2.4"') + l('M' + (q[0] + 4) + ' ' + (q[1] + 7) + 'v9M' + (q[0] + 20) + ' ' + (q[1] + 7) + 'v9', K, 2.4); }).join(''),
    '책상': r(10, 40, 100, 14, 4, '#E3B47A') + l('M22 54v50M98 54v50', K, 8) + l('M22 54v50M98 54v50', '#C9D2DC', 3.5) + r(26, 54, 68, 16, 3, '#C98B4E') + r(34, 30, 30, 10, 2, '#7CC4F2') + r(38, 22, 24, 8, 2, '#EE5B4B'),
    '칠판': r(8, 18, 104, 70, 5, '#B98A5A') + r(15, 25, 90, 56, 2, '#3E8E5A') + l('M28 44q8-12 16 0t16 0M30 64h34', '#fff', 4) + r(20, 86, 80, 8, 3, '#D9A066') + r(74, 80, 16, 7, 2, '#F3EEE7') + l('M32 84h12', '#fff', 5),
    '지우개': g('', r(12, 40, 92, 40, 8, '#fff') + p('M44 40h52q8 0 8 8v24q0 8-8 8H44z', '#4FA8E0') + l('M44 53h60M44 67h60', '#fff', 5), 'rotate(-18 60 60)') + dot([[20, 104], [32, 108], [44, 103]], 3, '#B9ADA0'),
    '풀': r(40, 54, 40, 54, 7, '#FFD84A') + r(40, 70, 40, 20, 0, '#fff') + r(45, 28, 30, 26, 5, '#fff') + r(41, 48, 38, 9, 3, '#5DB35A') + l('M12 104q12-12 22-2', '#C9E7F7', 7) + g('', r(0, 0, 38, 24, 6, '#5DB35A'), 'translate(84 86) rotate(8) scale(.8)'),
    '색연필': pencil(16, '#EE5B4B') + pencil(40, '#FFC83D') + pencil(64, '#5DB35A') + pencil(88, '#4FA8E0'),
    '안': room + g('wp-bob', c(51, 74, 14, '#EE5B4B')) + l('M108 30L74 54M74 54h15M74 54V39', '#F0805F', 6),
    '밖': room + g('wp-bob', c(101, 82, 14, '#EE5B4B')) + l('M58 60L92 36M92 36H77M92 36v15', '#F0805F', 6),
    '씨앗': [[36, 44, -20], [74, 36, 25], [54, 74, 5], [88, 78, -30], [24, 84, 30]].map(function (q) { return g('', p('M0-16q16 14 8 26-8 8-16 0-8-12 8-26z', '#B98A5A') + l('M-3 2q-2 5 1 8', '#E9C894', 3), 'translate(' + q[0] + ' ' + q[1] + ') rotate(' + q[2] + ')'); }).join(''),
    '물통': r(38, 34, 44, 74, 12, '#8FD0F5') + r(38, 58, 44, 26, 0, '#fff') + drop(60, 62) + r(44, 18, 32, 16, 5, '#2F86C1') + l('M76 24q18 2 14 22'),
    '필통': r(10, 46, 100, 52, 16, '#8E7BD6') + l('M14 62h92', '#fff', 5) + l('M14 62h92', K, 2) + r(88, 58, 14, 8, 3, '#FFD84A') + g('', p('M0 0h9v26H0zM0 0l4.5-10L9 0z', '#FFC83D'), 'translate(28 22)') + g('', p('M0 0h9v26H0zM0 0l4.5-10L9 0z', '#EE5B4B'), 'translate(46 22)') + r(66, 16, 12, 30, 2, '#7CC4F2') + l('M66 24h5M66 32h5', K, 2),
    '게시판': r(10, 16, 100, 84, 6, '#B98A5A') + r(17, 23, 86, 70, 3, '#E9C894') + r(25, 32, 30, 24, 2, '#fff') + r(63, 30, 32, 32, 2, '#CBE8FA') + r(28, 64, 32, 22, 2, '#FFE27A') + r(68, 68, 24, 18, 2, '#FFC3D5') + dot([[40, 33], [79, 31], [44, 65], [80, 69]], 3.4, '#EE5B4B') + l('M31 42h18M31 49h12', '#B9ADA0', 2.5),
    '쓰레받기': p('M14 62h64l14 40H8z', '#4FA8E0') + p('M8 102h84l-4-10H12z', '#2F86C1') + l('M70 62L104 16', K, 13) + l('M70 62L104 16', '#4FA8E0', 7) + dot([[30, 84], [44, 78], [58, 86], [70, 80]], 3, '#8A7657'),
    '급식실': r(4, 8, 112, 104, 10, '#FFF3D6') + r(14, 16, 92, 26, 4, '#C9D2DC') + em('🍚', 32, 38, 20) + em('🍲', 60, 38, 20) + em('🥛', 88, 38, 20) + r(12, 70, 96, 11, 4, '#E3B47A') + l('M24 81v24M96 81v24', K, 5) + r(22, 60, 30, 9, 3, '#C9D2DC') + r(68, 60, 30, 9, 3, '#C9D2DC'),
    '보건실': r(4, 8, 112, 104, 10, '#EAF6FD') + c(60, 34, 18, '#fff') + p('M55 23h10v6h6v10h-6v6H55v-6h-6V29h6z', '#EE5B4B', N) + r(16, 72, 88, 16, 4, '#fff') + r(20, 62, 26, 13, 5, '#CBE8FA') + p('M50 72h54v16H50z', '#8FD0F5') + l('M18 60v44M102 72v32', K, 5),
    '운동장': r(4, 8, 112, 104, 14, '#BFE3F7', N) + p('M4 62h112v36q0 14-14 14H18Q4 112 4 98z', '#E3B983', N) + el(60, 88, 44, 15, 'none', 'stroke="#fff" stroke-width="4"') + l('M26 68V34h40v34', '#fff', 5) + l('M34 34v32M44 34v32M54 34v32M26 44h40M26 55h40', '#fff', 1.5) + em('⚽', 78, 96, 20),
    '서울정문학교': r(12, 46, 96, 60, 4, '#FFE9B8') + p('M40 46l20-22 20 22z', '#F0805F') + c(60, 40, 5, '#fff') + l('M60 24V6') + p('M60 7h20l-5 6 5 6H60z', '#4FA8E0') + [18, 34, 74, 90].map(function (x) { return r(x, 56, 12, 12, 2, '#8FD0F5', 'stroke="' + K + '" stroke-width="2.4"') + r(x, 76, 12, 12, 2, '#8FD0F5', 'stroke="' + K + '" stroke-width="2.4"'); }).join('') + r(50, 76, 20, 30, 3, '#B98A5A') + l('M60 76v30') ,
    // ── 급식·음식 ──
    '식판': r(6, 22, 108, 80, 12, '#D5DDE4') + r(14, 30, 28, 24, 6, '#F4F7FA') + r(46, 30, 28, 24, 6, '#F4F7FA') + r(78, 30, 28, 24, 6, '#F4F7FA') + r(14, 60, 44, 34, 10, '#F4F7FA') + r(62, 60, 44, 34, 10, '#F4F7FA'),
    '수저': el(38, 30, 14, 20, '#D5DDE4') + r(34.5, 48, 7, 62, 3.5, '#D5DDE4') + r(70, 10, 6, 100, 3, '#D5DDE4') + r(84, 10, 6, 100, 3, '#D5DDE4'),
    '우유': p('M30 44L44 24h32l14 20z', '#8FD0F5') + r(42, 12, 36, 13, 3, '#4FA8E0') + r(30, 44, 60, 66, 4, '#fff') + p('M30 92h60v14q0 4-4 4H34q-4 0-4-4z', '#8FD0F5') + em('🐮', 60, 83, 34),
    '김밥': el(60, 70, 48, 34, '#2B3A33') + el(60, 66, 48, 34, '#2B3A33') + el(60, 65, 40, 27, '#fff', N) + c(48, 58, 8, '#F0883C', N) + c(66, 55, 8, '#FFD84A', N) + c(76, 68, 8, '#5DB35A', N) + c(58, 73, 8, '#EE8A8A', N) + c(43, 71, 6, '#B98A5A', N),
    '떡볶이': p('M10 60h100q-4 44-50 44T10 60z', '#fff') + el(60, 60, 50, 17, '#E2452F') + g('', r(20, 44, 38, 13, 6.5, '#F7F0E6') + r(48, 36, 38, 13, 6.5, '#F7F0E6') + r(60, 52, 38, 13, 6.5, '#F7F0E6') + r(30, 56, 34, 12, 6, '#F7F0E6')) + p('M20 50q16 8 34 0M52 42q16 8 32 0M64 58q14 8 32 0', 'none', 'stroke="#E2452F" stroke-width="5" stroke-linecap="round"') + dot([[44, 50], [78, 46], [70, 68]], 3, '#5DB35A'),
    '짜장면': noodle('#4A2E22', '#8A5A3A', l('M50 44l16-8M58 47l16-8M66 50l14-7', '#6CC067', 4)),
    '짬뽕': noodle('#E2452F', '#FFD9A0', el(44, 50, 8, 5, '#4B5560') + p('M72 52q-2-14 12-12 8 4 2 12-4-6-14 0z', '#FF9A7A') + dot([[58, 46], [66, 60]], 3.5, '#6CC067')),
    '냉면': noodle('#D8E6EA', '#8E7A66', el(60, 46, 11, 8, '#fff') + c(60, 46, 5, '#FFC83D', N) + r(30, 48, 11, 10, 2, '#EAF6FD', 'stroke="#8FB7CC" stroke-width="2.5"') + r(80, 50, 11, 10, 2, '#EAF6FD', 'stroke="#8FB7CC" stroke-width="2.5"')),
    '식혜': p('M8 56h104q-4 48-52 48T8 56z', '#fff') + el(60, 56, 52, 19, '#EAD3A2') + [[34, 54], [48, 62], [62, 52], [76, 60], [88, 53], [58, 66]].map(function (q) { return el(q[0], q[1], 4.5, 2.6, '#fff', 'stroke="#B99A66" stroke-width="1.5"'); }).join('') + dot([[44, 50], [72, 49]], 3, '#B07A4F'),
    '참외': g('', el(60, 62, 48, 32, '#FFD23F') + l('M14 62h92M20 47q40-16 80 0M20 77q40 16 80 0', '#fff', 5) + el(60, 62, 48, 32, 'none') + l('M108 62h8', '#7A9A3A', 6), 'rotate(-18 60 60)'),
    '무': g('', p('M38 40q22-10 44 0 6 30-10 52-8 12-12 20-4-8-12-20-16-22-10-52z', '#fff') + p('M38 40q22-10 44 0l1 12q-22 8-46 0z', '#BFE3A8', N) + p('M38 40q22-10 44 0 6 30-10 52-8 12-12 20-4-8-12-20-16-22-10-52z', 'none') + p('M60 37Q36 30 32 8q22 4 28 29zM60 37Q84 30 88 8 66 12 60 37zM60 36q-10-18 0-32 10 14 0 32z', '#5DB35A')),
    '파': g('', p('M52 62h16v36q-8 10-16 0z', '#fff') + p('M52 62L36 12l10-4 14 40L74 8l10 4-16 50z', '#5DB35A') + l('M54 102l-6 12M60 104v12M66 102l6 12', '#B9ADA0', 3)),
    '두부': p('M14 50l30-18h62L78 50z', '#FFFDF4') + r(14, 50, 64, 46, 3, '#FFF3D6') + p('M78 50l28-18v44L78 96z', '#EAD9B0') + p('M52 40l12-6 14 2-12 7z', '#5DB35A', N),
    '콩나물': [[34, 20, 0], [62, 12, 1], [88, 24, 0]].map(function (q) { return l('M' + q[0] + ' ' + (q[1] + 12) + 'q' + (q[2] ? 16 : -14) + ' 34 0 78', K, 9) + l('M' + q[0] + ' ' + (q[1] + 12) + 'q' + (q[2] ? 16 : -14) + ' 34 0 78', '#fff', 4) + p('M' + (q[0] - 14) + ' ' + (q[1] + 8) + 'q0-14 14-12 14-2 14 12-4 10-14 4-10 6-14-4z', '#FFD84A') + l('M' + q[0] + ' ' + (q[1] - 3) + 'v12', K, 2.4); }).join(''),
    '송편': p('M8 72Q14 34 54 40q30 6 26 32-36 18-72 0z', '#BFE3A8') + l('M20 66q24-16 48 0', '#8DBB74', 3) + p('M42 100q6-36 42-32 32 6 28 32-36 14-70 0z', '#FFC3D5') + l('M54 94q22-14 46 0', '#E08AA5', 3),
    '떡': r(18, 78, 84, 20, 6, '#fff') + r(18, 58, 84, 20, 6, '#BFE3A8') + r(18, 38, 84, 20, 6, '#FFD9E3') + r(18, 22, 84, 16, 6, '#FFF3B8') + dot([[36, 30], [60, 29], [82, 31]], 3.5, '#8A4B3A'),
    '감': el(60, 68, 40, 34, '#F7933A') + p('M60 40L42 52l18-4 18 4zM28 50l20-3-10 12zM92 50l-20-3 10 12z', '#5DB35A') + l('M60 40V24', '#7A5A3A', 6) + l('M34 72q2 12 11 17', '#FFC58A', 5),
    '호두': c(60, 62, 42, '#C98B4E') + l('M60 20q-8 20 0 42t0 42') + l('M42 36q-14 8-6 20t-6 20M50 54q-8 8 0 18t-4 16M78 36q14 8 6 20t6 20M70 54q8 8 0 18t4 16', '#8A5A30', 3.5),
    '호박': el(32, 70, 22, 32, '#F0883C') + el(88, 70, 22, 32, '#F0883C') + el(46, 70, 20, 35, '#F59E3B') + el(74, 70, 20, 35, '#F59E3B') + el(60, 70, 15, 36, '#F9B252') + p('M54 36q0-14 12-20l6 8q-8 4-6 12z', '#5DB35A'),
    '도라지': l('M60 70v40', '#5DB35A', 6) + l('M60 94q22-4 30-18', '#5DB35A', 5) + p('M60 14l14 20 24 2-16 18 6 24-28-10-28 10 6-24L22 36l24-2z', '#9A7BD6') + c(60, 52, 9, '#FFE27A'),
    '조개': p('M60 104Q8 92 12 52 30 18 60 18t48 34q4 40-48 52z', '#F6C9A8') + l('M60 100L28 40M60 100L44 26M60 100V22M60 100l16-74M60 100l32-60', '#C98B6A', 3.5) + p('M46 104h28l-4-10H50z', '#E9A884'),
    // ── 몸 ──
    '목': r(46, 66, 28, 26, 4, '#F0805F') + p('M14 112q4-24 34-24h24q30 0 34 24z', '#7CC4F2') + r(48, 64, 24, 28, 3, '#FF9A7A') + c(60, 40, 28, '#FFD9B0') + p('M32 38q0-28 28-28t28 28q-14-12-28-12T32 38z', K) + eyes(60, 42, 10) + l('M53 53q7 5 14 0') + g('wp-sway', l('M112 78H86M94 70l-9 8 9 8', '#D9432F', 5)),
    '머리': c(60, 66, 34, '#FFD9B0') + p('M22 70Q16 16 60 16t38 54q-6-22-18-28-20 10-42 0-12 8-16 28z', '#7A4B2A') + eyes(60, 68, 12) + l('M51 82q9 7 18 0') + g('wp-bob', l('M60 -2v0M96 8L84 20M84 9v11h11', '#D9432F', 5)),
    // ── 집·물건 ──
    '컵': r(24, 32, 56, 70, 10, '#8FD0F5') + l('M80 48h10q12 0 12 16T90 80H80', K, 10) + l('M80 48h10q12 0 12 16T90 80H80', '#8FD0F5', 4) + el(52, 33, 28, 8, '#EAF6FD'),
    '포크': r(55, 58, 10, 54, 5, '#C9D2DC') + p('M38 10v26q0 22 22 22t22-22V10h-7v24h-6V10h-6v24h-6V10h-6v24h-6V10z', '#C9D2DC'),
    '방': r(4, 8, 112, 104, 10, '#FFF0DC') + r(14, 20, 34, 30, 3, '#BFE3F7') + l('M31 20v30M14 35h34') + r(76, 18, 28, 20, 3, '#FFC3D5') + r(38, 66, 72, 26, 5, '#7CC4F2') + r(38, 58, 20, 14, 5, '#fff') + l('M36 46v56M110 70v32', K, 5) + el(26, 104, 18, 5, '#C9E7B8', N),
    '거실': r(4, 8, 112, 104, 10, '#FFF0DC') + r(34, 14, 52, 32, 3, '#3A4652') + r(39, 19, 42, 22, 1, '#8FD0F5', N) + r(16, 62, 88, 26, 10, '#F0805F') + r(10, 70, 18, 28, 8, '#E2694A') + r(92, 70, 18, 28, 8, '#E2694A') + r(26, 82, 68, 16, 5, '#F59A7E'),
    '부엌': r(4, 8, 112, 104, 10, '#FFF0DC') + r(10, 62, 100, 46, 3, '#C98B4E') + r(8, 56, 104, 9, 3, '#E9E3DA') + l('M43 65v43M76 65v43') + r(18, 34, 34, 20, 4, '#EE5B4B') + l('M12 40h6M52 40h6M35 34v-5') + l('M84 56V38q0-10 12-10v8', K, 5) + r(46, 72, 28, 26, 3, '#4B5560') + r(10, 12, 100, 12, 2, '#D9A066'),
    '옷장': r(18, 8, 84, 98, 5, '#D9A066') + r(26, 17, 68, 58, 2, '#8A5A30') + l('M28 25h64', '#C9D2DC', 4) + p('M36 30l-9 8 5 6 3-2v26h18V42l3 2 5-6-9-8z', '#4FA8E0') + p('M70 30h12l3 14 6 26H61l6-26z', '#FF9DB8') + r(26, 80, 68, 18, 2, '#C98B4E') + dot([[60, 89]], 3, '#FFE27A') + l('M26 106v7M94 106v7', K, 6),
    '냉장고': r(26, 6, 68, 104, 8, '#DDE6EE') + l('M26 44h68') + l('M36 22v13M36 54v22', K, 6) + r(60, 54, 22, 18, 2, '#FFE27A') + c(71, 53, 3.5, '#EE5B4B', N) + flake(72, 26, 8),
    '밥솥': r(14, 40, 92, 62, 20, '#fff') + p('M14 58q0-34 46-34t46 34z', '#EE5B4B') + r(46, 16, 28, 9, 4, '#5B4636') + r(40, 70, 40, 20, 5, '#4B5560') + c(50, 80, 3.5, '#7CE08A', N) + l('M60 80h12', '#8FD0F5', 4) + g('wp-bob', l('M90 20q-6-6 0-12M100 24q-6-6 0-12', '#B9C6D2', 4)),
    '청소기': l('M24 100L56 28q8-14 22-4', K, 11) + l('M24 100L56 28q8-14 22-4', '#C9D2DC', 5) + r(8, 98, 38, 12, 4, '#4B5560') + p('M58 102V86q0-22 24-22t28 24v14z', '#EE5B4B') + c(72, 102, 10, '#4B5560') + c(98, 102, 8, '#4B5560') + l('M78 64V24', K, 8) + l('M78 64V24', '#8E99A5', 3),
    '전자레인지': r(6, 28, 108, 68, 7, '#E9EDF1') + r(14, 36, 68, 52, 4, '#4B5560') + el(48, 76, 24, 5, '#C9D2DC', N) + p('M34 62h28q-2 14-14 14t-14-14z', '#fff') + g('wp-bob', l('M42 56q-4-5 0-9M54 56q-4-5 0-9', '#fff', 3)) + r(89, 38, 18, 10, 2, '#8FD0F5') + dot([[93, 58], [103, 58], [93, 68], [103, 68]], 3, K) + r(90, 77, 16, 9, 2, '#F0805F') + l('M20 96v6M100 96v6', K, 6),
    '칫솔': g('', r(10, 62, 100, 13, 6.5, '#4FA8E0') + r(72, 42, 34, 21, 3, '#fff') + l('M80 43v18M89 43v18M98 43v18', '#8FD0F5', 3), 'rotate(-22 60 60)'),
    '치약': g('', p('M22 40l60 6v30l-60 6z', '#fff') + r(12, 36, 12, 50, 2, '#4FA8E0') + p('M36 41l28 3v35l-28 3z', '#7FD6C2', N) + p('M22 40l60 6v30l-60 6z', 'none') + r(82, 51, 14, 20, 3, '#EE5B4B') + l('M100 61q10 0 10 9', '#7FD6C2', 7), 'rotate(-14 60 60)'),
    '수건': r(8, 18, 104, 9, 4, '#B9ADA0') + p('M26 22h68v78H26z', '#8FD0F5') + p('M26 74h68M26 84h68', 'none', 'stroke="#fff" stroke-width="5"') + p('M26 22h68v78H26z', 'none') + l('M32 100v8M44 100v8M56 100v8M68 100v8M80 100v8M89 100v8', '#4FA8E0', 3.5),
    '세면대': p('M12 58h96q-2 32-34 34H46Q14 90 12 58z', '#fff') + r(6, 52, 108, 10, 5, '#EAF1F6') + r(48, 92, 24, 20, 2, '#EAF1F6') + l('M46 52V30q0-12 14-12t14 12', K, 9) + l('M46 52V30q0-12 14-12t14 12', '#C9D2DC', 4) + g('wp-fall', drop(74, 34)),
    '거울': l('M60 84v18', K, 12) + r(34, 100, 52, 10, 4, '#D9A066') + el(60, 48, 38, 42, '#D9A066') + el(60, 48, 30, 34, '#D8F0FB') + l('M44 50l20-26M52 60l22-28', '#fff', 5),
    '식탁': el(60, 54, 52, 15, '#E3B47A') + l('M26 64l-6 44M94 64l6 44M60 69v36', K, 6) + el(60, 51, 16, 5, '#fff', 'stroke="' + K + '" stroke-width="2.4"') + em('🍚', 34, 52, 20) + em('🍲', 86, 52, 20),
    '베개': p('M14 40q46-12 92 0 8 22 0 46-46 12-92 0-8-24 0-46z', '#CFE4F7') + l('M34 56q8 6 6 14M86 56q-8 6-6 14', '#8FB3D6', 4) + l('M14 40l-6-6M106 40l6-6M14 86l-6 6M106 86l6 6'),
    '다리미': p('M10 88Q14 48 66 46h22q12 0 16 42z', '#4FA8E0') + r(8, 86, 100, 12, 4, '#C9D2DC') + l('M46 48q2-24 26-24t24 24', K, 10) + l('M46 48q2-24 26-24t24 24', '#fff', 4) + c(64, 68, 7, '#fff') + g('wp-bob', l('M16 34q-5-6 0-12M28 34q-5-6 0-12', '#B9C6D2', 4)),
    '치마': r(38, 18, 44, 12, 3, '#E2567F') + p('M38 30h44l24 72q-46 14-92 0z', '#FF8FB0') + l('M50 32l-14 68M60 32v72M70 32l14 68', '#E2567F', 3.5),
    '조끼': p('M34 12l14 0 12 26 12-26h14l10 26-6 20v48H30V58l-6-20z', '#F0B24A') + l('M60 38v68') + dot([[66, 54], [66, 70], [66, 86]], 3, K) + r(36, 78, 16, 14, 2, '#D98F2B') + r(72, 78, 14, 14, 2, '#D98F2B'),
    '머리띠': p('M18 100Q8 16 60 16t42 84h-11Q98 30 60 30T29 100z', '#EE5B4B') + g('', p('M0 0L-22-12v24zM0 0l22-12v24z', '#FFD84A') + c(0, 0, 6, '#FFD84A'), 'translate(84 30) rotate(35)'),
    '팔찌': el(60, 62, 44, 34, 'none', 'stroke="' + K + '" stroke-width="4"') + (function () { var s = '', i, a, f = ['#EE5B4B', '#FFD84A', '#5DB35A', '#4FA8E0', '#9A7BD6']; for (i = 0; i < 14; i++) { a = i / 14 * 2 * Math.PI; s += c((60 + Math.cos(a) * 44).toFixed(1), (62 + Math.sin(a) * 34).toFixed(1), 9, f[i % 5], 'stroke="' + K + '" stroke-width="2.6"'); } return s; })(),
    '접시': el(60, 64, 52, 34, '#fff') + el(60, 62, 34, 20, '#EAF1F6', 'stroke="#C9D2DC" stroke-width="3"'),
    '빨대': [['#EE5B4B', -16], ['#4FA8E0', 0], ['#5DB35A', 16]].map(function (q) { return g('', l('M60 108V40L78 18', K, 12) + l('M60 108V40L78 18', q[0], 7) + l('M57 92l6-5M57 74l6-5M57 56l6-5', '#fff', 3), 'translate(' + q[1] * 1.5 + ' 0) rotate(' + q[1] / 2 + ' 60 108)'); }).join(''),
    '뚜껑': p('M10 78q4-38 50-38t50 38z', '#C9D2DC') + r(6, 76, 108, 11, 5, '#AEB8C2') + r(48, 24, 24, 16, 6, '#EE5B4B') + l('M28 66q6-14 22-17', '#fff', 5),
    '드라이기': p('M46 62h22l6 46H54z', '#E2567F') + p('M22 34h56q24 0 24 19T78 72H22z', '#FF8FB0') + r(10, 38, 13, 30, 3, '#5B4636') + c(80, 53, 9, '#fff') + g('wp-drift', l('M2 40h2M2 53h2M2 66h2', '#F0805F', 5)),
    '계단': p('M8 108V90h26V70h26V50h26V30h26v78z', '#D9C2A3') + l('M8 90h26M34 70h26M60 50h26M86 30h26', '#8A6A4A', 6) + g('wp-bob', l('M20 66L62 24M62 24H46M62 24v16', '#F0805F', 6)),
    '사다리': l('M40 112L48 8M80 112L72 8', K, 10) + l('M40 112L48 8M80 112L72 8', '#E3B47A', 5) + l('M47 26h26M45 46h30M44 66h32M42 88h36', K, 8) + l('M47 26h26M45 46h30M44 66h32M42 88h36', '#E3B47A', 3.5),
    '주머니': p('M22 26h76v52q0 26-38 32-38-6-38-32z', '#5B8FD0') + r(18, 18, 84, 15, 4, '#7CAAE0') + l('M30 40v36q0 18 30 24 30-6 30-24V40', '#FFD84A', 2.5),
    '하모니카': r(10, 38, 100, 46, 10, '#C9D2DC') + r(10, 38, 100, 14, 8, '#F0805F') + [20, 34, 48, 62, 76, 90].map(function (x) { return r(x, 62, 10, 14, 3, '#fff', 'stroke="' + K + '" stroke-width="2.6"'); }).join(''),
    '피리': g('', r(8, 52, 104, 16, 8, '#D9A066') + dot([[46, 60], [58, 60], [70, 60], [82, 60], [94, 60]], 3.5, K) + r(20, 54, 10, 7, 2, K, N) + r(32, 50, 5, 20, 2, '#8A5A30'), 'rotate(-30 60 60)'),
    '하늘': r(4, 4, 112, 112, 22, '#6CBDF2', N) + g('wp-drift', cloud(10, 60, .48, '#fff')) + g('wp-drift2', cloud(66, 20, .4, '#fff')) + g('wp-bob', l('M26 34q7-8 12 0 5-8 12 0M66 78q7-8 12 0 5-8 12 0')) + p('M4 104q56-16 112 0-2 12-18 12H22q-16 0-18-12z', '#8ED08A', N),
    '바다': r(4, 4, 112, 112, 22, '#CBE8FA', N) + sun(88, 30, 10) + p('M4 54h112v44q0 18-18 18H22Q4 116 4 98z', '#3E9CD6', N) + g('wp-bob', p('M34 58h44l-8 14H42z', '#EE5B4B') + p('M56 56V24l22 28z', '#fff')) + g('wp-drift', l('M14 86q8-6 16 0t16 0M60 90q8-6 16 0t16 0M28 104q8-6 16 0t16 0', '#CDE9FA', 4)),
    // ── 동네·놀이 ──
    '가게': shop('#F0805F', '🧃'), '약국': shop('#5DB35A', '💊'), '빵집': shop('#E3A04A', '🍞'), '치과': shop('#7CC4F2', '🦷'), '경찰서': shop('#3E6FB5', '👮'), '우체국': shop('#EE5B4B', '✉️'),
    '도서관': shop('#9A7BD6', '📚'), '도서실': shop('#9A7BD6', '📚'), '영화관': shop('#5B4636', '🎬'), '분식점': shop('#EE5B4B', '🍢'), '세탁소': shop('#4FA8E0', '👕'), '문구점': shop('#FFC83D', '✏️'), '미용실': shop('#FF8FB0', '✂️'),
    '시장': [['#EE5B4B', 0, ['🍎', '🍌', '🍇']], ['#5DB35A', 50, ['🥕', '🥒', '🥔']]].map(function (q) { var x = 6 + q[1] * 1.12, s = p('M' + x + ' 44l6-18h40l6 18z', q[0]) + p('M' + x + ' 44q6.5 10 13 0 6.5 10 13 0 6.5 10 13 0 6.5 10 13 0z', q[0]) + l('M' + (x + 4) + ' 48v58M' + (x + 48) + ' 48v58') + r(x + 1, 80, 50, 26, 3, '#D9A066'); q[2].forEach(function (e, i) { s += em(e, x + 11 + i * 15, 80, 16); }); return s; }).join(''),
    '공원': r(4, 8, 112, 104, 14, '#CBE8FA', N) + p('M4 78q56-12 112 0v20q0 14-14 14H18Q4 112 4 98z', '#A9DB97', N) + r(25, 58, 9, 28, 2, '#B07A4F') + c(29, 42, 20, '#6CC067') + r(56, 72, 46, 7, 2, '#D9A066') + r(56, 60, 46, 7, 2, '#D9A066') + l('M62 58v34M96 58v34') + dot([[18, 98], [44, 102], [74, 104]], 3.5, '#FF9DB8') + sun(90, 34, 8),
    '시소': p('M60 66l16 40H44z', '#F0805F') + g('wp-seesaw', r(8, 60, 104, 9, 4, '#FFD84A') + l('M22 60V46M98 60V46') + c(18, 32, 10, '#FFD9B0') + p('M10 58q0-16 9-16t9 16z', '#4FA8E0') + c(102, 32, 10, '#FFD9B0') + p('M93 58q0-16 9-16t9 16z', '#5DB35A')) + l('M30 108h60'),
    '그네': l('M14 110L32 12h56l18 98', '#C94F45', 7) + g('wp-swing', l('M48 14v66M72 14v66', K, 3) + r(42, 78, 36, 7, 3, '#FFC83D') + c(60, 42, 10, '#FFD9B0') + p('M51 78V60q0-8 9-8t9 8v18z', '#4FA8E0') + l('M55 84v14M65 84v14', K, 4)),
    '행사*': cal(p('M60 50l7 15 16 2-12 11 3 17-14-8-14 8 3-17-12-11 16-2z', '#FFC83D'))
  };
  P['대파'] = P['파']; P['주방'] = P['부엌'];
  ['일', '월', '화', '수', '목', '금', '토'].forEach(function (d, i) { P[d + '요일'] = day(i); });
  P['어제'] = near(0); P['오늘'] = near(1); P['내일'] = near(2);
  ['일월', '이월', '삼월', '사월', '오월', '유월', '칠월', '팔월', '구월', '시월', '십일월', '십이월'].forEach(function (m, i) { P[m] = month(i + 1); });
  Object.keys(P).forEach(function (k) { P[k] = '<svg class="wp" viewBox="0 0 120 120" aria-hidden="true">' + P[k].replace(/(\d)\.(\d)00\b/g, '$1.$2') + '</svg>'; });

  // 맞는 그림이 없을 때: 엉뚱한 그림 대신 「소리를 들어요」(귀와 소리)
  var LISTEN = '<svg class="wp wp-listen" viewBox="0 0 120 120" aria-hidden="true">' + r(6, 6, 108, 108, 24, '#EAF6FD', N) + p('M34 58q-2-32 24-32t26 28q0 14-12 22-6 6-8 14-4 10-14 6-6-3-6-10', '#FFD9B0') + l('M46 56q0-16 13-16t12 14q0 8-9 12 2 8-6 10') + g('wp-glow', l('M92 40q8 14 0 28M102 32q12 22 0 44', '#4FA8E0', 5)) + '</svg>';

  // 이미 저장소에 있는 그림 가운데 낱말과 꼭 맞는 것(hangul/ 에서 본 주소)
  var FOOD = '../photos_food/', IMG = '../weather/img/';
  var IMGS = { '정이': IMG + 'mascot/versions/v_hi_j.png', '무니': IMG + 'mascot/versions/v_hi_m.png', '약속': IMG + 'mascot/versions/v_promise.png', '마스크': IMG + 'icons/item_mask.png', '화분': IMG + 'subjects/practical_arts.png',
    '밥': FOOD + '칼슘강화쌀밥.png', '쌀밥': FOOD + '칼슘강화쌀밥.png', '국': FOOD + '계란국.png', '급식': IMG + 'subjects/lunch.png', '점심': IMG + 'subjects/lunch.png', '김치': FOOD + '배추김치.png', '배추김치': FOOD + '배추김치.png', '깍두기': FOOD + '깍두기.png', '반찬': FOOD + '삼색나물무침.png', '미역국': FOOD + '전복미역국.png', '된장국': FOOD + '미소왜된장국.png',
    '불고기': FOOD + '버섯소불고기.png', '보리밥': FOOD + '찰보리밥.png', '요구르트': FOOD + '요구르트.png', '돈까스': FOOD + '수제등심돈까스.png', '돈가스': FOOD + '수제등심돈까스.png', '제육볶음': FOOD + '제육볶음.png', '잡채': FOOD + '버섯잡채.png', '비빔밥': FOOD + '나물비빔밥.png', '나물': FOOD + '삼색나물무침.png', '국수': FOOD + '잔치국수.png', '우동': FOOD + '미역우동.png', '요거트': FOOD + '요플레.png', '떡갈비': FOOD + '직화미니떡갈비.png' };

  // 진짜 사진(2026-12-29 선생님 「실제적으로 보여줘」). 사진을 더하면 이 목록과 img/words/CREDITS.md 에 같이 적어요. 감정·사람·색처럼 사진으로 뜻이 흐려지는 낱말은 그림 그대로예요
  var PHOTOS = {};
  ('가방 가위 가지 감 감자 강 강아지 개나리 개미 거미 거실 거울 경찰차 고래 고양이 고추 곰 공 공룡 공원 공책 과자 교실 구급차 구두 구름 귤 급식실 기차 김밥 꽃 나무 나비 낙엽 냉장고 놀이공원 눈 눈사람 단풍 달 달력 도서관 도서실 도토리 돋보기 동네 돼지 두부 딸기 라디오 라면 마우스 마트 만두 모니터 모자 목도리 물 미용실 바나나 바다 바지 박물관 발 밤 밥솥 버스 벌 베개 병아리 복숭아 볼펜 부엌 부채 비누 빙수 빵 빵집 사과 사자 사진기 사탕 상어 새싹 색연필 선물 소금 소방차 소파 손 수건 수박 시계 시소 시장 식탁 신발 신호등 썰매 악어 안경 약국 양 양말 양파 연필 열쇠 영화관 오리 오이 옷장 우산 우유 의자 이불 입 자동차 장갑 전화 정류장 지우개 집 책 책상 청소기 치과 치마 치약 치즈 칠판 침대 칫솔 컵 코끼리 키보드 키위 토끼 토마토 파도 편지 포도 포크 피아노 필통 하마 해 호두 호랑이 화장실 휴지').split(' ').forEach(function (w) { PHOTOS[w] = 'img/words/' + w + '.webp'; });

  var SKY = { weather: 1, season: 1, outfit: 1, dust: 1 };
  var TAIL1 = { '밥': 1, '국': 1, '탕': 1, '떡': 1, '죽': 1 };   // 급식에서 한 글자로 끝나도 알 수 있는 음식
  function emojis() { return (global.CurriculumWords && global.CurriculumWords.EMOJI_DICT) || {}; }
  var MEAL_BAD = { '볶음밥': 1, '덮밥': 1, '햄': 1 };   // 이모지가 다른 음식(카레·뼈 고기)이라 쓰지 않아요
  function mealEmojis() { var M = (global.JMHangulWords && global.JMHangulWords.MEAL_EMOJI) || {}, o = {}; Object.keys(M).forEach(function (k) { if (!MEAL_BAD[k]) o[k] = M[k]; }); return o; }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function out(kind, val, by) { return { kind: kind, val: val, by: by }; }
  function abs(u) { return BASE + u.split('/').map(function (s) { return /[가-힣]/.test(s) ? encodeURIComponent(s) : s; }).join('/'); }
  function pic(u) { u = abs(u); return global.JMPics ? global.JMPics.url(u) : u; }   // 급식 그림은 그림 전용 저장소에서(../weather/js/pic-home.js 가 있을 때)
  function own(w, draw) { return !draw && has(PHOTOS, w) ? out('img', abs(PHOTOS[w]), 'real') : has(P, w) ? out('svg', P[w], 'draw') : has(IMGS, w) ? out('img', pic(IMGS[w]), 'file') : null; }
  /** 낱말 항목 → { kind:'img'|'svg'|'emoji'|'listen', val, by }. by = photo 선생님·급식 사진 · real 진짜 사진 · draw 새 그림 · file 그림 파일 · board 상황판 그림 · emoji · tail 끝말로 고른 비슷한 그림 · part 재료 그림 · none */
  // it.draw = 1 이면 진짜 사진을 빼고 그림으로(학습지 인쇄 · 사진을 못 받았을 때)
  function resolve(it) {
    it = it || {};
    var w = String(it.word || '').replace(/\s+/g, ''), src = it.source || '', from = it.sourceLabel || src, pic = it.photo || it.pic || it.img || '';
    if (/^(?:data|blob):/.test(pic)) return out('img', pic, 'photo');
    if (/photos_food\//.test(pic) && w !== '우유') return out('img', pic, 'photo');        // 우유 사진에는 「우유」 글자가 적혀 있어 정답이 보여요
    if (w === '눈' && (SKY[from] || SKY[src] || /kma_07/.test(pic))) return out('svg', P['눈#'], 'draw');
    var o = own(w, it.draw); if (o) return o;
    if (/^img\//.test(pic)) pic = abs('../weather/' + pic);        // 상황판 화면 기준 주소(옷 그림)는 어느 화면에서나 열리게 바꿔요
    if (pic && !/season\/(?:spring|summer|autumn|winter)\.png/.test(pic)) return /^\s*</.test(pic) ? out('svg', pic, 'board') : out('img', pic, 'board');
    var E = emojis(), M = mealEmojis(), meal = from === 'meal' || src === 'meal';
    if (has(E, w)) return out('emoji', E[w], 'emoji');
    if (meal && has(M, w)) return out('emoji', M[w], 'emoji');
    if (src === 'event' || from === 'event' || it.tag === '기념일') return out('svg', P['행사*'], 'draw');
    // 끝말이 같은 낱말(초코우유 → 우유). 가운데만 같은 말(사과자두 → 과자)은 쓰지 않아요
    for (var i = 1; i < w.length; i++) {
      var t = w.slice(i); if (t.length < 2 && !(meal && TAIL1[t])) break;
      o = own(t, it.draw); if (o) { o.by = 'tail'; return o; }
      if (has(E, t)) return out('emoji', E[t], 'tail');
      if (meal && has(M, t)) return out('emoji', M[t], 'tail');
    }
    if (meal) { // 급식: 이름에 든 재료(두 글자 넘게) 가운데 가장 뒤의 것
      var best = null;
      [IMGS, PHOTOS, P, M].forEach(function (D) { Object.keys(D).forEach(function (k) { var at = k.length > 1 ? w.lastIndexOf(k) : -1; if (at >= 0 && (!best || at + k.length > best.e)) best = { k: k, e: at + k.length }; }); });
      if (best) { o = own(best.k, it.draw) || out('emoji', M[best.k], ''); o.by = 'part'; return o; }
    }
    if (it.emoji && it.emoji !== '🔤' && !global.CurriculumWords) return out('emoji', it.emoji, 'emoji');
    return out('listen', LISTEN, 'none');
  }
  // 주소·이모지는 공용 함수(weather/js/util.js 의 JMUtil.esc)로 안전하게 넣어요. 그 파일이 없으면 「소리를 들어요」 그림
  function html(it) { style(); var o = resolve(it), esc = global.JMUtil && global.JMUtil.esc; if (!esc && (o.kind === 'img' || o.kind === 'emoji')) return LISTEN; return /words\//.test(o.val) && o.kind === 'img' && !it.draw ? '<img class="wp-img wp-real" src="' + esc(o.val) + '" data-w="' + esc(it.word) + '" alt="" loading="lazy" decoding="async">' : o.kind === 'img' ? '<img class="wp-img" src="' + esc(o.val) + '" alt="">' : o.kind === 'emoji' ? '<span class="wp-em">' + esc(o.val) + '</span>' : o.val; }

  // 움직임: 천천히(가장 빠른 것도 1초에 2번 아래). 「움직임 줄이기」를 켠 기기에서는 멈춰요
  function style() {
    if (!doc || doc.getElementById('wp-css')) return;
    var s = doc.createElement('style'); s.id = 'wp-css';
    s.textContent = 'svg.wp{width:92%;height:92%;display:block;margin:auto}img.wp-img{object-fit:contain!important;padding:4%;box-sizing:border-box}img.wp-real{padding:0!important}' +
      '.wp [class]{transform-box:fill-box;transform-origin:center}.wp-fall{animation:wpFall 2.4s ease-in-out infinite}.wp-late{animation-delay:-1.2s!important}.wp-drift{animation:wpDrift 5s ease-in-out infinite}.wp-drift2{animation:wpDrift 7s ease-in-out infinite reverse}' +
      '.wp-spin{animation:wpSpin 24s linear infinite}.wp-bob{animation:wpBob 2.6s ease-in-out infinite}.wp-sway{animation:wpSway 2.6s ease-in-out infinite}.wp-shake{animation:wpShake .7s ease-in-out infinite}.wp-glow{animation:wpGlow 2.4s ease-in-out infinite}' +
      '.wp-seesaw{animation:wpSee 3s ease-in-out infinite}.wp .wp-swing{transform-origin:50% 0;animation:wpSwing 3s ease-in-out infinite}' +
      '@keyframes wpFall{0%,100%{transform:translateY(-3px)}50%{transform:translateY(5px)}}@keyframes wpDrift{0%,100%{transform:translateX(-3px)}50%{transform:translateX(4px)}}@keyframes wpSpin{to{transform:rotate(360deg)}}' +
      '@keyframes wpBob{0%,100%{transform:none}50%{transform:translateY(-3px)}}@keyframes wpSway{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}@keyframes wpShake{0%,100%{transform:translateX(-1px)}50%{transform:translateX(1.5px)}}' +
      '@keyframes wpGlow{0%,100%{opacity:1}50%{opacity:.6}}@keyframes wpSee{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}@keyframes wpSwing{0%,100%{transform:rotate(-9deg)}50%{transform:rotate(9deg)}}' +
      '@media (prefers-reduced-motion:reduce){.wp,.wp *{animation:none!important}}';
    (doc.head || doc.documentElement).appendChild(s);
    // 사진을 못 받으면(인터넷 끊김) 빈칸 대신 예전 그림
    doc.addEventListener('error', function (e) { var t = e.target; if (t && t.classList && t.classList.contains('wp-real')) t.outerHTML = html({ word: t.getAttribute('data-w'), draw: 1 }); }, true);
  }

  global.HangulWordPics = { PICS: P, IMGS: IMGS, PHOTOS: PHOTOS, resolve: resolve, html: html, LISTEN: LISTEN, style: style };
})(window);
