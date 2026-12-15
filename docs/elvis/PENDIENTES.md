# Elvis Automotores — pendientes y material para mostrar

> **15/12/2026 — Orden del proyecto.** Esta rama (`web-final`) es la **web completa** (sitio, panel, CRM, tótem
> conectado al panel en `/totem` y app Elvis TV). El **tótem de bienvenida final** (versión offline, en red y por QR,
> con su app Android) se separó como proyecto propio en la rama **`totem-final`**. Donde abajo se nombra
> `docs/elvis/totem-offline/`, `TOTEM-EN-RED.md`, `repaso-visual/` o `apps/totem-android/`, ahora están allá
> (`totem/`, `docs/TOTEM-EN-RED.md`, `docs/repaso-visual/`, `apps/totem-android/`).

## Material listo para mostrar al dueño
- **Capturas de todo el sistema** (sitio en computadora y celular, panel, tótem, TV, app del celular y tablet; 73 imágenes más 7 resúmenes de una sola hoja): `docs/elvis/capturas/` (índice en `README.md`).
- **Isotipo AE original vectorizado tal cual** (mismos trazos, espacios y colores neón; 99% de coincidencia con el JPG original): `docs/elvis/logo/isotipo-original/` (SVG con fondo negro y transparente, PNG 2048 px).
- **Logo AE recreado** (aprobado por el autor del proyecto): `docs/elvis/logo/`
  - `elvis-logo-completo.svg` / `-fondo-negro.png` / `-transparente.png`: imagotipo final (isotipo AE redibujado del original + barra + "ELVIS AUTOMOTORES"). En la web va como un único SVG embebido (`features/storefront/components/ElvisLogo.tsx`).
  - `elvis-ae-monograma.svg` / `elvis-ae-monograma.png` (solo AE, fondo transparente)
  - `elvis-texto.svg` / `elvis-texto-fondo-negro.png` / `elvis-texto-transparente.png` (solo "ELVIS AUTOMOTORES" con la línea divisoria)
  - `elementos/`: cada pieza por separado (monograma AE, línea divisoria, "ELVIS", "AUTOMOTORES") en SVG y PNG (fondo negro y transparente)
- **Mockup de la fachada con el logo instalado** (sobre la foto real del frente, con su perspectiva y su luz): `docs/elvis/mockups/`
  - `fachada-logo.jpg` (foto completa, 2720×2040), `fachada-logo-detalle.jpg` (recorte del cartel a resolución completa), `fachada-logo-nativo.jpg` (al tamaño de la foto original) y `fachada-original.webp` (la foto sin tocar).
  - El AE va en **neón LED** encendido; "ELVIS" en letras corpóreas blancas, "AUTOMOTORES" en chapa calada dorada; el separador "|" es un caño cuadrado de acero inoxidable pulido de 40 × 40 mm con las puntas tapadas.
  - Todas las piezas (incluidos el neón y el caño) van montadas con separadores, a ~3 cm de la chapa (los separadores quedan ocultos detrás de cada pieza; la sombra arranca casi pegada y se esfuma hacia abajo, sin que parezca flotando).
  - **Luz y sombras calculadas con la luz real de la foto** (`analisis-luz.jpg` lo explica): el sol está detrás del edificio, así que el frente está a la sombra y lo iluminan el cielo (de arriba, frío) y la calle al sol (de abajo, cálida). Por eso cada letra tira una sombra suave y casi centrada, los cantos de abajo quedan más oscuros, el caño pulido refleja el cielo y el neón casi no hace halo de día.
  - **Versión de noche**: `fachada-logo-noche.jpg`, `fachada-logo-noche-detalle.jpg` y `fachada-logo-noche-nativo.jpg`. Supone ELVIS con frente de acrílico iluminado por dentro y AUTOMOTORES en contraluz (LED detrás, halo cálido sobre la chapa); **confirmar con el dueño y el fabricante** qué letras llevan luz. El salón aparece encendido por dentro. A la foto se le saca el sol (no quedan las sombras de los postes ni el borde de la sombra del edificio) y el cartel ilumina la explanada.
  - `neon-ae-de-cerca.jpg`: cómo se vería el neón de cerca (con la forma exacta del logo: A y E de un solo tramo, barras por delante, esquinas en escuadra; tapas en los extremos y perfil de aluminio).
  - Medidas estimadas desde la foto (confirmar en el lugar): panel de ~4,5 m de alto, AE de ~2,2 m, tubo de ~7 cm (neón LED de formato grande).
  - **Vista de frente** (la más prolija para mostrar): `fachada-frente.jpg` (2190×1460). Es la misma foto enderezada como si la cámara mirara de frente al negocio, con el cartel derecho y las verticales y horizontales rectas, y recortada encuadrando el negocio. Tiene la pared negra continuada a la izquierda con la textura real de la pared, sin árbol, postes ni basura, y con la base alineada a la del local (`frente-fachada.py`).
  - Las tres versiones de frente: `fachada-frente-sin-logo.jpg` (antes del logo, con los vecinos), `fachada-frente-con-logo.jpg` (con logo y con los vecinos) y `fachada-frente.jpg` (con logo, sin vecinos). Se arman con `frente-variantes.py` y la base sin logo sale de `armar-fachada.py`.
  - Versiones anteriores en perspectiva: `fachada-logo-pared.jpg` (pared negra agregada a la izquierda) y `fachada-logo-limpia.jpg` (además sin árbol, postes ni basura).
  - Cartel y chapa por separado: `cartel-dia-alto.jpg` (cartel de día más alto), `cartel-dia-sin-logo.jpg`, `chapa-sola.png` (el patrón que se repite), `chapa-foto-alta.jpg` (foto de la chapa editada, 4608×3456), `chapa-con-logo.jpg` y `cartel-chapa-extendido-logo.jpg` (logo centrado sobre la chapa).
- Capturas de cada etapa: `docs/elvis/etapa*.png`, `docs/elvis/demo-nosotros.png`
- Demo con contraseña: ver `docs/elvis/DEMO.md`

