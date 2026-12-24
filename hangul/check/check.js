/* 낱말·그림 점검 페이지(hangul/check/) — 목록 만들기 · 저절로 살펴보기 · 선생님 표시(이 기기 'jm.hangul.piccheck') */
(function (global) {
  'use strict';
  const D = global.JMHangulDomains, W = global.HangulWordPics, CW = global.CurriculumWords, HW = global.JMHangulWords, ST = global.HangulStore, K = global.JMOutfitKit;
  const KEY = 'jm.hangul.piccheck';
  const { esc } = window.JMUtil;

  /** 묶음 목록: [이름, 항목[]]. photos = photos_food.json 이름들 */
  function groups(photos) {
    const set = {}; photos.forEach(n => { set[n] = 1; });
    const uniq = a => { const s = new Set(); return a.filter(x => x && x.word && !s.has(x.word) && s.add(x.word)); };
    const months = Array.from({ length: 12 }, (_, m) => D.dayWords(new Date(2026, m, 15, 12))).flat();
    const seasons = [3, 6, 9, 0].map(m => D.seasonWords(new Date(2026, m, 15, 12))).flat();
    const states = ['clear', 'mostly_cloudy', 'cloudy', 'rain', 'shower', 'snow', 'thunder', 'fog'];
    const weather = states.map(st => D.weatherWords({ state: st, s4words: ['더워요', '따뜻해요', '쌀쌀해요', '추워요'] })).flat();
    const clothes = K ? Object.keys(K.ITEMS).map(k => ({ word: K.labelOf(k), pic: K.iconUrl(k), source: 'outfit' })) : [];
    const subjects = D.subjectWords(['보건', '안전', '도덕', '영어', '사회', '과학', '창체', '동아리', '공부']);
    const mealEmoji = Object.keys(HW.MEAL_EMOJI).map(w => ({ word: w, source: 'meal' }));
    const packs = CW.CURRICULUM_PACKS.map(p => [p.name, p.words]);
    const inPacks = new Set(CW.ALL_CURRICULUM_WORDS.map(w => w.word));
    const mine = []; ST.getMyPacks().forEach(p => p.words.forEach(w => mine.push(w)));
    return [['날씨', weather], ['옷차림', clothes], ['공기', D.dustWords(1)], ['요일·날짜', months], ['계절', seasons], ['과목', subjects], ['학교', D.schoolWords()],
      ['급식 (기본·사진)', D.MEAL_BASIC.map(w => ({ word: w, source: 'meal' })).concat(D.menuWords(photos, { photoSet: set, photoBase: '../../photos_food/' }))],
      ['급식 (사진이 없을 때)', mealEmoji.filter(x => !set[x.word])], ...packs,
      ['그 밖의 낱말', Object.keys(CW.EMOJI_DICT).filter(w => !inPacks.has(w)).map(w => ({ word: w }))],
      ['이 기기에 모은 낱말', mine]].map(([name, list]) => [name, uniq(list)]).filter(g => g[1].length);
  }
  const sigOf = p => { // 그림이 바뀌었는지 보는 이름표
    const s = p.val.replace(/[?&]v=[^&]*/, '').replace(/^https?:\/\/[^/]+/, ''); if (p.kind === 'emoji') return s;
    let a = 2166136261, b = 5381; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 16777619) >>> 0; b = (Math.imul(b, 31) + s.charCodeAt(i)) >>> 0; } return a.toString(36) + b.toString(36);
  };
  // 뜻이 같거나 같은 그림이어도 되는 짝(같은 줄 안에서는 「같은 그림」으로 알리지 않아요)
  const SAME = ['김치 배추김치', '파 대파', '부엌 주방', '엄마 어머니', '아빠 아버지', '도서관 도서실', '급식 점심', '밥 쌀밥 현미밥 잡곡밥', '전화 전화기', '사진기 카메라', '돈까스 돈가스', '비 장맛비', '강 호수', '나물 반찬', '국 찌개 탕 전골', '닭고기 치킨', '빵 식빵', '햄버거 버거', '달걀 계란', '수프 스프', '파스타 스파게티', '기뻐요 웃어요', '새 참새', '밥 쌀밥', '버스 저상버스'].map(s => s.split(' '));
  function flagsOf(cards) {
    const by = {};
    cards.forEach(c => { if (c.pic.kind !== 'listen') (by[c.sig] = by[c.sig] || new Set()).add(c.word); });
    cards.forEach(c => {
      const others = [...(by[c.sig] || [])].filter(w => w !== c.word && !SAME.some(s => s.includes(w) && s.includes(c.word)));
      c.flags = [];
      if (c.pic.by === 'none') c.flags.push('맞는 그림이 없어 「소리를 들어요」 카드가 나와요');
      if (c.pic.by === 'part') c.flags.push('재료 그림이에요');
      if (c.pic.by === 'tail') c.flags.push('비슷한 낱말의 그림이에요');
      if (others.length) c.flags.push('같은 그림: ' + others.slice(0, 4).join(', ') + (others.length > 4 ? ' …' : ''));
    });
  }
  function build(photos) {
    const cards = [];
    groups(photos).forEach(([g, list]) => list.forEach(it => { const pic = W.resolve(it); cards.push({ g, word: it.word, it, pic, sig: sigOf(pic) }); }));
    flagsOf(cards);
    return cards;
  }
  global.HangulPicCheck = { groups, build };

  const $ = id => document.getElementById(id);
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } };
  let marks = read(), cards = [], filter = 'all';
  const idOf = c => c.word + (c.it.source && c.word === '눈' ? '·' + c.it.source : '');
  const markOf = c => { const m = marks[idOf(c)]; return m && m.sig === c.sig ? m : null; };       // 그림이 바뀌면 다시 봐요
  const changed = c => { const m = marks[idOf(c)]; return !!(m && m.sig !== c.sig); };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(marks)); } catch (e) { toast('이 기기에 저장하지 못했어요'); } };
  let tt = 0; function toast(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => { $('toast').hidden = true; }, 2600); }
  const FILTERS = [['all', '모두', () => true], ['look', '살펴볼 것', c => c.flags.length > 0 || changed(c)], ['new', '아직 안 본 것', c => !markOf(c)], ['no', '안 맞아요', c => (markOf(c) || {}).m === 'no']];

  function cardHtml(c, i) {
    const m = markOf(c), v = m && m.m;
    const notes = (changed(c) ? ['<b>그림이 바뀌었어요. 다시 봐 주세요</b>'] : []).concat(c.flags.map(esc));
    const pic = W.html(c.it).replace('<img ', '<img loading="lazy" ');
    return `<article class="card ${v || ''}" data-i="${i}"><div class="pic">${pic}</div><div class="word">${esc(c.word)}</div><div class="note">${notes.join('<br>')}</div>
      <div class="btns"><button type="button" data-m="ok" aria-pressed="${v === 'ok'}">맞아요</button><button type="button" data-m="no" aria-pressed="${v === 'no'}">안 맞아요</button></div>
      ${v === 'no' ? `<input type="text" maxlength="60" placeholder="어떤 그림이면 좋을까요?" aria-label="${esc(c.word)} 메모" value="${esc(m.memo)}">` : ''}</article>`;
  }
  function counts() {
    $('filters').innerHTML = FILTERS.map(([id, name, f]) => `<button type="button" data-f="${id}" aria-pressed="${filter === id}">${name} ${cards.filter(f).length}</button>`).join('');
    $('copy').disabled = !cards.some(FILTERS[3][2]);
  }
  function draw() {
    counts();
    const f = FILTERS.find(x => x[0] === filter)[2], g = $('group').value, q = $('find').value.trim();
    let html = '', last = '';
    cards.forEach((c, i) => {
      if ((g && c.g !== g) || (q && !c.word.includes(q)) || !f(c)) return;
      if (c.g !== last) { html += (last ? '</div>' : '') + `<h2>${esc(c.g)}</h2><div class="grid">`; last = c.g; }
      html += cardHtml(c, i);
    });
    $('list').innerHTML = html ? html + '</div>' : '<p id="empty">여기에 해당하는 낱말이 없어요.</p>';
  }
  $('filters').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { filter = b.dataset.f; draw(); const n = $('filters').querySelector(`[data-f="${filter}"]`); if (n) n.focus(); } };
  $('group').onchange = draw;
  $('find').oninput = draw;
  $('list').onclick = e => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    const i = +b.closest('[data-i]').dataset.i, c = cards[i], cur = markOf(c), id = idOf(c);
    if (cur && cur.m === b.dataset.m) delete marks[id]; else marks[id] = { m: b.dataset.m, sig: c.sig, memo: (cur && cur.memo) || '' };
    save();
    document.querySelectorAll('[data-i]').forEach(el => { const x = cards[+el.dataset.i]; if (x.word === c.word) el.outerHTML = cardHtml(x, +el.dataset.i); }); // 같은 낱말은 다른 묶음에서도 같이 바뀌어요. 보기를 바꿀 때까지 자리는 그대로
    counts();
    const again = document.querySelector(`[data-i="${i}"] [data-m="${b.dataset.m}"]`); if (again) again.focus();
  };
  $('list').oninput = e => { const el = e.target.closest('[data-i]'); if (!el) return; const c = cards[+el.dataset.i], m = marks[idOf(c)]; if (m) { m.memo = e.target.value; save(); } };
  document.addEventListener('error', e => { if (e.target.tagName === 'IMG' && e.target.closest('.pic')) { e.target.closest('.pic').classList.add('broken'); e.target.remove(); } }, true);
  $('copy').onclick = () => {
    const seen = new Set(), lines = cards.filter(FILTERS[3][2]).filter(c => !seen.has(idOf(c)) && seen.add(idOf(c))).map(c => `- ${c.word} (${c.g})${markOf(c).memo ? ': ' + markOf(c).memo : ''}`);
    const text = '글자 짝꿍에서 그림이 안 맞는 낱말 ' + lines.length + '개\n' + lines.join('\n');
    const old = () => { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok ? Promise.resolve() : Promise.reject(); };
    (navigator.clipboard ? navigator.clipboard.writeText(text).catch(old) : old()).then(() => toast(`${lines.length}개를 복사했어요. 붙여 넣어 보내 주세요.`), () => toast('복사하지 못했어요'));
  };
  fetch('../../photos_food.json').then(r => r.json()).catch(() => []).then(photos => {
    cards = build(photos);
    $('group').innerHTML = '<option value="">모든 묶음</option>' + [...new Set(cards.map(c => c.g))].map(g => `<option>${esc(g)}</option>`).join('');
    draw();
  });
})(window);
