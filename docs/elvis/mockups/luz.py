# Luz del lugar, reconstruida a partir de la foto (ver analisis-luz.jpg). Todo se mide en la foto:
#  - El sol está detrás del edificio, a ~35° sobre el horizonte y apenas a la izquierda (se ve arriba, en el
#    borde de la foto). El frente entero está a la sombra: la sombra del edificio cubre la explanada y llega
#    hasta ~8,8 m del frente, pasando el cordón amarillo.
#  - Entonces el frente se ilumina con dos fuentes grandes y blandas, casi en partes iguales:
#      · el cielo azul (de arriba; frío);
#      · la calle y la vereda de enfrente al sol (de abajo, desde el horizonte hasta ~25° hacia abajo;
#        cálidas y el doble de claras que el cielo).
#    La explanada propia, a la sombra, casi no aporta.
#  - Por eso las letras no tiran una sombra con dirección (como la del sol), sino una sombra blanda, casi
#    centrada detrás de cada pieza y un poco más cargada hacia abajo. Y los cantos de abajo reciben poca luz.
# Coordenadas de las direcciones: x a la derecha, y hacia arriba, z saliendo del frente hacia la calle.
import numpy as np

def srgb_lin(c):
    c = np.asarray(c, np.float64) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)

def lin_srgb(c):
    c = np.clip(np.asarray(c, np.float64), 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055) * 255

# Colores medidos en la foto (mediana de cada zona).
SKY_FAR = srgb_lin((78, 151, 233))      # cielo lejos del sol (a ~20° de altura, a la derecha)
SKY_NEAR = srgb_lin((102, 159, 234))    # cielo más cerca del sol (arriba)
HORIZON = srgb_lin((96, 166, 240))      # cielo bajo, junto al horizonte (siguiendo lo medido)
GROUND_SUN = srgb_lin((218, 207, 183))  # calle y vereda de enfrente, al sol
GROUND_SHADE = srgb_lin((54, 72, 102))  # explanada y calle a la sombra del edificio
PANEL = srgb_lin((86, 108, 143))        # la chapa del frente
H_LOGO, D_SHADE = 4.2, 8.8              # altura del logo y alcance de la sombra del edificio, en m
SUN = np.array([-np.sin(np.radians(8)) * np.cos(np.radians(35)), np.sin(np.radians(35)),
                -np.cos(np.radians(8)) * np.cos(np.radians(35))])   # hacia el sol (detrás del frente)

def environment(d):
    """Luz (RGB lineal) que llega desde cada dirección d (..., 3) a un punto del frente a la altura del logo."""
    d = np.asarray(d, np.float64); x, y, z = d[..., 0], d[..., 1], d[..., 2]
    t = np.clip(((1 + d @ SUN) / 2 - .2) / .6, 0, 1)[..., None]           # cielo más claro hacia el sol
    sky = SKY_FAR * (1 - t) + SKY_NEAR * t
    # Más claro cerca del horizonte (medido: de 33° a 21° el cielo se aclara de (75,141,221) a (83,155,237)).
    hz = np.clip(1 - np.degrees(np.arcsin(np.clip(y, 0, 1))) / 30, 0, 1)[..., None]
    sky = sky * (1 - hz) + HORIZON * hz
    lit = (H_LOGO * z / np.maximum(-y, 1e-6)) > D_SHADE                     # ¿el suelo en esa dirección está al sol?
    ground = np.where(lit[..., None], GROUND_SUN, GROUND_SHADE)
    L = np.where((y >= 0)[..., None], sky, ground)
    return np.where((z < 0)[..., None], PANEL, L)                           # detrás del plano: la propia chapa

def _sphere(n=6000):
    i = np.arange(n) + .5; phi = np.arccos(1 - 2 * i / n); th = np.pi * (1 + 5 ** .5) * i
    return np.stack([np.cos(th) * np.sin(phi), np.cos(phi), np.sin(th) * np.sin(phi)], 1)

def irradiance(normal):
    """Luz que recibe una cara con esa normal (RGB lineal, unidades relativas)."""
    d = _sphere(); n = np.asarray(normal, np.float64) / np.linalg.norm(normal)
    return (environment(d) * np.clip(d @ n, 0, None)[:, None]).sum(0) * 4 * np.pi / len(d)

