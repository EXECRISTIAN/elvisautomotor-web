# Cómo armar un sitio nuevo con esta base

Esta base tiene todo hecho: sitio público, panel de administración, tótem de bienvenida,
pantallas para Smart TV, app del celular para el personal, club de miembros, API e integraciones.
Cada proyecto solo cambia **un archivo** (`site.config.ts`) y sus imágenes.

## 1. Copiar la base

```bash
git clone <esta-base> mi-proyecto && cd mi-proyecto
npm install
cp .env.example .env          # DATABASE_URL y SESSION_SECRET
npm run dev                   # http://localhost:3000 y http://localhost:3000/dashboard
```

La primera vez, `/dashboard` pide crear el usuario administrador y ofrece cargar datos de
ejemplo (autos, marcas, servicios, roles) o empezar vacío.

## 2. Marca, dominio y diseño — `site.config.ts`

| Sección   | Qué define |
|-----------|------------|
| `brand`   | Nombre, razón social, bajada, descripción, logo (`logo.image`) e isotipo (`logo.mark`). Sin logo, se arma con el nombre en texto + monograma con las iniciales. |
| `domain`  | URL pública (también se puede pisar con `NEXT_PUBLIC_SITE_URL`). |
| `locale`  | Idioma, moneda y zona horaria por defecto. |
| `theme`   | Paleta (`noche`, `grafito`, `claro`), fuente (`Montserrat`, `Inter`, `Poppins`, `Outfit`) y `overrides` de variables CSS sueltas (ej. `'--sf-accent': '#e53935'`). |
| `images`  | Portada (escritorio y celular), imagen para compartir en redes y foto de "Nosotros". Poner los archivos en `public/site/`. |
| `contact` | Enlace de Google Maps, canal de WhatsApp, email de soporte. |
| `social`  | Redes sociales (aparecen en el pie y en el club). |
| `content` | Textos de Nosotros, financiación, toma de usados, preguntas frecuentes, reseñas (solo reales: vacío = no se muestra), marcas destacadas y bancos. |
| `apps`    | Nombres de la app del celular, de las pantallas de TV, título del tótem y nombre del club. |
| `features`| Qué módulos están encendidos (ver abajo). |

Los datos que cambian seguido (teléfono, dirección, horarios, WhatsApp, moneda) se cargan desde el
panel: **Configuración**.

El favicon y los íconos de la app del celular se generan solos con las iniciales y el color de la
marca. Para usar un favicon propio: archivo en `public/` y `brand.favicon` apuntando a él.

## 3. Prender y apagar módulos

En `site.config.ts → features`:

- `storefront.*` — páginas del sitio: inventario, ofertas, financiación, precalificador, vende tu
  auto, prueba de manejo, taller, comparador, nosotros, contacto, mi cuenta, términos, créditos de
  fotos, reseñas, preguntas frecuentes, botón de WhatsApp, panel sin servidor.
- `apps.*` — tótem, pantallas de TV, app del celular, club.
- `platform.*` — cada módulo del panel (consultas, operaciones, financiación, entregas, pagos,
  contabilidad, taller, repuestos, reportes, integraciones, claves de API…).
- `integrations.*` — asistente de IA + MCP, API pública `/api/v1`, cobros online.

Un módulo apagado desaparece de los menús, sus páginas redirigen al inicio (o al panel) y sus
rutas `/api` responden 404. El mapa ruta → módulo está en `features/site/index.ts`
(`ROUTE_FEATURES`).

Sin tocar el archivo, con la variable de entorno `SITE_FEATURES` (se lee al compilar):

```bash
SITE_FEATURES="-apps.club,-apps.tv"          # apaga dos módulos
SITE_FEATURES="-platform.*,+platform.vehicles" # apaga el grupo y deja uno
```

## Catálogo de autos

Las listas de marcas, modelos y versiones (con años) ya vienen cargadas y sirven para cualquier
concesionaria. Las planillas de origen están en `data/catalogo/` (ver `data/catalogo/LEEME.md`);
los logos de marca, en `public/images/marcas/` y `public/images/marcas-bn/`.

## Integraciones

Analítica, anti-spam, asistente de IA, chat, pagos, correo, API y webhooks: cada una se prende
en `site.config.ts` y se configura con sus datos. Guía: [`docs/INTEGRACIONES.md`](INTEGRACIONES.md).

## 4. Apps Android (tótem y TV)

Se compilan desde GitHub Actions (`.github/workflows/android-*.yml`) o a mano:

```bash
cd apps/tv-android && gradle assembleRelease -PappId=com.cliente.tv -PappName="Cliente TV" -PappServer=https://www.cliente.com
cd apps/totem-android && gradle assembleRelease -PappId=com.cliente.totem -PappName="Cliente Tótem"
```

La firma usa los secretos `APP_KEYSTORE_B64`, `APP_KEYSTORE_PASSWORD`, `APP_KEY_ALIAS` y
`APP_KEY_PASSWORD`. El tótem sin internet (`apps/totem-offline`) se regenera con
`node apps/totem-offline/build.mjs`; sus fondos opcionales van en `apps/totem-offline/fondos/`.

## 5. Publicar

- Docker: `docker compose up --build` (o `INICIAR.bat` en Windows).
- Railway: `railway.toml`. Cualquier servidor con Node 20+ y PostgreSQL sirve.
- Fotos de vehículos: bucket S3 compatible (`S3_*` en `.env`).
