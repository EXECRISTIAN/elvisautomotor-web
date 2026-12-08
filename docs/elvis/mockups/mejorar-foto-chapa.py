# Mejora una foto de la chapa perforada: el metal se agranda suave y cada agujero (oscuro o con luz detrás)
# se redibuja redondo y nítido en su lugar, con su color, a K veces la resolución.
import sys, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
src,out=sys.argv[1],sys.argv[2]; K=int(sys.argv[3]) if len(sys.argv)>3 else 4
A=np.asarray(Image.open(src).convert('RGB')).astype(np.float32); H,W,_=A.shape
LW=np.array([.3,.59,.11],np.float32)
shade=np.stack([nd.gaussian_filter(nd.median_filter(A[...,c],size=17),3) for c in range(3)],-1)
d=(A-shade)@LW
# color del metal sin los agujeros: promedio de lo que no es agujero (dos pasadas)
for _ in range(2):
    metal=(np.abs(d)<10).astype(np.float32)
    nm=nd.gaussian_filter(metal,4)+1e-3
    shade=np.stack([nd.gaussian_filter(A[...,c]*metal,4)/nm for c in range(3)],-1)
    d=(A-shade)@LW
up=lambda a: np.asarray(Image.fromarray(np.clip(a+.5,0,255).astype(np.uint8)).resize((W*K,H*K),Image.BICUBIC)).astype(np.float32)
res=up(shade)
def holes(mask,val):
    dist=nd.distance_transform_edt(mask)
    mx=nd.maximum_filter(dist,size=5)
    pk=(dist==mx)&(dist>=1.0)
    lab,n=nd.label(pk)
    cs=nd.center_of_mass(dist,lab,range(1,n+1))     # centro subpíxel de cada pico
    rs=nd.maximum(dist,lab,range(1,n+1))
    vs=nd.maximum(val,lab,range(1,n+1))
    return [(cy,cx,r,v) for (cy,cx),r,v in zip(cs,rs,vs)]
dark=holes(d<-16, -d); bright=holes(d>20, d)
# halos: un "agujero claro" pegado a uno oscuro es el borde de compresión; se queda el de más contraste
from scipy.spatial import cKDTree
if dark and bright:
    td=cKDTree([(a[0],a[1]) for a in dark]); tb=cKDTree([(a[0],a[1]) for a in bright])
    drop_b=set(); drop_d=set()
    for i,(cy,cx,r,v) in enumerate(bright):
        for j in td.query_ball_point((cy,cx),r+6):
            if np.hypot(dark[j][0]-cy,dark[j][1]-cx)<r+dark[j][2]+1.0:
                if v<dark[j][3]: drop_b.add(i)
                else: drop_d.add(j)
    bright=[b for i,b in enumerate(bright) if i not in drop_b]; dark=[x for j,x in enumerate(dark) if j not in drop_d]
print('oscuros',len(dark),'claros',len(bright))
SS=2
for lst,kind in ((dark,'d'),(bright,'b')):
    can=Image.new('L',(W*K*SS,H*K*SS),0); dw=ImageDraw.Draw(can)
    strength=np.zeros((H*K,W*K),np.float32)
    for cy,cx,r,v in lst:
        R=(r+0.35)*K*SS; x=(cx+.5)*K*SS; y=(cy+.5)*K*SS
        dw.ellipse((x-R,y-R,x+R,y+R),fill=255)
    cov=np.asarray(can.resize((W*K,H*K),Image.BOX)).astype(np.float32)[...,None]/255
    if kind=='d':
        col=res*0.36
    else:
        mxc=np.stack([nd.maximum_filter(A[...,c],size=3) for c in range(3)],-1)
        col=np.minimum(up(mxc)*1.06,255)
    res=res*(1-cov)+col*cov
Image.fromarray(np.clip(res+.5,0,255).astype(np.uint8)).save(out,quality=95); print(res.shape)
