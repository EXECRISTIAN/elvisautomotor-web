# Plataforma base — sitio web y panel

Base propia (sin WordPress ni similares) para armar sitios de concesionarias y negocios de autos:
sitio público, panel de administración, tótem de bienvenida, pantallas de TV, app del celular para
el personal, club de miembros, API pública e integraciones.

Cada proyecto se arma cambiando un solo archivo: **`site.config.ts`** (marca, dominio, colores,
imágenes, textos y qué módulos están encendidos). Guía completa en [`docs/SITIO.md`](docs/SITIO.md).

Integraciones listas para usar (analítica, aviso de cookies, anti-spam, asistente de IA, chat,
Mercado Pago, Stripe, correo, API REST, webhooks, MCP, estado del servidor), cada una como módulo
independiente: [`docs/INTEGRACIONES.md`](docs/INTEGRACIONES.md).

Tecnología: Next.js + Keystone 6 (GraphQL) + Prisma/PostgreSQL.

## Uso local

```bash
npm install
cp .env.example .env   # completar DATABASE_URL y SESSION_SECRET
npm run dev
```

Sitio en http://localhost:3000 y panel en http://localhost:3000/dashboard.
