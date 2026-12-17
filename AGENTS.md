# Agent rules

NEVER build outbox/texting/email notification machinery or cron/worker services. External events = webhooks (features/webhooks) only.

## Plataforma base (white-label)
This repo is a reusable base for many sites. Never hard-code a business name, logo, colors, photos, links or copy in components:
- Brand, domain, theme, images, texts and module switches live in `site.config.ts` (types in `features/site/types.ts`).
- Read them through `features/site` (`site`, `isEnabled`, `isPathEnabled`). Every new route must be added to `ROUTE_FEATURES` there if it belongs to a module.
- Contact data, hours, WhatsApp and currency come from store settings (dashboard → Configuración), not from code.
- See `docs/SITIO.md` for how a new project is set up.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
