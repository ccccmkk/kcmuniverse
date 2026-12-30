# 크레스티드 게코 조형: SDF -> 메시 -> UV -> 사진 무늬를 구운 텍스처 -> gecko/gecko.bin
# 사용: python3 gecko_sculpt.py 사진폴더(a.png 몸, c.png 머리) 출력폴더
# 좌표: x 앞, y 위, z 오른쪽. 1단위는 약 1cm
# 비율 근거: Bauer 외 2012의 자매종 C. belepensis 완모식표본 측정값과 Correlophus 속 기재(꼬리 80~92% SVL)
#   머리 길이 29% SVL, 머리 폭 79% 머리 길이, 눈 지름 26% 머리 길이, 주둥이-눈 41%, 눈-귀 110% 눈 지름, 앞팔 14% SVL, 정강이 18% SVL
import sys,json,numpy as np
from scipy.ndimage import map_coordinates,gaussian_filter,distance_transform_edt
from scipy.interpolate import PchipInterpolator,RBFInterpolator
from scipy.spatial import cKDTree
from PIL import Image
SRC,OUT=sys.argv[1],sys.argv[2]; TEX=2048; f32=np.float32
rng=np.random.default_rng(7)

# ---------- 조형 ----------
S=np.array([ # x, 반폭, 위, 가장 넓은 높이, 아래, 단면 각짐
[-9.55,.02,.19,.18,.17,2],[-9.42,.10,.24,.16,.10,2.2],[-8.9,.165,.28,.16,.08,2.4],[-8.2,.15,.30,.17,.08,2.2],[-7,.15,.35,.2,.08,2],[-6,.17,.42,.24,.08,2],[-4,.30,.66,.36,.08,2],
[-2.4,.46,.97,.54,.14,2],[-1.1,.62,1.2,.68,.23,2],[0,.90,1.42,.76,.22,2.15],[1.5,1.22,1.6,.74,.13,2.3],[3,1.27,1.62,.76,.13,2.3],[4.4,1.0,1.52,.82,.24,2.25],
[5.4,.74,1.44,.92,.40,2.2],[5.85,.78,1.46,1.1,.45,2.6],[6.2,.98,1.56,1.3,.42,3.2],[6.55,1.17,1.62,1.36,.40,3.6],[7.2,1.06,1.67,1.32,.40,3.6],[7.9,.86,1.62,1.2,.42,3.2],
[8.6,.67,1.5,1.08,.45,2.7],[9.1,.56,1.39,1.03,.5,2.5],[9.4,.46,1.30,1.01,.55,2.4],[9.6,.33,1.19,.98,.62,2.2],[9.70,.2,1.1,.96,.72,2],[9.75,.03,.97,.94,.90,2]])
P=[PchipInterpolator(S[:,0],S[:,i]) for i in range(1,6)]
def sweep(x,y,z):
    xc=np.clip(x,S[0,0],S[-1,0]); w,t,c,b,n=[p(xc).astype(f32) for p in P]
    dy=y-c; h=np.where(dy>0,t-c,c-b); n=np.where(dy>0,n,np.minimum(n,2.15)); r=((np.abs(z)/w)**n+(np.abs(dy)/h)**n)**(1/n)+1e-4
    rho=np.sqrt(z*z+dy*dy)+1e-3; d=np.where(r<.35,-.65*np.minimum(w,h),rho*(1-1/r))
    return np.where(x!=xc,np.sqrt(np.maximum(d,0)**2+(x-xc)**2)+np.minimum(d,0)*0,d).astype(f32)
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def cone(x,y,z,a,b,ra,rb):
    a=np.array(a,f32); e=np.array(b,f32)-a; px,py,pz=x-a[0],y-a[1],z-a[2]
    t=np.clip((px*e[0]+py*e[1]+pz*e[2])/(e@e),0,1); return np.sqrt((px-t*e[0])**2+(py-t*e[1])**2+(pz-t*e[2])**2)-(ra+(rb-ra)*t)
def ell(x,y,z,c,r):
    r=np.array(r,f32); q=np.sqrt(((x-c[0])/r[0])**2+((y-c[1])/r[1])**2+((z-c[2])/r[2])**2)+1e-5; return (q-1)*r.min()*np.where(q>1,1,1)
HINGE=np.array([7.25,.84]); OPEN=np.radians(15)
EYE=np.array([8.10,1.15,.625]); ER=.375
LEG={ 'f':dict(j=[(4.6,.82,.55),(4.05,.86,1.78),(4.72,.36,2.93)],r=[.38,.285,.29,.185],palm=(4.78,.16,3.2),s=1.12,th=np.radians([-78,-38,-2,34,72])),
      'h':dict(j=[(-.12,.76,.42),(.95,.9,1.88),(-.2,.36,3.22)],r=[.54,.36,.37,.205],palm=(-.25,.16,3.56),s=1.25,th=np.radians([-70,-32,0,32,78]))}
