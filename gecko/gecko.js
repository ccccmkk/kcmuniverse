// 개코의 몸: 메시, 뼈대, 발 IK, 척추, 혀, 눈. 행동은 brain.js가 정한다
// 모든 포즈 계산은 frame(지금 붙어 있는 면) 안에서 한다. 로컬 y가 그 면의 법선이라 바닥이든 벽이든 같은 코드로 걷는다
import * as T from 'three';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), Q=()=>new T.Quaternion();
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t, damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
export const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const TAIL=8,CHEST=12,NECK=13,HEAD=14,JAW=15;
const LEGS=[{b:16,n:CHEST,g:0,s:1},{b:19,n:CHEST,g:1,s:-1},{b:22,n:TAIL,g:1,s:1},{b:25,n:TAIL,g:0,s:-1}]; // g: 대각선끼리 함께 딛는다(트로트)
const Y=V(0,1,0),X=V(1,0,0),Z=V(0,0,1),t1=V(),t2=V(),t3=V(),t4=V(),q1=Q(),q2=Q(),q3=Q();

export async function loadGecko(progress){
  const m=await (await fetch('gecko.json')).json();
  const res=await fetch('gecko.bin'); if(!res.ok) throw Error('gecko.bin '+res.status);
  const total=m.size,rd=res.body.getReader(),buf=new Uint8Array(total); let n=0;
  for(;;){ const {done,value}=await rd.read(); if(done) break; buf.set(value,n); n+=value.length; progress(n/total*.6); }
  const tl=new T.TextureLoader(); let k=0;
  const tex=await Promise.all(['skin.webp','skin_n.webp','iris.webp'].map(async(f,i)=>{ const t=await tl.loadAsync(f); t.flipY=false; t.anisotropy=8; if(i!==1) t.colorSpace=T.SRGBColorSpace; progress(.6+.13*++k); return t; }));
  const A={uint16:Uint16Array,int8:Int8Array,uint8:Uint8Array};
  return {m,tex,at:n=>{const[o,l,t]=m.a[n];return new A[t](buf.buffer,o,l)}};
}

// 모서리 넘기: 이어진 두세 면을 x축 방향으로 펼친 한 평면에서 걷고, 그릴 때만 접는다.
// folds: [{e: 모서리 x, a: 접는 각(+ 안쪽 모서리, - 바깥 모서리)}], back이면 지금 면이 모서리 뒤쪽(x가 큰 쪽)이다
export function bend(F,back,x,rho,out){
  let s=back?-x:x; const n=F.length; let P0=0,P1=0,ph=0,sp=null,bump=0;
  for(let k=0;k<n;k++){ const f=F[back?n-1-k:k],e=back?-f.e:f.e,r0=f.a>0?rho:rho*.55,a0=e-r0; if(sp===null){ if(s<=a0){ P0=s; sp=s; break; } P0=a0; sp=a0; } else { const m=Math.min(s,a0)-sp; P0+=Math.cos(ph)*m; P1+=Math.sin(ph)*m; sp=Math.min(s,a0); if(s<=a0) break; }
    const sg=Math.sign(f.a),r=r0/Math.tan(Math.abs(f.a)/2),t=Math.min(1,(s-a0)/(2*r0)),q=ph+f.a*t; P0+=sg*r*(-Math.sin(ph)+Math.sin(q)); P1+=sg*r*(Math.cos(ph)-Math.cos(q)); if(sg<0) bump=.42*r0*Math.sin(Math.PI*t)*(rho>.5?1:0); ph=q; sp=e+r0; if(s<=sp){ sp=s; break; } }
  if(sp===null) P0=s; else if(s>sp){ P0+=Math.cos(ph)*(s-sp); P1+=Math.sin(ph)*(s-sp); }
  out.x=back?-P0:P0; out.y=P1; out.a=back?-ph:ph; out.b=bump; return out; }
const BO={x:0,y:0,a:0,b:0};

