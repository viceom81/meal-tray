/*
 * help.js — 「글자 짝꿍」 도움(촉구) 정도: 선생님이 골라요. 상황판 창(hangul-embed.js)과 단독 앱(app.js)이 같이 써요.
 * ------------------------------------------------------------------
 * help = { ghost, when, dim, say, wrong, tiles } — 이 기기 'hangul-v2.settings' 의 help 칸에 저장(기다리는 시간은 예전 그대로 hintSec)
 *   ghost 'auto' 수준대로(① 따라만 비쳐요) · 'on' 늘 비쳐요 · 'off' 안 비쳐요(낱말 글도 가려요)
 *   when  맞는 조각 반짝이기: 'now' 바로 · 'wait' hintSec 초 기다린 뒤 · 'off' 안 함
 *   dim   다른 조각 흐리게(바로일 때는 같이, 기다릴 때는 3.5초 더 뒤) · say 반짝일 때 소리로도 알려 주기
 *   wrong 틀린 조각을 이만큼 누르면 바로 도와주기(0 = 안 함) · tiles 고를 조각 수(원터치에서만)
 * 정하지 않았으면 「보통」 = 예전과 똑같이 움직여요.
 */
(function (global) {
  'use strict';
  const PRESETS = {
    much: { name: '많이', tip: '답을 바로 보여 줘요', help: { ghost: 'on', when: 'now', dim: true, say: true, wrong: 1, tiles: 2 } },
    normal: { name: '보통', tip: '기다렸다가 도와줘요', help: { ghost: 'auto', when: 'wait', dim: true, say: false, wrong: 0, tiles: 4 }, sec: 6 },
    little: { name: '조금', tip: '오래 기다려요', help: { ghost: 'off', when: 'wait', dim: false, say: false, wrong: 0, tiles: 4 }, sec: 12 },
    none: { name: '없음', tip: '혼자 해요', help: { ghost: 'off', when: 'off', dim: false, say: false, wrong: 0, tiles: 4 } }
  };
  const SEC_MIN = 3, SEC_MAX = 20;
  const pick = (v, list, d) => list.indexOf(v) >= 0 ? v : d;
  /** 저장값 → 바른 값만(모르는 값은 「보통」) */
  function clean(h) {
    const n = PRESETS.normal.help;
    h = h && typeof h === 'object' && !Array.isArray(h) ? h : {};
    return { ghost: pick(h.ghost, ['auto', 'on', 'off'], n.ghost), when: pick(h.when, ['now', 'wait', 'off'], n.when), dim: typeof h.dim === 'boolean' ? h.dim : n.dim,
      say: typeof h.say === 'boolean' ? h.say : n.say, wrong: pick(h.wrong, [0, 1, 2, 3], n.wrong), tiles: pick(h.tiles, [2, 3, 4], n.tiles) };
  }
  const clampSec = v => { v = Math.round(+v); return v ? Math.max(SEC_MIN, Math.min(SEC_MAX, v)) : 6; };
  /** 지금 설정이 어느 묶음과 같은지('' = 직접 고름) */
  function presetOf(h, sec) {
    h = clean(h);
    return Object.keys(PRESETS).find(k => { const p = PRESETS[k]; return Object.keys(p.help).every(x => p.help[x] === h[x]) && (!p.sec || k === 'normal' || p.sec === clampSec(sec)); }) || '';
  }
  const ghostOn = (h, level) => { h = clean(h); return h.ghost === 'auto' ? level === 1 : h.ghost === 'on'; };
  /** 언제 도울지(밀리초, null = 안 함). 틀린 횟수가 차면 바로 */
  function plan(h, sec, wrongs) {
    h = clean(h);
    const now = h.when === 'now' || (h.wrong > 0 && wrongs >= h.wrong);
    if (!now && h.when === 'off') return { glow: null, dim: null, say: false };
    const glow = now ? 0 : Math.max(SEC_MIN, +sec || 6) * 1000;
    return { glow, dim: h.dim ? (now ? 0 : glow + 3500) : null, say: h.say };
  }
  /** 지금 설정을 한 줄로 */
  function sentence(h, sec) {
    h = clean(h);
    const a = [];
    a.push(h.when === 'off' ? '맞는 조각을 알려 주지 않아요' : h.when === 'now' ? '맞는 조각이 바로 반짝여요' : clampSec(sec) + '초 기다린 뒤 맞는 조각이 반짝여요');
    if (h.wrong) a.push(h.wrong + '번 틀리면 바로 도와줘요');
    return a.join(' · ');
  }

  const ROWS = [
    ['ghost', '빈칸에 글자 비추기', [['auto', '수준대로'], ['on', '늘 비춰요'], ['off', '안 비춰요']]],
    ['when', '맞는 조각 반짝이기', [['now', '바로'], ['wait', '기다린 뒤'], ['off', '안 해요']]],
    ['sec', '기다리는 시간', null],
    ['dim', '다른 조각 흐리게', [[true, '흐리게'], [false, '그대로']]],
    ['say', '소리로도 알려 주기', [[true, '알려 줘요'], [false, '안 해요']]],
    ['wrong', '틀리면 바로 돕기', [[0, '안 해요'], [1, '1번'], [2, '2번'], [3, '3번']]],
    ['tiles', '고를 조각 수', [[2, '2개'], [3, '3개'], [4, '4개']]]
  ];
  /** 고르는 판을 host 에 그려요. opt = { help, sec, onChange(help, sec) } */
  function panel(host, opt) {
    let h = clean(opt.help), sec = clampSec(opt.sec);
    function draw() {
      const on = presetOf(h, sec);
      host.innerHTML = `<div class="hp-presets" role="group" aria-label="도움 정도">${Object.keys(PRESETS).map(k =>
        `<button type="button" class="hp-preset${k === on ? ' active' : ''}" data-hp-preset="${k}" aria-pressed="${k === on}"><b>${PRESETS[k].name}</b><small>${PRESETS[k].tip}</small></button>`).join('')}</div>
        <p class="hp-now" role="status">${on ? '' : '직접 고름 · '}${sentence(h, sec)}</p>
        <div class="hp-rows">${ROWS.map(([key, name, opts]) => {
          const off = (key === 'sec' && h.when !== 'wait') || (['dim', 'say'].indexOf(key) >= 0 && h.when === 'off' && !h.wrong);
          return `<div class="hp-row${off ? ' off' : ''}"><span class="hp-name">${name}</span><div class="hp-opts" role="group" aria-label="${name}">${opts
            ? opts.map(([v, t]) => `<button type="button" class="hp-opt${h[key] === v ? ' active' : ''}" data-hp="${key}" data-v='${JSON.stringify(v)}' aria-pressed="${h[key] === v}"${off ? ' disabled' : ''}>${t}</button>`).join('')
            : `<button type="button" class="hp-opt" data-hp-sec="-1" aria-label="1초 줄이기"${off ? ' disabled' : ''}>−</button><output class="hp-sec">${sec}초</output><button type="button" class="hp-opt" data-hp-sec="1" aria-label="1초 늘리기"${off ? ' disabled' : ''}>＋</button>`}</div></div>`;
        }).join('')}</div>`;
    }
    host.onclick = e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      let focus = '';
      if (b.dataset.hpPreset) { const p = PRESETS[b.dataset.hpPreset]; h = clean(p.help); if (p.sec) sec = p.sec; focus = `[data-hp-preset="${b.dataset.hpPreset}"]`; }
      else if (b.dataset.hpSec) { sec = clampSec(sec + (+b.dataset.hpSec)); focus = `[data-hp-sec="${b.dataset.hpSec}"]`; }
      else if (b.dataset.hp) { h = clean(Object.assign({}, h, { [b.dataset.hp]: JSON.parse(b.dataset.v) })); focus = `[data-hp="${b.dataset.hp}"][data-v='${b.dataset.v}']`; }
      else return;
      draw();
      const f = host.querySelector(focus); if (f) f.focus();
      if (opt.onChange) opt.onChange(h, sec);
    };
    draw();
  }
  global.HangulHelp = { PRESETS, clean, clampSec, presetOf, ghostOn, plan, sentence, panel };
})(typeof window !== 'undefined' ? window : globalThis);