TL={'f':[.54,.67,.65,.57,.42],'h':[.64,.68,.64,.54,.42]}   # V IV III II I
def toe_pts(L):
    k='f' if L is LEG['f'] else 'h'
    out=[]
    for th,l in zip(L['th'],TL[k]):
        d=np.array([np.sin(th),0,np.cos(th)]); p=np.array(L['palm']); s=L['s']
        out.append((p+d*.1*s,p+d*(.2+l)*s,d))
    return out
def limb(x,y,z,L):
    a,b,c=L['j']; r=L['r']; s=L['s']
    d=smin(cone(x,y,z,a,b,r[0],r[1]),cone(x,y,z,b,c,r[2],r[3]),.12)
    palm=ell(x,y,z,L['palm'],(.27*s,.12*s,.25*s)); foot=palm
    for p,q,dv in toe_pts(L):
        m=p+(q-p)*.55; t=cone(x,y,z,(p[0],.13,p[2]),(m[0],.12,m[2]),.1*s,.07*s)
        # 발가락 끝의 납작한 접착 패드
        u=(x-q[0])*dv[0]+(z-q[2])*dv[2]; v=(x-q[0])*dv[2]-(z-q[2])*dv[0]
        e=np.sqrt(((u+.09*s)/(.24*s))**2+((y-.075)/.062)**2+(v/(.165*s*(1+.35*np.clip(u/.2,-1,1))))**2)+1e-5
        t=smin(t,(e-1)*.062*1.3,.07); t=smin(t,cone(x,y,z,(q[0]+dv[0]*.08,.115,q[2]+dv[2]*.08),(q[0]+dv[0]*.2*s,.06,q[2]+dv[2]*.2*s),.03,.012),.03)
        foot=smin(foot,t,.12)
    P_=np.array(L['palm']); rr=np.sqrt((x-P_[0])**2+(z-P_[2])**2)+1e-4; an=np.arctan2(x-P_[0],z-P_[2])   # 물갈퀴
    web=np.maximum(np.abs(y-.105)-.028,np.maximum(rr-.50*s,np.maximum(an-L['th'][-1],L['th'][0]-an)*rr)); foot=smin(foot,web,.07)
    return smin(d,foot,.14)
CR=np.array([[8.45,1.42,.56],[8.1,1.6,.7],[7.7,1.7,.86],[7.2,1.74,1.04],[6.75,1.7,1.16],[6.45,1.62,1.1],[6.05,1.53,.8],[5.6,1.42,.52],[4.5,1.5,.54],[3,1.58,.60],[1.5,1.56,.53],[.3,1.42,.36],[-.9,1.16,.18]])
for i in range(8):   # 능선은 머리 윗면 가장자리에 정확히 붙인다
    fr=.93; X=CR[i,0]; w_,t_,c_,_,n_=[float(q(X)) for q in P]; CR[i,2]=fr*w_; CR[i,1]=c_+(t_-c_)*(1-fr**n_)**(1/n_)+.05
def headonly(x,y,z):
    az=np.abs(z); d=sweep(x,y,z)
    for i in range(6): d=smin(d,cone(x,y,az,CR[i]-[0,.05,.02],CR[i+1]-[0,.05,.02],.085 if i>1 else .06,.085),.12)
    d=smin(d,ell(x,y,az,(6.85,.84,.76),(.60,.40,.38)),.25)          # 턱 근육
    d=smin(d,cone(x,y,az,(8.55,1.42,.50),(9.4,1.2,.35),.075,.06),.13)            # 눈에서 콧구멍으로 가는 능선
    d=d+.075*np.exp(-(z/.24)**2)*np.exp(-((x-8.75)/.42)**2)*(y>1.1)              # 살짝 꺼진 콧등
    return d
