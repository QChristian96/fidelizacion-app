import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { BottomSheet } from '../../components/BottomSheet'
import { Alert, LoadingMessage, primaryButtonClassName, secondaryButtonClassName } from '../../components/ui'
import { authorizeReward, cancelRewardAuthorization, getMyRedemptions, getMyRewards } from '../../integrations/supabase/rpc'
import type { CatalogReward, CustomerRedemption, CustomerRewards, RewardAuthorization } from '../../integrations/supabase/rpc'

type Props = { businessId: string; revision: number; onRefresh: () => void }
type Code = { authorization: RewardAuthorization; image: string; deadline: number }
const message = (e: unknown) => e instanceof Error ? e.message : 'No pudimos completar la operación.'

export function CustomerRewardsPanel({ businessId, revision, onRefresh }: Props) {
  const [catalog, setCatalog] = useState<CustomerRewards | null>(null)
  const [history, setHistory] = useState<CustomerRedemption[] | null>(null)
  const [loadedRevision, setLoadedRevision] = useState(-1)
  const [error, setError] = useState('')
  const [historyError, setHistoryError] = useState('')
  const [selected, setSelected] = useState<CatalogReward | null>(null)
  const [code, setCode] = useState<Code | null>(null)
  const [seconds, setSeconds] = useState(0)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const locked = useRef(false)
  const alive = useRef(false)
  const issued = useRef<string | null>(null)
  const refreshedExpiry = useRef<string | null>(null)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      const id = issued.current
      if (id) void cancelRewardAuthorization(businessId, id).catch(() => {})
    }
  }, [businessId])
  useEffect(() => {
    let live = true
    getMyRewards(businessId).then(value => {
      if (live) { setCatalog(value); setError(''); setLoadedRevision(revision) }
    }).catch(e => { if (live) { setCatalog(null); setError(message(e)); setLoadedRevision(revision) } })
    getMyRedemptions(businessId).then(value => {
      if (live) { setHistory(value); setHistoryError('') }
    }).catch(e => { if (live) { setHistory(null); setHistoryError(message(e)) } })
    return () => { live = false }
  }, [businessId, revision])
  useEffect(() => {
    if (!code) return
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((code.deadline - performance.now()) / 1000))
      setSeconds(remaining)
      if (remaining === 0 && refreshedExpiry.current !== code.authorization.authorization_id) {
        refreshedExpiry.current = code.authorization.authorization_id
        onRefresh()
      }
    }, 250)
    return () => window.clearInterval(timer)
  }, [code, onRefresh])
  async function generate() {
    if (!selected || locked.current || loadedRevision !== revision) return
    locked.current = true
    setBusy(true)
    setActionError('')
    const started = performance.now()
    try {
      const authorization = await authorizeReward(businessId, selected)
      if (!alive.current) {
        await cancelRewardAuthorization(businessId, authorization.authorization_id).catch(() => {})
        return
      }
      issued.current = authorization.authorization_id
      // Conservative monotonic countdown includes request latency; the server remains authoritative.
      const deadline = started + 60000
      let image = ''
      try { image = await QRCode.toDataURL('fideliza:redemption:' + authorization.qr_token, { width: 320, margin: 4, errorCorrectionLevel: 'M' }) } catch { /* manual code remains available */ }
      if (!alive.current) return
      setSeconds(Math.max(0, Math.ceil((deadline - performance.now()) / 1000)))
      setCode({ authorization, image, deadline })
    } catch (e) { if (alive.current) setActionError(message(e) + ' Si no recibiste el código, puedes solicitar otro.') }
    finally { locked.current = false; if (alive.current) setBusy(false) }
  }
  async function close() {
    if (locked.current) return
    locked.current = true
    setBusy(true)
    setActionError('')
    try {
      if (issued.current) await cancelRewardAuthorization(businessId, issued.current)
      issued.current = null
      if (alive.current) { setCode(null); setSelected(null); onRefresh() }
    } catch {
      if (alive.current) setActionError('No pudimos cancelar el código. Puedes reintentar o esperar a que venza.')
    } finally { locked.current = false; if (alive.current) setBusy(false) }
  }
  function choose(reward: CatalogReward) {
    setActionError('')
    setSelected(reward)
  }
  const refreshing = loadedRevision !== revision
  const pending = history?.filter(item => item.status === 'CONFIRMED') ?? []
  return <>
    <section className="space-y-2" aria-label="Premios">
      <h2 className="font-bold">Tus premios</h2>
      {refreshing ? <LoadingMessage>Consultando premios…</LoadingMessage> : error ? <Alert tone="error">{error}</Alert> : !catalog ? <LoadingMessage/> : catalog.rewards.length === 0 ? <p className="rounded-xl border border-fidelia-line bg-white p-3 text-sm">No hay premios disponibles por ahora.</p> : catalog.rewards.map(reward => {
        const eligible = catalog.business_active && reward.available_quantity > 0 && catalog.balance >= reward.cost
        return <article key={reward.id} className="flex min-w-0 items-center gap-3 rounded-2xl border border-fidelia-line bg-white p-3">
          <div className="min-w-0 flex-1"><h3 className="break-words font-bold">{reward.name}</h3><p className="text-sm text-fidelia-muted">{reward.cost} sellos</p><p className="text-xs text-fidelia-muted">{!catalog.business_active ? 'No disponible' : reward.available_quantity === 0 ? 'Agotado' : eligible ? 'Disponible para canjear' : 'Te faltan '+(reward.cost-catalog.balance)+' sellos'}</p></div>
          <button type="button" className={primaryButtonClassName} disabled={!eligible || busy || !!selected} onClick={() => choose(reward)}>Canjear</button>
        </article>
      })}
    </section>
    <section className="space-y-2 rounded-2xl border border-fidelia-line bg-white p-3" aria-label="Premios por recoger">
      <div className="flex items-center justify-between gap-2"><h2 className="font-bold">Por recoger</h2><button type="button" className={secondaryButtonClassName} onClick={onRefresh}>Actualizar</button></div>
      {historyError ? <Alert tone="error">{historyError}</Alert> : !history ? <LoadingMessage/> : pending.length === 0 ? <p className="text-sm text-fidelia-muted">No tienes premios pendientes.</p> : pending.map(item => <article key={item.redemption_id} className="border-t border-fidelia-line pt-2"><h3 className="break-words font-bold">{item.reward_name}</h3><p className="text-sm text-fidelia-muted">Referencia: {item.receipt}</p></article>)}
    </section>
    <BottomSheet open={!!selected} title={code ? 'Código de canje' : 'Canjear premio'} onClose={() => void close()} dismissOnBackdrop={!busy}>
      {selected && <div className="space-y-3 text-center">
        <h3 className="break-words font-bold">{selected.name}</h3>
        {actionError && <Alert tone="error">{actionError}</Alert>}
        {!code ? <><p>Usarás {selected.cost} sellos cuando caja confirme el canje.</p><button type="button" className={primaryButtonClassName+' w-full'} disabled={busy || refreshing} onClick={() => void generate()}>{busy ? 'Consultando…' : 'Generar código'}</button></> : seconds > 0 ? <>
          <p className="text-sm">Muestra este código en caja para canjear tu premio.</p>
          {code.image && <img src={code.image} alt="QR temporal para canjear el premio" className="mx-auto aspect-square w-full max-w-[200px]"/>}
          <p className="text-xs text-fidelia-muted">Código manual</p><p className="break-all text-xl font-bold tracking-wide">{code.authorization.manual_code.toUpperCase()}</p>
          <p className="font-semibold tabular-nums">Vence en {seconds} s</p>
        </> : <Alert tone="warning">El código venció. Consulta tu saldo y premios antes de solicitar otro.</Alert>}
        <button type="button" className={secondaryButtonClassName+' w-full'} disabled={busy} onClick={() => void close()}>{code ? 'Cerrar código y actualizar' : 'Volver'}</button>
      </div>}
    </BottomSheet>
  </>
}
