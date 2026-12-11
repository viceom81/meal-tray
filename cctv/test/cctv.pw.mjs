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
await pg.route(/its\.go\.kr:9443\/geoserver/, (r) => r.fulfill({ status: 204, body: '' }));
let itsCalls = 0, mode = 'ok';
const EVTS = { header: { resultCode: 0 }, body: { totalCount: 2, items: [
  { eventType: 'cor', eventDetailType: '도로공사', roadName: '남부순환로', message: '길 위 공사', lanesBlocked: '1', coordX: '126.9250', coordY: '37.4700' },
  { eventType: 'acc', eventDetailType: '추돌', roadName: '먼도로', message: '길에서 먼 사고', lanesBlocked: '0', coordX: '127.2000', coordY: '37.7000' }
] } };
const SPEEDS = { header: { resultCode: 0 }, body: { items: [
  { roadName: '남부순환로', speed: '18', linkId: '1' }, { roadName: '남부순환로', speed: '22', linkId: '2' }, { roadName: '경부고속도로', speed: '80', linkId: '3' }
] } };
const its = (r) => {
  itsCalls++;
  if (mode === 'cors') return r.abort();
  const u = r.request().url();
  const body = /eventInfo/.test(u) ? EVTS : /trafficInfo/.test(u) ? SPEEDS : FAKE;
  if (/cctvInfo/.test(u)) ok(/cctvType=4/.test(u) || camTried4, 'CCTV는 https 영상(cctvType=4)부터 물어봄'), camTried4 = true;
  r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
};
let camTried4 = false;
await pg.route(/openapi\.its\.go\.kr/, its);
// 길찾기: 학교 → 북동쪽(가까운 CCTV 옆을 지나요)
const ROUTE = { code: 'Ok', routes: [{ distance: 6200, duration: 900, geometry: { type: 'LineString', coordinates: [[126.9164, 37.4616], [126.9200, 37.4630], [126.9250, 37.4700], [126.9600, 37.4800]] },
  legs: [{ steps: [{ name: '난향로' }, { name: '남부순환로' }] }] }] };
await pg.route(/routing\.openstreetmap\.de/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(ROUTE) }));
await pg.route(/nominatim\.openstreetmap\.org/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
  body: JSON.stringify([{ name: '시험 박물관', display_name: '시험 박물관, 어딘가, 서울', lat: '37.4800', lon: '126.9600' }, { name: '다른 박물관', display_name: '다른 박물관, 부산', lat: '35.1', lon: '129.0' }]) }));
await pg.route(/example\.test/, (r) => r.fulfill({ status: 404, body: '' }));

await pg.goto(base);
ok((await pg.textContent('#schoolName')) === '서울정문학교', '기본 학교는 정문');
ok(/난향3길 31 · 학교를 중심/.test(await pg.textContent('#sub')), '학교 주소 표시');
ok((await pg.$$eval('#links a', (a) => a.length)) === 5, '공식 사이트 바로가기 5개');
ok(itsCalls === 0, '키가 없으면 ITS에 요청하지 않음');
ok(/37\.4616/.test(await pg.getAttribute('#cityLinks a', 'href')), '시내 CCTV: 학교 위치로 카카오맵 여는 단추');
ok(await pg.$eval('.leaflet-control-layers', (e) => /실시간 교통 색/.test(e.textContent)), '실시간 교통 색 켜고 끄기 단추');
ok((await pg.$$eval('img.leaflet-tile', (i) => i.filter((x) => /geoserver/.test(x.src)).length)) > 0, '키 없이도 교통 색 지도 그림을 불러옴');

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
await pg.waitForFunction(() => /국가교통정보센터 CCTV 지도/.test(document.querySelector('#pMsg').textContent), null, { timeout: 20000 });
ok(/「가까운 CCTV」/.test(await pg.textContent('#pMsg')), '영상이 안 나오면 공식 CCTV 지도와 검색 낱말 안내');
await pg.waitForSelector('#trafficBox:not([hidden])');
ok(/공사/.test(await pg.textContent('#evts')), '학교 주변 교통 소식(사고·공사) 표시');

