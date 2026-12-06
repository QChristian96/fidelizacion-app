import type { ReactNode } from 'react'

const tones = {
  info: 'border-sky-200 bg-sky-50 text-sky-900',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  error: 'border-red-200 bg-red-50 text-red-900',
}

export type AlertTone = keyof typeof tones

export function Alert({ tone = 'info', children }: { tone?: AlertTone; children: ReactNode }) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm leading-6 ${tones[tone]}`}>
      {children}
    </div>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string
  title: string
  description?: string
}) {
  return (
    <div className="max-w-3xl">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-teal-700">{eyebrow}</p>
      <h1 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      {description ? <p className="mt-4 text-pretty leading-7 text-slate-600">{description}</p> : null}
    </div>
  )
}

const statusStyles: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-900',
  ACTIVE: 'bg-emerald-100 text-emerald-900',
  REJECTED: 'bg-red-100 text-red-900',
  SUSPENDED: 'bg-slate-200 text-slate-800',
  CLOSED: 'bg-slate-200 text-slate-800',
  DRAFT: 'bg-sky-100 text-sky-900',
}

const statusLabels: Record<string, string> = { PENDING: 'En revisión', ACTIVE: 'Activo', REJECTED: 'Rechazado', SUSPENDED: 'Suspendido', CLOSED: 'Cerrado', DRAFT: 'En preparación' }

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold tracking-wide ${statusStyles[status] ?? 'bg-slate-100 text-slate-700'}`}>
      {statusLabels[status] ?? status}
    </span>
  )
}

export function LoadingMessage({ children = 'Cargando…' }: { children?: ReactNode }) {
  return (
    <p role="status" className="text-sm font-semibold text-slate-600">
      {children}
    </p>
  )
}

export function FormField({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-slate-800">{label}</span>
      {hint ? <span className="mt-1 block text-xs leading-5 text-slate-500">{hint}</span> : null}
      <span className="mt-1.5 block">{children}</span>
    </label>
  )
}

export const inputClassName =
  'min-h-12 w-full rounded-xl border border-fidelia-line bg-white px-3 py-2.5 text-base text-slate-950 shadow-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-200 disabled:bg-slate-100 disabled:text-slate-500'

export const primaryButtonClassName =
  'inline-flex min-h-12 items-center justify-center rounded-[14px] bg-fidelia-brand px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-fidelia-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:bg-slate-400'

export const secondaryButtonClassName =
  'inline-flex min-h-12 items-center justify-center rounded-[14px] border border-fidelia-line bg-white px-5 py-2.5 text-sm font-bold text-fidelia-brand transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:text-slate-400'
