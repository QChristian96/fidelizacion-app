import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { Icon } from './Icon'

type Props = {
  open: boolean
  title: string
  children: ReactNode
  onClose: () => void
  dismissOnBackdrop?: boolean
}

export function BottomSheet({ open, title, children, onClose, dismissOnBackdrop = true }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    if (!dialog || !open) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (!dialog.open) dialog.showModal()
    dialog.querySelector<HTMLButtonElement>('button')?.focus()
    return () => {
      if (dialog.open) dialog.close()
      if (previous?.isConnected) previous.focus()
    }
  }, [open])
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="fidelia-motion fixed inset-x-0 top-auto bottom-0 mx-auto my-0 max-h-[calc(100dvh_-_1rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[25px] border-0 bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-fidelia-ink shadow-xl backdrop:bg-fidelia-dark/60"
      onCancel={event => { event.preventDefault(); onClose() }}
      onClick={event => {
        if (!dismissOnBackdrop || event.target !== event.currentTarget) return
        const rect = event.currentTarget.getBoundingClientRect()
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose()
      }}
    >
      <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-fidelia-line" aria-hidden="true" />
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id={titleId} className="text-xl font-bold tracking-tight">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="grid size-12 shrink-0 place-items-center rounded-xl border border-fidelia-line text-fidelia-brand focus-visible:outline-2 focus-visible:outline-offset-2"><Icon name="close" /></button>
      </div>
      {children}
    </dialog>
  )
}
