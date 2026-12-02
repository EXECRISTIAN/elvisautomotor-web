# Mockup del logo en la fachada, respetando la perspectiva de la foto.
# Uso: python3 armar-fachada.py <foto fachada> <logo transparente> <salida.jpg>
import sys
import numpy as np
from PIL import Image, ImageChops, ImageEnhance, ImageFilter

foto, logo_path, out = sys.argv[1:4]
SCALE = 2
im = Image.open(foto).convert('RGB').resize((680 * SCALE, 510 * SCALE), Image.LANCZOS)

# Esquinas del panel perforado medidas en la foto (x2): la cámara está abajo y a la derecha,
# mirando hacia arriba (las verticales convergen arriba y el borde superior sube hacia la derecha).
QUAD = [(257, 198), (1072, 158), (1101, 452), (234, 466)]  # sup-izq, sup-der, inf-der, inf-izq

# Espacio "plano" del panel (frente visto de frente).
PW, PH = 2400, 820

def homography(src, dst):
    a = []
    for (x, y), (u, v) in zip(src, dst):
        a.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); a.append([0, 0, 0, x, y, 1, -v * x, -v * y])
    b = [c for p in dst for c in p]
    return np.linalg.solve(np.array(a, float), np.array(b, float))

flat_corners = [(0, 0), (PW, 0), (PW, PH), (0, PH)]
coef = homography(QUAD, flat_corners)  # foto -> plano (lo que pide Image.transform)

# Letras corpóreas: cara, laterales (profundidad) y sombra suave sobre el panel.
logo = Image.open(logo_path).convert('RGBA')
logo = logo.crop(logo.getbbox())
w = int(PW * 0.70)
logo = logo.resize((w, int(logo.height * w / logo.width)), Image.LANCZOS)
x0, y0 = (PW - w) // 2, (PH - logo.height) // 2 + 10
alpha = logo.split()[3]

flat = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
# Sombra de contacto (fachada a la sombra: difusa, corrida hacia abajo).
sh = Image.new('L', (PW, PH), 0); sh.paste(alpha, (x0 + 6, y0 + 16))
sh = sh.filter(ImageFilter.GaussianBlur(10)).point(lambda v: int(v * .55))
flat.alpha_composite(Image.merge('RGBA', (*[Image.new('L', (PW, PH), 0)] * 3, sh)))
# Laterales: chapa oscura, se ven abajo y a la izquierda porque la cámara mira desde abajo a la derecha.
side = Image.new('RGBA', logo.size, (38, 36, 34, 255)); side.putalpha(alpha)
for d in range(1, 15):
    flat.alpha_composite(side, (x0 - d // 3, y0 + d))
# Cara frontal, apenas apagada por estar a la sombra.
face = ImageEnhance.Brightness(ImageEnhance.Color(logo).enhance(.85)).enhance(.92)
flat.alpha_composite(face, (x0, y0))
# Canto de luz finito arriba de cada letra (borde de acrílico).
edge = ImageChops.subtract(alpha, ImageChops.offset(alpha, 0, 2)).point(lambda v: int(v * .35))
hl = Image.new('L', (PW, PH), 0); hl.paste(edge, (x0, y0))
flat.alpha_composite(Image.merge('RGBA', (*[Image.new('L', (PW, PH), 255)] * 3, hl)))
# Brillo tenue del neón LED del AE (de día casi no se nota).
glow = logo.copy(); glow.putalpha(alpha.filter(ImageFilter.GaussianBlur(18)).point(lambda v: int(v * .18)))
flat.alpha_composite(glow, (x0, y0))

warped = flat.transform(im.size, Image.PERSPECTIVE, tuple(coef), Image.BICUBIC)
# Igualar a la foto: un poco de desenfoque y grano.
warped = warped.filter(ImageFilter.GaussianBlur(.7))
res = im.convert('RGBA'); res.alpha_composite(warped)
noise = Image.effect_noise(res.size, 6).convert('RGBA'); noise.putalpha(10)
res.alpha_composite(noise)
res.convert('RGB').save(out, quality=93)
print('ok', out)
