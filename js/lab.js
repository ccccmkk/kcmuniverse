{
// 시연실: 160x100 화면을 두 배로 그린다. 보일 때만 돈다.
const $=id=>document.getElementById(id);
const cv=$('lab'),x=cv.getContext('2d'); x.imageSmoothingEnabled=false;
const W=320,H=200,calm=matchMedia('(prefers-reduced-motion: reduce)');
const art=new Image(); art.src='img/lab.png';
const rnd=(a,b)=>a+Math.random()*(b-a);
let tab='hit',on=new Set(calm.matches?['flash','knock','num']:['stop','shake','knock','flash','squash','spark']),bullet='ring',map='bsp',seed=7;

// 1. 타격감
const HITS={stop:'히트스톱',shake:'화면 흔들림',knock:'넉백',flash:'히트 플래시',squash:'스쿼시',spark:'히트 스파크',ring:'충격파',num:'데미지 숫자',ghost:'잔상',slow:'슬로 모션',ember:'남는 불씨'};
let hit=null,parts=[],hold=0,shake=0,ghosts=[];
const slime={x:200,v:0,sq:0,fl:0};
function strike(){
  if(hit) return; hit={t:0,done:false};
}
function land(){
  const big=on.size;
  if(on.has('stop')) hold=.09;
  if(on.has('shake')) shake=7;
  if(on.has('knock')) slime.v=250;
  if(on.has('flash')) slime.fl=.1;
  if(on.has('squash')) slime.sq=1;
  const c=[206,150];
  if(on.has('spark')) for(let i=0;i<22;i++) parts.push({k:'s',x:c[0],y:c[1],vx:rnd(-90,260),vy:rnd(-190,80),g:380,t:0,l:rnd(.2,.5),c:['#fff','#ffd93c','#f07d18'][i%3]});
  if(on.has('ember')) for(let i=0;i<14;i++) parts.push({k:'s',x:c[0]+rnd(-20,30),y:c[1]+rnd(-10,20),vx:rnd(-12,12),vy:rnd(-38,-10),g:-6,t:0,l:rnd(.9,1.8),c:['#f07d18','#d92b3a'][i%2]});
  if(on.has('ring')) parts.push({k:'r',x:c[0],y:c[1],t:0,l:.35});
  if(on.has('num')) parts.push({k:'n',x:c[0]+8,y:c[1]-34,vx:26,vy:-120,g:330,t:0,l:.8,n:12+big*7});
}
function spr(i,px,py,sx=1,sy=1,white){
  const w=64*sx,h=64*sy;
  x.drawImage(art,i*32,0,32,32,Math.round(px-w/2),Math.round(py-h),w,h);
  if(white){ // 스프라이트 모양 그대로 하얗게
    const o=spr.o||(spr.o=Object.assign(document.createElement('canvas'),{width:32,height:32})),g=o.getContext('2d');
    g.globalCompositeOperation='source-over'; g.clearRect(0,0,32,32); g.drawImage(art,i*32,0,32,32,0,0,32,32); g.globalCompositeOperation='source-in'; g.fillStyle='#fff'; g.fillRect(0,0,32,32);
    x.drawImage(o,Math.round(px-w/2),Math.round(py-h),w,h);
  }
}
function floor(){
  x.fillStyle='#1a0f3e'; x.fillRect(-20,-20,W+40,H+40);
  x.fillStyle='#24155a'; for(let i=0;i<9;i++) x.fillRect(i*44-12,30+(i%3)*22,26,4);
  x.fillStyle='#43228a'; x.fillRect(-20,172,W+40,4); x.fillStyle='#2a1760'; x.fillRect(-20,176,W+40,50);
}
function hitScene(dt){
  if(hold>0){ hold-=dt; dt=0; }
  else if(on.has('slow')&&hit&&hit.done&&hit.t<.5) dt*=.25;
  let hx=88,att=0;
  if(hit){
    hit.t+=dt; const t=hit.t;
    if(t<.16) hx=88-t*70; else if(t<.24){ hx=77+(t-.16)/.08*78; att=1; if(on.has('ghost')) ghosts.push({x:hx,t:0}); }
    else if(t<.45){ hx=155; att=1; } else hx=155-(t-.45)/.25*67;
    if(t>=.24&&!hit.done){ hit.done=true; land(); }
    if(t>.7) hit=null;
  }
  slime.x+=slime.v*dt; slime.v*=Math.pow(.004,dt); if(!hit&&slime.x>200) slime.x+=(200-slime.x)*Math.min(1,dt*6);
  slime.sq=Math.max(0,slime.sq-dt*3.4); slime.fl=Math.max(0,slime.fl-dt); shake=Math.max(0,shake-dt*30);
  x.save(); if(shake) x.translate(Math.round(rnd(-shake,shake)),Math.round(rnd(-shake,shake)*.6));
  floor();
  ghosts=ghosts.filter(q=>(q.t+=dt)<.3); for(const q of ghosts){ x.globalAlpha=.45*(1-q.t/.3); spr(1,q.x,174); } x.globalAlpha=1;
  const w=Math.sin(slime.sq*9)*slime.sq*.42; spr(2,slime.x,174,1+w,1-w,slime.fl>0);
  spr(att,hx,174);
  parts=parts.filter(p=>(p.t+=dt)<p.l);
  for(const p of parts){
    if(p.k==='r'){ const r=p.t/p.l*76; x.strokeStyle='#fff3a0'; x.lineWidth=2+6*(1-p.t/p.l); x.beginPath(); x.arc(p.x,p.y,r,0,7); x.stroke(); continue; }
    p.vy+=p.g*dt; p.x+=p.vx*dt; p.y+=p.vy*dt;
    if(p.k==='s'){ x.fillStyle=p.c; const s=p.t<p.l*.6?6:4; x.fillRect(p.x&~1,p.y&~1,s,s); }
    else{ x.font='700 24px Galmuri,sans-serif'; x.textAlign='center'; x.lineWidth=6; x.strokeStyle='#0a0418'; x.strokeText(p.n,p.x,p.y); x.fillStyle='#ffd93c'; x.fillText(p.n,p.x,p.y); }
  }
  x.restore();
}

// 2. 탄막
const BUL={fan:'부채꼴',ring:'원형',spiral:'나선',wall:'탄막 벽',homing:'유도탄'};
let shots=[],clock=0,turn=0,me={x:160,y:170,a:0};
function fire(){
  const s=(a,v=90,o={})=>shots.push({x:160,y:46,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t:0,...o});
  const aim=Math.atan2(me.y-46,me.x-160);
  if(bullet==='fan') for(let i=-3;i<=3;i++) s(aim+i*.17,110);
  if(bullet==='ring') for(let i=0;i<20;i++) s(i/20*6.283+turn,80);
  if(bullet==='spiral') for(let i=0;i<3;i++) s(turn*3+i*2.094,95);
  if(bullet==='wall'){ const gap=Math.floor(rnd(3,17)); for(let i=0;i<21;i++) if(Math.abs(i-gap)>1) shots.push({x:i*16,y:-6,vx:0,vy:70,t:0}); }
  if(bullet==='homing') s(-1.57+rnd(-1,1),110,{h:1});
  turn+=.13;
}
function bulletScene(dt){
  clock-=dt; if(clock<=0){ fire(); clock={fan:.7,ring:.8,spiral:.07,wall:1.5,homing:.4}[bullet]; }
  me.a+=dt; me.x=160+Math.sin(me.a*1.1)*90;
  x.fillStyle='#0d0822'; x.fillRect(0,0,W,H); x.fillStyle='#24155a'; for(let i=0;i<40;i++) x.fillRect(i*83%W,(i*47+me.a*20)%H,2,2);
  spr(2,160,78); spr(0,me.x,198,.6,.6);
  shots=shots.filter(s=>(s.t+=dt)<5&&s.x>-10&&s.x<W+10&&s.y>-20&&s.y<H+10);
  for(const s of shots){
    if(s.h&&s.t>.25){ const a=Math.atan2(s.vy,s.vx),b=Math.atan2(me.y-s.y,me.x-s.x),d=Math.atan2(Math.sin(b-a),Math.cos(b-a)),n=a+Math.max(-3.2*dt,Math.min(3.2*dt,d)); s.vx=Math.cos(n)*130; s.vy=Math.sin(n)*130; }
    s.x+=s.vx*dt; s.y+=s.vy*dt;
    const p=s.x&~1,q=s.y&~1; x.fillStyle='#d92b3a'; x.fillRect(p-4,q-2,8,4); x.fillRect(p-2,q-4,4,8); x.fillStyle='#fff'; x.fillRect(p-2,q-2,4,4);
  }
}

// 3. 맵 생성: 같은 시드면 같은 맵
const MAPS={noise:'노이즈',walk:'랜덤 워크',cave:'셀룰러',bsp:'BSP',maze:'미로'};
const C=40,R=25;
function drawMap(){
  let s=seed*7919+11; const r=()=>{ s=(s+0x6D2B79F5)|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return((t^t>>>14)>>>0)/4294967296; };
  const m=Array.from({length:R},()=>Array(C).fill(0));
  let col=['#1a0f3e','#8470a6'];
  if(map==='noise'){
    const grid=k=>Array.from({length:k+2},()=>Array.from({length:k*2+2},r)),a=grid(4),b=grid(9),f=t=>t*t*(3-2*t);
    const at=(q,k,u,v)=>{ const X=u*k*1.6,Y=v*k,i=X|0,j=Y|0,p=f(X-i),w=f(Y-j); return (q[j][i]*(1-p)+q[j][i+1]*p)*(1-w)+(q[j+1][i]*(1-p)+q[j+1][i+1]*p)*w; };
    col=['#1f3f8a','#2766c8','#f6cc82','#3ba13c','#1c6b34','#b4b4cf'];
    for(let j=0;j<R;j++) for(let i=0;i<C;i++){ const h=at(a,4,i/C,j/R)*.7+at(b,9,i/C,j/R)*.3; m[j][i]=h<.38?0:h<.46?1:h<.5?2:h<.62?3:h<.72?4:5; }
  }
  if(map==='walk'){ let i=C/2|0,j=R/2|0; for(let k=0;k<900;k++){ m[j][i]=1; r()<.5?i+=r()<.5?1:-1:j+=r()<.5?1:-1; i=Math.max(1,Math.min(C-2,i)); j=Math.max(1,Math.min(R-2,j)); } }
  if(map==='cave'){
    for(let j=1;j<R-1;j++) for(let i=1;i<C-1;i++) m[j][i]=r()<.56?1:0;
    for(let k=0;k<5;k++){ const p=m.map(a=>a.slice()); for(let j=1;j<R-1;j++) for(let i=1;i<C-1;i++){ let n=0; for(let q=-1;q<2;q++) for(let w=-1;w<2;w++) n+=p[j+q][i+w]; m[j][i]=n>=5?1:0; } }
  }
  if(map==='bsp'){
    const dig=(a,b,c,d)=>{ for(let j=Math.min(b,d);j<=Math.max(b,d);j++) for(let i=Math.min(a,c);i<=Math.max(a,c);i++) m[j][i]=1; };
    const cut=(a,b,w,h,n)=>{
      if(n===0||w<13&&h<11){ const rw=4+(r()*(w-6)|0),rh=3+(r()*(h-5)|0),p=a+1+(r()*(w-rw-1)|0),q=b+1+(r()*(h-rh-1)|0); dig(p,q,p+rw-1,q+rh-1); return [p+(rw>>1),q+(rh>>1)]; }
      const v=w>=13&&(w/h>1.2||h<11),k=v?6+(r()*(w-11)|0):5+(r()*(h-9)|0);
      const A=v?cut(a,b,k,h,n-1):cut(a,b,w,k,n-1),B=v?cut(a+k,b,w-k,h,n-1):cut(a,b+k,w,h-k,n-1);
      dig(A[0],A[1],B[0],A[1]); dig(B[0],A[1],B[0],B[1]); return r()<.5?A:B;
    };
    cut(0,0,C-1,R-1,4);
  }
  if(map==='maze'){ const st=[[1,1]]; m[1][1]=1; while(st.length){ const [i,j]=st[st.length-1],o=[[2,0],[-2,0],[0,2],[0,-2]].filter(([a,b])=>m[j+b]&&i+a>0&&i+a<C-1&&j+b>0&&j+b<R-1&&!m[j+b][i+a]); if(!o.length){ st.pop(); continue; } const [a,b]=o[r()*o.length|0]; m[j+b/2][i+a/2]=1; m[j+b][i+a]=1; st.push([i+a,j+b]); } }
  for(let j=0;j<R;j++) for(let i=0;i<C;i++){ x.fillStyle=col[m[j][i]]; x.fillRect(i*8,j*8,8,8); if(col.length===2&&m[j][i]&&!(m[j-1]||[])[i]){ x.fillStyle='#58457a'; x.fillRect(i*8,j*8,8,3); } }
}

// 버튼
const TABS={hit:'타격감',bul:'탄막',map:'맵 생성'},TIP={hit:'화면을 눌러 때려 봐. 하나씩 끄면 차이가 보여',bul:'무늬를 골라 봐',map:'화면을 누르면 시드가 바뀌어 새 맵이 나와'};
const btn=(k,n,p)=>`<button class="chip px" data-k="${k}" aria-pressed="${p}">${n}</button>`;
const each=(o,f)=>Object.entries(o).map(([k,n])=>btn(k,n,f(k))).join('');
function ui(){
  $('lab-tabs').innerHTML=each(TABS,k=>k===tab);
  $('lab-tip').textContent=tab==='map'?`${TIP.map} (시드 ${seed})`:TIP[tab];
  $('lab-opts').innerHTML=tab==='hit'?each(HITS,k=>on.has(k)):tab==='bul'?each(BUL,k=>k===bullet):each(MAPS,k=>k===map);
}
$('lab-tabs').onclick=e=>{ const b=e.target.closest('button'); if(!b) return; tab=b.dataset.k; ui(); once(); };
$('lab-opts').onclick=e=>{ const b=e.target.closest('button'); if(!b) return; const k=b.dataset.k;
  if(tab==='hit'){ on.has(k)?on.delete(k):on.add(k); strike(); } else if(tab==='bul'){ bullet=k; shots=[]; clock=0; } else map=k;
  ui(); once(); };
cv.onclick=()=>{ if(tab==='hit') strike(); if(tab==='map'){ seed=1+Math.floor(Math.random()*9999); ui(); } once(); };

let seen=false,last=0,raf=0;
function frame(now){
  raf=0; const dt=Math.max(0,Math.min(.033,(now-last)/1000)); last=now;
  if(tab==='hit') hitScene(dt); else if(tab==='bul') bulletScene(dt); else drawMap();
  if(seen&&!document.hidden&&tab!=='map') raf=requestAnimationFrame(frame);
}
function once(){ if(!raf){ last=performance.now(); raf=requestAnimationFrame(frame); } }
new IntersectionObserver(e=>{ seen=e[0].isIntersecting; if(seen) once(); }).observe(cv);
document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&seen) once(); });
art.onload=once; ui();
}
