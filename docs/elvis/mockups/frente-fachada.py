#!/usr/bin/env python3
# Vista de frente de la fachada de Elvis Automotores.
#
# 1. Endereza la foto: lleva el cartel a un rectángulo de 2,835:1 (su proporción real). Es lo mismo que
#    girar la cámara para que mire de frente al negocio, así que verticales y horizontales quedan derechas.
# 2. En esa vista corrige lo marcado: la unión pared/cielo, la columna vieja de la esquina y la base de la
#    pared nueva, además de manchas en el borde del cartel, basura en la vereda y el sol en el asfalto.
# 3. Recorta centrado en el negocio.
#
# Uso: python3 frente-fachada.py <fachada-logo-limpia.jpg> <fachada-logo.jpg> <salida.jpg>
import sys
import numpy as np
import cv2
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter, binary_dilation, median_filter

Q = np.float32([(520, 397.2), (2133.2, 317.2), (2193.2, 900), (473.2, 926.8)])  # cartel en la foto 2720x2040
PW = 1900
PH = PW / 2.835
OX, OY, CW, CH = 500, 400, 2800, 2150      # lienzo: el cartel cae en x 500..2400, y 400..1070
RECORTE = (357, 310, 2547, 1770)            # x0, y0, x1, y1 (3:2, cartel centrado)

# Bordes visibles del cartel en el lienzo (medidos)
CART_IZQ = 497      # primera columna del cartel
CART_INF = 1074     # primera fila de pared bajo el cartel
JAMBA = 611         # borde izquierdo del hueco de la primera puerta
PUERTA_SUP = 1216   # arriba de esta fila no hay puertas
BASE = 1480         # fin de la pared, empieza el zócalo
PISO = 1503         # línea de contacto; la vereda (explanada) empieza abajo

rng = np.random.default_rng(7)


def rectificar(ruta):
    src = np.asarray(Image.open(ruta).convert('RGB'))
    ss = 2
    R = np.float32([((0 + OX) * ss, (0 + OY) * ss), ((PW + OX) * ss, (0 + OY) * ss),
                    ((PW + OX) * ss, (PH + OY) * ss), ((0 + OX) * ss, (PH + OY) * ss)])
    H = cv2.getPerspectiveTransform(Q, R)
    big = cv2.warpPerspective(src, H, (CW * ss, CH * ss), flags=cv2.INTER_LANCZOS4,
                              borderMode=cv2.BORDER_REPLICATE)
    return cv2.resize(big, (CW, CH), interpolation=cv2.INTER_AREA).astype(np.float64)


def textura(h, w, fuente, t=64):
    """Grano de pared: recortes al azar de 'fuente' (media 0) solapados con ventanas de Hann."""
    fh, fw, c = fuente.shape
    paso = t // 2
    H, W = h + 2 * t, w + 2 * t
    acc = np.zeros((H, W, c))
    p2 = np.zeros((H, W, 1))
    win = np.outer(np.hanning(t), np.hanning(t))[..., None]
    for y in range(0, H - t + 1, paso):
        for x in range(0, W - t + 1, paso):
            sy = rng.integers(0, fh - t + 1)
            sx = rng.integers(0, fw - t + 1)
            p = fuente[sy:sy + t, sx:sx + t]
            if rng.random() < 0.5:
                p = p[:, ::-1]
            if rng.random() < 0.5:
                p = p[::-1]
            acc[y:y + t, x:x + t] += p * win
            p2[y:y + t, x:x + t] += win ** 2
    out = acc / np.sqrt(np.maximum(p2, 1e-6))
    return out[t:t + h, t:t + w]


def rampa(n0, n1, v):
    """0 antes de n0, 1 después de n1, lineal en el medio."""
    return np.clip((v - n0) / float(n1 - n0), 0, 1)


