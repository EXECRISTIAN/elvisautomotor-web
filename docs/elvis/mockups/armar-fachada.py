# Mockup del logo instalado en el frente del salón, con la geometría y la luz de la foto.
# Uso: python3 armar-fachada.py <foto fachada> <carpeta de capas (render-capas.js)> <salida.jpg> [pesos Real-ESRGAN] [--noche]
# Con los pesos (ver superres.py) la foto se agranda con superresolución; sin ellos, con un filtro común.
# --noche: la misma escena de noche, con el cartel encendido (ver noche.py y el final de este archivo).
#
# Geometría medida en la foto (680x510):
#  - Esquinas del panel perforado (sup-izq, sup-der, inf-der, inf-izq).
#  - Proporción real del panel (ancho/alto) = 2,835, calculada rectificando la perspectiva.
#  - Cámara: a la altura de la vereda de enfrente, al 68 % del ancho del panel (a la derecha del centro),
#    1,9 altos de panel por debajo del borde superior y a 3,1 altos de distancia, inclinada ~10° hacia arriba.
#    Por eso de cada letra se ve un canto finito abajo y a la derecha.
# Luz (luz.py y analisis-luz.jpg): el sol está detrás del edificio, el frente está a la sombra y lo iluminan
# el cielo (de arriba) y la calle al sol (de abajo). De ahí salen las sombras y la luz de cada cara.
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
import luz  # noqa: E402

NOCHE = '--noche' in sys.argv
args = [a for a in sys.argv[1:] if not a.startswith('--')]
foto, capas, salida = args[:3]
pesos = args[3] if len(args) > 3 else None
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
    cache = f'{pesos}.{os.path.basename(foto)}.png'   # la superresolución tarda: se guarda junto a los pesos
    if not os.path.exists(cache) or os.path.getmtime(cache) < os.path.getmtime(os.path.abspath(__file__)):
        agrandar_x4(clean, pesos).save(cache)
    big = np.asarray(Image.open(cache)).astype(np.float32)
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
# Todo va montado con separadores: la cara de atrás de cada pieza queda a ~3 cm de la chapa.
STANDOFF = .0067

def back_vector(u, d):
    """Desplazamiento en el plano desde la cara de la letra hasta donde toca la pared (visto desde la cámara)."""
    p = np.array([u / PH, .5])
    return (CAM - p) * d / CAMZ * PH

def extrude(mask, d, steps=10, strip=170, only_down=False):
    """Canto visible de la letra: la cara 'barrida' hacia la pared, por franjas (el ángulo cambia a lo ancho).
    only_down: barrido solo vertical (da los cantos de abajo; el resto del canto visible es el de la derecha)."""
    out = np.zeros_like(mask)
    for s in range(0, PW, strip):
        part = np.zeros_like(mask); part[:, s:s + strip] = mask[:, s:s + strip]
        if not part.any():
            continue
        vx, vy = back_vector(s + strip / 2, d)
        vx = 0 if only_down else vx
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

# Colores de las caras de frente, ya con la luz del lugar y la exposición de la foto. El blanco del acrílico
# toma el tinte de un blanco a la sombra de la misma foto (el portón de al lado), algo más claro porque el
# logo, más alto, ve más cielo y más calle al sol.
WHITE = np.array([172, 183, 208]) / 255     # cara de acrílico blanco
WHITE_RET = np.array([38, 40, 46]) / 255    # cantos negros (vistos de frente)
LINE = np.array([128, 133, 146]) / 255      # varilla de aluminio
xs = np.linspace(0, 1, PW, dtype=np.float32)[None, :, None]
GOLD = np.where(xs < .5, (1 - xs * 2) * np.array([196, 168, 100]) + xs * 2 * np.array([168, 134, 66]),
                (2 - xs * 2) * np.array([168, 134, 66]) + (xs * 2 - 1) * np.array([190, 158, 90])) / 255
GOLD = np.broadcast_to(GOLD, H3).astype(np.float32)
GOLD_RET = np.array([150, 124, 70]) / 255   # canto de la chapa calada, pintado (visto de frente)
# Caño pulido (frente, costado, tapa, filo) y costado del neón (silicona, perfil).
CANO = dict(front=np.array([196, 205, 222]), dark=np.array([60, 60, 58]), shine=np.array([50, 46, 34]),
            side=np.array([104, 110, 124]), cap=np.array([58, 60, 68]), edge=np.array([150, 156, 168]))
