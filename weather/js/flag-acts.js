/*
 * flag-acts.js — 특수학급이 있는 학교 전용 수업 활동 모음(한 활동 = 한 칸에 끼울 수 있는 조각)
 * ------------------------------------------------------------------------------------
 * 불러오는 곳: js/flag-setup.js (정문은 받지 않아요). 화면을 여는 곳은 js/flag-lesson.js — 한 화면으로도, 「따로 또 같이」의 한 칸으로도 같은 조각을 써요.
 * 활동: story 상황 이야기 · talk 말 연습 · ready 우리 반 갈 준비 · words 배울 말 · count 수 놀이 · pair 둘이 함께 ·
 *       move 몸 풀기 · calm 쉬어 가기 · voice 목소리 크기 · todo 할 일 · teach 선생님과
 * 수준 1 함께해요 / 2 골라요 / 3 스스로 해요(docs/special-level-design.md). 틀렸다는 표시·점수·순위는 없어요. 고른 것에 이어지는 말만 보여 줘요.
 * 글: 상황 이야기·말 연습 문장은 모두 새로 썼어요(남의 사회상황이야기 책·자료를 옮기지 않았어요).
 * 저장: ready 의 오늘 목표만(js/flag-kit.js 의 lesson.goal, 번호만). 인터넷 요청 없음.
 * API: window.JMFlagActs { LIST:[id…], get(id) → { t, sub }, icon(id), mount(id, host, ctx) → 끝내기 함수 }   ctx = { r, no, lvl, done() }
 */
