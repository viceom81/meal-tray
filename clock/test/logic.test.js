// 단위 시험: node clock/test/logic.test.js
const fs=require('fs'),vm=require('vm'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','clock.html'),'utf8');
const src=html.split('/*LOGIC-START*/')[1].split('/*LOGIC-END*/')[0];
const ctx={};vm.createContext(ctx);vm.runInContext(src+';this.L=ClockLogic;',ctx);const L=ctx.L;
let pass=0,fail=0;function ok(c,m){if(c)pass++;else{fail++;console.log('FAIL',m);}}
// 각도: 전 경우 (12시간 x 60분)
for(let h=1;h<=12;h++)for(let m=0;m<60;m++){
  ok(L.minuteAngle(m)===m*6,'minAng '+h+':'+m);
  ok(Math.abs(L.hourAngle(h,m)-(((h%12)*30)+m*0.5))<1e-9,'hourAng '+h+':'+m);
  // 각도→시각 왕복
  ok(L.minuteFromAngle(L.minuteAngle(m),1)===m,'minRT '+m);
  ok(L.hourFromAngle(L.hourAngle(h,m),m)===h,'hourRT '+h+':'+m);
  ok(L.digital(h,m)===h+':'+(m<10?'0':'')+m,'digital');
}
ok(L.norm12(0)===12&&L.norm12(13)===1&&L.norm12(24)===12&&L.norm12(-1)===11,'norm12');
ok(L.minuteFromAngle(359,5)===0&&L.minuteFromAngle(2,5)===0&&L.minuteFromAngle(4,5)===0&&L.minuteFromAngle(5,5)===0,'snap5');
ok(L.minuteFromAngle(100,5)===15,'snap5b');
// 한글시각
ok(L.hangul(3,0)==='세시','h3');ok(L.hangul(1,5)==='한시 오분','h1:05');ok(L.hangul(2,10)==='두시 십분','2:10');
ok(L.hangul(1,35)==='한시 삼십오분','1:35');ok(L.hangul(12,1)==='열두시 일분','12:01');ok(L.hangul(11,59)==='열한시 오십구분','11:59');
ok(L.hangul(10,20)==='열시 이십분','10:20');ok(L.hangul(4,11)==='네시 십일분','4:11');ok(L.hangul(8,30)==='여덟시 삼십분','8:30');
for(let m=1;m<60;m++)ok(/분$/.test(L.hangul(5,m)),'han m '+m);
ok(L.say(3,0)==='3시'&&L.say(3,30)==='3시 30분'&&L.say(12,5)==='12시 5분','say');
// 몇 시 몇 분 전
ok(L.sayBefore(7,55)==='8시 5분 전','before 7:55');ok(L.sayBefore(12,50)==='1시 10분 전','before 12:50');ok(L.sayBefore(11,35)==='12시 25분 전','before 11:35');ok(L.sayBefore(12,55)==='1시 5분 전','before 12:55');
// 풀
for(const lv of L.LEVELS)for(let u=2;u<=6;u++){const p=L.minutesPool(lv,u);ok(p.length>0&&p.every(m=>m>=0&&m<60),'pool '+lv+u);}
ok(L.minutesPool('easy',2).join()==='0','easy2 정각');ok(L.minutesPool('normal',3).join()==='0,10,20,30,40,50','normal3 10분');
ok(L.minutesPool('hard',3).length===60,'hard3 1분');
// 문제 생성 전 경우: 수준 3 x 차시 6 x 시드 200
let nq=0;
for(const lv of L.LEVELS)for(let u=1;u<=6;u++)for(let seed=1;seed<=200;seed++){
  const round=L.makeRound(u,lv,seed);ok(round.length===(u===5?3:5),'len '+lv+u);
  const seenT={};
  round.forEach((q,qi)=>{nq++;
    if(q.type==='read'||q.type==='readBefore'||q.type==='pickClock'){
      ok(q.options.length===(q.type==='pickClock'?3:L.optCount(lv)),'optlen '+lv+u+q.type+' '+q.options.length);
      const ids=q.options.map(o=>o.id);ok(new Set(ids).size===ids.length,'dup opts '+lv+u);
      ok(ids.includes(q.answer),'answer in opts');
      ok(q.options.filter(o=>L.judgeChoice(q,o.id)).length===1,'one correct');
      if(q.type==='read'){ok(q.options.filter(o=>o.h===L.norm12(q.h)&&o.m===q.m).length===1,'only correct matches time');
        const pool=L.minutesPool(lv,u);ok(pool.includes(q.m),'time in pool '+lv+u+' '+q.m);}
      if(q.type==='readBefore'||q.type==='pickClock'){ok([35,40,45,50,55].includes(q.m),'before m');
        if(q.type==='readBefore'){ok(q.options.find(o=>o.id===q.answer).label===L.sayBefore(q.h,q.m),'before label');
          // 오답 선택지 중 같은 시각을 뜻하는 것이 없어야 함: 마지막 읽기 "N시 M분 전" 에서 N시(M분 전)=정답 뿐
          const lab=q.options.map(o=>o.label);ok(new Set(lab).size===lab.length,'before dup');}
        else{ok(q.options.filter(o=>o.h===q.h&&o.m===q.m).length===1,'pickClock single');}}
    }
    if(q.type==='set'){ok(L.judgeSet(q,{h:q.h,m:q.m}),'set ok');ok(L.judgeSet(q,{h:q.h===12?24:q.h+12,m:q.m})===true,'12h wrap');
      ok(!L.judgeSet(q,{h:q.h,m:(q.m+1)%60}),'set wrong min');ok(!L.judgeSet(q,{h:q.h%12+1,m:q.m}),'set wrong hr');
      ok(!(q.start.h===q.h&&q.start.m===q.m),'start != target');}
    if(q.type==='write'){ok(L.judgeWrite(q,{h:q.h,m:q.m}),'write ok');ok(!L.judgeWrite(q,{h:q.h,m:(q.m+5)%60}),'write wrong');ok(!L.judgeWrite(q,{h:null,m:null}),'write null');}
    if(q.type==='pair'){
      q.pairs.forEach((p,i)=>{const j=q.right.indexOf(i);ok(L.judgePair(q,i,j),'pair ok');ok(q.pairs.length<=1||!L.judgePair(q,i,(j+1)%q.right.length),'pair wrong');});
      const ks=q.pairs.map(L.key);ok(new Set(ks).size===ks.length,'pair unique');ok(q.pairs.length===L.optCount(lv)||q.pairs.length===3||q.pairs.length===4,'pair count');
      ok(q.mode===(qi===2?'d2h':'a2d'),'pair mode');}
    if(q.type==='tapHand')ok(q.answer===q.which,'tap');
    ok(L.hintLines(q).length===2&&L.hintLines(q).every(x=>x.length>3),'hint lines');
  });
}
// 힌트 내용 예
const hint=q=>L.hintLines(q).join(' ');
ok(/30분/.test(hint({type:'read',h:3,m:30})),'hint 30 '+hint({type:'read',h:3,m:30}));
ok(/12/.test(hint({type:'read',h:3,m:0}))&&/3시/.test(hint({type:'read',h:3,m:0})),'hint 0');
ok(/2/.test(hint({type:'read',h:2,m:50}))&&/50분/.test(hint({type:'read',h:2,m:50})),'hint depart');
ok(/8시 5분 전/.test(L.hintLines({type:'readBefore',h:7,m:55})[1]),'hint before');
// 바늘 색은 교과서와 같게: 짧은바늘 빨강, 긴바늘 파랑
for(const w of ['hour','minute']){const s=hint({type:'tapHand',which:w});ok(w==='hour'?/빨간 짧은바늘/.test(s):/파란 긴바늘/.test(s),'색 '+w);}
ok(!/빨간 (긴|분)|파란 (짧은|시바)/.test(html),'바늘 색 말이 뒤바뀐 곳 없음');
// 「몇 시」·「몇 시 30분」 나누기
ok(L.minutesPool('easy',2,'half').join()==='30'&&L.minutesPool('easy',2,'oclock').join()==='0','쉬움 묶음 나누기');
// 「몇 시 30분」 묶음은 네 번째 문제만 정각(되짚기)이에요
for(let s=1;s<=100;s++)for(const g of ['oclock','half'])L.makeRound(2,'easy',s,{grp:g}).forEach((q,i)=>ok(q.m===(g==='half'&&i!==3?30:0),'묶음 '+g+i));
// 바늘 맞추기는 오른쪽으로만: 시작이 목표 분을 지나 있지 않아요
for(const lv of L.LEVELS)for(let s=1;s<=100;s++)L.makeRound(3,lv,s).forEach(q=>{if(q.type==='set')ok(q.start.m<=q.m,'시작 분 '+lv+' '+q.start.m+'>'+q.m);});
// 틀린 까닭 나누기
const dg=(h,m,a,b)=>L.diagnose({type:'read',h:h,m:m},{h:a,m:b});
ok(dg(3,0,3,0)==='','맞음');ok(dg(3,0,3,12)==='min12','12분');ok(dg(3,30,3,6)==='num','숫자 그대로');ok(dg(3,30,6,15)==='swap','바늘 바꿈');
ok(dg(3,30,4,30)==='next','다음 시');ok(dg(3,0,3,30)==='minute','분');ok(dg(3,0,5,0)==='hour','시');ok(dg(3,0,5,30)==='both','둘 다');
for(const k of ['min12','num','swap','next','minute','hour','both'])ok(L.whyLine(k,{type:'read',h:3,m:30}).length>5,'까닭 말 '+k);
console.log('문제 수 '+nq+' · 통과 '+pass+' · 실패 '+fail);
process.exit(fail?1:0);
