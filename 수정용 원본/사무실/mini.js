// ───── 미니 사무실: 위치 계산 ─────
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,VH=__VH__,VW=VH*3600/2490,Q=Math.SQRT1_2,w=$('w');
const pj=(x,y,z)=>[50+((x-z)*Q-2.12)/VW*100,50-(y*.8660254-(x+z)*Q/2+2.66)/VH*100];
const cell=2.52/VW*100,HEAD=2.2;
const DX={sawon:1.6,juim:4.1,daeri:6.6,rsawon:9.9,rjuim:12.5,rdaeri:10.1},DZ=k=>k==='rdaeri'?3.45:0,HOME=k=>({x:DX[k],z:1.62+DZ(k),f:1,y:.12,t:P[k].job,seat:true});
const SPOT={
 coffee:{x:1.4,z:5.1,f:2,t:'커피 내리는 중'},mug:{x:1.4,z:6.2,f:2,t:'컵 고르는 중'},window:{x:2.9,z:1,f:3,t:'창밖 보는 중'},board:{x:5.5,z:1,f:3,t:'창간 날짜 보는 중'},
 shelf:{x:9,z:1.05,f:3,t:'책 찾는 중'},map:{x:11.3,z:1,f:3,t:'지도 보는 중'},globe:{x:11.15,z:2.6,f:0,t:'지구본 돌려 보는 중'},scope:{x:12.75,z:5.65,f:3,t:'망원경 보는 중'},
 bag:{x:11.95,z:6.95,f:1,y:.2,t:'잠깐 쉬는 중'},table:{x:4.2,z:4.75,f:1,t:'메모 정리하는 중'},bagpack:{x:6.65,z:7.1,f:0,t:'배낭 챙기는 중'}};
const DESK=k=>({x:DX[k],z:3.85+DZ(k),f:3});
const MEET=[[2.35,5.7,0],[3.0,7.4,3],[3.6,4.5,1],[5.5,4.6,1],[5.9,6.6,2],[4.7,7.45,3]];
const LIKE={sawon:['coffee','window','table','bag','@juim'],juim:['shelf','coffee','window','@sawon','bag'],daeri:['board','table','@sawon','@rjuim','bagpack'],rsawon:['shelf','map','scope','@rdaeri','@rjuim'],rjuim:['map','globe','scope','mug','@rdaeri'],rdaeri:['shelf','scope','bag','coffee','@daeri','@rjuim']};
// 걸을 수 있는 칸
const NX=28,NZ=16,near=(x,z,a,b,r)=>Math.hypot(x-a,z-b)<r;
const blocked=(x,z)=>x<.8||z<.8||x>13.4||z>7.5||(x<1.15&&z>4.2&&z<7)||(x<1.4&&z<1.4)||near(x,z,4.2,6.05,1.08)||(Math.abs(x-8.1)<.4&&z<4.9)||near(x,z,13.1,4.9,.55)||near(x,z,11.9,6.9,.8)||near(x,z,7.3,7.1,.5)||Object.keys(DX).some(k=>{const a=Math.abs(x-DX[k]),y=z-DZ(k);return (a<1.05&&y>2.05&&y<3.4)||(a<.32&&y>.9&&y<2.1)});
const free=[];for(let i=0;i<NX*NZ;i++)free[i]=!blocked(i%NX*.5,(i/NX|0)*.5);
const nodeOf=(x,z)=>{let b=-1,m=1e9;for(let i=0;i<free.length;i++)if(free[i]){const d=Math.hypot(i%NX*.5-x,(i/NX|0)*.5-z);if(d<m){m=d;b=i}}return b};
function route(a,b){const s=nodeOf(a.x,a.z),t=nodeOf(b.x,b.z),from=new Int16Array(NX*NZ).fill(-1),q=[s];from[s]=s;while(q.length){const c=q.shift();if(c===t)break;const x=c%NX,back=from[c],dir=c-back;for(const d of [dir,1,-1,NX,-NX]){if(!d||Math.abs(d)!==1&&Math.abs(d)!==NX)continue;const n=c+d;if(n<0||n>=free.length||!free[n]||from[n]>=0||Math.abs(n%NX-x)>1)continue;from[n]=c;q.push(n)}}
 if(from[t]<0)return [{x:b.x,z:b.z}];const p=[];for(let c=t;c!==s;c=from[c])p.unshift({x:c%NX*.5,z:(c/NX|0)*.5});p.unshift({x:s%NX*.5,z:(s/NX|0)*.5});p.push({x:b.x,z:b.z});
 if(p.length>2&&Math.hypot(p[1].x-a.x,p[1].z-a.z)<=.75)p.shift();return p}
