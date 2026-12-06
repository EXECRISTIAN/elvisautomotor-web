# Arma elvis-automotores-tweakmark.zip: una copia estática del sitio público para publicarla en Tweakmark.
#
# Tweakmark sirve archivos, aplica _redirects (formato Netlify), responde _mocks y guarda los POST al sitio
# ("Form submissions"). No ejecuta Next.js, base de datos, login ni server actions. Por eso:
#  - cada página se guarda como HTML y corre en "modo muestra" (window.__ELVIS_OFFLINE__): el inventario,
#    sus filtros, el comparador y el simulador salen de /_offline/datos.json, en el navegador;
#  - los formularios guardan en el navegador y mandan una copia por POST a /api/formularios
#    (window.__ELVIS_FORM_ENDPOINT__): Tweakmark la guarda y el mock responde {"ok": true};
#  - panel, login y cuenta llevan a panel.html ("solo personal") por reglas de _redirects.
#
# Requisitos (ver docs/elvis/DEMO.md):
#   1. Postgres con la base elvis_demo (bash /var/tmp/pgup.sh).
#   2. Compilar con imágenes directas (sin /_next/image) y levantar el sitio:
#        rm -rf .next && ELVIS_STATIC=1 DATABASE_URL=postgresql://postgres:pg@localhost:5433/elvis_demo npx next build
#        ELVIS_STATIC=1 DATABASE_URL=postgresql://postgres:pg@localhost:5433/elvis_demo npx next start -p 3000
#   3. python3 docs/elvis/armar-tweakmark.py [http://localhost:3000] [salida.zip]
import html, json, os, re, shutil, subprocess, sys, tempfile, urllib.error, urllib.parse, urllib.request, zipfile

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000'
OUT = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.path.join(REPO, 'docs/elvis/elvis-automotores-tweakmark.zip'))
WHATSAPP = 'https://wa.me/5491127235886'
MAX_W = 1600

# Páginas públicas: dirección -> archivo.
PAGES = {
    '/': 'index.html', '/inventory': 'inventory.html', '/ofertas': 'ofertas.html', '/financing': 'financing.html',
    '/precalificador': 'precalificador.html', '/trade-in': 'trade-in.html', '/nosotros': 'nosotros.html',
    '/contact': 'contact.html', '/test-drive': 'test-drive.html', '/compare': 'compare.html',
    '/photo-credits': 'photo-credits.html', '/terminos': 'terminos.html',
    '/rey': 'rey.html', '/rey/salon': 'rey/salon.html', '/rey/club': 'rey/club.html',
}
CLUB_SECTIONS = ['sorteo', 'rifa', 'juego', 'subasta', 'ofertas', 'preventa', 'eventos', 'preguntas']
FORM_ENDPOINT = '/api/formularios'

opener = urllib.request.build_opener(type('NoRedirect', (urllib.request.HTTPRedirectHandler,), {'redirect_request': lambda *a, **k: None}))


def get(path, cookie=None, ok404=False):
    req = urllib.request.Request(BASE + path, headers={'Cookie': cookie} if cookie else {})
    try:
        with opener.open(req, timeout=60) as r:
            return r.read().decode('utf-8')
    except urllib.error.HTTPError as e:
        if ok404 and e.code == 404:
            return e.read().decode('utf-8')
        raise SystemExit(f'Error {e.code} en {path} (¿redirige? ¿falta el miembro?)')


def offline_flag(doc, template):
    script = (f"<script>window.__ELVIS_OFFLINE__=true;window.__ELVIS_TEMPLATE__='{template}';"
              f"window.__ELVIS_FORM_ENDPOINT__='{FORM_ENDPOINT}'</script>")
    return doc.replace('<head>', '<head>' + script, 1)


