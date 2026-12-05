import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Icon } from '../../components/Icon'
import { GuestSessionNotice } from '../../components/GuestSessionNotice'
import { Alert, LoadingMessage, PageHeader, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { getMyContext } from '../../integrations/supabase/rpc'
import type { EnrollmentSummary, MyContext } from '../../integrations/supabase/types'
import { useSession } from '../auth/session'

export function CustomerCardsPage() {
  const { session, loading } = useSession()
  const { businessId } = useParams()
  if (loading) return <section className="p-4"><LoadingMessage /></section>
  if (!session) return <section className="mx-auto max-w-xl space-y-4 p-4 sm:p-8"><PageHeader eyebrow="Mis tarjetas" title="Encuentra tu tarjeta" /><p className="text-sm text-slate-600">Abre el enlace que te dio el negocio. Si perdiste una sesión de invitado, aún no podemos recuperarla.</p><div className="flex flex-wrap gap-2"><Link className={primaryButtonClassName} to="/unirse">Obtener tarjeta</Link><Link className={secondaryButtonClassName} to="/ingresar">Iniciar sesión</Link></div></section>
  return <Cards key={session.user.id + ':' + (businessId ?? '')} userId={session.user.id} guest={!!session.user.is_anonymous} businessId={businessId} />
}

function CardReward({ card }: { card: EnrollmentSummary }) {
  // EV-02 will add real stamp progress here; no placeholder balance or fake stamps.
  return card.reward ? <div className="space-y-1 rounded-xl bg-white/10 p-3 text-center">
    <Icon name="gift" className="mx-auto mb-1 size-8 text-emerald-100" />
    <p className="text-xs font-semibold text-emerald-100">Premio de tu tarjeta</p>
    <h3 className="break-words text-xl font-bold">{card.reward.name}</h3>
    <p className="text-sm text-emerald-50">{card.reward.cost} {card.reward.cost === 1 ? 'sello para ganar' : 'sellos para ganar'}</p>
    {!card.reward.available && <p className="rounded-lg bg-black/15 p-2 text-xs text-emerald-50">Premio agotado por ahora. Consulta con el negocio.</p>}
  </div> : <div className="rounded-xl bg-white/10 p-3 text-center text-sm text-emerald-50">El premio aún no está disponible.</div>
}

function Cards({ userId, guest, businessId }: { userId: string; guest: boolean; businessId?: string }) {
  const [context, setContext] = useState<MyContext | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    getMyContext().then(data => {
      if (!active) return
      if (data.user_id !== userId) { setError('No pudimos cargar tus tarjetas.'); return }
      setContext(data)
    }).catch(() => { if (active) setError('No pudimos cargar tus tarjetas.') })
    return () => { active = false }
  }, [userId])
  if (error) return <section className="space-y-3 p-4"><Alert tone="error">{error}</Alert><button type="button" className={primaryButtonClassName} onClick={() => window.location.reload()}>Reintentar</button></section>
  if (!context) return <section className="p-4"><LoadingMessage>Cargando tus tarjetas…</LoadingMessage></section>
  const cards = context.enrollments.filter(e => !businessId || e.business_id === businessId)
  return <section className="mx-auto max-w-xl space-y-3 px-4 py-4 sm:px-8 sm:py-8">
    <div className="flex min-h-11 items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
        {businessId && <Link to="/tarjetas" aria-label="Volver a mis tarjetas" className="grid size-11 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-700"><Icon name="chevron" className="size-5 rotate-180" /></Link>}
        <h1 className="text-xl font-bold tracking-tight sm:text-3xl">{businessId ? 'Mi tarjeta' : 'Mis tarjetas'}</h1>
      </div>
      {!businessId && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-sm font-semibold text-slate-600">{cards.length}</span>}
    </div>
    {cards.length === 0 && <Alert>{businessId ? 'No tienes una tarjeta de este negocio en tu sesión actual.' : 'Todavía no tienes tarjetas. Escanea el QR de un negocio o abre su enlace.'}</Alert>}
    <div className="space-y-3">
      {cards.map(card => businessId ? <article key={card.enrollment_id} className="space-y-3 rounded-2xl bg-emerald-900 p-4 text-white shadow-sm">
        <div className="flex items-center gap-2"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10"><Icon name="store" className="size-6" /></span><div className="min-w-0"><h2 className="break-words text-lg font-bold">{card.business_name}</h2><p className="break-words text-xs text-emerald-100">{card.program_name}</p></div></div>
        <CardReward card={card} />
        <div className="flex items-center justify-center gap-2 rounded-lg bg-white/10 p-2.5 text-sm font-semibold"><Icon name="check" className="size-5 text-emerald-100" />Tarjeta registrada</div>
      </article> : <Link key={card.enrollment_id} to={'/tarjetas/' + card.business_id} className="block space-y-2 rounded-2xl bg-emerald-900 p-4 text-white shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
        <div className="flex items-center gap-2"><Icon name="store" className="size-6 shrink-0 text-emerald-100" /><h2 className="min-w-0 flex-1 break-words font-bold">{card.business_name}</h2><Icon name="chevron" className="size-5 shrink-0" /></div>
        {card.reward ? <div className="rounded-xl bg-white/10 p-3"><p className="break-words font-semibold">{card.reward.name}</p><p className="text-sm text-emerald-100">{card.reward.cost} {card.reward.cost === 1 ? 'sello para ganar' : 'sellos para ganar'}</p>{!card.reward.available && <p className="mt-1 text-xs text-emerald-50">Premio agotado por ahora.</p>}</div> : <p className="text-sm text-emerald-100">Premio aún no disponible.</p>}
        <span className="text-xs font-semibold text-emerald-100">Ver mi tarjeta</span>
      </Link>)}
    </div>
    {cards.length > 0 && <p className="flex items-start gap-2 rounded-xl bg-slate-100 p-3 text-xs leading-5 text-slate-700"><Icon name="clock" className="size-5 shrink-0" />La acumulación de sellos y los canjes aún no están disponibles.</p>}
    {guest && <GuestSessionNotice />}
    <Link className={primaryButtonClassName + ' w-full gap-2'} to="/unirse"><Icon name="plus" />Obtener otra tarjeta</Link>
  </section>
}
