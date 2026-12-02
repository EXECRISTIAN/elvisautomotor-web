# Quita el destello del sol en la lente (franjas de colores sobre el panel y el velo sobre la vidriera)
# de la foto del frente (680x510). Lo usa armar-fachada.py.
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

QUAD = [(130, 99.3), (533.3, 79.3), (548.3, 225), (118.3, 231.7)]
FLARE = [(244, 140), (296, 134), (378, 205), (378, 236), (272, 236), (238, 172)]
RAY = [(274, 229), (332, 229), (330, 300), (284, 300)]   # el mismo destello sobre la vidriera

def gauss(a, s):
    r = int(3 * s); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); k /= k.sum()
    a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, mode='edge'), k, 'valid'), 0, a)
    return np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, mode='edge'), k, 'valid'), 1, a)

def quitar_destello(photo):
    f = lambda im: np.asarray(im).astype(np.float32) / 255
    a = f(photo); W_, H_ = photo.size
    low = f(photo.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1.5)))
    m = Image.new('L', (W_, H_), 0); ImageDraw.Draw(m).polygon(QUAD, fill=255)
    inside = f(m.filter(ImageFilter.MinFilter(3)))
    z = Image.new('L', (W_, H_), 0); ImageDraw.Draw(z).polygon(FLARE, fill=255)
    zone = f(z.filter(ImageFilter.GaussianBlur(4))) * inside
    lum = low @ np.array([.3, .59, .11], np.float32)
    med = np.median(lum[inside > .5])
    known = ((inside > .5) & (zone < .01) & (lum < med + .06)).astype(np.float32)
    # Relleno suave desde los bordes: escala chica donde hay datos cerca, más grande en el medio.
    fill = np.zeros_like(low); done = np.zeros(known.shape, np.float32)
    for s in (6, 12, 24, 48):
        w = gauss(known, s)
        est = np.stack([gauss(low[..., c] * known, s) for c in range(3)], -1) / np.maximum(w, 1e-6)[..., None]
        take = np.clip(w / .15, 0, 1) * (1 - done)
        fill += est * take[..., None]; done += take
    newlow = low + (fill - low) * zone[..., None]
    # Detalle fino: en la zona del destello solo se conservan los agujeros (oscurecen, sin color);
    # las rayitas de colores (aclaran) se descartan.
    lumw = np.array([.3, .59, .11], np.float32)
    dl = np.minimum((a - low) @ lumw, .01)
    clean = newlow * (1 + dl / np.maximum(newlow @ lumw, .05))[..., None]
    out = np.clip(a - low + newlow, 0, 1) * (1 - zone[..., None]) + np.clip(clean, 0, 1) * zone[..., None]
    # Sobre la vidriera el destello es un velo claro: se resta lo que aclara respecto del entorno.
    z = Image.new('L', (W_, H_), 0); ImageDraw.Draw(z).polygon(RAY, fill=255)
    ray = f(z.filter(ImageFilter.GaussianBlur(5)))
    # Referencia por fila: interpolación entre los lados de la franja (las formas de la vidriera son horizontales).
    soft = np.stack([gauss(out[..., c], 1.2) for c in range(3)], -1)
    ref = soft.copy()
    for y in range(H_):
        xs = np.nonzero(ray[y] > .01)[0]
        if len(xs) == 0:
            continue
        l, r = xs[0], xs[-1]
        if l < 4 or r > W_ - 5:
            continue
        vl, vr = soft[y, l - 4:l].mean(0), soft[y, r + 1:r + 5].mean(0)
        t = ((np.arange(l, r + 1) - l) / max(r - l, 1))[:, None]
        ref[y, l:r + 1] = vl * (1 - t) + vr * t
    haze = np.clip((soft - ref) @ lumw, 0, None)[..., None] * ray[..., None] * (1 - inside[..., None])
    out = np.clip(out - haze, 0, 1)
    return Image.fromarray((out * 255 + .5).astype(np.uint8))
