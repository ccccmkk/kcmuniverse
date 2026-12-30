import * as T from 'three';
import {OrbitControls} from './OrbitControls.js';
import {loadGecko,Gecko,clamp,lerp,damp,smooth} from './gecko.js';
import {buildWorld,support,PATCH,toWorld,toPatch,W,D,H} from './world.js';
import {Brain} from './brain.js';
const $=i=>document.getElementById(i),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),HR=36e5,DAY=864e5;
// ---------- 저장 ----------
const KEY='kcm_gecko',S={name:'',born:Date.now(),t:Date.now(),food:62,water:58,bond:8,g:38,ate:0,bugs:0,days:[],poop:[],due:0,wetT:0,dot:false,snd:true,lamp:'auto'};
try{ Object.assign(S,JSON.parse(localStorage.getItem(KEY))||{}); }catch(e){}
const save=()=>{ S.t=Date.now(); try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){} };
const today=()=>{ const d=new Date(); return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate(); };
function live(ms){ const h=ms/HR; S.food=clamp(S.food-h*2.2,0,100); S.water=clamp(S.water-h*3,0,100); if(S.due&&Date.now()>S.due&&S.poop.length<3){ S.due=0; S.poop.push([Math.random()*18-8,4+Math.random()*4.5,Math.random()*6]); drawPoop(); } }
// 도전과제: 유니코인은 포털 공용 지갑으로 간다
const GOAL=[['name','이름 지어 주기',5],['cgd','슈퍼푸드 먹이기',5],['cricket1','첫 사냥 성공',5],['mist','분무하고 물 마시게 하기',5],['pet','쓰다듬기 허락받기',5],['eyelick','눈 핥는 순간 보기',5],['belly','앞유리에 붙은 배 보기',10],['clean5','똥 다섯 번 치우기',10],['cricket10','귀뚜라미 열 마리 사냥',15],['day3','사흘 돌보기',15],['bond','친밀도 100 채우기',30]];
function goal(id){ const g=GOAL.find(q=>q[0]===id); if(g&&UNI.earn('gecko',id,g[1],g[2])){ toast(`${g[1]} · 유니코인 +${g[2]}`,1); sound('coin'); hud(); } }
// ---------- 소리(파일 없이 합성) ----------
let ac; const wake=()=>{ if(!ac) try{ ac=new (window.AudioContext||webkitAudioContext)(); }catch(e){} ac?.state==='suspended'&&ac.resume(); };
function sound(k){ if(!S.snd||!ac||ac.state!=='running') return; const t=ac.currentTime,p=.92+Math.random()*.16,out=ac.createGain(); out.connect(ac.destination);
  const nz=(d,f,q,v,at=0,type='bandpass')=>{ const n=ac.sampleRate*d|0,b=ac.createBuffer(1,n,ac.sampleRate),c=b.getChannelData(0); for(let i=0;i<n;i++) c[i]=(Math.random()*2-1)*Math.pow(1-i/n,1.8); const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain(); s.buffer=b; fl.type=type; fl.frequency.value=f*p; fl.Q.value=q; g.gain.value=v; s.connect(fl).connect(g).connect(out); s.start(t+at); };
  const tn=(f0,f1,d,v,at=0,ty='sine')=>{ const o=ac.createOscillator(),g=ac.createGain(); o.type=ty; o.frequency.setValueAtTime(f0*p,t+at); o.frequency.exponentialRampToValueAtTime(f1*p,t+at+d); g.gain.setValueAtTime(v,t+at); g.gain.exponentialRampToValueAtTime(.0001,t+at+d); o.connect(g).connect(out); o.start(t+at); o.stop(t+at+d); };
  ({lick(){nz(.05,2600,3,.10);nz(.04,1500,4,.07,.05)},crunch(){nz(.06,3400,1.5,.22);nz(.05,1200,2,.14,.03)},jump(){nz(.12,700,1,.07)},land(){nz(.09,260,1,.35);tn(120,60,.08,.12)},mist(){nz(.5,6500,.6,.16);nz(.45,7200,.6,.12,.28)},chirp(){for(let i=0;i<4;i++)tn(4300,4500,.035,.018,i*.055,'triangle')},squeak(){tn(1500,2300,.07,.05,0,'triangle');tn(2100,1300,.09,.05,.09,'triangle')},coin(){tn(990,990,.07,.07,0,'square');tn(1480,1480,.22,.06,.07,'square')},tap(){tn(700,500,.04,.05,0,'square')}})[k]?.(); }
