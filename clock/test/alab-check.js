// 에이랩 올리기 자동 점검(gallery-core.js runChecks + weather/gallery/rules.json)을 로컬에서 같은 기준으로 돌려요.
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..','..');
const core=require(path.join(root,'weather/js/gallery-core.js'));
const rules=JSON.parse(fs.readFileSync(path.join(root,'weather/gallery/rules.json'),'utf8'));
const f=path.join(root,'clock/clock.html');const buf=fs.readFileSync(f);const text=buf.toString('utf8');
const out=core.runChecks(text,buf.length,{sources:'직접 제작(SVG 코드로 그린 시계, 효과음은 WebAudio 로 만든 소리)'},rules);
console.log('파일 크기',buf.length,'바이트 (한도',rules.limits.maxBytes,')');
console.log('판 '+rules.version+' · 막힘(block) '+out.blocks+' · 경고(warn) '+out.warns);
out.results.forEach(r=>console.log(' -',r.severity,r.id,r.label,JSON.stringify(r.hits)));
process.exit(out.blocks?1:0);
