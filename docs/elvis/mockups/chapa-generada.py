# Chapa perforada generada con las medidas de la chapa real del frente (ver chapa-sola.py):
# 266 x 1256 px (escala del cartel enderezado), ~340 agujeros, radios de la distribución medida,
# colores del metal y del agujero medidos. Los agujeros se reparten al azar con densidad pareja y
# grupitos suaves; la chapa empalma consigo misma a los costados y arriba/abajo.
import sys, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
out=sys.argv[1]; S=int(sys.argv[2]) if len(sys.argv)>2 else 2; seed=int(sys.argv[3]) if len(sys.argv)>3 else 3
PW,H=266,1256; N=342; K=4
DMIN=float(sys.argv[4]) if len(sys.argv)>4 else 25.0   # distancia mínima entre centros: reparto parejo
METAL=np.array([89,111,146.]); HOLE=np.array([35,46,61.])
rng=np.random.default_rng(seed)
radios=np.load(sys.argv[5] if len(sys.argv)>5 else 'radios.npy')   # radios medidos en la chapa real (chapa-sola.py)
# campo de densidad suave y periódico (grupitos)
f=nd.gaussian_filter(rng.normal(size=(H,PW)),22,mode='wrap'); f=(f-f.min())/(f.max()-f.min())
dens=np.full((H,PW),1.45)  # densidad pareja: con grupitos se notaba la repetición
holes=[]
tries=0
while len(holes)<N and tries<400000:
    tries+=1
    x=rng.uniform(0,PW); y=rng.uniform(0,H)
    if rng.uniform(0,1.45)>dens[int(y),int(x)]: continue
    r=float(rng.choice(radios))
    ok=True
    for X,Y,R in holes:
        dx=abs(x-X); dx=min(dx,PW-dx); dy=abs(y-Y); dy=min(dy,H-dy)
        if dx*dx+dy*dy<max(r+R+2.5,DMIN)**2: ok=False; break
    if ok: holes.append((x,y,r))
can=Image.new('L',(PW*K*S,H*K*S),0); dw=ImageDraw.Draw(can)
for cx,cy,r in holes:
    for o in (-PW,0,PW):
        for v in (-H,0,H):
            x=(cx+o)*K*S; y=(cy+v)*K*S; R=r*K*S; dw.ellipse((x-R,y-R,x+R,y+R),fill=255)
cov=np.asarray(can.resize((PW*S,H*S),Image.BOX)).astype(np.float32)[...,None]/255
grain=nd.gaussian_filter(rng.normal(0,1,(H*S,PW*S)),1.2*S,mode='wrap')[...,None]*2.0
img=(METAL+grain)*(1-cov)+HOLE*cov
Image.fromarray(np.clip(img+.5,0,255).astype(np.uint8)).save(out); print('agujeros',len(holes))
