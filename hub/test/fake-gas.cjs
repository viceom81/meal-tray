/* fake-gas.cjs — Code.gs 를 Node 에서 돌리는 가짜 구글 서비스(시트·캐시·속성·잠금).
 * tools/gallery-server-test.js 의 makeEnv 를 그대로 빌려 써요(그 파일은 고치지 않아요).
 * 허브 서버 시험(server.test.mjs)과 화면 시험(hub.pw.py 가 부르는 serve.cjs)이 같이 써요. */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const src = fs.readFileSync(path.join(ROOT, 'tools', 'gallery-server-test.js'), 'utf8').replace(/^#!.*\n/, '');
const head = src.slice(0, src.indexOf('/* ───── 시험 틀'));
const makeEnv = new Function('require', '__dirname', head + '\nreturn makeEnv;')(require, path.join(ROOT, 'tools'));
/** 가짜 서버 하나. pin: 시험용 관리자 PIN(진짜 PIN 아님). */
function makeHubEnv(pin) {
  const E = makeEnv();
  E.props.ADMIN_PIN = pin || '135790';
  E.get = (parameter) => JSON.parse(E.ctx.doGet({ parameter }).getContent());
  E.login = (dev) => E.post({ action: 'msgLogin', pin: E.props.ADMIN_PIN, label: '시험', dev }).atk;
  return E;
}
module.exports = { makeHubEnv, makeEnv };