## Falta definir / conseguir
- **Reseñas de Google de la portada**: hoy son de **ejemplo** (textos, nombres y nota 4,9 inventados) y se muestran marcadas así. Antes de publicar, reemplazarlas por reseñas reales del perfil de Elvis en Google Maps (`features/storefront/components/HomeReviewsFaq.tsx`) o quitar la sección.
- ~~Número de WhatsApp~~ cargado: 11 2723-5886 (responde un asistente automático de Meta). Fijo: (011) 4259-1365.
- **A confirmar con Elvis** (dicho por su asistente de WhatsApp, puede estar desactualizado):
  - "Solo vendemos 0 km; venta de usados suspendida; el usado solo como parte de pago (Plan Canje)". La web sigue mostrando usados y "Vendelo en Elvis" porque se vio que siguen vendiendo usados.
  - "No atendemos llamadas" (la web muestra el teléfono fijo).
  - Su formulario de precalificación: https://formularioatenciononline.netlify.app/ (no se pudo leer: dominio bloqueado en esta sesión).
- Tasas y condiciones reales de Banco Nación y Banco Provincia (los bancos ya están creados, sin planes).
- Fotos reales de autos y del salón (la foto del hero es de demostración).
- Foto del frente en alta resolución: la actual es de 680×510. El mockup ya se agranda ×4 con superresolución (IA) y la chapa perforada se reconstruye nítida, pero con una foto original de más resolución el resultado sería más fiel.
- Publicar la URL temporal (Railway) — ver `docs/elvis/DEMO.md`.
- **Tótem en red (online + sin internet + QR)** — ver `docs/elvis/TOTEM-EN-RED.md`. Hecho: todos los equipos son iguales, PC central opcional (Linux/Windows), servicio `elvis-sync` en Cloudflare, Configuraciones › Conexión › **Conectarse por QR**. Falta: subir `paquetes/elvis-totem-tweakmark.zip` a Tweakmark, instalar el central en la PC del local, pasar la app Android al protocolo nuevo.
- Muestra para el dueño en Tweakmark: `python3 docs/elvis/armar-tweakmark.py` (ver DEMO.md) arma `elvis-automotores-tweakmark.zip`; `docs/elvis/probar-tweakmark.py` la sirve igual que Tweakmark para revisarla.

## Versión premium "El Rey" (`/rey`)
- Etapa 1 hecha: portada, El Salón y El Club (beneficios borrosos para los de afuera, $ 15.000/mes).
- "Quiero entrar" en 3 etapas: cuenta → membresía → contenido. Hoy la membresía se activa "de prueba" por 30 días sin cobro (se apaga con `CLUB_ALTA_PRUEBA=false`); en producción la confirma el webhook de Mercado Pago.
- Pantallas para miembros hechas (sorteo, rifa, juego, subasta, ofertas, preventa, eventos, preguntas a Elvis), con contenido DE EJEMPLO. Falta: que Elvis cargue el contenido desde el panel y que las participaciones/preguntas se guarden.
- Etapa 2: registro de socios + suscripción mensual con Mercado Pago (modo prueba); alta y suspensión automáticas por webhook (pago rechazado, cancelación, reembolso, contracargo).
- Etapa 3: área de socios con sorteos, subastas y beneficios. Los sorteos solo para suscriptos pagos necesitan autorización de Lotería de la Provincia (IPLyC): quedan apagados hasta tenerla.
- Etapa 4: facturación automática (hace falta CUIT, condición fiscal y punto de venta de Elvis).
- Etapa 5: publicarla online (cuenta del dueño en el hosting).

## Hecho recientemente (sitio público)
- Precios en pesos sin límite práctico (antes el máximo era $21.474.836).
- Vendelo en Elvis con hasta 8 fotos y sin tasación automática inventada.
- Financiación: bancos y planes cargables, simulador estimativo y solicitud. **Faltan cargar los planes reales de los bancos** (hoy se cargan desde Panel → Tablas → Bancos / Planes de financiación).

- Ofertas progresivas: página /ofertas, sección en el inicio, filtro en inventario, precio y cuenta regresiva en vivo, baja por hora o por día. Se cargan desde Panel → Tablas → Ofertas progresivas (falta pantalla propia del panel). Ejemplo N7 en `perfil-elvis.sql`.

## Etapas (estado al 20/11/2026)
1–2. Identidad visual, inicio e inventario — HECHO.
3. Panel administrativo en español — HECHO: todas las secciones visibles, interfaz de Tablas, alta de personal simplificada, roles en español. Las secciones ocultas para Elvis (Taller, Repuestos, Pagos, Contabilidad, Entregas, API) siguen en inglés porque no se usan.
4. Financiación bancaria — HECHO. Bancos y Planes tienen acceso directo en el menú (Financiación). **Faltan las tasas reales de Elvis.**
5. Véndelo en Elvis — HECHO, incluidas las fotos dentro de la ficha del usado en el panel.
6. Calidad — HECHO: datos para Google, velocidad (todas las páginas < 1 s en local), revisión de accesibilidad en celular.
7. Usuarios y roles — HECHO: roles en español (Administrador, Gerente de ventas, Vendedor, Responsable de créditos, Administración…), alta de vendedores probada de punta a punta.

## Lo único que falta (depende de Elvis o de publicar)
- Confirmar con Elvis cuáles de estos planes ofrece en el salón y si hay gastos de otorgamiento/CFT (los bancos no los publican).
- Fotos reales de autos y del salón.
- Publicar: dominio/hosting, almacenamiento de fotos (S3 o similar), Google Search Console y Perfil de Empresa.

## Actualización (19/11/2026)
- Quitada la franja "Propuesta de sitio web — versión de demostración" del sitio.
- Base de datos de ejemplo completa en `deploy/local/` + `docker-compose.yml` para correr todo en la PC (ver `PC-LOCAL.md`).
- Muestra offline regenerada sin la franja (`elvis-muestra-offline.zip`, 14 vehículos).
- Agregadas redes del Linktree: YouTube, Spotify, Instagram y Facebook de "Elvis Viaja", y X (@autoselvis).
- Teléfono fijo ahora marca en formato internacional (+54 11 4259-1365).
- **Por confirmar con Elvis:** la ficha de Google Maps del Linktree dice *Av. Los Quilmes 735, Bernal*; el sitio usa *Andrés Baranda 2134, Quilmes*. ¿Son dos sedes o cambió la dirección?
- Imagen Docker probada de punta a punta (20/11): base de ejemplo, sitio con inventario y acceso al panel.
- Siguen pendientes: panel de administración (traducción final, pantallas propias) y usuarios/roles.

## Ronda automática 1 (20/11/2026)
- Ficha del vehículo en celular: la barra fija ahora tiene botón de WhatsApp con el auto y el precio ya escritos en el mensaje (antes solo había un formulario). Si no hay número cargado, vuelve a mostrar "Consultar". Probado en iPhone SE y iPhone 13, sin desbordes. Captura: `muestra/ficha-barra-whatsapp-celular.png`.

