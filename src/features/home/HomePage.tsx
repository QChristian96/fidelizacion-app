import { Link } from 'react-router'
import { useSession } from '../auth/session'
import { Icon } from '../../components/Icon'
import { primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { AccessHeading } from '../../components/AccessHeading'

export function HomePage() {
  const { session, loading } = useSession()
  const owner = session && !session.user.is_anonymous
  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-3 px-[18px] py-5 sm:py-8">
      <AccessHeading eyebrow="Fidelización sin complicaciones" title="Haz que tus clientes vuelvan." description="Convierte cada compra en una razón para regresar." />
      <div className="relative isolate grid gap-3 overflow-hidden rounded-[24px] bg-linear-to-br from-[#086653] to-fidelia-dark p-5 text-white">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 -z-10 size-44 rounded-full border border-white/15 shadow-[0_0_0_22px_#ffffff08,0_0_0_44px_#ffffff07]"/>
        <div className="flex items-center justify-between"><span className="text-xs font-semibold text-fidelia-mint">TU TARJETA DIGITAL</span><Icon name="gift" /></div>
        <h2 className="text-[27px] font-bold leading-tight tracking-tight">Compra. Suma. Vuelve.</h2>
        <div className="grid grid-cols-5 gap-2" aria-hidden="true">{Array.from({length:5},(_,i)=><span key={i} className={'grid aspect-square place-items-center rounded-full '+(i<3?'bg-fidelia-mint text-fidelia-brand':'border border-dashed border-white/40 text-fidelia-mint')}><Icon name={i<3?'check':'gift'} className="size-6"/></span>)}</div>
        <p className="text-xs leading-relaxed text-fidelia-mint">Sin tarjetas de papel. Sin instalar apps.</p>
        <p className="text-xs text-fidelia-mint">Ilustración de una tarjeta, no representa un saldo real.</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-[15px] border border-fidelia-line bg-white p-3"><p className="text-xl font-bold tracking-tight">Piloto</p><p className="text-xs text-fidelia-muted">Sujeto a aprobación</p></div>
        <div className="rounded-[15px] border border-fidelia-line bg-white p-3"><p className="text-xl font-bold tracking-tight">Gratis</p><p className="text-xs text-fidelia-muted">Para tus clientes</p></div>
      </div>
      {!loading && <div className="grid gap-2"><Link className={primaryButtonClassName+' w-full'} to={owner?'/panel':session?'/cuenta':'/registro'}>{owner?'Mi negocio':session?'Mi cuenta':'Crear mi cuenta'}</Link>{!session && <Link className={secondaryButtonClassName+' w-full'} to="/ingresar">Iniciar sesión</Link>}</div>}
      <section className="grid gap-2 rounded-[20px] border border-fidelia-line bg-white p-4" aria-labelledby="customer-access">
        <h2 id="customer-access" className="font-bold">¿Eres cliente de un negocio?</h2>
        <p className="text-sm leading-relaxed text-fidelia-muted">Utiliza el enlace o QR que te compartió el negocio. Si te dieron un código manual, también necesitarás su enlace.</p>
        <Link className={secondaryButtonClassName+' w-full'} to="/unirse">Obtener mi tarjeta</Link>
      </section>
      <Link className="min-h-12 py-3 text-center text-sm font-semibold text-fidelia-brand" to="/empleado">Acceso de empleado</Link>
    </section>
  )
}
