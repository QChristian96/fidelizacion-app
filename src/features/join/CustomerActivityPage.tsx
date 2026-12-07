import { Link } from 'react-router'
import { AccessHeading } from '../../components/AccessHeading'
import { Icon } from '../../components/Icon'
import { LoadingMessage, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { useSession } from '../auth/session'

export function CustomerActivityPage() {
  const { session, loading } = useSession()
  if (loading) return <section className="mx-auto max-w-lg p-4"><LoadingMessage /></section>
  return <section className="mx-auto w-full max-w-lg space-y-4 px-4 py-5 sm:py-8">
    <AccessHeading eyebrow="Mis tarjetas" title="Actividad" />
    <div className="space-y-3 rounded-2xl border border-fidelia-line bg-white p-5 text-center">
      <Icon name="clock" className="mx-auto size-10 text-fidelia-brand" />
      <h2 className="font-bold">{session ? 'Tu historial está en preparación' : 'Consulta tu actividad'}</h2>
      <p className="text-sm text-fidelia-muted">{session ? 'Todavía no está disponible la consulta de movimientos. Puedes revisar tus sellos actuales en Mis tarjetas.' : 'Ingresa con tu cuenta o abre la invitación que te compartió un negocio. La consulta de movimientos estará disponible más adelante.'}</p>
      {!session && <Link className={primaryButtonClassName+' w-full'} to="/ingresar">Ingresar</Link>}
      <Link className={secondaryButtonClassName+' w-full'} to="/tarjetas">Volver a mis tarjetas</Link>
    </div>
  </section>
}
