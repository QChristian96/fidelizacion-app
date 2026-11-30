import { Link } from 'react-router'

export function AboutPage() {
  return (
    <section className="mx-auto max-w-4xl px-5 py-16 sm:px-8 sm:py-24">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-teal-700">El proyecto</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
        Fidelización para negocios peruanos
      </h1>
      <p className="mt-6 text-lg leading-8 text-slate-600">
        El MVP está orientado a pequeños y medianos establecimientos que necesitan una
        forma sencilla de administrar beneficios para sus clientes desde la web.
      </p>

      <div className="mt-10 grid gap-5 sm:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold">Alcance inicial</h2>
          <p className="mt-3 leading-7 text-slate-600">
            Una aplicación responsive con programas de puntos o sellos y operación
            multiempresa, construida de manera incremental.
          </p>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold">Etapa actual</h2>
          <p className="mt-3 leading-7 text-slate-600">
            Solo se encuentra disponible la estructura visual y técnica del frontend. No
            hay autenticación, datos ni operaciones de fidelización implementadas.
          </p>
        </article>
      </div>

      <Link
        to="/"
        className="mt-10 inline-flex min-h-11 items-center rounded-lg font-bold text-teal-800 underline decoration-2 underline-offset-4 hover:text-teal-600 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700"
      >
        Volver al inicio
      </Link>
    </section>
  )
}
