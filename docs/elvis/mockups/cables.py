# Quita de la foto del frente (680x510) todos los cables (los que cruzan el letrero, los del cielo y el que
# cruza el techo del vecino) y la rayita blanca (reflejo) sobre el panel. Los postes quedan.
# Lo usa armar-fachada.py (quitar_cables).
#
# Los cables de la calle salen del poste de la izquierda y siguen hacia la derecha por delante del
# panel; del lado derecho se ven salir por el costado. Se emparejan por altura y grosor:
#   - principal: poste y≈86 -> pasa sobre el borde superior -> esquina derecha y≈81 (con un hilo pegado
#     junto al poste);
#   - grueso:    poste y≈93 -> costado derecho y≈96;
#   - fino:      poste y≈90 -> costado derecho y≈87;
#   - fino:      poste y≈100 -> costado derecho y≈108.
# Se borran desde el poste hasta el costado derecho del panel; lo que sigue a la derecha queda (se ve como
# que salen de atrás del panel). No se tocan los cables del cielo ni el de abajo del todo (y≈130), que va al
# techo del vecino.
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

TOP = ((130, 99.3), (533.3, 79.3))     # borde superior del panel
RIGHT = ((533.3, 79.3), (548.3, 225))   # costado derecho del panel

def edge_y(x):
    (xa, ya), (xb, yb) = TOP
    return ya + (yb - ya) * (x - xa) / (xb - xa) if 130 <= x <= 533 else 1e9

def right_x(y):
    (xa, ya), (xb, yb) = RIGHT
    return xa + (xb - xa) * (y - ya) / (yb - ya)

def _catenary(yl, yr, sag, x0=123, x1=545):
    def f(x):
        t = (x - x0) / (x1 - x0)
        return yl + (yr - yl) * t + sag * 4 * t * (1 - t)
    return f

# (desde x, curva, oscuro=True / claro=False)
PATHS = [
    (116, lambda x: np.interp(x, [116, 130, 136, 142, 150], [86, 86.3, 87, 88, 89.2]), True),  # hilo pegado
    (116, _catenary(90, 81, 1), True),       # principal
    (116, _catenary(93, 96, 1), True),       # grueso
    (116, _catenary(90, 87, 1), True),       # fino
    (116, _catenary(100, 108, 1), True),     # fino
]
STREAK = (140, 226, lambda x: 115 + (x - 145) * 3 / 75)   # rayita blanca: reflejo del sol

def quitar_cable(photo):
    a = np.asarray(photo).astype(np.float32)
    lum = a @ np.array([.3, .59, .11], np.float32)
    h, w = lum.shape
    mask = np.zeros((h, w), np.float32)

    def mark(x, c, dark):
        rows = np.arange(int(np.floor(c)) - 1, int(np.ceil(c)) + 2)
        # La fila más oscura (o más clara) respecto de sus vecinas a 2 px.
        contrast = [((lum[y - 2, x] + lum[y + 2, x]) / 2 - lum[y, x]) * (1 if dark else -1) for y in rows]
        yr = int(rows[int(np.argmax(contrast))])
        mask[yr, x] = 1
        for y in (yr - 1, yr + 1):
            mask[y, x] = max(mask[y, x], .45)

    for x0, curve, dark in PATHS:
        x = x0
        while x < w and x <= right_x(curve(x)):
            mark(x, float(curve(x)), dark); x += 1
    x0, x1, curve = STREAK
    for x in range(x0, x1 + 1):
        mark(x, float(curve(x)), False)

    # Relleno. Cielo: promedio del píxel limpio más cercano arriba y abajo. Chapa: se copia la textura
    # (agujeros) de unas filas más abajo o más arriba, siempre con el mismo corrimiento, para que no se
    # note el remiendo.
    out = a.copy()
    for y, x in zip(*np.nonzero(mask)):
        top = edge_y(x)
        sky = y < top - .5
        m = mask[y, x]
        if sky:
            # El cielo es parejo: se toma de unas filas por encima de todos los cables de esa columna
            # (abajo puede haber reflejos del sol en los mismos cables).
            ref = int(min(c(x) for _, c, _ in PATHS)) - 4
            out[y, x] = np.median(a[ref - 3:ref, x], 0)
        else:
            for k in (6, 7, 8, 9, -6, -7, -8):
                s_ = y + k
                if mask[s_, x] == 0 and s_ > top + 1 and x <= right_x(s_) - 1:
                    out[y, x] = a[y, x] * (1 - m) + a[s_, x] * m; break
    return Image.fromarray(np.clip(out + .5, 0, 255).astype(np.uint8))


