/* level-kit.js — 공통 단계 틀 (정문학교 상황판) · 의존 없음(순수 JS), 기존 활동은 하나씩 옮겨 타요
 *
 * 한 번 쓰면 모든 활동이 같은 모양·같은 자리: 아래 줄 [◀ 앞 단계][현재 단계 ▾][▶ 다시 보기][다음 단계 ▶],
 * 맨 위 「한 줄 자극」(오늘 12월 5일 토요일 …)+음성, 시범(≤5초)→「이제 해 봐요」→해 보기, 틀려도 감점 없이 도움 사다리(전부→일부→없음),
 * 통과 규칙(5일 중 4일)이면 「다음 단계」 제안, 선생님 톱니(꾹 누르기) 설정. 이 기기에만 저장(jm.level.<활동>), 이름·사진은 저장하지 않아요.
 *
 * 단계 기억(선택): spec.rememberPick=true 면 단계 고르는 창에서 고른 단계를 저장(jm.level.<활동>.level) → 다음부터 바로 그 단계 · spec.pickLabel='단계 바꾸기' 면 가운데 단추에 그 이름을 같이 보여 줘요.
 * 만들기:  var act = JMLevelKit.create({ id, name, icon, group, levels:[{id,name,icon}], today(), stimulus(level,today), buildQuestion(level,today,help), check?(q,id) });
 *          act.open(); // 열기. id·name·icon·group 이 있으면 하루 열기(window.JMActivities)에 자동 등록돼요(없으면 건너뜀).
 * 자세한 쓰는 법: docs/level-kit.md
 * 구간 낱말(추워요·쌀쌀해요·따뜻해요·더워요)은 여기서 정하지 않아요 → JMTempBands(temp-bands.js)만 써요. JMLevelKit.bands() 로 받아요.
 */
