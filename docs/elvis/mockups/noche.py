# Pasa la foto de día (ya limpia y agrandada) a una escena de noche, para el mockup nocturno de la fachada.
#  - El cielo (y lo que se ve de cielo por los agujeros de la chapa) pasa a azul noche, más claro hacia el horizonte.
#  - Todo lo demás se oscurece con el tinte azulado de la noche (luz de luna / ciudad, muy baja).
#  - El salón queda iluminado por dentro: vidrieras y portón con luz cálida (desaparecen los reflejos de la
#    calle que tiene la foto de día) y esa luz cae sobre la vereda.
#  - Antes se le saca el sol a la foto: todo lo que de día estaba al sol (vereda, calle, árboles, techos) se
#    lleva a como se vería a la sombra, así de noche no quedan las sombras de los postes ni el borde de la
#    sombra del edificio sobre la calle.
# La luz del cartel (neón, ELVIS, halo de AUTOMOTORES y lo que ilumina sobre la explanada) se suma después,
# en armar-fachada.py.
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

# Vidrieras y portón, en px de la foto original (680x510): izquierda, entrada, portón abierto.
VIDRIERAS = [(236, 242, 320, 320), (333, 242, 421, 322), (433, 238, 527, 326)]
HORIZONTE = 250          # y (foto original) donde el cielo se pierde detrás de los edificios
PISO = 330               # y (foto original) desde donde empieza el piso (vereda, explanada, calle)
# Colores medidos en la foto (sRGB) de un mismo piso: al sol, a la sombra del edificio y a la sombra angosta de
# un poste (ahí el poste tapa además parte del cielo: queda algo más oscura).
PISO_SOL, PISO_SOMBRA, PISO_POSTE = (223, 214, 192), (70, 89, 119), (61, 74, 90)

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

def _lin(c):
    return np.where(c <= .04045, c / 12.92, ((np.clip(c, 0, 1) + .055) / 1.055) ** 2.4)

def _srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)

def _box(a, r):
    """Promedio en una ventana de (2r+1) x (2r+1) px, en float (sin pasar por 8 bits)."""
    r = int(r); p = np.pad(a.astype(np.float64), ((r + 1, r), (r + 1, r)), mode='edge').cumsum(0).cumsum(1)
    n = 2 * r + 1
    return ((p[n:, n:] - p[:-n, n:] - p[n:, :-n] + p[:-n, :-n]) / n ** 2).astype(np.float32)