## Ronda automática 2 (20/11/2026)
- SEO: datos estructurados para Google (schema.org). Todas las páginas declaran la agencia (AutoDealer: nombre, dirección, teléfono, email, mapa y redes) y cada ficha declara el vehículo (Car: marca, modelo, año, km, combustible, caja, motor, precio y disponibilidad). Solo usa datos cargados en el panel.
- Al publicar: validar con la "Prueba de resultados enriquecidos" de Google y cargar el sitio en Google Search Console / Perfil de Empresa.

## Bloque completo (20/11/2026)
- Panel traducido: Resumen, Operaciones, Estadísticas, Personal, Organización, Catálogo, Reportes, Tablas (crear/editar/borrar/filtros/paginación), mensajes de error y conteos.
- Menú lateral: accesos directos a Ofertas progresivas, Bancos y Planes de financiación. "Tablas" muestra solo las 17 tablas útiles, con nombres en español.
- Alta de integrante: formulario corto en español (nombre, email, contraseña, rol, teléfono, vendedor / créditos).
- Zona horaria por defecto: Buenos Aires (antes Nueva York; afectaba horarios de citas y ofertas).
- Ficha del usado en el panel: galería con las fotos que mandó el cliente.
- Sitio: enlace "X (Twitter)" del pie más fácil de tocar; página Comparar explica cómo usarla.

## Tasas reales cargadas (20/11/2026)
Fuentes públicas: anuncios de los bancos difundidos por Infobae, La Nación, iProfesional, El Cronista (nov. y sep. 2026).
- Banco Nación "+Autos con BNA" (05/11/2026): préstamo personal sin prenda, tasa fija en pesos, hasta $50 M, hasta 100 %, hasta 72 meses, 0 km y usados de hasta 10 años.
  - 25 % TNA con sueldo/jubilación en el banco + tarjeta BNA + seguro con Nación Seguros.
  - 46 % TNA general.
- Banco Provincia "Acá Tu Auto": hasta $50 M, hasta 100 %, en concesionarias adheridas.
  - Tasa fija en pesos desde 55 % TNA (cobro de haberes en el banco) y desde 65 % (resto, hasta 75 %), 12 a 72 meses.
  - Opción UVA desde UVA + 6 % (12 a 48 meses): el simulador no la calcula; se informa en el texto del plan.
- El simulador ahora suma IVA (21 %) sobre los intereses: reproduce exacto el ejemplo de BNA ($15 M a 36 meses → $662.022 al 25 % y $895.841 al 46 %).
- Se quitó el "Banco de ejemplo".
- Dirección definida: Andrés Baranda 2134, Quilmes, Provincia de Buenos Aires, Argentina.

## Dominio elvisautomotores.com (verificado 20/11/2026)
- Es de Elvis: www.elvisautomotores.com muestra un sitio de Google Sites con su texto institucional, "Elvis Automotores SRL", elvisautomotores@gmail.com y 4259-1365. Secciones: Sobre Nosotros, Vendelo en Elvis, Contacto y Redes.
- Registrado el 09/06/2024 en Squarespace Domains (ex Google Domains); vence el 09/06/2027. DNS en Google Cloud DNS.
- Solo funciona con "www": elvisautomotores.com (sin www) no abre.
- Para publicar el sitio nuevo ahí hace falta que Elvis dé acceso a la cuenta de Squarespace/Google donde está el dominio (o que cambie él los DNS). El sitio viejo de Google Sites se reemplaza.

## Fotos reales de Elvis (20/11/2026)
- Portada y "Nosotros": foto real del frente del salón (Google Maps, subida por la cuenta AUTOMOTORES ELVIS, sep. 2026, 2400×1800). También es la imagen al compartir el link.
- "Compramos tu usado" (inicio): foto del salón por dentro (Instagram, 640×480).
- Originales en `docs/elvis/fotos-redes/`.
- Ficha de Google Maps: 4,1 ★ con 2.404 opiniones, 547 fotos; confirma Andrés Baranda 2134, C1878 Quilmes; el teléfono no está cargado en Maps (sugerirle agregarlo).
- No se pudo bajar más: Google Maps, Facebook e Instagram piden iniciar sesión para ver galerías completas. Las publicaciones recientes de Instagram son cuadros de video con clientes (no se usan caras de clientes).
- Para el inventario real hacen falta fotos de cada auto en buena resolución: pedírselas a Elvis o bajarlas con su cuenta.

## Bloque 20/11/2026 (tarde)
- Portada: accesos "Autos 0 km" y "Autos usados" (también en el menú del celular).
- Ficha del usado: informe de estado (deuda, infracciones, GNC, aire, cubiertas, motor, chapa, pintura, plásticos, interior, mecánica, funcionamiento, llantas). **Datos de ejemplo inventados**: reemplazar por los reales desde el panel (Inventario → vehículo → "Estado del usado").
- Ofertas express: cargando "Precio anterior" en un auto aparece rebajado (precio tachado). Hoy no hay ninguna: se ve el cartel "No hay ofertas express en curso".
- Financiación: botón "Otra cantidad" de cuotas (dentro del rango del plan) y acceso al precalificador.
- **Precalificador** (/precalificador): copia del flujo de captación de Elvis 2.0 (WhatsApp, 0 km/usado, contado/financiado, permuta, tipo de 0 km, cuota, situación laboral, ingresos, tarjetas, créditos, Veraz, cuándo, por qué Elvis, horario, DNI/CUIL). Llega al panel como consulta con todas las respuestas.
  - **Por confirmar con Elvis:** en su sistema dice "la reapertura de la agencia de usados está prevista para el primer trimestre de 2027". No se copió ese texto; en el sitio los usados se muestran normalmente.
- Véndelo en Elvis: patente (obligatoria) y número de motor; selectores con lista debajo; catálogo de 31 marcas / 256 modelos / 769 versiones.
- Contacto: opción WhatsApp, franja mañana/tarde (una o las dos), botón "Quiero que me contacten".
- Botón "Noticias y ofertas por WhatsApp" (canal) en inicio, ofertas y pie.
- Panel en la PC: usuario **123** / contraseña **123** (solo local; cambiar antes de publicar). `INICIAR-ELVIS.bat` levanta todo con Docker Desktop y guarda los datos en la PC.
- Muestra rápida: `INICIAR-MUESTRA.bat` (menús y simulador funcionan; no guarda datos).
- Se quitó del pie la mención a la plantilla base (la licencia sigue en el repositorio).

