"""행성, 아이콘, 공유 이미지, 시연실 캐릭터를 찍는다: python3 tools/art.py [Galmuri11-Bold.ttf]"""
import os,sys,numpy as np
from PIL import Image,ImageDraw,ImageFont
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from pix import *
import pix
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
N=64
Yy,Xx=np.mgrid[0:N,0:N].astype(float)
BAY=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.47
rng=np.random.default_rng(7)
def globe(r=22,cx=32,cy=33):
    nx,ny=(Xx-cx)/r,(Yy-cy)/r; d=nx*nx+ny*ny; nz=np.sqrt(np.clip(1-d,0,1)); lit=np.clip(-.55*nx-.55*ny+.63*nz,0,1)
    return d<=1,nx,ny,nz,lit
def paint(a,m,ramp,lit,gain=5.2):
    i=np.clip((lit*gain+BAY[Yy.astype(int)%4,Xx.astype(int)%4]*.9),0,len(ramp)-1).astype(int)
    for k,c in enumerate(ramp): a[m&(i==k)]=(*c,255)
def outl(a,c=INK):
    o=a[...,3]>0; p=np.pad(o,1); n=p[:-2,1:-1]|p[2:,1:-1]|p[1:-1,:-2]|p[1:-1,2:]; a[n&~o]=(*c,255)
def blob(m,nx,ny,nz,n,s,seed):
    g=np.random.default_rng(seed); o=np.zeros((N,N),bool)
    for _ in range(n):
        t=g.normal(size=3); t[2]=abs(t[2]); t/=np.linalg.norm(t); o|=(nx*t[0]+ny*t[1]+nz*t[2])>np.cos(s*g.uniform(.5,1.2))
    return o&m
new=lambda:np.zeros((N,N,4),np.uint8)
STONE=hx('1c1430 352750 58457a 8470a6 b8a6d0'); CAKE=hx('4a2414 7d4420 b36c2e dc9a4a f6cc82'); CREAM=hx('6b5a78 a89ab0 d8cdd6 f4eef0 ffffff'); NAVY=hx('0c1c4a 173a86 2766c8 4a9cf0 a4dcff'); LIME=GRN; GREY=GRY
def dungeon():
    a=new(); m,nx,ny,nz,l=globe(); paint(a,m,STONE,l); 
    for b in(blob(m,nx,ny,nz,9,.3,3),): paint(a,b,STONE,l*.62)
    d=ImageDraw.Draw(im:=Image.fromarray(a)); d.rectangle((24,28,40,50),fill=STONE[0]); d.pieslice((24,20,40,36),180,360,fill=STONE[0]); d.rectangle((27,30,37,50),fill=(255,150,50)); d.pieslice((27,24,37,36),180,360,fill=(255,190,80))
    for k in range(4): d.rectangle((27,42+k*2,37,42+k*2),fill=(190,80,40))
    for x in(20,43): d.rectangle((x,32,x+1,38),fill=BRN[2]); d.rectangle((x-1,28,x+2,31),fill=YEL[3]); d.rectangle((x,26,x+1,29),fill=YEL[4])
    a=np.array(im); outl(a); return a
def slots():
    a=new(); m,nx,ny,nz,l=globe(18); paint(a,m,YEL,l)
    s=np.abs(ny+.05)<.2; paint(a,m&s,RED,l)
    st=pix.star(16,16,7,3.2); 
    for y,x in zip(*np.where(st)): a[y+16,x+16]=(255,255,255,255)
    e=((Xx-32)/30)**2+((Yy-34-(Xx-32)*-.18)/8.5)**2; ring=(e<=1)&(e>=.66); front=Yy>34-(Xx-32)*.18; r=ring&(front|~m)
    paint(a,r,PUR,np.clip(.35+(32-Xx)/70,0,1)); 
    outl(a)
    for i in range(0,360,45):
        t=np.radians(i+12); x=32+27*np.cos(t); y=34+7.6*np.sin(t)-(x-32)*.18
        if np.sin(t)>-.2 or abs(x-32)>19: k=(Xx-x)**2+(Yy-y)**2<5; a[k]=(*YEL[3],255); a[int(y)-1,int(x)]=(255,255,255,255)
    return a
def cookie():
    a=new(); m,nx,ny,nz,l=globe(23); bite=np.zeros((N,N),bool)
    for x,y,r in((53,16,7),(47,10,5),(57,24,5)): bite|=(Xx-x)**2+(Yy-y)**2<r*r
    m&=~bite; paint(a,m,CAKE,l)
    for x,y in((22,22),(36,18),(28,34),(42,33),(18,40),(34,47),(46,45),(25,48),(14,30)):
        k=((Xx-x)**2+(Yy-y)**2<10)&m; a[k]=(74,36,20,255); a[y-1,x-1]=(150,90,60,255) if m[y-1,x-1] else a[y-1,x-1]
    outl(a); return a
