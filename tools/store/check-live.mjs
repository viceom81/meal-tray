#!/usr/bin/env node
// 올린 창고가 진짜로 열리는지 확인해요: node tools/store/check-live.mjs https://창고주소 --now <커밋> --next <커밋> --now-school <커밋>
// 새 판 번호가 보일 때까지 기다렸다가, 세 판의 상황판 첫 화면이 부르는 js·css 를 모두 받아 봐요.
import { pathToFileURL } from 'node:url';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export function filesOf(html, page) { // 첫 화면이 부르는 파일들(모듈 주소표 포함). 판 번호 없는 그림·아이콘은 빼요
  const out = new Set();
  for (const m of html.matchAll(/<script[^>]*? src="([^"]+)"|<link rel="stylesheet" href="([^"]+)"|":"(\.\/js\/[^"]+)"/g)) out.add(new URL(m[1] || m[2] || m[3], page).href);
  return [...out];
}
export async function look(store, want, { get = fetch, tries = 20, gap = 3000 } = {}) {
  const ask = (u) => get(u, { cache: 'no-store', signal: AbortSignal.timeout(20000) });
  let bad = [];
  for (let i = 0; i < tries; i++) { // 새 판이 퍼지는 데 몇 초 걸려요
    if (i) await sleep(gap);
    bad = [];
    try {
      const v = await (await ask(`${store}/version.json?t=${Date.now()}`)).json();
      if (v.now !== want.now || v.next !== want.next || v.nowSchool !== want.nowSchool) { bad.push('version.json 이 아직 옛 판이에요'); continue; }
      const gone = await ask(`${store}/next/weather/js/no-such-file-${Date.now()}.js`);
      if (gone.status !== 404) bad.push('없는 파일이 404 가 아니라 ' + gone.status);
      for (const ring of ['now', 'now-school', 'next']) {
        const page = `${store}/${ring}/weather/`, r = await ask(page), html = await r.text();
        if (!r.ok || !html.includes('store.js')) { bad.push(`${ring}: 첫 화면 ${r.status}`); continue; }
        await Promise.all(filesOf(html, page).map(async (u) => {
          const f = await ask(u), type = f.headers.get('content-type') || ''; await f.arrayBuffer();
          if (!f.ok || !/javascript|css/.test(type)) bad.push(`${u} → ${f.status} ${type}`);
        }));
      }
    } catch (e) { bad.push(String(e)); }
    if (!bad.length) return [];
  }
  return bad;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2), opt = (k) => a[a.indexOf('--' + k) + 1], bad = await look(a[0], { now: opt('now'), next: opt('next'), nowSchool: opt('now-school') });
  if (bad.length) { console.error('::error::올렸지만 제대로 열리지 않아요. ' + bad.slice(0, 5).join(' · ')); process.exit(1); }
  console.log('올라간 상황판을 열어 확인했어요');
}
