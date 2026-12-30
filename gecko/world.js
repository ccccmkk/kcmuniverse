// 사육장: 사진 속 집을 그대로 옮겼다. 흰 박스, 키친타월, 회색 은신처, 검은 선반, 초록 덩굴, 코코넛 발판, 분홍 먹이그릇, 노란 급수통
import * as T from 'three';
import {clamp,smooth} from './gecko.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const W=19,H=42,D=11; // 반폭, 높이, 반깊이
export const ROCK={x:3,y:5.9,z:-2.6}, SHELF={x0:-19,x1:9,y:19,z0:-11,z1:-2.2}, DISH={x:-1.9,y:5.9,z:-4.9,r:1.9}, FEED={x:-15.4,z:7.4};
// 바위 윗면은 울퉁불퉁하다. 위에서 내려다본 높이를 격자에 구워 두고 발, 배, 턱이 그 위에 얹히게 한다
const GN=128,GX=9,HM=new Float32Array(GN*GN).fill(-9);
function bakeRock(p,ix){ const c=v=>(v+GX)/(2*GX)*(GN-1); for(let t=0;t<ix.length;t+=3){ const a=ix[t]*3,b=ix[t+1]*3,d=ix[t+2]*3,ax=c(p[a]),az=c(p[a+2]),bx=c(p[b]),bz=c(p[b+2]),dx=c(p[d]),dz=c(p[d+2]),D=(bx-ax)*(dz-az)-(dx-ax)*(bz-az); if(Math.abs(D)<1e-6) continue;
    for(let j=Math.max(0,Math.ceil(Math.min(az,bz,dz)));j<=Math.min(GN-1,Math.max(az,bz,dz));j++) for(let i=Math.max(0,Math.ceil(Math.min(ax,bx,dx)));i<=Math.min(GN-1,Math.max(ax,bx,dx));i++){ const u=((i-ax)*(dz-az)-(dx-ax)*(j-az))/D,v=((bx-ax)*(j-az)-(i-ax)*(bz-az))/D; if(u<-.01||v<-.01||u+v>1.01) continue; const y=p[a+1]+u*(p[b+1]-p[a+1])+v*(p[d+1]-p[a+1]); if(y>HM[j*GN+i]) HM[j*GN+i]=y; } } }
// 바위 왼쪽 옆면의 튀어나온 정도. 개코가 이 면을 타고 오르내린다
export const FACE=-4.3; const SM=new Float32Array(24*32).fill(-9);
function bakeSide(p){ for(let i=0;i<p.length;i+=3){ if(p[i]>-4) continue; const y=p[i+1]+ROCK.y,z=p[i+2]+ROCK.z,u=Math.round(y/ROCK.y*23),v=Math.round((z+8)/11*31),h=FACE-(p[i]+ROCK.x); if(u<0||u>23||v<0||v>31) continue; for(const a of [-1,0,1]) for(const b of [-1,0,1]){ const q=(u+a)*32+v+b; if(u+a>=0&&u+a<24&&v+b>=0&&v+b<32&&h>SM[q]) SM[q]=h; } } }
const sideH=(y,z)=>{ const u=Math.round(clamp(y/ROCK.y,0,1)*23),v=Math.round(clamp((z+8)/11,0,1)*31),h=SM[u*32+v]; return h<-3?0:clamp(h,-.6,.8); };
export function rockH(x,z){ const u=clamp((x-ROCK.x+GX)/(2*GX)*(GN-1),0,GN-1.01),v=clamp((z-ROCK.z+GX)/(2*GX)*(GN-1),0,GN-1.01),i=u|0,j=v|0,f=u-i,g=v-j,a=HM[j*GN+i],b=HM[j*GN+i+1],c=HM[j*GN+GN+i],d=HM[j*GN+GN+i+1]; if(Math.min(a,b,c,d)<-3) return Math.max(a,b,c,d); return (a+(b-a)*f)*(1-g)+(c+(d-c)*f)*g; }
// 비켜 가야 할 것들. 점마다 반지름이 있고, 개코의 주둥이, 머리, 가슴이 그 안에 들어가면 밀려난다
export const SOLID=[];
let seed=11; const R=(a=1,b)=>{ seed=(seed*16807)%2147483647; const r=seed/2147483647; return b===undefined?r*a:a+r*(b-a); };