// ---------- UI ----------
const PAL={k:'#0a0418',w:'#f1ecff',y:'#ffd93c',o:'#d8842c',b:'#7fdcff',B:'#2d7fc4',g:'#7cc65a',G:'#2f6b34',p:'#f0929c',P:'#b04d62',n:'#9a6236',N:'#54301a',s:'#b3a6d9',S:'#6b5a9e',r:'#d92b3a',t:'#f3c9a2'};
const ICON={
food:'..kkk.......|.knnnk......|knonnnk.....|knnnnnpk....|knnnnppk....|.kpppppk....|..kkkkppk...|......kppk..|.......kppk.|........kppk|.........kpP|..........kk',
bug:'k.........k.|.k.......k..|..kkkkkkk...|.knnnnnnnkk.|kntnnnnnnnnk|knnnNnnNnnnk|.kNnnNnnNNk.|..kkkkkkkkk.|..k.k..k..k.|.k..k...k..k|k...k...k...|............',
mist:'..kkkkk.b..b|.kwwwwwk..b.|.kkkwwkk.b.b|..k.kk...b..|...kbbk.....|..kbbbbk....|.kbwbbbbk...|.kbwbbbBk...|.kbbbbbBk...|.kbbbbBBk...|..kBBBBk....|...kkkk.....',
pet:'....kk......|...kttk.k...|...kttkktk..|.k.kttkttk..|ktkkttkttkk.|kttkttkttktk|ktttttttttk.|.kttttttttk.|.kttttttttk.|..ktttttok..|...ktttok...|....kkkk....',
lamp:'...kkkkk....|..kyyyyyk...|.kywyyyyyk..|.kywyyyyok..|.kyyyyyyok..|.kyyyyyook..|..kyyyook...|...kyyok....|...ksssk....|...kSSSk....|....ksk.....|............',
moon:'...kkkk.....|..kyyyk.....|.kyyyk......|kyyyk.......|kyyyk....w..|kyyyk.......|kyyyyk....k.|kyyyyykkkyk.|.kyyyyyyyyk.|..kyyyyyyk..|...kkkkkk...|............',
dot:'kkkkkkkkkkk.|kyyyoookgggk|kyyyoookgggk|kyyyoookgggk|kpppbbbkyyyk|kpppbbbkyyyk|kpppbbbkyyyk|kgggyyykpppk|kgggyyykpppk|kgggyyykpppk|kkkkkkkkkkkk|............',
cam:'............|...kkkk.....|kkkssssskkk.|ksssssssssk.|ksskkkkksyk.|kskbbbBksssk|kskbwbBksssk|kskbbBBksssk|ksskkkkkssk.|kSSSSSSSSSk.|kkkkkkkkkkk.|............',
on:'.....k......|....kwk..k..|...kwwk...k.|kkkwwwk.k..k|kwwwwwk..k.k|kwwwwwk..k.k|kwwwwwk..k.k|kkkwwwk.k..k|...kwwk...k.|....kwk..k..|.....k......|............',
off:'.....k......|....kwk.....|...kwwk.....|kkkwwwk.r.r.|kwwwwwk..r..|kwwwwwk.r.r.|kwwwwwk.....|kkkwwwk.....|...kwwk.....|....kwk.....|.....k......|............',
uni:'...kkkkkk...|..kyyyyyyk..|.kywwyyyyok.|kywyyooyyyok|kywyoyyoyyok|kyyyoyyoyyok|kyyyoyyoyyok|kyyyoooyyyok|kyyyyyyyyook|.kyyyyyyook.|..kooooook..|...kkkkkk...'};
const icon=(id,el)=>{ const c=document.createElement('canvas'); c.width=c.height=12; const g=c.getContext('2d'); ICON[id].split('|').forEach((r,y)=>[...r].forEach((k,x)=>{ if(PAL[k]){ g.fillStyle=PAL[k]; g.fillRect(x,y,1,1); } })); el.querySelector('i').replaceChildren(c); };
for(const [b,i] of [['b-food','food'],['b-bug','bug'],['b-mist','mist'],['b-pet','pet'],['b-cam','cam'],['b-dot','dot'],['b-uni','uni']]) icon(i,$(b));
let tt; function toast(s,gold){ const e=$('toast'); e.textContent=s; e.className=gold?'px gold':'px'; e.hidden=false; clearTimeout(tt); tt=setTimeout(()=>e.hidden=true,gold?3200:2200); }
// 고스트 바: 줄어든 만큼 흐린 막대가 늦게 따라온다
const BAR=[['food','밥','#ff9c4a'],['water','물','#7fdcff'],['bond','친밀','#ff8fa6']]; $('bars').innerHTML=BAR.map(([k,n,c])=>`<div><b>${n}</b><span class="bar" role="meter" aria-label="${n}" id="m-${k}"><s></s><u style="background:${c}"></u></span></div>`).join('');
function mood(){ if(B?.kind==='hunt') return '사냥 중'; if(B?.kind==='eat') return '냠냠'; if(B?.kind==='drink') return '물 마시는 중'; if(B?.kind==='lickEye') return '눈 닦는 중'; if(B?.kind==='pet') return '기분 좋아'; if(S.food<25) return '배고파'; if(S.water<25) return '목말라'; if(S.poop.length) return '치워 줘'; return night>.5?'밤이라 신났어':B&&!B.patch.flat?'벽에 붙어 있어':'느긋해'; }
function hud(){ $('nm').textContent=S.name||'이름 없음'; $('sub').textContent=`${Math.floor((Date.now()-S.born)/DAY)+1}일째 · ${S.g.toFixed(1)}g · ${mood()}`; for(const [k] of BAR){ const v=S[k],m=$('m-'+k); m.setAttribute('aria-valuenow',Math.round(v)); m.classList.toggle('low',k!=='bond'&&v<25); m.children[0].style.width=m.children[1].style.width=v+'%'; }
  $('uni-n').textContent=UNI.balance; icon(night>.5?'moon':'lamp',$('b-lamp')); icon(S.snd?'on':'off',$('b-snd')); $('b-dot').setAttribute('aria-pressed',S.dot); $('b-snd').setAttribute('aria-pressed',S.snd); }
