import numpy as np
from PIL import Image, ImageFilter
TOP,BOT=370,409; P=246
def blur(a,r):
    return np.stack([np.asarray(Image.fromarray(np.clip(a[...,c],0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) for c in range(3)],-1)
def sm(v,w):
    return np.convolve(np.pad(v,w,mode='edge'),np.ones(2*w+1)/(2*w+1),'valid')
def run(name, ref=None):
    A=np.asarray(Image.open(f'cartel-{name}-grande.jpg').convert('RGB')).astype(np.float32); H,W,_=A.shape
    L=blur(A,40)+3; T=A/L; g=T.mean(2)
    dcol=np.abs(g[250:,:]-1).mean(0)
    x0=min(range(W-P-140,W-P-1),key=lambda x:dcol[x-2:x+3].sum())
    dm=(g[250:,x0:x0+P]<0.6); dc=np.array([T[250:,x0:x0+P][...,c][dm].mean() for c in range(3)])
    ph=(np.arange(W)-x0)%P; xs=x0+ph
    def norm(t):
        gg=t.mean(2); metal=(gg>0.85)&(gg<1.1)
        cm=np.array([np.median(gg[:,i][metal[:,i]]) if metal[:,i].sum()>20 else 1 for i in range(t.shape[1])])
        rm=np.array([np.median(gg[j][metal[j]]) if metal[j].sum()>20 else 1 for j in range(t.shape[0])])
        return t/sm(cm,15)[None,:,None]/sm(rm,15)[:,None,None]
    def oscuro(t):
        gg=t.mean(2); h=np.clip((gg-1.03)/0.18,0,1)[...,None]
        return t*(1-h)+dc*h
    tile_bot=oscuro(norm(T[300:300+BOT, x0:x0+P])); tile_up=oscuro(norm(T[H-TOP:H, x0:x0+P]))
    bot=tile_bot[:,ph]; up=tile_up[:,ph]
    from PIL import ImageDraw
    poly=[(1572,0),(3362,0),(3362,512),(2476,530),(2455,947),(1970,952),(1991,1047),(1855,1020),(1782,763),(1729,447)]
    Hm=H+TOP+BOT; mk=Image.new('L',(W,Hm),0); ImageDraw.Draw(mk).polygon(poly,fill=255)
    M=np.asarray(mk.filter(ImageFilter.GaussianBlur(5))).astype(np.float32)/255*(name=='dia')
    sp=g[160:330,1750:2450]>1.3; bc=np.array([T[160:330,1750:2450][...,c][sp].mean() for c in range(3)])
    # extensión de arriba: agujeros iluminados dentro de la zona
    reg=g[160:330,1750:2450]; km=np.median(reg[(reg>0.8)&(reg<1.15)]) / max(np.median(g[(g>0.8)&(g<1.15)]),1e-3)
    hole=np.clip((1.0-up.mean(2))/0.22,0,1)[...,None]
    Mt=M[:TOP,:,None]; lit=hole*Mt
    upc=up*(1-Mt*(1-km))
    upc=upc*(1-lit)+bc*1.08*lit
    # cartel original: filas de arriba (encima del rectángulo brillante) dentro de la zona
    R=210; Mo=M[TOP:TOP+R,:,None]
    go=g[:R]; hs=np.clip((np.abs(go-1)-0.07)/0.22,0,1)[...,None]
    A=A.copy(); To=T[:R]; L0=L[:R]
    keep=np.clip((go-1.3)/0.2,0,1)[...,None]  # ya brillantes: dejarlos
    newT=To*(1-hs*Mo*(1-keep))+bc*hs*Mo*(1-keep)
    A[:R]=newT*L0
    Lup=np.repeat(L[:1],TOP,0); Lbot=np.repeat(L[-1:],BOT,0)
    out=np.concatenate([upc*Lup, A, bot*Lbot])
    Image.fromarray(np.clip(out,0,255).astype(np.uint8)).save(f'cartel-{name}-alto.jpg',quality=95)
    print(name,'km',round(float(km),3),'bc',bc.round(2))
run('dia'); run('noche')
