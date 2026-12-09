# Tótem en red: online, sin internet y por QR

Todos los equipos del local (tótem, celulares, tablets, Google TV / Android TV, Smart TV con navegador, PC y
notebooks) comparten turnos y configuración. **No hay un equipo "principal"**: todos guardan todo y trabajan
igual. Si uno falta, los demás siguen; cuando vuelve se pone al día solo, aunque haya cambiado de dirección IP.

## Las tres piezas

| Pieza | Dónde | Para qué |
| --- | --- | --- |
| Link de Tweakmark | `paquetes/elvis-totem-tweakmark.zip` (subirlo tal cual) | El mismo link en todos los equipos. Queda guardado en el navegador y abre sin internet. |
| Servicio en internet `elvis-sync` | Cloudflare (cuenta de Tweakmark), `https://elvis-sync.execomar.workers.dev` | Junta a los equipos cuando hay internet. Es como un equipo más: guarda una copia. |
| Programa central (opcional, recomendado) | `paquetes/elvis-central.zip` en una o más PC del local | Junta a los equipos **sin internet** por el Wi-Fi o cable. Varias PC centrales se encuentran solas (UDP 47878). |

## Cómo se conecta un equipo

1. En el primer equipo: Configuraciones → Conexión → «Empezar el grupo del local con este equipo».
2. En cada equipo nuevo: Configuraciones → Conexión → **Conectarse por QR** → «Mostrar el QR de este equipo».
3. Con la cámara de un celular ya conectado se escanea ese QR, se elige el nombre y qué muestra
   (Tótem, Pantalla de turnos o Recepción) y se toca **Conectar**. El equipo se conecta y cambia solo.
4. Para sumar un celular: en un equipo conectado, «Conectarse por QR» muestra el QR «Sumar un celular u otro equipo».

Desde Conexión se ve cada camino (internet y cada PC central) y la lista de equipos, y se puede cambiar qué
muestra cada uno a distancia.

## Cómo funciona por dentro (`red/`)

- `core.ts`: cada turno (`v:<id>`), la configuración (`settings`) y cada equipo (`dev:<id>`) llevan hora y autor
  del último cambio; al juntar gana el más nuevo. Cada equipo numera sus cambios y cada conexión recuerda hasta
  dónde mandó y recibió, así solo viaja lo nuevo. Borrar todo/restaurar copia usa `resetAt`.
- `nube.ts` / `nube-worker.ts`: WebSocket con aviso al instante; reconexión sola (hasta 30 s entre intentos).
- `central.ts`: HTTP en 8787 (`ELVIS_PUERTO`), respuesta larga (se entera al instante), busca otras PC por UDP
  cada 3 s y se anuncia en los datos compartidos con sus direcciones actuales.
- `../sync.ts` (navegador): usa internet y todas las PC centrales a la vez. Si no encuentra ninguna, busca en la
  red (/24) las direcciones conocidas, una vez por minuto. Desde el link https, Chrome pide permiso
  «Acceder a otros dispositivos de la red local» la primera vez: hay que tocar **Permitir**.
- Teclado en pantalla y pantalla completa siguen siendo de cada equipo (no se copian).

## Armar y probar

```
node docs/elvis/totem-offline/build.mjs          # HTML + revisión automática
node docs/elvis/totem-offline/red/armar.mjs      # paquetes (Tweakmark, central, servicio)
```

Prueba de punta a punta hecha (PC central + 3 navegadores + internet real): unirse abriendo la PC, emparejar
por QR (nombre y qué muestra), turnos en todas las direcciones, PC apagada (siguen por internet), PC que vuelve
con otra dirección (se pone al día y la encuentran), internet cortado (siguen por la PC central). Todo OK.

## Límites conocidos

- La app de Android (`apps/totem-android`, LanServer) todavía usa el protocolo viejo: usar el link en Chrome.
- Un equipo abierto con `http://<ip-de-la-pc>:8787` pierde la página si la PC cambia de IP; por eso conviene el
  link de Tweakmark (o `localhost` en la misma PC). Los datos no se pierden.
- Safari/iPhone no permite que una página https hable con la red local: sin internet, el iPhone solo funciona
  abriendo la PC central por su dirección.
