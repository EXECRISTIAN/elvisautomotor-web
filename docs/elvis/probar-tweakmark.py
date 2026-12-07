# Servidor de prueba que imita a Tweakmark para revisar el ZIP antes de subirlo.
# Orden por pedido: reglas con "!" -> archivos -> reglas sin "!" -> _mocks -> guardar formulario (POST...)
# -> 200.html -> 404.html. Los envíos guardados se escriben en <carpeta>/../envios.jsonl.
# Uso: python3 probar-tweakmark.py <carpeta descomprimida> [puerto]
import http.server, json, mimetypes, os, re, sys, urllib.parse

ROOT = os.path.abspath(sys.argv[1])
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8090
LOG = os.path.join(os.path.dirname(ROOT), 'envios.jsonl')


def load_rules():
    rules = []
    p = os.path.join(ROOT, '_redirects')
    for line in open(p, encoding='utf-8') if os.path.exists(p) else []:
        parts = line.split()
        if len(parts) < 3 or parts[0].startswith('#'):
            continue
        src, *mid, to, status = parts
        conds = dict(c.split('=', 1) for c in mid)
        rules.append({'src': src, 'conds': conds, 'to': to, 'status': status.rstrip('!'), 'force': status.endswith('!')})
    return rules


RULES = load_rules()


def match(rule, path, query):
    pat = '^' + re.sub(r':(\w+)', r'(?P<\1>[^/]+)', re.escape(rule['src']).replace(r'\*', '(?P<splat>.*)').replace(r'\:', ':')) + '$'
    m = re.match(pat, path)
    if not m:
        return None
    vals = {k: v for k, v in m.groupdict().items() if v is not None}
    for k, v in rule['conds'].items():
        if k not in query:
            return None
        if v.startswith(':'):
            vals[v[1:]] = query[k]
        elif urllib.parse.unquote(v) != query[k]:
            return None
    to = rule['to']
    for k, v in vals.items():
        to = to.replace(':' + k, v)
    return to


def find_file(path):
    rel = urllib.parse.unquote(path).lstrip('/')
    for cand in (rel, rel + '.html', os.path.join(rel, 'index.html')) if rel else ('index.html',):
        full = os.path.normpath(os.path.join(ROOT, cand))
        if full.startswith(ROOT) and os.path.isfile(full) and not any(p.startswith('.') for p in cand.split('/')):
            return full
    return None


class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send_file(self, full, status=200):
        data = open(full, 'rb').read()
        self.send_response(status)
        self.send_header('content-type', mimetypes.guess_type(full)[0] or 'application/octet-stream')
        self.send_header('content-length', str(len(data)))
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(data)

    def apply(self, rule, to):
        if rule['status'] in ('301', '302'):
            self.send_response(int(rule['status'])); self.send_header('location', to); self.end_headers(); return True
        if not to.startswith('/'):
            return False  # Tweakmark: las reescrituras solo apuntan al propio sitio
        full = find_file(urllib.parse.urlsplit(to).path)
        if full:
            self.send_file(full, int(rule['status'])); return True
        return False

    def handle_any(self):
        u = urllib.parse.urlsplit(self.path)
        path, query = u.path, dict(urllib.parse.parse_qsl(u.query))
        for force in (True, False):
            if not force and self.command in ('GET', 'HEAD'):
                full = find_file(path)
                if full:
                    return self.send_file(full)
            for r in RULES:
                if r['force'] == force:
                    to = match(r, path, query)
                    if to and self.apply(r, to):
                        return
        method = self.command if self.command != 'HEAD' else 'GET'
        mock = next((m for m in (os.path.join(ROOT, '_mocks', method, path.lstrip('/') + '.json'), os.path.join(ROOT, '_mocks', path.lstrip('/') + '.json')) if os.path.isfile(m)), None)
        body = None
        if self.command in ('POST', 'PUT', 'PATCH', 'DELETE'):
            n = int(self.headers.get('content-length') or 0)
            body = self.rfile.read(n).decode('utf-8', 'replace')[:65536]
            with open(LOG, 'a', encoding='utf-8') as f:
                f.write(json.dumps({'method': self.command, 'path': path, 'body': body}, ensure_ascii=False) + '\n')
        if mock:
            return self.send_file(mock)
        if body is not None:
            out = b'{"ok":true}' if 'json' in (self.headers.get('accept') or '') + (self.headers.get('content-type') or '') else b'Sent'
            self.send_response(200); self.send_header('content-type', 'application/json' if out.startswith(b'{') else 'text/plain'); self.end_headers(); self.wfile.write(out); return
        for name, status in (('200.html', 200), ('404.html', 404)):
            if os.path.isfile(os.path.join(ROOT, name)):
                return self.send_file(os.path.join(ROOT, name), status)
        self.send_response(404); self.end_headers()

    do_GET = do_HEAD = do_POST = do_PUT = do_PATCH = do_DELETE = handle_any


print(f'Sirviendo {ROOT} en http://localhost:{PORT} ({len(RULES)} reglas)')
http.server.ThreadingHTTPServer(('', PORT), H).serve_forever()
