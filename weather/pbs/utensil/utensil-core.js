/* 숟가락/젓가락 나누기 — 순수 로직(브라우저·node 공용). 화면 코드는 utensil.js, 도구 표는 utensil.json. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JMUtensilCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var TOOLS = ['spoon', 'chopsticks', 'both'];

  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shuffle(arr, r) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // 표 검사: 모양이 틀리면 문제 목록(빈 배열이면 이상 없음)
  function validate(t) {
    var e = [];
    if (!t || t.v !== 1) e.push('v 는 1');
    if (!t || !t.labels || TOOLS.some(function (k) { return !t.labels[k]; })) e.push('labels 에 spoon·chopsticks·both');
    if (!t || !t.say || TOOLS.some(function (k) { return typeof t.say[k] !== 'string'; })) e.push('say 에 spoon·chopsticks·both');
    if (!t) return e;
    if (TOOLS.indexOf(t.default) < 0) e.push('default 는 spoon·chopsticks·both 중 하나');
    Object.keys(t.exact || {}).forEach(function (k) { if (TOOLS.indexOf(t.exact[k]) < 0) e.push('exact ' + k); });
    (t.rules || []).forEach(function (r, i) {
      if (TOOLS.indexOf(r.tool) < 0) e.push('rules[' + i + '].tool');
      if (!(Array.isArray(r.contains) && r.contains.length) && !(Array.isArray(r.endsWith) && r.endsWith.length)) e.push('rules[' + i + '] contains/endsWith 필요');
    });
    ['easy', 'normal', 'hard'].forEach(function (k) {
      var l = t.levels && t.levels[k];
      if (!l) { e.push('levels.' + k); return; }
      if (!(l.bins && l.bins.length >= 2 && l.bins.every(function (b) { return TOOLS.indexOf(b) >= 0; }))) e.push('levels.' + k + '.bins');
      if (!(l.count >= 0)) e.push('levels.' + k + '.count');
      if (['always', 'afterWrong', 'never'].indexOf(l.hint) < 0) e.push('levels.' + k + '.hint');
    });
    TOOLS.forEach(function (k) { if (!t.samples || !Array.isArray(t.samples[k]) || !t.samples[k].length) e.push('samples.' + k); });
    return e;
  }

  // 음식 이름 → spoon | chopsticks | both
  function toolOf(name, t) {
    if (t.exact && t.exact[name]) return t.exact[name];
    var rs = t.rules || [];
    for (var i = 0; i < rs.length; i++) {
      var r = rs[i];
      if (r.contains && r.contains.some(function (w) { return name.indexOf(w) >= 0; })) return r.tool;
      if (r.endsWith && r.endsWith.some(function (w) { return name.length >= w.length && name.slice(-w.length) === w; })) return r.tool;
    }
    return t.default;
  }

  // 그날 급식(밥·국·반찬) → 음식 이름 목록(우유 등 빼고, 중복 없이)
  function namesOfDay(day, t) {
    if (!day) return [];
    var a = [day.rice, day.soup].concat(day.small || []).filter(Boolean);
    var seen = {}, skip = (t && t.skip) || [];
    return a.filter(function (n) { if (seen[n] || skip.some(function (s) { return n.indexOf(s) === 0; })) return false; seen[n] = 1; return true; });
  }

  // 단계별 문제: items = [{name, tool, sample}] (섞인 차례), bins = 그 단계 칸
  function buildRound(levelKey, menuNames, t, rand) {
    var L = t.levels[levelKey], bins = L.bins.slice(), r = rand || Math.random;
    var all = (menuNames || []).map(function (n) { return { name: n, tool: toolOf(n, t), sample: false }; });
    var usable = all.filter(function (x) { return bins.indexOf(x.tool) >= 0; });
    var want = L.count > 0 ? L.count : Math.min(L.max || 8, Math.max(usable.length, 0));
    if (L.count === 0 && want < 4) want = Math.max(want, 6); // 메뉴가 거의 없으면 연습 음식으로 채움
    var chosen = [], used = {};
    function take(x) { if (x && !used[x.name]) { used[x.name] = 1; chosen.push(x); return true; } return false; }
    var menuPool = shuffle(usable, r);
    if (L.count === 0) { menuPool.slice(0, L.max || 8).forEach(take); }
    else { // 칸마다 하나씩 먼저, 나머지는 섞어서
      bins.forEach(function (b) { if (chosen.length < want) take(menuPool.find(function (x) { return x.tool === b && !used[x.name]; })); });
      menuPool.forEach(function (x) { if (chosen.length < want) take(x); });
    }
    // 쉬움·보통은 칸마다 하나는 있어야 해요: 없는 칸은 연습 음식으로 바꿔 넣음(넘치는 칸의 마지막 하나를 뺌)
    if (L.count > 0) bins.forEach(function (b) {
      if (chosen.some(function (x) { return x.tool === b; })) return;
      var cand = shuffle((t.samples[b] || []).filter(function (n) { return !used[n]; }), r)[0]; if (!cand) return;
      if (chosen.length >= want) {
        var c = {}; chosen.forEach(function (x) { c[x.tool] = (c[x.tool] || 0) + 1; });
        var big = bins.slice().sort(function (p, q) { return (c[q] || 0) - (c[p] || 0); })[0], idx = -1;
        chosen.forEach(function (x, i) { if (x.tool === big) idx = i; });
        if (idx < 0 || (c[big] || 0) < 2) return; delete used[chosen[idx].name]; chosen.splice(idx, 1);
      }
      take({ name: cand, tool: b, sample: true });
    });
    // 모자라면 연습 음식(그림 있는 이름)으로: 가장 적은 칸부터
    var guard = 0;
    while (chosen.length < want && guard++ < 50) {
      var count = {}; bins.forEach(function (b) { count[b] = 0; }); chosen.forEach(function (x) { if (count[x.tool] != null) count[x.tool]++; });
      var order = bins.slice().sort(function (a, b) { return count[a] - count[b] || (r() - 0.5); });
      var done = false;
      for (var i = 0; i < order.length && !done; i++) {
        var list = shuffle((t.samples[order[i]] || []).filter(function (n) { return !used[n]; }), r);
        if (list.length) { take({ name: list[0], tool: toolOf(list[0], t) === order[i] ? order[i] : order[i], sample: true }); done = true; }
      }
      if (!done) break;
    }
    // 연습 음식은 표에서 칸이 바뀌었을 수 있으니 실제 표 값을 따름(칸 밖이면 뺌)
    chosen = chosen.filter(function (x) { return bins.indexOf(x.tool) >= 0; });
    return { level: levelKey, bins: bins, items: shuffle(chosen, r), usedSamples: chosen.some(function (x) { return x.sample; }) };
  }

  // 한 판 진행 상태
  function createGame(round, t) {
    var L = t.levels[round.level], g = { round: round, placed: {}, wrong: {}, hints: 0, taps: 0, total: round.items.length, doneCount: 0, wrongTotal: 0 };
    function item(name) { return round.items.find(function (x) { return x.name === name; }); }
    g.hintFor = function (name) { // 이 음식에 정답 칸을 반짝일까
      var it = item(name); if (!it || g.placed[name]) return null;
      if (L.hint === 'always') return it.tool;
      if (L.hint === 'afterWrong' && (g.wrong[name] || 0) >= (L.afterWrong || 2)) return it.tool;
      return null;
    };
    g.attempt = function (name, bin) {
      var it = item(name); if (!it || g.placed[name] || round.bins.indexOf(bin) < 0) return { ok: false, ignored: true };
      if (it.tool === bin) { g.placed[name] = bin; g.doneCount++; return { ok: true, tool: it.tool, done: g.doneCount === g.total }; }
      g.wrong[name] = (g.wrong[name] || 0) + 1; g.wrongTotal++;
      var h = g.hintFor(name); if (h) g.hints++;
      return { ok: false, wrong: g.wrong[name], hint: h, tool: it.tool };
    };
    return g;
  }

  return { TOOLS: TOOLS, rng: rng, shuffle: shuffle, validate: validate, toolOf: toolOf, namesOfDay: namesOfDay, buildRound: buildRound, createGame: createGame };
});
