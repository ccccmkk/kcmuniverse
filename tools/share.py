"""대외용 그림: 앱 아이콘, 공유 버튼 아이콘, 공유 카드, 스토리 카드
python3 tools/share.py Galmuri11-Bold.ttf  (woff2는 fonttools로 ttf로 풀어서 쓴다)"""
import os,sys,numpy as np
from PIL import Image,ImageDraw,ImageFont
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from pix import *
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
BAY=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.47
VIO=hx('240c4e 42188a 6a28c0 9a3ee0 cc62f0 f090f0 ffc8ec'); TEAL=hx('123a7a 1a5cb0 2288dc 38b4f4 74dcff b0f0ff ecffff')
GOLD=hx('7a3410 b45c14 e8940c ffc428 ffe468 fffbd0'); NIGHT=hx('0d0822 170d3a 241458 381e80')

def put(a,m,ramp,v,d=.5):
    h,w=m.shape; yy,xx=np.mgrid[0:h,0:w]
    i=np.clip(v*len(ramp)+BAY[yy%4,xx%4]*d,0,len(ramp)-1).astype(int)
    for k,c in enumerate(ramp): a[m&(i==k)]=(*c,255)
def edge(a,c=INK):
    o=a[...,3]>0; p=np.pad(o,1); n=p[:-2,1:-1]|p[2:,1:-1]|p[1:-1,:-2]|p[1:-1,2:]; a[n&~o]=(*c,255)
def pad(rows,k): return np.kron(np.array([[c=='#' for c in r] for r in rows]),np.ones((k,k),bool))
def home(r,n):
    """대표 행성: 게임패드가 새겨진 보라 행성과 금빛 고리. r=반지름, n=칸 수"""
    a=np.zeros((n,n,4),np.uint8); c=n/2-.5; yy,xx=np.mgrid[0:n,0:n].astype(float)
    nx,ny=(xx-c)/r,(yy-c)/r; d=nx*nx+ny*ny; ball=d<=1; nz=np.sqrt(np.clip(1-d,0,1)); lit=np.clip(-.5*nx-.6*ny+.62*nz,0,1)
    t=np.radians(-17); u=(xx-c)*np.cos(t)+(yy-c)*np.sin(t); v=-(xx-c)*np.sin(t)+(yy-c)*np.cos(t)
    R=r*1.46; e=np.hypot(u/R,v/(R*.31)); ring=(e<=1)&(e>=.8); gap=(e<.885)&(e>.86); shine=np.clip(.68-u/R*.3,0,.99)
    def draw(m,dim): put(a,m&~gap,GOLD,shine*dim,.35); put(a,m&gap,GOLD,shine*dim*.45,0)
    back=ring&(v<0); draw(back,.72); edge(a)
    b=np.zeros_like(a); put(b,ball,VIO,lit*.98)
    lat=v/r+.05*np.sin(u/r*5)                       # 고리와 나란한 구름 띠
    for lo,hi in((-.78,-.62),(.62,.8)): put(b,ball&(lat>lo)&(lat<hi),TEAL,lit*.95)
    rim=ball&(d>.86)&(nx*.6+ny*.7>.55); b[rim]=(*VIO[2],255)
    # 버튼은 아래로 한 칸씩 그림자를 깔아 눌리는 두께를 준다
    k=max(1,round(r/20)); q=pad(['.#.','###','.#.'],max(2,round(r*.2))); h=len(q); X0,Y0=int(c-r*.62),int(c-r*.42)
    for ox,oy in((-1,0),(1,0),(0,-1),(0,k),(0,k+1),(1,k),(-1,k)): b[Y0+oy:Y0+oy+h,X0+ox:X0+ox+h][q]=(*VIO[1],255)
    b[Y0:Y0+h,X0:X0+h][q]=(255,255,255,255)
    s=max(2,round(r*.2)); b[Y0+h-1:Y0+h,X0+s:X0+2*s]=(*hx('c9b8ee')[0],255); b[Y0+2*s-1:Y0+2*s,X0:X0+s]=(*hx('c9b8ee')[0],255); b[Y0+2*s-1:Y0+2*s,X0+2*s:X0+h]=(*hx('c9b8ee')[0],255)
    br=r*.165
    for x,y,rp in((c+r*.24,c+r*.12,YEL),(c+r*.58,c-r*.22,RED)):
        b[(np.hypot(xx-x,yy-y-k)<=br+1.2)]=(*VIO[1],255); m=np.hypot(xx-x,yy-y)<=br+.4; b[m]=(*rp[3],255)
        b[m&(yy-y>br*.45)]=(*rp[2],255); b[int(y-br*.5):int(y-br*.5)+k,int(x-br*.5):int(x-br*.5)+k]=(255,255,255,255)
    edge(b); o=b[...,3]>0; a[o]=b[o]
    f=np.zeros_like(a); aa=a; a=f; draw(ring&(v>=0),1); edge(f); a=aa; o=f[...,3]>0; a[o]=f[o]
    return Image.fromarray(a)