def mouthline(x): return HINGE[1]+.03*np.clip(x-HINGE[0],0,3)+.05*np.sin(np.clip((x-HINGE[0])/2.3,0,1)*np.pi)*-1
BROW=[(8.5,1.42,.56),(8.28,1.55,.66),(7.95,1.585,.71),(7.66,1.55,.78)]
def sdf(x,y,z,parts=False):
    az=np.abs(z)
    H=headonly(x,y,z)
    dx,dy=x-HINGE[0],y-HINGE[1]; c,s=np.cos(OPEN),np.sin(OPEN); xr=HINGE[0]+c*dx-s*dy; yr=HINGE[1]+s*dx+c*dy
    up=np.maximum(H,-np.maximum(y-mouthline(x),HINGE[0]-x)); up=np.maximum(H,-np.maximum(np.maximum(y-mouthline(x),HINGE[0]-x),-99))
    J=np.maximum(np.maximum(headonly(xr+.09*np.clip(xr-8.6,0,1),yr,z),yr-mouthline(xr)),6.95-xr)
    T=smin(up,J,.04)
    T=np.maximum(T,-(np.sqrt((x-EYE[0])**2+(y-EYE[1])**2+(az-EYE[2])**2)-ER*.99))
    n=np.array([.16,.30,.94]); n/=np.linalg.norm(n); q=(x-EYE[0])*n[0]+(y-EYE[1])*n[1]+(az-EYE[2])*n[2]
    rad=np.sqrt(np.maximum((x-EYE[0])**2+(y-EYE[1])**2+(az-EYE[2])**2-q*q,0)); T=smin(T,np.sqrt((rad-.365)**2+(q-.09)**2)-.045,.06)
    for i in range(3): T=smin(T,cone(x,y,az,BROW[i],BROW[i+1],.07,.07),.05)   # 눈 위를 덮는 눈썹 능선
    T=np.maximum(T,-(np.sqrt((x-9.47)**2+((y-1.13)*1.3)**2+(az-.30)**2)-.06))
    T=np.maximum(T,-ell(.82*(x-6.86)+.57*(y-.98),-.57*(x-6.86)+.82*(y-.98),az-1.12,(0,0,0),(.15,.055,.16)))
    F=limb(x,y,az,LEG['f']); B=limb(x,y,az,LEG['h'])
    if parts: return T,F,B
    return smin(smin(T,F,.22),B,.26)
from skimage.measure import marching_cubes
h=.034; ax=[np.arange(-9.7,9.95,h,f32),np.arange(-.12,2.05,h,f32),np.arange(-5.3,5.3,h,f32)]
vol=np.empty([len(a) for a in ax],f32); n=60
for i in range(0,len(ax[0]),n):
    g=np.meshgrid(ax[0][i:i+n],ax[1],ax[2],indexing='ij'); vol[i:i+n]=sdf(*g)
V,F,_,_=marching_cubes(vol,0); V=V*h+np.array([a[0] for a in ax]); del vol
import trimesh; m=trimesh.Trimesh(V,F[:,::-1],process=True); m=max(m.split(only_watertight=False),key=lambda q:len(q.faces))
if m.volume<0: m.invert()
import fast_simplification
hd=m.vertices.copy(); hd[:,0]=np.where(hd[:,0]>6,6+(hd[:,0]-6)*1,hd[:,0])
v,f=fast_simplification.simplify(m.vertices.astype(f32),m.faces.astype(np.int32),target_count=52000,agg=3)
print('mesh',len(m.faces),'->',len(f))
def normal(p,e=.02):
    g=np.stack([sdf(*(p+d).T.astype(f32))-sdf(*(p-d).T.astype(f32)) for d in np.eye(3)*e],1); return g/(np.linalg.norm(g,axis=1,keepdims=True)+1e-9)
# ---------- UV (머리에 텍스처를 더 많이 준다) ----------
import xatlas
def stretch(p):
    q=p.copy().astype(f32); hx=np.clip(p[:,0]-5.6,0,None); k=1+.55*np.clip(hx/.8,0,1); q[:,1:]*=k[:,None]; q[:,0]+=np.where(p[:,0]>6.4,.55*(p[:,0]-6.4)+.22,.275*hx*np.clip(hx/.8,0,1)); return q
