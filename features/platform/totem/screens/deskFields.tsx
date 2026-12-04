'use client'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

// Controles compartidos de Panel → Tótem.

export function ToggleRow({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3">
      <span className="min-w-0">
        <span className="block text-[14px] font-medium">{label}</span>
        {hint && <span className="block text-[12px] text-muted-foreground">{hint}</span>}
      </span>
      <span className="flex shrink-0 items-center gap-2 text-[12px] text-muted-foreground">
        {checked ? 'Activo' : 'Inactivo'}
        <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} aria-label={label} />
      </span>
    </label>
  )
}

export function TextRow({ label, value, max, onChange, disabled }: { label: string; value: string; max: number; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      <Input value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} disabled={disabled} />
    </div>
  )
}

export function ChoiceGroup<T extends string>({ label, value, options, onChange, disabled }: {
  label: string
  value: T
  options: ReadonlyArray<{ value: T; label: string; hint: string }>
  onChange: (v: T) => void
  disabled?: boolean
}) {
  return (
    <fieldset className="grid gap-2" disabled={disabled}>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o.value} className={`flex cursor-pointer gap-3 rounded-md border bg-card px-4 py-3 ${value === o.value ? 'border-foreground ring-1 ring-foreground' : ''}`}>
            <input type="radio" className="mt-1 accent-current" checked={value === o.value} onChange={() => onChange(o.value)} />
            <span>
              <span className="block text-[14px] font-medium">{o.label}</span>
              <span className="block text-[12px] text-muted-foreground">{o.hint}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function NativeSelect({ value, onChange, children, label, className = '', disabled }: {
  value: string
  onChange: (v: string) => void
  children: React.ReactNode
  label: string
  className?: string
  disabled?: boolean
}) {
  return (
    <select
      aria-label={label}
      className={`h-9 rounded-md border bg-background px-2 text-[13px] md:h-8 ${className}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
    >
      {children}
    </select>
  )
}
