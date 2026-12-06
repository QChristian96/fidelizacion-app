import { Link, NavLink, useLocation } from 'react-router'
import { Icon } from './Icon'
import type { IconName } from './Icon'

export type NavigationItem = { to: string; label: string; end: boolean; icon: IconName }

export function BottomNav({ items }: { items: readonly NavigationItem[] }) {
  const location = useLocation()
  const hasViewTabs = items.some(item => item.to.includes('?vista='))
  return <nav aria-label="Navegación móvil" className="sticky bottom-0 z-30 mt-auto shrink-0 border-t border-fidelia-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
    <ul className="mx-auto flex max-w-lg items-stretch">
      {items.map(item => { const active = hasViewTabs && (new URLSearchParams(location.search).get('vista') ?? 'inicio') === (new URLSearchParams(item.to.split('?')[1] ?? '').get('vista') ?? 'inicio'); return <li key={item.to} className="min-w-0 flex-1">
        {hasViewTabs ? <Link to={item.to} aria-current={active?'page':undefined} className={'flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-2 text-center text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-teal-700 '+(active?'bg-fidelia-mint text-fidelia-brand':'text-fidelia-muted')}><Icon name={item.icon} className="size-6"/>{item.label}</Link> : <NavLink to={item.to} end={item.end} className={({ isActive }) => 'flex min-h-16 flex-col items-center justify-center gap-1 px-1 py-2 text-center text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-teal-700 ' + ((hasViewTabs ? isActive && (new URLSearchParams(location.search).get('vista') ?? 'inicio') === (new URLSearchParams(item.to.split('?')[1] ?? '').get('vista') ?? 'inicio') : isActive) ? 'bg-fidelia-mint text-fidelia-brand' : 'text-fidelia-muted')}>
          <Icon name={item.icon} className="size-6" />{item.label}
        </NavLink>}
      </li>})}
    </ul>
  </nav>
}
