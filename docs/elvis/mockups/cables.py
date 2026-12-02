# Quita de la foto del frente (680x510) los cables que cruzan el letrero de punta a punta y la rayita
# blanca (reflejo) sobre el panel. Lo usa armar-fachada.py.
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
from PIL import Image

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