DEMO_JS = """<script>
// Muestra en Tweakmark: aviso cuando un envío llega de verdad a /api/formularios (queda registrado en Tweakmark).
(function(){var f=window.fetch;window.fetch=function(u,o){var p=f.apply(this,arguments);
 if(String(u).indexOf('__EP__')===0&&o&&o.method==='POST')p.then(function(r){if(r.ok)aviso()}).catch(function(){});return p};
 function aviso(){var v=document.getElementById('demo-aviso');if(v)v.remove();var d=document.createElement('div');d.id='demo-aviso';
 d.setAttribute('role','status');
 d.innerHTML='Demo: tu envío quedó registrado. En la web real le llega a Elvis. <a href="__WA__" target="_blank" rel="noopener" style="color:#f6e3a1;text-decoration:underline">Escribir por WhatsApp</a>';
 d.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;background:#111;color:#f2efe8;border:1px solid #c9a24a;padding:12px 18px;border-radius:10px;font:500 14px/1.4 system-ui,sans-serif;max-width:92vw;box-shadow:0 8px 30px rgba(0,0,0,.5)';
 document.body.appendChild(d);setTimeout(function(){d.remove()},7000)}})();
</script>""".replace('__WA__', WHATSAPP).replace('__EP__', FORM_ENDPOINT)


def fix_html(doc):
    # Imágenes: por si quedó algún /_next/image, apuntar directo al archivo.
    def direct(m):
        q = urllib.parse.parse_qs(html.unescape(m.group(0).split('?', 1)[1]))
        return q.get('url', [''])[0]
    doc = re.sub(r'/_next/image\?url=[^"\'\s,)]+', direct, doc)
    return doc.replace('</body>', DEMO_JS + '</body>', 1)


def shell_page(template_doc, title, body_html):
    """Página estática con la barra y el pie del sitio (sin scripts: no necesita hidratarse)."""
    doc = re.sub(r'<script\b[^>]*>.*?</script>', '', template_doc, flags=re.S)
    doc = re.sub(r'<link[^>]+rel="(?:preload|modulepreload)"[^>]+as="script"[^>]*/?>', '', doc)
    doc = re.sub(r'<title>.*?</title>', f'<title>{title} | Elvis Automotores</title>', doc, count=1, flags=re.S)
    doc, n = re.subn(r'(<main\b[^>]*>).*?(</main>)', lambda m: m.group(1) + body_html + m.group(2), doc, count=1, flags=re.S)
    if not n:
        raise SystemExit('No encontré <main> en la página base')
    return doc


BOX = ('<section style="max-width:640px;margin:0 auto;padding:72px 20px 96px;text-align:center">'
       '<p style="letter-spacing:.2em;text-transform:uppercase;font-size:12px;color:#c9a24a;margin:0 0 14px">{kicker}</p>'
       '<h1 style="font-size:clamp(28px,5vw,44px);line-height:1.1;margin:0 0 18px;text-transform:uppercase">{title}</h1>'
       '<p style="font-size:16px;line-height:1.6;opacity:.8;margin:0 0 30px">{text}</p>'
       '<div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:center">{buttons}</div></section>')
BTN = '<a href="{href}" class="sf-btn {cls}" style="min-height:48px;padding:0 22px">{label}</a>'


def box(kicker, title, text, buttons):
    return BOX.format(kicker=kicker, title=title, text=text,
                      buttons=''.join(BTN.format(href=h, cls=c, label=l) for h, l, c in buttons))


def optimize_image(path):
    try:
        from PIL import Image
    except ImportError:
        return
    ext = path.lower().rsplit('.', 1)[-1]
    if ext not in ('jpg', 'jpeg', 'png', 'webp'):
        return
    with Image.open(path) as im:
        if im.width <= MAX_W:
            return
        im = im.resize((MAX_W, round(im.height * MAX_W / im.width)), Image.LANCZOS)
        if ext in ('jpg', 'jpeg'):
            im.convert('RGB').save(path, quality=82, optimize=True, progressive=True)
        else:
            im.save(path, optimize=True)