# --- Cables del cielo --------------------------------------------------------------------------
# Un cierre morfológico (máximo y después mínimo, 7 px) borra lo oscuro y fino; solo se aplica donde
# alrededor casi todo es cielo, fuera de los postes, del panel y del edificio del vecino, y se rellena
# solo con cielo limpio.
QUAD = [(130, 99.3), (533.3, 79.3), (548.3, 225), (118.3, 231.7)]
# Postes (no son cables): eje de arriba a abajo y medio ancho, en px de la foto.
POSTES = [((70, 0), (15, 345), 4.5), ((64, 100), (50, 340), 3.5), ((116, 13), (85, 360), 4.5)]

def gauss(a, s):
    r = int(3 * s); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); k /= k.sum()
    a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, mode='edge'), k, 'valid'), 0, a)
    return np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, mode='edge'), k, 'valid'), 1, a)

def _cielo(photo, size=7):
    f = lambda im: np.asarray(im).astype(np.float32)
    a = f(photo); W, H = photo.size
    closed = f(photo.filter(ImageFilter.MaxFilter(size)).filter(ImageFilter.MinFilter(size)))
    lum = lambda x: x @ np.array([.3, .59, .11], np.float32)
    # Cielo: azul o muy claro (cerca del sol), solo en la parte de arriba de la foto.
    yy = np.arange(H)[:, None] * np.ones((1, W))
    blue = ((closed[..., 2] - closed[..., 0] > 15) | (lum(closed) > 205)) & (lum(closed) > 110) & (yy < 200)
    pm = Image.new('L', (W, H), 0); d = ImageDraw.Draw(pm); d.polygon(QUAD, fill=255)
    d.rectangle((546, 133, W, H), fill=255)                      # edificio del vecino
    for (xa, ya), (xb, yb), r in POSTES:
        d.line([(xa, ya), (xb, yb)], fill=255, width=int(2 * r)); d.ellipse((xa - r, ya - r, xa + r, ya + r), fill=255)
    keep = f(pm.filter(ImageFilter.MaxFilter(3))) > 0
    pq = Image.new('L', (W, H), 0); ImageDraw.Draw(pq).polygon(QUAD, fill=255)
    keep |= f(pq.filter(ImageFilter.MaxFilter(5))) > 0       # borde del panel: ya resuelto en cables.py
    # Solo donde alrededor casi todo es cielo (no en el follaje ni pegado a otros objetos).
    skypix = (((a[..., 2] - a[..., 0] > 15) | (lum(a) > 205)) & (lum(a) > 120)).astype(np.float32)
    frac = gauss(skypix, 4)
    mask = blue & ~keep & (lum(closed) - lum(a) > 6) & (frac > .6)
    m = f(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))) / 255
    m *= blue & ~keep & (frac > .5)
    # Relleno solo con cielo limpio, para que no se corra lo oscuro de postes, panel o árboles.
    known = skypix * (1 - (m > 0)) * (1 - keep)
    fill = np.zeros_like(a); done = np.zeros(m.shape, np.float32)
    for s in (1.5, 3, 6, 12, 24, 48):
        w = gauss(known, s)
        est = np.stack([gauss(a[..., c] * known, s) for c in range(3)], -1) / np.maximum(w, 1e-6)[..., None]
        take = np.clip(w / .3, 0, 1) * (1 - done); fill += est * take[..., None]; done += take
    fill /= np.maximum(done, 1e-6)[..., None]
    out = a * (1 - m[..., None]) + fill * m[..., None]
    return Image.fromarray(np.clip(out + .5, 0, 255).astype(np.uint8))


# --- Cable claro que cruza el techo de chapa del vecino (sale del costado del panel) --------------
def _techo(photo):
    a = np.asarray(photo).astype(np.float32); out = a.copy()
    for x in range(549, photo.width):
        c = 150 + (x - 550) * .092
        rows = np.arange(int(c) - 1, int(c) + 3)
        lum = a[:, x] @ np.array([.3, .59, .11], np.float32)
        yr = int(rows[np.argmax([lum[y] - (lum[y - 3] + lum[y + 3]) / 2 for y in rows])])
        for y in (yr - 1, yr, yr + 1):
            out[y, x] = (a[yr - 3, x] + a[yr + 3, x]) / 2   # las acanaladuras son verticales
    return Image.fromarray(np.clip(out + .5, 0, 255).astype(np.uint8))

def quitar_cables(photo):
    return _techo(_cielo(quitar_cable(photo)))
