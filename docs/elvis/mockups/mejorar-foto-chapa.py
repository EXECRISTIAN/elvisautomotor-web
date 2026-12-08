# Foto de la chapa mejorada a K veces, con la luz del sol de atrás solo donde corresponde.
#  - Zona con luz (polígono): agujeros con cielo nítidos + resplandor de cada uno + los destellos tenues de la
#    foto (luz que pasa en ángulo y aparece corrida, donde no hay agujero) + el velo de luz sobre el metal.
#  - Fuera de esa zona: todos los agujeros oscuros, sin destellos, y el metal con un sombreado parejo
#    (se quitan los manchones de luz sueltos).
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
from scipy.spatial import cKDTree
src,out=sys.argv[1],sys.argv[2]; K=int(sys.argv[3]) if len(sys.argv)>3 else 4
A=np.asarray(Image.open(src).convert('RGB')).astype(np.float32); H,W,_=A.shape
LW=np.array([.3,.59,.11],np.float32)
POLY=[(518,0),(1152,0),(1152,312),(846,306),(842,458),(652,478),(628,420),(600,300),(560,150)]
pm=Image.new('L',(W,H),0); ImageDraw.Draw(pm).polygon(POLY,fill=255)
M=np.asarray(pm.filter(ImageFilter.GaussianBlur(3))).astype(np.float32)/255
# metal sin agujeros
shade=np.stack([nd.gaussian_filter(nd.median_filter(A[...,c],size=17),3) for c in range(3)],-1); d=(A-shade)@LW
for _ in range(2):
    metal=(np.abs(d)<10).astype(np.float32); nm=nd.gaussian_filter(metal,4)+1e-3
    shade=np.stack([nd.gaussian_filter(A[...,c]*metal,4)/nm for c in range(3)],-1); d=(A-shade)@LW
# fuera de la luz: sombreado amplio y parejo, calculado sin la zona con luz
w=(1-nd.gaussian_filter(M,8))*nd.gaussian_filter((np.abs(d)<10).astype(np.float32),2)
broad=np.stack([nd.gaussian_filter(shade[...,c]*w,45)/(nd.gaussian_filter(w,45)+1e-4) for c in range(3)],-1)
Mw=nd.gaussian_filter(M,5)[...,None]
shade_f=shade*Mw+broad*(1-Mw)
def holes(mask,val):
    dist=nd.distance_transform_edt(mask); pk=(dist==nd.maximum_filter(dist,size=5))&(dist>=1.0)
    lab,n=nd.label(pk); cs=nd.center_of_mass(dist,lab,range(1,n+1))
    return [(cy,cx,r,v) for (cy,cx),r,v in zip(cs,nd.maximum(dist,lab,range(1,n+1)),nd.maximum(val,lab,range(1,n+1)))]
dark=holes(d<-16,-d); bright=holes(d>20,d)
td=cKDTree([(a[0],a[1]) for a in dark]); drop_b=set(); drop_d=set()
for i,(cy,cx,r,v) in enumerate(bright):
    for j in td.query_ball_point((cy,cx),r+6):
        if np.hypot(dark[j][0]-cy,dark[j][1]-cx)<r+dark[j][2]+1.0:
            (drop_b.add(i) if v<dark[j][3] else drop_d.add(j))
bright=[b for i,b in enumerate(bright) if i not in drop_b]; dark=[x for j,x in enumerate(dark) if j not in drop_d]
inM=lambda cy,cx: M[min(int(cy),H-1),min(int(cx),W-1)]>0.5
lit=[b for b in bright if inM(b[0],b[1])]
dark=dark+[(cy,cx,r,v) for cy,cx,r,v in bright if not inM(cy,cx)]   # fuera de la luz: oscuros
# destellos tenues (solo en la zona con luz): picos claros débiles que no son un agujero
allh=cKDTree([(a[0],a[1]) for a in dark+lit])
pk=(d==nd.maximum_filter(d,size=3))&(d>7)&(d<=20)&(M>0.5)
fl=[(y,x,d[y,x]) for y,x in zip(*np.nonzero(pk)) if not allh.query_ball_point((y,x),3.5)]
print('oscuros',len(dark),'con luz',len(lit),'destellos',len(fl))
up=lambda a: np.asarray(Image.fromarray(np.clip(a+.5,0,255).astype(np.uint8)).resize((W*K,H*K),Image.BICUBIC)).astype(np.float32)
res=up(shade_f); SS=2
def cover(lst,grow=0.35):
    can=Image.new('L',(W*K*SS,H*K*SS),0); dw=ImageDraw.Draw(can)
    for cy,cx,r,v in lst:
        R=(r+grow)*K*SS; x=(cx+.5)*K*SS; y=(cy+.5)*K*SS; dw.ellipse((x-R,y-R,x+R,y+R),fill=255)
    return np.asarray(can.resize((W*K,H*K),Image.BOX)).astype(np.float32)[...,None]/255
cd=cover(dark); res=res*(1-cd)+res*0.36*cd
sky=np.minimum(up(np.stack([nd.maximum_filter(A[...,c],size=3) for c in range(3)],-1))*1.06,255)
cl=cover(lit); res=res*(1-cl)+sky*cl
# resplandor de cada agujero con luz (bloom) y destello corrido apenas hacia un lado
Mk=up(M[...,None].repeat(3,-1)*255)[...,:1]/255
glow=nd.gaussian_filter(cl[...,0],1.3*K)*0.45+nd.gaussian_filter(cl[...,0],4*K)*0.22
ghost=nd.shift(nd.gaussian_filter(cl[...,0],1.0*K),(-0.9*K,1.3*K),order=1)*0.18
# destellos tenues de la foto, en su lugar
imp=np.zeros((H*K,W*K),np.float32)
for y,x,v in fl: imp[min(int((y+.5)*K),H*K-1),min(int((x+.5)*K),W*K-1)]+=v/20.0
flare=nd.gaussian_filter(imp,1.4*K)*(2*np.pi*(1.4*K)**2)*0.55
add=(glow+ghost+flare)[...,None]*Mk
res=res+(sky-res*0.6)*np.clip(add,0,1)*0.9
Image.fromarray(np.clip(res+.5,0,255).astype(np.uint8)).save(out,quality=95); print(res.shape)