## Muestra local completa (20/11/2026, noche)
- Todo se guarda en la carpeta `datos/` junto a INICIAR-MUESTRA.bat (consultas, usuarios, autos, ventas, caja, fotos, ajustes del sitio).
- Fotos: galería/archivos o cámara (celular) / webcam (computadora), en Vende tu auto y en el panel.
- Link de la publicación del auto (Vende tu auto y precalificador).
- Panel local (/panel, 123/123): Resumen, Consultas, Autos, Ventas, Caja (cierre con arqueo), Clientes, Sitio (textos, contacto, aviso, colores), Usuarios, Permisos por rol, Actividad. Exportación a Excel en cada sección.
- El sitio público refleja lo cargado en el panel (autos nuevos, precios, ofertas express, vendidos, textos y colores).
- Para la versión online: pasar estas funciones (ventas, caja, permisos, edición del sitio) al panel real con base de datos.
- Ronda 07:27: panel local → Sitio → "Respaldo de datos" (descargar y cargar una copia de todo). Probado.
- Ronda 08:27: muestra local incluye Comparar y Créditos de fotos (antes daban 404); Comparar en español y con datos reales (combustible, caja, motor, deuda, GNC, cubiertas). Auditoría de botones y enlaces de la muestra: 0 rotos.
- Ronda 09:27: formularios de crédito y prueba de manejo probados en la muestra (se guardan). Turnos de prueba de manejo/servicio respetan el horario en español ("9 a 13 h" → 9, 10, 11 y 12 h) y los días "Cerrado" (sábado y domingo).
- Ronda 10:27: el calendario de prueba de manejo y de servicio deshabilita los días cerrados (sábados y domingos según el horario cargado).
- Ronda 11:27: panel local revisado en iPhone SE y iPad (sin desbordes ni botones chicos). Ficha del auto: botón Compartir (menú del celular o copia el enlace).
- Ronda 12:27: servidor.ps1 sin caracteres especiales y con BOM UTF-8 (evita que Windows PowerShell 5.1 lo lea mal y no arranque).
- Ronda 13:28: Consultas del panel local con buscador (nombre, teléfono, email, patente, auto) y filtro por estado.
- Ronda 14:28: Ventas del panel local → botón Comprobante (imprimir o guardar en PDF; documento interno, no fiscal).
- Ronda 15:27: Consultas del panel local muestran prioridad (alta/media/baja) de cada precalificación según sus respuestas, para ordenar a quién llamar primero.
- Ronda 16:27: tarjetas del Resumen del panel local llevan a su sección (Consultas nuevas abre Consultas filtradas). Fecha del comprobante en formato 20/11/2026 verificada.

### Ronda 20/11 17:30 — catálogo ampliado
- Catálogo: 55+ marcas (se sumaron Abarth, Changan, DFSK, Foton, GAC, Geely, Great Wall, GWM, JAC, Lexus, MG, Maxus, Smart, etc.) y modelos Ford faltantes (F-100, Focus II, S-Max…).
- Listas de marca con grupo "Más populares" arriba (Vende tu auto, Precalificador, panel Autos).

