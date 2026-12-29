#!/usr/bin/env node
// 창고 한 판 만들기:   node tools/store/build.mjs program <빈 폴더> [--label 글자]
// 창고 첫머리 만들기:  node tools/store/build.mjs front <폴더> --now <커밋> --next <커밋> [--prev <커밋>] [--now-school <커밋>] [--prev-school <커밋>]
// 학교 집 만들기:      node tools/store/build.mjs house <학교 id> <빈 폴더> --store https://창고주소
// 원본 파일은 고치지 않아요.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../../weather/js/util.js';
import { TEMPLATES } from './scenes/draw.mjs';
import { sceneCard, sceneJson } from './scenes/scene.mjs';
import { HOUSES, MODELS, MODEL_PARTS, RINGS, movesFrom, urlOf } from './schools.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf('--' + k); return i >= 0 ? String(args.splice(i, 2)[1] || '') : ''; };
const die = (m) => { console.error(m); process.exit(1); };
const label = opt('label'), now = opt('now'), next = opt('next'), prev = opt('prev'), nowSchool = opt('now-school') || now, prevSchool = opt('prev-school') || prev || nowSchool, store = opt('store').replace(/\/+$/, '');
const mode = args.shift(), houseId = mode === 'house' ? args.shift() : '';
if (!['program', 'front', 'house'].includes(mode) || !args[0]) die('무엇을 어디에 만들지 적어 주세요(이 파일 맨 위 설명).');
const OUT = path.resolve(args[0]);
if (OUT === ROOT || ROOT.startsWith(OUT + path.sep)) die('저장소 폴더에는 만들 수 없어요: ' + OUT);
if (mode !== 'front' && fs.existsSync(OUT) && fs.readdirSync(OUT).length) die('빈 폴더여야 해요: ' + OUT);
fs.mkdirSync(OUT, { recursive: true });
const write = (f, s) => fs.writeFileSync(path.join(OUT, f), s);
const { esc } = globalThis.JMUtil;

