# Elvis Clientes — app del celular y la tablet

App para que los vendedores manejen clientes y consultas desde el celular o la tablet (Android, iPhone y iPad).
Se abre en **`/movil`** del mismo sitio (ej.: `https://elvisautomotores.com/movil`) y se ingresa con el mismo usuario del panel.

## Instalación (sin tienda de apps)

- **Android (Chrome, Samsung Internet, Edge):** abrir `/movil` → aparece “Instalar app” (también en Ajustes → Instalar). Queda con su ícono y se abre a pantalla completa.
- **iPhone / iPad (Safari):** abrir `/movil` → botón Compartir (□↑) → “Agregar a inicio”.
- **Tablet:** igual que en el teléfono; la pantalla se adapta.

## Actualizaciones de la app (configurables)

En **Ajustes → Actualizaciones de la app**:

- **Actualizar sola** (encendido/apagado). Apagado: solo con los botones “Buscar ahora” / “Instalar ahora”.
- **Buscar versiones nuevas**: cada 1, 3, 6 o 12 horas, o una vez por día.
- **Instalar**: *apenas esté* o *en un horario* (desde / hasta, hora del teléfono; puede pasar la medianoche).

Cómo funciona: el teléfono guarda una copia completa de la versión instalada y abre siempre esa (también sin
internet). Cuando toca buscar y hay una versión nueva, la descarga en segundo plano y la instala según lo
elegido (nunca con un formulario abierto). Los datos y los ajustes no se tocan. Si una versión nueva del
sistema deja de ser compatible con la instalada, se instala sin esperar el horario.
Todo esto pasa mientras la app está abierta (no hay tareas en segundo plano).

## Datos guardados en el teléfono

- Clientes, consultas, historial y tareas quedan guardados en el teléfono: la app abre y funciona **sin internet**.
- Las actualizaciones de la app **no borran** los datos ni los ajustes (tema, tamaño de letra, “solo míos / todo el equipo”, frecuencia de sincronización).
- Cambiar de usuario en el mismo teléfono borra los datos del anterior. Al salir se puede elegir borrar los datos (recomendado si el teléfono no es propio).

## Sincronización con el panel y el resto de los equipos

- Funciona mientras la app está abierta: al abrirla, al volver a ella, al recuperar internet y cada 1/2/5/15 minutos (Ajustes, se puede apagar).
- Opcional: **sincronizar sola solo en un horario** (ej. 08:00 a 21:00). Lo que se carga a mano se envía igual.
- Todo lo que se hace sin internet (registrar contacto, cambiar estado, tareas, editar datos, cargar clientes nuevos) queda **“sin enviar”** y se envía solo, en orden, al volver la conexión. Nunca se duplica.
- Lo cargado en el panel, el tótem, el sitio web u otros celulares aparece en la app en la siguiente sincronización.
- Si otra persona cambió lo mismo mientras tanto, el cambio del teléfono **no pisa** al del sistema: la app avisa, trae la versión actual y deja “Reintentar” o “Descartar”.
- Un cliente nuevo con el mismo celular o email que uno existente se suma a ese cliente (no se duplica).

## Qué se puede hacer

- **Clientes:** buscar por nombre, teléfono, email o auto; filtros (solo míos / todo el equipo, consultas abiertas, nuevas, sin enviar).
- **Ficha:** llamar, WhatsApp y email con un toque; editar contacto; por consulta: registrar contacto con seguimiento, cambiar estado (con motivo si se pierde), tareas, editar detalles; historial.
- **Para hacer:** tareas y seguimientos atrasados, de hoy y próximos.
- **Nuevo:** alta de cliente con su consulta.
- **Ajustes:** tema claro/oscuro/del teléfono, letra grande, sincronización (frecuencia y horario), actualizaciones (frecuencia y horario), instalar, datos guardados, salir.
- **Tablet acostada o pantalla ancha:** lista y ficha una al lado de la otra. En teléfonos chicos (320 px) todo se acomoda sin moverse de costado.

## Capturas

| | |
|---|---|
| ![Ingreso](01-ingreso.jpg) | ![Clientes](02-clientes.jpg) |
| ![Ficha](03-ficha.jpg) | ![Registrar contacto](04-registrar-contacto.jpg) |
| ![Sin internet](05-sin-internet-pendiente.jpg) | ![Sincronizado](06-sincronizado.jpg) |
| ![Nuevo cliente](07-nuevo-cliente.jpg) | ![Nuevo sin enviar](08-nuevo-sin-enviar.jpg) |
| ![Para hacer](09-para-hacer.jpg) | ![Ajustes](10-ajustes.jpg) |
| ![Oscuro](11-clientes-oscuro.jpg) | ![Android](13-android-ficha.jpg) |
| ![Conflicto](14-conflicto.jpg) | ![Abierta sin internet](15-sin-internet-recargada.jpg) |

![Tablet](12-tablet.jpg)

| | |
|---|---|
| ![Actualizaciones](16-ajustes-actualizaciones.jpg) | ![Versión nueva esperando](17-version-nueva-esperando.jpg) |
| ![Teléfono chico](18-ajustes-320px.jpg) | |

## Técnico

- Aplicación web instalable (PWA): `app/(movil)` (página, manifest, service worker), `features/movil` (pantallas, base local IndexedDB, sincronización), `app/api/movil` (API).
- API: `GET /api/movil/sync?since=` (cambios desde la última vez + ids vigentes para borrar lo eliminado), `POST /api/movil/cambios` (cambios en orden, con clave de idempotencia y control de versión), `POST /api/movil/ingresar|salir`.
- Los cambios usan las mismas reglas y permisos del panel (mismas operaciones del CRM).
- La versión (`ELVIS_APP_BUILD`) se toma de cada compilación; se puede fijar con esa variable de entorno.
