import { NavLink, Outlet } from 'react-router'

import { useSession } from '../features/auth/session'

const publicNavigation = [
  { to: '/', label: 'Inicio', end: true },
]

const sessionNavigation = [
  { to: '/panel', label: 'Mi negocio', end: false },
  { to: '/tarjetas', label: 'Mis tarjetas', end: false },
  { to: '/cuenta', label: 'Cuenta', end: false },
]

const guestNavigation = [{ to: '/ingresar', label: 'Ingresar', end: false }]

export function AppLayout() {
  const { session } = useSession()
  const navigation = [...publicNavigation, ...(session ? (session.user.is_anonymous ? sessionNavigation.filter(item => item.to !== '/panel') : sessionNavigation) : guestNavigation)]

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <a
        href="#contenido-principal"
        className="sr-only z-50 rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Ir al contenido principal
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <NavLink
            to="/"
            className="flex items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700"
            aria-label="Fidelización, ir al inicio"
          >
            <span
              aria-hidden="true"
              className="grid size-10 place-items-center rounded-xl bg-teal-700 text-lg font-bold text-white shadow-sm"
            >
              F
            </span>
            <span className="text-lg font-bold tracking-tight">Fidelización</span>
          </NavLink>

          <nav aria-label="Navegación principal">
            <ul className="flex flex-wrap items-center gap-1 sm:gap-2">
              {navigation.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      [
                        'inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:px-4',
                        isActive
                          ? 'bg-teal-50 text-teal-800'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950',
                      ].join(' ')
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <main id="contenido-principal">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-5 py-6 text-sm text-slate-600 sm:px-8">
          Fidelización · Tarjetas digitales para tu negocio
        </div>
      </footer>
    </div>
  )
}
