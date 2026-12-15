# Tótem de bienvenida · Elvis Automotores (versión final)

Proyecto **independiente** del tótem del salón. Funciona **sin internet**, **en red** entre todos los equipos
del local (tótem, TV, celulares, tablets, PC) y se conectan **por QR**. No necesita la web ni base de datos.

> La web de Elvis (sitio + panel) está aparte. La web también trae una versión del tótem conectada al panel
> (`/totem`, `/totem/pantalla`, Panel › Tótem); este proyecto es el tótem final y autónomo.

## Lo que hay que usar → `LISTO-PARA-USAR/`

| Archivo | Para qué |
| --- | --- |
| `elvis-totem.html` | El tótem en un solo archivo. Se abre con Chrome. Trae tótem, pantalla de turnos (TV) y recepción. |
| `elvis-totem-tweakmark.zip` | Se sube tal cual a Tweakmark: el mismo link en todos los equipos, abre sin internet. |
| `elvis-central.zip` | Programa opcional para una PC del local (Windows/Linux): une a los equipos sin internet. |

Instrucciones cortas en `LISTO-PARA-USAR/LEEME.txt`. Cómo funciona la red: `docs/TOTEM-EN-RED.md`.

## Qué hace

- **Bienvenida táctil**: el cliente se registra con DNI, celular o con su nombre ("Prefiero no decirlo" configurable
  en cada paso), elige el motivo de la visita y el auto que trae, y recibe un **código de turno** estilo banco.
- **Pantalla de turnos (TV)**: muestra a quién se llama, con sonido de auto real y voz; horizontal o vertical.
- **Recepción**: fila de espera, Llamar / Volver a llamar / Atendido / Se fue, lugares y recorridos.
- **Configuraciones táctiles** (organizadas como en el celular): temas (Elvis, Chapa, Fuego, Grafito, Azul, Verde,
  Dorado, Blanco, Claro, Contraste, propios), fondos (fachada, cartel, pared con logo, propios), sonidos reales de
  autos con *Amplificar* y editor para recortar audio, textos editables, teclado en pantalla y físico,
  pantalla completa, **contraseña + Google Authenticator**, menú oculto (se abre manteniendo una esquina),
  luz y pantalla del equipo, tema de noche, copia de seguridad.
- **En red**: todos los equipos son iguales (no hay principal). Si uno se apaga los demás siguen; al volver
  se pone al día solo. Por internet usa el servicio `elvis-sync` (Cloudflare); sin internet, la PC central.

## Estructura

```
LISTO-PARA-USAR/   archivos finales para entregar/instalar
totem/             código del tótem offline (React) + armado (build.mjs) + revisión automática (revisar.mjs)
  red/             sincronización: núcleo, nube (Cloudflare Worker) y PC central
  paquetes/        salida de "npm run paquetes" (Tweakmark, central, servicio en la nube)
  fondos/          fondos incluidos (fachada, cartel y pared, de día y de noche)
  repaso/          scripts del repaso visual (10 temas × 31 pantallas)
features/          pantallas del tótem y de turnos compartidas con la web (mismo código)
public/sounds/     sonidos reales de autos (créditos en CREDITOS.md)
apps/              app Android del tótem (quiosco; trae el HTML adentro, se compila con GitHub Actions)
docs/              red, reglas de Configuraciones, repaso visual y capturas
```

## Armar de nuevo

```
npm install
npm run armar        # genera totem/totem-offline.html y corre la revisión automática (necesita Playwright)
npm run paquetes     # genera los zip de Tweakmark y de la PC central y el worker de la nube
```

Después copiar `totem/totem-offline.html` (como `elvis-totem.html`) y los dos zip de `totem/paquetes/`
a `LISTO-PARA-USAR/`.

Verificado al separarlo (15/12/2026): el HTML armado acá es **idéntico byte a byte** al de la web
y la revisión automática pasa sin problemas (28 pantallas × 2 temas × computadora y celular).

## Pendiente para instalarlo en el local

- Subir `elvis-totem-tweakmark.zip` a Tweakmark.
- Instalar `elvis-central.zip` en la PC del local (opcional, recomendado).
- La app Android (`apps/totem-android`) todavía usa el protocolo de red viejo: por ahora usar el link en Chrome.
- Safari/iPhone sin internet solo funciona abriendo la PC central por su dirección.