// 🚌 목적지 가는 길
await pg.click('.tab[data-mode="route"]');
ok(!(await pg.isHidden('#routePanel')), '목적지 칸이 열림');
await pg.fill('#dest', '박물관');
await pg.click('#routeForm button[type="submit"]');
await pg.waitForSelector('#picks li');
ok((await pg.$$eval('#picks li', (l) => l.length)) === 2, '목적지 후보 2개');
await pg.click('#picks li:nth-child(1) button');
await pg.waitForFunction(() => /CCTV \d+곳/.test(document.querySelector('#status').textContent));
const rnames = await pg.$$eval('#list li b', (b) => b.map((x) => x.textContent));
ok(rnames[0] === '가까운 CCTV' && rnames[rnames.length - 1] === '먼 곳 CCTV', '길 위 CCTV를 출발에서 가까운 순으로: ' + rnames.join(', '));
ok(/출발 후/.test(await pg.textContent('#list li small')), '「출발 후 몇 km 지점」 표시');
ok((await pg.$$eval('#cityLinks a', (a) => a.map((x) => x.href))).filter((h) => /map\.kakao\.com\/link\/map\//.test(h)).length === 3, '시내 CCTV: 카카오맵 출발·중간·목적지 단추');
ok(/약 6\.2km/.test(await pg.textContent('#rsum')) && /15분/.test(await pg.textContent('#rsum')), '거리·시간 요약');
await pg.waitForSelector('#trafficBox:not([hidden])');
const ev = await pg.textContent('#evts');
ok(/길 위 공사/.test(ev) && !/먼 사고/.test(ev), '길 위 공사만 보이고 먼 사고는 빠짐');
const spd = await pg.textContent('#speeds');
ok(/남부순환로/.test(spd) && /막혀요 20km\/h/.test(spd) && !/경부/.test(spd), '길에 있는 도로의 빠르기만 표시(남부순환로 20km/h)');
await pg.screenshot({ path: '/tmp/cctv-route.png' });

// 📍 지금 내 위치
await pg.context().grantPermissions(['geolocation']);
await pg.context().setGeolocation({ latitude: 37.4700, longitude: 126.9300 });
await pg.click('.tab[data-mode="here"]');
await pg.waitForFunction(() => /내 위치에서/.test(document.querySelector('#status').textContent));
ok((await pg.textContent('#list li b')) === '옛 주소 CCTV', '내 위치에서 가장 가까운 CCTV가 맨 위');
await pg.waitForSelector('#trafficBox:not([hidden])');
ok(/길 위 공사/.test(await pg.textContent('#evts')), '내 위치 둘레 교통 소식');
await pg.click('.tab[data-mode="school"]');
await pg.waitForFunction(() => /학교에서/.test(document.querySelector('#status').textContent));
await pg.click('#list li:nth-child(1) button');
await pg.screenshot({ path: '/tmp/cctv-desk.png' });

mode = 'cors';
await pg.click('#setBtn'); await pg.click('#clearBtn');
ok(await pg.evaluate(() => !localStorage.getItem('labCctv.key')), '지우기 하면 키가 사라짐');
await pg.fill('#keyIn', 'TEST-ONLY'); await pg.click('#saveBtn');
await pg.waitForFunction(() => document.querySelector('#status').classList.contains('err'));
ok(/중계/.test(await pg.textContent('#status')), '바로 연결이 막히면 중계 방법 안내');

const pg2 = await b.newPage({ viewport: { width: 390, height: 844 } });
await pg2.route(/tile\.openstreetmap\.org/, (r) => r.fulfill({ status: 204, body: '' }));
await pg2.route(/its\.go\.kr:9443\/geoserver/, (r) => r.fulfill({ status: 204, body: '' }));
await pg2.goto(base + '?school=baebong');
ok((await pg2.textContent('#schoolName')) === '서울배봉초등학교', '?school=baebong 이면 배봉초');
await pg2.screenshot({ path: '/tmp/cctv-phone.png' });

ok(errs.length === 0, '페이지 오류 없음 ' + errs.join(' | '));
await b.close(); srv.close();
console.log(fails ? `실패 ${fails}개` : '모두 통과');
process.exit(fails ? 1 : 0);
