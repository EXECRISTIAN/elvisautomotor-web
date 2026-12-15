#!/usr/bin/env python3
# Vista de frente (enderezada y recortada igual que fachada-frente.jpg) en dos versiones más:
#  - fachada-frente-con-logo.jpg: el mockup con logo y con los vecinos (árbol, postes, basura);
#  - fachada-frente-sin-logo.jpg: la fachada antes de poner el logo (mismo armado que armar-fachada.py, hasta la foto base).
# Uso: python3 frente-variantes.py <fachada-logo.jpg> <base-sin-logo.png> <carpeta de salida>
import sys, os
import numpy as np
import cv2
from PIL import Image, ImageFilter

Q = np.float32([(520, 397.2), (2133.2, 317.2), (2193.2, 900), (473.2, 926.8)])
PW = 1900
PH = PW / 2.835
OX, OY, CW, CH = 500, 400, 2800, 2150
RECORTE = (357, 310, 2547, 1770)


def rectificar(ruta):
    src = np.asarray(Image.open(ruta).convert('RGB'))
    ss = 2
    R = np.float32([((0 + OX) * ss, (0 + OY) * ss), ((PW + OX) * ss, (0 + OY) * ss),
                    ((PW + OX) * ss, (PH + OY) * ss), ((0 + OX) * ss, (PH + OY) * ss)])
    H = cv2.getPerspectiveTransform(Q, R)
    big = cv2.warpPerspective(src, H, (CW * ss, CH * ss), flags=cv2.INTER_LANCZOS4,
                              borderMode=cv2.BORDER_REPLICATE)
    return cv2.resize(big, (CW, CH), interpolation=cv2.INTER_AREA)


def guardar(A, salida):
    x0, y0, x1, y1 = RECORTE
    out = Image.fromarray(np.clip(A[y0:y1, x0:x1], 0, 255).astype(np.uint8))
    out = out.filter(ImageFilter.UnsharpMask(radius=1.2, percent=40, threshold=2))
    out.save(salida, quality=95, subsampling=0)


if __name__ == '__main__':
    con_logo, sin_logo, carpeta = sys.argv[1:4]
    guardar(rectificar(con_logo).astype(np.float64), os.path.join(carpeta, 'fachada-frente-con-logo.jpg'))
    guardar(rectificar(sin_logo).astype(np.float64), os.path.join(carpeta, 'fachada-frente-sin-logo.jpg'))