(function (global) {
  'use strict';
  var KEY_PREFIX = 'jm.level.';
  var DEFAULTS = { days: 5, pass: 4, rate: 0.7, keep: 14, demoMs: 4500 };
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];

  // ───────── 순수 로직(DOM 없이 시험 가능) ─────────
  function storageKey(id) { return KEY_PREFIX + String(id); }
  function clampLevel(n, count) { n = Math.round(+n); if (!isFinite(n)) return 0; return n < 1 || n > count ? 0 : n; }
  /** 현재 단계 번호(1부터)에서 dir(-1/+1) 이웃. 처음의 앞·끝의 다음은 0(없음) */
  function neighbor(level, dir, count) { var n = level + dir; return n < 1 || n > count ? 0 : n; }
  function ymd(d) { d = d || new Date(); var p = function (x) { return (x < 10 ? '0' : '') + x; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function dateLine(d) { d = d || new Date(); return '오늘 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DOW[d.getDay()] + '요일'; }
  function mergeRule(r) { r = r || {}; return { days: r.days || DEFAULTS.days, pass: r.pass || DEFAULTS.pass, rate: r.rate || DEFAULTS.rate }; }

  /** 하루 기록 더하기: days[date] = {n: 푼 수, ind: 도움 없이 맞힌 수}, 최근 keep 일만 */
  function addResult(rec, ind, date, keep) {
    rec = rec && typeof rec === 'object' ? rec : {}; rec.days = rec.days || {};
    var k = date || ymd(), d = rec.days[k] || { n: 0, ind: 0 };
    d.n++; if (ind) d.ind++; rec.days[k] = d;
    var keys = Object.keys(rec.days).sort(); while (keys.length > (keep || DEFAULTS.keep)) delete rec.days[keys.shift()];
    return rec;
  }
  /** 통과 규칙: 최근 days일 중 pass일 이상이 (도움 없이 맞힌 비율 ≥ rate) → 'up'. 최근 두 날이 모두 비율 < 0.5 → 'down'. 아니면 null */
  function suggest(days, level, rule, count) {
    var R = mergeRule(rule); days = days || {};
    var keys = Object.keys(days).sort().slice(-R.days), good = 0, i;
    for (i = 0; i < keys.length; i++) { var d = days[keys[i]]; if (d && d.n > 0 && d.ind / d.n >= R.rate) good++; }
    if (level < count && good >= R.pass) return 'up';
    var last = keys.slice(-2);
    if (level > 1 && last.length === 2 && last.every(function (k) { var d = days[k]; return d && d.n > 0 && d.ind / d.n < 0.5; })) return 'down';
    return null;
  }
  /** 도움 사다리: help 2=전부 1=일부 0=없음. 도움 없이 맞힘 2연속 → 한 칸 줄임 · 도움 받아 맞힘(또는 틀림) 2번 → 한 칸 늘림. 점수는 깎지 않아요 */
  function nextHelp(s, outcome, mode) {
    s = { help: s && s.help != null ? s.help : 2, streak: (s && s.streak) || 0, miss: (s && s.miss) || 0 };
    if (mode === 'always') { s.help = 2; return s; }
    if (outcome === 'ind') { s.streak++; s.miss = 0; if (s.streak >= 2 && s.help > 0) { s.help--; s.streak = 0; } }
    else { s.streak = 0; s.miss++; if (s.miss >= 2 && s.help < 2 && mode !== 'min') { s.help++; s.miss = 0; } }
    return s;
  }
  function startHelp(mode) { return mode === 'min' ? 0 : 2; }
  /** 정답 판정은 이 한 곳: spec.check(q,id) 가 있으면 그것, 없으면 q.answer 와 같은 글자인지 */
  function judge(spec, q, id) { return spec && spec.check ? !!spec.check(q, id) : String(id) === String(q.answer); }
  /** 화면에 보이는 정답 칸·정답 말도 같은 judge 로 찾아요 → 글자와 판정이 어긋날 수 없어요 */
  function correctOption(spec, q) { var o = q.options || [], i; for (i = 0; i < o.length; i++) if (judge(spec, q, o[i].id)) return o[i]; return null; }

  // ───────── 저장(이 기기 전용) ─────────
  function store(opt) {
    var ls = opt && opt.storage; if (ls === undefined) { try { ls = global.localStorage; } catch (e) { ls = null; } }
    return ls;
  }
  function loadRec(id, st) { try { var v = st && JSON.parse(st.getItem(storageKey(id)) || 'null'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } }
  function saveRec(id, rec, st) { try { if (st) st.setItem(storageKey(id), JSON.stringify(rec)); } catch (e) {} }

  // ───────── 하루 열기 연결 ─────────
  var pending = [], registered = {};
  function tryRegister(item) {
    var R = global.JMActivities; if (!R || typeof R.register !== 'function') return false;
    if (registered[item.id]) return true;
    try { R.register(item); registered[item.id] = 1; return true; } catch (e) { return false; }
  }
  function flush() { pending = pending.filter(function (it) { return !tryRegister(it); }); return pending.length; }
  if (global.document && global.document.addEventListener) {
    global.document.addEventListener('DOMContentLoaded', flush);
    global.document.addEventListener('jm-activities-ready', flush);
    global.addEventListener && global.addEventListener('load', flush);
  }

  // ───────── 화면 ─────────
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function usage(type, detail) { try { global.document.dispatchEvent(new global.CustomEvent('jm-usage', { detail: { type: type, detail: detail } })); } catch (e) {} }
  var PRAISE = ['잘했어요!', '맞아요!', '멋져요!', '좋아요!'], SOFT = ['다시 해 봐요', '괜찮아요. 다시!', '천천히 봐요'];
  function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }

  function create(spec) {
    spec = spec || {};
    var levels = spec.levels || [{ id: '1', name: '1단계', icon: '1' }];
    var count = levels.length;
    var self = { spec: spec, open: function (container, opts) { return open(spec, container, opts); } };
    if (spec.id && spec.name && spec.icon && spec.group) {
      var item = { id: spec.id, name: spec.name, icon: spec.icon, group: spec.group, needs: spec.needs || [], levelKey: storageKey(spec.id), levels: levels.map(function (l) { return { id: l.id, name: l.name, icon: l.icon }; }),
        open: typeof spec.open === 'function' ? spec.open : function () { return self.open(); } };
      if (!tryRegister(item)) pending.push(item);
    }
    return self;
  }

  function open(spec, container, opts) {
    var doc = global.document; opts = opts || {};
    var levels = spec.levels, count = levels.length, rule = mergeRule(spec.passRule);
    var ls = store(opts.storage !== undefined ? opts : spec);
    var rec = loadRec(spec.id, ls);
    var home = clampLevel(rec.level, count) || clampLevel(spec.defaultLevel, count) || 1;   // 선생님이 정한 기본 단계
    var auto = rec.auto != null ? !!rec.auto : !!spec.autoRaise;
    var hintMode = rec.hint || spec.hintMode || 'ladder';
    var st = { level: home, phase: 'demo', q: null, wrong: 0, solved: false, closed: false, seen: {}, hs: { help: startHelp(hintMode), streak: 0, miss: 0 }, timers: [], today: null, ctx: null };
    var root = doc.createElement('div'); root.className = 'lk-root'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', spec.name || '활동');
    root.innerHTML =
      '<div class="lk-top"><button type="button" class="lk-back" data-a="close" aria-label="뒤로"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>뒤로</button>' +
      '<button type="button" class="lk-say lk-stim" data-a="say" aria-live="polite"></button>' +
      '<button type="button" class="lk-x" data-a="close" aria-label="닫기">✕</button></div>' +
      '<div class="lk-head" aria-live="polite"></div>' +
      '<div class="lk-main"><div class="lk-stage"></div><div class="lk-cards"></div><div class="lk-praise" hidden></div></div>' +
      '<div class="lk-go" hidden><button type="button" class="lk-big" data-a="go">이제 해 봐요 ▶</button></div>' +
      '<div class="lk-nav" role="group" aria-label="단계 이동"><button type="button" class="lk-gear" data-a="gear" aria-label="선생님 설정(꾹 누르기)">⚙</button>' +
      '<button type="button" class="lk-b prev" data-a="prev">◀<span>앞 단계</span></button>' +
      '<button type="button" class="lk-b name' + (spec.pickLabel ? ' has-pl' : '') + '" data-a="pick" aria-haspopup="dialog"><span class="lk-nm"></span> ▾' + (spec.pickLabel ? '<small class="lk-pl">' + esc(spec.pickLabel) + '</small>' : '') + '</button>' +
      '<button type="button" class="lk-b replay" data-a="replay">▶<span>다시 보기</span></button>' +
      '<button type="button" class="lk-b next" data-a="next"><span class="lk-nx">다음 단계</span>▶</button></div>' +
      '<div class="lk-sheet lk-picker" hidden></div><div class="lk-sheet lk-panel" hidden></div>';
    (container || doc.body).appendChild(root);
    function $(s) { return root.querySelector(s); }
    function later(fn, ms) { var t = setTimeout(function () { if (!st.closed) fn(); }, ms); st.timers.push(t); return t; }
    function clearTimers() { st.timers.forEach(clearTimeout); st.timers = []; }
    function soundOn() { return spec.soundOn ? !!spec.soundOn() : true; }
    function speak(t) {
      if (!t || !soundOn()) return;
      if (spec.speak) { try { spec.speak(t); } catch (e) {} return; }
      try { var s = global.speechSynthesis; if (!s) return; s.cancel(); var u = new global.SpeechSynthesisUtterance(t); u.lang = 'ko-KR'; u.rate = 0.9; s.speak(u); } catch (e) {}
    }
    function chime() {
      if (!soundOn()) return; if (spec.chime) { try { spec.chime(); } catch (e) {} return; }
      try { var A = global.AudioContext || global.webkitAudioContext, c = new A(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; g.gain.value = .12; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + .18); } catch (e) {}
    }
    function lv() { return levels[st.level - 1]; }

    function renderNav() {
      $('.lk-nm').textContent = (lv().icon ? lv().icon + ' ' : '') + lv().name;
      if (spec.pickLabel) $('.lk-b.name').setAttribute('aria-label', spec.pickLabel + ' (지금 ' + lv().name + ')');
      $('.lk-b.prev').disabled = !neighbor(st.level, -1, count);
      var last = !neighbor(st.level, 1, count); $('.lk-nx').textContent = last ? (spec.endLabel || '끝 ✔') : '다음 단계';
      $('.lk-b.next').classList.toggle('end', last);
    }
    function setStim() {
      var s = spec.stimulus ? spec.stimulus(st.level, st.today, st.ctx) : null; var text = s && s.text != null ? s.text : (s || '');
      var b = $('.lk-stim'); b.textContent = text; b._say = (s && s.say) || text; return b._say;
    }
    function setHead(text) { $('.lk-head').textContent = text || ''; }
    function praise(text, soft) { var p = $('.lk-praise'); p.hidden = false; p.className = 'lk-praise' + (soft ? ' soft' : ''); p.innerHTML = '<b>' + esc(text) + '</b>'; later(function () { p.hidden = true; }, soft ? 1300 : 2400); }
    function showGo(on) { $('.lk-go').hidden = !on; }

    function build() {
      clearTimers(); st.phase = 'demo'; st.wrong = 0; st.solved = false; showGo(false); $('.lk-praise').hidden = true; $('.lk-nav .next').classList.remove('sug');
      st.today = spec.today ? spec.today() : { date: ymd(), dateText: dateLine() };
      st.ctx = { level: st.level, help: st.hs.help, TB: global.JMTempBands || null, dateLine: dateLine, ymd: ymd };
      renderNav();
      st.q = spec.buildQuestion(st.level, st.today, st.hs.help) || { options: [] };
      var q = st.q, ans = correctOption(spec, q);
      $('.lk-stage').innerHTML = q.stageHtml || ''; if (spec.onStage) { try { spec.onStage($('.lk-stage'), q, st); } catch (e) {} }
      var box = $('.lk-cards'); box.className = 'lk-cards n' + (q.options || []).length;
      box.innerHTML = (q.options || []).map(function (o) {
        return '<button type="button" class="lk-card" data-k="' + esc(o.id) + '" aria-label="' + esc(o.say || o.label) + '"' + (o.color ? ' style="--c:' + esc(o.color) + '"' : '') + '>' + (o.pic ? '<span class="lk-pic">' + o.pic + '</span>' : '') + '<span class="lk-w">' + esc(o.label) + '</span></button>';
      }).join('');
      var say = setStim(); usage('lk-open', spec.id + '-L' + st.level);
      var demoOn = spec.demo !== false && !st.seen[st.level] && (st.hs.help !== 0 || st.force); st.force = false;
      if (demoOn) {   // 시범: 한 줄 읽기 → 정답 강조 (≤5초) → 「이제 해 봐요」
        st.seen[st.level] = 1; setHead('보세요'); var ms = Math.min(5000, spec.demoMs || DEFAULTS.demoMs);
        speak(say + (ans ? ' ' + (ans.say || ans.label) + '.' : ''));
        if (ans) later(function () { var c = box.querySelector('.lk-card[data-k="' + cssq(ans.id) + '"]'); if (c) c.classList.add('demo'); }, Math.min(1500, ms / 3));
        if (spec.demo && typeof spec.demo === 'function') { try { spec.demo($('.lk-stage'), q, st); } catch (e) {} }
        box.classList.add('locked'); later(function () { showGo(true); $('.lk-big').focus && $('.lk-big').focus(); }, ms);
      } else { toTry(true); }
    }
    function cssq(v) { return String(v).replace(/(["\\])/g, '\\$1'); }
    function toTry(quiet) {
      st.phase = 'try'; showGo(false); var box = $('.lk-cards'); box.classList.remove('locked'); box.querySelectorAll('.demo').forEach(function (c) { c.classList.remove('demo'); });
      var h = st.q.prompt || spec.prompt || '맞는 것을 눌러요'; setHead(h);
      // 도움 단계: 전부=처음부터 정답 칸에 테두리 · 일부=한 줄 강조 · 없음=아무것도 없음(틀리면 그때 힌트)
      if (st.hs.help >= 2) hint(true); else if (st.hs.help === 1) $('.lk-stim').classList.add('hl');
      later(function () { speak(h); }, quiet ? 250 : 100);
    }
    function hint(all) {
      var ans = correctOption(spec, st.q); if (!ans) return;
      var c = $('.lk-card[data-k="' + cssq(ans.id) + '"]'); if (c) c.classList.add('hint');
      $('.lk-stim').classList.add('hl'); if (all) $('.lk-stage').classList.add('look');
    }
    function pick(id, btn) {
      if (st.phase !== 'try' || st.solved || st.closed) return;
      if (judge(spec, st.q, id)) {
        st.solved = true; var ind = st.wrong === 0; btn.classList.add('right');
        root.querySelectorAll('.lk-card').forEach(function (c) { if (c !== btn) c.classList.add('off'); c.classList.remove('hint'); });
        rec = addResult(loadRec(spec.id, ls), ind, st.today && st.today.date); rec.level = home; rec.auto = auto; rec.hint = hintMode; saveRec(spec.id, rec, ls);   // 저장 단계는 home(선생님 기본) 그대로
        st.hs = nextHelp(st.hs, ind ? 'ind' : 'assist', hintMode);
        usage('lk-' + (ind ? 'right' : 'assist'), spec.id + '-L' + st.level);
        chime(); praise(rnd(PRAISE)); var a = correctOption(spec, st.q); speak(rnd(PRAISE) + ' ' + (a ? (a.say || a.label) : ''));
        later(afterWin, 900);
      } else {
        if (btn.classList.contains('shake')) return;
        st.wrong++; btn.classList.add('shake'); later(function () { btn.classList.remove('shake'); }, 600);
        praise(rnd(SOFT), true); usage('lk-wrong', spec.id + '-L' + st.level);
        st.hs = nextHelp(st.hs, 'miss', hintMode);
        hint(st.wrong >= 2); speak(st.wrong === 1 ? '다시 해 봐요. 한 줄을 잘 봐요.' : '이 칸이에요.');   // 첫 오답: 한 줄 강조+테두리, 두 번째: 정답 칸 가리킴
      }
    }
    function afterWin() {
      var go = $('.lk-go'); go.hidden = false; var b = $('.lk-big'); b.textContent = '한 번 더 하기'; b.dataset.a = 'again';
      var s = suggest(rec.days, home, rule, count);
      if (s === 'up' && st.level === home && neighbor(st.level, 1, count)) {
        if (auto) { home = st.level + 1; rec.level = home; saveRec(spec.id, rec, ls); setHead('잘해서 ' + levels[home - 1].name + '로 올랐어요'); }
        else { $('.lk-nav .next').classList.add('sug'); setHead('잘했어요! 다음 단계로 가 볼까요?'); speak('잘했어요. 다음 단계로 가 볼까요?'); }
      }
    }
    function goTo(n) { n = clampLevel(n, count); if (!n) return; st.level = n; st.seen[n] = 0; closeSheets(); restart(); }   // 손으로 옮겨도 저장 단계는 안 바뀌어요
    function restart() { var b = $('.lk-big'); b.textContent = '이제 해 봐요 ▶'; b.dataset.a = 'go'; $('.lk-head').textContent = ''; build(); }
    function again() { var b = $('.lk-big'); b.textContent = '이제 해 봐요 ▶'; b.dataset.a = 'go'; st.seen[st.level] = 1; build(); }   // 시범 건너뛰기

    function openPicker() {
      var p = $('.lk-picker'); p.innerHTML = '<div class="lk-box"><h3>어느 단계를 할까요?</h3><div class="lk-grid">' + levels.map(function (l, i) {
        return '<button type="button" class="lk-lv' + (st.level === i + 1 ? ' on' : '') + '" data-a="gopick" data-v="' + (i + 1) + '"><span class="lk-lvi" aria-hidden="true">' + esc(l.icon || (i + 1)) + '</span><b>' + esc(l.name) + '</b>' + (st.level === i + 1 ? '<small>지금 여기</small>' : '') + '</button>';
      }).join('') + '</div><button type="button" class="lk-small" data-a="sheetclose">닫기</button></div>'; p.hidden = false;
    }
    function openPanel() {
      rec = loadRec(spec.id, ls); var s = suggest(rec.days, home, rule, count);
      var days = Object.keys(rec.days || {}).sort().slice(-7).map(function (k) { var d = rec.days[k]; return '<li><span>' + esc(k.slice(5)) + '</span><b>' + d.ind + ' / ' + d.n + '</b></li>'; }).join('') || '<li><span>아직 기록이 없어요</span></li>';
      var opt = function (k, v, label, on) { return '<button type="button" class="lk-opt' + (on ? ' on' : '') + '" data-set="' + k + '" data-v="' + v + '">' + label + '</button>'; };
      $('.lk-panel').innerHTML = '<div class="lk-box"><h3>선생님 설정 <small>이 기기에만 저장돼요 · 이름은 저장하지 않아요</small></h3>' +
        '<div class="lk-row"><b>처음 단계</b><div class="lk-grid sm">' + levels.map(function (l, i) { return '<button type="button" class="lk-lv' + (home === i + 1 ? ' on' : '') + '" data-set="level" data-v="' + (i + 1) + '"><span class="lk-lvi" aria-hidden="true">' + esc(l.icon || (i + 1)) + '</span><b>' + esc(l.name) + '</b></button>'; }).join('') + '</div></div>' +
        '<div class="lk-row"><b>도움</b>' + opt('hint', 'ladder', '전부→일부→없음', hintMode === 'ladder') + opt('hint', 'always', '늘 전부', hintMode === 'always') + opt('hint', 'min', '틀릴 때만', hintMode === 'min') + '</div>' +
        '<div class="lk-row"><b>통과하면</b>' + opt('auto', '0', '제안만 해요', !auto) + opt('auto', '1', '저절로 올려요', auto) + '</div>' +
        '<div class="lk-row"><b>최근 기록</b><ul class="lk-days">' + days + '</ul><small>도움 없이 맞힌 수 / 푼 수</small></div>' +
        (s ? '<div class="lk-row sug"><b>제안</b><span>' + (s === 'up' ? '잘하고 있어요 — ' + levels[home].name + '로 올려 볼까요?' : '어려워 보여요 — ' + levels[home - 2].name + '로 내려 볼까요?') + '</span>' + opt('level', s === 'up' ? home + 1 : home - 1, '바꾸기', false) + '</div>' : '') +
        '<div class="lk-foot"><button type="button" class="lk-small" data-a="resetrec">기록 지우기</button><button type="button" class="lk-small" data-a="sheetclose">닫기</button></div></div>';
      $('.lk-panel').hidden = false;
    }
    function closeSheets() { $('.lk-picker').hidden = true; $('.lk-panel').hidden = true; }
    function sheetOpen() { return !$('.lk-picker').hidden || !$('.lk-panel').hidden; }

    var gearTimer = 0;
    root.addEventListener('pointerdown', function (e) { if (e.target.closest('.lk-gear')) gearTimer = setTimeout(function () { gearTimer = 0; openPanel(); }, 700); });
    function stopGear() { if (gearTimer) { clearTimeout(gearTimer); gearTimer = 0; } }
    root.addEventListener('pointerup', stopGear); root.addEventListener('pointerleave', stopGear); root.addEventListener('pointercancel', stopGear);
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || !root.contains(b)) return;
      if (b.classList.contains('lk-card')) { pick(b.dataset.k, b); return; }
      var s = b.dataset.set, a = b.dataset.a;
      if (s) {
        if (s === 'level') { var n = clampLevel(b.dataset.v, count); if (n) { home = n; rec = loadRec(spec.id, ls); rec.level = n; saveRec(spec.id, rec, ls); st.level = n; st.seen[n] = 0; restart(); } }
        else if (s === 'hint') { hintMode = b.dataset.v; st.hs = { help: startHelp(hintMode), streak: 0, miss: 0 }; rec = loadRec(spec.id, ls); rec.hint = hintMode; saveRec(spec.id, rec, ls); openPanel(); }
        else if (s === 'auto') { auto = b.dataset.v === '1'; rec = loadRec(spec.id, ls); rec.auto = auto; saveRec(spec.id, rec, ls); openPanel(); }
        return;
      }
      if (a === 'close') close();
      else if (a === 'prev') { var p = neighbor(st.level, -1, count); if (p) goTo(p); }
      else if (a === 'next') { var nx = neighbor(st.level, 1, count); if (nx) goTo(nx); else { if (spec.onNext) { try { spec.onNext(); } catch (er) {} } close(); } }
      else if (a === 'pick') openPicker();
      else if (a === 'gopick') {   // spec.rememberPick: 고른 단계를 이 기기에 기억 → 다음에 열면 고르는 창 없이 바로 그 단계로(바꾸기는 아래 줄 「단계 바꾸기」)
        var gp = clampLevel(b.dataset.v, count);
        if (gp && spec.rememberPick) { home = gp; rec = loadRec(spec.id, ls); rec.level = gp; saveRec(spec.id, rec, ls); }
        goTo(b.dataset.v);
      }
      else if (a === 'sheetclose') closeSheets();
      else if (a === 'say') speak($('.lk-stim')._say);
      else if (a === 'replay') { st.seen[st.level] = 0; st.force = true; restart(); }
      else if (a === 'go') toTry();
      else if (a === 'again') again();
      else if (a === 'gear') { if (!gearTimer) setHead('선생님은 톱니를 꾹 눌러요'); }
      else if (a === 'resetrec') { var r = loadRec(spec.id, ls); delete r.days; saveRec(spec.id, r, ls); openPanel(); }
    });
    function onKey(e) { if (e.key === 'Escape') { if (sheetOpen()) closeSheets(); else close(); } }
    doc.addEventListener('keydown', onKey);
    function close() {
      if (st.closed) return; st.closed = true; clearTimers(); stopGear(); doc.removeEventListener('keydown', onKey);
      try { if (global.speechSynthesis && !spec.speak) global.speechSynthesis.cancel(); } catch (e) {}
      if (root.parentNode) root.parentNode.removeChild(root);
      if (spec.onClose) { try { spec.onClose(); } catch (e) {} }
    }
    // 폰 뒤로 가기 키 연동(back-nav.js 가 있을 때만; 없으면 건너뜀)
    try { if (global.JMBack && global.JMBack.register) global.JMBack.register({ root: root, up: function () { return sheetOpen() ? root.querySelector('[data-a="sheetclose"]') : null; }, close: function () { close(); } }); } catch (e) {}
    build();
    return { close: close, state: st, goTo: goTo, root: root };
  }

  var API = {
    create: create, open: open, flush: flush, KEY_PREFIX: KEY_PREFIX, DEFAULTS: DEFAULTS,
    bands: function () { return global.JMTempBands || null; },
    logic: { storageKey: storageKey, clampLevel: clampLevel, neighbor: neighbor, addResult: addResult, suggest: suggest, nextHelp: nextHelp, startHelp: startHelp, judge: judge, correctOption: correctOption, dateLine: dateLine, ymd: ymd, loadRec: loadRec, saveRec: saveRec }
  };
  global.JMLevelKit = API;
  if (typeof module === 'object' && module && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