at=xatlas.Atlas(); at.add_mesh(stretch(v),f.astype(np.uint32)); co=xatlas.ChartOptions(); co.max_iterations=3; co.max_cost=4; co.normal_deviation_weight=1.2
po=xatlas.PackOptions(); po.resolution=TEX; po.padding=5; po.bilinear=True; at.generate(co,po)
vm,fi,uv=at[0]; pos=v[vm]; print('atlas',at.width,at.height,'charts',at.chart_count,'verts',len(pos),'util',at.utilization)
nor=normal(pos)
# ---------- 텍셀마다 위치 구하기 ----------
W=TEX; PM=np.full((W,W,3),np.nan,f32); uvp=uv*W-.5
for t in fi:
    a,b,c=uvp[t]; x0,y0=np.floor(np.minimum(np.minimum(a,b),c)).astype(int); x1,y1=np.ceil(np.maximum(np.maximum(a,b),c)).astype(int)
    X,Y=np.meshgrid(np.arange(max(x0,0),min(x1,W-1)+1),np.arange(max(y0,0),min(y1,W-1)+1)); D=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
    if abs(D)<1e-9: continue
    w1=((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/D; w2=((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/D; ok=(w1>-.02)&(w2>-.02)&(w1+w2<1.02)
    if ok.any(): p=pos[t]; PM[Y[ok],X[ok]]=p[0]+w1[ok][:,None]*(p[1]-p[0])+w2[ok][:,None]*(p[2]-p[0])
mask=~np.isnan(PM[...,0]); Q=PM[mask]; print('texels',len(Q))
def chunk(fn,*a,n=300000): return np.concatenate([fn(*[k[i:i+n] for k in a]) for i in range(0,len(a[0]),n)])
N=chunk(normal,Q).astype(f32)
def fbm(p,fr,o=4,seed=0):
    r=np.random.default_rng(seed); s=0;a=1;t=0
    for _ in range(o):
        g=r.random((48,48,48)).astype(f32); s=s+a*map_coordinates(g,(p*fr).T+r.random((3,1))*40,order=1,mode='grid-wrap'); t+=a;a*=.5;fr*=2.03
    return s/t
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def mix(a,b,t): return a+(b-a)*(t[:,None] if np.ndim(t) else t)
C=lambda *c:np.array(c,f32)/255
x,y,z=Q.T; az=np.abs(z); dT,dF,dB=[np.concatenate(k) for k in zip(*[sdf(*Q[i:i+400000].T,parts=True) for i in range(0,len(Q),400000)])]
leg=np.minimum(dF,dB); isleg=ss(-.05,.12,dT-leg)
n1=fbm(Q,1.3,4,1); n2=fbm(Q,3.2,4,2); n3=fbm(Q,9,3,3); n4=fbm(Q*[1,1,1],2.1,5,4)
# 사진 두 장을 위에서 내려다본 좌표로 펴기 (대응점은 격자를 얹어 눈으로 맞춤)
def warp(img,pts,qx,qz):
    im=np.asarray(Image.open(f'{SRC}/{img}.png').convert('RGB')).astype(f32)/255; sc=im.shape[1]/1000; pts=np.array(pts,float)
    rb=RBFInterpolator(pts[:,:2],pts[:,2:],kernel='thin_plate_spline',smoothing=.002)
    gx=np.linspace(qx.min(),qx.max(),160); gz=np.linspace(qz.min(),qz.max(),90); G=rb(np.stack(np.meshgrid(gx,gz,indexing='ij'),-1).reshape(-1,2)).reshape(160,90,2)
    ii=np.stack([(qx-gx[0])/(gx[-1]-gx[0])*159,(qz-gz[0])/(gz[-1]-gz[0])*89]); u=map_coordinates(G[...,0],ii,order=1)*sc; w=map_coordinates(G[...,1],ii,order=1)*sc
    im=gaussian_filter(im,(.8,.8,0)); return np.stack([map_coordinates(im[...,k],[w,u],order=1,mode='nearest') for k in range(3)],1)
HP=[(9.75,0,352,905),(9.47,-.33,413,884),(9.0,.3,335,790),(9.0,-.34,480,820),(8.6,0,430,745),(8.5,.42,372,670),(8.5,-.46,555,740),(8.08,.55,408,525),(8.08,-.55,602,632),(8.08,0,500,585),(7.2,.95,452,360),(7.2,-.95,830,590),(6.6,1.08,482,302),(6.6,-1.08,915,478),(7.2,0,600,480),(6.6,0,690,385),(6.05,.7,640,275),(6.05,-.7,905,390),(5.6,.42,735,250),(5.6,-.42,885,300),(5.6,0,805,275),(4.8,.4,820,130),(4.8,-.4,935,195)]
BP=[(5.6,.42,300,600),(5.6,-.42,383,625),(4.6,.42,350,535),(4.6,-.42,425,535),(3.4,.44,395,465),(3.4,-.44,487,470),(2.6,.42,425,425),(2.6,-.42,500,432),(1.8,.4,470,388),(1.8,-.4,528,410),(1.1,.34,520,362),(1.1,-.34,572,388)]
head=warp('c',HP,np.clip(x,5.0,9.42),np.clip(z,-.95*P[0](np.clip(x,5,9.6)),np.interp(x,[7.4,8.0,8.6,9.6],[.84,.70,.50,.36])*P[0](np.clip(x,5,9.6))))
# 콧대 아래 옆면은 같은 사진의 왼쪽 뺨 색을 쓴다
bx=np.where(x<1.3,2.6-x,x); bx=np.where(bx>5.4,10.8-bx,bx); bx=np.where(bx>5.3,5.3,bx)
strip=np.interp(x,[-9,-4,-1,0,1.5,5.6],[.15,.27,.40,.46,.56,.55]); back=warp('a',BP,np.clip(bx,1.3,5.4),np.clip(z/strip*.42,-.42,.42)*.93)
# 바탕색
orange=C(196,146,84); brown=C(120,88,56); cream=C(222,196,132); dark=C(84,72,56); olive=C(104,92,72); belly=C(196,180,164)
col=mix(olive[None],dark[None],ss(.35,.65,n1))
col=mix(col,brown[None],ss(.5,.72,n2)*.45)
lat=ss(.62,.30,y)+0*y                                              # 옆구리 아래 크림 불꽃무늬
flame=ss(.46,.56,n4+.42*np.exp(-((y-.66)/.30)**2)-.22+.12*np.sin(x*4.3+n1*7))*ss(.2,.45,y)*ss(1.2,.85,y)
trunk=(x>-1.4)&(x<5.3); col=mix(col,mix(C(178,140,74)[None],cream[None],ss(.4,.6,n3)),flame*.95*np.where(trunk,1,.35))
col=mix(col,belly[None]*(.9+.2*n2[:,None]),ss(.1,-.55,N[:,1])*ss(.75,.45,y))
# 등: 양쪽 가시 줄 사이의 크림 띠
yt=P[1](np.clip(x,-8.7,9.6)); bandw=np.interp(x,[-9,-4,-.9,.3,1.5,3,4.5,5.6],[.2,.30,.42,.50,.60,.66,.61,.58])
edge=bandw+.10*(n4-.5)*2+.05*(n3-.5); dors=ss(.05,-.03,az-edge)*ss(.1,.4,N[:,1])*ss(6.3,5.6,x)
tail=ss(-.6,-1.6,x); bk=back*1.04; bk=mix(bk,mix(cream[None]*.95,C(150,118,72)[None],ss(.45,.7,n2)),tail*.55)
col=mix(col,bk,dors)
rim=np.exp(-((az-edge+.03)/.045)**2)*ss(.1,.4,N[:,1])*ss(6.0,5.4,x)*ss(-3,-.5,x); col=mix(col,C(236,216,158)[None],rim*.75*ss(.3,.5,n3))
# 머리
hm=ss(5.55,6.15,x); cheek=mix(C(150,122,92)[None],C(190,150,100)[None],ss(7.2,8.6,x)); cheek=cheek*(.86+.28*n2[:,None])
side=ss(.12,.5,N[:,1]+.15*(n2-.5)); side=np.maximum(side,ss(7.9,8.8,x)*ss(.72,.95,y)*ss(-.35,.15,N[:,1]))
hc=mix(cheek,head,side); lo=ss(.86,.74,y-0*x); jaw=mix(C(208,188,172)[None],C(178,156,138)[None],ss(.4,.7,n2)); hc=mix(hc,jaw,lo)
col=mix(col,hc,hm)
eyeR=np.sqrt((x-EYE[0])**2+(y-EYE[1])**2+(az-EYE[2])**2)
ring=ss(.60,.44,eyeR); hs=mix(C(186,142,86)[None],C(150,112,70)[None],n3); col=mix(col,hs,ring*.9); col=mix(col,C(214,184,120)[None],np.exp(-((eyeR-.425)/.02)**2)*.6); col=mix(col,C(46,30,24)[None],ss(.395,.375,eyeR))
# 다리: 갈색 얼룩, 넓적다리 크림 줄
lc=mix(C(150,116,74)[None],C(98,82,64)[None],ss(.38,.62,n4)); lc=mix(lc,C(186,142,82)[None],ss(.5,.7,n2)*.6)
hj=np.array(LEG['h']['j']); ridge=np.where(x<2.3,ss(.1,.6,N[:,1])*0+np.exp(-((N[:,0]-.75)/.4)**2)*ss(.4,1.0,az)*ss(3.2,2.6,az),0); lc=mix(lc,cream[None],ridge*ss(.42,.6,n3+.2*(n2-.5))*.8)
pad=ss(3.25,3.55,az)*1.0; lc=mix(lc,C(132,116,100)[None],pad*.55); lc=mix(lc,C(196,182,168)[None],ss(-.2,-.75,N[:,1])*ss(.5,.2,y)); lc=mix(lc,belly[None]*.95,ss(-.35,-.9,N[:,1])*ss(.3,.5,y))
col=mix(col,lc,isleg)
# 입안
ml=mouthline(x); inU=(np.abs(y-ml)<.03)&(x>HINGE[0]+.05)&(N[:,1]<-.75)
dx,dy=x-HINGE[0],y-HINGE[1]; xr=HINGE[0]+np.cos(OPEN)*dx-np.sin(OPEN)*dy; yr=HINGE[1]+np.sin(OPEN)*dx+np.cos(OPEN)*dy
inJ=(np.abs(yr-mouthline(xr))<.03)&(xr>HINGE[0]+.02)&(N[:,1]>.75); inn=(inU|inJ)&(isleg<.1)
hw=P[0](np.clip(x,-8.7,9.6)); col=np.where(inn[:,None],mix(C(214,128,122)[None],C(190,96,96)[None],n2),col)
lip=((np.abs(y-ml)<.055)&(y>ml)|(np.abs(yr-mouthline(xr))<.05)&(yr<mouthline(xr)))&(x>HINGE[0])&~inn; col=np.where(lip[:,None]&(x>7.3)[:,None],col*.72,col)
nos=np.sqrt((x-9.47)**2+((y-1.13)*1.3)**2+(az-.30)**2); col=mix(col,C(60,34,28)[None],ss(.085,.055,nos))
# ---------- 비늘 ----------
def worley(p,fr,seed):
    c=np.floor(p*fr).astype(np.int32); fpt=p*fr-c; d1=np.full(len(p),9,f32); d2=d1.copy(); cid=np.zeros(len(p),f32)
    for i in np.ndindex(3,3,3):
        o=np.array(i)-1; k=c+o; hsh=(k[:,0]*73856093^k[:,1]*19349663^k[:,2]*83492791)&0x7fffffff
        r=np.stack([((hsh*m+seed)%10007)/10007 for m in (1,31,97)],1).astype(f32); d=np.linalg.norm(o+.15+.7*r-fpt,axis=1).astype(f32)
        b=d<d1; d2=np.where(b,d1,np.minimum(d2,d)); cid=np.where(b,r[:,0],cid); d1=np.where(b,d,d1)
    return d1,d2,cid
wl=lambda p,fr,s:[np.concatenate(k) for k in zip(*[worley(p[i:i+400000],fr,s) for i in range(0,len(p),400000)])]
A1,A2,Aid=wl(Q,27,3); B1,B2,Bid=wl(Q,15,9)
g=ss(0,.42,A2-A1); g2=ss(0,.5,B2-B1); big=ss(6,6.6,x)*ss(9.4,8.4,x)*0+ss(.55,.7,n2)*ss(5.6,6.4,x)
hgt=.0048*g+.0045*g2*np.clip(big+dors*.5,0,1)+.03*(n2-.5)+.016*(n3-.5)
hgt=np.where(inn|(eyeR<.40),0,hgt)
sole=ss(-.6,-.85,N[:,1])*ss(.14,.08,y)*isleg; hgt=hgt*(1-sole)+sole*.008*np.sin((x*.7+az)*70)
col=col*(1-.13*(1-g)[:,None])*(.94+.12*Aid[:,None])
ao=np.ones(len(Q),f32)
for d in (.08,.2,.45): ao-=np.clip((d-chunk(lambda q,k:sdf(*(q+k*d).T.astype(f32)),Q,N))/d,0,1)*.2
lum=col@np.array([.3,.59,.11],f32); col=lum[:,None]+(col-lum[:,None])*1.22; col=np.clip(col,0,1)**1.18*.93
col=np.clip(col*np.clip(ao+.05,.35,1)[:,None],0,1)
def fill(v):
    o=np.zeros((W,W)+v.shape[1:],f32); o[mask]=v; i=distance_transform_edt(~mask,return_distances=False,return_indices=True); return o[tuple(i)]
CM=fill(col); HM=fill(hgt); PF=fill(Q)
du=np.linalg.norm((np.roll(PF,-1,1)-np.roll(PF,1,1))/2,axis=-1); dv=np.linalg.norm((np.roll(PF,-1,0)-np.roll(PF,1,0))/2,axis=-1)
med=np.median(du[mask]); du=np.clip(du,med*.4,med*2.5); dv=np.clip(dv,med*.4,med*2.5)
dens=np.minimum(distance_transform_edt(mask)/2,1)
gx=(np.roll(HM,-1,1)-np.roll(HM,1,1))/2/du*dens; gy=(np.roll(HM,-1,0)-np.roll(HM,1,0))/2/dv*dens
nm=np.stack([-gx,-gy,np.ones_like(gx)],-1); nm/=np.linalg.norm(nm,axis=-1,keepdims=True)
Image.fromarray((CM*255).astype(np.uint8)).save(f'{OUT}/skin.webp',quality=86,method=6)
Image.fromarray(((nm*.5+.5)*255).round().astype(np.uint8)).save(f'{OUT}/skin_n.webp',quality=84,method=6)
# ---------- 뼈와 가중치 ----------
CH=[-8.2,-7.2,-6.2,-5.2,-4.2,-3.2,-2.2,-1.1,0,1.1,2.2,3.3,4.4,5.5,6.3]     # 0~7 꼬리, 8 골반, 9~11 등, 12 가슴, 13 목, 14 머리
cy=[float(P[2](c)) for c in CH]; bones=[[c,yy,0] for c,yy in zip(CH,cy)]; bones[14]=[6.2,1.05,0]
bones.append([HINGE[0],HINGE[1],0]); JAW=15
for L in 'fh':
    for s in (1,-1): bones+= [[a,b,c*s] for a,b,c in LEG[L]['j']]           # 16 앞오, 19 앞왼, 22 뒤오, 25 뒤왼
def weights(p):
    n=len(p); w=np.zeros((n,28),f32); X=p[:,0]; k=np.clip(np.interp(X,CH,range(15)),0,14); i=np.minimum(k.astype(int),13); t=k-i; t=t*t*(3-2*t)
    r=np.arange(n); w[r,i]+=1-t; w[r,i+1]+=t
    dx,dy=X-HINGE[0],p[:,1]-HINGE[1]; xr=HINGE[0]+np.cos(OPEN)*dx-np.sin(OPEN)*dy; yr=HINGE[1]+np.sin(OPEN)*dx+np.cos(OPEN)*dy
    j=ss(.03,-.0,yr-mouthline(xr))*ss(7.0,7.45,xr); w[:,14]-=0; w*=(1-j)[:,None]; w[:,JAW]+=j
    T,Fd,Bd=sdf(*p.T.astype(f32),parts=True)
    for L,D,b0,bodyB in (('f',Fd,16,12),('h',Bd,22,8)):
        J=np.array(LEG[L]['j']); q=np.stack([X,p[:,1],np.abs(p[:,2])],1); s=ss(-.12,.22,T-D)*(D<.2)*ss(J[0][2]-.1,J[0][2]+.45,q[:,2])
        e1=J[1]-J[0]; e2=J[2]-J[1]; m=e1/np.linalg.norm(e1)+e2/np.linalg.norm(e2); m/=np.linalg.norm(m)
        el=ss(-.28,.28,(q-J[1])@m); wr=ss(-.14,.16,(q-J[2])@(e2/np.linalg.norm(e2)))
        W3=np.stack([(1-el),el*(1-wr),el*wr],1); w*=(1-s)[:,None]
        for sd,o in ((1,0),(-1,3)):
            q_=(p[:,2]*sd>0)
            for c in range(3): w[:,b0+o+c]+=np.where(q_,s*W3[:,c],0)
    o=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,o,1); ww/=ww.sum(1,keepdims=True); return o,ww
bi,bw=weights(pos)
# ---------- 가시 ----------
kd=cKDTree(pos); sp=[]; 
def resample(c,st):
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]; t=[0]
    while t[-1]<d[-1]: t.append(t[-1]+st*(1 if np.interp(t[-1],d,c[:,0])>5.6 else 1.25))
    return np.stack([PchipInterpolator(d,c[:,k])(np.minimum(t,d[-1])) for k in range(3)],1)
SV,SN,SC,SI,SW,SF=[],[],[],[],[],[]
def spike(p,d,l,r,c0,c1):
    d=d/np.linalg.norm(d); u=np.cross(d,[.3,.9,.1]); u/=np.linalg.norm(u); w=np.cross(d,u); b=len(SV); k=5; o,ww=weights(p[None])
    for lv,(t,rr) in enumerate(((-.25,1),(.45,.62),(1,.06))):
        for i in range(k):
            a=i/k*2*np.pi; n=u*np.cos(a)+w*np.sin(a); SV.append(p+d*l*t+n*r*rr); SN.append(n*.9+d*.35); SC.append(c0+(c1-c0)*max(t,0)); SI.append(o[0]); SW.append(ww[0])
    for lv in range(2):
        for i in range(k): j=(i+1)%k; q=b+lv*k; SF.extend([[q+i,q+j,q+k+i],[q+j,q+k+j,q+k+i]])
cv=resample(CR,.105)
for s in (1,-1):
    for p in cv:
        p=p*[1,1,s]+rng.normal(0,.012,3); _,i=kd.query(p); b=pos[i]; hx=b[0]
        l=np.interp(hx,[-1,1,5,5.8,6.5,6.9,7.5,8.0,8.5],[.035,.075,.085,.09,.17,.12,.09,.03,.03])*rng.uniform(.75,1.2); nn=nor[i]+np.array([-.25,.35,s*.55])
        a=C(196,140,72) if hx>5.7 else C(226,204,146); e=C(222,150,78) if hx>5.7 else C(246,232,186); spike(b,nn,l,.028 if hx<5.7 else .03,a,e)
    for k,(X,l) in enumerate([(8.46-.05*k,.06+.2*np.sin((k+1)/18*np.pi)**1.3*(1 if k%2 else .8)) for k in range(17)]):   # 속눈썹
        p=np.array([X,1.58,s*.76]); _,i=kd.query(p); spike(pos[i],np.array([(X-8.15)*1.2,.75,s*.85]),l,.027,C(204,150,78),C(236,176,92))
SV,SN,SC,SW,SI,SF=[np.array(k) for k in (SV,SN,SC,SW,SI,SF)]; SN=SN/np.linalg.norm(SN,axis=1,keepdims=True)
# ---------- 저장 ----------
lo_,hi_=np.array([-10,-1,-5.5]),np.array([10.5,3,5.5]); parts=[]; meta={'lo':lo_.tolist(),'hi':hi_.tolist(),'bones':bones,'open':float(OPEN),'eye':[*EYE.tolist(),ER],'hinge':HINGE.tolist(),'a':{}}; off=0
def put(n,a):
    global off; b=a.tobytes(); b+=b'\0'*(-len(b)%4); meta['a'][n]=[off,a.size,a.dtype.name]; parts.append(b); off+=len(b)
def geo(k,p,nn,i,w,f):
    put(k+'p',((p-lo_)/(hi_-lo_)*65535).round().astype(np.uint16)); put(k+'n',(nn*127).round().astype(np.int8)); put(k+'i',i.astype(np.uint8))
    q=(w*255).round().astype(int); q[:,0]+=255-q.sum(1); put(k+'w',q.astype(np.uint8)); put(k+'f',f.reshape(-1).astype(np.uint16 if len(p)<65536 else np.uint32))
geo('m',pos,nor,bi,bw,fi); put('mu',(uv*65535).round().astype(np.uint16)); geo('s',SV,SN,SI,SW,SF); put('sc',(SC*255).astype(np.uint8))
# ---------- 은신처 바위 ----------
g=np.meshgrid(np.arange(-8,8,.14,f32),np.arange(-6.4,1,.14,f32),np.arange(-5.6,5.6,.14,f32),indexing='ij'); X,Y,Z=g; q=np.stack(g,-1).reshape(-1,3)
w=((fbm(q,.32,4,20)-.5)*1.7+(fbm(q,1.3,3,21)-.5)*.35).reshape(X.shape)
def box(c,b,r): d=[np.abs(k-o)-e+r for k,o,e in zip((X,Y,Z),c,b)]; return np.sqrt(sum(np.maximum(k,0)**2 for k in d))+np.minimum(np.maximum(np.maximum(*d[:2]),d[2]),0)-r
rk=box((0,-.75,0),(6.9,.75,4.4),.45)+w*np.clip(-Y*.9+.12,0,1)*.7+w*.35*ss(4.6,6.6,np.abs(X))
rk=smin(rk,box((5.2,-3.2,.2),(1.35,3.2,3.7),.4)+w*.8,.7); rk=smin(rk,box((-5.3,-3.2,-.2),(1.2,3.2,3.4),.4)+w*.8,.7)
RV,RF,RN,_=marching_cubes(rk,0); RV=RV*.14+[-8,-6.4,-5.6]; rm=trimesh.Trimesh(RV,RF[:,::-1]); rm=max(rm.split(only_watertight=False),key=lambda q:len(q.faces))
if rm.volume<0: rm.invert()
rv,rf=fast_simplification.simplify(rm.vertices.astype(f32),rm.faces.astype(np.int32),target_count=9000); rm=trimesh.Trimesh(rv,rf); off+=0
put('rp',(np.clip((rm.vertices+9)/18,0,1)*65535).round().astype(np.uint16)); put('rn',(rm.vertex_normals*127).round().astype(np.int8)); put('rf',rm.faces.reshape(-1).astype(np.uint16))
# ---------- 홍채: 그물 핏줄 무늬. 동공은 셰이더가 그린다 ----------
u=np.linspace(-1,1,384,dtype=f32); U,Vv=np.meshgrid(u,u); e=np.stack([U.ravel(),Vv.ravel()*.62,0*U.ravel()+.3],1); e+=.05*np.stack([fbm(e+9,5,3,k)-.5 for k in (30,31,32)],1)
a1,a2,ai=worley(e,9,5); b1,b2,_=worley(e,19,6); vein=np.clip(1-ss(0,.16,a2-a1)*.75-ss(0,.2,b2-b1)*.35,0,1); rr=np.hypot(U,Vv).ravel()
ir=mix(C(206,150,128)[None],C(178,116,98)[None],fbm(e+3,4,3,33)); ir=mix(ir,C(118,58,50)[None],vein*.8); ir=ir*(1-.55*ss(.72,1,rr))[:,None]
Image.fromarray((np.clip(ir,0,1)*255).astype(np.uint8).reshape(384,384,3)).save(f'{OUT}/iris.webp',quality=88)
open(f'{OUT}/gecko.bin','wb').write(b''.join(parts)); meta['size']=off; json.dump(meta,open(f'{OUT}/gecko.json','w'),separators=(',',':')); print('bytes',off,'spike tris',len(SF))
