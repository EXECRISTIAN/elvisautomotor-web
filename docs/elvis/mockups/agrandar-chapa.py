# Agranda la chapa editada K veces tomándola como base. Nada se inventa:
#  - el metal, el velo de luz y los destellos tenues son los de la imagen, agrandados con un filtro común;
#  - cada agujero (oscuro o con luz) se detecta en la imagen y se vuelve a poner en el mismo lugar, del mismo
#    tamaño (área medida) y con el color de su centro, pero redondo y con borde nítido, porque la chapa tiene
#    agujeros redondos y la foto los muestra borrosos y pixelados.
import sys, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
src,out=sys.argv[1],sys.argv[2]; K=int(sys.argv[3]) if len(sys.argv)>3 else 4
im=Image.open(src).convert('RGB'); W,H=im.size
A=np.asarray(im).astype(np.float32); LW=np.array([.3,.59,.11],np.float32)
shade=np.stack([nd.gaussian_filter(nd.median_filter(A[...,c],size=17),3) for c in range(3)],-1); d=(A-shade)@LW
for _ in range(2):
    mt=(np.abs(d)<10).astype(np.float32); nm=nd.gaussian_filter(mt,4)+1e-3
    shade=np.stack([nd.gaussian_filter(A[...,c]*mt,4)/nm for c in range(3)],-1); d=(A-shade)@LW
up=lambda a: np.asarray(Image.fromarray(np.clip(a+.5,0,255).astype(np.uint8)).resize((W*K,H*K),Image.LANCZOS)).astype(np.float32)
U=up(A); SU=up(shade)
holes=[]
for sign,thr in ((-1,14),(1,18)):
    v=np.clip(sign*d,0,None)
    pk=(v==nd.maximum_filter(v,size=3))&(v>thr)
    lab,n=nd.label(pk)
    for (y,x) in nd.center_of_mass(pk,lab,range(1,n+1)):
        y,x=int(round(y)),int(round(x))
        y0,y1,x0,x1=max(y-2,0),min(y+3,H),max(x-2,0),min(x+3,W)
        w=v[y0:y1,x0:x1]; w=np.where(w>v[y,x]*0.25,w,0); tot=w.sum()
        cy=(w.sum(1)@np.arange(y0,y1))/tot; cx=(w.sum(0)@np.arange(x0,x1))/tot
        # contraste del agujero: centro vs metal; para los chicos la foto no llega al color pleno
        col=A[y,x]; full=v[y,x]
        ref=60.0 if sign<0 else 75.0            # contraste de un agujero grande (medido en la foto)
        area=min(tot/max(ref,full),40)
        r=max(np.sqrt(area/np.pi),0.7)
        holes.append((cy,cx,r,col,sign,full))
# un mismo agujero detectado dos veces (picos vecinos): se queda uno, el de más contraste
holes.sort(key=lambda h:-h[5]); kept=[]
from scipy.spatial import cKDTree
pts=np.array([(h[0],h[1]) for h in holes]); tr=cKDTree(pts); taken=np.zeros(len(holes),bool)
for i,h in enumerate(holes):
    if taken[i]: continue
    kept.append(h)
    for j in tr.query_ball_point(pts[i],h[2]+0.9):
        if j!=i and holes[j][4]==h[4]: taken[j]=True
holes=kept
print('agujeros',len(holes))
# 1) se quita el borroso de cada agujero (queda el metal de alrededor)
SS=4
def disc(lst,grow,scale=1.0):
    can=Image.new('L',(W*K*SS,H*K*SS),0); dw=ImageDraw.Draw(can)
    for cy,cx,r,*_ in lst:
        R=(r*scale+grow)*K*SS; x=(cx+.5)*K*SS; y=(cy+.5)*K*SS; dw.ellipse((x-R,y-R,x+R,y+R),fill=255)
    return np.asarray(can.resize((W*K,H*K),Image.BOX)).astype(np.float32)/255
halo=nd.gaussian_filter(disc(holes,1.6),K*0.6)[...,None]
base=U*(1-halo)+SU*halo
# 2) agujeros nítidos con su color: el color del centro se lleva a pleno según el contraste medido
colors=np.zeros((H*K,W*K,3),np.float32); cov=np.zeros((H*K,W*K),np.float32)
for sign in (-1,1):
    lst=[h for h in holes if h[4]==sign]
    can=Image.new('RGB',(W*K,H*K)); dw=ImageDraw.Draw(can)
    for cy,cx,r,col,s,full in lst:
        sh=shade[min(int(cy),H-1),min(int(cx),W-1)]
        ref=60.0 if s<0 else 75.0
        c=sh+(col-sh)*float(np.clip(ref/max(full,1e-3),1.0,1.6))   # nunca más pálido que el centro de la foto
        R=(r+1.2)*K; x=(cx+.5)*K; y=(cy+.5)*K
        dw.ellipse((x-R,y-R,x+R,y+R),fill=tuple(int(max(0,min(255,t))) for t in c))
    cv=disc(lst,0)
    colors=colors*(1-cv[...,None])+np.asarray(can).astype(np.float32)*cv[...,None]; cov=np.maximum(cov,cv)
res=base*(1-cov[...,None])+colors*cov[...,None]
Image.fromarray(np.clip(res+.5,0,255).astype(np.uint8)).save(out,quality=95); print(res.shape)