def main(ruta_limpia, ruta_original, salida, lienzo=None):
    A = rectificar(ruta_limpia)
    O = rectificar(ruta_original)
    yy, xx = np.mgrid[0:CH, 0:CW]

    # ---------- textura real de la pared del negocio (sobre las puertas) ----------
    reg = A[CART_INF:1222, 640:1060]
    hp = reg - gaussian_filter(reg, (8, 8, 0))
    fuente = hp[1116 - CART_INF:1212 - CART_INF, 15:400]
    s = fuente.std(axis=(0, 1))
    fuente = np.clip(fuente, -2.5 * s, 2.5 * s)

    # ---------- color de la pared por fila (es plana y está de frente: no cambia con x) ----------
    esq = np.median(A[:, 616:652], axis=1)                         # pared real junto a la esquina
    entre = np.median(np.concatenate([A[:, 735:768], A[:, 812:876]], 1), axis=1)  # entre puertas
    off = esq[1180:1215].mean(0) - entre[1180:1215].mean(0)        # la esquina es algo más clara
    perfil = esq.copy()
    w = rampa(1185, 1215, np.arange(CH))[:, None]
    perfil = perfil * (1 - w) + (entre + off) * w
    abajo = entre[1330:1360].mean(0) + off
    perfil[1360:] = abajo
    perfil[:CART_INF + 4] = perfil[CART_INF + 4]                   # sin la sombra del borde del cartel
    perfil = gaussian_filter(perfil, (3, 0), mode='nearest')

    # ---------- pared nueva (izquierda) + esquina ----------
    alto = BASE + 4 - CART_INF
    pared = perfil[CART_INF:BASE + 4][:, None, :] + textura(alto, 640, fuente)
    # máscara: todo a la izquierda de la jamba; arriba de las puertas, hasta x 634 con fundido 622..634
    m = np.zeros((CH, CW))
    filas = slice(CART_INF, BASE + 4)
    mx = np.zeros((alto, 640))
    ys = np.arange(CART_INF, BASE + 4)[:, None]
    xs = np.arange(640)[None, :]
    arriba = 1 - rampa(622, 634, xs)                                # zona sin puertas
    jamba = 1 - rampa(JAMBA - 1, JAMBA + 1, xs)                     # zona de puertas
    wv = rampa(PUERTA_SUP - 6, PUERTA_SUP, ys)
    mx = arriba * (1 - wv) + jamba * wv
    # bajo el cartel (x >= 497) las 3 primeras filas son la sombra real del borde del cartel: se respetan
    bajo_cartel = (xs >= CART_IZQ)
    mx = np.where(bajo_cartel, mx * rampa(CART_INF + 1, CART_INF + 4, ys), mx)
    m[filas, :640] = mx
    A[filas, :640] = A[filas, :640] * (1 - mx[..., None]) + pared * mx[..., None]

    # lámpara de la esquina: es del negocio, se conserva tal cual
    caja = (slice(1099, 1117), slice(597, 619))
    dif = O[caja].mean(2) - perfil[1099:1117].mean(1)[:, None]
    ml = binary_dilation((dif > 25) | (dif < -8), iterations=1).astype(float)   # foco blanco y su soporte
    ml = gaussian_filter(ml, 0.7)
    A[caja] = A[caja] * (1 - ml[..., None]) + O[caja] * ml[..., None]

    # ---------- cielo y borde superior de la pared nueva (recto, a la altura del borde del cartel) ----------
    y0, y1, xa = 880, 1056, CART_IZQ - 6
    sy, sx = np.mgrid[y0:y1:2, 4:xa:3]
    X = np.stack([np.ones(sy.size), sx.ravel(), sy.ravel(), sx.ravel() ** 2, sx.ravel() * sy.ravel(),
                  sy.ravel() ** 2], 1) / np.array([1, 1e3, 1e3, 1e6, 1e6, 1e6])
    cy, cx = np.mgrid[1030:CART_INF + 1, 0:CART_IZQ]
    Xc = np.stack([np.ones(cy.size), cx.ravel(), cy.ravel(), cx.ravel() ** 2, cx.ravel() * cy.ravel(),
                   cy.ravel() ** 2], 1) / np.array([1, 1e3, 1e3, 1e6, 1e6, 1e6])
    cielo = np.zeros(cy.shape + (3,))
    for c in range(3):
        coef, *_ = np.linalg.lstsq(X, A[sy, sx, c].ravel(), rcond=None)
        cielo[..., c] = (Xc @ coef).reshape(cy.shape)
    cielo += rng.normal(0, 0.6, cielo.shape)
    zona = A[1030:CART_INF + 1, 0:CART_IZQ]
    wc = rampa(1044, 1056, cy)[..., None]
    nuevo = zona * (1 - wc) + cielo * wc
    # la columna pegada al cartel es mitad cielo, mitad chapa
    borde = A[1030:CART_INF + 1, CART_IZQ:CART_IZQ + 1]
    nuevo[:, -1:] = nuevo[:, -1:] * (1 - 0.5 * wc[:, -1:]) + borde * 0.5 * wc[:, -1:]
    # última fila: transición suave hacia la pared (borde nítido pero no recortado)
    pared_fila = A[CART_INF + 1, 0:CART_IZQ]
    nuevo[-1] = 0.3 * nuevo[-1] + 0.7 * pared_fila
    A[1030:CART_INF + 1, 0:CART_IZQ] = nuevo

    # ---------- manchas del árbol en el borde inferior izquierdo del cartel ----------
    P = A[1000:1072, CART_IZQ:CART_IZQ + 40]
    mancha = (P[..., 2] - P[..., 0]) < 28
    mancha = binary_dilation(mancha, iterations=3)
    wm = gaussian_filter(mancha.astype(float), 1.2)
    fuente_c = A[900:972, CART_IZQ:CART_IZQ + 40]
    A[1000:1072, CART_IZQ:CART_IZQ + 40] = P * (1 - wm[..., None]) + fuente_c * wm[..., None]

    # ---------- base de la pared nueva: zócalo oscuro, del mismo tono que el frente del escalón ----------
    zoc = np.median(A[1489:1500, 640:700].reshape(-1, 3), axis=0)
    alto_z = PISO + 1 - BASE
    tz = textura(alto_z, JAMBA, fuente) * 0.7
    for i, y in enumerate(range(BASE, PISO + 1)):
        a = rampa(BASE - 1, BASE + 2, y)                            # pared -> zócalo (borde de 2 px)
        col = perfil[y] * (1 - a) + zoc * a
        if y >= PISO - 1:
            col = col * 0.85                                        # línea de contacto con el piso
        A[y, :JAMBA] = col + tz[i]

    # ---------- pie de la primera puerta: la limpieza anterior dejó una franja clara sobre la jamba ----------
    # (ahí la foto original ya muestra la jamba y el escalón, no la columna del vecino: se repone)
    y0, y1 = 1362, PISO + 1
    wy = rampa(1362, 1372, np.arange(y0, y1))[:, None, None]
    A[y0:y1, JAMBA:632] = A[y0:y1, JAMBA:632] * (1 - wy) + O[y0:y1, JAMBA:632] * wy
    A[y0:y1, JAMBA - 1] = 0.5 * A[y0:y1, JAMBA - 2] + 0.5 * A[y0:y1, JAMBA]

    # ---------- vereda: el relleno anterior empezaba 8 filas más abajo; se estira para que arranque en PISO+1 ----------
    src_ini, dst_fin = 1512, 1560
    filas_dst = np.arange(PISO + 1, dst_fin)
    filas_src = src_ini + (filas_dst - (PISO + 1)) * (dst_fin - src_ini) / float(dst_fin - (PISO + 1))
    filas_b = np.arange(src_ini - 2, dst_fin + 2)
    bloque = A[src_ini - 2:dst_fin + 2, 0:640]
    estirada = np.empty((len(filas_dst), 640, 3))
    for c in range(3):
        for x in range(640):
            estirada[:, x, c] = np.interp(filas_src, filas_b, bloque[:, x, c])
    wx = (1 - rampa(600, 640, np.arange(640)))[None, :, None]
    A[PISO + 1:dst_fin, 0:640] = A[PISO + 1:dst_fin, 0:640] * (1 - wx) + estirada * wx

    # ---------- vereda: mismo tono de fondo que la parte real (había una franja más clara junto a la esquina) ----------
    y0, y1 = PISO + 1, 1708
    reg = A[y0:y1, 0:1100]
    lp = gaussian_filter(reg, (6, 25, 0))
    meta = lp[:, 720:1000].mean(1)[:, None, :]
    wx = (1 - rampa(640, 720, np.arange(1100)))[None, :, None]
    A[y0:y1, 0:1100] = reg + (meta - lp) * wx

    # ---------- basura en la vereda y el escalón: se tapa con la misma fila unos píxeles al costado ----------
    def tapar(x0, y0, x1, y1, dx, umbral=12, crecer=4):
        sub = A[y0:y1, x0:x1]
        L = np.clip(sub.mean(2), 0, 255).astype(np.uint8)
        fondo = cv2.medianBlur(L, 15).astype(float)
        md = np.abs(L - fondo) > umbral
        md = binary_dilation(md, iterations=crecer)
        w = gaussian_filter(md.astype(float), 1.5)[..., None]
        A[y0:y1, x0:x1] = sub * (1 - w) + A[y0:y1, x0 + dx:x1 + dx] * w

    tapar(606, 1592, 700, 1650, 130)
    tapar(640, 1489, 690, 1501, 50, umbral=10, crecer=2)
    tapar(2025, 1676, 2056, 1700, -45)

    # mancha negra sobre el cordón
    sub = A[1724:1744, 1352:1382]
    L = sub.mean(2)
    fondo = np.median(A[1724:1744, 1320:1414], axis=1)[:, None, :]
    md = binary_dilation((fondo.mean(2) - L) > 25, iterations=2)
    w = gaussian_filter(md.astype(float), 1.0)[..., None]
    A[1724:1744, 1352:1382] = sub * (1 - w) + (fondo + rng.normal(0, 1.5, sub.shape)) * w

    # ---------- asfalto: el sol a la izquierda ya no tiene sentido con la pared nueva -> sombra ----------
    ya, yb = 1735, RECORTE[3] + 4
    dx = 900
    dest = A[ya:yb, 0:900].copy()
    src = A[ya:yb, dx:dx + 900]
    wx = (1 - rampa(860, 900, np.arange(900)))[None, :, None]
    A[ya:yb, 0:900] = dest * (1 - wx) + src * wx
    # puntitos y manchas de sol en la franja de asfalto que entra en el recorte
    ya = 1741
    reg = A[ya:yb, 300:2600]
    fondo = median_filter(reg, size=(1, 41, 1))
    md = (reg.mean(2) - fondo.mean(2)) > 9
    md = binary_dilation(md, iterations=2)
    w = gaussian_filter(md.astype(float), 1.0)[..., None]
    reg = reg * (1 - w) + (fondo + rng.normal(0, 1.0, reg.shape)) * w
    reg = reg + (gaussian_filter(reg, (2, 300, 0)) - gaussian_filter(reg, (2, 60, 0))) * 0.8
    A[ya:yb, 300:2600] = reg

    x0, y0, x1, y1 = RECORTE
    out = Image.fromarray(np.clip(A[y0:y1, x0:x1], 0, 255).astype(np.uint8))
    # enderezar estira un poco la foto (hasta 1,27x a la izquierda): un enfoque suave le devuelve la nitidez
    out = out.filter(ImageFilter.UnsharpMask(radius=1.2, percent=40, threshold=2))
    out.save(salida, quality=95, subsampling=0)
    if lienzo:
        Image.fromarray(np.clip(A, 0, 255).astype(np.uint8)).save(lienzo)


if __name__ == '__main__':
    main(*sys.argv[1:5])
