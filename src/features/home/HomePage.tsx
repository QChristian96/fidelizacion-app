import { Link } from 'react-router'
import { useSession } from '../auth/session'
import { secondaryButtonClassName } from '../../components/ui'

const steps = [
  { title: 'Registra tu negocio', description: 'Completa los datos de tu establecimiento.' },
  { title: 'Prepara tu premio', description: 'Define qué regalar y cuántos sellos necesitan tus clientes.' },
  { title: 'Invita a tus clientes', description: 'Comparte tu QR cuando tu negocio sea aprobado.' },
]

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
      <section className="mt-12 rounded-3xl border border-emerald-100 bg-white px-5 py-8 sm:px-8 sm:py-10" aria-labelledby="how-it-works">
        <div className="md:text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Así funciona</p>
          <h2 id="how-it-works" className="mt-2 text-balance text-2xl font-bold tracking-tight sm:text-3xl">Tu tarjeta digital en 3 pasos</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Empieza a premiar a tus clientes de forma sencilla.</p>
        </div>
        <ol className="mt-8 grid gap-0 md:grid-cols-3 md:gap-6">
          {steps.map((step, index) => (
            <li key={step.title} className="relative grid grid-cols-[3rem_minmax(0,1fr)] items-start gap-x-4 pb-8 last:pb-0 md:flex md:flex-col md:items-center md:gap-0 md:pb-0 md:text-center">
              {index < steps.length - 1 && (
                <>
                  <span aria-hidden="true" className="absolute bottom-0 left-[23px] top-12 border-l-2 border-emerald-200 md:hidden" />
                  <svg aria-hidden="true" className="absolute bottom-1 left-4 size-4 text-emerald-600 md:hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
                  <span aria-hidden="true" className="absolute left-[calc(50%+2rem)] top-6 hidden h-px w-[calc(100%-2.5rem)] bg-emerald-200 md:block" />
                  <svg aria-hidden="true" className="absolute left-[calc(100%+0.25rem)] top-4 hidden size-4 bg-white text-emerald-600 md:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>
                </>
              )}
              <span aria-hidden="true" className="relative z-10 grid size-12 shrink-0 place-items-center rounded-full bg-emerald-800 text-lg font-bold text-white ring-4 ring-emerald-50">{index + 1}</span>
              <div className="min-w-0 md:mt-4 md:max-w-60">
                <h3 className="text-base font-bold text-slate-950 sm:text-lg">{step.title}</h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-6 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 md:flex-row md:items-center md:justify-between" aria-labelledby="customer-access">
        <div className="flex items-start gap-4">
          <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800">
            <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M3 10h18M7 15h4" /></svg>
          </span>
          <div>
            <h2 id="customer-access" className="font-bold text-slate-950">¿Eres cliente de un negocio?</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">Utiliza el enlace o QR que te compartió el negocio. Si te dieron un código manual, también necesitarás su enlace.</p>
          </div>
        </div>
        <Link className={secondaryButtonClassName + ' w-full shrink-0 sm:w-auto'} to="/unirse">Obtener mi tarjeta</Link>
      </section>
    </section>
  )
}
