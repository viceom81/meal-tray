/* 미리 생각해요(Step2) — 순수 로직(브라우저·node 공용). 음식→도구 표는 utensil 의 JMUtensilCore·utensil.json 을 그대로 써요. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../utensil/utensil-core.js'));
  else root.JMThinkCore = factory(root.JMUtensilCore);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  var TOOLS = U.TOOLS;

  function validate(th) {
    var e = [];
    if (!th || th.v !== 1) e.push('v 는 1');
    if (!th) return e;
    ['ask', 'askMeal', 'thinkBtn'].forEach(function (k) { if (typeof th[k] !== 'string' || !th[k]) e.push(k); });
    ['mealLabels', 'mealSay'].forEach(function (k) { if (!th[k] || TOOLS.some(function (t) { return typeof th[k][t] !== 'string' || !th[k][t]; })) e.push(k + ' 에 spoon·chopsticks·both'); });
    ['easy', 'normal', 'hard'].forEach(function (k) {
      var l = th.levels && th.levels[k];
      if (!l) { e.push('levels.' + k); return; }
      if (!(l.bins && l.bins.length >= 2 && l.bins.every(function (b) { return TOOLS.indexOf(b) >= 0; }))) e.push('levels.' + k + '.bins');
      if (!(l.count >= 0)) e.push('levels.' + k + '.count');
      if (!(l.afterWrong >= 1)) e.push('levels.' + k + '.afterWrong');
      if (l.meal && !(th.levels[k].mealAfterWrong >= 1)) e.push('levels.' + k + '.mealAfterWrong');
    });
    return e;
  }

  // 한 끼 전체에서 쓸 도구: 숟가락·젓가락이 다 나오거나 「둘 다」 음식이 있으면 both
  function mealAnswer(items) {
    var s = {}; (items || []).forEach(function (x) { s[x.tool] = 1; });
    if (s.both || (s.spoon && s.chopsticks)) return 'both';
    return s.spoon ? 'spoon' : s.chopsticks ? 'chopsticks' : 'both';
  }

  // 한 판 계획: steps = [ {kind:'meal', answer, choices} ] (어려움만) + [ {kind:'food', name, tool, sample, choices} ... ]
  function buildPlan(levelKey, menuNames, T, th, rand) {
    var L = th.levels[levelKey], lv = {};
    Object.keys(th.levels).forEach(function (k) { var x = th.levels[k]; lv[k] = { label: x.label, count: x.count, max: x.max, bins: x.bins, hint: 'never' }; });
    var round = U.buildRound(levelKey, menuNames, Object.assign({}, T, { levels: lv }), rand);
    var steps = [];
    if (L.meal) steps.push({ kind: 'meal', answer: mealAnswer(round.items), choices: TOOLS.slice(), foods: round.items.map(function (x) { return x.name; }) });
    round.items.forEach(function (it) { steps.push({ kind: 'food', name: it.name, tool: it.tool, sample: it.sample, choices: round.bins.slice() }); });
    return { level: levelKey, steps: steps, bins: round.bins, usedSamples: round.usedSamples, foods: round.items.map(function (x) { return x.name; }) };
  }

  function createThink(plan, th) {
    var L = th.levels[plan.level], g = { plan: plan, idx: 0, total: plan.steps.length, wrong: {}, wrongTotal: 0, hints: 0, okCount: 0, firstTry: 0, answered: false };
    g.current = function () { return g.idx < g.total ? plan.steps[g.idx] : null; };
    function answerOf(s) { return s.kind === 'meal' ? s.answer : s.tool; }
    g.limit = function (s) { return s.kind === 'meal' ? (L.mealAfterWrong || L.afterWrong) : L.afterWrong; };
    g.hintNow = function () { var s = g.current(); return s && !g.answered && (g.wrong[g.idx] || 0) >= g.limit(s) ? answerOf(s) : null; };
    g.attempt = function (choice) {
      var s = g.current(); if (!s || g.answered || s.choices.indexOf(choice) < 0) return { ignored: true };
      if (choice === answerOf(s)) { g.answered = true; g.okCount++; if (!g.wrong[g.idx]) g.firstTry++; return { ok: true, tool: choice, last: g.idx === g.total - 1, kind: s.kind }; }
      g.wrong[g.idx] = (g.wrong[g.idx] || 0) + 1; g.wrongTotal++;
      var h = g.hintNow(); if (h) g.hints++;
      return { ok: false, wrong: g.wrong[g.idx], hint: h };
    };
    g.next = function () { if (!g.answered) return false; g.idx++; g.answered = false; return g.idx < g.total; };
    return g;
  }

  return { validate: validate, mealAnswer: mealAnswer, buildPlan: buildPlan, createThink: createThink };
});
