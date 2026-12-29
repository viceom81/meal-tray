// 학교 그림 틀: 새 학교가 하나를 골라 쓰고, 동그라미에 그 학교 마크만 붙여요. 실제 학교 건물이 아니라 새로 그린 그림이에요.
// 그림 좌표는 상황판과 같은 1600×1000(전광판 검은 띠 100~1500 · 612~663, 마크 동그라미 자리는 틀마다 emblem). svg(틀, 'clear|cloudy|snow|night', 'plate|wide|tall')
// 어느 학교든(특수학교용·특수학급용) 열두 개 중에서 골라요. s1~c3 은 뼈대가 같은 건물, t1~t6 은 전국 학교 사진에서 많이 본 모양을 새로 그린 건물이에요. 색은 연한 벽돌색·회색빛 파랑·풀색·모래색으로만 골라요. neon: [날짜 간판 가운데 x, 위 y, 시계 간판 가운데 x]
export const TEMPLATES = {
  s1: { name: '붉은 벽돌 학교', emblem: [1074, 190], neon: [246, 164.5, 686], roofline: [[0, 420], [59, 420], [60, 196], [905, 196], [906, 150], [1074, 62], [1242, 150], [1243, 196], [1540, 196], [1541, 420], [1600, 420]] },
  s2: { name: '둥근 탑 학교', emblem: [1074, 190], neon: [246, 164.5, 686], roofline: [[0, 420], [59, 420], [60, 226], [900, 226], [901, 150], [950, 96], [1074, 66], [1198, 96], [1247, 150], [1248, 226], [1540, 226], [1541, 420], [1600, 420]] },
  s3: { name: '나무빛 학교', emblem: [1074, 190], neon: [246, 164.5, 686], roofline: [[0, 420], [59, 420], [60, 214], [407, 214], [408, 196], [899, 196], [900, 92], [1248, 92], [1249, 236], [1540, 236], [1541, 420], [1600, 420]] },
  c1: { name: '알록달록 창문 학교', emblem: [1074, 190], neon: [246, 164.5, 686], roofline: [[0, 420], [59, 420], [60, 210], [899, 210], [900, 96], [1248, 96], [1249, 210], [1540, 210], [1541, 420], [1600, 420]] },
  c2: { name: '세모 지붕 학교', emblem: [1074, 190], neon: [246, 164.5, 686], roofline: [[0, 420], [40, 250], [868, 250], [1074, 56], [1280, 250], [1560, 250], [1600, 420]] },
  c3: { name: '하늘빛 학교', emblem: [1074, 190], neon: [246, 164.5, 686], roofline: [[0, 420], [59, 420], [60, 240], [90, 210], [905, 210], [906, 130], [950, 88], [1198, 88], [1242, 130], [1243, 210], [1510, 210], [1540, 240], [1541, 420], [1600, 420]] },
  t1: { name: '하얀 네모 학교', emblem: [800, 200], neon: [460, 148, 1140], roofline: [[0, 420], [59, 420], [60, 140], [1540, 140], [1541, 420], [1600, 420]] },
  t2: { name: '낮은 시골 학교', emblem: [800, 366], neon: [400, 338, 1200], roofline: [[0, 480], [30, 450], [110, 336], [660, 336], [800, 236], [940, 336], [1490, 336], [1570, 450], [1600, 480]] },
  t3: { name: '마당을 감싼 학교', emblem: [800, 286], neon: [560, 234, 1040], roofline: [[0, 420], [59, 420], [60, 148], [400, 230], [1200, 230], [1540, 148], [1541, 420], [1600, 420]] },
  t4: { name: '가운데가 솟은 학교', emblem: [800, 196], neon: [340, 298, 1260], roofline: [[0, 420], [59, 420], [60, 290], [619, 290], [620, 116], [980, 116], [981, 290], [1540, 290], [1541, 420], [1600, 420]] },
  t5: { name: '옆에 탑이 있는 학교', emblem: [220, 176], neon: [620, 224, 1140], roofline: [[0, 420], [89, 420], [90, 80], [350, 80], [351, 220], [1540, 220], [1541, 420], [1600, 420]] },
  t6: { name: '버스 타는 지붕 학교', emblem: [230, 250], neon: [660, 192, 1160], roofline: [[0, 420], [59, 420], [60, 180], [1540, 180], [1541, 420], [1600, 420]] },
  // 한 학교만의 그림. only: 이 이름의 학교에서만 고를 수 있어요 · instead: 그 학교에서는 이 틀(처음 값) 대신 저절로 나와요
  p1: { name: '노란 테 숭인초', only: '서울숭인초등학교', instead: 't1', emblem: [652, 206], neon: [320, 206, 1180], roofline: [[0, 236], [84, 236], [85, 540], [89, 540], [90, 136], [111, 136], [112, 118], [551, 118], [552, 100], [638, 58], [828, 58], [829, 176], [889, 176], [890, 104], [1030, 104], [1031, 176], [1600, 176]] },
  p2: { name: '빨간 벽 응암초', only: '서울응암초등학교', instead: 't1', emblem: [626, 262], neon: [320, 204, 1020], roofline: [[0, 548], [83, 548], [84, 88], [700, 88], [701, 196], [1307, 196], [1308, 140], [1572, 140], [1573, 420], [1600, 420]] }
};
const INK = '#59626c';
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
const rand = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

