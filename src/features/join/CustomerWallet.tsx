import { CustomerCodeSheet } from './CustomerCodeSheet'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { AccessHeading } from '../../components/AccessHeading'
import { Icon } from '../../components/Icon'
import { GuestSessionNotice } from '../../components/GuestSessionNotice'
import { secondaryButtonClassName } from '../../components/ui'
import { getMyStampCard } from '../../integrations/supabase/rpc'
import type { EnrollmentSummary } from '../../integrations/supabase/types'

const PAGE_SIZE = 3

export function CustomerWallet({ cards, guest }: { cards: EnrollmentSummary[]; guest: boolean }) {
  const [selected, setSelected] = useState<EnrollmentSummary | null>(null)
  const [page, setPage] = useState(0)
  const [revision, setRevision] = useState(0)
  const pageCount = Math.max(1, Math.ceil(cards.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount - 1)
  const visible = cards.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE)

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') setRevision(n => n + 1) }
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [])

  return <section className="mx-auto w-full max-w-lg space-y-3 px-4 py-4 sm:py-8">
    <div className="flex items-start justify-between gap-2">
      <AccessHeading eyebrow="FIDELIA" title="Mis tarjetas" description="Tus recompensas, en un solo lugar." />
      {cards.length > 0 && <button type="button" aria-label="Actualizar saldos" onClick={() => setRevision(n => n + 1)} className="grid size-11 shrink-0 place-items-center rounded-xl border border-fidelia-line bg-white text-fidelia-brand"><Icon name="refresh"/></button>}
    </div>
    {cards.length === 0 ? <div className="space-y-2 rounded-2xl border border-fidelia-line bg-white p-5 text-center"><Icon name="card" className="mx-auto size-10 text-fidelia-brand"/><h2 className="font-bold">Aún no tienes tarjetas</h2><p className="text-sm text-fidelia-muted">Escanea el QR que te comparta un negocio para comenzar.</p></div> : <div className="space-y-2">
      {visible.map(card => <WalletRow key={card.enrollment_id} revision={revision} card={card} onShowCode={() => setSelected(card)}/>)}
    </div>}
    {pageCount > 1 && <nav aria-label="Páginas de tarjetas" className="flex items-center justify-between gap-2">
      <button type="button" className={secondaryButtonClassName} disabled={currentPage===0} onClick={() => setPage(currentPage-1)}>Anterior</button>
      <span aria-live="polite" className="text-xs text-fidelia-muted">{currentPage+1} de {pageCount}</span>
      <button type="button" className={secondaryButtonClassName} disabled={currentPage+1===pageCount} onClick={() => setPage(currentPage+1)}>Siguiente</button>
    </nav>}
    <Link className={secondaryButtonClassName+' w-full gap-2'} to="/unirse"><Icon name="plus"/>{cards.length ? 'Obtener otra tarjeta' : 'Obtener mi tarjeta'}</Link>
    {guest && <GuestSessionNotice />}
    {selected && <CustomerCodeSheet key={selected.enrollment_id} card={selected} onClose={() => setSelected(null)}/> }
  </section>
}

function WalletRow({ card, onShowCode, revision }: { card: EnrollmentSummary; onShowCode: () => void; revision: number }) {
  const [balance, setBalance] = useState<number | null>(null)
  const [error, setError] = useState(false)
  const [loadedRevision, setLoadedRevision] = useState(-1)
  useEffect(() => {
    let active = true
    getMyStampCard(card.business_id).then(value => {
      if (value.enrollment_id !== card.enrollment_id || !Number.isSafeInteger(value.balance) || value.balance < 0) throw new Error('Tarjeta no válida')
      if (active) { setBalance(value.balance); setError(false); setLoadedRevision(revision) }
    }).catch(() => { if (active) { setError(true); setBalance(null); setLoadedRevision(revision) } })
    return () => { active = false }
  }, [card.business_id, card.enrollment_id, revision])
  const refreshing = loadedRevision !== revision
  const summary = refreshing ? 'Consultando sellos…' : error ? 'Saldo no disponible' : balance === null ? 'Consultando sellos…' : balance+' '+(balance===1?'sello':'sellos')
  const reward = card.reward
  const hint = !reward ? 'Premio aún no disponible' : !reward.available ? 'Premio agotado por ahora' : refreshing || balance === null ? reward.name : balance >= reward.cost ? 'Meta alcanzada · Canjes aún no disponibles' : (reward.cost-balance === 1 ? 'Te falta 1 sello para ' : 'Te faltan '+(reward.cost-balance)+' sellos para ')+reward.name
  return <article className="flex min-w-0 items-center gap-2 rounded-2xl border border-fidelia-line bg-white p-2.5">
    <Link to={'/tarjetas/'+card.business_id} className="flex min-h-14 min-w-0 flex-1 items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-fidelia-mint text-fidelia-brand"><Icon name="store"/></span>
      <span className="min-w-0 flex-1"><span className="block break-words font-bold leading-tight">{card.business_name}</span><span className="block text-sm font-semibold text-fidelia-brand">{summary}</span><span className="block break-words text-xs text-fidelia-muted">{hint}</span></span>
      <Icon name="chevron" className="size-4 shrink-0 text-fidelia-muted"/>
    </Link>
    <button type="button" aria-label={'Mostrar código de '+card.business_name} className="flex min-h-14 w-[68px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl bg-fidelia-mint px-1 text-xs font-bold text-fidelia-brand focus-visible:outline-2 focus-visible:outline-offset-2" onClick={onShowCode}><Icon name="qr" className="size-6"/>Mi código</button>
  </article>
}
