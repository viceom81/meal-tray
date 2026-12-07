/* serve.cjs — 화면 시험(hub.pw.py)용 가짜 서버: 진짜 Code.gs 를 가짜 구글 서비스(fake-gas.cjs)로 돌려 HTTP 로 답해요.
 * node hub/test/serve.cjs <포트>   · POST /exec(본문 JSON) → doPost · GET /exec?… → doGet
 * 시험 도구: GET /__state(속성·시트 요약) · POST /__reset {old:bool}(old = 「새 버전 배포 전」 흉내: hub… 동작을 'action' 오류로)
 * 시험용 PIN 은 아래 PIN(공개 시험 값, 진짜 PIN 아님). 학생 정보 없음. */
'use strict';
const http = require('http');
const { makeHubEnv } = require('./fake-gas.cjs');
const PIN = '135790';
let E, OLD = false;
function seed() {
  E = makeHubEnv(PIN);
  const atk = E.login();
  E.post({ action: 'msgHello', token: 'j'.repeat(32), name: '초6-1', kind: 'class' });
  E.post({ action: 'msgHello', token: 'k'.repeat(32), name: '교과 음악', kind: 'staff' });
  E.post({ action: 'msgHello', token: 'b'.repeat(32), name: '배봉 특수학급', kind: 'class', school: 'baebong' });
  E.post({ action: 'msgSend', token: 'j'.repeat(32), text: '오늘 급식 사진이 안 나와요.' });
  E.post({ action: 'msgSend', token: 'k'.repeat(32), text: '음악실 상황판 소리가 조금 커요.' });
  E.post({ action: 'msgSend', token: 'b'.repeat(32), text: '시정표 4교시 시작이 11시 30분이 맞아요.', school: 'baebong' });
  E.post({ action: 'msgFeedback', app: '상황판', kind: 'wish', message: '하교 음성이 조금 더 천천히 나오면 좋겠어요.', page: 'https://viceom81.github.io/meal-tray/weather/', dev: 'seedfeedback00001', school: 'baebong' });
  E.post({ action: 'msgFeedback', app: '글자 짝꿍', kind: 'praise', message: '아이들이 정말 좋아해요!', page: 'https://viceom81.github.io/meal-tray/hangul/', dev: 'seedfeedback00002' });
  E.post({ action: 'hubSet', atk, school: 'baebong', set: { features: { remote: true }, notice: { text: '12월 24일은 겨울방학식이에요', until: '2026-12-24' }, stable: { ver: '20261207-172', note: '배봉 시범판(1단계)' }, memo: '전자칠판 1대(확인 필요)' } });
  for (const d of ['seedboarddevice001', 'seedboarddevice002']) E.post({ action: 'ctlGet', school: 'baebong', dev: d });
  for (let i = 0; i < 6; i++) E.post({ action: 'ctlGet', school: 'jeongmun', dev: 'seedjeongmun0000' + i + 'x' });
  E.post({ action: 'msgLogout', atk });
}
seed();
const srv = http.createServer((req, res) => {
  let body = '';
  req.on('data', c => { body += c; });
  req.on('end', () => {
    const u = new URL(req.url, 'http://x');
    const send = (o) => { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify(o)); };
    try {
      if (u.pathname === '/__state') {
        const sh = {}; Object.keys(E.sheets).forEach(k => { sh[k] = E.sheets[k].d; });
        return send({ props: E.props, sheets: sh });
      }
      if (u.pathname === '/__reset') { const o = body ? JSON.parse(body) : {}; seed(); OLD = !!o.old; return send({ ok: true, old: OLD }); }
      if (req.method === 'POST') {
        const b = JSON.parse(body || '{}');
        if (OLD && /^hub/.test(String(b.action))) { // 새 버전 배포 전 서버: 모르는 동작은 PIN 확인으로 흘러가 'action' 오류(atk 가 맞을 때)
          const r = E.post({ action: 'adminList', atk: b.atk });
          return send(r.ok ? { ok: false, error: 'action', message: 'action 은 add, addMany, batchAdd, update, delete, evtSet, evtDelete, adminList, evtList 중 하나예요.' } : r);
        }
        return send(E.post(b));
      }
      const p = {}; u.searchParams.forEach((v, k) => { p[k] = v; });
      return send(E.get(p));
    } catch (e) { res.writeHead(500); res.end(String(e && e.stack || e)); }
  });
});
srv.listen(+process.argv[2] || 8765, '127.0.0.1', () => console.log('ready ' + (+process.argv[2] || 8765)));
