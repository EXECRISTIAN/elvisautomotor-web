# Vista de cerca (render) del AE en neón LED montado sobre la chapa perforada del frente, con la misma
# luz de día (a la sombra) del mockup de la fachada. Uso: python3 detalle-neon.py <carpeta de capas> <salida.jpg>
#
# Escala: con el panel de ~4,5 m de alto (estimado de la foto), el AE mide ~2,2 m y el tubo ~7 cm (4 px/cm).
# Montaje: el tubo va encastrado en un perfil de aluminio sobre soportes, separado ~3 cm de la chapa.
import os
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import neon  # noqa: E402
import luz  # noqa: E402

capas, salida = sys.argv[1:3]
WD, HT = 1800, 1100
rng = np.random.default_rng(3)

def f32(img):
    return np.asarray(img).astype(np.float32) / 255

def img8(a):
    return Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype(np.uint8))

def blur(a, r):
    return f32(img8(a).filter(ImageFilter.GaussianBlur(r)))

def roll(a, dx, dy):
    """Corre la capa sin dar la vuelta por el borde."""
    dx, dy = round(dx), round(dy); out = np.zeros_like(a); h, w = a.shape[:2]
    out[max(dy, 0):h + min(dy, 0), max(dx, 0):w + min(dx, 0)] = a[max(-dy, 0):h - max(dy, 0), max(-dx, 0):w - max(dx, 0)]
    return out

def homography(src, dst):
    a, b = [], []
    for (x, y), (u, v) in zip(src, dst):
        a += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; b += [u, v]
    return np.linalg.solve(np.array(a, float), np.array(b, float))

# --- Escala: capas (render-capas.js, 14 px por unidad del logo) -> lienzo ---------------------
K = .68                                  # px del lienzo por px de capa
ORX, ORY = 87 - 170 / K, 77 - 110 / K    # el AE arranca en (170, 110)
SPX = 1.25 * 14 * K                      # px por unidad del SVG del AE

def svg_to_px(x, y, dx=0, dy=0):
    return ((((x - 50) * 1.25 + 2) * 14 - ORX) * K + dx, (((y - 41) * 1.25 + 2) * 14 - ORY) * K + dy)

def layer(name):
    m = Image.open(f'{capas}/{name}.png').split()[3]
    m = m.resize((round(m.width * K), round(m.height * K)), Image.LANCZOS)
    out = Image.new('L', (WD, HT), 0); out.paste(m, (round(-ORX * K), round(-ORY * K)))
    return f32(out)

# --- Chapa perforada como la del frente: agujeros redondos chicos, al azar y sin tocarse -------
def perforations(w, h, dmin, tries=60000):
    cell = dmin / np.sqrt(2); grid = -np.ones((int(h / cell) + 1, int(w / cell) + 1), int); pts = []
    for x, y in rng.uniform(0, 1, (tries, 2)) * (w, h):
        gx, gy = int(x / cell), int(y / cell)
        near = grid[max(gy - 2, 0):gy + 3, max(gx - 2, 0):gx + 3]
        if any((x - pts[k][0]) ** 2 + (y - pts[k][1]) ** 2 < dmin ** 2 for k in near[near >= 0]):
            continue
        grid[gy, gx] = len(pts); pts.append((x, y))
    return pts

holes = Image.new('L', (WD * 2, HT * 2), 0); d = ImageDraw.Draw(holes)
for x, y in perforations(WD, HT, 40):        # ~12 cm entre agujeros
    r = 2 * rng.choice([3.5, 4.5, 5.5, 6.5], p=[.2, .35, .3, .15])   # 2 a 3 cm de diámetro
    d.ellipse((2 * x - r, 2 * y - r, 2 * x + r, 2 * y + r), fill=255)
hole = f32(holes.resize((WD, HT), Image.LANCZOS))
solid = 1 - hole[..., None]

# Pintura en polvo a la sombra (luz de cielo), con las irregularidades suaves de una chapa grande.
low = f32(Image.fromarray((rng.random((12, 20)) * 255).astype(np.uint8)).resize((WD, HT), Image.BICUBIC))
yy, xx = np.mgrid[0:HT, 0:WD].astype(np.float32)
shade = (1.03 - .06 * yy / HT - .03 * xx / WD + .05 * (low - .5))[..., None]
panel = np.array([90, 112, 146], np.float32) / 255 * shade * (1 + rng.normal(0, .010, (HT, WD, 1)).astype(np.float32))