export class Gecko{
  constructor(d){
    const {m,tex,at}=d; this.m=m;
    this.frame=new T.Group(); this.rest=m.bones.map(b=>V(...b));
    this.bones=m.bones.map(b=>{ const o=new T.Bone(); o.position.set(...b); this.frame.add(o); return o; });
    const geo=k=>{ const g=new T.BufferGeometry(),q=at(k+'p'),p=new Float32Array(q.length); for(let i=0;i<q.length;i++) p[i]=m.lo[i%3]+q[i]/65535*(m.hi[i%3]-m.lo[i%3]);
      g.setAttribute('position',new T.BufferAttribute(p,3)); g.setAttribute('normal',new T.BufferAttribute(at(k+'n'),3,true));
      g.setAttribute('skinIndex',new T.BufferAttribute(at(k+'i'),4)); g.setAttribute('skinWeight',new T.BufferAttribute(at(k+'w'),4,true)); g.setIndex(new T.BufferAttribute(at(k+'f'),1)); return g; };
    // 파이어업: 크레는 밤에 활발해지면 색이 진해진다. 사진의 낮/밤 색 차이를 셰이더로 재현
    this.uni={fire:{value:0},wet:{value:0}};
    const fire=mat=>{ mat.onBeforeCompile=s=>{ Object.assign(s.uniforms,{uFire:this.uni.fire,uWet:this.uni.wet});
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uFire,uWet;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        float L=dot(diffuseColor.rgb,vec3(.3,.59,.11));
        vec3 up=mix(vec3(L),diffuseColor.rgb,1.35)*mix(.42,1.02,smoothstep(.02,.34,L));
        diffuseColor.rgb=mix(diffuseColor.rgb,max(up,0.),uFire);`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.3,uWet);')
      // 피부 밑으로 번지는 빛: 어두운 쪽 경계를 살짝 붉게 데운다(가짜 서브서피스 스캐터링)
      .replace('#include <opaque_fragment>',`float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);
        outgoingLight+=diffuseColor.rgb*vec3(1.,.62,.42)*(.05+.22*rim)*(.35+.65*dot(reflectedLight.indirectDiffuse,vec3(.6)));
        #include <opaque_fragment>`); }; return mat; };
    const g=geo('m'); g.setAttribute('uv',new T.BufferAttribute(at('mu'),2,true));
    const skin=fire(new T.MeshStandardMaterial({map:tex[0],normalMap:tex[1],normalScale:new T.Vector2(1,1),roughness:.62}));
    const h=geo('s'),sc=at('sc'),cf=new Float32Array(sc.length); for(let i=0;i<sc.length;i++) cf[i]=Math.pow(sc[i]/255,2.2); h.setAttribute('color',new T.BufferAttribute(cf,3));
    const spk=fire(new T.MeshStandardMaterial({vertexColors:true,roughness:.55}));
    this.skeleton=new T.Skeleton(this.bones,this.rest.map(p=>new T.Matrix4().makeTranslation(-p.x,-p.y,-p.z)));
    for(const [a,b] of [[g,skin],[h,spk]]){ const o=new T.SkinnedMesh(a,b); o.frustumCulled=false; o.castShadow=o.receiveShadow=true; o.bind(this.skeleton,new T.Matrix4()); this.frame.add(o); if(a===g) this.body=o; }
    // 눈
    this.eyes=[1,-1].map(s=>{
      const u={pupil:{value:.3},gaze:{value:new T.Vector2()}},e=new T.Mesh(new T.SphereGeometry(m.eye[3]*1.0,40,28),new T.MeshPhysicalMaterial({roughness:.32,clearcoat:1,clearcoatRoughness:.05,envMapIntensity:.55,color:0xffffff}));
      const ax=V(.16,.30,.94*s).normalize(),up=V(0,1,0).addScaledVector(ax,-ax.y).normalize(),fw=V().crossVectors(up,ax).multiplyScalar(s);
      e.material.onBeforeCompile=sh=>{ Object.assign(sh.uniforms,{uP:u.pupil,uG:u.gaze,uI:{value:tex[2]},uA:{value:ax},uU:{value:up},uF:{value:fw},uFire:this.uni.fire});
        sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=normalize(position);');
        sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vO;uniform float uP,uFire;uniform vec2 uG;uniform sampler2D uI;uniform vec3 uA,uU,uF;')
        .replace('#include <color_fragment>',`vec2 q=vec2(dot(vO,uF),dot(vO,uU))-uG; 
          vec3 iris=texture2D(uI,q*.52+.5).rgb; float r=length(q);
          float v=clamp(q.y/mix(.80,.70,uP),-1.,1.);
          float w=(1.-v*v)*mix(.035,.52,uP)+.012*sin(q.y*34.)*(1.-abs(v))*(1.-uP)+.004; // 물결진 세로 동공
          float d=(abs(q.x+.02*sin(q.y*7.))-w), aa=fwidth(q.x)*1.2+.006;
          float p=(1.-smoothstep(-aa,aa,d))*step(abs(v),.999);
          iris*=1.-.45*smoothstep(.12,.0,d)*(1.-p); 
          diffuseColor.rgb=mix(iris*mix(1.,.8,uFire),vec3(.006,.004,.004),p)*(1.-.75*smoothstep(.80,1.02,r));`); };
      e.position.set(m.eye[0]-this.rest[HEAD].x,m.eye[1]-this.rest[HEAD].y,m.eye[2]*s); e.castShadow=false; e.receiveShadow=true; this.bones[HEAD].add(e); return {u,e}; });
    // 혀: 곡선을 따라 매 프레임 굵기를 다시 그린다
    this.tN=14; this.tR=8; const tg=new T.BufferGeometry(),n=(this.tN+1)*this.tR,ix=[]; tg.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3)); tg.setAttribute('normal',new T.BufferAttribute(new Float32Array(n*3),3));
    for(let i=0;i<this.tN;i++) for(let j=0;j<this.tR;j++){ const a=i*this.tR+j,b=i*this.tR+(j+1)%this.tR; ix.push(a,a+this.tR,b,b,a+this.tR,b+this.tR); }
    tg.setIndex(ix); this.tongue=new T.Mesh(tg,new T.MeshPhysicalMaterial({color:0xd9565f,roughness:.42,clearcoat:.25,envMapIntensity:.6,side:T.DoubleSide})); this.tongue.frustumCulled=false; this.bones[HEAD].add(this.tongue);
    // 상태
    this.h=0; this.v=0; this.turn=0; this.phase=0; this.time=Math.random()*50; this.air=0; this.crouch=0; this.lift=0;
    this.look={y:0,p:0,r:0}; this.lookT={y:0,p:0,r:0}; this.lookK=5; this.lookAt=null; this.mouth=0; this.mouthT=0; this.tong={e:0,to:V()}; this.wag=0; this.breath=1; this.lunge=0;
    this.pupil=.3; this.pupilT=.3; this.scale=1; this.plump=0; this.groundY=null;
    this.p=m.bones.slice(0,15).map(b=>V(b[0]-this.rest[CHEST].x,0,0));
    this.legs=LEGS.map(l=>{ const S=this.rest[l.b],E=this.rest[l.b+1],W=this.rest[l.b+2]; return {...l,S,E,W,a:S.distanceTo(E),c:E.distanceTo(W),d1:V().subVectors(E,S).normalize(),d2:V().subVectors(W,E).normalize(),
      f:V(W.x-this.rest[CHEST].x,0,W.z),yaw:0,t:1,from:V(),to:V(),y0:0,y1:0,fy:0,dur:.2}; });
  }
  // 지금 가슴 위치를 원점으로 frame을 다시 잡는다(점프 전, 면을 옮길 때)
  rebase(ang=this.h){
    this.folds=null; const h0=this.h; this.h=ang;
    const c=this.p[CHEST].clone(); c.y=0; const o=V(c.x,0,c.z),qy=Q().setFromAxisAngle(Y,this.h),inv=qy.clone().invert();
    this.frame.updateMatrixWorld(); this.frame.position.copy(this.frame.localToWorld(o)); this.frame.quaternion.multiply(qy);
    for(const k of this.p){ const y=k.y; k.y=0; k.sub(c).applyQuaternion(inv); k.y=y; }
    for(const l of this.legs){ for(const f of [l.f,l.from,l.to]) f.sub(c).applyQuaternion(inv); l.yaw-=this.h; l.y0-=this.h; l.y1-=this.h; }
    this.h=h0-ang; this.frame.updateMatrixWorld();
  }
  place(pos,quat){ this.folds=null; this.frame.position.copy(pos); this.frame.quaternion.copy(quat); this.frame.updateMatrixWorld(); this.h=0;
    this.p.forEach((k,i)=>k.set(this.m.bones[i][0]-this.rest[CHEST].x,0,0)); for(const l of this.legs){ l.t=1; this.home(l,l.f); l.yaw=0; } }
  // 펼친 좌표 v(x,y,z)를 접어서 제자리로. 돌려주는 값은 그 자리의 기울기
  fold(v,rho=2.3){ if(!this.folds) return 0; const o=bend(this.folds,this.fback,v.x,rho,BO),y=v.y+o.b; v.x=o.x-Math.sin(o.a)*y; v.y=o.y+Math.cos(o.a)*y; return o.a; }
  // 가슴이 모서리를 다 넘으면 기준 면을 새 면으로 바꾼다. 펼친 좌표는 그대로라 몸이 튀지 않는다
  flip(){ const o=bend(this.folds,false,1e3,.01,{}),c=Math.cos(o.a),s=Math.sin(o.a); const m=new T.Matrix4().makeRotationZ(o.a); m.setPosition(o.x-c*1e3,o.y-s*1e3,0); this.frame.updateMatrix(); m.premultiply(this.frame.matrix); m.decompose(this.frame.position,this.frame.quaternion,t1); this.fback=true; this.frame.updateMatrixWorld(true); }
  toLocal(w,o=V()){ return this.frame.worldToLocal(o.copy(w)); }
  chest(o=V()){ o.copy(this.p[CHEST]).setY(.8); this.fold(o); return this.frame.localToWorld(o); }
  headPos(o=V()){ return this.bones[HEAD].getWorldPosition(o); }
  mouthPos(o=V()){ return this.bones[HEAD].localToWorld(o.set(3.3,-.2,0)); }
  heading(){ return this.h; }
  angleTo(local){ const c=this.p[CHEST]; return wrap(Math.atan2(-(local.z-c.z),local.x-c.x)-this.h); }
  nodeYaw(i){ const a=this.p[Math.max(0,i-1)],b=this.p[Math.min(14,i+1)]; return Math.atan2(-(b.z-a.z),b.x-a.x); }
  home(l,o){ const yaw=l.n===CHEST?this.h:this.nodeYaw(TAIL),n=this.p[l.n],r=this.rest[l.n]; o.set(l.W.x-r.x+this.v*.10,0,l.W.z*(.93+.05*this.crouch)); o.applyAxisAngle(Y,yaw).add(t1.set(n.x,0,n.z)); return o; }

  update(dt){
    this.time+=dt; const T0=this.time,p=this.p,C=p[CHEST],air=this.air;
    // 1. 가슴이 앞장서고 등과 꼬리는 끌려온다
    this.h+=this.turn*dt; const sp=this.v+this.lunge;
    if(air<.5){ C.x+=Math.cos(this.h)*sp*dt; C.z-=Math.sin(this.h)*sp*dt; }
    this.phase+=dt*(.5+Math.abs(this.v)*1.75)*(this.v>.05?1:0);
    const CH=this.m.bones;
    const link=(i,j,max,k=0)=>{ // i가 j를 따라간다. 관절마다 꺾임 한계
      const L=Math.abs(CH[j][0]-CH[i][0]),a=p[i],b=p[j]; let ang=Math.atan2(-(b.z-a.z),b.x-a.x); const ref=j===CHEST?this.h:Math.atan2(-(p[j+1].z-b.z),p[j+1].x-b.x);
      let d=clamp(wrap(ang-ref),-max,max); if(k) d*=1-k; ang=ref+d; a.x=b.x-Math.cos(ang)*L; a.z=b.z+Math.sin(ang)*L;
      if(this.collide?.(a,i>=TAIL?(i<=TAIL+1?2.5:1.75):.62-.05*(TAIL-i))){ const dx=a.x-b.x,dz=a.z-b.z,q=Math.hypot(dx,dz)||1; a.x=b.x+dx/q*L; a.z=b.z+dz/q*L; } };
    const relax=(this.v>.05?.4:.12)*dt+air*dt*7; for(let i=CHEST-1;i>=0;i--) link(i,i+1,i>=TAIL?.19:.27,i>=TAIL?relax:relax*.6);
    // 목과 머리는 시선이 이끈다
    const lk=this.look,lt=this.lookT;
    if(this.lookAt){ this.toLocal(this.lookAt,t2); const e=this.angleTo(t2),dx=Math.hypot(t2.x-C.x,t2.z-C.z); lt.y=clamp(e,-1.15,1.15); lt.p=clamp(Math.atan2(t2.y-1.2,Math.max(dx-1.5,1)),-.6,.7); }
    for(const k of 'ypr') lk[k]=damp(lk[k],lt[k],this.lookK,dt);
    const na=this.h+lk.y*.42,ha=this.h+lk.y; p[NECK].x=C.x+Math.cos(na)*1.1; p[NECK].z=C.z-Math.sin(na)*1.1; const ma=this.h+lk.y*.72; p[HEAD].x=p[NECK].x+Math.cos(ma)*.75; p[HEAD].z=p[NECK].z-Math.sin(ma)*.75;
    // 2. 높이: 받침 높이에 맞추고, 바위 끝에서는 꼬리가 늘어진다
    const gy=k=>this.groundY&&air<.3?this.groundY(k):0, wide=(k,w)=>{ const c=Math.cos(this.h)*w,s=Math.sin(this.h)*w; let m=gy(k); for(const q of [1,-1]){ t4.set(k.x+s*q,0,k.z+c*q); const y=gy(t4); if(y>m&&y<m+1.2) m=y; } return m; }, br=Math.sin(T0*1.9)*.022*this.breath;
    const base=-.03+.05*smooth(this.v/3)-.13*this.crouch+this.lift;
    for(let i=0;i<=CHEST;i++) p[i].ty=wide(p[i],i>=TAIL?.75:.1); { let tip=true; for(let i=0;i<TAIL;i++){ if(p[i].ty>-.8){ tip=false; continue; } if(!tip) p[i].ty=0; else { t4.lerpVectors(p[i],p[i+1],.75); const y=gy(t4); if(y>-.8) p[i].ty=Math.max(y,0); } } } // 끝에서부터 공중에 뜬 마디만 늘어뜨린다
    C.y=damp(C.y,base+Math.max(C.ty,-.3),14,dt);
    for(let i=CHEST-1;i>=0;i--){ const L=Math.abs(CH[i+1][0]-CH[i][0]),slope=i>=TAIL?.25:.8; let y=i>=TAIL?base+Math.max(p[i].ty,-.12):p[i].ty+(i<4?.02:0)+air*(.9-.12*Math.abs(i-3)); y=clamp(y,p[i+1].y-L*slope,p[i+1].y+L*slope); p[i].y=damp(p[i].y,y,i>=TAIL?14:9,dt); }
    // 턱이 바닥을 파고들지 않게: 주둥이와 턱 밑의 받침 높이를 보고 고개를 든다
    if(air<.3){ let need=-9; for(const [r,j] of [[3.3,.52],[2.3,.62],[1.2,.70]]){ t4.set(p[HEAD].x+Math.cos(ha)*r,0,p[HEAD].z-Math.sin(ha)*r); const g=wide(t4,r>3?.25:.6); if(g>-1.5) need=Math.max(need,Math.asin(clamp((g+j+.05-(CH[HEAD][1]+C.y))/(r+1.0),-.9,.75))); } this.chin=damp(this.chin??need,need,need>(this.chin??-9)?22:7,dt); lk.p=Math.max(lk.p,this.chin); }
    const hy=Math.sin(lk.p); p[NECK].y=C.y+hy*.35+.03; p[HEAD].y=C.y+hy*.85+.06*this.lift;
    // 3. 뼈에 옮기기 + 걸을 때 몸통 S자, 꼬리 물결
    const amp=.17*smooth(Math.abs(this.v)/2.5)*(1-air),ph=this.phase,B=this.bones,pos=[];
    for(let i=0;i<15;i++){ const yaw=i>=NECK?0:this.nodeYaw(i); let lat=0;
      if(i<=CHEST) lat=i>=TAIL?amp*Math.sin(ph)*Math.cos((i-TAIL)/4*Math.PI*1.1)*1.1:amp*Math.sin(ph-(TAIL-i)*.62)*(1+(TAIL-i)*.16)+Math.sin(T0*1.05-(TAIL-i)*.45)*.035*(TAIL-i)*(.35+this.wag*1.9)*(1-amp*3);
      if(i<TAIL&&this.wag) lat+=Math.sin(T0*9-(TAIL-i)*.7)*.09*(TAIL-i)*this.wag;
      (pos[i]??=V()).set(p[i].x+Math.sin(yaw)*lat,p[i].y,p[i].z+Math.cos(yaw)*lat); }
    const roll=amp*.35*Math.sin(ph+.8);
    for(let i=0;i<HEAD;i++){ const a=pos[Math.max(0,i-1)],b=pos[i+1],d=t1.subVectors(b,a),yw=Math.atan2(-d.z,d.x),ra=CH[Math.max(0,i-1)],rb=CH[i+1];
      const pit=Math.atan2(d.y,Math.hypot(d.x,d.z)); B[i].quaternion.setFromAxisAngle(Y,yw).multiply(q1.setFromAxisAngle(Z,pit)).multiply(q2.setFromAxisAngle(X,i>=TAIL&&i<=CHEST?roll*((i-10)/2):0));
      B[i].position.set(pos[i].x,CH[i][1]+pos[i].y,pos[i].z); if(this.folds){ const f=this.fold(B[i].position); if(f) B[i].quaternion.premultiply(q3.setFromAxisAngle(Z,f)); } if(i>=TAIL&&i<=CHEST){ const s=1+br*(i===10||i===11?1.6:1); const f=1+this.plump*(i===TAIL||i===CHEST?.5:1); B[i].scale.set(1,s*(1+(f-1)*.5),(1+br*1.3)*f); } }
    B[HEAD].quaternion.setFromAxisAngle(Y,ha).multiply(q1.setFromAxisAngle(Z,lk.p*.9)).multiply(q2.setFromAxisAngle(X,lk.r)); B[HEAD].position.set(pos[HEAD].x,CH[HEAD][1]+pos[HEAD].y,pos[HEAD].z);
    if(this.folds){ const x=B[HEAD].position.x,up=this.folds.some(f=>f.a>0&&Math.abs(f.e-x-1.5)<5),f=bend(this.folds,this.fback,x+(up?2.7:-.2)*Math.cos(ha),2.3,{}).a; this.fold(B[HEAD].position); if(f) B[HEAD].quaternion.premultiply(q3.setFromAxisAngle(Z,f)); } // 안쪽 모서리에서는 고개를 먼저 든다
    // 턱: 조형은 입을 벌린 상태라 닫는 쪽으로 돌린다. 목 밑은 숨 쉴 때 파르르 떨린다
    this.mouth=damp(this.mouth,this.mouthT,22,dt); const J=t2.copy(this.rest[JAW]).sub(this.rest[HEAD]).applyQuaternion(B[HEAD].quaternion).add(B[HEAD].position); B[JAW].position.copy(J);
    const gul=Math.max(0,Math.sin(T0*8.5))*Math.max(0,Math.sin(T0*.7))*.012*this.breath; B[JAW].quaternion.copy(B[HEAD].quaternion).multiply(q1.setFromAxisAngle(Z,this.m.open*(1.0-this.mouth*1.9)-gul));
    // 4. 발: 땅에 붙어 있다가 몸이 멀어지면 한 걸음 옮긴다
    const moving=Math.abs(sp)>.15,slow=Math.abs(sp)<4.2,busy=[0,0]; let nb=0; for(const l of this.legs) if(l.t<1){ busy[l.g]=1; nb++; }
    let turnLeg=null; if(slow&&nb<2&&air<=.02){ let be=nb?1.75:moving?.78:.45; for(const l of this.legs) if(l.t>=1){ this.home(l,t3); this.clampFoot?.(t3); const yw=l.n===CHEST?this.h:this.nodeYaw(TAIL),e=l.f.distanceTo(t3)+Math.max(0,Math.abs(wrap(l.yaw-yw))-.35)*1.3; if(e>be){ be=e; turnLeg=l; } } }
    for(const l of this.legs){
      const n=B[l.n],yaw=l.n===CHEST?this.h:this.nodeYaw(TAIL); this.home(l,t3); if(air<=.02) this.clampFoot?.(t3);
      if(air>.02){ // 공중: 앞발은 앞으로 뻗고 뒷발은 뒤로 흘린다
        const r=this.rest[l.n],fr=l.n===CHEST; t4.set((fr?l.W.x+1.3:l.W.x-1.9)-r.x,0,l.W.z*(fr?.85:.72)).applyAxisAngle(Y,yaw).add(t1.set(p[l.n].x,0,p[l.n].z)); t4.lerp(t3,1-air); l.f.lerp(t4,1-Math.exp(-16*dt)); l.fy=damp(l.fy,.55*air,12,dt); l.t=1; l.yaw=damp(l.yaw,yaw,14,dt); l.pitch=0; }
      else { const err=l.f.distanceTo(t3),dy=Math.abs(wrap(l.yaw-yaw));
        if(l.t>=1&&(slow?l===turnLeg:!busy[1-l.g]&&(err>.62||dy>.55))){ l.t=0; l.from.copy(l.f); l.y0=l.yaw; l.dur=slow?clamp(.62/(Math.abs(sp)+1.1),.15,.34):clamp(.85/(Math.abs(sp)+1.6),.09,.30); busy[l.g]=1; }
        if(l.t<1){ l.t=Math.min(1,l.t+dt/l.dur); this.home(l,l.to); l.to.addScaledVector(t1.set(Math.cos(this.h),0,-Math.sin(this.h)),clamp(this.v,0,8)*.11); if(this.clampFoot) this.clampFoot(l.to); const e=smooth(l.t); l.f.lerpVectors(l.from,l.to,e); l.yaw=l.y0+wrap(yaw-l.y0)*e; l.fy=Math.sin(l.t*Math.PI)*.52; l.pitch=Math.sin(l.t*Math.PI)*.42; if(l.t>=1) this.onStep?.(l); }
        else { l.fy=damp(l.fy,0,20,dt); l.pitch=0; }
        // 발바닥을 받침 기울기에 맞추고, 발가락 폭 안에서 가장 높은 곳에 얹는다
        const s=.55,at=(x,z)=>{ t4.set(l.f.x+x,0,l.f.z+z); return gy(t4); },c0=gy(l.f); let a=at(s,0),b=at(-s,0),c=at(0,s),d=at(0,-s); const ok=v=>v<c0-.8?c0:v; a=ok(a);b=ok(b);c=ok(c);d=ok(d); let G=Math.max(c0,(a+b)/2,(c+d)/2)+.02; if(G<-1.2&&c0<-1.2) G=-.35;
        l.gy=damp(l.gy??G,G,25,dt); (l.nm??=V(0,1,0)).lerp(t4.set(clamp((b-a)/(2*s),-.7,.7),1,clamp((d-c)/(2*s),-.7,.7)).normalize(),1-Math.exp(-18*dt)).normalize(); }
      // 두 마디 IK
      const S=t1.copy(l.S).sub(this.rest[l.n]).applyQuaternion(n.quaternion).add(n.position),W=t2.set(l.f.x,l.W.y+l.fy+(air>.02?0:(l.gy||0)),l.f.z); let wf=0,bf0=0; if(this.folds){ bf0=bend(this.folds,this.fback,p[l.n].x,2.3,{}).a; wf=this.fold(W,.25); }
      let D=t3.subVectors(W,S),dl=D.length(); const mx=(l.a+l.c)*.985; if(dl>mx){ D.multiplyScalar(mx/dl); W.addVectors(S,D); dl=mx; } dl=Math.max(dl,Math.abs(l.a-l.c)+.15); D.normalize();
      const x=(l.a*l.a-l.c*l.c+dl*dl)/(2*dl),h=Math.sqrt(Math.max(0,l.a*l.a-x*x)); const pole=t4.set(l.n===CHEST?-.75:.85,.62,.35*l.s).applyAxisAngle(Y,yaw); if(bf0) pole.applyAxisAngle(Z,bf0); pole.addScaledVector(D,-pole.dot(D)).normalize();
      const Ex=S.x+D.x*x+pole.x*h,Ey=S.y+D.y*x+pole.y*h,Ez=S.z+D.z*x+pole.z*h; q1.setFromAxisAngle(Y,yaw); if(bf0) q1.premultiply(q3.setFromAxisAngle(Z,bf0));
      const bu=B[l.b],bf=B[l.b+1],bw=B[l.b+2]; bu.position.copy(S); bf.position.set(Ex,Ey,Ez); bw.position.copy(W);
      const r1=t3.copy(l.d1).applyQuaternion(q1); q2.setFromUnitVectors(r1,t4.set(Ex-S.x,Ey-S.y,Ez-S.z).normalize()); bu.quaternion.multiplyQuaternions(q2,q1);
      const r2=t3.copy(l.d2).applyQuaternion(q1); q2.setFromUnitVectors(r2,t4.set(W.x-Ex,W.y-Ey,W.z-Ez).normalize()); bf.quaternion.multiplyQuaternions(q2,q1);
      bw.quaternion.setFromAxisAngle(Y,l.yaw); if(l.nm&&air<.02) bw.quaternion.premultiply(q3.setFromUnitVectors(Y,l.nm)); bw.quaternion.multiply(q2.setFromAxisAngle(X,(l.pitch||0)*l.s)); if(wf) bw.quaternion.premultiply(q3.setFromAxisAngle(Z,wf)); if(air>.02) bw.quaternion.multiply(q2.setFromAxisAngle(Z,air*(l.n===CHEST?.5:-.5)));
    }
    // 5. 눈과 혀
    this.pupil=damp(this.pupil,this.pupilT,3,dt); this.eyes.forEach((e,i)=>{ e.u.pupil.value=this.pupil; const g=e.u.gaze.value; g.x=damp(g.x,clamp((lt.y-lk.y)*(i?-.2:.2),-.1,.1)+Math.sin(T0*.6+i)*.015,14,dt); g.y=damp(g.y,clamp((lt.p-lk.p)*.3,-.08,.08),14,dt); });
    this.drawTongue();
    this.frame.scale.setScalar(this.scale); this.frame.updateMatrixWorld(true);
  }
  // to: 머리 기준 좌표. side가 있으면 입 옆으로 나와 눈까지 말아 올린다
  drawTongue(){
    const e=this.tong.e; this.tongue.visible=e>.03; if(e<=.03) return;
    const o=V(1.6,-.33,0),to=this.tong.to,sd=this.tong.side||0,L=[]; const c1=sd?V(3.0,-.45,sd*.35):V(2.6,-.34,0),c2=sd?V(2.6,-.25,sd*1.75):V(lerp(o.x,to.x,.75),lerp(o.y,to.y,.6)+.05,to.z*.6);
    const at=t=>{ const u=1-t; return V().addScaledVector(o,u*u*u).addScaledVector(c1,3*u*u*t).addScaledVector(c2,3*u*t*t).addScaledVector(to,t*t*t); };
    const P=this.tongue.geometry.attributes.position,N=this.tongue.geometry.attributes.normal; let k=0;
    for(let i=0;i<=this.tN;i++){ const f=i/this.tN,c=at(f*e),d=at(Math.min(1,f*e+.02)).sub(at(Math.max(0,f*e-.02))).normalize(); const sideV=V().crossVectors(d,sd?V(0,0,1).applyAxisAngle(X,-.6*sd):Y).normalize(),upV=V().crossVectors(sideV,d);
      const cap=Math.sqrt(Math.max(0,1-Math.pow(Math.max(0,(f-.82)/.18),2))),w=(.15+.07*smooth((f-.4)/.5))*cap+.001,h=(.075+.02*f)*cap+.001;
      for(let j=0;j<this.tR;j++){ const a=j/this.tR*Math.PI*2,x=Math.cos(a),y=Math.sin(a); P.setXYZ(k,c.x+sideV.x*x*w+upV.x*y*h,c.y+sideV.y*x*w+upV.y*y*h,c.z+sideV.z*x*w+upV.z*y*h); N.setXYZ(k,sideV.x*x*.4+upV.x*y,sideV.y*x*.4+upV.y*y,sideV.z*x*.4+upV.z*y); k++; } }
    P.needsUpdate=N.needsUpdate=true;
  }
}
