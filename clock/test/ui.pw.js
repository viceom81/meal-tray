// 화면 시험: node clock/test/ui.pw.js [core|act|phone|all] [출력폴더]   (playwright 가 있어야 해요)
// 에이랩과 같은 격리 창(sandbox allow-scripts allow-modals, 같은 CSP, srcdoc) 안에서 사람처럼 눌러 끝까지 해 봐요.
//  core : 6차시 × 쉬움·보통·어려움 × 도움 많이·조금·혼자
//  act  : 활동 전부 × 도움 많이·조금·혼자(힌트로 반짝이는 것을 눌러요)
//  phone: 폰 크기에서 활동을 한 번씩, 가로 넘침 확인
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const args = process.argv.slice(2), PARTS = ['core', 'act', 'phone'];
const part0 = PARTS.includes(args[0]) || args[0] === 'all' ? args[0] : 'all', OUT = args[1] || '/tmp/clock_shots', ONLY = new RegExp(args[2] || '.');
fs.mkdirSync(OUT, { recursive: true });
const END = 'renderHome();\n})();';
let html = fs.readFileSync(path.join(__dirname, '..', 'clock.html'), 'utf8');
if (html.split(END).length !== 2) throw Error('시험 연결 자리가 바뀌었어요');
html = html.replace(END, () => 'window.__t={S:S,A:A,ACTS:ACTS,L:L,startAct:startAct,goItem:goItem};' + END);
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; frame-src 'none'; base-uri 'none'";
const SRC = `<meta http-equiv="Content-Security-Policy" content="${CSP}">` + html;
const HOST = '<!doctype html><html><body style="margin:0"><iframe id="f" sandbox="allow-scripts allow-modals" style="border:0;width:100vw;height:100vh"></iframe></body></html>';
let passed = 0; const fails = [], errs = [];
function check(ok, msg) { if (ok) passed++; else { fails.push(msg); console.log('FAIL', msg); } }

// 지금 문제를 맞게 풀어요. 「눌러야 할 단추」를 실제로 눌러요.
const solveCore = ()=>{const S=__t.S,q=S.round[S.qi],b=(a,v)=>document.querySelector('[data-act="'+a+'"]'+(v==null?'':'[data-v="'+v+'"]'));
 if(q.options||q.type==='dir'){const o=[...document.querySelectorAll('.opt')].find(e=>e.dataset.v===q.answer);if(!o)return 'no-opt';o.click();return 'ok';}
 if(q.type==='tapHand'){document.querySelector('[data-hand='+q.which+']').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));document.querySelector('[data-hand='+q.which+']')?.dispatchEvent(new MouseEvent('click',{bubbles:true}));return 'ok';}
 if(q.type==='pair'){q.pairs.forEach((p,i)=>{document.querySelector('[data-act=pl][data-i="'+i+'"]').click();document.querySelector('[data-act=pr][data-j="'+q.right.indexOf(i)+'"]').click();});return 'ok';}
 if(q.type==='set'){let n=0;while(S.cur.m!==q.m&&n++<70){const d=(q.m-S.cur.m+60)%60;const c=[...document.querySelectorAll('[data-act=adjM]')].map(e=>+e.dataset.v).filter(v=>v>0&&v<=d).sort((x,y)=>y-x)[0];if(!c)return 'no-adjM '+d;b('adjM',c).click();}
   while(S.cur.h!==q.h&&n++<90)document.querySelectorAll('[data-act=adjH]')[document.querySelectorAll('[data-act=adjH]').length-1].click();b('submit').click();return 'ok';}
 if(q.type==='write'){b('wh',q.h).click();if(q.pad==='one'){b('wt',Math.floor(q.m/10)).click();b('wo',q.m%10).click();}else b('wm',q.m).click();b('submit').click();return 'ok';}
 return 'unknown '+q.type;};
// 활동에서 다음에 누를 것 하나를 눌러요.
const stepAct = ()=>{const vis=e=>!e.disabled&&e.getClientRects().length,q=s=>[...document.querySelectorAll('#stg '+s)].filter(vis),A=__t.A;
 if(q('.dialbox [data-k=ok]')[0]){A.hint&&A.hint();return 'dial';}
 if(document.querySelector('#stg .plan')){const p=q('.prow button:not([disabled])')[0];p&&p.click();return 'plan';}
 if(document.querySelector('#stg .beat')){(q('.lit')[0]||q('.beat button')[0]).click();return 'beat';}
 if(A.hint)A.hint();
 const g=q('.hintring:not(.sel):not(.ok)')[0]||q('.glow')[0];
 if(g){g.dispatchEvent(new MouseEvent('click',{bubbles:true}));return 'glow';}
 if(q('.sel')[0])return 'sel';
 const c=q('.cho:not(.right):not(.tried)')[0]||q('button:not(.gone)')[0]||q('.bigsky')[0];if(c){c.click();return 'btn';}return 'none';};