def sin_sol(day, K):
    """La foto como si nada estuviera al sol (todo a la sombra del edificio), para pasarla a noche.
    Cuánto sol le da a cada punto se calcula por el color: la luz del sol es cálida y la de la sombra (cielo)
    azul, y la proporción rojo/azul no depende de si el piso es claro u oscuro. Así las penumbras se corrigen
    parejo y no quedan bordes. Para lo que no es gris (cordón amarillo, árboles, techos de tejas) se usa
    "cálido y claro". Las sombras angostas de los postes, que quedan más oscuras que la sombra del edificio,
    se levantan a ese nivel. Las vidrieras no se tocan (de noche se reemplazan por el salón iluminado)."""
    H, W = day.shape[:2]
    lin = _lin(day)
    sun, shade = _lin(np.array(PISO_SOL) / 255), _lin(np.array(PISO_SOMBRA) / 255)
    add = sun - shade
    q = lin[..., 0] / np.maximum(lin[..., 2], 1e-4)
    den = q * add[2] - add[0]
    m_c = np.clip((shade[0] - q * shade[2]) / np.where(np.abs(den) < 1e-4, -1e-4, den), 0, 1)
    mx, mn = day.max(-1), day.min(-1)
    gray = ((mx - mn) / np.maximum(mx, 1e-3) < .55) & (day @ np.array([.3, .59, .11], np.float32) > .12)
    floor = (np.arange(H)[:, None] >= PISO * K)
    lum = day @ np.array([.3, .59, .11], np.float32)
    # La foto agrandada corre el color unos px más allá del borde de la sombra (el brillo, no): junto a un borde,
    # cuánto sol hay se decide por el brillo, entre el del piso al sol y el de la sombra de al lado.
    L = lin @ np.array([.2126, .7152, .0722], np.float32)
    g = (gray * floor).astype(np.float32)
    sun_w, shd_w = g * (m_c > .8), g * (m_c < .1)
    r = 5 * K
    ws, wd = _box(sun_w, r), _box(shd_w, r)
    Lu, Ls = _box(L * sun_w, r) / np.maximum(ws, 1e-6), _box(L * shd_w, r) / np.maximum(wd, 1e-6)
    near = np.clip(np.minimum(ws, wd) / .08, 0, 1) * g * (Lu > Ls * 2)
    m_l = np.clip((L - Ls) / np.maximum(Lu - Ls, 1e-4), 0, 1)
    m_c = m_c * (1 - near) + m_l * near
    m_w = np.clip((day[..., 0] - day[..., 2] + .02) / .12, 0, 1) * np.clip((lum - .47) / .2, 0, 1)
    m_w[:int(HORIZONTE * K * .55)] = 0                      # el cielo (y el sol) se tratan aparte
    # En el piso, lo cálido y claro (el cordón amarillo) está al sol solo si el piso gris de alrededor lo está:
    # el cordón pintado es amarillo y claro también a la sombra.
    nb = _blur(m_c * g, 6 * K) / np.maximum(_blur(g, 6 * K), 1e-3)
    m_w = np.where(floor, m_w * np.clip((nb - .2) / .4, 0, 1), m_w)
    m = np.maximum(m_c * gray * floor, m_w)
    win = Image.new('L', (W, H), 0); d = ImageDraw.Draw(win)
    for x0, y0, x1, y1 in VIDRIERAS:
        d.rectangle((x0 * K, y0 * K, x1 * K, y1 * K), fill=255)
    m = m * (1 - _f(win))
    # Las penumbras del sol son angostas (~1 px de la foto): lo que da medio sol por el color es casi siempre un
    # piso muy claro o casi blanco (vereda de la izquierda), donde la medida se satura. Se lo lleva a sol pleno.
    # (Las manchitas de sol que pasan por los agujeros de la chapa sí son medio sol: ahí vale la medida tal cual.)
    mb = np.clip((m - .2) / .4, 0, 1); m = np.maximum(m, mb * mb * (3 - 2 * mb))
    K_sol = sun / shade
    out = lin / (1 + (K_sol - 1) * m[..., None])
    # Sombras angostas (postes) rodeadas de sol: cierre morfológico de la máscara, a la escala de la foto original.
    small = _img(m).resize((W // K, H // K), Image.BOX)
    closed = _f(small.filter(ImageFilter.MaxFilter(41)).filter(ImageFilter.MinFilter(41)).resize((W, H), Image.BICUBIC))
    gap = np.clip((closed - m - .3) / .4, 0, 1) * floor
    # Se las lleva al nivel de lo que las rodea (promedio de afuera / promedio de adentro), conservando la textura.
    def avg(a, w, r):
        num = np.stack([_blur(a[..., c] * w, r) for c in range(3)], -1)
        return num / np.maximum(_blur(w, r), 1e-4)[..., None]
    r = 12 * K
    ratio = avg(out, (1 - gap) * floor, r) / np.maximum(avg(out, gap, r), 1e-4)
    out = out * (1 + (np.clip(ratio, 1, 3) - 1) * gap[..., None])
    # Manchitas de sol que pasan por los agujeros de la chapa (dentro de la sombra del edificio): de noche no
    # existen; se reemplazan por el piso de alrededor (mediana, a la escala de la foto original).
    lw = np.array([.3, .59, .11], np.float32)
    def mediana(a, n, k):
        small = _img(_srgb(a)).resize((W // k, H // k), Image.BOX).filter(ImageFilter.MedianFilter(n))
        return _lin(_f(small.resize((W, H), Image.BICUBIC)))
    med = mediana(out, 7, K)
    spot = np.clip(((out - med) @ lw) / np.maximum(med @ lw, 1e-4) / .25 - .4, 0, 1)   # 10 % a 35 % más claro
    spot *= (day[..., 2] >= day[..., 0]) * floor * (1 - _f(win)) * (1 - np.maximum(m, closed))
    spot = np.clip(_blur(spot, K * .6) * 1.5, 0, 1)[..., None]
    out = out * (1 - spot) + med * spot
    # Bordes de las sombras: la foto agrandada deja una franja de unos pocos px (algo más oscura de un lado y una
    # línea clara justo en el borde); ahí se usa la mediana de alrededor.
    gy, gx = np.gradient(_blur(np.maximum(m, closed * floor), K * .3))
    edge = np.clip(np.hypot(gx, gy) * K * 6 - .3, 0, 1)
    edge = np.clip(_blur(edge, K * 1.2) * 3, 0, 1) * floor
    edge = _blur(edge, K * .5)[..., None]
    med = mediana(out, 9, 2)
    out = out * (1 - edge) + med * edge
    return _srgb(out), m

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
    shade, _ = sin_sol(day, K)
    night = shade ** 1.15 * .13 * np.array([.62, .72, 1.0]) + np.array([.004, .006, .012])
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
    out = out + shade * spill * np.array([1, .88, .68]) * .55
    return out, sky[..., 0], spill[..., 0]

def luz_del_cartel_en_el_piso(shade, K, columnas):
    """Lo que ilumina el cartel (a ~4-8 m de altura) sobre la explanada y la calle. columnas: cuánta luz sale
    del cartel en cada columna de la foto (RGB). Cae con la distancia al frente como una fuente alta
    (h / (h² + d²)^1,5), y se abre hacia los costados a medida que se aleja."""
    H, W = shade.shape[:2]
    y = np.arange(H, dtype=np.float32) / K
    # Distancia al frente de cada fila del piso (cámara medida en la foto: horizonte en y=292, frente a 11,4 m).
    z = 433 / np.maximum(y - 292, 1e-3); d = np.clip(11.4 - z, 0, None)
    hgt = 5.0
    E = np.where(y > 326, hgt / (hgt ** 2 + d ** 2) ** 1.5 * hgt ** 2, 0)
    E = E * np.clip((y - 326) / 4, 0, 1)                      # arranca en el pie del frente
    out = np.zeros_like(shade)
    for r in (40, 110):                                       # cerca, angosto; lejos, abierto
        col = _f(_img(columnas[None].repeat(8, 0)).filter(ImageFilter.GaussianBlur((r * K, 0))))[0]
        out += col[None] * (E[:, None, None] * .5)
    return shade * out