N_SIDE, N_PROF = np.array([214, 172, 40]) / 255, np.array([118, 112, 104]) / 255
if NOCHE:
    # De noche: ELVIS con frente de acrílico iluminado por dentro (blanco, casi saturado) y cantos negros;
    # AUTOMOTORES en contraluz (LED detrás): las letras quedan oscuras, recortadas sobre su halo;
    # el caño refleja el cielo nocturno (el reflejo del neón se suma al final); el costado del neón brilla.
    WHITE = np.array([250, 250, 252]) / 255; WHITE_RET = np.array([10, 10, 12]) / 255
    GOLD = np.broadcast_to(np.array([44, 34, 16]) / 255, H3).astype(np.float32); GOLD_RET = np.array([16, 12, 6]) / 255
    CANO = dict(front=np.array([30, 36, 54]), dark=np.array([20, 22, 30]), shine=np.array([20, 20, 22]),
                side=np.array([12, 13, 18]), cap=np.array([8, 8, 10]), edge=np.array([34, 34, 40]))
    N_SIDE, N_PROF = np.array([240, 190, 50]) / 255, np.array([52, 44, 30]) / 255

ret = {k: np.clip(extrude(M[k], DEPTH[k]) - M[k], 0, 1) for k in ('elvis', 'auto', 'linea')}
# Cada canto recibe la luz que le toca según hacia dónde mira (luz.py): el de la derecha ve media calle al sol y
# medio cielo (~65 % de la luz del frente); el de abajo ve sobre todo la explanada a la sombra (~45 %).
REL_R, REL_B = (np.ones(3), np.ones(3)) if NOCHE else (luz.relative((1, 0, 0)), luz.relative((0, -1, 0)))
def bajo_luz(color, rel):
    return luz.lin_srgb(luz.srgb_lin(np.asarray(color) * 255) * rel) / 255
for k, col in (('elvis', WHITE_RET), ('auto', GOLD_RET)):
    down = np.clip(np.clip(extrude(M[k], DEPTH[k], only_down=True) - M[k], 0, 1), 0, ret[k])
    over(bajo_luz(col, REL_R), np.clip(ret[k] - down, 0, 1)); over(bajo_luz(col, REL_B), down)
over(GOLD, M['auto']); over(WHITE, M['elvis'])

# Caño pulido. De día es casi un espejo (luz.cano): el frente refleja el cielo que está detrás de la cámara
# (azul), las aristas y el costado derecho reflejan la chapa (oscuros), la tapa de abajo refleja la chapa de
# abajo y el filo de abajo del frente, que mira un poco al suelo, refleja la calle al sol (línea clara y cálida).
u = np.clip((xx_ - (LCX - LW / 2)) / LW, 0, 1)[None, :, None]
v = np.clip((np.arange(PH)[:, None, None] + .5 - LY0) / (LY1 - LY0), 0, 1)
rl = ret['linea']; below = (np.arange(PH)[:, None] >= LY1).astype(np.float32)
if NOCHE:
    front = (CANO['front'] * (1 - .10 * v) - CANO['dark'] * np.clip((u - .72) / .28, 0, 1) ** 1.5
             + CANO['shine'] * np.exp(-((u - .14) / .07) ** 2)) / 255
    side, cap, filo = CANO['side'] / 255, CANO['cap'] / 255, None
    edge = np.clip(1 - np.abs(np.arange(PH)[:, None] + .5 - LY1) / 1.5, 0, 1) * rl
else:
    C = luz.cano([LCX / PH - CAM[0], CAM[1] - (LY0 + LY1) / 2 / PH, -CAMZ], WHITE * 255, u[0, :, 0])
    front = np.broadcast_to(C['frente'][None] / 255, H3) * np.ones_like(v)
    side, cap, filo = C['costado'] / 255, C['tapa'] / 255, C['filo'] / 255
over(side, rl * (1 - below))                                  # costado derecho
over(cap, rl * below)                                         # tapa de abajo
if NOCHE:
    over(CANO['edge'] / 255, edge * .8)                       # filo de la tapa
over(np.broadcast_to(front, H3).astype(np.float32), M['linea'])
if filo is not None:                                          # filo de abajo del frente
    over(filo, M['linea'] * np.clip(1 - np.abs(np.arange(PH)[:, None] + .5 - (LY1 - 1)) / 1.2, 0, 1))
    # La arista izquierda refleja de refilón el tubo vertical de la E (a ~1 m, a la misma distancia de la chapa):
    # línea amarilla fina; arriba no, porque el reflejo sube y pasa por encima de la E.
    over(np.array([236, 216, 92]) / 255, M['linea'] * np.exp(-((u[..., 0] - .07) / .05) ** 2) * (v[..., 0] > .24) * .55)

