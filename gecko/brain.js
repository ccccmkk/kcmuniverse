// 행동: 제너레이터 하나가 행동 하나. yield 할 때마다 한 프레임이 지나고 dt를 받는다
import * as T from 'three';
import {clamp,lerp,smooth,damp,wrap} from './gecko.js';
import {PATCH,toWorld,toPatch,support,DISH,FEED,W,D} from './world.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), rnd=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.random()*a.length|0];

export class Brain{
  constructor(g,fx){
    this.g=g; this.fx=fx; this.patch=PATCH.rock; this.job=null; this.kind=''; this.busy=false; this.calm=.5; this.bugs=[]; this.next=1;
    g.groundY=k=>{ const w=g.frame.localToWorld(this._w.set(k.x,0,k.z)); return support(this.patch,w.x,w.z); }; this._w=V();
    g.clampFoot=f=>{ const p=this.patch,w=g.frame.localToWorld(this._w.set(f.x,0,f.z)),b=p.foot||null; let [a,c]=toPatch(p,w);
      if(b){ a=clamp(a,b[0]+.4,b[1]-.4); c=clamp(c,b[2]+.4,b[3]-.4); } else if(p.id==='floor'){ a=clamp(a,-W+.6,W-.6); c=clamp(c,-D+.6,D-.5); } else return;
      toWorld(p,a,c,w); g.frame.worldToLocal(w); f.x=w.x; f.z=w.z; };
    this.sit('rock',3.6,-.8,-.55);
  }
  basis(p,dir){ const y=p.n,x=dir.clone().addScaledVector(y,-dir.dot(y)).normalize(),z=V().crossVectors(x,y); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z)); }
  sit(id,a,b,ang){ const p=PATCH[id]; this.patch=p; const d=p.u.clone().multiplyScalar(Math.cos(ang)).addScaledVector(p.v,-Math.sin(ang)); this.g.air=0; this.g.place(toWorld(p,a,b),this.basis(p,d)); }
  run(kind,gen){ if(this.busy) return false; const g=this.g; g.v=g.turn=g.lunge=0; g.mouthT=0; g.tong.e=0; g.wag=0; g.lookAt=null; g.lookK=5; g.lookT.r=0; this.crouchT=0; this.kind=kind; this.job=gen; return true; }
  get where(){ return toPatch(this.patch,this.g.frame.localToWorld(this._w.copy(this.g.p[12]).setY(0))); }
  update(dt){
    const g=this.g; g.crouch=damp(g.crouch,this.crouchT||0,10,dt);
    if(!this.job){ this.next-=dt; if(this.next<=0) this.choose(); }
    if(this.job){ this.dt=dt; const r=this.job.next(dt); if(r.done){ this.job=null; this.kind=''; g.v=g.turn=0; this.next=rnd(.4,2.4)*(1.6-this.calm); } }
    // 면 밖으로 새지 않게 가슴 위치를 조금씩 되민다
    if(!this.busy){ const [a,b]=this.where,q=this.patch.b,ca=clamp(a,q[0]-1.5,q[1]+1.5),cb=clamp(b,q[2]-.8,q[3]+.8); if(ca!==a||cb!==b){ const w=toWorld(this.patch,ca,cb); g.frame.worldToLocal(w); g.p[12].x=damp(g.p[12].x,w.x,6,dt); g.p[12].z=damp(g.p[12].z,w.z,6,dt); } }
    if(this.patch.id==='floor'&&!this.busy) this.avoid(dt);
    g.update(dt);
  }
  // 바닥에서는 은신처 다리와 급수통을 비켜 간다. 주둥이, 머리, 가슴 순으로 밀어낸다
  avoid(dt){ const g=this.g,p=this._a??=V(),c=g.p[12]; for(const k of [0,1,2]){ k?(k===1?g.headPos(p):g.chest(p)):g.mouthPos(p); let dx=0,dz=0;
      if(p.z<2.9&&((p.x>-5&&p.x<0)||(p.x>5.6&&p.x<10.8))) dz=2.9-p.z; const fx=p.x-FEED.x,fz=p.z-FEED.z,fd=Math.hypot(fx,fz),R=4.3; if(fd<R){ dx=fx/(fd||1)*(R-fd); dz+=fz/(fd||1)*(R-fd); }
      if(dx||dz){ const k2=1-Math.exp(-12*dt); p.set(c.x,0,c.z); g.frame.localToWorld(p); p.x+=dx*k2; p.z+=dz*k2; g.frame.worldToLocal(p); c.x=p.x; c.z=p.z; } } }
  // ---------- 기본 동작 ----------
  *wait(s){ while(s>0) s-=yield; }
  *ease(s,f){ for(let t=0;t<s;){ t+=yield; f(clamp(t/s,0,1)); } }
  *walk(w,{speed=2.6,stop=.8,max=9,look=true,stalk=false}={}){ // 걷다 멈칫하는 게 크레 걸음이라 일부러 끊는다
    const g=this.g,l=V(); let t=0,burst=rnd(.7,1.6),rest=0; if(look) g.lookAt=w;
    while(t<max){ g.toLocal(w,l); const c=g.p[12],d=Math.hypot(l.x-c.x,l.z-c.z),e=g.angleTo(l); if(d<stop) break;
      if(rest>0){ rest-=this.dt; if(rest<=0) burst=rnd(.6,stalk?1:2.2); } else { burst-=this.dt; if(burst<=0) rest=stalk?rnd(.25,.7):Math.random()<.5?rnd(.15,.6):0,burst=rest?burst:rnd(.6,1.6); }
      const back=Math.abs(e)>1.2,want=rest>0?0:speed*(back?.45:1)*clamp(d/2.2,.45,1); g.v=damp(g.v,want,rest>0?12:5,this.dt); g.turn=damp(g.turn,clamp(e*2.2,-1.45,1.45)*(rest>0?.1:clamp(.35+g.v/speed,0,1.2)),8,this.dt); t+=yield; }
    yield* this.halt(); }
  *halt(){ const g=this.g; for(let i=0;i<8;i++){ g.v*=.6; g.turn*=.5; yield; } g.v=g.turn=0; }
  *face(w,tol=.4,max=4){ const g=this.g,l=V(); let t=0; g.lookAt=w; while(t<max){ const e=g.angleTo(g.toLocal(w,l)); if(Math.abs(e)<tol) break; g.turn=damp(g.turn,Math.sign(e)*1.35,6,this.dt); g.v=damp(g.v,1.25,6,this.dt); t+=yield; } yield* this.halt(); }
  *jump(id,a,b,dir){
    const g=this.g,to=PATCH[id],P=toWorld(to,a,b); yield* this.face(P,.7,2.2);
    g.lookAt=P; this.crouchT=1; g.wag=.55; yield* this.wait(rnd(.45,.8)); g.wag=0;
    this.busy=true; g.lookAt=null; g.lookT.y=0; g.lookT.p=.15; g.v=g.turn=0; g.rebase(); const p0=g.frame.position.clone(),q0=g.frame.quaternion.clone(),dist=p0.distanceTo(P);
    if(!dir){ dir=P.clone().sub(p0); if(!to.flat) dir.set(dir.x*.35,Math.abs(dir.y)*.4+dist*.5,dir.z*.35); else { dir.y=0; if(id!=='floor') dir.set(Math.sign(dir.x||1),0,dir.z/dist*.5); } }
    const q1=this.basis(to,dir),S=clamp(.24+dist*.018,.36,.8),arc=1.5+dist*.10; this.crouchT=0; g.lift=0; this.fx.sound('jump');
    const off=this.patch.n.clone().multiplyScalar(1.2); let t=0,n=0;
    while(t<1){ t=Math.min(1,t+(yield)/S); g.air=smooth(t*5)*(1-smooth((t-.86)/.14)*.6); const e=t; g.frame.position.lerpVectors(p0,P,e).addScaledVector(V(0,1,0),arc*4*t*(1-t)).addScaledVector(off,Math.sin(Math.PI*Math.min(1,t*2))*.6*(1-t)); g.frame.quaternion.slerpQuaternions(q0,q1,smooth((t-.12)/.75)); }
    g.frame.position.copy(P); g.frame.quaternion.copy(q1); this.patch=to; this.busy=false; g.crouch=1.1; this.fx.sound('land'); this.fx.landed(id);
    for(let k=0;k<12;k++){ g.air*=.62; yield; } g.air=0; for(const l of g.legs) l.pitch=0; yield* this.wait(.35);
  }
  *go(id,a,b){ if(this.patch.id===id) yield* this.walk(toWorld(this.patch,a,b)); else yield* this.jump(id,a,b); }
  // ---------- 행동 ----------
  *lickEye(){ // 눈꺼풀이 없어서 혀로 눈을 닦는다
    const g=this.g,s=Math.random()<.5?1:-1; g.lookAt=null; g.lookT.y=rnd(-.2,.2); g.lookT.p=.12; yield* this.wait(.3); g.mouthT=.42; g.tong.side=s; const eye=V(1.95,.12,s*1.0);
    for(let k=0;k<(Math.random()<.4?2:1);k++){ this.fx.sound('lick'); yield* this.ease(.20,t=>{ g.tong.e=smooth(t); g.tong.to.copy(eye).add(V(.32,-.34,.02*s)); });
      yield* this.ease(.42,t=>{ g.tong.to.set(eye.x+.32-.62*t,eye.y-.34+Math.sin(t*Math.PI*.9)*.72,eye.z+.05*s); g.lookT.r=-.10*s*Math.sin(t*Math.PI); }); yield* this.ease(.16,t=>g.tong.e=1-smooth(t)); }
    g.tong.e=0; g.mouthT=0; g.tong.side=0; this.fx.did('eyelick'); yield* this.wait(.5); }
  *lick(n,f){ const g=this.g; g.tong.side=0; for(let k=0;k<n;k++){ g.mouthT=.38; this.fx.sound('lick'); yield* this.ease(.11,t=>{ g.tong.e=t; g.tong.to.set(4.45,-.98,Math.sin(k*2)*.12); }); f?.(k); yield* this.ease(.13,t=>g.tong.e=1-t); g.mouthT=.08; yield* this.wait(rnd(.10,.26)); if(k%6===5) yield* this.wait(rnd(.4,.9)); } g.tong.e=0; g.mouthT=0; }
  *gaze(){ const g=this.g; g.lookK=rnd(3,9); for(let i=0;i<rnd(1,4);i++){ g.lookAt=null; g.lookT.y=rnd(-.95,.95); g.lookT.p=rnd(-.35,.5); g.lookT.r=Math.random()<.25?rnd(-.3,.3):0; yield* this.wait(rnd(.7,2.6)); } }
  *wander(){ const q=this.patch.b; yield* this.walk(toWorld(this.patch,rnd(q[0],q[1]),rnd(q[2],q[3])),{speed:rnd(1.8,3.6)}); }
  *stretch(){ const g=this.g; yield* this.ease(.7,t=>{ g.lift=.22*smooth(t); g.lookT.p=.5*t; }); yield* this.wait(.8); yield* this.ease(.7,t=>g.lift=.22*(1-smooth(t))); }
  *peek(){ const g=this.g; g.lookAt=null; g.lookK=2.5; g.lookT.p=-.42; g.lookT.y=rnd(-.4,.4); yield* this.wait(rnd(3,7)); }
  *tailwag(){ this.g.wag=.8; yield* this.wait(rnd(.8,1.6)); this.g.wag=0; }
  *hop(){ const ids=Object.keys(PATCH).filter(k=>k!==this.patch.id&&(k!=='glass'||this.calm<.65)); const id=pick(ids),q=PATCH[id].b; yield* this.jump(id,rnd(q[0],q[1]),rnd(q[2],q[3])); }
  *hang(){ yield* this.jump(...pick([['glass',rnd(-4,4),-20],['back',rnd(-3,5),-31]])); yield* this.wait(1); yield* this.lick(4); yield* this.wander(); }
  choose(){ const c=this.calm,o=[['gaze',3],['lickEye',1.5],['wander',2.6*(1.2-c)],['peek',this.patch.flat&&this.patch.id!=='floor'?2*c:0],['stretch',.5],['tailwag',.3],['hop',1.7*(1.15-c)],['hang',.35*(1.1-c)]];
    if(this.bugs.length&&this.fx.hungry()) return this.hunt(); let s=o.reduce((a,b)=>a+b[1],0)*Math.random(); for(const [k,w] of o) if((s-=w)<=0) return this.run(k,this[k]()); }
  // 부르면 온다
  come(id,a,b){ const q=PATCH[id].b,me=this; return this.run('come',(function*(){ yield* me.go(id,clamp(a,q[0],q[1]),clamp(b,q[2],q[3])); yield* me.wait(.4); yield* me.gaze(); })()); }
  eat(level){ const me=this,g=this.g; return this.run('eat',(function*(){
      const d=V(DISH.x,DISH.y+.4,DISH.z); if(me.patch.id!=='rock') yield* me.jump('rock',5.2,-2.2,V(-1,0,.1));
      const near=toWorld(PATCH.rock,4.6,-2.2); if(Math.abs(g.angleTo(g.toLocal(d)))>.6||g.chest().distanceTo(d)<4) yield* me.walk(near,{stop:1,max:4,look:false}); yield* me.face(d,.12,4); yield* me.walk(d,{speed:1.7,stop:5.9,max:14}); if(g.chest().distanceTo(d)>6.4) yield* me.walk(d,{speed:1.4,stop:5.9,max:6}); yield* me.face(d,.08,1.5);
      g.lookAt=null; g.lookT.y=g.angleTo(g.toLocal(d)); g.lookT.p=-.10; g.lookK=4; yield* me.wait(.5); yield* me.lick(16,k=>level(1-(k+1)/16)); me.fx.fed('cgd'); g.lookT.p=.1; yield* me.wait(.5); yield* me.lickEye(); })()); }
  drink(){ const me=this; return this.run('drink',(function*(){ if(me.patch.flat){ const id=pick(['back','left','glass']),q=PATCH[id].b; yield* me.jump(id,rnd(q[0]*.6,q[1]*.6),rnd(lerp(q[2],q[3],.3),q[3])); } me.g.lookT.p=-.22; yield* me.wait(.3); yield* me.lick(9); me.fx.drank(); yield* me.lickEye(); })()); }
  pet(){ const me=this,g=this.g; return this.run('pet',(function*(){ const shy=me.fx.shy(); if(Math.random()<shy){ g.lookT.y=0; me.crouchT=1; yield* me.wait(.35); me.fx.petted(false); yield* me.hop(); return; }
      me.fx.petted(true); g.lookK=2.4; g.lookT.p=.42; g.lookT.y=rnd(-.25,.25); g.lift=0; yield* me.ease(.6,t=>g.lift=.16*smooth(t)); g.wag=.25; yield* me.wait(1.7); g.wag=0; yield* me.ease(.6,t=>g.lift=.16*(1-smooth(t))); })()); }
  hunt(){ const me=this,g=this.g; return this.run('hunt',(function*(){
      let b=me.bugs[0]; if(!b) return; g.lookAt=b.p; g.lookK=9; g.pupilT=.95; yield* me.wait(.6);
      if(me.patch.id!=='floor'){ const q=PATCH.floor.b,s=b.p.x>1.5?-1:1; yield* me.jump('floor',clamp(b.p.x+s*9,q[0],q[1]),clamp(b.p.z,q[2],q[3]),V(-s,0,0)); }
      for(let tries=0;tries<5&&me.bugs.length;tries++){
        b=me.bugs.reduce((a,c)=>c.p.distanceTo(g.chest())<a.p.distanceTo(g.chest())?c:a); g.lookAt=b.p; g.lookK=10; yield* me.walk(b.p,{speed:2.1,stop:7.4,max:8,stalk:true}); yield* me.face(b.p,.16,2.4);
        me.crouchT=.9; g.wag=1; g.lookAt=b.p; yield* me.wait(rnd(.5,1)); g.wag=0; g.lookK=25; // 예비 동작 뒤에 덮친다
        me.crouchT=0; let t=0,hit=false; const m=V(); g.mouthT=.95; me.fx.sound('jump');
        while(t<.42){ g.lunge=15; const e=g.angleTo(g.toLocal(b.p)); g.h+=clamp(e,-.08,.08); if(g.mouthPos(m).distanceTo(b.p)<1.35){ hit=true; break; } t+=yield; }
        g.lunge=0; if(hit){ b.held=true; me.bugs.splice(me.bugs.indexOf(b),1); me.fx.sound('crunch'); g.lookAt=null; g.lookT.y=0; g.lookT.p=.18; for(let k=0;k<6;k++){ g.mouthT=k%2?.12:.55; b.eat=(k+1)/6; if(k%2) me.fx.sound('crunch'); yield* me.wait(.17); } g.mouthT=0; b.gone=true; me.fx.fed('cricket'); yield* me.wait(.5); yield* me.lickEye(); return; }
        g.mouthT=0; b.flee=true; yield* me.wait(.5); } })()); }
}