// ---------- 장면 ----------
const cv=$('view'); let R; try{ R=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'}); }catch(e){ $('load').innerHTML='<p>이 브라우저에서는 3D를 켤 수 없어. 크롬이나 사파리로 열어 줘</p>'; throw e; }
R.shadowMap.enabled=true; R.shadowMap.type=T.PCFSoftShadowMap; R.toneMapping=T.ACESFilmicToneMapping;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(33,1,.5,260); scene.background=new T.Color(0x1c181c);
{ const e=new T.Scene(),box=(w,h,d,x,y,z,c,i=1)=>{ const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:T.DoubleSide})); m.position.set(x,y,z); e.add(m); };
  box(40,30,40,0,5,0,0x8d8690,.55); box(16,.4,5,-2,19,4,0xfff4e4,11); box(5,.4,4,9,18.9,-8,0xfff4e4,5); box(.4,10,7,19.4,8,10,0xdfe8ff,3); box(39,.4,39,0,-9,0,0x6b5a4e,.8); box(30,20,.4,0,4,-19,0xd9d4e0,.8);
  const p=new T.PMREMGenerator(R); scene.environment=p.fromScene(e,.03).texture; p.dispose(); }
const sun=new T.DirectionalLight(0xfff3e2,3); sun.position.set(-13,58,34); sun.target.position.set(0,12,-2); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); Object.assign(sun.shadow.camera,{left:-24,right:24,top:26,bottom:-26,near:10,far:100}); sun.shadow.bias=-.0006; sun.shadow.normalBias=.05; sun.shadow.radius=3; sun.shadow.intensity=.78; scene.add(sun,sun.target);
const moon=new T.PointLight(0x7f9dff,0,90,1.2); moon.position.set(16,34,20); scene.add(moon);
const oc=new OrbitControls(cam,cv); Object.assign(oc,{enablePan:false,enableDamping:true,dampingFactor:.08,minDistance:9,maxDistance:78,minPolarAngle:.35,maxPolarAngle:1.68,minAzimuthAngle:-1.0,maxAzimuthAngle:1.0,rotateSpeed:.6});
let veilO=1,G,B,WD,night=0,nightT=0,wet=0,view=0,busyCam=0; const aim=V(),tmpV=V();
// ---------- 3D 도트 모드: 낮은 해상도로 그리고, 외곽선과 색 단계를 넣어 확대 ----------
const rt=new T.WebGLRenderTarget(8,8,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,type:T.HalfFloatType}); rt.depthTexture=new T.DepthTexture(8,8);
const pq=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthTest:false,uniforms:{a:{value:rt.texture},d:{value:rt.depthTexture},r:{value:new T.Vector2()},n:{value:.5},f:{value:260}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 u;uniform sampler2D a,d;uniform vec2 r;uniform float n,f;
  float z(vec2 p){float q=texture2D(d,p).r;return n*f/(f-q*(f-n));}
  float by(vec2 p){ivec2 i=ivec2(mod(p,4.));int k=i.x+i.y*4;float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return m[k]/16.-.47;}
  void main(){vec2 q=(floor(u*r)+.5)/r,e=1./r;vec3 c=vec3(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)c+=linearToOutputTexel(vec4(toneMapping(texture2D(a,q+vec2(float(i),float(j))*e/3.).rgb),1.)).rgb;c/=9.;
  float z0=z(q),o=max(max(z(q+vec2(e.x,0.)),z(q-vec2(e.x,0.))),max(z(q+vec2(0.,e.y)),z(q-vec2(0.,e.y))))-z0;
  float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.28);c=(c-.5)*1.08+.5;
  float L=max(dot(c,vec3(.3,.59,.11)),.004);c*=floor(L*17.+.5+by(floor(u*r))*.28)/17./L;                         // 디더링 + 한정된 색 단계
  o/=z0;c*=1.-.55*smoothstep(.022,.05,o)*step(z0,120.);                     // 외곽선
  gl_FragColor=vec4(clamp(c,0.,1.),1.);}`})); pq.frustumCulled=false; const ps=new T.Scene(); ps.add(pq); const pc=new T.Camera();
// 도트 모드는 캔버스 자체를 도트 격자 크기로 만들고 화면 픽셀의 정수배로 키운다. 그래야 도트 크기가 고르다
let pr=Math.min(devicePixelRatio||1,2); function size(){ const w=innerWidth,h=innerHeight,dp=devicePixelRatio||1; cam.fov=w<h?38:30; cv.style.imageRendering=S.dot?'pixelated':'auto';
  if(S.dot){ const k=Math.max(1,Math.round(Math.max(w,h)*dp/580))/dp,gw=Math.ceil(w/k),gh=Math.ceil(h/k); R.setPixelRatio(1); R.setSize(gw,gh,false); rt.setSize(gw*3,gh*3); pq.material.uniforms.r.value.set(gw,gh); cv.style.width=gw*k+'px'; cv.style.height=gh*k+'px'; cam.aspect=gw/gh; }
  else { R.setPixelRatio(pr); R.setSize(w,h,false); cv.style.width=cv.style.height=''; cam.aspect=w/h; } cam.updateProjectionMatrix(); }
addEventListener('resize',size);
// ---------- 귀뚜라미, 똥, 분무 입자 ----------
const bugM=new T.MeshStandardMaterial({color:0x7a4a22,roughness:.45}),bugD=new T.MeshStandardMaterial({color:0x2a160b,roughness:.4}); const bugs=[];
function cricket(){ const g=new T.Group(),add=(ge,m,x,y,z,rx=0,ry=0,rz=0,s)=>{ const o=new T.Mesh(ge,m); o.position.set(x,y,z); o.rotation.set(rx,ry,rz); s&&o.scale.set(...s); o.castShadow=true; g.add(o); return o; };
  const sp=new T.SphereGeometry(.3,14,10); add(sp,bugM,-.28,.34,0,0,0,.05,[1.9,.8,.85]); add(sp,bugD,.36,.38,0,0,0,0,[.8,.85,.9]); add(sp,bugM,.66,.36,0,0,0,0,[.62,.75,.75]); for(const s of [1,-1]) add(new T.SphereGeometry(.07,8,6),bugD,.76,.45,s*.17);
  const leg=(x,z,l,a,b)=>{ const c=new T.CylinderGeometry(.045,.028,l,5); add(c,bugM,x,.28,z,a,0,b); }; for(const s of [1,-1]){ leg(.45,s*.42,.62,s*1.0,.4); leg(.15,s*.44,.62,s*1.0,-.1); add(new T.CylinderGeometry(.10,.045,.95,6),bugM,-.42,.55,s*.36,s*.35,0,.85); add(new T.CylinderGeometry(.03,.02,.9,5),bugD,-.98,.45,s*.46,0,0,-.55); add(new T.CylinderGeometry(.014,.006,1.4,4),bugD,1.25,.78,s*.3,s*.3,0,-1.0); }
  g.scale.setScalar(1.05); return g; }
function dropBug(){ if(bugs.length>=4) return toast('이미 네 마리나 있어'); const m=cricket(),b={m,p:V(-7+Math.random()*18,30,4+Math.random()*4),vy:0,h:Math.random()*6,wait:1,vx:0,vz:0}; scene.add(m); bugs.push(b); B.bugs.push(b); if(hungry()&&!B.busy&&B.kind!=='eat') setTimeout(()=>B.kind!=='hunt'&&B.hunt(),900); else if(!hungry()) toast(`${S.name}는 배불러서 구경만 해`); }
function moveBugs(dt){ for(let i=bugs.length-1;i>=0;i--){ const b=bugs[i],m=b.m; if(b.gone){ scene.remove(m); bugs.splice(i,1); continue; }
    if(b.held){ G.mouthPos(b.p); m.position.copy(b.p); m.quaternion.copy(G.bones[14].getWorldQuaternion(new T.Quaternion())).multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),1.4)); m.scale.setScalar(1.05*(1-.75*b.eat||0)); continue; }
    if(b.p.y>.12||b.vy>0){ b.vy-=70*dt; b.p.y+=b.vy*dt; b.p.x+=b.vx*dt; b.p.z+=b.vz*dt; if(b.p.y<=.12){ b.p.y=.12; b.vy=b.vx=b.vz=0; } }
    else { b.wait-=dt; if(b.flee||b.wait<=0){ b.h+=(Math.random()-.5)*2.6; const f=b.flee?1.5:.7+Math.random()*.4; b.flee=false; b.wait=1.2+Math.random()*3; b.vy=13*f; b.vx=Math.cos(b.h)*9*f; b.vz=-Math.sin(b.h)*6*f; if(b.p.x<-9) b.vx=Math.abs(b.vx); if(b.p.x>14) b.vx=-Math.abs(b.vx); if(b.p.z<4.4) b.vz=Math.abs(b.vz); if(b.p.z>8) b.vz=-Math.abs(b.vz); b.h=Math.atan2(-b.vz,b.vx); if(Math.random()<.5) sound('chirp'); } }
    b.p.x=clamp(b.p.x,-11,16); b.p.z=clamp(b.p.z,3.4,9.2); m.position.copy(b.p); m.rotation.set(0,b.h,clamp(b.vy*.02,-.4,.4)); } }
const poopG=new T.Group(); scene.add(poopG);
function drawPoop(){ poopG.clear(); S.poop.forEach(([x,z,r],i)=>{ const g=new T.Group(),a=new T.Mesh(new T.CapsuleGeometry(.24,.8,5,10),new T.MeshStandardMaterial({color:0x2a1a10,roughness:.5})),b=new T.Mesh(new T.SphereGeometry(.24,10,8),new T.MeshStandardMaterial({color:0xe9e2d2,roughness:.7})); a.rotation.z=Math.PI/2; b.position.set(.62,0,.05); b.scale.set(1,.8,.9); a.castShadow=b.castShadow=true; g.add(a,b); g.position.set(x,.3,z); g.rotation.y=r; g.userData.i=i; poopG.add(g); }); }
const MN=240,mp=new Float32Array(MN*3).fill(-99),mv=Array.from({length:MN},()=>({l:0,v:V()})),mg=new T.BufferGeometry(); mg.setAttribute('position',new T.BufferAttribute(mp,3)); const mt=(()=>{ const c=document.createElement('canvas'); c.width=c.height=32; const g=c.getContext('2d'),q=g.createRadialGradient(16,16,0,16,16,16); q.addColorStop(0,'#fff'); q.addColorStop(1,'#fff0'); g.fillStyle=q; g.fillRect(0,0,32,32); return new T.CanvasTexture(c); })();
const mist=new T.Points(mg,new T.PointsMaterial({map:mt,size:1.5,transparent:true,opacity:.22,depthWrite:false,color:0xe8f4ff})); mist.frustumCulled=false; scene.add(mist);
function spray(){ mv.forEach((m,i)=>{ m.l=1+Math.random()*1.2; mp.set([14+Math.random()*2,30+Math.random()*3,14],i*3); m.v.set(-6-Math.random()*26,-2-Math.random()*20,-5-Math.random()*15); }); }
function moveMist(dt){ let on=false; mv.forEach((m,i)=>{ if(m.l>0){ on=true; m.l-=dt; m.v.multiplyScalar(1-2.0*dt); m.v.y-=3*dt; mp[i*3]+=m.v.x*dt; mp[i*3+1]+=m.v.y*dt; mp[i*3+2]+=m.v.z*dt; if(m.l<=0) mp[i*3+1]=-99; } }); if(on) mg.attributes.position.needsUpdate=true; }
// ---------- 돌보기 ----------
const hungry=()=>S.food<92; const up=(k,v)=>{ S[k]=clamp(S[k]+v,0,100); if(k==='bond'&&S.bond>=100) goal('bond'); hud(); save(); };
const fx={sound,hungry,shy:()=>clamp(.42-S.bond/110,0,.4),
  fed(k){ up('food',k==='cgd'?34:16); up('bond',k==='cgd'?2:3); S.g=Math.min(55,S.g+(k==='cgd'?.12:.08)); S.ate++; if(!S.due) S.due=Date.now()+(3+Math.random()*5)*HR; if(k==='cgd'){ goal('cgd'); } else { S.bugs++; goal('cricket1'); if(S.bugs>=10) goal('cricket10'); } toast(k==='cgd'?`${S.name}, 숟가락까지 싹싹 핥았어`:`사냥 성공! 지금까지 ${S.bugs}마리`); save(); },
  drank(){ up('water',38); up('bond',1); goal('mist'); }, petted(ok){ if(ok){ if(Date.now()-(fx.last||0)>8000) up('bond',1.5); fx.last=Date.now(); goal('pet'); navigator.vibrate?.(12); } else { sound('squeak'); toast('놀라서 도망갔어. 먹이를 주면 친해져'); } },
  landed(){}, did(k){ if(k==='eyelick'&&aim.distanceTo(cam.position)<60) goal('eyelick'); } };
const act=f=>()=>{ wake(); sound('tap'); if(!G) return; if(B.busy) return setTimeout(f,700); f(); };
// 숟가락 주기: 개코 앞에 내밀고, 손가락으로 끌어 옮길 수 있다
const SP={p:V(),to:V(),k:0,on:false,show(){ const P=B.patch,b=P.b,[a,c]=toPatch(P,G.mouthPos()),f=G.mouthPos().sub(G.chest()); f.addScaledVector(P.n,-f.dot(P.n)).normalize(); const d=G.mouthPos().addScaledVector(f,3.6); this.fit(d); this.p.copy(this.to).add(V(0,5,9)); this.on=true; WD.glass.visible=false; level(1); toast('숟가락을 끌어서 움직여 봐'); },
  fit(w){ const P=B.patch,b=P.b; let [a,c]=toPatch(P,w); a=clamp(a,Math.max(b[0]-4.5,-W+2),Math.min(b[1]+4.5,W-5)); c=clamp(c,b[2]-(P.id==='rock'?0:3),b[3]+4); if(P.id==='floor') c=Math.max(c,3.6); toWorld(P,a,c,this.to); this.to.addScaledVector(P.n,Math.max(0,Math.min(1.2,supportAt(P,a,c)))+.95); },
  hide(){ this.on=false; drag=false; } };
const supportAt=(P,a,c)=>{ let m=0; for(const [x,z] of [[0,0],[.5,0],[-.5,0],[0,.5],[0,1.2]]) m=Math.max(m,support(P,a+x,c+z)); return m; };
const level=l=>{ WD.paste.visible=l>.01; WD.paste.scale.set(.32*(.5+.5*l),.05+.12*l,.47*(.4+.6*l)); WD.paste.position.y=-.10+.09*l; };
let drag=false; function moveSpoon(dt){ SP.k=damp(SP.k,SP.on?1:0,SP.on?9:5,dt); WD.spoon.visible=SP.k>.02; if(!WD.spoon.visible){ if(!SP.on) WD.glass.visible=true; return; } if(SP.on) SP.p.lerp(SP.to,1-Math.exp(-(drag?16:6)*dt)); else SP.p.add(V(0,9*dt,22*dt)); WD.spoon.position.copy(SP.p); { const f=G.headPos(tmpV).sub(SP.p).setY(0).normalize(),x=-f.x*1.15,z=Math.max(.35,.75-f.z*.6),y=Math.atan2(x,z); SP.yaw=SP.yaw===undefined||SP.k<.1?y:damp(SP.yaw,y,2,dt); WD.spoon.rotation.set(0,SP.yaw,0); } }
$('b-food').onclick=act(()=>{ if(!hungry()) return toast(`${S.name}는 지금 배불러`); if(B.kind==='eat') return; B.eat(SP,level,()=>toast('먹다 말았어')); });
$('b-bug').onclick=act(dropBug);
$('b-mist').onclick=act(()=>{ sound('mist'); spray(); S.wetT=Date.now(); toast('칙칙! 습도가 올랐어'); save(); if(S.water<94&&B.kind!=='eat'&&B.kind!=='hunt') setTimeout(()=>B.kind!=='drink'&&B.drink(),1500); });
$('b-pet').onclick=act(()=>{ if(B.kind!=='eat'&&B.kind!=='hunt') B.pet(); });
$('b-lamp').onclick=act(()=>{ S.lamp=nightT?'day':'night'; light(); toast(nightT?'불을 껐어. 밤엔 색이 진해져':'불을 켰어'); save(); });
$('b-dot').onclick=act(()=>{ S.dot=!S.dot; size(); hud(); save(); toast(S.dot?'3D 도트 모드':'실사 모드'); });
$('b-snd').onclick=()=>{ S.snd=!S.snd; wake(); hud(); save(); sound('tap'); };
$('b-cam').onclick=act(()=>{ view=(view+1)%3; busyCam=1.6; toast(['전신 보기','얼굴 보기','사육장 전체'][view]); });
const light=()=>{ const h=new Date().getHours(); nightT=S.lamp==='auto'?(h>=20||h<7?1:0):S.lamp==='night'?1:0; };
// 이름
const dlg=$('dlg'); const askName=()=>{ $('name').value=S.name; dlg.showModal(); if(S.name) $('name').select(); }; $('b-name').onclick=askName; dlg.oncancel=e=>{ if(!S.name) e.preventDefault(); };
$('nform').onsubmit=e=>{ e.preventDefault(); wake(); const n=$('name').value.trim().slice(0,10); if(!n){ $('name').focus(); return; } const first=!S.name; S.name=n; if(first){ S.born=Date.now(); goal('name'); up('bond',3); setTimeout(()=>toast('바닥이나 바위를 톡 치면 불러올 수 있어'),3400); } dlg.close(); hud(); save(); };
$('b-uni').onclick=()=>{ $('goals').innerHTML=GOAL.map(([k,n,c])=>`<li class="${UNI.has('gecko',k)?'done':''}"><span>${n}</span><b>${UNI.has('gecko',k)?'받음':'+'+c}</b></li>`).join(''); $('book').showModal(); }; $('book').onclick=e=>{ if(e.target===$('book')||e.target.closest('button')) $('book').close(); };
// 톡 누르기: 개코면 쓰다듬기, 똥이면 청소, 그 밖엔 부르기
const ray=new T.Raycaster(); let dn=null; const pick=e=>ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam);
cv.addEventListener('pointerdown',e=>{ if(!SP.on) return; pick(e); if(ray.ray.distanceToPoint(SP.p)<2.6||ray.ray.distanceToPoint(V(0,.6,3).add(SP.p))<1.4){ drag=true; oc.enabled=false; e.stopImmediatePropagation(); } },true);
addEventListener('pointermove',e=>{ if(!drag) return; pick(e); const h=ray.ray.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(B.patch.n,SP.to),V()); if(h) SP.fit(h); }); for(const k of ['pointerup','pointercancel']) addEventListener(k,()=>{ if(drag){ drag=false; } oc.enabled=true; dn=drag?null:dn; });
cv.addEventListener('pointerdown',e=>{ wake(); dn=dn?null:{x:e.clientX,y:e.clientY,t:performance.now()}; busyCam=0; }); cv.addEventListener('pointercancel',()=>dn=null);
cv.addEventListener('pointerup',e=>{ const d=dn; dn=null; if(!d||!G||Math.hypot(e.clientX-d.x,e.clientY-d.y)>9||performance.now()-d.t>450) return; ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam);
  const pp=poopG.children.find(g=>ray.ray.distanceToPoint(g.position)<1.1); if(pp){ S.poop.splice(pp.userData.i,1); S.clean=(S.clean||0)+1; drawPoop(); up('bond',2); toast('깨끗해졌어'); sound('tap'); if(S.clean>=5) goal('clean5'); return; }
  const w=V(); if(G.p.some((k,i)=>ray.ray.distanceToPoint(G.bones[i].getWorldPosition(w))<(i>7?1.35:.7))){ if(B.kind!=='eat'&&B.kind!=='hunt'&&B.kind!=='pet') B.pet(); return; }
  let best=null; for(const k in PATCH){ if(k==='glass'||k==='face') continue; const p=PATCH[k],h=ray.ray.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(p.n,p.o),V()); if(!h) continue; const [a,b]=toPatch(p,h),f=p.foot||(k==='floor'?[-W,W,-D,D]:[-W,W,-H,0]); if(a<f[0]||a>f[1]||b<f[2]||b>f[3]) continue; const t=h.distanceTo(cam.position); if(!best||t<best.t) best={t,k,a,b,h}; }
  if(best&&B.kind!=='eat'&&B.kind!=='hunt'){ ring(best.h,PATCH[best.k].n); B.come(best.k,best.a,best.b); } });
const rg=new T.Mesh(new T.RingGeometry(.8,1,40),new T.MeshBasicMaterial({color:0xffd93c,transparent:true,depthWrite:false})); rg.visible=false; scene.add(rg); let rgT=0; const ring=(p,n)=>{ rg.position.copy(p).addScaledVector(n,.12); rg.quaternion.setFromUnitVectors(V(0,0,1),n); rgT=1; };
// ---------- 루프 ----------
const VIEW=[[.20,.34,40],[.30,.22,15],[.02,.12,74]]; let last=0,acc=0,slow=0,cnt=0,hudT=0;
function follow(dt){ const w=innerWidth<innerHeight?1:.72,c=V(); if(view===2) c.set(0,18,0); else if(view===1) G.headPos(c).lerp(G.mouthPos(),.4); else G.chest(c).lerp(G.headPos(),.35); if(view===0) c.y+=S.dot?0:-.5;
  const k=1-Math.exp(-(busyCam>0?5:2.4)*dt),mv=c.sub(oc.target).multiplyScalar(k); oc.target.add(mv); cam.position.add(mv); aim.copy(oc.target);
  if(busyCam>0){ busyCam-=dt; const [az,el,d]=VIEW[view],p=V(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(d*w); if(view===1){ const h=G.headPos().sub(G.chest()); p.applyAxisAngle(V(0,1,0),clamp(Math.atan2(h.x,h.z)*.5,-.7,.7)); } cam.position.lerp(p.add(oc.target),1-Math.exp(-4*dt)); }
  oc.update(); }
function frame(t){ const raw=Math.min(.1,(t-last)/1000||.016); last=t; step(raw); draw();
  // 동적 해상도: 버거우면 픽셀 비율을 낮춘다
  if(!S.dot&&raw<.1){ acc+=raw; if(++cnt===50){ const a=acc/50; acc=cnt=0; slow=a>.026?slow+1:0; if(slow>=2&&pr>1){ pr=Math.max(1,pr-.35); slow=0; size(); } else if(slow>=3&&sun.shadow.mapSize.x>1024){ sun.shadow.mapSize.set(1024,1024); sun.shadow.map?.dispose(); sun.shadow.map=null; slow=0; } } } }
function step(raw){ const dt=Math.min(raw,.034); live(raw*1000);
  night=damp(night,nightT,2.2,dt); B.calm=clamp(.72-night*.45,0,1); G.plump=clamp((S.g-38)/17,0,1)*.12; G.uni.fire.value=.12+.80*night; if(B.kind!=='hunt'&&B.kind!=='eat') G.pupilT=.06+.72*night;
  sun.intensity=lerp(2.2,.10,night); sun.color.setRGB(lerp(1,.62,night),lerp(.93,.74,night),lerp(.84,1,night)); scene.environmentIntensity=lerp(.85,.15,night); moon.intensity=95*night; R.toneMappingExposure=lerp(.98,1.25,night);
  const wt=clamp(1-(Date.now()-S.wetT)/(12*6e4),0,1); if(Math.abs(wt-wet)>.01||(wt===0&&wet)){ wet=wt; WD.wet(wt); } G.uni.wet.value=wt*.45; WD.sway.value+=dt;
  moveSpoon(dt); B.update(dt); if(B.patch.id==='glass') goal('belly'); [14,13,12,11,10,9,8,6,18,21,24,27].forEach((b,i)=>{ const w=G.bones[b].getWorldPosition(tmpV); WD.push[i].set(w.x,w.y,w.z,[1.5,1.3,1.5,1.6,1.6,1.5,1.3,.7,.9,.9,1,1][i]); }); if(B.kind!=='eat') WD.push[0].w=1.5; moveBugs(dt); moveMist(dt); if(rgT>0){ rgT-=dt*1.6; rg.visible=rgT>0; rg.scale.setScalar(1+(1-rgT)*1.6); rg.material.opacity=rgT; }
  follow(dt); { const d=tmpV.subVectors(aim,cam.position),L=d.length(); d.normalize(); const c=V(-4,26.4,2).sub(cam.position),t=c.dot(d),r=V(-4,Math.max(26.4,cam.position.y+d.y*t),2).sub(cam.position).addScaledVector(d,-t).length(),hide=t>0&&t<L+2&&r<6; veilO=damp(veilO,hide?.16:1,7,dt); for(const m of WD.veil){ m.material.transparent=veilO<.98; m.material.opacity=veilO; m.material.depthWrite=veilO>.6; } }
  if((hudT-=raw)<0){ hudT=1; hud(); } }
function draw(){ if(S.dot){ R.setRenderTarget(rt); R.render(scene,cam); R.setRenderTarget(null); R.render(ps,pc); } else R.render(scene,cam); }
try{
  const data=await loadGecko(p=>{ $('pb').style.width=Math.round(p*100)+'%'; });
  WD=buildWorld(scene,data); G=new Gecko(data); scene.add(G.frame); B=new Brain(G,fx); G.update(.016);
  live(Date.now()-S.t); if(!S.days.includes(today())){ S.days.push(today()); S.days=S.days.slice(-30); } if(S.days.length>=3) goal('day3'); drawPoop(); light(); night=nightT; size(); G.chest(oc.target); cam.position.copy(oc.target).add(V(9,14,38)); busyCam=2; hud(); save();
  await R.compileAsync(scene,cam); $('load').remove(); if(!S.name) askName();
  window.GK={G,B,S,cam,oc,step,draw,size,scene,sun,setView:v=>{view=v;busyCam=1.6},R}; if(!window.GK_TEST) R.setAnimationLoop(frame); window.ready=1;
}catch(e){ console.error(e); const l=$('load'); if(l) l.innerHTML='<p>불러오지 못했어. 인터넷을 확인하고 새로고침해 줘</p>'; }
document.addEventListener('visibilitychange',()=>{ if(document.hidden) save(); else last=performance.now(); }); addEventListener('pagehide',save); setInterval(()=>{ if(!document.hidden) save(); },15000);
