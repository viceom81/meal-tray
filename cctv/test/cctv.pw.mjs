// CCTV 페이지 화면 시험 — 가짜 ITS 응답으로 확인해요(진짜 ITS·지도 그림 서버에는 연결하지 않아요).
// 실행: node cctv/test/cctv.pw.mjs   (저장소 맨 위에서)
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((q, s) => {
  const p = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  const f = fs.existsSync(p) && fs.statSync(p).isDirectory() ? path.join(p, 'index.html') : p;
  if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
}).listen(0);
const base = `http://127.0.0.1:${srv.address().port}/cctv/`;
let fails = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fails++; };

const FAKE = { response: { coordtype: 1, data: [
  { cctvname: '먼 곳 CCTV', cctvurl: 'https://example.test/far/playlist.m3u8', cctvformat: 'HLS', coordx: '126.9600', coordy: '37.4800' },
  { cctvname: '가까운 CCTV', cctvurl: 'https://example.test/near/playlist.m3u8', cctvformat: 'HLS', coordx: '126.9200', coordy: '37.4630' },
  { cctvname: '옛 주소 CCTV', cctvurl: 'http://example.test/old.m3u8', cctvformat: 'HLS', coordx: '126.9300', coordy: '37.4700' }
] } };

const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1280, height: 860 } });
const errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
await pg.route(/tile\.openstreetmap\.org/, (r) => r.fulfill({ status: 204, body: '' }));
let itsCalls = 0, mode = 'ok';
await pg.route(/openapi\.its\.go\.kr/, (r) => {
  itsCalls++;
  if (mode === 'cors') return r.abort();
  r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(FAKE) });
});
await pg.route(/example\.test/, (r) => r.fulfill({ status: 404, body: '' }));

await pg.goto(base);
ok((await pg.textContent('#schoolName')) === '서울정문학교', '기본 학교는 정문');
ok(/난향3길 31 · 학교를 중심/.test(await pg.textContent('#sub')), '학교 주소 표시');
ok((await pg.$$eval('#links a', (a) => a.length)) === 5, '공식 사이트 바로가기 5개');
ok(itsCalls === 0, '키가 없으면 ITS에 요청하지 않음');

await pg.click('#setBtn');
await pg.fill('#keyIn', 'TEST-ONLY');
await pg.click('#saveBtn');
await pg.waitForSelector('#list li');
const names = await pg.$$eval('#list li b', (b) => b.map((x) => x.textContent));
ok(names[0] === '가까운 CCTV' && names.length === 2, '자동 반경 3km · 가까운 순: ' + names.join(', '));
await pg.selectOption('#radius', '5');
await pg.waitForFunction(() => document.querySelectorAll('#list li').length === 3);
ok((await pg.textContent('#list li:nth-child(3) b')) === '먼 곳 CCTV', '반경 5km로 넓히면 먼 곳도 나옴');
ok(/찾았어요/.test(await pg.textContent('#status')), '찾은 개수 안내');
ok(await pg.evaluate(() => localStorage.getItem('labCctv.key') === 'TEST-ONLY'), '키는 이 기기(labCctv.)에만 저장');
await pg.click('#list li:nth-child(1) button');
ok(!(await pg.isHidden('#player')), '영상 칸이 열림');
await pg.screenshot({ path: '/tmp/cctv-desk.png' });

mode = 'cors';
await pg.click('#setBtn'); await pg.click('#clearBtn');
ok(await pg.evaluate(() => !localStorage.getItem('labCctv.key')), '지우기 하면 키가 사라짐');
await pg.fill('#keyIn', 'TEST-ONLY'); await pg.click('#saveBtn');
await pg.waitForFunction(() => document.querySelector('#status').classList.contains('err'));
ok(/중계/.test(await pg.textContent('#status')), '바로 연결이 막히면 중계 방법 안내');

const pg2 = await b.newPage({ viewport: { width: 390, height: 844 } });
await pg2.route(/tile\.openstreetmap\.org/, (r) => r.fulfill({ status: 204, body: '' }));
await pg2.goto(base + '?school=baebong');
ok((await pg2.textContent('#schoolName')) === '서울배봉초등학교', '?school=baebong 이면 배봉초');
await pg2.screenshot({ path: '/tmp/cctv-phone.png' });

ok(errs.length === 0, '페이지 오류 없음 ' + errs.join(' | '));
await b.close(); srv.close();
console.log(fails ? `실패 ${fails}개` : '모두 통과');
process.exit(fails ? 1 : 0);
