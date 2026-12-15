import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
A=np.asarray(Image.open('/home/user/elvisautomotor-web/docs/elvis/mockups/fachada-logo.jpg').convert('RGB')).astype(np.float32)
H,W,_=A.shape; out=A.copy(); rng=np.random.default_rng(3); lum=A.mean(2)
def poly(pts):
    m=Image.new('L',(W,H),0); ImageDraw.Draw(m).polygon(pts,fill=255); return np.asarray(m)>0
# 1) cielo: modelo suave ajustado al cielo visible (también el que se ve entre los postes)
SKY=poly([(0,0),(517,0),(517,397),(470,927),(0,927)])
clean=(A[...,2]>185)&(A[...,2]-A[...,0]>60)&(lum<235); clean[760:]=False
clean=nd.binary_erosion(clean,iterations=4)
ys,xs=np.nonzero(clean); sel=rng.choice(len(ys),min(80000,len(ys)),replace=False); ys,xs=ys[sel],xs[sel]
def feats(y,x):
    u=x/W; v=y/H; return np.stack([np.ones_like(u),u,v,u*u,u*v,v*v],-1)
F=feats(ys*1.,xs*1.); coef=[np.linalg.lstsq(F,A[ys,xs,c],rcond=None)[0] for c in range(3)]
yy,xx=np.nonzero(SKY); sky=np.stack([feats(yy*1.,xx*1.)@c for c in coef],-1)
res=A[ys,xs]-np.stack([F@c for c in coef],-1); print('cielo resid', res.std(0).round(1))
# empalme con el cielo real a la derecha del borde: corrección que se esfuma hacia la izquierda
mod=lambda y,x: np.stack([feats(y*1.,x*1.)@c for c in coef],-1)
ry=np.arange(0,397); off=np.array([np.median(A[y,522:545]-mod(np.full(23,y),np.arange(522,545)),0) for y in ry])
off=nd.gaussian_filter1d(off,10,axis=0); offy=np.concatenate([off,np.repeat(off[-1:],H-397,0)])
sky+=offy[yy]*np.exp(-np.maximum(517-xx,0)/350.)[:,None]
sky+=nd.gaussian_filter(rng.normal(0,1,(H,W)),0.8)[yy,xx][:,None]*2.0
out[yy,xx]=sky
# 2) pared
Y0,Y1,X1=930,1312,548
p=np.median(np.concatenate([A[Y0:1150,660:685],A[Y0:1150,740:780]],1),1); p=np.concatenate([p,np.repeat(np.median(p[-20:],0)[None],Y1-1150,0)])
prof=nd.gaussian_filter1d(p,20,axis=0,mode="nearest")
blk=A[940:1050,560:940]; hi=blk-nd.gaussian_filter(blk,(2,2,0))
tex=np.zeros((Y1-Y0,X1,3),np.float32); T=48
for ty in range(0,Y1-Y0,T):
    for tx in range(0,X1,T):
        oy=int(rng.integers(0,hi.shape[0]-T)); ox=int(rng.integers(0,hi.shape[1]-T))
        pt=hi[oy:oy+T,ox:ox+T]; tex[ty:ty+T,tx:tx+T]=pt[:min(T,Y1-Y0-ty),:min(T,X1-tx)]
tex=nd.gaussian_filter(np.clip(tex,-3,3),(0.7,0.7,0))
wall=prof[:,None,:]+tex
wall[-10:]*=0.8
bl=np.clip((np.arange(X1)-(X1-10))/10,0,1)[None,:,None]
out[Y0:Y1,:X1]=wall*(1-bl)+A[Y0:Y1,:X1]*bl
# 3a) explanada en sombra frente a la pared nueva: continuación de las baldosas oscuras del local
D0,D1=1312,1537
srcx=560
for x0 in range(0,X1+20,1):
    pass
