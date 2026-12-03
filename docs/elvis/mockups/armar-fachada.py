# Mockup del logo instalado en el frente del salón, con la geometría y la luz de la foto.
# Uso: python3 armar-fachada.py <foto fachada> <carpeta de capas (render-capas.js)> <salida.jpg> [pesos Real-ESRGAN]
# Con los pesos (ver superres.py) la foto se agranda con superresolución; sin ellos, con un filtro común.
#
# Geometría medida en la foto (680x510):
#  - Esquinas del panel perforado (sup-izq, sup-der, inf-der, inf-izq).
#  - Proporción real del panel (ancho/alto) = 2,835, calculada rectificando la perspectiva.
#  - Cámara: a la altura de la vereda de enfrente, al 68 % del ancho del panel (a la derecha del centro),
#    1,9 altos de panel por debajo del borde superior y a 3,1 altos de distancia, inclinada ~10° hacia arriba.
#    Por eso de cada letra se ve un canto finito abajo y a la derecha.
# Luz: el sol está detrás del edificio; el frente está a la sombra (luz de cielo, fría y pareja).
# Antes de armar se sacan de la foto el destello del sol en la lente (destello.py) y todos los
# cables (cables.py); los postes quedan.
import os
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import neon  # noqa: E402
from destello import quitar_destello  # noqa: E402
from cables import quitar_cables  # noqa: E402
from bordes import suavizar_bordes  # noqa: E402
from chapa import chapa_nitida  # noqa: E402

foto, capas, salida = sys.argv[1:4]
pesos = sys.argv[4] if len(sys.argv) > 4 else None
clean = quitar_cables(quitar_destello(Image.open(foto).convert('RGB')))
# Se arma a 4 veces la resolución de la foto (2720 x 2040):
#  - la foto se agranda con superresolución (superres.py), que reconstruye bordes y detalles;
#  - la chapa perforada se rearma nítida, con cada agujero redondo en su lugar (chapa.py);
#  - el logo se dibuja directamente a esa escala, con bordes suaves;
#  - los bordes del panel contra el cielo se redibujan suavizados (bordes.py).
OUT = 4
QUAD0 = np.array([(130, 99.3), (533.3, 79.3), (548.3, 225), (118.3, 231.7)])
QUAD = QUAD0 * OUT
if pesos:
    from superres import agrandar_x4
    big = np.asarray(agrandar_x4(clean, pesos)).astype(np.float32)
else:
    big = np.asarray(clean.resize((clean.width * OUT, clean.height * OUT), Image.LANCZOS)).astype(np.float32)
panel, pmask_soft = chapa_nitida(clean, QUAD0, OUT)
big = big * (1 - pmask_soft[..., None]) + panel * pmask_soft[..., None]
photo = suavizar_bordes(Image.fromarray(np.clip(big + .5, 0, 255).astype(np.uint8)), QUAD, band=3 * OUT)
NW, NH = photo.size
SS = 2  # sobremuestreo del lienzo antes de bajar a la resolución de salida
ASPECT = 2.835
PH = 1200
PW = round(PH * ASPECT)
CAM, CAMZ = np.array([1.94, 1.88]), 3.07

def homography(src, dst):
    a, b = [], []
    for (x, y), (u, v) in zip(src, dst):
        a += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; b += [u, v]
    return np.linalg.solve(np.array(a, float), np.array(b, float))

COEF = tuple(homography(QUAD * SS, [(0, 0), (PW, 0), (PW, PH), (0, PH)]))

def to_img(a):
    return Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype(np.uint8))

def warp_down(a):
    """Capa plana (0..1, 2D o RGB) -> perspectiva de la foto, a la resolución de la foto."""
    img = to_img(a).transform((NW * SS, NH * SS), Image.PERSPECTIVE, COEF, Image.BICUBIC)
    return np.asarray(img.resize((NW, NH), Image.BOX)).astype(np.float32) / 255

