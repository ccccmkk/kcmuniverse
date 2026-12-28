"""도트를 찍는 도구 모음. tools/art.py가 쓴다"""
import os, numpy as np
from PIL import Image, ImageDraw
S=32
Y,X=np.mgrid[0:S,0:S].astype(float)
def hx(s): return [tuple(int(c[i:i+2],16) for i in (0,2,4)) for c in s.split()]
RED=hx('5a0f2e 9c1836 d92b3a f5594a ffa07a'); YEL=hx('8a4a12 c77a14 f0b020 ffd93c fff3a0')
ORA=hx('8f2f0e c9520f f07d18 ffa733 ffd878'); PUR=hx('2f1458 562390 8440c8 b06cf0 dcaaff')
GRN=hx('0f3d2a 1c6b34 3ba13c 7ccf4a c8f27a'); BLU=hx('123a7a 1f6fc4 38a8f0 7fdcff e0faff')
GRY=hx('23233a 45456a 7a7aa0 b4b4cf f0f0ff'); BRN=hx('3a1a14 66301c 965024 c47a38 e8ae62')
WHT=(255,255,255); INK=(26,10,36)
class Sp:
    def __init__(s): s.a=np.zeros((S,S,4),np.uint8)
    def fill(s,m,c): s.a[m]=(*c,255); return s
    def ball(s,m,ramp,cx,cy,rx,ry,t=(.12,.42,.72,.93)):
        nx,ny=(X-cx)/rx,(Y-cy)/ry; nz=np.sqrt(np.clip(1-nx*nx-ny*ny,0,1))
        l=np.clip(-.5*nx-.6*ny+.63*nz,0,1); i=np.digitize(l,t)
        for k in range(5): s.fill(m&(i==k),ramp[k])
        return s
    def grad(s,m,ramp,ax,ay,lo,hi):
        v=(X*ax+Y*ay-lo)/(hi-lo); i=np.clip((v*len(ramp)).astype(int),0,len(ramp)-1)
        for k,c in enumerate(ramp): s.fill(m&(i==k),c)
        return s
    def px(s,c,*pts):
        for x,y in pts: s.a[y,x]=(*c,255)
        return s
    def out(s,c=INK):
        o=s.a[...,3]>0; p=np.pad(o,1); n=p[:-2,1:-1]|p[2:,1:-1]|p[1:-1,:-2]|p[1:-1,2:]
        s.a[n&~o]=(*c,255); return s
def ell(cx,cy,rx,ry=None): ry=ry or rx; return ((X-cx)/rx)**2+((Y-cy)/ry)**2<=1
def poly(*p):
    i=Image.new('1',(S,S)); ImageDraw.Draw(i).polygon(p,fill=1); return np.array(i)
def line(w,*p):
    i=Image.new('1',(S,S)); ImageDraw.Draw(i).line(p,fill=1,width=w,joint='curve'); return np.array(i)
def box(x0,y0,x1,y1): return (X>=x0)&(X<=x1)&(Y>=y0)&(Y<=y1)
def rbox(x0,y0,x1,y1,r=2):
    m=box(x0,y0,x1,y1); dx=np.minimum(X-x0,x1-X); dy=np.minimum(Y-y0,y1-Y); return m&(dx+dy>=r)
def art(rows,x0,y0,k=1):
    m=np.zeros((S,S),bool)
    for j,r in enumerate(rows):
        for i,ch in enumerate(r):
            if ch=='#': m[y0+j*k:y0+j*k+k,x0+i*k:x0+i*k+k]=True
    return m
def star(cx,cy,R,r,n=5,rot=-90):
    p=[]
    for i in range(n*2):
        a=np.radians(rot+i*180/n); q=R if i%2==0 else r; p.append((cx+q*np.cos(a),cy+q*np.sin(a)))
    return poly(*p)
D={}
def new(n): D[n]=Sp(); return D[n]