### Ronda 20/11 18:30 — catálogo completo
- Catálogo con CSV del usuario: 59 marcas, 1106 modelos, ~10.900 versiones (docs/elvis/*.csv).
- Años 1900 → año actual+1; marca/modelo/versión filtrados por año de fabricación (los que siguen en producción quedan abiertos a futuro).
- Opción "Aquí no aparece el mío" en marca, modelo y versión.
- Pendiente: hacer lo mismo en el filtro del inventario si se quiere.

### Ronda 20/11 19:30
- Precalificador (permuta): Año primero, luego Marca/Modelo filtrados por año y nuevo campo Versión.
- Ícono de pestaña: isotipo AE original (también en la muestra).
- El filtro del inventario usa las marcas del stock real (correcto, no usa el catálogo).

### 20/11 20:00 — ofertas, rifa, patente, títulos
- Panel → "Ofertas y rifas": renombrar Express/Progresivas/Rifa, crear/editar/ocultar/borrar secciones propias, rifas (crear, vender números, reservas desde la web, marcar pagado, liberar, sortear al azar entre pagados).
- Autos: campo Patente (buscable) y "Mostrar en ofertas" (No / Express / Progresiva con precio inicial, baja, cada cuánto, precio final y fecha / sección propia).
- /ofertas: secciones propias y rifa con grilla de números; en la muestra offline la progresiva (Meriva N7) queda siempre en curso.
- Títulos de pestaña "AE: Sección"; favicon con trazo más grueso.
- Pendiente online: pasar secciones y rifas a la base real. Rifas requieren autorización (Lotería de la Provincia).

### 20/11 20:10 — responsive, navegadores, analítica
- Auditoría de desborde horizontal a 320/360/768/1024/1440 px en 11 páginas: sin problemas.
- Analítica local en Resumen: visitas por día, páginas más vistas, conversión (consultas/visitas) y tiempo típico de carga. Sin servicios externos.
- Navegadores: probado solo en Chromium (Firefox/Safari no disponibles en el entorno). Pendiente: probar en Safari de iPhone y Firefox reales.
- Online: conectar analítica real (p. ej. Google Analytics o Plausible) cuando se publique.

### Ronda 20/11 20:30
- Panel: auditoría responsive con sesión iniciada (todas las pestañas a 320/768/1280 px): sin desbordes.
- Inicio: la oferta progresiva de la muestra offline también queda siempre en curso (antes solo en /ofertas).

### Ronda 20/11 21:30
- Prueba de manejo y turnos de taller: la confirmación mostraba fecha y hora en inglés ("Wed, Nov 25 · 9:00 AM"); ahora "miércoles, 25 de noviembre de 2026 · 09:00". Etiquetas del resumen del taller en español y precios con formato argentino.

### Ronda 20/11 22:30
- Revisión de textos en inglés visibles en 12 páginas: ninguno.
- Quitado el botón "Taller" de Contacto y de Mi cuenta (Elvis no tiene taller; /service redirige a Contacto y en la muestra daba 404). /service ahora existe en la muestra por si llega un enlace viejo.
- Recorrido de enlaces internos en la muestra: 35 páginas, ninguna rota.

### Ronda 20/11 23:30
- Muestra offline: guardado en la carpeta "datos" en fila (una escritura por vez, siempre la última). Antes, dos guardados seguidos podían llegar desordenados y pisar datos. Probado 3 veces: lo guardado en un navegador aparece en otro navegador nuevo (patente y rifa).

### Ronda 21/11 00:30
- "Vende tu auto" probado de punta a punta en celular: OK.
- Consultas: las reservas de rifa aparecían "Sin nombre" y sin tipo; ahora muestran el nombre y el tipo "Rifa" (filtrable).

### Ronda 21/11 01:30
- Probados de punta a punta: Financiación (celular) y Contacto (celular y escritorio): OK.
- Contacto: la confirmación ahora muestra también el horario elegido ("Por la mañana y por la tarde").

### Ronda 21/11 02:30
- Probado: alta de auto con foto desde el panel y que aparezca en la web (inicio, usados, ofertas, ficha): OK.
- Panel → Autos: la lista muestra la patente de cada auto.

### 21/11 02:40 — /ofertas con filtros
- Quitados los botones de arriba (Ofertas express / Progresivas / canal de WhatsApp).
- Filtros sobre las ofertas disponibles: tipo de oferta, 0 km/usado, marca, modelo, año desde/hasta, tipo de vehículo, tracción, tipo de tracción, combustible, caja, precio y km máximos. Las opciones muestran solo lo que existe en las ofertas.
- Orden: primero las secciones con ofertas disponibles; las vacías al final.
- Nuevos campos de auto en el panel: tipo de vehículo, tracción y tipo de tracción (si no se cargan, se deducen del modelo/versión).
- Datos de ejemplo: 4 autos de la base demo con precio anterior (ofertas express) en deploy/local/02-ofertas-ejemplo.sql.
- Online: carrocería/tracción hoy se deducen; cuando se publique, sumar esos campos a la base real.

### Ronda 21/11 03:30
- Ficha de cada auto: muestra Tipo de vehículo y Tracción (ej. Hilux: Pickup · 4x4 conectable), igual que los filtros de Ofertas.
- Pendiente opcional: sumar estos filtros también al Inventario.

### Ronda 21/11 04:30
- Panel → Autos: botón "Exportar a Excel" (CSV) con año, marca, modelo, versión, patente, stock, 0 km/usado, tipo de vehículo, tracción, km, precio, precio anterior, estado y oferta. Respeta el buscador.
- Filtros de carrocería/tracción en Inventario: quedan para cuando se pasen esos campos a la base real (hoy el inventario filtra en el servidor).
- /ofertas: en celular y tablet los filtros arrancan plegados (botón Filtrar); en escritorio siempre visibles.

### 21/11 05:40 — ventas con cliente y contrato, área de clientes
- Ventas: cliente registrado obligatorio (elegir de la lista o registrarlo en el momento: nombre, apellido, DNI, email, teléfono, domicilio), contrato adjunto (PDF/Word/foto, se guarda en "datos").
- Mails: AGENTS.md no permite construir envío automático de emails; quedan botones que abren el programa de correo con el mail de registro y el del contrato ya escritos (el contrato se adjunta a mano).
- Menú "Clientes" arriba; ingreso unificado (personal y clientes) con "Crear usuario" y "Olvidé mi usuario o contraseña" (muestra el usuario y ofrece pedir nueva contraseña por WhatsApp). Área de cliente: datos, compras y descarga del contrato.
- Pie: "Términos y condiciones de uso" (texto sin completar, modo demostrativo). Quitado "Créditos de fotos" del pie.
- Inventario → Filtros: título con la tipografía de la marca (mayúsculas), "Solo oferta progresiva" ahora es un botón dorado como los demás (antes casilla gris del sistema). Casillas de todo el sitio con el dorado de la marca.
- Filtros (Inventario y Ofertas): kilometraje "Desde / Hasta" (nuevo mínimo); se oculta y se limpia al elegir 0 km. Textos de los filtros centrados.
- Filtros del inventario: panel con borde y margen interno (antes pegado a los bordes), columna más ancha. Precio y kilometraje con puntos de miles al escribir (filtros de Inventario y Ofertas, y campos de precio/km/montos del panel).
- Logos de marcas (55, de las URLs que pasó el usuario) en public/images/marcas; se muestran en las listas de marca (Vende tu auto, Precalificador, panel Autos, filtros de Ofertas). Sin logo: Chrysler, Dodge, Land Rover y SEAT (no estaban en la lista).
- Encabezado: en escritorio el botón de WhatsApp es solo ícono para que no se superponga con el menú (incluido "Clientes"); revisado de 768 a 2560 px sin choques.
- Foto principal y del salón: se cargan directo del archivo (sin /_next/image), por si el iniciador de Windows no las sirve. Pendiente: el usuario ve la portada oscura/sin foto al abrir con el .bat (con file:// se ve bien); falta diagnosticar en su PC.
- Muestra: con el .bat se veía sin foto ni dorados por una copia vieja guardada en el navegador (en incógnito andaba). servidor.ps1 ahora manda Cache-Control no-store para páginas/datos y no-cache para el resto. LEEME: Ctrl+F5.

### Ronda 24/11 09:30
- Panel → Clientes: sección "Clientes con cuenta" con botón "Nueva contraseña" / "Crear acceso" (genera una de 6 números que se le pasa al cliente). Probado: el cliente entra con su DNI y la nueva contraseña.

### Ronda 24/11 10:30
- Inventario → filtro Marca: muestra el logo de cada marca (12 de 12 marcas del stock demo).

### Ronda 24/11 11:30
- Ofertas → filtros: precio "Desde / Hasta" (antes solo hasta), igual que en Inventario.

### Ronda 24/11 12:30
- Área de clientes: sección "Tus consultas" (las que hizo con su email, teléfono o DNI) con su estado.

### Ronda 24/11 13:30
- Área de clientes: "Cambiar mi contraseña" (pide la actual). Probado en celular.

### Ronda 24/11 14:30
- Revisión de 12 páginas en celular y escritorio: sin errores.
- Ofertas: selector de orden (Mayor descuento, Menor precio, Mayor precio, Más nuevos).

### Ronda 24/11 15:30
- Rifas: botón "Excel" que baja los números vendidos/reservados (número, nombre, teléfono, estado, fecha, ganador).

### Ronda 24/11 20:30 (puntos de LISTA-COMPLETA que dependían de mí)
Hechos: 19, 24, 25, 26, 29, 31, 32, 33–41, 44, 45, 46 (detalle en `LISTA-COMPLETA.md`).
Quedan: 17 (pasar a la base real lo que vive en la muestra; incluye 28), 22 (respaldos online, depende del hosting), 30 (patente parcial: lo decide Elvis), 27 (cuando haya fotos propias).
- Contacto: se muestran ventas@, usados@, creditos@, posventa@, pagos@, administracion@ e info@elvisautomotores.com. Hay que confirmar con Elvis que esas casillas existan (o cuáles quiere) y que el dominio tenga el correo configurado.
- Muestra para celular Android sin internet: `docs/elvis/muestra-android/elvis-muestra-celular.html` (un solo archivo; se ve el diseño, sin botones ni formularios). Se regenera con `docs/elvis/generar-muestra-celular.js`.
- Horarios lun–vie en todo el sitio como "Sin cita: 9 a 13 h / Con cita: por la tarde, solo con cita asignada".

- 0 km con fotos oficiales enlazadas (sin descargar): Fiat 600, Titano y Toro 2026 (unidades de ejemplo en la muestra). Sin internet se ve "Foto próximamente". Faltan los HTML de Cronos, Amarok, Tracker, Tiggo 4, C3, 208, Kardian, Hilux.
- Código depurado: sin menciones a la plantilla base; fotos de demo de la plantilla reemplazadas por "Foto próximamente". LICENSE solo en el repositorio (no se publica en la web ni en las muestras).

## Tótem de bienvenida para el salón (02/12/2026)
- Pantalla táctil en **`/totem`** (abrir en el navegador de la tablet o monitor táctil, a pantalla completa / modo quiosco). Fondo negro con el isotipo AE.
- Recorrido: saludo → cómo registrarse (**DNI**, **celular** o **sin datos**) → nombre (opcional, teclado en pantalla) → **motivo de visita** → qué auto trae (opcional, solo en venta / plan canje / 0 km como parte de pago) → "¡Gracias!" con **número de turno** del día. Vuelve solo al inicio si nadie toca la pantalla.
- Motivos: Comprar un 0 km, Comprar un usado, Vender mi auto, Plan canje, Entregar mi 0 km (desactivado de entrada: "quizás"), Financiación, Retirar mi unidad, Tengo una cita, Gestoría y papeles (desactivado), Otro motivo.
- **Todo se activa y desactiva** desde Panel → Ventas → **Tótem → Opciones del tótem** (formas de registrarse, cada motivo, pedir nombre, preguntar el auto, número de turno, textos y tiempo de espera). La pantalla toma los cambios en menos de un minuto. Solo el Administrador puede cambiar opciones.
- Panel → Ventas → **Tótem → Fila de espera**: quién llegó, hace cuánto espera, motivo, DNI/celular, si ya vino antes, enlace a WhatsApp y a la ficha del cliente (si el celular coincide). Botones Atender / Atendido / Se fue. Se actualiza solo cada 20 s.
- **A confirmar con Elvis:** qué motivos quiere mostrar (¿acepta 0 km como parte de pago? ¿vende usados?), qué tablet o pantalla va a usar y dónde va en el salón.
- ~~Siguiente paso posible: que una visita con celular cree automáticamente una consulta en el CRM.~~ Hecho (02/12/2026), ver abajo.
- **Código de turno estilo banco (03/12/2026)**: al terminar, el cliente ve un código en lugar de un número correlativo. Se elige en Panel → Tótem → Opciones → *Código de turno* (con vista previa):
  - Solo número: **Correlativo** (001, 002…) o **Número aleatorio** (4827).
  - Letra y número: **Letra según el motivo** (A001; cada letra con su orden), **Dos letras según el motivo** (PC001 = Plan canje), **Letra rotativa** (A001…A999, después B001), **Letra del motivo + número aleatorio** (A-583), **Código aleatorio** (KXP-47) y **Código aleatorio corto** (3U2K).
  - Los aleatorios no se pueden adivinar ni dejan ver cuánta gente vino (el panel los marca "No se puede adivinar"); no se repiten en el día.
  - Se eligen también la cantidad de dígitos (2, 3 o 4), el separador (automático, sin separador, guion o espacio) y las letras de cada motivo. Todo vuelve a empezar cada día. En la fila de espera del panel se ve el código para llamar al cliente.
  - **A decidir con Elvis:** qué formato prefiere.
- Capturas: `docs/elvis/totem/` (7 = código en pantalla, 8 = fila de espera, 10 y 11 = formatos del código).
- **Visita con celular → consulta en el CRM (02/12/2026)**: si el cliente deja su celular, la visita queda como consulta en Panel → Ventas → **Consultas** (origen "Visitó la agencia", con motivo, código de turno y auto que trae en las notas), vinculada a su ficha de cliente (se crea si no existía). En la fila de espera aparece el enlace "consulta en el CRM". Se apaga en Opciones del tótem → *Crear consulta en el CRM*. Capturas `docs/elvis/totem/12` a `14`.

## Integraciones: Google, Microsoft, API propia e inteligencia artificial (02/12/2026)
Panel → Administración → **Integraciones** (solo Administrador). Capturas: `docs/elvis/integraciones/`.
- **Avisos a otros servicios** (webhooks): cuando entra una consulta (web, financiación, permuta, turnos, tótem o API), llega alguien al salón o cambia el estado de una visita, el sistema avisa en el momento a:
  - **Google**: Google Chat (mensaje en un espacio) y Google Sheets (una fila por aviso, con el Apps Script que muestra la pantalla).
  - **Microsoft**: Teams (tarjeta en un canal) y Power Automate (desde ahí Excel, Outlook o Dynamics 365).
  - **Otros**: Slack, Zapier, Make, n8n o un sistema propio (JSON firmado con `X-Elvis-Signature`, HMAC-SHA256).
  - Botón "Enviar prueba" y estado de cada conexión (último envío, respuesta, error). Cada aviso sale una sola vez, en el momento: no hay colas ni reintentos.
- **API para servicios propios**: `/api/v1` con documentación OpenAPI en `/api/v1/openapi.json` (sirve para Postman, Power Automate, n8n, Make y para darle acceso a una IA como ChatGPT, Gemini o Claude). Autos (`/vehicles`), consultas (`/leads`, leer y cargar) y visitas del tótem (`/totem/visits`). Se usa con las **Claves de API** (ahora visibles en el menú), cada una solo con los permisos que necesita.
- **Inteligencia artificial, cualquier proveedor**: el asistente del panel puede usar OpenAI (ChatGPT), Anthropic (Claude), Google Gemini, Microsoft Azure OpenAI, Mistral, Groq, DeepSeek, xAI (Grok), OpenRouter, un modelo propio con Ollama/LM Studio, o cualquier otro compatible con OpenAI ("Personalizado"). La clave se guarda cifrada; botón "Probar conexión". Si no se configura nada, sigue usando OpenRouter con las variables del servidor como antes.
- **A definir con Elvis:** qué usan en la agencia (¿Google Workspace o Microsoft 365?) para conectar el canal donde los vendedores reciben los avisos, y qué proveedor de IA quiere pagar (hace falta su clave).

## Pantalla de turnos para TV (03/12/2026)
- Un televisor en la sala de espera abre **`/totem/pantalla`** (navegador a pantalla completa; sirve horizontal o vertical). Muestra:
  - **Llamando ahora**: el código en grande (y "Te atiende Juan"), con destello, aviso sonoro y el código dicho en voz alta.
  - **Llamados recientemente**: los últimos llamados (por defecto los de los últimos 20 minutos).
  - **Próximos**: quién sigue en la fila, en orden, con el motivo.
- En Panel → Tótem → Fila de espera, el botón **Llamar** (antes "Atender") pone el código en la TV y **Volver a llamar** lo repite.
- Opciones del tótem → *Pantalla de turnos (TV)*: encenderla, mostrar nombre (Marta G.) o solo códigos (por defecto, por privacidad), mostrar el asesor, sonido y voz, título y minutos que se ven los llamados. Nunca muestra DNI ni celular.
- El sonido: el navegador del TV pide tocar una vez "Activar el sonido" al abrir la pantalla (o configurar Chrome en modo quiosco con reproducción automática permitida).
- Capturas: `docs/elvis/totem/15` (TV), `16` (botones Llamar), `17` (opciones), `18` (TV vertical).
- **A confirmar con Elvis:** qué TV usa (horizontal o vertical) y si quiere que se vean los nombres o solo los códigos.

## Lugares, recorridos y llamados con voz (03/12/2026)
Todo se activa o desactiva desde Panel → Tótem → Opciones del tótem.
- **Lugares de atención** (pestaña *Lugares*): Recepción, Box 1, Financiación, Caja… con nombre o número, **cómo llegar** (opcional, se muestra y se dice solo si se activa) y quién atiende ahí. **Cada usuario tiene su lugar** ("Mi lugar"): al tocar *Llamar* sin elegir, el cliente va a ese lugar.
- **Pasar al siguiente punto**: en la fila, a quien está en atención se lo puede *Llamar ahí* (al siguiente lugar, ya) o *Pasar a la fila* de ese lugar: queda "Espera para Financiación" hasta que lo llamen desde ahí. En la TV se ve "para Financiación" en Próximos.
- **Recorridos aprendidos**: cada llamado queda registrado. Con 3 o más casos, el panel sugiere a dónde llamar o mandar a cada cliente según su motivo ("Sugerido: Financiación (7 de 10)") y muestra los recorridos habituales (ej.: Plan canje → Recepción → Box 1 → Financiación).
- **Frase del llamado** personalizable completa, en pantalla y en voz alta, con datos ({codigo}, {nombre}, {asesor}, {lugar}, {indicaciones}, {motivo}) y partes opcionales entre corchetes.
- **Sonido de llamado**: campanita, ding-dong, campana, aeropuerto, suave, un MP3 propio o ninguno; volumen y repetir 1, 2 o 3 veces. Botón "Probar sonido".
- **Voz**: sin voz, voz del navegador (gratis) o **voz con IA** (OpenAI o compatible, Google, Azure —voces argentinas— o ElevenLabs). El texto puede ser la frase fija o **redactado por la IA** explicando a dónde ir. Cada frase nueva crea un audio nuevo **una sola vez**; si el texto no cambia, se repite siempre el mismo audio. Botón "Probar anuncio".
- API: `PATCH /api/v1/totem/visits/{id}` acepta `action` (call, recall, transfer, done, left, requeue) y `locationId`.
- Capturas: `docs/elvis/totem/19` (fila con lugares y sugerencias), `20` (TV con lugar y cómo llegar), `21` (lugares y recorridos), `22`–`25` (opciones: lugares, frase, sonido, voz con IA).
- **A confirmar con Elvis:** la lista real de lugares del salón (boxes, escritorios, caja) y cómo llegar a cada uno; qué voz le gusta (probar la del navegador gratis y una con IA). Para la voz con IA hace falta una clave del servicio elegido.

## Versión para Smart TV — Elvis TV (03/12/2026)
- **App de Android TV** (`apps/tv-android/`) y **asistente web** para cualquier Smart TV (`/tv-app`), conectados por Wi-Fi o cable.
- Conexión **automática** (busca el sistema en la red del local o en el punto de configuración) o **manual** (se escribe la dirección).
- Pasos de configuración en el TV: conexión, vincular con código, **horizontal o vertical**, qué muestra (turnos o tótem), **tema oscuro, claro, amarillo o personalizado**, **imagen de fondo**, nombre y bordes, actualizaciones.
- Se maneja con **control remoto, teclado o mouse**; **teclado en pantalla** para textos, números y direcciones.
- Panel → Tótem → **Pantallas (TV)**: vincular, ver en línea, editar cada pantalla, desactivar. Opción de vincular solos los TV del local.
- **Configuración automática**: un archivo JSON en una dirección que se define más adelante. De ahí los TV toman la dirección del sistema, las versiones nuevas de la app (se descargan, verifican e instalan solas) y la apariencia.
- Guía y formato del archivo: `docs/elvis/tv/README.md`. Capturas: `docs/elvis/tv/01`–`22`.
- **Falta**:
  - Compilar el APK: correr la acción *App Elvis TV (Android)* en GitHub (acepta las licencias del SDK de Android). Aquí no se pudo compilar sin aceptar esas licencias.
  - Crear y guardar la **clave de firma** de la app (secretos del repositorio); sin la misma clave no se puede actualizar sola.
  - Definir la **dirección del punto de configuración** y del sistema publicado.
  - Para instalar sin confirmar en el TV: dejar el TV en **modo kiosco** (propietario del dispositivo).
  - **A confirmar con Elvis:** marca y modelo de los TV (Android TV / Google TV u otro) y cómo van colgados.

## App del celular y la tablet — Elvis Clientes (03/12/2026)

- Lista: `/movil`. Se instala desde el navegador en Android, iPhone y iPad (sin tienda), se actualiza sola, funciona sin internet y sincroniza con el panel. Guía y capturas: `docs/elvis/movil/README.md`.
- Para mostrar al dueño: abrir `/movil` en un celular, instalarla, cargar un cliente con el modo avión activado y ver cómo aparece en el panel al volver la conexión.
- Opcional (depende de Elvis): publicarla también en Google Play / App Store. Requiere cuenta de Google Play Console (pago único) y Apple Developer (anual). No hace falta para usarla.

## Actualizaciones automáticas configurables y firma de la app (03/12/2026)

- Celular/tablet (`/movil` → Ajustes) y TV (panel → Pantallas (TV) → Editar, o menú del TV): actualizar sola sí/no, cada cuánto buscar (1 h a 1 día) y a qué hora instalar (apenas esté o en un horario). En el celular también: sincronizar solo en un horario.
- Tablet acostada / computadora: lista y ficha lado a lado. Probado de 320 px a 1920 px sin desplazamiento lateral.
- Firma de la app del TV: **hecha y cargada en GitHub** (los APK salen firmados; huella `F6:EF:5C:…:4C:9D`). Copias en la PC: `C:\Users\…\ElvisFirmas`, `D:\Respaldos\ElvisFirmas` y `E:\Respaldos\ElvisFirmas`. Recomendado: una copia más en un pendrive fuera de la oficina.
## Club, acceso y puntos (muestra sin servidor)
- Un solo acceso en /panel para personal (admin / moderador) y miembros: crear usuario, ingresar, olvidé mi contraseña.
- Membresía del Club con pago simulado ($ 15.000/mes). Falta conectar Mercado Pago real.
- Puntos: 500 de bienvenida + 1.000 por mes; +300 en "Adivina qué auto es", +500 en "Adivina el precio" (dentro del 5 %). Canjes con código CANJE-…
  Pendiente: definir con Elvis los premios y su valor en puntos; guardar los puntos en la base de datos (hoy viven en el navegador).
- Se quitó compra/venta (inventario, ofertas, financiación, tasación, comparador, prueba de manejo): todo en persona.
- Hecho (dic 2026): pie corto, Contacto pasó a "Cómo llegar" (sin formulario), Nosotros sin bloque de visita, Mi cuenta sin compras/consultas, Club en 3 grupos, WhatsApp flotante lleva al Canal (solo novedades), /rey y /rey/salon eliminadas. Detalle en docs/elvis/SITIO-TEXTOS.md.
- Confirmado: la subasta queda en el Club. Confirmar con Elvis: "Pregúntale a Elvis"; reemplazar reseñas de ejemplo por reales.
- Google Maps: la ficha "AUTOMOTORES ELVIS" (con las reseñas) sigue en el LOCAL ANTERIOR, a ~5 km. Elvis tiene que cambiar la dirección a Andrés Baranda 2134 en su Perfil de Empresa de Google (las reseñas se mantienen). Mientras tanto, todos los enlaces del sitio llevan al local actual.

## Tótem y recepción — revisión de pedidos (08/12/2026)
- Hecho: tótem con/sin datos (DNI, celular), motivos (todos juntos o por grupos), códigos tipo banco y formatos, CRM + webhooks Google/Microsoft + API + IA, Pantalla de turnos, lugares y frases de llamado, recorridos aprendidos, voz con IA, app Elvis TV (red automática/manual, orientación, temas, control remoto, actualizaciones), app del celular/tablet con actualizaciones configurables.
- Versión offline (`docs/elvis/totem-offline/totem-offline.html`): Configuraciones táctil organizada como en el celular (reglas en `docs/elvis/REGLAS-CONFIGURACIONES.md`), sonidos reales de autos, Amplificar, temas/imágenes/sonidos propios, contraseña + Google Authenticator, pantalla completa, ocultar el botón del menú (se muestra manteniendo apretada la esquina 5–30 s, configurable) y bloquear el menú con contraseña.
- **Falta**: pasar esas opciones de la versión offline al Panel del sistema real (hoy solo existen en el HTML offline).
- **Repaso visual (09/12/2026)**: los 10 temas × 31 pantallas, con simulación de luz de sala y sol: `docs/elvis/repaso-visual/REPASO.md`. Encontró 8 errores concretos (ej. el "1" del próximo turno invisible en Elvis noche, textos invisibles en temas claros) y propone 5 planes. **Falta**: elegir plan y aplicarlo.
- **Hecho (09/12/2026, offline)**: se aplicaron los 5 planes del repaso visual (Luz y pantalla en Este equipo, tema de noche, pantalla de prueba, vista con luz en el editor). En el tótem: DNI → celular y celular → DNI opcionales, teclado físico, "Sin datos" pasa a "Con mi nombre" (pide siempre el nombre), texto y descripción editables de cada forma de registrarse, "Prefiero no decirlo" configurable en cada paso, buscador en Configuraciones y "Ocultar el botón del menú" también en Seguridad. **Falta** pasarlo a la web.
- **Hecho (09/12/2026, offline)**: "Amplificar" rehecho (antes un limitador a −3 dB anulaba casi toda la subida y recortaba picos; ahora compresor + subida + recorte suave: ×3 ≈ +12 dB sin distorsión; también afecta a la web porque es `features/totem/sounds.ts`). Nueva página Sonido › "Editar y recortar audio" (marcar inicio y final, escuchar, guardar como sonido propio o reemplazarlo). **Falta** el recorte en la web.
- **Hecho (09/12/2026, offline)**: revisión automática de cómo se ve (`docs/elvis/totem-offline/revisar.mjs`), corre sola en cada armado del HTML y frena si encuentra bordes dobles, tarjetas sin borde, poco contraste, cosas que se salen o texto cortado. Ya corrigió: bordes dobles en todos los campos de texto y en Copia de seguridad, "Crear un tema propio" sin borde, nombres de motivos y resúmenes cortados en el celular.
- **Hecho (09/12/2026, offline)**: fondos propios: "Subir una imagen" en cada grilla de fondos; quedan guardados en la lista junto a los incluidos y se pueden usar en bienvenida, demás pasos, Pantalla de turnos y Recepción. **Falta**: las 4 fotos de fachada que mandó el dueño por chat no llegaron como archivo (se pueden subir con ese botón o mandarlas adjuntas para incluirlas de fábrica).
- **Falta**: los sonidos de `C:\Users\cristiantt\Downloads` (la PC no estaba conectada).
- **No se hace**: revisión "automática y recurrente" como proceso en segundo plano (las reglas del proyecto no permiten procesos programados); se revisa en cada sesión.
- Punto de configuración automática de las TV: listo para usar cuando definan la dirección.