const lerpN=(a,b,t)=>a+(b-a)*t;
function canvas(n,f){ const c=document.createElement('canvas'); c.width=c.height=n; f(c.getContext('2d'),n); const t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.anisotropy=8; return t; }
function noise(n,oct,per,seed0){ // 이어 붙여도 티 안 나는 값 노이즈
  seed=seed0; const o=new Float32Array(n*n); let a=1,tot=0; for(let k=0;k<oct;k++){ const p=per<<k,g=Float32Array.from({length:p*p},()=>R()); tot+=a;
    for(let y=0;y<n;y++) for(let x=0;x<n;x++){ const u=x/n*p,v=y/n*p,i=u|0,j=v|0,fu=smooth(u-i),fv=smooth(v-j),A=g[j*p+i],B=g[j*p+(i+1)%p],C=g[(j+1)%p*p+i],E=g[(j+1)%p*p+(i+1)%p]; o[y*n+x]+=a*((A+(B-A)*fu)*(1-fv)+(C+(E-C)*fu)*fv); } a*=.55; }
  for(let i=0;i<o.length;i++) o[i]/=tot; return o; }
const gray=(n,f)=>canvas(n,(g,n)=>{ const d=g.createImageData(n,n); for(let i=0;i<n*n;i++){ const v=clamp(f(i%n,i/n|0,i),0,1)*255; d.data[i*4]=d.data[i*4+1]=d.data[i*4+2]=v; d.data[i*4+3]=255; } g.putImageData(d,0,0); });

