# Elvis Tótem (Android)

Una sola app para **celular, tablet, Google TV y Smart TV con Android**. Trae adentro el tótem, la Pantalla de turnos,
Recepción y Configuraciones (el mismo HTML de `docs/elvis/totem-offline/`), así que funciona sin internet.

## Instalar
1. Bajá `elvis-totem.apk` (GitHub → Actions → "App Elvis Tótem" → Artifacts, o el que te mandaron).
2. En el equipo: permitir "Instalar apps desconocidas" y abrir el APK. En Google TV: pasarlo con un pendrive o con "Send Files to TV".
3. En la tele arranca en la Pantalla de turnos; en celular y tablet, en el tótem.

## Conectar los equipos por Wi-Fi (todos en la misma red)
1. En el equipo que va a guardar todo (ideal: el tótem o la tablet de recepción): Configuraciones → **Conexión** → **Principal**. Muestra su dirección, ej. `192.168.0.10:8787`.
2. En los demás: Configuraciones → Conexión → **Conectado a otro equipo** → elegir el Principal de la lista (o escribir la dirección).
3. **Smart TV que no es Android** (Samsung, LG), computadora o celular sin la app: abrir el navegador en `http://192.168.0.10:8787`. Se conecta solo.

Turnos y configuración se comparten al instante (cada 1,5 s como máximo). El Principal los guarda aunque se apague.
Si se corta el Wi-Fi, cada equipo sigue funcionando y se pone al día cuando vuelve.

## Control remoto de la tele
- Flechas: mueven el recuadro amarillo entre los botones. **OK**: toca el botón.
- **Atrás**: vuelve un paso (no cierra la app).
- **Menú**, o **OK mantenido 20 segundos**: muestra el menú (pide la contraseña si está bloqueado).

## Llamar al siguiente con un toque
Recepción → botón amarillo **"Llamar al siguiente"**: llama al primero de la fila al lugar elegido (cada equipo recuerda su lugar).
Con el control remoto es el primer botón: OK y listo.

## Compilar
`gradle assembleRelease` dentro de `apps/totem-android` (necesita el SDK de Android). La firma usa los mismos secretos que Elvis TV.
