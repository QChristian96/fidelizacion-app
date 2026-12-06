import type { ReactNode } from 'react'
import { Alert, secondaryButtonClassName } from './ui'

export function ScannerView({ children, error, onManual }: { children: ReactNode; error?: string; onManual: () => void }) {
  return <div className="space-y-3">
    {error ? <Alert tone="warning">{error}</Alert> : <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-fidelia-dark">
      {children}
      <div aria-hidden="true" className="pointer-events-none absolute inset-[18%] rounded-2xl border-2 border-fidelia-mint shadow-[0_0_0_100px_rgba(0,0,0,.25)]"/>
      <p className="absolute inset-x-0 bottom-2 bg-black/60 py-1 text-center text-xs font-medium text-white">Encuadra el QR de la tarjeta</p>
    </div>}
    <button type="button" className={secondaryButtonClassName+' w-full'} onClick={onManual}>Usar código manual</button>
  </div>
}
