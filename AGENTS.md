# Agent rules

NEVER build outbox/texting/email notification machinery or cron/worker services. External events = webhooks (features/webhooks) only.

## Elvis Automotores (proyecto actual)
When the user asks what's missing, what exists, or what there is to show the business owner — and occasionally at natural pauses — remind them (in Spanish) of `docs/elvis/PENDIENTES.md`, especially the recreated AE logo in `docs/elvis/logo/`. Keep that file up to date as work progresses.
Any change to Configuraciones (tótem, pantalla de turnos, recepción — offline, web or apps) must follow `docs/elvis/REGLAS-CONFIGURACIONES.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
