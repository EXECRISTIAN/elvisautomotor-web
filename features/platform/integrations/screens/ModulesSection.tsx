'use client'

// Pestaña "Módulos": qué integraciones trae la base, si están encendidas y qué datos les faltan.
// Solo lectura: se cambian en site.config.ts (datos públicos y módulos) y en .env (claves).
import type { IntegrationStatus } from '@/features/integrations/registry'
import { Code, DeskSection, Notice, Status } from '@/features/platform/components/desk'

function state(item: IntegrationStatus) {
  if (!item.enabled) return { tone: 'idle' as const, text: 'Apagado' }
  if (item.needsNothing) return { tone: 'ok' as const, text: 'Disponible' }
  if (!item.configured) return item.started ? { tone: 'warn' as const, text: 'Faltan datos' } : { tone: 'idle' as const, text: 'Sin configurar' }
  return { tone: 'ok' as const, text: 'Activo' }
}

export function ModulesSection({ items }: { items: IntegrationStatus[] }) {
  const groups = Array.from(new Set(items.map((item) => item.category)))
  return (
    <div className="space-y-6">
      <Notice>
        Cada módulo es independiente: si está apagado o le faltan datos, no se carga y el resto del sitio sigue igual.
        Se prenden y apagan en <Code>site.config.ts</Code> (<Code>features.integrations</Code>) o con la variable{' '}
        <Code>SITE_FEATURES</Code>; las claves secretas van en el archivo <Code>.env</Code> del servidor. Guía: <Code>docs/INTEGRACIONES.md</Code>.
      </Notice>
      {groups.map((group) => (
        <DeskSection key={group} title={group} count={items.filter((item) => item.category === group).length}>
          <ul className="divide-y rounded-md border">
            {items.filter((item) => item.category === group).map((item) => {
              const s = state(item)
              return (
                <li key={item.id} className="flex flex-col gap-1 p-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-medium">{item.name}</p>
                    <p className="text-[13px] text-muted-foreground">{item.description}</p>
                    {item.enabled && item.missing.length > 0 && (
                      <p className="text-[12px] text-muted-foreground">{item.started ? 'Falta' : 'Para usarlo'}: {item.missing.map((m, i) => <span key={m}>{i > 0 && ', '}<Code>{m}</Code></span>)}</p>
                    )}
                    {item.active && item.suggested.length > 0 && (
                      <p className="text-[12px] text-muted-foreground">Recomendado: {item.suggested.map((m, i) => <span key={m}>{i > 0 && ', '}<Code>{m}</Code></span>)}</p>
                    )}
                    {item.feature && <p className="text-[12px] text-muted-foreground">Módulo: <Code>{item.feature}</Code></p>}
                  </div>
                  <Status tone={s.tone}>{s.text}</Status>
                </li>
              )
            })}
          </ul>
        </DeskSection>
      ))}
    </div>
  )
}
