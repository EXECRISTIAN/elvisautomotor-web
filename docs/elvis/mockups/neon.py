# Geometría y dibujo del AE como neón LED flexible real (tubo de silicona con LED adentro).
# Cómo se fabrica un neón LED, y por eso cómo se ve:
#  - es un tubo continuo: no hace esquinas vivas, las curvas tienen radio;
#  - se corta en recto y cada extremo lleva una tapa de silicona que casi no ilumina;
#  - donde dos trazos se cruzan, la barra sigue entera por delante y el otro trazo se corta
#    a cada lado con su tapa, dejando una luz mínima (~1 cm);
#  - la luz es pareja a lo largo del tubo, más intensa en el centro, y tiñe la superficie de atrás.
import numpy as np

W = 2.35              # ancho del tubo, en unidades del SVG del AE (igual que el trazo del logo)
GAP = 0.3             # luz entre el tramo cortado y el borde de la barra
CROSS = W / 2 + GAP   # distancia del eje de la barra al extremo del tramo cortado
R_CORNER = 3.2        # radio de las curvas del tubo en los quiebres de la E
Y_BAR = 86.7
CAP, FADE = .20, .15  # largo de la tapa que no ilumina y de la transición, en anchos de tubo
ROUND = .18           # radio de las aristas de la tapa, en anchos de tubo

def _arc(cx, cy, r, a0, a1, step=4):
    n = max(2, int(abs(a1 - a0) / step) + 1)
    a = np.radians(np.linspace(a0, a1, n))
    return np.stack([cx + r * np.cos(a), cy + r * np.sin(a)], 1)

def _fillet(points, r):
    """Polilínea con curvas de radio r en cada quiebre (solo quiebres a 90°, como la E)."""
    pts = [np.array(points[0], float)]
    for p0, p1, p2 in zip(points, points[1:], points[2:]):
        p0, p1, p2 = map(lambda p: np.array(p, float), (p0, p1, p2))
        d1 = (p0 - p1) / np.linalg.norm(p0 - p1); d2 = (p2 - p1) / np.linalg.norm(p2 - p1)
        c = p1 + (d1 + d2) * r
        a0 = np.degrees(np.arctan2(*(p1 + d1 * r - c)[::-1])); a1 = np.degrees(np.arctan2(*(p1 + d2 * r - c)[::-1]))
        if a1 - a0 > 180: a1 -= 360
        if a0 - a1 > 180: a1 += 360
        pts += list(_arc(c[0], c[1], r, a0, a1))
    pts.append(np.array(points[-1], float))
    return np.array(pts)

def ae_tubes():
    """Tramos de tubo del AE (coordenadas del SVG; los extremos son los del trazo del logo)."""
    up, dn = Y_BAR - CROSS, Y_BAR + CROSS
    a_top = np.concatenate([[(60.58, up), (60.58, 53)], _arc(68.58, 53, 8, 180, 360)[1:-1], [(76.58, 53), (76.58, up)]])
    return [
        np.array([(60.58, 118), (60.58, dn)]),                               # A, pata izquierda
        a_top,                                                               # A, arco
        np.array([(76.58, dn), (76.58, 118)]),                               # A, pata derecha
        np.array([(53.4, Y_BAR), (77.95, Y_BAR)]),                           # A, barra (por delante)
        _fillet([(105.6, 45.6), (88.58, 45.6), (88.58, up)], R_CORNER),      # E, arriba
        _fillet([(88.58, dn), (88.58, 116.6), (105.6, 116.6)], R_CORNER),    # E, abajo
        np.array([(81.2, Y_BAR), (105.6, Y_BAR)]),                           # E, barra (por delante)
    ]

def _smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)

def render(to_px, scale, shape, aa=1.0):
    """Dibuja los tubos en una grilla. to_px: coords SVG -> px; scale: px por unidad SVG.
    Devuelve alfa del tubo, luz (0..1, ya multiplicada por el alfa) y alfa de las tapas (lo que no ilumina)."""
    H, Wd = shape
    tw = W * scale; r = tw / 2; rc = ROUND * tw
    sdf = np.full(shape, np.inf, np.float32)
    across = np.ones(shape, np.float32); litmap = np.zeros(shape, np.float32)
    for poly in ae_tubes():
        p = np.array([to_px(x, y) for x, y in poly], np.float64)
        seg = np.hypot(*np.diff(p, axis=0).T); cum = np.concatenate([[0], np.cumsum(seg)]); L = cum[-1]
        x0, y0 = np.floor(p.min(0) - r - 3).astype(int); x1, y1 = np.ceil(p.max(0) + r + 3).astype(int)
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, Wd), min(y1, H)
        if x0 >= x1 or y0 >= y1:
            continue
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float64) + .5
        d = np.full(yy.shape, np.inf); s = np.zeros(yy.shape); n = len(p) - 1
        for i in range(n):
            u = (p[i + 1] - p[i]) / seg[i]
            t = (xx - p[i][0]) * u[0] + (yy - p[i][1]) * u[1]
            # El primer y el último tramo se prolongan para medir el corte recto del extremo.
            t = np.clip(t, -np.inf if i == 0 else 0, np.inf if i == n - 1 else seg[i])
            di = np.hypot(xx - p[i][0] - t * u[0], yy - p[i][1] - t * u[1])
            better = di < d
            d = np.where(better, di, d); s = np.where(better, cum[i] + t, s)
        # Distancia con signo a un tubo de extremos rectos y aristas apenas redondeadas.
        e = np.maximum(-s, s - L)
        qx, qy = d - (r - rc), e + rc
        sd = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - rc
        lit = np.minimum(_smooth((s - CAP * tw) / (FADE * tw)), _smooth((L - s - CAP * tw) / (FADE * tw)))
        sub = sdf[y0:y1, x0:x1]; take = sd < sub
        sub[take] = sd[take]
        across[y0:y1, x0:x1][take] = np.clip(d / r, 0, 1)[take]
        litmap[y0:y1, x0:x1][take] = lit[take]
    alpha = np.clip(.5 - sdf / aa, 0, 1)
    light = (.55 + .45 * (1 - across ** 2)) * litmap
    return alpha.astype(np.float32), (light * alpha).astype(np.float32), (alpha * (1 - litmap)).astype(np.float32)
