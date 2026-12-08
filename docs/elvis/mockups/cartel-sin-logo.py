import sys, numpy as np
sys.path.insert(0,'/home/user/elvisautomotor-web/docs/elvis/mockups')
from PIL import Image
from destello import quitar_destello
from cables import quitar_cables
from chapa import chapa_nitida
K=int(sys.argv[1])
clean=quitar_cables(quitar_destello(Image.open('/home/user/elvisautomotor-web/docs/elvis/mockups/fachada-original.webp').convert('RGB')))
Q0=np.array([(130,99.3),(533.3,79.3),(548.3,225),(118.3,231.7)])
panel,_=chapa_nitida(clean,Q0,K)
im=Image.fromarray(np.clip(panel+.5,0,255).astype(np.uint8))
def hom(src,dst):
    a,b=[],[]
    for (x,y),(u,v) in zip(src,dst):
        a+=[[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]]; b+=[u,v]
    return np.linalg.solve(np.array(a,float),np.array(b,float))
PH=1300; PW=round(PH*2.835)
coef=tuple(hom([(0,0),(PW,0),(PW,PH),(0,PH)],Q0*K))
r=im.transform((PW,PH),Image.PERSPECTIVE,coef,Image.BICUBIC)
m=round(PH*20/1200)
r=r.crop((m,m,PW-m,PH-m)); r.save(sys.argv[2],quality=95); print(r.size)