// 그리기
__OBJ__.forEach(([src,l,t,wd,d])=>w.insertAdjacentHTML('beforeend',`<img class="ob" src="${src}" alt="" style="left:${l}%;top:${t}%;width:${wd}%;z-index:${Math.round(d*20)}">`));
IDS.forEach((k,i)=>{const e=P[k];w.insertAdjacentHTML('beforeend',`<button class="m ${k[0]==='r'?'r':''}" id="m-${k}" style="width:${cell}%" aria-label="${e.n} 프로필 열기"><i class="sd"></i><i class="sp" style="background-image:url(${SHEET[k]})"></i><span class="tag">${e.n.split(' ')[1]}</span></button>`);
 $('ro').insertAdjacentHTML('beforeend',`<button class="rs" id="r-${k}"><img src="${IMG[k]}" alt=""><span><b>${e.n}</b><small id="t-${k}"></small></span></button>`);
 Object.assign(e,{el:$('m-'+k),sp:$('m-'+k).querySelector('.sp'),i,walkd:0,path:null,bub:null},HOME(k));$('m-'+k).onclick=$('r-'+k).onclick=()=>open(k)});
const st=(k,t)=>{$('t-'+k).textContent=t||P[k].job};IDS.forEach(k=>st(k));
let clock=0,speed=1,paused=false,last=performance.now(),timers=[],run=0,flow=false;
const wait=(ms,ok)=>new Promise((res,rej)=>timers.push({at:clock+ms,res,rej,ok}));
const face=(e,dx,dz)=>{if(Math.abs(dx)>.02||Math.abs(dz)>.02)e.f=Math.abs(dx)>=Math.abs(dz)?(dx>0?0:2):(dz>0?1:3)};
function draw(){const W=w.clientWidth,H=w.clientHeight;for(const k of IDS){const e=P[k],[l,t]=pj(e.x,e.path?0:e.y||0,e.z);let c=0;if(e.path)c=[1,0,2,0][Math.floor(e.walkd/.27)%4];else if(e.f<2&&!calm&&(clock+e.i*1370)%4300<140)c=3;
  const bob=calm?0:e.path?Math.abs(Math.sin(e.walkd/.27*Math.PI/2))*-2.2:e.seat?Math.sin((clock+e.i*400)/170)*.55*(Math.sin((clock+e.i*900)/1900)>-.3):Math.sin((clock+e.i*700)/520)*.5;
  e.el.style.left=l+'%';e.el.style.top=t+'%';e.el.style.zIndex=Math.round((e.x+e.z+(e.y>.15?.35:0))*20);e.sp.style.backgroundPosition=`${c*33.3333}% ${e.f*33.3333}%`;e.sp.style.transform=`translateY(${bob}%)`;
  if(e.bub){const b=e.bub,h=b.offsetWidth/2+6,px=l/100*W,x=Math.min(Math.max(px,h),W-h),y=(t/100)*H-cell/100*W*.84;b.style.left=x+'px';b.style.top=Math.max(y,b.offsetHeight+4)+'px';b.style.setProperty('--tail',`calc(50% + ${px-x}px)`)}}}
function frame(n){const dt=Math.min(n-last,80);last=n;if(!paused){const s=dt*speed;clock+=s;const due=timers.filter(t=>t.at<=clock||!t.ok());timers=timers.filter(t=>!due.includes(t));due.forEach(t=>t.ok()?t.res():t.rej(0));
  for(const k of IDS){const e=P[k];if(!e.path)continue;if(!e.pok()){const r=e.prej;e.path=null;r(0);continue}let left=s/1000*(flow?2.5:1.7);while(left>0&&e.path.length){const p=e.path[0],dx=p.x-e.x,dz=p.z-e.z,d=Math.hypot(dx,dz);face(e,dx,dz);if(d<=left){e.x=p.x;e.z=p.z;e.path.shift();left-=d;e.walkd+=d}else{e.x+=dx/d*left;e.z+=dz/d*left;e.walkd+=left;left=0}}if(!e.path.length){const r=e.pres;e.path=null;r()}}}
 draw();requestAnimationFrame(frame)}requestAnimationFrame(frame);
