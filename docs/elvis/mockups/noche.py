# Pasa la foto de día (ya limpia y agrandada) a una escena de noche, para el mockup nocturno de la fachada.
#  - El cielo (y lo que se ve de cielo por los agujeros de la chapa) pasa a azul noche, más claro hacia el horizonte.
#  - Todo lo demás se oscurece con el tinte azulado de la noche (luz de luna / ciudad, muy baja).
#  - El salón queda iluminado por dentro: vidrieras y portón con luz cálida (desaparecen los reflejos de la
#    calle que tiene la foto de día) y esa luz cae sobre la vereda.
# La luz del cartel (neón, ELVIS, halo de AUTOMOTORES) se suma después, en armar-fachada.py.
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

# Vidrieras y portón, en px de la foto original (680x510): izquierda, entrada, portón abierto.
VIDRIERAS = [(236, 242, 320, 320), (333, 242, 421, 322), (433, 238, 527, 326)]
HORIZONTE = 250          # y (foto original) donde el cielo se pierde detrás de los edificios

def _f(img):
    return np.asarray(img).astype(np.float32) / 255

def _img(a):
    return Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype(np.uint8))

def _blur(a, r):
    return _f(_img(a).filter(ImageFilter.GaussianBlur(r)))

def mascara_cielo(day, K):
    """Cielo (azul o muy claro: el sol) por encima de los edificios, a la escala K."""
    H, W = day.shape[:2]
    lum = day @ np.array([.3, .59, .11], np.float32)
    sky = ((day[..., 2] - day[..., 0] > .10) & (lum > .35)) | (lum > .85)
    sky &= (np.arange(H)[:, None] < HORIZONTE * K)
    m = _img(sky.astype(np.float32)).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(K * .5))
    return _f(m)

def de_noche(day, K, sky=None):
    """day: foto de día (float 0..1, a la escala K); sky: máscara de cielo (si no, se calcula).
    Devuelve (noche, máscara de cielo, luz de las vidrieras)."""
    H, W = day.shape[:2]
    yy = np.arange(H, dtype=np.float32)[:, None, None] / (HORIZONTE * K)
    # Cielo: azul noche, más claro y algo cálido cerca del horizonte (luz de la ciudad).
    sky_col = (np.array([5, 9, 24]) * (1 - yy) + np.array([30, 34, 60]) * yy) / 255
    sky_col = np.broadcast_to(np.clip(sky_col, 0, 1), day.shape)
    sky = (mascara_cielo(day, K) if sky is None else sky)[..., None]
    # Resto: poca luz, fría. Se conservan las formas (gamma) pero sin el sol.
    night = day ** 1.15 * .13 * np.array([.62, .72, 1.0]) + np.array([.004, .006, .012])
    out = night * (1 - sky) + sky_col * sky
    # Salón encendido: dentro de las vidrieras la imagen de día pierde sus reflejos de la calle (se oscurece
    # y se entibia) y las luces del techo brillan.
    win = Image.new('L', (W, H), 0); d = ImageDraw.Draw(win)
    for x0, y0, x1, y1 in VIDRIERAS:
        d.rectangle((x0 * K, y0 * K, x1 * K, y1 * K), fill=255)
    win = _f(win.filter(ImageFilter.GaussianBlur(K * .7)))[..., None]
    lum = day @ np.array([.3, .59, .11], np.float32)
    lamps = np.clip((lum - .72) / .2, 0, 1)[..., None] * win
    inside = day ** 1.25 * .62 * np.array([1.0, .90, .74]) + lamps * np.array([1, .97, .9]) * .5
    out = out * (1 - win) + inside * win
    # Luz de las vidrieras sobre la vereda (y algo sobre los marcos): manchas suaves que se abren hacia abajo.
    floor = Image.new('L', (W, H), 0); d = ImageDraw.Draw(floor)
    for x0, y0, x1, y1 in VIDRIERAS:
        d.polygon([(x0 * K, y1 * K), (x1 * K, y1 * K), ((x1 + 25) * K, (y1 + 70) * K), ((x0 - 25) * K, (y1 + 70) * K)], fill=255)
    fl = _f(floor.filter(ImageFilter.GaussianBlur(K * 14)))
    fall = np.clip(1 - (np.arange(H)[:, None] / K - 322) / 90, 0, 1)
    spill = (fl * fall)[..., None] * (1 - win)
    out = out + day * spill * np.array([1, .88, .68]) * .55
    return out, sky[..., 0], spill[..., 0]