def main():
    tmp = tempfile.mkdtemp()
    site = os.path.join(tmp, 'sitio')
    os.makedirs(site)

    def write(rel, doc):
        p = os.path.join(site, rel)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        open(p, 'w', encoding='utf-8').write(doc)

    # Datos del inventario para la muestra (mismo formato que la muestra offline).
    q = '{ publicInventoryVehicles(take: 100, orderBy: [{ year: desc }]) { items { id vin stockNumber year make model trim color: exteriorColor fuelType transmission engine isFeatured progressiveOffer mileage price previousPrice usedReport status condition features description images { id imagePath image { url } isPrimary sortOrder } } } }'
    req = urllib.request.Request(BASE + '/api/graphql', data=json.dumps({'query': q}).encode(), headers={'content-type': 'application/json'})
    items = json.load(urllib.request.urlopen(req, timeout=60))['data']['publicInventoryVehicles']['items']
    os.makedirs(os.path.join(site, '_offline'))
    json.dump({'vehicles': items}, open(os.path.join(site, '_offline/datos.json'), 'w'), ensure_ascii=False)

    # Una ficha por auto publicado (los mismos que muestra el inventario).
    ids = [v['id'] for v in items]
    template = ids[0] if ids else ''

    pages = dict(PAGES)
    for vid in ids:
        pages[f'/inventory/{vid}'] = f'inventory/{vid}.html'
    for path, rel in pages.items():
        write(rel, fix_html(offline_flag(get(path), template)))
        print('página', path, '->', rel)

    # Variantes del inventario por "?…" (primera vista ya filtrada; después filtra el navegador).
    # Las combinaciones más usadas: estado, marca y estado + marca (solo las que tienen autos).
    makes = sorted({v['make'] for v in items if v.get('make')})
    combos = {(v.get('condition'), v.get('make')) for v in items if v.get('make')}
    variants = [[('condition', 'new')], [('condition', 'used')]] + [[('make', m)] for m in makes]
    variants += [[('condition', c), ('make', m)] for c, m in sorted(combos) if c in ('new', 'used')]
    variants.sort(key=len, reverse=True)  # las más específicas primero
    rules = []
    for params in variants:
        slug = '_'.join(f"{k}-{re.sub(r'[^a-z0-9]+', '-', v.lower()).strip('-')}" for k, v in params)
        rel = f'q/inventory_{slug}.html'
        write(rel, fix_html(offline_flag(get('/inventory?' + urllib.parse.urlencode(params)), template)))
        cond = '  '.join(f'{k}={urllib.parse.quote(v)}' for k, v in params)
        rules.append(f'/inventory  {cond}  /{rel}  200!')
    print('variantes de inventario:', len(variants))

    # El Club por dentro (vista de miembro), con un usuario de prueba.
    cookie = subprocess.run(['node', os.path.join(REPO, 'docs/elvis/tweakmark-miembro.js'), BASE], capture_output=True, text=True, check=True).stdout.strip()
    member = get('/rey/club', cookie)
    write('rey/club/miembros.html', fix_html(offline_flag(member, template)))
    for s in CLUB_SECTIONS:
        doc = re.sub(r'<a\b[^>]*class="rey-back"[^>]*>', lambda m: m.group(0).replace('href="/rey/club"', 'href="/rey/club/miembros"'), get(f'/rey/club/{s}', cookie))
        write(f'rey/club/{s}.html', fix_html(offline_flag(doc, template)))
        print('club', s)

    # Páginas que en la web real necesitan servidor.
    base_doc = get('/terminos')
    staff = shell_page(base_doc, 'Solo personal', box(
        'Elvis Automotores', 'Esta sección es solo para el personal de Elvis',
        'El panel de administración, el inicio de sesión y la cuenta de clientes funcionan en la web real, con servidor. '
        'En esta muestra no están disponibles.',
        [('/', 'Volver al inicio', 'sf-btn-primary'), (WHATSAPP, 'Escribir por WhatsApp', 'sf-btn-outline')]))
    write('panel.html', staff)
    entrar = shell_page(base_doc, 'El Club de la Corona', box(
        '¿El Club de la Corona?', 'Así se entra al Club',
        'En la web real: 1) creas tu cuenta o inicias sesión, 2) te haces miembro por $ 15.000 al mes con Mercado Pago '
        'y 3) entras al contenido exclusivo. En esta muestra puedes ver directamente cómo lo ve un miembro.',
        [('/rey/club/miembros', 'Ver el Club por dentro', 'sf-btn-primary'), ('/rey/club', 'Volver', 'sf-btn-outline')]))
    write('rey/club/entrar.html', entrar)
    write('rey/club/unirme.html', entrar)
    write('404.html', shell_page(base_doc, 'Página no encontrada', box(
        'Error 404', 'No encontramos esta página',
        'Puede que la dirección haya cambiado o que esta parte no esté incluida en la muestra.',
        [('/', 'Volver al inicio', 'sf-btn-primary'), ('/inventory', 'Ver autos', 'sf-btn-outline')])))

    # Reglas (formato Netlify). Las variantes con "200!" van primero.
    rules += [
        '/_next/image  url=:url  :url  200',
        '/service  /contact  301',
        '/dashboard  /panel.html  200', '/dashboard/*  /panel.html  200',
        '/account  /panel.html  200', '/account/*  /panel.html  200',
        '/signin  /panel.html  200', '/personal  /panel.html  200',
        f'/inventory/*  /inventory/{template}.html  200',
        '/rey/club/*  /rey/club.html  200',
    ]
    open(os.path.join(site, '_redirects'), 'w').write('\n'.join(rules) + '\n')
    print('reglas en _redirects:', len(rules))

    # Mocks: respuesta de éxito para la copia de los formularios.
    os.makedirs(os.path.join(site, '_mocks/POST/api'))
    json.dump({'ok': True}, open(os.path.join(site, '_mocks/POST/api/formularios.json'), 'w'))
    # Datos de la demo también como API de solo lectura (mismo contenido que /_offline/datos.json).
    os.makedirs(os.path.join(site, '_mocks/GET/api'))
    json.dump({'vehicles': items}, open(os.path.join(site, '_mocks/GET/api/inventario.json'), 'w'), ensure_ascii=False)

    # Estilos y scripts compilados (solo lo que corre en el navegador).
    # Los _buildManifest/_ssgManifest son del enrutador antiguo: las páginas no los cargan.
    shutil.copytree(os.path.join(REPO, '.next/static'), os.path.join(site, '_next/static'), ignore=shutil.ignore_patterns('_*Manifest.js'))
    for f in ('favicon.ico', 'icon.png', 'apple-icon.png'):
        if os.path.exists(os.path.join(REPO, 'app', f)):
            shutil.copy(os.path.join(REPO, 'app', f), site)

    # Archivos de /public que alguna página, estilo, script o dato usa.
    text = ''
    for b, _, fs in os.walk(site):
        for f in fs:
            if f.endswith(('.html', '.css', '.js', '.json')):
                text += open(os.path.join(b, f), encoding='utf-8', errors='ignore').read()
    public = os.path.join(REPO, 'public')
    copied = 0
    for b, _, fs in os.walk(public):
        for f in fs:
            rel = os.path.relpath(os.path.join(b, f), public).replace(os.sep, '/')
            if f.startswith('.') or ('/' + rel) not in text:
                continue
            dst = os.path.join(site, rel)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copy(os.path.join(b, f), dst)
            optimize_image(dst)
            copied += 1
    print('archivos de public usados:', copied)

    # Controles: nada que no funcione en un servidor de archivos.
    problems = []
    for b, _, fs in os.walk(site):
        for f in fs:
            rel = os.path.relpath(os.path.join(b, f), site).replace(os.sep, '/')
            if (rel != rel.lower() and not re.match(r'_mocks/(GET|POST|PUT|PATCH|DELETE)/', rel)) or ' ' in rel or any(c in rel for c in '?#') or len(rel) > 300 or any(p.startswith('.') for p in rel.split('/')):
                problems.append('nombre no válido: ' + rel)
            if f.endswith('.html'):
                doc = open(os.path.join(b, f), encoding='utf-8').read()
                if '/_next/image' in doc:
                    problems.append('queda /_next/image en ' + rel)
                if re.search(r'(href|src|action)="/api/', doc):
                    problems.append('link a /api en ' + rel)
    if problems:
        raise SystemExit('\n'.join(problems))

    if os.path.exists(OUT):
        os.remove(OUT)
    n = size = 0
    with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as z:
        for b, _, fs in os.walk(site):
            for f in sorted(fs):
                p = os.path.join(b, f)
                z.write(p, os.path.relpath(p, site))
                n += 1
                size += os.path.getsize(p)
    print(f'ok {OUT}: {n} archivos, {size / 1e6:.1f} MB sin comprimir, {os.path.getsize(OUT) / 1e6:.1f} MB comprimido')
    if n > 500 or size > 50e6:
        raise SystemExit('Supera los límites de Tweakmark (500 archivos / 50 MB)')


main()