const goalTime = () => { const g = document.querySelector('#stg [data-part=ghostLayer]'); if (!g || !g.children.length) return null; const a = [...g.children].map(e => +e.getAttribute('transform').match(/\(([-\d.]+)/)[1]), m = Math.round(a[1] / 6) % 60; return [Math.round((a[0] - m / 2) / 30) % 12 || 12, m]; };
const nowTime = () => { const v = document.querySelector('#stg svg.clock'), f = x => +v.querySelector('[data-part=' + x + ']').getAttribute('transform').match(/\(([-\d.]+)/)[1], m = Math.round(f('mHand') / 6) % 60; return [(Math.round((f('hHand') - m / 2) / 30) + 12) % 12 || 12, m]; };

async function dial(fr) {
  const goal = await fr.evaluate(goalTime);
  for (let n = 0; n < 30; n++) {
    const now = await fr.evaluate(nowTime);
    if (!goal) { if (n > 1) break; await fr.click('#stg .dialbox [data-k=h]'); }
    else if (now[1] !== goal[1]) await fr.click('#stg .dialbox [data-k=m]');
    else if (now[0] !== goal[0]) await fr.click('#stg .dialbox [data-k=h]');
    else break;
  }
  await fr.click('#stg .dialbox [data-k=ok]');
}
// 손으로 끌어야 하는 두 활동(해 옮기기, 해시계)
async function drag(pg, fr, id, h) {
  if (h !== 1 || (id !== 'a31' && id !== 'a32')) return;
  const b = await fr.locator(id === 'a31' ? '#sk' : '#sd').boundingBox(), y = b.y + b.height / 2, m = pg.mouse;
  if (id === 'a32') { await m.move(b.x + 5, y); await m.down(); await m.move(b.x + b.width - 5, y, { steps: 90 }); await m.up(); return; }
  const q = await fr.innerText('#aq'), v = q.includes('아침') ? 7 : q.includes('12시') ? 12 : 18, z = Math.max(b.width / 400, b.height / 200);
  await m.move(b.x + b.width / 2, y); await m.down(); await m.move(b.x + b.width / 2 + (30 + (v - 6.3) / 12.4 * 340 - 200) * z, y, { steps: 4 }); await m.up();
  await fr.click('#go');
}
async function adv(pg, ms) { for (let t = 0; t < ms; t += 250) await pg.clock.runFor(250); }

async function playAct(pg, fr, id, h, tag) {
  await fr.evaluate(([a, h]) => { const S = __t.S; S.level = 'easy'; S.help = h; S.voice = false; __t.startAct(a); }, [id, h]);
  const name = `${tag} ${id} 도움${h}`;
  for (let n = 0; n < 170; n++) {
    const st = await fr.evaluate(() => ({ s: __t.S.screen, d: __t.A.done, i: __t.A.i }));
    if (st.s === 'actend') { passed++; return; }
    if (st.d) { if (st.i === 0) await pg.screenshot({ path: `${OUT}/${tag}_${id}_${h}.png` }); await fr.click('#nextBtn'); continue; }
    if (n === 0) check(!await fr.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2), name + ' 가로 넘침');
    if (await fr.evaluate(stepAct) === 'dial') await dial(fr);
    if (!await fr.evaluate(() => __t.A.done)) await drag(pg, fr, id, h);
    await adv(pg, id === 'a35' || id === 'a39' ? 6000 : 1500);
  }
  check(false, name + ' 끝까지 못 감: ' + await fr.innerText('#aq'));
}
async function core(pg, fr) {
  for (const lv of ['easy', 'normal', 'hard']) for (const h of [2, 1, 0]) for (let u = 1; u <= 6; u++) {
    const name = `${lv} ${u}차시 도움${h}`;
    await fr.evaluate(([l, h, u]) => { const S = __t.S; S.level = l; S.help = h; S.voice = false; __t.goItem('u' + u); }, [lv, h, u]);
    await fr.click('[data-act=start]');
    const n = await fr.evaluate(() => __t.S.round.length); let i = 0;
    for (; i < n; i++) {
      if (i === 0) { // 먼저 틀려 봐요: 벌이 없고 도움말이 나와야 해요
        const w = await fr.evaluate(() => { const q = __t.S.round[0]; if (!q.options) return true; [...document.querySelectorAll('.opt')].find(e => e.dataset.v !== q.answer).click(); return document.querySelector('.mascot-bar').className.includes('hint'); });
        check(w, name + ' 틀렸을 때 도움말'); await pg.screenshot({ path: `${OUT}/pc_${lv}_u${u}_${h}.png` });
      }
      const r = await fr.evaluate(solveCore), ok = r === 'ok' && await fr.evaluate(() => !!__t.S.answered);
      check(ok, `${name} ${i + 1}번 문제 (${r})`); if (!ok) break;
      await adv(pg, 500); await fr.click('#nextBtn'); await adv(pg, 250);
    }
    if (i === n) check(/참 잘했어요/.test(await fr.innerText('#app')), name + ' 끝 화면');
  }
}
(async () => {
  const b = await chromium.launch();
  for (const part of part0 === 'all' ? PARTS : [part0]) {
    const pg = await (await b.newContext({ viewport: part === 'phone' ? { width: 390, height: 844 } : { width: 1280, height: 720 } })).newPage();
    pg.on('console', m => m.type() === 'error' && errs.push(m.text())); pg.on('pageerror', e => errs.push('pageerror ' + e.message));
    await pg.clock.install(); await pg.setContent(HOST);
    await pg.evaluate(s => { document.getElementById('f').srcdoc = s; }, SRC);
    const fr = await (await pg.waitForSelector('#f')).contentFrame(); await fr.waitForSelector('.lv-card');
    const ids = (await fr.evaluate(() => Object.keys(__t.ACTS))).filter(x => ONLY.test(x));
    if (part === 'core') await core(pg, fr);
    else for (const id of ids) for (const h of part === 'act' ? [2, 1, 0] : [1]) await playAct(pg, fr, id, h, part === 'act' ? 'pc' : 'phone');
    await pg.close();
  }
  check(!errs.length, '화면 오류 ' + errs.slice(0, 3)); await b.close();
  console.log(`${part0}: 통과 ${passed} · 실패 ${fails.length}`); process.exit(fails.length ? 1 : 0);
})();
