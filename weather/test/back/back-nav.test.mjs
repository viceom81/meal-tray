// 뒤로가기 모듈 기본 점검: 문법·설정 끄기·단추 규칙이 들어 있는지 확인
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const js = readFileSync(new URL('../../js/back-nav.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../../css/back-nav.css', import.meta.url), 'utf8');
const cfg = readFileSync(new URL('../../js/config.js', import.meta.url), 'utf8');
new Function(js);
assert.match(js, /backnav=off/, '주소로 끄는 길');
assert.match(js, /CFG\.backNav === false/, '설정으로 끄는 길');
assert.match(js, /jmBack/, '기록 표식');
assert.match(css, /\.bn-back/, '단추 모양');
assert.match(css, /min-width:\s*112px/, '큰 단추');
assert.match(cfg, /backNav:\s*true/, '기본 켜짐');
console.log('back-nav ok');
