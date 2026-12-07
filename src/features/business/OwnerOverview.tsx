import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import type { IconName } from '../../components/Icon'
import { secondaryButtonClassName, StatusBadge } from '../../components/ui'
import type { BusinessSetup } from '../../integrations/supabase/types'

const activitySections = [
  { id: 'resumen', label: 'Resumen', title: 'Indicadores en preparación', description: 'Podrás consultar visitas, clientes que regresan y compras registradas cuando esté disponible el resumen de actividad.' },
  { id: 'clientes', label: 'Clientes', title: 'Directorio en preparación', description: 'La búsqueda y el historial de clientes estarán disponibles cuando se habilite el directorio del negocio.' },
  { id: 'movimientos', label: 'Movimientos', title: 'Historial en preparación', description: 'Podrás consultar las operaciones registradas cuando se habilite el historial de atención.' },
] as const

export function OwnerActivity({ panelUrl, requestedSection }: { panelUrl: string; requestedSection: string | null }) {
  const selected = activitySections.find(item => item.id === requestedSection) ?? activitySections[0]
  return <div className="space-y-3">
    <nav aria-label="Secciones de actividad" className="grid grid-cols-3 gap-1 rounded-xl border border-fidelia-line bg-white p-1">
      {activitySections.map(item => <Link key={item.id} to={panelUrl+'?vista=actividad&seccion='+item.id} aria-current={selected.id===item.id?'page':undefined} className={'flex min-h-11 min-w-0 items-center justify-center rounded-lg px-1 text-center text-xs font-bold sm:text-sm '+(selected.id===item.id?'bg-fidelia-brand text-white':'text-fidelia-brand')}>{item.label}</Link>)}
    </nav>
    <section className="grid justify-items-center gap-2 rounded-[20px] border border-fidelia-line bg-white p-5 text-center">
      <Icon name={selected.id==='resumen'?'chart':selected.id==='clientes'?'user':'clock'} className="size-9 text-fidelia-brand" />
      <h2 className="font-bold">{selected.title}</h2>
      <p className="max-w-xs text-sm leading-relaxed text-fidelia-muted">{selected.description}</p>
      <p className="text-xs font-semibold text-fidelia-muted">Aún no disponible</p>
    </section>
  </div>
}

const businessSections: { id: string; label: string; icon: IconName; description: string }[] = [
  { id: 'datos', label: 'Mis datos', icon: 'store', description: 'Información registrada' },
  { id: 'equipo', label: 'Mi equipo', icon: 'user', description: 'Próximamente' },
  { id: 'locales', label: 'Mis locales', icon: 'home', description: 'Consultar locales' },
  { id: 'plan', label: 'Mi plan', icon: 'card', description: 'Próximamente' },
]

export function OwnerBusiness({ setup, panelUrl, requestedSection, operating, onRefresh }: { setup: BusinessSetup; panelUrl: string; requestedSection: string | null; operating: boolean; onRefresh: () => Promise<void> }) {
  const url = panelUrl+'?vista=negocio'
  const selected = businessSections.find(item => item.id === requestedSection)
  const branches = setup.branches
  if (!selected) return <div className="space-y-3">
    <section className="rounded-[20px] bg-linear-to-br from-[#086653] to-fidelia-dark p-4 text-white"><h2 className="break-words text-xl font-bold">{setup.business.name}</h2><p className="mt-1 break-words text-sm text-emerald-100">{setup.business.address} · {setup.business.district}</p></section>
    <div className="grid grid-cols-2 gap-2.5">
      {businessSections.map(item=><Link key={item.id} to={url+'&seccion='+item.id} className="flex min-h-28 min-w-0 flex-col items-start justify-center gap-1.5 rounded-[18px] border border-fidelia-line bg-white p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"><span className="grid size-9 place-items-center rounded-xl bg-fidelia-mint text-fidelia-brand"><Icon name={item.icon}/></span><span className="font-bold">{item.label}</span><span className="text-xs text-fidelia-muted">{item.id==='locales'?branches.length+' locales registrados':item.description}</span></Link>)}
    </div>
  </div>
  return <div className="space-y-3">
    <Link to={url} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-fidelia-brand"><Icon name="chevron" className="size-4 rotate-180"/>Volver a mi negocio</Link>
    <section className="space-y-3 rounded-[20px] border border-fidelia-line bg-white p-4">
      <h2 className="text-lg font-bold">{selected.label}</h2>
      {selected.id==='datos' && <>
        <dl className="grid gap-3 text-sm">{[{label:'Nombre',value:setup.business.name},{label:'Dirección',value:setup.business.address},{label:'Distrito',value:setup.business.district},{label:'RUC',value:setup.business.ruc??'No registrado'}].map(item=><div key={item.label}><dt className="text-xs text-fidelia-muted">{item.label}</dt><dd className="break-words font-semibold">{item.value}</dd></div>)}</dl>
        <StatusBadge status={setup.business.status}/>
        <button type="button" className={secondaryButtonClassName+' w-full gap-2'} disabled={operating} onClick={()=>void onRefresh()}><Icon name="refresh"/>Actualizar estado</button>
        <p className="text-xs text-fidelia-muted">La edición de datos estará disponible en una próxima entrega.</p>
      </>}
      {selected.id==='locales' && <>
        {branches.length===0?<p className="text-sm text-fidelia-muted">No hay locales registrados.</p>:<div className="max-h-48 space-y-2 overflow-y-auto overscroll-contain">{branches.map(branch=><div key={branch.id} className="flex items-center justify-between gap-2 rounded-xl border border-fidelia-line p-3"><span className="min-w-0 break-words text-sm font-semibold">{branch.name}</span><span className="shrink-0 text-xs text-fidelia-muted">{branch.is_active?'Activo':'Inactivo'}</span></div>)}</div>}
        <p className="text-xs text-fidelia-muted">Por ahora puedes consultar los locales registrados. La gestión de locales estará disponible más adelante.</p>
      </>}
      {selected.id==='equipo' && <><p className="text-sm text-fidelia-muted">Podrás crear accesos individuales mediante PIN y asignar permisos a tus empleados cuando se habilite esta función.</p><p className="text-xs font-semibold text-fidelia-muted">Aún no disponible · No necesitas empleados si atiendes solo.</p></>}
      {selected.id==='plan' && <><p className="text-sm text-fidelia-muted">La gestión de planes y suscripciones aún no está disponible. No se ha definido una tarifa comercial definitiva.</p><p className="text-xs font-semibold text-fidelia-muted">No se realizan cobros desde esta pantalla.</p></>}
    </section>
  </div>
}
