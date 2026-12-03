import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Alert, LoadingMessage, PageHeader, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { getMyContext } from '../../integrations/supabase/rpc'
import type { MyContext } from '../../integrations/supabase/types'
import { useSession } from '../auth/session'

export function CustomerCardsPage() {
  const { session, loading } = useSession()
  const { businessId } = useParams()
  if (loading) return <section className="p-6"><LoadingMessage /></section>
  if (!session) return <section className="mx-auto max-w-xl space-y-4 p-6"><PageHeader eyebrow="Mis tarjetas" title="Encuentra tu tarjeta" /><p>Abre el enlace que te dio el negocio. Si tenías una sesión de invitado y la perdiste, todavía no podemos recuperarla.</p><Link className={primaryButtonClassName} to="/unirse">Obtener tarjeta</Link><Link className={secondaryButtonClassName} to="/ingresar">Iniciar sesión</Link></section>
  return <Cards key={session.user.id + ':' + (businessId ?? '')} userId={session.user.id} guest={!!session.user.is_anonymous} businessId={businessId} />
}

function Cards({ userId, guest, businessId }: { userId: string; guest: boolean; businessId?: string }) {
  const [context, setContext] = useState<MyContext | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    getMyContext().then(data => { if (active && data.user_id === userId) setContext(data) }).catch(() => { if (active) setError('No pudimos cargar tus tarjetas.') })
    return () => { active = false }
  }, [userId])
  if (error) return <section className="p-6 space-y-4"><Alert tone="error">{error}</Alert><button className={primaryButtonClassName} onClick={() => window.location.reload()}>Reintentar</button></section>
  if (!context) return <section className="p-6"><LoadingMessage>Cargando tus tarjetas…</LoadingMessage></section>
  const cards = context.enrollments.filter(e => !businessId || e.business_id === businessId)
  return <section className="mx-auto max-w-2xl space-y-6 px-5 py-10 sm:px-8">
    <PageHeader eyebrow="Mis tarjetas" title={businessId ? cards[0]?.business_name ?? 'Tarjeta no disponible' : 'Tus tarjetas digitales'} />
    {cards.length === 0 && <Alert> {businessId ? 'No tienes una tarjeta de este negocio en tu sesión actual.' : 'Todavía no tienes tarjetas. Escanea el QR de un negocio o abre su enlace.'}</Alert>}
    {cards.map(card => <article key={card.enrollment_id} className="space-y-3 rounded-3xl bg-emerald-900 p-6 text-white shadow-sm">
      <p className="text-sm font-semibold text-emerald-100">Tarjeta digital</p><h2 className="text-2xl font-bold">{card.business_name}</h2><p>{card.program_name}</p>
      {card.reward && <div className="rounded-xl bg-white/10 p-4"><p className="text-sm text-emerald-100">Premio de tu tarjeta</p><h3 className="mt-1 text-xl font-bold">{card.reward.name}</h3><p>{card.reward.cost} sellos para ganar</p>{!card.reward.available && <p className="mt-2 text-sm">Premio agotado por ahora. Consulta con el negocio.</p>}</div>}
      {!card.reward && <p className="text-sm text-emerald-100">El premio aún no está disponible.</p>}
      <p className="rounded-xl bg-white/10 p-3">Tu afiliación está registrada. La acumulación de sellos y los canjes todavía no están disponibles.</p>
      {!businessId && <Link className={secondaryButtonClassName} to={'/tarjetas/' + card.business_id}>Abrir tarjeta</Link>}
    </article>)}
    {guest && <Alert tone="warning">Conserva esta sesión y los datos del navegador para volver a tus tarjetas. Todavía no se admite recuperar una sesión invitada perdida.</Alert>}
    <div className="flex flex-wrap gap-3">{businessId && <Link className={secondaryButtonClassName} to="/tarjetas">Todas mis tarjetas</Link>}<Link className={primaryButtonClassName} to="/unirse">Obtener otra tarjeta</Link></div>
  </section>
}
