import type { ReactNode } from 'react'
import { Alert, secondaryButtonClassName } from './ui'

export function ScannerView({ children, error, onManual, invitation = false, invalid = false }: { children: ReactNode; error?: string; onManual: () => void; invitation?: boolean; invalid?: boolean }) {
  return <div className="space-y-3">
    {error ? <Alert tone="warning">{error}</Alert> : <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-fidelia-dark">
      {children}
      <div aria-hidden="true" className="pointer-events-none absolute inset-[18%] rounded-2xl border-2 border-fidelia-mint shadow-[0_0_0_100px_rgba(0,0,0,.25)]"/>
      <p className="absolute inset-x-0 bottom-2 bg-black/60 py-1 text-center text-xs font-medium text-white">{invitation ? 'Encuadra el QR del negocio' : 'Encuadra el QR de la tarjeta'}</p>
    </div>}
    {invitation && invalid && !error && <p role="status" className="text-sm text-fidelia-muted">Este QR no es una invitación válida de FIDELIA. Escanea el QR del negocio.</p>}
    <button type="button" className={secondaryButtonClassName+' w-full'} onClick={onManual}>{invitation ? 'Usar otra forma de afiliación' : 'Usar código manual'}</button>
  </div>
}
