# Superresolución x4 de la foto con Real-ESRGAN (red RRDBNet), en CPU. Reconstruye detalle al agrandar
# (bordes, postes, vidriera, vereda) en vez de dejarlo borroso. No sirve para la chapa perforada (borra los
# agujeros): eso lo resuelve chapa.py.
# Pesos (67 MB, no se guardan en el repo):
#   https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth
# Requiere torch (pip install torch --index-url https://download.pytorch.org/whl/cpu).
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from PIL import Image
class RDB(nn.Module):
    def __init__(s, nf=64, gc=32):
        super().__init__()
        s.conv1 = nn.Conv2d(nf, gc, 3, 1, 1); s.conv2 = nn.Conv2d(nf + gc, gc, 3, 1, 1)
        s.conv3 = nn.Conv2d(nf + 2 * gc, gc, 3, 1, 1); s.conv4 = nn.Conv2d(nf + 3 * gc, gc, 3, 1, 1)
        s.conv5 = nn.Conv2d(nf + 4 * gc, nf, 3, 1, 1); s.l = nn.LeakyReLU(.2, True)
    def forward(s, x):
        x1 = s.l(s.conv1(x)); x2 = s.l(s.conv2(torch.cat((x, x1), 1)))
        x3 = s.l(s.conv3(torch.cat((x, x1, x2), 1))); x4 = s.l(s.conv4(torch.cat((x, x1, x2, x3), 1)))
        return s.conv5(torch.cat((x, x1, x2, x3, x4), 1)) * .2 + x

class RRDB(nn.Module):
    def __init__(s, nf):
        super().__init__(); s.rdb1, s.rdb2, s.rdb3 = RDB(nf), RDB(nf), RDB(nf)
    def forward(s, x):
        return s.rdb3(s.rdb2(s.rdb1(x))) * .2 + x

class RRDBNet(nn.Module):
    def __init__(s, nf=64, nb=23):
        super().__init__()
        s.conv_first = nn.Conv2d(3, nf, 3, 1, 1); s.body = nn.Sequential(*[RRDB(nf) for _ in range(nb)])
        s.conv_body = nn.Conv2d(nf, nf, 3, 1, 1); s.conv_up1 = nn.Conv2d(nf, nf, 3, 1, 1)
        s.conv_up2 = nn.Conv2d(nf, nf, 3, 1, 1); s.conv_hr = nn.Conv2d(nf, nf, 3, 1, 1)
        s.conv_last = nn.Conv2d(nf, 3, 3, 1, 1); s.l = nn.LeakyReLU(.2, True)
    def forward(s, x):
        f = s.conv_first(x); f = f + s.conv_body(s.body(f))
        f = s.l(s.conv_up1(F.interpolate(f, scale_factor=2, mode='nearest')))
        f = s.l(s.conv_up2(F.interpolate(f, scale_factor=2, mode='nearest')))
        return s.conv_last(s.l(s.conv_hr(f)))

def agrandar_x4(img, pesos, tile=128, pad=12):
    """img: PIL RGB. Devuelve PIL RGB 4 veces más grande. Se procesa por bloques para no usar mucha memoria."""
    net = RRDBNet(); sd = torch.load(pesos, map_location='cpu'); net.load_state_dict(sd.get('params_ema', sd)); net.eval()
    x = torch.from_numpy(np.asarray(img.convert('RGB')).astype(np.float32) / 255).permute(2, 0, 1)[None]
    _, _, H, W = x.shape; out = torch.zeros(1, 3, H * 4, W * 4)
    with torch.no_grad():
        for y0 in range(0, H, tile):
            for x0 in range(0, W, tile):
                ya, xa = max(y0 - pad, 0), max(x0 - pad, 0); yb, xb = min(y0 + tile + pad, H), min(x0 + tile + pad, W)
                o = net(x[:, :, ya:yb, xa:xb]); h, w = min(tile, H - y0), min(tile, W - x0)
                out[:, :, y0 * 4:(y0 + h) * 4, x0 * 4:(x0 + w) * 4] = o[:, :, (y0 - ya) * 4:(y0 - ya + h) * 4, (x0 - xa) * 4:(x0 - xa + w) * 4]
    return Image.fromarray((out[0].clamp(0, 1).permute(1, 2, 0).numpy() * 255 + .5).astype(np.uint8))
