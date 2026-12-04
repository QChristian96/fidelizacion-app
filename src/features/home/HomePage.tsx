import { Link } from 'react-router'
import { useSession } from '../auth/session'
import { primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'

export function HomePage() {
  const { session, loading } = useSession()
  const owner = session && !session.user.is_anonymous
  return (
    <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-16">
      <div className="grid gap-8 rounded-3xl bg-emerald-900 p-6 text-white sm:p-10 lg:grid-cols-2 lg:items-center">
        <div>
          <p className="text-sm font-semibold text-emerald-200">Para negocios como el tuyo</p>
          <h1 className="mt-4 text-balance text-4xl font-bold tracking-tight sm:text-5xl">Haz que tus clientes quieran volver.</h1>
          <p className="mt-4 text-lg leading-7 text-emerald-50">Prepara una tarjeta digital de sellos y elige un premio para tus clientes frecuentes. Sin descargar una aplicación.</p>
          {!loading && <div className="mt-7 flex flex-wrap gap-3">
            <Link className={secondaryButtonClassName} to={owner ? '/panel' : session ? '/cuenta' : '/registro'}>{owner ? 'Mi negocio' : session ? 'Mi cuenta' : 'Crear mi negocio'}</Link>
            {!session && <Link className="inline-flex min-h-11 items-center rounded-lg px-4 font-semibold underline underline-offset-4" to="/ingresar">Ya tengo cuenta</Link>}
          </div>}
          <p className="mt-4 text-sm text-emerald-100">Acceso sujeto a revisión del negocio.</p>
        </div>
        <div className="rounded-2xl bg-white p-6 text-emerald-950 shadow-lg">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">Ejemplo de tarjeta digital</p>
          <h2 className="mt-3 text-2xl font-bold">Tu negocio</h2>
          <p className="mt-2">Completa 10 sellos y gana un premio.</p>
          <div className="mt-5 grid grid-cols-5 gap-2" aria-hidden="true">
            {Array.from({ length: 10 }, (_, i) => <span key={i} className={'grid aspect-square place-items-center rounded-full border-2 border-emerald-200 text-xl font-bold ' + (i < 6 ? 'bg-emerald-800 text-white' : 'bg-emerald-50 text-emerald-800')}>{i < 6 ? '✓' : i === 9 ? '★' : '·'}</span>)}
          </div>
          <p className="mt-4 text-xs text-slate-600">Ilustración, no representa una tarjeta activa ni saldo real.</p>
        </div>
      </div>
      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {['Registra tu negocio', 'Prepara tu premio', 'Invita a tus clientes tras la aprobación'].map((title, i) => <article key={title} className="rounded-2xl border border-emerald-100 bg-white p-5"><span className="font-bold text-emerald-800">{i + 1}</span><h2 className="mt-2 text-lg font-bold">{title}</h2></article>)}
      </div>
      <Link className={primaryButtonClassName + ' mt-6'} to="/unirse">Tengo un código de un negocio</Link>
    </section>
  )
}
