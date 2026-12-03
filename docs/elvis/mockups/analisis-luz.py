# Lámina que explica de dónde viene la luz en la foto de la fachada (y por qué las sombras del cartel son
# como son en el mockup). Los valores son los de luz.py.
# Uso: python3 analisis-luz.py <foto fachada 680x510> <salida.jpg>
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

foto, salida = sys.argv[1:3]
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
f20, f24, b24, b30 = (ImageFont.truetype(F, 20), ImageFont.truetype(F, 24), ImageFont.truetype(FB, 24),
                      ImageFont.truetype(FB, 30))
W, HF, HD = 1360, 1020, 870
SOL, AZUL, CALIDO, SOMBRA = (255, 214, 60), (120, 190, 255), (255, 170, 80), (40, 52, 74)

img = Image.new('RGB', (W, HF + HD), (246, 244, 240))
img.paste(Image.open(foto).convert('RGB').resize((W, HF), Image.LANCZOS), (0, 0))
d = ImageDraw.Draw(img)

def caja(xy, lineas, color, fuente=f20, ancla='la'):
    """Texto con fondo oscuro semitransparente (sobre la foto)."""
    x, y = xy
    alto = sum(fuente.getbbox(t)[3] + 6 for t in lineas)
    ancho = max(fuente.getlength(t) for t in lineas)
    if ancla == 'ra':
        x -= ancho
    capa = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(capa).rounded_rectangle((x - 10, y - 8, x + ancho + 10, y + alto + 4), 8, fill=(10, 14, 24, 190))
    img.paste(Image.alpha_composite(img.convert('RGBA'), capa).convert('RGB'))
    dd = ImageDraw.Draw(img)
    for t in lineas:
        dd.text((x, y), t, font=fuente, fill=color); y += fuente.getbbox(t)[3] + 6
    return ImageDraw.Draw(img)

def flecha(d, a, b, color, ancho=4, punta=16):
    a, b = np.array(a, float), np.array(b, float)
    d.line([tuple(a), tuple(b)], fill=color, width=ancho)
    u = (b - a) / np.linalg.norm(b - a); n = np.array([-u[1], u[0]])
    d.polygon([tuple(b), tuple(b - u * punta + n * punta * .5), tuple(b - u * punta - n * punta * .5)], fill=color)

def punteada(d, pts, color, ancho=4, paso=18):
    for a, b in zip(pts[:-1], pts[1:]):
        a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); u = (b - a) / L
        for t in np.arange(0, L, paso * 2):
            d.line([tuple(a + u * t), tuple(a + u * min(t + paso, L))], fill=color, width=ancho)

# --- Sobre la foto ---
# Sol: arriba a la izquierda, saliendo del borde de la foto, detrás del frente.
d.ellipse((250, -40, 330, 40), outline=SOL, width=5)
d = caja((350, 14), ['SOL: detrás del edificio, a ~35° sobre el horizonte', 'El frente entero queda a la sombra.'], SOL, f24)
# Se ve el sol a través de los agujeros de la chapa (arriba a la derecha): confirma que está detrás.
d.rounded_rectangle((640, 178, 1060, 300), 10, outline=SOL, width=3)
d = caja((1070, 186), ['Se ve el cielo y el sol', 'por los agujeros: el sol', 'está detrás de la chapa'], SOL)
# Borde de la sombra del edificio en el piso.
punteada(d, [(232, 702), (268, 882), (1360, 915)], SOL)
d = caja((300, 935), ['Borde de la sombra del edificio:', 'llega a ~8,8 m del frente'], SOL)
d = caja((290, 680), ['Explanada a la sombra:', 'casi no ilumina'], (200, 210, 230))
# Calle al sol: refleja luz cálida hacia el cartel. Cielo: luz fría desde arriba.
for a0, a1 in [((760, 1005), (660, 450)), ((1110, 1005), (880, 450))]:
    flecha(d, a0, a1, CALIDO, 5, 20)
d = caja((20, 905), ['Calle y vereda al sol:', 'reflejan luz cálida', 'hacia el cartel (de abajo)'], CALIDO)
for a0, a1 in [((440, 95), (450, 228)), ((560, 95), (545, 228))]:
    flecha(d, a0, a1, AZUL, 5, 20)
