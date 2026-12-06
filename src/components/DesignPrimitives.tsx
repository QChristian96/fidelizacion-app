import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon } from './Icon'
import { primaryButtonClassName, secondaryButtonClassName } from './ui'

const variants = {
  primary: primaryButtonClassName,
  secondary: secondaryButtonClassName,
  ghost: secondaryButtonClassName + ' border-transparent! bg-transparent! hover:bg-fidelia-mint!',
  reward: primaryButtonClassName + ' bg-fidelia-gold! text-fidelia-ink! hover:bg-[#f3c85a]!',
  destructive: primaryButtonClassName + ' bg-red-700! hover:bg-red-800!',
}

export function Button({ variant = 'primary', loading = false, disabled, children, className = '', type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants; loading?: boolean }) {
  return <button {...props} type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={variants[variant] + ' gap-2 disabled:opacity-60 ' + className}>{loading ? <><span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" />Procesando…</> : children}</button>
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={'min-w-0 rounded-[20px] border border-fidelia-line bg-white p-4 ' + className}>{children}</div>
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="space-y-3 py-6 text-center text-fidelia-muted"><Icon name="card" className="mx-auto size-10" /><h2 className="font-bold text-fidelia-ink">{title}</h2>{description && <p className="text-sm">{description}</p>}{action}</div>
}

export function SuccessState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="space-y-3 text-center"><span className="mx-auto grid size-20 place-items-center rounded-full bg-fidelia-mint text-fidelia-brand"><Icon name="check" className="size-10" /></span><div role="status"><h2 className="text-xl font-bold text-fidelia-brand">{title}</h2>{children}</div>{action}</div>
}
