import { useEffect } from 'react'
import { Icon } from './Icon'

export type ToastMessage = { id: string; text: string; tone: 'success' | 'info' | 'warning' | 'error' }

export function Toast({ message, onDismiss }: { message: ToastMessage | null; onDismiss: (id: string) => void }) {
  useEffect(() => {
    if (!message || message.tone === 'error' || message.tone === 'warning') return
    const timer = window.setTimeout(() => onDismiss(message.id), 3500)
    return () => window.clearTimeout(timer)
  }, [message, onDismiss])
  return <div className="pointer-events-none fixed inset-x-3 top-[max(1rem,env(safe-area-inset-top))] z-40 mx-auto max-w-sm">
    <div role="status" aria-live="polite" aria-atomic="true" className={message && message.tone !== 'error' ? 'pointer-events-auto flex items-center gap-2 rounded-xl bg-fidelia-dark p-3 text-sm font-semibold text-white shadow-lg' : 'sr-only'}>{message && message.tone !== 'error' && <><span className="flex-1">{message.text}</span><button type="button" aria-label="Cerrar aviso" onClick={() => onDismiss(message.id)} className="grid size-12 shrink-0 place-items-center rounded-lg"><Icon name="close"/></button></>}</div>
    <div role="alert" aria-atomic="true" className={message?.tone === 'error' ? 'pointer-events-auto flex items-center gap-2 rounded-xl bg-red-800 p-3 text-sm font-semibold text-white shadow-lg' : 'sr-only'}>{message?.tone === 'error' && <><span className="flex-1">{message.text}</span><button type="button" aria-label="Cerrar error" onClick={() => onDismiss(message.id)} className="grid size-12 shrink-0 place-items-center rounded-lg"><Icon name="close"/></button></>}</div>
  </div>
}