def blur(a, r):
    return np.asarray(to_img(a).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255

def shift(a, dx, dy):
    dx, dy = int(round(dx)), int(round(dy))
    out = np.zeros_like(a)
    h, w = a.shape[:2]
    out[max(dy, 0):h + min(dy, 0), max(dx, 0):w + min(dx, 0)] = a[max(-dy, 0):h - max(dy, 0), max(-dx, 0):w - max(dx, 0)]
    return out

# --- Máscaras del logo en el plano del panel -------------------------------------------------
raw = {k: Image.open(f'{capas}/{k}.png').split()[3] for k in ('ae', 'linea', 'elvis', 'auto')}
box = np.array([raw[k].getbbox() for k in raw])
x0, y0, x1, y1 = box[:, 0].min(), box[:, 1].min(), box[:, 2].max(), box[:, 3].max()
scale = 0.64 * PW / (x1 - x0)
w, h = round((x1 - x0) * scale), round((y1 - y0) * scale)
ox, oy = (PW - w) // 2, (PH - h) // 2 - round(0.02 * PH)
M = {}
for k, im in raw.items():
    canvas = np.zeros((PH, PW), np.float32)
    canvas[oy:oy + h, ox:ox + w] = np.asarray(im.crop((x0, y0, x1, y1)).resize((w, h), Image.LANCZOS)).astype(np.float32) / 255
    M[k] = canvas

# Separador "|": caño cuadrado de acero inoxidable pulido de 40 x 40 mm, con las dos puntas tapadas
# (tapas soldadas y pulidas: cortes rectos y limpios). Se dibuja como rectángulo exacto en el lugar de la línea.
ys, xs_ = np.nonzero(M['linea'] > .5)
LX0, LX1, LY0, LY1 = xs_.min(), xs_.max() + 1, ys.min(), ys.max() + 1
LCX, LW = (LX0 + LX1) / 2, .04 / 4.5 * PH                     # 4 cm en px del plano
M['linea'] = np.zeros((PH, PW), np.float32)
xx_ = np.arange(PW) + .5
M['linea'][LY0:LY1] = np.clip(LW / 2 + .5 - np.abs(xx_ - LCX), 0, 1)[None, :]

# Profundidad de cada pieza (en altos de panel; panel ≈ 4,5 m): letras corpóreas 8 cm, chapa calada 2,5 cm,
# caño cuadrado 4 cm, neón LED (perfil de aluminio + tubo) 5 cm.
DEPTH = {'elvis': .018, 'auto': .0055, 'linea': .0089, 'ae': .011}
# Todo va montado con separadores: la cara de atrás de cada pieza queda a ~3 cm de la chapa. Por eso la
# sombra cae corrida y difusa, con una franja de chapa iluminada entre la pieza y su sombra.
STANDOFF = .0067

def back_vector(u, d):
    """Desplazamiento en el plano desde la cara de la letra hasta donde toca la pared (visto desde la cámara)."""
    p = np.array([u / PH, .5])
    return (CAM - p) * d / CAMZ * PH

def extrude(mask, d, steps=10, strip=170):
    """Canto visible de la letra: la cara 'barrida' hacia la pared, por franjas (el ángulo cambia a lo ancho)."""
    out = np.zeros_like(mask)
    for s in range(0, PW, strip):
        part = np.zeros_like(mask); part[:, s:s + strip] = mask[:, s:s + strip]
        if not part.any():
            continue
        vx, vy = back_vector(s + strip / 2, d)
        for t in np.linspace(0, 1, steps):
            out = np.maximum(out, shift(part, vx * t, vy * t))
    return out

def footprint(mask, d):
    out = np.zeros_like(mask)
    for s in range(0, PW, 170):
        part = np.zeros_like(mask); part[:, s:s + 170] = mask[:, s:s + 170]
        if part.any():
            vx, vy = back_vector(s + 85, d); out = np.maximum(out, shift(part, vx, vy))
    return out

# --- Capas planas ----------------------------------------------------------------------------
H3 = (PH, PW, 3)
letters = np.zeros(H3, np.float32); la = np.zeros((PH, PW), np.float32)

def over(color, alpha):
    global letters, la
    c = np.broadcast_to(np.asarray(color, np.float32), H3)
    letters = c * alpha[..., None] + letters * (1 - alpha[..., None]); la = alpha + la * (1 - alpha)

# Colores ya "a la sombra" (luz de cielo fría, exposición de la foto).
WHITE = np.array([184, 189, 204]) / 255     # cara de acrílico blanco
WHITE_RET = np.array([38, 40, 46]) / 255    # cantos negros
LINE = np.array([128, 133, 146]) / 255      # varilla de aluminio
xs = np.linspace(0, 1, PW, dtype=np.float32)[None, :, None]
GOLD = np.where(xs < .5, (1 - xs * 2) * np.array([196, 168, 100]) + xs * 2 * np.array([168, 134, 66]),
                (2 - xs * 2) * np.array([168, 134, 66]) + (xs * 2 - 1) * np.array([190, 158, 90])) / 255
GOLD = np.broadcast_to(GOLD, H3).astype(np.float32)
GOLD_RET = np.array([92, 72, 38]) / 255

ret = {k: np.clip(extrude(M[k], DEPTH[k]) - M[k], 0, 1) for k in ('elvis', 'auto', 'linea')}
over(WHITE_RET, ret['elvis']); over(GOLD_RET, ret['auto'])
over(GOLD, M['auto']); over(WHITE, M['elvis'])

# Caño pulido: el frente refleja el cielo (claro, más brillante arriba), con brillo fino en la arista
# izquierda y la derecha más oscura (aristas apenas redondeadas). Se ve el costado derecho (refleja la calle,
# más oscuro) y la tapa de abajo (refleja el piso, oscura, con su filo brillante).
u = np.clip((xx_ - (LCX - LW / 2)) / LW, 0, 1)[None, :, None]
v = np.clip((np.arange(PH)[:, None, None] + .5 - LY0) / (LY1 - LY0), 0, 1)
front = (np.array([196, 205, 222]) * (1 - .10 * v) - np.array([60, 60, 58]) * np.clip((u - .72) / .28, 0, 1) ** 1.5
         + np.array([50, 46, 34]) * np.exp(-((u - .14) / .07) ** 2)) / 255
rl = ret['linea']; below = (np.arange(PH)[:, None] >= LY1).astype(np.float32)
over(np.array([104, 110, 124]) / 255, rl * (1 - below))                   # costado derecho
over(np.array([58, 60, 68]) / 255, rl * below)                            # tapa de abajo
edge = np.clip(1 - np.abs(np.arange(PH)[:, None] + .5 - LY1) / 1.5, 0, 1) * rl
over(np.array([150, 156, 168]) / 255, edge * .8)                          # filo de la tapa
over(np.broadcast_to(front, H3).astype(np.float32), M['linea'])

# AE en neón LED flexible, con la forma exacta del logo (ver neon.py).
SPX = 1.25 * 14 * scale  # px del plano por unidad del SVG del AE

def svg_to_flat(x, y):
    return ((((x - 50) * 1.25 + 2) * 14 - x0) * scale + ox, (((y - 41) * 1.25 + 2) * 14 - y0) * scale + oy)

n_alpha, n_light, n_cap = neon.render(svg_to_flat, SPX, (PH, PW))
M['ae'] = ae = n_alpha
# Costado del neón: primero el tubo de silicona (2 cm, deja pasar la luz: amarillo más saturado y oscuro)
# y detrás el perfil de aluminio, hasta la chapa (separado por los soportes).
n_side = extrude(n_alpha, .0045); n_prof = extrude(n_alpha, DEPTH['ae'])
over(np.array([118, 112, 104]) / 255, np.clip(n_prof - n_side, 0, 1))
over(np.array([214, 172, 40]) / 255, np.clip(n_side - n_alpha, 0, 1))

# Sombras sobre el panel. La luz de cielo viene de arriba y un poco de la izquierda (algo rasante, ~40° con
# la pared). Cada pieza es un cuerpo que va desde los separadores (3 cm) hasta su frente: su sombra es la suma
# de las sombras de cada capa de ese cuerpo, así que arranca casi pegada a la pieza y se alarga y se esfuma
# hacia abajo (no queda una franja de luz entre la pieza y su sombra, que la haría ver flotando).
# Además, la pared justo detrás de la pieza recibe menos cielo: oclusión pegada, suave.
LIGHT = np.array([.35, 1.2])
sh_soft = np.zeros((PH, PW), np.float32); sh_ao = np.zeros((PH, PW), np.float32)
for k in M:
    tot = DEPTH[k] + STANDOFF
    f = footprint(M[k], tot)                              # dónde cae la pieza sobre la pared, vista desde la cámara
    body = np.zeros_like(f)
    for h in np.linspace(STANDOFF, tot, 8):
        body = np.maximum(body, shift(f, *(LIGHT * h * PH)) * (1 - .35 * (h - STANDOFF) / max(tot - STANDOFF, 1e-6)))
    sh_soft = np.maximum(sh_soft, blur(body, 3 + tot * PH * .12))
    sh_ao = np.maximum(sh_ao, blur(shift(f, *(LIGHT * STANDOFF * PH * .5)), 2 + STANDOFF * PH * .5))

# --- A la perspectiva de la foto ------------------------------------------------------------
Lp, La = warp_down(letters), warp_down(la)
Na, Nl, Nc = warp_down(n_alpha), warp_down(n_light), warp_down(n_cap)
Ssoft, Sao = warp_down(sh_soft), warp_down(sh_ao)

bg = np.asarray(photo).astype(np.float32) / 255
# Mapa de luz del panel (mediana: ignora los agujeros) para que las letras reciban la misma luz.
half = photo.resize((NW // 2, NH // 2), Image.BOX)   # (la mediana grande es lenta: se calcula a media escala)
lmap = np.asarray(half.filter(ImageFilter.MedianFilter(17)).filter(ImageFilter.GaussianBlur(10)).resize((NW, NH), Image.BICUBIC)).astype(np.float32) / 255
pmask = Image.new('L', (NW, NH), 0); ImageDraw.Draw(pmask).polygon([tuple(p) for p in QUAD], fill=255)
inside = np.asarray(pmask) > 0
base = np.median(lmap[inside], axis=0)
factor = np.clip(lmap / base, .8, 1.35)

# Los agujeros por donde se ve el cielo no se oscurecen con la sombra ni se tiñen con el neón.
lum = lambda a: a @ np.array([.3, .59, .11], np.float32)
sky_holes = np.clip((lum(bg) - lum(lmap) - .06) / .10, 0, 1)
solid = (1 - sky_holes)[..., None]
def gblur(a, r):
    return np.asarray(to_img(a).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255

out = bg * (1 - (.45 * Ssoft + .25 * Sao)[..., None] * solid)
# La luz del neón ilumina el panel alrededor del tubo (tiñe la chapa, no los agujeros).
spill = gblur(Nl, 2.2 * OUT) * .6 + gblur(Nl, 6 * OUT) * .4
out = out * (1 + 1.3 * spill[..., None] * np.array([1, .70, .26]) * solid)
Lp = Lp * factor ** .85
Lp = Lp * .93 + .07 * lmap * La[..., None]          # velo de la lente / aire
out = Lp + out * (1 - La[..., None])
# Tubo encendido: amarillo del logo (#FFF459), apenas más claro en el centro; tapas de silicona lechosa
# (a la sombra, con un poco de la luz del tubo que se filtra).
I = Nl / np.maximum(Na, 1e-3)
tube = 1 - np.exp(-3.6 * I[..., None] * np.array([1, .90, .13]))
lit_a = np.clip(Na - Nc, 0, 1)[..., None]
out = out * (1 - Na[..., None]) + tube * lit_a + np.array([172, 168, 150]) / 255 * Nc[..., None]
# Resplandor (en la lente): cerca, amarillo; más lejos, anaranjado como el halo del logo.
glow = gblur(Nl, 1.2 * OUT)[..., None] * np.array([1, .88, .42]) * 1.1 + gblur(Nl, 4 * OUT)[..., None] * np.array([1, .42, .08]) * .9
out = 1 - (1 - np.clip(out, 0, 1)) * (1 - np.clip(glow, 0, 1))

# Grano y compresión iguales a los de la foto.
rng = np.random.default_rng(7)
grain = np.asarray(Image.fromarray((np.clip(La + Na, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5 * OUT))).astype(np.float32) / 255
out = out + rng.normal(0, 1.4 / 255, out.shape) * grain[..., None]
res = to_img(np.clip(out, 0, 1))
res.save(salida, quality=92)
res.resize((NW // OUT, NH // OUT), Image.LANCZOS).save(salida.rsplit('.', 1)[0] + '-nativo.jpg', quality=90)
print('ok', salida)