def food():
    a=new(); m,nx,ny,nz,l=globe(21,32,38); lon=np.arctan2(nx,nz+1e-6); ch=(np.floor(lon/.42)+np.floor(np.arcsin(np.clip(ny,-1,1))/.42)).astype(int)&1
    paint(a,m,CREAM,l); paint(a,m&(ch==1),RED,l)
    hat=np.zeros((N,N),bool)
    for x,y,r in((23,13,7),(32,10,8),(41,13,7)): hat|=(Xx-x)**2+(Yy-y)**2<r*r
    hat|=(abs(Xx-32)<11)&(Yy>12)&(Yy<25); paint(a,hat,CREAM,np.clip(.95-(Xx-22)/60,0,1)); a[(abs(Xx-32)<11)&(Yy>=21)&(Yy<25)]=(*CREAM[2],255)
    outl(a); return a
def words():
    a=new(); m,nx,ny,nz,l=globe(); c=((Xx-10)//9).astype(int); r=((Yy-11)//9).astype(int); g=np.random.default_rng(5).integers(0,3,(9,9)); g[2]=[0]*9
    for k,ramp in enumerate((GRN,YEL,GREY)): paint(a,m&(g[np.clip(r,0,8),np.clip(c,0,8)]==k),ramp,l)
    a[m&(((Xx-10)%9==0)|((Yy-11)%9==0))]=(*INK,255); im=Image.fromarray(a); d=ImageDraw.Draw(im)
    a=np.array(im)
    for bx,rows in((21,['####','...#','...#','...#']),(30,['#..#','####','#..#','####'][:4]),(39,['.##.','#..#','#..#','.##.'])):
        for j,q in enumerate(rows):
            for i,z in enumerate(q):
                if z=='#': a[31+j,bx+i]=(255,255,255,255)
    outl(a); return a
def chart():
    a=new(); m,nx,ny,nz,l=globe(20,32,40); paint(a,m,NAVY,l); paint(a,blob(m,nx,ny,nz,6,.35,11),hx('0f3d4a 1a6b6b 2fa58a 6fd8a0 c8ffd0'),l)
    im=Image.fromarray(a); d=ImageDraw.Draw(im)
    for x,t,b,c in((15,18,30,RED),(22,12,26,GRN),(29,15,23,RED),(36,7,21,GRN),(43,3,19,GRN)):
        d.rectangle((x+1,t-3,x+2,b+3),fill=GRY[3]); d.rectangle((x-1,t,x+4,b),fill=c[3]); d.rectangle((x-1,t,x-1,b),fill=c[4]); d.rectangle((x+4,t,x+4,b),fill=c[1])
    a=np.array(im); outl(a); return a
def island():
    a=new(); m,nx,ny,nz,l=globe(20,31,40); paint(a,m,NAVY,l); s=blob(m,nx,ny,nz,6,.44,21)|(m&(ny<-.62)); paint(a,blob(m,nx,ny,nz,6,.5,21)|(m&(ny<-.52)),hx('6b4a2a a8783c d9a85c f0cc84 fbe6b0'),l); paint(a,s,GRN,l)
    d=ImageDraw.Draw(im:=Image.fromarray(a)); W=(247,238,218); R=(229,72,77); D=(176,52,66); S=(201,184,168)
    for y in range(6,25): # 등대탑: 아래로 갈수록 넓고 빨강과 흰색이 번갈아
        w=2+(y-6)//5; c=((y-6)//4)%2; d.line((31-w,y,31+w,y),fill=R if c else W); d.line((31+w-1,y,31+w,y),fill=D if c else S)
    d.rectangle((28,3,34,5),fill=(255,216,74)); d.rectangle((27,2,35,2),fill=D); d.rectangle((29,0,33,1),fill=R); d.rectangle((26,6,36,6),fill=D)
    for x,y,r in((17,23,4),(21,21,3),(43,22,4),(47,25,3)): d.ellipse((x-r,y-r,x+r,y+r),fill=GRN[1]); d.ellipse((x-r,y-r,x+r-2,y+r-2),fill=GRN[2]); d.point((x-1,y-r+1),fill=GRN[4]); d.line((x,y+r,x,y+r+2),fill=BRN[1])
    a=np.array(im); outl(a); return a
P=dict(rogd=dungeon(),rein=slots(),clicker=cookie(),tycoon=food(),kkodle=words(),charts=chart(),planet=island())
os.makedirs('img',exist_ok=True)
for k,a in P.items(): Image.fromarray(a).save(f'img/{k}.png')
# 시연실 캐릭터 32x32: 기사 대기, 기사 베기, 허수아비 슬라임
def knight(att):
    s=Sp(); o=2 if att else 0
    s.fill(box(12+o,23,14+o,28),GRY[1]).fill(box(18+o,23,20+o,28),GRY[1]).fill(box(11+o,15,21+o,23),BLU[1]).fill(box(11+o,15,13+o,23),BLU[2]).fill(box(11+o,21,21+o,22),BRN[2]).px(YEL[3],(16+o,21),(16+o,22))
    s.fill(rbox(10+o,5,22+o,15,2),GRY[3]).fill(rbox(10+o,5,14+o,15,2),GRY[4]).fill(box(15+o,9,22+o,11),INK).px(WHT,(17+o,10),(20+o,10)).fill(poly((15+o,5),(11+o,1),(8+o,3),(12+o,6)),RED[2])
    if att: s.fill(line(3,(22,18),(30,18)),GRY[4]).fill(box(21,15,22,21),YEL[2]).fill(box(18,17,21,19),GRY[2])
    else: s.fill(line(3,(23,19),(28,7)),GRY[4]).fill(line(2,(20,18),(26,21)),YEL[2])
    return s.out().a
def slime():
    s=Sp(); m=(ell(16,21,12,9.5))&(Y<29)|box(6,24,26,28); s.ball(m,GRN,16,20,13,11).out()
    return s.fill(box(10,18,12,22),INK).fill(box(19,18,21,22),INK).px(WHT,(10,18),(19,18)).fill(box(14,24,17,24),INK).px(WHT,(9,13),(10,12),(11,12)).a
sh=Image.new('RGBA',(96,32))
for i,a in enumerate((knight(0),knight(1),slime())): sh.paste(Image.fromarray(a),(i*32,0))
sh.save('img/lab.png')
# 아이콘
def sky(w,h,n,seed=3):
    im=Image.new('RGBA',(w,h),(13,8,34,255)); a=np.array(im); g=np.random.default_rng(seed); yy,xx=np.mgrid[0:h,0:w]
    neb=np.zeros((h,w))
    for _ in range(9): x,y,r=g.uniform(0,w),g.uniform(0,h),g.uniform(.12,.3)*w; neb+=np.exp(-((xx-x)**2+((yy-y)*1.4)**2)/(r*r))*g.uniform(.3,.8)
    q=np.clip(neb*2.1+BAY[yy%4,xx%4]*.8,0,3).astype(int)
    for k,c in enumerate(hx('0d0822 1a0f3e 2a1760 43228a')): a[q==k]=(*c,255)
    for _ in range(n): a[g.integers(h),g.integers(w)]=(*[(255,255,255),(255,217,60),(127,220,255)][g.integers(3)],255)
    return Image.fromarray(a)
ic=sky(64,64,26); ic.alpha_composite(Image.fromarray(P['rein'])); 
def rounded(im,s):
    m=Image.new('L',(64,64),255); p=m.load()
    for i in range(6):
        for j in range(6):
            if i+j<6:
                for x,y in((i,j),(63-i,j),(i,63-j),(63-i,63-j)): p[x,y]=0
    im=im.copy(); im.putalpha(m); return im.resize((s,s),0)
rounded(ic,192).save('img/icon-192.png'); rounded(ic,512).save('img/icon-512.png'); ic.resize((192,192),0).resize((180,180),Image.LANCZOS).convert('RGB').save('img/apple-touch-icon.png'); rounded(ic,192).save('img/favicon.ico',sizes=[(16,16),(32,32),(48,48)])
if len(sys.argv)>1:
    F=ImageFont.truetype(sys.argv[1],12); og=sky(240,126,150,5)
    def text(t,y,k,col,sh=None):
        w=int(F.getlength(t)); m=Image.new('1',(w+4,18)); d=ImageDraw.Draw(m); d.fontmode='1'; d.text((2,1),t,font=F,fill=1); m=m.resize((m.width*k,m.height*k),0); x=(240-m.width)//2
        for dx in(-1,0,1):
            for dy in range(-1,4 if sh else 2): og.paste((*INK,255),(x+dx,y+dy),m)
        if sh:
            for dy in(1,2): og.paste((*sh,255),(x,y+dy),m)
        og.paste((*col,255),(x,y),m)
    for i,k in enumerate(('kkodle','rogd','rein','clicker','tycoon')): 
        im=Image.fromarray(P[k]); og.alpha_composite(im,(-8+i*48,[62,54,60,52,62][i]))
    text('KCM UNIVERSE',3,2,YEL[3],YEL[1]); text('게임 포털 · 기법 도감',38,1,(255,255,255)); og.resize((1200,630),0).convert('RGB').save('og-image.png',optimize=True)
if os.path.isdir('/tmp/k'):
    c=Image.new('RGBA',(7*64,64+32),(13,8,34,255))
    for i,a in enumerate(P.values()): c.alpha_composite(Image.fromarray(a),(i*64,0))
    c.alpha_composite(sh,(0,64)); c.alpha_composite(ic.resize((32,32),0),(110,64)); c=c.resize((1152,288),0); o=Image.new('RGB',(1200,930)); o.paste(c.convert('RGB'),(0,0)); o.paste(Image.open('og-image.png').convert('RGB'),(0,295)); o.save('/tmp/k/art.png')