def space(w,h,n,cx,cy,rad,seed=3):
    """가운데가 밝은 성운과 별"""
    g=np.random.default_rng(seed); yy,xx=np.mgrid[0:h,0:w]; a=np.zeros((h,w,4),np.uint8)
    f=np.exp(-(((xx-cx)/rad)**2+((yy-cy)/(rad*.85))**2))*.85
    for _ in range(5): x,y,r=g.uniform(0,w),g.uniform(0,h),g.uniform(.1,.24)*max(w,h); f+=np.exp(-((xx-x)**2+(yy-y)**2)/(r*r))*g.uniform(.12,.3)
    put(a,np.ones((h,w),bool),NIGHT,np.clip(f,0,1),.75)
    C=[(255,255,255),(255,228,104),(116,220,255)]
    for i in range(n):
        x,y=g.integers(2,w-2),g.integers(2,h-2); a[y,x]=(*C[i%3],255)
        if i%7==0:
            for dx,dy in((1,0),(-1,0),(0,1),(0,-1)): a[y+dy,x+dx]=(*VIO[3],255)
    return Image.fromarray(a)

def corner(im,s,c):
    n=im.width; yy,xx=np.mgrid[0:n,0:n]; dx=np.maximum(np.maximum(c-xx,xx-(n-1-c)),0); dy=np.maximum(np.maximum(c-yy,yy-(n-1-c)),0)
    a=np.array(im); a[np.hypot(dx,dy)>c+.3,3]=0; return Image.fromarray(a).resize((s,s),0)
def icon(n,r,stars):
    im=space(n,n,stars,n/2,n/2,n*.56,11); p=home(r,n); im.alpha_composite(p); return im
i64=icon(64,20,20); i60=icon(60,19,18)
corner(i64,512,13).save('img/icon-512.png'); corner(i64,192,13).save('img/icon-192.png')
icon(64,17,24).resize((512,512),0).save('img/icon-mask.png')          # 안드로이드가 모양대로 잘라도 고리가 남는 여백
i60.resize((180,180),0).convert('RGB').save('img/apple-touch-icon.png')
# 파비콘은 크기마다 따로 찍는다
def fav(n,r): return home(r,n)
f48=fav(48,15.5); f48.save('img/favicon.ico',sizes=[(16,16),(32,32),(48,48)],append_images=[fav(32,10.3),fav(16,5.9)])

# 버튼 아이콘 32x32: 공유, 보내기, 링크, 카드 저장, 완료
def share():
    s=Sp(); s.fill(line(3,(9,16),(23,7))|line(3,(9,16),(23,25)),GRY[4])
    s.out()
    for x,y,r,p in((8.5,16,5.6,YEL),(23.5,7,4.9,BLU),(23.5,25,4.9,PUR)):
        s.fill(ell(x,y,r+1.1),INK); s.ball(ell(x,y,r),p,x,y,r,r)
    return s.a
def send():
    s=Sp(); body=poly((28,3),(20,5),(11,14),(17,20),(26,11)); 
    s.grad(poly((11,13),(5,15),(4,20),(11,18)),RED,.3,1,12,22).grad(poly((18,20),(16,27),(11,28),(13,20)),RED,1,.3,14,26)
    s.grad(body,GRY,-.7,-.7,-32,-14).fill(poly((28,3),(21,5),(26,10)),RED[3]).fill(poly((28,3),(24,4),(27,7)),RED[4])
    s.out(); s.fill(ell(19,12,3.1),INK).ball(ell(19,12,2.2),BLU,19,12,2.2,2.2)
    s.fill(poly((9,20),(3,28),(11,23)),ORA[2]).fill(poly((9,21),(5,26),(10,23)),YEL[3])
    return s.out().a
def link():
    s=Sp()
    def ring(cx,cy,ramp):
        u=(X-cx+(-(Y-cy)))/1.414; v=(X-cx+Y-cy)/1.414
        def cap(L,w): return np.hypot(np.maximum(abs(u)-L,0),v)<=w
        return cap(4.2,5.4)&~cap(4.2,2.3),ramp
    for cx,cy,r in((21,10.5,BLU),(10.5,21,YEL)):
        m,rp=ring(cx,cy,r); t=Sp().grad(m,rp[::-1],.6,.8,cx*.6+cy*.8-8,cx*.6+cy*.8+9).out(); o=t.a[...,3]>0; s.a[o]=t.a[o]
    return s.a
