// node tray/test/pbs-link.test.js — 급식판 ↔ PBS Step3 연결(기본 꺼짐) 시험
const assert = require('assert'), fs = require('fs'), path = require('path');
const L = require('../js/pbs-link.js');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };
const rd = f => fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8');
const cfg = JSON.parse(rd('tray/data/pbs-link.json'));
eq(cfg.enabled, false, '기본은 꺼짐(승인 전)');
ok(L.safeBase(cfg.utensil) === cfg.utensil, '주소는 ../weather/pbs/<폴더>/ 모양');
eq(L.safeBase('https://evil.example/'), '', '밖 주소 거부'); eq(L.safeBase('../weather/pbs/../x/'), '', '.. 거부'); eq(L.safeBase('javascript:1'), '');
// 주소 만들기
const B = '../weather/pbs/utensil/';
eq(L.buildUrl(B, '20261208', '20261208', 1), B + '?from=tray&level=easy', '오늘은 date 없음');
eq(L.buildUrl(B, '20261207', '20261208', 2), B + '?from=tray&date=2026-12-07&level=normal');
eq(L.buildUrl(B, '20261207', '20261208', 4), B + '?from=tray&date=2026-12-07&level=hard', '4단계는 어려움');
eq(L.buildUrl(B, 'x', '20261208', 0), B + '?from=tray', '모르는 값은 뺌');
eq(L.buildUrl('', '20261208', '20261208', 1), '');
// 켜짐 판단
eq(L.isOn(false, 'on', true), false, '정문 아니면 항상 꺼짐(배봉 0)');
eq(L.isOn(true, '', false), false, '정문+json 꺼짐 → 꺼짐'); eq(L.isOn(true, '', true), true); eq(L.isOn(true, 'on', false), true, '?pbslink=on 미리보기');
eq(L.isOn(true, 'off', true), false);
// 화면 연결: 단추는 hidden 으로만 들어 있음
const html = rd('tray/index.html');
ok(/id="pbsUtensil"[^>]*\bhidden\b/.test(html), '단추 기본 hidden');
ok(html.includes('js/pbs-link.js'), '스크립트 연결');
// 정문 프로필에만 켜지는 조건: 코드가 pbsBoard 로 거름 + 배봉 프로필에는 pbsBoard 없음
ok(rd('tray/js/pbs-link.js').includes('prof.pbsBoard'), '정문(pbsBoard)만');
ok(!/pbsBoard/.test(rd('weather/schools/baebong.js')), '배봉 프로필에 pbsBoard 없음');
// PBS 쪽 단추: 기본 hidden + 같은 json
const pb = rd('weather/js/pbs-board.js');
ok(/data-pbs-tray hidden/.test(pb) && pb.includes('tray/data/pbs-link.json'), 'PBS 큰 창 단추 기본 hidden · 같은 스위치');
console.log('OK ' + n + ' checks');
// ── 오늘의 메뉴 식사도구 표시(기본 꺼짐)
{
  const M = require('../js/utensil-mark.js'), U = require('../../weather/pbs/utensil/utensil-core.js');
  const T = JSON.parse(rd('weather/pbs/utensil/utensil.json'));
  eq(cfg.menuMark, false, '메뉴 표시 기본 꺼짐');
  eq(M.isOn(false, 'on', true), false, '배봉 0'); eq(M.isOn(true, '', false), false); eq(M.isOn(true, '', true), true); eq(M.isOn(true, 'on', false), true); eq(M.isOn(true, 'off', true), false);
  eq(U.validate(T), [], '도구 표 이상 없음(Step3 와 같은 표)');
  eq(['현미밥', '계란국', '배추김치', '잔치국수'].map(x => U.toolOf(x, T)), ['spoon', 'spoon', 'chopsticks', 'both'], '판정은 Step3 표 그대로');
  ok(!fs.existsSync(path.join(__dirname, '..', 'data', 'utensil.json')), '도구 표 복사본 없음');
  ok(M.markHtml('spoon', false).indexOf('<b>') < 0 && M.markHtml('spoon', true).includes('숟가락'), '쉬움은 글자 없이 그림만');
  console.log('OK menu mark');
}
