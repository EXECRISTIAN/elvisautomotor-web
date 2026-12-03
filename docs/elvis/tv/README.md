# Elvis TV — versión para Smart TV (Android TV / Google TV y cualquier navegador)

La pantalla de turnos o el tótem de registro en un TV conectado por **Wi-Fi o cable de red (LAN)**.
Se configura con el control remoto, un teclado o un mouse; para escribir aparece un **teclado en pantalla**
(letras, números y uno especial para direcciones web).

## Dos formas de usarlo

| | App **Elvis TV** (Android TV, Google TV, TV box) | Navegador de cualquier Smart TV |
|---|---|---|
| Cómo se abre | Ícono en el inicio del TV; se abre sola al prender | `http://<dirección del sistema>/tv-app` |
| Busca el sistema en la red | Sí (recorre la red del local) | Usa el mismo sistema que abrió la página |
| Se actualiza sola | Sí (descarga, verifica la huella SHA-256 e instala) | Siempre usa la última versión del sistema |
| Vuelve sola tras un corte de luz o red | Sí | Depende del TV |

## Pasos de configuración (en el TV)

1. **Bienvenida** (`01`). Si el TV no tiene red, ofrece abrir la configuración de Wi-Fi.
2. **Conexión** (`02`, `03`):
   - **Automática**: prueba el punto de configuración (si hay), la dirección "de fábrica" de la app, el mismo servidor y la red local, y muestra lo que encontró.
   - **Manual**: se escribe la dirección (por ejemplo `192.168.1.20:3000`) con el teclado en pantalla.
3. **Vincular** (`04`): el TV muestra un código de 6 números que se ingresa en **Panel → Tótem → Pantallas (TV) → Vincular pantalla**. El TV sigue solo.
   - Opcional: *Vincular solos los TV de la red local* (en el panel) evita el código para los TV del local. Desde internet siempre se pide.
4. **Orientación** (`05`, `06`): horizontal, vertical girado a la derecha o a la izquierda. El asistente gira en el momento para verse derecho.
5. **Qué muestra** (`07`): pantalla de turnos (sala de espera) o tótem de registro.
6. **Apariencia** (`08`, `09`): oscuro, claro, amarillo o personalizado (color de fondo y de acento) e imagen de fondo (subida desde el panel o una dirección https) con oscurecido regulable.
7. **Nombre y bordes** (`10`): nombre en el panel y margen para TV que recortan los bordes (recuadro amarillo de guía).
8. **Actualizaciones** (`11`): seguir la configuración automática, actualizar sola la app y punto de configuración local (opcional).
9. **Listo** (`12`) → abre la pantalla (`13`–`15`).

Para volver al menú en cualquier momento: **mantener apretado OK**, la tecla **Menú** del control, **Atrás largo** (app) o
mover el mouse y tocar **⚙ Configurar pantalla**. Con teclado: `F1` o la tecla de menú contextual.

## Desde el panel

**Panel → Tótem → Pantallas (TV)** (`20`–`22`): vincular con el código, ver cuáles están en línea, editar cada pantalla
(nombre, qué muestra, orientación, tema, colores, imagen de fondo, márgenes), desactivarla o borrarla. Los cambios llegan
al TV en menos de medio minuto.

## Configuración automática ("punto de configuración")

Un archivo JSON en una dirección https que se definirá más adelante. Se carga en el panel
(*Conexión y configuración automática → Punto de configuración automática*, botón **Probar**) o en cada TV.
El sistema lo vuelve a leer cada 5 minutos y lo reparte a los TV en `/api/tv/manifest`. Todo es opcional:

```json
{
  "server": { "url": "https://elvisautomotores.com" },
  "app": {
    "versionCode": 2, "versionName": "1.1.0",
    "apkUrl": "https://…/elvis-tv-1.1.0.apk",
    "sha256": "<huella SHA-256 del APK>"
  },
  "config": {
    "version": "2026-12-10",
    "theme": "yellow", "orientation": "landscape", "view": "board",
    "backgroundMode": "url", "backgroundUrl": "https://…/salon.jpg", "backgroundDim": 50
  }
}
```

- `server`: los TV nuevos lo encuentran solos en la conexión automática.
- `app`: los TV con la app buscan versiones nuevas al arrancar y cada 6 horas. Solo instalan si la dirección es https
  y la huella SHA-256 coincide. Android pide confirmar la instalación con el control salvo que el TV esté en
  **modo kiosco (propietario del dispositivo)**: así se instala sin tocar nada.
- `config`: lo toman solas las pantallas con *Seguir la configuración automática* cuando cambia `version`.

## La app de Android (`apps/tv-android/`)

- Java sin dependencias externas; Android 5.0 o más nuevo. Ícono y banner para el inicio de Android TV.
- El asistente es el mismo de `public/tv-app/` (se copia dentro de la app al compilar).
- **Compilar**: GitHub → Actions → *App Elvis TV (Android)* → *Run workflow* (versión, dirección de fábrica y
  punto de configuración opcionales). Deja el APK y su huella SHA-256 para descargar.
  En una computadora con Android Studio: abrir `apps/tv-android` y *Build → Build APK*.
- **Firma**: para que las actualizaciones automáticas funcionen todas las versiones deben firmarse con la misma clave.
  Cargarla como secretos del repositorio: `ELVIS_TV_KEYSTORE_B64` (el .jks en base64), `ELVIS_TV_KEYSTORE_PASSWORD`,
  `ELVIS_TV_KEY_ALIAS`, `ELVIS_TV_KEY_PASSWORD`. Sin ellos se firma con una clave de prueba.
  La clave de Elvis está creada y cargada en los secretos (huella SHA-256 `F6:EF:5C:DC:…:A9:C4:4C:9D`; el resumen de
  cada compilación muestra la huella con que se firmó). Original y copias en la PC de la oficina (`ElvisFirmas`, con un LEEME).
- **Instalar la primera vez**: copiar el APK a un pendrive o usar "Send files to TV", y permitir "orígenes desconocidos".

## Actualizaciones configurables (por pantalla)

Se eligen en el panel (Tótem → Pantallas (TV) → Editar → *Actualizaciones de esta pantalla*) o en el TV
(menú → Actualizaciones, con el control):

- **Actualizar sola**: encendido / apagado (apagado = solo con “Buscar actualización” / “Instalar ahora”).
- **Buscar versiones nuevas**: cada 1, 3, 6 o 12 horas, o una vez por día.
- **Instalar**: apenas estén listas, o **en un horario** (de fábrica 04:00 a 06:00, hora del TV) para no
  interrumpir la pantalla mientras se atiende.
- Vale para las dos cosas: la **pantalla** (se recarga con la versión nueva del sistema) y la **app de Android**
  (descarga y verifica la versión nueva apenas la encuentra, y la instala en el horario).
- El interruptor general “Actualizar sola la app de los TV” (panel) apaga las actualizaciones automáticas de todas.
- Corre dentro del TV mientras la app está abierta; no hay servicios en segundo plano en el sistema.

![Panel](24-panel-actualizaciones.jpg)
![Asistente](25-asistente-actualizaciones.jpg)
