// 행동: 제너레이터 하나가 행동 하나. yield 할 때마다 한 프레임이 지나고 dt를 받는다
import * as T from 'three';
import {clamp,lerp,smooth,damp,wrap} from './gecko.js';
import {PATCH,LINK,toWorld,toPatch,support,rockH,SOLID,DISH,FEED,SHELF,ROCK,W,D} from './world.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), rnd=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.random()*a.length|0];

export class Brain{
  constructor(g,fx){
    this.g=g; this.fx=fx; this.patch=PATCH.rock; this.job=null; this.kind=''; this.busy=false; this.calm=.5; this.bugs=[]; this.next=1;
    g.groundY=k=>{ const w=this._w.set(k.x,0,k.z),P=this.seg(k.x); g.fold(w,.05); g.frame.localToWorld(w); return support(P,w.x,w.z,w.y); }; this._w=V();
    g.clampFoot=f=>{ if(g.folds){ for(const q of g.folds) if(Math.abs(f.x-q.e)<.75) f.x=q.e+(f.x<q.e?-.75:.75); return; } const p=this.patch,w=g.frame.localToWorld(this._w.set(f.x,0,f.z)),b=p.foot||null; let [a,c]=toPatch(p,w);
      if(b){ a=clamp(a,b[0]+.4,b[1]-.4); c=clamp(c,b[2]+.4,b[3]-.4); } else if(p.id==='floor'){ a=clamp(a,-W+.6,W-.6); c=clamp(c,-D+.6,D-.5); } else { b||0; }
      toWorld(p,a,c,w); this.solve(w,1.0); g.frame.worldToLocal(w); f.x=w.x; f.z=w.z; };
    g.collide=(k,r)=>{ if(g.folds) return false; if(!(this.patch.flat||this.patch.id==='back')||this.busy) return false; const w=g.frame.localToWorld(this._k.set(k.x,0,k.z)); if(!this.solve(w,r)) return false; g.frame.worldToLocal(w); k.x=w.x; k.z=w.z; return true; }; this._k=V();
    this.sit('rock',3.6,-.8,-.55);
  }
  // 물건 밖으로 밀어내기. w는 월드 좌표, r은 그 부위의 굵기. 밀었으면 true
  solve(w,r){ const id=this.patch.id; let hit=false; const circ=(x,z,R)=>{ const dx=w.x-x,dz=w.z-z,d=Math.hypot(dx,dz); if(d<R+r){ const k=(R+r)/(d||1); w.x=x+dx*k; w.z=z+dz*k+(d?0:R+r); hit=true; } };
    if(id==='back'){ if(w.x<SHELF.x1+.4+r&&w.y<SHELF.y+.15+r){ w.y=SHELF.y+.15+r; w.x+=.35; hit=true; } return hit; }
    if(id!=='rock'){ const lx=W-.1-r; if(Math.abs(w.x)>lx){ w.x=Math.sign(w.x)*lx; hit=true; } if(w.z<-D+.1+r){ w.z=-D+.1+r; hit=true; } if(w.z>D-.15-r){ w.z=D-.15-r; hit=true; } }
    if(id==='rock') circ(DISH.x,DISH.z,1.65); else if(id==='floor'){ for(const [x0,x1,z0,z1] of [[-4,-.6,-6.4,1.3],[6.3,10.1,-6.4,1.9]]){ const a=w.x-x0+r,b=x1+r-w.x,c=w.z-z0+r,d=z1+r-w.z; if(a>0&&b>0&&c>0&&d>0){ const m=Math.min(a,b,c,d); if(m===d) w.z+=d; else if(m===a) w.x-=a; else if(m===b) w.x+=b; else w.z-=c; hit=true; } } circ(FEED.x,FEED.z,3.25); circ(14.2,4,.9); }
    return hit; }
  basis(p,dir){ const y=p.n,x=dir.clone().addScaledVector(y,-dir.dot(y)).normalize(),z=V().crossVectors(x,y); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z)); }
  sit(id,a,b,ang){ const p=PATCH[id]; this.patch=p; const d=p.u.clone().multiplyScalar(Math.cos(ang)).addScaledVector(p.v,-Math.sin(ang)); this.g.air=0; this.g.place(toWorld(p,a,b),this.basis(p,d)); }
  run(kind,gen){ if(this.busy) return false; const g=this.g; g.v=g.turn=g.lunge=0; g.mouthT=0; g.tong.e=0; g.wag=0; this.free=false; if(g.folds&&!g.fback){ this.settle(); } g.lookAt=null; g.lookK=5; g.lookT.r=0; this.crouchT=0; this.kind=kind; this.job=gen; return true; }
  get where(){ return toPatch(this.patch,this.g.frame.localToWorld(this._w.copy(this.g.p[12]).setY(0))); }
  update(dt){
    const g=this.g; g.crouch=damp(g.crouch,this.crouchT||0,10,dt);
    if(!this.job){ this.next-=dt; if(this.next<=0) this.choose(); }
    if(this.job){ this.dt=dt; const r=this.job.next(dt); if(r.done){ this.job=null; this.kind=''; g.v=g.turn=0; this.next=rnd(.3,1.4); } }
    // 면 밖으로 새지 않게 가슴 위치를 조금씩 되민다
    if(g.folds&&g.fback&&Math.min(...g.p.map(k=>k.x))>g.folds[g.folds.length-1].e+1) g.folds=null;
    if(!this.busy&&!this.free&&!g.folds){ const [a,b]=this.where,q=this.patch.b,ca=clamp(a,q[0]-1.5,q[1]+1.5),cb=clamp(b,q[2]-.8,q[3]+.8); if(ca!==a||cb!==b){ const w=toWorld(this.patch,ca,cb); g.frame.worldToLocal(w); g.p[12].x=damp(g.p[12].x,w.x,6,dt); g.p[12].z=damp(g.p[12].z,w.z,6,dt); } }
    if(!this.busy&&!g.folds) this.avoid(dt);
    g.update(dt);
  }
  // 바닥에서는 은신처 다리와 급수통을 비켜 간다. 주둥이, 머리, 가슴 순으로 밀어낸다
  avoid(dt){ const g=this.g,p=this._a??=V(),c=g.p[12]; const N=this.patch.n,m=this._m??=V(),e=this._e??=V(); for(const k of [0,1,2,3]){ k?(k===1?g.headPos(p):k===2?g.chest(p):g.frame.localToWorld(p.copy(g.p[9]).setY(.8))):g.mouthPos(p); m.set(0,0,0);
      if(this.patch.flat){ e.copy(p); if(this.solve(p,[.55,1.35,1.9,1.8][k])) m.subVectors(p,e).setY(0); p.copy(e); }
      if(this.patch.id!=='floor') for(const s of SOLID){ e.subVectors(p,s.p); e.addScaledVector(N,-e.dot(N)*.6); const d=e.length(),R=s.r+(k===2?1.3:.7); if(d<R) m.addScaledVector(e,(R-d)/(d||1)); }
      if(m.lengthSq()>1e-6){ m.addScaledVector(N,-m.dot(N)).clampLength(0,1.5); p.set(c.x,0,c.z); g.frame.localToWorld(p); p.addScaledVector(m,1-Math.exp(-14*dt)); g.frame.worldToLocal(p); c.x=p.x; c.z=p.z; } } }
  // 펼친 x가 어느 면에 속하는지
  seg(x){ const g=this.g; if(!g.folds||!this.segs) return this.patch; let i=0; for(const f of g.folds) if(x>f.e) i++; return PATCH[this.segs[i]]; }
  // 넘던 중에 다른 일이 생기면 가까운 쪽 면을 기준으로 정리한다
  settle(){ const g=this.g,last=g.folds[g.folds.length-1].e; if(g.p[12].x>g.folds[0].e){ g.flip(); this.patch=PATCH[this.segs[this.segs.length-1]]; if(g.p[12].x<last+1){ this.job=null; } } else g.folds=null; }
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
    if(!dir){ dir=P.clone().sub(p0); if(!to.flat) dir.set(dir.x*.35,Math.abs(dir.y)*.4+dist*.5,dir.z*.35); else if(id==='floor') dir.set(a>4.2?1:-1,0,rnd(-.05,.12)); else if(id==='shelf') dir.set(a<-4?-1:Math.sign(dir.x||1),0,rnd(-.1,.1)); else dir.set(Math.sign(dir.x||1),0,dir.z/dist*.5); }
    const q1=this.basis(to,dir),S=clamp(.24+dist*.018,.36,.8),arc=1.5+dist*.10; this.crouchT=0; g.lift=0; this.fx.sound('jump');
    const mid=this.route(p0,P,arc); let t=0;
    while(t<1){ t=Math.min(1,t+(yield)/S); g.air=smooth(t*5)*(1-smooth((t-.86)/.14)*.6); const e=t; g.frame.position.set(0,0,0).addScaledVector(p0,(1-e)*(1-e)).addScaledVector(mid,2*e*(1-e)).addScaledVector(P,e*e); g.frame.quaternion.slerpQuaternions(q0,q1,smooth((t-.12)/.75)); }
    g.frame.position.copy(P); g.frame.quaternion.copy(q1); this.patch=to; this.busy=false; g.crouch=1.1; this.fx.sound('land'); this.fx.landed(id);
    for(let k=0;k<12;k++){ g.air*=.62; yield; } g.air=0; for(const l of g.legs) l.pitch=0; yield* this.wait(.35);
  }
  // 점프 길: 선반, 코코넛, 은신처, 덩굴을 뚫지 않는 포물선을 여러 개 중에서 고른다
  route(a,b,arc){ const q=V(),cost=m=>{ let c=0; for(let i=2;i<=16;i++){ const t=i/18; q.set(0,0,0).addScaledVector(a,(1-t)*(1-t)).addScaledVector(m,2*t*(1-t)).addScaledVector(b,t*t); q.y+=.6; const box=(x0,x1,y0,y1,z0,z1)=>{ const d=Math.min(q.x-x0,x1-q.x,q.y-y0,y1-q.y,q.z-z0,z1-q.z); if(d>0) c+=1+d; }; const near=t<.2||t>.8?0:1.6;
        box(SHELF.x0-near,SHELF.x1+near,SHELF.y-2.4-near,SHELF.y-.1+near,SHELF.z0,SHELF.z1+near); box(-9-near,1+near,25-near,27+near,-3-near,7+near); box(ROCK.x-7-near,ROCK.x+7+near,0,ROCK.y-.2+near*.5,ROCK.z-4.4,ROCK.z+4.4+near); if(near) for(const s of SOLID){ const d=q.distanceTo(s.p); if(d<s.r+1.4) c+=.6; } if(Math.abs(q.x)>W-1.2||q.z<-D+.1||q.z>D+.3||q.y<.5) c+=1.5; }
      return c+m.distanceTo(a)*.004+m.distanceTo(b)*.004; };
    let best=null,bc=1e9; const base=a.clone().lerp(b,.5); for(const x of [0,-6,6,-12,12]) for(const z of [0,5,10,15]) for(const y of [2*arc,arc,3*arc+4,-3]){ const m=base.clone().add(V(x,y,z)); const c=cost(m)+(Math.abs(x)+z)*.01; if(c<bc){ bc=c; best=m; } } return best; }
  // 모서리를 걸어서 넘는다
  *cross(L,speed=2.8){ const g=this.g,A=PATCH[L.a],l=V(); this.free=true; yield* this.walk(L.s,{speed,stop:1.1,max:16,look:false}); g.folds=null; const ahead=L.s.clone().addScaledVector(L.d,8); yield* this.face(ahead,.16,4); g.lookAt=null; g.lookT.y=0; g.lookT.p=0;
    g.frame.updateMatrixWorld(); g.toLocal(g.chest().addScaledVector(L.d,5),l); const c=g.p[12]; g.rebase(Math.atan2(-(l.z-c.z),l.x-c.x));
    let e=0; const F=L.f.map((f,i)=>{ if(i===0){ const d=f.e.clone().sub(g.frame.position).dot(L.d); e=d; } else e+=f.e; return {e,a:f.a*Math.PI/2}; }); this.segs=L.via?[L.a,L.via,L.b]:[L.a,L.b]; g.folds=F; g.fback=false; const end=F[F.length-1].e+1.6; let t=0,rest=0;
    while(g.p[12].x<end&&t<22){ if(rest>0){ rest-=this.dt; g.v=damp(g.v,0,10,this.dt); } else { g.v=damp(g.v,speed*.85,5,this.dt); if(Math.random()<this.dt*.22) rest=rnd(.3,1.4); } g.turn=damp(g.turn,clamp(-g.h*2.5+g.p[12].z*.25,-1,1)*Math.min(1,g.v),8,this.dt); g.lookT.y=Math.sin(g.time*.9)*.18; t+=yield; }
    g.flip(); this.patch=PATCH[L.b]; const q=toWorld(this.patch,...L.out); yield* this.walk(q,{speed,stop:1.6,max:14,look:false}); this.free=false; }
  // 걸어서 갈 수 있는 길 찾기(너비 우선)
  path(to){ const Q=[[this.patch.id,[]]],seen=new Set([this.patch.id]); while(Q.length){ const [k,p]=Q.shift(); if(k===to) return p; for(const L of LINK) if(L.a===k&&!seen.has(L.b)){ seen.add(L.b); Q.push([L.b,[...p,L]]); } } return []; }
  *travel(id,speed){ for(const L of this.path(id)) yield* this.cross(L,speed); }
  *go(id,a,b){ if(this.patch.id!==id) yield* this.travel(id,3.4); yield* this.walk(toWorld(PATCH[id],a,b)); }
  // ---------- 행동 ----------
  *lickEye(){ // 눈꺼풀이 없어서 혀로 눈을 닦는다
    const g=this.g,s=Math.random()<.5?1:-1; g.lookAt=null; g.lookT.y=rnd(-.2,.2); g.lookT.p=.12; yield* this.wait(.3); g.mouthT=.42; g.tong.side=s; const eye=V(1.95,.12,s*1.0);
    for(let k=0;k<(Math.random()<.4?2:1);k++){ this.fx.sound('lick'); yield* this.ease(.20,t=>{ g.tong.e=smooth(t); g.tong.to.copy(eye).add(V(.32,-.34,.02*s)); });
      yield* this.ease(.42,t=>{ g.tong.to.set(eye.x+.32-.62*t,eye.y-.34+Math.sin(t*Math.PI*.9)*.72,eye.z+.05*s); g.lookT.r=-.10*s*Math.sin(t*Math.PI); }); yield* this.ease(.16,t=>g.tong.e=1-smooth(t)); }
    g.tong.e=0; g.mouthT=0; g.tong.side=0; this.fx.did('eyelick'); yield* this.wait(.5); }
  *lick(n,f,at){ const g=this.g; g.tong.side=0; for(let k=0;k<n;k++){ g.mouthT=.38; this.fx.sound('lick'); yield* this.ease(.11,t=>{ g.tong.e=t; if(at) g.bones[14].worldToLocal(g.tong.to.copy(at)).clampLength(3.4,5); else g.tong.to.set(4.45,-.98,Math.sin(k*2)*.12); }); f?.(k); yield* this.ease(.13,t=>g.tong.e=1-t); g.mouthT=.08; yield* this.wait(rnd(.10,.26)); if(k%6===5) yield* this.wait(rnd(.4,.9)); } g.tong.e=0; g.mouthT=0; }
  *gaze(){ const g=this.g; g.lookK=rnd(3,9); for(let i=0;i<rnd(1,4);i++){ g.lookAt=null; g.lookT.y=rnd(-.95,.95); g.lookT.p=rnd(-.35,.5); g.lookT.r=Math.random()<.25?rnd(-.3,.3):0; yield* this.wait(rnd(.7,2.6)); } }
  *wander(){ const q=this.patch.b; yield* this.walk(toWorld(this.patch,rnd(q[0],q[1]),rnd(q[2],q[3])),{speed:rnd(1.8,3.6)}); }
  *stretch(){ const g=this.g; yield* this.ease(.7,t=>{ g.lift=.22*smooth(t); g.lookT.p=.5*t; }); yield* this.wait(.8); yield* this.ease(.7,t=>g.lift=.22*(1-smooth(t))); }
  *peek(){ const g=this.g; g.lookAt=null; g.lookK=2.5; g.lookT.p=-.42; g.lookT.y=rnd(-.4,.4); yield* this.wait(rnd(3,7)); }
  *tailwag(){ this.g.wag=.8; yield* this.wait(rnd(.8,1.6)); this.g.wag=0; }
  *hop(){ // 점프는 드물다: 가까운 납작한 자리로만, 겁먹었을 때나 밤에 아주 가끔
    const o={rock:['floor'],floor:['rock'],shelf:['rock'],back:['shelf'],left:['shelf'],glass:['floor']}[this.patch.id],id=pick(o),q=PATCH[id].b; yield* this.jump(id,rnd(q[0],q[1]),rnd(q[2],q[3])); }
  *roam(){ const near=[...new Set(LINK.filter(l=>l.a===this.patch.id).map(l=>l.b))]; yield* this.travel(pick(near),rnd(2.2,3.4)); yield* this.gaze(); }
  *rest(){ const g=this.g,day=this.calm>.5; g.lookAt=null; g.lookK=1.6; g.lookT.y=rnd(-.35,.35); g.lookT.p=rnd(-.12,.12); g.lookT.r=0; this.crouchT=.35; yield* this.wait(day?rnd(8,24):rnd(3,9)); this.crouchT=0; } // 배를 깔고 가만히
  *shuffle(){ const g=this.g,c=g.chest(),q=this.patch.b,[a,b]=this.where; yield* this.walk(toWorld(this.patch,clamp(a+rnd(-3,3),q[0],q[1]),clamp(b+rnd(-2,2),q[2],q[3])),{speed:rnd(1.4,2.2),stop:.7,max:5}); }
  *flee(){ const q=this.patch.b,g=this.g,[a]=this.where; yield* this.walk(toWorld(this.patch,a>(q[0]+q[1])/2?q[0]:q[1],rnd(q[2],q[3])),{speed:6.5,max:3,look:false}); }
  // 낮에는 거의 쉬고, 밤에는 천천히 돌아다닌다
  choose(){ const n=1-this.calm,night=n>.5,o=night?[['rest',2],['gaze',3],['lickEye',1],['shuffle',2],['wander',2.4],['peek',this.patch.flat&&this.patch.id!=='floor'?1:0],['stretch',.4],['tailwag',.5],['roam',2.2],['hop',.08]]
      :[['rest',4.5],['gaze',2.6],['lickEye',1.2],['shuffle',1.2],['wander',.5],['peek',this.patch.flat&&this.patch.id!=='floor'?1.6:0],['stretch',.4],['roam',.35]];
    if(this.bugs.length&&this.fx.hungry()) return this.hunt(); let s=o.reduce((a,b)=>a+b[1],0)*Math.random(); for(const [k,w] of o) if((s-=w)<=0) return this.run(k,this[k]()); }
  // 부르면 온다
  come(id,a,b){ const q=PATCH[id].b,me=this; return this.run('come',(function*(){ yield* me.go(id,clamp(a,q[0],q[1]),clamp(b,q[2],q[3])); yield* me.wait(.4); yield* me.gaze(); })()); }
  // 숟가락: 보이면 눈이 커지고 달려들어 덥석 문 다음 핥는다. sp.p는 손님이 끌어서 옮길 수 있다
  eat(sp,level,end){ const me=this,g=this.g; return this.run('eat',(function*(){
      if(me.patch.id==='glass') yield* me.jump('floor',-3,5,V(1,0,0));
      sp.show(); g.pupilT=.95; g.lookAt=sp.p; g.lookK=12; yield* me.wait(.45); g.wag=.7; me.crouchT=.6; yield* me.wait(.3); me.crouchT=0; g.wag=0; let left=14,first=true,t=0;
      while(left>0&&t<40){ const t0=g.time; g.lookAt=sp.p; g.lookK=14; const c=g.chest(),d=g.mouthPos().distanceTo(sp.p);
        if(d>1.25){ yield* me.rush(sp.p,first?9:6,.75); if(first){ first=false; g.mouthT=.7; me.fx.sound('crunch'); yield* me.wait(.12); g.mouthT=.05; yield* me.wait(.2); } }
        if(g.mouthPos().distanceTo(sp.p)<2.1) yield* me.lick(1,()=>level(--left/14),sp.p); else yield* me.wait(.1); t+=g.time-t0; }
      sp.hide(); g.lookAt=null; g.lookT.y=0; g.lookT.p=.1; if(left<=0) me.fx.fed('cgd'); else end?.(); yield* me.wait(.5); if(left<=0) yield* me.lickEye(); })()); }
  // 먹이로 돌진. 주둥이가 닿을 때까지 방향을 고치며 달린다
  *rush(w,speed,reach,max=3){ const g=this.g,l=V(),m=V(); let t=0; while(t<max){ const d=g.mouthPos(m).distanceTo(w); if(d<reach) break; const e=g.angleTo(g.toLocal(w,l)); const over=Math.abs(e)>1.5; g.turn=damp(g.turn,clamp(e*4.5,-3.4,3.4),14,this.dt); g.v=damp(g.v,(over?1.6:speed)*clamp(d/2.6,.22,1),over?14:9,this.dt); if(d<2&&d>=this._pd&&t>.8&&Math.abs(e)<.15) break; this._pd=d; t+=yield; } g.v*=.3; yield* this.halt(); }
  drink(){ const me=this; return this.run('drink',(function*(){ yield* me.shuffle(); me.g.lookAt=null; me.g.lookT.p=-.22; yield* me.wait(.3); yield* me.lick(9); me.fx.drank(); yield* me.lickEye(); })()); }
  pet(){ const me=this,g=this.g; return this.run('pet',(function*(){ const shy=me.fx.shy(); if(Math.random()<shy){ g.lookT.y=0; me.crouchT=1; yield* me.wait(.35); me.fx.petted(false); if(me.patch.flat&&Math.random()<.25) yield* me.hop(); else yield* me.flee(); return; }
      me.fx.petted(true); g.lookK=2.4; g.lookT.p=.42; g.lookT.y=rnd(-.25,.25); g.lift=0; yield* me.ease(.6,t=>g.lift=.16*smooth(t)); g.wag=.25; yield* me.wait(1.7); g.wag=0; yield* me.ease(.6,t=>g.lift=.16*(1-smooth(t))); })()); }
  hunt(){ const me=this,g=this.g; return this.run('hunt',(function*(){ // 귀뚜라미를 보면 바로 달려든다
      let b=me.bugs[0]; if(!b) return; const near=()=>me.bugs.reduce((a,c)=>c.p.distanceTo(g.chest())<a.p.distanceTo(g.chest())?c:a); g.pupilT=.95; g.lookK=14;
      let w=0; while(me.bugs[0]?.p.y>.5&&w<2.5){ g.lookAt=me.bugs[0].p; w+=yield; } if(!me.bugs.length) return; b=near(); g.lookAt=b.p; yield* me.wait(.3);
      if(me.patch.id!=='floor'){ const q=PATCH.floor.b,right=b.p.x>6; yield* me.jump('floor',right?Math.max(3.2,b.p.x-8):clamp(b.p.x+8,1,5.4),clamp(b.p.z+(b.p.x>0&&!right?(b.p.z>6?-2:2):0),q[2]+.4,q[3]),V(right?1:-1,0,0)); }
      for(let tries=0;tries<8&&me.bugs.length;tries++){ b=near(); g.lookAt=b.p; g.lookK=16; const d0=g.mouthPos().distanceTo(b.p);
        if(d0>3.4) yield* me.rush(b.p,8.5,3,3); if(!me.bugs.includes(b)) continue; yield* me.face(b.p,.22,1.4); me.crouchT=.9; g.wag=1; yield* me.wait(rnd(.18,.4)); g.wag=0; me.crouchT=0; // 꼬리를 떨며 웅크렸다가 덮친다
        g.lookAt=b.p; g.lookK=25; let t=0,hit=false; const m=V(); g.mouthT=.95; me.fx.sound('jump');
        while(t<.45){ g.lunge=16; g.h+=clamp(g.angleTo(g.toLocal(b.p)),-.09,.09); if(g.mouthPos(m).distanceTo(b.p)<1.35){ hit=true; break; } t+=yield; }
        g.lunge=0; if(hit){ b.held=true; me.bugs.splice(me.bugs.indexOf(b),1); me.fx.sound('crunch'); g.lookAt=null; g.lookT.y=0; g.lookT.p=.18; for(let k=0;k<6;k++){ g.mouthT=k%2?.12:.55; b.eat=(k+1)/6; if(k%2) me.fx.sound('crunch'); yield* me.wait(.17); } g.mouthT=0; b.gone=true; me.fx.fed('cricket'); yield* me.wait(.4); if(me.bugs.length&&me.fx.hungry()) continue; yield* me.lickEye(); return; }
        g.mouthT=0; b.flee=true; yield* me.wait(.25); } })()); }
}
