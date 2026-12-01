import { Link } from 'react-router'

const principles = [
  {
    title: 'Simple para operar',
    description: 'Una experiencia enfocada en reducir la fricción durante la atención.',
  },
  {
    title: 'Segura desde el diseño',
    description: 'Aislamiento, permisos y trazabilidad forman parte de la arquitectura.',
  },
  {
    title: 'Preparada para validar',
    description: 'Un alcance acotado para aprender con negocios reales antes de crecer.',
  },
]

export function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 w-2/3 bg-[radial-gradient(circle_at_center,rgba(20,184,166,0.2),transparent_65%)]"
        />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[1fr_0.7fr] lg:items-center">
          <div className="max-w-3xl">
            <p className="mb-5 text-sm font-bold uppercase tracking-[0.2em] text-teal-300">
              Plataforma SaaS de fidelización
            </p>
            <h1 className="text-balance text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              Beneficios que acercan a los negocios con sus clientes.
            </h1>
            <p className="mt-6 max-w-2xl text-pretty text-lg leading-8 text-slate-300">
              Fidelización será una plataforma web para que pequeños y medianos negocios
              gestionen programas de puntos o sellos de forma clara y segura.
            </p>
            <div className="mt-9 flex flex-wrap gap-4">
              <Link
                to="/registro"
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-teal-500 px-6 py-3 font-bold text-slate-950 transition-colors hover:bg-teal-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-300"
              >
                Registrar mi negocio
              </Link>
              <Link
                to="/ingresar"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-600 px-6 py-3 font-bold text-white transition-colors hover:border-slate-400 hover:bg-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              >
                Ingresar
              </Link>
            </div>
          </div>

          <aside className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-sm sm:p-8">
            <p className="text-sm font-semibold text-teal-300">Estado actual</p>
            <p className="mt-3 text-2xl font-bold">Identidad y negocios</p>
            <p className="mt-3 leading-7 text-slate-300">
              Ya puedes crear tu cuenta, registrar tu negocio y preparar el programa de sellos. Las
              acumulaciones y canjes se incorporarán en la siguiente entrega.
            </p>
          </aside>
        </div>
      </section>

      <section id="principios" aria-labelledby="principios-titulo" className="scroll-mt-6">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-teal-700">
              Principios del producto
            </p>
            <h2 id="principios-titulo" className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Una base pensada para el MVP
            </h2>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {principles.map((principle, index) => (
              <article key={principle.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <span className="text-sm font-bold text-teal-700">0{index + 1}</span>
                <h3 className="mt-4 text-xl font-bold">{principle.title}</h3>
                <p className="mt-3 leading-7 text-slate-600">{principle.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
