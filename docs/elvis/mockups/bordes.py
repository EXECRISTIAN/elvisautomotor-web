# Bordes del panel contra el cielo, limpios y suavizados (antialiasing). Después de sacar los cables el
# borde superior quedaba escalonado. Para cada borde que da al cielo:
#  1) se mide la recta real del borde en la foto (primer píxel que deja de ser cielo, ajuste robusto);
#  2) del lado del cielo todo se repinta con el cielo de un poco más afuera (suavizado), sin restos;
#  3) el píxel que cae justo sobre el borde mezcla chapa y cielo según cuánto lo cubre el panel.
# La chapa (de adentro) no se toca.
import numpy as np
from PIL import Image, ImageFilter

LUMW = np.array([.3, .59, .11], np.float32)

def _sky(c):
    return (c[..., 2] - c[..., 0] > 15) & (c @ LUMW > 110)

def _fit_edge(a, p0, p1, n, search=8):
    """Recta real del borde cerca de p0-p1: en cada punto se camina desde el cielo hacia adentro."""
    L = np.linalg.norm(p1 - p0); u = (p1 - p0) / L; H, W = a.shape[:2]
    pts = []
    for s in np.arange(.03, .97, 1 / L):
        base = p0 + u * s * L
        prev_sky = None
        for k in np.arange(-search, search, .5):
            q = base + n * k; x, y = int(q[0]), int(q[1])
            if not (0 <= x < W and 0 <= y < H): break
            sky = _sky(a[y, x])
            if prev_sky and not sky:
                pts.append(base + n * (k - .25)); break
            prev_sky = sky
    pts = np.array(pts)
    if len(pts) < 20:
        return p0, p1
    # Ajuste de la distancia al borde nominal en función de s (recta), descartando lo raro.
    s = (pts - p0) @ u / L; d = (pts - p0) @ n
    keep = np.ones(len(s), bool)
    for _ in range(4):
        k1, k0 = np.polyfit(s[keep], d[keep], 1)
        r = d - (k1 * s + k0); keep = np.abs(r) < max(2.5 * np.median(np.abs(r[keep])), .6)
    return p0 + n * k0, p1 + n * (k0 + k1)

def suavizar_bordes(img, quad, band=6.0):
    """img: foto (PIL) en la escala de quad; quad: esquinas (sup-izq, sup-der, inf-der, inf-izq)."""
    a = np.asarray(img).astype(np.float32); out = a.copy(); H, W = a.shape[:2]
    soft = np.asarray(img.filter(ImageFilter.GaussianBlur(band / 2))).astype(np.float32)
    blur2 = np.asarray(img.filter(ImageFilter.GaussianBlur(band / 5))).astype(np.float32)
    q = np.asarray(quad, float); c = q.mean(0)
    for i in (3, 0, 1):                       # izquierdo, superior, derecho (el de abajo da a la vidriera)
        p0, p1 = q[i], q[(i + 1) % 4]
        u = (p1 - p0) / np.linalg.norm(p1 - p0); n = np.array([-u[1], u[0]])
        if (c - p0) @ n < 0: n = -n           # normal hacia adentro del panel
        p0, p1 = _fit_edge(a, p0, p1, n, search=round(band * 4 / 3))
        x0, y0 = np.floor(np.minimum(p0, p1) - band - 2).astype(int); x1, y1 = np.ceil(np.maximum(p0, p1) + band + 2).astype(int)
        yy, xx = np.mgrid[max(y0, 0):min(y1, H), max(x0, 0):min(x1, W)]
        P = np.stack([xx + .5, yy + .5], -1)
        d = (P - p0) @ n; t = (P - p0) @ u / np.linalg.norm(p1 - p0)
        def sample(src, off):
            Q = P + n * (off - d)[..., None]
            qx = np.clip(Q[..., 0].astype(int), 0, W - 1); qy = np.clip(Q[..., 1].astype(int), 0, H - 1)
            return src[qy, qx]
        sky = sample(soft, -band - 3)          # cielo de más afuera, suavizado
        inner = sample(a, 1.5)                 # chapa justo adentro del borde
        sel = (d > -band) & (d < 1) & (t > 0) & (t < 1) & _sky(sky)
        cov = np.clip(d + .5, 0, 1)[..., None]
        new = np.where((d < -.5)[..., None], sky, inner * cov + sky * (1 - cov))
        reg = out[yy, xx]; reg[sel] = new[sel]
        # Mordiscos de cielo pegados al borde por dentro (restos de cables): se rellenan con la chapa de
        # un poco más arriba o abajo sobre el mismo borde. Los agujeros chicos de la chapa no cuentan
        # (desaparecen al desenfocar).
        L = np.linalg.norm(p1 - p0)
        def along(off):
            Q = P + u * off
            qx = np.clip(Q[..., 0].astype(int), 0, W - 1); qy = np.clip(Q[..., 1].astype(int), 0, H - 1)
            return a[qy, qx], _sky(blur2[qy, qx])
        bite = (d >= .5) & (d < 2 * band) & (t > 0) & (t < 1) & _sky(blur2[yy, xx])
        for off in np.array([-10, 10, -16, 16, -24, 24]) * band / 6:
            src, srcsky = along(off)
            fix = bite & ~srcsky
            reg[fix] = src[fix]; bite &= ~fix
        out[yy, xx] = reg
    return Image.fromarray(np.clip(out + .5, 0, 255).astype(np.uint8))