if (mode === 'front') {
  if (![now, next, nowSchool, prevSchool].every((v) => /^[0-9a-f]{40}$/.test(v)) || (prev && !/^[0-9a-f]{40}$/.test(prev))) die('--now 와 --next 에 커밋 번호 40자를 적어 주세요.');
  write('ring.json', JSON.stringify({ v: 1, default: 'now', schools: RINGS }));
  write('version.json', JSON.stringify({ now, next, prev: prev || now, nowSchool, prevSchool }));
  write('_headers', [
    '/*',
    '  X-Robots-Tag: noindex',
    '  X-Content-Type-Options: nosniff',
    "  Content-Security-Policy: frame-ancestors 'self' https://*.pages.dev",
    '',
    '/ring.json',
    '  Access-Control-Allow-Origin: *',
    '  Cache-Control: no-cache',
    '',
    '/version.json',
    '  Cache-Control: no-cache',
    '',
    '/move.html',
    '  Cache-Control: no-cache',
    '',
    ...['now', 'now-school', 'next'].flatMap((r) => ['/' + r + '/weather/index.html', '  Cache-Control: no-cache', '']),
    ...[
      ['weather/js/*', 'public, max-age=604800'],
      ['weather/css/*', 'public, max-age=604800'],
      ['weather/fonts/*', 'public, max-age=604800'],
      ['weather/img/*', 'public, max-age=604800, stale-while-revalidate=2592000'],
      ['weather/schools/tpl/*', 'public, max-age=604800, stale-while-revalidate=2592000'],
      ['photos/*', 'public, max-age=604800, stale-while-revalidate=2592000'],
      ['photos_food/*', 'public, max-age=604800, stale-while-revalidate=2592000'],
      ['tray/photos_shared/*', 'public, max-age=604800, stale-while-revalidate=2592000'],
    ].flatMap(([p, c]) => ['now', 'now-school', 'next'].flatMap((r) => ['/' + r + '/' + p, '  Cache-Control: ' + c, ''])),
    ''
  ].join('\n'));
  // 새 집으로 옮길 때 설정을 꺼내고 넣는 쪽. 옮기기로 정한 집끼리만 말을 들어줘요
  const pairs = HOUSES.filter((h) => h.from).flatMap((h) => [urlOf(h), urlOf(HOUSES.find((o) => o.id === h.from))]);
  write('move.html', '<!doctype html><html lang="ko"><meta charset="utf-8"><title>설정 옮기기</title><script>' + fs.readFileSync(path.join(HERE, 'move.js'), 'utf8') + '</script><script>JMMove.store(' + JSON.stringify([...new Set(pairs)]) + ');</script></html>');
  // 이 파일이 있어야 없는 주소가 404 로 답해요. 없으면 클라우드플레어가 첫 화면을 200 으로 내줘서, 브라우저가 그것을 코드 파일로 알고 오래 기억해요
  write('404.html', '<!doctype html><html lang="ko"><meta charset="utf-8"><title>없는 주소</title><p style="font:22px sans-serif;padding:32px">없는 주소예요.</p></html>');
  write('index.html', '<!doctype html><html lang="ko"><meta charset="utf-8"><title>상황판 창고</title><p style="font:22px sans-serif;padding:32px">여기는 상황판 창고예요. 우리 학교 상황판 주소로 들어와 주세요.</p></html>');
  process.exit(0);
}
if (mode === 'house') {
  const c = structuredClone(HOUSES.find((h) => h.id === houseId));
  if (!c) die('설정 카드가 없는 학교예요: ' + houseId);
  const to = movesFrom(houseId), move = Object.keys(to).length ? { to } : c.from ? { from: [urlOf(HOUSES.find((h) => h.id === c.from))] } : null; // 새 주소로 옮기는 중인 집만
  if (c.as) c.id = c.as; for (const k of ['as', 'from', 'moves']) delete c[k];
  if (!/^https?:\/\/[a-z0-9.-]+(:\d+)?$/.test(store)) die('--store 에 창고 주소를 적어 주세요.');
  const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
  const TELL = c.open ? (/suggestBox:\s*\{[^\n]*?msgApiUrl:\s*'(https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec)'/.exec(fs.readFileSync(path.join(ROOT, 'weather/js/config.js'), 'utf8')) || [])[1] : ''; // 저장 소식을 받을 메시지함 서버(통합 관리와 같은 곳)
  if (c.open && !TELL) throw new Error('config.js 에서 메시지함 주소를 찾지 못했어요');
  if (c.open) c.servers.msgApiUrl = TELL; // 메시지함도 같은 곳으로(학교 표시를 붙여서)
  const kit = c.practice || c.open ? { models: MODEL_PARTS, pics: Object.fromEntries(Object.keys(TEMPLATES).map((k) => [k, sceneCard(k)])) } : null; // 학교 설정 창이 있는 집: 연습용 학교 · 여러 학교가 같이 쓰는 집
  const corev = crypto.createHash('sha256').update(fs.readFileSync(path.join(HERE, 'setup-core.js'))).digest('hex').slice(0, 8); // 규칙이 바뀌면 주소도 바뀌어서 옛 파일과 새 화면이 섞이지 않아요
  const movev = crypto.createHash('sha256').update(fs.readFileSync(path.join(HERE, 'move.js'))).digest('hex').slice(0, 8);
  // 앱 설치 정보: 여러 학교가 같이 쓰는 집은 학교마다 다르게(worker.js), 연습용 집은 파일 하나로
  fs.cpSync(path.join(HERE, 'icons'), path.join(OUT, 'icons'), { recursive: true });
  const marks = Object.keys(TEMPLATES).filter((k) => TEMPLATES[k].mark && fs.existsSync(path.join(HERE, 'icons', k + '-192.png')));
  const worker = c.open ? fs.readFileSync(path.join(HERE, 'worker.js'), 'utf8').replace('/*__LOOK__*/null', () => js({ icons: [c.model, ...marks], color: c.theme.accent, bg: c.theme.boardBg })) : '';
  const appv = worker && crypto.createHash('sha256').update(worker).digest('hex').slice(0, 8); // 만드는 규칙이 바뀌면 첫 화면도 달라져서 send.sh 가 알아봐요
  if (worker) { write('_worker.js', worker); write('_routes.json', JSON.stringify({ version: 1, include: ['/app.webmanifest'], exclude: [] })); }
  const fill = (f) => fs.readFileSync(path.join(HERE, f), 'utf8').replaceAll('{{title}}', () => esc(c.boardName)).replaceAll('{{name}}', () => esc(c.name)).replaceAll('{{color}}', () => esc(c.theme.accent)).replaceAll('{{bg}}', () => esc(c.theme.boardBg)).replaceAll('{{store}}', () => esc(store))
    .replace('{{core}}', () => (kit ? '<script src="setup-core.js?v={{corev}}"></script>\n' : '')).replaceAll('{{corev}}', () => corev).replace('{{move}}', () => (move && move.to ? '<button id="move" hidden>새 주소로 옮기기</button>' : '') + (move ? '<script src="move.js?v=' + movev + '"></script>' : '')).replace('/*__MOVE__*/null', () => js(move)).replace('/*__CARD__*/null', () => js(c)).replace('/*__KIT__*/null', () => js(kit)).replace('/*__APP__*/null', () => js({ v: appv, icons: marks, base: c.model })).replaceAll('{{model}}', () => c.model).replace("/*__TELL__*/''", () => js(c.open ? TELL : '')).replace('/*__REGIONS__*/null', () => fs.readFileSync(path.join(HERE, 'regions.json'), 'utf8').trim()).replace("/*__STORE__*/''", () => js(store)).replace("/*__RING__*/''", () => js(RINGS[houseId]));
  write('index.html', fill('house.html'));
  if (move) fs.copyFileSync(path.join(HERE, 'move.js'), path.join(OUT, 'move.js'));
  if (kit) { fs.mkdirSync(path.join(OUT, 'setup')); write('setup/index.html', fill('setup.html')); fs.copyFileSync(path.join(HERE, 'setup-core.js'), path.join(OUT, 'setup-core.js')); }
  write('_headers', [
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: no-referrer',
    '  Cache-Control: no-cache',
    '',
    '/icon.svg',
    '  Cache-Control: public, max-age=604800, stale-while-revalidate=2592000',
    '',
    '/setup-core.js',
    '  Cache-Control: public, max-age=3600, stale-while-revalidate=86400',
    ''
  ].join('\n'));
  if (!worker) write('manifest.webmanifest', JSON.stringify({ id: '/', name: c.boardName, short_name: c.short, lang: 'ko', start_url: '/', scope: '/', display: 'standalone', background_color: c.theme.boardBg, theme_color: c.theme.accent, icons: [192, 512].map((n) => ({ src: `icons/${c.model}-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })) }, null, 2));
  write('icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="36" fill="${c.theme.accent}"/><path d="M28 74L96 26l68 48z" fill="#fff"/><text x="96" y="146" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="64" fill="#fff">${MODELS[c.model].mark}</text></svg>`);
  console.log('학교 집을 만들었어요: ' + c.name + ' → ' + OUT);
  process.exit(0);
}

// 상황판이 쓰는 폴더만. 관리자 앱·허브·배봉초 자료·글자 짝꿍 단독 화면(저장 칸에 학교 구분이 없음)은 넣지 않아요.
const TAKE = ['index.html', 'photos.json', 'photos_adjust.json', 'photos_food.json', 'tray_bg.jpg', 'photos', 'photos_food', 'ws', 'vendor', 'weather', 'tray', 'calendar', 'timetable', 'special', 'hangul', 'services'];
const DROP = [/^weather\/(admin|notices-backend|mockup|devnotes|docs|test|tools|install|sw\.js)(\/|$)/, /^weather\/schools\/(baebong|index\.json)/, /baebong/, /jeongmuni\.png$/, /^hangul\/(index\.html|sw\.js)$/, /\/test(\/|$)/, /\.(md|py)$/];
// 창고는 정문이 아닌 학교만 써요(guard.js 가 정문을 막아요). 정문만의 말·그림은 원본을 두고 창고로 옮길 때만 바꿔요. 원본이 달라져 못 찾으면 멈춰요.
const PATCH = {
  // 「앱 설치」 창: 정문 마크·정문 안내 쪽 대신 그 학교 것으로 통째로 바꿔요
  'weather/js/app-install.js': [[/^[\s\S]*$/, () => fs.readFileSync(path.join(HERE, 'app-install.js'), 'utf8')]],
  // 학사일정: 새 학교는 미리 만든 파일이 없어 나이스에 수십 번 나눠 물어요. 그중 한 번 끊겼다고 모두 버리지 않게, 못 받은 것만 2초 뒤 한 번 더 물어요
  'weather/js/news.js': [["return timeout(fetch(u, { cache: 'no-store' }), 15000).then(", "var ask = function () { return timeout(fetch(u, { cache: 'no-store' }), 15000); };\n    return ask().catch(function () { return new Promise(function (ok) { setTimeout(ok, 2000); }).then(ask); }).then("]],
  'weather/js/tray-link.js': [["'<span>정이·무니를 누르고", "'<span>「메뉴」를 누르고"]],
  'weather/js/hangul-domains.js': [[/item\('정이', 'school'.*?item\('무니', 'school', \{.*?\}\),/s, ''], [/,\s*item\('서울정문학교', 'school', \{.*?\}\)/s, '']],
  // 처음 설정에서 종 시간을 확인한 학교에는 「시정표 확인하기」를 또 묻지 않아요
  'weather/js/bell-set.js': [["(!x.set ? 'none' :", "(!x.set ? (S.get('bell.checked', false) ? 'ok' : 'none') :"], ['saved: x.set ? x.set.at : 0', "saved: x.set ? x.set.at : S.get('bell.checkedAt', 0)"]],
  // 종 시간은 하나: 「학교 설정」(집)과 「시정표 설정」(상황판) 가운데 나중에 고친 것을 써요. 상황판 것이 새것이면 집에 알려서 「학교 설정」에도 적게 해요(house.html)
  'weather/js/school.js': [["try { return Core.cleanBellSet(JSON.parse((ls() && ls().getItem(BELLSET)) || 'null')); }", "try { var b = Core.cleanBellSet(JSON.parse((ls() && ls().getItem(BELLSET)) || 'null')); if (b && base.bell && base.bell.at >= b.at) return null; if (b && W.parent !== W && told !== b.at) { told = b.at; W.parent.postMessage({ type: 'jm-bell-set', set: b }, '*'); } return b; }"], ['function readBellSet() {', 'var told = 0; function readBellSet() {'],
    // 「우리 반」 명패가 노란 깃발인 학교(scene.layout.flag = [왼쪽, 위]): 그 학교에만 깃발 모양을 넣어요
    ["if (LY.hideGalleryDoor) css +=", () => 'if (LY.flag) css += "\\nhtml.jm-school-other #classPlate{left:" + (+LY.flag[0]) + "px;top:" + (+LY.flag[1]) + "px}" + ' + JSON.stringify('\n' + fs.readFileSync(path.join(HERE, 'flag-plate.css'), 'utf8')) + ';\n        if (LY.hideGalleryDoor) css +='],
    // 학급명패가 따로 있는 학교(scene.layout.sign = [왼쪽, 위] — 정애학교): 그 학교에만 그 모양을 넣어요
    ["if (LY.hideGalleryDoor) css +=", () => 'if (LY.sign) css += "\\nhtml.jm-school-other #classPlate{left:" + (+LY.sign[0]) + "px;top:" + (+LY.sign[1]) + "px}" + ' + JSON.stringify('\n' + fs.readFileSync(path.join(HERE, 'sign-plate.css'), 'utf8')) + ';\n        if (LY.hideGalleryDoor) css +=']],
  // 깃발·학급명패에는 정문 표지판 그림 대신 글씨로 반 이름을 써요
  'weather/js/class-plate.js': [['function useImage(src, fallbackHtml, nick) {', "function useImage(src, fallbackHtml, nick) {\n    if (global.JMSchool && (JMSchool.get('scene.layout.flag', false) || JMSchool.get('scene.layout.sign', false))) { if (btn.getAttribute('data-key') !== fallbackHtml) { btn.setAttribute('data-key', fallbackHtml); btn.innerHTML = fallbackHtml; } return; }"]],
  'weather/js/dayopen.js': [['그 시각에 정이·무니 위', '그 시각에 「메뉴」 위']],
  'timetable/js/sheets.js': [[/\$\{level === 'easy' \? `<img src="\$\{MASCOT\}"[^`]*` : ''\}/, '']],
  // 만든 사람·출처의 「서울정문학교」는 사실이라 그대로 둬요(school.js 가 이 학교 이름으로 바꾸지 못하게 안 보이는 글자를 넣어요)
  // 학교 설정에서 올린 마크(학교 카드의 scene.emblem)를 건물 동그라미에 보여 줘요. 밤에는 밤 그림을 써요
  'weather/js/env-engine.js': [["function V(u) { return global.APP_V ?", "function V(u) { return global.APP_V && !/^data:/.test(u) ?"], ["V(e.tinted.replace(", "V((ph === 'night' && e.night || e.tinted).replace("]],
  'weather/js/scene.js': [["function V(u) { return global.APP_V ?", "function V(u) { return global.APP_V && !/^data:/.test(u) ?"], ["V(e.tinted.replace(", "V((phase === 'night' && e.night || e.tinted).replace("]],
  'weather/js/app.js': [[/      A\.noSeason = true;\r?\n      return A;/, '      A.noSeason = true; if (SC.emblem) A.emblem = SC.emblem;\n      return A;'], [/'<h3>그림·글꼴<\/h3>[\s\S]*?제작: [^']*'/, (m) => m.replaceAll('서울정문학교', '서울정문\\u2060학교')]]
};
function patch(rel, s) {
  for (const [a, b] of PATCH[rel]) { const n = s.replace(a, b); if (n === s) throw new Error('창고로 옮길 때 바꿀 곳을 찾지 못했어요: ' + rel); s = n; }
  return s;
}
// 상황판 첫 화면의 js·css 묶기. 느린 인터넷에서는 크기보다 「개수」가 시간을 잡아먹어요(2026-12-26 교실 PC: 174개 12~26초, 360KB 한 개 0.6초).
// 파일마다 따로 돌리던 그대로 하나씩 돌려요(한 파일이 틀려도 다음 파일은 돌고, 오류에 파일 이름이 나와요). 정문·배봉초의 지금 주소는 묶지 않아요.
function runPack(list) {
  var D = document, at = D.currentScript;
  list.forEach(function (x) {
    var s = D.createElement('script');
    if (x[0]) { // 파일이 자기 주소(currentScript.src)를 읽는 곳이 있어서 원래 주소를 알려 줘요. 돌고 난 뒤에 붙이는 src 는 다시 받지 않아요
      var full = new URL(x[0], D.baseURI).href, get = s.getAttribute;
      Object.defineProperty(s, 'src', { configurable: true, value: full });
      s.getAttribute = function (k) { return k === 'src' ? x[0] : get.call(s, k); };
      s.text = x[1] + '\n//# sourceURL=' + full;
    } else s.text = x[1];
    at.parentNode.insertBefore(s, at);
    if (x[0]) { delete s.src; delete s.getAttribute; s.setAttribute('src', x[0]); }
  });
}
function packBoard(dir, v) {
  const file = path.join(dir, 'index.html');
  let html = fs.readFileSync(file, 'utf8'), from = 0, to = 0;
  const read = (u) => { from++; return fs.readFileSync(path.join(dir, u.split('?')[0]), 'utf8'); };
  const save = (name, body) => { to++; const f = `${name}-${crypto.createHash('sha256').update(body).digest('hex').slice(0, 10)}.${name.split('/')[0]}`; fs.writeFileSync(path.join(dir, f), body); return f + '?v=' + v; };
  // 모양(css): 적힌 순서대로 한 장. 어떤 코드는 「이 css 가 이미 있나」를 link 로 물어봐서, 받지 않는 이름표(rel=packed)를 남겨요
  const LINK = /<link rel="stylesheet" href="(css\/[^"\/]+)">/g, css = [...html.matchAll(LINK)].map((m) => m[1]);
  const sheet = save('css/pack', css.map((u) => { const s = read(u); if (/@import|@charset/.test(s)) throw new Error('묶을 수 없는 css: ' + u); return `/* ${u.split('?')[0]} */\n${s}\n`; }).join(''));
  let first = true;
  html = html.replace(LINK, (m, u) => { const mark = `<link rel="packed" href="${u}">`; if (!first) return mark; first = false; return `<link rel="stylesheet" href="${sheet}">${mark}`; });
  // 코드(js): 머리·본문·나중 묶음. 묶음은 그 구역의 마지막 자리에 둬요(앞의 태그가 모두 있는 뒤에 돌게). 모듈과 store.js 는 그대로예요
  const pack = (part, name) => {
    const TAG = /<script( src="([^"]+)")?>([\s\S]*?)<\/script>/g, all = [...part.matchAll(TAG)].filter((m) => m[2] !== '../store.js');
    if (all.length < 2) return part;
    const list = all.map((m) => (m[2] ? [m[2], read(m[2])] : ['', m[3]])), last = all.at(-1).index;
    const f = save('js/' + name, `(${runPack})(${JSON.stringify(list)});\n`);
    return part.replace(TAG, (m, a, u, b, i) => (u === '../store.js' ? m : i === last ? `<script src="${f}"></script>` : ''));
  };
  html = html.replace(/ charset="utf-8"><\/script>/g, '></script>');
  const cut = [html.indexOf('</head>'), html.indexOf('<template id="jmLate">'), html.indexOf('</template>', html.indexOf('<template id="jmLate">'))];
  if (cut.some((n) => n < 0) || cut[0] > cut[1]) throw new Error('상황판 화면의 구역을 찾지 못했어요');
  html = pack(html.slice(0, cut[0]), 'pack-head') + pack(html.slice(cut[0], cut[1]), 'pack-body') + pack(html.slice(cut[1], cut[2]), 'pack-late') + html.slice(cut[2]);
  fs.writeFileSync(file, html);
  return { from, to };
}
// 문지기(store.js)만 못 받으면(잠깐 끊긴 인터넷) 뒤의 코드가 「모르는 학교」로 잘못 알고 고장 신고를 보내요(2026-12-29 정애학교). 그 자리에서 한 번 더 받고,
// 그래도 없으면 나머지를 돌리지 않고 8초 뒤 다시 열어요. data-again 이 있어서 packBoard 가 묶지 않아요
const again = (at) => `<script data-again>window.JM_HOUSE||document.write('<scr'+'ipt src="${at}?again"></scr'+'ipt>')</script>`
  + `<script data-again>window.JM_HOUSE||(setTimeout(function(){location.reload()},8000),document.write('<body style="margin:0;height:100vh;display:grid;place-content:center;text-align:center;background:#f4f4f2;color:#17263a;font:26px/1.6 sans-serif"><p>인터넷이 잠깐 끊겼어요.<br>다시 열고 있어요…</p><plaintext style="display:none">'))</script>`;
const drop = (rel) => DROP.some((re) => re.test(rel));
let html = 0;
const guard = fs.readFileSync(path.join(HERE, 'guard.js'), 'utf8')
  .replace("/*__BUILD__*/''", () => JSON.stringify(label));

function copy(rel) {
  if (drop(rel)) return;
  const from = path.join(ROOT, rel), to = path.join(OUT, rel);
  if (fs.statSync(from).isDirectory()) { for (const n of fs.readdirSync(from).sort()) copy(rel + '/' + n); return; }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (PATCH[rel]) { fs.writeFileSync(to, patch(rel, fs.readFileSync(from, 'utf8'))); return; }
  if (!/\.html$/.test(rel)) { fs.copyFileSync(from, to); return; }
  let s = fs.readFileSync(from, 'utf8');
  s = s.replace(/<script src="[^"]*schools\/baebong\.js[^"]*"><\/script>/g, '');
  const at = '../'.repeat(rel.split('/').length - 1) + 'store.js', tag = '<script src="' + at + '"></script>' + again(at) + '<meta name="robots" content="noindex">';
  const n = s.replace(/<head[^>]*>\s*(<meta charset[^>]*>)?/i, (m) => m + tag);
  if (n === s) throw new Error('<head> 를 찾지 못했어요: ' + rel);
  fs.writeFileSync(to, n); html++;
}
TAKE.forEach(copy);
// 학교 그림 틀: 창고에 한 벌만 두고, 학교 카드가 어느 틀을 쓸지 골라요
for (const id of Object.keys(TEMPLATES)) {
  const dir = path.join(OUT, 'weather/schools/tpl', id); fs.mkdirSync(dir, { recursive: true });
  fs.cpSync(path.join(HERE, 'scenes/img', id), dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'scene.json'), JSON.stringify(sceneJson(id)));
}
fs.writeFileSync(path.join(OUT, 'store.js'), guard);

// 판 번호에 커밋을 붙여요. 상황판 번호(APP_V)를 안 올리고 보내도 교실 기기가 새 파일을 받고, 켜 둔 화면도 새 판을 알아봐요
const APP_V = /window\.APP_V = '([^']+)'/.exec(fs.readFileSync(path.join(OUT, 'weather/index.html'), 'utf8'))?.[1];
if (!APP_V) throw new Error('판 번호(APP_V)를 찾지 못했어요');
const STAMP = /^[\w-]+$/.test(label) ? APP_V + '-' + label : APP_V;
for (const n of fs.readdirSync(path.join(OUT, 'weather'), { recursive: true })) {
  if (!/\.(html|js|mjs|css)$/.test(n)) continue;
  const f = path.join(OUT, 'weather', n), s = fs.readFileSync(f, 'utf8');
  if (s.includes(APP_V)) fs.writeFileSync(f, s.replaceAll(APP_V, STAMP));
}
const small = packBoard(path.join(OUT, 'weather'), STAMP);
console.log(`상황판 첫 화면 파일을 ${small.from}개에서 ${small.to}개로 묶었어요`);
console.log(`창고 한 판을 만들었어요: 화면 ${html}개 → ${OUT}`);
