# Una chapa sola, sacada de la chapa más limpia del cartel sin logo (cartel-dia-sin-logo.jpg).
# Las chapas del frente se repiten cada 265,63 px (medido por correlación); se toma una, se detecta cada
# agujero y se redibuja redondo, nítido y oscuro. Los que tocan un borde siguen del otro lado: la chapa
# empalma consigo misma, así que se puede repetir hacia los costados y hacia arriba/abajo sin costuras.
import sys, numpy as np, cv2
from PIL import Image, ImageDraw
from scipy import ndimage as nd
src, out = sys.argv[1], sys.argv[2]
S = int(sys.argv[3]) if len(sys.argv) > 3 else 2   # escala de salida (los agujeros se dibujan como círculos)
A=np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
P=265.63; X=1400.0; PW=266; H=A.shape[0]; M=20; K=4
yy,xx=np.mgrid[0:H,-M:PW+M].astype(np.float32)
ch=np.stack([nd.map_coordinates(A[...,c],[yy,X+xx*(P/PW)],order=3,mode='nearest') for c in range(3)],-1)
sh=np.stack([nd.gaussian_filter(nd.median_filter(ch[...,c],size=21,mode='nearest'),25,mode='nearest') for c in range(3)],-1)
lum=ch@np.array([.3,.59,.11],np.float32); mean=np.array([np.median(ch[...,c][lum>np.percentile(lum,30)]) for c in range(3)])
T=ch/sh; g=T.mean(2)
hole=np.array([np.median(T[...,c][g<0.55]) for c in range(3)])*mean
m=(np.abs(g-1)>0.11).astype(np.uint8)
n,lab,st,cen=cv2.connectedComponentsWithStats(m,8)
can=Image.new('L',(PW*K*S,H*K*S),0); dw=ImageDraw.Draw(can); cnt=0
for i in range(1,n):
    a=st[i,4]
    if a<5: continue
    cx,cy=cen[i]; cx-=M
    if not (0<=cx<PW): continue
    r=min(np.sqrt(a/np.pi)*1.04, 7.0); cnt+=1
    for off in (-PW,0,PW):
        for voff in (-H,0,H):   # también empalma arriba/abajo: se pueden apilar chapas
            x=(cx+off+.5)*K*S; y=(cy+voff+.5)*K*S; R=r*K*S
            dw.ellipse((x-R,y-R,x+R,y+R),fill=255)
cov=np.asarray(can.resize((PW*S,H*S),Image.BOX)).astype(np.float32)[...,None]/255
# metal: color parejo con un grano muy suave tomado de la foto (que también empalma)
grain=nd.gaussian_filter(np.random.default_rng(1).normal(0,1,(H*S,PW*S)),1.2*S,mode='wrap')[...,None]*2.0
img=(mean+grain)*(1-cov)+hole*cov
Image.fromarray(np.clip(img+.5,0,255).astype(np.uint8)).save(out)
print('agujeros',cnt,'tamaño',(PW*S,H*S),'metal',mean.round(),'agujero',hole.round())
