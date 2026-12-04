import { NavLink, Outlet } from 'react-router'

import { Icon } from '../components/Icon'
import type { IconName } from '../components/Icon'
import { useSession } from '../features/auth/session'

const publicNavigation: { to: string; label: string; end: boolean; icon: IconName }[] = [
  { to: '/', label: 'Inicio', end: true, icon: 'home' },
]

const sessionNavigation: typeof publicNavigation = [
  { to: '/panel', label: 'Mi negocio', end: false, icon: 'store' },
  { to: '/tarjetas', label: 'Mis tarjetas', end: false, icon: 'card' },
  { to: '/cuenta', label: 'Cuenta', end: false, icon: 'user' },
]

const guestNavigation: typeof publicNavigation = [{ to: '/ingresar', label: 'Ingresar', end: false, icon: 'user' }]

export function AppLayout() {
  const { session } = useSession()
  const navigation = [...publicNavigation, ...(session ? (session.user.is_anonymous ? sessionNavigation.filter(item => item.to !== '/panel') : sessionNavigation) : guestNavigation)]

  return (
    <div className={"min-h-dvh bg-slate-50 text-slate-950" + (session ? " pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-0" : "")}>
      <a
        href="#contenido-principal"
        className="sr-only z-50 rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Ir al contenido principal
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-8 md:py-4">
          <NavLink
            to="/"
            className="flex items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700"
            aria-label="Fidelización, ir al inicio"
          >
            <span
              aria-hidden="true"
              className="grid size-9 place-items-center rounded-xl bg-teal-700 text-lg font-bold text-white shadow-sm"
            >
              F
            </span>
            <span className="text-lg font-bold tracking-tight">Fidelización</span>
          </NavLink>

          <nav aria-label="Navegación principal" className={session ? "hidden md:block" : ""}>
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

      {session && <nav aria-label="Navegación móvil" className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        <ul className="mx-auto flex max-w-lg items-stretch">
          {navigation.filter(item => item.to !== '/').map(item => <li key={item.to} className="min-w-0 flex-1">
            <NavLink to={item.to} end={item.end} className={({ isActive }) => 'flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-2 text-center text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-teal-700 ' + (isActive ? 'bg-teal-50 text-teal-800' : 'text-slate-600')}>
              <Icon name={item.icon} className="size-6" />{item.label}
            </NavLink>
          </li>)}
        </ul>
      </nav>}

      <footer className={'border-t border-slate-200 bg-white' + (session ? ' hidden md:block' : '')}>
        <div className="mx-auto max-w-6xl px-5 py-6 text-sm text-slate-600 sm:px-8">
          Fidelización · Tarjetas digitales para tu negocio
        </div>
      </footer>
    </div>
  )
}
