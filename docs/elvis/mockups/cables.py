# Quita de la foto del frente (680x510) el cable que cruza el letrero de punta a punta. Lo usa armar-fachada.py.
import numpy as np
from PIL import Image

QUAD_TOP = ((130, 99.3), (533.3, 79.3))

def _main(x):
    t = (x - 123) / 422
    return 90 + (81 - 90) * t + 4 * t * (1 - t)

# Único cable que cruza el letrero de punta a punta: sale del poste de la izquierda y pasa por delante
# del borde superior hasta la esquina derecha. Cerca del poste tiene un segundo hilo pegado (y≈86) que
# se le junta a los pocos píxeles. Los demás cables (el que va a la esquina izquierda del panel, los
# que llegan al costado derecho y los del cielo) no se tocan.
PATHS = [
    (116, 150, lambda x: np.interp(x, [116, 130, 136, 142, 150], [86, 86.3, 87, 88, 89.2])),
    (116, 534, _main),
]

def edge_y(x):
    (xa, ya), (xb, yb) = QUAD_TOP
    return ya + (yb - ya) * (x - xa) / (xb - xa)

def quitar_cable(photo):
    a = np.asarray(photo).astype(np.float32)
    lum = lambda img, y, x: img[y, x] @ np.array([.3, .59, .11], np.float32)
    out = a.copy()
    for x0, x1, ycurve in PATHS:
        src_img = out.copy()
        for x in range(x0, x1 + 1):
            c = float(ycurve(x))
            rows = np.arange(int(np.floor(c)) - 1, int(np.ceil(c)) + 2)
            dark = [(lum(src_img, y - 2, x) + lum(src_img, y + 2, x)) / 2 - lum(src_img, y, x) for y in rows]
            yr = int(rows[int(np.argmax(dark))])
            top = edge_y(x) if 130 <= x <= 533 else 1e9
            for y in (yr - 1, yr, yr + 1):
                w = 1.0 if y == yr else .45
                sky = y < top - .5
                cands = (y - 3, y - 4) if sky else (y + 3, y + 4, y - 3)
                src = next((s for s in cands if (s < top - .5) == sky and abs(s - yr) > 1), cands[0])
                out[y, x] = out[y, x] * (1 - w) + src_img[src, x] * w
    return Image.fromarray(np.clip(out + .5, 0, 255).astype(np.uint8))
