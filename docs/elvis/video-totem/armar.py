# Arma el video final: subtítulos, marco de celular, voz y transiciones.
import json, os, subprocess, textwrap, wave
from PIL import Image, ImageDraw, ImageFont, ImageFilter

D = os.path.dirname(os.path.abspath(__file__))
FPS = 25
W, H = 1920, 1080
G = json.load(open(f'{D}/guion.json'))
FONT_B = '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf'
FONT_X = '/usr/share/fonts/opentype/inter/Inter-Bold.otf'
os.makedirs(f'{D}/out', exist_ok=True)
LEAD = 0.35                    # la voz empieza un poco después del corte
FADE_IN = {'00-aviso','01-portada','08-sistemas','09-cierre'}
FADE_OUT = {'01-portada','07-sonidos','09-cierre'}
NO_SPEED = {'00-aviso', '01-portada', '07-sonidos', '08-sistemas', '09-cierre'}
NO_CAPTION = {'11-cierre'}

def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode: print(r.stderr[-3000:]); raise SystemExit(1)

def caption_png(s, path):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    im.save(path); return  # sin subtítulos
    f = ImageFont.truetype(FONT_B, 40); fl = ImageFont.truetype(FONT_X, 22)
    lines = textwrap.wrap(s['caption'], 70)
    lh = 54; box_h = len(lines) * lh + 44 + (40 if s['label'] else 0)
    # franja oscura con degradé para que se lea sobre cualquier pantalla
    grad = Image.new('L', (1, box_h + 120))
    for y in range(box_h + 120): grad.putpixel((0, y), int(225 * min(1, y / 120)))
    band = Image.new('RGBA', (W, box_h + 120), (6, 6, 8, 255)); band.putalpha(grad.resize((W, box_h + 120)))
    im.alpha_composite(band, (0, H - box_h - 120))
    d = ImageDraw.Draw(im)
    y = H - box_h + 8
    if s['label']:
        tw = d.textlength(s['label'], font=fl)
        d.rounded_rectangle((W / 2 - tw / 2 - 16, y - 4, W / 2 + tw / 2 + 16, y + 30), 8, fill=(255, 225, 77, 255))
        d.text((W / 2, y + 13), s['label'], font=fl, fill=(17, 17, 17, 255), anchor='mm'); y += 46
    for ln in lines:
        d.text((W / 2 + 2, y + 2 + lh / 2), ln, font=f, fill=(0, 0, 0, 200), anchor='mm')
        d.text((W / 2, y + lh / 2), ln, font=f, fill=(255, 255, 255, 255), anchor='mm'); y += lh
    im.save(path)

def phone_assets():
    # fondo con un celular dibujado; la pantalla se pega encima
    bg = Image.new('RGB', (W, H), (8, 8, 10)); d = ImageDraw.Draw(bg)
    for r in range(900, 0, -12):
        c = int(8 + 20 * (1 - r / 900)); d.ellipse((W / 2 - r * 1.4, 470 - r, W / 2 + r * 1.4, 470 + r), fill=(c, c, c + 3))
    sw, sh = 330, 714; x0, y0 = (W - sw) // 2, 36
    sh_img = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ds = ImageDraw.Draw(sh_img)
    ds.rounded_rectangle((x0 - 18, y0 - 14, x0 + sw + 18, y0 + sh + 14), 64, fill=(0, 0, 0, 180))
    sh_img = sh_img.filter(ImageFilter.GaussianBlur(24)); bg = bg.convert('RGBA'); bg.alpha_composite(sh_img)
    d = ImageDraw.Draw(bg)
    d.rounded_rectangle((x0 - 16, y0 - 16, x0 + sw + 16, y0 + sh + 16), 62, fill=(22, 22, 24, 255), outline=(90, 90, 96, 255), width=3)
    bg.convert('RGB').save(f'{D}/out/celular-fondo.png')
    m = Image.new('L', (sw, sh), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, sw - 1, sh - 1), 48, fill=255)
    m.save(f'{D}/out/celular-mascara.png')
    return sw, sh, x0, y0

def wav_len(p):
    w = wave.open(p); return w.getnframes() / w.getframerate()