const go=(k,s,ok)=>new Promise((res,rej)=>{const e=P[k];e.seat=false;st(k,'걸어가는 중');const fin=()=>{Object.assign(e,{x:s.x,z:s.z,f:s.f,y:s.y||0,seat:!!s.seat});st(k,s.t);res()};if(calm)return fin();if(Math.hypot(e.x-s.x,e.z-s.z)<.05)return fin();e.path=route(e,s);e.pok=ok;e.pres=fin;e.prej=rej});
const unb=k=>{P[k].bub?.remove();P[k].bub=null},clearB=()=>IDS.forEach(unb);
const bubble=(k,t,small)=>{unb(k);const b=document.createElement('div');b.className='say'+(small?' s':'');b.textContent=t;w.append(b);P[k].bub=b;draw()};
const look=k=>{const s=$('sc'),m=s.scrollWidth-s.clientWidth;if(m>4)s.scrollTo({left:pj(P[k].x,0,P[k].z)[0]/100*s.scrollWidth-s.clientWidth/2,behavior:calm?'auto':'smooth'})};
// ───── 각자 움직이기 ─────
const busy={},R=(a,b)=>a+Math.random()*(b-a),pickOf=a=>a[Math.random()*a.length|0];
async function live(k,me){const ok=()=>me===run,e=P[k];try{
 await go(k,HOME(k),ok);await wait(900+e.i*2100+R(0,900),ok);
 for(;;){const opts=LIKE[k].filter(o=>o!==e.prev&&!busy[o]&&(o[0]!=='@'||(P[o.slice(1)].seat&&!P[o.slice(1)].host)));
  if(opts.length){const o=pickOf(opts);e.prev=o;busy[o]=1;try{
   if(o[0]==='@'){const h=o.slice(1),H=P[h];H.host=true;try{await go(k,{...DESK(h),t:'이야기하는 중'},ok);const [a,b]=pickOf(TALK[k]);if(H.seat){bubble(k,a,1);await wait(2300,ok);unb(k);bubble(h,b,1);await wait(2300,ok);unb(h)}}finally{H.host=false;if(ok())unb(h)}}
   else{const s=SPOT[o];await go(k,s,ok);bubble(k,s.t,1);await wait(1900,ok);unb(k);await wait(R(1500,4200),ok)}}finally{busy[o]=0}}
  await go(k,HOME(k),ok);await wait(R(5000,11000),ok)}}catch(x){if(x!==0)throw x}}
