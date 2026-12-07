import { Link, NavLink, Outlet, useLocation } from 'react-router'

import { Icon } from '../components/Icon'
import { ownerViewFromSearch } from './ownerNavigation'
import { BottomNav } from '../components/BottomNav'
import type { NavigationItem } from '../components/BottomNav'
import { useSession } from '../features/auth/session'

const publicNavigation: NavigationItem[] = [
  { to: '/', label: 'Inicio', end: true, icon: 'home' },
]

const sessionNavigation: typeof publicNavigation = [
  { to: '/panel', label: 'Mi negocio', end: false, icon: 'store' },
  { to: '/tarjetas', label: 'Mis tarjetas', end: false, icon: 'card' },
  { to: '/cuenta', label: 'Cuenta', end: false, icon: 'user' },
]

const customerNavigation: NavigationItem[] = [
  { to: '/tarjetas', label: 'Tarjetas', end: false, icon: 'card' },
  { to: '/actividad', label: 'Actividad', end: true, icon: 'clock' },
]

const guestNavigation: typeof publicNavigation = [{ to: '/ingresar', label: 'Ingresar', end: false, icon: 'user' }]

export function AppLayout() {
  const { session } = useSession()
  const location = useLocation()
  const ownerMatch = session && !session.user.is_anonymous ? /^\/panel\/([^/]+)\/?$/.exec(location.pathname) : null
  const ownerPath = ownerMatch ? location.pathname.replace(/\/$/, '') : null
  const ownerNavigation: NavigationItem[] = ownerPath ? [{to:ownerPath,label:'Inicio',end:true,icon:'home'},{to:ownerPath+'?vista=tarjeta',label:'Tarjeta',end:true,icon:'card'},{to:ownerPath+'?vista=actividad',label:'Actividad',end:true,icon:'chart'},{to:ownerPath+'?vista=negocio',label:'Negocio',end:true,icon:'store'}] : []
  const customerArea = Boolean(session && (session.user.is_anonymous || /^\/(tarjetas|actividad|unirse)(\/|$)/.test(location.pathname) || (location.pathname === '/cuenta' && new URLSearchParams(location.search).get('modo') === 'cliente')))
  const navigation = ownerPath ? ownerNavigation : customerArea ? customerNavigation : [...publicNavigation, ...(session ? (session.user.is_anonymous ? sessionNavigation.filter(item => item.to !== '/panel') : sessionNavigation) : guestNavigation)]

  return (
    <div className="flex min-h-dvh flex-col bg-fidelia-bg text-fidelia-ink">
      <a
        href="#contenido-principal"
        className="sr-only z-50 rounded-md bg-fidelia-brand px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Ir al contenido principal
      </a>

      <header className="border-b border-fidelia-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-8 md:py-4">
          <NavLink
            to={customerArea ? "/tarjetas" : "/"}
            className="flex items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700"
            aria-label={customerArea ? "FIDELIA, ir a mis tarjetas" : "FIDELIA, ir al inicio"}
          >
            <span
              aria-hidden="true"
              className="grid size-9 place-items-center rounded-xl bg-fidelia-brand text-lg font-bold text-white shadow-sm"
            >
              F
            </span>
            <span className="text-lg font-bold tracking-tight">FIDELIA</span>
          </NavLink>

          <nav aria-label="Navegación principal" className={session ? "hidden md:block" : ""}>
            <ul className="flex flex-wrap items-center gap-1 sm:gap-2">
              {navigation.map((item) => (
                <li key={item.to}>
                  {ownerPath ? <Link to={item.to} aria-current={ownerViewFromSearch(location.search) === ownerViewFromSearch(item.to.split('?')[1] ?? '') ? 'page' : undefined} className={'inline-flex min-h-12 items-center rounded-lg px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 '+(ownerViewFromSearch(location.search) === ownerViewFromSearch(item.to.split('?')[1] ?? '')?'bg-fidelia-mint text-fidelia-brand':'text-fidelia-muted')}>{item.label}</Link> : <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      [
                        'inline-flex min-h-12 items-center rounded-lg px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:px-4',
                        isActive
                          ? 'bg-fidelia-mint text-fidelia-brand'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950',
                      ].join(' ')
                    }
                  >
                    {item.label}
                  </NavLink>}
                </li>
              ))}
            </ul>
          </nav>
          {(ownerPath || customerArea) && <Link to={ownerPath ? "/cuenta?negocio="+encodeURIComponent(ownerMatch?.[1] ?? "") : "/cuenta?modo=cliente"} aria-label="Mi perfil" className="grid size-11 shrink-0 place-items-center rounded-xl bg-fidelia-mint text-fidelia-brand"><Icon name="user" /></Link>}
        </div>
      </header>

      <main id="contenido-principal" className="min-w-0 flex-1">
        <Outlet />
      </main>

      {session && <BottomNav items={navigation.filter(item => item.to !== '/')} />}

      <footer className={'border-t border-fidelia-line bg-white' + (session ? (ownerPath || customerArea ? ' hidden' : ' hidden md:block') : '')}>
        <div className="mx-auto max-w-6xl px-5 py-6 text-sm text-slate-600 sm:px-8">
          FIDELIA · Tarjetas digitales para tu negocio
        </div>
      </footer>
    </div>
  )
}