# --- Neón: perfil de aluminio, costado del tubo, frente encendido ------------------------------
# La cámara está abajo a la derecha: de cada pieza se ve el costado de abajo y el de la derecha.
DX, DY = 4, 10
prof_a, _, _ = neon.render(lambda x, y: svg_to_px(x, y, DX, DY), SPX * 1.12, (HT, WD))
side_a, side_l, side_c = neon.render(lambda x, y: svg_to_px(x, y, DX * .45, DY * .45), SPX, (HT, WD))
tube_a, tube_l, cap_a = neon.render(svg_to_px, SPX, (HT, WD))
spill = blur(tube_l, 14) * .7 + blur(tube_l, 40) * .3

# Por los agujeros se ve la pared de atrás, a la sombra; cerca del tubo le llega algo de su luz.
cavity = np.array([22, 29, 41]) / 255 + (blur(tube_l, 60) * .22)[..., None] * np.array([1, .66, .25])
bg = panel * solid + cavity * hole[..., None]

# --- Letras corpóreas de contexto (línea y ELVIS) y sombras sobre la chapa ---------------------
def sweep(mask, dx, dy, steps=10):
    out = np.zeros_like(mask)
    for t in np.linspace(0, 1, steps):
        out = np.maximum(out, roll(mask, dx * t, dy * t))
    return out

