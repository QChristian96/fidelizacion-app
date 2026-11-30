import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <section className="mx-auto flex min-h-[65vh] max-w-3xl flex-col items-start justify-center px-5 py-16 sm:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-teal-700">Error 404</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">Página no encontrada</h1>
      <p className="mt-5 max-w-xl text-lg leading-8 text-slate-600">
        La dirección ingresada no existe o todavía no forma parte de esta etapa del proyecto.
      </p>
      <Link
        to="/"
        className="mt-8 inline-flex min-h-12 items-center justify-center rounded-xl bg-teal-700 px-6 py-3 font-bold text-white transition-colors hover:bg-teal-600 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700"
      >
        Ir al inicio
      </Link>
    </section>
  )
}
