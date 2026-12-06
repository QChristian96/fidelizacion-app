import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { Button } from './DesignPrimitives'

type Props = {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel: string
  cancelLabel?: string
  destructive?: boolean
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = 'Cancelar', destructive = false, busy = false, onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  useEffect(() => {
    const dialog = ref.current
    if (!dialog || !open) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (!dialog.open) dialog.showModal()
    cancel.current?.focus()
    return () => {
      if (dialog.open) dialog.close()
      if (previous?.isConnected) previous.focus()
    }
  }, [open])
  return <dialog ref={ref} aria-labelledby={titleId} aria-describedby={descriptionId} onCancel={event => { event.preventDefault(); if (!busy) onCancel() }} className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-[20px] border border-fidelia-line bg-white p-5 text-fidelia-ink shadow-xl backdrop:bg-fidelia-dark/60">
    <h2 id={titleId} className="text-xl font-bold">{title}</h2>
    <div id={descriptionId} className="my-4 text-sm leading-6 text-fidelia-muted">{children}</div>
    <div className="grid gap-2 sm:grid-cols-2">
      <button ref={cancel} type="button" disabled={busy} onClick={onCancel} className="min-h-12 rounded-[14px] border border-fidelia-line px-4 font-bold text-fidelia-brand disabled:opacity-50"> {cancelLabel}</button>
      <Button variant={destructive ? 'destructive' : 'primary'} loading={busy} onClick={onConfirm}>{confirmLabel}</Button>
    </div>
  </dialog>
}