def save():
    s=Sp(); s.fill(rbox(3,4,28,23,1),GRY[4]).grad(box(5,6,26,21),[NIGHT[1],NIGHT[2],NIGHT[3],VIO[2]],0,1,6,22)
    s.ball(ell(13,13,4.6),PUR,13,13,4.6,4.6).fill(line(1,(6,16),(20,10)),YEL[3]).px(WHT,(22,8),(8,8),(24,15)).out()
    m=poly((20,15),(25,15),(25,21),(29,21),(22.5,28),(16,21),(20,21)); t=Sp().grad(m,GRN[::-1],.2,1,17,33).out(); o=t.a[...,3]>0; s.a[o]=t.a[o]
    return s.a
def done():
    s=Sp(); s.ball(ell(15.5,15.5,12.5),GRN,15.5,15.5,12.5,12.5).out(); t=Sp().fill(line(4,(9,16),(14,21),(23,11)),WHT).out(GRN[0]); o=t.a[...,3]>0; s.a[o]=t.a[o]; return s.a
B=Image.new('RGBA',(160,32))
for i,f in enumerate((share,send,link,save,done)): B.paste(Image.fromarray(f()),(i*32,0))
B.save('img/share.png')

# 공유 카드
G={k:Image.open(f'img/{k}.png').convert('RGBA') for k in('rein','rogd','clicker','tycoon','kkodle','charts','gecko','planet')}
F=ImageFont.truetype(sys.argv[1],12)
def text(im,t,y,k,col,lo=None):
    w=int(F.getlength(t)); m=Image.new('1',(w+4,18)); d=ImageDraw.Draw(m); d.fontmode='1'; d.text((2,1),t,font=F,fill=1); m=m.resize((m.width*k,18*k),0); x=(im.width-m.width)//2
    for dx in(-1,0,1):
        for dy in range(-1,5 if lo else 2): im.paste((*INK,255),(x+dx,y+dy),m)
    if lo:
        for dy in(1,2,3): im.paste((*lo,255),(x,y+dy),m)
    im.paste((*col,255),(x,y),m)
    if lo: # 윗면 하이라이트
        a=np.array(m); up=a&~np.pad(a,((1,0),(0,0)))[:-1]; im.paste((*GOLD[5],255),(x,y),Image.fromarray(up))
def orbit(im,cx,cy,rx,ry):
    a=np.array(im)
    for i in range(0,720):
        if i%12<6: 
            t=np.radians(i/2); x,y=int(cx+rx*np.cos(t)),int(cy+ry*np.sin(t))
            if 0<=x<im.width and 0<=y<im.height: a[y,x]=(*VIO[2],255)
    return Image.fromarray(a)
def drop(im,k,cx,cy): im.paste(G[k],(cx-32,cy-33),G[k])
og=orbit(space(240,126,70,120,84,80,5),120,84,96,34)
for k,x,y in(('rogd',6,66),('charts',236,68),('rein',44,60),('clicker',196,60),('kkodle',20,110),('tycoon',222,108),('gecko',62,104),('planet',178,102)): drop(og,k,x,y)
h=home(27,96); og.alpha_composite(h,(72,36)); text(og,'KCM UNIVERSE',3,2,GOLD[3],GOLD[1])
og.resize((1200,630),0).convert('RGB').save('og-image.png',optimize=True)
# 인스타 스토리 카드 1080x1920. 위아래는 앱 단추가 가리므로 비워 둔다
st=orbit(orbit(space(180,320,120,90,170,110,8),90,184,84,84),90,184,62,60)
for k,x,y in(('clicker',90,122),('rogd',32,134),('rein',146,134),('kkodle',14,192),('charts',166,192),('gecko',34,246),('planet',146,246),('tycoon',90,252)): drop(st,k,x,y)
p=home(38,128); st.alpha_composite(p,(26,120)); text(st,'KCM',28,3,GOLD[3],GOLD[1]); text(st,'UNIVERSE',68,2,GOLD[3],GOLD[1])
text(st,'ccccmkk.github.io',284,1,(255,255,255)); text(st,'/kcmuniverse',298,1,GOLD[4])
st.resize((1080,1920),0).convert('RGB').save('img/story.png',optimize=True)