d = caja((1340, 60), ['Cielo azul: luz fría de arriba'], AZUL, ancla='ra')

# --- Corte lateral (abajo) ---
y0 = HF + 615                       # nivel del piso en el dibujo
X0, M = 330, 55                     # frente del edificio y px por metro
H_TOP, H_LOGO, D_SOMBRA = 6.2, 4.2, 8.8
d.text((24, HF + 18), 'Corte de costado: por qué el cartel no tira una sombra con dirección', font=b30, fill=(30, 34, 44))
# Piso: a la sombra hasta 8,8 m, al sol después.
xs = X0 + D_SOMBRA * M
d.rectangle((0, y0, xs, y0 + 26), fill=SOMBRA)
d.rectangle((xs, y0, W, y0 + 26), fill=(222, 210, 180))
d.text((X0 + 20, y0 + 32), 'a la sombra del edificio (0 a 8,8 m)', font=f20, fill=(60, 66, 80))
d.text((xs + 14, y0 + 32), 'calle al sol', font=f20, fill=(150, 110, 40))
# Rayos de sol a 35°: el primero roza el borde de arriba del frente y cae a los 8,8 m; los demás, más lejos.
t = np.tan(np.radians(35))
for k in range(3):
    xb = xs + k * 2.2 * M
    xa = 110 + k * 2.2 * M
    flecha(d, (xa, y0 - (xb - xa) * t), (xb, y0), (236, 196, 60), 3, 16)
d.ellipse((50, y0 - (xs - 110) * t - 70, 110, y0 - (xs - 110) * t - 10), fill=SOL, outline=(200, 150, 0), width=3)
# Edificio y cartel.
d.rectangle((60, y0 - H_TOP * M, X0, y0), fill=(150, 156, 168))
d.rectangle((X0 - 8, y0 - H_TOP * M, X0, y0 - 2.4 * M), fill=(96, 112, 140))
yl = y0 - H_LOGO * M
d.rectangle((X0, yl - 18, X0 + 10, yl + 18), fill=(240, 240, 236), outline=(60, 60, 60))
d.text((X0 - 225, yl - 14), 'letras a 4,2 m', font=b24, fill=(255, 255, 255))
# Luz que recibe el cartel: cielo de arriba y calle al sol de abajo, casi parejo.
for ang in [75, 55, 35]:
    a = np.radians(ang); L = 170
    flecha(d, (X0 + 20 + L * np.cos(a), yl - L * np.sin(a)), (X0 + 20, yl - 6), (70, 150, 235), 4, 16)
for x_piso in [D_SOMBRA + .5, D_SOMBRA + 3.0]:
    flecha(d, (X0 + x_piso * M, y0 - 4), (X0 + 22, yl + 8), (230, 140, 50), 4, 16)
# Referencias (arriba a la derecha, donde no pasan los rayos).
y = HF + 120
for col, s in [((70, 150, 235), 'cielo: luz fría de arriba'),
               ((230, 140, 50), 'calle al sol: luz cálida de abajo'),
               (None, '(el doble de clara que el cielo)'),
               ((236, 196, 60), 'sol: pasa por encima del frente;'),
               (None, 'al cartel no le llega')]:
    if col:
        d.line([(870, y + 13), (910, y + 13)], fill=col, width=5)
    d.text((922, y), s, font=f20, fill=(30, 34, 44)); y += 32
# Conclusiones.
txt = ['Al cartel le llega luz grande y blanda desde arriba y desde abajo, nunca sol directo. Por eso:',
       '·  cada letra tira una sombra suave, casi centrada detrás (apenas más cargada hacia abajo);',
       '·  los cantos de abajo reciben menos luz que los de costado;',
       '·  el caño pulido refleja el cielo (azulado) y, abajo, un filo cálido de la calle;',
       '·  de día el neón casi no hace halo: hay demasiada luz alrededor.']
y = y0 + 70
for i, s in enumerate(txt):
    d.text((24, y), s, font=b24 if i == 0 else f24, fill=(30, 34, 44)); y += 38 if i == 0 else 32
img.save(salida, quality=90)
print('ok', salida)
