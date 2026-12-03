# Chapa perforada nítida a K veces la resolución de la foto. Agrandar la foto deja los agujeros borrosos y la
# superresolución con IA los borra (los toma como ruido). Acá se separa la foto del panel en:
#  - el sombreado de la chapa (sin agujeros), que es suave y se agranda sin perder nada;
#  - los agujeros: oscuros (se ve la pared de atrás) y claros (se ve el cielo). Se detectan como desvíos
#    respecto del sombreado y se vuelven a dibujar nítidos, redondos y en el mismo lugar.
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

LUMW = np.array([.3, .59, .11], np.float32)

def _f(img):
    return np.asarray(img).astype(np.float32)

def _img(a):
    return Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8))

def _smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)

def chapa_nitida(photo, quad, K):
    """photo: foto limpia (PIL, resolución original); quad: esquinas del panel en esa escala.
    Devuelve (panel K-veces como array float 0..255, máscara del panel K-veces 0..1)."""
    W, H = photo.size
    a = _f(photo)
    shade = _f(photo.filter(ImageFilter.MedianFilter(5)))                   # sombreado sin agujeros
    d = (a - shade) @ LUMW                                                  # desvío de luminancia
    big = (W * K, H * K)
    up = lambda arr: _f(_img(arr).resize(big, Image.BICUBIC))
    shade4 = _f(_img(shade).resize(big, Image.BICUBIC))
    # Cada agujero es un extremo local del desvío: centro (subpíxel, promedio pesado 3x3) y área (cuánto
    # oscurece o aclara en total, dividido por el contraste entre chapa y lo que se ve por el agujero).
    lum = shade @ LUMW
    wall_l = lum * .30; sky_l = _f(photo.filter(ImageFilter.MaxFilter(5))) @ LUMW
    out = shade4.copy()
    for sign, ref, color in ((-1, wall_l, None), (1, sky_l, 'sky')):
        v = np.clip(sign * d, 0, None)
        pad = np.pad(v, 1); nb = np.stack([pad[1 + dy:H + 1 + dy, 1 + dx:W + 1 + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1)])
        peak = (v >= nb.max(0)) & (v > (6 if sign < 0 else 10))
        ys, xs = np.nonzero(peak)
        S = np.zeros((2 * H * K, 2 * W * K), np.float32); dr = Image.fromarray(S, 'F'); dw = ImageDraw.Draw(dr)
        for y, x in zip(ys, xs):
            y0, y1, x0, x1 = max(y - 1, 0), min(y + 2, H), max(x - 1, 0), min(x + 2, W)
            w = v[y0:y1, x0:x1]; tot = w.sum()
            cy = (w.sum(1) @ np.arange(y0, y1) / tot) + .5; cx = (w.sum(0) @ np.arange(x0, x1) / tot) + .5
            contrast = abs(ref[y, x] - lum[y, x]) + 1e-3
            r = 2 * K * np.sqrt(min(tot / contrast, 2.5) / np.pi)       # radio en px del lienzo (2K)
            r = max(r, K * .5)
            dw.ellipse((2 * K * cx - r, 2 * K * cy - r, 2 * K * cx + r, 2 * K * cy + r), fill=1.0)
        cov = _f(dr.resize(big, Image.BOX))[..., None]
        if color is None:
            col = shade4 * .42                                               # la pared de atrás, a la sombra
        else:
            col = up(_f(photo.filter(ImageFilter.MaxFilter(3)))) * 1.04      # el cielo por el agujero
        out = out * (1 - cov) + col * cov
    m = Image.new('L', big, 0); ImageDraw.Draw(m).polygon([tuple(p) for p in np.asarray(quad) * K], fill=255)
    return out, _f(m.filter(ImageFilter.GaussianBlur(K * .6))) / 255