# AE en neón LED flexible, con la forma exacta del logo (ver neon.py).
SPX = 1.25 * 14 * scale  # px del plano por unidad del SVG del AE

def svg_to_flat(x, y):
    return ((((x - 50) * 1.25 + 2) * 14 - x0) * scale + ox, (((y - 41) * 1.25 + 2) * 14 - y0) * scale + oy)

n_alpha, n_light, n_cap = neon.render(svg_to_flat, SPX, (PH, PW))
M['ae'] = ae = n_alpha
# Costado del neón: primero el tubo de silicona (2 cm, deja pasar la luz: amarillo más saturado y oscuro)
# y detrás el perfil de aluminio, hasta la chapa (separado por los soportes).
n_side = extrude(n_alpha, .0045); n_prof = extrude(n_alpha, DEPTH['ae'])
over(N_PROF, np.clip(n_prof - n_side, 0, 1))
over(N_SIDE, np.clip(n_side - n_alpha, 0, 1))

# Sombras sobre la chapa, con la luz del lugar (luz.py). Cada pieza es un cuerpo que va desde los separadores
# hasta su frente; para cada dirección de donde llega luz (cielo arriba, calle al sol abajo) se ve qué puntos de
# la chapa quedan tapados. Resultado: sombra blanda, casi centrada detrás de cada pieza y algo más cargada hacia
# abajo, más oscura cerca de la pieza y que se esfuma; nada de una sombra con dirección marcada (no hay sol).
# Se calcula a 1/3 de la resolución del plano (es una sombra blanda).
if not NOCHE:
    R = 3
    bodies = []
    for k in M:
        tot = DEPTH[k] + STANDOFF
        f = np.asarray(to_img(footprint(M[k], tot)).resize((PW // R, PH // R), Image.BOX)).astype(np.float32) / 255
        bodies.append((f * (.9 if k == 'ae' else 1), np.linspace(STANDOFF, tot, 5) * PH / R))
    occ = luz.occlusion(bodies)
    sh = np.asarray(to_img(occ).filter(ImageFilter.GaussianBlur(.8)).resize((PW, PH), Image.BICUBIC)).astype(np.float32) / 255

# --- A la perspectiva de la foto ------------------------------------------------------------
Lp, La = warp_down(letters), warp_down(la)
Na, Nl, Nc = warp_down(n_alpha), warp_down(n_light), warp_down(n_cap)
Sh = None if NOCHE else warp_down(sh)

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

if NOCHE:
    from noche import de_noche, mascara_cielo
    # Cielo: afuera del panel, lo que es cielo en la foto; adentro, solo los agujeros por donde se ve el cielo
    # (la chapa de día es del mismo azul y se confundiría).
    pm = np.asarray(pmask.filter(ImageFilter.GaussianBlur(OUT))).astype(np.float32) / 255
    sky_m = mascara_cielo(bg, OUT) * (1 - pm) + sky_holes * pm
    night, sky_m, _ = de_noche(bg, OUT, sky_m)
    pm = pm[..., None]
    # Agujeros de la chapa: se ve el cielo nocturno (ya en `night`) o la pared de atrás, que recibe algo de luz.
    albedo = bg * solid                                    # color propio de la chapa (de día, a la sombra)
    # Luz del neón sobre la chapa: cerca intensa y amarilla; lejos, un velo ámbar amplio.
    nl = gblur(Nl, 3 * OUT) * .45 + gblur(Nl, 10 * OUT) * .35 + gblur(Nl, 32 * OUT) * .20
    light = nl[..., None] * np.array([1, .70, .24]) * 15
    # Halo de AUTOMOTORES: LED detrás de cada letra que bañan la chapa alrededor (luz cálida).
    tot = DEPTH['auto'] + STANDOFF
    fa = footprint(M['auto'], tot)
    halo = warp_down(np.clip(blur(fa, 4) * 1.2 + blur(fa, 14) * .9, 0, 1) * (1 - M['auto']))
    light = light + halo[..., None] * np.array([1, .86, .62]) * 4
    # Lo que ilumina ELVIS (frente de acrílico encendido) sobre la chapa, muy suave.
    Ef = warp_down(M['elvis'])
    light = light + (gblur(Ef, 8 * OUT) * .6 + gblur(Ef, 24 * OUT) * .4)[..., None] * np.array([.92, .96, 1]) * 1.1
    out = night + albedo * light * pm * (1 - sky_m[..., None])
    # El cartel también ilumina la explanada y la calle (luz cálida del neón, blanca de ELVIS).
    from noche import sin_sol, luz_del_cartel_en_el_piso
    cols = (Nl.sum(0)[:, None] * np.array([1, .78, .30]) * 1.0 + Ef.sum(0)[:, None] * np.array([.92, .96, 1]) * .5) / (NH * .02)
    out = out + luz_del_cartel_en_el_piso(sin_sol(bg, OUT)[0], OUT, np.clip(cols, 0, 1).astype(np.float32)) * (1 - pm)
    out = Lp + out * (1 - La[..., None])
    # El caño pulido refleja el neón que tiene al lado (sobre todo su arista izquierda) y un poco de ELVIS.
    Lf = warp_down(M['linea'])
    refl = gblur(Nl, 26 * OUT)[..., None] * np.array([1, .80, .35]) * 16 + gblur(Ef, 30 * OUT)[..., None] * .8
    out = out + Lf[..., None] * refl
    # Tubo encendido (igual que de día) y resplandor mucho más fuerte: amarillo cerca, anaranjado lejos.
    I = Nl / np.maximum(Na, 1e-3)
    tube = 1 - np.exp(-3.8 * I[..., None] * np.array([1, .90, .12]))
    lit_a = np.clip(Na - Nc, 0, 1)[..., None]
    out = out * (1 - Na[..., None]) + tube * lit_a + np.array([120, 104, 60]) / 255 * Nc[..., None]
    glow = (gblur(Nl, 1.5 * OUT)[..., None] * np.array([1, .86, .30]) * 1.1 + gblur(Nl, 5 * OUT)[..., None] * np.array([1, .52, .12]) * 1.5
            + gblur(Nl, 16 * OUT)[..., None] * np.array([1, .42, .08]) * .55)
    glow = glow + (gblur(Ef, 1.2 * OUT) * .45 + gblur(Ef, 5 * OUT) * .22)[..., None] * np.array([.95, .97, 1])
    out = 1 - (1 - np.clip(out, 0, 1)) * (1 - np.clip(glow, 0, 1))
else:
    out = bg * (1 - Sh * solid)
    # La luz del neón tiñe apenas la chapa pegada al tubo: de día, a la sombra, la chapa ya recibe mucha luz
    # (unos 15.000 lux) y el neón le suma poco, solo a pocos centímetros.
    spill = gblur(Nl, 2.2 * OUT) * .7 + gblur(Nl, 6 * OUT) * .3
    out = out * (1 + .5 * spill[..., None] * np.array([1, .70, .26]) * solid)
    Lp = Lp * factor ** .85
    Lp = Lp * .93 + .07 * lmap * La[..., None]          # velo de la lente / aire
    out = Lp + out * (1 - La[..., None])
    # Tubo encendido: amarillo del logo (#FFF459), apenas más claro en el centro; tapas de silicona lechosa
    # (a la sombra, con un poco de la luz del tubo que se filtra).
    I = Nl / np.maximum(Na, 1e-3)
    tube = 1 - np.exp(-3.6 * I[..., None] * np.array([1, .90, .13]))
    lit_a = np.clip(Na - Nc, 0, 1)[..., None]
    out = out * (1 - Na[..., None]) + tube * lit_a + np.array([172, 168, 150]) / 255 * Nc[..., None]
    # Resplandor en la lente: de día casi no hay (el tubo brilla más o menos como las letras blancas al sol de
    # sombra): solo un velo fino pegado al tubo. El halo fuerte es de noche (--noche).
    glow = gblur(Nl, 1.2 * OUT)[..., None] * np.array([1, .88, .42]) * .5 + gblur(Nl, 4 * OUT)[..., None] * np.array([1, .52, .12]) * .2
    out = 1 - (1 - np.clip(out, 0, 1)) * (1 - np.clip(glow, 0, 1))

# Grano y compresión iguales a los de la foto.
rng = np.random.default_rng(7)
grain = np.asarray(Image.fromarray((np.clip(La + Na, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5 * OUT))).astype(np.float32) / 255
if NOCHE:   # de noche la cámara sube la sensibilidad: grano en toda la foto, más en lo oscuro
    out = out + rng.normal(0, 1, out.shape[:2])[..., None] * (2.2 / 255 + .02 * np.sqrt(np.clip(out, 0, 1)) / 255 * 40) * .5
else:
    out = out + rng.normal(0, 1.4 / 255, out.shape) * grain[..., None]
res = to_img(np.clip(out, 0, 1))
res.save(salida, quality=92)
res.resize((NW // OUT, NH // OUT), Image.LANCZOS).save(salida.rsplit('.', 1)[0] + '-nativo.jpg', quality=90)
print('ok', salida)