// 삼면 투영: UV 없이도 바위와 나무 결이 늘어나지 않는다. 같은 높이값으로 요철도 준다
function tri(mat,tex,scale,lo,hi,bump){
  mat.onBeforeCompile=s=>{ Object.assign(s.uniforms,{tN:{value:tex},cA:{value:new T.Color(lo)},cB:{value:new T.Color(hi)}});
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW,vWN;').replace('#include <begin_vertex>','#include <begin_vertex>\n vW=(modelMatrix*vec4(position,1.)).xyz; vWN=mat3(modelMatrix)*normal;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vW,vWN; uniform sampler2D tN; uniform vec3 cA,cB;
      float triH(vec3 p){ vec3 b=pow(abs(normalize(vWN)),vec3(5.)); b/=b.x+b.y+b.z; return texture2D(tN,p.zy).r*b.x+texture2D(tN,p.xz).r*b.y+texture2D(tN,p.xy).r*b.z; }`)
    .replace('#include <color_fragment>',`float hh=triH(vW*${scale.toFixed(3)}); diffuseColor.rgb*=mix(cA,cB,hh);`)
    .replace('#include <normal_fragment_maps>',`{ vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); float ha=triH(vW*${scale.toFixed(3)}),bx=dFdx(ha)*${bump.toFixed(3)},by=dFdy(ha)*${bump.toFixed(3)};
      vec3 r1=cross(dy,normal),r2=cross(normal,dx); float dt=dot(dx,r1); normal=normalize(abs(dt)*normal-sign(dt)*(bx*r1+by*r2)); }`); };
  mat.customProgramCacheKey=()=>'tri'+scale+bump; return mat; }

export function buildWorld(scene,data){
  const S=(m,c=true)=>{ m.castShadow=c; m.receiveShadow=true; scene.add(m); return m; }, std=(c,r=.8,o={})=>new T.MeshStandardMaterial({color:c,roughness:r,...o});
  const n1=noise(256,5,4,5),n2=noise(256,3,32,9),m1=noise(512,6,4,5),m2=noise(512,4,28,9); const stone=gray(512,(x,y,i)=>Math.pow(clamp((m1[i]-.25)*1.7,0,1),1.1)*.72+m2[i]*.28-.30*smooth((.34-m2[i])/.10)), grain=gray(256,(x,y,i)=>.5+(n2[i]-.5)*1.5);
  const wood=gray(256,(x,y,i)=>.35+.4*n1[(y*256+((x/7)|0)*7)%65536]+.35*n2[((y>>1)*256+(x>>4))%65536]);
  // 벽(안쪽 면만 그려서 카메라가 옆으로 돌아도 가리지 않는다)
  const wall=tri(std(0xffffff,.55),grain,.05,'#dcd6e4','#ece7f1',.02);
  for(const [w,h,p,ry,rx] of [[W*2,H,V(0,H/2,-D),0,0],[D*2,H,V(-W,H/2,0),Math.PI/2,0],[D*2,H,V(W,H/2,0),-Math.PI/2,0]]){ const m=new T.Mesh(new T.PlaneGeometry(w,h),wall); m.position.copy(p); m.rotation.set(rx,ry,0); S(m,false); }
  const vent=new T.Mesh(new T.PlaneGeometry(11,6),std(0x2a2830,.7,{alphaMap:gray(64,(x,y)=>{const a=(x+y)%16,b=(x-y+64)%16;return a<4||b<4?1:0}),alphaTest:.5,metalness:.4})); vent.material.alphaMap.repeat.set(9,5); vent.position.set(-6,H-6,-D+.05); scene.add(vent);
  // 바닥: 엠보싱 키친타월
  const emb=canvas(256,(g,n)=>{ g.fillStyle='#8a8a8a'; g.fillRect(0,0,n,n); for(let j=0;j<8;j++) for(let i=0;i<8;i++){ const x=(i+(j%2)/2)*32+8,y=j*32+16,q=g.createRadialGradient(x,y,1,x,y,14); q.addColorStop(0,'#fff'); q.addColorStop(.7,'#bdbdbd'); q.addColorStop(1,'rgba(138,138,138,0)'); g.fillStyle=q; for(const dx of [0,n]) { g.save(); g.translate(x-dx+(dx?0:0),y); g.scale(1,.62); g.translate(-x,-y); g.fillRect(x-16,y-16,32,32); g.restore(); } } }); emb.repeat.set(5,3.4);
  const tg=new T.PlaneGeometry(W*2-1.5,D*2-1,60,36); tg.rotateX(-Math.PI/2); { const p=tg.attributes.position; for(let i=0;i<p.count;i++){ const x=p.getX(i),z=p.getZ(i); p.setY(i,.05+.07*Math.sin(x*.55+z*.3)*Math.sin(z*.7-x*.13)); } tg.computeVertexNormals(); }
  S(new T.Mesh(tg,std(0xe9e6ea,.95,{bumpMap:emb,bumpScale:2.2})),false);
  const base=new T.Mesh(new T.PlaneGeometry(W*2,D*2),std(0xc79a6d,.8)); base.rotation.x=-Math.PI/2; base.position.y=-.12; S(base,false);
  const felt=new T.Mesh(new T.CylinderGeometry(1,1,.22,40),tri(std(0xffffff,1),grain,.7,'#123f3a','#1d5c50',.16)); felt.scale.set(6.2,1,4.2); felt.position.set(9.5,.16,2.6); S(felt);
  // 앞턱: 흰 문틀과 잘린 단면, 벗겨진 나뭇잎 스티커
  const sill=new T.Mesh(new T.BoxGeometry(W*2+3,7,1.1),std(0xe4dfec,.42)); sill.position.set(0,-2.4,D+1.2); S(sill);
  const cut=new T.Mesh(new T.PlaneGeometry(W*2+3,1.12),tri(std(0xffffff,.9),stone,.12,'#b99a90','#e2c9bd',.1)); cut.rotation.x=-Math.PI/2; cut.position.set(0,1.11,D+1.2); S(cut,false);
  const desk=new T.Mesh(new T.PlaneGeometry(260,160),std(0x2b2422,.6)); desk.rotation.x=-Math.PI/2; desk.position.set(0,-6,30); S(desk,false);
  const st=new T.Mesh(new T.PlaneGeometry(9,2.6),new T.MeshStandardMaterial({transparent:true,roughness:.5,map:(()=>{ const t=canvas(256,(g)=>{ g.clearRect(0,0,256,256); g.beginPath(); g.moveTo(6,200); g.bezierCurveTo(60,60,170,30,250,40); g.bezierCurveTo(200,150,110,230,6,200); g.fillStyle='#cfd3cc'; g.fill(); g.lineWidth=5; g.strokeStyle='#8a876f'; g.stroke(); g.lineWidth=2.5; g.strokeStyle='#a19a7d'; for(let i=0;i<5;i++){ g.beginPath(); g.moveTo(40,192-i*9); g.bezierCurveTo(110,150-i*14,170,90-i*8,238,48); g.stroke(); } }); t.colorSpace=T.SRGBColorSpace; return t; })()})); st.position.set(5,-2.6,D+1.77); scene.add(st);
  // 은신처 바위
  const rq=data.at('rp'),rp=new Float32Array(rq.length); for(let i=0;i<rq.length;i++) rp[i]=rq[i]/65535*18-9; const rg=new T.BufferGeometry(); rg.setAttribute('position',new T.BufferAttribute(rp,3)); rg.setAttribute('normal',new T.BufferAttribute(data.at('rn'),3,true)); rg.setIndex(new T.BufferAttribute(data.at('rf'),1));
  const rock=S(new T.Mesh(rg,tri(std(0xffffff,.6),stone,.10,'#2c2d30','#a5a8a8',.32))); rock.position.set(ROCK.x,ROCK.y,ROCK.z); bakeRock(rp,rg.index.array); bakeSide(rp);
  // 검은 선반
  const shelf=S(new T.Mesh(new T.BoxGeometry(SHELF.x1-SHELF.x0,2.4,SHELF.z1-SHELF.z0),tri(std(0xffffff,.92),grain,.62,'#141417','#2c2b2f',.12))); shelf.position.set((SHELF.x0+SHELF.x1)/2,SHELF.y-1.2,(SHELF.z0+SHELF.z1)/2);
  // 먹이그릇: 분홍 병뚜껑 모양
  const dish=new T.Group(),pink=new T.MeshPhysicalMaterial({color:0xf0929c,roughness:.28,clearcoat:.5,side:T.DoubleSide}); { const c=new T.Mesh(new T.LatheGeometry([[0,.12],[1.25,.12],[1.32,.5],[1.5,.55],[1.58,.42],[1.5,-.5]].map(q=>new T.Vector2(...q)),44),pink); c.castShadow=c.receiveShadow=true; dish.add(c); }
  const food=new T.Mesh(new T.CylinderGeometry(1.22,1.18,.3,40),new T.MeshPhysicalMaterial({color:0xa86a3a,roughness:.25,clearcoat:.8})); food.position.y=.28; food.visible=false; dish.add(food); dish.scale.y=.74; dish.position.set(DISH.x,ROCK.y+rockH(DISH.x,DISH.z)+.1,DISH.z); scene.add(dish);
  // 급수통
  const fd=new T.Group(),yel=new T.MeshPhysicalMaterial({color:0xf2cf52,roughness:.35,clearcoat:.3,side:T.DoubleSide}),clr=new T.MeshPhysicalMaterial({color:0xf5efe0,roughness:.08,transparent:true,opacity:.28,clearcoat:1,side:T.DoubleSide,depthWrite:false});
  { const b=new T.Mesh(new T.LatheGeometry([[0,0],[3.1,0],[3.2,1.3],[2.9,2.4],[2.75,2.4],[2.7,.6],[0,.6]].map(q=>new T.Vector2(...q)),48),yel),c=new T.Mesh(new T.CylinderGeometry(2.6,2.6,6.4,48,1,false),clr),w=new T.Mesh(new T.CylinderGeometry(2.45,2.45,3.4,40),new T.MeshPhysicalMaterial({color:0xe9cf8a,roughness:.05,transparent:true,opacity:.5})); b.castShadow=b.receiveShadow=true; c.position.y=4.6; w.position.y=3; fd.add(b,w,c); } fd.position.set(FEED.x,0,FEED.z); scene.add(fd);
  // 코코넛 발판과 마 로프
  const rope=(pts,r,mat,tw=7)=>{ const cu=new T.CatmullRomCurve3(pts),L=cu.getLength(),n=Math.ceil(L*4),fr=cu.computeFrenetFrames(n); for(let k=0;k<3;k++){ const q=[]; for(let i=0;i<=n;i++){ const a=i/n*L/r/tw*Math.PI*2+k*2.094,p=cu.getPointAt(i/n); p.addScaledVector(fr.normals[i],Math.cos(a)*r*.62).addScaledVector(fr.binormals[i],Math.sin(a)*r*.62); q.push(p); } S(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(q),n,r*.62,7),mat)); } return cu; };
  const mark=scene.children.length; const jute=tri(std(0xffffff,.95),wood,.9,'#6f5238','#c9a57d',.15); rope([V(-4,H+2,2),V(-4,31,2),V(-4,26.6,2)],.42,jute);
  { const c=S(new T.Mesh(new T.CylinderGeometry(5,4.7,.75,40),tri(std(0xffffff,.85),wood,.13,'#3a2415','#a97c55',.5))); c.position.set(-4,26.4,2); c.rotation.set(.16,.3,-.05); const e=S(new T.Mesh(new T.TorusGeometry(4.86,.2,8,48),std(0x1d1410,.9))); e.position.copy(c.position); e.rotation.set(Math.PI/2+.16,0,.05); }
  const veil=scene.children.slice(mark); // 코코넛 발판과 줄: 개코를 가리면 흐려진다
  // 초록 덩굴: 꼬인 PVC 줄기 + 돌려난 잎. 잎은 전부 인스턴싱 한 번
  const vineM=new T.MeshPhysicalMaterial({color:0x55603f,roughness:.35,clearcoat:.35}); const vine=rope([V(12,H+2,-6),V(14,35,-5),V(10,29,-2),V(14.5,23,1),V(11,17,-1),V(14.6,11.5,2.5),V(11.6,7.4,3.6),V(14.5,2.2,4)],.62,vineM,8);
  { const n=Math.round(vine.getLength()/1.2); for(let i=0;i<=n;i++) SOLID.push({p:vine.getPointAt(i/n),r:1.7}); } const leaves=[]; const whorl=(p,dir,n,len,wd,col,droop)=>{ const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),dir),a0=R(6); for(let i=0;i<n;i++){ const a=a0+i/n*6.283+R(-.25,.25),t=R(.35,.95); const o=V(Math.cos(a)*Math.sin(t),Math.cos(t),Math.sin(a)*Math.sin(t)).applyQuaternion(q); o.y-=droop; o.normalize(); leaves.push({p:p.clone(),d:o,l:len*R(.75,1.2),w:wd*R(.8,1.15),c:col,r:R(-.5,.5)}); } };
  const L=vine.getLength(); for(let s=1;s<L-.5;s+=1.55){ const p=vine.getPointAt(s/L),d=vine.getTangentAt(s/L).negate(); d.addScaledVector(V(R(-1,1),R(-.3,1),R(-.2,1.2)),.8).normalize(); whorl(p,d,7,4.1,.62,0,.05); }
  const stems=[]; for(const [x,z,y0,y1] of [[-16,-9.6,H,39],[-13,-9.9,H,38.6],[-9.4,-10,H,39.4],[1.5,-10,H,39.5],[5,-9.8,H,39.6],[12.8,-10,H,27],[-17.8,-8.6,H,39.2],[-15.4,-1.9,17,7.5],[-10.6,-1.8,17,5.8],[-6.5,-2.2,17,9.6],[17.6,-7,H,27]]){ const c=new T.CatmullRomCurve3([V(x,y0,z),V(x+R(-.7,.7),(y0+y1)/2,z+R(0,.5)),V(x+R(-.6,.6),y1,z+R(0,.6))]); S(new T.Mesh(new T.TubeGeometry(c,16,.13,5),std(0x1d4a2a,.5))); for(let s=0;s<=1;s+=1.35/(y0-y1)) whorl(c.getPointAt(Math.min(1,s)),V(0,1,0),6,2.5,.36,1,.55); }
  const lg=new T.PlaneGeometry(1,1,4,8); { const p=lg.attributes.position; for(let i=0;i<p.count;i++){ const u=p.getX(i)*2,v=p.getY(i)+.5,w=Math.pow(Math.sin(Math.PI*Math.pow(v,1.25)*.97+.05),.8)*(v>.985?.2:1); p.setXYZ(i,u*.5*w,v,.10*u*u*w-.26*v*v+.05*v); } lg.computeVertexNormals(); }
  const push=Array.from({length:12},()=>new T.Vector4(0,-99,0,1)); const lm=new T.MeshPhysicalMaterial({roughness:.34,clearcoat:.25,clearcoatRoughness:.3,side:T.DoubleSide}); const sway={value:0};
  lm.onBeforeCompile=s=>{ s.uniforms.uS=sway; s.uniforms.uG={value:push}; s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uS; uniform vec4 uG[12]; varying vec2 vL;').replace('#include <begin_vertex>','#include <begin_vertex>\n vL=vec2(position.x,position.y); transformed.z+=sin(uS*1.3+instanceMatrix[3].x+instanceMatrix[3].y*2.)*.018*position.y*position.y;').replace('#include <project_vertex>',`vec4 wp=modelMatrix*instanceMatrix*vec4(transformed,1.);
      for(int i=0;i<12;i++){ vec3 e=wp.xyz-uG[i].xyz; float d=length(e); if(d<uG[i].w) wp.xyz+=e/max(d,.01)*(uG[i].w-d); } // 개코가 닿으면 잎이 비켜난다
      vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vL;').replace('#include <color_fragment>',`#include <color_fragment>
      if(vViewPosition.z<11.&&fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))>smoothstep(6.,11.,vViewPosition.z)) discard; // 카메라 코앞의 잎은 비워서 시야를 트기
      diffuseColor.rgb*=mix(.62,1.12,smoothstep(0.,.75,vL.y))*(1.-.22*smoothstep(.035,.0,abs(vL.x)));`)
    .replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*vec3(.8,1.,.35)*.10; \n#include <opaque_fragment>'); };
  const li=new T.InstancedMesh(lg,lm,leaves.length),M=new T.Matrix4(),q=new T.Quaternion(),c=new T.Color(); leaves.forEach((l,i)=>{ const y=l.d,x=V(0,1,0).cross(y).normalize(),z=V().crossVectors(x,y); M.makeBasis(x,y,z); q.setFromRotationMatrix(M).multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),l.r)); M.compose(l.p,q,V(l.w*2,l.l,l.l)); li.setMatrixAt(i,M); c.setHSL(l.c?R(.36,.40):R(.27,.31),l.c?.52:.56,l.c?R(.16,.23):R(.32,.42)); li.setColorAt(i,c); }); S(li);
  { const s=new T.Shape(); s.moveTo(0,0); s.bezierCurveTo(4,.5,5.5,4,4.4,8.5); s.bezierCurveTo(1.5,7.5,-2.5,5,0,0); const g=new T.ShapeGeometry(s,12); g.rotateX(-Math.PI/2); g.rotateY(.4); const p=g.attributes.position; for(let i=0;i<p.count;i++) p.setY(i,.35+.5*Math.sin(p.getX(i)*.5)); g.computeVertexNormals(); const m=S(new T.Mesh(g,new T.MeshPhysicalMaterial({color:0x3f7d33,roughness:.4,clearcoat:.4,side:T.DoubleSide}))); m.position.set(-13.4,.1,8.6); }
  // 분무한 물방울: 잎, 벽, 앞유리에 맺힌다
  const drops=new T.InstancedMesh(new T.SphereGeometry(1,10,7),new T.MeshPhysicalMaterial({color:0xffffff,roughness:.02,metalness:0,transparent:true,opacity:.42,clearcoat:1,envMapIntensity:2.4,depthWrite:false}),260); drops.count=0; drops.frustumCulled=false; scene.add(drops);
  const spots=Array.from({length:260},(_,i)=>{ if(i<150){ const l=leaves[(R(leaves.length))|0],t=R(.35,.95); return {p:l.p.clone().addScaledVector(l.d,l.l*t).add(V(0,-.24*l.l*t*t*.0+.05,0)),r:R(.05,.13)}; } if(i<205) return {p:V(R(-W+1,W-1),R(3,H-8),-D+.05),r:R(.06,.16),w:1}; return {p:V(R(-W,W),R(2,H-6),D+.2),r:R(.05,.12),w:1}; });
  const wet=k=>{ drops.count=Math.round(260*clamp(k,0,1)); spots.forEach((s,i)=>{ const e=s.r*(.55+.45*k); M.makeScale(e,e*(s.w?1.25:.8),e*(s.w?.45:1)); M.setPosition(s.p); drops.setMatrixAt(i,M); }); drops.instanceMatrix.needsUpdate=true; };
  // 분홍 실리콘 숟가락: 손잡이는 길고 머리는 아주 작다
  const spoon=new T.Group(),sil=new T.MeshPhysicalMaterial({color:0xf07f9c,emissive:0xf07f9c,emissiveIntensity:.16,roughness:.46,sheen:.6,sheenRoughness:.5,sheenColor:0xffd0dc,side:T.DoubleSide});
  { const bowl=new T.SphereGeometry(1,28,12,0,Math.PI*2,Math.PI*.5,Math.PI*.5); bowl.scale(.36,.2,.52); const b=new T.Mesh(bowl,sil),rim=new T.Mesh(new T.TorusGeometry(1,.075,8,36),sil); rim.rotation.x=Math.PI/2; rim.scale.set(.36,.52,.6);
    const c=new T.CatmullRomCurve3([V(0,.0,.48),V(0,.10,1.1),V(0,.55,3),V(0,3.2,10),V(0,9.5,24),V(0,14,34)]),hg=new T.TubeGeometry(c,60,1,12),p=hg.attributes.position; for(let i=0;i<=60;i++){ const o=c.getPointAt(i/60),w=lerpN(.12,.25,smooth(i/26)),h=lerpN(.08,.13,smooth(i/26)); for(let j=0;j<=12;j++){ const k=i*13+j,x=p.getX(k)-o.x,y=p.getY(k)-o.y,z=p.getZ(k)-o.z; p.setXYZ(k,o.x+x*w,o.y+y*h,o.z+z*h); } } hg.computeVertexNormals(); const hd=new T.Mesh(hg,sil);
    for(const m of [b,rim,hd]){ m.castShadow=true; m.receiveShadow=true; spoon.add(m); } }
  const paste=new T.Mesh(new T.SphereGeometry(1,22,12),new T.MeshPhysicalMaterial({color:0x9a5a30,roughness:.22,clearcoat:.9})); paste.scale.set(.32,.17,.47); paste.castShadow=true; spoon.add(paste); spoon.visible=false; scene.add(spoon);
  // 앞유리
  const glass=new T.Mesh(new T.PlaneGeometry(W*2,H),new T.MeshPhysicalMaterial({color:0xffffff,transparent:true,opacity:.035,roughness:.03,clearcoat:1,envMapIntensity:.7,depthWrite:false})); glass.position.set(0,H/2+1,D+.3); glass.renderOrder=5; scene.add(glass);
  const drop0=spots.filter(s=>s.w&&s.p.z<0).map(s=>s.p);
  return {veil,dish,food,spoon,paste,glass,push,wet,sway,rock,shelf,drop0,hit:[rock,shelf]};
}
// 걸을 수 있는 면. o 원점, x축 u, 법선 n, 그리고 머무를 범위
export const PATCH={
  floor:{o:V(0,.1,0),u:V(1,0,0),n:V(0,1,0),b:[-6.5,12,4.2,7.8],ko:'바닥'},
  rock:{o:V(0,ROCK.y,0),u:V(1,0,0),n:V(0,1,0),b:[-1.5,7.5,-4.4,.6],foot:[-3.3,9.3,-6.6,1.2],ko:'은신처 위'},
  shelf:{o:V(0,SHELF.y,0),u:V(1,0,0),n:V(0,1,0),b:[-11,2,-7.4,-4.6],foot:[SHELF.x0+.4,SHELF.x1-.5,SHELF.z0+.4,SHELF.z1-.5],ko:'선반'},
  back:{o:V(0,0,-D),u:V(1,0,0),n:V(0,0,1),b:[-5,3.5,-33.5,-28.5],ko:'뒷벽'},
  left:{o:V(-W,0,0),u:V(0,0,-1),n:V(1,0,0),b:[-5.5,-1,-33,-25],ko:'왼쪽 벽'},
  glass:{o:V(0,0,D+.2),u:V(-1,0,0),n:V(0,0,-1),b:[-9,9,-31,-12],ko:'앞유리'},
};
for(const k in PATCH){ const p=PATCH[k]; p.id=k; p.v=V().crossVectors(p.u,p.n); p.flat=p.n.y>.5; } // v = u×n, 벽에서는 아래쪽이 +v
PATCH.face={o:V(FACE,0,0),u:V(0,0,1),n:V(-1,0,0),b:[-4,1,-9,0],ko:'바위 옆'}; { const p=PATCH.face; p.id='face'; p.v=V().crossVectors(p.u,p.n); p.flat=false; }
// 걸어서 넘어가는 길. s 출발 자리, d 나아가는 방향, f 모서리들, out 넘어간 뒤 향할 자리
export const LINK=[
  {a:'floor',b:'left',s:V(-11.5,0,-.4),d:V(-1,0,0),f:[{e:V(-W,0,0),a:1}],out:[-3,-14]},
  {a:'left',b:'floor',s:V(-W,8.5,.2),d:V(0,-1,0),f:[{e:V(-W,.1,0),a:1}],out:[-8,1.4]},
  {a:'left',b:'shelf',s:V(-W,26.5,-6),d:V(0,-1,0),f:[{e:V(-W,SHELF.y,0),a:1}],out:[-7,-6]},
  {a:'shelf',b:'left',s:V(-11.5,SHELF.y,-6),d:V(-1,0,0),f:[{e:V(-W,SHELF.y,0),a:1}],out:[1,-30]},
  {a:'left',b:'back',s:V(-W,31,-3.5),d:V(0,0,-1),f:[{e:V(0,0,-D),a:1}],out:[-4,-31]},
  {a:'back',b:'left',s:V(-11.5,31,-D),d:V(-1,0,0),f:[{e:V(-W,0,0),a:1}],out:[-2.5,-30]},
  {a:'floor',b:'glass',s:V(-6.4,0,4),d:V(0,0,1),f:[{e:V(0,0,D+.2),a:1}],out:[5,-15]},
  {a:'glass',b:'floor',s:V(-6.4,8.5,D),d:V(0,-1,0),f:[{e:V(0,.1,0),a:1}],out:[-7.6,1]},
  {a:'rock',b:'floor',via:'face',s:V(1.6,ROCK.y,-1),d:V(-1,0,0),f:[{e:V(FACE,0,0),a:-1},{e:ROCK.y,a:1}],out:[-11,.4]},
  {a:'floor',b:'rock',via:'face',s:V(-11,0,-1),d:V(1,0,0),f:[{e:V(FACE,0,0),a:1},{e:ROCK.y,a:-1}],out:[4,-1.6]},
];
export const toWorld=(p,a,b,o=V())=>o.copy(p.o).addScaledVector(p.u,a).addScaledVector(p.v,b);
export const toPatch=(p,w)=>{ const d=V().subVectors(w,p.o); return [d.dot(p.u),d.dot(p.v),d.dot(p.n)]; };
// 납작한 면에서 어떤 점 아래의 받침 높이(면 높이 기준). 꼬리와 발이 모서리에서 늘어지게 한다
export function support(p,x,z,y=0){
  if(p.id==='face') return sideH(y,z); if(!p.flat) return 0; if(p.id==='rock'){ const h=rockH(x,z); if(h>-3) return h; } const on=(f,m=0)=>x>f[0]-m&&x<f[1]+m&&z>f[2]-m&&z<f[3]+m;
  if(p.foot&&on(p.foot)) return 0; if(p.id==='shelf') return on(PATCH.rock.foot)?ROCK.y-SHELF.y:-SHELF.y; if(p.id==='rock') return -ROCK.y; return 0; }