export function svg(id, state, format) {
  const night = state === 'night', snow = state === 'snow', dull = state === 'cloudy' || snow;
  const c = (h) => (night ? mix(h, '#1a2450', 0.62) : dull ? mix(h, '#a9b3bf', 0.2) : h);
  const ink = c(INK), o = [];
  const st = (w = 2.5) => ` stroke="${ink}" stroke-width="${w}" stroke-linejoin="round"`;
  const R = (x, y, w, h, f, ex = '') => o.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c(f)}"${ex}/>`);
  const RL = (x, y, w, h, f, rx = 0, sw) => R(x, y, w, h, f, (rx ? ` rx="${rx}"` : '') + st(sw));
  const P = (d, f, ex = st()) => o.push(`<path d="${d}" fill="${f === 'none' ? f : c(f)}"${ex}/>`);
  const E = (x, y, a, b, f, ex = '') => o.push(`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c(f)}"${ex}/>`);
  const cap = (x, y, w, h = 14) => { if (snow) o.push(`<path d="M${x - 4} ${y + 3}q0 -${h} ${h} -${h}h${w - 2 * h + 8}q${h} 0 ${h} ${h}q-${w / 8} 7 -${w / 4} 1t-${w / 4} 2t-${w / 4} -1t-${w / 4 + 8} -2z" fill="#fff"/>`); };
  let lamp = 0;
  const glass = (x, y, w, h, rx = 0) => {
    const lit = night && rand(++lamp + x) > 0.45;
    o.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}"${rx ? ` rx="${rx}"` : ''} fill="${lit ? '#ffdf8a' : night ? '#33426f' : dull ? '#c3cdd3' : '#d3e1e8'}"${st(3)}/>`);
    if (!lit) o.push(`<path d="M${x + w * 0.12} ${y + h * 0.78}L${x + w * 0.42} ${y + h * 0.16}h${w * 0.14}L${x + w * 0.26} ${y + h * 0.78}z" fill="#fff" opacity="${night ? 0.07 : 0.45}"/>`);
  };
  /** 창문: n칸, 틀 색 f, 모양 kind */
  const win = (x, y, w, h, n, f, kind) => {
    RL(x - 8, y - 8, w + 16, h + 16, f, kind === 'round' ? 16 : 3);
    if (kind === 'arch') { const lit = night && rand(++lamp + x) > 0.45; o.push(`<path d="M${x} ${y + h}V${y + h * 0.36}Q${x + w / 2} ${y - h * 0.16} ${x + w} ${y + h * 0.36}V${y + h}z" fill="${lit ? '#ffdf8a' : night ? '#33426f' : dull ? '#c3cdd3' : '#d3e1e8'}"${st(3)}/>`); } else glass(x, y, w, h, kind === 'round' ? 10 : 0);
    let d = ''; for (let i = 1; i < n; i++) d += `M${x + w * i / n} ${y + (kind === 'arch' ? h * 0.12 : 0)}V${y + h}`;
    P(d + `M${x} ${y + h * 0.42}H${x + w}`, 'none', st(3)); cap(x - 8, y - 6, w + 16, 9);
  };
  const row = (xs, y, w, h, n, f, kind) => xs.forEach((x, i) => win(x, y, w, h, n, Array.isArray(f) ? f[i % f.length] : f, kind));
  const tree = (x, y, s, k = 0) => {
    E(x, y + 2, 62 * s, 9 * s, '#8f978a', ' opacity=".45"'); P(`M${x - 9 * s} ${y}q4 -${50 * s} -2 -${80 * s}h${22 * s}q-6 ${30 * s} 0 ${80 * s}z`, '#a08c7a');
    const g = [['#8faa88', '#a3bb9b'], ['#839f80', '#98b193'], ['#a3b590', '#b5c5a2']][k];
    P(`M${x - 62 * s} ${y - 82 * s}q-${26 * s} -${44 * s} ${16 * s} -${66 * s}q${6 * s} -${50 * s} ${54 * s} -${44 * s}q${46 * s} -${8 * s} ${54 * s} ${42 * s}q${40 * s} ${22 * s} ${10 * s} ${66 * s}q-${26 * s} ${34 * s} -${66 * s} ${18 * s}q-${44 * s} ${18 * s} -${68 * s} -${16 * s}z`, g[0]);
    E(x - 14 * s, y - 140 * s, 34 * s, 24 * s, g[1]); E(x + 26 * s, y - 108 * s, 22 * s, 14 * s, g[1]);
    if (snow) o.push(`<path d="M${x - 46 * s} ${y - 146 * s}q${4 * s} -${50 * s} ${54 * s} -${46 * s}q${46 * s} -${6 * s} ${50 * s} ${42 * s}q-${22 * s} -${14 * s} -${40 * s} ${2 * s}q-${28 * s} -${16 * s} -${64 * s} ${2 * s}z" fill="#fff"/>`);
  };
  const bush = (x, y, w, cols) => {
    let d = `M${x} ${y}`; const n = Math.round(w / 34); for (let i = 0; i < n; i++) d += `q3 -30 ${w / n / 2} -30t${w / n / 2} 30`; P(d + 'z', '#8faa88');
    if (!snow) for (let i = 0; i < n * 3; i++) { const fx = x + 8 + rand(x + i) * (w - 16), fy = y - 5 - rand(i * 3 + x) * 14; E(fx, fy, 4.6, 4.6, cols[i % cols.length]); E(fx, fy, 1.7, 1.7, '#fff3b0'); }
    else cap(x + 4, y - 20, w - 8, 10);
    RL(x - 6, y - 2, w + 12, 12, '#b08b78', 3);
  };
  const cloud = (x, y, s) => o.push(`<path d="M${x} ${y}q-${26 * s} -2 -${24 * s} -${24 * s}q4 -${20 * s} ${28 * s} -${18 * s}q${8 * s} -${34 * s} ${46 * s} -${30 * s}q${32 * s} 2 ${38 * s} ${28 * s}q${36 * s} -${8 * s} ${42 * s} ${20 * s}q2 ${22 * s} -${24 * s} ${24 * s}z" fill="#fff" opacity="${dull ? 0.55 : 0.95}"/>`);

  // ── 하늘·먼 산
  const sky = night ? ['#0d1738', '#33467c'] : dull ? ['#97a8b8', '#d3dbe1'] : ['#a3c4d6', '#e8f0f3'];
  o.push(`<defs><linearGradient id="s" x1="0" y1="-580" x2="0" y2="560" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".45" stop-color="${mix(sky[0], sky[1], 0.25)}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs><rect x="-400" y="-580" width="2400" height="1500" fill="url(#s)"/>`);
  if (!night) { cloud(180, 100, 1.15); cloud(690, 78, 0.8); cloud(-300, 170, 1); cloud(1700, 130, 1.1); cloud(260, -260, 1.3); cloud(1150, -190, 1); }
  P('M-400 640Q-210 400 10 520T420 470T900 520T1420 460T1760 500T2000 430V860H-400z', snow ? '#e6edf2' : '#cfdbca', '');
  P('M-400 720Q-140 540 120 640T700 620T1300 640T1700 580T2000 640V860H-400z', snow ? '#f3f7fa' : '#bccdb3', '');
  // ── 운동장
  const gnd = { s1: '#e2d9c9', s2: '#d8d6cf', s3: '#d3d1ca', c1: '#e6e0d2', c2: '#e4ddcd', c3: '#d9d6cc', t1: '#e2d9c9', t2: '#e6dfcf', t3: '#d8d6cf', t4: '#e4ddcd', t5: '#d3d1ca', t6: '#d9d6cc', p1: '#ece4d6', p2: '#efe8da' }[id];
  R(-400, 838, 2400, 760, snow ? '#f2f6fa' : gnd); P('M-400 838H2000', 'none', st(3));
  { let d = ''; for (let i = -14; i < 26; i++) d += `M${800 + (i - 6) * 130} 840L${800 + (i - 6) * 330} 1580`; [872, 925, 1010, 1140, 1330].forEach((y) => { d += `M-400 ${y}H2000`; }); o.push(`<path d="${d}" stroke="${c(snow ? '#d9e2ea' : mix(gnd, '#8d8470', 0.28))}" stroke-width="2" fill="none"/>`); }
  // ── 담장(넓은 화면 양쪽)
  for (const [a, b] of [[-400, 50], [1550, 2000]]) { for (let x = a + 10; x < b; x += 34) RL(x, 770, 14, 70, '#fdfaf2', 6, 2); RL(a, 786, b - a, 10, '#fdfaf2', 0, 2); RL(a, 814, b - a, 10, '#fdfaf2', 0, 2); }

  // ── 건물
  const calm = !/^[tp]/.test(id);
  const flag = (x) => { RL(x, 210, 9, 640, '#c9ced4', 4, 2); E(x + 4.5, 206, 9, 9, '#dcbc7c', st(2)); };
  const lines = (d, f, w) => P(d, 'none', ` stroke="${c(f)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`);
  const top = (d) => { if (snow) P(d, '#ffffff', ''); }; // 지붕 위 눈
  const doors = (x, w, n, f, y = 676) => { RL(x, y, w, 842 - y, night ? '#6d5a3a' : '#fdf6e3'); const k = (w - 12) / n; for (let i = 0; i < n; i++) { glass(x + 6 + i * k + 2, y + 8, k - 4, 842 - y - 10); RL(x + 6 + i * k + (i % 2 ? 9 : k - 16), y + 78, 7, 34, f, 3, 1.5); } };
  const path = (x, w) => P(`M${x} 843H${x + w}L${x + w + 46} 874H${x - 46}z`, '#eadfc9'); // 턱 없는 길
  const many = (x, y, w, h, n, f) => { const k = w / n; for (let i = 0; i < n; i++) win(x + i * k + 14, y, k - 28, h, k > 110 ? 3 : 2, f); }; // 폭 w 안에 창문 n개
  const slab = (x, y, w, f, to = 842) => { RL(x, y, w, to - y, f); RL(x - 10, y - 12, w + 20, 16, '#a9b1b7', 3); cap(x - 10, y - 10, w + 20); }; // 평평한 지붕 건물
  const ground = (f, x = 62) => R(x, 664, 1538 - x, 176, f); // 1층 벽
  const board = () => { RL(100, 608, 1400, 58, '#7b858d', 8); o.push('<rect x="108" y="614" width="1384" height="46" rx="3" fill="#15171c"/>'); cap(100, 608, 1400, 16); }; // 전광판 자리(모든 틀이 같아요)

  const flat = (x, y, w, bw) => { // 뒤에 보이는 아파트
    R(x, y, w, 842 - y, bw, ` stroke="${c('#a4adb4')}" stroke-width="2"`); if (x < -20 || x > 1600) R(x + w * 0.3, y - 20, w * 0.3, 20, bw, ` stroke="${c('#a4adb4')}" stroke-width="2"`);
    for (let j = 0; j < 14; j++) for (let i = 0; i < 4; i++) { const on = night && rand(i * 5 + j * 11 + x) > 0.7; o.push(`<rect x="${x + 12 + i * (w - 20) / 4}" y="${y + 18 + j * 30}" width="${(w - 20) / 4 - 7}" height="14" fill="${on ? '#e8c97c' : c('#c3ced4')}" opacity=".8"/>`); }
  };

  if (calm) { // 뼈대가 같은 건물 여섯 개: 가운데 오른쪽에 탑
    const L = [128, 330, 532, 734], RR = [1300], all = [...L, ...RR];
    const flag = (x) => { RL(x, 210, 9, 640, '#c9ced4', 4, 2); E(x + 4.5, 206, 9, 9, '#dcbc7c', st(2)); };
    const tower = (x, y, w, h, f) => RL(x, y, w, h, f);
    const brick = (x, y, w, h, f) => { let d = ''; for (let j = 0; j * 22 < h; j++) for (let i = 0; i * 74 < w; i++) if (rand(i * 7 + j * 13 + x) > 0.62) d += `M${x + 8 + i * 74 + (j % 2) * 30} ${y + 10 + j * 22}h26`; o.push(`<path d="${d}" stroke="${c(f)}" stroke-width="5" stroke-linecap="round" opacity=".55" fill="none"/>`); };
    if (id === 's1') {
      RL(60, 214, 1480, 626, '#bb8a76'); brick(60, 214, 1480, 400, '#a67463'); RL(48, 196, 1504, 24, '#f3ece0', 3); cap(48, 198, 1504);
      [392, 548].forEach((y) => RL(60, y, 1480, 16, '#f3ece0'));
      row(all, 262, 130, 112, 3, '#f3ece0', 'arch'); row(all, 432, 130, 104, 3, '#f3ece0', 'arch'); row([...L, 1300], 580, 130, 40, 3, '#f3ece0');
      tower(906, 150, 336, 690, '#c69b87'); brick(906, 260, 336, 340, '#ad7c69'); P('M886 154L1074 56L1262 154z', '#758d9d'); P('M930 144L1074 70L1218 144z', '#8fa8b8', ''); if (snow) P('M886 150L1074 52L1262 150L1240 140L1074 74L908 140z', '#ffffff', '');
      RL(906, 256, 336, 16, '#f3ece0'); [946, 1034, 1122].forEach((x) => win(x, 306, 80, 270, 2, '#f3ece0', 'arch'));
    } else if (id === 's2') {
      RL(60, 246, 1480, 594, '#f5f0e6', 6); RL(46, 226, 1508, 26, '#8ba396', 10); cap(46, 228, 1508);
      [398, 552].forEach((y) => RL(60, y, 1480, 20, '#ccd8d0'));
      row(all, 280, 130, 90, 3, '#ffffff', 'round'); row(all, 440, 130, 90, 3, '#ffffff', 'round'); row(all, 588, 130, 40, 3, '#ffffff');
      P('M900 840V150Q900 60 1074 60T1248 150V840z', '#b7cdc3'); P('M900 156Q900 60 1074 60T1248 156z', '#8ba396'); if (snow) P('M902 134Q920 58 1074 58T1246 134Q1160 92 1074 96T902 134z', '#ffffff', '');
      RL(900, 262, 348, 18, '#f5f0e6'); for (let i = 0; i < 4; i++) { glass(926 + i * 76, 304, 62, 86, 8); glass(926 + i * 76, 404, 62, 86, 8); glass(926 + i * 76, 504, 62, 86, 8); }
    } else if (id === 's3') {
      RL(60, 232, 380, 608, '#f4f1ea'); RL(48, 214, 392, 20, '#8d979f'); cap(48, 216, 392); RL(420, 210, 480, 630, '#ffffff'); RL(408, 194, 492, 20, '#8d979f'); cap(408, 196, 492); RL(1248, 252, 292, 588, '#f4f1ea'); RL(1248, 234, 304, 20, '#8d979f'); cap(1248, 236, 304);
      const wood = (x, y, w, h) => { RL(x, y, w, h, '#cbb196'); let d = ''; for (let i = x + 12; i < x + w - 4; i += 14) d += `M${i} ${y + 3}V${y + h - 3}`; P(d, 'none', ` stroke="${c('#b39a7e')}" stroke-width="4"`); };
      wood(84, 400, 316, 28); wood(84, 566, 316, 24); wood(444, 236, 70, 340); wood(800, 236, 76, 340); wood(1270, 276, 250, 30);
      row([100, 260], 280, 124, 96, 2, '#8d979f'); row([100, 260], 450, 124, 92, 2, '#8d979f'); row([538, 678], 244, 104, 126, 2, '#8d979f'); row([538, 678], 424, 104, 126, 2, '#8d979f'); row([1284, 1396], 330, 92, 90, 2, '#8d979f'); row([1284, 1396], 462, 92, 90, 2, '#8d979f');
      RL(900, 92, 348, 748, '#d2bda2'); { let d = ''; for (let i = 914; i < 1240; i += 16) d += `M${i} 95V838`; P(d, 'none', ` stroke="${c('#b9a083')}" stroke-width="4"`); } RL(888, 78, 372, 20, '#8d979f'); cap(888, 80, 372);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) glass(946 + i * 88, 290 + j * 104, 80, 96);
    } else if (id === 'c1') {
      const col = ['#cf9e88', '#dcbc7c', '#a9bca4', '#9db4c2', '#b3a9bd'];
      RL(60, 228, 1480, 612, '#faf7f0'); RL(48, 208, 1504, 24, '#9db4c2', 4); cap(48, 210, 1504);
      row(all, 268, 130, 96, 3, col); row(all, 430, 130, 96, 3, [...col.slice(2), ...col.slice(0, 2)]); row(all, 584, 130, 40, 3, col); RL(60, 392, 1480, 10, '#e6d3a8', 0, 2); RL(60, 552, 1480, 10, '#e6d3a8', 0, 2);
      tower(900, 110, 348, 730, '#e3cc9a'); RL(886, 92, 376, 24, '#c39a86', 6); cap(886, 94, 376);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) win(942 + i * 94, 296 + j * 104, 72, 74, 1, col[(i + j * 2) % 5], 'round');
    } else if (id === 'c2') {
      RL(60, 372, 1480, 468, '#f5f0e6'); P('M22 380L96 250H1504L1578 380z', '#c08b76'); { let d = ''; for (let j = 0; j < 4; j++) d += `M${88 - j * 17} ${276 + j * 28}H${1512 + j * 17}`; P(d, 'none', ` stroke="${c('#a67463')}" stroke-width="4"`); } if (snow) P('M52 330L96 248H1504L1548 330q-60 18 -130 2t-180 6t-220 -8t-260 10t-240 -8t-210 8t-256 -10z', '#ffffff', '');
      for (const x of [230, 520, 760]) { P(`M${x - 66} 352L${x} 272L${x + 66} 352z`, '#f5f0e6'); glass(x - 22, 312, 44, 34, 6); P(`M${x - 76} 356L${x} 262L${x + 76} 356`, 'none', ` stroke="${c('#a67463')}" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"`); }
      row(all, 428, 130, 116, 3, '#9db497'); RL(60, 574, 1480, 12, '#c08b76', 0, 2);
      tower(916, 206, 316, 634, '#efe5cd'); P('M868 250L1074 54L1280 250z', '#8fa8b8'); P('M914 238L1074 86L1234 238z', '#efe5cd'); if (snow) P('M868 246L1074 50L1280 246L1250 236L1074 76L898 236z', '#ffffff', '');
      [950, 1038, 1126].forEach((x) => win(x, 330, 70, 236, 1, '#ffffff', 'arch'));
    } else {
      RL(60, 210, 1480, 630, '#d3e1e8', 34); RL(60, 210, 1480, 40, '#ffffff', 20); cap(72, 212, 1456);
      for (const y of [404, 562]) { RL(60, y, 1480, 18, '#ffffff'); }
      row(all, 280, 130, 92, 3, '#ffffff', 'round'); row(all, 444, 130, 92, 3, '#ffffff', 'round'); row(all, 592, 130, 34, 3, '#ffffff');
      RL(906, 88, 336, 752, '#dcbcb3', 44); RL(934, 288, 280, 300, '#ffffff', 26); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) glass(952 + i * 126, 306 + j * 136, 118, 126, 14); cap(930, 90, 288);
    }
    // 1층: 현관(턱 없는 넓은 문과 경사로)
    const wall = { s1: '#f3ece0', s2: '#faf7f0', s3: '#efe9df', c1: '#f5f0e6', c2: '#f5f0e6', c3: '#f6fbfd' }[id], door = { s1: '#758d9d', s2: '#8ba396', s3: '#8d979f', c1: '#9db4c2', c2: '#9db497', c3: '#c9a094' }[id];
    RL(130, 660, 1340, 180, wall);
    for (const x of [160, 288]) win(x, 704, 100, 82, 2, door);
    for (const x of [1352]) win(x, 704, 88, 82, 2, door);
    RL(440, 676, 360, 164, night ? '#6d5a3a' : '#fdf6e3'); for (let i = 0; i < 4; i++) { glass(450 + i * 86, 686, 80, 152); RL(450 + i * 86 + (i % 2 ? 8 : 64), 756, 7, 34, door, 3, 1.5); }
    RL(860, 676, 240, 164, night ? '#6d5a3a' : '#fdf6e3'); for (let i = 0; i < 2; i++) glass(870 + i * 112, 686, 108, 100); RL(860, 786, 240, 52, door);
    for (const x of [408, 812, 1118]) RL(x, 660, 26, 182, '#ffffff', 3);
    board();
    P('M440 842H800L850 872H390z', '#eadfc9'); // 경사로
    P('M300 842h110l-22 30h-190z', '#eadfc9'); P('M206 868V822M300 842V798M206 822L300 798H404', 'none', ` stroke="${c(door)}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"`);
  } else if (id === 't1') { // 하얀 네모: 똑같은 창문이 줄줄이, 평평한 지붕
    slab(60, 150, 1480, '#fafaf7'); R(62, 246, 1476, 8, '#dfe3e4');
    for (const y of [274, 392, 510]) many(84, y, 1432, 74, 10, '#ffffff'); [372, 490].forEach((y) => R(62, y, 1476, 6, '#e6e9e8'));
    ground('#f1f1ec'); many(120, 706, 440, 86, 3, '#ffffff'); many(1250, 706, 230, 86, 2, '#ffffff'); doors(620, 360, 4, '#8fa8b8'); path(620, 360); board();
  } else if (id === 't2') { // 낮은 시골 학교: 두 층, 긴 지붕, 뒤에는 큰 나무
    tree(96, 800, 2.5, 1); tree(1500, 800, 2.7, 0); tree(330, 700, 2, 0); tree(1290, 700, 2.1, 1);
    RL(80, 440, 1440, 402, '#f5f0e6'); P('M30 456L112 336H1488L1570 456z', '#93a9b5'); lines('M92 366H1508M72 396H1528M51 426H1549', '#829aa7', 3); top('M84 380L112 332H1488L1516 380q-120 16 -240 2t-300 6t-320 -6t-280 4t-292 -6z');
    many(110, 492, 500, 86, 4, '#ffffff'); many(990, 492, 500, 86, 4, '#ffffff');
    RL(660, 400, 280, 442, '#fafaf7'); P('M660 420V340L800 262L940 340V420z', '#fafaf7'); P('M622 356L800 232L978 356L962 380L800 268L638 380z', '#cf9e88'); top('M626 350L800 226L974 350L940 338L800 246L660 338z'); many(676, 492, 248, 86, 2, '#ffffff');
    R(82, 664, 1436, 176, '#e9dfcc'); many(120, 706, 480, 86, 4, '#ffffff'); many(1260, 706, 230, 86, 2, '#ffffff'); doors(670, 260, 3, '#93a9b5'); path(670, 260); board();
  } else if (id === 't3') { // 마당을 감싼 학교: 양쪽 건물이 앞으로 나와요
    slab(400, 240, 800, '#cbb196'); R(402, 330, 796, 8, '#b9a083'); for (const y of [358, 490]) many(416, y, 768, 86, 6, '#f3ece0');
    for (const m of [0, 1]) { const X = (x) => (m ? 1600 - x : x), Y = (x, y) => 700 + (y - 700) * (1 + 0.2 * (400 - x) / 340), Q = (x, w, y, h) => `M${X(x)} ${Y(x, y)}L${X(x + w)} ${Y(x + w, y)}V${Y(x + w, y + h)}L${X(x)} ${Y(x, y + h)}z`;
      P(Q(60, 340, 240, 602), '#e4d8c6'); P(Q(50, 350, 228, 14), '#a9b1b7'); if (snow) P(Q(50, 350, 220, 14), '#ffffff', '');
      for (const [y, h] of [[270, 72], [380, 76], [494, 84], [704, 90]]) for (let i = 0; i < 3; i++) { const x = 88 + i * 104, on = night && rand(++lamp + x) > 0.5; P(Q(x - 7, 92, y - 8, h + 16), '#ffffff'); o.push(`<path d="${Q(x, 78, y, h)}" fill="${on ? '#ffdf8a' : night ? '#33426f' : dull ? '#c3cdd3' : '#d3e1e8'}"${st(3)}/>`); lines(`M${X(x + 40)} ${Y(x + 40, y)}V${Y(x + 40, y + h)}`, INK, 3); } }
    R(402, 664, 796, 176, '#d8c5ae'); many(420, 706, 180, 86, 2, '#f3ece0'); doors(630, 340, 4, '#a9b1b7'); P('M400 842H1200L1440 880H160z', '#c9d5c2'); path(630, 340); board();
  } else if (id === 't4') { // 가운데가 솟고 양쪽이 똑같은 학교
    slab(60, 300, 1480, '#f5f0e6'); for (const x of [60, 980]) { R(x + 2, 476, 556, 16, '#b9cad4'); many(x + 14, 394, 532, 72, 4, '#ffffff'); many(x + 14, 512, 532, 72, 4, '#ffffff'); }
    slab(620, 126, 360, '#8fa8b8'); for (const y of [270, 382, 494]) many(640, y, 320, 88, 3, '#ffffff');
    ground('#ebe4d6'); many(120, 706, 440, 86, 3, '#ffffff'); many(1260, 706, 220, 86, 2, '#ffffff'); doors(640, 320, 4, '#758d9d'); path(640, 320); board();
  } else if (id === 't5') { // 왼쪽에 계단 탑이 서 있는 학교
    slab(340, 230, 1200, '#f5f0e6'); R(342, 322, 1196, 10, '#e0d2bb'); for (const y of [354, 488]) many(362, y, 1160, 90, 8, '#ffffff'); R(342, 460, 1196, 12, '#e0d2bb');
    slab(90, 90, 260, '#c39a86'); for (const y of [262, 378, 494]) win(166, y, 108, 78, 2, '#f3ece0');
    ground('#eae1d1', 350); R(92, 664, 256, 176, '#b58b77'); many(108, 706, 224, 86, 2, '#f3ece0'); many(380, 706, 220, 86, 2, '#ffffff'); many(1260, 706, 230, 86, 2, '#ffffff'); doors(640, 340, 4, '#c39a86'); path(640, 340); board();
  } else if (id === 'p1') { // 숭인초: 왼쪽에 노란 테를 두른 유리 벽, 가운데 벽돌 탑, 오른쪽으로 긴 벽돌 교실
    const Y = '#ecc850', YD = night ? '#e3bb45' : '#d3ac3a', B = '#d2a981', BD = '#b98d68';
    flat(-352, 250, 130, '#e9eceb'); flat(-196, 180, 150, '#eef0ee'); flat(-20, 236, 104, '#e6e9e8'); flat(890, 104, 140, '#eceeec'); /* 해·달이 지나는 오른쪽 위는 비워 둬요 */ flat(1640, 90, 150, '#e6e9e8');
    // 왼쪽 낮은 건물과 비스듬한 지붕
    RL(-400, 596, 512, 246, '#dcd6ca'); for (let i = 0; i < 4; i++) glass(-388 + i * 118, 690, 104, 100); P('M-400 566L100 536V592H-400z', '#eef1f0'); for (let i = 0; i < 4; i++) P(`M${-370 + i * 112} ${574 - i * 6.7}l84 -5v20h-84z`, '#9db4c2', st(2)); top('M-400 560L100 530V544L-400 576z');
    // 오른쪽 긴 교실: 기둥 사이로 창문
    RL(800, 196, 1240, 646, B); RL(796, 176, 1250, 26, '#d5d6cf', 3); cap(796, 178, 1250);
    for (const y of [414, 510]) lines(`M820 ${y}H2040`, BD, 3);
    for (let i = 0; i < 9; i++) { const x = 842 + i * 134; for (const y of [326, 424, 520]) { win(x, y, 88, 62, 3, '#8c979e'); R(x - 8, y + 70, 104, 6, '#b0705c'); } }
    for (let i = 0; i < 9; i++) { const x = 943 + i * 134; R(x, 204, 20, 636, '#dcb690'); lines(`M${x} 204V840M${x + 20} 204V840`, BD, 2); }
    // 1층: 창문 둘, 지나가는 길(필로티)
    for (const x of [842, 976]) win(x, 708, 88, 76, 3, '#8c979e');
    for (const x of [1264, 1398, 1532, 1666, 1800, 1934]) { RL(x - 22, 700, 110, 142, night ? '#232c4e' : '#7d7a78', 0, 2.5); P(`M${x - 22} 842h110l-16 -22h-78z`, '#a9a39b', ''); }
    // 벽돌 탑
    P('M560 842V96L640 60H820V842z', B); P('M552 100L638 58H828V72H641L556 110z', '#a9b1b7'); top('M552 98L638 50H828V62H641L556 104z');
    { let d = ''; for (let j = 0; j < 34; j++) for (let i = 0; i < 3; i++) if (rand(i * 7 + j * 13) > 0.5) d += `M${716 + i * 36 + (j % 2) * 10} ${96 + j * 22}h16`; lines(d, '#bf946e', 4); }
    win(610, 84, 56, 38, 2, '#8c979e'); win(750, 96, 40, 18, 2, '#8c979e'); for (const y of [186, 336, 486]) R(708, y, 111, 8, '#ead2b4');
    // 유리 벽
    RL(112, 118, 450, 22, '#d5d6cf', 2); RL(112, 176, 410, 666, '#8fa6b1');
    for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) { const on = night && rand(i * 3 + j * 17) > 0.6; o.push(`<rect x="${116 + i * 50.5}" y="${190 + j * 64}" width="46" height="${j % 2 ? 60 : 58}" fill="${on ? '#ffdf8a' : c(['#a9c0cb', '#b9cdd6', '#9cb4c0'][(i + j * 2) % 3])}"/>`); }
    lines('M112 254H520M112 382H520M112 510H520', '#6f858f', 5); if (!night) o.push('<path d="M150 560L330 190h70L220 560zM300 560L480 190h22L322 560z" fill="#fff" opacity=".2"/>');
    // 노란 테: 위 띠, 두 기둥, 아래 띠
    RL(556, 190, 42, 380, '#8fa6b1'); for (let j = 0; j < 6; j++) glass(560, 194 + j * 62, 34, 56);
    P('M90 136L706 150V680H90V566H518V196L90 188z M556 196V566H596V196z', Y, ` fill-rule="evenodd"${st(3)}`); if (night) o.push(o.pop().replace(c(Y), '#a3873f')); // 밤에도 노란 테가 보이게
    lines('M193 139V190M296 141V192M399 143V194M518 146V194M596 148V194M90 162L706 172M518 290H556M518 380H556M518 470H556M193 566V604M296 566V604M399 566V604M518 566V604M596 566V604', YD, 2); top('M90 130L706 144V154L90 142z');
    o.push(`<g font-family="JmSign" font-size="37" text-anchor="middle" fill="${night ? '#fff3c4' : c('#3d4a78')}">` + [...'서울숭인초등학교'].map((ch, i) => `<text x="652" y="${292 + i * 38.5}">${ch}</text>`).join('') + '</g>');
    // 현관: 알록달록 띠가 있는 처마와 넓은 문
    R(112, 680, 594, 160, '#d9c2a4'); many(118, 712, 170, 80, 2, '#8c979e'); doors(300, 300, 4, '#8fa8b8', 706);
    RL(84, 680, 634, 22, '#fafaf7', 2); ['#a9bca4', '#cf9e88', '#e3bf72', '#a9bca4', '#cf9e88'].forEach((f, i) => R(150 + i * 122, 682, 34, 18, f)); for (const x of [288, 604]) RL(x, 702, 12, 140, '#fafaf7', 2);
    path(300, 300); board();
    // 벽 앞 꽃 화분
    for (let i = 0; i < 5; i++) { const x = 726 + i * 86; if (x > 1100) break; P(`M${x} 834h36l-5 20h-26z`, '#b08b78', st(2)); E(x + 18, 826, 21, 13, '#8faa88', st(2)); if (snow) E(x + 18, 817, 16, 5, '#ffffff'); else for (let k = 0; k < 4; k++) E(x + 6 + k * 8, 823 - (k % 2) * 6, 4, 4, ['#cf9e88', '#dcbc7c', '#ffffff'][(i + k) % 3]); }
  } else if (id === 'p2') { // 응암초: 왼쪽에 흰 띠를 두른 벽돌 교실, 가운데 큰 빨간 벽 강당, 오른쪽 끝 회색 탑, 1층에는 파란 기둥
    const B = '#cd8f76', BD = '#b67a63', W = '#f3e8da', S = '#eac7ab', G = '#d3d1cf', GD = '#b9b7b6', RD = '#c9625f', RDD = '#ad4f4e', BL = night ? '#6d7fc4' : '#56689f', F = '#7f8b92', dark = night ? '#232c4e' : '#7c7674';
    flat(-352, 200, 140, '#e9eceb'); flat(-190, 270, 130, '#eef0ee'); flat(-40, 330, 110, '#e6e9e8'); flat(712, 92, 130, '#eceeec'); flat(860, 120, 120, '#e6e9e8'); flat(1000, 78, 140, '#eef0ee'); flat(1600, 220, 130, '#e6e9e8'); flat(1750, 150, 150, '#eceeec');
    // 왼쪽 낮은 건물: 주황 지붕 띠와 노란 띠
    RL(-400, 560, 500, 282, '#efe6d2'); RL(-400, 548, 500, 24, '#d98f5f', 2); top('M-400 546V534H84V546q-120 9 -240 1t-244 -1z');
    R(-399, 690, 498, 18, '#e6c46f'); for (let i = 0; i < 4; i++) { win(-386 + i * 120, 598, 92, 72, 3, F); win(-386 + i * 120, 730, 92, 84, 3, F); }
    // 벽돌 교실: 흰 띠 사이로 긴 창문 네 줄
    RL(90, 100, 470, 742, B); RL(560, 100, 134, 742, S);
    { let d = ''; for (let j = 3; j < 24; j++) for (let i = 0; i < 9; i++) if (rand(i * 7 + j * 13) > 0.6) d += `M${102 + i * 50 + (j % 2) * 16} ${110 + j * 22}h18`; lines(d, BD, 4); }
    for (const y of [176, 284, 392, 500]) {
      R(91, y - 10, 468, 7, W); R(91, y + 52, 468, 7, W); R(561, y - 10, 132, 7, W); R(561, y + 52, 132, 7, W);
      RL(98, y, 454, 48, F, 0, 2.5); for (let i = 0; i < 6; i++) { glass(103 + i * 75, y + 5, 69, 38); lines(`M${137.5 + i * 75} ${y + 5}v38`, F, 4); }
    }
    RL(84, 88, 616, 16, '#dcd8d0', 3); cap(84, 90, 616);
    o.push(`<text x="325" y="153" font-family="JmSign" font-size="46" letter-spacing="4" text-anchor="middle" fill="${night ? '#fff3c4' : c('#6b2f38')}">서울응암초등학교</text>`);
    // 이어 주는 회색 벽
    RL(600, 452, 124, 390, GD); glass(612, 500, 92, 50); lines('M643 500v50M674 500v50', F, 4);
    // 빨간 벽 강당
    RL(716, 210, 600, 632, G); R(720, 226, 592, 268, RD);
    { let d = ''; for (let x = 770; x < 1220; x += 50) d += `M${x} 226V494`; for (let y = 280; y < 480; y += 54) d += `M720 ${y}H1222`; lines(d, RDD, 2); }
    RL(720, 226, 592, 268, 'none'); o[o.length - 1] = o[o.length - 1].replace(/fill="[^"]*"/, 'fill="none"');
    for (let i = 0; i < 4; i++) { const x = 728 + i * 124; RL(x, 502, 112, 56, F, 0, 2.5); for (let k = 0; k < 3; k++) glass(x + 5 + k * 35, 507, 31, 46); }
    RL(1224, 262, 86, 296, F, 0, 2.5); for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++) glass(1230 + i * 38, 268 + j * 57.5, 35, 53);
    for (const x of [846, 970, 1094]) { RL(x - 4, 240, 7, 600, '#c9ced4', 3, 2); E(x - 0.5, 238, 7, 7, '#e4e7ea', st(2)); }
    RL(706, 196, 612, 18, '#a9aaac', 3); cap(706, 198, 612);
    // 회색 탑
    RL(1314, 154, 252, 688, '#dedcda'); { let d = ''; for (let x = 1350; x < 1560; x += 36) d += `M${x} 156V840`; for (let y = 240; y < 840; y += 84) d += `M1316 ${y}H1564`; lines(d, '#c6c4c2', 2); } RL(1308, 140, 264, 18, '#a9aaac', 3); cap(1308, 142, 264);
    // 1층 왼쪽: 파란 기둥, 안쪽 계단, 유리 처마가 있는 넓은 문
    R(92, 664, 632, 177, dark); for (let i = 0; i < 6; i++) RL(136 + i * 17, 814 - i * 24, 138 - i * 17, 28 + i * 24, '#c9c4bb', 0, 2);
    doors(330, 300, 4, '#8fa8b8', 706); RL(300, 684, 360, 20, '#e4edf1', 3); lines('M340 684l24 -14M620 684l-24 -14', '#c9ced4', 5); for (const x of [308, 640]) RL(x, 704, 12, 138, '#fafaf7', 2);
    for (const x of [104, 276]) RL(x, 664, 22, 178, BL, 2); RL(690, 664, 30, 178, G);
    // 1층 오른쪽: 안쪽 빨간 벽과 파란 기둥
    R(722, 664, 590, 177, '#a85a58'); R(722, 664, 590, 26, night ? '#1d2443' : '#7d4947'); for (const x of [752, 876, 1000]) win(x, 712, 66, 84, 2, '#f0e2c4'); win(1124, 712, 66, 60, 2, '#f0e2c4'); RL(1226, 704, 62, 82, '#f5f0e6', 3); lines('M1238 722h38M1238 738h38M1238 754h26', '#b9b0a2', 4);
    for (const x of [836, 960, 1084]) RL(x, 664, 22, 178, BL, 2); RL(1376, 716, 128, 126, dark, 0, 2.5);
    path(330, 300); board();
    for (let i = 0; i < 4; i++) { const x = 770 + i * 96; RL(x + 6, 838, 20, 16, '#c4beb4', 2, 2); RL(x, 830, 32, 10, '#e2ddd3', 5, 2); if (snow) E(x + 16, 829, 14, 4, '#ffffff'); } // 앉는 돌
  } else { // 버스 타는 지붕 학교: 1층이 뚫려 있고 큰 지붕 아래로 버스가 와요
    RL(80, 640, 1440, 202, '#98a1a7'); many(110, 700, 300, 118, 4, '#e4ebee'); doors(450, 340, 4, '#758d9d', 690);
    slab(60, 190, 1480, '#f5f0e6', 608); for (const y of [328, 468]) many(420, y, 1100, 92, 8, '#ffffff'); R(402, 440, 1136, 8, '#e0d2bb'); RL(60, 190, 340, 418, '#c9a48c'); cap(50, 180, 360); for (const y of [328, 468]) many(76, y, 308, 92, 2, '#f3ece0');
    board(); for (const x of [88, 420, 810, 1120, 1480]) RL(x, 690, 26, 152, '#fafaf7', 3); RL(430, 664, 1150, 28, '#dcbc7c', 4); RL(1552, 690, 14, 152, '#fafaf7', 3);
    P('M440 842H1580L1640 876H380z', '#dfe3e4');
    { const x = 846, y = 726; RL(x, y, 262, 108, '#e3bf72', 14); R(x + 2, y + 66, 258, 9, '#fafaf7'); for (let i = 0; i < 4; i++) glass(x + 14 + i * 50, y + 16, 42, 38, 5); glass(x + 218, y + 16, 34, 70, 5); for (const k of [56, 204]) { E(x + k, y + 110, 22, 22, '#59626c', st()); E(x + k, y + 110, 9, 9, '#dfe3e4'); } }
  }
  // ── 마크 자리(동그라미). 학교 마크가 없으면 책과 새싹
  const [ex, ey] = TEMPLATES[id].emblem;
  o.push(`<g transform="translate(${ex - 1074} ${ey - 190})"><circle cx="1074" cy="190" r="46" fill="${c('#ffffff')}"${st(3)}/><circle cx="1074" cy="190" r="38" fill="none" stroke="${c('#9db497')}" stroke-width="3"/>`);
  P('M1074 206q-14 -10 -28 -6v-24q14 -4 28 6q14 -10 28 -6v24q-14 -4 -28 6z', '#9db4c2', st(2)); P('M1074 180q-2 -12 -14 -14q0 12 14 14q0 -14 13 -17q2 14 -13 17z', '#a9bca4', st(1.6)); o.push('</g>');
  // ── 앞마당: 나무·꽃밭·깃대·놀이터
  const own = id[0] === 'p'; // 한 학교만의 그림
  if (!own) tree(24, 850, 1.05, 0); else tree(8, 850, 1, 0); tree(1580, 850, 1.1, 1); tree(-170, 850, 1.3, 2); tree(-330, 850, 1, 0); tree(1770, 850, 1.25, 0); tree(1930, 850, 1, 2);
  if (!own) bush(1330, 852, 170, ['#b3a9bd', '#dcbc7c', '#cf9e88']); if (calm) bush(880, 852, 200, ['#cf9e88', '#dcbc7c', '#ffffff']); else if (!own && !['t6', 't3'].includes(id)) bush(130, 852, 200, ['#cf9e88', '#dcbc7c', '#ffffff']);
  if (!own) flag(1512);
  else { // 태극기(숭인초는 노란 학교 깃발도)
    for (const x of id === 'p1' ? [46, 78] : [46]) { RL(x, 300, 6, 542, '#c9ced4', 3, 2); E(x + 3, 297, 6, 6, '#dcbc7c', st(2)); }
    o.push('<g transform="translate(-2 305) scale(.8)">'); R(0, 0, 60, 40, '#ffffff', st(2)); // 태극기: 건(왼쪽 위)·감(오른쪽 위)·리(왼쪽 아래)·곤(오른쪽 아래)
    P('M21.7 15.4A10 10 0 0 1 38.3 24.6A5 5 0 0 1 30 20A5 5 0 0 0 21.7 15.4z', '#c0454c', ''); P('M21.7 15.4A10 10 0 0 0 38.3 24.6A5 5 0 0 1 30 20A5 5 0 0 0 21.7 15.4z', '#3d5a94', '');
    for (const [gx, gy, a, g] of [[13, 9, -56, '111'], [47, 9, 56, '010'], [13, 31, 56, '101'], [47, 31, -56, '000']]) o.push(`<path transform="translate(${gx} ${gy}) rotate(${a})" d="${[...g].map((k, i) => (k === '1' ? `M-5 ${i * 3 - 3}h10` : `M-5 ${i * 3 - 3}h4.2m1.6 0h4.2`)).join('')}" stroke="${c('#2b2f36')}" stroke-width="1.8"/>`); o.push('</g>');
    if (id === 'p1') P('M32 350h46v31h-46q8 -15 0 -31z', '#ecc850', st(2));
  }
  if (id[0] === 's') { // 넓은 화면에서 보이는 통학 버스
    const x = -330, y = 742; RL(x, y, 250, 104, '#e3bf72', 14); RL(x, y + 58, 250, 12, '#7c9386', 0, 2); for (let i = 0; i < 4; i++) glass(x + 14 + i * 50, y + 14, 42, 36, 5); glass(x + 214, y + 14, 30, 66, 5); for (const k of [54, 196]) { E(x + k, y + 106, 22, 22, '#4b4a55', st()); E(x + k, y + 106, 9, 9, '#d8dbe0'); } cap(x + 4, y + 2, 242, 10);
  } else if (calm) { // 놀이터
    const x = -330, y = 846; RL(x + 90, y - 150, 90, 12, '#9db4c2', 4); RL(x + 94, y - 150, 10, 150, '#9db4c2', 3); RL(x + 166, y - 150, 10, 150, '#9db4c2', 3); P(`M${x + 80} ${y - 176}L${x + 135} ${y - 224}L${x + 190} ${y - 176}z`, '#cf9e88'); RL(x + 98, y - 178, 8, 30, '#9db4c2', 0, 2); RL(x + 164, y - 178, 8, 30, '#9db4c2', 0, 2);
    P(`M${x + 178} ${y - 146}q40 4 62 74t58 60v14q-50 4 -76 -60t-44 -66z`, '#dcbc7c'); for (let i = 0; i < 5; i++) RL(x + 52, y - 26 - i * 26, 44, 7, '#a9bca4', 3, 2); RL(x + 48, y - 140, 8, 140, '#a9bca4', 3, 2);
  }
  const [vx, vy, vw, vh] = { plate: [0, 0, 1600, 1000], wide: [-400, 0, 2400, 1000], tall: [0, -580, 1600, 2160] }[format];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${vw}" height="${vh}">${o.join('')}</svg>`;
}
