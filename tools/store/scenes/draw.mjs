// 학교 그림 틀: 새 학교가 하나를 골라 쓰고, 동그라미에 그 학교 마크만 붙여요. 실제 학교 건물이 아니라 새로 그린 그림이에요.
// 그림 좌표는 상황판과 같은 1600×1000(전광판 검은 띠 100~1500 · 612~663, 마크 동그라미 가운데 1074,190). svg(틀, 'clear|cloudy|snow|night', 'plate|wide|tall')
export const TEMPLATES = {
  s1: { model: 'school', name: '붉은 벽돌 학교', roofline: [[0, 420], [59, 420], [60, 196], [905, 196], [906, 150], [1074, 62], [1242, 150], [1243, 196], [1540, 196], [1541, 420], [1600, 420]] },
  s2: { model: 'school', name: '둥근 탑 학교', roofline: [[0, 420], [59, 420], [60, 226], [900, 226], [901, 150], [950, 96], [1074, 66], [1198, 96], [1247, 150], [1248, 226], [1540, 226], [1541, 420], [1600, 420]] },
  s3: { model: 'school', name: '나무빛 학교', roofline: [[0, 420], [59, 420], [60, 214], [407, 214], [408, 196], [899, 196], [900, 92], [1248, 92], [1249, 236], [1540, 236], [1541, 420], [1600, 420]] },
  c1: { model: 'class', name: '알록달록 창문 학교', roofline: [[0, 420], [59, 420], [60, 210], [899, 210], [900, 96], [1248, 96], [1249, 210], [1540, 210], [1541, 420], [1600, 420]] },
  c2: { model: 'class', name: '세모 지붕 학교', roofline: [[0, 420], [40, 250], [868, 250], [1074, 56], [1280, 250], [1560, 250], [1600, 420]] },
  c3: { model: 'class', name: '하늘빛 학교', roofline: [[0, 420], [59, 420], [60, 240], [90, 210], [905, 210], [906, 130], [950, 88], [1198, 88], [1242, 130], [1243, 210], [1510, 210], [1540, 240], [1541, 420], [1600, 420]] }
};
const INK = '#3f3a48';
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
    o.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}"${rx ? ` rx="${rx}"` : ''} fill="${lit ? '#ffdf8a' : night ? '#33426f' : dull ? '#bccbd6' : '#bfe3f4'}"${st(3)}/>`);
    if (!lit) o.push(`<path d="M${x + w * 0.12} ${y + h * 0.78}L${x + w * 0.42} ${y + h * 0.16}h${w * 0.14}L${x + w * 0.26} ${y + h * 0.78}z" fill="#fff" opacity="${night ? 0.07 : 0.45}"/>`);
  };
  /** 창문: n칸, 틀 색 f, 모양 kind */
  const win = (x, y, w, h, n, f, kind) => {
    RL(x - 8, y - 8, w + 16, h + 16, f, kind === 'round' ? 16 : 3);
    if (kind === 'arch') { const lit = night && rand(++lamp + x) > 0.45; o.push(`<path d="M${x} ${y + h}V${y + h * 0.36}Q${x + w / 2} ${y - h * 0.16} ${x + w} ${y + h * 0.36}V${y + h}z" fill="${lit ? '#ffdf8a' : night ? '#33426f' : dull ? '#bccbd6' : '#bfe3f4'}"${st(3)}/>`); } else glass(x, y, w, h, kind === 'round' ? 10 : 0);
    let d = ''; for (let i = 1; i < n; i++) d += `M${x + w * i / n} ${y + (kind === 'arch' ? h * 0.12 : 0)}V${y + h}`;
    P(d + `M${x} ${y + h * 0.42}H${x + w}`, 'none', st(3)); cap(x - 8, y - 6, w + 16, 9);
  };
  const row = (xs, y, w, h, n, f, kind) => xs.forEach((x, i) => win(x, y, w, h, n, Array.isArray(f) ? f[i % f.length] : f, kind));
  const tree = (x, y, s, k = 0) => {
    E(x, y + 2, 62 * s, 9 * s, '#8f978a', ' opacity=".45"'); P(`M${x - 9 * s} ${y}q4 -${50 * s} -2 -${80 * s}h${22 * s}q-6 ${30 * s} 0 ${80 * s}z`, '#8a5a3a');
    const g = [['#5fa544', '#78bd58'], ['#4f9a4c', '#6cb565'], ['#86b440', '#a3cc5b']][k];
    P(`M${x - 62 * s} ${y - 82 * s}q-${26 * s} -${44 * s} ${16 * s} -${66 * s}q${6 * s} -${50 * s} ${54 * s} -${44 * s}q${46 * s} -${8 * s} ${54 * s} ${42 * s}q${40 * s} ${22 * s} ${10 * s} ${66 * s}q-${26 * s} ${34 * s} -${66 * s} ${18 * s}q-${44 * s} ${18 * s} -${68 * s} -${16 * s}z`, g[0]);
    E(x - 14 * s, y - 140 * s, 34 * s, 24 * s, g[1]); E(x + 26 * s, y - 108 * s, 22 * s, 14 * s, g[1]);
    if (snow) o.push(`<path d="M${x - 46 * s} ${y - 146 * s}q${4 * s} -${50 * s} ${54 * s} -${46 * s}q${46 * s} -${6 * s} ${50 * s} ${42 * s}q-${22 * s} -${14 * s} -${40 * s} ${2 * s}q-${28 * s} -${16 * s} -${64 * s} ${2 * s}z" fill="#fff"/>`);
  };
  const bush = (x, y, w, cols) => {
    let d = `M${x} ${y}`; const n = Math.round(w / 34); for (let i = 0; i < n; i++) d += `q3 -30 ${w / n / 2} -30t${w / n / 2} 30`; P(d + 'z', '#5d9e48');
    if (!snow) for (let i = 0; i < n * 3; i++) { const fx = x + 8 + rand(x + i) * (w - 16), fy = y - 5 - rand(i * 3 + x) * 14; E(fx, fy, 4.6, 4.6, cols[i % cols.length]); E(fx, fy, 1.7, 1.7, '#fff3b0'); }
    else cap(x + 4, y - 20, w - 8, 10);
    RL(x - 6, y - 2, w + 12, 12, '#b9694a', 3);
  };
  const cloud = (x, y, s) => o.push(`<path d="M${x} ${y}q-${26 * s} -2 -${24 * s} -${24 * s}q4 -${20 * s} ${28 * s} -${18 * s}q${8 * s} -${34 * s} ${46 * s} -${30 * s}q${32 * s} 2 ${38 * s} ${28 * s}q${36 * s} -${8 * s} ${42 * s} ${20 * s}q2 ${22 * s} -${24 * s} ${24 * s}z" fill="#fff" opacity="${dull ? 0.55 : 0.95}"/>`);

  // ── 하늘·먼 산
  const sky = night ? ['#0d1738', '#33467c'] : dull ? ['#97a8b8', '#d3dbe1'] : ['#58b1ec', '#d9f1fd'];
  o.push(`<defs><linearGradient id="s" x1="0" y1="-580" x2="0" y2="560" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".45" stop-color="${mix(sky[0], sky[1], 0.25)}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs><rect x="-400" y="-580" width="2400" height="1500" fill="url(#s)"/>`);
  if (!night) { cloud(180, 100, 1.15); cloud(690, 78, 0.8); cloud(-300, 170, 1); cloud(1700, 130, 1.1); cloud(260, -260, 1.3); cloud(1150, -190, 1); }
  P('M-400 640Q-210 400 10 520T420 470T900 520T1420 460T1760 500T2000 430V860H-400z', snow ? '#e6edf2' : '#a5cfa0', '');
  P('M-400 720Q-140 540 120 640T700 620T1300 640T1700 580T2000 640V860H-400z', snow ? '#f3f7fa' : '#86bd78', '');
  // ── 운동장
  const gnd = { s1: '#dccfb8', s2: '#d8d6cf', s3: '#d3d1ca', c1: '#e3d3ae', c2: '#dfd0ab', c3: '#d9d6cc' }[id];
  R(-400, 838, 2400, 760, snow ? '#f2f6fa' : gnd); P('M-400 838H2000', 'none', st(3));
  { let d = ''; for (let i = -14; i < 26; i++) d += `M${800 + (i - 6) * 130} 840L${800 + (i - 6) * 330} 1580`; [872, 925, 1010, 1140, 1330].forEach((y) => { d += `M-400 ${y}H2000`; }); o.push(`<path d="${d}" stroke="${c(snow ? '#d9e2ea' : mix(gnd, '#8d8470', 0.28))}" stroke-width="2" fill="none"/>`); }
  // ── 담장(넓은 화면 양쪽)
  for (const [a, b] of [[-400, 50], [1550, 2000]]) { for (let x = a + 10; x < b; x += 34) RL(x, 770, 14, 70, '#fdfaf2', 6, 2); RL(a, 786, b - a, 10, '#fdfaf2', 0, 2); RL(a, 814, b - a, 10, '#fdfaf2', 0, 2); }

  // ── 건물(틀마다 다름)
  const L = [128, 330, 532, 734], RR = [1300], all = [...L, ...RR];
  const flag = (x) => { RL(x, 210, 9, 640, '#c9ced4', 4, 2); E(x + 4.5, 206, 9, 9, '#f0b83a', st(2)); };
  const tower = (x, y, w, h, f) => RL(x, y, w, h, f);
  const brick = (x, y, w, h, f) => { let d = ''; for (let j = 0; j * 22 < h; j++) for (let i = 0; i * 74 < w; i++) if (rand(i * 7 + j * 13 + x) > 0.62) d += `M${x + 8 + i * 74 + (j % 2) * 30} ${y + 10 + j * 22}h26`; o.push(`<path d="${d}" stroke="${c(f)}" stroke-width="5" stroke-linecap="round" opacity=".55" fill="none"/>`); };
  if (id === 's1') {
    RL(60, 214, 1480, 626, '#c96a4d'); brick(60, 214, 1480, 400, '#ae5239'); RL(48, 196, 1504, 24, '#f6ead6', 3); cap(48, 198, 1504);
    [392, 548].forEach((y) => RL(60, y, 1480, 16, '#f6ead6'));
    row(all, 262, 130, 112, 3, '#f6ead6', 'arch'); row(all, 432, 130, 104, 3, '#f6ead6', 'arch'); row([...L, 1300], 580, 130, 40, 3, '#f6ead6');
    tower(906, 150, 336, 690, '#d97b58'); brick(906, 260, 336, 340, '#bd5f42'); P('M886 154L1074 56L1262 154z', '#4f6d8f'); P('M930 144L1074 70L1218 144z', '#6587ab', ''); if (snow) P('M886 150L1074 52L1262 150L1240 140L1074 74L908 140z', '#ffffff', '');
    RL(906, 256, 336, 16, '#f6ead6'); [946, 1034, 1122].forEach((x) => win(x, 306, 80, 270, 2, '#f6ead6', 'arch'));
  } else if (id === 's2') {
    RL(60, 246, 1480, 594, '#fbf3df', 6); RL(46, 226, 1508, 26, '#5b9a78', 10); cap(46, 228, 1508);
    [398, 552].forEach((y) => RL(60, y, 1480, 20, '#7dbb95'));
    row(all, 280, 130, 90, 3, '#ffffff', 'round'); row(all, 440, 130, 90, 3, '#ffffff', 'round'); row(all, 588, 130, 40, 3, '#ffffff');
    P('M900 840V150Q900 60 1074 60T1248 150V840z', '#8fcaa6'); P('M900 156Q900 60 1074 60T1248 156z', '#5b9a78'); if (snow) P('M902 134Q920 58 1074 58T1246 134Q1160 92 1074 96T902 134z', '#ffffff', '');
    RL(900, 262, 348, 18, '#fbf3df'); for (let i = 0; i < 4; i++) { glass(926 + i * 76, 304, 62, 86, 8); glass(926 + i * 76, 404, 62, 86, 8); glass(926 + i * 76, 504, 62, 86, 8); }
  } else if (id === 's3') {
    RL(60, 232, 380, 608, '#f4f1ea'); RL(48, 214, 392, 20, '#6b7480'); cap(48, 216, 392); RL(420, 210, 480, 630, '#ffffff'); RL(408, 194, 492, 20, '#6b7480'); cap(408, 196, 492); RL(1248, 252, 292, 588, '#f4f1ea'); RL(1248, 234, 304, 20, '#6b7480'); cap(1248, 236, 304);
    const wood = (x, y, w, h) => { RL(x, y, w, h, '#cf9a62'); let d = ''; for (let i = x + 12; i < x + w - 4; i += 14) d += `M${i} ${y + 3}V${y + h - 3}`; P(d, 'none', ` stroke="${c('#a97443')}" stroke-width="4"`); };
    wood(84, 400, 316, 28); wood(84, 566, 316, 24); wood(444, 236, 70, 340); wood(800, 236, 76, 340); wood(1270, 276, 250, 30);
    row([100, 260], 280, 124, 96, 2, '#6b7480'); row([100, 260], 450, 124, 92, 2, '#6b7480'); row([538, 678], 244, 104, 126, 2, '#6b7480'); row([538, 678], 424, 104, 126, 2, '#6b7480'); row([1284, 1396], 330, 92, 90, 2, '#6b7480'); row([1284, 1396], 462, 92, 90, 2, '#6b7480');
    RL(900, 92, 348, 748, '#dba76d'); { let d = ''; for (let i = 914; i < 1240; i += 16) d += `M${i} 95V838`; P(d, 'none', ` stroke="${c('#bd864e')}" stroke-width="4"`); } RL(888, 78, 372, 20, '#6b7480'); cap(888, 80, 372);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) glass(946 + i * 88, 290 + j * 104, 80, 96);
  } else if (id === 'c1') {
    const col = ['#f28b82', '#fbbf4c', '#7cc576', '#5fb3e6', '#b79ae0'];
    RL(60, 228, 1480, 612, '#fffaf0'); RL(48, 208, 1504, 24, '#5fb3e6', 4); cap(48, 210, 1504);
    row(all, 268, 130, 96, 3, col); row(all, 430, 130, 96, 3, [...col.slice(2), ...col.slice(0, 2)]); row(all, 584, 130, 40, 3, col); RL(60, 392, 1480, 10, '#fbdf9a', 0, 2); RL(60, 552, 1480, 10, '#fbdf9a', 0, 2);
    tower(900, 110, 348, 730, '#fbbf4c'); RL(886, 92, 376, 24, '#f08a4b', 6); cap(886, 94, 376);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) win(942 + i * 94, 296 + j * 104, 72, 74, 1, col[(i + j * 2) % 5], 'round');
  } else if (id === 'c2') {
    RL(60, 372, 1480, 468, '#fdf1da'); P('M22 380L96 250H1504L1578 380z', '#e8744f'); { let d = ''; for (let j = 0; j < 4; j++) d += `M${88 - j * 17} ${276 + j * 28}H${1512 + j * 17}`; P(d, 'none', ` stroke="${c('#c9573a')}" stroke-width="4"`); } if (snow) P('M52 330L96 248H1504L1548 330q-60 18 -130 2t-180 6t-220 -8t-260 10t-240 -8t-210 8t-256 -10z', '#ffffff', '');
    for (const x of [230, 520, 760]) { P(`M${x - 66} 352L${x} 272L${x + 66} 352z`, '#fdf1da'); glass(x - 22, 312, 44, 34, 6); P(`M${x - 76} 356L${x} 262L${x + 76} 356`, 'none', ` stroke="${c('#c9573a')}" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"`); }
    row(all, 428, 130, 116, 3, '#8ab66a'); RL(60, 574, 1480, 12, '#e8744f', 0, 2);
    tower(916, 206, 316, 634, '#fbe3b0'); P('M868 250L1074 54L1280 250z', '#5a8fc2'); P('M914 238L1074 86L1234 238z', '#fbe3b0'); if (snow) P('M868 246L1074 50L1280 246L1250 236L1074 76L898 236z', '#ffffff', '');
    [950, 1038, 1126].forEach((x) => win(x, 330, 70, 236, 1, '#ffffff', 'arch'));
  } else {
    RL(60, 210, 1480, 630, '#bfe4f2', 34); RL(60, 210, 1480, 40, '#ffffff', 20); cap(72, 212, 1456);
    for (const y of [404, 562]) { RL(60, y, 1480, 18, '#ffffff'); }
    row(all, 280, 130, 92, 3, '#ffffff', 'round'); row(all, 444, 130, 92, 3, '#ffffff', 'round'); row(all, 592, 130, 34, 3, '#ffffff');
    RL(906, 88, 336, 752, '#f7a9a0', 44); RL(934, 288, 280, 300, '#ffffff', 26); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) glass(952 + i * 126, 306 + j * 136, 118, 126, 14); cap(930, 90, 288);
  }
  // ── 마크 자리(동그라미). 학교 마크가 없으면 책과 새싹
  o.push(`<circle cx="1074" cy="190" r="46" fill="${c('#ffffff')}"${st(3)}/><circle cx="1074" cy="190" r="38" fill="none" stroke="${c('#8ab66a')}" stroke-width="3"/>`);
  P('M1074 206q-14 -10 -28 -6v-24q14 -4 28 6q14 -10 28 -6v24q-14 -4 -28 6z', '#5fb3e6', st(2)); P('M1074 180q-2 -12 -14 -14q0 12 14 14q0 -14 13 -17q2 14 -13 17z', '#7cc576', st(1.6));
  // ── 1층: 현관(턱 없는 넓은 문과 경사로) · 전광판 띠
  const wall = { s1: '#f6ead6', s2: '#fffaf0', s3: '#efe9df', c1: '#fff3d6', c2: '#fff7e6', c3: '#f6fbfd' }[id], door = { s1: '#4f6d8f', s2: '#5b9a78', s3: '#6b7480', c1: '#5fb3e6', c2: '#8ab66a', c3: '#f08f84' }[id];
  RL(130, 660, 1340, 180, wall);
  for (const x of [160, 288]) win(x, 704, 100, 82, 2, door);
  for (const x of [1352]) win(x, 704, 88, 82, 2, door);
  RL(440, 676, 360, 164, night ? '#6d5a3a' : '#fdf6e3'); for (let i = 0; i < 4; i++) { glass(450 + i * 86, 686, 80, 152); RL(450 + i * 86 + (i % 2 ? 8 : 64), 756, 7, 34, door, 3, 1.5); }
  RL(860, 676, 240, 164, night ? '#6d5a3a' : '#fdf6e3'); for (let i = 0; i < 2; i++) glass(870 + i * 112, 686, 108, 100); RL(860, 786, 240, 52, door);
  for (const x of [408, 812, 1118]) RL(x, 660, 26, 182, '#ffffff', 3);
  RL(100, 608, 1400, 58, '#5a5f69', 8); o.push(`<rect x="108" y="614" width="1384" height="46" rx="3" fill="#15171c"/>`); cap(100, 608, 1400, 16);
  P('M440 842H800L850 872H390z', '#eadfc9'); // 경사로
  P('M300 842h110l-22 30h-190z', '#eadfc9'); P('M206 868V822M300 842V798M206 822L300 798H404', 'none', ` stroke="${c(door)}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"`);
  // ── 앞마당: 나무·꽃밭·깃대
  tree(24, 850, 1.05, 0); tree(1580, 850, 1.1, 1); tree(-170, 850, 1.3, 2); tree(-330, 850, 1, 0); tree(1770, 850, 1.25, 0); tree(1930, 850, 1, 2);
  bush(880, 852, 200, ['#f28b82', '#fbbf4c', '#ffffff']); bush(1330, 852, 170, ['#b79ae0', '#fbbf4c', '#f28b82']);
  flag(1512);
  if (TEMPLATES[id].model === 'school') { // 특수학교: 통학 버스
    const x = -330, y = 742; RL(x, y, 250, 104, '#fbc63c', 14); RL(x, y + 58, 250, 12, '#3f7d5c', 0, 2); for (let i = 0; i < 4; i++) glass(x + 14 + i * 50, y + 14, 42, 36, 5); glass(x + 214, y + 14, 30, 66, 5); for (const k of [54, 196]) { E(x + k, y + 106, 22, 22, '#4b4a55', st()); E(x + k, y + 106, 9, 9, '#d8dbe0'); } cap(x + 4, y + 2, 242, 10);
  } else { // 특수학급(초등학교): 놀이터
    const x = -330, y = 846; RL(x + 90, y - 150, 90, 12, '#5fb3e6', 4); RL(x + 94, y - 150, 10, 150, '#5fb3e6', 3); RL(x + 166, y - 150, 10, 150, '#5fb3e6', 3); P(`M${x + 80} ${y - 176}L${x + 135} ${y - 224}L${x + 190} ${y - 176}z`, '#f28b82'); RL(x + 98, y - 178, 8, 30, '#5fb3e6', 0, 2); RL(x + 164, y - 178, 8, 30, '#5fb3e6', 0, 2);
    P(`M${x + 178} ${y - 146}q40 4 62 74t58 60v14q-50 4 -76 -60t-44 -66z`, '#fbbf4c'); for (let i = 0; i < 5; i++) RL(x + 52, y - 26 - i * 26, 44, 7, '#7cc576', 3, 2); RL(x + 48, y - 140, 8, 140, '#7cc576', 3, 2);
  }
  const [vx, vy, vw, vh] = { plate: [0, 0, 1600, 1000], wide: [-400, 0, 2400, 1000], tall: [0, -580, 1600, 2160] }[format];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${vw} ${vh}" width="${vw}" height="${vh}">${o.join('')}</svg>`;
}