sw, sh, px, py = phone_assets()
parts = []
for s in G:
    sid = s['id']; frames = f'{D}/frames/{sid}'; n = len(os.listdir(frames))
    vdur = n / FPS; adur = wav_len(f'{D}/audio/{sid}.wav')
    want = LEAD + adur + 0.4
    speed = 1.0
    if sid not in NO_SPEED and vdur > want + 0.2: speed = min(vdur / want, 1.8)
    vdur = vdur / speed
    total = max(vdur, want)
    cap = f'{D}/out/sub-{sid}.png'; caption_png(s, cap)
    out = f'{D}/out/{sid}.mp4'
    pad = total - vdur
    if sid == '06-celular':
        vin = ['-framerate', str(FPS), '-i', f'{frames}/f%05d.jpg', '-loop', '1', '-i', f'{D}/out/celular-fondo.png', '-loop', '1', '-i', f'{D}/out/celular-mascara.png']
        base = (f'[0:v]scale={sw}:{sh},format=rgba[ph];[2:v]format=gray,scale={sw}:{sh}[mk];[ph][mk]alphamerge[phm];'
                f'[1:v][phm]overlay={px}:{py}:shortest=1,tpad=stop_mode=clone:stop_duration={pad:.3f}[v0]')
        ci = 3
    else:
        vin = ['-framerate', str(FPS), '-i', f'{frames}/f%05d.jpg']
        base = f'[0:v]setpts=PTS/{speed:.4f},fps={FPS},scale={W}:{H},tpad=stop_mode=clone:stop_duration={pad:.3f}[v0]'
        ci = 1
    vin += ['-loop', '1', '-t', f'{total:.3f}', '-i', cap, '-i', f'{D}/audio/{sid}.wav']
    ai = ci + 1
    cap_f = f'[{ci}:v]format=rgba,fade=t=in:st=0.15:d=0.35:alpha=1,fade=t=out:st={total - 0.4:.3f}:d=0.3:alpha=1[c]'
    fx = []
    if sid in FADE_IN: fx.append('fade=t=in:st=0:d=0.45')
    if sid in FADE_OUT: fx.append(f'fade=t=out:st={total - 0.45:.3f}:d=0.45')
    vchain = f'[v0][c]overlay=0:0:shortest=1' + (',' + ','.join(fx) if fx else '') + ',format=yuv420p[v]'
    achain = f'[{ai}:a]adelay={int(LEAD * 1000)}:all=1,apad,atrim=0:{total:.3f},aresample=48000[a]'
    run(['ffmpeg', '-y', '-v', 'error', *vin, '-filter_complex', ';'.join([base, cap_f, vchain, achain]),
         '-map', '[v]', '-map', '[a]', '-t', f'{total:.3f}', '-r', str(FPS), '-c:v', 'libx264', '-preset', 'slow', '-crf', '18',
         '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', out])
    parts.append(out); print(f'{sid}: x{speed:.2f} video {vdur:.1f}s, voz {adur:.1f}s -> {total:.1f}s')

with open(f'{D}/out/lista.txt', 'w') as fh:
    for p in parts: fh.write(f"file '{p}'\n")
final = f'{D}/out/totem-de-bienvenida.mp4'
run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', f'{D}/out/lista.txt', '-c', 'copy', f'{D}/out/sin-musica.mp4'])
dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f'{D}/out/sin-musica.mp4'], capture_output=True, text=True).stdout)
# Música de fondo: baja, se agacha cuando habla la voz, entra y sale con fundido.
mix = (f'[1:a]aresample=48000,volume=0.16,afade=t=in:st=0:d=1.5,afade=t=out:st={dur - 2.5:.2f}:d=2.5,atrim=0:{dur:.2f}[m];'
       f'[0:a]asplit[v1][v2];[m][v2]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=350[md];'
       f'[v1][md]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-16:TP=-1.5:LRA=11[a]')
run(['ffmpeg', '-y', '-v', 'error', '-i', f'{D}/out/sin-musica.mp4', '-stream_loop', '-1', '-i', f'{D}/snd/musica.wav',
     '-filter_complex', mix, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', final])
print('LISTO', final)