elvis, linea = layer('elvis'), layer('linea')
# Separador: caño cuadrado de acero inoxidable pulido de 40 x 40 mm (16 px), con las puntas tapadas.
ys, xs = np.nonzero(linea > .5); LCX, LW, LY0, LY1 = (xs.min() + xs.max() + 1) / 2, 16, ys.min(), ys.max() + 1
linea = np.zeros_like(linea)
linea[LY0:LY1] = np.clip(LW / 2 + .5 - np.abs(np.arange(WD) + .5 - LCX), 0, 1)[None, :]
# Todo va separado ~3 cm de la chapa. Sombras con la luz del lugar (luz.py, igual que en la fachada): cada pieza
# es un cuerpo desde los separadores (3 cm = 12 px) hasta su frente, y tapa parte del cielo y de la calle al sol
# que iluminan la chapa. Queda una sombra blanda, casi centrada detrás de la pieza y algo más cargada abajo.
# (Cada pieza se apoya sobre la chapa donde la ve la cámara: corrida abajo a la derecha, como sus cantos.)
def small(a):
    return f32(img8(a).resize((WD // 2, HT // 2), Image.BOX))
bodies = [(small(roll(elvis, 7, 18)), np.linspace(12, 44, 5) / 2), (small(roll(linea, 7, 16)), np.linspace(12, 28, 5) / 2),
          (small(roll(prof_a, 2, 6)) * .9, np.linspace(12, 32, 5) / 2)]
occ = luz.occlusion(bodies)
sh = f32(img8(occ).filter(ImageFilter.GaussianBlur(.8)).resize((WD, HT), Image.BICUBIC))
bg = bg * (1 - sh * solid)
# La luz del neón tiñe apenas la chapa pegada al tubo (de día la chapa ya recibe mucha luz).
bg = bg * (1 + .9 * spill[..., None] * np.array([1, .70, .26]) * solid)

out = bg
prof_col = np.array([132, 138, 150]) / 255 * (1 + .25 * spill[..., None])
out = out * (1 - prof_a[..., None]) + prof_col * prof_a[..., None]
# Costado del tubo: la silicona deja pasar la luz, más saturada y algo menos intensa; tapas a la sombra.
side = 1 - np.exp(-3.2 * (side_l / np.maximum(side_a, 1e-3))[..., None] * np.array([1, .66, .18]))
out = out * (1 - side_a[..., None]) + side * np.clip(side_a - side_c, 0, 1)[..., None] + np.array([150, 148, 140]) / 255 * side_c[..., None]
# Frente: amarillo del logo (#FFF459), apenas más claro en el centro; tapas de silicona lechosa.
front = 1 - np.exp(-3.6 * (tube_l / np.maximum(tube_a, 1e-3))[..., None] * np.array([1, .90, .13]))
out = out * (1 - tube_a[..., None]) + front * np.clip(tube_a - cap_a, 0, 1)[..., None] + np.array([196, 193, 182]) / 255 * cap_a[..., None]

# Letras de contexto encima (lejos del neón, no reciben su luz).
# Colores con la luz del lugar (como en la fachada): el canto de la derecha recibe ~65 % de la luz del frente y
# el de abajo ~45 % (luz.py).
WHITE, RET = np.array([176, 186, 210]) / 255, np.array([34, 36, 42])
r = np.clip(sweep(elvis, 5, 13) - elvis, 0, 1); rb = np.clip(np.clip(sweep(elvis, 0, 13) - elvis, 0, 1), 0, r)
for a, rel in ((r - rb, luz.relative((1, 0, 0))), (rb, luz.relative((0, -1, 0)))):
    out = out * (1 - a[..., None]) + luz.lin_srgb(luz.srgb_lin(RET) * rel) / 255 * a[..., None]
top = np.clip(elvis - roll(elvis, 0, 2), 0, 1)[..., None] * .18
out = out * (1 - elvis[..., None]) + WHITE * elvis[..., None] + top
# Caño pulido (luz.cano, como en la fachada): el frente refleja el cielo, aristas y costado derecho reflejan la
# chapa, la tapa de abajo la chapa de abajo y el filo de abajo del frente la calle al sol; la arista izquierda
# refleja de refilón el tubo vertical de la E.
VIEW = [-np.sin(np.radians(13)), np.sin(np.radians(8)), -np.cos(np.radians(13))]
ucol = np.clip((np.arange(WD) + .5 - (LCX - LW / 2)) / LW, 0, 1)
C = luz.cano(VIEW, WHITE * 255, ucol)
r = np.clip(sweep(linea, 4, 9) - linea, 0, 1); below = (yy >= LY1).astype(np.float32)
for col, a in ((C['costado'], r * (1 - below)), (C['tapa'], r * below)):
    out = out * (1 - a[..., None]) + col / 255 * a[..., None]
front = np.broadcast_to(C['frente'][None] / 255, out.shape)
out = out * (1 - linea[..., None]) + front * linea[..., None]
v = np.clip((yy - LY0) / (LY1 - LY0), 0, 1)
for col, a in ((C['filo'], linea * np.clip(1 - np.abs(yy + .5 - (LY1 - 1.5)) / 1.5, 0, 1)),
               (np.array([236, 216, 92]), linea * np.exp(-((ucol[None, :] - .07) / .05) ** 2) * (v > .08) * .55)):
    out = out * (1 - a[..., None]) + col / 255 * a[..., None]

# Resplandor del neón en la lente: de día, apenas un velo fino pegado al tubo.
glow = blur(tube_l, 7)[..., None] * np.array([1, .90, .50]) * .35 + blur(tube_l, 26)[..., None] * np.array([1, .60, .17]) * .15
out = 1 - (1 - np.clip(out, 0, 1)) * (1 - np.clip(glow, 0, 1))

# Foto tomada desde la vereda, abajo a la derecha del cartel (de ahí los costados que se ven):
# el plano se ve en perspectiva; se recorta el centro para llenar el cuadro.
YAW, PITCH, DIST = np.radians(13), np.radians(8), 2.1 * WD
def project(x, y):
    X, Y = x - WD / 2, y - HT / 2
    z = DIST - X * np.sin(YAW) - Y * np.sin(PITCH)
    return X * np.cos(YAW) * DIST / z, Y * np.cos(PITCH) * DIST / z
corners = np.array([project(x, y) for x, y in ((0, 0), (WD, 0), (WD, HT), (0, HT))])
left, right = max(corners[0, 0], corners[3, 0]), min(corners[1, 0], corners[2, 0])
top, bottom = max(corners[0, 1], corners[1, 1]), min(corners[2, 1], corners[3, 1])
z = min((right - left) / WD, (bottom - top) / HT)
cx, cy = (left + right) / 2, (top + bottom) / 2
frame = [(cx + (u - WD / 2) * z, cy + (v - HT / 2) * z) for u, v in ((0, 0), (WD, 0), (WD, HT), (0, HT))]
# Coeficientes para PIL: de cada px de la foto al px del plano (se invierte la proyección con 4 puntos).
grid = [(x, y) for x in (0, WD) for y in (0, HT)]
H = homography([project(x, y) for x, y in grid], grid)
def to_plane(u, v):
    a, b, c, d_, e, f, g, h = H
    return ((a * u + b * v + c) / (g * u + h * v + 1), (d_ * u + e * v + f) / (g * u + h * v + 1))
out_corners = [(0, 0), (WD, 0), (WD, HT), (0, HT)]
coef = homography(out_corners, [to_plane(*p) for p in frame])
photo = img8(np.clip(out, 0, 1)).transform((WD, HT), Image.PERSPECTIVE, tuple(coef), Image.BICUBIC)
out = f32(photo.filter(ImageFilter.GaussianBlur(.6)))

# Viñeteado leve y grano de cámara.
vig = 1 - .18 * (((xx - WD / 2) / (WD / 2)) ** 2 + ((yy - HT / 2) / (HT / 2)) ** 2)
out = out * vig[..., None] + rng.normal(0, 1.6 / 255, out.shape)
img8(np.clip(out, 0, 1)).save(salida, quality=93)
print('ok', salida)