const TALK={sawon:[['문장 한번 봐 주실래요?','좋아요, 같이 봐요.']],juim:[['이 부분 확인해 볼까요?','네, 바로 볼게요!']],daeri:[['다음 글감 이야기해요.','좋아요, 들려주세요.']],rsawon:[['자료 같이 봐 주세요.','출처부터 볼까요?']],rjuim:[['근거를 같이 봐요.','보고서에 넣을게요.']],rdaeri:[['이번 주 보고서예요.','핵심부터 볼게요!']]};
const free4all=()=>{flow=false;const me=++run;if(!calm)IDS.forEach(k=>live(k,me))};
// ───── 하루 업무 흐름 ─────
const feed=(k,t)=>{const f=$('fd');f.insertAdjacentHTML('beforeend',`<li><img src="${IMG[k]}" alt=""><span><b>${P[k].n}</b><br>${esc(t)}</span></li>`);f.scrollTop=f.scrollHeight};
async function dayRun(){const me=++run,ok=()=>me===run,ms=n=>wait(n,ok);flow=true;setPause(false);clearB();idle();$('fd').innerHTML='';$('go').textContent='↻ 처음부터 다시';
 const say=async(k,t)=>{feed(k,t);bubble(k,t);look(k);await ms(1500+t.length*62);unb(k)},home=k=>go(k,HOME(k),ok);
 try{
  phase(0);await ms(60);IDS.forEach((k,i)=>{Object.assign(P[k],{x:6.2+i*.5,z:7.5,y:0,f:3,seat:false,path:null});P[k].el.style.opacity=calm?1:0});
  await Promise.all(IDS.map(async(k,i)=>{await ms(300+i*380);P[k].el.style.opacity=1;await home(k)}));
  await say('sawon','하쿠 대표님, 좋은 아침이에요!');
  phase(1);await go('rsawon',{...SPOT.shelf,t:'자료 찾는 중'},ok);await say('rsawon',research[0]?`조사가 필요한 글이 ${research.length}개 있어요. 먼저 볼 글은 ‘${research[0].t}’예요.`:'지금 편성표에는 조사할 글이 없어요.');if(research[0])await say('rsawon',`메모에는 ‘${research[0].memo}’라고 적혀 있어요.`);home('rsawon').catch(()=>{});
  phase(2);await go('rjuim',{...SPOT.map,t:'근거 보는 중'},ok);await say('rjuim',isMon?'오늘이 트렌드 조사하는 월요일이에요. 저에게 맡겨 주세요.':`트렌드는 월요일마다 봐요. 다음 조사일은 ${md(mon)}이에요.`);
  phase(3);home('rjuim').catch(()=>{});await go('rdaeri',{...DESK('daeri'),t:'보고서 전하는 중'},ok);await say('rdaeri',`${md(REP.date)} 조사 보고서예요. 핵심은 ${REP.items.length}가지예요.`);await say('rdaeri',`첫 번째는 ‘${REP.items[0].t}’예요.`);await say('daeri',todo.length?`좋아요. 아직 쓰지 않은 글이 ${todo.length}개예요. 다 같이 모여요!`:'좋아요. 새 글감이 필요해요. 다 같이 모여요!');
  phase(4);look('sawon');await Promise.all(IDS.map((k,i)=>go(k,{x:MEET[i][0],z:MEET[i][1],f:MEET[i][2],t:'회의 중'},ok)));
  await say('daeri',todo.length?'날짜가 빠른 글 세 개를 추렸어요.':'편성표에 남은 글이 없어요. 새 글감을 찾을까요?');await say('juim','건강과 안전 이야기는 제가 다시 확인할게요.');
  let r=null;if(todo.length){phase(5);feed('daeri','대표님, 결재함에서 하나 골라 주세요.');bubble('daeri','대표님, 결재함에서 하나 골라 주세요!');const p=ask();$('ap').scrollIntoView({block:'nearest',behavior:calm?'auto':'smooth'});r=await p;if(!ok())return;clearB()}
  phase(6);await Promise.all(IDS.map(home));if(r){st('sawon','지시문 준비됨');await say('sawon',`‘${r.t}’ 지시문을 결재함에 올려 뒀어요.`)}
  phase(7);await go('juim',{...DESK('sawon'),t:'확인할 것 이야기 중'},ok);await say('juim',check[0]?`올리기 전에 볼 것이 ${check.length}개예요. ${md(check[0].date)} 글은 ‘${check[0].memo}’예요.`:'지금 따로 적힌 확인할 일은 없어요.');await home('juim');
  phase(8);await go('daeri',{...SPOT.board},ok);await say('daeri',ahead[0]?`가장 먼저 나갈 글은 ${md(ahead[0].date)} ‘${ahead[0].t}’예요. 오늘 이야기는 여기까지예요!`:'오늘 이야기는 여기까지예요!');$('ph').textContent='오늘 흐름을 다 봤어요. 결재함의 지시문을 Claude에 붙여 넣어 보세요.';free4all();
 }catch(e){if(e!==0)throw e}}
const setPause=v=>{paused=v;$('pause').textContent=v?'▶ 다시 움직이기':'일시정지';$('pause').setAttribute('aria-pressed',v)};
$('go').onclick=dayRun;$('pause').onclick=()=>setPause(!paused);$('fast').onclick=()=>{speed=speed===1?2:1;$('fast').setAttribute('aria-pressed',speed===2)};
free4all();
