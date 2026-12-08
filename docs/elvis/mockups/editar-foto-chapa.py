# Edición mínima sobre la foto original de la chapa (la base no se redibuja):
#  - Zona con luz de atrás (detectada en la misma foto): queda igual al original.
#  - Fuera de esa zona: puntos claros nítidos (agujeros con luz) -> agujeros oscuros con su misma forma;
#    destellos tenues -> metal; manchones de luz amplios -> tono del metal de alrededor.
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
src,out=sys.argv[1],sys.argv[2]
A=np.asarray(Image.open(src).convert('RGB')).astype(np.float32); H,W,_=A.shape
LW=np.array([.3,.59,.11],np.float32)
lum=A@LW
# metal sin agujeros (promedio de lo que no es agujero)
shade=np.stack([nd.gaussian_filter(nd.median_filter(A[...,c],size=17),3) for c in range(3)],-1); d=(A-shade)@LW
for _ in range(2):
    mt=(np.abs(d)<10).astype(np.float32); nm=nd.gaussian_filter(mt,4)+1e-3
    shade=np.stack([nd.gaussian_filter(A[...,c]*mt,4)/nm for c in range(3)],-1); d=(A-shade)@LW
# zona con luz: donde la mayoría de los agujeros se ven claros
pb=((d==nd.maximum_filter(d,size=5))&(d>20)).astype(np.float32)
pd=((-d==nd.maximum_filter(-d,size=5))&(d<-16)).astype(np.float32)
fb=nd.gaussian_filter(pb,14); fdk=nd.gaussian_filter(pd,14); frac=fb/(fb+fdk+1e-6)
m=nd.binary_closing(nd.binary_opening(frac>0.45,iterations=6),iterations=15)
lab,n=nd.label(m); sz=nd.sum(m,lab,range(1,n+1)); m=nd.binary_fill_holes(np.isin(lab,1+np.nonzero(sz>8000)[0]))
m=nd.binary_dilation(m,iterations=7)
M=np.clip(nd.gaussian_filter(m.astype(np.float32),6)*1.3,0,1)
np.save('lit-M.npy',M)
# 1) fuera de la luz: se borra toda luz puntual (vuelve al metal) y cada punto claro nítido y redondo,
#    que era un agujero con luz detrás, se vuelve a poner como agujero oscuro, redondo y en su lugar.
from PIL import ImageDraw
core=d<-35
hole_ratio=np.array([np.percentile((A[...,c]/np.maximum(shade[...,c],1))[core],30) for c in range(3)])
P=np.clip(d,0,None); blob=P>5
wclean=np.clip(P/6,0,1)[...,None]*blob[...,None]
E=A*(1-wclean)+shade*wclean
half=P>np.maximum(nd.maximum_filter(P,size=5)*0.5,9)
lab,n=nd.label(half)
idx=range(1,n+1)
pk=nd.maximum(P,lab,idx); ar=nd.sum(half,lab,idx); cen=nd.center_of_mass(P,lab,idx)
SS=8; can=Image.new('L',(W*SS,H*SS),0); dw=ImageDraw.Draw(can); cnt=0
for p,a_,(cy,cx) in zip(pk,ar,cen):
    if p<14 or a_<3 or a_>80: continue
    r=np.sqrt(a_/np.pi)*0.95
    x=(cx+.5)*SS; y=(cy+.5)*SS; R=r*SS; dw.ellipse((x-R,y-R,x+R,y+R),fill=255); cnt+=1
cov=np.asarray(can.resize((W,H),Image.BOX)).astype(np.float32)[...,None]/255
cov=nd.gaussian_filter(cov,(0.45,0.45,0))          # mismo borde suave que los agujeros de la foto
E=E*(1-cov)+shade*hole_ratio*cov
strong=cov[...,0]
# 2) manchones de luz amplios fuera de la luz: emparejar con el metal de alrededor (se conserva el detalle fino)
outw=(1-nd.gaussian_filter(M,10))*nd.gaussian_filter((np.abs(d)<10).astype(np.float32),2)
broad=np.stack([nd.gaussian_filter(shade[...,c]*outw,45)/(nd.gaussian_filter(outw,45)+1e-4) for c in range(3)],-1)
low=np.stack([nd.gaussian_filter(shade[...,c],10) for c in range(3)],-1)
E=E-(low-broad)
# mezclar: dentro de la luz, el original tal cual
Mk=M[...,None]
R=A*Mk+E*(1-Mk)
Image.fromarray(np.clip(R+.5,0,255).astype(np.uint8)).save(out)
print('agujeros con luz pasados a oscuros:',cnt)
