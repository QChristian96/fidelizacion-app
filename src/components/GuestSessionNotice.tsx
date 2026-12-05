import { Icon } from './Icon'

export function GuestSessionNotice() {
  return <aside className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950">
    <Icon name="shield" className="mt-0.5 size-5 shrink-0" />
    <div className="min-w-0 flex-1">
      <p className="text-sm font-semibold">Conserva tus tarjetas</p>
      <p className="mt-1 text-xs leading-5">No cierres sesión ni borres los datos del navegador. Aún no podemos recuperar una sesión de invitado perdida.</p>
    </div>
  </aside>
}