(function (G) {
  'use strict';
  var D = G.document, KT = G.JMFlagKit; if (!KT) return;
  var esc = KT.esc;
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

  // ───── 그림(모두 새로 그린 것) ─────
  function svg(w, h, s, c) { return '<svg viewBox="0 0 ' + w + ' ' + h + '"' + (c ? ' class="' + c + '"' : '') + ' aria-hidden="true" focusable="false">' + s + '</svg>'; }
  var IC = {
    split: '<rect x="8" y="16" width="38" height="68" rx="10" fill="#79AEEB"/><rect x="54" y="16" width="38" height="30" rx="10" fill="#72C795"/><rect x="54" y="54" width="38" height="30" rx="10" fill="#FFC94D"/>',
    ready: '<path d="M36 26v-6a14 14 0 0 1 28 0v6" fill="none" stroke="#3B6FB6" stroke-width="6"/><rect x="20" y="24" width="60" height="62" rx="20" fill="#79AEEB"/><rect x="32" y="54" width="36" height="24" rx="8" fill="#fff"/><path d="M32 62h36" stroke="#3B6FB6" stroke-width="4"/>',
    story: '<path d="M50 28c-10-9-24-11-38-9v56c14-2 28 0 38 9 10-9 24-11 38-9V19c-14-2-28 0-38 9z" fill="#72C795"/><path d="M50 28v56" stroke="#3F7F5C" stroke-width="4"/><circle cx="31" cy="42" r="7" fill="#3F7F5C"/><path d="M20 62c2-10 20-10 22 0M60 42h18M60 54h18" stroke="#3F7F5C" stroke-width="4" stroke-linecap="round" fill="none"/>',
    talk: '<path d="M14 22h46a10 10 0 0 1 10 10v16a10 10 0 0 1-10 10H34L20 70V58h-6A10 10 0 0 1 4 48V32a10 10 0 0 1 10-10z" fill="#79AEEB"/><path d="M52 50h34a10 10 0 0 1 10 10v12a10 10 0 0 1-10 10v9L74 82H52a10 10 0 0 1-10-10V60a10 10 0 0 1 10-10z" fill="#FFC94D"/>',
    words: '<rect x="26" y="12" width="56" height="66" rx="12" fill="#B7C3D6" transform="rotate(8 54 45)"/><rect x="18" y="18" width="56" height="66" rx="12" fill="#FFC94D"/><path d="M34 40h24v18M46 58v12M32 70h30" stroke="#9A6B1F" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
    count: '<circle cx="28" cy="32" r="14" fill="#F28BA6"/><circle cx="66" cy="32" r="14" fill="#79AEEB"/><circle cx="28" cy="70" r="14" fill="#72C795"/><path d="M56 70h22M67 59v22" stroke="#5F6067" stroke-width="6" stroke-linecap="round"/>',
    pair: '<circle cx="34" cy="32" r="14" fill="#79AEEB"/><circle cx="66" cy="32" r="14" fill="#FFC94D"/><path d="M12 82c0-26 44-26 44 0z" fill="#79AEEB"/><path d="M44 82c0-26 44-26 44 0z" fill="#FFC94D"/><path d="M44 82c0-7 3-12 6-15 3 3 6 8 6 15z" fill="#72C795"/>',
    move: '<circle cx="50" cy="20" r="11" fill="#F28BA6"/><path d="M50 34v26M50 42L24 22M50 42l26-20M50 60L36 86M50 60l14 26" stroke="#A4505A" stroke-width="7" stroke-linecap="round" fill="none"/>',
    calm: '<circle cx="50" cy="50" r="40" fill="#E9F0F9"/><circle cx="50" cy="50" r="27" fill="#79AEEB"/><circle cx="50" cy="50" r="13" fill="#3B6FB6"/>',
    voice: '<path d="M16 40h14l20-16v52L30 60H16z" fill="#72C795" stroke="#3F7F5C" stroke-width="5" stroke-linejoin="round"/><path d="M62 38q8 12 0 24M74 28q16 22 0 44" fill="none" stroke="#3F7F5C" stroke-width="6" stroke-linecap="round"/>',
    note: '<rect x="20" y="10" width="60" height="80" rx="10" fill="#fff" stroke="#C9CDD4" stroke-width="4"/><path d="M34 32h32M34 48h32M34 64h18" stroke="#3B6FB6" stroke-width="5" stroke-linecap="round"/>',
    choice: '<rect x="12" y="14" width="34" height="34" rx="10" fill="#79AEEB"/><rect x="54" y="14" width="34" height="34" rx="10" fill="#72C795"/><rect x="12" y="54" width="34" height="34" rx="10" fill="#FFC94D"/><rect x="54" y="54" width="34" height="34" rx="10" fill="#F28BA6"/>',
    ft: '<circle cx="50" cy="50" r="38" fill="#fff" stroke="#C9CDD4" stroke-width="5"/><path d="M50 50V18a32 32 0 0 1 28 47z" fill="#F0C98A"/><circle cx="50" cy="50" r="5" fill="#5F6067"/>',
    steps: '<path d="M12 84V66h20V48h20V30h20V14h16v70z" fill="#72C795" stroke="#3F7F5C" stroke-width="4" stroke-linejoin="round"/>',
    math: '<rect x="14" y="14" width="72" height="72" rx="18" fill="#E9F0F9"/><path d="M28 36h18M37 27v18M56 36h18M28 66h18M57 57l16 16M73 57L57 73" stroke="#3B6FB6" stroke-width="6" stroke-linecap="round"/>',
    todo: '<rect x="18" y="12" width="64" height="76" rx="14" fill="#FFC94D"/><path d="M32 38l6 6 12-12M32 64l6 6 12-12M60 40h10M60 66h10" stroke="#9A6B1F" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
    listen: '<path d="M30 42a22 22 0 1 1 40 12c-6 8-10 10-10 20a12 12 0 0 1-22 6" fill="#FFD9B8" stroke="#A4694A" stroke-width="6" stroke-linecap="round"/><path d="M42 42a10 10 0 1 1 16 8c-4 3-6 5-6 10" fill="none" stroke="#A4694A" stroke-width="5" stroke-linecap="round"/>',
    write: '<rect x="12" y="20" width="58" height="68" rx="10" fill="#fff" stroke="#B7C3D6" stroke-width="5"/><path d="M24 40h26M24 54h18" stroke="#79AEEB" stroke-width="6" stroke-linecap="round"/><path d="M46 72l4-16 30-30 12 12-30 30z" fill="#FFC94D" stroke="#9A6B1F" stroke-width="4" stroke-linejoin="round"/>',
    tidy: '<path d="M14 48h72l-7 38H21z" fill="#79AEEB"/><rect x="8" y="38" width="84" height="14" rx="7" fill="#3B6FB6"/><circle cx="34" cy="26" r="12" fill="#F28BA6"/><rect x="52" y="14" width="22" height="22" rx="5" fill="#FFC94D"/>',
    body: '<rect x="8" y="34" width="84" height="32" rx="16" fill="#FFCFA6" stroke="#C98B57" stroke-width="4" transform="rotate(-35 50 50)"/><rect x="34" y="34" width="32" height="32" rx="6" fill="#FFE9D3" transform="rotate(-35 50 50)"/><path d="M46 46h.1M54 46h.1M46 54h.1M54 54h.1" stroke="#C98B57" stroke-width="6" stroke-linecap="round"/>',
    home: '<path d="M20 46v40h60V46" fill="#FFE3A6"/><path d="M8 50L50 14l42 36" fill="none" stroke="#E0705E" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><rect x="42" y="58" width="18" height="28" rx="4" fill="#A4694A"/>',
    star: '<path d="M50 10l12 25 28 4-20 19 5 28-25-13-25 13 5-28-20-19 28-4z" fill="#FFC93C" stroke="#E8A51E" stroke-width="4" stroke-linejoin="round"/>',
    dots: '<path d="M50 14c24 0 40 14 40 33S74 80 50 80c-5 0-9 0-13-2L18 88l4-18C14 64 10 56 10 47c0-19 16-33 40-33z" fill="#D9DEE7"/><path d="M32 47h.1M50 47h.1M68 47h.1" stroke="#5F6067" stroke-width="11" stroke-linecap="round"/>',
    rmusic: '<path d="M20 58V48a30 30 0 0 1 60 0v10" fill="none" stroke="#5F6FC4" stroke-width="8"/><rect x="10" y="52" width="20" height="32" rx="9" fill="#F28BA6"/><rect x="70" y="52" width="20" height="32" rx="9" fill="#F28BA6"/><path d="M44 72V50l18-5v22" fill="none" stroke="#5F6FC4" stroke-width="5" stroke-linejoin="round"/><circle cx="40" cy="72" r="6" fill="#5F6FC4"/><circle cx="58" cy="67" r="6" fill="#5F6FC4"/>',
    rdraw: '<path d="M50 14c24 0 40 15 40 34 0 14-10 18-20 16-9-1-13 4-9 12 3 8-3 12-11 12C26 88 10 72 10 51s16-37 40-37z" fill="#E9C79B"/><circle cx="34" cy="36" r="8" fill="#F28BA6"/><circle cx="58" cy="30" r="8" fill="#FFD34D"/><circle cx="74" cy="46" r="8" fill="#72C795"/><circle cx="28" cy="58" r="8" fill="#79AEEB"/>',
    rblock: '<rect x="8" y="52" width="40" height="36" rx="7" fill="#79AEEB"/><rect x="52" y="52" width="40" height="36" rx="7" fill="#72C795"/><path d="M30 48V24a8 8 0 0 1 8-8h24a8 8 0 0 1 8 8v24z" fill="#FFC94D"/><circle cx="28" cy="70" r="8" fill="#fff" opacity=".6"/><circle cx="72" cy="70" r="8" fill="#fff" opacity=".6"/><circle cx="50" cy="32" r="8" fill="#fff" opacity=".7"/>',
    rwalk: '<circle cx="78" cy="20" r="11" fill="#FFD34D"/><path d="M6 88c20-26 68-26 88 0z" fill="#A9D8A0"/><path d="M50 88c-8-12 12-16 2-27" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/><rect x="24" y="40" width="9" height="30" rx="4" fill="#A4694A"/><circle cx="28" cy="32" r="19" fill="#72C795"/>',
    rrest: '<rect x="16" y="28" width="68" height="40" rx="16" fill="#C3B3F2"/><rect x="6" y="46" width="20" height="34" rx="10" fill="#9C88DE"/><rect x="74" y="46" width="20" height="34" rx="10" fill="#9C88DE"/><rect x="20" y="56" width="60" height="24" rx="8" fill="#DCD3FA"/><path d="M24 80v8M76 80v8" stroke="#6E5BB5" stroke-width="7" stroke-linecap="round"/>',
    rtoy: '<circle cx="28" cy="26" r="13" fill="#B98556"/><circle cx="72" cy="26" r="13" fill="#B98556"/><circle cx="50" cy="48" r="34" fill="#D7A273"/><ellipse cx="50" cy="60" rx="15" ry="12" fill="#F7E3CC"/><circle cx="37" cy="44" r="4.5" fill="#3B2F28"/><circle cx="63" cy="44" r="4.5" fill="#3B2F28"/><path d="M46 55h8l-4 5zM42 65q8 6 16 0" fill="#3B2F28" stroke="#3B2F28" stroke-width="2.5" stroke-linejoin="round"/>',
    teach: '<rect x="10" y="16" width="80" height="50" rx="10" fill="#72C795"/><path d="M26 34h30M26 48h20" stroke="#3F7F5C" stroke-width="5" stroke-linecap="round"/><circle cx="70" cy="58" r="11" fill="#FFC94D"/><path d="M50 90c0-24 40-24 40 0z" fill="#3B6FB6"/>'
  };
  function icon(id) { return svg(100, 100, IC[id] || ''); }
  var BG = {
    room: '<rect width="1200" height="640" fill="#F3EFE6"/><rect y="500" width="1200" height="140" fill="#E4D9C5"/><rect x="330" y="70" width="540" height="230" rx="14" fill="#7FA08D" stroke="#CBB994" stroke-width="12"/><path d="M400 140h170M400 180h110" stroke="#DCE8E0" stroke-width="8" stroke-linecap="round"/><rect x="70" y="100" width="170" height="200" rx="10" fill="#DCEAF5" stroke="#fff" stroke-width="12"/><path d="M155 100v200M70 200h170" stroke="#fff" stroke-width="10"/><rect x="960" y="90" width="170" height="410" rx="10" fill="#D9C7A6"/><circle cx="985" cy="310" r="9" fill="#9C8358"/>',
    hall: '<rect width="1200" height="640" fill="#EEF1F4"/><rect y="500" width="1200" height="140" fill="#D9DEE4"/><g fill="#D9C7A6"><rect x="120" y="130" width="190" height="370" rx="8"/><rect x="820" y="130" width="190" height="370" rx="8"/></g><g fill="#DCEAF5"><rect x="150" y="165" width="130" height="110" rx="8"/><rect x="850" y="165" width="130" height="110" rx="8"/></g><rect x="420" y="130" width="290" height="170" rx="10" fill="#fff"/><g fill="#D6E6DC"><rect x="445" y="155" width="70" height="55" rx="5"/><rect x="530" y="155" width="70" height="55" rx="5"/></g><rect x="615" y="155" width="70" height="55" rx="5" fill="#F0E2C2"/>',
    yard: '<rect width="1200" height="640" fill="#DDECF6"/><path d="M0 400q300-90 600-30t600-20v290H0z" fill="#C5DDC3"/><rect y="490" width="1200" height="150" fill="#E8DAC0"/><circle cx="1040" cy="110" r="52" fill="#F6E2A8"/><g fill="#fff"><ellipse cx="260" cy="120" rx="100" ry="32"/><ellipse cx="320" cy="98" rx="60" ry="32"/></g><path d="M900 490V280M1060 490V280M890 285h180M980 285v120M950 285v120" stroke="#9FB3A6" stroke-width="12" stroke-linecap="round"/><rect x="938" y="400" width="54" height="12" rx="6" fill="#A4505A"/>',
    meal: '<rect width="1200" height="640" fill="#F6F1E8"/><rect y="500" width="1200" height="140" fill="#E2DACB"/><rect x="60" y="90" width="1080" height="150" rx="16" fill="#DCEAF5"/><rect x="620" y="330" width="560" height="170" rx="14" fill="#CFD5DC"/><rect x="620" y="310" width="560" height="34" rx="12" fill="#E9ECEF"/><g fill="#F0C98A"><circle cx="700" cy="300" r="22"/><circle cx="820" cy="300" r="22"/></g><g fill="#A9C9A4"><circle cx="940" cy="300" r="22"/><circle cx="1060" cy="300" r="22"/></g>',
    bus: '<rect width="1200" height="640" fill="#DDECF6"/><rect y="470" width="1200" height="170" fill="#CDD2D8"/><path d="M0 556h1200" stroke="#fff" stroke-width="10" stroke-dasharray="70 50"/><rect x="520" y="170" width="620" height="300" rx="40" fill="#F0D79C"/><g fill="#EAF3FA"><rect x="570" y="215" width="110" height="100" rx="14"/><rect x="700" y="215" width="110" height="100" rx="14"/><rect x="830" y="215" width="110" height="100" rx="14"/><rect x="980" y="215" width="110" height="230" rx="14"/></g><circle cx="660" cy="475" r="46" fill="#5F6067"/><circle cx="960" cy="475" r="46" fill="#5F6067"/><circle cx="660" cy="475" r="18" fill="#D5D7DC"/><circle cx="960" cy="475" r="18" fill="#D5D7DC"/>'
  };
  var TEACHER = svg(120, 230, '<path d="M28 60c-4-50 68-50 64 0l4 34H24z" fill="#6B5648"/><circle cx="60" cy="56" r="29" fill="#F6D9C3"/><path d="M31 50c10-4 18-12 22-22 8 12 20 18 37 20-2-34-58-34-59 2z" fill="#6B5648"/><circle cx="50" cy="60" r="3.4" fill="#3B2F28"/><circle cx="71" cy="60" r="3.4" fill="#3B2F28"/><path d="M52 71q8 7 16 0" stroke="#A4505A" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M32 94h56l10 72H22z" fill="#7E9CC4"/><path d="M50 94l10 14 10-14z" fill="#fff"/><path d="M30 98l-14 58M90 98l14 58" stroke="#7E9CC4" stroke-width="16" stroke-linecap="round"/><circle cx="15" cy="162" r="8" fill="#F6D9C3"/><circle cx="105" cy="162" r="8" fill="#F6D9C3"/><path d="M34 164h52l-4 52H64l-4-34-4 34H38z" fill="#5F6067"/>');

  function charNo(c) { var fs = KT.FS(); return fs && fs.charOnly ? fs.charOnly(c) : KT.F().charSvg(c); }
  /** 이야기 속 사람: 'me' = 고른 친구, 1·2 = 다른 친구, 't' = 선생님 */
  function face(ctx, w) {
    if (w === 't') return TEACHER;
    if (w === 'me') return ctx.no ? KT.charH(ctx.r, ctx.no) : charNo(1);
    var mine = ctx.no && KT.FS() ? KT.FS().chOf(ctx.r, ctx.no) : 1, l = [2, 5, 4, 7].filter(function (c) { return c !== mine; });
    return charNo(l[w - 1]);
  }
  // 그림 한 장: ps = [[누구, 왼쪽 %, 말, 움직임]]
  function scene(ctx, bg, ps) {
    return '<div class="jma-scene">' + svg(1200, 640, BG[bg], 'jma-bg').replace('<svg', '<svg preserveAspectRatio="xMidYMax slice"') + ps.map(function (p) {
      return '<div class="jma-who jma-m-' + (p[3] || 'still') + (p[1] > 60 ? ' jma-r' : '') + '" style="left:' + p[1] + '%">' + (p[2] ? '<span class="jma-say">' + esc(p[2]) + '</span>' : '') + '<span class="jma-ch">' + face(ctx, p[0]) + '</span></div>';
    }).join('') + '</div>';
  }
  function big(t) { return '<p class="jma-q">' + t + '</p>'; }
  function btn(a, t, c) { return '<button type="button" class="jma-b' + (c ? ' ' + c : '') + '" data-a="' + a + '">' + t + '</button>'; }
  function finish(t, again) { return '<div class="jma-fin"><span class="jma-star">' + svg(100, 100, '<path d="M50 12l11 24 26 3-19 18 5 26-23-13-23 13 5-26-19-18 26-3z" fill="#F0D79C" stroke="#D9A441" stroke-width="4" stroke-linejoin="round"/>') + '</span><b>' + esc(t) + '</b>' + btn(again || 'again', '한 번 더', 'jma-soft') + '</div>'; }
  /** 그리기 + 누르기 묶음. draw() 는 html, act(k, el) 는 data-a 를 받아요 */
  function run(host, draw, act) {
    function paint() { host.innerHTML = draw(); }
    function click(e) { var b = e.target.closest('[data-a]'); if (!b || b.disabled || !host.contains(b)) return; KT.chime(); act(b.getAttribute('data-a'), b); }
    host.addEventListener('click', click); paint();
    return { paint: paint, end: function () { host.removeEventListener('click', click); host.innerHTML = ''; } };
  }

  // ───── 상황 이야기 ─────
  // { t 제목, p: [[글, 배경, 사람들]…], q 물음, o: [[내가 할 말·행동, 이어지는 글]…] } — 앞의 것일수록 쉬워요
  var STORIES = [
    { t: '우리 반에 들어갈 때', p: [['이 교실 공부가 끝나면 우리 반으로 가요.', 'hall', [['me', 45, '', 'walk']]], ['우리 반은 벌써 공부하고 있을 때도 있어요. 그래도 괜찮아요.', 'room', [['t', 50, '여기를 볼까요?'], [1, 24], [2, 72]]], ['조용히 문을 열고 내 자리에 앉아요.', 'room', [['me', 78, '', 'walk'], [1, 24]]]],
      q: '문 앞에 왔어요. 어떻게 할까요?', o: [['조용히 들어가 앉아요', '선생님이 웃으며 맞아 주셨어요.'], ['선생님께 눈인사를 해요', '선생님도 고개를 끄덕여 주셨어요.'], ['짝에게 몇 쪽인지 물어봐요', '짝이 책을 펴서 보여 줬어요.']] },
    { t: '모둠 활동을 할 때', p: [['모둠 활동은 여러 명이 함께하는 공부예요.', 'room', [[1, 24], ['me', 48], [2, 72]]], ['친구마다 하는 일이 달라요. 나도 맡은 일이 있어요.', 'room', [[1, 24, '나는 쓸게'], ['me', 48], [2, 72, '나는 그릴게']]], ['맡은 일을 하면 모둠에 큰 도움이 돼요.', 'room', [[1, 24, '고마워!'], ['me', 48, '', 'nod'], [2, 72]]]],
      q: '모둠이 되었어요. 뭐라고 할까요?', o: [['"나는 뭐 할까?"', '친구가 내가 할 일을 알려 줬어요.'], ['"나는 색칠할래"', '친구가 색연필을 건네줬어요.'], ['"같이 정하자"', '모두 모여서 할 일을 나눴어요.']] },
    { t: '모르는 것이 나올 때', p: [['공부하다 보면 모르는 것이 나와요. 누구나 그래요.', 'room', [['me', 40], [1, 72]]], ['모를 때 물어보는 것은 좋은 방법이에요.', 'room', [['me', 36, '', 'nod'], ['t', 66, '물어봐 줘서 고마워요']]]],
      q: '문제가 어려워요. 어떻게 할까요?', o: [['손을 들어요', '선생님이 옆으로 와 주셨어요.'], ['"도와주세요"라고 말해요', '선생님이 천천히 알려 주셨어요.'], ['짝에게 물어봐요', '짝이 함께 생각해 줬어요.']] },
    { t: '교실이 시끄러울 때', p: [['교실에는 친구가 많아서 소리가 클 때가 있어요.', 'room', [[1, 20, '하하!'], ['me', 48], [2, 74, '와!']]], ['소리가 크면 귀나 마음이 힘들 수 있어요. 그럴 수 있어요.', 'room', [['me', 48]]]],
      q: '소리가 너무 커요. 어떻게 할까요?', o: [['귀를 살짝 막아요', '소리가 조금 작아졌어요.'], ['천천히 숨을 쉬어요', '마음이 차분해졌어요.'], ['"조용한 곳에 가도 돼요?"라고 물어요', '선생님이 조용한 자리를 알려 주셨어요.']] },
    { t: '친구와 놀고 싶을 때', p: [['쉬는 시간에 친구들이 놀고 있어요.', 'yard', [[1, 30], [2, 46], ['me', 78]]], ['같이 놀고 싶으면 가까이 가서 말해요.', 'yard', [[1, 30], ['me', 58, '', 'walk']]], ['친구가 지금은 안 된다고 할 때도 있어요. 다음에 또 물어보면 돼요.', 'yard', [[1, 32, '다음 판에 같이 하자'], ['me', 62]]]],
      q: '나도 놀고 싶어요. 어떻게 할까요?', o: [['"같이 놀자!"', '친구가 자리를 만들어 줬어요.'], ['"나도 해도 돼?"', '친구가 "좋아!" 하고 말했어요.'], ['옆에서 보다가 물어봐요', '놀이 방법을 먼저 알게 됐어요.']] },
    { t: '차례를 기다릴 때', p: [['여러 명이 하나를 쓸 때는 차례가 있어요.', 'yard', [[1, 28], [2, 46], ['me', 64]]], ['앞 친구가 끝나면 내 차례가 와요.', 'yard', [[2, 30, '이제 네 차례야'], ['me', 56, '', 'nod']]]],
      q: '아직 내 차례가 아니에요. 어떻게 할까요?', o: [['줄에서 기다려요', '곧 내 차례가 왔어요.'], ['속으로 열까지 세어요', '기다리는 시간이 짧게 느껴졌어요.'], ['"다음은 나야?" 하고 물어요', '친구가 순서를 알려 줬어요.']] },
    { t: '시간표가 바뀌었을 때', p: [['가끔 시간표가 바뀌는 날이 있어요.', 'room', [['t', 50, '오늘은 체육 먼저 해요'], ['me', 26]]], ['바뀌면 놀랄 수 있어요. 바뀐 것을 알면 마음이 편해져요.', 'room', [['me', 48]]]],
      q: '시간표가 바뀌었어요. 어떻게 할까요?', o: [['바뀐 시간표를 봐요', '이제 무엇을 할지 알았어요.'], ['"다음은 뭐예요?" 하고 물어요', '선생님이 순서를 알려 주셨어요.'], ['내 시간표에 표시해요', '표시를 보니 헷갈리지 않아요.']] },
    { t: '급식실에서 줄 설 때', p: [['급식실에 가면 줄을 서요.', 'meal', [[1, 40], [2, 26], ['me', 12]]], ['식판을 두 손으로 들고 천천히 걸어요.', 'meal', [['me', 40, '', 'walk']]]],
      q: '먹기 힘든 음식이 있어요. 어떻게 할까요?', o: [['"조금만 주세요"', '조금만 받아서 마음이 편했어요.'], ['한 입만 먹어 봐요', '어떤 맛인지 알게 됐어요.'], ['선생님께 말씀드려요', '선생님이 함께 생각해 주셨어요.']] },
    { t: '발표할 때', p: [['발표는 내 생각을 친구들에게 들려주는 거예요.', 'room', [['me', 50], [1, 18], [2, 80]]], ['떨릴 수 있어요. 짧게 말해도 괜찮아요.', 'room', [['me', 50, '저는 봄이 좋아요'], [1, 18, '', 'nod'], [2, 80, '', 'nod']]]],
      q: '내 차례예요. 어떻게 할까요?', o: [['그림을 보여 줘요', '친구들이 그림을 보고 알았어요.'], ['한 문장으로 말해요', '친구들이 손뼉을 쳐 줬어요.'], ['짝과 같이 말해요', '같이 하니 덜 떨렸어요.']] },
    { t: '듣기 싫은 말을 들었을 때', p: [['친구 말에 속상할 때가 있어요. 내 잘못이 아니에요.', 'yard', [['me', 40], [1, 70]]], ['싫다고 말해도 돼요. 어른에게 알려도 돼요.', 'yard', [['me', 36, '그 말은 싫어'], [1, 68]]]],
      q: '속상한 말을 들었어요. 어떻게 할까요?', o: [['선생님께 말해요', '선생님이 이야기를 들어 주셨어요.'], ['"그 말은 싫어"라고 말해요', '친구가 멈췄어요. 그래도 선생님께 알려요.'], ['자리를 옮기고 어른에게 알려요', '안전한 곳에서 도움을 받았어요.']] },
    { t: '놀이에서 졌을 때', p: [['놀이에서는 이길 때도 있고 질 때도 있어요.', 'yard', [[1, 34, '이겼다!'], ['me', 62]]], ['지면 아쉬워요. 다음에 또 할 수 있어요.', 'yard', [[1, 34], ['me', 62, '', 'nod']]]],
      q: '이번에는 졌어요. 어떻게 할까요?', o: [['숨을 크게 쉬어요', '아쉬운 마음이 조금 작아졌어요.'], ['"한 판 더 하자"', '친구가 좋다고 했어요.'], ['"잘했어"라고 말해 줘요', '친구가 "너도!" 하고 웃었어요.']] },
    { t: '현장 체험 학습 가는 날', p: [['오늘은 버스를 타고 다른 곳에 가요.', 'bus', [['t', 14], ['me', 28], [1, 40]]], ['버스에서는 안전띠를 매요.', 'bus', [['me', 30, '찰칵!', 'nod']]], ['처음 가는 곳에서는 선생님과 모둠 가까이에 있어요.', 'yard', [['t', 30], ['me', 48], [1, 64]]]],
      q: '친구들이 안 보여요. 어떻게 할까요?', o: [['그 자리에 멈춰요', '선생님이 금방 찾으러 오셨어요.'], ['선생님을 큰 소리로 불러요', '선생님이 듣고 오셨어요.'], ['이름표를 어른에게 보여 줘요', '어른이 선생님께 알려 주셨어요.']] }
  ];
  function story(host, ctx) {
    var s = null, i = 0, pick = -1;
    var R = run(host, function () {
      if (!s) return big('어떤 이야기를 볼까요?') + '<div class="jma-list">' + STORIES.map(function (x, k) { return '<button type="button" class="jma-item" data-a="s' + k + '"><i>' + svg(1200, 640, BG[x.p[0][1]]).replace('<svg', '<svg preserveAspectRatio="xMidYMid slice"') + '</i><span>' + esc(x.t) + '</span></button>'; }).join('') + '</div>';
      var n = s.p.length;
      if (i < n) return scene(ctx, s.p[i][1], s.p[i][2]) + '<p class="jma-text">' + esc(s.p[i][0]) + '</p><div class="jma-row">' + btn(i ? 'prev' : 'list', i ? '앞으로' : '이야기 고르기', 'jma-soft') + '<span class="jma-dots">' + s.p.concat([0]).map(function (_, k) { return '<i' + (k === i ? ' class="jma-on"' : '') + '></i>'; }).join('') + '</span>' + btn('next', '다음') + '</div>';
      if (pick >= 0) return scene(ctx, s.p[n - 1][1], [['me', 48, '', 'nod']]) + '<p class="jma-text">' + esc(s.o[pick][1]) + '</p><div class="jma-row">' + btn('repick', '다른 방법도 볼래요', 'jma-soft') + btn('list', '다 봤어요') + '</div>';
      return big(esc(s.q)) + '<div class="jma-opts">' + s.o.slice(0, ctx.lvl).map(function (o, k) { return '<button type="button" class="jma-opt" data-a="o' + k + '">' + esc(o[0]) + '</button>'; }).join('') + '</div><p class="jma-tip">모두 좋은 방법이에요. 하나를 골라 직접 해 봐요.</p><div class="jma-row">' + btn('prev', '앞으로', 'jma-soft') + '</div>';
    }, function (k) {
      if (k === 'list') { if (s && pick >= 0 && ctx.done) ctx.done(); s = null; }
      else if (k === 'next') i++; else if (k === 'prev') i--; else if (k === 'repick') pick = -1;
      else if (k[0] === 's') { s = STORIES[+k.slice(1)]; i = 0; pick = -1; }
      else if (k[0] === 'o') pick = +k.slice(1);
      R.paint();
      if (s) KT.say(i < s.p.length ? s.p[i][0] : (pick >= 0 ? s.o[pick][1] : s.q));
    });
    return R.end;
  }

  // ───── 말 연습 ─────
  var TALKS = [
    ['인사하기', 'hall', 1, '안녕!', ['안녕!', '안녕, 잘 잤어?', '안녕, 오늘 뭐 해?'], '반가워!'],
    ['같이 놀기', 'yard', 1, '우리 공놀이한다', ['나도!', '나도 같이 하자', '나도 해도 돼?'], '좋아, 이리 와!'],
    ['빌리기', 'room', 1, '(친구가 지우개를 쓰고 있어요)', ['빌려줘', '지우개 빌려줄래?', '다 쓰면 나도 빌려줄래?'], '응, 여기 있어'],
    ['고마울 때', 'room', 2, '이거 떨어졌어', ['고마워', '주워 줘서 고마워', '고마워, 못 볼 뻔했어'], '아니야, 괜찮아'],
    ['미안할 때', 'hall', 2, '아야!', ['미안해', '미안해, 괜찮아?', '미안해, 못 봤어. 괜찮아?'], '응, 괜찮아'],
    ['못 들었을 때', 'room', 't', '35쪽을 펴세요', ['네?', '다시 말해 주세요', '몇 쪽인지 다시 말해 주세요'], '35쪽이에요. 물어봐 줘서 고마워요'],
    ['화장실 갈 때', 'room', 't', '(선생님이 말씀하고 계세요)', ['화장실이요', '화장실 가고 싶어요', '화장실 다녀와도 돼요?'], '네, 다녀오세요'],
    ['하기 싫을 때', 'yard', 1, '이거 하자!', ['싫어', '지금은 안 할래', '지금은 쉬고 싶어. 다음에 하자'], '알았어, 다음에 하자']
  ];
  function talk(host, ctx) {
    var t = null, a = -1;
    var R = run(host, function () {
      if (!t) return big('무슨 말을 연습할까요?') + '<div class="jma-list jma-words">' + TALKS.map(function (x, k) { return '<button type="button" class="jma-item" data-a="t' + k + '"><span>' + x[0] + '</span></button>'; }).join('') + '</div>';
      var act = /^\(/.test(t[3]);
      return scene(ctx, t[1], [[t[2], 66, a < 0 ? (act ? '' : t[3]) : t[5], a < 0 ? '' : 'nod'], ['me', 30, a < 0 ? '' : t[4][a], a < 0 ? '' : 'nod']]) +
        (a < 0 ? '<p class="jma-text">' + (act ? esc(t[3].slice(1, -1)) + '. ' : '') + '뭐라고 말할까요?</p><div class="jma-opts">' + t[4].slice(0, ctx.lvl).map(function (o, k) { return '<button type="button" class="jma-opt" data-a="r' + k + '">' + esc(o) + '</button>'; }).join('') + '</div>'
          : '<p class="jma-text">소리 내어 말해 봐요 · "' + esc(t[4][a]) + '"</p><div class="jma-row">' + btn('re', '다시 해 볼래요', 'jma-soft') + btn('list', '다른 말') + '</div>');
    }, function (k) {
      if (k === 'list') { if (ctx.done) ctx.done(); t = null; } else if (k === 're') a = -1;
      else if (k[0] === 't') { t = TALKS[+k.slice(1)]; a = -1; } else a = +k.slice(1);
      R.paint();
      if (t && a >= 0) KT.say(t[4][a]); else if (t && !/^\(/.test(t[3])) KT.say(t[3]);
    });
    return R.end;
  }

  // ───── 우리 반 갈 준비(스스로 점검) ─────
  var PACK = [['책', '<path d="M50 28c-10-8-24-9-36-7v52c12-2 26-1 36 7 10-8 24-9 36-7V21c-12-2-26-1-36 7z" fill="#C9DAF0"/><path d="M50 28v52" stroke="#3B6FB6" stroke-width="5"/>'],
    ['필통', '<rect x="10" y="36" width="80" height="36" rx="14" fill="#F0DDB4"/><path d="M18 46h64" stroke="#9A6B1F" stroke-width="4" stroke-dasharray="6 5"/><path d="M72 36l8-18 8 4-8 18z" fill="#E2B6BB"/>'],
    ['알림장', '<rect x="22" y="14" width="56" height="72" rx="8" fill="#CFE4D7"/><path d="M34 34h32M34 48h32M34 62h20" stroke="#3F7F5C" stroke-width="5" stroke-linecap="round"/>'],
    ['물통', '<rect x="32" y="30" width="36" height="58" rx="12" fill="#C9DAF0"/><rect x="38" y="14" width="24" height="18" rx="6" fill="#3B6FB6"/><path d="M32 56h36v20a12 12 0 0 1-12 12H44a12 12 0 0 1-12-12z" fill="#8FB4E3"/>']];
  var GOALS = ['선생님 말씀 듣기', '손 들고 말하기', '친구에게 인사하기', '모르면 물어보기', '내 차례 기다리기', '맡은 일 끝까지 하기'];
  var HOW = ['혼자 했어요', '도와줘서 했어요', '다음에 또 해 볼래요'];
  function goalOf(ctx) { var g = (KT.data().goal || {})[ctx.r + '|' + ctx.no]; return g && g.d === KT.ymd(KT.now()) ? g : null; }
  function putGoal(ctx, v) {
    var today = KT.ymd(KT.now());
    KT.put(function (o) { var g = o.goal || {}; Object.keys(g).forEach(function (k) { if (g[k].d !== today) delete g[k]; }); g[ctx.r + '|' + ctx.no] = Object.assign({ d: today }, v); o.goal = g; });
  }
  function ready(host, ctx) {
    var got = {}, step = 0, tmp = -1, went = false;
    if (!ctx.no) { host.innerHTML = '<div class="jma-fin"><b>먼저 위에서 친구를 골라요</b></div>'; return function () { host.innerHTML = ''; }; }
    if (KT.away(ctx.r, ctx.no)) step = goalOf(ctx) && goalOf(ctx).r != null ? 5 : 3;
    var need = PACK.slice(0, ctx.lvl === 1 ? 2 : 4);
    var R = run(host, function () {
      var g = goalOf(ctx);
      if (step === 0) {
        var all = need.every(function (x) { return got[x[0]]; });
        return big('무엇을 챙길까요?') + '<div class="jma-pack">' + need.map(function (x) { return '<button type="button" class="jma-card' + (got[x[0]] ? ' jma-ok' : '') + '" data-a="p' + x[0] + '" aria-pressed="' + !!got[x[0]] + '">' + svg(100, 100, x[1]) + '<span>' + x[0] + '</span></button>'; }).join('') + '</div><div class="jma-row">' + btn('n', all ? '다 챙겼어요' : '없어도 갈래요', all ? '' : 'jma-soft') + '</div>';
      }
      if (step === 1) return big('우리 반에서 무엇을 해 볼까요?') + '<div class="jma-opts">' + GOALS.slice(0, ctx.lvl * 2).map(function (x, k) { return '<button type="button" class="jma-opt' + (tmp === k ? ' jma-ok' : '') + '" data-a="g' + k + '">' + x + '</button>'; }).join('') + '</div>';
      if (step === 2) return scene(ctx, 'hall', [['me', 48, '다녀올게요!', 'walk']]) + '<p class="jma-text">오늘 해 볼 것 · ' + GOALS[g.g] + '</p><div class="jma-row">' + btn('go', '우리 반 다녀올게요') + '</div>';
      if (step === 3) return scene(ctx, 'hall', [['me', 48, went ? '다녀올게요!' : '다녀왔어요!', went ? 'leave' : 'nod']]) + '<p class="jma-text">' + (went ? '잘 다녀와요' : '어서 와요') + '</p><div class="jma-row">' + btn('back', '우리 반에서 돌아왔어요') + '</div>';
      if (step === 4) return big(g ? '「' + GOALS[g.g] + '」 어땠어요?' : '우리 반에서 어땠어요?') + '<div class="jma-opts">' + HOW.map(function (x, k) { return '<button type="button" class="jma-opt" data-a="h' + k + '">' + x + '</button>'; }).join('') + '</div>';
      return finish('스스로 돌아봤어요');
    }, function (k) {
      if (k[0] === 'p') { var n = k.slice(1); got[n] = !got[n]; }
      else if (k === 'n') step = 1;
      else if (k === 'go') { KT.setAway(ctx.r, ctx.no, true); step = 3; went = true; }
      else if (k === 'back') { KT.setAway(ctx.r, ctx.no, false); step = 4; }
      else if (k === 'again') { step = 0; got = {}; tmp = -1; went = false; }
      else if (k[0] === 'g') { tmp = +k.slice(1); putGoal(ctx, { g: tmp }); step = 2; KT.say(GOALS[tmp]); }
      else if (k[0] === 'h') { var g = goalOf(ctx); if (g) putGoal(ctx, { g: g.g, r: +k.slice(1) }); step = 5; if (ctx.done) ctx.done(); }
      R.paint();
    });
    return R.end;
  }

  // ───── 배울 말 ─────
  var WORDS = [['모둠', '여러 명이 함께 하는 작은 모임'], ['발표', '내 생각을 친구들에게 말하기'], ['준비물', '공부할 때 필요한 물건'], ['차례', '하나씩 돌아오는 순서'], ['관찰', '자세히 살펴보기'], ['규칙', '모두 함께 지키는 약속']];
  function wordList() { var w = KT.data().words; return Array.isArray(w) && w.length ? w : WORDS; }
  function words(host, ctx) {
    var list = shuffle(wordList()), i = 0, open = false, opts = [], miss = [], right = false;
    function deal() { open = false; right = false; miss = []; var o = shuffle(wordList().filter(function (x) { return x[0] !== (list[i] || [])[0]; })).slice(0, ctx.lvl === 2 ? 1 : 3); opts = shuffle(o.concat([list[i] || []])); }
    deal();
    var R = run(host, function () {
      var w = list[i]; if (!w) return finish('말을 ' + list.length + '개 배웠어요');
      var dots = '<span class="jma-dots">' + list.map(function (_, k) { return '<i' + (k === i ? ' class="jma-on"' : '') + '></i>'; }).join('') + '</span>';
      if (ctx.lvl === 1 || !w[1]) return '<button type="button" class="jma-flip' + (open ? ' jma-open' : '') + '" data-a="flip"><b>' + esc(w[0]) + '</b><span>' + (open ? esc(w[1] || '소리 내어 읽어 봐요') : '눌러서 뜻 보기') + '</span></button><div class="jma-row">' + dots + btn('next', '다음') + '</div>';
      return big(esc(w[1])) + '<div class="jma-opts jma-wopts">' + opts.map(function (o, k) { var ok = right && o[0] === w[0]; return '<button type="button" class="jma-opt' + (ok ? ' jma-ok' : '') + (miss.indexOf(k) >= 0 || (right && !ok) ? ' jma-dim' : '') + '" data-a="w' + k + '">' + esc(o[0]) + '</button>'; }).join('') + '</div><div class="jma-row">' + dots + (right ? btn('next', '다음') : (miss.length ? '<span class="jma-tip">다시 골라 봐요</span>' : '')) + '</div>';
    }, function (k) {
      if (k === 'flip') { open = !open; KT.say(open && list[i][1] ? list[i][1] : list[i][0]); }
      else if (k === 'next') { i++; if (i >= list.length && ctx.done) ctx.done(); deal(); }
      else if (k === 'again') { i = 0; list = shuffle(wordList()); deal(); }
      else if (!right) { var n = +k.slice(1); KT.say(opts[n][0]); if (opts[n][0] === list[i][0]) right = true; else miss.push(n); }
      R.paint();
    });
    return R.end;
  }

  // ───── 수 놀이 ─────
  function count(host, ctx) {
    var N = 5, i = 0, q, hit, miss, right, C = ['#E2B6BB', '#C9DAF0', '#CFE4D7', '#F0DDB4'];
    function deal() {
      var a = ctx.lvl === 1 ? ri(1, 5) : (ctx.lvl === 2 ? ri(3, 10) : ri(2, 9)), b = ctx.lvl === 3 ? ri(1, 9) : 0, n = a + b, o = [n];
      while (o.length < (ctx.lvl === 3 ? 4 : 3)) { var x = n + ri(-3, 3); if (x > 0 && o.indexOf(x) < 0) o.push(x); }
      q = { a: a, b: b, n: n, o: shuffle(o), c: ri(0, 3) }; hit = 0; miss = []; right = false;
    }
    deal();
    function dots(n, c, tap) { var h = ''; for (var k = 0; k < n; k++) h += tap ? '<button type="button" class="jma-dot' + (k < hit ? ' jma-on' : '') + '" style="--c:' + C[c] + '" data-a="d' + k + '" aria-label="' + (k + 1) + '">' + (k < hit ? k + 1 : '') + '</button>' : '<i class="jma-dot" style="--c:' + C[c] + '"></i>'; return '<div class="jma-dotbox">' + h + '</div>'; }
    var R = run(host, function () {
      if (i >= N) return finish('수 놀이를 다 했어요');
      if (ctx.lvl === 1) return big(hit < q.n ? '하나씩 눌러 세어요' : '모두 ' + q.n + '개!') + dots(q.n, q.c, true) + '<div class="jma-row">' + (hit >= q.n ? btn('next', '다음') : '') + '</div>';
      return big(ctx.lvl === 2 ? '모두 몇 개일까요?' : q.a + ' + ' + q.b + ' = ?') + '<div class="jma-sum">' + dots(q.a, q.c) + (q.b ? '<b>+</b>' + dots(q.b, (q.c + 1) % 4) : '') + '</div><div class="jma-opts jma-nums">' + q.o.map(function (x, k) { return '<button type="button" class="jma-opt' + (right && x === q.n ? ' jma-ok' : '') + (miss.indexOf(k) >= 0 || (right && x !== q.n) ? ' jma-dim' : '') + '" data-a="n' + k + '">' + x + '</button>'; }).join('') + '</div><div class="jma-row">' + (right ? btn('next', '다음') : (miss.length ? '<span class="jma-tip">천천히 다시 세어 봐요</span>' : '')) + '</div>';
    }, function (k) {
      if (k === 'next') { i++; if (i >= N && ctx.done) ctx.done(); deal(); }
      else if (k === 'again') { i = 0; deal(); }
      else if (k[0] === 'd') { if (+k.slice(1) >= hit) { hit++; KT.say(String(hit)); } }
      else if (!right) { var x = q.o[+k.slice(1)]; if (x === q.n) { right = true; KT.say('맞아요. ' + x); } else miss.push(+k.slice(1)); }
      R.paint();
    });
    return R.end;
  }

  // ───── 둘이 함께(이기고 지는 것 없이 같이 하기) ─────
  function pair(host, ctx) {
    var mode = '', grow = 0, last = [0, 0], cards = [], up = [], got = [], turn = 0, tm = 0;
    function deal() { var n = [3, 4, 6][ctx.lvl - 1], l = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, n); cards = shuffle(l.concat(l)); up = []; got = []; turn = 0; }
    function flower(s) {
      var  h = 40 + s * 52, y = 400 - h, pet = '';
      for (var k = 0; k < 8 && s >= 4; k++) pet += '<ellipse cx="200" cy="' + (y - 34) + '" rx="' + (s === 5 ? 22 : 14) + '" ry="' + (s === 5 ? 38 : 24) + '" fill="#E2B6BB" transform="rotate(' + k * 45 + ' 200 ' + y + ')"/>';
      return svg(400, 440, '<path d="M200 400V' + y + '" stroke="#7FA08D" stroke-width="14" stroke-linecap="round"/>' + (s > 1 ? '<path d="M200 350q-70-10-80-60 70 0 80 60z" fill="#A9C9A4"/>' : '') + (s > 2 ? '<path d="M200 300q70-10 80-60-70 0-80 60z" fill="#A9C9A4"/>' : '') + pet + (s >= 3 ? '<circle cx="200" cy="' + y + '" r="24" fill="#F0D79C"/>' : '') + '<ellipse cx="200" cy="408" rx="130" ry="24" fill="#C9B08A"/>', 'jma-flower');
    }
    var R = run(host, function () {
      if (!mode) return big('무엇을 함께 할까요?') + '<div class="jma-pack"><button type="button" class="jma-card" data-a="mg">' + flower(5) + '<span>꽃 피우기</span></button><button type="button" class="jma-card" data-a="mc">' + icon('choice') + '<span>같은 친구 찾기</span></button></div>';
      if (mode === 'g') return big(grow >= 5 ? '둘이 함께 꽃을 피웠어요!' : '둘이 같이 눌러요') + '<div class="jma-garden"><button type="button" class="jma-pad jma-pa" data-pad="0">왼쪽 친구</button>' + flower(grow) + '<button type="button" class="jma-pad jma-pb" data-pad="1">오른쪽 친구</button></div><div class="jma-row">' + (grow >= 5 ? btn('mg', '한 번 더', 'jma-soft') : '') + btn('menu', '다른 놀이', 'jma-soft') + '</div>';
      var fin = got.length === cards.length;
      return big(fin ? '함께 모두 찾았어요!' : (turn ? '오른쪽 친구 차례' : '왼쪽 친구 차례')) + '<div class="jma-memo jma-memo' + cards.length + '">' + cards.map(function (c, k) { var on = up.indexOf(k) >= 0 || got.indexOf(k) >= 0; return '<button type="button" class="jma-mc' + (on ? ' jma-on' : '') + (got.indexOf(k) >= 0 ? ' jma-ok' : '') + '" data-a="c' + k + '" aria-label="' + (on ? '뒤집은 카드' : '뒤집기') + '">' + (on ? charNo(c) : '') + '</button>'; }).join('') + '</div><div class="jma-row">' + (fin ? btn('mc', '한 번 더', 'jma-soft') : '') + btn('menu', '다른 놀이', 'jma-soft') + '</div>';
    }, function (k) {
      if (k === 'menu') mode = ''; else if (k === 'mg') { mode = 'g'; grow = 0; last = [0, 0]; } else if (k === 'mc') { mode = 'c'; clearTimeout(tm); deal(); }
      else if (k[0] === 'c') {
        var n = +k.slice(1); if (up.length > 1 || up.indexOf(n) >= 0 || got.indexOf(n) >= 0) return;
        up.push(n);
        if (up.length === 2) {
          if (cards[up[0]] === cards[up[1]]) { got = got.concat(up); up = []; turn = 1 - turn; if (got.length === cards.length && ctx.done) ctx.done(); }
          else tm = setTimeout(function () { up = []; turn = 1 - turn; R.paint(); }, 1500);
        }
      }
      R.paint();
    });
    // 같이 누르기: 두 단추를 1.2초 안에 모두 누르면 한 뼘 자라요(두 손가락을 못 읽는 칠판에서도 돼요)
    function pad(e) {
      var b = e.target.closest('[data-pad]'); if (!b || grow >= 5) return;
      var p = +b.getAttribute('data-pad'), t = Date.now(); last[p] = t; b.classList.add('jma-press');
      if (t - last[1 - p] < 1200) { grow++; last = [0, 0]; KT.chime(); if (grow >= 5 && ctx.done) ctx.done(); R.paint(); }
      else setTimeout(function () { b.classList.remove('jma-press'); }, 1200);
    }
    host.addEventListener('pointerdown', pad);
    function key(e) { if (e.key === 'Enter' || e.key === ' ') pad(e); }
    host.addEventListener('keydown', key);
    return function () { clearTimeout(tm); host.removeEventListener('pointerdown', pad); host.removeEventListener('keydown', key); R.end(); };
  }

  // ───── 1분 몸 풀기 ─────
  var MOVES = [['기지개를 켜요', 'up'], ['어깨를 으쓱해요', 'shrug'], ['고개를 천천히 기울여요', 'tilt'], ['두 팔을 활짝 벌려요', 'open'], ['몸을 옆으로 기울여요', 'side'], ['손을 살살 털어요', 'shake']];
  function body(cls, sit) {
    return svg(400, 460, '<ellipse cx="200" cy="440" rx="120" ry="12" fill="rgba(0,0,0,.06)"/>' + (sit ? '<path d="M135 270v165M265 270v165M135 345h130M135 180v110" stroke="#C9B08A" stroke-width="14" stroke-linecap="round"/><path d="M172 320h-12v105M228 320h12v105" stroke="#5F6067" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' : '<path d="M180 310v112M220 310v112" stroke="#5F6067" stroke-width="32" stroke-linecap="round"/>') +
      '<g class="b-top"><rect x="150" y="170" width="100" height="150" rx="40" fill="#8FB4E3"/><g class="b-l"><path d="M164 196L130 290" stroke="#8FB4E3" stroke-width="28" stroke-linecap="round"/><circle cx="126" cy="302" r="15" fill="#F6D9C3"/></g><g class="b-r"><path d="M236 196L270 290" stroke="#8FB4E3" stroke-width="28" stroke-linecap="round"/><circle cx="274" cy="302" r="15" fill="#F6D9C3"/></g>' +
      '<g class="b-h"><rect x="186" y="140" width="28" height="40" fill="#F6D9C3"/><circle cx="200" cy="104" r="54" fill="#F6D9C3"/><path d="M146 100c0-76 108-76 108 0-26-4-44-14-54-32-12 20-30 30-54 32z" fill="#6B5648"/><circle cx="181" cy="110" r="5" fill="#3B2F28"/><circle cx="219" cy="110" r="5" fill="#3B2F28"/><path d="M186 128q14 12 28 0" stroke="#A4505A" stroke-width="5" fill="none" stroke-linecap="round"/></g></g>', 'jma-body jma-b-' + cls);
  }
  function move(host, ctx) {
    var i = 0, left = 10, on = true, sit = true, tm = 0;
    var R = run(host, function () {
      if (i >= MOVES.length) return finish('몸이 가벼워졌어요');
      return big(MOVES[i][0]) + '<div class="jma-stagebox">' + body(MOVES[i][1], sit) + '<b class="jma-sec">' + left + '</b></div><div class="jma-row">' + btn('sit', sit ? '서서 할래요' : '앉아서 할래요', 'jma-soft') + '<span class="jma-dots">' + MOVES.map(function (_, k) { return '<i' + (k === i ? ' class="jma-on"' : '') + '></i>'; }).join('') + '</span>' + btn('stop', on ? '잠깐 멈춤' : '계속', 'jma-soft') + '</div>';
    }, function (k) { if (k === 'sit') sit = !sit; else if (k === 'stop') on = !on; else { i = 0; left = 10; on = true; } R.paint(); if (k === 'again') KT.say(MOVES[0][0]); });
    KT.say(MOVES[0][0]);
    tm = setInterval(function () {
      if (!on || i >= MOVES.length) return;
      left--;
      if (left <= 0) { i++; left = 10; R.paint(); if (i < MOVES.length) KT.say(MOVES[i][0]); else if (ctx.done) ctx.done(); return; }
      var s = host.querySelector('.jma-sec'); if (s) s.textContent = left;
    }, 1000);
    return function () { clearInterval(tm); R.end(); };
  }

  // ───── 쉬어 가기: 4초 들이마시고 6초 내쉬기 ─────
  function calm(host) {
    host.innerHTML = '<div class="jma-calm"><i></i><i></i><b role="status">들이마셔요</b></div>';
    var b = host.querySelector('b'), o = host.querySelector('.jma-calm'), out = false, tm;
    (function step() { b.textContent = out ? '내쉬어요' : '들이마셔요'; o.classList.toggle('jma-in', !out); tm = setTimeout(function () { out = !out; step(); }, out ? 6000 : 4000); })();
    return function () { clearTimeout(tm); host.innerHTML = ''; };
  }

  // ───── 목소리 크기 ─────
  var VOICE = [['쉿', '말하지 않아요', '시험 · 책 읽기'], ['속삭여요', '짝에게만 들려요', '짝 활동'], ['이야기해요', '모둠이 들려요', '모둠 활동'], ['발표해요', '모두에게 들려요', '발표'], ['크게 불러요', '멀리까지 들려요', '운동장']];
  function voice(host) {
    var v = 1, C = ['#74767E', '#3B6FB6', '#3F7F5C', '#9A6B1F', '#A4505A'];
    var R = run(host, function () {
      var arcs = ''; for (var k = 0; k < v; k++) arcs += '<path d="M' + (230 + k * 46) + ' ' + (150 - k * 26) + 'q' + (34 + k * 12) + ' ' + (50 + k * 26) + ' 0 ' + (100 + k * 52) + '" style="--d:' + k * .3 + 's"/>';
      return '<div class="jma-voice" style="--c:' + C[v] + '">' + svg(460, 400, '<path d="M60 160h60l80-66v212l-80-66H60z" fill="var(--c)" opacity=".85"/><g fill="none" stroke="var(--c)" stroke-width="18" stroke-linecap="round">' + arcs + '</g>') + '<div><b>' + VOICE[v][0] + '</b><span>' + VOICE[v][1] + '</span><small>' + VOICE[v][2] + '</small></div></div><div class="jma-levels">' + VOICE.map(function (x, k) { return '<button type="button" data-a="v' + k + '" style="--c:' + C[k] + '" class="' + (k === v ? 'jma-on' : '') + '" aria-pressed="' + (k === v) + '"><b>' + k + '</b><span>' + x[0] + '</span></button>'; }).join('') + '</div>';
    }, function (k) { v = +k.slice(1); R.paint(); KT.say(VOICE[v][0]); });
    return R.end;
  }

  // ───── 할 일(학습 화면과 같은 저장) · 선생님과 ─────
  function todo(host, ctx) {
    var K = 'jm-weather.flag.hub', key = ctx.r + '|' + ctx.no, dk = KT.ymd(KT.now()).replace(/-/g, '') + '|' + key;
    function l() { var h = KT.rd(K) || {}; return ((h.s || {})[key] || {}).todo || []; }
    function dn() { var h = KT.rd(K) || {}; return (h.done || {})[dk] || []; }
    var R = run(host, function () {
      var a = l(), d = dn();
      return big('내 할 일') + (a.length ? '<div class="jma-todo">' + a.map(function (x, k) { var on = d.indexOf(k) >= 0; return '<button type="button" data-a="t' + k + '" class="' + (on ? 'jma-ok' : '') + '" aria-pressed="' + on + '"><i>' + (on ? '✓' : '') + '</i><span>' + esc(x) + '</span></button>'; }).join('') + '</div>' : '<p class="jma-tip">친구 화면의 「선생님」에서 할 일을 적으면 여기에 나와요.</p>');
    }, function (k) {
      var h = KT.rd(K) || {}, n = +k.slice(1), d = dn().slice(), j = d.indexOf(n); if (j >= 0) d.splice(j, 1); else d.push(n);
      h.s = h.s || {}; h.done = h.done || {}; if (d.length) h.done[dk] = d; else delete h.done[dk]; KT.wr(K, h); R.paint();
      if (d.length && d.length >= l().length && ctx.done) ctx.done();
    });
    return R.end;
  }
  function teach(host, ctx) {
    host.innerHTML = '<div class="jma-teach">' + scene(ctx, 'room', [['t', 62, '', 'nod'], ['me', 34]]) + '<p class="jma-text">선생님과 공부해요</p></div>';
    return function () { host.innerHTML = ''; };
  }

  var ACTS = {
    story: { t: '상황 이야기', f: story }, talk: { t: '말 연습', f: talk }, ready: { t: '우리 반 갈 준비', f: ready }, words: { t: '배울 말', f: words, sub: 'kor' }, count: { t: '수 놀이', f: count, sub: 'math' },
    pair: { t: '둘이 함께', f: pair }, move: { t: '몸 풀기', f: move }, calm: { t: '쉬어 가기', f: calm, flat: 1 }, voice: { t: '목소리 크기', f: voice, flat: 1 }, todo: { t: '할 일', f: todo, flat: 1 }, teach: { t: '선생님과', f: teach, flat: 1 }
  };
  G.JMFlagActs = {
    LIST: Object.keys(ACTS), WORDS: WORDS, wordList: wordList, icon: icon, svg: svg,
    get: function (id) { return ACTS[id]; }, // flat: 수준이 없는 활동
    mount: function (id, host, ctx) {
      host.classList.add('jma'); host.setAttribute('data-act', id);
      var un = KT.fit(host, 1200, 800), end = ACTS[id].f(host, ctx);
      return function () { un(); end(); };
    }
  };
})(window);
