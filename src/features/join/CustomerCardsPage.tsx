import { useEffect, useState } from 'react'
import { CustomerWallet } from './CustomerWallet'
import { StampCardProgress } from './StampCardProgress'
import { AccessHeading } from '../../components/AccessHeading'
import { Link, useParams } from 'react-router'
import { Alert, LoadingMessage, PageHeader, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { getMyContext } from '../../integrations/supabase/rpc'
import type { MyContext } from '../../integrations/supabase/types'
import { useSession } from '../auth/session'

export function CustomerCardsPage() {
  const { session, loading } = useSession()
  const { businessId } = useParams()
  if (loading) return <section className="p-4"><LoadingMessage /></section>
  if (!session) return <section className="mx-auto max-w-xl space-y-4 p-4 sm:p-8"><PageHeader eyebrow="Mis tarjetas" title="Encuentra tu tarjeta" /><p className="text-sm text-slate-600">Abre el enlace que te dio el negocio. Si perdiste una sesión de invitado, aún no podemos recuperarla.</p><div className="flex flex-wrap gap-2"><Link className={primaryButtonClassName} to="/unirse?camara=1">Escanear QR</Link><Link className={secondaryButtonClassName} to="/ingresar">Iniciar sesión</Link></div></section>
  return <Cards key={session.user.id + ':' + (businessId ?? '')} userId={session.user.id} guest={!!session.user.is_anonymous} businessId={businessId} />
}

function Cards({ userId, guest, businessId }: { userId: string; guest: boolean; businessId?: string }) {
  const [context, setContext] = useState<MyContext | null>(null)
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    getMyContext().then(data => {
      if (!active) return
      if (data.user_id !== userId) { setError('No pudimos cargar tus tarjetas.'); return }
      setContext(data)
      setError(null)
    }).catch(() => { if (active) setError('No pudimos cargar tus tarjetas.') })
    return () => { active = false }
  }, [userId, revision])
  if (error) return <section className="space-y-3 p-4"><Alert tone="error">{error}</Alert><button type="button" className={primaryButtonClassName} onClick={() => { setError(null); setContext(null); setRevision(n => n+1) }}>Reintentar</button></section>
  if (!context) return <section className="p-4"><LoadingMessage>Cargando tus tarjetas…</LoadingMessage></section>
  if (!businessId) return <CustomerWallet cards={context.enrollments} guest={guest} />
  const card = context.enrollments.find(e => e.business_id === businessId)
  return <section className="mx-auto w-full max-w-lg space-y-3 px-4 py-4 sm:py-8">
    <AccessHeading eyebrow="Tu tarjeta de fidelidad" title={card?.business_name ?? 'Tarjeta no disponible'} />
    {card ? <StampCardProgress key={card.enrollment_id} card={card} /> : <Alert>No tienes una tarjeta de este negocio en tu sesión actual.</Alert>}
    <Link className={secondaryButtonClassName+' w-full'} to="/tarjetas">Volver a mis tarjetas</Link>
  </section>
}