def relative(normal):
    """Luz de una cara respecto de la del frente (la que reciben la chapa y las caras de las letras)."""
    return irradiance(normal) / irradiance((0, 0, 1))

def shadow_directions(n=24):
    """Direcciones del semiespacio del frente con peso coseno (uniformes sobre el disco proyectado) y la luz
    que trae cada una. Una pieza a una altura h sobre la chapa tapa, para un punto p de la chapa, la dirección d
    si la pieza pasa por p + h * (dx/dz, dy/dz)."""
    g = (np.arange(n) + .5) / n * 2 - 1
    X, Y = np.meshgrid(g, g); keep = X ** 2 + Y ** 2 < 1
    d = np.stack([X[keep], Y[keep], np.sqrt(1 - X[keep] ** 2 - Y[keep] ** 2)], 1)
    return d, environment(d)

def reflection(view, normal, base=.6):
    """Color (RGB lineal) de una superficie espejada (acero pulido) vista en la dirección view (de la cámara
    a la superficie): refleja el entorno, más todavía en ángulos rasantes (Fresnel)."""
    v = np.asarray(view, np.float64); v = v / np.linalg.norm(v)
    n = np.asarray(normal, np.float64); n = n / np.linalg.norm(n)
    c = -(v @ n); r = v + 2 * c * n
    k = base + (1 - base) * (1 - abs(c)) ** 5
    return environment(r) * k

def _shift(a, dx, dy):
    dx, dy = int(round(dx)), int(round(dy)); out = np.zeros_like(a); h, w = a.shape[:2]
    if abs(dx) >= w or abs(dy) >= h:
        return out
    out[max(dy, 0):h + min(dy, 0), max(dx, 0):w + min(dx, 0)] = a[max(-dy, 0):h - max(dy, 0), max(-dx, 0):w - max(dx, 0)]
    return out

def occlusion(bodies, n=24):
    """Cuánta luz pierde cada punto de la chapa (0..1, RGB) por las piezas montadas delante.
    bodies: lista de (máscara de la pieza apoyada sobre la chapa, alturas en px a las que hay cuerpo):
    cada pieza ocupa desde los separadores hasta su frente. Para cada dirección de donde llega luz se mira si
    el rayo, al subir desde la chapa, atraviesa la pieza a alguna de esas alturas."""
    dirs, Lw = shadow_directions(n)
    shape = bodies[0][0].shape
    occ = np.zeros(shape + (3,), np.float32)
    for d, w in zip(dirs, Lw.astype(np.float32)):
        o = np.zeros(shape, np.float32)
        for f, hs in bodies:
            for h in hs:
                o = np.maximum(o, _shift(f, -h * d[0] / d[2], h * d[1] / d[2]))
        occ += o[..., None] * w
    return occ / Lw.sum(0).astype(np.float32)

def cano(view, white_face, u, polish=.08):
    """Colores (sRGB 0..255) de un caño cuadrado de acero inoxidable pulido, visto en la dirección view.
    Es casi un espejo: cada cara muestra lo que refleja (más un poco de luz difusa por el pulido no perfecto).
    u: posición a lo ancho del frente (0..1); las aristas están apenas redondeadas.
    Devuelve: frente (por u), costado derecho, tapa de abajo y filo de abajo del frente."""
    face = srgb_lin(white_face) / .85                     # luz que recibe una cara de frente
    def col(n):
        return reflection(view, n) + polish * face * relative(n)
    u = np.asarray(u, np.float64)
    phi = np.radians(np.where(u < .15, -68 * (.15 - u) / .15, np.where(u > .85, 75 * (u - .85) / .15, 0)))
    uniq, inv = np.unique(np.round(phi, 3), return_inverse=True)
    table = np.array([col((np.sin(p), 0, np.cos(p))) for p in uniq])
    tilt = np.radians(20)                                  # filo de abajo: mira un poco hacia el suelo
    return dict(frente=lin_srgb(table[inv]), costado=lin_srgb(col((1, 0, 0))), tapa=lin_srgb(col((0, -1, 0))),
                filo=lin_srgb(col((0, -np.sin(tilt), np.cos(tilt)))))