seg=A[D0+12:D1+12,560:560+X1+20]
out[D0:D1,:X1+20]=seg[:, :X1+20]
fb=np.clip((np.arange(X1+20)-(X1-40))/60,0,1)[None,:,None]
out[D0:D1,:X1+20]=seg*(1-fb)+A[D0:D1,:X1+20]*fb
# 3b) vereda al sol: sombras de postes y árbol, caja
xb=lambda y: 448+(y-1390)*(97/360) if y<1750 else 700
R=np.zeros((H,W),bool)
for y in range(D1,H): R[y,:int(min(xb(y),700))]=True
yellow=(A[...,0]-A[...,2])>55
G=(lum<185)&R&~yellow
G=nd.binary_opening(G,iterations=2)
lab,n=nd.label(G); sz=nd.sum(G,lab,range(1,n+1)); G=np.isin(lab,1+np.nonzero(sz>150)[0])
G|=poly([(20,D1),(205,D1),(205,1470),(20,1470)])
G|=poly([(70,1790),(280,1790),(280,1910),(70,1910)])&(lum<200)&R
G=nd.binary_dilation(G,iterations=9)&R
sunall=np.zeros((H,W),bool); sunall[D1:]=True
sunall&=((lum>165)|yellow)&~G; sunall=nd.binary_erosion(sunall,iterations=2)
# relleno: luz de fondo suave interpolada + grano de la misma vereda (sin parches copiados)
known=(~G).astype(np.float32); known[:D1]=0
cur=out.copy()
num=np.stack([nd.gaussian_filter(out[...,c]*known,20) for c in range(3)],-1); den=nd.gaussian_filter(known,20)[...,None]
low=num/np.maximum(den,1e-4)
for sig in (45,90):
    num=np.stack([nd.gaussian_filter(out[...,c]*known,sig) for c in range(3)],-1); den2=nd.gaussian_filter(known,sig)[...,None]
    low=np.where(den<0.15,num/np.maximum(den2,1e-4),low); den=np.maximum(den,den2)
src=(~G)&sunall; srcy,srcx=np.nonzero(src[1600:,:900]); 
hp=out-np.stack([nd.gaussian_filter(out[...,c],4) for c in range(3)],-1)
hf=np.zeros_like(out); T=40
gy,gx=np.nonzero(G)
for ty in range(gy.min()//T*T,H,T):
    for tx in range(0,gx.max()+T,T):
        for _ in range(30):
            i=rng.integers(len(srcy)); oy,ox=srcy[i]+1600,srcx[i]
            if oy+T<=H and ox+T<=W and src[oy:oy+T,ox:ox+T].all(): break
        hf[ty:ty+T,tx:tx+T]=hp[oy:oy+T,ox:ox+T][:H-ty,:W-tx] if oy+T<=H and ox+T<=W else 0
hf=nd.gaussian_filter(hf,(0.6,0.6,0))
# luz de fondo fila por fila: interpolación entre los bordes reales de cada hueco (sin aclarar ni oscurecer)
row=np.zeros_like(out); okm=np.zeros((H,W),bool)
sm=np.stack([nd.median_filter(out[...,c],size=(1,9)) for c in range(3)],-1)
for y in range(D1,H):
    xs=np.nonzero(G[y])[0]
    if not len(xs): continue
    for r in np.split(xs,np.nonzero(np.diff(xs)>1)[0]+1):
        a,b=r[0],r[-1]+1
        L=sm[y,max(a-6,0)] if a>0 else None; R_=sm[y,min(b+5,W-1)] if b<W else None
        if L is None: L=R_
        if R_ is None: R_=L
        t=np.linspace(0,1,b-a)[:,None]; row[y,a:b]=L*(1-t)+R_*t; okm[y,a:b]=True
w=nd.gaussian_filter(okm.astype(np.float32),(12,2))[...,None]
rows=np.stack([nd.gaussian_filter(row[...,c],(12,2)) for c in range(3)],-1)/np.maximum(w,1e-4)
low=np.where(okm[...,None],rows,low)
cur=np.where(G[...,None],low+hf,cur)
Mb=nd.gaussian_filter(G.astype(np.float32),1.5)[...,None]
out=cur*Mb+out*(1-Mb)
r=Image.fromarray(np.clip(out,0,255).astype(np.uint8)); r.save('fachada-limpia.jpg',quality=95)
r.crop((0,0,1100,2040)).resize((550,1020)).save('fl-left.png'); r.resize((972,729),Image.LANCZOS).save('fl-prev.png')
