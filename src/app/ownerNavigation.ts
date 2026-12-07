export type OwnerView = 'inicio' | 'tarjeta' | 'actividad' | 'negocio'

// Keep previously shared owner URLs usable during the V4 transition.
export function ownerViewFromSearch(search: string): OwnerView {
  const params = new URLSearchParams(search)
  const view = params.get('vista')
  if (view === 'gestion') {
    const section = params.get('seccion')
    if (section === 'programa' || section === 'premios') return 'tarjeta'
    if (section === 'invitaciones') return 'inicio'
    return 'negocio'
  }
  if (view === 'tarjeta' || view === 'actividad' || view === 'negocio') return view
  return 'inicio'
}
